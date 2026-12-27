/**
 * Distance, durée et CO2 d'une étape.
 * Google Geocoding + Google Routes pour la route, vol d'oiseau pour l'avion, ADEME Impact CO2 pour les kg.
 */
const { MODES } = require("./modes");
const { HttpError } = require("./http");
const prisma = require("./prisma");

const TIMEOUT = 12000;
const unreachable = (what) =>
  new HttpError(422, "estimate", `${what} ne répond pas. Réessayez, ou saisissez la distance vous-même.`);

// ponytail: caches en mémoire, vidés au redémarrage. À déplacer en base si le quota Google devient un sujet.
function remember(max, load) {
  const cache = new Map();
  return (key, ...args) => {
    if (cache.has(key)) return cache.get(key);
    const value = load(key, ...args);
    cache.set(key, value);
    // une panne ne se garde pas ; un lieu inconnu, si, sinon il est redemandé à Google à chaque affichage
    value.catch((err) => err.code === "place" || cache.delete(key));
    if (cache.size > max) cache.delete(cache.keys().next().value);
    return value;
  };
}

/** Coordonnées d'un lieu, gardées en base : la carte n'interroge pas Google à chaque affichage. */
const locate = remember(5000, async (place) => {
  const known = await prisma.place.findUnique({ where: { label: place } });
  if (known) return [known.lat, known.lng];
  const query = new URLSearchParams({ address: place, language: "fr", key: process.env.GMAPS_API_KEY ?? "" });
  const res = await fetch(`https://maps.googleapis.com/maps/api/geocode/json?${query}`, {
    signal: AbortSignal.timeout(TIMEOUT),
  }).catch(() => null);
  const data = await res?.json().catch(() => null);
  if (data?.status === "ZERO_RESULTS") {
    throw new HttpError(422, "place", `Lieu introuvable : « ${place} ». Choisissez-le dans la liste proposée.`);
  }
  if (data?.status !== "OK") throw unreachable("La recherche de lieux");
  const { lat, lng } = data.results[0].geometry.location;
  await prisma.place.upsert({ where: { label: place }, update: { lat, lng }, create: { label: place, lat, lng } });
  return [lat, lng];
});

const rad = Math.PI / 180;
function flightKm([lat1, lng1], [lat2, lng2]) {
  const h =
    Math.sin(((lat2 - lat1) * rad) / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lng2 - lng1) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

// Lundi prochain à 9 h : un horaire où les transports circulent normalement
function nextMonday() {
  const day = new Date();
  day.setDate(day.getDate() + ((8 - day.getDay()) % 7 || 7));
  day.setHours(9, 0, 0, 0);
  return day.toISOString();
}

/**
 * Itinéraire Google : { km, min }, ou null s'il n'en existe pas.
 * `via` n'est qu'une préférence pour Google : on lit ses alternatives et on garde la première qui prend vraiment `seen`.
 */
const route = remember(5000, async (key) => {
  const [from, to, travelMode, via, seen] = JSON.parse(key);
  const res = await fetch("https://routes.googleapis.com/directions/v2:computeRoutes", {
    method: "POST",
    signal: AbortSignal.timeout(TIMEOUT),
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": process.env.GMAPS_API_KEY ?? "",
      "X-Goog-FieldMask": "routes.distanceMeters,routes.duration,routes.legs.steps.transitDetails.transitLine.vehicle.type",
    },
    body: JSON.stringify({
      origin: { address: from },
      destination: { address: to },
      travelMode,
      ...(travelMode === "DRIVE" && { routingPreference: "TRAFFIC_UNAWARE" }),
      ...(travelMode === "TRANSIT" && {
        departureTime: nextMonday(),
        computeAlternativeRoutes: !!seen,
        transitPreferences: { routingPreference: "FEWER_TRANSFERS", allowedTravelModes: via },
      }),
    }),
  }).catch(() => null);
  if (!res) throw unreachable("Google Maps");
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    // 400 : Google ne sait pas relier ces deux adresses. Le reste (clé, quota, panne) est de notre côté.
    if (res.status === 400 && !/api key/i.test(data.error?.message ?? "")) return null;
    console.error("Google Routes", res.status, data.error?.message);
    throw unreachable("Google Maps");
  }
  const vehicles = ({ legs = [] }) =>
    legs.flatMap((leg) => leg.steps ?? []).map((step) => step.transitDetails?.transitLine?.vehicle?.type);
  const best = data.routes?.find((option) => !seen || vehicles(option).some((type) => seen.includes(type)));
  return best?.distanceMeters ? { km: best.distanceMeters / 1000, min: parseInt(best.duration, 10) / 60 } : null;
});

