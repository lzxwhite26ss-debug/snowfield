import * as THREE from 'three';

const BASE_FBO_HEIGHT = 2048;
const MAX_STAMPS_PER_BATCH = 512;

export const ZOOM_CONFIG = {
  min: 0.48,
  max: 1.60,
  default: 1.0,
};

// Shader tool IDs passed in aStampMeta.x
export const STAMP_TOOLS = {
  FINGER: 0,
  MITTEN: 1,
  TWIG: 2,
  CAT_PAW: 3,
  DOG_PAW: 4,
  PAW_DRAG: 5,
  PIGEON_STAMP: 6,
  ERASER: 7,
  SCULPTURE_BASE: 8,
};

// Hardware blend modes preserving exact chronological order
export const STAMP_BLEND = {
  MAX: 0,    // Continuous drag grooves (no beading / no over-deepening)
  SCREEN: 1, // Discrete paw / pigeon stamps (overlapping stamps merge & deepen naturally)
  ERASE: 2,  // Partial restoration toward flat snow (requires back-and-forth wiping)
};

// Calibrated perspective camera:
// - FOV 30deg, pitch 35deg down, base height 12.5 at zoom 1.0
// - Zooming dollies along the 35deg look ray around the snowfield pivot so the map and
//   brushes scale proportionally while keeping near-to-far perspective & horizon crisp.
const CAMERA_CONFIG = {
  fov: 30,
  height: 12.5,
  pitchDeg: 35,
};

