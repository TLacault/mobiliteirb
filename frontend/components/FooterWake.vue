<!-- Le nom en points, comme les continents du globe. Un trajet (ou le pointeur) y laisse son sillage. -->
<template>
  <div ref="box" class="wake" aria-hidden="true" @pointermove="onMove" @pointerdown="onMove">
    <canvas ref="canvas" :style="{ inset: `-${BLEED}px` }" />
  </div>
</template>

<script setup>
import { BRAND } from "~/utils/brand";

const box = ref(null);
const canvas = ref(null);
const BLEED = 120; // le dessin déborde du mot, sinon la traînée est coupée net sur les bords
const STEP = 1000 / 60;
const PASS = 210; // durée d’une traversée, en pas de 1/60 s
const REST = 60;

let ctx, W, H, reach, size, paint, dots = [];
let clock = 0;
let front = -Infinity; // tout ce que le premier passage a déjà allumé
const head = { x: -999, y: -999, vx: 0, vy: 0, on: false };
const pointer = { x: 0, y: 0, until: 0 };
const cleanups = [];
let moves = false;

function onMove(e) {
  if (!moves) return;
  // Le point repart de la main, pas de là où le trajet automatique l’avait laissé
  if (performance.now() > pointer.until) Object.assign(head, { x: e.offsetX, y: e.offsetY, vx: 0, vy: 0 });
  pointer.x = e.offsetX;
  pointer.y = e.offsetY;
  pointer.until = performance.now() + 1600;
  front = Infinity;
}

function build() {
  const el = canvas.value;
  const dpr = Math.min(devicePixelRatio, 2);
  W = box.value.clientWidth;
  H = box.value.clientHeight;
  if (!W || !H) return;
  el.width = (W + 2 * BLEED) * dpr;
  el.height = (H + 2 * BLEED) * dpr;
  el.style.width = `${W + 2 * BLEED}px`;
  ctx = el.getContext("2d");
  ctx.scale(dpr, dpr);
  ctx.translate(BLEED, BLEED);

  // Le mot est dessiné une fois hors écran, puis échantillonné sur une grille en quinconce
  const off = document.createElement("canvas");
  off.width = W;
  off.height = H;
  const o = off.getContext("2d", { willReadFrequently: true });
  const font = (px) => (o.font = `800 ${px}px Onest, system-ui, sans-serif`);
  const bounds = () => {
    const m = o.measureText(BRAND);
    return { l: m.actualBoundingBoxLeft, w: m.actualBoundingBoxLeft + m.actualBoundingBoxRight, a: m.actualBoundingBoxAscent, h: m.actualBoundingBoxAscent + m.actualBoundingBoxDescent };
  };
  font(100);
  const unit = bounds();
  const px = 100 * Math.min(W / unit.w, (H * 0.96) / unit.h);
  font(px);
  const b = bounds();
  o.fillText(BRAND, (W - b.w) / 2 + b.l, (H - b.h) / 2 + b.a);
  const { data } = o.getImageData(0, 0, W, H);

  const gap = Math.max(3.7, W / 165);
  size = gap * 0.4;
  reach = px * 0.24;
  dots = [];
  for (let row = 0, y = gap / 2; y < H; row++, y += gap * 0.866)
    for (let x = row % 2 ? gap : gap / 2; x < W; x += gap)
      if (data[((y | 0) * W + (x | 0)) * 4 + 3] > 110)
        dots.push({ x, y, dx: 0, dy: 0, vx: 0, vy: 0, heat: 0, lit: moves && x > front ? 0 : 1 });

  paint = ctx.createLinearGradient(0, 0, 0, H);
  paint.addColorStop(0, "#7fe8b9");
  paint.addColorStop(1, "#1f9a68");
  draw();
}

function step(now) {
  const { x, y } = head;
  if (now < pointer.until) {
    head.on = true;
    clock = 0; // le trajet automatique reprendra du début
    head.x += (pointer.x - x) * 0.2;
    head.y += (pointer.y - y) * 0.2;
  } else {
    const turn = clock++ % (PASS + REST);
    const odd = Math.floor(clock / (PASS + REST)) % 2;
    head.on = turn < PASS;
    const t = turn / PASS;
    const p = t * t * (3 - 2 * t);
    const lift = Math.sin(Math.PI * (0.12 + 0.76 * p));
    head.x = W * (odd ? 1.08 - 1.16 * p : 1.16 * p - 0.08);
    head.y = H * (odd ? 0.1 + 0.72 * lift : 1 - 0.78 * lift);
    if (turn > 0 && !odd) front = Math.max(front, head.x);
    if (!turn) return settle(0, 0); // retour au départ : pas de vitesse parasite
  }
  settle(head.x - x, head.y - y);
}

