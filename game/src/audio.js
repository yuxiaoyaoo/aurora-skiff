// Synthesised sound: engine, wind, beacon chimes and the odd warning.
// Everything is WebAudio oscillators and filtered noise — no audio files.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let windGain = null;
  let muted = false;
  let lastStallBeep = 0;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    const master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);

    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter).connect(engineGain).connect(master);
    engineOsc.start();

    const noiseLen = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < noiseLen; i++) data[i] = Math.random() * 2 - 1;
    const wind = ctx.createBufferSource();
    wind.buffer = buffer;
    wind.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 900;
    windFilter.Q.value = 0.6;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    wind.connect(windFilter).connect(windGain).connect(master);
    wind.start();
    createAudio.master = master;
    return true;
  }

  function tone(freq, at, dur, type = 'sine', gain = 0.16) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    const t0 = ctx.currentTime + at;
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(createAudio.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  return {
    unlock() { ensure(); },
    toggleMute() {
      muted = !muted;
      if (engineGain) engineGain.gain.value = 0;
      if (windGain) windGain.gain.value = 0;
      return muted;
    },
    update(s, flying) {
      if (!ctx || muted) return;
      const t = ctx.currentTime;
      const rpm = flying ? 46 + s.throttle * 74 + s.speed * 0.12 : 0;
      engineOsc.frequency.setTargetAtTime(rpm, t, 0.08);
      engineGain.gain.setTargetAtTime(flying ? 0.028 + s.throttle * 0.05 : 0, t, 0.12);
      windGain.gain.setTargetAtTime(flying ? Math.min(0.11, s.speed / 1600) : 0, t, 0.2);
      if (flying && s.stall && t - lastStallBeep > 0.55) {
        lastStallBeep = t;
        tone(880, 0, 0.14, 'square', 0.05);
      }
    },
    event(type, data = {}) {
      if (!ensure() || muted) return;
      if (type === 'gate') {
        const base = 523 * Math.pow(1.059, Math.min(8, data.combo || 0));
        tone(base, 0, 0.35, 'sine', 0.18);
        tone(base * 1.5, 0.07, 0.4, 'sine', 0.14);
        tone(base * 2, 0.14, 0.55, 'triangle', 0.12);
      } else if (type === 'miss') {
        tone(196, 0, 0.3, 'triangle', 0.12);
        tone(147, 0.12, 0.4, 'triangle', 0.1);
      } else if (type === 'drop') {
        tone(392, 0, 0.2, 'sine', 0.12);
        tone(587, 0.1, 0.3, 'sine', 0.1);
      } else if (type === 'crate') {
        [523, 659, 784].forEach((f, i) => tone(f, i * 0.09, 0.4, 'triangle', 0.14));
      } else if (type === 'scrape') {
        tone(82, 0, 0.18, 'sawtooth', 0.16);
      } else if (type === 'landed') {
        [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.13, 0.7, 'triangle', 0.15));
      } else if (type === 'crashed' || type === 'ditched') {
        tone(65, 0, 0.9, 'sawtooth', 0.22);
        tone(49, 0.1, 1.1, 'triangle', 0.2);
      } else if (type === 'start') {
        [262, 392, 523].forEach((f, i) => tone(f, i * 0.1, 0.45, 'triangle', 0.13));
      }
    },
  };
}
