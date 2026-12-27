/**
 * `npm test` : l'API entière, sur la vraie base locale, avec Google et l'ADEME simulés.
 * Les comptes test-* sont créés puis supprimés.
 */
require("dotenv").config();
process.env.DEV_LOGIN_SECRET = "secret-de-test";
delete process.env.FRONTEND_URL;

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const prisma = require("../lib/prisma");
const { ISSUER, CLIENT_ID } = require("../lib/token");

const realFetch = global.fetch;
const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
const CITIES = { Testville: [44.8, -0.6], Essaibourg: [48.9, 2.4], "Loin-les-Tests": [45.5, -73.6], "Îlot": [44.9, -0.5] };
let googleDown = false;
let googleCalls = 0;
let lookups = 0;

global.fetch = async (url, options) => {
  url = String(url);
  const json = (body, status = 200) => new Response(JSON.stringify(body), { status });
  if (url.startsWith("http://127.0.0.1")) return realFetch(url, options);
  if (url.endsWith("/certs")) return json({ keys: [{ ...publicKey.export({ format: "jwk" }), kid: "k1", use: "sig" }] });
  if (url.includes("geocode")) {
    lookups++;
    const at = CITIES[new URL(url).searchParams.get("address")];
    return json(at ? { status: "OK", results: [{ geometry: { location: { lat: at[0], lng: at[1] } } }] } : { status: "ZERO_RESULTS" });
  }
  if (url.includes("computeRoutes")) {
    googleCalls++;
    if (googleDown) return json({ error: { message: "quota" } }, 429);
    const { origin, destination, transitPreferences } = JSON.parse(options.body);
    if ([origin.address, destination.address].includes("Loin-les-Tests")) return json({});
    const legs = [{ steps: [{}, { transitDetails: { transitLine: { vehicle: { type: transitPreferences?.allowedTravelModes.includes("RAIL") ? "HIGH_SPEED_TRAIN" : "TRAM" } } } }] }];
    return json({ routes: [{ distanceMeters: 100_000, duration: "3600s", legs }] });
  }
  if (url.includes("impactco2")) {
    const km = Number(new URL(url).searchParams.get("km"));
    return json({ data: Array.from({ length: 31 }, (_, id) => ({ id, value: (km * id) / 100 })) });
  }
  throw new Error(`Appel non simulé : ${url}`);
};

let server, base, alice, bob;

const call = async (token, method, path, body) => {
  const res = await realFetch(`${base}${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  const raw = await res.text();
  let data = raw;
  try {
    data = JSON.parse(raw);
  } catch {}
  return { status: res.status, data, headers: res.headers };
};
const login = async (name) => (await call(null, "POST", "/auth/dev", { login: name })).data.access_token;
const clean = async () => {
  await prisma.user.deleteMany({ where: { casLogin: { startsWith: "test-" } } });
  await prisma.place.deleteMany({ where: { label: { in: [...Object.keys(CITIES), "__proto__"] } } });
};

before(async () => {
  await clean();
  server = require("../app").listen(0, "127.0.0.1");
  await new Promise((done) => server.once("listening", done));
  base = `http://127.0.0.1:${server.address().port}/api/v1`;
  [alice, bob] = [await login("test-alice"), await login("test-bob")];
});
after(async () => {
  await clean();
  server.close();
  await prisma.$disconnect();
});

function keycloak(claims, key = privateKey, header = { alg: "RS256", kid: "k1" }) {
  const part = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const body = `${part(header)}.${part({ iss: ISSUER, azp: CLIENT_ID, exp: Date.now() / 1000 + 60, preferred_username: "test-alice", ...claims })}`;
  return `${body}.${crypto.sign("RSA-SHA256", Buffer.from(body), key).toString("base64url")}`;
}

test("seuls les jetons signés par l'école passent", async () => {
  const status = async (token) => (await call(token, "GET", "/mobilities")).status;
  assert.equal(await status(keycloak({})), 200);
  assert.equal(await status(null), 401);
  assert.equal(await status("n.importe.quoi"), 401);
  const stranger = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey;
  assert.equal(await status(keycloak({}, stranger)), 401);
  assert.equal(await status(keycloak({ azp: "autre-site" })), 401);
  assert.equal(await status(keycloak({ iss: "https://ailleurs.fr" })), 401);
  const expired = await call(keycloak({ exp: 1 }), "GET", "/mobilities");
  assert.equal(expired.data.error, "token_expired");

  const [head, body] = keycloak({}).split(".");
  assert.equal(await status(`${head}.${body}.`), 401);
  const none = Buffer.from('{"alg":"none"}').toString("base64url");
  assert.equal(await status(`${none}.${body}.`), 401);
});

