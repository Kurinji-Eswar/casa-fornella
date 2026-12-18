// Shared 3D kit for the builder stage and the oven overlay: renderer stage, cached assets,
// and factories for crust, sauce, cheese and every topping on the menu.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import * as T from '../hero3d/textures';

export { THREE };
export const isMobile = () => window.matchMedia('(max-width: 768px)').matches;

/* ---------------- stage: renderer, lights, on-demand render loop ---------------- */
export function createStage(host, { exposure = 1, fov = 26 } = {}) {
  const mobile = isMobile();
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.25 : 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = exposure;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.setClearColor(0, 0);
  const canvas = renderer.domElement; canvas.style.cssText = 'width:100%;height:100%;display:block'; canvas.setAttribute('aria-hidden', 'true'); host.appendChild(canvas);
  const scene = new THREE.Scene(); const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.35;
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 100);
  const world = new THREE.Group(); scene.add(world);
  const key = new THREE.DirectionalLight(0xffdcb6, 3); key.position.set(-4, 7.5, 3.5); key.castShadow = true;
  Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 25 });
  key.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 4;
  world.add(key, key.target);
  scene.add(new THREE.HemisphereLight(0xffdcb4, 0x1a0c05, 0.5));
  const rim = new THREE.PointLight(0xff6424, 45, 0, 2); rim.position.set(4.5, 2.5, -3.5); scene.add(rim);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(7, 64).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.42 })); floor.receiveShadow = true; world.add(floor);

  let fit = () => {}; const frameFns = new Set(); let keep = () => false;
  const resize = () => { const w = host.clientWidth || 1, h = host.clientHeight || 1; renderer.setSize(w, h, false); camera.aspect = w / h; fit(camera, w, h); camera.updateProjectionMatrix(); kick(60); };
  const ro = new ResizeObserver(resize); ro.observe(host);
  let raf = 0, visible = true, awakeUntil = 0, last = performance.now();
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) kick(100); }, { threshold: 0.01 }); io.observe(host);
  function loop() {
    const now = performance.now();
    if (!visible || document.hidden || (now > awakeUntil && !keep())) { raf = 0; return; }
    raf = requestAnimationFrame(loop); const dt = Math.min(0.05, (now - last) / 1000); last = now;
    frameFns.forEach(f => f(dt, now)); renderer.render(scene, camera);
  }
  function kick(ms = 400) { awakeUntil = Math.max(awakeUntil, performance.now() + ms); if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); } }
  const onVis = () => !document.hidden && kick(100); document.addEventListener('visibilitychange', onVis);
  return {
    renderer, scene, camera, world, key, mobile, kick,
    setFit(f) { fit = f; resize(); }, onFrame(f) { frameFns.add(f); return () => frameFns.delete(f); }, keepAwake(f) { keep = f; kick(50); },
    dispose() {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', onVis);
      scene.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); pmrem.dispose(); scene.environment?.dispose(); renderer.dispose(); canvas.remove();
    },
  };
}

/* ---------------- cached assets ---------------- */
let A = null;
const tex = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
export function assets() {
  if (A) return A;
  const m = isMobile();
  const CR = T.crust(m ? 512 : 1024, m ? 256 : 512), CH = T.cheese(m ? 512 : 1024);
  A = {
    crustMap: tex(CR.map), crustBump: tex(CR.bump, false), cheese: CH, cheeseMap: tex(CH.map), cheeseBump: tex(CH.bump, false),
    leaf: tex(T.leaf()), slice: tex(T.tomatoSlice()), pep: tex(T.pepperoni()), soft: tex(T.steam()), sauces: {}, sauceBumps: {},
  };
  return A;
}
export function sauceTex(kind) {
  const a = assets(); if (!a.sauces[kind]) { const s = T.sauce(isMobile() ? 384 : 512, kind); a.sauces[kind] = tex(s.map); a.sauceBumps[kind] = tex(s.bump, false); }
  return [a.sauces[kind], a.sauceBumps[kind]];
}

