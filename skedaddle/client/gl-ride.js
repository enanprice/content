// What he travels in when he isn't on foot: the moon buggy, the stores trolley, the Flyer. Wheels turn at road speed,
// the body rides its springs, and he sits in it.
import * as T from "./three.js";
import { ASSETS } from "./gl-assets.js";
import { heightAt } from "./gl-world.js";

/** rear: metres of vehicle behind his hips (that's where the head hits). zoom: how much further back the camera sits.
    tall: changes for a phone held upright (yaw turns the camera further round; reach shortens the head's lead).
    back: how far behind the middle he sits; deck: how high the rails stand; raise: how far off the marked seat.
    lead: how far left of his usual spot he sits on screen, to leave room for what sticks out in front. */
const RIDES = { buggy: { rear: 1.35, zoom: 1.4, lead: 0.12, tall: { lead: 0.09, reach: 0.45 }, bounce: 1.3 }, trolley: { rear: 1.2, zoom: 1.2, lead: 0.1, tall: { lead: 0.04, reach: 0.5 }, bounce: 0.25 }, flyer: { rear: 3.0, zoom: 1.75, lead: 0.1, tall: { lead: 0.15, reach: 0.6, yaw: -0.3 }, bounce: 0.5 }, swim: { rear: 0.9, zoom: 1.02, lead: 0.03, tall: { reach: 0.6, lead: 0.02 }, bounce: 0 } };
/** Which of his recorded seated poses suits each. */
const POSE = { buggy: "jeep", trolley: "cart", flyer: "plane" };

export function createRide(scene) {
  const loaded = new Map(), body = new T.Group(), hip = new T.Vector3();
  let now = null, spec = null, y = 0, vy = 0, pitch = 0, vp = 0, roll = 0, spin = 0, sitY = null;
  const road = z => Math.sin(z * 1.31) * .6 + Math.sin(z * 2.9 + 1) * .3 + Math.sin(z * 5.3) * .16;   // bumps, in the same place each time he crosses them
  scene.add(body);
  const load = async name => {
    if (!name || name === "swim" || loaded.has(name)) return;
    const [g, all] = await Promise.all([ASSETS.glb(`vehicles/${name}.glb`), ASSETS.json("vehicles/vehicles.json")]);
    g.scene.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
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
