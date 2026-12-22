import * as THREE from 'three';

const FBO_SIZE = 2048;
const MAX_STAMPS_PER_BATCH = 512;

// World-space interactive snowfield bounds (calibrated for 15%-20% sky and ~1/2.5 far-to-near scale)
export const SNOW_BOUNDS = {
  width: 56.0,
  zMin: -34.0,
  zMax: -7.2,
  get depth() {
    return this.zMax - this.zMin;
  },
  get xMin() {
    return -this.width * 0.5;
  },
  get xMax() {
    return this.width * 0.5;
  },
};

// Camera calibration:
// - Position (0, 10, 0), pitch 30deg down, FOV 40deg
// - Far horizon (z = -33.2) sits at ~17.7% from top of viewport
// - Perspective scale ratio from near bottom (z = -8.4) to far snow (z = -31.8) is ~1 : 2.55
const CAMERA_CONFIG = {
  fov: 40,
  height: 10.0,
  pitchDeg: 30,
};

const SKY_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.9999, 1.0);
  }
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
  varying vec2 vUv;
  uniform vec2 uResolution;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  void main() {
    // Upper ~18% of screen is misty pale blue-gray sky fading softly into horizon haze
    float skyT = smoothstep(0.76, 1.0, vUv.y);
    float upperMist = smoothstep(0.84, 1.0, vUv.y);

    vec3 horizonColor = vec3(0.863, 0.894, 0.933); // #DCE4EE
    vec3 midSkyColor  = vec3(0.792, 0.839, 0.898); // #CAD6E5
    vec3 zenithColor  = vec3(0.725, 0.784, 0.859); // #B9C8DB

    vec3 col = mix(horizonColor, midSkyColor, skyT);
    col = mix(col, zenithColor, upperMist * 0.85);

    // Subtle soft atmospheric cloud veil near the upper sky
    float veil = sin(vUv.x * 5.2 + 0.7) * 0.5 + 0.5;
    float veilMask = smoothstep(0.80, 0.96, vUv.y) * (1.0 - smoothstep(0.95, 1.0, vUv.y));
    col += vec3(0.014, 0.016, 0.020) * veil * veilMask;

    // Gentle retro pixel-grain dither to eliminate gradient banding
    vec2 pixelCoord = floor(gl_FragCoord.xy * 0.5);
    float dither = (hash12(pixelCoord) - 0.5) * 0.012;
    col += dither;

    gl_FragColor = vec4(col, 1.0);
  }
`;

const STAMP_VERTEX_SHADER = /* glsl */ `
  attribute vec4 aStampData; // xy = worldXZ, z = radius, w = pressure
  attribute vec4 aStampMeta; // x = toolId, y = angle, z = seed, w = extra

  uniform vec2 uFieldOrigin; // (xMin, zMin)
  uniform vec2 uFieldSize;   // (width, depth)

  varying vec2 vWorldPos;
  varying vec2 vCenter;
  varying float vRadius;
  varying float vPressure;
  varying vec4 vMeta;

  void main() {
    vec2 center = aStampData.xy;
    float radius = aStampData.z;
    // Pad quad generously to accommodate outer snow rim & scattered crumbs
    float quadHalf = radius * 2.25;

    vec2 worldPos = center + position.xy * (quadHalf * 2.0);
    vec2 uv = (worldPos - uFieldOrigin) / uFieldSize;
    vec2 clipPos = uv * 2.0 - 1.0;

    vWorldPos = worldPos;
    vCenter = center;
    vRadius = radius;
    vPressure = aStampData.w;
    vMeta = aStampMeta;

    gl_Position = vec4(clipPos, 0.0, 1.0);
  }
