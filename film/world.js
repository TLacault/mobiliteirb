// La mer, les points de terre, le point blanc et son sillage. Tout est une fonction pure de l'état reçu par draw().
// Repère local : x = est, y = nord, z = haut, origine au point du globe reçu dans s.at. Rayon de la Terre : 100 unités.
import * as THREE from "./runtime/hero3d/vendor/three.module.js";
import { PLACES } from "./places.js";

export const R = 100;
const HALF = 15; // demi-côté de la zone où l'eau est simulée
const N = 150; // impulsions par sillage
const rad = Math.PI / 180;

const dir3 = (lat, lng) => {
  const a = lat * rad, o = lng * rad;
  return [Math.cos(a) * Math.cos(o), Math.cos(a) * Math.sin(o), Math.sin(a)];
};
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** base est, nord, haut du plan tangent en un point */
const basis = (lat, lng) => {
  const up = dir3(lat, lng), east = [-Math.sin(lng * rad), Math.cos(lng * rad), 0];
  return [east, [up[1] * east[2] - up[2] * east[1], up[2] * east[0] - up[0] * east[2], up[0] * east[1] - up[1] * east[0]], up];
};
const into = (B, d) => B.map((e) => dot3(e, d));
/** lat, lng -> coordonnées à plat autour d'un centre (projection azimutale équidistante) */
export const flat = (center, lat, lng) => {
  const [x, y, z] = into(basis(...center), dir3(lat, lng));
  const a = Math.acos(Math.min(1, z)), s = Math.sin(a) || 1;
  return [(x / s) * a * R, (y / s) * a * R];
};
/** coordonnées à plat -> point 3D à la surface */
export const lift = (x, y, h = 0) => {
  const l = Math.hypot(x, y), a = l / R, s = l ? Math.sin(a) / l : 0;
  return new THREE.Vector3(x * s * (R + h), y * s * (R + h), Math.cos(a) * (R + h) - R);
};

const COMMON = /* glsl */ `
  precision highp float;
  const float R = 100.0;
  const float HALF = ${HALF.toFixed(1)};
  uniform sampler2D uSea;
  uniform float uT, uFlat, uAway, uRing;
  uniform vec3 uEye;
  const vec3 KEY = normalize(vec3(-0.50, 0.62, 0.60));
  const vec3 PALE = vec3(0.953, 0.984, 0.969);
  vec3 onSphere(vec2 p, float h) {
    float l = length(p), a = l / R;
    vec2 d = l > 0.0 ? p / l : vec2(0.0);
    return vec3(d * sin(a) * (R + h), cos(a) * (R + h) - R);
  }
  float inside(vec2 p) { vec2 q = abs(p) / HALF; return 1.0 - smoothstep(0.82, 0.98, max(q.x, q.y)); }
  vec4 sea(vec2 p) { return textureLod(uSea, p / HALF * 0.5 + 0.5, 0.0) * inside(p); }
  float swell(vec2 p) {
    return 0.020 * sin(dot(p, vec2(0.9, 0.5)) - uT * 1.1) + 0.014 * sin(dot(p, vec2(-0.6, 1.3)) - uT * 1.4)
         + 0.009 * sin(dot(p, vec2(2.1, 0.7)) + uT * 1.9);
  }
  float keyLight(vec3 n) { return smoothstep(-0.45, 1.0, dot(n, KEY)); }
`;

// Hauteur de l'eau : somme d'ondes de Cauchy-Poisson, une par point du trajet déjà parcouru
const SEA = /* glsl */ `
  precision highp float;
  uniform vec4 uS[${N}]; // x, y, âge, force
  uniform vec4 uF[${N}]; // écume, demi-largeur, -, -
  uniform int uCount;
  uniform float uSigma;
  varying vec2 vUv;
  void main() {
    vec2 p = (vUv * 2.0 - 1.0) * ${HALF.toFixed(1)};
    float h = 0.0, foam = 0.0;
    const float g = 46.0;
    for (int i = 0; i < ${N}; i++) {
      if (i >= uCount) break;
      vec4 s = uS[i];
      vec2 d = p - s.xy;
      float r2 = dot(d, d), r = sqrt(r2 + 0.02), a = s.z;
      float ph = g * a * a / (4.0 * r), k = ph / r;
      float ks = k * uSigma;
      if (ks < 2.6 && ph > 0.25) {
        float amp = pow(k, 1.75) / sqrt(a * r) * exp(-ks * ks) * smoothstep(0.25, 1.6, ph);
        h += s.w * amp * sin(ph);
      }
      float w = uF[i].y;
      foam += uF[i].x * exp(-r2 / (w * w)) / w;
    }
    gl_FragColor = vec4(h, foam, 0.0, 1.0);
  }`;