test("le compte de test n'existe pas en production", async () => {
  const token = await login("test-alice");
  process.env.FRONTEND_URL = "https://exemple.fr";
  assert.equal((await call(null, "POST", "/auth/dev", {})).status, 404);
  assert.equal((await call(token, "GET", "/mobilities")).status, 401);
  delete process.env.FRONTEND_URL;
});

const create = async (token = alice, body = {}) =>
  (await call(token, "POST", "/mobilities", { from: "Testville", to: "Essaibourg", year: 2026, mode: "train_high_speed", ...body })).data;

test("créer : aller et retour estimés, privé par défaut, totaux justes", async () => {
  const m = await create(alice, { roundTrip: true });
  assert.equal(m.name, "Testville → Essaibourg");
  assert.equal(m.year, 2026);
  assert.equal(m.isPublic, false);
  assert.deepEqual(m.a, CITIES.Testville);
  assert.deepEqual(m.trips.map((t) => [t.name, t.steps[0].from, t.steps[0].carbon]), [["Aller", "Testville", 2], ["Retour", "Essaibourg", 2]]);
  assert.deepEqual(m.totals, { carbon: 4, distance: 200, time: 120, steps: 2, missing: 0 });

  const off = (await call(alice, "PATCH", `/trips/${m.trips[1].id}`, { counted: false })).data;
  assert.equal(off.totals.carbon, 2);
  assert.ok(off.lastEdit > m.lastEdit);
});

test("les étapes : ajout, modification, saisie à la main, ordre, suppression", async () => {
  const m = await create();
  const trip = m.trips[0].id;
  let now = (await call(alice, "POST", `/trips/${trip}/steps`, { from: "Essaibourg", to: "Îlot", mode: "tram" })).data;
  assert.equal(now.trips[0].steps.length, 2);
  const [first, second] = now.trips[0].steps.map((s) => s.id);

  now = (await call(alice, "PATCH", `/trips/${trip}`, { order: [second, first] })).data;
  assert.deepEqual(now.trips[0].steps.map((s) => s.id), [second, first]);
  assert.equal((await call(alice, "PATCH", `/trips/${trip}`, { order: [first, first] })).status, 400);
  assert.equal((await call(alice, "PATCH", `/trips/${trip}`, { order: [first] })).status, 400);

  now = (await call(alice, "PATCH", `/steps/${first}`, { mode: "car_gasoline" })).data;
  assert.equal(now.trips[0].steps[1].carbon, 4);
  now = (await call(alice, "PATCH", `/steps/${first}`, { distance: 50, time: 30, notes: "taxi" })).data;
  let step = now.trips[0].steps[1];
  assert.deepEqual([step.manual, step.distance, step.time, step.carbon, step.notes], [true, 50, 30, 2, "taxi"]);
  step = (await call(alice, "PATCH", `/steps/${first}`, { manual: false })).data.trips[0].steps[1];
  assert.deepEqual([step.manual, step.distance, step.notes], [false, 100, "taxi"]);

  now = (await call(alice, "DELETE", `/steps/${first}`)).data;
  assert.equal(now.trips[0].steps.length, 1);
});

test("une étape impossible est gardée avec sa raison", async () => {
  const m = await create(alice, { to: "Loin-les-Tests" });
  const [step] = m.trips[0].steps;
  assert.equal(step.carbon, null);
  assert.match(step.error, /TGV\u00a0: aucun itinéraire/);
  assert.equal(m.totals.missing, 1);
  // Google propose un tram quand on demande un métro : ce n'est pas un métro
  const metro = (await create(alice, { to: "Îlot", mode: "metro" })).trips[0].steps[0];
  assert.match(metro.error, /Métro\u00a0: aucun itinéraire/);
  const fixed = (await call(alice, "PATCH", `/steps/${step.id}`, { mode: "plane" })).data;
  assert.equal(fixed.totals.missing, 0);
  assert.equal(fixed.trips[0].steps[0].error, null);
  assert.ok(fixed.totals.distance > 5000 && fixed.totals.distance < 6000);
});

test("une panne de Google ne se met pas en cache", async () => {
  googleDown = true;
  const m = await create(alice, { mode: "car_electric", to: "Îlot" });
  assert.match(m.trips[0].steps[0].error, /ne répond pas/);
  googleDown = false;
  const again = (await call(alice, "PATCH", `/steps/${m.trips[0].steps[0].id}`, { manual: false })).data;
  assert.equal(again.trips[0].steps[0].distance, 100);
});

