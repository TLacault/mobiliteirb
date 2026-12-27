const { Router } = require("express");
const prisma = require("../lib/prisma");
const { HttpError, badRequest, handle, text, required, bool } = require("../lib/http");
const { LIMITS, ownedTrip, touched } = require("../lib/mobility");
const { estimated, modeOf } = require("./steps");

const router = Router();

/** Nom, prise en compte dans le total, ordre des étapes (`order` : tous les ids). */
router.patch(
  "/:id",
  handle(async (req, res) => {
    const trip = await ownedTrip(req.params.id, req.user.id);
    const { name, counted, order } = req.body;
    if (order !== undefined) {
      const wanted = JSON.stringify(trip.steps.map((step) => step.id).sort());
      if (!Array.isArray(order) || JSON.stringify([...order].sort()) !== wanted) {
        throw badRequest("L’ordre des étapes ne correspond plus. Rechargez la page.");
      }
    }
    await prisma.$transaction([
      prisma.trip.update({
        where: { id: trip.id },
        data: {
          name: name === undefined ? undefined : required(name, "Nom"),
          isSelected: bool(counted, "Compté"),
        },
      }),
      ...(order ?? []).map((id, sequenceOrder) => prisma.step.update({ where: { id }, data: { sequenceOrder } })),
    ]);
    res.json(await touched(trip.mobilityId, req.user.id));
  }),
);

router.delete(
  "/:id",
  handle(async (req, res) => {
    const trip = await ownedTrip(req.params.id, req.user.id);
    await prisma.trip.delete({ where: { id: trip.id } });
    res.json(await touched(trip.mobilityId, req.user.id));
  }),
);

/** Ajoute une étape en fin de trajet, estimée dans la foulée. */
router.post(
  "/:id/steps",
  handle(async (req, res) => {
    const trip = await ownedTrip(req.params.id, req.user.id);
    if (trip.steps.length >= LIMITS.steps) throw new HttpError(409, "limit", `${LIMITS.steps} étapes au maximum par trajet.`);
    const labelStart = required(req.body.from, "Départ");
    const labelEnd = required(req.body.to, "Arrivée");
    const transportMode = modeOf(required(req.body.mode, "Transport"));
    const { metadata, ...stats } = await estimated(labelStart, labelEnd, transportMode);
    // relu après l'estimation : deux ajouts simultanés ne prennent pas la même place
    const last = await prisma.step.aggregate({ where: { tripId: trip.id }, _max: { sequenceOrder: true } });
    await prisma.step.create({
      data: {
        tripId: trip.id,
        sequenceOrder: (last._max.sequenceOrder ?? -1) + 1,
        labelStart,
        labelEnd,
        transportMode,
        ...stats,
        metadata: { ...metadata, notes: text(req.body.notes, "Notes", 500) ?? "" },
      },
    });
    res.status(201).json(await touched(trip.mobilityId, req.user.id));
  }),
);

module.exports = router;