const WATER_V = /* glsl */ `
  varying vec2 vP; varying vec3 vW; varying float vAng;
  void main() {
    vP = position.xy; vAng = length(position.xy) / R;
    float h = sea(vP).r + swell(vP) * inside(vP);
    vW = onSphere(vP, h * (1.0 - uFlat));
    gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
  }`;

const WATER_F = /* glsl */ `
  uniform sampler2D uText;
  uniform vec4 uTextBox; // centre, demi-tailles
  uniform vec2 uTextRot; // cos, sin
  uniform vec4 uBead, uPage; uniform vec2 uPageRot; uniform vec2 uPageHalf;
  uniform float uFar;
  varying vec2 vP; varying vec3 vW; varying float vAng;
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) { return 0.55 * noise(p) + 0.3 * noise(p * 2.1 + 7.0) + 0.15 * noise(p * 4.3 + 3.0); }
  vec3 sky(vec3 r) {
    float up = clamp(r.z, 0.0, 1.0);
    vec3 c = mix(vec3(0.90, 0.97, 0.935), vec3(0.42, 0.80, 0.63), smoothstep(0.0, 0.75, up));
    float box = smoothstep(0.80, 0.97, dot(r, KEY));       // grande source douce
    return c + vec3(0.55, 0.6, 0.55) * box;
  }
  void main() {
    vec3 up = normalize(vW + vec3(0.0, 0.0, R));
    vec3 e = normalize(vec3(1.0, 0.0, 0.0) - up * up.x), n = cross(up, e);
    float px = max(length(fwidth(vP)), 0.001);
    float d = max(0.03, px);
    vec2 g = vec2(sea(vP + vec2(d, 0)).r - sea(vP - vec2(d, 0)).r, sea(vP + vec2(0, d)).r - sea(vP - vec2(0, d)).r) / (2.0 * d);
    // clapot fin, effacé dès qu'il devient plus petit qu'un pixel
    float fine = 1.0 - smoothstep(0.02, 0.12, px);
    vec2 q = vP * 3.2 + vec2(uT * 0.25, -uT * 0.18), q2 = vP * 7.0 - vec2(uT * 0.3, uT * 0.22);
    vec2 rip = 0.055 * (vec2(noise(q + 0.1) - noise(q - 0.1), noise(q + vec2(31.1, 7.2)) - noise(q + vec2(30.9, 7.0))) / 0.2)
             + 0.03 * vec2(noise(q2) - 0.5, noise(q2 + 19.0) - 0.5);
    vec2 sw = vec2(0.020 * 0.9 * cos(dot(vP, vec2(0.9, 0.5)) - uT * 1.1) - 0.014 * 0.6 * cos(dot(vP, vec2(-0.6, 1.3)) - uT * 1.4),
                   0.020 * 0.5 * cos(dot(vP, vec2(0.9, 0.5)) - uT * 1.1) + 0.014 * 1.3 * cos(dot(vP, vec2(-0.6, 1.3)) - uT * 1.4));
    vec2 slope = (g * 1.15 + (rip + sw) * fine) * (1.0 - uFlat);
    vec3 nn = normalize(up - e * slope.x - n * slope.y);
    vec3 v = normalize(uEye - vW);
    float nv = clamp(dot(nn, v), 0.0, 1.0);
    float light = keyLight(mix(nn, up, 0.35));
    vec4 s = sea(vP);

    vec3 body = mix(vec3(0.027, 0.157, 0.114), vec3(0.060, 0.430, 0.292), light * light);
    body += vec3(0.05, 0.26, 0.17) * clamp(s.r * 2.2, 0.0, 1.0) * (1.0 - uFlat);   // la crête laisse passer la lumière
    float fres = 0.03 + 0.97 * pow(1.0 - nv, 4.2);
    vec3 r = reflect(-v, nn);
    vec3 c = mix(body, sky(r), fres * mix(0.92, 0.75, uFar));
    float sp = pow(clamp(dot(nn, normalize(v + KEY)), 0.0, 1.0), 260.0);
    c += vec3(0.95, 1.0, 0.97) * sp * 0.3 * fine;

    // contact du point sur l'eau
    vec2 bd = vP - uBead.xy;
    float br = length(bd) / max(uBead.z, 0.001);
    c *= 1.0 - 0.55 * uBead.w * exp(-br * br * 0.55);

    // ombre de la page
    vec2 pd = vP - uPage.xy - vec2(0.10, -0.14);
    pd = vec2(uPageRot.x * pd.x + uPageRot.y * pd.y, -uPageRot.y * pd.x + uPageRot.x * pd.y);
    vec2 pq = abs(pd) - uPageHalf;
    float ps = length(max(pq, 0.0));
    c *= 1.0 - 0.42 * uPage.w * exp(-ps * ps * 14.0);

    // écume
    float grain = fbm(vP * 9.0 + s.r * 3.0);
    float fo = clamp(s.g, 0.0, 1.6);
    float foam = smoothstep(0.62 - fo * 0.62, 0.95 - fo * 0.55, grain) * smoothstep(0.02, 0.35, fo);
    c = mix(c, mix(vec3(0.50, 0.91, 0.725), vec3(0.96, 1.0, 0.98), clamp(fo * 0.75, 0.0, 1.0)), foam * (1.0 - uFlat) * 0.94);

    // les lettres sont posées sur l'eau : les vagues les déforment
    vec2 tp = vP - uTextBox.xy + slope * 0.32;
    tp = vec2(uTextRot.x * tp.x + uTextRot.y * tp.y, -uTextRot.y * tp.x + uTextRot.x * tp.y) / uTextBox.zw;
    float ta = texture2D(uText, tp * 0.5 + 0.5).a;           // hors du test : sinon un liseré apparaît au bord
    if (max(abs(tp.x), abs(tp.y)) < 0.995) {
      vec3 ink = mix(vec3(0.97, 1.0, 0.985), sky(r), 0.18) * (0.86 + 0.18 * light) - clamp(-s.r * 0.5, 0.0, 0.2);
      c = mix(c, ink, ta);
    }

    vec3 disc = mix(c, vec3(0.043, 0.353, 0.235), uFlat);  // #0b5a3c, le disque du logo
    // au loin, l'air clair mange l'horizon
    float haze = smoothstep(8.0, 52.0, distance(uEye, vW) - uAway) * (1.0 - uFar);
    gl_FragColor = vec4(mix(disc, vec3(0.90, 0.968, 0.935), haze * 0.9), 1.0);
  }`;

