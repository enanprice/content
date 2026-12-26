// Sound. Real recordings (assets3d/sfx, listed in sfx.json) with a small Web Audio synth as the fallback
// until they've loaded. Muted until the first tap or key press (browsers won't start audio before that
// anyway), and the mute button's choice is remembered.

/** Which recordings each cue plays: all of them together, each a random take. */
const CUES = {
  step: ["step_stone"], chime: ["cue_right"], crush: ["crush", "boulder_impact"], fanfare: ["cue_escape"],
  gate: ["gate_slam", "stone_debris"], tick: ["cue_tick"], go: ["cue_go"], nope: ["cue_wrong"], retreat: ["stone_debris"],
  smash: ["tree_fall", "stone_debris"], jump: ["grunt"], breath: ["breath_run"], splash: ["splash"], thud: ["boulder_impact"]
};
/** The bed of sound under each zone, and what he's running on. */
const BEDS = {
  dino: ["amb_cave", "stone"], egypt: ["amb_cave", "stone"], statues: ["amb_cave", "stone"], aquarium: ["river_loop", "stone"],
  space: ["jeep_loop", "dirt"], armoury: ["amb_cave", "wood"], stores: ["minecart_loop", "stone"], roof: ["plane_loop", "stone"]
};

const MUTE_KEY = "skedaddle-muted", BAND_KEY = "skedaddle-no-music";
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode: fine */ } }
};

