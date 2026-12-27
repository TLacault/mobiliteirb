const { Router } = require("express");
const prisma = require("../lib/prisma");
const { badRequest, handle, text, required, number } = require("../lib/http");
const { MODES } = require("../lib/modes");
const { estimate, carbonFor, locate } = require("../lib/estimate");
const { ownedStep, touched } = require("../lib/mobility");

const router = Router();

function modeOf(value) {
  if (value === undefined || value === null) return undefined;
  if (!Object.hasOwn(MODES, value)) throw badRequest("Ce mode de transport n’existe pas.");
  return value;
}

const factor = (carbon, distance) => (distance ? carbon / distance : null);

/** Une étape impossible à calculer est gardée, avec la raison : l'utilisateur la corrige sans rien ressaisir. */
async function estimated(from, to, mode) {
  if (!mode) throw badRequest("Choisissez un mode de transport."); // anciennes étapes sans mode
  const [result] = await Promise.all([
    estimate(from, to, mode).catch((err) => {
      if (err.status !== 422) throw err;
      return { error: err.message };
    }),
    locate(from).catch(() => null), // pour la carte
    locate(to).catch(() => null),
  ]);
  if (result.error) return { distance: null, time: null, carbon: null, transportCarbonFactor: null, metadata: { error: result.error } };
  return { ...result, transportCarbonFactor: factor(result.carbon, result.distance), metadata: {} };
}

/**
 * Départ, arrivée ou mode : tout est recalculé.
 * `distance` (et `time`) : valeurs saisies à la main, seul le CO2 est calculé.
 * `manual: false` : retour au calcul automatique.
 */
router.patch(
  "/:id",
  handle(async (req, res) => {
    const step = await ownedStep(req.params.id, req.user.id);
    const { body } = req;
    const from = body.from === undefined ? step.labelStart : required(body.from, "Départ");
    const to = body.to === undefined ? step.labelEnd : required(body.to, "Arrivée");
    const mode = modeOf(body.mode) ?? step.transportMode;
    const distance = number(body.distance, "Distance", 40000);
    const time = number(body.time, "Durée", 100000);
    const moved = from !== step.labelStart || to !== step.labelEnd || mode !== step.transportMode;

    let stats = {};
    let metadata = step.metadata ?? {};
    if (distance !== undefined) {
      if (!mode) throw badRequest("Choisissez un mode de transport.");
      const carbon = await carbonFor(distance, modeOf(mode));
      stats = { distance, carbon, time: time === undefined ? step.time : Math.round(time), transportCarbonFactor: factor(carbon, distance) };
      metadata = { manual: true };
    } else if (moved || body.manual === false) {
      const { metadata: outcome, ...fresh } = await estimated(from, to, modeOf(mode));
      stats = fresh;
      metadata = outcome;
    }
    // relues ici : elles ont pu changer dans un autre onglet pendant l'estimation
    const notes = text(body.notes, "Notes", 500) ?? (await ownedStep(step.id, req.user.id)).metadata?.notes;
    metadata = { ...metadata, notes };

    await prisma.step.update({
      where: { id: step.id },
      data: { labelStart: from, labelEnd: to, transportMode: mode, ...stats, metadata },
    });
    res.json(await touched(step.trip.mobilityId, req.user.id));
  }),
);

router.delete(
  "/:id",
  handle(async (req, res) => {
    const step = await ownedStep(req.params.id, req.user.id);
    await prisma.step.delete({ where: { id: step.id } });
    res.json(await touched(step.trip.mobilityId, req.user.id));
  }),
);

module.exports = { router, estimated, modeOf };
