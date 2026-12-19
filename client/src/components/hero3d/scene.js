import * as THREE from 'three';
import gsap from 'gsap';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import * as T from './textures';

/**
 * Builds the wood-fired pizza intro: board slides in → dough drops and flattens → sauce spreads →
 * cheese falls and melts → tomatoes roll in, basil and chillies land beside the board →
 * toppings are tossed onto the pizza → steam rises. Calls onCue() when the hero text should appear.
 */
export function createHeroScene(host, { onCue = () => {}, instant = false, reduce = false } = {}) {
  const mobile = window.matchMedia('(max-width: 768px)').matches;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.25 : 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0x000000, 0);
  const canvas = renderer.domElement; canvas.style.cssText = 'width:100%;height:100%;display:block';
  canvas.setAttribute('aria-hidden', 'true'); host.appendChild(canvas);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.42;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  const target = new THREE.Vector3(-0.25, 0.1, 0.45);

  // ---------- lights ----------
  const key = new THREE.DirectionalLight(0xffe2c0, 2.7); key.position.set(-3.5, 8, 4.5); key.castShadow = true;
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 25 });
  key.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 4;
  scene.add(new THREE.HemisphereLight(0xffdcb4, 0x1a0c05, 0.45));
  const rim = new THREE.PointLight(0xff6424, 55, 0, 2); rim.position.set(4.5, 2.2, -3.5); scene.add(rim);
  const glow = new THREE.PointLight(0xff8a3d, 0, 0, 2); glow.position.set(0, 1.6, 0); scene.add(glow);

  const world = new THREE.Group(); scene.add(world); world.add(key, key.target); // light moves with the scene so a frozen shadow map stays valid
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.55 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; world.add(floor);

  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const tex = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t; };
  const rnd = T.rng(42), R = (a, b) => a + (b - a) * rnd();
  const shadowed = o => { o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return o; };

  // ---------- board ----------
  const W = T.wood(mobile ? 512 : 1024);
  const woodMap = tex(W.map), woodBump = tex(W.bump, false);
  for (const t of [woodMap, woodBump]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(0.15, 0.15); t.offset.set(0.36, 0.5); }
  const BR = 2.38, a0 = 0.34, nx = BR * Math.cos(a0), ny = BR * Math.sin(a0);
  const shape = new THREE.Shape(); shape.absarc(0, 0, BR, a0, Math.PI * 2 - a0, false);
  shape.bezierCurveTo(nx + 0.45, -ny + 0.12, BR + 0.45, -0.34, BR + 0.75, -0.34);
  shape.lineTo(BR + 1.55, -0.32); shape.quadraticCurveTo(BR + 1.95, -0.32, BR + 1.95, 0); shape.quadraticCurveTo(BR + 1.95, 0.32, BR + 1.55, 0.32);
  shape.lineTo(BR + 0.75, 0.34); shape.bezierCurveTo(BR + 0.45, 0.34, nx + 0.45, ny - 0.12, nx, ny);
  const hole = new THREE.Path(); hole.absarc(BR + 1.55, 0, 0.11, 0, Math.PI * 2, true); shape.holes.push(hole);
  const bGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.045, bevelSize: 0.05, bevelSegments: 5, curveSegments: 120 });
  bGeo.rotateX(-Math.PI / 2); bGeo.translate(0, 0.045, 0);
  const board = shadowed(new THREE.Mesh(bGeo, new THREE.MeshStandardMaterial({ map: woodMap, bumpMap: woodBump, bumpScale: 1.2, roughness: 0.58 })));
  world.add(board);
  const TOP = 0.25; // board top surface
  const pizza = new THREE.Group(); pizza.position.y = TOP; world.add(pizza);

  // ---------- dough / crust ----------
  const CR = T.crust(mobile ? 512 : 1024, mobile ? 256 : 512);
  const bake = { value: 0 };
  const crustMat = new THREE.MeshStandardMaterial({ map: tex(CR.map), bumpMap: tex(CR.bump, false), bumpScale: 4, roughness: 0.78 });
  crustMat.onBeforeCompile = s => {
    s.uniforms.uBake = bake;
    s.fragmentShader = 'uniform float uBake;\n' + s.fragmentShader.replace('#include <map_fragment>',
      '#ifdef USE_MAP\n vec4 tc = texture2D( map, vMapUv );\n diffuseColor.rgb *= mix( vec3(0.9,0.79,0.6), tc.rgb, uBake );\n#endif');
  };
  const prof = [[0, 0.07], [0.9, 0.072], [1.55, 0.07], [1.7, 0.085], [1.79, 0.14], [1.86, 0.23], [1.94, 0.27], [2.01, 0.26], [2.06, 0.2], [2.08, 0.12], [2.05, 0.05], [1.98, 0.013], [1.85, 0], [0.001, 0]];
  const pts = new THREE.SplineCurve(prof.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(90).map(p => new THREE.Vector2(Math.max(0, p.x), p.y)).reverse(); // underside first so the top faces point up
  const cGeo = new THREE.LatheGeometry(pts, mobile ? 120 : 180);
  { const p = cGeo.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); const r = Math.hypot(v.x, v.z); if (r < 1.3) continue;
      const a = Math.atan2(v.z, v.x), k = Math.min(1, (r - 1.3) / 0.6);
      const w1 = Math.sin(a * 3 + 1) * 0.5 + Math.sin(a * 7 + 2) * 0.3 + Math.sin(a * 13) * 0.2, w2 = Math.sin(a * 5 + 0.5) * 0.6 + Math.sin(a * 11 + 3) * 0.4;
      const f = 1 + 0.022 * w1 * k; v.x *= f; v.z *= f; if (v.y > 0.09) v.y *= 1 + 0.11 * w2 * k; p.setXYZ(i, v.x, v.y, v.z);
    }
    cGeo.computeVertexNormals(); }
  const crustMesh = shadowed(new THREE.Mesh(cGeo, crustMat)); crustMesh.visible = false; pizza.add(crustMesh);
  const ball = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.75, 64, 48), crustMat)); ball.visible = false; pizza.add(ball);

  // ---------- sauce ----------
  const SA = T.sauce(mobile ? 384 : 512);
  const sauceMat = new THREE.MeshPhysicalMaterial({ map: tex(SA.map), bumpMap: tex(SA.bump, false), bumpScale: 1.2, roughness: 0.36, clearcoat: 0.6, clearcoatRoughness: 0.25, alphaTest: 0.999 });
  const sauceMesh = new THREE.Mesh(new THREE.CircleGeometry(1.76, 128).rotateX(-Math.PI / 2), sauceMat);
  sauceMesh.position.y = 0.078; sauceMesh.receiveShadow = true; sauceMesh.visible = false; pizza.add(sauceMesh);

  // ---------- cheese (melted layer + falling shreds) ----------
  const CH = T.cheese(mobile ? 512 : 1024);
  const seg = mobile ? 110 : 170;
  const chGeo = new THREE.PlaneGeometry(3.5, 3.5, seg, seg).rotateX(-Math.PI / 2);
  { const p = chGeo.attributes.position, uv = chGeo.attributes.uv, S = CH.size;
    for (let i = 0; i < p.count; i++) { const u = uv.getX(i), v = uv.getY(i); const hx = Math.min(S - 1, (u * S) | 0), hy = Math.min(S - 1, ((1 - v) * S) | 0); p.setY(i, CH.height[hy * S + hx] * 0.04); }
    chGeo.computeVertexNormals(); }
  const cheeseMat = new THREE.MeshPhysicalMaterial({ map: tex(CH.map), bumpMap: tex(CH.bump, false), bumpScale: 1.6, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.35, sheen: 0.5, sheenColor: new THREE.Color(0xfff0c2), alphaTest: 0.999 });
  const cheeseMesh = new THREE.Mesh(chGeo, cheeseMat); cheeseMesh.position.y = 0.084; cheeseMesh.castShadow = true; cheeseMesh.receiveShadow = true; cheeseMesh.visible = false; pizza.add(cheeseMesh);

  const NS = mobile ? 140 : 240;
  const shreds = new THREE.InstancedMesh(new THREE.BoxGeometry(0.15, 0.028, 0.034), new THREE.MeshStandardMaterial({ color: 0xf6e0a2, roughness: 0.55 }), NS);
  shreds.castShadow = true; shreds.visible = false; pizza.add(shreds);
  const sd = Array.from({ length: NS }, () => { const r = 1.5 * Math.sqrt(rnd()), a = rnd() * Math.PI * 2; return { x: Math.cos(a) * r, z: Math.sin(a) * r, y0: R(2.2, 3.6), d: rnd() * 0.6, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(R(-0.3, 0.3), rnd() * 6.28, R(-0.3, 0.3))), spin: R(-4, 4) }; });
  const fall = { v: 0 }, melt = { v: 0 };
  const m4 = new THREE.Matrix4(), pv = new THREE.Vector3(), sv = new THREE.Vector3(), qv = new THREE.Quaternion(), ev = new THREE.Euler();
  const updShreds = () => {
    sd.forEach((s, i) => {
      const t = Math.min(1, Math.max(0, (fall.v - s.d) / 0.4)), e = t * t;
      pv.set(s.x, s.y0 + (0.11 - s.y0) * e, s.z); ev.set(0, (1 - t) * s.spin, (1 - t) * s.spin * 0.6); qv.setFromEuler(ev).multiply(s.q);
      const k = Math.max(0.001, 1 - melt.v); sv.set(1, k * (t > 0 ? 1 : 0.001), k);
      shreds.setMatrixAt(i, m4.compose(pv, qv, sv));
    });
    shreds.instanceMatrix.needsUpdate = true;
  };
  updShreds();

  // ---------- whole tomatoes ----------
  const tomatoMat = new THREE.MeshPhysicalMaterial({ color: 0xc4200e, roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.1 });
  const greenMat = new THREE.MeshStandardMaterial({ color: 0x3d6a22, roughness: 0.55 });
  const tGeo = new THREE.SphereGeometry(0.4, 64, 48);
  { const p = tGeo.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const ny = v.y / 0.4, a = Math.atan2(v.z, v.x), s = 1 + 0.04 * Math.cos(a * 5) * (1 - Math.abs(ny));
      v.x *= s; v.z *= s; v.y *= 0.82; if (ny > 0.8) v.y -= (ny - 0.8) * 0.12; p.setXYZ(i, v.x, v.y, v.z); }
    tGeo.computeVertexNormals(); }
  const sepal = new THREE.ConeGeometry(0.045, 0.24, 6).rotateZ(Math.PI / 2).translate(0.1, 0, 0).scale(1, 0.35, 1);
  const makeTomato = () => {
    const g = new THREE.Group(); g.add(new THREE.Mesh(tGeo, tomatoMat));
    for (let k = 0; k < 5; k++) { const s = new THREE.Mesh(sepal, greenMat); s.position.y = 0.315; s.rotation.set(0, (k / 5) * Math.PI * 2 + 0.3, -0.25); g.add(s); }
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.026, 0.12, 8), greenMat); stem.position.y = 0.36; stem.rotation.z = 0.25; g.add(stem);
    return shadowed(g);
  };
  const TOMS = [[-3.05, 1.25, 0.6], [-2.15, 2.35, 2.1], [-3.35, 0.05, 4.2]].map(([x, z, yaw]) => {
    const g = makeTomato(); g.visible = false; world.add(g);
    const end = new THREE.Vector3(x, 0.33, z), dir = new THREE.Vector3(1, 0, 0.18).normalize(), dist = Math.PI * 2 * 0.36 * 2;
    return { g, end, dir, dist, yaw, axis: new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), dir).normalize(), p: { v: 0 } };
  });
  const updTom = t => { const k = t.p.v, back = (1 - k) * t.dist; t.g.position.copy(t.end).addScaledVector(t.dir, -back);
    t.g.quaternion.setFromAxisAngle(t.axis, -back / 0.36).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), t.yaw)); };
  TOMS.forEach(updTom);

  // ---------- basil leaves ----------
  const leafMat = new THREE.MeshPhysicalMaterial({ map: tex(T.leaf()), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.3 });
  const leafGeo = new THREE.PlaneGeometry(0.36, 0.62, 8, 14);
  { const p = leafGeo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i) + 0.31; p.setXYZ(i, x, y, 0.06 * (x / 0.18) ** 2 + 0.05 * (y / 0.62) ** 2); } leafGeo.rotateX(-Math.PI / 2); leafGeo.computeVertexNormals(); }
  const makeLeaf = s => { const m = new THREE.Mesh(leafGeo, leafMat); m.scale.setScalar(s); m.castShadow = true; m.receiveShadow = true; return m; };
  const BASIL = [[-0.6, 3.0, 0.4], [0.2, 3.35, 2.1], [-1.25, 2.85, -0.9], [0.95, 3.0, 3.4], [-0.25, 3.7, 1.3]].map(([x, z, yaw], i) => {
    const m = makeLeaf(1 + (i % 2) * 0.18); m.visible = false; world.add(m); return { m, x, z, yaw, p: { v: 0 }, ph: R(0, 6) };
  });
  const updLeaf = L => { const k = L.p.v; L.m.position.set(L.x + Math.sin(k * 9 + L.ph) * 0.35 * (1 - k), 0.03 + (1 - k) * 3.6, L.z);
    L.m.rotation.set(Math.sin(k * 11 + L.ph) * 0.7 * (1 - k), L.yaw + (1 - k) * 2.5, Math.cos(k * 8 + L.ph) * 0.6 * (1 - k)); };
  BASIL.forEach(updLeaf);

  // ---------- chillies ----------
  const chMat = new THREE.MeshPhysicalMaterial({ color: 0xb3110a, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08 });
  const cp = []; for (let i = 0; i <= 40; i++) { const t = i / 40; cp.push(new THREE.Vector2(0.095 * Math.pow(1 - t, 0.5) * Math.min(1, Math.sqrt((t + 0.005) * 10)), -t * 1.05)); }
  const chGeo2 = new THREE.LatheGeometry(cp, 24);
  { const p = chGeo2.attributes.position; for (let i = 0; i < p.count; i++) { const t = -p.getY(i) / 1.05; p.setZ(i, p.getZ(i) + 0.26 * t * t); } chGeo2.rotateZ(Math.PI / 2); chGeo2.computeVertexNormals(); }
  const makeChilli = () => { const g = new THREE.Group(); g.add(new THREE.Mesh(chGeo2, chMat));
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), greenMat); cap.scale.set(0.55, 1.05, 1.05); g.add(cap);
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.2, 8), greenMat); st.rotation.z = Math.PI / 2 + 0.3; st.position.set(-0.1, 0.03, 0); g.add(st);
    return shadowed(g); };
  const CHIL = [[-2.9, -0.95, 0.4], [-2.55, -1.75, -0.5], [-3.4, -1.55, 0.9]].map(([x, z, yaw]) => { const g = makeChilli(); g.visible = false; world.add(g); return { g, x, z, yaw, p: { v: 0 }, ph: R(0, 6) }; });
  const updChil = c => { const k = c.p.v; c.g.position.set(c.x, 0.07 + (1 - k) * 3.4, c.z); c.g.rotation.set(Math.sin(k * 7 + c.ph) * (1 - k), c.yaw + (1 - k) * 3, Math.cos(k * 6 + c.ph) * 0.5 * (1 - k)); };
  CHIL.forEach(updChil);

  // ---------- toppings thrown onto the pizza ----------
  const sliceMat = new THREE.MeshPhysicalMaterial({ map: tex(T.tomatoSlice()), roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.2 });
  const sliceGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.045, 40);
  const ringGeo = new THREE.TorusGeometry(0.068, 0.022, 10, 28).rotateX(Math.PI / 2);
  const kinds = []; for (let i = 0; i < (mobile ? 22 : 30); i++) kinds.push(i % 3 === 0 ? 'slice' : i % 3 === 1 ? 'ring' : 'leaf');
  for (let i = kinds.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
  const TOP_ITEMS = kinds.map((k, i) => {
    const r = 1.38 * Math.sqrt((i + 0.5) / kinds.length), a = i * 2.39996 + R(-0.25, 0.25);
    const m = k === 'slice' ? new THREE.Mesh(sliceGeo, [tomatoMat, sliceMat, sliceMat]) : k === 'ring' ? new THREE.Mesh(ringGeo, chMat) : makeLeaf(0.5);
    m.castShadow = true; m.receiveShadow = true; m.visible = false; world.add(m);
    const src = k === 'slice' ? TOMS[i % 2].end : k === 'ring' ? new THREE.Vector3(CHIL[i % 2].x, 0, CHIL[i % 2].z) : new THREE.Vector3(BASIL[i % 3].x, 0, BASIL[i % 3].z);
    const yEnd = TOP + 0.13 + (k === 'slice' ? 0.01 : 0) + (i % 4) * 0.004;
    return { m, k, from: new THREE.Vector3(src.x, 0.4, src.z), to: new THREE.Vector3(Math.cos(a) * r, yEnd, Math.sin(a) * r), h: R(1.6, 2.6), yaw: R(0, 6.28), spin: R(5, 10) * (rnd() > 0.5 ? 1 : -1), tilt: k === 'leaf' ? R(-0.12, 0.12) : 0, p: { v: 0 } };
  });
  const updTop = o => { const k = o.p.v; o.m.position.lerpVectors(o.from, o.to, k); o.m.position.y += o.h * 4 * k * (1 - k);
    o.m.rotation.set((1 - k) * o.spin * 0.7 + o.tilt, o.yaw + (1 - k) * o.spin, (1 - k) * o.spin * 0.4); };
  TOP_ITEMS.forEach(updTop);

  // ---------- steam ----------
  const steamTex = tex(T.steam());
  const steamLevel = { v: 0 };
  const PUFFS = Array.from({ length: mobile ? 18 : 32 }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: steamTex, color: 0xfff3e2, transparent: true, depthWrite: false, opacity: 0 }));
    s.renderOrder = 10; world.add(s); return { s, life: rnd(), dur: R(3.2, 4.8), r: 1.25 * Math.sqrt(rnd()), a: rnd() * 6.28, ph: rnd() * 6.28 };
  });
  const updSteam = dt => {
    for (const P of PUFFS) {
      P.life += dt / P.dur; if (P.life > 1) { P.life -= 1; P.r = 1.25 * Math.sqrt(rnd()); P.a = rnd() * 6.28; }
      const L = P.life, x = Math.cos(P.a) * P.r + Math.sin(L * 3 + P.ph) * 0.35 * L, z = Math.sin(P.a) * P.r;
      P.s.position.set(x, TOP + 0.25 + L * 2.3, z); P.s.scale.setScalar(0.6 + L * 1.9);
      P.s.material.opacity = steamLevel.v * 0.17 * Math.pow(Math.sin(Math.PI * L), 1.4); P.s.material.rotation = P.ph + L;
    }
  };

  // ---------- timeline ----------
  let cued = false; const cue = () => { if (!cued) { cued = true; onCue(); } };
  const tl = gsap.timeline({ paused: true });
  board.position.set(7.5, 0, -1.2); board.rotation.y = -0.1;
  tl.to(board.position, { x: 0, z: 0, duration: 1.05, ease: 'power3.out' }, 0)
    .to(board.rotation, { y: -1.0, duration: 1.05, ease: 'power3.out' }, 0)
    .fromTo(board.position, { y: 0.55 }, { y: 0, duration: 1.05, ease: 'bounce.out' }, 0);
  ball.position.set(0.1, 3.6, 0.1);
  tl.set(ball, { visible: true }, 0.85)
    .to(ball.position, { y: 0.75, x: 0, z: 0, duration: 0.5, ease: 'power2.in' }, 0.85)
    .to(ball.scale, { x: 1.18, y: 0.78, z: 1.18, duration: 0.12, ease: 'power1.out' }, 1.35)
    .to(ball.position, { y: 0.6, duration: 0.12 }, 1.35)
    .to(ball.scale, { x: 1, y: 1, z: 1, duration: 0.22, ease: 'power1.inOut' }, 1.47)
    .to(ball.position, { y: 0.75, duration: 0.22 }, 1.47)
    .to(ball.scale, { x: 2.65, y: 0.1, z: 2.65, duration: 0.55, ease: 'power3.inOut' }, 1.7)
    .to(ball.position, { y: 0.04, duration: 0.55, ease: 'power3.inOut' }, 1.7)
    .set(crustMesh, { visible: true }, 2.0)
    .fromTo(crustMesh.scale, { x: 0.9, y: 0.3, z: 0.9 }, { x: 1, y: 1, z: 1, duration: 0.55, ease: 'back.out(2.2)' }, 2.0)
    .set(ball, { visible: false }, 2.2);
  tl.set(sauceMesh, { visible: true }, 2.3)
    .to(sauceMat, { alphaTest: 0.12, duration: 0.95, ease: 'power2.out' }, 2.3)
    .fromTo(sauceMesh.rotation, { y: -1.4 }, { y: 0, duration: 0.95, ease: 'power2.out' }, 2.3);
  tl.set(shreds, { visible: true }, 3.0).to(fall, { v: 1, duration: 0.95, ease: 'none', onUpdate: updShreds }, 3.0)
    .set(cheeseMesh, { visible: true }, 3.55).to(cheeseMat, { alphaTest: 0.5, duration: 0.95, ease: 'power1.inOut' }, 3.55)
    .to(melt, { v: 1, duration: 0.8, ease: 'power1.in', onUpdate: updShreds }, 3.65).set(shreds, { visible: false }, 4.5)
    .to(bake, { value: 1, duration: 1.5, ease: 'power1.inOut' }, 3.4)
    .to(glow, { intensity: 6, duration: 1.2 }, 3.4);
  TOMS.forEach((t, i) => tl.set(t.g, { visible: true }, 3.6 + i * 0.2).to(t.p, { v: 1, duration: 1.15, ease: 'power2.out', onUpdate: () => updTom(t) }, 3.6 + i * 0.2));
  BASIL.forEach((L, i) => tl.set(L.m, { visible: true }, 3.8 + i * 0.12).to(L.p, { v: 1, duration: 1.1, ease: 'power1.in', onUpdate: () => updLeaf(L) }, 3.8 + i * 0.12));
  CHIL.forEach((c, i) => tl.set(c.g, { visible: true }, 4.0 + i * 0.15).to(c.p, { v: 1, duration: 0.75, ease: 'bounce.out', onUpdate: () => updChil(c) }, 4.0 + i * 0.15));
  TOP_ITEMS.forEach((o, i) => tl.set(o.m, { visible: true }, 4.95 + i * 0.035).to(o.p, { v: 1, duration: 0.7, ease: 'power1.inOut', onUpdate: () => updTop(o) }, 4.95 + i * 0.035));
  tl.to(steamLevel, { v: reduce ? 0 : 1, duration: 1.6 }, 5.5).call(cue, null, 6.1);

  // ---------- render loop, sizing, parallax ----------
  const dirv = new THREE.Vector3(0.04, 0.9, 0.86).normalize();
  // everything that ends up in the shot (board, tomatoes, chillies), so the camera can keep all of it inside the frame
  const fitPts = [];
  { const add = (x, y, z) => fitPts.push(new THREE.Vector3(x, y, z));
    TOMS.forEach(t => [-0.5, 0.5].forEach(dx => [-0.5, 0.5].forEach(dz => add(t.end.x + dx, 0.75, t.end.z + dz))));
    CHIL.forEach(c => [-0.8, 0.8].forEach(dx => [-0.5, 0.5].forEach(dz => add(c.x + dx, 0.4, c.z + dz))));
    bGeo.computeBoundingBox(); const bb = bGeo.boundingBox, rot = new THREE.Matrix4().makeRotationY(-1.0);
    [bb.min.x, bb.max.x].forEach(bx => [bb.min.z, bb.max.z].forEach(bz => fitPts.push(new THREE.Vector3(bx, 0.4, bz).applyMatrix4(rot)))); }
  const fitV = new THREE.Vector3();
  const resize = () => {
    const w = host.clientWidth || 1, h = host.clientHeight || 1; renderer.setSize(w, h, false); camera.aspect = w / h;
    const k = (camera.aspect < 1 ? Math.min(1.55, 1 / camera.aspect) : 1) * (w < 600 ? 1.22 : 1);
    let dist = 13.2 * k;
    for (let i = 0; i < 6; i++) {                       // back the camera off until nothing is cut by the frame edge
      camera.position.copy(target).addScaledVector(dirv, dist); camera.lookAt(target); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      let m = 0; for (const p of fitPts) { fitV.copy(p).project(camera); m = Math.max(m, Math.abs(fitV.x), Math.abs(fitV.y)); }
      if (m <= 0.86) break; dist *= 1 + (m - 0.86) * 0.95;
    }
  };
  const ro = new ResizeObserver(resize); ro.observe(host); resize();
  const ptr = { x: 0, y: 0 }; const onMove = e => { ptr.x = e.clientX / window.innerWidth - 0.5; ptr.y = e.clientY / window.innerHeight - 0.5; };
  if (!reduce) window.addEventListener('pointermove', onMove, { passive: true });
  let visible = true, raf = 0, last = performance.now();
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !raf) loop(); }, { threshold: 0.01 }); io.observe(host);
  function loop() {
    if (!visible || document.hidden) { raf = 0; return; }
    raf = requestAnimationFrame(loop); const now = performance.now();
    const settled = tl.progress() === 1;
    if (settled && now - last < 32) return; // after the intro only steam and parallax move: 30 fps is plenty
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (settled && renderer.shadowMap.autoUpdate) { renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true; } // shadows are static now
    if (steamLevel.v > 0) updSteam(dt);
    world.rotation.y += ((reduce ? 0 : ptr.x * 0.14) - world.rotation.y) * 0.05;
    world.rotation.x += ((reduce ? 0 : ptr.y * 0.05) - world.rotation.x) * 0.05;
    renderer.render(scene, camera);
  }
  const onVis = () => { if (!document.hidden && !raf) { last = performance.now(); loop(); } };
  document.addEventListener('visibilitychange', onVis);

  const skip = () => { tl.progress(1); cue(); };
  if (instant || reduce) skip(); else tl.play();
  loop();

  return {
    skip,
    seek: s => { tl.pause(); tl.time(s); }, // used for screenshots / debugging
    dispose() {
      tl.kill(); cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      window.removeEventListener('pointermove', onMove); document.removeEventListener('visibilitychange', onVis);
      scene.traverse(o => { if (o.geometry) o.geometry.dispose(); const m = o.material; (Array.isArray(m) ? m : m ? [m] : []).forEach(x => { for (const k in x) if (x[k]?.isTexture) x[k].dispose(); x.dispose(); }); });
      pmrem.dispose(); scene.environment?.dispose(); renderer.dispose(); canvas.remove();
    },
  };
}