/* ---------------- ingredient catalogue ---------------- */
export const SAUCE_KIND = { marinara: 'red', garlic: 'white', arrabbiata: 'hot', pesto: 'pesto', oil: 'oil' };
export const SAUCE_COLOR = { red: 0xb8301a, white: 0xeee2c6, hot: 0x9c1d0e, pesto: 0x557a24, oil: 0xd6a84a };
const BASE_TINT = { classic: [1, 1, 1], thin: [1, 0.98, 0.95], sourdough: [0.96, 0.9, 0.82], wholewheat: [0.8, 0.66, 0.5], glutenfree: [1.04, 1.0, 0.9] };
export const CHEESE = {
  mozzarella: { color: 0xf6e8c0, tint: [1, 0.93, 0.8], torn: false }, buffalo: { color: 0xfbf6ea, tint: [1, 0.97, 0.9], torn: true },
  cheddar: { color: 0xf0a23c, tint: [1, 0.72, 0.42], torn: false }, smoked: { color: 0xe0c08a, tint: [0.95, 0.82, 0.62], torn: false },
  vegan: { color: 0xf5eed6, tint: [1, 0.96, 0.86], torn: false },
};

export function crustMaterial(base, bake) {
  const a = assets(); const tint = new THREE.Vector3(...(BASE_TINT[base] || BASE_TINT.classic));
  const mat = new THREE.MeshStandardMaterial({ map: a.crustMap, bumpMap: a.crustBump, bumpScale: 4, roughness: 0.8 });
  mat.userData.tint = { value: tint };
  mat.onBeforeCompile = s => {
    s.uniforms.uBake = bake; s.uniforms.uTint = mat.userData.tint;
    s.fragmentShader = 'uniform float uBake;\nuniform vec3 uTint;\n' + s.fragmentShader.replace('#include <map_fragment>',
      '#ifdef USE_MAP\n vec4 tc = texture2D( map, vMapUv );\n diffuseColor.rgb *= mix( vec3(0.9,0.79,0.6), tc.rgb, uBake ) * uTint;\n#endif');
  };
  return mat;
}
export const setCrustTint = (mat, base) => mat.userData.tint.value.set(...(BASE_TINT[base] || BASE_TINT.classic));

const geoCache = {};
export function crustGeo(base) {
  const kind = base === 'thin' ? 'thin' : base === 'sourdough' ? 'sour' : base === 'glutenfree' ? 'gf' : 'classic';
  if (geoCache[kind]) return geoCache[kind];
  const prof = kind === 'thin'
    ? [[0, 0.05], [1.6, 0.05], [1.8, 0.06], [1.9, 0.1], [1.97, 0.125], [2.03, 0.115], [2.07, 0.08], [2.06, 0.03], [1.95, 0.005], [1.85, 0], [0.001, 0]]
    : [[0, 0.07], [0.9, 0.072], [1.55, 0.07], [1.7, 0.085], [1.79, 0.14], [1.86, 0.23], [1.94, 0.27], [2.01, 0.26], [2.06, 0.2], [2.08, 0.12], [2.05, 0.05], [1.98, 0.013], [1.85, 0], [0.001, 0]];
  const rimK = kind === 'sour' ? 1.18 : kind === 'gf' ? 0.82 : 1;
  const pts = new THREE.SplineCurve(prof.map(([x, y]) => new THREE.Vector2(x, x > 1.6 && y > 0.06 ? y * rimK : y))).getPoints(90).map(p => new THREE.Vector2(Math.max(0, p.x), p.y)).reverse();
  const g = new THREE.LatheGeometry(pts, isMobile() ? 120 : 180), p = g.attributes.position, v = new THREE.Vector3(), amp = kind === 'sour' ? 0.2 : 0.12;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const r = Math.hypot(v.x, v.z); if (r < 1.3) continue;
    const a = Math.atan2(v.z, v.x), k = Math.min(1, (r - 1.3) / 0.6);
    const w1 = Math.sin(a * 3 + 1) * 0.5 + Math.sin(a * 7 + 2) * 0.3 + Math.sin(a * 13) * 0.2, w2 = Math.sin(a * 5 + 0.5) * 0.6 + Math.sin(a * 11 + 3) * 0.4 + (kind === 'sour' ? Math.sin(a * 23) * 0.4 : 0);
    const f = 1 + 0.022 * w1 * k; v.x *= f; v.z *= f; if (v.y > 0.06) v.y *= 1 + amp * w2 * k; p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); return (geoCache[kind] = g);
}
export const baseTop = base => (base === 'thin' ? 0.05 : 0.07);

