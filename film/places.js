// Les quatre villes, en volumes blancs. Repère d'un modèle : x = droite, y = au loin, z = haut (vu de la caméra).
// aMat = (matière, teinte) : 0 plein, 1 fenêtres, 2 arcades ; teinte 0 blanc, 1 vert.
import * as THREE from "./runtime/hero3d/vendor/three.module.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);

function builder() {
  const pos = [], nor = [], uvs = [], mat = [];
  const add = (geo, { at = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], kind = 0, tone = 0 } = {}) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.applyMatrix4(new THREE.Matrix4().compose(V(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), V(...scale)));
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); uvs.push(...g.attributes.uv.array);
    for (let i = 0; i < g.attributes.position.count; i++) mat.push(kind, tone);
  };
  /** surface paramétrée f(u, v) -> Vector3 */
  const surface = (f, nu, nv, opt) => {
    const g = new THREE.PlaneGeometry(1, 1, nu, nv), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, ...f(uv.getX(i), uv.getY(i)).toArray());
    g.computeVertexNormals();
    add(g, opt);
  };
  const box = (x, y, w, d, h, z = 0, o = {}) => add(new THREE.BoxGeometry(w, d, h), { ...o, at: [x, y, z + h / 2] });
  const cone = (x, y, r1, r0, h, z = 0, n = 24, o = {}) => add(new THREE.CylinderGeometry(r1, r0, h, n).rotateX(Math.PI / 2), { ...o, at: [x, y, z + h / 2] });
  const lathe = (pts, n, o) => add(new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r, z)), n).rotateX(Math.PI / 2), o);
  const rod = (a, b, r, o) => add(new THREE.TubeGeometry(new THREE.LineCurve3(V(...a), V(...b)), 1, r, 10), o);
  const done = () => {
    const g = new THREE.BufferGeometry();
    for (const [n, a, k] of [["position", pos, 3], ["normal", nor, 3], ["uv", uvs, 2], ["aMat", mat, 2]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, k));
    return g;
  };
  return { add, surface, box, cone, lathe, rod, done };
}

function newYork() {
  const b = builder(), w = { kind: 1 };
  // Manhattan, au fond
  const blocks = [[-2.7, 1.5, .5, .9], [-2.1, 2.1, .46, 1.35], [-1.55, 1.35, .42, 1.05], [-1.0, 2.0, .5, 1.6], [-.45, 1.3, .4, 1.2], [.75, 1.35, .44, 1.3],
    [1.3, 2.0, .5, 1.75], [1.75, 1.25, .42, 1.0], [2.25, 1.9, .46, 1.4], [2.75, 1.35, .44, .95], [3.25, 2.0, .5, 1.1], [-3.2, 2.1, .44, .75], [.2, 2.5, .5, 1.5], [-1.9, 2.8, .5, 1.1], [1.9, 2.8, .5, 1.25]];
  for (const [x, y, s, h] of blocks) { b.box(x, y, s, s, h, 0, w); b.box(x, y, s * .62, s * .62, h * .14, h, w); }
  // Empire State
  b.box(.15, 1.75, .78, .62, 1.35, 0, w); b.box(.15, 1.75, .6, .5, .75, 1.35, w); b.box(.15, 1.75, .42, .36, .42, 2.1, w); b.box(.15, 1.75, .24, .22, .2, 2.52, w);
  b.cone(.15, 1.75, .05, .1, .22, 2.72, 10); b.cone(.15, 1.75, .004, .03, .5, 2.94, 8);
  // Chrysler
  b.box(-1.28, 2.55, .46, .46, 1.9, 0, w); b.cone(-1.28, 2.55, .1, .27, .34, 1.9, 8); b.cone(-1.28, 2.55, .004, .09, .62, 2.24, 8);
  // One World Trade Center
  b.cone(2.5, 2.7, .2, .4, 2.35, 0, 4, w); b.cone(2.5, 2.7, .004, .025, .55, 2.35, 8);
  // la Liberté, devant, les pieds dans l'eau
  const L = [-1.75, -.35];
  b.cone(...L, .52, .6, .14, 0, 10); b.box(...L, .56, .56, .26, .14); b.box(...L, .4, .4, .42, .4); b.box(...L, .48, .48, .07, .82);
  b.lathe([[.0, .89], [.2, .89], [.185, 1.1], [.15, 1.4], [.145, 1.6], [.15, 1.72], [.1, 1.82], [.045, 1.86], [.045, 1.92], [0, 1.92]], 20, { at: [...L, 0] });
  b.add(new THREE.SphereGeometry(.078, 16, 12), { at: [...L, 1.98], scale: [1, 1, 1.2] });
  for (let i = 0; i < 7; i++) { const a = (i - 3) * .42; b.rod([L[0] + Math.sin(a) * .07, L[1], 2.03 + Math.cos(a) * .03], [L[0] + Math.sin(a) * .2, L[1], 2.05 + Math.cos(a) * .15], .011); }
  b.rod([L[0] - .11, L[1], 1.74], [L[0] - .23, L[1], 2.27], .042); b.cone(L[0] - .235, L[1], .07, .03, .07, 2.27, 12); b.add(new THREE.SphereGeometry(.05, 12, 10), { at: [L[0] - .235, L[1], 2.4], scale: [1, 1, 1.5] });
  b.add(new THREE.BoxGeometry(.15, .05, .24), { at: [L[0] + .17, L[1] - .1, 1.55], rot: [.2, .15, 0] });
  return b.done();
}

