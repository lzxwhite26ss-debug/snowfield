import './style.css';
import * as THREE from 'three';
import { SnowEngine, STAMP_TOOLS, STAMP_BLEND, ZOOM_CONFIG } from './snowEngine.js';
import { ToolCursorRenderer, SnowSculptureManager } from './models3D.js';
import { SnowCatCompanion } from './catCompanion.js';
import { DriedFishManager } from './fishTreat.js';
import { NordicBackdrop } from './nordicBackdrop.js';
import { carveSnowText } from './snowWriter.js';
import { SnowAudio } from './audio.js';
import { SnowUI } from './ui.js';

const TOOL_CONFIGS = {
  finger: {
    id: 'finger',
    mode: 'stroke',
    shaderToolId: STAMP_TOOLS.FINGER,
    blendMode: STAMP_BLEND.MAX,
    worldRadius: 0.175, // ~30px foreground (2/3 of Phase 1), ~16px far horizon
    pressure: 1.0,
    stepRatio: 0.22,
  },
  mitten: {
    id: 'mitten',
    mode: 'stroke',
    shaderToolId: STAMP_TOOLS.MITTEN,
    blendMode: STAMP_BLEND.MAX,
    worldRadius: 0.235, // Slightly wider than bare finger with gentler sloped edges
    pressure: 0.96,
    stepRatio: 0.22,
  },
  twig: {
    id: 'twig',
    mode: 'stroke',
    shaderToolId: STAMP_TOOLS.TWIG,
    blendMode: STAMP_BLEND.MAX,
    worldRadius: 0.088, // Finest crisp line for writing & sketching
    pressure: 1.0,
    stepRatio: 0.16,
  },
  catPaw: {
    id: 'catPaw',
    mode: 'paw',
    tapToolId: STAMP_TOOLS.CAT_PAW,
    dragToolId: STAMP_TOOLS.PAW_DRAG,
    worldRadius: 0.42, // ~55-68px near diameter (540px+ ref), distinct 4 toes even far away
    dragRadius: 0.34,  // Wide flat trough matching paw width
    pressure: 0.92,
    longPressPressure: 0.26,
    stepRatio: 0.20,
  },
  dogPaw: {
    id: 'dogPaw',
    mode: 'paw',
    tapToolId: STAMP_TOOLS.DOG_PAW,
    dragToolId: STAMP_TOOLS.PAW_DRAG,
    worldRadius: 0.64, // ~88-105px near diameter: visibly larger, wider & deeper than cat paw
    dragRadius: 0.50,  // Wide flat trough matching dog paw width
    pressure: 0.96,
    longPressPressure: 0.28,
    stepRatio: 0.20,
  },
  snowPigeon: {
    id: 'snowPigeon',
    mode: 'sculpture',
    sculptureType: 'snowPigeon',
    baseImprintRadius: 0.48,
  },
  snowDino: {
    id: 'snowDino',
    mode: 'sculpture',
    sculptureType: 'snowDino',
    baseImprintRadius: 0.56,
  },
  pigeonStamp: {
    id: 'pigeonStamp',
    mode: 'stamp',
    shaderToolId: STAMP_TOOLS.PIGEON_STAMP,
    worldRadius: 0.56,
    pressure: 0.95,
  },
  eraser: {
    id: 'eraser',
    mode: 'stroke',
    shaderToolId: STAMP_TOOLS.ERASER,
    blendMode: STAMP_BLEND.ERASE,
    worldRadius: 0.44,
    pressure: 0.075, // Smooth partial restoration per pass (requires wiping back & forth)
    stepRatio: 0.28,
  },
  driedFish: {
    id: 'driedFish',
    mode: 'treat',
  },
  snowWrite: {
    id: 'snowWrite',
    mode: 'write',
  },
};

const PAW_DRAG_THRESHOLD_PX = 9;
const PAW_LONG_PRESS_MS = 220;