export function sauceMesh(kind) {
  const [map, bump] = sauceTex(kind);
  const mat = new THREE.MeshPhysicalMaterial({ map, bumpMap: bump, bumpScale: 1.2, roughness: kind === 'oil' ? 0.15 : 0.36, clearcoat: kind === 'oil' ? 1 : 0.6, clearcoatRoughness: 0.2, alphaTest: 0.999 });
  const m = new THREE.Mesh(geoCache.sauce || (geoCache.sauce = new THREE.CircleGeometry(1.76, 128).rotateX(-Math.PI / 2)), mat); m.receiveShadow = true; return m;
}
export function setSauceKind(mesh, kind) { const [map, bump] = sauceTex(kind); mesh.material.map = map; mesh.material.bumpMap = bump; mesh.material.roughness = kind === 'oil' ? 0.15 : 0.36; mesh.material.clearcoat = kind === 'oil' ? 1 : 0.6; mesh.material.needsUpdate = true; }

/** Melted cheese layer (hidden until baked: alphaTest .999 → .5). */
export function cheeseLayer(cheese) {
  const a = assets(); const CH = a.cheese;
  if (!geoCache.cheese) {
    const g = new THREE.PlaneGeometry(3.5, 3.5, isMobile() ? 110 : 170, isMobile() ? 110 : 170).rotateX(-Math.PI / 2), p = g.attributes.position, uv = g.attributes.uv, S = CH.size;
    for (let i = 0; i < p.count; i++) p.setY(i, CH.height[Math.min(S - 1, ((1 - uv.getY(i)) * S) | 0) * S + Math.min(S - 1, (uv.getX(i) * S) | 0)] * 0.04);
    g.computeVertexNormals(); geoCache.cheese = g;
  }
  const mat = new THREE.MeshPhysicalMaterial({ map: a.cheeseMap, bumpMap: a.cheeseBump, bumpScale: 1.6, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.35, sheen: 0.5, sheenColor: new THREE.Color(0xfff0c2), alphaTest: 0.999, color: new THREE.Color(...(CHEESE[cheese] || CHEESE.mozzarella).tint) });
  const m = new THREE.Mesh(geoCache.cheese, mat); m.castShadow = m.receiveShadow = true; return m;
}

/** Raw grated / torn cheese as instances. Returns { mesh, targets, set(i, pos, rot, scale) }. */
export function cheeseBits(cheese, count, rnd) {
  const c = CHEESE[cheese] || CHEESE.mozzarella;
  const geo = c.torn ? new THREE.IcosahedronGeometry(0.1, 1).scale(1, 0.42, 0.85) : new THREE.BoxGeometry(0.15, 0.028, 0.034);
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: c.color, roughness: 0.55 }), c.torn ? Math.round(count * 0.22) : count);
  mesh.castShadow = true; mesh.receiveShadow = true;
  const targets = Array.from({ length: mesh.count }, () => { const r = 1.55 * Math.sqrt(rnd()), a = rnd() * Math.PI * 2; return { x: Math.cos(a) * r, z: Math.sin(a) * r, y: rnd() * 0.035, q: new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.4, rnd() * 6.28, (rnd() - 0.5) * 0.4)), a, r }; });
  const m4 = new THREE.Matrix4(), sv = new THREE.Vector3();
  return { mesh, targets, set(i, pos, q, s) { sv.setScalar(s); mesh.setMatrixAt(i, m4.compose(pos, q, sv)); } };
}

