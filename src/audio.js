/**
 * Procedural WebAudio synthesizer for Snowfield.
 * 100% real-time WebAudio synthesis (no external audio files):
 * - Velocity-sensitive granular filtered noise for plowing/dragging through snow
 * - Soft muffled snow-packing thumps for cat/dog paws, stamps, and snow-clip sculptures
 * - Gentle retro OS UI tick, camera shutter, and fresh-snow whoosh
 * - Optional audio track tap for MediaRecorder video capture
 */

const STROKE_PROFILES = {
  finger: { freq: 1500, q: 0.85, gain: 0.46, lowGain: 0.14 },
  mitten: { freq: 950, q: 0.72, gain: 0.44, lowGain: 0.22 },
  twig: { freq: 2700, q: 1.45, gain: 0.32, lowGain: 0.06 },
  catPaw: { freq: 1150, q: 0.78, gain: 0.52, lowGain: 0.22 },
  dogPaw: { freq: 880, q: 0.70, gain: 0.58, lowGain: 0.28 },
  eraser: { freq: 720, q: 0.60, gain: 0.38, lowGain: 0.18 },
};

const THUMP_PROFILES = {
  catPaw: { bodyFreq: 142, endFreq: 56, noiseCut: 920, gain: 0.44, decay: 0.11, snap: false },
  dogPaw: { bodyFreq: 96, endFreq: 42, noiseCut: 700, gain: 0.58, decay: 0.15, snap: false },
  pigeonStamp: { bodyFreq: 122, endFreq: 52, noiseCut: 1050, gain: 0.46, decay: 0.12, snap: false },
  snowPigeon: { bodyFreq: 108, endFreq: 48, noiseCut: 960, gain: 0.50, decay: 0.14, snap: true },
  snowDino: { bodyFreq: 92, endFreq: 40, noiseCut: 860, gain: 0.56, decay: 0.16, snap: true },
};

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export class SnowAudio {
  constructor() {
    this.ctx = null;
    this.muted = false; // Sound ON by default
    this.initialized = false;

    this.masterGain = null;
    this.compressor = null;
    this.grainBuffer = null;
    this.whiteBuffer = null;

    // Continuous drag synthesis graph
    this.dragSource = null;
    this.dragHighpass = null;
    this.dragBandpass = null;
    this.dragGain = null;
    this.crunchLowpass = null;
    this.crunchGain = null;
  }

  /**
   * Unlocks / initializes the AudioContext on first user interaction.
   */
  init() {
    if (this.initialized && this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    try {
      this.ctx = new AudioCtx();
    } catch {
      return;
    }

    const now = this.ctx.currentTime;

    this.compressor = this.ctx.createDynamicsCompressor();
    this.compressor.threshold.setValueAtTime(-16, now);
    this.compressor.knee.setValueAtTime(18, now);
    this.compressor.ratio.setValueAtTime(4, now);
    this.compressor.attack.setValueAtTime(0.004, now);
    this.compressor.release.setValueAtTime(0.12, now);
    this.compressor.connect(this.ctx.destination);

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.setValueAtTime(this.muted ? 0.0 : 0.85, now);
    this.masterGain.connect(this.compressor);

    this.grainBuffer = this._createSnowGrainBuffer(this.ctx, 2.2);
    this.whiteBuffer = this._createWhiteNoiseBuffer(this.ctx, 1.0);

    this._setupDragGraph();
    this.initialized = true;

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  unlock() {
    this.init();
  }

  _createSnowGrainBuffer(ctx, durationSec) {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    // Build crunchy granular snow noise by modulating white noise with micro-grain envelopes
    let env = 0.4;
    let targetEnv = 0.6;
    let stepCountdown = 0;
    let prev = 0;

    for (let i = 0; i < length; i++) {
      if (stepCountdown <= 0) {
        stepCountdown = Math.floor(sampleRate * (0.002 + Math.random() * 0.009));
        // Occasional crisp ice-crystal pop among soft powdery grains
        targetEnv = Math.random() < 0.18 ? 0.85 + Math.random() * 0.45 : 0.20 + Math.random() * 0.55;
      }
      stepCountdown--;
      env += (targetEnv - env) * 0.06;

      const white = Math.random() * 2 - 1;
      // Slight first-order differentiation adds crystalline powdery crispness
      const crisp = white - prev * 0.35;
      prev = white;
      data[i] = clamp(crisp * env * 0.72, -1, 1);
    }

    // Smooth crossfade at loop boundaries to avoid clicks
    const fadeSamples = Math.min(Math.floor(sampleRate * 0.03), Math.floor(length * 0.1));
    for (let i = 0; i < fadeSamples; i++) {
      const t = i / fadeSamples;
      const tailIdx = length - fadeSamples + i;
      data[i] = data[i] * t + data[tailIdx] * (1 - t);
    }

    return buffer;
  }

  _createWhiteNoiseBuffer(ctx, durationSec) {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  _setupDragGraph() {
    const now = this.ctx.currentTime;

    this.dragSource = this.ctx.createBufferSource();
    this.dragSource.buffer = this.grainBuffer;
    this.dragSource.loop = true;

    // Upper powdery swish/crunch band
    this.dragHighpass = this.ctx.createBiquadFilter();
    this.dragHighpass.type = 'highpass';
    this.dragHighpass.frequency.setValueAtTime(260, now);

    this.dragBandpass = this.ctx.createBiquadFilter();
    this.dragBandpass.type = 'bandpass';
    this.dragBandpass.frequency.setValueAtTime(1400, now);
    this.dragBandpass.Q.setValueAtTime(0.85, now);

    this.dragGain = this.ctx.createGain();
    this.dragGain.gain.setValueAtTime(0.0, now);

    this.dragSource.connect(this.dragHighpass);
    this.dragHighpass.connect(this.dragBandpass);
    this.dragBandpass.connect(this.dragGain);
    this.dragGain.connect(this.masterGain);

    // Soft low-mid snow compression body
    this.crunchLowpass = this.ctx.createBiquadFilter();
    this.crunchLowpass.type = 'lowpass';
    this.crunchLowpass.frequency.setValueAtTime(520, now);
    this.crunchLowpass.Q.setValueAtTime(0.7, now);

    this.crunchGain = this.ctx.createGain();
    this.crunchGain.gain.setValueAtTime(0.0, now);

    this.dragSource.connect(this.crunchLowpass);
    this.crunchLowpass.connect(this.crunchGain);
    this.crunchGain.connect(this.masterGain);

    this.dragSource.start(now);
  }

  _canPlay() {
    if (this.muted) return false;
    if (!this.initialized || !this.ctx) {
      this.init();
    }
    if (!this.ctx) return false;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return true;
  }

  /**
   * Called when a drawing stroke or stamp begins on the snow surface.
   */
  onStrokeStart(toolId, hit) {
    if (!this._canPlay()) return;
    const depthFactor = hit && typeof hit.depthFactor === 'number' ? hit.depthFactor : 0.3;

    if (THUMP_PROFILES[toolId]) {
      this.playSnowThump(toolId, depthFactor);
      return;
    }

    // Gentle snow-touch crunch for stroke tools
    const profile = STROKE_PROFILES[toolId] || STROKE_PROFILES.finger;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.grainBuffer;
    const offset = Math.random() * 1.6;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(profile.freq * 0.85, now);
    filter.Q.setValueAtTime(profile.q, now);

    const g = this.ctx.createGain();
    const peak = profile.gain * 0.32 * (1 - depthFactor * 0.25);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(peak, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);

    src.start(now, offset, 0.09);
  }

  /**
   * Plays a soft muffled snow-compression thump for paws, stamps, and snow-clip sculptures.
   */
  playSnowThump(toolId, depthFactor = 0.3) {
    if (!this._canPlay()) return;
    const prof = THUMP_PROFILES[toolId] || THUMP_PROFILES.catPaw;
    const now = this.ctx.currentTime;
    const distScale = 1 - clamp(depthFactor, 0, 1) * 0.28;
    const pitchJitter = 0.94 + Math.random() * 0.12;

    // 1. Muffled low-end snow thump body
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(prof.bodyFreq * pitchJitter, now);
    osc.frequency.exponentialRampToValueAtTime(prof.endFreq * pitchJitter, now + prof.decay);

    const bodyLp = this.ctx.createBiquadFilter();
    bodyLp.type = 'lowpass';
    bodyLp.frequency.setValueAtTime(260, now);

    const bodyGain = this.ctx.createGain();
    bodyGain.gain.setValueAtTime(0.0001, now);
    bodyGain.gain.linearRampToValueAtTime(prof.gain * 0.55 * distScale, now + 0.008);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + prof.decay + 0.02);

    osc.connect(bodyLp);
    bodyLp.connect(bodyGain);
    bodyGain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + prof.decay + 0.04);

    // 2. Crisp packed-snow granular crunch layer
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.grainBuffer;
    const offset = Math.random() * 1.5;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(prof.noiseCut * (0.9 + Math.random() * 0.2), now);
    lp.frequency.exponentialRampToValueAtTime(320, now + prof.decay);

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.0001, now);
    nGain.gain.linearRampToValueAtTime(prof.gain * 0.65 * distScale, now + 0.01);
    nGain.gain.exponentialRampToValueAtTime(0.0001, now + prof.decay + 0.03);

    noise.connect(lp);
    lp.connect(nGain);
    nGain.connect(this.masterGain);

    noise.start(now, offset, prof.decay + 0.05);

    // 3. Subtle plastic snow-clip snap when sculpting pigeon/dino
    if (prof.snap) {
      const snapNoise = this.ctx.createBufferSource();
      snapNoise.buffer = this.whiteBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1650 * pitchJitter, now);
      bp.Q.setValueAtTime(2.6, now);

      const sGain = this.ctx.createGain();
      sGain.gain.setValueAtTime(0.0001, now);
      sGain.gain.linearRampToValueAtTime(0.16 * distScale, now + 0.004);
      sGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.035);

      snapNoise.connect(bp);
      bp.connect(sGain);
      sGain.connect(this.masterGain);

      snapNoise.start(now, Math.random() * 0.6, 0.045);
    }
  }

  /**
   * Called continuously as a tool drags across the snow.
   * Volume and bandpass cutoff dynamically respond to drag velocity.
   */
  onStrokeMove(toolId, worldSpeed, depthFactor = 0.3) {
    if (!this._canPlay() || !this.dragGain) return;
    const profile = STROKE_PROFILES[toolId] || STROKE_PROFILES.finger;
    const now = this.ctx.currentTime;

    const norm = clamp(worldSpeed / 18.0, 0, 1);
    const distAtten = 1 - clamp(depthFactor, 0, 1) * 0.32;
    const speedCurve = 0.14 + 0.86 * Math.pow(norm, 0.72);

    const targetGain = profile.gain * speedCurve * distAtten;
    const targetLowGain = profile.lowGain * speedCurve * distAtten;
    const targetFreq = profile.freq * (0.68 + 0.84 * norm);

    this.dragBandpass.frequency.cancelScheduledValues(now);
    this.dragBandpass.frequency.setTargetAtTime(targetFreq, now, 0.025);
    this.dragBandpass.Q.cancelScheduledValues(now);
    this.dragBandpass.Q.setTargetAtTime(profile.q, now, 0.03);

    this.dragGain.gain.cancelScheduledValues(now);
    this.dragGain.gain.setTargetAtTime(targetGain, now, 0.022);
    // Auto-decay shortly after movement stops so sound never lingers stuck on
    this.dragGain.gain.setTargetAtTime(0.0, now + 0.09, 0.055);

    this.crunchGain.gain.cancelScheduledValues(now);
    this.crunchGain.gain.setTargetAtTime(targetLowGain, now, 0.025);
    this.crunchGain.gain.setTargetAtTime(0.0, now + 0.09, 0.055);
  }

  /**
   * Called when the pointer lifts off the snow surface.
   */
  onStrokeEnd(_toolId) {
    if (!this.ctx || !this.dragGain) return;
    const now = this.ctx.currentTime;
    this.dragGain.gain.cancelScheduledValues(now);
    this.dragGain.gain.setTargetAtTime(0.0, now, 0.035);
    this.crunchGain.gain.cancelScheduledValues(now);
    this.crunchGain.gain.setTargetAtTime(0.0, now, 0.035);
  }

  /**
   * Crisp tactile retro OS click when switching tools or toggling utility controls.
   */
  playToolSelect(_toolId) {
    if (!this._canPlay()) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(860, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.018);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2200, now);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.06, now + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.024);

    osc.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.028);
  }

  /**
   * Mechanical retro camera shutter click for Snapshot tool.
   */
  playShutter() {
    if (!this._canPlay()) return;
    const now = this.ctx.currentTime;

    [0, 0.045].forEach((delay, idx) => {
      const t = now + delay;
      const src = this.ctx.createBufferSource();
      src.buffer = this.whiteBuffer;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(idx === 0 ? 2400 : 1750, t);
      bp.Q.setValueAtTime(1.8, t);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(idx === 0 ? 0.24 : 0.18, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.038);

      src.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);

      src.start(t, Math.random() * 0.5, 0.045);
    });
  }

  /**
   * Soft wintry powder sweep when resetting to fresh snow.
   */
  playResetSnow() {
    if (!this._canPlay()) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.grainBuffer;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(500, now);
    bp.frequency.exponentialRampToValueAtTime(1600, now + 0.14);
    bp.frequency.exponentialRampToValueAtTime(620, now + 0.36);
    bp.Q.setValueAtTime(0.9, now);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);

    src.start(now, Math.random() * 1.2, 0.40);
  }

  /**
   * Cute warm synthesized cat chirp + soft purr when clicking/petting the Christmas cat.
   */
  playCatPurr() {
    if (!this._canPlay()) return;
    const now = this.ctx.currentTime;

    // Gentle rising-falling happy chirp ("mrr~")
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.09);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.24);

    // Subtle trill LFO for adorable purr-chirp vibrato
    const lfo = this.ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(28, now);
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.setValueAtTime(24, now);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1600, now);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);

    osc.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);

    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.28);
    lfo.stop(now + 0.28);
  }

  /**
   * Playful tiny surprised upward "mew?" when lifting the cat by its scruff.
   */
  playCatPickup() {
    if (!this._canPlay()) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(720, now + 0.13);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

    osc.connect(g);
    g.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.18);
  }

  /**
   * Light playful toss whoosh when throwing a dried fish treat along its arc.
   */
  playFishThrow() {
    if (!this._canPlay()) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.whiteBuffer;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(520, now);
    bp.frequency.exponentialRampToValueAtTime(1650, now + 0.12);
    bp.Q.setValueAtTime(1.4, now);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);

    src.start(now, Math.random() * 0.4, 0.18);
  }

  /**
   * Crisp cute nibble crunch each time the cat takes a bite of the dried fish.
   */
  playCatEatBite() {
    if (!this._canPlay()) return;
    const now = this.ctx.currentTime;

    [0, 0.065].forEach((offset, idx) => {
      const t = now + offset;
      const src = this.ctx.createBufferSource();
      src.buffer = this.grainBuffer;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime((idx === 0 ? 1850 : 2300) * (0.9 + Math.random() * 0.2), t);
      bp.Q.setValueAtTime(1.6, t);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(idx === 0 ? 0.22 : 0.17, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.065);

      src.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);

      src.start(t, Math.random() * 1.4, 0.08);
    });
  }

  /**
   * Cheerful, expressive synthesized "Meow~!" when the cat finishes its dried fish treat.
   */
  playCatHappyMeow() {
    if (!this._canPlay()) return;
    const now = this.ctx.currentTime;

    // Warm feline fundamental + subtle 2nd harmonic through a vocal-like formant filter
    const osc1 = this.ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(560, now);
    osc1.frequency.exponentialRampToValueAtTime(920, now + 0.11);
    osc1.frequency.exponentialRampToValueAtTime(840, now + 0.22);
    osc1.frequency.exponentialRampToValueAtTime(510, now + 0.42);

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(1120, now);
    osc2.frequency.exponentialRampToValueAtTime(1840, now + 0.11);
    osc2.frequency.exponentialRampToValueAtTime(1020, now + 0.42);

    const formant = this.ctx.createBiquadFilter();
    formant.type = 'bandpass';
    formant.frequency.setValueAtTime(1250, now);
    formant.frequency.exponentialRampToValueAtTime(2100, now + 0.13);
    formant.frequency.exponentialRampToValueAtTime(1100, now + 0.42);
    formant.Q.setValueAtTime(1.9, now);

    const g1 = this.ctx.createGain();
    g1.gain.setValueAtTime(0.0001, now);
    g1.gain.linearRampToValueAtTime(0.20, now + 0.045);
    g1.gain.setValueAtTime(0.18, now + 0.20);
    g1.gain.exponentialRampToValueAtTime(0.0001, now + 0.44);

    const g2 = this.ctx.createGain();
    g2.gain.setValueAtTime(0.0001, now);
    g2.gain.linearRampToValueAtTime(0.08, now + 0.05);
    g2.gain.exponentialRampToValueAtTime(0.0001, now + 0.40);

    osc1.connect(formant);
    osc2.connect(formant);
    formant.connect(g1);
    osc1.connect(g2);
    g1.connect(this.masterGain);
    g2.connect(this.masterGain);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.46);
    osc2.stop(now + 0.46);
  }

  /**
   * Creates a fresh MediaStream audio track tapping the master output for MediaRecorder.
   * Returns { track, release } or null if WebAudio is unavailable.
   */
  createRecordingTrack() {
    if (!this.initialized || !this.ctx || !this.compressor) {
      this.init();
    }
    if (!this.ctx || !this.compressor || typeof this.ctx.createMediaStreamDestination !== 'function') {
      return null;
    }

    try {
      const dest = this.ctx.createMediaStreamDestination();
      this.compressor.connect(dest);
      const track = dest.stream.getAudioTracks()[0] || null;
      if (!track) {
        this.compressor.disconnect(dest);
        return null;
      }
      return {
        track,
        release: () => {
          try {
            this.compressor.disconnect(dest);
          } catch {
            // Already disconnected
          }
        },
      };
    } catch {
      return null;
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.muted ? 0.0 : 0.85, now, 0.02);
    }
  }

  isMuted() {
    return this.muted;
  }

  setEnabled(enabled) {
    this.setMuted(!enabled);
  }

  isEnabled() {
    return !this.muted;
  }

  dispose() {
    if (this.dragSource) {
      try {
        this.dragSource.stop();
      } catch {
        // Ignore
      }
      this.dragSource = null;
    }
    if (this.ctx && typeof this.ctx.close === 'function') {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.masterGain = null;
    this.compressor = null;
    this.dragGain = null;
    this.crunchGain = null;
    this.initialized = false;
  }
}
