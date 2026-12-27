<template>
  <div ref="root" class="globe" aria-hidden="true" />
</template>

<script setup>
import Globe from "globe.gl";
import * as THREE from "three";
import gsap from "gsap";

// legs : [{ id, a, b, flies, weight, dim }]   weight : 0 à 1, épaisseur du tracé
// pins : [{ id, name, at, left, count, quiet, active }]   quiet : étiquette au survol seulement
// view : { lat, lng, altitude }  offset : décalage du centre, en fraction de l’écran
const props = defineProps({
  legs: { type: Array, required: true },
  pins: { type: Array, required: true },
  view: { type: Object, required: true },
  offset: { type: Array, default: () => [0, 0] },
  spin: Boolean,
  pickable: Boolean, // les villes deviennent cliquables
});
const emit = defineEmits(["grab", "pick"]);

const BORDEAUX = [44.84, -0.58];
const root = ref(null);
const moves = import.meta.client && matchMedia(MOTION_OK).matches;
const cleanups = [];

onBeforeUnmount(() => cleanups.reverse().forEach((fn) => fn()));

onMounted(async () => {
  await nextTick();
  const el = root.value;
  if (!el) return;

  let globe;
  try {
    globe = new Globe(el, { animateIn: false });
  } catch {
    return; // Pas de WebGL : la page reste lisible sans le globe
  }
  const coords = ([lat, lng], alt = 0) => {
    const { x, y, z } = globe.getCoords(lat, lng, alt);
    return new THREE.Vector3(x, y, z);
  };
  const dir = (at) => coords(at).normalize();

  globe
    .backgroundColor("rgba(0,0,0,0)")
    .showGraticules(false)
    .globeCurvatureResolution(2)
    .atmosphereColor("#5fdba6")
    .atmosphereAltitude(0.16)
    .enablePointerInteraction(false)
    .globeMaterial(sphereMaterial())
    .htmlTransitionDuration(0)
    .htmlLat((d) => d.at[0])
    .htmlLng((d) => d.at[1])
    .htmlAltitude(0.004)
    .htmlElement((d) => d.el)
    .htmlElementVisibilityModifier((pin, visible) => pin.classList.toggle("hidden", !visible))
    .ringLat((d) => d.at[0])
    .ringLng((d) => d.at[1])
    .ringAltitude(0.004)
    .ringColor(() => (t) => `rgba(150, 255, 208, ${(1 - t) * 0.8})`)
    .ringMaxRadius(3.4)
    .ringPropagationSpeed(moves ? 1.6 : 0)
    .ringRepeatPeriod(moves ? 1500 : 0);

  const radius = globe.getGlobeRadius();
  const scene = globe.scene();
  const renderer = globe.renderer();
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));

  const controls = globe.controls();
  controls.enableZoom = false;
  controls.enablePan = false;
  controls.rotateSpeed = 0.5;
  controls.autoRotateSpeed = 0.35;
  // Sur téléphone, un geste vertical fait défiler la page, un geste horizontal tourne le globe
  renderer.domElement.style.touchAction = "pan-y";

  /* ---------- Caméra ---------- */
  const pov = { ...props.view, altitude: props.view.altitude * (moves ? 1.5 : 1) };
  const shift = { x: props.offset[0], y: props.offset[1] };
  const size = { w: 0, h: 0 };

  const applyPov = () => globe.pointOfView(pov, 0);
  const applyShift = () => globe.globeOffset([shift.x * size.w, shift.y * size.h]);
  const fly = (view, duration = 1.9) => {
    Object.assign(pov, globe.pointOfView());
    gsap.to(pov, {
      ...view,
      duration: moves ? duration : 0,
      ease: "power3.inOut",
      overwrite: true,
      onUpdate: applyPov,
    });
  };
  const onGrab = () => {
    gsap.killTweensOf(pov);
    emit("grab");
  };
  controls.addEventListener("start", onGrab);

  const resize = new ResizeObserver(() => {
    size.w = el.clientWidth;
    size.h = el.clientHeight;
    globe.width(size.w).height(size.h);
    applyShift();
  });
  resize.observe(el);

  /* ---------- Continents en points ---------- */
  const land = await landDots(coords, moves);
  if (!root.value) return land?.geometry.dispose();
  if (land) scene.add(land);

  /* ---------- Trajets ---------- */
  const live = new Map();

  function addLeg(leg, delay) {
    const from = dir(leg.a);
    const to = dir(leg.b);
    const angle = from.angleTo(to);
    const height = leg.flies ? 0.03 + angle * 0.22 : 0.006;
    const points = Array.from({ length: 49 }, (_, i) => {
      const t = i / 48;
      const p = from
        .clone()
        .multiplyScalar(Math.sin((1 - t) * angle))
        .addScaledVector(to, Math.sin(t * angle))
        .normalize();
      return p.multiplyScalar(radius * (1.004 + height * Math.sin(Math.PI * t)));
    });
    const curve = new THREE.CatmullRomCurve3(points);
    const material = trailMaterial();
    const trail = new THREE.Mesh(new THREE.TubeGeometry(curve, 120, 0.2 + 0.28 * (leg.weight ?? 0.5), 6), material);
    const tip = new THREE.Mesh(
      new THREE.SphereGeometry(leg.flies ? 0.95 : 0.6, 16, 12),
      new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true }),
    );
    scene.add(trail, tip);

    const u = material.uniforms;
    const item = { trail, tip, u, tweens: [] };
    live.set(leg.id, item);
    u.uDim.value = leg.dim ? 0.22 : 1;
    if (!moves) {
      u.uDrawn.value = 1;
      tip.visible = false;
      return;
    }
    const follow = () => tip.position.copy(curve.getPointAt(u.uHead.value));
    follow();
    tip.scale.setScalar(0.001);
    const run = Math.max(1.1, angle * 1.9);
    // Premier passage : le point trace la route. Ensuite il la reparcourt, suivi de son sillage.
    item.tweens.push(
      gsap
        .timeline({ delay })
        .to(tip.scale, { x: 1, y: 1, z: 1, duration: 0.3 })
        .to([u.uHead, u.uDrawn], { value: 1, duration: run, ease: "power2.inOut", onUpdate: follow }, "<")
        .add(() => leg.flies && ripple(leg.b))
        .add(() => {
          item.tweens.push(
            gsap
              .timeline({ repeat: -1, repeatDelay: 0.5, delay: 0.6 })
              .set(u.uHead, { value: 0 })
              .to(u.uHead, { value: 1, duration: run * 1.5, ease: "sine.inOut", onUpdate: follow })
              .fromTo(tip.scale, { x: 0.001, y: 0.001, z: 0.001 }, { x: 1, y: 1, z: 1, duration: 0.3 }, 0),
          );
        }),
    );
  }

  function removeLeg(id, now) {
    const { trail, tip, u, tweens } = live.get(id);
    live.delete(id);
    tweens.forEach((t) => t.kill());
    const drop = () => {
      scene.remove(trail, tip);
      for (const mesh of [trail, tip]) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    };
    if (now || !moves) return drop();
    gsap.to(tip.material, { opacity: 0, duration: 0.4 });
    gsap.to(u.uFade, { value: 0, duration: 0.45, onComplete: drop });
  }

  function ripple(at) {
    if (!land) return;
    const { uWaveAt, uWave } = land.material.uniforms;
    uWaveAt.value.copy(dir(at));
    gsap.fromTo(uWave, { value: 0 }, { value: 0.75, duration: 2.2, ease: "power2.out", overwrite: true });
  }

  function syncLegs() {
    const wanted = new Set(props.legs.map((l) => l.id));
    [...live.keys()].forEach((id) => wanted.has(id) || removeLeg(id));
    let delay = 0.5;
    for (const leg of props.legs) {
      const known = live.get(leg.id);
      if (known) {
        gsap.to(known.u.uDim, { value: leg.dim ? 0.22 : 1, duration: moves ? 0.35 : 0, overwrite: true });
        known.tip.material.opacity = leg.dim ? 0.25 : 1;
        continue;
      }
      addLeg(leg, delay);
      delay += Math.min(0.9, 3 / props.legs.length);
    }
  }

  /* ---------- Villes ---------- */
  let pinCache = new Map();
  function syncPins() {
    const kept = new Map();
    for (const pin of props.pins) {
      const key = JSON.stringify(pin);
      if (!kept.has(key)) kept.set(key, pinCache.get(key) ?? { at: pin.at, el: pinNode(pin) });
    }
    pinCache = kept;
    const data = [...kept.values()];
    globe.htmlElementsData(data).ringsData(props.pickable ? [] : data);
  }

  function pinNode(pin) {
    const node = document.createElement("div");
    node.className = "pin";
    for (const name of ["left", "quiet", "active"]) node.classList.toggle(name, !!pin[name]);
    const label = document.createElement("span");
    label.textContent = pin.name;
    if (pin.count > 1) {
      const count = document.createElement("b");
      count.textContent = pin.count;
      label.append(count);
    }
    node.append(label);
    if (props.pickable) {
      node.classList.add("pick");
      node.addEventListener("click", () => emit("pick", pin.id));
    }
    return node;
  }

  /* ---------- Liaisons ---------- */
  applyPov();
  fly(props.view, 2.6);
  syncPins();
  syncLegs();
  controls.autoRotate = moves && props.spin;

  const stops = [
    watch(() => props.view, (v) => fly(v)),
    watch(() => props.legs, syncLegs),
    watch(() => props.pins, syncPins),
    watch(() => props.spin, (on) => (controls.autoRotate = moves && on)),
    watch(
      () => props.offset,
      ([x, y]) =>
        gsap.to(shift, {
          x,
          y,
          duration: moves ? 1.9 : 0,
          ease: "power3.inOut",
          overwrite: true,
          onUpdate: applyShift,
        }),
    ),
  ];

  if (land && moves) {
    gsap.to(land.material.uniforms.uReveal, { value: 3.4, duration: 2.8, ease: "power2.inOut" });
  }
  el.classList.add("ready");

  const sight = new IntersectionObserver(([entry]) =>
    entry.isIntersecting ? globe.resumeAnimation() : globe.pauseAnimation(),
  );
  sight.observe(el);

  cleanups.push(() => {
    stops.forEach((stop) => stop());
    sight.disconnect();
    resize.disconnect();
    controls.removeEventListener("start", onGrab);
    gsap.killTweensOf([pov, shift]);
    if (land) {
      gsap.killTweensOf([land.material.uniforms.uReveal, land.material.uniforms.uWave]);
      land.geometry.dispose();
      land.material.dispose();
    }
    [...live.keys()].forEach((id) => removeLeg(id, true));
    globe._destructor?.();
    renderer.dispose();
    renderer.forceContextLoss();
  });
  if (!root.value) cleanups.pop()();
});

