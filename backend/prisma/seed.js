/**
 * Données de démonstration : `npm run seed`.
 * Ne touche qu'aux comptes demo et demo-*, jamais à ceux de l'école. Les distances et le CO2 sont les vrais
 * (Google Maps et ADEME), il faut donc GMAPS_API_KEY dans backend/.env.
 */
require("dotenv").config();
const prisma = require("../lib/prisma");
const { estimated } = require("../routes/steps");
const { copySteps } = require("../lib/mobility");

if ((process.env.FRONTEND_URL ?? "").startsWith("https")) throw new Error("Pas de données de démonstration en production.");

const BDX = "Bordeaux, France";
const PARIS = "Paris, France";

// [compte, nom, arrivée, année, options, trajets : { nom: [[départ, arrivée, mode], …] }]
const DATA = [
  ["demo", "Semestre à Montréal", "Montréal, Québec, Canada", 2026, { isPublic: false }, {
    Aller: [["Talence, France", BDX, "tram"], [BDX, PARIS, "train_high_speed"], [PARIS, "Montréal, Québec, Canada", "plane"]],
    Retour: "Aller",
    "Week-end à Québec": [["Montréal, Québec, Canada", "Québec, QC, Canada", "bus_gasoline_long_haul"]],
  }],
  ["demo", "Stage à Lisbonne", "Lisbonne, Portugal", 2025, { isPublic: true }, {
    Aller: [[BDX, "Lisbonne, Portugal", "bus_gasoline_long_haul"]],
    Retour: [["Lisbonne, Portugal", BDX, "plane"]],
  }],
  ["demo", "Stage à Grenoble", "Grenoble, France", 2024, { isPublic: true }, {
    Aller: [[BDX, "Lyon, France", "train_intercity"], ["Lyon, France", "Grenoble, France", "train_regional"]],
  }],
  ["demo-camille", "Erasmus à Stockholm", "Stockholm, Suède", 2026, {}, {
    Aller: [[BDX, PARIS, "train_high_speed"], [PARIS, "Stockholm, Suède", "plane"]], Retour: "Aller",
  }],
  ["demo-camille", "Forum à Paris", PARIS, 2025, {}, { "Aller": [[BDX, PARIS, "train_high_speed"]], Retour: "Aller" }],
  ["demo-louis", "Berlin en train", "Berlin, Allemagne", 2026, {}, {
    Aller: [[BDX, PARIS, "train_high_speed"], [PARIS, "Berlin, Allemagne", "train_high_speed"]], Retour: "Aller",
  }],
  ["demo-louis", "Double diplôme à Montréal", "Montréal, Québec, Canada", 2025, {}, {
    Aller: [[BDX, "Montréal, Québec, Canada", "plane"]], Retour: "Aller",
  }],
  ["demo-nina", "Stage à Tokyo", "Tokyo, Japon", 2026, { isAnonymous: true }, {
    Aller: [[BDX, PARIS, "train_high_speed"], [PARIS, "Tokyo, Japon", "plane"]], Retour: "Aller",
  }],
  ["demo-nina", "Semestre à Barcelone", "Barcelone, Espagne", 2025, {}, {
    Aller: [[BDX, "Barcelone, Espagne", "car_gasoline_3_passengers"]], Retour: "Aller",
  }],
  ["demo-sacha", "Stage à Lisbonne", "Lisbonne, Portugal", 2026, {}, { Aller: [[BDX, "Lisbonne, Portugal", "plane"]], Retour: "Aller" }],
  ["demo-sacha", "Projet à Toulouse", "Toulouse, France", 2026, {}, {
    Aller: [[BDX, "Toulouse, France", "train_intercity"]], Retour: "Aller",
  }],
  ["demo-yanis", "Master à Londres", "Londres, Royaume-Uni", 2025, {}, {
    Aller: [[BDX, PARIS, "train_high_speed"], [PARIS, "Londres, Royaume-Uni", "train_high_speed"]], Retour: "Aller",
  }],
  ["demo-yanis", "Stage à Montréal", "Montréal, Québec, Canada", 2026, {}, {
    Aller: [[BDX, PARIS, "bus_gasoline_long_haul"], [PARIS, "Montréal, Québec, Canada", "plane"]], Retour: "Aller",
  }],
  ["demo-alba", "Échange à São Paulo", "São Paulo, Brésil", 2025, {}, {
    Aller: [[BDX, PARIS, "train_high_speed"], [PARIS, "São Paulo, Brésil", "plane"]], Retour: "Aller",
  }],
  ["demo-alba", "Stage à Bruxelles", "Bruxelles, Belgique", 2026, {}, {
    Aller: [[BDX, PARIS, "train_high_speed"], [PARIS, "Bruxelles, Belgique", "train_high_speed"]], Retour: "Aller",
  }],
];

async function main() {
  await prisma.mobility.deleteMany({ where: { user: { casLogin: { in: [...new Set(DATA.map(([login]) => login))] } } } });

  for (const [login, name, to, year, options, trips] of DATA) {
    const built = {};
    for (const [trip, steps] of Object.entries(trips)) {
      if (typeof steps === "string") {
        built[trip] = copySteps(built[steps], true);
        continue;
      }
      built[trip] = copySteps(
        await Promise.all(
          steps.map(async ([labelStart, labelEnd, transportMode]) => ({
            labelStart, labelEnd, transportMode, ...(await estimated(labelStart, labelEnd, transportMode)),
          })),
        ),
      );
    }
    for (const step of Object.values(built).flat()) {
      if (step.metadata.error) console.warn(`${name} : ${step.metadata.error}`);
    }
    await prisma.mobility.create({
      data: {
        name,
        startLocation: Object.values(trips)[0][0][0],
        endLocation: to,
        year: new Date(Date.UTC(year, 0, 1)),
        isPublic: true,
        ...options,
        user: { connectOrCreate: { where: { casLogin: login }, create: { casLogin: login } } },
        trips: {
          create: Object.entries(built).map(([trip, steps], position) => ({
            name: trip, position, isSelected: true, steps: { create: steps },
          })),
        },
      },
    });
    console.log(`${login} : ${name}`);
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