`;

const STAMP_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  varying vec2 vWorldPos;
  varying vec2 vCenter;
  varying float vRadius;
  varying float vPressure;
  varying vec4 vMeta;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  void main() {
    // World-locked micro pixel grid for crisp, stair-stepped jagged snow edges
    const float PIXEL_CELL = 0.068;
    vec2 cellId = floor(vWorldPos / PIXEL_CELL);
    vec2 snappedWorld = (cellId + 0.5) * PIXEL_CELL;

    // Slight blend of snapped coordinates with continuous radial feel so curves stay organic yet pixelated
    vec2 delta = snappedWorld - vCenter;
    float dist = length(delta) / max(vRadius, 0.001);

    if (dist > 2.2) {
      discard;
    }

    float cellNoise = hash21(cellId);
    float coarseCellNoise = hash21(floor(vWorldPos / (PIXEL_CELL * 1.6)) + 19.7);

    // Jagged pixel edge perturbation anchored in world space (zero swimming)
    float edgeJitter = (cellNoise - 0.5) * 0.26 + (coarseCellNoise - 0.5) * 0.14;
    float jaggedDist = dist + edgeJitter;

    // R channel: carved groove depth (bright cupped floor + crisp pixel-stepped walls)
    float wallMask = smoothstep(1.04, 0.52, jaggedDist);
    float cupProfile = 0.72 + 0.28 * clamp(1.0 - jaggedDist * jaggedDist * 0.85, 0.0, 1.0);
    float depth = clamp(wallMask * cupProfile * vPressure, 0.0, 1.0);

    // G channel: outer raised rim of displaced snow
    float rimInner = smoothstep(0.76, 1.08, jaggedDist);
    float rimOuter = 1.0 - smoothstep(1.12, 1.78, jaggedDist);
    float rimNoise = 0.58 + 0.42 * hash21(cellId + vec2(31.4, 17.8));
    float rim = clamp(rimInner * rimOuter * rimNoise * 0.92 * vPressure, 0.0, 1.0);

    // B channel: fine pushed-aside snow crumbs/granules scattered along the outer border
    float crumbBand = smoothstep(0.88, 1.15, dist) * (1.0 - smoothstep(1.30, 2.02, dist));
    float crumbSpark = step(0.56, hash21(cellId + vec2(73.1, 11.9)));
    float crumbVar = 0.5 + 0.5 * hash21(cellId + vec2(9.2, 53.6));
    float clumps = clamp(crumbBand * crumbSpark * crumbVar * vPressure, 0.0, 1.0);

    gl_FragColor = vec4(depth, rim, clumps, 1.0);
  }
`;