/* ---------- Matières ---------- */

// Océan vert profond, éclairé depuis le haut à gauche de l’écran, liseré menthe sur le bord
function sphereMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uDeep: { value: new THREE.Color("#07281d") },
      uLit: { value: new THREE.Color("#0f6a48") },
      uRim: { value: new THREE.Color("#7fe8b9") },
    },
    vertexShader: `
      varying vec3 vN; varying vec3 vV;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uDeep, uLit, uRim; varying vec3 vN; varying vec3 vV;
      void main() {
        float light = smoothstep(-0.55, 1.0, dot(vN, normalize(vec3(-0.55, 0.7, 0.5))));
        float rim = pow(1.0 - max(dot(vN, vV), 0.0), 3.2);
        vec3 c = mix(uDeep, uLit, light * light);
        c = mix(c, uRim, rim * (0.25 + 0.6 * light));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

function trailMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uHead: { value: 0 }, uDrawn: { value: 0 }, uFade: { value: 1 }, uDim: { value: 1 } },
    vertexShader: `
      varying float vT;
      void main() { vT = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float uHead, uDrawn, uFade, uDim; varying float vT;
      void main() {
        if (vT > uDrawn) discard;
        float behind = uHead - vT;
        float wake = behind < 0.0 ? 0.0 : exp(-behind * 5.0);
        gl_FragColor = vec4(mix(vec3(0.21, 0.80, 0.49), vec3(1.0), wake * wake), (0.42 + 0.58 * wake) * uFade * uDim);
        #include <colorspace_fragment>
      }`,
  });
}

async function landDots(coords, animated) {
  const img = new Image();
  img.src = "/globe/land-mask.png";
  try {
    await img.decode();
  } catch {
    return null;
  }
  const canvas = document.createElement("canvas");
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const { data } = ctx.getImageData(0, 0, img.width, img.height);

  // Spirale de Fibonacci : points répartis régulièrement, sans resserrement aux pôles
  const total = innerWidth < 768 ? 42000 : 78000;
  const spots = [];
  for (let i = 0; i < total; i++) {
    const lat = (Math.asin(1 - (2 * (i + 0.5)) / total) * 180) / Math.PI;
    const lng = ((i * 137.50776405) % 360) - 180;
    const x = Math.min(img.width - 1, Math.floor(((lng + 180) / 360) * img.width));
    const y = Math.min(img.height - 1, Math.floor(((90 - lat) / 180) * img.height));
    if (lat > -60 && data[(y * img.width + x) * 4] > 128) spots.push([lat, lng]);
  }

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uReveal: { value: animated ? 0 : 3.4 },
      uOrigin: { value: coords(BORDEAUX).normalize() },
      uWaveAt: { value: coords(BORDEAUX).normalize() },
      uWave: { value: 0.75 },
      uColor: { value: new THREE.Color("#58c996") },
      uGlow: { value: new THREE.Color("#d9ffee") },
    },
    vertexShader: `
      uniform float uReveal, uWave; uniform vec3 uOrigin, uWaveAt;
      varying float vGlow; varying float vLight;
      void main() {
        vec3 d = normalize(instanceMatrix[3].xyz);
        float edge = uReveal - acos(clamp(dot(d, uOrigin), -1.0, 1.0));
        float wave = exp(-pow((acos(clamp(dot(d, uWaveAt), -1.0, 1.0)) - uWave) * 26.0, 2.0)) * (1.0 - uWave / 0.75);
        vGlow = clamp(wave + (1.0 - smoothstep(0.0, 0.35, edge)), 0.0, 1.0);
        vec4 p = instanceMatrix * vec4(position * smoothstep(0.0, 0.25, edge) * (1.0 + wave * 0.7), 1.0);
        p.xyz += d * wave * 1.4;
        vLight = smoothstep(-0.5, 1.0, dot(normalize(normalMatrix * d), normalize(vec3(-0.55, 0.7, 0.5))));
        gl_Position = projectionMatrix * modelViewMatrix * p;
      }`,
    fragmentShader: `
      uniform vec3 uColor, uGlow; varying float vGlow; varying float vLight;
      void main() {
        gl_FragColor = vec4(mix(uColor * (0.38 + 0.8 * vLight), uGlow, vGlow), 1.0);
        #include <colorspace_fragment>
      }`,
  });

  const mesh = new THREE.InstancedMesh(
    new THREE.CircleGeometry(total > 50000 ? 0.4 : 0.54, 6),
    material,
    spots.length,
  );
  const dot = new THREE.Object3D();
  spots.forEach((at, i) => {
    dot.position.copy(coords(at, 0.002));
    dot.lookAt(dot.position.x * 2, dot.position.y * 2, dot.position.z * 2);
    dot.updateMatrix();
    mesh.setMatrixAt(i, dot.matrix);
  });
  mesh.frustumCulled = false;
  return mesh;
}
</script>

<style scoped>
.globe {
  position: absolute;
  inset: 0;
  overflow: hidden;
  opacity: 0;
  cursor: grab;
  transition: opacity 0.9s ease;

  &.ready {
    opacity: 1;
  }
  &:active {
    cursor: grabbing;
  }
}

.globe :deep(.pin) {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 0 0 3px rgb(127 232 185 / 0.4);
  pointer-events: none;
  transition: opacity 0.3s;

  &.hidden {
    opacity: 0;
  }
  & span {
    position: absolute;
    left: 18px;
    top: 50%;
    transform: translateY(-50%);
    padding: 0.28rem 0.7rem;
    border-radius: 999px;
    background: rgb(255 255 255 / 0.94);
    color: var(--ink);
    font: 600 0.8rem/1.2 var(--font-brand);
    max-width: 12rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  &.left span {
    left: auto;
    right: 18px;
  }
  &.quiet span {
    opacity: 0;
  }
  & b {
    margin-left: 0.4rem;
    color: var(--leaf);
    font-variant-numeric: tabular-nums;
  }
}

/* Sur téléphone, pas la place à gauche du globe : l’étiquette passe au-dessus du point */
@media (max-width: 640px) {
  .globe :deep(.pin.left span) {
    right: 50%;
    top: -14px;
    transform: translate(50%, -50%);
  }
}

/* Villes cliquables : zone de 32px autour du point, étiquette incluse */
.globe :deep(.pick) {
  pointer-events: auto;
  cursor: pointer;

  &.hidden {
    pointer-events: none;
  }
  &::before {
    content: "";
    position: absolute;
    inset: -12px;
  }
  & span {
    transition: opacity 0.2s, background-color 0.2s, color 0.2s;
  }
  &.quiet span {
    pointer-events: none;
  }
  @media (hover: hover) {
    &:hover {
      z-index: 5 !important;

      & span {
        opacity: 1;
        background: #fff;
        color: var(--leaf);
      }
    }
  }
  &.active {
    background: var(--mint);

    & span {
      opacity: 1;
      background: var(--leaf);
      color: #fff;
    }
    & b {
      color: inherit;
    }
  }
}
</style>
