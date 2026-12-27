const { Router } = require("express");
const prisma = require("../lib/prisma");
const { handle, text, number } = require("../lib/http");
const { include, present } = require("../lib/mobility");
const { modeOf } = require("./steps");

const router = Router();
const PAGE = 12;

const SORTS = {
  recent: (a, b) => b.lastEdit - a.lastEdit,
  light: (a, b) => a.totals.carbon - b.totals.carbon,
  heavy: (a, b) => b.totals.carbon - a.totals.carbon,
};

/** Mobilités partagées, filtrées, et leurs destinations pour la carte. */
router.get(
  "/",
  handle(async (req, res) => {
    const q = text(req.query.q, "Recherche");
    const place = text(req.query.place, "Destination");
    const mode = modeOf(req.query.mode || undefined);
    const maxCarbon = number(req.query.maxCarbon, "CO2", 1e6);
    const year = number(req.query.year, "Année", 2100);
    const page = Math.max(1, Math.floor(number(req.query.page, "Page", 1e6) ?? 1));
    const sort = SORTS[req.query.sort] ?? SORTS.recent;
    const like = q && { contains: q, mode: "insensitive" };

    const rows = await prisma.mobility.findMany({
      where: {
        isPublic: true,
        trips: { some: { isSelected: true, steps: { some: { carbon: { not: null }, ...(mode && { transportMode: mode }) } } } },
        ...(year && { year: { gte: new Date(Date.UTC(year, 0, 1)), lt: new Date(Date.UTC(year + 1, 0, 1)) } }),
        ...(like && { OR: [{ name: like }, { startLocation: like }, { endLocation: like }] }),
      },
      include,
    });
    // ponytail: totaux et tri en mémoire, large pour une école. Passer en SQL au-delà de quelques milliers de mobilités.
    let found = (await present(rows, req.user.id)).filter((m) => maxCarbon === undefined || m.totals.carbon <= maxCarbon);

    // une Map : une destination nommée « __proto__ » ne doit rien écrire dans les objets de Node
    const pins = new Map();
    for (const { to, b, totals } of found) {
      if (!b) continue;
      const pin = pins.get(to) ?? { place: to, at: b, count: 0, lightest: Infinity };
      pins.set(to, { ...pin, count: pin.count + 1, lightest: Math.min(pin.lightest, totals.carbon) });
    }
    if (place) found = found.filter((m) => m.to === place);

    res.json({
      total: found.length,
      page,
      pages: Math.max(1, Math.ceil(found.length / PAGE)),
      results: found.sort(sort).slice((page - 1) * PAGE, page * PAGE),
      pins: [...pins.values()].sort((a, b) => b.count - a.count),
      years: [...new Set((await prisma.mobility.findMany({ where: { isPublic: true }, select: { year: true }, distinct: ["year"] })).map((m) => m.year.getUTCFullYear()))].sort((a, b) => b - a),
    });
  }),
);

module.exports = router;
