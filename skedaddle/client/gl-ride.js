// What he travels in when he isn't on foot: the moon buggy, the stores trolley, the Flyer. Wheels turn at road speed,
// the body rides its springs, and he sits in it.
import * as T from "./three.js";
import { ASSETS } from "./gl-assets.js";
import { heightAt } from "./gl-world.js";
import { merge } from "./gl-museum.js";

/** rear: metres of vehicle behind his hips (that's where the head hits). zoom: how much further back the camera sits.
    tall: changes for a phone held upright (yaw turns the camera further round; reach shortens the head's lead).
    back: how far behind the middle he sits; deck: how high the rails stand; raise: how far off the marked seat.
    lead: how far left of his usual spot he sits on screen, to leave room for what sticks out in front. */
const RIDES = { buggy: { rear: 1.35, zoom: 1.4, lead: 0.12, tall: { lead: 0.09, reach: 0.45 }, bounce: 1.3 }, trolley: { rear: 1.2, zoom: 1.2, lead: 0.1, tall: { lead: 0.04, reach: 0.5 }, bounce: 0.25 }, flyer: { rear: 2.6, zoom: 1.5, lead: 0.1, tall: { lead: 0.15, reach: 0.6, yaw: -0.3 }, bounce: 0.5 }, swim: { rear: 0.9, zoom: 1.02, lead: 0.03, tall: { reach: 0.6, lead: 0.02 }, bounce: 0 } };
/** Which of his recorded seated poses suits each. */
const POSE = { buggy: "jeep", trolley: "cart", flyer: "plane" };

/** A stout red biplane off a museum ceiling: solid shapes, so it reads at a glance against the sky. Nose towards +z, wheels on y = 0. */
function buildBiplane() {
  const g = new T.Group(), paint = (color, roughness = .45, metalness = 0) => new T.MeshStandardMaterial({ color, roughness, metalness });
  const red = paint(0xb8231c, .38), cream = paint(0xeadfc2, .7), wood = paint(0x7a4a26, .55), dark = paint(0x17171a, .8), brass = paint(0xc99a45, .3, .9);
  cream.name = "cloth";   // the wings let the sun through, or he sits in the dark
  const add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0, to = g) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); to.add(o); return o; };
  const box = (w, h, d) => new T.BoxGeometry(w, h, d), rod = (r, l) => new T.CylinderGeometry(r, r, l, 10);
  const hull = [[.02, -2.4], [.09, -2.35], [.16, -1.9], [.28, -1.1], [.40, -.4], [.44, .3], [.45, 1.0]].map(([r, z]) => new T.Vector2(r, z));
  add(new T.LatheGeometry(hull, 28), red, 0, 1.12, 0, Math.PI / 2);
  add(new T.LatheGeometry([[.47, .95], [.49, 1.1], [.46, 1.38], [.30, 1.5], [.02, 1.52]].map(([r, z]) => new T.Vector2(r, z)), 28), brass, 0, 1.12, 0, Math.PI / 2);
  add(new T.LatheGeometry([[.415, -.62], [.42, -.5]].map(([r, z]) => new T.Vector2(r, z)), 28), cream, 0, 1.12, 0, Math.PI / 2);   // a band round the tail
  const pit = add(rod(.33, .1), dark, 0, 1.47, -.12); pit.scale.z = 1.35;
  add(box(.5, .22, .03), paint(0xbfd4dc, .1), 0, 1.66, .5, -.5);
  // Wings with a rounded leading edge; both sit ahead of him so nothing crosses his face.
  const wing = (y, z, span) => { const a = add(rod(.5, span), cream, 0, y, z, 0, 0, Math.PI / 2); a.scale.set(.13, 1, 1.05); const tip = s => { const t = add(rod(.5, .3), red, s * (span / 2 - .16), y, z, 0, 0, Math.PI / 2); t.scale.set(.137, 1, 1.07); }; tip(1); tip(-1); };
  wing(.86, .55, 4.2); wing(2.3, .8, 4.8);
  for (const s of [-1, 1]) for (const [x, z] of [[1.7, .35], [1.7, .95], [.3, .5], [.3, 1]]) add(rod(.028, 1.42), wood, s * x, 1.58, z, .15);
  const fin = new T.Shape(); fin.moveTo(0, 0); fin.quadraticCurveTo(-.15, .75, -.55, .8); fin.quadraticCurveTo(-.78, .5, -.7, 0);
  add(new T.ExtrudeGeometry(fin, { depth: .05, bevelEnabled: false }), red, .025, 1.18, -1.7, 0, -Math.PI / 2);
  const tail = add(rod(.4, 1.7), cream, 0, 1.18, -2.05, 0, 0, Math.PI / 2); tail.scale.set(.1, 1, .8);
  for (const s of [-1, 1]) {
    const w = new T.Group(); w.name = "wheel" + s; w.position.set(s * .58, .325, .72); g.add(w);
    add(rod(.325, .13), dark, 0, 0, 0, 0, 0, Math.PI / 2, w); add(rod(.2, .15), cream, 0, 0, 0, 0, 0, Math.PI / 2, w); add(box(.16, .05, .3), wood, 0, 0, 0, 0, 0, 0, w);
    add(rod(.03, .75), wood, s * .42, .6, .72, 0, 0, s * .42);
  }
  add(rod(.03, 1.2), dark, 0, .325, .72, 0, 0, Math.PI / 2); add(rod(.03, .75), dark, 0, .72, -1.95, .35);
  const prop = new T.Group(); prop.name = "prop"; prop.position.set(0, 1.12, 1.58); g.add(prop);
  add(box(.13, 1.9, .04), wood, 0, 0, 0, 0, 0, 0, prop); add(new T.SphereGeometry(.12, 14, 10), brass, 0, 0, 0, 0, 0, 0, prop);
  // One draw for each paint, not one for each strut: only the wheels and propeller move on their own.
  for (const to of [g, ...g.children.filter(o => o.isGroup)]) {
    const by = new Map(); for (const o of to.children.filter(o => o.isMesh)) { o.updateMatrix(); by.set(o.material, [...(by.get(o.material) || []), o.geometry.applyMatrix4(o.matrix)]); to.remove(o); }
    for (const [m, list] of by) to.add(new T.Mesh(merge(list), m));
  }
  return g;
}