function settle(vx, vy) {
  const speed = Math.hypot(vx, vy);
  const force = head.on ? Math.min(speed / 9, 1.4) : 0;
  const ux = speed ? vx / speed : 0;
  const uy = speed ? vy / speed : 0;
  for (const d of dots) {
    const rx = d.x - head.x;
    const ry = d.y - head.y;
    const dist = Math.hypot(rx, ry);
    if (force && dist < reach) {
      const k = (1 - dist / reach) ** 2 * force;
      // L’eau s’écarte de part et d’autre de la trajectoire et suit un peu le mouvement
      const side = ux * ry - uy * rx > 0 ? 1 : -1;
      d.vx += (-uy * side * 1.5 + ux * 0.7) * k * size;
      d.vy += (ux * side * 1.5 + uy * 0.7) * k * size;
      d.heat = Math.max(d.heat, Math.min(1, k * 1.8));
    }
    d.vx = (d.vx - d.dx * 0.035) * 0.9;
    d.vy = (d.vy - d.dy * 0.035) * 0.9;
    d.dx += d.vx;
    d.dy += d.vy;
    d.heat *= 0.972;
    if (d.lit < 1 && d.x < front) d.lit = Math.min(1, d.lit + 0.05);
  }
}

function draw() {
  ctx.clearRect(-BLEED, -BLEED, W + 2 * BLEED, H + 2 * BLEED);
  const dot = (d, r) => {
    const x = d.x + d.dx;
    const y = d.y + d.dy;
    ctx.moveTo(x + r, y);
    ctx.arc(x, y, r, 0, 7);
  };
  ctx.fillStyle = paint;
  ctx.beginPath();
  for (const d of dots) dot(d, size * (0.35 + 0.65 * d.lit) * (1 + d.heat * 0.3));
  ctx.fill();
  // Les points touchés blanchissent : cinq paliers suffisent à l’œil
  for (let i = 1; i <= 5; i++) {
    ctx.fillStyle = `rgb(240 255 248 / ${i / 5})`;
    ctx.beginPath();
    for (const d of dots) if (Math.ceil(d.heat * 5 - 0.3) === i) dot(d, size * (1 + d.heat * 0.3));
    ctx.fill();
  }
  if (!head.on) return;
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  // Hors du mot, le point rétrécit jusqu’à disparaître
  const out = Math.max(0, -head.x, head.x - W) / (W * 0.08);
  ctx.arc(head.x, head.y, reach * 0.17 * Math.max(0, 1 - out), 0, 7);
  ctx.fill();
}

onMounted(async () => {
  moves = matchMedia("(prefers-reduced-motion: no-preference)").matches;
  await document.fonts.load("800 100px Onest", BRAND).catch(() => {});
  if (!box.value) return;

  const resize = new ResizeObserver(build);
  resize.observe(box.value);
  cleanups.push(() => resize.disconnect());
  if (!moves) return;

  let raf = 0;
  let last = 0;
  const loop = (now) => {
    raf = requestAnimationFrame(loop);
    // Pas fixe : même vitesse à 60 et à 144 Hz
    if (now - last > 100) last = now - STEP;
    if (now - last < STEP - 1) return;
    while (now - last >= STEP - 1) {
      step(now);
      last += STEP;
    }
    draw();
  };
  const sight = new IntersectionObserver(
    ([entry]) => {
      cancelAnimationFrame(raf);
      if (entry.isIntersecting) raf = requestAnimationFrame(loop);
    },
    { threshold: 0.3 },
  );
  sight.observe(box.value);
  cleanups.push(() => (sight.disconnect(), cancelAnimationFrame(raf)));
});
onBeforeUnmount(() => cleanups.forEach((fn) => fn()));
</script>

<style scoped>
.wake {
  position: relative;
  width: 100%;
  aspect-ratio: 2.95;
  touch-action: pan-y;
}
canvas {
  position: absolute;
  pointer-events: none;
}
</style>