/* ---------------- toppings ---------------- */
let TP = null;
function toppingParts() {
  if (TP) return TP; const a = assets();
  const glossy = (color, extra = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.15, ...extra });
  const leafGeo = new THREE.PlaneGeometry(0.36, 0.62, 8, 14);
  { const p = leafGeo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i) + 0.31; p.setXYZ(i, x, y - 0.31, 0.05 * (x / 0.18) ** 2 + 0.04 * (y / 0.62) ** 2); } leafGeo.rotateX(-Math.PI / 2); leafGeo.computeVertexNormals(); }
  const pepGeo = new THREE.LatheGeometry([[0, 0.012], [0.12, 0.018], [0.19, 0.04], [0.205, 0.05], [0.21, 0.035], [0.19, 0.02], [0.12, 0], [0, 0]].map(([x, y]) => new THREE.Vector2(x, y)).reverse(), 40);
  { const uv = pepGeo.attributes.uv, p = pepGeo.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) / 0.44, 0.5 + p.getZ(i) / 0.44); pepGeo.computeVertexNormals(); }
  const ms = new THREE.Shape(); ms.moveTo(-0.06, -0.14); ms.lineTo(-0.055, -0.02); ms.quadraticCurveTo(-0.2, -0.02, -0.19, 0.04); ms.quadraticCurveTo(-0.15, 0.17, 0, 0.17); ms.quadraticCurveTo(0.15, 0.17, 0.19, 0.04); ms.quadraticCurveTo(0.2, -0.02, 0.055, -0.02); ms.lineTo(0.06, -0.14); ms.quadraticCurveTo(0, -0.16, -0.06, -0.14);
  const prawnGeo = (() => {
    const g = new THREE.TorusGeometry(0.13, 0.06, 14, 40, Math.PI * 1.55), p = g.attributes.position, col = [];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), an = Math.atan2(y, x), t = (an < 0 ? an + Math.PI * 2 : an) / (Math.PI * 1.55);
      const cx = Math.cos(an) * 0.13, cy = Math.sin(an) * 0.13, s = 0.45 + 0.55 * Math.sin(Math.min(1, t * 1.1) * Math.PI * 0.5 + 0.3) * (1 - t * 0.35);
      p.setXYZ(i, cx + (x - cx) * s, cy + (y - cy) * s, p.getZ(i) * s * 0.8); const band = 0.5 + 0.5 * Math.cos(t * 40); col.push(0.92, 0.22 + 0.14 * band, 0.1 + 0.06 * band);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.rotateX(Math.PI / 2); g.computeVertexNormals(); return g;
  })();
  const tomatoSkin = glossy(0xc4200e);
  return (TP = {
    leafGeo, leafMat: new THREE.MeshPhysicalMaterial({ map: a.leaf, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.42, clearcoat: 0.5 }),
    sliceGeo: new THREE.CylinderGeometry(0.2, 0.2, 0.04, 40), sliceMats: [tomatoSkin, new THREE.MeshPhysicalMaterial({ map: a.slice, roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.2 }), null],
    pepGeo, pepMat: new THREE.MeshPhysicalMaterial({ map: a.pep, roughness: 0.38, clearcoat: 0.7, clearcoatRoughness: 0.2 }),
    oliveGeo: new THREE.TorusGeometry(0.072, 0.034, 12, 28).rotateX(Math.PI / 2), oliveMat: glossy(0x17110e, { roughness: 0.25 }),
    mushGeo: new THREE.ExtrudeGeometry(ms, { depth: 0.025, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 }).rotateX(-Math.PI / 2),
    mushMat: [new THREE.MeshStandardMaterial({ color: 0xd9c6a5, roughness: 0.55 }), new THREE.MeshStandardMaterial({ color: 0x7b5a3c, roughness: 0.6 })],
    onionGeo: new THREE.TorusGeometry(0.17, 0.024, 10, 40, Math.PI * 1.15).rotateX(Math.PI / 2), onionMat: glossy(0x9a3f73, { roughness: 0.35 }),
    chilliGeo: new THREE.TorusGeometry(0.085, 0.028, 10, 28).rotateX(Math.PI / 2), chilliMat: glossy(0xb3110a),
    bananaGeo: new THREE.TorusGeometry(0.1, 0.02, 10, 30).rotateX(Math.PI / 2), bananaMat: glossy(0xc9c23a, { roughness: 0.35 }),
    prawnGeo, prawnMat: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.2, sheen: 0.4 }),
  });
}
export const SIZE = { basil: 0.2, parsley: 0.08, tomato: 0.21, pepperoni: 0.22, olive: 0.1, mushroom: 0.18, onion: 0.17, chilli: 0.1, pepper: 0.11, prawn: 0.18 };
export const COUNT = { basil: 8, parsley: 18, tomato: 7, pepperoni: 12, olive: 10, mushroom: 7, onion: 6, chilli: 8, pepper: 9, prawn: 8 };
export const LIFT = { tomato: 0.03, pepperoni: 0, olive: 0.035, mushroom: 0.02, onion: 0.02, chilli: 0.025, pepper: 0.02, prawn: 0.04, basil: 0.02, parsley: 0.02 };
export function makeTopping(kind) {
  const P = toppingParts(); let m;
  switch (kind) {
    case 'basil': m = new THREE.Mesh(P.leafGeo, P.leafMat); m.scale.setScalar(0.62); break;
    case 'parsley': m = new THREE.Mesh(P.leafGeo, P.leafMat); m.scale.setScalar(0.3); break;
    case 'tomato': m = new THREE.Mesh(P.sliceGeo, [P.sliceMats[0], P.sliceMats[1], P.sliceMats[1]]); break;
    case 'pepperoni': m = new THREE.Mesh(P.pepGeo, P.pepMat); break;
    case 'olive': m = new THREE.Mesh(P.oliveGeo, P.oliveMat); break;
    case 'mushroom': m = new THREE.Mesh(P.mushGeo, P.mushMat); break;
    case 'onion': m = new THREE.Mesh(P.onionGeo, P.onionMat); break;
    case 'chilli': m = new THREE.Mesh(P.chilliGeo, P.chilliMat); break;
    case 'pepper': m = new THREE.Mesh(P.bananaGeo, P.bananaMat); break;
    case 'prawn': m = new THREE.Mesh(P.prawnGeo, P.prawnMat); break;
    default: return null;
  }
  m.castShadow = m.receiveShadow = true; m.userData.kind = kind; return m;
}

