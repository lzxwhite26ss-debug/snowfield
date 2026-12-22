import './style.css';
import * as THREE from 'three';
import { SnowEngine } from './snowEngine.js';
import { ToolCursorRenderer, SnowSculptureManager } from './models3D.js';
import { SnowAudio } from './audio.js';
import { SnowUI } from './ui.js';

const FINGER_TOOL_CONFIG = {
  id: 'finger',
  shaderToolId: 0,
  worldRadius: 0.30, // Projects to ~45px foreground and ~18px far horizon (~1 : 2.55)
  pressure: 1.0,
};

class SnowfieldApp {
  constructor(container) {
    this.container = container;
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

    // Core WebGL renderer on a single 100vw x 100vh canvas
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

    // Core modules
    this.snowEngine = new SnowEngine(this.renderer);
    this.toolCursor = new ToolCursorRenderer(this.renderer);
    this.sculptures = new SnowSculptureManager(this.snowEngine.scene);
    this.audio = new SnowAudio();
    this.ui = new SnowUI({
      onToolChange: (toolId) => this._handleToolChange(toolId),
      onReset: () => this.snowEngine.clearSnow(),
    });

    this.audio.init();
    this.ui.init();

    // Pointer & continuous stroke state
    this.activeTool = FINGER_TOOL_CONFIG;
    this.activePointerId = null;
    this.isDrawing = false;
    this.lastSnowPoint = null;
    this.lastMoveTime = 0;

    // Animation loop state
    this.clock = new THREE.Clock();
    this.rafId = null;

    this._bindEvents();
    this._startLoop();
  }

  _handleToolChange(toolId) {
    if (toolId === 'finger') {
      this.activeTool = FINGER_TOOL_CONFIG;
    }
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
      // Only track primary mouse button or active touch/pen contact
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (this.activePointerId !== null && this.activePointerId !== e.pointerId) return;

      e.preventDefault();
      this.activePointerId = e.pointerId;
      this.isDrawing = true;
      this.lastMoveTime = performance.now();

      if (typeof canvas.setPointerCapture === 'function') {
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch {
          // Ignore synthetic pointer events without an active browser capture target
        }
      }

      const hit = this.snowEngine.screenToSnow(e.clientX, e.clientY, this.width, this.height);
      const depthFactor = hit ? hit.depthFactor : 0.85;

      // Immediate zero-lag hand update
      this.toolCursor.setState({
        x: e.clientX,
        y: e.clientY,
        visible: true,
        isPressed: true,
        depthFactor,
      });

      if (hit && hit.inSnow) {
        this.snowEngine.queueStamp(
          hit.x,
          hit.z,
          this.activeTool.worldRadius,
          this.activeTool.pressure,
          this.activeTool.shaderToolId
        );
        this.lastSnowPoint = { x: hit.x, z: hit.z };
        this.audio.onStrokeStart(this.activeTool.id, hit);
      } else {
        this.lastSnowPoint = null;
      }
    };

    this._onPointerMove = (e) => {
      // Ignore secondary touches while an active stroke pointer is held
      if (this.activePointerId !== null && e.pointerId !== this.activePointerId) return;

      const samples =
        this.isDrawing && typeof e.getCoalescedEvents === 'function'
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

        if (this.isDrawing) {
          if (hit && hit.inSnow) {
            if (this.lastSnowPoint) {
              const segDist = Math.hypot(
                hit.x - this.lastSnowPoint.x,
                hit.z - this.lastSnowPoint.z
              );
              totalDist += segDist;
              this.snowEngine.queueStrokeSegment(
                this.lastSnowPoint.x,
                this.lastSnowPoint.z,
                hit.x,
                hit.z,
                this.activeTool.worldRadius,
                this.activeTool.pressure,
                this.activeTool.shaderToolId
              );
            } else {
              this.snowEngine.queueStamp(
                hit.x,
                hit.z,
                this.activeTool.worldRadius,
                this.activeTool.pressure,
                this.activeTool.shaderToolId
              );
            }
            this.lastSnowPoint = { x: hit.x, z: hit.z };
          } else {
            // Pointer moved above horizon into sky: break segment cleanly until re-entering snow
            this.lastSnowPoint = null;
          }
        }
      }

      if (this.isDrawing && totalDist > 0 && latestHit) {
        this.audio.onStrokeMove(this.activeTool.id, totalDist / dt, latestHit.depthFactor);
      }
      this.lastMoveTime = now;

      // Immediate zero-lag hand update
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

      if (typeof canvas.hasPointerCapture === 'function' && canvas.hasPointerCapture(e.pointerId)) {
        try {
          canvas.releasePointerCapture(e.pointerId);
        } catch {
          // Ignore release errors
        }
      }

      this.isDrawing = false;
      this.activePointerId = null;
      this.lastSnowPoint = null;
      this.audio.onStrokeEnd(this.activeTool.id);

      // Hide 3D hand after touch lifts; keep hovering hand visible for desktop mouse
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

    // Prevent legacy touch scroll/pinch zoom on mobile Safari & Android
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
    const tick = () => {
      this.rafId = requestAnimationFrame(tick);
      const elapsed = this.clock.getElapsedTime();

      this.snowEngine.update(elapsed);
      this.snowEngine.render();
      this.toolCursor.render();
    };
    this.rafId = requestAnimationFrame(tick);
  }

  dispose() {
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
