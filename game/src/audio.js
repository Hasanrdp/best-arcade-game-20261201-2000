// audio.js — every sound is synthesised with WebAudio, so the game ships
// no audio files. The context is created on the first user gesture only;
// in a headless screenshot run it simply stays silent.
export function createAudio() {
  let ctx = null;
  let master = null;
  let musicTimer = null;
  let muted = false;
  let musicStep = 0;

  // A tiny pentatonic loop: a soft bass note plus a sparse sparkle line.
  const BASS = [110.0, 0, 130.81, 0, 98.0, 0, 146.83, 0];
  const SPARKLE = [440.0, 0, 523.25, 659.25, 0, 587.33, 0, 783.99];

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, gain, when = 0, slideTo = null) {
    if (!ctx || muted) return;
    try {
      const t0 = ctx.currentTime + when;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g);
      g.connect(master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    } catch {
      // A sound must never break the game.
    }
  }

  function noiseBurst(dur, gain, when = 0) {
    if (!ctx || muted) return;
    try {
      const t0 = ctx.currentTime + when;
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const g = ctx.createGain();
      g.gain.value = gain;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1800;
      src.connect(filter);
      filter.connect(g);
      g.connect(master);
      src.start(t0);
    } catch {
      // A sound must never break the game.
    }
  }

  const api = {
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
      api.startMusic();
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    isMuted() {
      return muted;
    },
    collect(combo) {
      const step = Math.min(combo, 12);
      const base = 520 * Math.pow(1.0595, step);
      tone(base, 0.09, 'sine', 0.16);
      tone(base * 1.5, 0.12, 'sine', 0.1, 0.04);
    },
    nova() {
      tone(660, 0.1, 'triangle', 0.18);
      tone(880, 0.12, 'triangle', 0.16, 0.06);
      tone(1320, 0.18, 'sine', 0.12, 0.12);
    },
    shatter() {
      noiseBurst(0.16, 0.22);
      tone(180, 0.18, 'square', 0.12, 0, 60);
    },
    dash() {
      noiseBurst(0.09, 0.1);
      tone(300, 0.12, 'sine', 0.08, 0, 720);
    },
    hurt() {
      tone(220, 0.3, 'sawtooth', 0.16, 0, 55);
      noiseBurst(0.2, 0.14);
    },
    waveClear() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.16, 'triangle', 0.14, i * 0.07));
    },
    gameOver() {
      [392.0, 311.13, 261.63, 196.0].forEach((f, i) => tone(f, 0.28, 'triangle', 0.14, i * 0.16));
    },
    startMusic() {
      if (!ctx || musicTimer !== null) return;
      musicTimer = setInterval(() => {
        if (muted) return;
        const bass = BASS[musicStep % BASS.length];
        const spark = SPARKLE[musicStep % SPARKLE.length];
        if (bass) tone(bass, 0.5, 'sine', 0.07);
        if (spark && musicStep % 2 === 0) tone(spark, 0.22, 'sine', 0.045);
        musicStep += 1;
      }, 300);
    },
  };
  return api;
}
