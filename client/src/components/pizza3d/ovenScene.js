import gsap from 'gsap';
import * as T from '../hero3d/textures';
import { THREE, createStage, assets, buildPizza, isMobile } from './kit';

const tex = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
let BR = null;
const FLOOR = 1.2, MOUTH_W = 0.98, MOUTH_H = 0.62; // mouth: straight jambs 0.62 high, then a semicircular arch
const archTop = x => MOUTH_H + Math.sqrt(Math.max(0, MOUTH_W * MOUTH_W - x * x));

/** Hemisphere (y squashed) with the mouth cut out of the front, so the oven is genuinely hollow. */
function domeShell(r, sy, side) {
  const g = new THREE.SphereGeometry(r, 72, 36, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, sy, 1).toNonIndexed();
  const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, keep = { p: [], n: [], u: [] };
  for (let t = 0; t < P.count; t += 3) {
    let cx = 0, cy = 0, cz = 0; for (let k = 0; k < 3; k++) { cx += P.getX(t + k) / 3; cy += P.getY(t + k) / 3; cz += P.getZ(t + k) / 3; }
    if (cz > 0.6 && Math.abs(cx) < MOUTH_W + 0.06 && cy < archTop(Math.min(MOUTH_W, Math.abs(cx))) + 0.06) continue;
    for (let k = 0; k < 3; k++) { keep.p.push(P.getX(t + k), P.getY(t + k), P.getZ(t + k)); keep.n.push(N.getX(t + k), N.getY(t + k), N.getZ(t + k)); keep.u.push(U.getX(t + k), U.getY(t + k)); }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(keep.p, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(keep.n, 3)); out.setAttribute('uv', new THREE.Float32BufferAttribute(keep.u, 2));
  return out;
}

/**
 * Wood-fired dome oven with a real interior: the peel sets the raw pizza on the oven floor beside the fire,
 * pulls back out, and the pizza bakes in view (cheese melts, crust browns). quick=true is the short repeat version.
 */
export function createOvenScene(host, { spec, quick = false, onDone = () => {} }) {
  const S = createStage(host, { exposure: 1.0, fov: 30 }); const { world, camera } = S; const mobile = isMobile();
  S.key.intensity = 1.25; S.key.position.set(-5, 8, 6);
  if (!BR) { const b = T.brick(mobile ? 512 : 1024, mobile ? 256 : 512); BR = { map: tex(b.map), bump: tex(b.bump, false) }; for (const t of [BR.map, BR.bump]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 2.2); } }
  const brickMat = new THREE.MeshStandardMaterial({ map: BR.map, bumpMap: BR.bump, bumpScale: 3, roughness: 0.9, color: new THREE.Color(0.78, 0.66, 0.6) });
  const baseMat = brickMat.clone(); baseMat.color = new THREE.Color(0.45, 0.4, 0.37);
  const stone = new THREE.MeshStandardMaterial({ color: 0xcdbb9c, roughness: 0.85 });
  const keyStone = new THREE.MeshStandardMaterial({ color: 0xe9dcc4, roughness: 0.8 });
  const voussoir = new THREE.MeshStandardMaterial({ color: 0xc4744a, roughness: 0.85 });
  const soot = new THREE.MeshStandardMaterial({ color: 0x3a2418, roughness: 1, side: THREE.BackSide });
  const shadowy = m => { m.castShadow = m.receiveShadow = true; return m; };

  // ---------- oven body ----------
  const plinth = shadowy(new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.55, FLOOR, 72), baseMat)); plinth.position.y = FLOOR / 2;
  const outer = shadowy(new THREE.Mesh(domeShell(3, 0.85), brickMat)); outer.position.y = FLOOR;
  const inner = new THREE.Mesh(domeShell(2.72, 0.85), soot); inner.position.y = FLOOR; inner.receiveShadow = true;
  const hearth = new THREE.Mesh(new THREE.CircleGeometry(2.72, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x8c7b68, roughness: 0.95 })); hearth.position.y = FLOOR + 0.002; hearth.receiveShadow = true;
  // arch tunnel through the wall thickness
  const ring = new THREE.Shape(); ring.moveTo(-1.32, 0); ring.lineTo(-1.32, MOUTH_H); ring.absarc(0, MOUTH_H, 1.32, Math.PI, 0, true); ring.lineTo(1.32, 0); ring.lineTo(-1.32, 0);
  const hole = new THREE.Path(); hole.moveTo(-MOUTH_W, 0); hole.lineTo(MOUTH_W, 0); hole.lineTo(MOUTH_W, MOUTH_H); hole.absarc(0, MOUTH_H, MOUTH_W, 0, Math.PI, false); hole.lineTo(-MOUTH_W, 0); ring.holes.push(hole);
  const tunnel = shadowy(new THREE.Mesh(new THREE.ExtrudeGeometry(ring, { depth: 1.35, bevelEnabled: false, curveSegments: 40 }), brickMat)); tunnel.position.set(0, FLOOR, 1.95);
  // wedge-stone arch, jambs and keystone on the face
  const face = new THREE.Group(); face.position.set(0, FLOOR, 3.32);
  for (let i = 0; i < 13; i++) {
    const a = Math.PI * (i + 0.5) / 13, b = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.268, 0.14), i === 6 ? keyStone : voussoir);
    b.position.set(Math.cos(a) * 1.16, MOUTH_H + Math.sin(a) * 1.16, 0); b.rotation.z = a; face.add(shadowy(b));
  }
  for (const sx of [-1, 1]) for (let j = 0; j < 2; j++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.29, 0.14), voussoir); b.position.set(sx * 1.16, 0.16 + j * 0.31, 0); face.add(shadowy(b)); }
  const sill = shadowy(new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.18, 1.15), stone)); sill.position.set(0, FLOOR - 0.09, 3.85);
  // chimney
  const chimney = shadowy(new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 1.25, 24), brickMat)); chimney.position.set(0, FLOOR + 2.55, 1.55);
  const cap = shadowy(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.12, 24), stone)); cap.position.set(0, FLOOR + 3.2, 1.55);
  world.add(plinth, outer, inner, hearth, tunnel, face, sill, chimney, cap);

  // ---------- the fire: logs and embers at the back-left, lighting the interior ----------
  const FIRE = new THREE.Vector3(-1.15, FLOOR, -1.0);
  const logMat = new THREE.MeshStandardMaterial({ color: 0x3b2416, roughness: 0.9, emissive: 0xff4a10, emissiveIntensity: 0.25 });
  [[0.5, 0.12], [-0.6, 0.13], [1.4, 0.3]].forEach(([yaw, y], i) => { const l = shadowy(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.15, 10).rotateZ(Math.PI / 2), logMat)); l.position.set(FIRE.x + (i - 1) * 0.12, FLOOR + y, FIRE.z); l.rotation.y = yaw; world.add(l); });
  const emberMat = new THREE.MeshStandardMaterial({ color: 0x2a140a, emissive: 0xff5a14, emissiveIntensity: 1.4, roughness: 0.8 });
  for (let i = 0; i < 14; i++) { const e = new THREE.Mesh(new THREE.IcosahedronGeometry(0.07 + (i % 3) * 0.02, 0), emberMat); e.position.set(FIRE.x + Math.sin(i * 2.4) * 0.45, FLOOR + 0.04, FIRE.z + Math.cos(i * 1.7) * 0.4); world.add(e); }
  const fireLight = new THREE.PointLight(0xff7a2a, 36, 0, 2); fireLight.position.set(FIRE.x, FLOOR + 0.8, FIRE.z + 0.2); fireLight.castShadow = !mobile; world.add(fireLight);
  const spill = new THREE.PointLight(0xff8a3d, 5, 0, 2); spill.position.set(0, FLOOR + 0.7, 2.6); world.add(spill);
  const sprite = (color, blending, opacity) => new THREE.Sprite(new THREE.SpriteMaterial({ map: assets().soft, color, transparent: true, blending, depthWrite: false, opacity }));
  const flames = Array.from({ length: mobile ? 10 : 18 }, (_, i) => { const s = sprite(i % 3 ? 0xff8a2c : 0xffc25a, THREE.AdditiveBlending, 0.6); s.userData = { x: Math.sin(i * 2.3) * 0.4, z: Math.cos(i * 1.9) * 0.3, ph: i * 1.7 }; s.renderOrder = 5; world.add(s); return s; });
  const smoke = Array.from({ length: 8 }, (_, i) => { const s = sprite(0x8d8580, THREE.NormalBlending, 0.15); s.userData = { ph: i / 8 }; world.add(s); return s; });
  const heat = { v: 1 };
  S.onFrame((dt, now) => {
    const t = now / 1000;
    flames.forEach(s => { const { x, z, ph } = s.userData, f = 0.7 + 0.3 * Math.sin(t * 9 + ph) * Math.sin(t * 5.3 + ph * 2), rise = ((t * 0.9 + ph * 0.13) % 1);
      s.position.set(FIRE.x + x * (1 - rise * 0.6), FLOOR + 0.25 + rise * 0.9 * heat.v, FIRE.z + z); s.scale.setScalar((0.75 + 0.35 * f) * (1 - rise * 0.5) * (0.85 + 0.3 * heat.v)); s.material.opacity = (0.65 - rise * 0.5) * f; });
    fireLight.intensity = 30 * heat.v + 8 * Math.sin(t * 13) * Math.sin(t * 7.7); spill.intensity = 4 * heat.v + Math.sin(t * 11);
    logMat.emissiveIntensity = 0.22 + 0.1 * Math.sin(t * 6);
    smoke.forEach(s => { const k = (t * 0.25 + s.userData.ph) % 1; s.position.set(Math.sin(k * 5 + s.userData.ph * 9) * 0.25 * k, FLOOR + 3.35 + k * 2.2, 1.55 - k * 0.4); s.scale.setScalar(0.5 + k * 1.6); s.material.opacity = 0.16 * Math.sin(Math.PI * k); });
  });
  S.keepAwake(() => true);

  // ---------- peel + pizza ----------
  const wood = new THREE.MeshStandardMaterial({ color: 0x7e532d, roughness: 0.72 });
  const peel = new THREE.Group(); const W = 0.9;
  const blade = new THREE.Shape(); blade.moveTo(-W, -W + 0.25); blade.quadraticCurveTo(-W, -W, -W + 0.25, -W); blade.lineTo(W - 0.25, -W); blade.quadraticCurveTo(W, -W, W, -W + 0.25); blade.lineTo(W, W - 0.15); blade.quadraticCurveTo(W, W, W - 0.15, W); blade.lineTo(-W + 0.15, W); blade.quadraticCurveTo(-W, W, -W, W - 0.15);
  const bladeMesh = shadowy(new THREE.Mesh(new THREE.ExtrudeGeometry(blade, { depth: 0.035, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.015, bevelSegments: 2 }).rotateX(-Math.PI / 2), wood));
  const handleMesh = shadowy(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 3.6), wood)); handleMesh.position.set(0, 0.02, W + 1.8);
  peel.add(bladeMesh, handleMesh); world.add(peel);
  const bake = { value: 0.06 };
  const P = buildPizza(spec, bake); const pz = P.group; pz.scale.setScalar(0.42); world.add(pz);
  pz.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

  // ---------- camera + timeline ----------
  const look = new THREE.Vector3(); const cam = {};
  const applyCam = () => { if (cam.x === undefined) return; camera.position.set(cam.x, cam.y, cam.z); camera.lookAt(look.set(cam.lx, cam.ly, cam.lz)); };
  const fitK = () => (camera.aspect < 1 ? Math.min(1.7, 1.15 / camera.aspect) : 1);
  const shot = (x, y, z, lx, ly, lz) => () => { const k = fitK(); return { x: x * k, y: y + (k - 1) * 1.2, z: z * k, lx, ly, lz }; };
  const WIDE = shot(4.6, 4.4, 13.8, 0, 1.9, 1.6), MOUTH = shot(1.3, 3.2, 9.8, -0.2, 1.55, 0.9);
  S.setFit(() => applyCam()); S.onFrame(applyCam);
  const at = z => { peel.position.set(0, FLOOR + 0.01, z); pz.position.set(0, FLOOR + 0.06, z); };
  const IN = 0.65; // where the pizza rests on the oven floor
  let done = false; const finish = () => { if (!done) { done = true; onDone(); } };
  const meltIt = (tl, t, d) => tl.to(P.melt.material, { alphaTest: 0.5, duration: d, ease: 'power1.inOut' }, t).to(P.bits.mesh.scale, { y: 0.25, duration: d * 0.9 }, t).to(bake, { value: 1, duration: d * 1.1, ease: 'power1.inOut' }, t).set(P.bits.mesh, { visible: false }, t + d);
  const tl = gsap.timeline({ onComplete: finish });
  if (quick) {
    Object.assign(cam, MOUTH()); at(4.8);
    tl.to([peel.position, pz.position], { z: IN, duration: 0.6, ease: 'power2.inOut' }, 0)
      .to(peel.position, { z: 7, duration: 0.45, ease: 'power2.in' }, 0.62)
      .to(heat, { v: 1.6, duration: 0.2, yoyo: true, repeat: 1 }, 0.6);
    meltIt(tl, 0.7, 0.8); tl.to({}, { duration: 0.2 }, 1.5);
  } else {
    Object.assign(cam, WIDE()); at(6.4);
    tl.to([peel.position, pz.position], { z: 3.9, duration: 1.0, ease: 'power2.inOut' }, 0.25) // up to the sill
      .to([peel.position, pz.position], { z: IN, duration: 1.0, ease: 'power2.inOut' }, 1.3) // through the mouth onto the floor
      .to(cam, { ...MOUTH(), duration: 1.9, ease: 'power2.inOut' }, 0.9)
      .to(peel.position, { z: 7.5, duration: 0.7, ease: 'power2.in' }, 2.4) // peel slides back out, pizza stays
      .to(heat, { v: 1.7, duration: 0.3, yoyo: true, repeat: 1 }, 2.5);
    meltIt(tl, 2.6, 1.4); tl.to({}, { duration: 0.4 }, 4.0);
  }
  applyCam(); S.kick(200);
  return { skip: () => { tl.progress(1); finish(); }, seek: t => { tl.pause(); tl.time(t); S.kick(300); }, dispose: () => { tl.kill(); S.dispose(); } };
}