export function createRide(scene) {
  const loaded = new Map(), body = new T.Group(), hip = new T.Vector3();
  let now = null, spec = null, y = 0, vy = 0, pitch = 0, vp = 0, roll = 0, spin = 0, sitY = null;
  const road = z => Math.sin(z * 1.31) * .6 + Math.sin(z * 2.9 + 1) * .3 + Math.sin(z * 5.3) * .16;   // bumps, in the same place each time he crosses them
  scene.add(body);
  const load = async name => {
    if (!name || name === "swim" || loaded.has(name)) return;
    const [g, all] = await Promise.all([name === "flyer" ? { scene: buildBiplane() } : ASSETS.glb(`vehicles/${name}.glb`), ASSETS.json("vehicles/vehicles.json")]);
    g.scene.traverse(o => { if (o.isMesh) { o.castShadow = o.material.name !== "cloth"; o.receiveShadow = true; } });
    const parts = []; g.scene.traverse(o => { if (/^wheel/.test(o.name) || /^prop/.test(o.name)) parts.push(o); });
    // A spinning propeller is a shimmer, not three crisp blades.
    for (const prop of parts.filter(p => /^prop/.test(p.name))) {
      prop.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = .3; o.castShadow = false; } });
      const disc = new T.Mesh(new T.PlaneGeometry(2.1, 2.1), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide,
        vertexShader: "varying vec2 q; void main(){ q = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
        fragmentShader: "varying vec2 q; void main(){ float r = length(q), a = atan(q.y, q.x); float k = (.10 + .10 * pow(abs(cos(a)), 6.)) * smoothstep(1., .8, r) * smoothstep(.08, .3, r); gl_FragColor = vec4(.30, .20, .12, k); }" }));
      disc.position.z = .03; prop.add(disc);
    }
    loaded.set(name, { g: g.scene, info: all[name], parts });
  };
  return {
    load, /** The vehicle itself, if it's loaded and he isn't in it. */ model: name => { const l = loaded.get(name); return l && l !== now ? l.g : null; }, get rear() { return spec ? spec.rear : 0.42; }, get zoom() { return spec ? spec.zoom : 1; }, /** The box that stays sharp while the world blurs past. */
    get shield() { return !now ? [1, .55, .8] : spec === RIDES.flyer ? [.2, .3, .15] : spec === RIDES.buggy ? [.6, .55, .32] : [.8, .55, .7]; }, get lead() { return spec ? spec.lead : 0; }, get tall() { return spec && spec.tall || {}; },
    board(name, runner) {
      body.clear(); spec = RIDES[name] || null; now = loaded.get(name) || null; sitY = null;
      runner.seat = POSE[name] || name; runner.mode = !name ? "foot" : name === "swim" ? "swim" : "seat";
      if (now) body.add(now.g);
    },
    show(on) { body.visible = on; }, get wheels() { return Boolean(now); }, get flies() { return Boolean(now) && spec === RIDES.flyer; },
    kick(k) { vy += k * .5; vp -= k * .12; },   // the floor jumps when the head lands
    /** z: how far along he is. push: how fast he's speeding up. */
    update(dt, v, z, push) {
      if (!now) return;
      spin += v * dt;
      for (const p of now.parts) if (/^prop/.test(p.name)) p.rotation.z += dt * (8 + v * 4); else p.rotation.x = spin / now.info.wheelRadius;
      // On its springs: each axle follows the road, the body lags and settles, squats when it pulls away and dips when it slows.
      const f = road(z + .9), r = road(z - .9), a = .02 * spec.bounce, n = Math.max(1, Math.ceil(dt * 120)), h = dt / n;
      for (let i = 0; i < n; i++) { vy += (((f + r) * a - y) * 170 - vy * 9) * h; y += vy * h; vp += (((r - f) * a * .55 - push * .005 - pitch) * 120 - vp * 8) * h; pitch += vp * h; }
      roll = Math.sin(z * .83) * .008 * spec.bounce;
      for (const p of now.parts) if (!/^prop/.test(p.name)) p.position.y = (p.userData.y ??= p.position.y) - y + pitch * p.position.z;   // the wheels stay on the ground while the body moves
    },
    /** Put the vehicle on the ground under him, and him in its seat. */
    place(x, z, him, st) {
      if (spec === RIDES.swim) { him.position.y += 0.62 + Math.sin(st.t * 2.1) * 0.05; him.rotation.x = -0.05; }   // well off the bottom, going flat out
      if (!now) return;
      body.position.set(x, heightAt(x, z) + (spec.deck || 0) + y + st.lift, z + (spec.back || 0)); body.rotation.set(pitch + (st.nose || 0), him.rotation.y, roll);
      if (sitY === null) { him.updateMatrixWorld(true); him.getObjectByName("pelvis").getWorldPosition(hip); sitY = hip.y - him.position.y; }
      hip.set(...now.info.seat); hip.y += spec.raise || 0; hip.z -= spec.back || 0; body.updateMatrixWorld(); body.localToWorld(hip);
      him.position.set(hip.x, hip.y - sitY, hip.z); him.rotation.x = body.rotation.x; him.rotation.z = roll;
    }
  };
}
