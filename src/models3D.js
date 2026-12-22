import * as THREE from 'three';

const HAND_FBO_SIZE = 56; // Low-res offscreen render target upscaled with NearestFilter for pixel-art jagged edges

const CURSOR_OVERLAY_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const CURSOR_OVERLAY_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;

  varying vec2 vUv;

  uniform sampler2D uHandTex;
  uniform vec2 uShadowOffset; // (+right, -down in UV -> sample at vUv - uShadowOffset)
  uniform float uShadowAlpha;
  uniform float uBlurRadius;
  uniform float uOpacity;

  float sampleAlpha(vec2 uv) {
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return 0.0;
    return texture2D(uHandTex, uv).a;
  }

  void main() {
    vec4 handCol = texture2D(uHandTex, vUv);

    // Soft 13-tap Gaussian-like blur for bottom-right offset drop shadow
    vec2 sUv = vUv + vec2(-uShadowOffset.x, uShadowOffset.y);
    float r1 = uBlurRadius;
    float r2 = uBlurRadius * 1.9;

    float shadowSum = 0.0;
    shadowSum += sampleAlpha(sUv) * 0.22;

    shadowSum += sampleAlpha(sUv + vec2( r1, 0.0)) * 0.09;
    shadowSum += sampleAlpha(sUv + vec2(-r1, 0.0)) * 0.09;
    shadowSum += sampleAlpha(sUv + vec2(0.0,  r1)) * 0.09;
    shadowSum += sampleAlpha(sUv + vec2(0.0, -r1)) * 0.09;

    shadowSum += sampleAlpha(sUv + vec2( r1 * 0.75,  r1 * 0.75)) * 0.065;
    shadowSum += sampleAlpha(sUv + vec2(-r1 * 0.75,  r1 * 0.75)) * 0.065;
    shadowSum += sampleAlpha(sUv + vec2( r1 * 0.75, -r1 * 0.75)) * 0.065;
    shadowSum += sampleAlpha(sUv + vec2(-r1 * 0.75, -r1 * 0.75)) * 0.065;

    shadowSum += sampleAlpha(sUv + vec2( r2, 0.0)) * 0.04;
    shadowSum += sampleAlpha(sUv + vec2(-r2, 0.0)) * 0.04;
    shadowSum += sampleAlpha(sUv + vec2(0.0,  r2)) * 0.04;
    shadowSum += sampleAlpha(sUv + vec2(0.0, -r2)) * 0.04;

    // Soft winter blue-gray shadow resting on snow
    vec3 shadowColor = vec3(0.46, 0.54, 0.66);
    float sAlpha = clamp(shadowSum, 0.0, 1.0) * uShadowAlpha;

    // Offscreen WebGLRenderTarget stores linear RGB; convert to sRGB for soft pastel winter tones
    vec3 handSrgb = pow(max(handCol.rgb, vec3(0.0)), vec3(1.0 / 2.2));

    // Crisp pixelated hand over soft drop shadow (standard Porter-Duff over)
    float hAlpha = step(0.35, handCol.a);
    vec3 outRgb = mix(shadowColor, handSrgb, hAlpha);
    float outAlpha = max(hAlpha, sAlpha) * uOpacity;

    if (outAlpha < 0.005) discard;
    gl_FragColor = vec4(outRgb, outAlpha);
  }