/** kg de CO2e de chaque mode pour une distance : { plane: 134.5, train_high_speed: 1.4… } */
const emissions = remember(5000, async (km) => {
  const query = new URLSearchParams({
    km: String(km),
    displayAll: "1",
    ignoreRadiativeForcing: "0",
    occupencyRate: "1",
    includeConstruction: "0",
    language: "fr",
  });
  const res = await fetch(`https://impactco2.fr/api/v1/transport?${query}`, {
    signal: AbortSignal.timeout(TIMEOUT),
    headers: process.env.IMPACT_CO2_API_KEY
      ? { Authorization: `Bearer ${process.env.IMPACT_CO2_API_KEY}` }
      : {},
  }).catch(() => null);
  const data = res?.ok ? (await res.json().catch(() => ({}))).data : null;
  if (!data) throw unreachable("La base ADEME");
  const byId = new Map(data.map((mode) => [mode.id, mode.value]));
  return Object.fromEntries(Object.entries(MODES).map(([id, { api }]) => [id, byId.get(api) ?? null]));
});

const round = (n, digits = 2) => Math.round(n * 10 ** digits) / 10 ** digits;

async function carbonFor(km, mode) {
  const kg = (await emissions(round(km, 1)))[mode];
  if (kg === null || kg === undefined) throw unreachable("La base ADEME");
  return round(kg, 4);
}

/** Trajet physique d'un mode : { km, min }, ou null s'il n'existe pas. */
async function journey(from, to, mode) {
  const { route: travelMode, via, seen } = MODES[mode];
  if (!travelMode) {
    const km = flightKm(await locate(from), await locate(to));
    return { km, min: (km / 800) * 60 + 40 }; // 800 km/h, plus 40 min de montée et de descente
  }
  const found = await route(JSON.stringify([from, to, travelMode, via, seen]));
  return found && mode === "bus_gasoline_long_haul" ? { ...found, min: found.min * 1.2 } : found;
}

async function estimate(from, to, mode) {
  const trip = await journey(from, to, mode);
  if (!trip) {
    throw new HttpError(
      422,
      "route",
      `${MODES[mode].label} : aucun itinéraire entre ces deux lieux. Changez de mode, ou saisissez la distance vous-même.`,
    );
  }
  const { maxKm } = MODES[mode];
  if (maxKm && trip.km > maxKm) {
    throw new HttpError(422, "route", `${MODES[mode].label} : ${Math.round(trip.km).toLocaleString("fr-FR")} km, c’est trop long pour une étape. Changez de mode.`);
  }
  return { distance: round(trip.km), time: Math.round(trip.min), carbon: await carbonFor(trip.km, mode) };
}

/** Tous les modes crédibles entre deux lieux, du plus léger au plus lourd. */
async function compare(from, to) {
  const start = await locate(from);
  const straight = flightKm(start, await locate(to));
  const plausible = Object.entries(MODES).filter(
    ([id, { minKm = 0, maxKm = Infinity, minLng = -180, around }]) =>
      straight >= minKm && straight <= maxKm && start[1] >= minLng &&
      !(around && flightKm(start, around) > 150) &&
      !(id === "walk" && straight > 15) && !(id === "bike" && straight > 60),
  );
  let failure;
  const rows = await Promise.all(
    plausible.map(async ([mode]) => {
      try {
        return { mode, ...(await estimate(from, to, mode)) };
      } catch (err) {
        if (err.code !== "route") failure = err;
        return null;
      }
    }),
  );
  const found = rows.filter(Boolean).sort((a, b) => a.carbon - b.carbon || a.time - b.time);
  if (!found.length && failure) throw failure;
  return found;
}

module.exports = { locate, estimate, compare, carbonFor, flightKm };
