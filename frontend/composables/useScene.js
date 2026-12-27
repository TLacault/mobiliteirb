// Ce que montre le globe de l’application. Le globe vit dans layouts/app.vue et ne se recharge jamais :
// chaque page décrit sa scène, il vole de l’une à l’autre.
const EMPTY = { legs: [], pins: [], points: [], spin: true, onPick: null };
const scene = shallowRef(EMPTY); // écrit dans le navigateur seulement

// Échelle du globe à l’écran, écrite par le layout : { px : pixels par radian à distance 1, zoom }
export const globeSize = shallowRef({ px: 965, zoom: 1 });

export const useScene = () => scene;

export function setScene(source) {
  let stop;
  onMounted(() => {
    stop = watchEffect(() => (scene.value = { ...EMPTY, ...source() }));
  });
  onBeforeUnmount(() => stop?.());
}

const rad = Math.PI / 180;
const unit = ([lat, lng]) => [
  Math.cos(lat * rad) * Math.cos(lng * rad),
  Math.cos(lat * rad) * Math.sin(lng * rad),
  Math.sin(lat * rad),
];
export const angleBetween = (p, q) => {
  const [u, v] = [unit(p), unit(q)];
  return Math.acos(Math.min(1, u[0] * v[0] + u[1] * v[1] + u[2] * v[2]));
};

/** Point de vue qui cadre tous les points : { lat, lng, altitude }. */
export function viewOf(points) {
  if (!points.length) return { lat: 34, lng: -6, altitude: 1.9 };
  const sum = points.map(unit).reduce((a, b) => a.map((n, i) => n + b[i]));
  const size = Math.hypot(...sum) || 1;
  const center = [Math.asin(sum[2] / size) / rad, Math.atan2(sum[1], sum[0]) / rad];
  const spread = Math.max(...points.map((p) => angleBetween(center, p)));
  // Caméra de 50° d’ouverture : le point le plus loin arrive aux deux tiers du demi-écran
  const altitude = Math.cos(spread) + Math.sin(spread) / 0.3 - 1;
  return { lat: center[0], lng: center[1], altitude: Math.min(2.1, Math.max(0.75, altitude)) };
}

const LONG_ENOUGH = 0.006; // environ 40 km : en dessous, un trait serait invisible

/** Tracés et villes d’une liste d’étapes ; l’épaisseur suit le CO₂. */
export function sceneOfSteps(steps) {
  const drawn = steps.filter((s) => s.a && s.b && angleBetween(s.a, s.b) > LONG_ENOUGH);
  const heaviest = Math.max(1, ...drawn.map((s) => s.carbon ?? 0));
  const legs = new Map();
  for (const s of drawn) {
    const id = `${s.a}|${s.b}|${s.mode === "plane"}`;
    legs.set(id, { id, a: s.a, b: s.b, flies: s.mode === "plane", weight: Math.sqrt((s.carbon ?? 0) / heaviest) });
  }
  // Si deux étiquettes se gênent, celles du départ et de la ville la plus lointaine l’emportent
  const [start, ...others] = drawn.flatMap((s) => [{ at: s.a, name: city(s.from) }, { at: s.b, name: city(s.to) }]);
  const stops = start ? [start, ...others.sort((a, b) => angleBetween(start.at, b.at) - angleBetween(start.at, a.at))] : [];
  return { legs: [...legs.values()], pins: pinsOf(stops), points: stops.map((s) => s.at), spin: false };
}

/** Une épingle par ville, par ordre de priorité : l’étiquette qui en couvrirait une autre reste repliée (`quiet`). */
export function pinsOf(stops) {
  const { lat, lng, altitude } = viewOf(stops.map((stop) => stop.at));
  const { px, zoom } = globeSize.value;
  const perRad = px / ((1 + altitude) * zoom - 1);
  const pins = [];
  for (const stop of stops) {
    const east = ((stop.at[1] - lng + 540) % 360) - 180;
    const pin = {
      id: stop.name,
      ...stop,
      left: east < 0,
      x: east * rad * Math.cos(stop.at[0] * rad) * perRad,
      y: (stop.at[0] - lat) * rad * perRad,
    };
    const near = (w, h) => pins.some((o) => Math.abs(o.x - pin.x) < w(o) && Math.abs(o.y - pin.y) < h);
    if (near(() => 9, 9)) continue;
    pin.quiet = near((o) => (o.quiet ? 0 : o.left === pin.left ? 120 : 24), 27);
    pins.push(pin);
  }
  return pins.map(({ x, y, ...pin }) => pin);
}