test("comparer : trié du plus léger au plus lourd, modes absurdes absents, trajets réutilisés", async () => {
  googleCalls = 0;
  const { data } = await call(alice, "GET", "/compare?from=Testville&to=Essaibourg");
  const modes = data.options.map((o) => o.mode);
  assert.deepEqual(data.b, CITIES.Essaibourg);
  assert.ok(modes.includes("plane") && modes.includes("train_high_speed"));
  assert.ok(!modes.includes("walk") && !modes.includes("metro"));
  const carbon = data.options.map((o) => o.carbon);
  assert.deepEqual(carbon, [...carbon].sort((a, b) => a - b));
  assert.ok(googleCalls <= 2, `${googleCalls} appels à Google`);
});

test("chacun chez soi : rien de privé ne fuit, rien ne s'écrit chez les autres", async () => {
  const m = await create();
  const trip = m.trips[0];
  const [step] = trip.steps;
  await call(alice, "PATCH", `/steps/${step.id}`, { notes: "secret" });
  const attempts = [
    ["GET", `/mobilities/${m.id}`], ["GET", `/mobilities/${m.id}/export?format=csv`], ["POST", `/mobilities/${m.id}/duplicate`],
  ];
  const writes = [
    ["PATCH", `/mobilities/${m.id}`, { name: "pris" }], ["DELETE", `/mobilities/${m.id}`], ["POST", `/mobilities/${m.id}/trips`, {}],
    ["PATCH", `/trips/${trip.id}`, { name: "pris" }], ["DELETE", `/trips/${trip.id}`],
    ["POST", `/trips/${trip.id}/steps`, { from: "Testville", to: "Îlot", mode: "bike" }],
    ["PATCH", `/steps/${step.id}`, { notes: "pris" }], ["DELETE", `/steps/${step.id}`],
  ];
  for (const [method, path, body] of [...attempts, ...writes]) {
    assert.equal((await call(bob, method, path, body)).status, 404, `${method} ${path}`);
  }

  await call(alice, "PATCH", `/mobilities/${m.id}`, { isPublic: true, isAnonymous: true });
  for (const [method, path, body] of writes) {
    assert.equal((await call(bob, method, path, body)).status, 404, `partagée : ${method} ${path}`);
  }
  const seen = await call(bob, "GET", `/mobilities/${m.id}`);
  assert.equal(seen.data.author, null);
  assert.equal(seen.data.canEdit, false);
  assert.ok(!JSON.stringify(seen.data).includes("secret") && !JSON.stringify(seen.data).includes("test-alice"));
  const csv = await call(bob, "GET", `/mobilities/${m.id}/export?format=csv`);
  assert.ok(!csv.data.includes("secret"));

  const copy = await call(bob, "POST", `/mobilities/${m.id}/duplicate`);
  assert.equal(copy.status, 201);
  assert.equal(copy.data.canEdit, true);
  assert.equal(copy.data.isPublic, false);
  assert.equal(copy.data.trips[0].steps[0].notes, "");
  assert.equal(copy.data.totals.carbon, seen.data.totals.carbon);
});

test("explorer : seulement le partagé, filtres et destinations", async () => {
  const hidden = await create(bob);
  const shown = await create(bob, { roundTrip: true });
  await call(bob, "PATCH", `/mobilities/${shown.id}`, { isPublic: true, name: "Zébulon" });
  const explore = async (query) => (await call(alice, "GET", `/explore?${new URLSearchParams(query)}`)).data;
  const found = await explore({ q: "zébulon" });
  assert.deepEqual(found.results.map((m) => m.id), [shown.id]);
  assert.deepEqual(found.pins, [{ place: "Essaibourg", at: CITIES.Essaibourg, count: 1, lightest: 4 }]);
  assert.equal((await explore({ q: "zébulon", maxCarbon: 3 })).total, 0);
  assert.equal((await explore({ q: "zébulon", mode: "plane" })).total, 0);
  assert.equal((await explore({ q: "zébulon", year: 2026, place: "Essaibourg" })).total, 1);
  assert.equal((await explore({ q: "zébulon", year: 2019 })).total, 0);
  assert.ok(!(await explore({ q: "Testville" })).results.some((m) => m.id === hidden.id));
});