export function createAudio() {
  let ctx = null, master = null, unlocked = false;
  let wantOn = store.get(MUTE_KEY) !== "1";
  const buffers = {};
  let noise = null, grind = null, tune = null, mood = "menu", room = null, rolling = false;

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

  const SFX = new URL("../assets3d/sfx/", import.meta.url);
  let list = null, bed = null, surface = "dirt";
  /** Fetch every take of these recordings (each only once). */
  async function load(names) {
    try { list ||= await (await fetch(new URL("sfx.json", SFX))).json(); } catch { return; }
    const dec = ctx || new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, 44100);
    await Promise.all(names.filter(n => list[n] && !buffers[n]).map(async n => {
      const takes = buffers[n] = [];
      await Promise.all(list[n].files.map(async f => { try { takes.push(await dec.decodeAudioData(await (await fetch(new URL(f, SFX))).arrayBuffer())); } catch { /* synth fallback */ } }));
      if (!takes.length) delete buffers[n];   // so it can be tried again
    }));
  }
  function loop(name) {
    const b = buffers[name] && buffers[name][0]; if (!b) return null;
    const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = b; src.loop = true; src.loopStart = list[name].loopStart || 0; src.loopEnd = list[name].loopEnd || 0; g.gain.value = 0; src.connect(g).connect(master); src.start();
    return { src, g, vol: list[name].suggestedGain, stop() { g.gain.setTargetAtTime(0, ctx.currentTime, 0.3); setTimeout(() => { try { src.stop(); } catch { /* already */ } }, 1500); } };
  }
  // ---- the music: the caper tune, and strings and drums at exactly the same pace that rise as the head closes in ----
  let band = true; try { band = localStorage.getItem(BAND_KEY) !== "1"; } catch { /* private mode */ }
  const LEVEL = { menu: .22, chase: .52 }, HUSH = { menu: 900, chase: 16000 };
  function music(next = mood) {
    mood = next; if (!on() || !LEVEL[mood]) return;
    if (!tune) {
      const caper = loop("music_caper"), danger = caper && loop("music_danger"); if (!danger) { if (caper) caper.stop(); return; }   // still on its way
      const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = HUSH.menu; caper.g.disconnect(); caper.g.connect(f).connect(master); tune = { caper, danger, f };
    }
    const t = ctx.currentTime; tune.caper.g.gain.setTargetAtTime(band ? LEVEL[mood] : 0, t, .5); tune.f.frequency.setTargetAtTime(HUSH[mood], t, .35); if (mood !== "chase") tune.danger.g.gain.setTargetAtTime(0, t, .4);
  }
  /** Caught: it winds down like a record with a thumb on it. */
  function scratch() {
    mood = "off"; if (!tune) return; const t = ctx.currentTime;
    for (const s of [tune.caper, tune.danger]) { s.src.playbackRate.setTargetAtTime(.3, t, .22); s.g.gain.setTargetAtTime(0, t + .15, .2); s.src.stop(t + 1.6); } tune = null;
  }
  addEventListener("visibilitychange", () => { if (ctx && unlocked) document.hidden ? ctx.suspend() : ctx.resume(); });   // nobody wants a tune from a tab they can't see

  function playFile(name, vol = 1, rate = 0.95 + Math.random() * 0.1) {
    const takes = buffers[name]; if (!takes || !takes.length) return false;
    const b = takes[Math.floor(Math.random() * takes.length)]; vol *= list[name].suggestedGain;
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
    get band() { return band; },
    /** Music on or off, leaving the effects alone. */
    toggleBand() { band = !band; try { band ? localStorage.removeItem(BAND_KEY) : localStorage.setItem(BAND_KEY, "1"); } catch { /* private mode */ } if (tune) tune.danger.g.gain.setTargetAtTime(0, ctx.currentTime, .1); music(); },
    /** Call on the first user gesture. Turns sound on unless the player muted it before. */
    unlock() {
      if (unlocked) return wake();
      unlocked = true;
      init(); wake(); applyGain(); music();
    },
    toggle() {
      wantOn = !(wantOn && unlocked);
      unlocked = true; init(); wake();
      store.set(MUTE_KEY, wantOn ? "0" : "1");
      applyGain(); music();
      if (!wantOn) { hushRoll(); if (bed) { bed.stop(); bed = null; } }
      else { if (rolling) this.grindStart(); if (room) this.zone(room); }
      return wantOn;
    },
    /** The takes every run needs; each zone's own sounds load when it comes up. */
    async preload() { await load([...new Set([...Object.values(CUES).flat(), "boulder_roll"])]); await load(["music_caper", "music_danger"]); music(); },
    /** "menu": soft, as if from the next room. "chase": in the room with you. */
    music,
    /** Cross-fade to a zone's ambience. */
    async zone(id) {
      const [name, floor] = BEDS[id] || BEDS.dino; surface = floor; room = id;
      if (!on() || (bed && bed.name === name)) return;
      await load([name, "step_" + floor]);
      if (!on() || room !== id || (bed && bed.name === name)) return;
      if (bed) bed.stop();
      bed = loop(name); if (bed) { bed.name = name; bed.g.gain.setTargetAtTime(bed.vol, ctx.currentTime, 0.8); }
    },
    /** The run is over: the engine, river or room tone goes. */
    leave() { room = null; if (bed) { bed.stop(); bed = null; } },
    play(name, arg) {
      if (name === "crush") scratch();
      if (!on()) return;
      const takes = name === "step" ? ["step_" + surface] : CUES[name] || [];
      if (takes.map(n => playFile(n, name === "step" ? arg || 1 : name === "thud" ? .03 + .34 * arg ** 1.5 : 1, name === "thud" ? 1.12 - arg * .3 + Math.random() * .12 : undefined)).some(Boolean)) return;
      if (synth[name]) synth[name](arg);
    },
    /** The head: a recorded stone roll that swells as it closes in. */
    grindStart() {
      rolling = true; music("chase");
      if (!on() || grind) return;
      const roll = loop("boulder_roll"); if (roll) { grind = { roll }; return; }
      const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      src.buffer = noise; src.loop = true;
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
      const t = ctx.currentTime; if (tune) tune.danger.g.gain.setTargetAtTime(band ? .62 * k * k : 0, t, .25);
      if (grind.roll) { grind.roll.g.gain.setTargetAtTime(grind.roll.vol * (0.22 + 1.1 * k * k), t, 0.08); grind.roll.src.playbackRate.setTargetAtTime(0.85 + k * 0.3, t, 0.1); return; }
      grind.f.frequency.setTargetAtTime(140 + k * k * (frantic ? 700 : 520), t, 0.05);
      grind.hum.frequency.setTargetAtTime(38 + k * (frantic ? 60 : 40), t, 0.05);
      if (grind.src.playbackRate) grind.src.playbackRate.setTargetAtTime(1 + k * 0.6, t, 0.05);
    },
    grindStop() { rolling = false; hushRoll(); }
  };
  function hushRoll() {
      if (tune) tune.danger.g.gain.setTargetAtTime(0, ctx.currentTime, .4);
      if (!grind) return;
      const { roll, src, g, hum } = grind; grind = null;
      if (roll) return roll.stop();
      g.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
      setTimeout(() => { try { src.stop(); hum.stop(); } catch { /* already stopped */ } }, 300);
  }
  /** Phones stop the sound for a call or an alarm, and some won't start it on the first touch: any tap or key brings it back. */
  function wake() { if (ctx && ctx.state !== "running" && !document.hidden) Promise.resolve(ctx.resume()).catch(() => {}); }
}