const DOT_V = /* glsl */ `
  attribute vec3 aDir;
  uniform mat3 uBasis; uniform vec4 uClear; uniform vec2 uTextRot; uniform float uClearOn, uDots;
  varying vec3 vC; varying float vFog; varying float vSide;
  void main() {
    vec3 up = uBasis * aDir;
    float ang = acos(clamp(up.z, -1.0, 1.0)), sl = length(up.xy);
    vec2 p = sl > 0.0 ? up.xy / sl * ang * R : vec2(0.0);
    float H = sea(p).r, dd = 0.12;
    vec2 g = inside(p) * vec2(sea(p + vec2(dd, 0)).r - sea(p - vec2(dd, 0)).r, sea(p + vec2(0, dd)).r - sea(p - vec2(0, dd)).r) / (2.0 * dd);
    vec2 tq = p - uClear.xy;
    tq = abs(vec2(uTextRot.x * tq.x + uTextRot.y * tq.y, -uTextRot.y * tq.x + uTextRot.x * tq.y)) - uClear.zw;
    float keep = mix(1.0, smoothstep(-0.05, 0.75, max(tq.x, tq.y)), uClearOn);
    float size = keep * uDots;
    vec3 e = normalize(vec3(1.0, 0.0, 0.0) - up * up.x), n = cross(up, e);
    vec3 nn = normalize(up - e * g.x * 1.1 - n * g.y * 1.1);
    vec3 ee = normalize(e - nn * dot(e, nn)), nw = cross(nn, ee);
    vec2 push = g * 0.30;
    vec3 c = up * (R + H * 1.25 + swell(p) * inside(p)) - vec3(0.0, 0.0, R) - e * push.x - n * push.y;
    vec3 w = c + (ee * position.x + nw * position.y) * size + nn * (position.z * size);
    vSide = smoothstep(0.02, 0.06, position.z);
    float light = keyLight(nn);
    float hot = clamp(abs(H) * 2.4 + length(g) * 0.55, 0.0, 1.0);
    vC = mix(vec3(0.345, 0.788, 0.588) * (0.42 + 0.78 * light), vec3(0.86, 1.0, 0.94), hot);
    vC = mix(vC * 0.45, vC, vSide);
    vFog = smoothstep(8.0, 52.0, distance(uEye, w) - uAway);
    gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
    if (size < 0.01) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  }`;