/** Dart-throwing placement that avoids overlaps with already placed toppings. */
export function place(list, rnd, occupied = [], maxR = 1.45) {
  const out = [];
  for (const { kind, sector } of list) {
    for (let tries = 0; tries < 300; tries++) {
      let r = maxR * Math.sqrt(rnd()), a = rnd() * Math.PI * 2;
      if (sector != null) { a = sector * Math.PI / 2 + 0.12 + rnd() * (Math.PI / 2 - 0.24); r = 0.25 + (maxR - 0.25) * Math.sqrt(rnd()); }
      const x = Math.cos(a) * r, z = Math.sin(a) * r, s = SIZE[kind];
      const ok = [...occupied, ...out].every(p => Math.hypot(p.x - x, p.z - z) > (p.s + s) * (kind === 'parsley' || p.kind === 'parsley' ? 0.5 : 0.92));
      if (ok) { out.push({ kind, x, z, s, yaw: rnd() * Math.PI * 2, tx: (rnd() - 0.5) * 0.12, tz: (rnd() - 0.5) * 0.12 }); break; }
    }
  }
  return out;
}

/** Recipe for a menu product (seed recipe order: base, sauce, cheese, ...toppings). */
export function specFromProduct(p) {
  const [base = 'classic', sauce = 'marinara', cheese = 'mozzarella', ...veg] = p.recipe || [];
  return { base, sauce, cheese, veg, quarters: p.id === 'quattro' };
}
export function toppingList(spec) {
  if (spec.quarters) return spec.veg.slice(0, 4).flatMap((k, q) => Array.from({ length: k === 'olive' ? 9 : k === 'mushroom' ? 5 : 4 }, () => ({ kind: k, sector: q })));
  const many = spec.veg.length > 2 ? 0.6 : spec.veg.length > 1 ? 0.8 : 1;
  return spec.veg.flatMap(k => Array.from({ length: Math.max(3, Math.round((COUNT[k] || 6) * many)) }, () => ({ kind: k }))).sort((a, b) => SIZE[b.kind] - SIZE[a.kind]);
}
export const seeded = str => { let s = [...String(str)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 2147483646, 7) + 1; return T.rng(s); };

/** A complete pizza (raw: cheese as bits, melt layer hidden). Used by the oven. */
export function buildPizza(spec, bake) {
  const rnd = seeded(JSON.stringify(spec)); const g = new THREE.Group(); const top = baseTop(spec.base);
  const crust = new THREE.Mesh(crustGeo(spec.base), crustMaterial(spec.base, bake)); crust.castShadow = crust.receiveShadow = true; g.add(crust);
  const sauce = sauceMesh(SAUCE_KIND[spec.sauce] || 'red'); sauce.material.alphaTest = 0.12; sauce.position.y = top + 0.008; g.add(sauce);
  const melt = cheeseLayer(spec.cheese); melt.position.y = top + 0.014; g.add(melt);
  const bits = cheeseBits(spec.cheese, isMobile() ? 320 : 480, rnd); bits.mesh.position.y = top + 0.02;
  bits.targets.forEach((t, i) => bits.set(i, new THREE.Vector3(t.x, t.y, t.z), t.q, 1)); bits.mesh.instanceMatrix.needsUpdate = true; g.add(bits.mesh);
  for (const p of place(toppingList(spec), rnd)) {
    const m = makeTopping(p.kind); if (!m) continue;
    m.position.set(p.x, top + 0.07 + LIFT[p.kind], p.z); m.rotation.set(p.tx, p.yaw, p.tz); g.add(m);
  }
  return { group: g, melt, bits };
}
