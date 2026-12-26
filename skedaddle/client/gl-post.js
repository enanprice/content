// Everything between "the 3D scene is drawn" and "it's on screen": contact shadows (ambient occlusion),
// sun beams marched through the real shadow map, haze, motion blur, bloom and the film-style grade.
import {
  ShaderMaterial, OrthographicCamera, Mesh, PlaneGeometry, WebGLRenderTarget, HalfFloatType, DepthTexture,
  UnsignedIntType, NearestFilter, LinearFilter, Vector2, Vector3, Vector4, Matrix4, Color, NoColorSpace
} from "./three.js";

const VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const COMMON = `
precision highp float; precision highp sampler2D; precision highp sampler2DShadow;
varying vec2 vUv;
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }`;

export function createPost(renderer, { samples = 4, steps = 18, aoSamples = 10, taps = 8, lens = 16, hops = 18, half = 2, motion = true } = {}) {
  const cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new Mesh(new PlaneGeometry(2, 2)); quad.frustumCulled = false;
  const pass = (fragmentShader, uniforms, defines = {}) => new ShaderMaterial({ vertexShader: VERT, fragmentShader: COMMON + fragmentShader, uniforms, defines, depthTest: false, depthWrite: false });
  const u = v => ({ value: v });
  const target = (opts = {}) => new WebGLRenderTarget(4, 4, { type: HalfFloatType, colorSpace: NoColorSpace, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter, ...opts });

  const main = target({ samples, depthBuffer: true });
  main.depthTexture = new DepthTexture(4, 4, UnsignedIntType);
  main.depthTexture.minFilter = main.depthTexture.magFilter = NearestFilter;
  const airA = target(), airB = target(), comp = target();
  const blooms = [target(), target(), target(), target(), target()];

  const shared = {
    tDepth: u(main.depthTexture), invProj: u(new Matrix4()), invView: u(new Matrix4()), proj: u(new Matrix4()),
    camPos: u(new Vector3()), sunDir: u(new Vector3(0, 1, 0)), size: u(new Vector2(4, 4))
  };
  const air = pass(`
    uniform sampler2D tDepth; uniform sampler2DShadow tShadow; uniform mat4 invProj, invView, proj, shadowMat;
    uniform vec3 camPos, sunDir; uniform vec2 size; uniform float time, density, floorY, reach;
    vec3 viewAt(vec2 uv){ float d = texture2D(tDepth, uv).x; vec4 p = invProj * vec4(vec3(uv, d) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
    float hash(vec3 p){ p = fract(p * 0.3183099 + .1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float noise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
      return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
                 mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
    void main(){
      vec3 P = viewAt(vUv); vec2 px = 1.0 / size;
      // Normal from depth, using the nearer neighbour on each axis so edges stay clean.
      vec3 l = P - viewAt(vUv - vec2(px.x, 0.)), r = viewAt(vUv + vec2(px.x, 0.)) - P;
      vec3 b = P - viewAt(vUv - vec2(0., px.y)), t = viewAt(vUv + vec2(0., px.y)) - P;
      vec3 N = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(b.z) < abs(t.z) ? b : t));
      float j = ign(gl_FragCoord.xy), ao = 0.0;
      #if AO > 0
      float rad = 0.75, scale = proj[1][1] * 0.5 * rad / max(0.5, -P.z);
      for (int i = 0; i < AO; i++) {
        float k = (float(i) + 0.5) / float(AO), a = (float(i) + j) * 2.3999632;
        vec2 o = vec2(cos(a), sin(a)) * sqrt(k) * min(scale, 0.18); o.x *= size.y / size.x;
        vec3 v = viewAt(vUv + o) - P; float d2 = dot(v, v);
        ao += max(0.0, dot(v, N) - 0.03 - 0.002 * -P.z) / (d2 + 0.02) * smoothstep(rad * rad * 1.6, 0.0, d2) * rad;
      }
      ao = clamp(1.0 - ao * 2.1 / float(AO), 0.0, 1.0);
      #else
      ao = 1.0;
      #endif
      vec3 W = (invView * vec4(P, 1.0)).xyz, D = W - camPos; float len = length(D); D /= len;
      float far = min(len, reach), ds = far / float(STEPS), sum = 0.0, od = 0.0;
      for (int i = 0; i < STEPS; i++) {
        vec3 q = camPos + D * (float(i) + j) * ds;
        float den = density * exp(-max(0.0, q.y - floorY) * 0.10) * (0.55 + 0.9 * noise(q * vec3(.55, .8, .55) + vec3(time * .12, -time * .05, 0.)));
        vec4 s = shadowMat * vec4(q, 1.0); s.xyz /= s.w;
        float lit = all(greaterThan(s.xyz, vec3(0.))) && all(lessThan(s.xyz, vec3(1.))) ? texture(tShadow, s.xyz) : 0.35;
        od += den * ds; sum += lit * den * ds * exp(-od);
      }
      float c = dot(D, sunDir), g = 0.62;
      float phase = 0.18 + (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * c, 1.5) * 0.16;
      gl_FragColor = vec4(sum * phase, ao, od, -P.z);
    }`, { ...shared, tShadow: u(null), shadowMat: u(new Matrix4()), time: u(0), density: u(0.02), floorY: u(0), reach: u(46) }, { STEPS: steps, AO: aoSamples });

  const blur = pass(`
    uniform sampler2D tMap; uniform vec2 dir;
    void main(){ vec4 c = texture2D(tMap, vUv); vec3 s = c.rgb * .25; float w = .25;
      for (int i = -3; i <= 3; i++) { if (i == 0) continue; vec4 t = texture2D(tMap, vUv + dir * float(i));
        float k = (1.0 - abs(float(i)) * .2) * .25 / (1.0 + abs(t.a - c.a) * 6.0 / max(1.0, c.a * .15)); s += t.rgb * k; w += k; }
      gl_FragColor = vec4(s / w, c.a); }`, { tMap: u(null), dir: u(new Vector2()) });

  const compose = pass(`
    uniform sampler2D tColor, tAir, tDepth; uniform mat4 invProj, invView, prevVP, viewProj; uniform float calm; uniform vec2 airPx; uniform float time, ripple; uniform vec3 camPos, sunCol, hazeCol, hero, heroBox; uniform vec4 ball; uniform float blurAmt, focus, road; uniform vec2 size;
    /** 0 on the runner and the boulder, 1 on the passing world. */
    float passing(vec3 W){ return max(road * (1. - smoothstep(.02, .12, W.y)), smoothstep(.75, 1.5, length((W - hero) * heroBox)) * smoothstep(ball.w * 1.02, ball.w * 1.12, length(W - ball.xyz))); }   // road: under wheels the ground streaks past right up to the tyres
    float zAt(vec2 uv){ vec4 p = invProj * vec4(0., 0., texture2D(tDepth, uv).x * 2. - 1., 1.); return -p.z / p.w; }
    float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y) - .5; }
    /** What a wet patch mirrors: the picture itself, found by following the bounced ray through the depth buffer. a = how sure. */
    vec4 mirrored(vec3 W, vec3 D, vec3 n){
      vec3 R = reflect(D, n); float t = .10 * (1. + .4 * ign(gl_FragCoord.xy + 17.)), was = 0.; vec2 last = vUv;   // rays start unevenly, so a miss is a speck and not a step
      for (int i = 0; i < HOPS; i++) {
        vec4 c = viewProj * vec4(W + R * t, 1.); vec2 uv = c.xy / c.w * .5 + .5; if (c.w < .1 || uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1.) break;
        float gap = c.w - zAt(uv);
        if (gap > 0. && gap < (t - was) * 1.5 + .5) {
          float a = was, b = t; for (int k = 0; k < 4; k++) { float m = (a + b) * .5; c = viewProj * vec4(W + R * m, 1.); if (c.w > zAt(c.xy / c.w * .5 + .5)) b = m; else a = m; }
          c = viewProj * vec4(W + R * b, 1.); uv = c.xy / c.w * .5 + .5; vec2 e = smoothstep(0., .08, uv) * smoothstep(0., .08, 1. - uv);
          vec3 s = vec3(0.); float spread = ripple * .42 + min(.05, b * .011), j = ign(gl_FragCoord.xy);   // sharp where a thing touches the floor, softer the higher it is   // rough water draws a reflection out into soft vertical streaks
          for (int k = 0; k < 5; k++) s += min(texture2D(tColor, clamp(uv + vec2(n.x * .12, ((float(k) + j) / 5. - .5) * spread + n.z * .12), .002, .998)).rgb, vec3(1.6));
          return vec4(s / 5., e.x * e.y);
        }
        was = t; t *= GROW; last = uv;
      }
      vec2 e = smoothstep(0., .08, last) * smoothstep(0., .08, 1. - last);   // out of steps: by now the ray has all but settled on one spot of the picture
      return vec4(min(texture2D(tColor, last).rgb, vec3(1.6)), e.x * e.y * .85);
    }
    void main(){
      float d = texture2D(tDepth, vUv).x; vec4 vp = invProj * vec4(vec3(vUv, d) * 2.0 - 1.0, 1.0); vp /= vp.w; float z = -vp.z;
      vec4 px0 = texture2D(tColor, vUv); vec3 col = px0.rgb; float wetness = 1. - px0.a;   // wet ground leaves its shine in alpha
      #ifdef MOTION
      // Blur along the camera's movement, but leave the runner (who moves with the camera) sharp.
      vec3 W = (invView * vp).xyz; float keep = passing(W);
      vec4 pc = prevVP * vec4(W, 1.0); vec2 vel = (vUv - (pc.xy / pc.w * .5 + .5)) * blurAmt * keep * calm * step(z, 95.);   // stars and planets travel with him
      float vl = length(vel); vel *= min(1.0, .022 * calm / max(vl, 1e-5));
      // One loop does two jobs: the streak of the passing world, and a touch of lens blur on the far wall. A tap that lands on something nearer is left out, so he never smears into the scenery.
      float far = smoothstep(focus * 1.7, focus * 4.5, z) * 2. * size.y / 720.; bool moving = vl > .0008;
      if (moving) { float j = ign(gl_FragCoord.xy); vec3 s = col; float k = 1.; for (int i = 0; i < TAPS; i++) { float a = (float(i) + j) * 2.39996; vec2 o = vUv + vel * ((float(i) + j) / float(TAPS) - .5) + vec2(cos(a), sin(a)) * far * (float(i) + j) / float(TAPS) / size; float f = smoothstep(z * .90, z * .96, zAt(o)); s += min(texture2D(tColor, o).rgb, vec3(12.)) * f; k += f; } col = s / k; }
      #else
      const bool moving = false;
      #endif
      if (wetness > .04) {
        vec3 P = (invView * vp).xyz, D = normalize(P - camPos); vec2 q = P.xz * vec2(5., 2.6);
        vec3 n = normalize(vec3((vn(q + time * 1.1) + vn(q * 2.7 - time * 1.7) * .5) * ripple, 1., (vn(q + 7.3 - time) + vn(q * 2.7 + 3.1 + time * 1.5) * .5) * ripple));
        n = normalize(mix(vec3(0., 1., 0.), n, 1. / (1. + z * z * .012)));   // far ripples are finer than a pixel: let them settle
        vec4 m = mirrored(P, D, normalize(mix(vec3(0., 1., 0.), n, ripple > .05 ? .22 : 1.))); col = mix(col, m.rgb, m.a * min(1., wetness) * (.05 + .95 * pow(1. - max(0., dot(-D, n)), 4.)));
      }
      // A touch of lens blur on the far wall, so he stands off it.
      float coc = smoothstep(focus * 1.7, focus * 4.5, z) * 3.2;
      if (coc > .4 && !moving) { vec3 s = col; float k = 1.; for (int i = 0; i < LENS; i++) { float a = float(i) * 2.39996 + ign(gl_FragCoord.xy) * 6.28; vec2 o = vec2(cos(a), sin(a)) * sqrt((float(i) + .5) / float(LENS)) * coc / size * (size.y / 720.);
        float od = texture2D(tDepth, vUv + o).x; vec4 q = invProj * vec4(vec3(vUv + o, od) * 2. - 1., 1.); float f = step(focus * 1.5, -q.z / q.w); s += min(texture2D(tColor, vUv + o).rgb, vec3(20.)) * f; k += f; } col = s / k; }
      vec3 a = vec3(0.); float w = 0.;
      for (int i = 0; i < 4; i++) { vec2 o = (vec2(i & 1, i >> 1) - .5) * airPx; vec4 t = texture2D(tAir, vUv + o); float k = 1.0 / (.02 + abs(t.a - z) / max(1., z * .1)); a += t.rgb * k; w += k; }
      a /= w;
      float lum = dot(col, vec3(.3, .6, .1));
      col *= mix(a.g, 1.0, clamp(lum * .35, 0., .55));   // contact shade fades out of direct sun
      col = col * exp(-a.b) + hazeCol * (1.0 - exp(-a.b)) + sunCol * a.r;
      gl_FragColor = vec4(min(col, vec3(60.)), 1.0);
    }`, { ...shared, tColor: u(main.texture), tAir: u(null), calm: u(1), prevVP: u(new Matrix4()), viewProj: u(new Matrix4()), time: air.uniforms.time, ripple: u(.02), airPx: u(new Vector2()), sunCol: u(new Color()), hazeCol: u(new Color()), hero: u(new Vector3()), heroBox: u(new Vector3(1, .55, .8)), ball: u(new Vector4()), blurAmt: u(0.20), focus: u(6), road: u(0) }, { TAPS: taps, LENS: lens, HOPS: hops, GROW: hops > 14 ? "1.34" : "1.52", ...(motion && { MOTION: 1 }) });

  const down = pass(`uniform sampler2D tMap; uniform vec2 px; uniform float first;
    void main(){ vec3 s = vec3(0.); for (int i = 0; i < 4; i++) { vec3 c = texture2D(tMap, vUv + (vec2(i & 1, i >> 1) * 2. - 1.) * px).rgb;
      if (first > .5) { float l = max(c.r, max(c.g, c.b)); c *= max(0., l - 1.1) / max(l, 1e-4); c /= 1. + l * .06; } s += c; } gl_FragColor = vec4(s * .25, 1.); }`, { tMap: u(null), px: u(new Vector2()), first: u(0) });
  const up = pass(`uniform sampler2D tMap; uniform vec2 px;
    void main(){ vec3 s = texture2D(tMap, vUv).rgb * 4.; for (int i = 0; i < 4; i++) { vec2 d = (vec2(i & 1, i >> 1) * 2. - 1.) * px; s += texture2D(tMap, vUv + d).rgb + texture2D(tMap, vUv + vec2(d.x, 0.) * (i < 2 ? 1. : 0.) + vec2(0., d.y) * (i < 2 ? 0. : 1.)).rgb * 2.; }
      gl_FragColor = vec4(s / 16., 1.); }`, { tMap: u(null), px: u(new Vector2()) });
  up.blending = 2; up.transparent = true;   // additive

  const final = pass(`
    uniform sampler2D tMap, tBloom; uniform vec2 size; uniform float time, exposure, fade, bloom; uniform vec3 fadeCol;
    vec3 fit(vec3 v){ vec3 a = v * (v + .0245786) - .000090537, b = v * (.983729 * v + .4329510) + .238081; return a / b; }
    vec3 aces(vec3 c){ c = mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777) * c; c = fit(c); return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602) * c, 0., 1.); }
    float lm(vec3 c){ return sqrt(dot(c / (1. + c), vec3(.3, .59, .11))); }
    void main(){
      vec2 q = vUv - .5; vec3 c = texture2D(tMap, vUv).rgb;
      vec2 px = 1.0 / size;
      // Smooth the stair-steps the blur passes leave on outlines (FXAA).
      { float a = lm(texture2D(tMap, vUv + px * vec2(-1., 1.)).rgb), b = lm(texture2D(tMap, vUv + px).rgb), e = lm(texture2D(tMap, vUv - px).rgb), f = lm(texture2D(tMap, vUv + px * vec2(1., -1.)).rgb), m = lm(c);
        float lo = min(m, min(min(a, b), min(e, f))), hi = max(m, max(max(a, b), max(e, f)));
        if (hi - lo > max(.05, hi * .11)) { vec2 g = vec2(e + f - a - b, a + e - b - f); g = clamp(g / (min(abs(g.x), abs(g.y)) + max((a + b + e + f) * .03, .008)), -6., 6.) * px;
          vec3 s1 = .5 * (texture2D(tMap, vUv - g / 6.).rgb + texture2D(tMap, vUv + g / 6.).rgb), s2 = .5 * s1 + .25 * (texture2D(tMap, vUv - g * .5).rgb + texture2D(tMap, vUv + g * .5).rgb); float t = lm(s2); c = t < lo || t > hi ? s1 : s2; } } vec3 n = texture2D(tMap, vUv + vec2(px.x, 0.)).rgb + texture2D(tMap, vUv - vec2(px.x, 0.)).rgb + texture2D(tMap, vUv + vec2(0., px.y)).rgb + texture2D(tMap, vUv - vec2(0., px.y)).rgb;
      c = max(vec3(0.), c + clamp((c - n * .25) * .2, -.06, .06));   // light sharpen
      c += texture2D(tBloom, vUv).rgb * bloom;
      c = aces(c * exposure);
      float l = dot(c, vec3(.2126, .7152, .0722));
      c = mix(vec3(l), c, 1.1); c = mix(c, c * c * (3. - 2. * c), .28); c = mix(c, c * vec3(.94, 1.0, 1.06), (1. - l) * .35); c = mix(c, c * vec3(1.05, 1.0, .93), l * .5);
      c *= 1.0 - .34 * smoothstep(.25, .95, dot(q, q) * 2.2);
      c = mix(12.92 * c, 1.055 * pow(max(c, 0.), vec3(1. / 2.4)) - .055, step(.0031308, c));
      c += (fract(sin(dot(gl_FragCoord.xy + fract(time) * 61., vec2(12.9898, 78.233))) * 43758.5453) - .5) * .014;
      gl_FragColor = vec4(mix(c, fadeCol, fade), 1.);
    }`, { tMap: u(comp.texture), tBloom: u(blooms[0].texture), size: shared.size, time: air.uniforms.time, exposure: u(1), fade: u(0), bloom: u(0.5), fadeCol: u(new Vector3()) });

  const run = (mat, to) => { quad.material = mat; renderer.setRenderTarget(to); renderer.render(quad, cam); };
  const vp = new Matrix4(); let first = true;
  return {
    air, compose, final,
    /** A thumbnail of the buffer the scene is drawn into: same format, so what is warmed up against it is ready for the real one. */
    warm: () => Promise.all([air, blur, compose, down, up, final].map(m => { quad.material = m; return renderer.compileAsync(quad, cam); })),
    thumb() { const t = target({ samples, depthBuffer: true }); t.depthTexture = new DepthTexture(4, 4, UnsignedIntType); return t; },
    setSize(w, h) {
      main.setSize(w, h); comp.setSize(w, h); shared.size.value.set(w, h);
      const hw = Math.ceil(w / half), hh = Math.ceil(h / half);
      airA.setSize(hw, hh); airB.setSize(hw, hh); compose.uniforms.airPx.value.set(1 / hw, 1 / hh);
      blooms.forEach((b, i) => b.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
      first = true;
    },
    render(scene, camera, light, time) {
      const auto = renderer.autoClear;
      renderer.setRenderTarget(main); renderer.autoClear = true; renderer.render(scene, camera); renderer.autoClear = false;
      shared.invProj.value.copy(camera.projectionMatrixInverse); shared.proj.value.copy(camera.projectionMatrix);
      shared.invView.value.copy(camera.matrixWorld); shared.camPos.value.setFromMatrixPosition(camera.matrixWorld);
      vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      compose.uniforms.viewProj.value.copy(vp);
      if (first) compose.uniforms.prevVP.value.copy(vp);
      air.uniforms.time.value = time; air.uniforms.tShadow.value = light.shadow.map.depthTexture; air.uniforms.shadowMat.value.copy(light.shadow.matrix);
      run(air, airA);
      blur.uniforms.tMap.value = airA.texture; blur.uniforms.dir.value.set(1 / airA.width, 0); run(blur, airB);
      blur.uniforms.tMap.value = airB.texture; blur.uniforms.dir.value.set(0, 1 / airA.height); run(blur, airA);
      compose.uniforms.tAir.value = airA.texture; run(compose, comp);
      let src = comp; down.uniforms.first.value = 1;
      for (const b of blooms) { down.uniforms.tMap.value = src.texture; down.uniforms.px.value.set(.5 / src.width, .5 / src.height); run(down, b); src = b; down.uniforms.first.value = 0; }
      for (let i = blooms.length - 1; i > 0; i--) { up.uniforms.tMap.value = blooms[i].texture; up.uniforms.px.value.set(1 / blooms[i].width, 1 / blooms[i].height); run(up, blooms[i - 1]); }
      run(final, null);
      compose.uniforms.prevVP.value.copy(vp); first = false;
      renderer.autoClear = auto;
    }
  };
}
