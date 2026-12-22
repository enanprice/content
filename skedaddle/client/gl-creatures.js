// Animals that share the path: macaws overhead, a thylacine bolting along the verge, a lemur dashing across,
// a snake easing off the track. Each is a rigged scan; they come and go so no two runs look the same.
import * as T from "./three.js";
import { ASSETS } from "./gl-assets.js";

export async function createCreatures(scene, { pathX, heightAt }) {
  const meta = await ASSETS.json("animals/animals.json"), live = [], pool = {};
  const make = async (name, n) => {
    const g = await ASSETS.glb("animals/" + meta[name].file);
    pool[name] = Array.from({ length: n }, () => {
      const o = T.cloneSkinned(g.scene), mixer = new T.AnimationMixer(o), acts = {};
      o.traverse(m => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; } });
      for (const c of g.animations) acts[c.name] = mixer.clipAction(c);
      o.visible = false; scene.add(o);
      return { name, o, mixer, acts, free: true };
    });
  };
  await Promise.all([make("macaw", 4), make("thylacine", 1), make("lemur", 1), make("snake", 1)]);
  const take = (name, clip, rate, fly) => {
    const c = pool[name].find(p => p.free); if (!c) return null;
    c.free = false; c.o.visible = true; c.mixer.stopAllAction(); c.acts[clip].reset().play(); c.acts[clip].timeScale = rate; c.mixer.setTime(Math.random()); c.fly = fly; c.t = 0; live.push(c); return c;
  };
  const SHOW = {
    macaw(z) {
      const side = Math.random() < .5 ? -1 : 1, n = 2 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) {
        const x0 = side * (7 + i * .9), y0 = 3.6 + Math.random() * 1.6, dz = i * 1.5 + Math.random();
        take("macaw", "flap", .95 + Math.random() * .15, (c, t) => { c.o.position.set(x0 - side * t * 2.6, y0 + Math.sin(t * 1.3 + i) * .25 + t * .12, z - 17 - dz + t * 9.2); c.o.rotation.set(0, Math.atan2(-side * 2.6, 9.2), side * .16); return t < 3.4; });
      }
    },
    thylacine(z, v) { const s = Math.random() < .5 ? -1 : 1; take("thylacine", "gallop", 1.35, (c, t, now) => { const zz = z - 9 + t * 5.9, x = pathX(zz) + s * (2.7 + Math.sin(t) * .25); c.o.position.set(x, heightAt(x, zz), zz); c.o.rotation.y = Math.atan2(pathX(zz + .5) - pathX(zz - .5), 1); return zz < now + 11; }); },
    lemur(z) { const s = Math.random() < .5 ? -1 : 1; take("lemur", "run", 1.5, (c, t) => { const zz = z + 3.5 + t * 2.2, x = pathX(zz) + s * (5 - t * 3.4); c.o.position.set(x, heightAt(x, zz) + .02, zz); c.o.rotation.y = Math.atan2(-s * 3.4, 2.2); return t < 3.2; }); },
    snake(z) { const s = Math.random() < .5 ? -1 : 1, z0 = z + 11; take("snake", "slither", 1.4, (c, t, now) => { const x = pathX(z0) + s * (1.2 + t * .7); c.o.position.set(x, heightAt(x, z0) + .01, z0); c.o.rotation.y = s * Math.PI / 2; return z0 > now - 12; }); }
  };
  let next = 1.2; const order = ["macaw", "thylacine", "lemur", "macaw", "snake"]; let k = 0;
  return {
    show: (name, z, v) => SHOW[name](z, v),
    clear() { for (const c of live) { c.free = true; c.o.visible = false; } live.length = 0; next = 1.2; },
    update(dt, z, v, running, onCall) {
      if (running && (next -= dt) <= 0) { const n = order[k++ % order.length]; SHOW[n](z, v); onCall(n); next = 3 + Math.random() * 3; }
      for (let i = live.length - 1; i >= 0; i--) { const c = live[i]; c.t += dt; c.mixer.update(dt); if (!c.fly(c, c.t, z)) { c.free = true; c.o.visible = false; live.splice(i, 1); } }
    }
  };
}
