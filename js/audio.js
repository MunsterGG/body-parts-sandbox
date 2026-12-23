// Tiny synth for bonks, voices and splashes. All sounds are made in code.

export function createSfx() {
  let actx = null;
  let noiseBuf = null;
  const stats = { counts: {}, last: null };

  function unlock() {
    try {
      if (!actx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        actx = new AC();
        const len = Math.floor(actx.sampleRate * 0.6);
        noiseBuf = actx.createBuffer(1, len, actx.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      }
      if (actx.state === 'suspended') actx.resume();
    } catch (_) { actx = null; }
  }

  const rnd = (a, b) => a + Math.random() * (b - a);

  function envelope(g, t0, vol, attack, dur) {
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  }

  // Simple oscillator blip with optional pitch slide.
  function tone(freq, start, dur, type = 'triangle', vol = 0.1, slideTo = 0, attack = 0.012) {
    if (!actx) return;
    try {
      const o = actx.createOscillator();
      const g = actx.createGain();
      o.type = type;
      const t0 = actx.currentTime + start;
      o.frequency.setValueAtTime(Math.max(20, freq), t0);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      envelope(g, t0, vol, attack, dur);
      o.connect(g).connect(actx.destination);
      o.start(t0);
      o.stop(t0 + dur + 0.05);
    } catch (_) { /* ignore */ }
  }

  // Filtered noise burst. filter: 'lowpass' | 'highpass' | 'bandpass'.
  function noise(start, dur, vol, filter = 'lowpass', f0 = 800, f1 = 0, q = 0.8, attack = 0.008) {
    if (!actx || !noiseBuf) return;
    try {
      const src = actx.createBufferSource();
      src.buffer = noiseBuf;
      src.loop = true;
      const flt = actx.createBiquadFilter();
      flt.type = filter;
      flt.Q.value = q;
      const t0 = actx.currentTime + start;
      flt.frequency.setValueAtTime(Math.max(40, f0), t0);
      if (f1) flt.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t0 + dur);
      const g = actx.createGain();
      envelope(g, t0, vol, attack, dur);
      src.connect(flt).connect(g).connect(actx.destination);
      src.start(t0, Math.random() * 0.3);
      src.stop(t0 + dur + 0.05);
    } catch (_) { /* ignore */ }
  }

  // A shouted vowel: sawtooth voice through a resonant band-pass (formant).
  function voice(f0a, f0b, dur, formantA, formantB, vol = 0.22, start = 0) {
    if (!actx) return;
    try {
      const o = actx.createOscillator();
      o.type = 'sawtooth';
      const t0 = actx.currentTime + start;
      o.frequency.setValueAtTime(f0a, t0);
      o.frequency.exponentialRampToValueAtTime(f0b, t0 + dur);
      const flt = actx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.Q.value = 3.2;
      flt.frequency.setValueAtTime(formantA, t0);
      flt.frequency.linearRampToValueAtTime(formantB, t0 + dur * 0.85);
      const g = actx.createGain();
      envelope(g, t0, vol, 0.03, dur);
      o.connect(flt).connect(g).connect(actx.destination);
      o.start(t0);
      o.stop(t0 + dur + 0.06);
    } catch (_) { /* ignore */ }
  }

  const BONK = {
    // Metal: bright inharmonic ring, like a pipe.
    metal: (p, s) => {
      tone(980 * p, 0, 0.34, 'triangle', 0.11 * s, 620 * p, 0.004);
      tone(2350 * p, 0, 0.24, 'sine', 0.055 * s, 1900 * p, 0.003);
      tone(3750 * p, 0, 0.12, 'sine', 0.03 * s, 3300 * p, 0.002);
      noise(0, 0.05, 0.05 * s, 'highpass', 3200 * p);
    },
    // Wood: short hollow knock with a low body.
    wood: (p, s) => {
      tone(210 * p, 0, 0.11, 'triangle', 0.17 * s, 110 * p, 0.004);
      tone(470 * p, 0, 0.055, 'sine', 0.07 * s, 300 * p, 0.002);
      noise(0, 0.055, 0.09 * s, 'bandpass', 950 * p, 500 * p, 1.2);
    },
    // Plastic: hollow tonk with a bit of ring.
    plastic: (p, s) => {
      tone(430 * p, 0, 0.1, 'triangle', 0.14 * s, 250 * p, 0.003);
      tone(880 * p, 0, 0.06, 'sine', 0.055 * s, 620 * p, 0.002);
      noise(0, 0.035, 0.05 * s, 'bandpass', 1400 * p, 900 * p, 1.5);
    },
    // Grass and soil: soft, low thud.
    ground: (p, s) => {
      tone(92 * p, 0, 0.13, 'sine', 0.16 * s, 46 * p, 0.006);
      noise(0, 0.09, 0.07 * s, 'lowpass', 340 * p, 140 * p);
    },
    // Sand: muffled, no ring at all.
    sand: (p, s) => {
      noise(0, 0.17, 0.15 * s, 'lowpass', 520 * p, 180 * p, 0.6, 0.02);
      tone(74 * p, 0, 0.1, 'sine', 0.07 * s, 44 * p, 0.01);
    },
    // Water: falling filtered noise plus a couple of bubbles.
    water: (p, s) => {
      noise(0, 0.42, 0.17 * s, 'bandpass', 1300 * p, 380 * p, 0.9, 0.02);
      noise(0, 0.2, 0.08 * s, 'lowpass', 600 * p, 260 * p, 0.7, 0.03);
      for (let i = 0; i < 3; i++) {
        const st = 0.08 + i * 0.07 + Math.random() * 0.03;
        tone(rnd(420, 620) * p, st, 0.07, 'sine', 0.045 * s, rnd(820, 1150) * p, 0.01);
      }
    },
    // Rock: dull thump with a gritty click.
    rock: (p, s) => {
      tone(138 * p, 0, 0.09, 'triangle', 0.14 * s, 68 * p, 0.003);
      noise(0, 0.06, 0.1 * s, 'bandpass', 1250 * p, 700 * p, 1.0);
    },
  };

  function bonk(material, strength = 1) {
    const m = BONK[material] ? material : 'ground';
    const s = Math.max(0.25, Math.min(1.25, strength));
    const p = rnd(0.84, 1.2); // pitch variation so repeats never sound identical
    stats.counts[m] = (stats.counts[m] || 0) + 1;
    stats.last = { mat: m, pitch: +p.toFixed(3), strength: +s.toFixed(2), t: performance.now() };
    if (!actx) return;
    BONK[m](p, s);
  }

  return {
    unlock,
    bonk,
    stats,
    jump: () => tone(320, 0, 0.16, 'triangle', 0.1, 640),
    land: () => tone(150, 0, 0.09, 'sine', 0.07, 80),
    start: () => [392, 523, 659].forEach((f, i) => tone(f, i * 0.08, 0.22, 'triangle', 0.1)),
    // The kid's short kick shout: "Hyah!"
    grunt: () => {
      noise(0, 0.07, 0.09, 'highpass', 1800);
      voice(300, 190, 0.09, 900, 1000, 0.2);
      voice(330, 150, 0.19, 1150, 800, 0.24, 0.09);
    },
    // Club swing whoosh.
    swing: () => noise(0, 0.16, 0.12, 'bandpass', 500, 2400, 1.4, 0.04),
    // The golfer's "Foooouuurrr!"
    shout: () => {
      voice(210, 180, 0.55, 470, 520, 0.26);
      voice(205, 155, 0.45, 520, 700, 0.26, 0.5);
      tone(210, 0, 0.9, 'sawtooth', 0.03, 160, 0.06);
      noise(0.05, 0.85, 0.035, 'bandpass', 600, 520, 2.2, 0.08);
    },
    // Hole in one: flag plop and a small cheer.
    holeIn: () => {
      tone(660, 0, 0.12, 'triangle', 0.1, 990);
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.12 + i * 0.09, 0.26, 'triangle', 0.09));
      noise(0.1, 1.1, 0.07, 'bandpass', 900, 1400, 0.6, 0.3);
    },
    splashBig: () => {
      noise(0, 0.6, 0.2, 'bandpass', 900, 250, 0.8, 0.03);
    },
  };
}
