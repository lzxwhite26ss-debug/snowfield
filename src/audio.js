/**
 * Reserved WebAudio soundscape & tactile snow-crunch sound interface.
 * Phase 1 keeps audio silent/dormant while exposing clean lifecycle hooks
 * for Phase 2+ procedural snow crunch, paw thump, and winter wind synthesis.
 */
export class SnowAudio {
  constructor() {
    this.ctx = null;
    this.muted = true;
    this.initialized = false;
  }

  /**
   * Lazily prepares WebAudio resources on first user gesture (enabled in future phase).
   */
  init() {
    this.initialized = true;
  }

  /**
   * Called when a drawing stroke or stamp begins on the snow surface.
   * @param {string} _toolId
   * @param {{ x: number, z: number, depthFactor: number }} _hit
   */
  onStrokeStart(_toolId, _hit) {
    // Reserved for procedural snow press sound
  }

  /**
   * Called continuously as the tool moves through snow.
   * @param {string} _toolId
   * @param {number} _worldSpeed
   * @param {number} _depthFactor
   */
  onStrokeMove(_toolId, _worldSpeed, _depthFactor) {
    // Reserved for filtered noise snow-plowing loop
  }

  /**
   * Called when the pointer lifts off the snow surface.
   * @param {string} _toolId
   */
  onStrokeEnd(_toolId) {
    // Reserved for snow sound envelope release
  }

  /**
   * Called when the user switches tools in the retro OS toolbar.
   * @param {string} _toolId
   */
  playToolSelect(_toolId) {
    // Reserved for crisp retro OS click sound
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
  }

  isMuted() {
    return this.muted;
  }

  dispose() {
    if (this.ctx && typeof this.ctx.close === 'function') {
      this.ctx.close();
      this.ctx = null;
    }
    this.initialized = false;
  }
}
