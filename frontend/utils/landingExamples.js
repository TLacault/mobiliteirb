// Exemples de mobilités affichés sur la page d’accueil.
// Facteurs ADEME Impact CO2 (kgCO2e / km / passager), forçage radiatif inclus,
// relevés sur https://impactco2.fr/api/v1/transport (mêmes réglages que le backend).
export const FACTORS = {
  tram: 0.0038,
  tgv: 0.0023,
  bus: 0.03314,
  carpool: 0.1071, // voiture thermique, 2 personnes
  car: 0.2142, // voiture thermique, conducteur seul
  plane_short: 0.2242, // < 1 000 km
  plane_long: 0.1776, // > 3 500 km
};

const BORDEAUX = [44.84, -0.58];
const PARIS = [48.86, 2.35];
const CDG = [49.01, 2.55];

const step = (from, to, mode, km, a = null, b = null, factor = mode) => ({
  from,
  to,
  mode,
  km,
  kg: km * FACTORS[factor],
  a,
  b,
});

export const EXAMPLES = [
  {
    id: "montreal",
    city: "Montréal",
    country: "Canada",
    mode: "plane",
    focus: { lat: 42, lng: -36, altitude: 2 },
    steps: [
      step("Talence", "Gare Saint-Jean", "tram", 6),
      step("Bordeaux", "Paris", "tgv", 580, BORDEAUX, PARIS),
      step("Paris CDG", "Montréal", "plane", 5525, CDG, [45.47, -73.74], "plane_long"),
    ],
  },
  {
    id: "munich",
    city: "Munich",
    country: "Allemagne",
    mode: "tgv",
    focus: { lat: 44, lng: 8, altitude: 1.7 },
    steps: [
      step("Talence", "Gare Saint-Jean", "tram", 6),
      step("Bordeaux", "Paris", "tgv", 580, BORDEAUX, PARIS),
      step("Paris", "Munich", "tgv", 830, PARIS, [48.14, 11.58]),
    ],
    // Même aller en avion direct, pour comparaison
    alternative: { label: "en avion", km: 1000, kg: 1000 * FACTORS.plane_short },
  },
  {
    id: "tokyo",
    city: "Tokyo",
    country: "Japon",
    mode: "plane",
    focus: { lat: 46, lng: 68, altitude: 2 },
    steps: [
      step("Talence", "Gare Saint-Jean", "tram", 6),
      step("Bordeaux", "Paris", "tgv", 580, BORDEAUX, PARIS),
      step("Paris CDG", "Tokyo", "plane", 9710, CDG, [35.55, 139.78], "plane_long"),
    ],
  },
  {
    id: "barcelone",
    city: "Barcelone",
    country: "Espagne",
    mode: "bus",
    focus: { lat: 40, lng: 2, altitude: 1.7 },
    steps: [
      step("Talence", "Gare Saint-Jean", "tram", 6),
      step("Bordeaux", "Barcelone", "bus", 610, BORDEAUX, [41.39, 2.17]),
    ],
  },
].map((ex) => {
  const oneWay = ex.steps.reduce((sum, s) => sum + s.kg, 0);
  return {
    ...ex,
    oneWay,
    roundTrip: oneWay * 2,
    // Trajets à tracer sur le globe : le tram est trop court pour y apparaître
    legs: ex.steps
      .filter((s) => s.a)
      .map((s) => ({ id: `${s.from}-${s.to}`, a: s.a, b: s.b, flies: s.mode === "plane" })),
  };
});
