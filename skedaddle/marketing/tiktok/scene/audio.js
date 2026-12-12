// The soundtrack, rendered offline (48 kHz stereo) with the synth recipes ported from client/audio.js.
// Every sound is scheduled from the same frame clock as the picture. The noise buffer is seeded, so
// the mix is the same on every render. Only three things are new: a typing click, the tree's creak
// and crack, and a low drone bed under the browser segment and the end card.
import { mulberry32, hashString } from "./world.js";

export async function renderSoundtrack({ cues, phoneCues, footsteps, closeness, frantic, duration, crush, phone, cta }) {
  const SR = 48000, ctx = new OfflineAudioContext(2, Math.ceil(SR * duration), SR);
  const master = ctx.createGain(); master.gain.value = 0.8; master.connect(ctx.destination);   // audio.js applyGain: 0.8
  const rand = mulberry32(hashString("noise"));
  const noise = ctx.createBuffer(1, SR * 2, SR);
  { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rand() * 2 - 1; }
  const out = pan => { if (!pan) return master; const p = ctx.createStereoPanner(); p.pan.value = pan; p.connect(master); return p; };

  // ---- audio.js tone() and burst(), with an absolute start time instead of "now + when".
  function tone(at, freq, dur, type = "sine", vol = 0.2, when = 0, slideTo = null, pan = 0) {
    const t = at + when, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(out(pan)); o.start(t); o.stop(t + dur + 0.05);
  }
  function burst(at, dur, vol, filterType, freq, freqTo = null, when = 0, q = 1, pan = 0) {
    const t = at + when, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noise; f.type = filterType; f.Q.value = q; f.frequency.setValueAtTime(freq, t);
    if (freqTo) f.frequency.exponentialRampToValueAtTime(freqTo, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(out(pan)); src.start(t, rand() * 1.5); src.stop(t + dur + 0.05);
  }
  // ---- audio.js synth, verbatim recipes
  const synth = {
    step(at, s = 1, pan = 0) { burst(at, 0.07, 0.18 * s, "lowpass", 380, null, 0, 1, pan); tone(at, 85, 0.08, "sine", 0.16 * s, 0, null, pan); },
    chime(at) { tone(at, 880, 0.5, "sine", 0.16); tone(at, 1320, 0.6, "sine", 0.1, 0.07); tone(at, 1760, 0.7, "sine", 0.05, 0.14); },
    crush(at, s = 1) {
      tone(at, 160, 0.25, "square", 0.12 * s, 0, 60); tone(at, 52, 0.9, "sine", 0.45 * s, 0, 30);
      burst(at, 1.1, 0.5 * s, "lowpass", 2200, 90); burst(at, 0.25, 0.25 * s, "bandpass", 900, 300, 0, 3);
    },
    gate(at) { tone(at, 70, 0.6, "sine", 0.4, 0, 40); burst(at, 0.5, 0.35, "lowpass", 1200, 100); tone(at, 220, 0.3, "square", 0.05, 0.02, 180); },
    tick(at) { tone(at, 660, 0.09, "square", 0.05); },
    nope(at) { tone(at, 150, 0.16, "square", 0.06, 0, 95); burst(at, 0.08, 0.12, "lowpass", 500); },
    go(at) { tone(at, 990, 0.22, "square", 0.06); },
    retreat(at) { burst(at, 0.45, 0.16, "bandpass", 260, 140, 0, 2); },
    // New: a quiet typing click, the falling tree, the smash.
    key(at, s = 1) { burst(at, 0.022, 0.05 * s, "bandpass", 2000, null, 0, 2.5, 0.1); },
    creak(at) {
      const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
      src.buffer = noise; f.type = "bandpass"; f.Q.value = 14; f.frequency.setValueAtTime(320, at); f.frequency.exponentialRampToValueAtTime(760, at + 0.42);
      g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.5, at + 0.06); g.gain.setValueAtTime(0.5, at + 0.3); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.5);
      lfo.frequency.value = 23; lg.gain.value = 0.35; lfo.connect(lg).connect(g.gain);
      src.connect(f).connect(g).connect(out(-0.3)); src.start(at); src.stop(at + 0.55); lfo.start(at); lfo.stop(at + 0.55);
    },
    crack(at) { burst(at, 0.12, 0.5, "highpass", 1800, null, 0, 0.8, -0.3); burst(at, 0.2, 0.35, "lowpass", 600, 150, 0.01); },
    thud(at) { burst(at, 0.4, 0.45, "lowpass", 320, 70); tone(at, 55, 0.35, "sine", 0.35, 0, 38); },
    smash(at) { synth.crack(at); burst(at, 0.6, 0.35, "bandpass", 700, 220, 0.02, 2); synth.thud(at + 0.03); }
  };

  // ---- the grind (audio.js grindStart / grindSet): bandpass noise + a 38 Hz saw hum, set every frame.
  function grind(from, to, kAt, franticAt, level = 0.32) {
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noise; src.loop = true;
    f.type = "bandpass"; f.Q.value = 4; f.frequency.value = 140;
    const hum = ctx.createOscillator(), hg = ctx.createGain(), lp = ctx.createBiquadFilter();
    hum.type = "sawtooth"; hum.frequency.value = 38; hg.gain.value = 0.05; lp.type = "lowpass"; lp.frequency.value = 220;
    g.gain.value = 0;
    src.connect(f).connect(g); hum.connect(lp).connect(hg).connect(g); g.connect(master);
    src.start(from); hum.start(from);
    g.gain.setTargetAtTime(level, from, 0.08);
    for (let t = from; t < to; t += 1 / 30) {
      const k = kAt(t), fr = franticAt(t);
      f.frequency.setTargetAtTime(140 + k * k * (fr ? 700 : 520), t, 0.05);
      hum.frequency.setTargetAtTime(38 + k * (fr ? 60 : 40), t, 0.05);
      src.playbackRate.setTargetAtTime(1 + k * 0.6, t, 0.05);
    }
    g.gain.setTargetAtTime(0, to, 0.05);
    src.stop(to + 0.5); hum.stop(to + 0.5);
  }

  // Under everything from the first frame to the crush.
  grind(0, crush, closeness, frantic);
  // The recording's boulder grinds too, until its own crush; then the last rumble fades under the end card.
  const phoneCrush = phoneCues.find(c => c.name === "crush");
  if (phoneCrush) grind(phone, phoneCrush.at, t => Math.min(1, 0.75 + (t - phone) * 0.12), () => false, 0.22);
  {
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noise; src.loop = true; f.type = "lowpass"; f.frequency.value = 160; f.Q.value = 1.5;
    const start = phoneCrush ? phoneCrush.at + 0.3 : phone;
    g.gain.setValueAtTime(0, start); g.gain.linearRampToValueAtTime(0.18, start + 0.6); g.gain.setValueAtTime(0.18, cta); g.gain.linearRampToValueAtTime(0.0001, duration - 0.15);
    src.connect(f).connect(g).connect(master); src.start(start); src.stop(duration);
  }
  // A soft low drone bed for the browser segment and the end card (no melody, nothing like any film score).
  for (const [freq, vol] of [[55, 0.09], [82.41, 0.05], [110, 0.03]]) {
    const o = ctx.createOscillator(), g = ctx.createGain(), trem = ctx.createOscillator(), tg = ctx.createGain();
    o.type = "sine"; o.frequency.value = freq; trem.frequency.value = 0.35 + freq / 1000; tg.gain.value = vol * 0.25;
    g.gain.setValueAtTime(0, phone - 0.2); g.gain.linearRampToValueAtTime(vol, phone + 1.2); g.gain.setValueAtTime(vol, duration - 1.0); g.gain.linearRampToValueAtTime(0, duration - 0.05);
    trem.connect(tg).connect(g.gain); o.connect(g).connect(master); o.start(phone - 0.2); o.stop(duration); trem.start(phone - 0.2); trem.stop(duration);
  }

  for (const c of [...cues, ...phoneCues]) synth[c.name](c.at, c.arg ?? 1, c.pan ?? 0);
  for (const s of footsteps) if (s.at < crush) synth.step(s.at, s.strength, s.foot === "F" ? -0.22 : 0.22);

  const buf = await ctx.startRendering();
  // 32-bit float WAV, so the loudness pass has the whole range to work with.
  const L = buf.getChannelData(0), Rch = buf.getChannelData(1), n = L.length;
  const ab = new ArrayBuffer(44 + n * 8), dv = new DataView(ab);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
  str(0, "RIFF"); dv.setUint32(4, 36 + n * 8, true); str(8, "WAVE"); str(12, "fmt "); dv.setUint32(16, 16, true);
  dv.setUint16(20, 3, true); dv.setUint16(22, 2, true); dv.setUint32(24, SR, true); dv.setUint32(28, SR * 8, true); dv.setUint16(32, 8, true); dv.setUint16(34, 32, true);
  str(36, "data"); dv.setUint32(40, n * 8, true);
  let peak = 0;
  for (let i = 0; i < n; i++) { dv.setFloat32(44 + i * 8, L[i], true); dv.setFloat32(48 + i * 8, Rch[i], true); peak = Math.max(peak, Math.abs(L[i]), Math.abs(Rch[i])); }
  const bytes = new Uint8Array(ab);
  let bin = ""; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return { wav: btoa(bin), peak, cues: cues.length + phoneCues.length, steps: footsteps.length };
}