const DOT_F = /* glsl */ `
  uniform float uFar; varying vec3 vC; varying float vFog;
  void main() { gl_FragColor = vec4(mix(vC, vec3(0.90, 0.968, 0.935), vFog * 0.9 * (1.0 - uFar)), 1.0); }`;

const BEAD_V = /* glsl */ `
  uniform vec4 uBead;
  varying vec3 vN; varying vec3 vW;
  void main() {
    vec3 c = onSphere(uBead.xy, sea(uBead.xy).r * 0.8 + uBead.z * 0.62);
    vN = position; vW = c + position * uBead.z * uBead.w;
    gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
  }`;
const BEAD_F = /* glsl */ `
  varying vec3 vN; varying vec3 vW;
  void main() {
    vec3 n = normalize(vN), v = normalize(uEye - vW);
    float l = keyLight(n);
    vec3 c = mix(vec3(0.42, 0.74, 0.60), vec3(1.0), smoothstep(0.05, 0.62, l));
    c = mix(c, vec3(0.30, 0.66, 0.50), 0.55 * smoothstep(0.1, -0.8, n.z));
    c += pow(clamp(dot(n, normalize(v + KEY)), 0.0, 1.0), 60.0) * 0.5;
    c = mix(c, vec3(0.93, 1.0, 0.97), 0.5 * pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.0));
    gl_FragColor = vec4(c, 1.0);
  }`;

const PAGE_V = /* glsl */ `
  uniform vec4 uPage; uniform vec2 uPageRot;
  varying vec2 vUv; varying vec3 vN; varying vec3 vW;
  vec3 at(vec2 q) {
    vec2 p = uPage.xy + vec2(uPageRot.x * q.x - uPageRot.y * q.y, uPageRot.y * q.x + uPageRot.x * q.y);
    float bow = 0.030 * q.y * q.y * uPage.z;                 // les bords se relèvent un peu, comme une coque
    return onSphere(p, sea(p).r * 0.55 + swell(p) * 1.6 + 0.07 + bow);
  }
  void main() {
    vUv = uv; vW = at(position.xy);
    vN = normalize(cross(at(position.xy + vec2(0.05, 0.0)) - vW, at(position.xy + vec2(0.0, 0.05)) - vW));
    gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
  }`;
const PAGE_F = /* glsl */ `
  uniform sampler2D uPaper; uniform vec4 uPage;
  varying vec2 vUv; varying vec3 vN; varying vec3 vW;
  void main() {
    if (uPage.w < 0.01) discard;
    vec3 n = normalize(vN), v = normalize(uEye - vW);
    vec3 c = texture2D(uPaper, vUv).rgb * (0.80 + 0.24 * keyLight(n));
    c += 0.10 * pow(clamp(dot(n, normalize(v + KEY)), 0.0, 1.0), 30.0);
    gl_FragColor = vec4(c, 1.0);
  }`;