function tokyo() {
  const b = builder();
  // le Fuji, au fond
  const F = [1.7, 3.4], peak = (a) => 2.72 + .05 * Math.sin(a * 5) + .04 * Math.sin(a * 9 + 1);
  const rim = (u, r) => { const a = u * 2 * Math.PI; return [a, r * (1 + .05 * Math.sin(a * 7) + .03 * Math.sin(a * 13 + 2))]; };
  const slope = (r) => .5 * (3.6 - r) ** 2 / 3.6 * (2.72 / 1.42);
  const at = (u, r) => { const [a, q] = rim(u, r); return V(F[0] + Math.cos(a) * q, F[1] + Math.sin(a) * q, Math.min(peak(a), slope(r))); };
  const snow = (u) => 1.12 + .17 * Math.abs(Math.sin(u * 2 * Math.PI * 5.5)) + .07 * Math.sin(u * 2 * Math.PI * 9);
  b.surface((u, v) => at(u, .34 + (snow(u) - .34) * (1 - v)), 160, 14);
  b.surface((u, v) => at(u, snow(u) + (3.6 - snow(u)) * (1 - v)), 160, 24, { tone: .85 });
  b.surface((u, v) => { const [a, q] = rim(u, .34); return V(F[0] + Math.cos(a) * q * v, F[1] + Math.sin(a) * q * v, peak(a) - .16 * (1 - v)); }, 60, 3);
  // le torii, les pieds dans l'eau
  const T = [-1.45, -.35];
  for (const s of [-1, 1]) {
    b.rod([T[0] + s * .78, T[1], -.2], [T[0] + s * .68, T[1], 1.68], .085);
    b.cone(T[0] + s * .77, T[1], .13, .15, .16, 0, 16);
    for (const d of [-.3, .3]) { b.rod([T[0] + s * .77, T[1] + d, -.2], [T[0] + s * .75, T[1] + d, .72], .045); b.box(T[0] + s * .755, T[1] + d / 2, .05, .34, .07, .5); }
  }
  b.box(...T, 1.82, .11, .12, 1.26); b.box(...T, .16, .12, .26, 1.38);
  const beam = (w, z, h, d, up) => { // linteau qui se relève aux bouts
    for (const [f, o] of [[(u, v) => [d, v * h], 0], [(u, v) => [-d, (1 - v) * h], 0], [(u, v) => [(1 - 2 * v) * d, h], 0], [(u, v) => [(2 * v - 1) * d, 0], 0]])
      b.surface((u, v) => { const x = 2 * u - 1, [y, q] = f(u, v); return V(T[0] - x * w * (1 + q * .25), T[1] + y, z + q + up * x * x * Math.abs(x)); }, 30, 1);
    for (const s of [-1, 1]) b.box(T[0] + s * (w * 1.01), T[1], .02, d * 2, h, z + up);
  };
  beam(1.12, 1.62, .11, .09, .14); beam(1.26, 1.73, .11, .15, .17);
  // une pagode
  const P = [-3.6, 2.1];
  for (let i = 0; i < 5; i++) {
    const s = .92 - i * .11, z = .1 + i * .44;
    b.box(...P, s * .62, s * .62, .32, z);
    b.surface((u, v) => { // toit aux coins relevés
      const a = u * 2 * Math.PI - Math.PI / 4, c = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))), corner = (1 / c - 1) / .414, r = s * (.22 + .5 * (1 - v)) / c;
      return V(P[0] + Math.cos(a) * r, P[1] + Math.sin(a) * r, z + .3 + .2 * v ** 1.5 + .07 * corner ** 3 * (1 - v));
    }, 64, 6, { tone: .55 });
    b.surface((u, v) => { const a = u * 2 * Math.PI - Math.PI / 4, c = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))), corner = (1 / c - 1) / .414, r = s * .72 / c * v; return V(P[0] + Math.cos(a) * r, P[1] + Math.sin(a) * r, z + .29 + .07 * corner ** 3 * v); }, 64, 2, { tone: .3 });
  }
  b.cone(...P, .008, .035, .6, 2.42, 8);
  b.box(...P, .95, .95, .1);
  return b.done();
}