class SnowfieldApp {
  constructor(container) {
    this.container = container;
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(this.width, this.height);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.domElement.id = 'snowfield-canvas';
    this.container.appendChild(this.renderer.domElement);

    // Core modular systems
    this.snowEngine = new SnowEngine(this.renderer);
    this.backdrop = new NordicBackdrop(this.snowEngine.scene);
    this.toolCursor = new ToolCursorRenderer(this.renderer);
    this.sculptures = new SnowSculptureManager(this.snowEngine.scene);
    this.cat = new SnowCatCompanion(this.snowEngine.scene, this.snowEngine.camera);
    this.fishManager = new DriedFishManager(this.snowEngine.scene, this.snowEngine.camera);
    this.audio = new SnowAudio();
    this.writePrefs = {
      text: '',
      fontId: 'handwriting',
      angleDeg: 0,
      sizeScale: 1.0,
    };

    this.ui = new SnowUI({
      zoomMin: ZOOM_CONFIG.min,
      zoomMax: ZOOM_CONFIG.max,
      zoomDefault: ZOOM_CONFIG.default,
      onToolChange: (toolId) => this._handleToolChange(toolId),
      onSnowWriteOpen: () => this._openSnowWriteDialog(),
      onPhoto: () => this._handlePhoto(),
      onRecordToggle: () => this._handleRecordToggle(),
      onSoundToggle: () => this._handleSoundToggle(),
      onDayNightToggle: () => this._handleDayNightToggle(),
      onReset: () => this._handleReset(),
      onUndo: () => this._handleUndo(),
      onZoomChange: (zoom) => this._handleZoomChange(zoom),
      onLayoutChange: () => this._scheduleResizeSync(),
    });

    this.ui.init(this.container);
    this.ui.setSoundEnabled(this.audio.isEnabled());
    this.fishManager.onCooldownChange = (locked) => {
      this.ui.setToolCooldown('driedFish', locked);
    };

    // Map zoom & proportional brush scaling state
    this.zoomTarget = ZOOM_CONFIG.default;
    this.zoomCurrent = ZOOM_CONFIG.default;
    this._resizeSyncTimers = [];

    // Active tool & pointer interaction state
    this.activeTool = TOOL_CONFIGS.finger;
    this.activePointerId = null;
    this.isDrawing = false;
    this.lastSnowPoint = null;
    this.lastMoveTime = 0;

    // Interactive Christmas Cat click-pet vs long-press scruff-drag state
    this.catPointerId = null;
    this.catPressStart = null;
    this.catHoldTimer = null;
    this.catIsDragging = false;

    // Paw tap-vs-drag & single long-press deepen state
    this.pawStartClient = null;
    this.pawStartSnow = null;
    this.pawIsDragging = false;
    this.longPressTimer = null;

    // Phase 3 utility state: Day/Night smooth transition, Reset/Undo, Video Recording
    this.isNight = false;
    this.nightTarget = 0;
    this.nightProgress = 0;
    this.canUndoReset = false;

    this.isRecording = false;
    this.mediaRecorder = null;
    this.recordChunks = [];
    this.recordStream = null;
    this.recordAudioTap = null;
    this.recordMimeType = '';

    this.clock = new THREE.Clock();
    this.rafId = null;

    this._bindEvents();
    this._startLoop();
  }

  _clearLongPressTimer() {
    if (this.longPressTimer !== null) {
      clearTimeout(this.longPressTimer);
      this.longPressTimer = null;
    }
  }

  _clearCatHoldTimer() {
    if (this.catHoldTimer !== null) {
      clearTimeout(this.catHoldTimer);
      this.catHoldTimer = null;
    }
  }

  _handleToolChange(toolId) {
    const cfg = TOOL_CONFIGS[toolId];
    if (!cfg) return;
    this._clearLongPressTimer();
    this.activeTool = cfg;
    this.toolCursor.setTool(toolId);
    this.audio.playToolSelect(toolId);
  }

  _discardUndo() {
    if (!this.canUndoReset) return;
    this.canUndoReset = false;
    this.snowEngine.clearSnapshot();
    this.sculptures.discardStash();
    this.ui.showUndo(false);
  }

  _handlePhoto() {
    this.audio.unlock();
    this.audio.playShutter();

    // Render pure snowfield without 3D tool cursor or HTML toolbar
    this.snowEngine.flushStamps();
    this.snowEngine.render();

    const src = this.renderer.domElement;
    const sw = src.width;
    const sh = src.height;
    if (sw <= 0 || sh <= 0) return;

    // Centered photographic crop (4:3 landscape or 3:4 portrait)
    const targetAspect = sw >= sh ? 4 / 3 : 3 / 4;
    let cropW = sw;
    let cropH = sh;
    if (sw / sh > targetAspect) {
      cropW = Math.round(sh * targetAspect);
    } else {
      cropH = Math.round(sw / targetAspect);
    }
    const sx = Math.floor((sw - cropW) * 0.5);
    const sy = Math.floor((sh - cropH) * 0.5);

    const maxEdge = 1600;
    const scale = Math.min(1, maxEdge / Math.max(cropW, cropH));
    const outW = Math.max(1, Math.round(cropW * scale));
    const outH = Math.max(1, Math.round(cropH * scale));

    const outCanvas = document.createElement('canvas');
    outCanvas.width = outW;
    outCanvas.height = outH;
    const ctx = outCanvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(src, sx, sy, cropW, cropH, 0, 0, outW, outH);

    outCanvas.toBlob((blob) => {
      if (blob) {
        this.ui.openPhotoDialog(blob);
      } else {
        this.ui.openMessageDialog('SNAPSHOT', 'Could not capture snowfield image.');
      }
    }, 'image/png');
  }