// Les villes : volumes blancs posés sur la terre, que la houle soulève. uShade = 1 : la même forme, écrasée en ombre.
const PLACE_V = /* glsl */ `
  attribute vec2 aMat;
  uniform vec4 uBase; uniform float uShade; // uBase : position à plat, enfoncement, échelle
  varying vec3 vN; varying vec3 vL; varying vec3 vW; varying vec2 vUv; varying vec2 vMat;
  const vec3 SUN = normalize(vec3(-0.62, -0.42, 0.66));
  void main() {
    vN = normal; vUv = uv; vMat = aMat; vL = position;
    vec3 q = position * uBase.w; q.z -= uBase.z;
    float h = sea(uBase.xy).r;
    if (uShade > 0.5) { float z = max(q.z, 0.0); q = vec3(q.xy - SUN.xy / SUN.z * z * 0.8, 0.13); }
    q.z += h * 0.9;
    vW = (modelMatrix * vec4(q, 1.0)).xyz;
    gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
  }`;
const PLACE_F = /* glsl */ `
  uniform float uShade, uFar; uniform vec4 uBase;
  varying vec3 vN; varying vec3 vL; varying vec3 vW; varying vec2 vUv; varying vec2 vMat;
  const vec3 SUN = normalize(vec3(-0.62, -0.42, 0.66));
  float arch(vec2 uv, float n, float w, float top) {
    vec2 c = vec2(fract(uv.x * n) - 0.5, uv.y);
    float e = fwidth(c.y) + 0.01, x = abs(c.x) / w, roof = top + 0.24 * sqrt(max(0.0, 1.0 - x * x));
    float fx = fwidth(uv.x * n);
    return (1.0 - smoothstep(w - fx, w + fx, abs(c.x))) * (1.0 - smoothstep(roof - e, roof + e, c.y)) * smoothstep(0.06 - e, 0.06 + e, c.y);
  }
  void main() {
    if (uShade > 0.5) { if (vL.z * uBase.w < uBase.z) discard; gl_FragColor = vec4(0.0, 0.10, 0.07, 0.42); return; }
    vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
    float l = smoothstep(-0.55, 0.95, dot(n, SUN));
    vec3 c = mix(vec3(0.27, 0.58, 0.45), vec3(1.0), l) * (0.90 + 0.10 * smoothstep(0.0, 0.8, vL.z));
    c = mix(c, c * vec3(0.22, 0.66, 0.47), vMat.y);
    vec3 dark = vec3(0.09, 0.33, 0.24);
    if (vMat.x > 3.5) c = mix(c, dark, 0.85 * arch(vUv * vec2(1.0, 1.0), 26.0, 0.13, 0.42));
    else if (vMat.x > 2.5) c = mix(c, dark, 0.9 * arch(vUv, 26.0, 0.30, 0.52));
    else if (vMat.x > 1.5) c = mix(c, dark, 0.8 * arch(vUv, 44.0, 0.30, 0.52));
    else if (vMat.x > 0.5 && abs(n.z) < 0.6) {
      float side = abs(n.x) > abs(n.y) ? vL.y : vL.x;
      vec2 g = vec2(side * 13.0, vL.z * 9.0), w = fwidth(g), f = abs(fract(g) - 0.5);
      float win = (1.0 - smoothstep(0.24 - w.x, 0.24 + w.x, f.x)) * (1.0 - smoothstep(0.30 - w.y, 0.30 + w.y, f.y));
      c = mix(c, c * vec3(0.42, 0.70, 0.58), win * (1.0 - smoothstep(0.5, 1.4, max(w.x, w.y))));
    }
    float fog = smoothstep(8.0, 52.0, distance(uEye, vW) - uAway) * (1.0 - uFar);
    gl_FragColor = vec4(mix(c, vec3(0.90, 0.968, 0.935), fog * 0.9), 1.0);
  }`;

