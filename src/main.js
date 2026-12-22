import './style.css';
import * as THREE from 'three';
import { SnowEngine, STAMP_TOOLS, STAMP_BLEND } from './snowEngine.js';
import { ToolCursorRenderer, SnowSculptureManager } from './models3D.js';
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
    this.toolCursor = new ToolCursorRenderer(this.renderer);
    this.sculptures = new SnowSculptureManager(this.snowEngine.scene);
    this.audio = new SnowAudio();
    this.ui = new SnowUI({
      onToolChange: (toolId) => this._handleToolChange(toolId),
      onReset: () => {
        this.snowEngine.clearSnow();
        this.sculptures.clear();
      },
    });

    this.audio.init();
    this.ui.init(this.container);

    // Active tool & pointer interaction state
    this.activeTool = TOOL_CONFIGS.finger;
    this.activePointerId = null;
    this.isDrawing = false;
    this.lastSnowPoint = null;
    this.lastMoveTime = 0;

    // Paw tap-vs-drag & single long-press deepen state
    this.pawStartClient = null;
    this.pawStartSnow = null;
    this.pawIsDragging = false;
    this.longPressTimer = null;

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

  _handleToolChange(toolId) {
    const cfg = TOOL_CONFIGS[toolId];
    if (!cfg) return;
    this._clearLongPressTimer();
    this.activeTool = cfg;
    this.toolCursor.setTool(toolId);
    this.audio.playToolSelect(toolId);
  }

  _bindEvents() {
    const canvas = this.renderer.domElement;

    this._onResize = () => {
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

      this.renderer.setPixelRatio(this.pixelRatio);
      this.renderer.setSize(this.width, this.height);
      this.snowEngine.resize(this.width, this.height, this.pixelRatio);
      this.toolCursor.resize(this.width, this.height);
    };

    this._onPointerDown = (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (this.activePointerId !== null && this.activePointerId !== e.pointerId) return;

      e.preventDefault();
      this._clearLongPressTimer();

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
        // Bas-relief pigeon stamp: instant crisp concave impression on tap
        this.snowEngine.queueStamp(
          hit.x,
          hit.z,
          tool.worldRadius,
          tool.pressure,
          tool.shaderToolId,
          STAMP_BLEND.SCREEN
        );
        this.toolCursor.triggerTapAnimation();
        this.audio.onStrokeStart(tool.id, hit);
        this.lastSnowPoint = null;
      } else if (tool.mode === 'sculpture') {
        // Sculpture follows cursor while held and drops cleanly on tap/release
        this.lastSnowPoint = { x: hit.x, z: hit.z };
      }
    };

    this._onPointerMove = (e) => {
      if (this.activePointerId !== null && e.pointerId !== this.activePointerId) return;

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
      if (this.isDrawing) return;
      if (e.pointerType === 'mouse') {
        this.toolCursor.setState({ visible: false, isPressed: false });
      }
    };

    this._onContextMenu = (e) => {
      e.preventDefault();
    };

    this._onTouchMove = (e) => {
      e.preventDefault();
    };

    window.addEventListener('resize', this._onResize);
    canvas.addEventListener('pointerdown', this._onPointerDown, { passive: false });
    canvas.addEventListener('pointermove', this._onPointerMove, { passive: false });
    canvas.addEventListener('pointerup', this._onPointerUp);
    canvas.addEventListener('pointercancel', this._onPointerUp);
    canvas.addEventListener('pointerleave', this._onPointerLeave);
    canvas.addEventListener('contextmenu', this._onContextMenu);
    canvas.addEventListener('touchmove', this._onTouchMove, { passive: false });
  }

  _startLoop() {
    let lastTime = performance.now();
    const tick = (now) => {
      this.rafId = requestAnimationFrame(tick);
      const dt = Math.min((now - lastTime) * 0.001, 0.05);
      lastTime = now;
      const elapsed = this.clock.getElapsedTime();

      this.sculptures.update(dt);
      this.snowEngine.update(elapsed);
      this.toolCursor.update(dt);
      this.snowEngine.render();
      this.toolCursor.render();
    };
    this.rafId = requestAnimationFrame(tick);
  }

  dispose() {
    this._clearLongPressTimer();
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
    }
    const canvas = this.renderer.domElement;
    window.removeEventListener('resize', this._onResize);
    canvas.removeEventListener('pointerdown', this._onPointerDown);
    canvas.removeEventListener('pointermove', this._onPointerMove);
    canvas.removeEventListener('pointerup', this._onPointerUp);
    canvas.removeEventListener('pointercancel', this._onPointerUp);
    canvas.removeEventListener('pointerleave', this._onPointerLeave);
    canvas.removeEventListener('contextmenu', this._onContextMenu);
    canvas.removeEventListener('touchmove', this._onTouchMove);

    this.ui.dispose();
    this.audio.dispose();
    this.sculptures.dispose();
    this.toolCursor.dispose();
    this.snowEngine.dispose();
    this.renderer.dispose();
  }
}

const appRoot = document.getElementById('app');
if (appRoot) {
  window.__snowfieldApp = new SnowfieldApp(appRoot);
}