const SNOW_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec2 vSnowUv;

  uniform vec2 uFieldOrigin;
  uniform vec2 uFieldSize;

  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPosition.xyz;
    vSnowUv = (worldPosition.xz - uFieldOrigin) / uFieldSize;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const SNOW_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  varying vec3 vWorldPos;
  varying vec2 vSnowUv;

  uniform sampler2D uHeightMap;
  uniform vec2 uFieldSize;
  uniform float uTime;

  float hash21(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  float valueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float sampleEffectiveHeight(vec2 uv) {
    vec2 clampedUv = clamp(uv, 0.001, 0.999);
    vec4 s = texture2D(uHeightMap, clampedUv);
    float depth = s.r;
    float rim = s.g;
    float clumps = s.b;
    // Grooves cut cleanly through previously raised snow rims
    float effectiveRim = rim * (1.0 - smoothstep(0.08, 0.36, depth));
    float effectiveClumps = clumps * (1.0 - smoothstep(0.06, 0.28, depth));
    return effectiveRim * 0.28 + effectiveClumps * 0.10 - depth * 1.05;
  }

  void main() {
    // Check if inside the interactive FBO bounds
    float inBounds =
      step(0.0, vSnowUv.x) * step(vSnowUv.x, 1.0) *
      step(0.0, vSnowUv.y) * step(vSnowUv.y, 1.0);

    vec2 uv = clamp(vSnowUv, 0.001, 0.999);
    vec4 hSample = texture2D(uHeightMap, uv) * inBounds;
    float depth = hSample.r;
    float rawRim = hSample.g;
    float rawClumps = hSample.b;

    float effectiveRim = rawRim * (1.0 - smoothstep(0.08, 0.36, depth));
    float effectiveClumps = rawClumps * (1.0 - smoothstep(0.06, 0.28, depth));

    // Distance factor: 0 near bottom (foreground), 1 near horizon (background)
    float distFactor = clamp((-vWorldPos.z - 8.2) / 25.5, 0.0, 1.0);

    // Multi-scale finite differences in isotropic world space for crisp pixel-stepped + smooth normals
    float epsFine = 0.052;
    float epsWide = 0.125;

    vec2 stepFineX = vec2(epsFine / uFieldSize.x, 0.0);
    vec2 stepFineZ = vec2(0.0, epsFine / uFieldSize.y);
    vec2 stepWideX = vec2(epsWide / uFieldSize.x, 0.0);
    vec2 stepWideZ = vec2(0.0, epsWide / uFieldSize.y);

    float hL1 = sampleEffectiveHeight(uv - stepFineX);
    float hR1 = sampleEffectiveHeight(uv + stepFineX);
    float hD1 = sampleEffectiveHeight(uv - stepFineZ);
    float hU1 = sampleEffectiveHeight(uv + stepFineZ);

    float hL2 = sampleEffectiveHeight(uv - stepWideX);
    float hR2 = sampleEffectiveHeight(uv + stepWideX);
    float hD2 = sampleEffectiveHeight(uv - stepWideZ);
    float hU2 = sampleEffectiveHeight(uv + stepWideZ);

    float dhdx = ((hR1 - hL1) / (2.0 * epsFine)) * 0.62 + ((hR2 - hL2) / (2.0 * epsWide)) * 0.38;
    float dhdz = ((hU1 - hD1) / (2.0 * epsFine)) * 0.62 + ((hU2 - hD2) / (2.0 * epsWide)) * 0.38;

    dhdx *= inBounds;
    dhdz *= inBounds;

    // Amplify groove normal contrast slightly so shallow & distant marks read clearly
    float normalStrength = mix(0.46, 0.56, distFactor);
    vec3 N = normalize(vec3(-dhdx * normalStrength, 1.0, -dhdz * normalStrength));

    // Soft winter morning directional light from upper-left (matches bottom-right hand shadow)
    vec3 L = normalize(vec3(-0.62, 0.68, -0.38));
    float ndotl = dot(N, L);
    float flatNdotL = L.y;
    float lightDelta = ndotl - flatNdotL;

    // Base winter morning snowfield palette (~#E6EAF1, low saturation)
    vec3 snowNear = vec3(0.906, 0.922, 0.949); // #E7EBF2
    vec3 snowFar  = vec3(0.878, 0.902, 0.937); // #E0E6EF
    vec3 baseColor = mix(snowNear, snowFar, distFactor * 0.8);

    // Subtle broad snowdrift tonal undulation so untouched snow feels serene & tactile
    float broadDrift = valueNoise(vWorldPos.xz * 0.16 + vec2(3.1, 7.4));
    baseColor += (broadDrift - 0.5) * vec3(0.020, 0.018, 0.014) * (1.0 - distFactor * 0.45);

    // World-space snow grain (larger particles near bottom foreground, finer in distance)
    vec2 grainCellCoarse = floor(vWorldPos.xz / 0.072);
    vec2 grainCellFine   = floor(vWorldPos.xz / 0.036);
    float gCoarse = hash21(grainCellCoarse) - 0.5;
    float gFine   = hash21(grainCellFine + 41.3) - 0.5;

    // Fade very fine grain slightly in far distance to keep horizon clean and calm
    float grainFade = 1.0 - distFactor * 0.52;
    float grainVal = gCoarse * 0.034 + gFine * 0.020 * grainFade;
    // Slight cool-blue tint in dark grain specks, warm-white in bright specks
    vec3 grainTint = mix(vec3(0.84, 0.88, 0.95), vec3(1.0, 1.0, 1.0), step(0.0, grainVal));
    baseColor = mix(baseColor, baseColor + grainVal * grainTint * 1.15, 0.92);

    // Sparse pure-white ice crystal sparkles scattered across the snowfield
    vec2 sparkleGrid = vWorldPos.xz / 0.088;
    vec2 sparkleCell = floor(sparkleGrid);
    vec2 sparkleLocal = fract(sparkleGrid) - 0.5;
    float sparkleHash = hash21(sparkleCell + vec2(17.1, 89.4));
    float sparklePhase = hash21(sparkleCell + vec2(51.7, 13.2)) * 6.28318;
    float twinkle = 0.65 + 0.35 * sin(uTime * 1.15 + sparklePhase);
    float isSparkle = step(0.985, sparkleHash);
    // Crisp tiny pixel-diamond shape inside the cell
    float sparkleShape = 1.0 - smoothstep(0.20, 0.42, max(abs(sparkleLocal.x), abs(sparkleLocal.y)));
    float sparkle = isSparkle * sparkleShape * twinkle * (1.0 - distFactor * 0.38) * (1.0 - depth * 0.45);
    baseColor = mix(baseColor, vec3(1.0, 1.0, 1.0), sparkle * 0.96);

    // === Carved Groove & Displaced Snow Shading ===
    vec3 shadowColor    = vec3(0.576, 0.655, 0.761); // Soft cool blue-gray shadow (#93A7C2)
    vec3 rimShadowColor = vec3(0.675, 0.737, 0.824); // Lighter outer rim shadow (#ACBCD2)
    vec3 troughFloorCol = vec3(0.961, 0.974, 0.994); // Luminous compacted groove bottom (#F5F8FD)
    vec3 rimLitColor    = vec3(0.955, 0.969, 0.990); // Sun-catching pushed snow crest

    vec3 col = baseColor;

    // 1. Brighten compacted groove bottom ("槽底更亮")
    float floorMask = smoothstep(0.28, 0.82, depth);
    // Subtle compressed snow texture inside the trough
    float floorGrain = (hash21(floor(vWorldPos.xz / 0.058) + 9.1) - 0.5) * 0.016;
    col = mix(col, troughFloorCol + floorGrain, floorMask * 0.88);

    // 2. Soft blue-gray rim & directional wall shadow ("边缘带蓝灰色柔和阴影")
    float wallSlope = clamp(length(vec2(dhdx, dhdz)) * 0.55, 0.0, 1.0);
    float grooveEdgeBand = smoothstep(0.03, 0.32, depth) * (1.0 - smoothstep(0.58, 0.96, depth));

    // Directional shadow on light-facing-away slopes (strongest on upper-left wall of groove)
    float dirShadow = clamp(-lightDelta * 2.15, 0.0, 1.0);
    // Gentle ambient occlusion around the entire groove perimeter so all stroke angles read clearly
    float edgeAO = grooveEdgeBand * 0.34 + smoothstep(0.04, 0.50, depth) * wallSlope * 0.24;
    float totalGrooveShadow = clamp(dirShadow * (0.72 * step(0.02, depth) + 0.35 * wallSlope) + edgeAO, 0.0, 0.82);

    // Subtle sunlit highlight on lower-right groove lip facing the morning sun
    float dirLit = clamp(lightDelta * 1.45, 0.0, 1.0);
    col = mix(col, shadowColor, totalGrooveShadow * (0.78 + 0.14 * distFactor));
    col = mix(col, vec3(0.985, 0.992, 1.0), dirLit * (grooveEdgeBand * 0.52 + effectiveRim * 0.45));

    // 3. Outer pushed-up snow rim & fine scattered crumbs ("压痕外缘略微堆起细碎雪粒")
    float rimHighlight = effectiveRim * (0.35 + 0.65 * clamp(0.5 + lightDelta * 1.8, 0.0, 1.0));
    float rimCastShadow = effectiveRim * clamp(-lightDelta * 1.65, 0.0, 1.0);
    col = mix(col, rimLitColor, rimHighlight * 0.62);
    col = mix(col, rimShadowColor, rimCastShadow * 0.52);

    // Crisp granular snow crumbs along the outside of the groove
    float crumbLight = effectiveClumps * (0.65 + 0.35 * clamp(0.5 + lightDelta * 2.0, 0.0, 1.0));
    float crumbMicroShadow = effectiveClumps * (1.0 - clamp(0.5 + lightDelta * 2.5, 0.0, 1.0));
    col = mix(col, vec3(0.978, 0.988, 1.0), crumbLight * 0.78);
    col = mix(col, rimShadowColor, crumbMicroShadow * 0.38);

    // 4. Horizon atmospheric haze seamlessly blending snowfield into the misty winter sky
    vec3 horizonMist = vec3(0.863, 0.894, 0.933); // Matches sky horizon (#DCE4EE)
    float mistAmount = smoothstep(26.2, 33.6, -vWorldPos.z);
    col = mix(col, horizonMist, mistAmount * 0.95);

    // Soft far-edge alpha dissolve so there is zero polygon seam at the horizon
    float edgeAlpha = 1.0 - smoothstep(32.8, 33.95, -vWorldPos.z);

    gl_FragColor = vec4(col, edgeAlpha);
  }
`;

const SNOWFALL_VERTEX_SHADER = /* glsl */ `
  attribute float aSpeed;
  attribute float aPhase;
  attribute float aSize;

  uniform float uTime;
  uniform float uPixelRatio;

  varying float vAlpha;

  void main() {
    vec3 pos = position;

    // Continuous slow gentle downward drift (wraps seamlessly inside 3D volume)
    float fallSpan = 15.5;
    float y = mod(pos.y - uTime * aSpeed, fallSpan);
    pos.y = y;

    // Soft morning winter breeze horizontal sway
    pos.x += sin(uTime * 0.42 + aPhase + y * 0.35) * 0.48;
    pos.z += cos(uTime * 0.31 + aPhase * 1.3) * 0.22;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    float dist = max(-mvPosition.z, 1.0);

    // Perspective-scaled tiny crisp pixel-like snow points
    float size = (aSize * 26.0 / dist) * uPixelRatio;
    gl_PointSize = clamp(size, 1.2 * uPixelRatio, 4.8 * uPixelRatio);

    // Fade gently near ground & near far horizon mist
    float groundFade = smoothstep(0.0, 1.2, pos.y);
    float topFade = 1.0 - smoothstep(13.5, 15.5, pos.y);
    float depthFade = 1.0 - smoothstep(25.0, 35.0, dist);
    vAlpha = (0.42 + 0.42 * fract(aPhase)) * groundFade * topFade * (0.45 + 0.55 * depthFade);

    gl_Position = projectionMatrix * mvPosition;
  }
`;

const SNOWFALL_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;
  varying float vAlpha;

  void main() {
    // Crisp soft-edged pixel square snowflake
    vec2 p = abs(gl_PointCoord - 0.5);
    float edge = max(p.x, p.y);
    float mask = 1.0 - smoothstep(0.36, 0.50, edge);
    if (mask <= 0.01) discard;
    gl_FragColor = vec4(0.975, 0.986, 1.0, mask * vAlpha);
  }
`;

export class SnowEngine {
  constructor(renderer) {
    this.renderer = renderer;

    // Main 3D scene & calibrated perspective camera
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      CAMERA_CONFIG.fov,
      window.innerWidth / window.innerHeight,
      0.5,
      120
    );
    this._setupCamera();

    // Raycasting helpers
    this.raycaster = new THREE.Raycaster();
    this.snowPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this._ndc = new THREE.Vector2();
    this._hitPoint = new THREE.Vector3();

    // Offscreen 2048x2048 heightmap FBO (R=depth, G=rim, B=crumbs)
    this.heightRT = new THREE.WebGLRenderTarget(FBO_SIZE, FBO_SIZE, {
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      wrapS: THREE.ClampToEdgeWrapping,
      wrapT: THREE.ClampToEdgeWrapping,
      depthBuffer: false,
      stencilBuffer: false,
    });

    // Stamp queue & batched instanced rendering pipeline
    this.pendingStamps = [];
    this._setupStampPipeline();

    // Sky backdrop, snowfield surface mesh, and falling snow particles
    this._setupSky();
    this._setupSnowMesh();
    this._setupSnowfall();

    // Initialize clean untouched snowfield
    this.clearSnow();
  }

  _setupCamera() {
    const pitchRad = THREE.MathUtils.degToRad(CAMERA_CONFIG.pitchDeg);
    const lookZ = -CAMERA_CONFIG.height / Math.tan(pitchRad);
    this.camera.position.set(0, CAMERA_CONFIG.height, 0);
    this.camera.lookAt(0, 0, lookZ);
    this.camera.updateMatrixWorld(true);
  }

  _setupStampPipeline() {
    this.stampScene = new THREE.Scene();
    this.stampCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1);

    const baseGeo = new THREE.PlaneGeometry(1, 1);
    const instancedGeo = new THREE.InstancedBufferGeometry();
    instancedGeo.index = baseGeo.index;
    instancedGeo.attributes.position = baseGeo.attributes.position;

    this.stampDataArray = new Float32Array(MAX_STAMPS_PER_BATCH * 4);
    this.stampMetaArray = new Float32Array(MAX_STAMPS_PER_BATCH * 4);

    this.stampDataAttr = new THREE.InstancedBufferAttribute(this.stampDataArray, 4);
    this.stampDataAttr.setUsage(THREE.DynamicDrawUsage);
    this.stampMetaAttr = new THREE.InstancedBufferAttribute(this.stampMetaArray, 4);
    this.stampMetaAttr.setUsage(THREE.DynamicDrawUsage);

    instancedGeo.setAttribute('aStampData', this.stampDataAttr);
    instancedGeo.setAttribute('aStampMeta', this.stampMetaAttr);
    instancedGeo.instanceCount = 0;

    this.stampMaterial = new THREE.ShaderMaterial({
      vertexShader: STAMP_VERTEX_SHADER,
      fragmentShader: STAMP_FRAGMENT_SHADER,
      uniforms: {
        uFieldOrigin: { value: new THREE.Vector2(SNOW_BOUNDS.xMin, SNOW_BOUNDS.zMin) },
        uFieldSize: { value: new THREE.Vector2(SNOW_BOUNDS.width, SNOW_BOUNDS.depth) },
      },
      depthTest: false,
      depthWrite: false,
      transparent: true,
      // Core WebGL2 MAX blending: overlapping interpolated stamps merge seamlessly
      // without double-darkening or bead artifacts, and marks persist permanently.
      blending: THREE.CustomBlending,
      blendEquation: THREE.MaxEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
    });

    this.stampMesh = new THREE.Mesh(instancedGeo, this.stampMaterial);
    this.stampMesh.frustumCulled = false;
    this.stampScene.add(this.stampMesh);
  }

  _setupSky() {
    const skyGeo = new THREE.PlaneGeometry(2, 2);
    this.skyMaterial = new THREE.ShaderMaterial({
      vertexShader: SKY_VERTEX_SHADER,
      fragmentShader: SKY_FRAGMENT_SHADER,
      uniforms: {
        uResolution: {
          value: new THREE.Vector2(window.innerWidth, window.innerHeight),
        },
      },
      depthTest: false,
      depthWrite: false,
    });
    this.skyMesh = new THREE.Mesh(skyGeo, this.skyMaterial);
    this.skyMesh.frustumCulled = false;
    this.skyMesh.renderOrder = -10;
    this.scene.add(this.skyMesh);
  }

  _setupSnowMesh() {
    // Visual mesh extends slightly wider horizontally for ultrawide displays while
    // mapping the high-density 2048x2048 FBO tightly to the interactive field
    const meshWidth = 104.0;
    const meshDepth = SNOW_BOUNDS.depth + 2.0;
    const geo = new THREE.PlaneGeometry(meshWidth, meshDepth, 1, 1);
    geo.rotateX(-Math.PI / 2);

    const centerZ = (SNOW_BOUNDS.zMin + (SNOW_BOUNDS.zMax + 2.0)) * 0.5;

    this.snowMaterial = new THREE.ShaderMaterial({
      vertexShader: SNOW_VERTEX_SHADER,
      fragmentShader: SNOW_FRAGMENT_SHADER,
      uniforms: {
        uHeightMap: { value: this.heightRT.texture },
        uFieldOrigin: { value: new THREE.Vector2(SNOW_BOUNDS.xMin, SNOW_BOUNDS.zMin) },
        uFieldSize: { value: new THREE.Vector2(SNOW_BOUNDS.width, SNOW_BOUNDS.depth) },
        uTime: { value: 0 },
      },
      transparent: true,
      depthWrite: true,
    });

    this.snowMesh = new THREE.Mesh(geo, this.snowMaterial);
    this.snowMesh.position.set(0, 0, centerZ);
    this.snowMesh.renderOrder = 0;
    this.scene.add(this.snowMesh);
  }

  _setupSnowfall() {
    const count = 420;
    const positions = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    const phases = new Float32Array(count);
    const sizes = new Float32Array(count);

    // Deterministic LCG for calm, well-distributed winter snowfield ambiance
    let seed = 20261222;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (let i = 0; i < count; i++) {
      positions[i * 3 + 0] = (rand() - 0.5) * 54.0;
      positions[i * 3 + 1] = rand() * 15.5;
      positions[i * 3 + 2] = -4.5 - rand() * 31.0;

      speeds[i] = 0.52 + rand() * 0.62; // Slow, peaceful winter snowfall
      phases[i] = rand() * Math.PI * 2.0;
      sizes[i] = 1.05 + rand() * 1.45;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

    this.snowfallMaterial = new THREE.ShaderMaterial({
      vertexShader: SNOWFALL_VERTEX_SHADER,
      fragmentShader: SNOWFALL_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      transparent: true,
      depthWrite: false,
    });

    this.snowfallPoints = new THREE.Points(geo, this.snowfallMaterial);
    this.snowfallPoints.frustumCulled = false;
    this.snowfallPoints.renderOrder = 5;
    this.scene.add(this.snowfallPoints);
  }

  /**
   * Clears the offscreen heightmap FBO to a fresh untouched snowfield.
   */
  clearSnow() {
    const prevTarget = this.renderer.getRenderTarget();
    const prevClearColor = new THREE.Color();
    this.renderer.getClearColor(prevClearColor);
    const prevClearAlpha = this.renderer.getClearAlpha();

    this.renderer.setRenderTarget(this.heightRT);
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.clear(true, false, false);

    this.renderer.setRenderTarget(prevTarget);
    this.renderer.setClearColor(prevClearColor, prevClearAlpha);
    this.pendingStamps.length = 0;
  }

  /**
   * Raycasts screen client coordinates onto the y = 0 snowfield plane.
   * Returns { point: {x, z}, depthFactor: [0 near .. 1 far], inSnow: boolean }.
   */
  screenToSnow(clientX, clientY, viewportWidth, viewportHeight) {
    this._ndc.x = (clientX / viewportWidth) * 2 - 1;
    this._ndc.y = -(clientY / viewportHeight) * 2 + 1;

    this.raycaster.setFromCamera(this._ndc, this.camera);
    const hit = this.raycaster.ray.intersectPlane(this.snowPlane, this._hitPoint);
    if (!hit) {
      return null;
    }

    const x = hit.x;
    const z = hit.z;
    const inSnow =
      z >= SNOW_BOUNDS.zMin + 0.6 &&
      z <= SNOW_BOUNDS.zMax &&
      x >= SNOW_BOUNDS.xMin &&
      x <= SNOW_BOUNDS.xMax;

    // 0 at foreground (bottom), 1 near horizon
    const depthFactor = THREE.MathUtils.clamp((-z - 8.2) / 25.0, 0, 1);

    return {
      x,
      z,
      depthFactor,
      inSnow,
    };
  }

  /**
   * Queues a single snow stamp at world (x, z) with world-space radius.
   * Because the snow plane is rendered in 3D perspective, a uniform world-space
   * radius automatically scales smoothly from foreground to horizon (~1 : 2.55).
   */
  queueStamp(x, z, radius = 0.28, pressure = 1.0, toolId = 0, angle = 0) {
    this.pendingStamps.push({ x, z, radius, pressure, toolId, angle });
  }

  /**
   * Continuously interpolates a stroke segment from (x0, z0) to (x1, z1) so fast
   * drags never break or skip dots.
   */
  queueStrokeSegment(x0, z0, x1, z1, radius = 0.28, pressure = 1.0, toolId = 0) {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const dist = Math.hypot(dx, dz);

    // Dense spacing (~22% of radius) guarantees unbroken pixelated grooves even on rapid S-curves
    const stepSize = Math.max(radius * 0.22, 0.035);
    const steps = Math.max(1, Math.ceil(dist / stepSize));
    const angle = dist > 0.0001 ? Math.atan2(dz, dx) : 0;

    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      this.queueStamp(x0 + dx * t, z0 + dz * t, radius, pressure, toolId, angle);
    }
  }

  /**
   * Flushes all queued stamps into the offscreen heightmap FBO in minimal draw calls.
   */
  flushStamps() {
    const total = this.pendingStamps.length;
    if (total === 0) return;

    const prevTarget = this.renderer.getRenderTarget();
    const prevAutoClear = this.renderer.autoClear;

    this.renderer.setRenderTarget(this.heightRT);
    this.renderer.autoClear = false;

    let offset = 0;
    while (offset < total) {
      const batchCount = Math.min(MAX_STAMPS_PER_BATCH, total - offset);
      for (let i = 0; i < batchCount; i++) {
        const s = this.pendingStamps[offset + i];
        const idx = i * 4;
        this.stampDataArray[idx + 0] = s.x;
        this.stampDataArray[idx + 1] = s.z;
        this.stampDataArray[idx + 2] = s.radius;
        this.stampDataArray[idx + 3] = s.pressure;

        this.stampMetaArray[idx + 0] = s.toolId;
        this.stampMetaArray[idx + 1] = s.angle;
        this.stampMetaArray[idx + 2] = 0;
        this.stampMetaArray[idx + 3] = 0;
      }

      this.stampMesh.geometry.instanceCount = batchCount;
      this.stampDataAttr.needsUpdate = true;
      this.stampMetaAttr.needsUpdate = true;

      this.renderer.render(this.stampScene, this.stampCamera);
      offset += batchCount;
    }

    this.pendingStamps.length = 0;
    this.renderer.autoClear = prevAutoClear;
    this.renderer.setRenderTarget(prevTarget);
  }

  resize(width, height, pixelRatio) {
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.skyMaterial.uniforms.uResolution.value.set(width, height);
    this.snowfallMaterial.uniforms.uPixelRatio.value = pixelRatio;
  }

  update(elapsedTime) {
    this.flushStamps();
    this.snowMaterial.uniforms.uTime.value = elapsedTime;
    this.snowfallMaterial.uniforms.uTime.value = elapsedTime;
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.heightRT.dispose();
    this.stampMesh.geometry.dispose();
    this.stampMaterial.dispose();
    this.skyMesh.geometry.dispose();
    this.skyMaterial.dispose();
    this.snowMesh.geometry.dispose();
    this.snowMaterial.dispose();
    this.snowfallPoints.geometry.dispose();
    this.snowfallMaterial.dispose();
  }
}