// Fond : ciel menthe très pâle, halo autour du globe
const BG_F = /* glsl */ `
  uniform mat4 uInv; varying vec2 vUv;
  uniform float uFar; uniform vec2 uRingAt;
  void main() {
    vec4 q = uInv * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
    vec3 d = normalize(q.xyz / q.w - uEye), o = uEye + vec3(0.0, 0.0, R);
    float b = dot(o, d);
    float m = length(o - d * b) - R;                          // distance du rayon au bord du globe
    float halo = exp(-max(m, 0.0) / mix(3.0, 13.0, uFar));
    vec3 c = mix(PALE, vec3(0.50, 0.88, 0.70), halo * mix(0.10, 0.42, uFar) * (1.0 - uFlat));
    // le point touche l'eau : une dernière onde part du logo
    vec2 rp = (vUv - 0.5 - uRingAt) * vec2(16.0 / 9.0, 1.0);
    float rr = length(rp), front = uRing * 0.62, tail = rr - front;
    float wv = sin(tail * 46.0) * exp(-tail * tail * (tail > 0.0 ? 900.0 : 22.0)) * exp(-uRing * 0.55) * smoothstep(0.0, 0.12, uRing);
    c = mix(c, wv > 0.0 ? vec3(1.0) : vec3(0.498, 0.91, 0.725), abs(wv) * (wv > 0.0 ? 0.9 : 0.42));
    gl_FragColor = vec4(c, 1.0);
  }`;

const image = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