  _pickRecordingMimeType() {
    if (typeof window.MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
      return '';
    }
    const candidates = [
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm',
      'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
      'video/mp4;codecs=avc1',
      'video/mp4',
    ];
    for (const mime of candidates) {
      try {
        if (MediaRecorder.isTypeSupported(mime)) return mime;
      } catch {
        // Ignore unsupported check
      }
    }
    return '';
  }

  _handleRecordToggle() {
    this.audio.unlock();
    if (this.isRecording) {
      this._stopRecording();
    } else {
      this._startRecording();
    }
  }

  _startRecording() {
    const canvas = this.renderer.domElement;
    if (typeof canvas.captureStream !== 'function' || typeof window.MediaRecorder === 'undefined') {
      this.ui.openMessageDialog('RECORDING', 'Video recording is not supported in this browser.');
      return;
    }

    const canvasStream = canvas.captureStream(30);
    const audioTap = this.audio.createRecordingTrack();
    const combinedTracks = [...canvasStream.getVideoTracks()];
    if (audioTap && audioTap.track) {
      combinedTracks.push(audioTap.track);
    }

    let stream = new MediaStream(combinedTracks);
    let mimeType = this._pickRecordingMimeType();
    let recorder = null;

    const tryCreate = (targetStream, targetMime) => {
      const opts = targetMime ? { mimeType: targetMime, videoBitsPerSecond: 4500000 } : { videoBitsPerSecond: 4500000 };
      return new MediaRecorder(targetStream, opts);
    };

    try {
      recorder = tryCreate(stream, mimeType);
    } catch {
      // Fall back to video-only stream without custom mimeType if audio/codec combo rejected
      if (audioTap) audioTap.release();
      stream = canvasStream;
      mimeType = '';
      try {
        recorder = tryCreate(stream, '');
      } catch {
        canvasStream.getTracks().forEach((t) => t.stop());
        this.ui.openMessageDialog('RECORDING', 'Could not start video recorder.');
        return;
      }
    }

    this.recordChunks = [];
    this.recordStream = canvasStream;
    this.recordAudioTap = stream === canvasStream ? null : audioTap;
    this.recordMimeType = recorder.mimeType || mimeType || '';
    this.mediaRecorder = recorder;

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        this.recordChunks.push(ev.data);
      }
    };

    recorder.onstop = () => {
      const chunks = this.recordChunks;
      const chunkMime = chunks.length > 0 && chunks[0].type ? chunks[0].type : '';
      const outMime = recorder.mimeType || this.recordMimeType || chunkMime || 'video/webm';
      this._cleanupRecordingStream();
      this.isRecording = false;
      this.mediaRecorder = null;
      this.ui.setRecording(false);

      const blob = new Blob(chunks, { type: outMime });
      if (blob.size > 0) {
        this.ui.openVideoDialog(blob, outMime);
      } else {
        this.ui.openMessageDialog('RECORDING', 'Recording was too short to save.');
      }
    };

    recorder.onerror = () => {
      this._cleanupRecordingStream();
      this.isRecording = false;
      this.mediaRecorder = null;
      this.ui.setRecording(false);
    };

    try {
      recorder.start(250);
      this.isRecording = true;
      this.ui.setRecording(true);
      this.audio.playToolSelect('record');
    } catch {
      this._cleanupRecordingStream();
      this.mediaRecorder = null;
      this.ui.openMessageDialog('RECORDING', 'Could not start video recorder.');
    }
  }

  _stopRecording() {
    if (!this.mediaRecorder) {
      this.isRecording = false;
      this.ui.setRecording(false);
      return;
    }
    this.audio.playToolSelect('recordStop');
    if (this.mediaRecorder.state !== 'inactive') {
      try {
        this.mediaRecorder.stop();
      } catch {
        this._cleanupRecordingStream();
        this.isRecording = false;
        this.mediaRecorder = null;
        this.ui.setRecording(false);
      }
    }
  }

  _cleanupRecordingStream() {
    if (this.recordAudioTap) {
      this.recordAudioTap.release();
      this.recordAudioTap = null;
    }
    if (this.recordStream) {
      this.recordStream.getTracks().forEach((t) => t.stop());
      this.recordStream = null;
    }
    this.recordChunks = [];
  }

  _handleSoundToggle() {
    this.audio.unlock();
    const nextEnabled = !this.audio.isEnabled();
    this.audio.setEnabled(nextEnabled);
    this.ui.setSoundEnabled(nextEnabled);
    if (nextEnabled) {
      this.audio.playToolSelect('sound');
    }
  }

  _handleDayNightToggle() {
    this.audio.unlock();
    this.isNight = !this.isNight;
    this.nightTarget = this.isNight ? 1 : 0;
    this.ui.setNight(this.isNight);
    this.audio.playToolSelect('daynight');
  }

  _handleReset() {
    this.audio.unlock();
    // If already freshly cleared and Undo is waiting, preserve the original snapshot
    if (this.canUndoReset) {
      this.audio.playResetSnow();
      return;
    }

    // Complete any mid-air snow-clip or stamp animations before snapshotting
    this.sculptures.finishAllAnimations();
    this.snowEngine.snapshotHeightmap();
    this.sculptures.stashAll();
    this.snowEngine.clearSnow();

    this.canUndoReset = true;
    this.ui.showUndo(true);
    this.audio.playResetSnow();
  }

  _openSnowWriteDialog(targetX = null, targetZ = null) {
    this.audio.unlock();
    const cx = typeof targetX === 'number' ? targetX : 0.0;
    const cz = typeof targetZ === 'number' ? targetZ : -17.0;

    this.toolCursor.setState({ visible: false, isPressed: false });

    this.ui.openWriteDialog({
      defaultText: this.writePrefs.text,
      defaultFont: this.writePrefs.fontId,
      defaultAngle: this.writePrefs.angleDeg,
      defaultSize: this.writePrefs.sizeScale,
      onConfirm: ({ text, fontId, angleDeg, sizeScale }) => {
        this.writePrefs = { text, fontId, angleDeg, sizeScale };
        this.audio.unlock();
        this._discardUndo();
        carveSnowText(this.snowEngine, {
          text,
          fontId,
          angleDeg,
          sizeScale,
          centerX: cx,
          centerZ: cz,
        }).then((carved) => {
          if (carved) {
            const depthFactor = THREE.MathUtils.clamp((-cz - 10.0) / 18.0, 0, 1);
            this.audio.playSnowThump('pigeonStamp', depthFactor);
          }
        });
      },
    });
  }

  _handleUndo() {
    this.audio.unlock();
    if (!this.canUndoReset) return;

    this.snowEngine.restoreHeightmap();
    this.sculptures.restoreStash();
    this.canUndoReset = false;
    this.ui.showUndo(false);
    this.audio.playToolSelect('undo');
  }

  _handleZoomChange(zoom) {
    this.zoomTarget = THREE.MathUtils.clamp(zoom, ZOOM_CONFIG.min, ZOOM_CONFIG.max);
  }

  setZoom(zoom) {
    const clamped = THREE.MathUtils.clamp(zoom, ZOOM_CONFIG.min, ZOOM_CONFIG.max);
    this.zoomTarget = clamped;
    this.zoomCurrent = clamped;
    this.snowEngine.setZoom(clamped);
    this.backdrop.setZoom(clamped, this.snowEngine.getHorizonEnd());
    this.toolCursor.setZoom(clamped);
    this.ui.setZoom(clamped);
  }

  _scheduleResizeSync() {
    if (this._onResize) {
      this._onResize();
      for (const delay of [100, 280]) {
        const tid = setTimeout(() => {
          if (this._onResize) this._onResize();
        }, delay);
        this._resizeSyncTimers.push(tid);
      }
    }
  }

  _bindEvents() {
    const canvas = this.renderer.domElement;

    this._onResize = () => {
      const nextW = window.innerWidth;
      const nextH = window.innerHeight;
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      if (nextW <= 0 || nextH <= 0) return;

      this.width = nextW;
      this.height = nextH;
      this.pixelRatio = nextDpr;

      this.renderer.setPixelRatio(this.pixelRatio);
      this.renderer.setSize(this.width, this.height);
      this.snowEngine.resize(this.width, this.height, this.pixelRatio);
      this.toolCursor.resize(this.width, this.height);
      this.cat.handleResize();
    };

    this._onOrientationChange = () => {
      this._scheduleResizeSync();
    };

    this._onWheel = (e) => {
      if (this.ui.isDialogOpen()) return;
      if (Math.abs(e.deltaY) < 0.5) return;
      e.preventDefault();
      const factor = Math.exp(-e.deltaY * 0.0012);
      const nextZoom = THREE.MathUtils.clamp(
        this.zoomTarget * factor,
        ZOOM_CONFIG.min,
        ZOOM_CONFIG.max
      );
      this.zoomTarget = nextZoom;
      this.ui.setZoom(nextZoom);
    };

    this._onFirstGesture = () => {
      this.audio.unlock();
      window.removeEventListener('pointerdown', this._onFirstGesture, true);
      window.removeEventListener('keydown', this._onFirstGesture, true);
    };

    this._onPointerDown = (e) => {
      if (this.ui.isDialogOpen()) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (this.catPointerId !== null) return;
      if (this.activePointerId !== null && this.activePointerId !== e.pointerId) return;

      // Check interactive Christmas Cat FIRST so petting or scruff-dragging never draws on snow underneath
      if (this.cat.hitTest(e.clientX, e.clientY, this.width, this.height)) {
        e.preventDefault();
        this.audio.unlock();
        this._clearCatHoldTimer();

        this.catPointerId = e.pointerId;
        this.catPressStart = { x: e.clientX, y: e.clientY };
        this.catIsDragging = false;

        if (typeof canvas.setPointerCapture === 'function') {
          try {
            canvas.setPointerCapture(e.pointerId);
          } catch {
            // Ignore synthetic pointer capture error
          }
        }

        // Hide 3D drawing cursor while petting or holding the cat
        this.toolCursor.setState({ visible: false, isPressed: false });
        canvas.style.cursor = 'grabbing';

        const startX = e.clientX;
        const startY = e.clientY;
        const pid = e.pointerId;
        this.catHoldTimer = setTimeout(() => {
          this.catHoldTimer = null;
          if (this.catPointerId === pid && !this.catIsDragging) {
            this.catIsDragging = true;
            this.cat.startScruffDrag(startX, startY, this.width, this.height);
            this.audio.playCatPickup();
          }
        }, 210);
        return;
      }

      e.preventDefault();
      this._clearLongPressTimer();
      this.audio.unlock();

      this.activePointerId = e.pointerId;
      this.isDrawing = true;
      this.lastMoveTime = performance.now();

      if (typeof canvas.setPointerCapture === 'function') {
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch {
          // Ignore synthetic pointer events
        }
      }

      const hit = this.snowEngine.screenToSnow(e.clientX, e.clientY, this.width, this.height);
      const depthFactor = hit ? hit.depthFactor : 0.85;

      this.toolCursor.setState({
        x: e.clientX,
        y: e.clientY,
        visible: true,
        isPressed: true,
        depthFactor,
      });

      const tool = this.activeTool;

      if (!hit || !hit.inSnow) {
        this.lastSnowPoint = null;
        this.pawStartClient = null;
        this.pawStartSnow = null;
        this.pawIsDragging = false;
        return;
      }

      if (tool.mode === 'stroke') {
        this._discardUndo();
        this.snowEngine.queueStamp(
          hit.x,
          hit.z,
          tool.worldRadius,
          tool.pressure,
          tool.shaderToolId,
          tool.blendMode
        );
        this.lastSnowPoint = { x: hit.x, z: hit.z };
        this.audio.onStrokeStart(tool.id, hit);
      } else if (tool.mode === 'paw') {
        this._discardUndo();
        // Instant paw impression on press (toes always pointing UP, no fade-in/glow)
        this.snowEngine.queueStamp(
          hit.x,
          hit.z,
          tool.worldRadius,
          tool.pressure,
          tool.tapToolId,
          STAMP_BLEND.SCREEN
        );
        this.toolCursor.triggerTapAnimation();
        this.audio.onStrokeStart(tool.id, hit);

        this.pawStartClient = { x: e.clientX, y: e.clientY };
        this.pawStartSnow = { x: hit.x, z: hit.z };
        this.pawIsDragging = false;
        this.lastSnowPoint = { x: hit.x, z: hit.z };

        // Gentle single deepening pass if held stationary briefly (never keeps sinking)
        const holdX = hit.x;
        const holdZ = hit.z;
        const holdTool = tool;
        this.longPressTimer = setTimeout(() => {
          this.longPressTimer = null;
          if (this.isDrawing && !this.pawIsDragging && this.activeTool === holdTool) {
            this.snowEngine.queueStamp(
              holdX,
              holdZ,
              holdTool.worldRadius,
              holdTool.longPressPressure,
              holdTool.tapToolId,
              STAMP_BLEND.SCREEN
            );
          }
        }, PAW_LONG_PRESS_MS);
      } else if (tool.mode === 'stamp') {
        this._discardUndo();
        // 3D world-space stamp transition: lift -> cadence pause -> strike (imprints snow on landing!) -> curved arc lift & fade
        const hitX = hit.x;
        const hitZ = hit.z;
        const hitSnap = { x: hit.x, z: hit.z, depthFactor: hit.depthFactor };
        const stampRadius = tool.worldRadius;
        const stampPressure = tool.pressure;
        const stampShaderId = tool.shaderToolId;
        const toolId = tool.id;

        this.toolCursor.suppressBriefly(0.84, e.clientX, e.clientY);
        this.sculptures.placePigeonStamp(hitX, hitZ, () => {
          this.snowEngine.queueStamp(
            hitX,
            hitZ,
            stampRadius,
            stampPressure,
            stampShaderId,
            STAMP_BLEND.SCREEN
          );
          this.audio.onStrokeStart(toolId, hitSnap);
        });
        this.lastSnowPoint = null;
      } else if (tool.mode === 'sculpture') {
        // Sculpture follows cursor while held and drops cleanly on tap/release
        this.lastSnowPoint = { x: hit.x, z: hit.z };
      } else if (tool.mode === 'treat') {
        // Dried Fish parabolic toss (locked by cooldown until the cat finishes eating the active fish!)
        if (this.fishManager.canThrow()) {
          const thrown = this.fishManager.throwFish(hit.x, hit.z, (depthFactor) => {
            this.audio.playSnowThump('catPaw', depthFactor);
          });
          if (thrown) {
            this.audio.playFishThrow();
            this.toolCursor.triggerTapAnimation();
          }
        }
        this.lastSnowPoint = null;
      } else if (tool.mode === 'write') {
        // Tapping anywhere on the snowfield while Pen tool is active opens the dialog targeting that spot
        this.isDrawing = false;
        this.activePointerId = null;
        this.lastSnowPoint = null;
        this._openSnowWriteDialog(hit.x, hit.z);
      }
    };

    this._onPointerMove = (e) => {
      if (this.catPointerId !== null) {
        if (e.pointerId !== this.catPointerId) return;
        e.preventDefault();
        if (!this.catIsDragging && this.catPressStart) {
          const moved = Math.hypot(
            e.clientX - this.catPressStart.x,
            e.clientY - this.catPressStart.y
          );
          if (moved >= 10) {
            this._clearCatHoldTimer();
            this.catIsDragging = true;
            this.cat.startScruffDrag(e.clientX, e.clientY, this.width, this.height);
            this.audio.playCatPickup();
          }
        }
        if (this.catIsDragging) {
          this.cat.updateScruffDrag(e.clientX, e.clientY, this.width, this.height);
        }
        return;
      }

      if (this.activePointerId !== null && e.pointerId !== this.activePointerId) return;

      // Subtle desktop affordance: show grab cursor when hovering over the cat while not drawing
      if (!this.isDrawing && e.pointerType === 'mouse' && !this.ui.isDialogOpen()) {
        const overCat = this.cat.hitTest(e.clientX, e.clientY, this.width, this.height);
        canvas.style.cursor = overCat ? 'grab' : 'default';
        if (overCat) {
          this.toolCursor.setState({ visible: false, isPressed: false });
          return;
        }
      }

      const tool = this.activeTool;
      const samples =
        this.isDrawing &&
        (tool.mode === 'stroke' || tool.mode === 'paw') &&
        typeof e.getCoalescedEvents === 'function'
          ? e.getCoalescedEvents()
          : [e];
      const eventList = samples && samples.length > 0 ? samples : [e];

      const now = performance.now();
      const dt = Math.max((now - this.lastMoveTime) * 0.001, 0.001);

      let latestHit = null;
      let latestClientX = e.clientX;
      let latestClientY = e.clientY;
      let totalDist = 0;

      for (let i = 0; i < eventList.length; i++) {
        const pt = eventList[i];
        latestClientX = pt.clientX;
        latestClientY = pt.clientY;

        const hit = this.snowEngine.screenToSnow(pt.clientX, pt.clientY, this.width, this.height);
        latestHit = hit;

        if (!this.isDrawing) continue;

        if (tool.mode === 'stroke') {
          if (hit && hit.inSnow) {
            this._discardUndo();
            if (this.lastSnowPoint) {
              totalDist += Math.hypot(hit.x - this.lastSnowPoint.x, hit.z - this.lastSnowPoint.z);
              this.snowEngine.queueStrokeSegment(
                this.lastSnowPoint.x,
                this.lastSnowPoint.z,
                hit.x,
                hit.z,
                tool.worldRadius,
                tool.pressure,
                tool.shaderToolId,
                tool.blendMode,
                tool.stepRatio
              );
            } else {
              this.snowEngine.queueStamp(
                hit.x,
                hit.z,
                tool.worldRadius,
                tool.pressure,
                tool.shaderToolId,
                tool.blendMode
              );
            }
            this.lastSnowPoint = { x: hit.x, z: hit.z };
          } else {
            this.lastSnowPoint = null;
          }
        } else if (tool.mode === 'paw') {
          if (!this.pawIsDragging && this.pawStartClient) {
            const screenMoved = Math.hypot(
              pt.clientX - this.pawStartClient.x,
              pt.clientY - this.pawStartClient.y
            );
            if (screenMoved >= PAW_DRAG_THRESHOLD_PX) {
              this._clearLongPressTimer();
              this.pawIsDragging = true;
              // Initial paw toe tips sit at start; transition into continuous wide flat groove
              if (this.pawStartSnow && hit && hit.inSnow) {
                this._discardUndo();
                this.snowEngine.queueStrokeSegment(
                  this.pawStartSnow.x,
                  this.pawStartSnow.z,
                  hit.x,
                  hit.z,
                  tool.dragRadius,
                  tool.pressure,
                  tool.dragToolId,
                  STAMP_BLEND.MAX,
                  tool.stepRatio
                );
                this.lastSnowPoint = { x: hit.x, z: hit.z };
              }
            }
          } else if (this.pawIsDragging) {
            if (hit && hit.inSnow) {
              this._discardUndo();
              if (this.lastSnowPoint) {
                totalDist += Math.hypot(hit.x - this.lastSnowPoint.x, hit.z - this.lastSnowPoint.z);
                this.snowEngine.queueStrokeSegment(
                  this.lastSnowPoint.x,
                  this.lastSnowPoint.z,
                  hit.x,
                  hit.z,
                  tool.dragRadius,
                  tool.pressure,
                  tool.dragToolId,
                  STAMP_BLEND.MAX,
                  tool.stepRatio
                );
              } else {
                this.snowEngine.queueStamp(
                  hit.x,
                  hit.z,
                  tool.dragRadius,
                  tool.pressure,
                  tool.dragToolId,
                  STAMP_BLEND.MAX
                );
              }
              this.lastSnowPoint = { x: hit.x, z: hit.z };
            } else {
              this.lastSnowPoint = null;
            }
          }
        } else if (tool.mode === 'sculpture') {
          this.lastSnowPoint = hit && hit.inSnow ? { x: hit.x, z: hit.z } : null;
        }
      }

      if (this.isDrawing && totalDist > 0 && latestHit) {
        this.audio.onStrokeMove(tool.id, totalDist / dt, latestHit.depthFactor);
      }
      this.lastMoveTime = now;

      this.toolCursor.setState({
        x: latestClientX,
        y: latestClientY,
        visible: true,
        isPressed: this.isDrawing,
        depthFactor: latestHit ? latestHit.depthFactor : 0.85,
      });
    };

    this._onPointerUp = (e) => {
      if (this.catPointerId !== null) {
        if (e.pointerId !== this.catPointerId) return;
        this._clearCatHoldTimer();
        if (typeof canvas.hasPointerCapture === 'function' && canvas.hasPointerCapture(e.pointerId)) {
          try {
            canvas.releasePointerCapture(e.pointerId);
          } catch {
            // Ignore release errors
          }
        }

        if (this.catIsDragging) {
          this.cat.endScruffDrag((depthFactor) => {
            this.audio.playSnowThump('catPaw', depthFactor);
          });
        } else {
          // Short click/tap: joyful face + upturned smile + sakura-pink pixel hearts!
          this.cat.triggerPet();
          this.audio.playCatPurr();
        }

        this.catPointerId = null;
        this.catPressStart = null;
        this.catIsDragging = false;
        canvas.style.cursor = 'default';
        return;
      }

      if (this.activePointerId !== null && e.pointerId !== this.activePointerId) return;

      this._clearLongPressTimer();

      if (typeof canvas.hasPointerCapture === 'function' && canvas.hasPointerCapture(e.pointerId)) {
        try {
          canvas.releasePointerCapture(e.pointerId);
        } catch {
          // Ignore release errors
        }
      }

      const tool = this.activeTool;

      // Trigger hinged snow-clip clamping animation -> molded packed-snow Pigeon/Dino
      if (this.isDrawing && tool.mode === 'sculpture') {
        const hit = this.snowEngine.screenToSnow(e.clientX, e.clientY, this.width, this.height);
        if (hit && hit.inSnow) {
          this._discardUndo();
          const hitX = hit.x;
          const hitZ = hit.z;
          const imprintRadius = tool.baseImprintRadius;
          const toolId = tool.id;
          this.sculptures.placeSculpture(tool.sculptureType, hitX, hitZ, () => {
            this.snowEngine.queueStamp(
              hitX,
              hitZ,
              imprintRadius,
              0.92,
              STAMP_TOOLS.SCULPTURE_BASE,
              STAMP_BLEND.SCREEN
            );
            this.audio.onStrokeStart(toolId, hit);
          });
          this.toolCursor.triggerTapAnimation();
        }
      }

      this.isDrawing = false;
      this.activePointerId = null;
      this.lastSnowPoint = null;
      this.pawStartClient = null;
      this.pawStartSnow = null;
      this.pawIsDragging = false;
      this.audio.onStrokeEnd(tool.id);

      const keepVisible = e.pointerType === 'mouse';
      this.toolCursor.setState({
        x: e.clientX,
        y: e.clientY,
        visible: keepVisible,
        isPressed: false,
      });
    };

    this._onPointerLeave = (e) => {
      if (this.isDrawing || this.catPointerId !== null) return;
      if (e.pointerType === 'mouse') {
        canvas.style.cursor = 'default';
        this.toolCursor.setState({ visible: false, isPressed: false });
      }
    };

    this._onContextMenu = (e) => {
      e.preventDefault();
    };

    this._onTouchMove = (e) => {
      e.preventDefault();
    };

    window.addEventListener('pointerdown', this._onFirstGesture, true);
    window.addEventListener('keydown', this._onFirstGesture, true);
    window.addEventListener('resize', this._onResize);
    window.addEventListener('orientationchange', this._onOrientationChange);
    if (window.screen && window.screen.orientation && typeof window.screen.orientation.addEventListener === 'function') {
      window.screen.orientation.addEventListener('change', this._onOrientationChange);
    }
    if (window.visualViewport && typeof window.visualViewport.addEventListener === 'function') {
      window.visualViewport.addEventListener('resize', this._onResize);
    }
    canvas.addEventListener('pointerdown', this._onPointerDown, { passive: false });
    canvas.addEventListener('pointermove', this._onPointerMove, { passive: false });
    canvas.addEventListener('pointerup', this._onPointerUp);
    canvas.addEventListener('pointercancel', this._onPointerUp);
    canvas.addEventListener('pointerleave', this._onPointerLeave);
    canvas.addEventListener('contextmenu', this._onContextMenu);
    canvas.addEventListener('touchmove', this._onTouchMove, { passive: false });
    canvas.addEventListener('wheel', this._onWheel, { passive: false });
  }

  _startLoop() {
    let lastTime = performance.now();
    const tick = (now) => {
      this.rafId = requestAnimationFrame(tick);
      const dt = Math.min((now - lastTime) * 0.001, 0.05);
      lastTime = now;
      const elapsed = this.clock.getElapsedTime();

      // Smooth responsive camera & proportional cursor zoom
      if (Math.abs(this.zoomCurrent - this.zoomTarget) > 0.0005) {
        const lerpFactor = 1 - Math.exp(-22 * dt);
        this.zoomCurrent += (this.zoomTarget - this.zoomCurrent) * lerpFactor;
        if (Math.abs(this.zoomCurrent - this.zoomTarget) <= 0.0005) {
          this.zoomCurrent = this.zoomTarget;
        }
        this.snowEngine.setZoom(this.zoomCurrent);
        this.backdrop.setZoom(this.zoomCurrent, this.snowEngine.getHorizonEnd());
        this.toolCursor.setZoom(this.zoomCurrent);
      }

      // Near-instant soft fade between day & night (~0.28s)
      if (Math.abs(this.nightProgress - this.nightTarget) > 0.0005) {
        const step = dt / 0.28;
        if (this.nightTarget > this.nightProgress) {
          this.nightProgress = Math.min(1, this.nightProgress + step);
        } else {
          this.nightProgress = Math.max(0, this.nightProgress - step);
        }
        const eased = this.nightProgress * this.nightProgress * (3 - 2 * this.nightProgress);
        this.snowEngine.setNight(eased);
        this.backdrop.setNight(eased);
        this.sculptures.setNight(eased);
        this.cat.setNight(eased);
        this.fishManager.setNight(eased);
        this.toolCursor.setNight(eased);
      }

      this.backdrop.update(elapsed);
      this.sculptures.update(dt);
      this.fishManager.update(dt, this.sculptures.sculptures, this.cat.root.position);
      this.cat.update(dt, this.fishManager, {
        onBite: () => this.audio.playCatEatBite(),
        onMealFinished: () => this.audio.playCatHappyMeow(),
      });
      this.snowEngine.update(elapsed);
      this.toolCursor.update(dt);
      this.snowEngine.render();
      this.toolCursor.render();
    };
    this.rafId = requestAnimationFrame(tick);
  }

  dispose() {
    this._clearLongPressTimer();
    this._clearCatHoldTimer();
    for (const tid of this._resizeSyncTimers) {
      clearTimeout(tid);
    }
    this._resizeSyncTimers.length = 0;
    if (this.isRecording) {
      this._stopRecording();
    }
    this._cleanupRecordingStream();
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
    }
    const canvas = this.renderer.domElement;
    window.removeEventListener('pointerdown', this._onFirstGesture, true);
    window.removeEventListener('keydown', this._onFirstGesture, true);
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('orientationchange', this._onOrientationChange);
    if (window.screen && window.screen.orientation && typeof window.screen.orientation.removeEventListener === 'function') {
      window.screen.orientation.removeEventListener('change', this._onOrientationChange);
    }
    if (window.visualViewport && typeof window.visualViewport.removeEventListener === 'function') {
      window.visualViewport.removeEventListener('resize', this._onResize);
    }
    canvas.removeEventListener('pointerdown', this._onPointerDown);
    canvas.removeEventListener('pointermove', this._onPointerMove);
    canvas.removeEventListener('pointerup', this._onPointerUp);
    canvas.removeEventListener('pointercancel', this._onPointerUp);
    canvas.removeEventListener('pointerleave', this._onPointerLeave);
    canvas.removeEventListener('contextmenu', this._onContextMenu);
    canvas.removeEventListener('touchmove', this._onTouchMove);
    canvas.removeEventListener('wheel', this._onWheel);

    this.ui.dispose();
    this.audio.dispose();
    this.fishManager.dispose();
    this.cat.dispose();
    this.sculptures.dispose();
    this.backdrop.dispose();
    this.toolCursor.dispose();
    this.snowEngine.dispose();
    this.renderer.dispose();
  }
}

const appRoot = document.getElementById('app');
if (appRoot) {
  window.__snowfieldApp = new SnowfieldApp(appRoot);
}
