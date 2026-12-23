// The river: he swims for it, and the boulder comes rolling along the bed behind him with the water piling up in front.
import * as T from "./three.js";
import { mulberry32 } from "../shared/rng.js";
import { LEN, pathX, half, ss, wob, wind, touch, ground, canopyShade, forestWall, kit, tiles } from "./gl-world.js";
import { plant } from "./gl-jungle.js";

const BANK = 4.2, BED = -0.95;
/** A bed about a metre down, and the far bank climbing out of it. The camera floats over the near side. */
const height = (x, z) => { const d = x - pathX(z), e = half(z) + BANK + wob(z, z) * .4; return BED - .5 * ss(0, -5, d) + ss(e - 2.6, e + .4, d) * 1.25 + ss(e, e + 9, d) * (2.4 + wob(x * .4, z) * .6); };

/** Murky green water: waves that travel, sky and forest mirrored at a glance, foam where something breaks it. */
function water(G) {
  const m = new T.MeshStandardMaterial({ color: 0x14231a, roughness: .07, metalness: 0 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { t: wind, ball: touch.ball, feet: touch.feet });
    s.vertexShader = "varying vec3 vW;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvW = (modelMatrix * vec4(transformed, 1.)).xyz;");
    s.fragmentShader = `varying vec3 vW; uniform float t; uniform vec4 ball; uniform vec3 feet;
      float h1(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h1(i), h1(i+vec2(1,0)), f.x), mix(h1(i+vec2(0,1)), h1(i+vec2(1,1)), f.x), f.y); }
      float ring(vec2 q, float r0, float sp){ float d = length(q) - r0; return sin(d * 9. - t * sp) * exp(-max(0., d) * 1.3) * step(0., d); }
      float wave(vec2 p){ float a = vn(p * vec2(1.3, .8) + vec2(0., t * .55)) * .55 + vn(p * vec2(3.1, 2.2) - vec2(t * .5, -t * .9)) * .26 + vn(p * 7.3 + vec2(t * .9, t * 1.3)) * .1 + vn(p * 17. - t) * .035;
        return a + ring(p - ball.xz, 1.35, 7.) * .3 + ring(p - feet.xz, .3, 8.) * .14; }
      float foamAt(vec2 p){ vec2 b = p - ball.xz, f = p - feet.xz; float n = vn(p * 5. + vec2(0., t * 1.6)) * .6 + vn(p * 13. - t * 1.2) * .4;
        float k = smoothstep(1.0, .0, abs(length(b) - 1.35) - .05) * 1.1 + smoothstep(1.6, .0, abs(b.x)) * smoothstep(-6., -1., b.y) * step(b.y, 0.) * .75;
        k += exp(-dot(f, f) * 1.6) * .8 + smoothstep(.55, .0, abs(f.x)) * smoothstep(-3.6, -.2, f.y) * step(f.y, .1) * .7;
        return smoothstep(.36, .95, n * k * 1.25) * (.45 + .55 * vn(p * 31. + t)); } float foam;\n` + s.fragmentShader
      .replace("#include <map_fragment>", "foam = foamAt(vW.xz); diffuseColor.rgb = mix(diffuseColor.rgb * (.7 + .6 * vn(vW.xz * .35)), vec3(.20, .235, .22) * (.55 + .75 * vn(vW.xz * 19. - t)), foam * .85);")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(roughness, .8, foam);")
      .replace("#include <normal_fragment_maps>", `{ vec2 e = vec2(.03, 0.); float far = exp(-length(vViewPosition) * .055), h = wave(vW.xz); vec3 n = normalize(vec3((h - wave(vW.xz + e.xy)) * .20 * far, e.x, (h - wave(vW.xz + e.yx)) * .20 * far)); normal = normalize((viewMatrix * vec4(n, 0.)).xyz); }`)
      .replace("#include <opaque_fragment>", "#include <opaque_fragment>\ngl_FragColor.a = clamp(foam, 0., 1.);");   // the clear water mirrors
  };
  const geo = new T.PlaneGeometry(26, LEN).rotateX(-Math.PI / 2).translate(-3, 0, LEN / 2);
  G.forEach(g => { const w = new T.Mesh(geo, m); w.receiveShadow = true; g.add(w); });
  return m;
}

export async function buildRiver(scene, { phone }) {
  const rnd = mulberry32(808), tile = tiles(scene), { G } = tile;
  await ground(G, { height, edge: 5.2, wet: .7 }); canopyShade(G, rnd); const mirror = water(G);
  const [plants, trunks, rocks, log] = await kit("jungle", ["plants", "trunks", "rocks", "log"]);
  plant(G, rnd, { plants, trunks, rocks, log }, phone, { heightAt: height, bank: BANK - .4 });
  return { ...tile, far: await forestWall(tile.root), height, bed: BED, mirror,
    /** Spray off the front of the boulder and from his arms. */
    update(dt, st, { dust, chips, boulder }) {
      const b = boulder.position; if (st.v < .5) return;
      for (let i = 0; i < 3; i++) if (Math.random() < dt * 30) chips.throwUp(b.x + (Math.random() - .5) * 2.4, .05, b.z + 1.1, 3.2, .7);
      if (Math.random() < dt * 22) dust.puff(b.x + (Math.random() - .5) * 2, .1, b.z + 1.2, .5, .8);
      if (Math.random() < dt * 26) chips.throwUp(pathX(st.z) + (Math.random() - .5) * .7, .06, st.z + (Math.random() < .5 ? .75 : -.8), 1.7, .45);
    } };
}