`;

/**
 * Helper to create a faceted low-poly tapered prism/cylinder segment.
 */
function makeFacetedLimb(topRadius, bottomRadius, length, radialSegments = 6) {
  const geo = new THREE.CylinderGeometry(topRadius, bottomRadius, length, radialSegments, 1);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an original low-poly 3D pointing hand (index finger extended)
 * wearing a cozy retro pale blue-gray knit winter cuff.
 * Oriented so the fingertip points toward the upper-left cursor hotspot.
 */
export function createLowPolyHand() {
  const root = new THREE.Group();

  // Faceted winter-palette materials (warm porcelain hand + muted slate winter sleeve cuff)
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xf2d7c4,
    roughness: 0.78,
    metalness: 0.02,
    flatShading: true,
  });

  const skinShadeMat = new THREE.MeshStandardMaterial({
    color: 0xe6c3ae,
    roughness: 0.82,
    metalness: 0.02,
    flatShading: true,
  });

  const nailMat = new THREE.MeshStandardMaterial({
    color: 0xfbf4ee,
    roughness: 0.45,
    metalness: 0.0,
    flatShading: true,
  });

  const cuffMat = new THREE.MeshStandardMaterial({
    color: 0x869db8,
    roughness: 0.88,
    metalness: 0.02,
    flatShading: true,
  });

  const cuffTrimMat = new THREE.MeshStandardMaterial({
    color: 0xd9e2ee,
    roughness: 0.85,
    metalness: 0.02,
    flatShading: true,
  });

  const handRig = new THREE.Group();

  // --- 1. Palm (sculpted low-poly faceted core) ---
  const palmGeo = new THREE.BoxGeometry(0.92, 0.42, 0.96, 1, 1, 1);
  // Subtle taper toward wrist for organic hand silhouette
  const posAttr = palmGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    if (z > 0) {
      // Narrow slightly at wrist end (+Z)
      posAttr.setX(i, x * 0.84);
      posAttr.setY(i, y * 0.92);
    } else if (y > 0) {
      // Gently bevel upper knuckle ridge
      posAttr.setX(i, x * 0.95);
    }
  }
  palmGeo.computeVertexNormals();
  const palm = new THREE.Mesh(palmGeo, skinMat);
  palm.position.set(0, 0, 0.08);
  handRig.add(palm);

  // Subtle knuckle ridge accent across the front of the palm
  const knuckleGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.90, 6);
  knuckleGeo.rotateZ(Math.PI / 2);
  const knuckleBar = new THREE.Mesh(knuckleGeo, skinMat);
  knuckleBar.position.set(0, 0.03, -0.37);
  handRig.add(knuckleBar);

  // --- 2. Extended Index Finger (pointing straight forward along -Z) ---
  const indexGroup = new THREE.Group();
  indexGroup.position.set(-0.31, 0.02, -0.40);
  indexGroup.rotation.x = -0.14; // Gently angled down toward snow surface

  const idxProx = new THREE.Mesh(makeFacetedLimb(0.125, 0.145, 0.46, 6), skinMat);
  idxProx.rotation.x = Math.PI / 2;
  idxProx.position.set(0, 0, -0.22);
  indexGroup.add(idxProx);

  const idxMid = new THREE.Mesh(makeFacetedLimb(0.11, 0.125, 0.36, 6), skinMat);
  idxMid.rotation.x = Math.PI / 2;
  idxMid.position.set(0, -0.015, -0.60);
  idxMid.rotation.x = Math.PI / 2 + 0.08;
  indexGroup.add(idxMid);

  const idxDist = new THREE.Mesh(makeFacetedLimb(0.082, 0.108, 0.30, 6), skinMat);
  idxDist.position.set(0, -0.045, -0.90);
  idxDist.rotation.x = Math.PI / 2 + 0.14;
  indexGroup.add(idxDist);

  // Rounded faceted fingertip cap
  const tipCap = new THREE.Mesh(new THREE.IcosahedronGeometry(0.084, 0), skinMat);
  tipCap.position.set(0, -0.068, -1.05);
  indexGroup.add(tipCap);

  // Crisp tiny fingernail facet on upper tip
  const nail = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.03, 0.13), nailMat);
  nail.position.set(0, 0.025, -0.95);
  nail.rotation.x = 0.18;
  indexGroup.add(nail);

  handRig.add(indexGroup);

  // --- 3. Curled Middle, Ring & Pinky Fingers ---
  const curledSpecs = [
    { x: -0.07, scale: 1.0, zOff: -0.40, curl: 1.42 },
    { x: 0.16, scale: 0.92, zOff: -0.37, curl: 1.52 },
    { x: 0.37, scale: 0.78, zOff: -0.31, curl: 1.60 },
  ];

  for (const f of curledSpecs) {
    const fGroup = new THREE.Group();
    fGroup.position.set(f.x, -0.01, f.zOff);

    // Base segment curving forward & down
    const seg1 = new THREE.Mesh(
      makeFacetedLimb(0.11 * f.scale, 0.128 * f.scale, 0.36 * f.scale, 6),
      skinMat
    );
    seg1.position.set(0, -0.10 * f.scale, -0.14 * f.scale);
    seg1.rotation.x = f.curl * 0.65;
    fGroup.add(seg1);

    // Tucked lower segment curling back under palm
    const seg2 = new THREE.Mesh(
      makeFacetedLimb(0.095 * f.scale, 0.11 * f.scale, 0.34 * f.scale, 6),
      skinShadeMat
    );
    seg2.position.set(0, -0.27 * f.scale, -0.10 * f.scale);
    seg2.rotation.x = f.curl * 1.38;
    fGroup.add(seg2);

    handRig.add(fGroup);
  }

  // --- 4. Thumb (resting naturally along the inner side) ---
  const thumbGroup = new THREE.Group();
  thumbGroup.position.set(-0.46, -0.07, 0.14);
  thumbGroup.rotation.set(0.32, 0.42, -0.38);

  const thumbBase = new THREE.Mesh(makeFacetedLimb(0.135, 0.165, 0.42, 6), skinMat);
  thumbBase.rotation.x = Math.PI / 2;
  thumbBase.position.set(0, 0, -0.18);
  thumbGroup.add(thumbBase);

  const thumbTip = new THREE.Mesh(makeFacetedLimb(0.105, 0.132, 0.34, 6), skinShadeMat);
  thumbTip.rotation.set(Math.PI / 2 + 0.35, -0.25, 0);
  thumbTip.position.set(0.06, -0.07, -0.48);
  thumbGroup.add(thumbTip);

  handRig.add(thumbGroup);

  // --- 5. Wrist & Retro Knit Winter Cuff ---
  const wrist = new THREE.Mesh(makeFacetedLimb(0.35, 0.38, 0.30, 7), skinShadeMat);
  wrist.rotation.x = Math.PI / 2;
  wrist.scale.set(1.08, 1.0, 0.68);
  wrist.position.set(0, -0.02, 0.64);
  handRig.add(wrist);

  const cuffTrim = new THREE.Mesh(makeFacetedLimb(0.45, 0.46, 0.16, 8), cuffTrimMat);
  cuffTrim.rotation.x = Math.PI / 2;
  cuffTrim.scale.set(1.12, 1.0, 0.78);
  cuffTrim.position.set(0, -0.02, 0.78);
  handRig.add(cuffTrim);

  const cuffSleeve = new THREE.Mesh(makeFacetedLimb(0.47, 0.52, 0.56, 8), cuffMat);
  cuffSleeve.rotation.x = Math.PI / 2;
  cuffSleeve.scale.set(1.12, 1.0, 0.80);
  cuffSleeve.position.set(0, -0.02, 1.12);
  handRig.add(cuffSleeve);

  // Orient the hand in a classic isometric-3/4 winter-toy pose pointing toward upper-left
  handRig.rotation.set(0.58, 0.62, 0.34);
  handRig.position.set(0.32, -0.18, 0.0);

  root.add(handRig);
  root.userData.handRig = handRig;

  return root;
}

/**
 * Renders the low-poly 3D cursor tool into a low-resolution offscreen FBO (56x56)
 * and composites it onto the main viewport with NearestFilter pixelation and a
 * soft bottom-right offset drop shadow. Immediate zero-lag cursor tracking.
 */
export class ToolCursorRenderer {
  constructor(renderer) {
    this.renderer = renderer;

    // Low-resolution offscreen target for authentic pixelated jagged edges
    this.cursorRT = new THREE.WebGLRenderTarget(HAND_FBO_SIZE, HAND_FBO_SIZE, {
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthBuffer: true,
      stencilBuffer: false,
    });

    // Dedicated mini 3D scene for the tool model
    this.toolScene = new THREE.Scene();
    this.toolCamera = new THREE.OrthographicCamera(-1.85, 1.85, 1.85, -1.85, 0.1, 20);
    this.toolCamera.position.set(0, 0.15, 6.0);
    this.toolCamera.lookAt(0, -0.1, 0);

    // Soft winter morning studio lighting matching the snowfield sun (upper-left)
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0x90a8c8, 1.35);
    this.toolScene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffaf4, 1.35);
    keyLight.position.set(-3.2, 4.2, 3.6);
    this.toolScene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xc2d4ec, 0.55);
    rimLight.position.set(3.0, -1.5, 2.0);
    this.toolScene.add(rimLight);

    // Original low-poly pointing hand model
    this.handModel = createLowPolyHand();
    this.toolScene.add(this.handModel);

    // Screen-space orthographic overlay scene composited over the snowfield
    this.overlayScene = new THREE.Scene();
    this.overlayCamera = new THREE.OrthographicCamera(
      0,
      window.innerWidth,
      window.innerHeight,
      0,
      -10,
      10
    );

    const quadGeo = new THREE.PlaneGeometry(1, 1);
    this.overlayMaterial = new THREE.ShaderMaterial({
      vertexShader: CURSOR_OVERLAY_VERTEX_SHADER,
      fragmentShader: CURSOR_OVERLAY_FRAGMENT_SHADER,
      uniforms: {
        uHandTex: { value: this.cursorRT.texture },
        uShadowOffset: { value: new THREE.Vector2(0.068, 0.082) },
        uShadowAlpha: { value: 0.27 },
        uBlurRadius: { value: 0.024 },
        uOpacity: { value: 0.0 },
      },
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });

    this.overlayQuad = new THREE.Mesh(quadGeo, this.overlayMaterial);
    this.overlayScene.add(this.overlayQuad);

    // Immediate cursor state (no inertia / no lag)
    this.viewportWidth = window.innerWidth;
    this.viewportHeight = window.innerHeight;
    this.pointerX = window.innerWidth * 0.5;
    this.pointerY = window.innerHeight * 0.55;
    this.visible = false;
    this.isPressed = false;
    this.depthFactor = 0.3; // 0 near bottom, 1 near horizon
    this._needsToolRender = true;
    this._lastPoseKey = '';

    this._updateQuadTransform();
  }

  /**
   * Immediately updates cursor position and interaction state with zero lag.
   */
  setState({ x, y, visible, isPressed, depthFactor }) {
    if (typeof x === 'number') this.pointerX = x;
    if (typeof y === 'number') this.pointerY = y;
    if (typeof visible === 'boolean') this.visible = visible;
    if (typeof isPressed === 'boolean') this.isPressed = isPressed;
    if (typeof depthFactor === 'number') this.depthFactor = depthFactor;

    this._updatePose();
    this._updateQuadTransform();
  }

  _updatePose() {
    const normX = THREE.MathUtils.clamp((this.pointerX / Math.max(this.viewportWidth, 1)) * 2 - 1, -1, 1);
    const rig = this.handModel.userData.handRig;

    // Instant tactile dip into snow when pressed + subtle horizontal perspective angle
    const pressPitch = this.isPressed ? 0.14 : 0.0;
    const pressDipY = this.isPressed ? -0.10 : 0.0;
    const yawOffset = normX * 0.12;

    rig.rotation.set(0.58 + pressPitch, 0.62 + yawOffset, 0.34 - (this.isPressed ? 0.06 : 0.0));
    rig.position.set(0.32, -0.18 + pressDipY, 0.0);

    // Shadow tightens & slightly deepens when fingertip presses onto snow surface
    if (this.isPressed) {
      this.overlayMaterial.uniforms.uShadowOffset.value.set(0.048, 0.058);
      this.overlayMaterial.uniforms.uShadowAlpha.value = 0.36;
      this.overlayMaterial.uniforms.uBlurRadius.value = 0.022;
    } else {
      this.overlayMaterial.uniforms.uShadowOffset.value.set(0.088, 0.104);
      this.overlayMaterial.uniforms.uShadowAlpha.value = 0.30;
      this.overlayMaterial.uniforms.uBlurRadius.value = 0.032;
    }

    this.overlayMaterial.uniforms.uOpacity.value = this.visible ? 1.0 : 0.0;

    // Quantize pose check slightly to avoid redundant FBO re-renders when completely stationary
    const poseKey = `${this.isPressed ? 1 : 0}_${Math.round(normX * 24)}`;
    if (poseKey !== this._lastPoseKey) {
      this._lastPoseKey = poseKey;
      this._needsToolRender = true;
    }
  }

  _updateQuadTransform() {
    // Subtle perspective scale matching the snowfield depth
    const baseSize = 140;
    const depthScale = THREE.MathUtils.lerp(1.04, 0.72, this.depthFactor);
    const quadSize = Math.round(baseSize * depthScale);

    // Align the index fingertip directly with the pointer hotspot (2px offset
    // so the default OS arrow tip remains unobstructed and aligned with the groove)
    const tipAnchorOffsetX = quadSize * 0.23 + 2;
    const tipAnchorOffsetY = quadSize * 0.06 + 2;

    const screenX = this.pointerX + tipAnchorOffsetX;
    // Overlay orthographic camera has y=0 at bottom, y=height at top
    const screenY = this.viewportHeight - (this.pointerY + tipAnchorOffsetY);

    this.overlayQuad.scale.set(quadSize, quadSize, 1);
    this.overlayQuad.position.set(screenX, screenY, 0);
  }

  resize(width, height) {
    this.viewportWidth = width;
    this.viewportHeight = height;
    this.overlayCamera.right = width;
    this.overlayCamera.top = height;
    this.overlayCamera.updateProjectionMatrix();
    this._updateQuadTransform();
  }

  render() {
    if (!this.visible) return;

    const prevTarget = this.renderer.getRenderTarget();
    const prevAutoClear = this.renderer.autoClear;
    const prevClearColor = new THREE.Color();
    this.renderer.getClearColor(prevClearColor);
    const prevClearAlpha = this.renderer.getClearAlpha();

    // 1. Render low-poly 3D hand into 56x56 offscreen FBO (only when pose changes)
    if (this._needsToolRender) {
      this.renderer.setRenderTarget(this.cursorRT);
      this.renderer.setClearColor(0x000000, 0);
      this.renderer.autoClear = true;
      this.renderer.render(this.toolScene, this.toolCamera);
      this._needsToolRender = false;
    }

    // 2. Composite upscaled pixelated hand + soft bottom-right shadow over main canvas
    this.renderer.setRenderTarget(prevTarget);
    this.renderer.setClearColor(prevClearColor, prevClearAlpha);
    this.renderer.autoClear = false;
    this.renderer.clearDepth();
    this.renderer.render(this.overlayScene, this.overlayCamera);

    this.renderer.autoClear = prevAutoClear;
  }

  dispose() {
    this.cursorRT.dispose();
    this.overlayQuad.geometry.dispose();
    this.overlayMaterial.dispose();
    this.handModel.traverse((obj) => {
      if (obj.isMesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else if (obj.material) {
          obj.material.dispose();
        }
      }
    });
  }
}

/**
 * Reserved registry for Phase 2+ low-poly 3D snow sculptures placed on the snowfield
 * (e.g., snowmen, snow bunnies, miniature winter pines).
 */
export class SnowSculptureManager {
  constructor(scene) {
    this.scene = scene;
    this.sculptures = [];
  }

  addSculpture(mesh, worldX, worldZ) {
    mesh.position.set(worldX, 0, worldZ);
    this.scene.add(mesh);
    this.sculptures.push(mesh);
    return mesh;
  }

  clear() {
    for (const mesh of this.sculptures) {
      this.scene.remove(mesh);
    }
    this.sculptures.length = 0;
  }

  dispose() {
    this.clear();
  }
}
