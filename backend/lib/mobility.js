/** Lecture, droits et mise en forme d'une mobilité. Toutes les routes renvoient la même forme. */
const prisma = require("./prisma");
const { notFound } = require("./http");
const { locate } = require("./estimate");

const LIMITS = { mobilities: 20, trips: 30, steps: 30 };

const include = {
  user: { select: { casLogin: true } },
  trips: {
    orderBy: [{ position: "asc" }, { id: "asc" }],
    include: { steps: { orderBy: [{ sequenceOrder: "asc" }, { id: "asc" }] } },
  },
};

const round = (n) => Math.round(n * 100) / 100;

function totals(steps) {
  const sum = (key) => round(steps.reduce((all, step) => all + (step[key] ?? 0), 0));
  return {
    carbon: sum("carbon"),
    distance: sum("distance"),
    time: sum("time"),
    steps: steps.length,
    missing: steps.filter((step) => step.carbon === null).length,
  };
}

/** Coordonnées de tous les lieux cités : { label: [lat, lng] }. Un lieu inconnu est simplement absent. */
async function pointsOf(mobilities) {
  const labels = new Set();
  for (const mobility of mobilities) {
    labels.add(mobility.startLocation).add(mobility.endLocation);
    for (const trip of mobility.trips) for (const step of trip.steps) labels.add(step.labelStart).add(step.labelEnd);
  }
  labels.delete(null);
  const known = await prisma.place.findMany({ where: { label: { in: [...labels] } } });
  const points = Object.create(null); // les clés sont saisies : pas de prototype à abîmer
  for (const { label, lat, lng } of known) points[label] = [lat, lng];

  // Anciennes lignes jamais localisées : on complète départs et arrivées, sans bloquer si Google ne répond pas.
  const absent = new Set(mobilities.flatMap((m) => [m.startLocation, m.endLocation]).filter((label) => !points[label]));
  await Promise.all(
    [...absent].slice(0, 20).map(async (label) => {
      points[label] = await locate(label).catch(() => undefined);
    }),
  );
  return points;
}

function shape(mobility, points, userId) {
  const canEdit = mobility.userId === userId;
  const trips = mobility.trips.map((trip) => {
    const steps = trip.steps.map((step) => ({
      id: step.id,
      from: step.labelStart ?? "",
      to: step.labelEnd ?? "",
      a: points[step.labelStart] ?? null,
      b: points[step.labelEnd] ?? null,
      mode: step.transportMode,
      carbon: step.carbon,
      distance: step.distance,
      time: step.time ?? (Number(step.metadata?.duration) || null), // les toutes premières étapes la rangeaient dans metadata
      manual: step.metadata?.manual ?? false,
      notes: canEdit ? (step.metadata?.notes ?? "") : "",
      error: step.metadata?.error ?? null,
    }));
    return { id: trip.id, name: trip.name ?? "Trajet", counted: trip.isSelected, steps, totals: totals(steps) };
  });
  const counted = trips.filter((trip) => trip.counted).flatMap((trip) => trip.steps);

  const byMode = {};
  for (const { mode, carbon, distance } of counted) {
    byMode[mode] ??= { mode, carbon: 0, distance: 0 };
    byMode[mode].carbon = round(byMode[mode].carbon + (carbon ?? 0));
    byMode[mode].distance = round(byMode[mode].distance + (distance ?? 0));
  }

  return {
    id: mobility.id,
    name: mobility.name,
    from: mobility.startLocation,
    to: mobility.endLocation,
    a: points[mobility.startLocation] ?? null,
    b: points[mobility.endLocation] ?? null,
    year: mobility.year.getUTCFullYear(),
    isPublic: mobility.isPublic,
    isAnonymous: mobility.isAnonymous,
    lastEdit: mobility.lastEdit,
    canEdit,
    author: mobility.isAnonymous && !canEdit ? null : mobility.user.casLogin,
    totals: totals(counted),
    byMode: Object.values(byMode).sort((x, y) => y.carbon - x.carbon),
    trips,
  };
}

async function present(mobilities, userId) {
  const points = await pointsOf(mobilities);
  return mobilities.map((mobility) => shape(mobility, points, userId));
}

/** Lisible par son auteur, ou par tous si elle est partagée. Sinon 404, sans dire qu'elle existe. */
async function readable(id, userId) {
  const mobility = await prisma.mobility.findFirst({
    where: { id, OR: [{ userId }, { isPublic: true }] },
    include,
  });
  if (!mobility) throw notFound();
  return mobility;
}

async function owned(id, userId) {
  const mobility = await prisma.mobility.findFirst({ where: { id, userId }, include });
  if (!mobility) throw notFound();
  return mobility;
}

async function ownedTrip(id, userId) {
  const trip = await prisma.trip.findFirst({
    where: { id, mobility: { userId } },
    include: { steps: true },
  });
  if (!trip) throw notFound();
  return trip;
}

async function ownedStep(id, userId) {
  const step = await prisma.step.findFirst({ where: { id, trip: { mobility: { userId } } }, include: { trip: true } });
  if (!step) throw notFound();
  return step;
}

/** Après chaque écriture : date de modification à jour, et la mobilité complète en réponse. */
async function touched(id, userId) {
  const mobility = await prisma.mobility.update({ where: { id }, data: { lastEdit: new Date() }, include });
  return (await present([mobility], userId))[0];
}

/** Copie d'étapes pour prisma.create ; `reverse` les parcourt dans l'autre sens. */
const copySteps = (steps, reverse = false) =>
  (reverse ? [...steps].reverse() : steps).map((step, i) => ({
    sequenceOrder: i,
    labelStart: reverse ? step.labelEnd : step.labelStart,
    labelEnd: reverse ? step.labelStart : step.labelEnd,
    transportMode: step.transportMode,
    transportCarbonFactor: step.transportCarbonFactor,
    carbon: step.carbon,
    distance: step.distance,
    time: step.time,
    metadata: step.metadata ?? {},
  }));

module.exports = { LIMITS, include, present, readable, owned, ownedTrip, ownedStep, touched, copySteps };