function sydney() {
  const b = builder(), flat = { tone: .25 };
  // l'Opéra : chaque voile est une paire de triangles de sphère qui se rejoignent sur l'arête
  const hall = (ox, oy, turn, k) => {
    const c = Math.cos(turn), s = Math.sin(turn);
    const put = (p) => V(ox + (c * p.x - s * p.y) * k, oy + (s * p.x + c * p.y) * k, .3 + p.z * k);
    const sail = (x0, len, h, w, dir) => {
      const ridge = (u) => { const a = .28 + u * 1.02; return V(x0 + dir * len * (1.02 - Math.cos(a) * 1.06), 0, h * (Math.sin(a) - .2) / .762); };
      for (const side of [-1, 1]) {
        const foot = V(x0 + dir * len * .42, side * w, 0);
        const f = (u, v) => { const r = ridge(u).lerp(foot, 1 - v), q = Math.sin(Math.PI * v) * w * .34; return put(r.add(V(-dir * q * .15, side * q, q * .35))); };
        b.surface((u, v) => f(side * dir > 0 ? u : 1 - u, v), 24, 14);
        // le verre, en retrait dans l'ouverture
        b.surface((u, v) => put(ridge(.93).lerp(V(x0 + dir * len * .5, side * w * .86, 0), 1 - v).lerp(V(x0 + dir * len * .52, 0, 0), u)), 2, 6, { tone: 1 });
      }
    };
    sail(-1.5, 1.15, 1.0, .5, 1); sail(-.72, 1.5, 1.62, .66, 1); sail(.42, 1.25, 1.12, .52, 1); sail(-1.32, .8, .66, .4, -1);
  };
  b.box(-.75, -.1, 4.1, 2.1, .16, 0, flat); b.box(-.75, -.05, 3.7, 1.8, .16, .16, flat);
  hall(-.5, -.52, -.12, .92); hall(-.85, .5, .06, 1.08);
  // le pont du port
  const y = 3.2, x0 = 1.9, S = 2.9, arc = (x, h, z) => z + h * (1 - x * x);
  for (const d of [-.16, .16]) {
    for (let i = 0; i < 22; i++) {
      const p = -1 + i / 11, q = -1 + (i + 1) / 11;
      b.rod([x0 + p * S, y + d, arc(p, 1.62, .18)], [x0 + q * S, y + d, arc(q, 1.62, .18)], .04);
      b.rod([x0 + p * S, y + d, arc(p, 1.52, .5)], [x0 + q * S, y + d, arc(q, 1.52, .5)], .04);
      b.rod([x0 + p * S, y + d, arc(p, 1.62, .18)], [x0 + q * S, y + d, arc(q, 1.52, .5)], .018);
      b.rod([x0 + p * S, y + d, .72], [x0 + p * S, y + d, arc(p, 1.62, .18)], .014);
    }
  }
  b.box(x0, y, 8.6, .46, .09, .68);
  for (const s of [-1, 1]) for (const d of [-.36, .36]) { b.box(x0 + s * 3.02, y + d, .3, .24, 1.42); b.box(x0 + s * 3.02, y + d, .36, .3, .08, 1.42); }
  return b.done();
}