export async function createWorld(canvas, W, H) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, stencil: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(devicePixelRatio);
  renderer.setSize(W, H, false);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // les shaders écrivent déjà en sRGB
  renderer.autoClear = false;
  const gl = renderer.getContext(), dbg = gl.getExtension("WEBGL_debug_renderer_info");
  window.__gpu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : "?";

  const target = new THREE.WebGLRenderTarget(1024, 1024, { type: THREE.HalfFloatType, depthBuffer: false });
  const u = {
    uSea: { value: target.texture }, uT: { value: 0 }, uAway: { value: 0 }, uRing: { value: 0 }, uRingAt: { value: new THREE.Vector2() }, uFlat: { value: 0 }, uFar: { value: 0 }, uEye: { value: new THREE.Vector3() },
    uText: { value: null }, uTextBox: { value: new THREE.Vector4(0, 0, 1, 1) }, uTextRot: { value: new THREE.Vector2(1, 0) },
    uClear: { value: new THREE.Vector4() }, uBasis: { value: new THREE.Matrix3() }, uClearOn: { value: 0 }, uDots: { value: 1 },
    uBead: { value: new THREE.Vector4() }, uPage: { value: new THREE.Vector4() }, uPageRot: { value: new THREE.Vector2(1, 0) },
    uPageHalf: { value: new THREE.Vector2(1, 1.414) }, uPaper: { value: null }, uInv: { value: new THREE.Matrix4() },
  };
  const mat = (vertexShader, fragmentShader, extra) =>
    new THREE.ShaderMaterial({ uniforms: u, vertexShader: COMMON + vertexShader, fragmentShader: COMMON + fragmentShader, ...extra });
  const QUAD = `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }`;

  // 1. la simulation
  const seaU = {
    uS: { value: Array.from({ length: N }, () => new THREE.Vector4()) },
    uF: { value: Array.from({ length: N }, () => new THREE.Vector4()) },
    uCount: { value: 0 }, uSigma: { value: 0.1 },
  };
  const flatCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const seaScene = new THREE.Scene();
  const quad = new THREE.PlaneGeometry(2, 2);
  const seaQuad = new THREE.Mesh(quad, new THREE.ShaderMaterial({ uniforms: seaU, vertexShader: QUAD, fragmentShader: SEA, depthTest: false }));
  seaQuad.frustumCulled = false;
  seaScene.add(seaQuad);

  // 2. le monde
  const scene = new THREE.Scene();
  const bg = new THREE.Mesh(quad, mat(QUAD, BG_F, { depthTest: false, depthWrite: false }));
  bg.renderOrder = -1;
  const rings = 620, segs = 720, pos = [], idx = [];
  for (let i = 0; i <= rings; i++) {
    const a = i <= 470 ? (i / 470) * 0.165 : 0.165 + ((i - 470) / 150) ** 1.6 * 2.1;
    for (let j = 0; j < segs; j++) pos.push(Math.cos((j / segs) * 2 * Math.PI) * a * R, Math.sin((j / segs) * 2 * Math.PI) * a * R, 0);
  }
  for (let i = 0; i < rings; i++)
    for (let j = 0; j < segs; j++) {
      const a = i * segs + j, b = i * segs + ((j + 1) % segs), c = a + segs, d = b + segs;
      idx.push(a, c, b, b, c, d);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  const water = new THREE.Mesh(geo, mat(WATER_V, WATER_F));

  const land = await image("./assets/land.png");
  const cv = Object.assign(document.createElement("canvas"), { width: land.width, height: land.height });
  const cx = cv.getContext("2d", { willReadFrequently: true });
  cx.drawImage(land, 0, 0);
  const px = cx.getImageData(0, 0, land.width, land.height).data;
  const TOTAL = 300000, dirs = [];
  for (let i = 0; i < TOTAL; i++) { // même spirale de Fibonacci que le globe de l'app
    const lat = Math.asin(1 - (2 * (i + 0.5)) / TOTAL) / rad, lng = ((i * 137.50776405) % 360) - 180;
    const x = Math.floor(((lng + 180) / 360) * land.width), y = Math.floor(((90 - lat) / 180) * land.height);
    if (lat < -60 || px[(y * land.width + x) * 4] < 128) continue;
    dirs.push(...dir3(lat, lng));
  }
  const puck = new THREE.CylinderGeometry(0.2, 0.225, 0.07, 6, 1).rotateX(Math.PI / 2).translate(0, 0, 0.045);
  const dots = new THREE.InstancedBufferGeometry();
  dots.index = puck.index;
  dots.setAttribute("position", puck.getAttribute("position"));
  dots.setAttribute("aDir", new THREE.InstancedBufferAttribute(new Float32Array(dirs), 3));
  const ground = new THREE.Mesh(dots, mat(DOT_V, DOT_F));

  const bead = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat(BEAD_V, BEAD_F));
  const paper = await image("./assets/bilan.png");
  u.uPaper.value = Object.assign(new THREE.Texture(paper), { needsUpdate: true, anisotropy: 16, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const page = new THREE.Mesh(new THREE.PlaneGeometry(2, 2.828, 40, 56), mat(PAGE_V, PAGE_F, { side: THREE.DoubleSide }));
  const places = Object.entries(PLACES).map(([name, [build, lat, lng]]) => {
    const g = build(), base = { value: new THREE.Vector4() };
    const meshes = [0, 1].map((shade) => new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...u, uBase: base, uShade: { value: shade } }, vertexShader: COMMON + PLACE_V, fragmentShader: COMMON + PLACE_F, side: THREE.DoubleSide,
      ...(shade && { transparent: true, depthWrite: false, stencilWrite: true, stencilFunc: THREE.EqualStencilFunc, stencilRef: 0, stencilZPass: THREE.IncrementStencilOp }) })));
    for (const m of meshes) { m.matrixAutoUpdate = false; m.frustumCulled = false; m.renderOrder = 1; scene.add(m); }
    return { name, lat, lng, base, meshes, B: basis(lat, lng) };
  });
  for (const m of [bg, water, ground, bead, page]) { m.frustumCulled = false; scene.add(m); }

  // 3. les lettres
  const tc = Object.assign(document.createElement("canvas"), { width: 2048, height: 1024 });
  const tx = tc.getContext("2d");
  const textMap = new THREE.CanvasTexture(tc);
  Object.assign(textMap, { anisotropy: 16, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, premultiplyAlpha: false });
  u.uText.value = textMap;
  let textKey = "";

  const camera = new THREE.PerspectiveCamera(28, W / H, 0.5, 900);
  const p3 = new THREE.Vector3();

  return {
    camera,
    /** point à plat -> pixels écran */
    project(x, y, h = 0) {
      p3.copy(lift(x, y, h)).project(camera);
      return [(p3.x * 0.5 + 0.5) * W, (0.5 - p3.y * 0.5) * H];
    },
    draw(s) {
      const { cam } = s;
      u.uT.value = s.t; u.uAway.value = cam.d; u.uRing.value = s.ring; u.uRingAt.value.set(cam.sx + 0.045, cam.sy + 0.03); u.uFlat.value = s.flat; u.uFar.value = s.far; u.uDots.value = s.dots;
      const F = basis(...s.at);
      u.uBasis.value.set(...F[0], ...F[1], ...F[2]);
      for (const p of places) {
        const { up = 0, yaw = 0, scale = 1, dx = 0, dy = 0 } = s.places[p.name] ?? {};
        for (const m of p.meshes) m.visible = up > 0.001;
        if (up <= 0.001) continue;
        const [e, n, z] = p.B.map((v) => into(F, v)), c = Math.cos(yaw * rad), k = Math.sin(yaw * rad);
        const X = e.map((v, i) => c * v + k * n[i]), Y = e.map((v, i) => -k * v + c * n[i]);
        const o = z.map((v, i) => v * R + X[i] * dx + Y[i] * dy - (i === 2 ? R : 0));
        for (const m of p.meshes) m.matrix.set(X[0], Y[0], z[0], o[0], X[1], Y[1], z[1], o[1], X[2], Y[2], z[2], o[2], 0, 0, 0, 1);
        const f = flat(s.at, p.lat, p.lng);
        p.base.value.set(f[0] + c * dx - k * dy, f[1] + k * dx + c * dy, (1 - up) * 3.6 * scale, scale);
      }
      // caméra : cible au sol, distance, inclinaison (0 = à la verticale), cap, décalage à l'écran
      const at = lift(cam.x, cam.y).multiplyScalar(1).lerp(new THREE.Vector3(0, 0, -R), cam.core);
      const pi = cam.pitch * rad, ya = cam.yaw * rad;
      camera.up.set(-Math.sin(ya), Math.cos(ya), 0);
      const away = new THREE.Vector3(Math.sin(pi) * Math.sin(ya), -Math.sin(pi) * Math.cos(ya), Math.cos(pi));
      camera.position.copy(at).addScaledVector(away, cam.d);
      camera.lookAt(at);
      camera.near = cam.d * 0.08; camera.far = cam.d * 3 + 400;
      camera.updateMatrixWorld();
      camera.updateProjectionMatrix();
      camera.projectionMatrix.elements[8] = -cam.sx * 2;
      camera.projectionMatrix.elements[9] = -cam.sy * 2;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      u.uEye.value.copy(camera.position);
      u.uInv.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);

      s.wake.slice(0, N).forEach((w, i) => { seaU.uS.value[i].set(w.x, w.y, w.age, w.amp); seaU.uF.value[i].set(w.foam, w.width, 0, 0); });
      seaU.uCount.value = Math.min(N, s.wake.length);
      u.uBead.value.set(...s.bead);
      u.uPage.value.set(s.page.x, s.page.y, 1, s.page.on);
      u.uPageRot.value.set(Math.cos(s.page.rot), Math.sin(s.page.rot));
      u.uPageHalf.value.set(1, 1.414);
      page.visible = s.page.on > 0; bead.visible = s.bead[3] > 0.01; ground.visible = s.dots > 0.01;

      if (s.text) {
        const { x, y, w, rot = 0, words, key, clear = 0 } = s.text;
        u.uTextBox.value.set(x, y, w / 2, w / 4);
        u.uTextRot.value.set(Math.cos(rot), Math.sin(rot));
        u.uClear.value.set(x, y, ...(s.text.pad ?? [w / 2, w / 4]));
        u.uClearOn.value = clear;
        if (key !== textKey) {
          textKey = key;
          tx.clearRect(0, 0, 2048, 1024);
          tx.fillStyle = "#fff";
          tx.textBaseline = "alphabetic";
          for (const m of words) {
            tx.globalAlpha = m.a;
            tx.font = `${m.weight ?? 600} ${m.size}px Onest`;
            tx.letterSpacing = `${-0.035 * m.size}px`;
            tx.fillText(m.s, m.x, m.y);
          }
          textMap.needsUpdate = true;
        }
      } else {
        u.uTextBox.value.set(9999, 9999, 1, 1);
        u.uClearOn.value = 0;
      }
      renderer.setRenderTarget(target);
      renderer.render(seaScene, flatCam);
      renderer.setRenderTarget(null);
      renderer.clear();
      renderer.render(scene, camera);
      gl.finish();
    },
    measure(s, size, weight = 600) {
      tx.font = `${weight} ${size}px Onest`;
      tx.letterSpacing = `${-0.035 * size}px`;
      return tx.measureText(s).width;
    },
  };
}