// High-density interactive FBO world bounds (4096x2048 over 64 x 34 units = isotropic ~62 texels/unit!)
export const SNOW_BOUNDS = {
  width: 64.0,
  zMin: -36.5,
  zMax: -2.5,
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
  uniform float uNight;
  uniform float uTime;
  uniform float uPixelRatio;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  void main() {
    // Upper ~18% misty pale blue-gray winter morning sky
    float skyT = smoothstep(0.76, 1.0, vUv.y);
    float upperMist = smoothstep(0.84, 1.0, vUv.y);

    vec3 horizonColor = vec3(0.863, 0.894, 0.933); // #DCE4EE
    vec3 midSkyColor  = vec3(0.792, 0.839, 0.898); // #CAD6E5
    vec3 zenithColor  = vec3(0.725, 0.784, 0.859); // #B9C8DB

    vec3 col = mix(horizonColor, midSkyColor, skyT);
    col = mix(col, zenithColor, upperMist * 0.85);

    // Subtle soft atmospheric cloud veil
    float veil = sin(vUv.x * 5.2 + 0.7) * 0.5 + 0.5;
    float veilMask = smoothstep(0.80, 0.96, vUv.y) * (1.0 - smoothstep(0.95, 1.0, vUv.y));
    col += vec3(0.014, 0.016, 0.020) * veil * veilMask;

    // ---- Night: deep navy starry sky ----
    vec3 nHorizon = vec3(0.235, 0.267, 0.455);
    vec3 nMid     = vec3(0.110, 0.137, 0.290);
    vec3 nZenith  = vec3(0.047, 0.067, 0.165);
    vec3 nightCol = mix(nHorizon, nMid, skyT);
    nightCol = mix(nightCol, nZenith, upperMist * 0.9);

    // Crisp pixel stars (2x2 css-pixel blocks) with gentle twinkle
    vec2 starCell = floor(gl_FragCoord.xy / (2.0 * uPixelRatio));
    float starMask = smoothstep(0.86, 0.93, vUv.y);
    float h = hash12(starCell);
    float twinkle = 0.65 + 0.35 * sin(uTime * (1.2 + hash12(starCell + 7.31) * 2.4) + h * 40.0);
    float star = step(0.9965, h) * twinkle;
    // Rare bigger cross-shaped stars
    vec2 bigCell = floor(gl_FragCoord.xy / (6.0 * uPixelRatio));
    float hb = hash12(bigCell + 19.7);
    if (hb > 0.9935) {
      vec2 local = floor(mod(gl_FragCoord.xy / (2.0 * uPixelRatio), 3.0));
      float crossMask = (local.x == 1.0 || local.y == 1.0) ? 1.0 : 0.0;
      float core = (local.x == 1.0 && local.y == 1.0) ? 1.0 : 0.55;
      star = max(star, crossMask * core * (0.7 + 0.3 * sin(uTime * 1.7 + hb * 30.0)));
    }
    nightCol += vec3(0.86, 0.90, 1.0) * star * starMask;

    col = mix(col, nightCol, uNight);

    // Gentle retro pixel-grain dither
    vec2 pixelCoord = floor(gl_FragCoord.xy * 0.5);
    float dither = (hash12(pixelCoord) - 0.5) * mix(0.012, 0.008, uNight);
    col += dither;

    gl_FragColor = vec4(col, 1.0);
  }
`;

const STAMP_VERTEX_SHADER = /* glsl */ `
  attribute vec4 aStampData; // xy = worldXZ, z = radius, w = pressure
  attribute vec4 aStampMeta; // x = toolId, y = angle, z = seed, w = extra

  uniform vec2 uFieldOrigin;
  uniform vec2 uFieldSize;

  varying vec2 vWorldPos;
  varying vec2 vCenter;
  varying float vRadius;
  varying float vPressure;
  varying vec4 vMeta;

  void main() {
    vec2 center = aStampData.xy;
    float radius = aStampData.z;
    // Generous quad padding to accommodate outer snow rim, claws, and crumbs
    float quadHalf = radius * 2.15;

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

  // Polynomial smooth minimum for organic fused snow pads & pigeon curves
  float smin(float a, float b, float k) {
    float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
    return mix(b, a, h) - k * h * (1.0 - h);
  }

  vec2 rot2(vec2 p, float a) {
    float c = cos(a);
    float s = sin(a);
    return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
  }

  // Rotated ellipse distance approximation (negative inside, 0 on boundary)
  float sdEllipse(vec2 p, vec2 center, vec2 radii, float angle) {
    vec2 d = rot2(p - center, angle);
    vec2 q = d / radii;
    float lenQ = length(q);
    return (lenQ - 1.0) * min(radii.x, radii.y);
  }

  float sdCircle(vec2 p, vec2 center, float r) {
    return length(p - center) - r;
  }

  float sdSegment(vec2 p, vec2 a, vec2 b, float r) {
    vec2 pa = p - a;
    vec2 ba = b - a;
    float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    return length(pa - ba * h) - r;
  }

  float sdTriangle(vec2 p, vec2 p0, vec2 p1, vec2 p2) {
    vec2 e0 = p1 - p0, e1 = p2 - p1, e2 = p0 - p2;
    vec2 v0 = p - p0, v1 = p - p1, v2 = p - p2;
    vec2 pq0 = v0 - e0 * clamp(dot(v0, e0) / dot(e0, e0), 0.0, 1.0);
    vec2 pq1 = v1 - e1 * clamp(dot(v1, e1) / dot(e1, e1), 0.0, 1.0);
    vec2 pq2 = v2 - e2 * clamp(dot(v2, e2) / dot(e2, e2), 0.0, 1.0);
    float s = sign(e0.x * e2.y - e0.y * e2.x);
    vec2 d = min(
      min(
        vec2(dot(pq0, pq0), s * (v0.x * e0.y - v0.y * e0.x)),
        vec2(dot(pq1, pq1), s * (v1.x * e1.y - v1.y * e1.x))
      ),
      vec2(dot(pq2, pq2), s * (v2.x * e2.y - v2.y * e2.x))
    );
    return -sqrt(d.x) * sign(d.y);
  }

  void main() {
    int toolId = int(vMeta.x + 0.5);

    // Local coordinates q: +x right, +y UP toward horizon (-worldZ)
    vec2 q = vec2(vWorldPos.x - vCenter.x, -(vWorldPos.y - vCenter.y)) / max(vRadius, 0.0005);

    // === TOOL 7: ERASER (Smooth partial snow restoration via alpha blending) ===
    if (toolId == 7) {
      float r = length(q);
      if (r > 1.25) discard;
      // Soft Gaussian-like brush falloff so a single pass partially fills marks
      float falloff = smoothstep(1.15, 0.05, r);
      falloff = falloff * falloff;
      float alpha = clamp(falloff * vPressure, 0.0, 0.45);
      gl_FragColor = vec4(0.0, 0.0, 0.0, alpha);
      return;
    }

    // === TOOL 8: SCULPTURE BASE IMPRINT (Subtle contact press beneath snow sculptures) ===
    if (toolId == 8) {
      float d = length(vec2(q.x * 0.72, q.y * 1.15));
      if (d > 1.8) discard;
      float depth = smoothstep(1.05, 0.25, d) * 0.26 * vPressure;
      float rim = smoothstep(0.72, 1.12, d) * (1.0 - smoothstep(1.12, 1.65, d)) * 0.42 * vPressure;
      gl_FragColor = vec4(depth, rim, rim * 0.4, 1.0);
      return;
    }

    // === TOOL 3: CAT PAW (Hero sculpted impression: plump main pad + 4 independent toe pits) ===
    if (toolId == 3) {
      if (length(q) > 1.55) discard;

      // Subtle world-locked grain for realistic outer snow crumbs while keeping inner walls smooth
      float crumbCell = 0.036;
      vec2 cId = floor(vWorldPos / crumbCell);
      float cHash = hash21(cId);
      float cHash2 = hash21(cId + vec2(37.2, 19.4));

      // Plump trilobed / heart-rounded feline metacarpal main pad
      float dMainTop = sdEllipse(q, vec2(0.0, -0.14), vec2(0.24, 0.21), 0.0);
      float dMainL   = sdCircle(q, vec2(-0.20, -0.35), 0.205);
      float dMainR   = sdCircle(q, vec2( 0.20, -0.35), 0.205);
      float dMain    = smin(dMainTop, smin(dMainL, dMainR, 0.12), 0.14);

      // 4 independent toe pits with distinct sizes, heights, and natural arc (pointing UP +y)
      float dToe0 = sdEllipse(q, vec2(-0.56,  0.14), vec2(0.135, 0.185),  0.40); // outer-left
      float dToe1 = sdEllipse(q, vec2(-0.21,  0.49), vec2(0.148, 0.215),  0.14); // inner-left
      float dToe2 = sdEllipse(q, vec2( 0.20,  0.53), vec2(0.155, 0.225), -0.12); // inner-right (deepest)
      float dToe3 = sdEllipse(q, vec2( 0.56,  0.18), vec2(0.138, 0.192), -0.38); // outer-right

      // Smooth curved bowl depth per pad so inner walls catch soft shaded gradients
      float mainDepth = smoothstep(0.03, -0.22, dMain) * (0.64 + 0.14 * smoothstep(-0.08, -0.26, dMain));
      float toe0Depth = smoothstep(0.025, -0.14, dToe0) * 0.62;
      float toe1Depth = smoothstep(0.025, -0.16, dToe1) * 0.74;
      float toe2Depth = smoothstep(0.025, -0.17, dToe2) * 0.79;
      float toe3Depth = smoothstep(0.025, -0.15, dToe3) * 0.65;

      // Subtle micro organic snow variation inside pads
      float microGrain = (hash21(floor(vWorldPos / 0.024)) - 0.5) * 0.03;
      float depth = max(mainDepth, max(max(toe0Depth, toe1Depth), max(toe2Depth, toe3Depth)));
      depth = clamp((depth + microGrain * step(0.04, depth)) * vPressure, 0.0, 1.0);

      // Combined outer distance for pushed-up snow rim & scattered fine crumbs
      float dAll = min(dMain, min(min(dToe0, dToe1), min(dToe2, dToe3)));
      float rimBand = smoothstep(-0.02, 0.07, dAll) * (1.0 - smoothstep(0.08, 0.26, dAll));
      float rim = clamp(rimBand * (0.58 + 0.42 * cHash) * 0.82 * vPressure, 0.0, 1.0);

      float crumbBand = smoothstep(0.02, 0.11, dAll) * (1.0 - smoothstep(0.14, 0.34, dAll));
      float clumps = clamp(crumbBand * step(0.54, cHash2) * (0.55 + 0.45 * cHash) * vPressure, 0.0, 1.0);

      gl_FragColor = vec4(depth, rim, clumps, 1.0);
      return;
    }

    // === TOOL 4: DOG PAW (Larger, wider, deeper, sharper canine impression + subtle claw tips) ===
    if (toolId == 4) {
      if (length(q) > 1.65) discard;

      float crumbCell = 0.042;
      vec2 cId = floor(vWorldPos / crumbCell);
      float cHash = hash21(cId);
      float cHash2 = hash21(cId + vec2(61.7, 23.1));

      // Broad, sturdy canine metacarpal pad (wider base, prominent central peak)
      float dMainTop = sdEllipse(q, vec2(0.0, -0.12), vec2(0.25, 0.24), 0.0);
      float dMainL   = sdCircle(q, vec2(-0.24, -0.37), 0.22);
      float dMainR   = sdCircle(q, vec2( 0.24, -0.37), 0.22);
      float dMain    = smin(dMainTop, smin(dMainL, dMainR, 0.10), 0.11);

      // 4 bold, wide, deeply pressed oval canine toes
      float dToe0 = sdEllipse(q, vec2(-0.57,  0.10), vec2(0.148, 0.225),  0.34);
      float dToe1 = sdEllipse(q, vec2(-0.20,  0.46), vec2(0.162, 0.250),  0.10);
      float dToe2 = sdEllipse(q, vec2( 0.20,  0.46), vec2(0.162, 0.250), -0.10);
      float dToe3 = sdEllipse(q, vec2( 0.57,  0.10), vec2(0.148, 0.225), -0.34);

      // Distinct tiny claw-tip indentations just ahead of each canine toe!
      float dClaw0 = sdEllipse(q, vec2(-0.69,  0.37), vec2(0.042, 0.072),  0.34);
      float dClaw1 = sdEllipse(q, vec2(-0.23,  0.77), vec2(0.044, 0.078),  0.10);
      float dClaw2 = sdEllipse(q, vec2( 0.23,  0.77), vec2(0.044, 0.078), -0.10);
      float dClaw3 = sdEllipse(q, vec2( 0.69,  0.37), vec2(0.042, 0.072), -0.34);
      float dClaws = min(min(dClaw0, dClaw1), min(dClaw2, dClaw3));

      // Deeper, sharper canine indentation profile
      float mainDepth = smoothstep(0.03, -0.19, dMain) * (0.76 + 0.14 * smoothstep(-0.06, -0.24, dMain));
      float toe0Depth = smoothstep(0.025, -0.14, dToe0) * 0.78;
      float toe1Depth = smoothstep(0.025, -0.15, dToe1) * 0.88;
      float toe2Depth = smoothstep(0.025, -0.15, dToe2) * 0.88;
      float toe3Depth = smoothstep(0.025, -0.14, dToe3) * 0.78;
      float clawDepth = smoothstep(0.02, -0.045, dClaws) * 0.56;

      float depth = max(mainDepth, max(max(toe0Depth, toe1Depth), max(max(toe2Depth, toe3Depth), clawDepth)));
      depth = clamp(depth * vPressure, 0.0, 1.0);

      float dAll = min(min(dMain, dClaws), min(min(dToe0, dToe1), min(dToe2, dToe3)));
      float rimBand = smoothstep(-0.02, 0.08, dAll) * (1.0 - smoothstep(0.09, 0.29, dAll));
      float rim = clamp(rimBand * (0.55 + 0.45 * cHash) * 0.94 * vPressure, 0.0, 1.0);

      float crumbBand = smoothstep(0.02, 0.12, dAll) * (1.0 - smoothstep(0.16, 0.38, dAll));
      float clumps = clamp(crumbBand * step(0.50, cHash2) * (0.55 + 0.45 * cHash) * vPressure, 0.0, 1.0);

      gl_FragColor = vec4(depth, rim, clumps, 1.0);
      return;
    }

    // === TOOL 6: PIGEON BAS-RELIEF STAMP (Shallow concave pigeon silhouette with subtle wing relief) ===
    if (toolId == 6) {
      if (length(q) > 1.55) discard;

      float crumbCell = 0.036;
      vec2 cId = floor(vWorldPos / crumbCell);
      float cHash = hash21(cId);

      // Cute perched profile pigeon facing left
      float dBody   = sdEllipse(q, vec2( 0.02, -0.10), vec2(0.46, 0.30), -0.18);
      float dChest  = sdCircle(q,  vec2(-0.24, -0.02), 0.24);
      float dNeck   = sdSegment(q, vec2(-0.25,  0.12), vec2(-0.34, 0.38), 0.13);
      float dHead   = sdCircle(q,  vec2(-0.36,  0.46), 0.175);
      float dBeak   = sdTriangle(q, vec2(-0.50, 0.50), vec2(-0.69, 0.43), vec2(-0.50, 0.39));
      float dTail   = sdTriangle(q, vec2( 0.30, -0.08), vec2( 0.80, -0.34), vec2( 0.66, -0.46));
      float dTail2  = sdSegment(q,  vec2( 0.32, -0.14), vec2( 0.72, -0.36), 0.085);
      float dLegs   = min(
        sdSegment(q, vec2(-0.06, -0.36), vec2(-0.10, -0.58), 0.035),
        sdSegment(q, vec2( 0.10, -0.36), vec2( 0.08, -0.58), 0.035)
      );

      float dPigeon = smin(dBody, dChest, 0.12);
      dPigeon = smin(dPigeon, dNeck, 0.08);
      dPigeon = smin(dPigeon, dHead, 0.06);
      dPigeon = min(dPigeon, dBeak);
      dPigeon = smin(dPigeon, min(dTail, dTail2), 0.07);
      dPigeon = min(dPigeon, dLegs);

      // Subtle inner bas-relief details (slightly shallower sculpted wing & eye dot)
      float dWing = sdEllipse(q, vec2(0.08, -0.04), vec2(0.28, 0.15), -0.26);
      float wingRelief = smoothstep(0.03, -0.05, dWing) * 0.16;
      float dEye = sdCircle(q, vec2(-0.40, 0.49), 0.042);
      float eyeBump = smoothstep(0.02, -0.02, dEye) * 0.24;

      // Crisp shallow bas-relief depth profile
      float baseDepth = smoothstep(0.035, -0.07, dPigeon) * 0.64;
      float depth = clamp((baseDepth - wingRelief - eyeBump) * step(-0.01, baseDepth) * vPressure, 0.0, 1.0);

      float rimBand = smoothstep(-0.01, 0.07, dPigeon) * (1.0 - smoothstep(0.08, 0.24, dPigeon));
      float rim = clamp(rimBand * (0.62 + 0.38 * cHash) * 0.72 * vPressure, 0.0, 1.0);

      float crumbBand = smoothstep(0.02, 0.10, dPigeon) * (1.0 - smoothstep(0.12, 0.28, dPigeon));
      float clumps = clamp(crumbBand * step(0.60, hash21(cId + 19.3)) * 0.7 * vPressure, 0.0, 1.0);

      gl_FragColor = vec4(depth, rim, clumps, 1.0);
      return;
    }

    // === CONTINUOUS DRAG TOOLS: FINGER (0), MITTEN (1), TWIG (2), PAW DRAG (5) ===
    float pixelCell = 0.052;
    float jitterAmp = 0.24;
    float wallInner = 0.50;
    float wallOuter = 1.04;
    float cupStrength = 0.28;
    float depthScale = 0.96;
    float rimScale = 0.88;

    if (toolId == 1) {
      // Mitten finger: gentler sloped edges, smoother soft silhouette
      pixelCell = 0.054;
      jitterAmp = 0.13;
      wallInner = 0.30;
      wallOuter = 1.12;
      cupStrength = 0.34;
      depthScale = 0.88;
      rimScale = 0.78;
    } else if (toolId == 2) {
      // Twig: finest crisp delicate line for writing & sketching
      pixelCell = 0.034;
      jitterAmp = 0.20;
      wallInner = 0.45;
      wallOuter = 1.02;
      cupStrength = 0.24;
      depthScale = 0.92;
      rimScale = 0.74;
    } else if (toolId == 5) {
      // Cat/Dog paw drag: wide flat-bottomed plowed groove
      pixelCell = 0.052;
      jitterAmp = 0.18;
      wallInner = 0.72; // Wide flat trough floor
      wallOuter = 1.06;
      cupStrength = 0.10;
      depthScale = 0.82;
      rimScale = 0.96;
    }

    vec2 cellId = floor(vWorldPos / pixelCell);
    vec2 snappedWorld = (cellId + 0.5) * pixelCell;
    float dist = length(snappedWorld - vCenter) / max(vRadius, 0.001);

    if (dist > 2.1) discard;

    float cellNoise = hash21(cellId);
    float coarseCellNoise = hash21(floor(vWorldPos / (pixelCell * 1.6)) + 19.7);
    float edgeJitter = (cellNoise - 0.5) * jitterAmp + (coarseCellNoise - 0.5) * (jitterAmp * 0.5);
    float jaggedDist = dist + edgeJitter;

    float wallMask = smoothstep(wallOuter, wallInner, jaggedDist);
    float cupProfile = (1.0 - cupStrength) + cupStrength * clamp(1.0 - jaggedDist * jaggedDist * 0.85, 0.0, 1.0);
    float depth = clamp(wallMask * cupProfile * depthScale * vPressure, 0.0, 1.0);

    float rimInner = smoothstep(0.76, 1.08, jaggedDist);
    float rimOuter = 1.0 - smoothstep(1.12, 1.78, jaggedDist);
    float rimNoise = 0.58 + 0.42 * hash21(cellId + vec2(31.4, 17.8));
    float rim = clamp(rimInner * rimOuter * rimNoise * rimScale * vPressure, 0.0, 1.0);

    float crumbBand = smoothstep(0.88, 1.15, dist) * (1.0 - smoothstep(1.30, 2.00, dist));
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
  uniform float uNight;
  uniform float uNearZ;
  uniform float uHorizonMistStart;
  uniform float uHorizonMistEnd;
  uniform float uHorizonAlphaStart;
  uniform float uHorizonAlphaEnd;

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
    float effectiveRim = rim * (1.0 - smoothstep(0.08, 0.36, depth));
    float effectiveClumps = clumps * (1.0 - smoothstep(0.06, 0.28, depth));
    return effectiveRim * 0.28 + effectiveClumps * 0.10 - depth * 1.05;
  }

  void main() {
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

    // Distance factor: 0 near bottom foreground, 1 near far horizon
    float distFactor = clamp((-vWorldPos.z - uNearZ) / max(uHorizonMistEnd - uNearZ, 1.0), 0.0, 1.0);

    // Finer isotropic finite-difference steps so delicate cat paw toes & twigs resolve razor-sharp
    float epsFine = 0.032;
    float epsWide = 0.082;

    vec2 stepFineX = vec2(epsFine / uFieldSize.x, 0.0);
    vec2 stepFineZ = vec2(0.0, epsFine / uFieldSize.y);

    float hL1 = sampleEffectiveHeight(uv - stepFineX);
    float hR1 = sampleEffectiveHeight(uv + stepFineX);
    float hD1 = sampleEffectiveHeight(uv - stepFineZ);
    float hU1 = sampleEffectiveHeight(uv + stepFineZ);

    float dhdx = (hR1 - hL1) / (2.0 * epsFine);
    float dhdz = (hU1 - hD1) / (2.0 * epsFine);

    // Performance: skip 4 extra wide neighbor fetches on completely flat untouched snow pixels
    // (saves ~44% heightmap bandwidth on mobile with zero visual change or paw-precision loss)
    float localEnergy = depth + rawRim + rawClumps + abs(hL1) + abs(hR1) + abs(hD1) + abs(hU1);
    if (inBounds > 0.5 && localEnergy > 0.001) {
      vec2 stepWideX = vec2(epsWide / uFieldSize.x, 0.0);
      vec2 stepWideZ = vec2(0.0, epsWide / uFieldSize.y);

      float hL2 = sampleEffectiveHeight(uv - stepWideX);
      float hR2 = sampleEffectiveHeight(uv + stepWideX);
      float hD2 = sampleEffectiveHeight(uv - stepWideZ);
      float hU2 = sampleEffectiveHeight(uv + stepWideZ);

      dhdx = dhdx * 0.65 + ((hR2 - hL2) / (2.0 * epsWide)) * 0.35;
      dhdz = dhdz * 0.65 + ((hU2 - hD2) / (2.0 * epsWide)) * 0.35;
    }

    dhdx *= inBounds;
    dhdz *= inBounds;

    float normalStrength = mix(0.42, 0.54, distFactor);
    vec3 N = normalize(vec3(-dhdx * normalStrength, 1.0, -dhdz * normalStrength));

    // Winter morning directional sun from upper-left (consistent with 3D hand & sculpture shadows)
    vec3 L = normalize(vec3(-0.62, 0.68, -0.38));
    float ndotl = dot(N, L);
    float flatNdotL = L.y;
    float lightDelta = ndotl - flatNdotL;

    // Cool gray-white snowfield base (~#E6EAF1)
    vec3 snowNear = vec3(0.906, 0.922, 0.949);
    vec3 snowFar  = vec3(0.878, 0.902, 0.937);
    vec3 baseColor = mix(snowNear, snowFar, distFactor * 0.8);

    // Subtle broad snowdrift undulation
    float broadDrift = valueNoise(vWorldPos.xz * 0.22 + vec2(3.1, 7.4));
    baseColor += (broadDrift - 0.5) * vec3(0.020, 0.018, 0.014) * (1.0 - distFactor * 0.45);

    // Perspective-graded world-space snow grain (larger particles near bottom, finer in distance)
    vec2 grainCellCoarse = floor(vWorldPos.xz / 0.056);
    vec2 grainCellFine   = floor(vWorldPos.xz / 0.028);
    float gCoarse = hash21(grainCellCoarse) - 0.5;
    float gFine   = hash21(grainCellFine + 41.3) - 0.5;

    float grainFade = 1.0 - distFactor * 0.52;
    float grainVal = gCoarse * 0.032 + gFine * 0.019 * grainFade;
    vec3 grainTint = mix(vec3(0.84, 0.88, 0.95), vec3(1.0, 1.0, 1.0), step(0.0, grainVal));
    baseColor = mix(baseColor, baseColor + grainVal * grainTint * 1.15, 0.92);

    // Sparse twinkling pure-white ice crystal sparkles
    vec2 sparkleGrid = vWorldPos.xz / 0.072;
    vec2 sparkleCell = floor(sparkleGrid);
    vec2 sparkleLocal = fract(sparkleGrid) - 0.5;
    float sparkleHash = hash21(sparkleCell + vec2(17.1, 89.4));
    float sparklePhase = hash21(sparkleCell + vec2(51.7, 13.2)) * 6.28318;
    float twinkle = 0.65 + 0.35 * sin(uTime * 1.15 + sparklePhase);
    float isSparkle = step(0.985, sparkleHash);
    float sparkleShape = 1.0 - smoothstep(0.20, 0.42, max(abs(sparkleLocal.x), abs(sparkleLocal.y)));
    float sparkle = isSparkle * sparkleShape * twinkle * (1.0 - distFactor * 0.36) * (1.0 - depth * 0.45);
    baseColor = mix(baseColor, vec3(1.0, 1.0, 1.0), sparkle * 0.96);

    // === Carved Depression, Paw Pit & Rim Shading ===
    vec3 shadowColor    = vec3(0.568, 0.648, 0.758); // Soft blue-gray inner shadow
    vec3 rimShadowColor = vec3(0.675, 0.737, 0.824); // Gentle outer rim shadow
    vec3 troughFloorCol = vec3(0.961, 0.974, 0.994); // Luminous compacted groove/pad floor
    vec3 rimLitColor    = vec3(0.955, 0.969, 0.990); // Sunlit displaced snow crest

    vec3 col = baseColor;

    // 1. Bright compacted trough / pad bottom
    float floorMask = smoothstep(0.26, 0.78, depth);
    float floorGrain = (hash21(floor(vWorldPos.xz / 0.044) + 9.1) - 0.5) * 0.015;
    col = mix(col, troughFloorCol + floorGrain, floorMask * 0.84);

    // 2. Soft blue-gray inner wall shadow & ambient occlusion
    float wallSlope = clamp(length(vec2(dhdx, dhdz)) * 0.42, 0.0, 1.0);
    float grooveEdgeBand = smoothstep(0.03, 0.30, depth) * (1.0 - smoothstep(0.54, 0.94, depth));

    float dirShadow = clamp(-lightDelta * 2.15, 0.0, 1.0);
    float edgeAO = grooveEdgeBand * 0.32 + smoothstep(0.04, 0.48, depth) * wallSlope * 0.25;
    float totalGrooveShadow = clamp(dirShadow * (0.76 * step(0.02, depth) + 0.36 * wallSlope) + edgeAO, 0.0, 0.84);

    float dirLit = clamp(lightDelta * 1.48, 0.0, 1.0);
    col = mix(col, shadowColor, totalGrooveShadow * (0.78 + 0.14 * distFactor));
    col = mix(col, vec3(0.985, 0.992, 1.0), dirLit * (grooveEdgeBand * 0.54 + effectiveRim * 0.46));

    // 3. Raised outer snow rim & fine scattered crumbs
    float rimHighlight = effectiveRim * (0.35 + 0.65 * clamp(0.5 + lightDelta * 1.8, 0.0, 1.0));
    float rimCastShadow = effectiveRim * clamp(-lightDelta * 1.65, 0.0, 1.0);
    col = mix(col, rimLitColor, rimHighlight * 0.62);
    col = mix(col, rimShadowColor, rimCastShadow * 0.52);

    float crumbLight = effectiveClumps * (0.65 + 0.35 * clamp(0.5 + lightDelta * 2.0, 0.0, 1.0));
    float crumbMicroShadow = effectiveClumps * (1.0 - clamp(0.5 + lightDelta * 2.5, 0.0, 1.0));
    col = mix(col, vec3(0.978, 0.988, 1.0), crumbLight * 0.80);
    col = mix(col, rimShadowColor, crumbMicroShadow * 0.38);

    // 4. Night grade: blue-purple moonlit snow, preserving all groove light/shadow contrast
    float lum = dot(col, vec3(0.3, 0.5, 0.2));
    vec3 nightCol = mix(vec3(0.10, 0.12, 0.30), vec3(0.54, 0.58, 0.86), smoothstep(0.45, 1.02, lum));
    nightCol += (col - vec3(lum)) * 0.25 + max(lum - 0.95, 0.0) * 3.0;
    col = mix(col, nightCol, uNight);

    // 5. Seamless horizon mist dissolve into the sky (scales cleanly with map zoom)
    vec3 horizonMist = mix(vec3(0.863, 0.894, 0.933), vec3(0.235, 0.267, 0.455), uNight);
    float mistAmount = smoothstep(uHorizonMistStart, uHorizonMistEnd, -vWorldPos.z);
    col = mix(col, horizonMist, mistAmount * 0.96);

    float edgeAlpha = 1.0 - smoothstep(uHorizonAlphaStart, uHorizonAlphaEnd, -vWorldPos.z);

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

    float fallSpan = 22.0;
    float y = mod(pos.y - uTime * aSpeed, fallSpan);
    pos.y = y;

    pos.x += sin(uTime * 0.42 + aPhase + y * 0.35) * 0.42;
    pos.z += cos(uTime * 0.31 + aPhase * 1.3) * 0.18;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    float dist = max(-mvPosition.z, 1.0);

    float size = (aSize * 28.0 / dist) * uPixelRatio;
    gl_PointSize = clamp(size, 1.2 * uPixelRatio, 4.6 * uPixelRatio);

    float groundFade = smoothstep(0.0, 1.2, pos.y);
    float topFade = 1.0 - smoothstep(19.5, 22.0, pos.y);
    float depthFade = 1.0 - smoothstep(32.0, 56.0, dist);
    vAlpha = (0.42 + 0.42 * fract(aPhase)) * groundFade * topFade * (0.45 + 0.55 * depthFade);

    gl_Position = projectionMatrix * mvPosition;
  }
`;

const SNOWFALL_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;
  uniform float uNight;
  varying float vAlpha;

  void main() {
    vec2 p = abs(gl_PointCoord - 0.5);
    float edge = max(p.x, p.y);
    float mask = 1.0 - smoothstep(0.36, 0.50, edge);
    if (mask <= 0.01) discard;
    vec3 flakeCol = mix(vec3(0.975, 0.986, 1.0), vec3(0.82, 0.86, 1.0), uNight);
    gl_FragColor = vec4(flakeCol, mask * vAlpha * mix(1.0, 1.12, uNight));
  }
`;

const COPY_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const COPY_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;
  uniform sampler2D uSource;
  varying vec2 vUv;
  void main() {
    gl_FragColor = texture2D(uSource, vUv);
  }
`;

const TEXT_STAMP_VERTEX_SHADER = /* glsl */ `
  uniform vec2 uFieldOrigin;
  uniform vec2 uFieldSize;
  uniform vec2 uCenter;
  uniform vec2 uStampSize;
  uniform float uCosA;
  uniform float uSinA;

  varying vec2 vTexUv;
  varying vec2 vWorldPos;

  void main() {
    // Map PlaneGeometry(1, 1) preserving CCW front-face winding:
    // position.x in [-0.5, +0.5] -> lx (-halfW..+halfW, screen left..right)
    // position.y in [-0.5, +0.5] -> lz (-halfH..+halfH, screen top -Z .. bottom +Z)
    // DataTexture (flipY=false) row 0 (canvas top) sits at v = 0, row H-1 (canvas bottom) at v = 1!
    float lx = position.x * uStampSize.x;
    float lz = position.y * uStampSize.y;

    float wx = uCenter.x + (lx * uCosA - lz * uSinA);
    float wz = uCenter.y + (lx * uSinA + lz * uCosA);

    vec2 fboUv = (vec2(wx, wz) - uFieldOrigin) / uFieldSize;
    vTexUv = vec2(position.x + 0.5, position.y + 0.5);
    vWorldPos = vec2(wx, wz);

    gl_Position = vec4(fboUv * 2.0 - 1.0, 0.0, 1.0);
  }
`;

const TEXT_STAMP_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform sampler2D uTextField;

  varying vec2 vTexUv;
  varying vec2 vWorldPos;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  void main() {
    if (vTexUv.x < 0.0 || vTexUv.x > 1.0 || vTexUv.y < 0.0 || vTexUv.y > 1.0) discard;

    vec4 s = texture2D(uTextField, vTexUv);
    float baseDepth = s.r;
    float baseRim = s.g;
    float crumbZone = s.b;

    if (baseDepth <= 0.002 && baseRim <= 0.002 && crumbZone <= 0.002) discard;

    // Subtle world-locked retro pixel snow grain along bevel walls & outer rim crumbs
    vec2 cell = floor(vWorldPos / 0.038);
    float h1 = hash21(cell);
    float h2 = hash21(cell + vec2(29.7, 13.4));

    float wallBand = smoothstep(0.05, 0.40, baseDepth) * (1.0 - smoothstep(0.55, 0.90, baseDepth));
    float depth = clamp(baseDepth + (h1 - 0.5) * 0.09 * wallBand, 0.0, 0.96);

    float rim = clamp(baseRim * (0.82 + 0.34 * h1), 0.0, 0.85);
    float clumps = crumbZone * step(0.46, h2) * (0.52 + 0.48 * h1) * 0.86;

    gl_FragColor = vec4(depth, rim, clumps, 1.0);
  }
`;

export class SnowEngine {
  constructor(renderer) {
    this.renderer = renderer;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      CAMERA_CONFIG.fov,
      window.innerWidth / window.innerHeight,
      0.5,
      160
    );

    const pitchRad = THREE.MathUtils.degToRad(CAMERA_CONFIG.pitchDeg);
    this._baseLookZ = -CAMERA_CONFIG.height / Math.tan(pitchRad);
    this._baseNearTan = Math.tan(THREE.MathUtils.degToRad(CAMERA_CONFIG.pitchDeg + CAMERA_CONFIG.fov * 0.5));
    this.zoom = ZOOM_CONFIG.default;
    this._nearZ = 10.2;
    this._horizonMistStart = 22.0;
    this._horizonMistEnd = 27.1;
    this._horizonAlphaStart = 26.4;
    this._horizonAlphaEnd = 27.45;

    this._setupCamera();
    this._setupSceneLights();

    this.raycaster = new THREE.Raycaster();
    this.snowPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this._ndc = new THREE.Vector2();
    this._hitPoint = new THREE.Vector3();

    const maxTexSize =
      this.renderer.capabilities && this.renderer.capabilities.maxTextureSize
        ? this.renderer.capabilities.maxTextureSize
        : 2048;
    this.fboWidth = maxTexSize >= 4096 ? 4096 : 2048;
    this.fboHeight = BASE_FBO_HEIGHT;

    this._rtOptions = {
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      wrapS: THREE.ClampToEdgeWrapping,
      wrapT: THREE.ClampToEdgeWrapping,
      depthBuffer: false,
      stencilBuffer: false,
    };
    this.heightRT = new THREE.WebGLRenderTarget(this.fboWidth, this.fboHeight, this._rtOptions);
    this.backupRT = null;
    this.hasSnapshot = false;
    this.copyScene = null;
    this.copyMaterial = null;
    this.copyMesh = null;

    this.nightAmount = 0;
    this._dayHemiSky = new THREE.Color(0xffffff);
    this._nightHemiSky = new THREE.Color(0x8d9be0);
    this._dayHemiGround = new THREE.Color(0xb8cae0);
    this._nightHemiGround = new THREE.Color(0x3a4378);
    this._daySunColor = new THREE.Color(0xffffff);
    this._nightSunColor = new THREE.Color(0xa6b8ff);
    this._dayRimColor = new THREE.Color(0xc2d4ea);
    this._nightRimColor = new THREE.Color(0x5260a8);

    this.pendingStamps = [];
    this._setupStampPipeline();
    this._setupSky();
    this._setupSnowMesh();
    this._setupSnowfall();
    this.setZoom(this.zoom);

    this.clearSnow();
  }

  _setupCamera() {
    this._applyCameraZoom(this.zoom);
  }

  _applyCameraZoom(zoomValue) {
    const z = THREE.MathUtils.clamp(zoomValue, ZOOM_CONFIG.min, ZOOM_CONFIG.max);
    this.zoom = z;

    // Dolly camera along the calibrated 35deg look ray around the snowfield pivot (0, 0, _baseLookZ).
    // At z = 1.0 -> (0, 12.5, 0) exact Phase 1-3 framing; z < 1 zooms out for spacious writing; z > 1 zooms in.
    const inv = 1.0 / z;
    const camY = CAMERA_CONFIG.height * inv;
    const camZ = this._baseLookZ * (1.0 - inv);

    this.camera.position.set(0, camY, camZ);
    this.camera.lookAt(0, 0, this._baseLookZ);
    this.camera.updateMatrixWorld(true);

    // Keep foreground near-Z & horizon mist proportional so the sky stays ~16%-18% when zooming out
    // while never clipping existing far drawings when zooming in.
    const bottomWorldZ = camZ - camY / this._baseNearTan;
    this._nearZ = Math.max(2.5, -bottomWorldZ);

    const outZoom = Math.min(z, 1.0);
    const horizonEnd = THREE.MathUtils.clamp(
      -this._baseLookZ + 9.598 / outZoom,
      27.45,
      -SNOW_BOUNDS.zMin - 0.3
    );
    this._horizonAlphaEnd = horizonEnd;
    this._horizonAlphaStart = horizonEnd - 1.05;
    this._horizonMistEnd = horizonEnd - 0.35;
    this._horizonMistStart = horizonEnd - 5.45;

    if (this.snowMaterial) {
      this.snowMaterial.uniforms.uNearZ.value = this._nearZ;
      this.snowMaterial.uniforms.uHorizonMistStart.value = this._horizonMistStart;
      this.snowMaterial.uniforms.uHorizonMistEnd.value = this._horizonMistEnd;
      this.snowMaterial.uniforms.uHorizonAlphaStart.value = this._horizonAlphaStart;
      this.snowMaterial.uniforms.uHorizonAlphaEnd.value = this._horizonAlphaEnd;
    }
  }

  setZoom(zoomValue) {
    this._applyCameraZoom(zoomValue);
  }

  getZoom() {
    return this.zoom;
  }

  getHorizonEnd() {
    return this._horizonAlphaEnd;
  }

  _setupSceneLights() {
    // Soft winter morning lighting for 3D snow sculptures placed on the snowfield
    // Front-upper-left sun keeps cookie-cutter front faces bright gray-white snow
    // while extruded side edges hold soft cool blue-gray shadow faces.
    this.hemiLight = new THREE.HemisphereLight(0xffffff, 0xb8cae0, 1.55);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffffff, 1.25);
    this.sunLight.position.set(-14, 22, 16);
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0xc2d4ea, 0.40);
    this.rimLight.position.set(14, 10, -10);
    this.scene.add(this.rimLight);
  }

  _createStampMaterial(blendMode) {
    const config = {
      vertexShader: STAMP_VERTEX_SHADER,
      fragmentShader: STAMP_FRAGMENT_SHADER,
      uniforms: {
        uFieldOrigin: { value: new THREE.Vector2(SNOW_BOUNDS.xMin, SNOW_BOUNDS.zMin) },
        uFieldSize: { value: new THREE.Vector2(SNOW_BOUNDS.width, SNOW_BOUNDS.depth) },
      },
      depthTest: false,
      depthWrite: false,
      transparent: true,
      blending: THREE.CustomBlending,
    };

    if (blendMode === STAMP_BLEND.MAX) {
      config.blendEquation = THREE.MaxEquation;
      config.blendSrc = THREE.OneFactor;
      config.blendDst = THREE.OneFactor;
    } else if (blendMode === STAMP_BLEND.SCREEN) {
      // Screen blend: out = src + dst * (1 - src) -> overlapping paw prints merge & deepen smoothly!
      config.blendEquation = THREE.AddEquation;
      config.blendSrc = THREE.OneFactor;
      config.blendDst = THREE.OneMinusSrcColorFactor;
      config.blendEquationAlpha = THREE.MaxEquation;
      config.blendSrcAlpha = THREE.OneFactor;
      config.blendDstAlpha = THREE.OneFactor;
    } else {
      // Erase blend: out = dst * (1 - src.a) -> gradual multi-swipe recovery to flat snow!
      config.blendEquation = THREE.AddEquation;
      config.blendSrc = THREE.SrcAlphaFactor;
      config.blendDst = THREE.OneMinusSrcAlphaFactor;
      config.blendEquationAlpha = THREE.AddEquation;
      config.blendSrcAlpha = THREE.ZeroFactor;
      config.blendDstAlpha = THREE.OneFactor;
    }

    return new THREE.ShaderMaterial(config);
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

    this.stampMaterials = {
      [STAMP_BLEND.MAX]: this._createStampMaterial(STAMP_BLEND.MAX),
      [STAMP_BLEND.SCREEN]: this._createStampMaterial(STAMP_BLEND.SCREEN),
      [STAMP_BLEND.ERASE]: this._createStampMaterial(STAMP_BLEND.ERASE),
    };

    this.stampMesh = new THREE.Mesh(instancedGeo, this.stampMaterials[STAMP_BLEND.MAX]);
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
        uNight: { value: 0 },
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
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
    const meshWidth = 136.0;
    const meshDepth = SNOW_BOUNDS.depth + 6.0;
    const geo = new THREE.PlaneGeometry(meshWidth, meshDepth, 1, 1);
    geo.rotateX(-Math.PI / 2);

    const centerZ = (SNOW_BOUNDS.zMin - 1.5 + (SNOW_BOUNDS.zMax + 4.5)) * 0.5;

    this.snowMaterial = new THREE.ShaderMaterial({
      vertexShader: SNOW_VERTEX_SHADER,
      fragmentShader: SNOW_FRAGMENT_SHADER,
      uniforms: {
        uHeightMap: { value: this.heightRT.texture },
        uFieldOrigin: { value: new THREE.Vector2(SNOW_BOUNDS.xMin, SNOW_BOUNDS.zMin) },
        uFieldSize: { value: new THREE.Vector2(SNOW_BOUNDS.width, SNOW_BOUNDS.depth) },
        uTime: { value: 0 },
        uNight: { value: 0 },
        uNearZ: { value: this._nearZ },
        uHorizonMistStart: { value: this._horizonMistStart },
        uHorizonMistEnd: { value: this._horizonMistEnd },
        uHorizonAlphaStart: { value: this._horizonAlphaStart },
        uHorizonAlphaEnd: { value: this._horizonAlphaEnd },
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
    const isNarrowMobile = Math.min(window.innerWidth, window.innerHeight) <= 640;
    const count = isNarrowMobile ? 280 : 440;
    const positions = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    const phases = new Float32Array(count);
    const sizes = new Float32Array(count);

    let seed = 20261222;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (let i = 0; i < count; i++) {
      positions[i * 3 + 0] = (rand() - 0.5) * 66.0;
      positions[i * 3 + 1] = rand() * 22.0;
      positions[i * 3 + 2] = -2.0 - rand() * 34.0;

      speeds[i] = 0.50 + rand() * 0.60;
      phases[i] = rand() * Math.PI * 2.0;
      sizes[i] = 1.0 + rand() * 1.4;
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
        uNight: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
    });

    this.snowfallPoints = new THREE.Points(geo, this.snowfallMaterial);
    this.snowfallPoints.frustumCulled = false;
    this.snowfallPoints.renderOrder = 12;
    this.scene.add(this.snowfallPoints);
  }

  _ensureCopyPipeline() {
    if (!this.backupRT) {
      this.backupRT = new THREE.WebGLRenderTarget(this.fboWidth, this.fboHeight, this._rtOptions);
    }
    if (!this.copyScene) {
      this.copyScene = new THREE.Scene();
      const geo = new THREE.PlaneGeometry(2, 2);
      this.copyMaterial = new THREE.ShaderMaterial({
        vertexShader: COPY_VERTEX_SHADER,
        fragmentShader: COPY_FRAGMENT_SHADER,
        uniforms: {
          uSource: { value: null },
        },
        depthTest: false,
        depthWrite: false,
        blending: THREE.NoBlending,
      });
      this.copyMesh = new THREE.Mesh(geo, this.copyMaterial);
      this.copyMesh.frustumCulled = false;
      this.copyScene.add(this.copyMesh);
    }
  }

  _copyRenderTarget(srcRT, dstRT) {
    this._ensureCopyPipeline();
    const prevTarget = this.renderer.getRenderTarget();
    const prevAutoClear = this.renderer.autoClear;

    this.copyMaterial.uniforms.uSource.value = srcRT.texture;
    this.renderer.setRenderTarget(dstRT);
    this.renderer.autoClear = false;
    this.renderer.render(this.copyScene, this.stampCamera);

    this.renderer.autoClear = prevAutoClear;
    this.renderer.setRenderTarget(prevTarget);
  }

  snapshotHeightmap() {
    this.flushStamps();
    this._ensureCopyPipeline();
    this._copyRenderTarget(this.heightRT, this.backupRT);
    this.hasSnapshot = true;
  }

  restoreHeightmap() {
    if (!this.hasSnapshot || !this.backupRT) return false;
    this.pendingStamps.length = 0;
    this._copyRenderTarget(this.backupRT, this.heightRT);
    this.hasSnapshot = false;
    return true;
  }

  clearSnapshot() {
    this.hasSnapshot = false;
  }

  setNight(value) {
    const v = THREE.MathUtils.clamp(value, 0, 1);
    this.nightAmount = v;
    this.skyMaterial.uniforms.uNight.value = v;
    this.snowMaterial.uniforms.uNight.value = v;
    this.snowfallMaterial.uniforms.uNight.value = v;

    this.hemiLight.color.copy(this._dayHemiSky).lerp(this._nightHemiSky, v);
    this.hemiLight.groundColor.copy(this._dayHemiGround).lerp(this._nightHemiGround, v);
    this.hemiLight.intensity = THREE.MathUtils.lerp(1.55, 0.72, v);

    this.sunLight.color.copy(this._daySunColor).lerp(this._nightSunColor, v);
    this.sunLight.intensity = THREE.MathUtils.lerp(1.25, 0.56, v);

    this.rimLight.color.copy(this._dayRimColor).lerp(this._nightRimColor, v);
    this.rimLight.intensity = THREE.MathUtils.lerp(0.40, 0.28, v);
  }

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
    const farLimitZ = Math.max(SNOW_BOUNDS.zMin + 0.4, -this._horizonAlphaStart);
    const inSnow =
      z >= farLimitZ &&
      z <= SNOW_BOUNDS.zMax &&
      x >= SNOW_BOUNDS.xMin &&
      x <= SNOW_BOUNDS.xMax;

    const spanZ = Math.max(this._horizonAlphaEnd - this._nearZ, 1.0);
    const depthFactor = THREE.MathUtils.clamp((-z - this._nearZ) / spanZ, 0, 1);

    return { x, z, depthFactor, inSnow };
  }

  /**
   * Queues a single heightmap stamp with explicit blend mode.
   */
  queueStamp(
    x,
    z,
    radius = 0.175,
    pressure = 1.0,
    toolId = STAMP_TOOLS.FINGER,
    blendMode = STAMP_BLEND.MAX,
    angle = 0
  ) {
    this.pendingStamps.push({ x, z, radius, pressure, toolId, blendMode, angle });
  }

  /**
   * Continuously interpolates a stroke segment from (x0, z0) to (x1, z1) so rapid
   * drags never break or skip dots.
   */
  queueStrokeSegment(
    x0,
    z0,
    x1,
    z1,
    radius = 0.175,
    pressure = 1.0,
    toolId = STAMP_TOOLS.FINGER,
    blendMode = STAMP_BLEND.MAX,
    stepRatio = 0.22
  ) {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const dist = Math.hypot(dx, dz);

    const stepSize = Math.max(radius * stepRatio, 0.024);
    const steps = Math.max(1, Math.ceil(dist / stepSize));
    const angle = dist > 0.0001 ? Math.atan2(dz, dx) : 0;

    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      this.queueStamp(
        x0 + dx * t,
        z0 + dz * t,
        radius,
        pressure,
        toolId,
        blendMode,
        angle
      );
    }
  }

  /**
   * Flushes queued stamps into the 2048x2048 heightmap FBO while preserving exact
   * chronological ordering across MAX, SCREEN, and ERASE blend modes.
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
      const currentBlend = this.pendingStamps[offset].blendMode;
      let runEnd = offset + 1;
      while (
        runEnd < total &&
        runEnd - offset < MAX_STAMPS_PER_BATCH &&
        this.pendingStamps[runEnd].blendMode === currentBlend
      ) {
        runEnd++;
      }

      const batchCount = runEnd - offset;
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

      this.stampMesh.material = this.stampMaterials[currentBlend];
      this.stampMesh.geometry.instanceCount = batchCount;
      this.stampDataAttr.needsUpdate = true;
      this.stampMetaAttr.needsUpdate = true;

      this.renderer.render(this.stampScene, this.stampCamera);
      offset = runEnd;
    }

    this.pendingStamps.length = 0;
    this.renderer.autoClear = prevAutoClear;
    this.renderer.setRenderTarget(prevTarget);
  }

  _ensureTextStampPipeline() {
    if (this.textStampScene) return;
    this.textStampScene = new THREE.Scene();
    const geo = new THREE.PlaneGeometry(1, 1);
    this.textStampMaterial = new THREE.ShaderMaterial({
      vertexShader: TEXT_STAMP_VERTEX_SHADER,
      fragmentShader: TEXT_STAMP_FRAGMENT_SHADER,
      uniforms: {
        uFieldOrigin: { value: new THREE.Vector2(SNOW_BOUNDS.xMin, SNOW_BOUNDS.zMin) },
        uFieldSize: { value: new THREE.Vector2(SNOW_BOUNDS.width, SNOW_BOUNDS.depth) },
        uCenter: { value: new THREE.Vector2(0, -17) },
        uStampSize: { value: new THREE.Vector2(4, 2) },
        uCosA: { value: 1 },
        uSinA: { value: 0 },
        uTextField: { value: null },
      },
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
      transparent: true,
      blending: THREE.CustomBlending,
      blendEquation: THREE.MaxEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
    });
    this.textStampMesh = new THREE.Mesh(geo, this.textStampMaterial);
    this.textStampMesh.frustumCulled = false;
    this.textStampScene.add(this.textStampMesh);
  }

  /**
   * Stamps a precomputed RGBA (depth, rim, crumbZone) text DataTexture directly into
   * the GPU snow heightmap FBO at (centerX, centerZ) rotated by angleRad.
   */
  stampTextField({ texture, centerX, centerZ, worldWidth, worldHeight, angleRad = 0 }) {
    if (!texture || worldWidth <= 0 || worldHeight <= 0) return;
    this.flushStamps();
    this._ensureTextStampPipeline();

    const u = this.textStampMaterial.uniforms;
    u.uCenter.value.set(centerX, centerZ);
    u.uStampSize.value.set(worldWidth, worldHeight);
    u.uCosA.value = Math.cos(angleRad);
    u.uSinA.value = Math.sin(angleRad);
    u.uTextField.value = texture;

    const prevTarget = this.renderer.getRenderTarget();
    const prevAutoClear = this.renderer.autoClear;

    this.renderer.setRenderTarget(this.heightRT);
    this.renderer.autoClear = false;
    this.renderer.render(this.textStampScene, this.stampCamera);

    u.uTextField.value = null;
    this.renderer.autoClear = prevAutoClear;
    this.renderer.setRenderTarget(prevTarget);
  }

  resize(width, height, pixelRatio) {
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.skyMaterial.uniforms.uResolution.value.set(width, height);
    this.skyMaterial.uniforms.uPixelRatio.value = pixelRatio;
    this.snowfallMaterial.uniforms.uPixelRatio.value = pixelRatio;
  }

  update(elapsedTime) {
    this.flushStamps();
    this.skyMaterial.uniforms.uTime.value = elapsedTime;
    this.snowMaterial.uniforms.uTime.value = elapsedTime;
    this.snowfallMaterial.uniforms.uTime.value = elapsedTime;
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.heightRT.dispose();
    if (this.backupRT) {
      this.backupRT.dispose();
      this.backupRT = null;
    }
    if (this.copyMesh) {
      this.copyMesh.geometry.dispose();
      this.copyMaterial.dispose();
      this.copyMesh = null;
      this.copyMaterial = null;
      this.copyScene = null;
    }
    if (this.textStampMesh) {
      this.textStampMesh.geometry.dispose();
      this.textStampMaterial.dispose();
      this.textStampMesh = null;
      this.textStampMaterial = null;
      this.textStampScene = null;
    }
    this.stampMesh.geometry.dispose();
    Object.values(this.stampMaterials).forEach((m) => m.dispose());
    this.skyMesh.geometry.dispose();
    this.skyMaterial.dispose();
    this.snowMesh.geometry.dispose();
    this.snowMaterial.dispose();
    this.snowfallPoints.geometry.dispose();
    this.snowfallMaterial.dispose();
  }
}
