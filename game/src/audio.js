// entry/game/src/audio.js

/**
 * Audio engine for Senja Pinball — Dusk Arcade.
 *
 * All sounds are synthesised with the Web Audio API (no audio files).
 * The AudioContext is created lazily on the first user gesture via unlock().
 * Every method is guarded with try/catch so audio failures never crash the game.
 *
 * Named export: createAudio
 */

export function createAudio() {
  let ctx = null;
  let masterGain = null;
  let enabled = true;

  // ── Bootstrap ──────────────────────────────────────────────────────────────

  function _init() {
    if (ctx) return true;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      masterGain = ctx.createGain();
      masterGain.gain.value = enabled ? 0.55 : 0;
      masterGain.connect(ctx.destination);
      return true;
    } catch (_) {
      ctx = null;
      masterGain = null;
      return false;
    }
  }

  /**
   * Must be called on the first user gesture (keydown / mousedown).
   * Resumes a suspended context (browsers auto-suspend until gesture).
   */
  function unlock() {
    if (!_init()) return;
    try {
      if (ctx.state === "suspended") ctx.resume();
    } catch (_) {}
  }

  function setEnabled(on) {
    enabled = !!on;
    if (masterGain) {
      try { masterGain.gain.value = enabled ? 0.55 : 0; } catch (_) {}
    }
  }

  // ── Low-level helpers ──────────────────────────────────────────────────────

  function _now() {
    return ctx ? ctx.currentTime : 0;
  }

  /**
   * Create an oscillator routed through a gain envelope → master.
   * @param {string} type   OscillatorType
   * @param {number} freq   Hz at start
   * @param {number} vol    peak gain
   * @param {number} attack attack time (s)
   * @param {number} decay  decay to silence (s)
   * @param {number} [start] start time offset from now (default 0)
   * @returns {{ osc, gain, startAt, stopAt }}
   */
  function _osc(type, freq, vol, attack, decay, start = 0) {
    const t  = _now() + start;
    const osc = ctx.createOscillator();
    const g   = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);

    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);

    osc.connect(g);
    g.connect(masterGain);

    osc.start(t);
    osc.stop(t + attack + decay + 0.02);

    return { osc, gain: g, startAt: t, stopAt: t + attack + decay };
  }

  /**
   * Frequency-sweep helper.  Ramps osc freq from f0→f1 over the envelope.
   */
  function _oscSweep(type, f0, f1, vol, attack, decay, start = 0) {
    const { osc, stopAt } = _osc(type, f0, vol, attack, decay, start);
    const t = _now() + start;
    try {
      osc.frequency.linearRampToValueAtTime(f1, stopAt);
    } catch (_) {}
    return { osc, stopAt };
  }

  /**
   * White-noise burst using a small AudioBuffer.
   * rng-free: fills with a deterministic sawtooth-ish wave using sin, so
   * there's no Math.random dependency here (noise colour doesn't matter for sfx).
   */
  function _noise(vol, duration, start = 0) {
    const sampleRate = ctx.sampleRate;
    const length = Math.ceil(sampleRate * (duration + 0.05));
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data   = buffer.getChannelData(0);
    // Deterministic "noise-like" waveform: sum of incommensurable sines
    for (let i = 0; i < length; i++) {
      const t = i / sampleRate;
      data[i] = (
        Math.sin(2 * Math.PI * 317.3 * t) * 0.4 +
        Math.sin(2 * Math.PI * 743.1 * t) * 0.3 +
        Math.sin(2 * Math.PI * 1291.7 * t) * 0.2 +
        Math.sin(2 * Math.PI * 2017.9 * t) * 0.1
      );
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const g = ctx.createGain();
    const t = _now() + start;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    src.connect(g);
    g.connect(masterGain);
    src.start(t);
    src.stop(t + duration + 0.05);
  }

  // ── Low-pass filter helper ─────────────────────────────────────────────────

  function _noiseFiltered(vol, duration, f0, f1, start = 0) {
    const sampleRate = ctx.sampleRate;
    const length = Math.ceil(sampleRate * (duration + 0.05));
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data   = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      const t = i / sampleRate;
      data[i] = (
        Math.sin(2 * Math.PI * 317.3 * t) * 0.4 +
        Math.sin(2 * Math.PI * 743.1 * t) * 0.3 +
        Math.sin(2 * Math.PI * 1291.7 * t) * 0.2 +
        Math.sin(2 * Math.PI * 2017.9 * t) * 0.1
      );
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    const tAbs = _now() + start;
    filter.frequency.setValueAtTime(f0, tAbs);
    filter.frequency.exponentialRampToValueAtTime(f1, tAbs + duration);

    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, tAbs);
    g.gain.exponentialRampToValueAtTime(0.0001, tAbs + duration);

    src.connect(filter);
    filter.connect(g);
    g.connect(masterGain);
    src.start(tAbs);
    src.stop(tAbs + duration + 0.05);
  }

  // ── Sound effects ──────────────────────────────────────────────────────────

  /** Flipper click — sharp percussive thwack */
  function flipper() {
    if (!enabled || !_init()) return;
    try {
      _osc("square", 180, 0.35, 0.003, 0.08);
      _osc("triangle", 90, 0.25, 0.001, 0.06);
    } catch (_) {}
  }

  /** Pop bumper — bright pop with harmonic */
  function bumper() {
    if (!enabled || !_init()) return;
    try {
      _osc("sine",   520, 0.5,  0.002, 0.14);
      _osc("square", 260, 0.25, 0.002, 0.10);
    } catch (_) {}
  }

  /**
   * Ramp — rising chime arpeggio (3-note ascending, neon feel).
   * Notes: C5 → E5 → G5
   */
  function ramp() {
    if (!enabled || !_init()) return;
    try {
      const notes = [523.25, 659.25, 783.99];
      notes.forEach((freq, i) => {
        _osc("sine",     freq,       0.45, 0.005, 0.18, i * 0.08);
        _osc("triangle", freq * 2,   0.15, 0.005, 0.12, i * 0.08);
      });
    } catch (_) {}
  }

  /** Drop target hit — firm mid thud + small chime */
  function target() {
    if (!enabled || !_init()) return;
    try {
      _osc("sawtooth", 300, 0.4,  0.002, 0.12);
      _osc("sine",     900, 0.25, 0.002, 0.08);
    } catch (_) {}
  }

  /** Ball drain — sad descending tone */
  function drain() {
    if (!enabled || !_init()) return;
    try {
      _oscSweep("sine",     440, 110, 0.5, 0.01, 0.55);
      _oscSweep("triangle", 220,  55, 0.3, 0.01, 0.50);
    } catch (_) {}
  }

  /**
   * Launch (plunger release) — filtered noise whoosh rising in pitch.
   * Simulates a ball being propelled up the lane.
   */
  function launch() {
    if (!enabled || !_init()) return;
    try {
      _noiseFiltered(0.6, 0.35, 300, 3200);
      _oscSweep("sine", 110, 440, 0.3, 0.01, 0.30);
    } catch (_) {}
  }

  /**
   * Game Over — short descending minor jingle.
   * Notes: A4 → G4 → E4 → C4
   */
  function gameOver() {
    if (!enabled || !_init()) return;
    try {
      const notes = [440, 392, 329.63, 261.63];
      notes.forEach((freq, i) => {
        _osc("sine",     freq,     0.5,  0.01, 0.28, i * 0.22);
        _osc("triangle", freq / 2, 0.2,  0.01, 0.22, i * 0.22);
      });
    } catch (_) {}
  }

  /**
   * Spinner tick — light fast click, high-pitched.
   */
  function spinner() {
    if (!enabled || !_init()) return;
    try {
      _osc("sine", 880, 0.22, 0.001, 0.05);
    } catch (_) {}
  }

  /**
   * Rollover lane lit — bright ping.
   */
  function rollover() {
    if (!enabled || !_init()) return;
    try {
      _osc("sine",   1046.5, 0.38, 0.003, 0.14); // C6
      _osc("square",  523.25, 0.15, 0.003, 0.10);
    } catch (_) {}
  }

  /**
   * SENJA! multiplier advance — triumphant fanfare chord.
   */
  function multiplierUp() {
    if (!enabled || !_init()) return;
    try {
      // Major triad arpeggio fast
      const chord = [523.25, 659.25, 783.99, 1046.5];
      chord.forEach((freq, i) => {
        _osc("sine",     freq,     0.5,  0.005, 0.30, i * 0.04);
        _osc("triangle", freq * 2, 0.15, 0.005, 0.20, i * 0.04);
      });
    } catch (_) {}
  }

  /**
   * Tilt warning — harsh buzzy tone.
   */
  function tiltWarning() {
    if (!enabled || !_init()) return;
    try {
      _osc("sawtooth", 160, 0.5, 0.005, 0.22);
      _osc("square",    80, 0.3, 0.005, 0.22);
    } catch (_) {}
  }

  /**
   * Tilt (game ends turn) — angry buzz + drain together.
   */
  function tilt() {
    if (!enabled || !_init()) return;
    try {
      _oscSweep("sawtooth", 200, 60, 0.6, 0.01, 0.6);
      _osc("square", 100, 0.4, 0.01, 0.55);
      drain();
    } catch (_) {}
  }

  return {
    unlock,
    setEnabled,
    flipper,
    bumper,
    ramp,
    target,
    drain,
    launch,
    gameOver,
    spinner,
    rollover,
    multiplierUp,
    tiltWarning,
    tilt,
  };
}