test("les saisies invalides sont refusées avec un message lisible", async () => {
  const m = await create();
  for (const [method, path, body] of [
    ["POST", "/mobilities", { from: "Testville", to: "Testville" }],
    ["POST", "/mobilities", { from: "", to: "Îlot" }],
    ["POST", "/mobilities", { from: "x".repeat(200), to: "Îlot" }],
    ["POST", "/mobilities", { from: "Testville", to: "Îlot", mode: "constructor" }],
    ["PATCH", `/mobilities/${m.id}`, { year: "demain" }],
    ["PATCH", `/mobilities/${m.id}`, { name: "   " }],
    ["PATCH", `/mobilities/${m.id}`, { isPublic: "oui" }],
    ["PATCH", `/steps/${m.trips[0].steps[0].id}`, { distance: -4 }],
    ["GET", `/mobilities/${m.id}/export?format=exe`],
  ]) {
    const { status, data } = await call(alice, method, path, body);
    assert.equal(status, 400, `${path} ${JSON.stringify(body)}`);
    assert.ok(data.message.length > 5);
  }
});

test("exports : PDF valide, CSV lisible par un tableur et sans formule", async () => {
  const m = await create(alice, { roundTrip: true });
  await call(alice, "PATCH", `/mobilities/${m.id}`, { name: '=1+1 "Été"' });
  const csv = (await call(alice, "GET", `/mobilities/${m.id}/export?format=csv`)).data;
  assert.equal(csv.trim().split("\r\n").length, 3);
  assert.ok(csv.includes(`"'=1+1 ""Été"""`));
  const pdf = await call(alice, "GET", `/mobilities/${m.id}/export?format=pdf`);
  assert.ok(pdf.data.startsWith("%PDF-") && pdf.data.trimEnd().endsWith("%%EOF"));
  assert.match(pdf.headers.get("content-disposition"), /"1-1-ete\.pdf"/);
});

test("explorer : un lieu piégé ne casse rien, un lieu inconnu n'est demandé qu'une fois", async () => {
  await prisma.place.create({ data: { label: "__proto__", lat: 1, lng: 1 } });
  for (const to of ["__proto__", "Nulle-Part"]) {
    const m = await create(bob, { to });
    await call(bob, "PATCH", `/mobilities/${m.id}`, { isPublic: true });
  }
  lookups = 0;
  for (let i = 0; i < 3; i++) assert.equal((await call(alice, "GET", "/explore")).status, 200);
  assert.equal({}.count, undefined);
  assert.equal(lookups, 0);
});

test("une ancienne étape sans mode demande d'en choisir un", async () => {
  const m = await create();
  const { id } = m.trips[0].steps[0];
  await prisma.step.update({ where: { id }, data: { transportMode: null } });
  assert.equal((await call(alice, "PATCH", `/steps/${id}`, { to: "Îlot" })).status, 400);
  assert.equal((await call(alice, "PATCH", `/steps/${id}`, { distance: 12 })).status, 400);
  assert.equal((await call(alice, "PATCH", `/steps/${id}`, { notes: "ok" })).status, 200);
});

test("des ajouts simultanés gardent un ordre, une copie garde l'anonymat", async () => {
  const m = await create();
  const add = () => call(alice, "POST", `/trips/${m.trips[0].id}/steps`, { from: "Essaibourg", to: "Îlot", mode: "tram" });
  await Promise.all([add(), add(), add()]);
  await call(alice, "PATCH", `/mobilities/${m.id}`, { isAnonymous: true });
  const read = async () => (await call(alice, "GET", `/mobilities/${m.id}`)).data.trips[0].steps.map((s) => s.id);
  assert.deepEqual(await read(), await read());
  assert.equal((await call(alice, "POST", `/mobilities/${m.id}/duplicate`)).data.isAnonymous, true);
});

test("20 mobilités au maximum", async () => {
  const token = await login("test-carole");
  for (let i = 0; i < 20; i++) assert.ok((await create(token, { mode: undefined })).id);
  assert.equal((await call(token, "POST", "/mobilities", { from: "Testville", to: "Îlot" })).status, 409);
});

test("un compte ne peut pas boucler sur les appels payants", async () => {
  const token = await login("test-david");
  const codes = [];
  for (let i = 0; i < 31; i++) codes.push((await call(token, "GET", "/compare?from=Testville&to=Essaibourg")).status);
  assert.deepEqual([codes[29], codes[30]], [200, 429]);
  assert.equal((await call(alice, "GET", "/compare?from=Testville&to=Essaibourg")).status, 200);
});
