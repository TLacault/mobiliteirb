const path = require("node:path");
const PDFDocument = require("pdfkit");
const { modeLabel } = require("../lib/modes");

const INK = "#0c211a";
const SOFT = "#3f584d";
const LEAF = "#0b6b46";
const MINT = "#7fe8b9";
const DEEP = "#0a2a20";
const PALE = "#eef8f3";
const LINE = "#d6e6de";

const LEFT = 48;
const WIDTH = 595.28 - 2 * LEFT;
const BOTTOM = 841.89 - 64;

const fr = (n, digits = 0) => n.toLocaleString("fr-FR", { maximumFractionDigits: digits }).replace(/[\u202f\u00a0]/g, " ");
const kg = (n) => (n === null ? "à compléter" : `${fr(n, n < 10 ? 2 : n < 100 ? 1 : 0)} kg`);
const km = (n) => (n === null ? "" : `${fr(n, n < 10 ? 1 : 0)} km`);
function duration(min) {
  if (min === null) return "";
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return h ? `${h} h ${String(m).padStart(2, "0")}` : `${m} min`;
}
const clean = (s) => s.replace(/→/g, "›"); // la flèche n'est pas dans Onest

/** Rapport A4 de la mobilité, à joindre à un dossier. Renvoie un flux PDF. */
function toPdf(mobility) {
  const doc = new PDFDocument({
    size: "A4",
    margins: { top: 48, left: LEFT, right: LEFT, bottom: 0 },
    bufferPages: true,
    info: { Title: mobility.name, Author: mobility.author ?? "Anonyme" },
  });
  doc.registerFont("text", path.join(__dirname, "fonts/Onest-Regular.ttf"));
  doc.registerFont("bold", path.join(__dirname, "fonts/Onest-SemiBold.ttf"));

  const write = (value, x, y, { size = 9.5, font = "text", color = INK, ...options } = {}) =>
    doc.font(font).fontSize(size).fillColor(color).text(clean(value), x, y, options);
  /** Une seule ligne, coupée par « … » si elle dépasse. */
  const line = (value, x, y, width, options = {}) =>
    write(value, x, y, { width, height: (options.size ?? 9.5) * 1.3, lineBreak: true, ellipsis: true, ...options });
  const room = (needed) => {
    if (doc.y + needed > BOTTOM) {
      doc.addPage();
      doc.y = 48;
    }
  };
  const title = (value) => {
    room(90);
    write(value, LEFT, doc.y + 6, { size: 14, font: "bold" });
    doc.y += 8;
  };

  // En-tête : la marque, le nom, le total
  const { totals } = mobility;
  doc.rect(0, 0, 595.28, 236).fill(DEEP);
  doc.save().translate(LEFT, 40).scale(0.7);
  doc.circle(16, 16, 16).fill("#0b5a3c");
  doc.path("M5 25.4C7 15.2 13.2 7.2 21.9 6.5L23.7 14.3C16.4 14.5 10.3 18.6 5 25.4Z").fill(MINT);
  doc.circle(22.8, 10.4, 4).fill("#fff");
  doc.restore();
  write("Sillage", LEFT + 30, 43, { size: 13, font: "bold", color: "#fff" });
  write(`Exporté le ${new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}`, LEFT, 45, { size: 9, color: "#b9d8ca", width: WIDTH, align: "right" });
  doc.font("bold").fontSize(23);
  const big = doc.heightOfString(clean(mobility.name), { width: WIDTH }) > 34 ? 16 : 23;
  write(mobility.name, LEFT, 86, { size: big, font: "bold", color: "#fff", width: WIDTH, height: 52, ellipsis: true });
  line([`${mobility.from} › ${mobility.to}`, mobility.year, mobility.author ?? "Anonyme"].join("  ·  "), LEFT, 134, WIDTH, { color: "#b9d8ca" });
  write(kg(totals.carbon), LEFT, 164, { size: 34, font: "bold", color: MINT });
  write(`CO2e  ·  ${km(totals.distance)}  ·  ${duration(totals.time)} de transport`, LEFT, 182, { size: 10.5, color: "#fff", width: WIDTH, align: "right" });
  doc.y = 260;

  if (totals.missing) {
    write(`${totals.missing} ${totals.missing > 1 ? "étapes comptées n’ont" : "étape comptée n’a"} pas encore de résultat : le total est incomplet.`, LEFT, doc.y, { color: "#b3261e", width: WIDTH });
    doc.y += 10;
  }

  if (mobility.byMode.length) {
    title("Répartition par transport");
    const max = mobility.byMode[0].carbon || 1;
    for (const { mode, carbon, distance } of mobility.byMode) {
      room(24);
      const { y } = doc;
      line(modeLabel(mode), LEFT, y, 170);
      doc.roundedRect(LEFT + 180, y + 1, 180, 9, 4.5).fill(PALE);
      if (carbon > 0) doc.roundedRect(LEFT + 180, y + 1, Math.max(9, (carbon / max) * 180), 9, 4.5).fill(LEAF);
      write(km(distance), LEFT + 365, y, { width: 60, align: "right", color: SOFT });
      write(kg(carbon), LEFT + 425, y, { width: WIDTH - 425, align: "right", font: "bold" });
      doc.y = y + 21;
    }
    doc.y += 12;
  }

  title("Détail des trajets");
  if (!mobility.trips.length) write("Aucun trajet pour l’instant.", LEFT, doc.y, { color: SOFT });
  for (const trip of mobility.trips) {
    room(70);
    const top = doc.y;
    doc.roundedRect(LEFT, top, WIDTH, 27, 9).fill(PALE);
    line(trip.name + (trip.counted ? "" : " (non compté)"), LEFT + 12, top + 7.5, 300, { size: 10.5, font: "bold" });
    write(kg(trip.totals.carbon), LEFT, top + 7.5, { width: WIDTH - 12, align: "right", size: 10.5, font: "bold", color: LEAF });
    doc.y = top + 36;
    if (!trip.steps.length) {
      write("Aucune étape.", LEFT + 12, doc.y, { color: SOFT });
      doc.y += 6;
    }
    trip.steps.forEach((step, i) => {
      room(40);
      const { y } = doc;
      if (i) doc.moveTo(LEFT + 12, y - 5).lineTo(LEFT + WIDTH - 12, y - 5).lineWidth(0.6).stroke(LINE);
      line(`${step.from} › ${step.to}`, LEFT + 12, y, 300);
      line(modeLabel(step.mode) + (step.manual ? ", distance saisie à la main" : ""), LEFT + 12, y + 13, 300, { size: 8.5, color: SOFT });
      write(km(step.distance), LEFT + 315, y, { width: 55, align: "right" });
      write(duration(step.time), LEFT + 370, y, { width: 55, align: "right", color: SOFT });
      write(kg(step.carbon), LEFT + 425, y, { width: WIDTH - 437, align: "right", font: "bold" });
      doc.y = y + 34;
    });
    doc.y += 8;
  }

  room(84);
  title("Méthode");
  write(
    "Émissions calculées avec les facteurs de l’ADEME (Impact CO2), sans la fabrication des véhicules, et par personne à bord. Avion : distance à vol d’oiseau, traînées de condensation comprises. Autres transports : itinéraires Google Maps. Ce sont des ordres de grandeur, pas une mesure.",
    LEFT, doc.y, { size: 9, color: SOFT, width: WIDTH, lineGap: 2 },
  );

  const { count } = doc.bufferedPageRange();
  for (let i = 0; i < count; i++) {
    doc.switchToPage(i);
    write(`${mobility.name}`.slice(0, 80), LEFT, 806, { size: 8, color: SOFT, lineBreak: false });
    write(`${i + 1} / ${count}`, LEFT, 806, { size: 8, color: SOFT, width: WIDTH, align: "right" });
  }
  doc.end();
  return doc;
}

module.exports = { toPdf };
