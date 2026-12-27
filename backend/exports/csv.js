const { modeLabel } = require("../lib/modes");

// Un tableur exécute une cellule qui commence par = + - @ : on la neutralise.
const cell = (value) => {
  let out = typeof value === "number" ? String(value).replace(".", ",") : String(value ?? "");
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(out)) out = `'${out}`;
  return `"${out.replace(/"/g, '""')}"`;
};

/** CSV pour Excel et LibreOffice en français : point-virgule, virgule décimale, BOM pour les accents. */
function toCsv(mobility) {
  const rows = [
    ["Mobilité", "Année", "Trajet", "Compté dans le total", "Étape", "Départ", "Arrivée", "Transport", "Distance (km)", "Durée (min)", "CO2e (kg)", "Saisie manuelle", "Notes"],
    ...mobility.trips.flatMap((trip) =>
      trip.steps.map((step, i) => [
        mobility.name, mobility.year, trip.name, trip.counted ? "oui" : "non", i + 1, step.from, step.to,
        modeLabel(step.mode), step.distance, step.time, step.carbon, step.manual ? "oui" : "non",
        mobility.canEdit ? step.notes : "",
      ]),
    ),
  ];
  return `\uFEFF${rows.map((row) => row.map(cell).join(";")).join("\r\n")}\r\n`;
}

module.exports = { toCsv };