function rome() {
  const b = builder(), A = 2.0, B = 1.62;
  // le Colisée : trois étages d'arcades, l'attique d'un seul côté
  const ring = (k, z0, z1, a0, a1, o, top) => b.surface((u, v) => { const a = a0 + (a1 - a0) * u; return V(Math.cos(a) * A * k, Math.sin(a) * B * k, z0 + (Math.min(z1, top ? top(a) : 9) - z0) * v); }, 200, 1, o);
  const flat = (k0, k1, z, a0, a1, o) => b.surface((u, v) => { const a = a0 + (a1 - a0) * u, k = k0 + (k1 - k0) * v; return V(Math.cos(a) * A * k, Math.sin(a) * B * k, z); }, 200, 1, o);
  const P2 = Math.PI * 2, from = .62, to = 4.35, h = .44, gap = .05;
  for (let i = 0; i < 2; i++) { ring(.86, i * (h + gap), i * (h + gap) + h, 0, P2, { kind: 2 }); ring(.875, i * (h + gap) + h, (i + 1) * (h + gap), 0, P2); }
  flat(.86, .7, 2 * (h + gap), P2, 0);
  for (let i = 0; i < 3; i++) { ring(1, i * (h + gap), i * (h + gap) + h, from, to, { kind: 3 }); ring(1.02, i * (h + gap) + h, (i + 1) * (h + gap), from, to); }
  ring(1, 3 * (h + gap), 3 * (h + gap) + .38, from, to, { kind: 4 }); ring(1.02, 3 * (h + gap) + .38, 3 * (h + gap) + .44, from, to);
  ring(.9, 0, 3 * (h + gap) + .44, to, from, { tone: .15 }); flat(1.02, .9, 3 * (h + gap) + .44, to, from);
  for (const a of [from, to]) for (const s of [1, -1]) b.surface((u, v) => { const k = .88 + .14 * (s > 0 ? u : 1 - u), z = v * (3 * (h + gap) + .44); return V(Math.cos(a) * A * k, Math.sin(a) * B * k, z); }, 1, 1);
  // les gradins et l'arène
  b.surface((u, v) => { const a = -u * P2, k = .42 + .3 * v; return V(Math.cos(a) * A * k, Math.sin(a) * B * k, .1 + .84 * v); }, 120, 8, { tone: .3 });
  flat(.42, 0, .12, P2, 0, { tone: .5 });
  return b.done();
}

// nom -> [géométrie, latitude, longitude, échelle, cap de la caméra pour lequel il est construit (degrés)]
export const PLACES = { newYork: [newYork, 40.7, -74.0], tokyo: [tokyo, 35.5, 139.8], sydney: [sydney, -33.86, 151.2], rome: [rome, 41.9, 12.5] };
