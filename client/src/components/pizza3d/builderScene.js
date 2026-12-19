import gsap from 'gsap';
if (typeof window !== 'undefined') window.__gsap = gsap; // lets tests slow the animation down
import { THREE, createStage, crustGeo, crustMaterial, setCrustTint, baseTop, sauceMesh, setSauceKind, SAUCE_KIND, SAUCE_COLOR, cheeseBits, makeTopping, place, COUNT, LIFT, seeded } from './kit';

/**
 * Live 3D builder. update(cfg, layers, spin) diffs against what is on the tray and queues the matching move:
 * dough is dropped and pressed out, sauce is poured from a ladle then spread with its back,
 * cheese is sprinkled in a shower, and each topping arrives in its own way.
 */
export function createBuilderScene(host, { reduce = false } = {}) {
  const S = createStage(host); const { world } = S; const mobile = S.mobile;
  const target = new THREE.Vector3(0, 0.2, 0.2), dir = new THREE.Vector3(0, 0.8, 0.98).normalize();
  S.setFit((cam) => { const k = cam.aspect < 1 ? Math.min(1.5, 1 / cam.aspect) : 1; cam.position.copy(target).addScaledVector(dir, 12 * k); cam.lookAt(target); });
  const rnd = seeded('builder');

  // ---------- steel baking tray ----------
  const trayPts = [[0, 0.012], [2.3, 0.012], [2.37, 0.03], [2.43, 0.12], [2.48, 0.14], [2.51, 0.125], [2.47, 0.09], [2.4, 0.004], [2.3, 0], [0, 0]].map(([x, y]) => new THREE.Vector2(x, y));
  const tray = new THREE.Mesh(new THREE.LatheGeometry(trayPts, 128), new THREE.MeshStandardMaterial({ color: 0x55514d, metalness: 0.85, roughness: 0.36, side: THREE.DoubleSide }));
  tray.castShadow = tray.receiveShadow = true; world.add(tray);
  const pizza = new THREE.Group(); pizza.position.y = 0.012; world.add(pizza);

  // ---------- dough ----------
  const bake = { value: 0.06 }; // raw dough on the tray; the oven bakes it
  const crustMat = crustMaterial('classic', bake);
  const crust = new THREE.Mesh(crustGeo('classic'), crustMat); crust.castShadow = crust.receiveShadow = true; crust.visible = false; pizza.add(crust);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.75, 48, 32), crustMat); ball.castShadow = true; ball.visible = false; pizza.add(ball);
  const layers = new THREE.Group(); layers.position.y = baseTop('classic'); pizza.add(layers);

  // ---------- sauce + ladle ----------
  const sauce = sauceMesh('red'); sauce.position.y = 0.008; sauce.visible = false; layers.add(sauce);
  const metal = new THREE.MeshStandardMaterial({ color: 0xd4d4d4, metalness: 1, roughness: 0.22, side: THREE.DoubleSide });
  const ladle = new THREE.Group(); world.add(ladle); ladle.visible = false;
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.34, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), metal); bowl.castShadow = true;
  const fillMat = new THREE.MeshPhysicalMaterial({ color: SAUCE_COLOR.red, roughness: 0.3, clearcoat: 0.6 });
  const fill = new THREE.Mesh(new THREE.CircleGeometry(0.3, 32).rotateX(-Math.PI / 2), fillMat); fill.position.y = -0.05;
  // rolled rim, then a handle that leaves the rim, rises through a curved neck and runs out to a grip
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.338, 0.013, 10, 48).rotateX(Math.PI / 2), metal);
  const handlePath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.325, -0.035, 0), new THREE.Vector3(0.352, 0.06, 0), new THREE.Vector3(0.39, 0.2, 0),
    new THREE.Vector3(0.47, 0.34, 0), new THREE.Vector3(0.62, 0.45, 0), new THREE.Vector3(1.05, 0.68, 0), new THREE.Vector3(1.58, 0.96, 0),
  ], false, 'catmullrom', 0.35);
  const handle = new THREE.Mesh(new THREE.TubeGeometry(handlePath, 64, 0.026, 12, false), metal); handle.castShadow = true;
  const joint = new THREE.Mesh(new THREE.SphereGeometry(0.034, 16, 12), metal); joint.position.set(0.326, -0.03, 0);
  const grip = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.32, 6, 14), new THREE.MeshStandardMaterial({ color: 0x2a211c, roughness: 0.55 }));
  const gEnd = handlePath.getPoint(1), gDir = handlePath.getTangent(1);
  grip.position.copy(gEnd).addScaledVector(gDir, -0.14); grip.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), gDir); grip.castShadow = true;
  ladle.add(bowl, rim, fill, handle, joint, grip);
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.055, 1, 14).translate(0, -0.5, 0), fillMat); stream.visible = false; world.add(stream);
  const lip = new THREE.Vector3();
  const sauceY = () => pizza.position.y + layers.position.y + sauce.position.y;
  const syncStream = () => { lip.set(-0.33, 0.02, 0); ladle.localToWorld(lip); stream.position.copy(lip); stream.scale.y = Math.max(0.001, lip.y - sauceY()); };

  // ---------- cheese + toppings ----------
  let bits = null; const tops = new Map(); const occupied = []; let spin = false;
  S.onFrame(dt => { if (spin) pizza.rotation.y += dt * 0.35; if (stream.visible) syncStream(); });
  S.keepAwake(() => spin);

  // ---------- timelines ----------
  const doughTl = (base, first) => {
    const tl = gsap.timeline({ paused: true });
    crust.geometry = crustGeo(base); setCrustTint(crustMat, base);
    tl.to(layers.position, { y: baseTop(base), duration: 0.3 }, 0);
    if (first) {
      ball.position.set(0, 3.4, 0); ball.scale.setScalar(1); const o = -0.55;
      tl.set(ball, { visible: true }, 0.55 + o).to(ball.position, { y: 0.75, duration: 0.5, ease: 'power2.in' }, 0.55 + o)
        .to(ball.scale, { x: 1.18, y: 0.78, z: 1.18, duration: 0.12 }, 1.05 + o).to(ball.position, { y: 0.6, duration: 0.12 }, 1.05 + o)
        .to(ball.scale, { x: 1, y: 1, z: 1, duration: 0.2 }, 1.17 + o).to(ball.position, { y: 0.75, duration: 0.2 }, 1.17 + o)
        .to(ball.scale, { x: 2.65, y: 0.1, z: 2.65, duration: 0.6, ease: 'power3.inOut' }, 1.45 + o).to(ball.position, { y: 0.04, duration: 0.6, ease: 'power3.inOut' }, 1.45 + o)
        .set(crust, { visible: true }, 1.78 + o).fromTo(crust.scale, { x: 0.9, y: 0.3, z: 0.9 }, { x: 1, y: 1, z: 1, duration: 0.55, ease: 'back.out(2.2)' }, 1.78 + o)
        .set(ball, { visible: false }, 2.0 + o);
    } else {
      tl.fromTo(crust.scale, { x: 0.94, y: 0.35, z: 0.94 }, { x: 1, y: 1, z: 1, duration: 0.55, ease: 'back.out(2.2)' }, 0);
    }
    return tl;
  };

  const YAW = -0.55, R0 = 0.22;
  const sauceTl = (kind, had) => {
    const tl = gsap.timeline({ paused: true });
    if (had) tl.to(sauce.material, { alphaTest: 0.999, duration: 0.3 });
    if (!kind) return tl.set(sauce, { visible: false });
    const k = SAUCE_KIND[kind] || 'red';
    tl.call(() => { setSauceKind(sauce, k); sauce.material.alphaTest = 0.999; sauce.visible = true; fillMat.color.setHex(SAUCE_COLOR[k]); fill.visible = true; });
    const t = tl.duration(), y0 = sauceY();
    ladle.position.set(3, 3.2, -1); ladle.rotation.set(0, YAW, 0);
    tl.set(ladle, { visible: true }, t)
      .to(ladle.position, { x: 0.32, y: y0 + 1.45, z: 0, duration: 0.6, ease: 'power2.out' }, t)
      .to(ladle.rotation, { z: 1.0, duration: 0.4, ease: 'power2.inOut' }, t + 0.6)
      .set(stream, { visible: true }, t + 0.85)
      .to(sauce.material, { alphaTest: 0.8, duration: 1.0, ease: 'power1.out' }, t + 0.85)
      .to(fill.scale, { x: 0.3, z: 0.3, duration: 1.0 }, t + 0.85)
      .set(stream, { visible: false }, t + 1.9).set(fill, { visible: false }, t + 1.9)
      // level the ladle and spread the sauce with the back of its bowl, in a spiral
      .to(ladle.rotation, { z: 0.1, y: YAW, duration: 0.45, ease: 'power2.inOut' }, t + 1.9)
      .to(ladle.position, { x: R0, z: 0, y: y0 + 0.35, duration: 0.45, ease: 'power2.inOut' }, t + 1.9);
    const sp = { p: 0 }, reveal = r => Math.min(0.8, Math.max(0.12, 1 - 0.86 * (r + 0.32) / 1.58));
    tl.to(sp, { p: 1, duration: 2.6, ease: 'none', onUpdate: () => {
      const p = sp.p, e = p * p * (3 - 2 * p);                   // smoothstep: eases in and out without a jerk
      const a = e * Math.PI * 2 * 2.75, r = R0 + (1.3 - R0) * Math.min(1, e * 1.12);
      ladle.position.x = Math.cos(a) * r; ladle.position.z = Math.sin(a) * r;
      ladle.position.y = y0 + 0.35 + Math.sin(a * 2) * 0.008;      // light pressure as it glides
      ladle.rotation.y = YAW + Math.sin(a) * 0.18;                 // wrist turns a little, handle stays in hand
      ladle.rotation.x = Math.cos(a) * 0.05;
      const want = reveal(r); if (want < sauce.material.alphaTest) sauce.material.alphaTest = want;
    } }, t + 2.35)
      .to(sauce.material, { alphaTest: 0.12, duration: 0.25 }, t + 4.95)
      .to(ladle.position, { y: y0 + 1.4, duration: 0.3, ease: 'power2.out' }, t + 4.95)
      .to(ladle.position, { y: 3.4, x: 3.2, z: -0.6, duration: 0.5, ease: 'power2.in' }, t + 5.25)
      .set(ladle, { visible: false }, t + 5.75).call(() => { fill.scale.set(1, 1, 1); ladle.rotation.set(0, 0, 0); });
    return tl;
  };

  const cheeseTl = (kind, had) => {
    const tl = gsap.timeline({ paused: true });
    if (had && bits) {
      const old = bits, o = { s: 1 };
      tl.to(o, { s: 0, duration: 0.3, onUpdate: () => { old.targets.forEach((t, i) => old.set(i, new THREE.Vector3(t.x, t.y, t.z), t.q, Math.max(0.001, o.s))); old.mesh.instanceMatrix.needsUpdate = true; } })
        .call(() => { layers.remove(old.mesh); old.mesh.geometry.dispose(); old.mesh.material.dispose(); });
      bits = null;
    }
    if (!kind) return tl;
    const b = cheeseBits(kind, mobile ? 320 : 480, rnd); bits = b; b.mesh.position.y = 0.02;
    const order = b.targets.map((t, i) => ({ i, k: t.r / 1.55 * 0.85 + ((t.a / (Math.PI * 2)) % 1) * 0.15 })).sort((x, y) => x.k - y.k);
    const spawn = new Float32Array(b.targets.length); order.forEach((o, n) => { spawn[o.i] = (n / order.length) * 1.5; });
    const pv = new THREE.Vector3(), pr = { p: 0 };
    const upd = () => {
      b.targets.forEach((t, i) => {
        const l = Math.min(1, Math.max(0, (pr.p - spawn[i]) / 0.42));
        if (l <= 0) { b.set(i, pv.set(t.x, 3, t.z), t.q, 0.001); return; }
        pv.set(t.x + Math.sin(i + l * 6) * 0.08 * (1 - l), t.y + 2.2 * (1 - l * l), t.z); b.set(i, pv, t.q, 1);
      });
      b.mesh.instanceMatrix.needsUpdate = true;
    };
    tl.call(() => { upd(); layers.add(b.mesh); }).to(pr, { p: 1.95, duration: 1.95, ease: 'none', onUpdate: upd });
    return tl;
  };

  const MANNER = { pepperoni: 'deal', olive: 'scatter', chilli: 'scatter', pepper: 'scatter', mushroom: 'lay', tomato: 'lay', onion: 'toss', basil: 'flutter', parsley: 'pinch' };
  const addTl = kind => {
    const tl = gsap.timeline({ paused: true });
    const spots = place(Array.from({ length: COUNT[kind] || 6 }, () => ({ kind })), rnd, occupied);
    const items = spots.map(s => { const m = makeTopping(kind); occupied.push(s); m.visible = false; layers.add(m); return { m, s }; });
    tops.set(kind, items);
    const manner = MANNER[kind] || 'lay', st = { deal: 0.09, scatter: 0.045, lay: 0.1, toss: 0.08, flutter: 0.1, pinch: 0.025 }[manner];
    const dur = { deal: 0.45, scatter: 0.6, lay: 0.5, toss: 0.6, flutter: 1.0, pinch: 0.35 }[manner];
    items.forEach(({ m, s }, i) => {
      const f = new THREE.Vector3(s.x, 0.07 + LIFT[kind], s.z), from = new THREE.Vector3(), pr = { k: 0 }, ph = rnd() * 6;
      if (manner === 'deal') from.set(3.6, f.y + 0.2, f.z * 0.4 + 0.8); else if (manner === 'scatter') from.set(f.x * 0.2, 2.6, f.z * 0.2);
      else if (manner === 'toss') from.set(-3.4, 1.4, 1.6); else if (manner === 'pinch') from.set(f.x + (rnd() - 0.5) * 0.3, 1.5, f.z + (rnd() - 0.5) * 0.3); else from.set(f.x, f.y + (manner === 'flutter' ? 2.8 : 0.9), f.z);
      const pose = () => {
        const k = pr.k, e = 1 - (1 - k) ** 3;
        m.position.lerpVectors(from, f, manner === 'flutter' || manner === 'pinch' ? k : e);
        if (manner === 'deal') { m.position.y += Math.sin(Math.PI * k) * 0.35; m.rotation.set(s.tx, s.yaw + (1 - e) * 9, s.tz); }
        else if (manner === 'scatter') { const b = k < 0.75 ? 0 : Math.sin((k - 0.75) / 0.25 * Math.PI) * 0.08; m.position.y = THREE.MathUtils.lerp(from.y, f.y, Math.min(1, k / 0.75) ** 2) + b; m.rotation.set(s.tx + (1 - k) * 5, s.yaw, s.tz + (1 - k) * 3); }
        else if (manner === 'toss') { m.position.y += 4 * 1.4 * k * (1 - k); m.rotation.set(s.tx + (1 - k) * 6, s.yaw + (1 - k) * 4, s.tz); }
        else if (manner === 'flutter') { m.position.x += Math.sin(k * 9 + ph) * 0.3 * (1 - k); m.rotation.set(s.tx + Math.sin(k * 11 + ph) * 0.7 * (1 - k), s.yaw + (1 - k) * 2.5, s.tz + Math.cos(k * 8 + ph) * 0.6 * (1 - k)); }
        else m.rotation.set(s.tx + (1 - e) * 0.6, s.yaw, s.tz);
      };
      tl.set(m, { visible: true }, i * st).to(pr, { k: 1, duration: dur, ease: manner === 'flutter' ? 'power1.in' : 'none', onStart: pose, onUpdate: pose }, i * st);
    });
    return tl;
  };

  const removeTl = kinds => {
    const tl = gsap.timeline({ paused: true });
    kinds.forEach(kind => (tops.get(kind) || []).forEach(({ m, s }, i) => {
      const o = occupied.indexOf(s); if (o >= 0) occupied.splice(o, 1);
      tl.to(m.position, { y: m.position.y + 0.9, duration: 0.35, ease: 'power2.in' }, i * 0.02).to(m.scale, { x: 0.01, y: 0.01, z: 0.01, duration: 0.35 }, i * 0.02).call(() => layers.remove(m), null, i * 0.02 + 0.36);
    }));
    kinds.forEach(k => tops.delete(k));
    return tl;
  };

  // ---------- queue ----------
  let chain = Promise.resolve(), pending = 0; const live = new Set();
  const enqueue = make => {
    pending++;
    chain = chain.then(() => new Promise(res => {
      const tl = make(); const end = () => { live.delete(tl); pending--; S.kick(200); res(); };
      if (!tl || !tl.duration()) { tl?.progress(1); return end(); }
      live.add(tl); tl.timeScale(reduce ? 40 : pending > 1 ? 2.4 : 1);
      tl.eventCallback('onUpdate', () => S.kick(150)); tl.eventCallback('onComplete', end); S.kick(200); tl.play();
    }));
  };

  tray.position.x = 6;
  enqueue(() => gsap.timeline({ paused: true }).to(tray.position, { x: 0, duration: reduce ? 0.01 : 0.8, ease: 'power3.out' }));

  const cur = { base: null, sauce: null, cheese: null, veg: new Set() };
  return {
    update(cfg, L, spinning) {
      if (!cfg.base) { S.kick(100); return; }                    // empty tray until a base is chosen
      if (cfg.base !== cur.base) { const first = !cur.base; cur.base = cfg.base; enqueue(() => doughTl(cfg.base, first)); }
      const ws = L.sauce ? cfg.sauce : null; if (ws !== cur.sauce) { const had = cur.sauce; cur.sauce = ws; enqueue(() => sauceTl(ws, had)); }
      const wc = L.cheese ? cfg.cheese : null; if (wc !== cur.cheese) { const had = cur.cheese; cur.cheese = wc; enqueue(() => cheeseTl(wc, had)); }
      const want = new Set(L.toppings ? cfg.veg : []); const rem = [...cur.veg].filter(k => !want.has(k)), add = [...want].filter(k => !cur.veg.has(k));
      rem.forEach(k => cur.veg.delete(k)); add.forEach(k => cur.veg.add(k));
      if (rem.length) enqueue(() => removeTl(rem)); add.forEach(k => enqueue(() => addTl(k)));
      spin = !!spinning && !reduce; S.kick(100);
    },
    whenIdle: () => chain,
    dispose: () => { live.forEach(t => t.kill()); S.dispose(); },
  };
}
