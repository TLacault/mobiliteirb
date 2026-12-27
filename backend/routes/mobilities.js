const { Router } = require("express");
const prisma = require("../lib/prisma");
const { HttpError, badRequest, handle, text, required, number, bool } = require("../lib/http");
const { LIMITS, include, present, readable, owned, touched, copySteps } = require("../lib/mobility");
const { estimated, modeOf } = require("./steps");
const { toCsv } = require("../exports/csv");
const { toPdf } = require("../exports/pdf");

const router = Router();

const asDate = (year) => new Date(Date.UTC(year, 0, 1));
function yearOf(value) {
  const year = number(value, "Année", 2100);
  if (year === undefined) return undefined;
  if (!Number.isInteger(year) || year < 2000) throw badRequest("Année : entre 2000 et 2100.");
  return year;
}

async function checkRoom(userId) {
  if ((await prisma.mobility.count({ where: { userId } })) >= LIMITS.mobilities) {
    throw new HttpError(409, "limit", `Vous avez déjà ${LIMITS.mobilities} mobilités. Supprimez-en une pour continuer.`);
  }
}

router.get(
  "/",
  handle(async (req, res) => {
    const mine = await prisma.mobility.findMany({
      where: { userId: req.user.id },
      orderBy: { lastEdit: "desc" },
      include,
    });
    res.json(await present(mine, req.user.id));
  }),
);

/** Crée la mobilité et son premier trajet déjà estimé, avec le retour si demandé. */
router.post(
  "/",
  handle(async (req, res) => {
    const from = required(req.body.from, "Départ");
    const to = required(req.body.to, "Arrivée");
    if (from === to) throw badRequest("Le départ et l’arrivée sont identiques.");
    const year = yearOf(req.body.year) ?? new Date().getFullYear();
    const mode = modeOf(req.body.mode);
    const roundTrip = bool(req.body.roundTrip, "Aller-retour") ?? false;
    const city = (place) => place.split(",")[0].trim();
    const name = text(req.body.name, "Nom") || `${city(from)} → ${city(to)}`;
    await checkRoom(req.user.id);

    const trips = [];
    if (mode) {
      const step = { labelStart: from, labelEnd: to, transportMode: mode, ...(await estimated(from, to, mode)) };
      trips.push({ name: "Aller", isSelected: true, position: 0, steps: { create: copySteps([step]) } });
      if (roundTrip) trips.push({ name: "Retour", isSelected: true, position: 1, steps: { create: copySteps([step], true) } });
    }
    const mobility = await prisma.mobility.create({
      data: {
        name,
        startLocation: from,
        endLocation: to,
        year: asDate(year),
        isPublic: false,
        userId: req.user.id,
        trips: { create: trips },
      },
      include,
    });
    res.status(201).json((await present([mobility], req.user.id))[0]);
  }),
);

router.get(
  "/:id",
  handle(async (req, res) => {
    const mobility = await readable(req.params.id, req.user.id);
    res.json((await present([mobility], req.user.id))[0]);
  }),
);

router.patch(
  "/:id",
  handle(async (req, res) => {
    const { id } = await owned(req.params.id, req.user.id);
    const { body } = req;
    const year = yearOf(body.year);
    await prisma.mobility.update({
      where: { id },
      data: {
        name: body.name === undefined ? undefined : required(body.name, "Nom"),
        startLocation: body.from === undefined ? undefined : required(body.from, "Départ"),
        endLocation: body.to === undefined ? undefined : required(body.to, "Arrivée"),
        year: year && asDate(year),
        isPublic: bool(body.isPublic, "Partage"),
        isAnonymous: bool(body.isAnonymous, "Anonymat"),
      },
    });
    res.json(await touched(id, req.user.id));
  }),
);

router.delete(
  "/:id",
  handle(async (req, res) => {
    const { count } = await prisma.mobility.deleteMany({ where: { id: req.params.id, userId: req.user.id } });
    if (!count) await owned(req.params.id, req.user.id); // lève la 404
    res.status(204).end();
  }),
);

/** Copie une mobilité, la sienne ou une mobilité partagée. La copie est privée. */
router.post(
  "/:id/duplicate",
  handle(async (req, res) => {
    const source = await readable(req.params.id, req.user.id);
    await checkRoom(req.user.id);
    const copy = await prisma.mobility.create({
      data: {
        name: source.userId === req.user.id ? `${source.name.slice(0, 112)} (copie)` : source.name,
        startLocation: source.startLocation,
        endLocation: source.endLocation,
        year: source.year,
        isPublic: false,
        isAnonymous: source.userId === req.user.id && source.isAnonymous,
        userId: req.user.id,
        trips: {
          create: source.trips.map((trip, position) => ({
            name: trip.name,
            isSelected: trip.isSelected,
            position,
            steps: {
              // les notes personnelles d'un autre étudiant ne partent pas avec la copie
              create: copySteps(trip.steps).map((step) =>
                source.userId === req.user.id ? step : { ...step, metadata: { ...step.metadata, notes: "" } },
              ),
            },
          })),
        },
      },
      include,
    });
    res.status(201).json((await present([copy], req.user.id))[0]);
  }),
);

/** Ajoute un trajet : vide, copié d'un autre (`copyOf`), ou son retour (`copyOf` + `reverse`). */
router.post(
  "/:id/trips",
  handle(async (req, res) => {
    const mobility = await owned(req.params.id, req.user.id);
    if (mobility.trips.length >= LIMITS.trips) {
      throw new HttpError(409, "limit", `${LIMITS.trips} trajets au maximum par mobilité.`);
    }
    const reverse = bool(req.body.reverse, "Retour") ?? false;
    const source = mobility.trips.find((trip) => trip.id === req.body.copyOf);
    if (req.body.copyOf && !source) throw badRequest("Le trajet à copier n’existe plus.");
    const fallback = reverse ? "Retour" : source ? `${(source.name ?? "Trajet").slice(0, 112)} (copie)` : `Trajet ${mobility.trips.length + 1}`;
    await prisma.trip.create({
      data: {
        name: text(req.body.name, "Nom") || fallback,
        isSelected: true,
        position: Math.max(-1, ...mobility.trips.map((trip) => trip.position)) + 1,
        mobilityId: mobility.id,
        steps: { create: source ? copySteps(source.steps, reverse) : [] },
      },
    });
    res.status(201).json(await touched(mobility.id, req.user.id));
  }),
);

router.get(
  "/:id/export",
  handle(async (req, res) => {
    const { format } = req.query;
    if (format !== "csv" && format !== "pdf") throw badRequest("Format : csv ou pdf.");
    const [mobility] = await present([await readable(req.params.id, req.user.id)], req.user.id);
    const slug = mobility.name.normalize("NFD").replace(/\p{M}/gu, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "mobilite";
    res.attachment(`${slug}.${format}`);
    if (format === "csv") return res.type("text/csv").send(toCsv(mobility));
    res.type("application/pdf");
    toPdf(mobility).pipe(res);
  }),
);

module.exports = router;
