// Sound. Every effect is a named hook: put a file URL in SOUND_FILES and it plays that,
// otherwise it falls back to a small Web Audio synth. Muted until the first tap or key press
// (browsers won't start audio before that anyway), and the mute button's choice is remembered.

/** Drop real recordings in here, e.g. { crush: "client/sfx/crush.mp3" }. Loaded during preload. */
export const SOUND_FILES = {
  grind: null, step: null, crackle: null, chime: null, crush: null, fanfare: null, gate: null, tick: null, go: null, nope: null
};

const MUTE_KEY = "skedaddle-muted";
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode: fine */ } }
};

export function createAudio() {
  let ctx = null, master = null, unlocked = false;
  let wantOn = store.get(MUTE_KEY) !== "1";
  const buffers = {};
  let noise = null, grind = null, crackleT = 0;

  function init() {
    if (ctx) return ctx;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch { ctx = null; }
    return ctx;
  }
  const on = () => unlocked && wantOn && ctx;
  function applyGain() { if (master) master.gain.setTargetAtTime(unlocked && wantOn ? 0.8 : 0, ctx.currentTime, 0.03); }

  function playFile(name, vol = 1, rate = 1) {
    const b = buffers[name]; if (!b) return false;
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = b; src.playbackRate.value = rate; g.gain.value = vol;
    src.connect(g).connect(master); src.start();
    return true;
  }
  function tone(freq, dur, type = "sine", vol = 0.2, when = 0, slideTo = null) {
    const t = ctx.currentTime + when, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.05);
  }
  function burst(dur, vol, filterType, freq, freqTo = null, when = 0, q = 1) {
    const t = ctx.currentTime + when, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noise; f.type = filterType; f.Q.value = q; f.frequency.setValueAtTime(freq, t);
    if (freqTo) f.frequency.exponentialRampToValueAtTime(freqTo, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(master); src.start(t, Math.random()); src.stop(t + dur + 0.05);
  }

  const synth = {
    step(s = 1) { burst(0.07, 0.18 * s, "lowpass", 380); tone(85, 0.08, "sine", 0.16 * s); },
    crackle() { burst(0.02 + Math.random() * 0.03, 0.05, "highpass", 2500 + Math.random() * 2500); },
    chime() { tone(880, 0.5, "sine", 0.16); tone(1320, 0.6, "sine", 0.1, 0.07); tone(1760, 0.7, "sine", 0.05, 0.14); },
    crush() {
      tone(160, 0.25, "square", 0.12, 0, 60); tone(52, 0.9, "sine", 0.45, 0, 30);
      burst(1.1, 0.5, "lowpass", 2200, 90); burst(0.25, 0.25, "bandpass", 900, 300, 0, 3);
    },
    fanfare() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.35, "triangle", 0.16, i * 0.13));
      [523.25, 659.25, 783.99, 1046.5].forEach(f => tone(f, 1.4, "triangle", 0.09, 0.6));
    },
    gate() { tone(70, 0.6, "sine", 0.4, 0, 40); burst(0.5, 0.35, "lowpass", 1200, 100); tone(220, 0.3, "square", 0.05, 0.02, 180); },
    tick() { tone(660, 0.09, "square", 0.05); },
    nope() { tone(150, 0.16, "square", 0.06, 0, 95); burst(0.08, 0.12, "lowpass", 500); },
    go() { tone(990, 0.22, "square", 0.06); },
    retreat() { burst(0.45, 0.16, "bandpass", 260, 140, 0, 2); },
    daylight() { burst(1.6, 0.08, "highpass", 1800, 6000); }
  };

  return {
    get on() { return wantOn && unlocked; },
    /** Call on the first user gesture. Turns sound on unless the player muted it before. */
    unlock() {
      if (unlocked) return;
      unlocked = true;
      if (init() && ctx.state === "suspended") ctx.resume();
      applyGain();
    },
    toggle() {
      wantOn = !(wantOn && unlocked);
      if (!unlocked) { unlocked = true; init(); if (ctx && ctx.state === "suspended") ctx.resume(); }
      store.set(MUTE_KEY, wantOn ? "0" : "1");
      applyGain();
      if (!wantOn) this.grindStop();
      return wantOn;
    },
    /** Fetch any real sound files. Failures fall back to the synth silently. */
    async preload() {
      const names = Object.keys(SOUND_FILES).filter(k => SOUND_FILES[k]);
      if (!names.length) return;
      const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return;
      const decoder = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, 44100);
      await Promise.all(names.map(async n => {
        try { buffers[n] = await decoder.decodeAudioData(await (await fetch(SOUND_FILES[n])).arrayBuffer()); } catch { /* synth fallback */ }
      }));
    },
    play(name, arg) {
      if (!on()) return;
      if (playFile(name, 1)) return;
      if (synth[name]) synth[name](arg);
    },
    /** The grinding of the walls: a looped, filtered rumble whose pitch rises as they close. */
    grindStart() {
      if (!on() || grind) return;
      const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      src.buffer = buffers.grind || noise; src.loop = true;
      f.type = "bandpass"; f.Q.value = 4; f.frequency.value = 140;
      const hum = ctx.createOscillator(), hg = ctx.createGain();
      hum.type = "sawtooth"; hum.frequency.value = 38; hg.gain.value = 0.05;
      const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 220;
      g.gain.value = 0;
      src.connect(f).connect(g); hum.connect(lp).connect(hg).connect(g); g.connect(master);
      src.start(); hum.start();
      g.gain.setTargetAtTime(0.32, ctx.currentTime, 0.08);
      grind = { src, f, g, hum };
    },
    /** k: 0 (walls wide open) to 1 (touching). */
    grindSet(k, frantic) {
      if (!grind) return;
      const t = ctx.currentTime;
      grind.f.frequency.setTargetAtTime(140 + k * k * (frantic ? 700 : 520), t, 0.05);
      grind.hum.frequency.setTargetAtTime(38 + k * (frantic ? 60 : 40), t, 0.05);
      if (grind.src.playbackRate) grind.src.playbackRate.setTargetAtTime(1 + k * 0.6, t, 0.05);
    },
    grindStop() {
      if (!grind) return;
      const { src, g, hum } = grind; grind = null;
      g.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
      setTimeout(() => { try { src.stop(); hum.stop(); } catch { /* already stopped */ } }, 300);
    },
    /** Called every frame: random crackle from the torches. */
    ambient(dt) {
      if (!on()) return;
      crackleT -= dt;
      if (crackleT <= 0) { crackleT = 0.08 + Math.random() * 0.35; if (Math.random() < 0.6) this.play("crackle"); }
    }
  };
}
