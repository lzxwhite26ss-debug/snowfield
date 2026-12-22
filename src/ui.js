/**
 * Reserved retro OS bottom toolbar & classic dialog interface.
 * Phase 1 keeps the canvas 100% full-screen and chrome-free (no DOM overlay rendered),
 * while providing a clean contract for Phase 2+ tool dock, palette switcher, and dialogs.
 */
export class SnowUI {
  constructor(callbacks = {}) {
    this.callbacks = callbacks;
    this.activeTool = 'finger';
    this.activeDialog = null;
    this.visible = false;
  }

  /**
   * Initializes UI hooks. Phase 1 intentionally renders zero chrome over the snowfield.
   */
  init() {
    this.visible = false;
  }

  /**
   * Updates active tool state and notifies main controller.
   * @param {string} toolId
   */
  setActiveTool(toolId) {
    this.activeTool = toolId;
    if (typeof this.callbacks.onToolChange === 'function') {
      this.callbacks.onToolChange(toolId);
    }
  }

  getActiveTool() {
    return this.activeTool;
  }

  /**
   * Reserved hook for opening retro OS modal windows (e.g. about, time-of-day, snapshot).
   * @param {string} dialogId
   * @param {object} [options]
   */
  openDialog(dialogId, options = {}) {
    this.activeDialog = { id: dialogId, options };
  }

  closeDialog() {
    this.activeDialog = null;
  }

  setVisible(visible) {
    this.visible = Boolean(visible);
  }

  dispose() {
    this.activeDialog = null;
    this.visible = false;
  }
}
