const { Router } = require("express");
const { HttpError, handle, text, required } = require("../lib/http");
const { compare, locate } = require("../lib/estimate");

const router = Router();

/** Villes, gares et aéroports qui commencent par `q`. */
router.get(
  "/places",
  handle(async (req, res) => {
    const input = text(req.query.q, "Lieu") ?? "";
    if (input.length < 2) return res.json([]);
    const answer = await fetch("https://places.googleapis.com/v1/places:autocomplete", {
      method: "POST",
      signal: AbortSignal.timeout(8000),
      headers: { "Content-Type": "application/json", "X-Goog-Api-Key": process.env.GMAPS_API_KEY ?? "" },
      body: JSON.stringify({
        input,
        languageCode: "fr",
        // « gare saint-jean » doit d'abord donner celle de Bordeaux
        locationBias: { circle: { center: { latitude: 44.84, longitude: -0.58 }, radius: 50000 } },
        includedPrimaryTypes: ["locality", "airport", "train_station", "transit_station", "university"],
      }),
    }).catch(() => null);
    if (!answer?.ok) {
      console.error("Google Places", answer?.status);
      throw new HttpError(503, "places", "La recherche de lieux ne répond pas. Vous pouvez saisir la ville en entier.");
    }
    const { suggestions = [] } = await answer.json();
    res.json(
      suggestions.map(({ placePrediction: place }) => ({
        label: place.text.text,
        name: place.structuredFormat.mainText.text,
        detail: place.structuredFormat.secondaryText?.text ?? "",
      })),
    );
  }),
);

/** Tous les modes crédibles entre deux lieux, avec leurs coordonnées pour la carte. */
router.get(
  "/compare",
  handle(async (req, res) => {
    const from = required(req.query.from, "Départ");
    const to = required(req.query.to, "Arrivée");
    const [a, b, options] = await Promise.all([locate(from), locate(to), compare(from, to)]);
    res.json({ from, to, a, b, options });
  }),
);

module.exports = router;
