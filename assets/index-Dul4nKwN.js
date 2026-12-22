import{A as e,B as t,C as n,D as r,E as i,F as a,G as o,H as s,I as c,J as l,K as u,L as d,M as f,N as p,O as m,P as h,R as g,S as _,T as v,U as y,V as b,W as x,X as S,Y as C,_ as w,a as T,b as E,c as D,d as O,f as k,g as ee,h as A,i as j,j as M,k as N,l as te,m as ne,n as P,o as F,p as I,q as L,r as R,s as re,t as ie,u as ae,v as z,w as oe,x as se,y as B,z as ce}from"./three-PK4uqi3n.js";(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))t(e);new MutationObserver(e=>{for(let n of e)if(n.type===`childList`)for(let e of n.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&t(e)}).observe(document,{childList:!0,subtree:!0});function t(e){var t;if(e.ep)return;e.ep=!0;let n=(t={},e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t);fetch(e.href,n)}})();var le=2048,ue=512,V={min:.48,max:1.6,default:1},H={FINGER:0,MITTEN:1,TWIG:2,CAT_PAW:3,DOG_PAW:4,PAW_DRAG:5,PIGEON_STAMP:6,ERASER:7,SCULPTURE_BASE:8},U={MAX:0,SCREEN:1,ERASE:2},W={fov:30,height:12.5,pitchDeg:35},G={width:64,zMin:-36.5,zMax:-2.5,get depth(){return this.zMax-this.zMin},get xMin(){return-this.width*.5},get xMax(){return this.width*.5}},de=`
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.9999, 1.0);
  }
`,et=`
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
`,tt=`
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
`,nt=`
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
`,rt=`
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
`,it=`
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
`,K=`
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
`,at=`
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
`,ot=`
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`,st=`
  precision highp float;
  uniform sampler2D uSource;
  varying vec2 vUv;
  void main() {
    gl_FragColor = texture2D(uSource, vUv);
  }
`,ct=`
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
`,lt=`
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
`,ut=class{constructor(e){this.renderer=e,this.scene=new b,this.camera=new p(W.fov,window.innerWidth/window.innerHeight,.5,160);let t=i.degToRad(W.pitchDeg);this._baseLookZ=-W.height/Math.tan(t),this._baseNearTan=Math.tan(i.degToRad(W.pitchDeg+W.fov*.5)),this.zoom=V.default,this._nearZ=10.2,this._horizonMistStart=22,this._horizonMistEnd=27.1,this._horizonAlphaStart=26.4,this._horizonAlphaEnd=27.45,this._setupCamera(),this._setupSceneLights(),this.raycaster=new g,this.snowPlane=new h(new C(0,1,0),0),this._ndc=new l,this._hitPoint=new C;let n=this.renderer.capabilities&&this.renderer.capabilities.maxTextureSize?this.renderer.capabilities.maxTextureSize:2048;this.fboWidth=n>=4096?4096:2048,this.fboHeight=le,this._rtOptions={format:d,type:L,minFilter:v,magFilter:v,wrapS:te,wrapT:te,depthBuffer:!1,stencilBuffer:!1},this.heightRT=new S(this.fboWidth,this.fboHeight,this._rtOptions),this.backupRT=null,this.hasSnapshot=!1,this.copyScene=null,this.copyMaterial=null,this.copyMesh=null,this.nightAmount=0,this._dayHemiSky=new O(0xffffff),this._nightHemiSky=new O(9280480),this._dayHemiGround=new O(0xb8cae0),this._nightHemiGround=new O(3818360),this._daySunColor=new O(0xffffff),this._nightSunColor=new O(0xa6b8ff),this._dayRimColor=new O(0xc2d4ea),this._nightRimColor=new O(5398696),this.pendingStamps=[],this._setupStampPipeline(),this._setupSky(),this._setupSnowMesh(),this._setupSnowfall(),this.setZoom(this.zoom),this.clearSnow()}_setupCamera(){this._applyCameraZoom(this.zoom)}_applyCameraZoom(e){let t=i.clamp(e,V.min,V.max);this.zoom=t;let n=1/t,r=W.height*n,a=this._baseLookZ*(1-n);this.camera.position.set(0,r,a),this.camera.lookAt(0,0,this._baseLookZ),this.camera.updateMatrixWorld(!0);let o=a-r/this._baseNearTan;this._nearZ=Math.max(2.5,-o);let s=Math.min(t,1),c=i.clamp(-this._baseLookZ+9.598/s,27.45,-G.zMin-.3);this._horizonAlphaEnd=c,this._horizonAlphaStart=c-1.05,this._horizonMistEnd=c-.35,this._horizonMistStart=c-5.45,this.snowMaterial&&(this.snowMaterial.uniforms.uNearZ.value=this._nearZ,this.snowMaterial.uniforms.uHorizonMistStart.value=this._horizonMistStart,this.snowMaterial.uniforms.uHorizonMistEnd.value=this._horizonMistEnd,this.snowMaterial.uniforms.uHorizonAlphaStart.value=this._horizonAlphaStart,this.snowMaterial.uniforms.uHorizonAlphaEnd.value=this._horizonAlphaEnd)}setZoom(e){this._applyCameraZoom(e)}getZoom(){return this.zoom}getHorizonEnd(){return this._horizonAlphaEnd}_setupSceneLights(){this.hemiLight=new se(0xffffff,0xb8cae0,1.55),this.scene.add(this.hemiLight),this.sunLight=new A(0xffffff,1.25),this.sunLight.position.set(-14,22,16),this.scene.add(this.sunLight),this.rimLight=new A(0xc2d4ea,.4),this.rimLight.position.set(14,10,-10),this.scene.add(this.rimLight)}_createStampMaterial(e){let t={vertexShader:tt,fragmentShader:nt,uniforms:{uFieldOrigin:{value:new l(G.xMin,G.zMin)},uFieldSize:{value:new l(G.width,G.depth)}},depthTest:!1,depthWrite:!1,transparent:!0,blending:5};return e===U.MAX?(t.blendEquation=104,t.blendSrc=201,t.blendDst=201):e===U.SCREEN?(t.blendEquation=100,t.blendSrc=201,t.blendDst=203,t.blendEquationAlpha=104,t.blendSrcAlpha=201,t.blendDstAlpha=201):(t.blendEquation=100,t.blendSrc=204,t.blendDst=205,t.blendEquationAlpha=100,t.blendSrcAlpha=200,t.blendDstAlpha=201),new s(t)}_setupStampPipeline(){this.stampScene=new b,this.stampCamera=new f(-1,1,1,-1,-1,1);let e=new a(1,1),t=new oe;t.index=e.index,t.attributes.position=e.attributes.position,this.stampDataArray=new Float32Array(ue*4),this.stampMetaArray=new Float32Array(ue*4),this.stampDataAttr=new n(this.stampDataArray,4),this.stampDataAttr.setUsage(w),this.stampMetaAttr=new n(this.stampMetaArray,4),this.stampMetaAttr.setUsage(w),t.setAttribute(`aStampData`,this.stampDataAttr),t.setAttribute(`aStampMeta`,this.stampMetaAttr),t.instanceCount=0,this.stampMaterials={[U.MAX]:this._createStampMaterial(U.MAX),[U.SCREEN]:this._createStampMaterial(U.SCREEN),[U.ERASE]:this._createStampMaterial(U.ERASE)},this.stampMesh=new r(t,this.stampMaterials[U.MAX]),this.stampMesh.frustumCulled=!1,this.stampScene.add(this.stampMesh)}_setupSky(){let e=new a(2,2);this.skyMaterial=new s({vertexShader:de,fragmentShader:et,uniforms:{uResolution:{value:new l(window.innerWidth,window.innerHeight)},uNight:{value:0},uTime:{value:0},uPixelRatio:{value:Math.min(window.devicePixelRatio||1,2)}},depthTest:!1,depthWrite:!1}),this.skyMesh=new r(e,this.skyMaterial),this.skyMesh.frustumCulled=!1,this.skyMesh.renderOrder=-10,this.scene.add(this.skyMesh)}_setupSnowMesh(){let e=G.depth+6,t=new a(136,e,1,1);t.rotateX(-Math.PI/2);let n=(G.zMin-1.5+(G.zMax+4.5))*.5;this.snowMaterial=new s({vertexShader:rt,fragmentShader:it,uniforms:{uHeightMap:{value:this.heightRT.texture},uFieldOrigin:{value:new l(G.xMin,G.zMin)},uFieldSize:{value:new l(G.width,G.depth)},uTime:{value:0},uNight:{value:0},uNearZ:{value:this._nearZ},uHorizonMistStart:{value:this._horizonMistStart},uHorizonMistEnd:{value:this._horizonMistEnd},uHorizonAlphaStart:{value:this._horizonAlphaStart},uHorizonAlphaEnd:{value:this._horizonAlphaEnd}},transparent:!0,depthWrite:!0}),this.snowMesh=new r(t,this.snowMaterial),this.snowMesh.position.set(0,0,n),this.snowMesh.renderOrder=0,this.scene.add(this.snowMesh)}_setupSnowfall(){let e=Math.min(window.innerWidth,window.innerHeight)<=640?280:440,t=new Float32Array(e*3),n=new Float32Array(e),r=new Float32Array(e),i=new Float32Array(e),a=20261222,o=()=>(a=a*1664525+0x3c6ef35f>>>0)/4294967296;for(let a=0;a<e;a++)t[a*3+0]=(o()-.5)*66,t[a*3+1]=o()*22,t[a*3+2]=-2-o()*34,n[a]=.5+o()*.6,r[a]=o()*Math.PI*2,i[a]=1+o()*1.4;let l=new T;l.setAttribute(`position`,new j(t,3)),l.setAttribute(`aSpeed`,new j(n,1)),l.setAttribute(`aPhase`,new j(r,1)),l.setAttribute(`aSize`,new j(i,1)),this.snowfallMaterial=new s({vertexShader:K,fragmentShader:at,uniforms:{uTime:{value:0},uPixelRatio:{value:Math.min(window.devicePixelRatio||1,2)},uNight:{value:0}},transparent:!0,depthWrite:!1}),this.snowfallPoints=new c(l,this.snowfallMaterial),this.snowfallPoints.frustumCulled=!1,this.snowfallPoints.renderOrder=12,this.scene.add(this.snowfallPoints)}_ensureCopyPipeline(){if(this.backupRT||=new S(this.fboWidth,this.fboHeight,this._rtOptions),!this.copyScene){this.copyScene=new b;let e=new a(2,2);this.copyMaterial=new s({vertexShader:ot,fragmentShader:st,uniforms:{uSource:{value:null}},depthTest:!1,depthWrite:!1,blending:0}),this.copyMesh=new r(e,this.copyMaterial),this.copyMesh.frustumCulled=!1,this.copyScene.add(this.copyMesh)}}_copyRenderTarget(e,t){this._ensureCopyPipeline();let n=this.renderer.getRenderTarget(),r=this.renderer.autoClear;this.copyMaterial.uniforms.uSource.value=e.texture,this.renderer.setRenderTarget(t),this.renderer.autoClear=!1,this.renderer.render(this.copyScene,this.stampCamera),this.renderer.autoClear=r,this.renderer.setRenderTarget(n)}snapshotHeightmap(){this.flushStamps(),this._ensureCopyPipeline(),this._copyRenderTarget(this.heightRT,this.backupRT),this.hasSnapshot=!0}restoreHeightmap(){return!this.hasSnapshot||!this.backupRT?!1:(this.pendingStamps.length=0,this._copyRenderTarget(this.backupRT,this.heightRT),this.hasSnapshot=!1,!0)}clearSnapshot(){this.hasSnapshot=!1}setNight(e){let t=i.clamp(e,0,1);this.nightAmount=t,this.skyMaterial.uniforms.uNight.value=t,this.snowMaterial.uniforms.uNight.value=t,this.snowfallMaterial.uniforms.uNight.value=t,this.hemiLight.color.copy(this._dayHemiSky).lerp(this._nightHemiSky,t),this.hemiLight.groundColor.copy(this._dayHemiGround).lerp(this._nightHemiGround,t),this.hemiLight.intensity=i.lerp(1.55,.72,t),this.sunLight.color.copy(this._daySunColor).lerp(this._nightSunColor,t),this.sunLight.intensity=i.lerp(1.25,.56,t),this.rimLight.color.copy(this._dayRimColor).lerp(this._nightRimColor,t),this.rimLight.intensity=i.lerp(.4,.28,t)}clearSnow(){let e=this.renderer.getRenderTarget(),t=new O;this.renderer.getClearColor(t);let n=this.renderer.getClearAlpha();this.renderer.setRenderTarget(this.heightRT),this.renderer.setClearColor(0,0),this.renderer.clear(!0,!1,!1),this.renderer.setRenderTarget(e),this.renderer.setClearColor(t,n),this.pendingStamps.length=0}screenToSnow(e,t,n,r){this._ndc.x=e/n*2-1,this._ndc.y=-(t/r)*2+1,this.raycaster.setFromCamera(this._ndc,this.camera);let a=this.raycaster.ray.intersectPlane(this.snowPlane,this._hitPoint);if(!a)return null;let o=a.x,s=a.z,c=s>=Math.max(G.zMin+.4,-this._horizonAlphaStart)&&s<=G.zMax&&o>=G.xMin&&o<=G.xMax,l=Math.max(this._horizonAlphaEnd-this._nearZ,1);return{x:o,z:s,depthFactor:i.clamp((-s-this._nearZ)/l,0,1),inSnow:c}}queueStamp(e,t,n=.175,r=1,i=H.FINGER,a=U.MAX,o=0){this.pendingStamps.push({x:e,z:t,radius:n,pressure:r,toolId:i,blendMode:a,angle:o})}queueStrokeSegment(e,t,n,r,i=.175,a=1,o=H.FINGER,s=U.MAX,c=.22){let l=n-e,u=r-t,d=Math.hypot(l,u),f=Math.max(i*c,.024),p=Math.max(1,Math.ceil(d/f)),m=d>1e-4?Math.atan2(u,l):0;for(let n=1;n<=p;n++){let r=n/p;this.queueStamp(e+l*r,t+u*r,i,a,o,s,m)}}flushStamps(){let e=this.pendingStamps.length;if(e===0)return;let t=this.renderer.getRenderTarget(),n=this.renderer.autoClear;this.renderer.setRenderTarget(this.heightRT),this.renderer.autoClear=!1;let r=0;for(;r<e;){let t=this.pendingStamps[r].blendMode,n=r+1;for(;n<e&&n-r<ue&&this.pendingStamps[n].blendMode===t;)n++;let i=n-r;for(let e=0;e<i;e++){let t=this.pendingStamps[r+e],n=e*4;this.stampDataArray[n+0]=t.x,this.stampDataArray[n+1]=t.z,this.stampDataArray[n+2]=t.radius,this.stampDataArray[n+3]=t.pressure,this.stampMetaArray[n+0]=t.toolId,this.stampMetaArray[n+1]=t.angle,this.stampMetaArray[n+2]=0,this.stampMetaArray[n+3]=0}this.stampMesh.material=this.stampMaterials[t],this.stampMesh.geometry.instanceCount=i,this.stampDataAttr.needsUpdate=!0,this.stampMetaAttr.needsUpdate=!0,this.renderer.render(this.stampScene,this.stampCamera),r=n}this.pendingStamps.length=0,this.renderer.autoClear=n,this.renderer.setRenderTarget(t)}_ensureTextStampPipeline(){if(this.textStampScene)return;this.textStampScene=new b;let e=new a(1,1);this.textStampMaterial=new s({vertexShader:ct,fragmentShader:lt,uniforms:{uFieldOrigin:{value:new l(G.xMin,G.zMin)},uFieldSize:{value:new l(G.width,G.depth)},uCenter:{value:new l(0,-17)},uStampSize:{value:new l(4,2)},uCosA:{value:1},uSinA:{value:0},uTextField:{value:null}},depthTest:!1,depthWrite:!1,side:2,transparent:!0,blending:5,blendEquation:104,blendSrc:201,blendDst:201}),this.textStampMesh=new r(e,this.textStampMaterial),this.textStampMesh.frustumCulled=!1,this.textStampScene.add(this.textStampMesh)}stampTextField({texture:e,centerX:t,centerZ:n,worldWidth:r,worldHeight:i,angleRad:a=0}){if(!e||r<=0||i<=0)return;this.flushStamps(),this._ensureTextStampPipeline();let o=this.textStampMaterial.uniforms;o.uCenter.value.set(t,n),o.uStampSize.value.set(r,i),o.uCosA.value=Math.cos(a),o.uSinA.value=Math.sin(a),o.uTextField.value=e;let s=this.renderer.getRenderTarget(),c=this.renderer.autoClear;this.renderer.setRenderTarget(this.heightRT),this.renderer.autoClear=!1,this.renderer.render(this.textStampScene,this.stampCamera),o.uTextField.value=null,this.renderer.autoClear=c,this.renderer.setRenderTarget(s)}resize(e,t,n){this.camera.aspect=e/t,this.camera.updateProjectionMatrix(),this.skyMaterial.uniforms.uResolution.value.set(e,t),this.skyMaterial.uniforms.uPixelRatio.value=n,this.snowfallMaterial.uniforms.uPixelRatio.value=n}update(e){this.flushStamps(),this.skyMaterial.uniforms.uTime.value=e,this.snowMaterial.uniforms.uTime.value=e,this.snowfallMaterial.uniforms.uTime.value=e}render(){this.renderer.render(this.scene,this.camera)}dispose(){this.heightRT.dispose(),this.backupRT&&=(this.backupRT.dispose(),null),this.copyMesh&&(this.copyMesh.geometry.dispose(),this.copyMaterial.dispose(),this.copyMesh=null,this.copyMaterial=null,this.copyScene=null),this.textStampMesh&&(this.textStampMesh.geometry.dispose(),this.textStampMaterial.dispose(),this.textStampMesh=null,this.textStampMaterial=null,this.textStampScene=null),this.stampMesh.geometry.dispose(),Object.values(this.stampMaterials).forEach(e=>e.dispose()),this.skyMesh.geometry.dispose(),this.skyMaterial.dispose(),this.snowMesh.geometry.dispose(),this.snowMaterial.dispose(),this.snowfallPoints.geometry.dispose(),this.snowfallMaterial.dispose()}};function dt(e,t,n){return Math.max(t,Math.min(n,e))}function en(n,r,i){let a=document.createElement(`canvas`);a.width=n,a.height=r;let o=a.getContext(`2d`);o.imageSmoothingEnabled=!1,i(o,n,r);let s=new F(a);return s.colorSpace=t,s.minFilter=e,s.magFilter=e,s.generateMipmaps=!1,s.needsUpdate=!0,s}function tn(){return en(64,64,(e,t,n)=>{e.fillStyle=`#F6F7FA`,e.fillRect(0,0,t,n),e.fillStyle=`#86AED6`,e.fillRect(0,0,22,n),e.fillRect(58,0,6,n),e.fillStyle=`#739DC9`,e.fillRect(6,0,10,n);let r=7319,i=()=>(r=r*1664525+0x3c6ef35f>>>0)/4294967296;for(let r=0;r<n;r++)for(let n=0;n<t;n++){let t=i();t<.09?(e.fillStyle=`rgba(130, 155, 185, 0.14)`,e.fillRect(n,r,1,1)):t>.92&&(e.fillStyle=`rgba(255, 255, 255, 0.35)`,e.fillRect(n,r,1,1))}e.fillStyle=`#F3A280`;for(let t=0;t<5;t++){let n=31+t*5;e.fillRect(22,n,8,3),e.fillRect(26,n+1,7,2),e.fillStyle=`#E88B66`,e.fillRect(23,n+1,5,1),e.fillStyle=`#F3A280`}e.fillStyle=`#E69170`,e.fillRect(25,4,2,7),e.fillRect(23,12,3,2)})}function nn(){return en(32,24,(e,t,n)=>{e.fillStyle=`#9BA6A0`,e.fillRect(0,0,t,n),e.fillStyle=`#CBE7D8`,e.fillRect(2,2,t-4,n-4),e.fillStyle=`#D9F0E4`,e.fillRect(4,3,t-8,n-7),e.fillStyle=`#7E8C86`,e.fillRect(0,0,2,2),e.fillRect(t-2,0,2,2),e.fillRect(0,n-2,2,2),e.fillRect(t-2,n-2,2,2),e.fillStyle=`#522C18`,e.fillRect(6,9,4,4),e.fillRect(22,9,4,4),e.fillStyle=`#9B562A`,e.fillRect(7,10,1,1),e.fillRect(23,10,1,1),e.fillStyle=`#8B4D27`,e.fillRect(13,13,6,2)})}function rn(){return en(16,16,e=>{e.fillStyle=`#4E9F24`,e.fillRect(0,0,16,16),e.fillStyle=`#F5F7F2`,e.fillRect(2,2,12,12),e.fillStyle=`#8ED648`,e.fillRect(3,3,10,10),e.fillStyle=`#F5F7F2`,e.fillRect(7,3,2,10),e.fillRect(3,7,10,2)})}function q(e){return new N({roughness:.86,metalness:.02,flatShading:!0,...e})}function an(e){let{bodyMat:t,tailMat:n,mintMat:i,faceMat:a,limeMat:o,whiteMat:s,cutMat:c}=e,l=new E,u=[],d=e=>(u.push(e),e),f=(e,n,i,a,o,s,l)=>{let u=d(new I(e,n,i,10,1,!0)),f=u.attributes.uv;for(let e=0;e<f.count;e++){let t=f.getY(e);f.setY(e,a+(o-a)*t)}f.needsUpdate=!0;let p=new E,m=new r(u,t);if(m.rotation.y=Math.PI*.55,m.scale.set(1,1,.72),p.add(m),s){let e=d(new D(n*.98,10));e.rotateX(Math.PI*.5);let t=new r(e,c);t.position.y=-i*.5,t.scale.set(1,1,.72),p.add(t)}if(l){let t=d(new D(e*.98,10));t.rotateX(-Math.PI*.5);let n=new r(t,c);n.position.y=i*.5,n.scale.set(1,1,.72),p.add(n)}return p},p=new E,m=f(.115,.068,.17,0,.14,!1,!0);m.position.y=-.5,p.add(m);let h=d(new k(.105,.28,5)),g=new r(h,n);g.scale.set(1,1,.36),g.position.set(-.075,-.66,0),g.rotation.z=-.46,p.add(g);let _=new r(h,n);_.scale.set(1,1,.36),_.position.set(.075,-.66,0),_.rotation.z=.46,p.add(_),l.add(p);let v=new E,b=f(.205,.115,.34,.14,.43,!0,!0);b.position.y=-.25,v.add(b);let x=d(new I(.095,.095,.036,8,1,!1,0,Math.PI));x.rotateX(Math.PI*.5);let S=new r(x,o);S.position.set(-.155,-.24,.09),S.rotation.set(.15,-.35,1.25),v.add(S);let C=d(new y(.062,7,6)),w=new r(C,s);w.scale.set(1.05,.92,.65),w.position.set(-.125,-.34,.115),v.add(w),l.add(v);let T=new E,O=f(.115,.2,.25,.75,.94,!0,!1);O.position.y=.42,T.add(O);let ee=d(new k(.115,.22,10)),A=ee.attributes.uv;for(let e=0;e<A.count;e++)A.setY(e,.93+.07*A.getY(e));A.needsUpdate=!0;let j=new r(ee,t);j.rotation.y=Math.PI*.55,j.scale.set(1,1,.72),j.position.y=.65,T.add(j),l.add(T);let M=new E,N=f(.2,.205,.38,.43,.75,!0,!0);N.position.y=.11,M.add(N);let te=d(new R(.25,.175,.055)),ne=new r(te,[i,i,i,i,a,i]);ne.position.set(-.015,.21,.145),M.add(ne);let P=d(new R(.088,.105,.075)),F=new r(P,i);F.position.set(-.095,.065,.162),F.rotation.set(.12,.08,.08),M.add(F);let L=new r(P,i);return L.position.set(.068,.065,.162),L.rotation.set(.12,-.08,-.08),M.add(L),l.add(M),{root:l,sections:[p,v,T,M],geometries:u}}function on(){let e=tn(),t=nn(),n=rn(),r={bodyMat:q({map:e,roughness:.88}),tailMat:q({color:0xb9cde4,roughness:.88}),mintMat:q({color:0xcbe7d8,roughness:.88}),faceMat:q({map:t,roughness:.86}),limeMat:q({map:n,roughness:.84}),whiteMat:q({color:0xf7f8fb,roughness:.92}),cutMat:q({color:0xf4e0c8,roughness:.9})},i=new E,a=new E,o=an(r);return o.root.scale.setScalar(1.42),a.add(o.root),a.rotation.set(.18,-.22,-.52),a.position.set(.04,.02,0),i.add(a),i.userData={rig:a,baseRot:new z(.18,-.22,-.52),basePos:new C(.04,.02,0),anchorX:.04,anchorY:-.04,baseSize:130,hasTapBounce:!0},i}var sn=class{constructor(e,t){this.scene=e,this.camera=t,this.bodyTex=tn(),this.faceTex=nn(),this.limeTex=rn(),this.sharedMats={bodyMat:q({map:this.bodyTex,roughness:.88}),tailMat:q({color:0xb9cde4,roughness:.88}),mintMat:q({color:0xcbe7d8,roughness:.88}),faceMat:q({map:this.faceTex,roughness:.86}),limeMat:q({map:this.limeTex,roughness:.84}),whiteMat:q({color:0xf7f8fb,roughness:.92}),cutMat:q({color:0xf4e0c8,roughness:.9})},this.shadowGeo=new D(.36,14),this.shadowGeo.rotateX(-Math.PI/2),this.dayShadowColor=new O(8953272),this.nightShadowColor=new O(2370647),this.shadowMat=new m({color:8953272,transparent:!0,opacity:.26,depthWrite:!1}),this.crumbGeo=new R(.048,.048,.048),this.crumbColors=[0xf3a280,8826582,0xf6f7fa,0xcbe7d8,9360968],this.activeCrumbBursts=[],this.activeFish=null,this.cooldownUnlockDelay=0,this.onCooldownChange=null,this._lastLocked=!1}setNight(e){let t=dt(e,0,1);this.shadowMat.color.copy(this.dayShadowColor).lerp(this.nightShadowColor,t)}hasActiveFish(){return this.activeFish!==null}canThrow(){return this.activeFish===null&&this.cooldownUnlockDelay<=0}_notifyCooldownIfChanged(){let e=!this.canThrow();e!==this._lastLocked&&(this._lastLocked=e,typeof this.onCooldownChange==`function`&&this.onCooldownChange(e))}_clampLandingTarget(e,t){let n=dt(t,-21.2,-10.2),r=this.camera.position,a=Math.hypot(r.y,r.z-n),o=Math.tan(i.degToRad(this.camera.fov)*.5)*a*this.camera.aspect,s=Math.max(.75,o*.12),c=Math.max(.6,Math.min(12.5,o-s));return{x:dt(e,-c,c),z:n}}throwFish(e,t,n){if(!this.canThrow())return!1;let i=this._clampLandingTarget(e,t),a=this.camera.position.z,o=i.x*.35+(Math.random()-.5)*.6,s=Math.min(-8.6,a-2.6),c=.54,l=(i.x-o)/c,u=(i.z-s)/c,d=an(this.sharedMats),f=new E;f.position.set(o,3.5,s),d.root.scale.setScalar(.56),d.root.rotation.set(-Math.PI*.5,0,Math.PI*.35),d.root.traverse(e=>{e.isMesh&&(e.renderOrder=6)}),f.add(d.root),this.scene.add(f);let p=new r(this.shadowGeo,this.shadowMat);return p.scale.set(1.35,1,.65),p.position.set(o+.08,.013,s+.08),p.renderOrder=2,this.scene.add(p),this.activeFish={group:f,meshRoot:d.root,sections:d.sections,geometries:d.geometries,shadow:p,pos:f.position,vel:new C(l,.1929629629629639,u),gravity:-24,restHeight:.105,collisionRadius:.34,rotX:-Math.PI*.5+.8,rotY:0,rotZ:Math.PI*.35,angVelX:7.5,angVelZ:5.2,bounces:0,settled:!1,bitesTaken:0,maxBites:4,biteRecoil:0,onBounceSound:typeof n==`function`?n:null},this._notifyCooldownIfChanged(),!0}getFishTarget(){return this.activeFish?{x:this.activeFish.pos.x,y:this.activeFish.pos.y,z:this.activeFish.pos.z,settled:this.activeFish.settled,bounces:this.activeFish.bounces,remainingBites:this.activeFish.maxBites-this.activeFish.bitesTaken}:null}takeBite(){let e=this.activeFish;if(!e)return{finished:!0,bitesTaken:4};let t=e.bitesTaken;t<e.sections.length&&(e.sections[t].visible=!1),e.bitesTaken+=1,e.biteRecoil=1;let n=e.bitesTaken>=e.maxBites;return this._spawnCrumbBurst(e.pos.x,e.pos.y+.08,e.pos.z,n?14:9),n?(this._removeActiveFish(),this.cooldownUnlockDelay=.25,this._notifyCooldownIfChanged(),{finished:!0,bitesTaken:4}):{finished:!1,bitesTaken:e.bitesTaken}}_spawnCrumbBurst(e,t,n,i=10){let a=[];for(let o=0;o<i;o++){let s=this.crumbColors[o%this.crumbColors.length],c=new m({color:s,transparent:!0,opacity:.95,depthWrite:!1}),l=new r(this.crumbGeo,c);l.position.set(e,t,n),l.renderOrder=10,this.scene.add(l);let u=o/i*Math.PI*2+(Math.random()-.5)*.45,d=.65+Math.random()*.65;a.push({mesh:l,mat:c,cx:e,cy:t,cz:n,vx:Math.cos(u)*d,vy:1.15+Math.random()*.85,vz:Math.sin(u)*d,spinX:(Math.random()-.5)*14,spinY:(Math.random()-.5)*14})}this.activeCrumbBursts.push({particles:a,elapsed:0,duration:.52})}_spawnSnowBouncePuff(e,t,n=1){let i=[],a=Math.round(6*n);for(let o=0;o<a;o++){let s=new m({color:0xf7faff,transparent:!0,opacity:.85,depthWrite:!1}),c=new r(this.crumbGeo,s);c.position.set(e,.05,t),c.renderOrder=8,this.scene.add(c);let l=o/Math.max(a,1)*Math.PI*2+.25,u=(.35+o%3*.14)*n;i.push({mesh:c,mat:s,cx:e,cy:.05,cz:t,vx:Math.cos(l)*u,vy:(.48+o%2*.22)*n,vz:Math.sin(l)*u,spinX:4,spinY:5})}i.length>0&&this.activeCrumbBursts.push({particles:i,elapsed:0,duration:.36})}_removeActiveFish(){let e=this.activeFish;e&&(this.scene.remove(e.group),this.scene.remove(e.shadow),e.geometries.forEach(e=>e.dispose()),this.activeFish=null)}update(e,t=[],n=null){let r=Math.min(e,.05);this.cooldownUnlockDelay>0&&(this.cooldownUnlockDelay=Math.max(0,this.cooldownUnlockDelay-r),this.cooldownUnlockDelay===0&&this._notifyCooldownIfChanged());let a=this.activeFish;if(a){if(!a.settled){if(a.vel.y+=a.gravity*r,a.pos.x+=a.vel.x*r,a.pos.y+=a.vel.y*r,a.pos.z+=a.vel.z*r,a.rotX+=a.angVelX*r,a.rotZ+=a.angVelZ*r,a.pos.y<.92&&Array.isArray(t)){let e=a.collisionRadius+.42;for(let n=0;n<t.length;n++){let r=t[n],i=a.pos.x-r.position.x,o=a.pos.z-r.position.z,s=Math.hypot(i,o);if(s>.001&&s<e){let t=i/s,n=o/s;a.pos.x=r.position.x+t*e,a.pos.z=r.position.z+n*e;let c=a.vel.x*t+a.vel.z*n;c<0&&(a.vel.x-=1.55*c*t,a.vel.z-=1.55*c*n,a.vel.y=Math.max(a.vel.y,1.8),a.angVelZ+=(Math.random()-.5)*6)}}}if(n&&a.bounces===0&&a.pos.y<.72&&n.y<.25){let e=a.pos.x-n.x,t=a.pos.z-n.z,r=Math.hypot(e,t),i=a.collisionRadius+.36;if(r>.001&&r<i){let o=e/r,s=t/r;a.pos.x=n.x+o*i,a.pos.z=n.z+s*i,a.vel.x=o*2.2,a.vel.z=s*2.2,a.vel.y=Math.max(a.vel.y,2.4)}}let e=this._clampLandingTarget(a.pos.x,a.pos.z);if(Math.abs(a.pos.x-e.x)>.001&&(a.pos.x=e.x,a.vel.x*=-.5),Math.abs(a.pos.z-e.z)>.001&&(a.pos.z=e.z,a.vel.z*=-.5),a.pos.y<=a.restHeight){a.pos.y=a.restHeight;let e=Math.abs(a.vel.y);if(a.bounces+=1,e>1.35&&a.bounces<=3){let t=a.bounces===1?.44:.34;a.vel.y=e*t,a.vel.x*=.58,a.vel.z*=.58,a.angVelX*=.42,a.angVelZ*=.48;let n=dt(e/9,.45,1);if(this._spawnSnowBouncePuff(a.pos.x,a.pos.z,n),a.onBounceSound){let e=dt((-a.pos.z-10.2)/16.5,0,1);a.onBounceSound(e,n)}}else a.vel.set(0,0,0),a.angVelX=0,a.angVelZ=0,a.settled=!0}}if(a.settled||a.bounces>=1){let e=a.settled?14:6,t=1-Math.exp(-r*e);a.rotX=i.lerp(a.rotX,-Math.PI*.5,t),a.rotZ=i.lerp(a.rotZ,Math.PI*.32,t*.7)}let e=.56,o=.56,s=.56,c=0;if(a.biteRecoil>.001){a.biteRecoil=Math.max(0,a.biteRecoil-r*4.5);let t=Math.sin(a.biteRecoil*Math.PI);e=.56*(1+t*.18),o=.56*(1-t*.14),s=.56*(1+t*.16),c=t*.07}a.meshRoot.rotation.set(a.rotX,a.rotY,a.rotZ),a.meshRoot.scale.set(e,o,s),a.meshRoot.position.y=c;let l=Math.max(0,a.pos.y-a.restHeight),u=dt(1-l*.18,.42,1),d=(a.maxBites-a.bitesTaken)/a.maxBites,f=.06+l*.12;a.shadow.position.set(a.pos.x+f,.013,a.pos.z+f),a.shadow.rotation.y=a.rotZ,a.shadow.scale.set(1.35*u*(.45+.55*d),1,.65*u),this.shadowMat.opacity=dt(.26-l*.055,.07,.28)}for(let e=this.activeCrumbBursts.length-1;e>=0;e--){let t=this.activeCrumbBursts[e];t.elapsed+=r;let n=t.elapsed/t.duration;if(n>=1){for(let e of t.particles)this.scene.remove(e.mesh),e.mat.dispose();this.activeCrumbBursts.splice(e,1);continue}let i=t.elapsed,a=Math.max(0,1-n*n);for(let e of t.particles)e.mesh.position.set(e.cx+e.vx*i,Math.max(.025,e.cy+e.vy*i-4.4*i*i),e.cz+e.vz*i),e.mesh.rotation.x+=e.spinX*r,e.mesh.rotation.y+=e.spinY*r,e.mesh.scale.setScalar(Math.max(.01,1-n*.55)),e.mat.opacity=a*.95}}dispose(){this._removeActiveFish();for(let e of this.activeCrumbBursts)for(let t of e.particles)this.scene.remove(t.mesh),t.mat.dispose();this.activeCrumbBursts.length=0,this.bodyTex.dispose(),this.faceTex.dispose(),this.limeTex.dispose(),Object.values(this.sharedMats).forEach(e=>e.dispose()),this.shadowGeo.dispose(),this.shadowMat.dispose(),this.crumbGeo.dispose()}},cn=64,ln=`
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`,un=`
  precision mediump float;

  varying vec2 vUv;

  uniform sampler2D uHandTex;
  uniform vec2 uShadowOffset;
  uniform float uShadowAlpha;
  uniform float uBlurRadius;
  uniform float uOpacity;
  uniform vec3 uShadowColor;

  float sampleAlpha(vec2 uv) {
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return 0.0;
    return texture2D(uHandTex, uv).a;
  }

  void main() {
    vec4 handCol = texture2D(uHandTex, vUv);

    // 13-tap soft bottom-right offset drop shadow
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

    vec3 shadowColor = uShadowColor;
    float sAlpha = clamp(shadowSum, 0.0, 1.0) * uShadowAlpha;

    // Linear FBO -> sRGB display encoding
    vec3 handSrgb = pow(max(handCol.rgb, vec3(0.0)), vec3(1.0 / 2.2));

    float hAlpha = step(0.35, handCol.a);
    vec3 outRgb = mix(shadowColor, handSrgb, hAlpha);
    float outAlpha = max(hAlpha, sAlpha) * uOpacity;

    if (outAlpha < 0.005) discard;
    gl_FragColor = vec4(outRgb, outAlpha);
  }
`;function J(e,t,n,r=6){let i=new I(e,t,n,r,1);return i.computeVertexNormals(),i}function Y(e,t=.82,n=!0,r=.02){return new N({color:e,roughness:t,metalness:r,flatShading:n})}function dn(){let e=new E,t=Y(0xf2d7c4,.78),n=Y(0xe6c3ae,.82),i=Y(0xfbf4ee,.45),a=Y(8822200,.88),o=Y(0xd9e2ee,.85),s=new E,c=new R(.92,.42,.96,1,1,1),l=c.attributes.position;for(let e=0;e<l.count;e++){let t=l.getX(e),n=l.getY(e);l.getZ(e)>0?(l.setX(e,t*.84),l.setY(e,n*.92)):n>0&&l.setX(e,t*.95)}c.computeVertexNormals();let u=new r(c,t);u.position.set(0,0,.08),s.add(u);let d=new I(.18,.18,.9,6);d.rotateZ(Math.PI/2);let f=new r(d,t);f.position.set(0,.03,-.37),s.add(f);let p=new E;p.position.set(-.31,.02,-.4),p.rotation.x=-.14;let m=new r(J(.125,.145,.46,6),t);m.rotation.x=Math.PI/2,m.position.set(0,0,-.22),p.add(m);let h=new r(J(.11,.125,.36,6),t);h.position.set(0,-.015,-.6),h.rotation.x=Math.PI/2+.08,p.add(h);let g=new r(J(.082,.108,.3,6),t);g.position.set(0,-.045,-.9),g.rotation.x=Math.PI/2+.14,p.add(g);let v=new r(new _(.084,0),t);v.position.set(0,-.068,-1.05),p.add(v);let y=new r(new R(.1,.03,.13),i);y.position.set(0,.025,-.95),y.rotation.x=.18,p.add(y),s.add(p);for(let e of[{x:-.07,scale:1,zOff:-.4,curl:1.42},{x:.16,scale:.92,zOff:-.37,curl:1.52},{x:.37,scale:.78,zOff:-.31,curl:1.6}]){let i=new E;i.position.set(e.x,-.01,e.zOff);let a=new r(J(.11*e.scale,.128*e.scale,.36*e.scale,6),t);a.position.set(0,-.1*e.scale,-.14*e.scale),a.rotation.x=e.curl*.65,i.add(a);let o=new r(J(.095*e.scale,.11*e.scale,.34*e.scale,6),n);o.position.set(0,-.27*e.scale,-.1*e.scale),o.rotation.x=e.curl*1.38,i.add(o),s.add(i)}let b=new E;b.position.set(-.46,-.07,.14),b.rotation.set(.32,.42,-.38);let x=new r(J(.135,.165,.42,6),t);x.rotation.x=Math.PI/2,x.position.set(0,0,-.18),b.add(x);let S=new r(J(.105,.132,.34,6),n);S.rotation.set(Math.PI/2+.35,-.25,0),S.position.set(.06,-.07,-.48),b.add(S),s.add(b);let w=new r(J(.35,.38,.3,7),n);w.rotation.x=Math.PI/2,w.scale.set(1.08,1,.68),w.position.set(0,-.02,.64),s.add(w);let T=new r(J(.45,.46,.16,8),o);T.rotation.x=Math.PI/2,T.scale.set(1.12,1,.78),T.position.set(0,-.02,.78),s.add(T);let D=new r(J(.47,.52,.56,8),a);return D.rotation.x=Math.PI/2,D.scale.set(1.12,1,.8),D.position.set(0,-.02,1.12),s.add(D),s.rotation.set(.58,.62,.34),s.position.set(.32,-.18,0),e.add(s),e.userData={rig:s,baseRot:new z(.58,.62,.34),basePos:new C(.32,-.18,0),anchorX:.23,anchorY:.06,baseSize:138},e}function er(){let e=new E,t=Y(0xd64848,.82),n=Y(0xba3636,.86),i=Y(0xeef2f7,.88),a=Y(4880056,.85),o=new E,s=new r(new I(.56,.5,1.15,8),t);s.rotation.x=Math.PI/2,s.scale.set(1.06,1,.56),s.position.set(.02,0,-.18),o.add(s);let c=new r(new _(.56,1),t);c.scale.set(1.04,.56,.88),c.position.set(.02,-.01,-.78),o.add(c);let l=new r(new _(.28,1),t);l.scale.set(.95,.72,1.25),l.position.set(-.2,-.02,-1.06),o.add(l);let u=new r(new I(.18,.22,.58,7),n);u.position.set(-.56,-.05,.02),u.rotation.set(Math.PI/2-.15,0,.58),o.add(u);let d=new r(new _(.18,1),n);d.position.set(-.72,-.08,-.22),o.add(d);let f=new r(J(.54,.55,.18,8),i);f.rotation.x=Math.PI/2,f.scale.set(1.08,1,.7),f.position.set(.02,0,.48),o.add(f);let p=new r(J(.53,.58,.62,8),a);return p.rotation.x=Math.PI/2,p.scale.set(1.08,1,.72),p.position.set(.02,0,.88),o.add(p),o.rotation.set(.56,.62,.34),o.position.set(.28,-.18,0),e.add(o),e.userData={rig:o,baseRot:new z(.56,.62,.34),basePos:new C(.28,-.18,0),anchorX:.22,anchorY:.07,baseSize:142},e}function tr(){let e=new E,t=Y(8148536,.9),n=Y(5979173,.92),i=Y(0x9a7554,.85),a=new E,o=new r(J(.055,.09,.95,6),t);o.rotation.z=Math.PI/2-.1,o.position.set(-.72,-.02,0),a.add(o);let s=new r(J(.09,.125,1.05,6),t);s.rotation.z=Math.PI/2+.06,s.position.set(.22,.06,.04),a.add(s);let c=new r(J(.125,.145,.78,6),n);c.rotation.z=Math.PI/2-.08,c.position.set(1.06,.05,.08),a.add(c);let l=new r(J(.022,.055,.36,5),n);l.rotation.z=Math.PI/2-.14,l.position.set(-1.32,-.08,-.02),a.add(l);let u=new r(J(.032,.065,.56,5),n);u.position.set(.42,.28,-.04),u.rotation.set(.12,0,-.78),a.add(u);let d=new r(new M(.06,0),i);d.position.set(.64,.46,-.06),a.add(d);let f=new r(new M(.075,0),n);return f.position.set(-.22,-.08,.05),a.add(f),a.rotation.set(.28,-.18,-.26),a.position.set(.24,-.06,0),e.add(a),e.userData={rig:a,baseRot:new z(.28,-.18,-.26),basePos:new C(.24,-.06,0),anchorX:.34,anchorY:.06,baseSize:138},e}function nr(){let e=new E,t=Y(0xfaf8f5,.9,!0,0),n=Y(0xf1e5d8,.91,!0,0),i=Y(0xe2ceba,.92,!0,0),a=Y(0xdcd4cb,.94,!0,0),o=new N({color:0xf49bb0,roughness:.18,metalness:.04,flatShading:!1}),s=new E,c=new r(new y(.76,12,9),n);c.scale.set(1.06,.64,.98),c.position.set(0,.04,.12),s.add(c);let l=new r(new y(.6,10,8),i);l.scale.set(.98,.42,.92),l.position.set(0,.28,.3),s.add(l);let u=new r(new y(.32,8,6),i);u.scale.set(1.45,.22,.36),u.position.set(0,.41,.46),s.add(u);let d=new r(new y(.28,8,6),i);d.scale.set(1.32,.2,.32),d.position.set(0,.38,.78),s.add(d);let f=new r(new y(.62,10,8),n);f.scale.set(.96,.72,1.42),f.position.set(0,.12,.86),s.add(f);let p=[{pos:[-.74,.08,.18],rot:[.2,.3,1.15],s:[.22,.32,.22],mat:t},{pos:[.74,.08,.18],rot:[.2,-.3,-1.15],s:[.22,.32,.22],mat:t},{pos:[-.66,.18,.62],rot:[.55,.2,.92],s:[.24,.36,.24],mat:n},{pos:[.66,.18,.62],rot:[.55,-.2,-.92],s:[.24,.36,.24],mat:n},{pos:[-.48,.26,1.06],rot:[.85,.15,.62],s:[.24,.38,.24],mat:n},{pos:[.48,.26,1.06],rot:[.85,-.15,-.62],s:[.24,.38,.24],mat:n},{pos:[0,.42,.96],rot:[1.05,0,0],s:[.28,.38,.24],mat:i},{pos:[-.44,.24,-.18],rot:[.2,.2,.45],s:[.18,.24,.18],mat:t},{pos:[.44,.24,-.18],rot:[.2,-.2,-.45],s:[.18,.24,.18],mat:t}];for(let e of p){let t=new r(new k(.85,1.32,6),e.mat);t.position.set(...e.pos),t.rotation.set(...e.rot),t.scale.set(...e.s),s.add(t)}for(let e of[{x:-.6,z:-.34,furR:.255,padRx:.145,padRz:.195,rotY:.34,yOff:-.02},{x:-.22,z:-.64,furR:.275,padRx:.16,padRz:.215,rotY:.11,yOff:.02},{x:.22,z:-.66,furR:.282,padRx:.165,padRz:.22,rotY:-.1,yOff:.02},{x:.6,z:-.36,furR:.258,padRx:.148,padRz:.198,rotY:-.33,yOff:-.02}]){let n=new E;n.position.set(e.x,e.yOff,e.z),n.rotation.y=e.rotY;let i=new r(new y(e.furR,11,8),t);i.scale.set(.9,.88,1.22),i.position.set(0,.06,0),n.add(i);let a=new r(new k(e.furR*.45,.18,6),t);a.rotation.x=-Math.PI/2+.25,a.position.set(0,.12,-e.furR*.9),n.add(a);let c=new r(new y(1,10,8),o);c.scale.set(e.padRx,.125,e.padRz),c.position.set(0,-.17,-.07),n.add(c),s.add(n)}for(let[e,t,n,i]of[[-.41,.1,-.44,.22],[0,.12,-.58,0],[.41,.1,-.45,-.22]]){let o=new r(new R(.055,.12,.34),a);o.position.set(e,t,n),o.rotation.y=i,s.add(o)}let m=new r(new y(.36,10,8),o);return m.scale.set(1.22,.42,1.05),m.position.set(0,-.28,.06),s.add(m),s.rotation.set(.92,-.18,.22),s.position.set(.06,-.08,0),e.add(s),e.userData={rig:s,baseRot:new z(.92,-.18,.22),basePos:new C(.06,-.08,0),anchorX:.06,anchorY:.06,baseSize:138,hasTapBounce:!0},e}function rr(){let e=new E,t=Y(0x9a6943,.88),n=Y(7752750,.9),i=Y(0xc89a6f,.9),a=Y(4600358,.62,!1,.02),o=Y(0xe4d9c9,.62),s=Y(6046256,.78),c=new E,l=new r(new y(.84,11,8),t);l.scale.set(1.12,.66,1.02),l.position.set(0,.04,.12),c.add(l);let u=new r(new y(.66,9,7),n);u.scale.set(1.04,.4,.96),u.position.set(0,.3,.28),c.add(u);let d=new r(new y(.68,9,7),t);d.scale.set(1.02,.74,1.42),d.position.set(0,.14,.9),c.add(d);for(let e of[{pos:[-.84,.1,.24],rot:[.3,.2,1.15],s:[.24,.4,.24]},{pos:[.84,.1,.24],rot:[.3,-.2,-1.15],s:[.24,.4,.24]},{pos:[-.68,.2,.76],rot:[.6,.15,.85],s:[.25,.42,.25]},{pos:[.68,.2,.76],rot:[.6,-.15,-.85],s:[.25,.42,.25]}]){let t=new r(new k(.85,1.25,6),i);t.position.set(...e.pos),t.rotation.set(...e.rot),t.scale.set(...e.s),c.add(t)}for(let e of[{x:-.66,z:-.32,rotY:.34,s:.96},{x:-.24,z:-.68,rotY:.1,s:1.06},{x:.24,z:-.68,rotY:-.1,s:1.06},{x:.66,z:-.32,rotY:-.34,s:.96}]){let n=new E;n.position.set(e.x,0,e.z),n.rotation.y=e.rotY;let l=new r(new y(.285*e.s,9,7),t);l.scale.set(.94,.86,1.24),l.position.set(0,.06,0),n.add(l);let u=new r(new y(.21*e.s,8,6),i);u.scale.set(.92,.78,1),u.position.set(0,.04,-.16*e.s),n.add(u);let d=new r(new I(.065,.082,.12,5),s);d.rotation.x=Math.PI/2-.18,d.position.set(0,.01,-.33*e.s),n.add(d);let f=new r(new k(.068,.24,5),o);f.rotation.x=-Math.PI/2+.22,f.position.set(0,-.02,-.46*e.s),n.add(f);let p=new r(new y(1,8,6),a);p.scale.set(.18*e.s,.13,.24*e.s),p.position.set(0,-.18,-.02),n.add(p),c.add(n)}for(let[e,t,i,a]of[[-.45,.12,-.44,.22],[0,.14,-.6,0],[.45,.12,-.44,-.22]]){let o=new r(new R(.065,.14,.36),n);o.position.set(e,t,i),o.rotation.y=a,c.add(o)}let f=new r(new y(.42,8,6),a);return f.scale.set(1.2,.42,1.08),f.position.set(0,-.3,.06),c.add(f),c.rotation.set(.9,-.18,.22),c.position.set(.06,-.08,0),e.add(c),e.userData={rig:c,baseRot:new z(.9,-.18,.22),basePos:new C(.06,-.08,0),anchorX:.06,anchorY:.06,baseSize:152,hasTapBounce:!0},e}function ir(){let e=new E,t=Y(8296114,.82),n=Y(5993104,.85),i=Y(0xd5e0ec,.84),a=Y(6526108,.72),o=Y(0xe08d45,.7),s=Y(2041136,.35),c=new E,l=new r(new _(.66,1),t);l.scale.set(1.22,.84,.82),l.position.set(.06,-.1,0),l.rotation.z=-.18,c.add(l);let u=new r(new R(.78,.42,.14),n);u.position.set(.14,-.04,.46),u.rotation.set(.08,-.12,-.22),c.add(u);let d=u.clone();d.position.z=-.46,d.rotation.y=.12,c.add(d);let f=new r(new R(.56,.1,.16),i);f.position.set(.16,-.08,.48),f.rotation.z=-.22,c.add(f);let p=new r(new I(.24,.32,.42,7),a);p.position.set(-.46,.34,0),p.rotation.z=.25,c.add(p);let m=new r(new _(.32,1),t);m.position.set(-.56,.64,0),c.add(m);let h=new r(new k(.1,.32,5),o);h.rotation.z=Math.PI/2+.12,h.position.set(-.92,.6,0),c.add(h);let g=new r(new R(.08,.08,.08),s);g.position.set(-.68,.7,.24),c.add(g);let v=new r(new R(.78,.14,.42),n);v.position.set(.92,-.34,0),v.rotation.z=-.34,c.add(v);let y=new r(J(.045,.055,.34,5),o);y.position.set(-.08,-.72,.16),c.add(y);let b=y.clone();return b.position.set(.12,-.72,-.16),c.add(b),c.rotation.set(.2,.42,0),c.position.set(0,0,0),e.add(c),e.userData={rig:c,baseRot:new z(.2,.42,0),basePos:new C(0,0,0),anchorX:0,anchorY:-.06,baseSize:132,hasTapBounce:!0},e}function ar(){let e=new E,t=Y(7113130,.82),n=Y(0xc9d8e8,.85),i=Y(9483982,.78),a=Y(2041136,.35),o=new E,s=new r(new R(1.02,.68,.62),t);s.position.set(.05,-.16,0),o.add(s);let c=new r(new R(.84,.24,.56),n);c.position.set(.04,-.42,0),o.add(c);let l=new r(J(.2,.28,.86,6),t);l.position.set(-.5,.38,0),l.rotation.z=.24,o.add(l);let u=new r(new R(.56,.34,.36),t);u.position.set(-.74,.78,0),o.add(u);let d=new r(new R(.08,.08,.08),a);d.position.set(-.82,.84,.18),o.add(d);let f=new r(J(.14,.28,.76,6),t);f.rotation.z=Math.PI/2-.18,f.position.set(.84,-.26,0),o.add(f);let p=new r(J(.05,.14,.5,5),t);p.rotation.z=Math.PI/2-.05,p.position.set(1.36,-.34,0),o.add(p);for(let[e,t]of[[-.46,.62],[-.36,.36],[-.14,.26],[.16,.26],[.44,.16],[.74,-.04]]){let n=new r(new k(.11,.22,4),i);n.position.set(e,t,0),o.add(n)}for(let[e,n,i]of[[-.28,-.66,.2],[-.28,-.66,-.2],[.32,-.66,.2],[.32,-.66,-.2]]){let a=new r(new R(.24,.42,.22),t);a.position.set(e,n,i),o.add(a)}return o.rotation.set(.22,.44,0),o.position.set(-.08,0,0),e.add(o),e.userData={rig:o,baseRot:new z(.22,.44,0),basePos:new C(-.08,0,0),anchorX:0,anchorY:-.06,baseSize:138,hasTapBounce:!0},e}function or(){let e=new E,t=Y(0xb98558,.78),n=Y(9199676,.82),i=Y(6520735,.8),a=Y(4544108,.88),o=Y(0xcad7e6,.72),s=new E,c=new r(new _(.32,1),t);c.position.set(0,.74,0),s.add(c);let l=new r(J(.16,.28,.62,7),n);l.position.set(0,.3,0),s.add(l);let u=new r(new R(1.16,.34,.92),i);u.position.set(0,-.16,0),s.add(u);let d=new r(new R(1.08,.14,.84),a);d.position.set(0,-.4,0),s.add(d);let f=new r(new R(.42,.18,.06),o);return f.position.set(0,-.15,.47),s.add(f),s.rotation.set(.38,-.44,-.08),s.position.set(.06,.04,0),e.add(s),e.userData={rig:s,baseRot:new z(.38,-.44,-.08),basePos:new C(.06,.04,0),anchorX:.02,anchorY:-.08,baseSize:132,hasTapBounce:!0},e}function sr(){let e=new E,t=Y(0xe38b98,.84),n=Y(6920136,.84),i=Y(0xf1f4f9,.86),a=Y(3820902,.8),o=new E,s=new r(new R(.86,.38,.72),t);s.position.set(-.52,0,0),o.add(s);let c=new r(new R(.72,.38,.72),n);c.position.set(.58,0,0),o.add(c);let l=new r(new R(.62,.42,.76),i);l.position.set(.04,0,0),o.add(l);let u=new r(new R(.12,.43,.78),a);return u.position.set(.16,0,0),o.add(u),o.rotation.set(.52,-.46,.48),o.position.set(.2,-.04,0),e.add(o),e.userData={rig:o,baseRot:new z(.52,-.46,.48),basePos:new C(.2,-.04,0),anchorX:.16,anchorY:-.04,baseSize:132},e}var cr=class{constructor(t){this.renderer=t,this.cursorRT=new S(cn,cn,{format:d,type:L,minFilter:e,magFilter:e,depthBuffer:!0,stencilBuffer:!1}),this.toolScene=new b,this.toolCamera=new f(-1.85,1.85,1.85,-1.85,.1,20),this.toolCamera.position.set(0,.15,6),this.toolCamera.lookAt(0,-.08,0);let n=new se(0xffffff,9480392,1.38);this.toolScene.add(n);let i=new A(0xfffaf4,1.4);i.position.set(-3.2,4.4,4.2),this.toolScene.add(i);let o=new A(0xffffff,.65);o.position.set(1.8,-1.6,4.8),this.toolScene.add(o),this.models={finger:dn(),mitten:er(),twig:tr(),catPaw:nr(),dogPaw:rr(),snowPigeon:ir(),snowDino:ar(),pigeonStamp:or(),eraser:sr(),driedFish:on(),snowWrite:tr()};for(let[e,t]of Object.entries(this.models))t.visible=e===`finger`,this.toolScene.add(t);this.activeToolId=`finger`,this.activeModel=this.models.finger,this.overlayScene=new b,this.overlayCamera=new f(0,window.innerWidth,window.innerHeight,0,-10,10);let c=new a(1,1);this.overlayMaterial=new s({vertexShader:ln,fragmentShader:un,uniforms:{uHandTex:{value:this.cursorRT.texture},uShadowOffset:{value:new l(.088,.104)},uShadowAlpha:{value:.3},uBlurRadius:{value:.032},uOpacity:{value:0},uShadowColor:{value:new C(.46,.54,.66)}},transparent:!0,depthTest:!1,depthWrite:!1}),this.overlayQuad=new r(c,this.overlayMaterial),this.overlayScene.add(this.overlayQuad),this.viewportWidth=window.innerWidth,this.viewportHeight=window.innerHeight,this.pointerX=window.innerWidth*.5,this.pointerY=window.innerHeight*.55,this.visible=!1,this.isPressed=!1,this.depthFactor=.3,this.zoomScale=1,this._tapAnimProgress=1,this._tapAnimDuration=.24,this._suppressTimer=0,this._suppressOrigin=null,this._suppressFade=1,this._nightAmount=0,this._needsToolRender=!0,this._lastPoseKey=``,this._updateQuadTransform()}setZoom(e){let t=i.clamp(e,.48,1.6);Math.abs(t-this.zoomScale)<5e-4||(this.zoomScale=t,this._updateQuadTransform())}setNight(e){let t=i.clamp(e,0,1);this._nightAmount=t,this.overlayMaterial.uniforms.uShadowColor.value.set(i.lerp(.46,.14,t),i.lerp(.54,.16,t),i.lerp(.66,.32,t)),this.overlayMaterial.uniforms.uShadowAlpha.value=i.lerp(.3,.42,t)}setTool(e){this.models[e]&&e!==this.activeToolId&&(this.activeModel.visible=!1,this.activeToolId=e,this.activeModel=this.models[e],this.activeModel.visible=!0,this._tapAnimProgress=1,this._suppressTimer=0,this._suppressOrigin=null,this._suppressFade=1,this._lastPoseKey=``,this._needsToolRender=!0,this._updatePose(),this._updateQuadTransform())}suppressBriefly(e,t,n){this._suppressTimer=e,this._suppressOrigin={x:t,y:n},this._suppressFade=0,this.overlayMaterial.uniforms.uOpacity.value=0}triggerTapAnimation(){this._tapAnimProgress=0,this._needsToolRender=!0}setState({x:e,y:t,visible:n,isPressed:r,depthFactor:i}){typeof e==`number`&&(this.pointerX=e),typeof t==`number`&&(this.pointerY=t),typeof n==`boolean`&&(this.visible=n),typeof r==`boolean`&&(this.isPressed=r),typeof i==`number`&&(this.depthFactor=i),this._suppressTimer>0&&this._suppressOrigin&&Math.hypot(this.pointerX-this._suppressOrigin.x,this.pointerY-this._suppressOrigin.y)>36&&(this._suppressTimer=0,this._suppressOrigin=null),this._updatePose(),this._updateQuadTransform()}update(e){this._tapAnimProgress<1&&(this._tapAnimProgress=Math.min(1,this._tapAnimProgress+e/this._tapAnimDuration),this._needsToolRender=!0,this._updatePose()),this._suppressTimer>0?(this._suppressTimer=Math.max(0,this._suppressTimer-e),this._suppressFade=0,this.overlayMaterial.uniforms.uOpacity.value=0):this._suppressFade<1&&(this._suppressFade=Math.min(1,this._suppressFade+e/.14),this.overlayMaterial.uniforms.uOpacity.value=this.visible?this._suppressFade:0)}_getTapDipAmount(){if(this._tapAnimProgress>=1)return 0;let e=this._tapAnimProgress;if(e<.32){let t=e/.32;return Math.sin(t*Math.PI*.5)}let t=(e-.32)/.68;return Math.cos(t*Math.PI*.5)}_updatePose(){let e=this.activeModel.userData,t=e.rig,n=i.clamp(this.pointerX/Math.max(this.viewportWidth,1)*2-1,-1,1),r=this._getTapDipAmount(),a=Math.max(+!!this.isPressed,r),o=a*(e.hasTapBounce?.22:.14),s=-a*(e.hasTapBounce?.24:.1),c=e.hasTapBounce?1-a*.06:1,l=n*.12;t.rotation.set(e.baseRot.x+o,e.baseRot.y+l,e.baseRot.z-a*.05),t.position.set(e.basePos.x,e.basePos.y+s,e.basePos.z),t.scale.setScalar(c);let u=i.lerp(.088,.036,a),d=i.lerp(.104,.044,a),f=i.lerp(.3,.42,this._nightAmount),p=i.lerp(f,f+.08,a),m=i.lerp(.032,.018,a);this.overlayMaterial.uniforms.uShadowOffset.value.set(u,d),this.overlayMaterial.uniforms.uShadowAlpha.value=p,this.overlayMaterial.uniforms.uBlurRadius.value=m,this.overlayMaterial.uniforms.uOpacity.value=this.visible?this._suppressFade:0;let h=`${this.activeToolId}_${Math.round(a*20)}_${Math.round(n*20)}`;h!==this._lastPoseKey&&(this._lastPoseKey=h,this._needsToolRender=!0)}_updateQuadTransform(){let e=this.activeModel.userData,t=i.lerp(1.02,.74,this.depthFactor),n=Math.round((e.baseSize||138)*t*this.zoomScale),r=n*e.anchorX+2,a=n*e.anchorY+2,o=this.pointerX+r,s=this.viewportHeight-(this.pointerY+a);this.overlayQuad.scale.set(n,n,1),this.overlayQuad.position.set(o,s,0)}resize(e,t){this.viewportWidth=e,this.viewportHeight=t,this.overlayCamera.right=e,this.overlayCamera.top=t,this.overlayCamera.updateProjectionMatrix(),this._updateQuadTransform()}render(){if(!this.visible||this._suppressFade<=.005)return;let e=this.renderer.getRenderTarget(),t=this.renderer.autoClear,n=new O;this.renderer.getClearColor(n);let r=this.renderer.getClearAlpha();this._needsToolRender&&=(this.renderer.setRenderTarget(this.cursorRT),this.renderer.setClearColor(0,0),this.renderer.autoClear=!0,this.renderer.render(this.toolScene,this.toolCamera),!1),this.renderer.setRenderTarget(e),this.renderer.setClearColor(n,r),this.renderer.autoClear=!1,this.renderer.clearDepth(),this.renderer.render(this.overlayScene,this.overlayCamera),this.renderer.autoClear=t}dispose(){this.cursorRT.dispose(),this.overlayQuad.geometry.dispose(),this.overlayMaterial.dispose(),Object.values(this.models).forEach(e=>{e.traverse(e=>{e.isMesh&&(e.geometry.dispose(),Array.isArray(e.material)?e.material.forEach(e=>e.dispose()):e.material&&e.material.dispose())})})}},lr=`
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vLocalPos;
  varying vec3 vViewDir;

  void main() {
    vLocalPos = position;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`,ur=`
  precision highp float;

  uniform float uNight;

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vLocalPos;
  varying vec3 vViewDir;

  float hash31(vec3 p) {
    p = fract(p * vec3(443.897, 441.423, 437.195));
    p += dot(p, p.yzx + 19.19);
    return fract((p.x + p.y) * p.z);
  }

  void main() {
    // Low-poly crisp faceted normal per triangle so it feels like molded low-poly snow, not slick plastic
    vec3 faceN = normalize(cross(dFdx(vWorldPos), dFdy(vWorldPos)));
    // Blend 72% faceted + 28% smooth so curves read soft like pressed snow while keeping low-poly charm
    vec3 N = normalize(mix(normalize(vWorldNormal), faceN, 0.68));
    vec3 V = normalize(vViewDir);

    // Winter morning directional sun from upper-left-front
    vec3 L = normalize(vec3(-0.56, 0.76, 0.44));
    float ndotl = dot(N, L);
    float diffuse = smoothstep(-0.35, 0.95, ndotl);

    // Sky/ground hemisphere bounce + soft subsurface snow scattering on rounded silhouettes
    float skyBounce = N.y * 0.5 + 0.5;
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.1);

    // Packed snow palette matching Snowfield (#E6EAF1 -> bright sunlit snow & soft cool blue-gray shadow)
    vec3 snowLit    = vec3(0.958, 0.972, 0.992); // Luminous powdery snow white
    vec3 snowMid    = vec3(0.875, 0.902, 0.942); // Soft winter snow midtone
    vec3 snowShadow = vec3(0.706, 0.773, 0.855); // Cool blue-gray crevice shadow

    vec3 col = mix(snowShadow, snowMid, clamp(skyBounce * 0.65 + diffuse * 0.45, 0.0, 1.0));
    col = mix(col, snowLit, clamp(diffuse * 0.78 + skyBounce * 0.22, 0.0, 1.0));

    // Soft powdery subsurface rim light (kills any plastic/injection-molded sheen!)
    col = mix(col, vec3(0.985, 0.992, 1.0), fresnel * (0.28 + 0.25 * diffuse));

    // Subtle ground contact ambient occlusion where sculpture rests in snow
    float baseAO = 1.0 - smoothstep(0.0, 0.22, max(vWorldPos.y, 0.0));
    col = mix(col, vec3(0.68, 0.75, 0.84), baseAO * 0.22);

    // World-space crystalline snow grain + tiny pure-white sparkling ice crystals
    vec3 grainCell1 = floor(vWorldPos * 26.0);
    vec3 grainCell2 = floor(vWorldPos * 52.0);
    float g1 = hash31(grainCell1) - 0.5;
    float g2 = hash31(grainCell2 + 13.7) - 0.5;
    col += (g1 * 0.042 + g2 * 0.024) * vec3(0.92, 0.95, 1.0);

    float glint = step(0.976, hash31(grainCell1 + 41.2));
    col = mix(col, vec3(1.0), glint * (0.45 + 0.45 * diffuse));

    // Subtle powdery snow-clip seam texture down the center press line (z ~ 0)
    float seam = 1.0 - smoothstep(0.0, 0.032, abs(vLocalPos.z));
    col += seam * (g1 * 0.035 + 0.014);

    // Night grade matching snowfield moonlit blue-purple tone
    float lum = dot(col, vec3(0.3, 0.5, 0.2));
    vec3 nightCol = mix(vec3(0.10, 0.12, 0.30), vec3(0.54, 0.58, 0.86), smoothstep(0.45, 1.02, lum));
    nightCol += (col - vec3(lum)) * 0.25 + max(lum - 0.95, 0.0) * 3.0;
    col = mix(col, nightCol, uNight);

    gl_FragColor = vec4(col, 1.0);
  }
`;function dr(){return new s({vertexShader:lr,fragmentShader:ur,uniforms:{uNight:{value:0}}})}function X(e,t=.016){let n=e.attributes.position;for(let e=0;e<n.count;e++){let r=n.getX(e),i=n.getY(e),a=n.getZ(e),o=Math.sin(r*19.7+i*27.3+a*31.1)*43758.5453,s=(o-Math.floor(o)-.5)*2,c=Math.hypot(r,i,a)||1;n.setXYZ(e,r+r/c*s*t,i+i/c*s*t,a+a/c*s*t)}return e.computeVertexNormals(),e}function ei(e){let t=new E,n=X(new y(.45,11,8),.018),i=new r(n,e);i.scale.set(1.18,.86,.94),i.position.set(.05,.34,0),t.add(i);let a=X(new y(.32,10,7),.014),o=new r(a,e);o.scale.set(.95,1.04,.92),o.position.set(-.24,.44,0),t.add(o);let s=X(new y(.28,10,8),.012),c=new r(s,e);c.scale.set(1.02,.98,.96),c.position.set(-.28,.78,0),t.add(c);let l=new k(.095,.22,6);l.rotateZ(Math.PI/2+.14);let u=new r(l,e);u.position.set(-.58,.76,0),t.add(u);let d=new y(.052,7,5),f=new r(d,e);f.position.set(-.44,.84,.18),t.add(f);let p=f.clone();p.position.z=-.18,t.add(p);let m=X(new y(.28,9,6),.012),h=new r(m,e);h.scale.set(1.26,.64,.44),h.position.set(.1,.39,.36),h.rotation.set(.12,-.18,-.22),t.add(h);let g=h.clone();g.position.z=-.36,g.rotation.set(-.12,.18,-.22),t.add(g);let _=X(new k(.22,.46,7),.014);_.rotateZ(-Math.PI/2+.32);let v=new r(_,e);return v.scale.set(1,.72,.92),v.position.set(.62,.36,0),t.add(v),t}function ti(e){let t=new E,n=X(new y(.42,11,8),.018),i=new r(n,e);i.scale.set(1.26,.84,.88),i.position.set(.04,.46,0),t.add(i);let a=X(new I(.12,.145,.36,7),.01);for(let[n,i,o]of[[-.24,.17,.17],[-.24,.17,-.17],[.28,.17,.17],[.28,.17,-.17]]){let s=new r(a,e);s.position.set(n,i,o),t.add(s)}let o=X(new I(.155,.24,.58,8),.014),s=new r(o,e);s.position.set(-.38,.82,0),s.rotation.z=.26,t.add(s);let c=X(new y(.22,10,7),.012),l=new r(c,e);l.scale.set(1.25,.92,.92),l.position.set(-.56,1.09,0),t.add(l);let u=X(new y(.15,8,6),.01),d=new r(u,e);d.scale.set(1.15,.82,.86),d.position.set(-.78,1.05,0),t.add(d);let f=new y(.045,7,5),p=new r(f,e);p.position.set(-.62,1.15,.16),t.add(p);let m=p.clone();m.position.z=-.16,t.add(m);let h=X(new k(.24,.78,8),.015);h.rotateZ(-Math.PI/2-.14);let g=new r(h,e);g.scale.set(1,.86,.86),g.position.set(.72,.36,0),t.add(g);let _=new y(.082,7,5);for(let[n,i]of[[-.36,1],[-.24,.82],[-.02,.79],[.24,.74],[.5,.58]]){let a=new r(_,e);a.scale.set(1,1.12,.72),a.position.set(n,i,0),t.add(a)}return t}function ni(e,t,n=1.09){e.updateMatrixWorld(!0);let r=[],i=e=>e[2]*t>=-1e-5,a=(e,t)=>{let n=t[2]-e[2],r=Math.abs(n)>1e-7?-e[2]/n:.5;return[e[0]+(t[0]-e[0])*r,e[1]+(t[1]-e[1])*r,0]},o=new P().setFromObject(e),s=new C;o.getCenter(s),e.traverse(e=>{if(!e.isMesh||!e.geometry)return;let t=e.geometry.index?e.geometry.toNonIndexed():e.geometry.clone();t.applyMatrix4(e.matrixWorld);let o=t.attributes.position;for(let e=0;e<o.count;e++){let t=s.x+(o.getX(e)-s.x)*n,r=s.y+(o.getY(e)-s.y)*n,i=o.getZ(e)*(n+.05);o.setXYZ(e,t,r,i)}for(let e=0;e<o.count;e+=3){let t=[[o.getX(e),o.getY(e),o.getZ(e)],[o.getX(e+1),o.getY(e+1),o.getZ(e+1)],[o.getX(e+2),o.getY(e+2),o.getZ(e+2)]],n=[];for(let e=0;e<3;e++){let r=t[e],o=t[(e+1)%3],s=i(r),c=i(o);s&&c?n.push(o):s&&!c?n.push(a(r,o)):!s&&c&&(n.push(a(r,o)),n.push(o))}if(n.length>=3)for(let e=1;e<n.length-1;e++)r.push(n[0][0],n[0][1],n[0][2],n[e][0],n[e][1],n[e][2],n[e+1][0],n[e+1][1],n[e+1][2])}t.dispose()});let c=new T;return c.setAttribute(`position`,new B(r,3)),c.computeVertexNormals(),c}function ri(e,t){let n=e===`snowDino`,i=n?6459048:7575746,a=n?4746629:5601182,o=new N({color:i,roughness:.36,metalness:.04,flatShading:!0,transparent:!0,opacity:1,side:0}),s=new N({color:a,roughness:.56,metalness:.02,flatShading:!0,transparent:!0,opacity:1,side:1}),c=new N({color:0xe8eff8,roughness:.45,flatShading:!0,transparent:!0,opacity:1}),l=new E,u=n?1.1:.94,d=n?.46:.4,f=(e,t)=>{let i=new E;i.position.set(u,d,0);let a=new E;a.position.set(-u,-d,e*.012);let c=new r(t,o),l=new r(t,s);a.add(c,l),i.add(a);let f=n?.34:.3,p=new r(new R(f,.14,.09),o);p.position.set(-f*.52,-.02,e*.06),i.add(p);let m=new r(new I(.13,.13,.09,8),o);m.position.set(0,e*.05,0),i.add(m);let h=new r(new R(.64,.14,.09),o);h.position.set(.32,.01,-e*.12),h.rotation.y=e*.24,i.add(h);let g=new r(new R(.68,.13,.09),o);g.position.set(.92,.02,-e*.28),g.rotation.y=e*.12,i.add(g);for(let t=0;t<4;t++){let n=new r(new R(.055,.16,.115),o);n.position.set(.68+t*.14,.02,-e*(.24+t*.022)),n.rotation.y=e*.12,i.add(n)}let _=new r(new R(.14,.2,.13),o);return _.position.set(1.26,.02,-e*.33),i.add(_),i},p=f(1,t.front),m=f(-1,t.back);l.add(p,m);let h=new r(new I(.075,.075,.3,8),c);return h.position.set(u,d,0),l.add(h),{root:l,frontHalf:p,backHalf:m,materials:[o,s,c]}}var ii=class{constructor(e){this.scene=e,this.sculptures=[],this.stashed=[],this.activeClips=[],this.activeStamps=[],this.shadowMats=new Set,this.nightAmount=0,this._dayShadowColor=new O(9348030),this._nightShadowColor=new O(2633820),this.packedSnowMat=dr();let t=ei(this.packedSnowMat),n=ti(this.packedSnowMat);this.cachedClipShells={snowPigeon:{front:ni(t,1,1.1),back:ni(t,-1,1.1)},snowDino:{front:ni(n,1,1.1),back:ni(n,-1,1.1)}},t.traverse(e=>{e.isMesh&&e.geometry&&e.geometry.dispose()}),n.traverse(e=>{e.isMesh&&e.geometry&&e.geometry.dispose()}),this.cachedStampGeos={knob:new _(.28,1),stem:J(.14,.25,.56,7),block:new R(1.06,.3,.84),pad:new R(.98,.14,.76),badge:new R(.38,.16,.055)},this.shadowGeo=new D(.58,16),this.shadowGeo.rotateX(-Math.PI/2),this.shadowMat=new m({color:9348030,transparent:!0,opacity:.26,depthWrite:!1}),this.puffGeo=new R(.075,.075,.075)}setNight(e){let t=i.clamp(e,0,1);this.nightAmount=t,this.packedSnowMat.uniforms.uNight.value=t,this.shadowMat.color.copy(this._dayShadowColor).lerp(this._nightShadowColor,t);for(let e of this.shadowMats)e.color.copy(this.shadowMat.color)}placePigeonStamp(e,t,n){let i=new E;i.position.set(e,0,t);let a=(e,t)=>new N({color:e,roughness:t,metalness:.02,flatShading:!0,transparent:!0,opacity:.72}),o=a(0xb98558,.78),s=a(9199676,.82),c=a(6520735,.8),l=a(4544108,.88),u=a(0xcad7e6,.72),d=[o,s,c,l,u],f=new E,p=this.cachedStampGeos,h=new r(p.knob,o);h.position.set(0,1.14,0),f.add(h);let g=new r(p.stem,s);g.position.set(0,.72,0),f.add(g);let _=new r(p.block,c);_.position.set(0,.29,0),f.add(_);let v=new r(p.pad,l);v.position.set(0,.07,0),f.add(v);let y=new r(p.badge,u);y.position.set(0,.29,.43),f.add(y),f.traverse(e=>{e.isMesh&&(e.renderOrder=7)}),f.position.set(0,.28,0),f.rotation.set(.04,-.24,.05),i.add(f);let b=this.shadowMat.clone();b.color.copy(this.shadowMat.color),b.opacity=.16,this.shadowMats.add(b);let x=new r(this.shadowGeo,b);x.scale.set(1.15,1,.9),x.position.set(.16,.012,.16),x.renderOrder=2,i.add(x);let S=new m({color:0xf7faff,transparent:!0,opacity:0,depthWrite:!1}),C=[];for(let e=0;e<10;e++){let t=new r(this.puffGeo,S);t.visible=!1,t.renderOrder=8;let n=e/10*Math.PI*2+e%2*.18,a=.58+e%3*.24;i.add(t),C.push({mesh:t,vx:Math.cos(n)*a,vy:.68+e%3*.28,vz:Math.sin(n)*a})}this.scene.add(i),this.activeStamps.push({group:i,stampRig:f,stampMaterials:d,shadow:x,shadowMat:b,puffMat:S,puffs:C,onStampImpact:n,impacted:!1,elapsed:0,duration:.86})}placeSculpture(e,t,n,i){let a=new E;a.position.set(t,0,n),a.rotation.y=-.22;let o=e===`snowDino`?ti(this.packedSnowMat):ei(this.packedSnowMat),s=e===`snowDino`?.94:.96;o.scale.setScalar(s),o.visible=!1,o.traverse(e=>{e.isMesh&&(e.renderOrder=4)}),a.add(o);let c=this.shadowMat.clone();c.color.copy(this.shadowMat.color),c.opacity=0,this.shadowMats.add(c);let l=new r(this.shadowGeo,c);l.scale.set(e===`snowDino`?1.38:1.15,1,.85),l.position.set(.14,.012,.14),l.renderOrder=2,a.add(l),a.userData.shadowMat=c;let u=ri(e,e===`snowDino`?this.cachedClipShells.snowDino:this.cachedClipShells.snowPigeon);u.root.scale.setScalar(s),u.root.position.y=1.35,u.frontHalf.rotation.y=.64,u.backHalf.rotation.y=-.64,u.root.traverse(e=>{e.isMesh&&(e.renderOrder=7)}),a.add(u.root);let d=new m({color:0xf7faff,transparent:!0,opacity:0,depthWrite:!1}),f=[];for(let e=0;e<12;e++){let t=new r(this.puffGeo,d);t.visible=!1,t.renderOrder=8;let n=e/12*Math.PI*2+e%3*.2,i=.55+e%4*.22;a.add(t),f.push({mesh:t,vx:Math.cos(n)*i,vy:.75+e%3*.35,vz:Math.sin(n)*i})}return this.scene.add(a),this.sculptures.push(a),this.activeClips.push({group:a,creature:o,baseScale:s,shadowMat:c,clip:u,puffMat:d,puffs:f,onClampImpact:i,impacted:!1,elapsed:0,duration:.78}),a}update(e){for(let t=this.activeClips.length-1;t>=0;t--){let n=this.activeClips[t];n.elapsed+=e;let r=n.elapsed;if(r<.17){let e=1-(1-r/.17)**3;n.clip.root.position.y=i.lerp(1.35,0,e),n.clip.frontHalf.rotation.y=.64,n.clip.backHalf.rotation.y=-.64}else if(r<.36){let e=(r-.17)/.19,t=e<.5?2*e*e:1-(-2*e+2)**2/2,a=i.lerp(.64,0,t);if(n.clip.root.position.y=-Math.sin(e*Math.PI)*.06,n.clip.frontHalf.rotation.y=a,n.clip.backHalf.rotation.y=-a,!n.impacted&&e>=.72){n.impacted=!0,n.creature.visible=!0,n.creature.scale.set(n.baseScale,n.baseScale*.86,n.baseScale),typeof n.onClampImpact==`function`&&n.onClampImpact();for(let e of n.puffs)e.mesh.visible=!0,e.mesh.position.set(0,.24,0);n.puffMat.opacity=.92}}else if(r<.57){let e=1-(1-(r-.36)/.21)**3,t=i.lerp(0,.76,e);n.clip.root.position.y=0,n.clip.frontHalf.rotation.y=t,n.clip.backHalf.rotation.y=-t;let a=i.lerp(.86,1,e);n.creature.scale.set(n.baseScale,n.baseScale*a,n.baseScale),n.shadowMat.opacity=.26*e}else if(r<n.duration){let e=(r-.57)/(n.duration-.57),t=e*e;n.clip.root.position.y=i.lerp(0,1.45,t),n.clip.frontHalf.rotation.y=.76+e*.12,n.clip.backHalf.rotation.y=-(.76+e*.12),n.creature.scale.setScalar(n.baseScale),n.shadowMat.opacity=.26;let a=Math.max(0,1-e*1.15);for(let e of n.clip.materials)e.opacity=a}if(n.impacted){let e=Math.max(0,r-.3),t=Math.min(e/.44,1);n.puffMat.opacity=Math.max(0,(1-t)*.85);for(let r of n.puffs){r.mesh.position.set(r.vx*e,Math.max(.03,.22+r.vy*e-2.1*e*e),r.vz*e);let n=1-t*.65;r.mesh.scale.setScalar(Math.max(.01,n))}}r>=n.duration&&(n.creature.visible=!0,n.creature.scale.setScalar(n.baseScale),n.shadowMat.opacity=.26,this._disposeClipRig(n),this.activeClips.splice(t,1))}for(let t=this.activeStamps.length-1;t>=0;t--){let n=this.activeStamps[t];n.elapsed+=e;let r=n.elapsed,a=n.stampRig,o=1,s=.22,c=1,l=.14;if(r<.16){let e=r/.16,t=1-(1-e)**3,n=i.lerp(.28,1.48,t);a.position.set(i.lerp(0,-.1,t),n,i.lerp(0,-.05,t)),a.rotation.set(i.lerp(.04,-.22,t),-.24,i.lerp(.05,-.15,t));let u=Math.sin(e*Math.PI)*.07;a.scale.set(1-u*.55,1+u,1-u*.55),o=i.lerp(.72,1,Math.min(r/.06,1)),s=i.lerp(.2,.1,t),c=i.lerp(1.05,.72,t),l=i.lerp(.14,.34,t)}else if(r<.22){let e=(r-.16)/.06,t=Math.sin(e*Math.PI*.5);a.position.set(-.1,1.48+t*.06,-.05),a.rotation.set(-.22-t*.03,-.24,-.15-t*.02),a.scale.set(.98,1.03,.98),s=.09,c=.7,l=.36}else if(r<.32){let e=(r-.22)/.1,t=e**2.35;a.position.set(i.lerp(-.1,0,t),i.lerp(1.54,-.055,t),i.lerp(-.05,0,t)),a.rotation.set(i.lerp(-.25,0,t),-.24,i.lerp(-.17,0,t));let n=Math.sin(e*Math.PI)*.09;a.scale.set(1-n*.45,1+n,1-n*.45),s=i.lerp(.09,.3,t),c=i.lerp(.7,1.18,t),l=i.lerp(.36,.08,t)}else if(r<.46){n.impacted||this._triggerStampImpact(n);let e=(r-.32)/.14,t=1-(1-e)**3,o=(1-t)*.15;a.position.set(0,i.lerp(-.055,-.02,t),0),a.rotation.set(0,-.24,Math.sin(e*Math.PI)*.03),a.scale.set(1+o*.72,1-o,1+o*.72),s=.3,c=i.lerp(1.22,1.14,t),l=.08}else if(r<n.duration){n.impacted||this._triggerStampImpact(n);let e=(r-.46)/(n.duration-.46),t=e*e*(3-2*e),u=.98*e**1.38,d=-.02+2.02*(1-(1-e)**2.25),f=-.34*e**1.45;a.position.set(u,d,f),a.rotation.set(-.16*Math.sin(e*Math.PI*.85),-.24+.34*t,-.46*t);let p=Math.sin(Math.min(e*2.2,1)*Math.PI)*.04;a.scale.set(1-p*.4,1+p,1-p*.4);let m=i.clamp((e-.14)/.84,0,1);o=1-m*m*(3-2*m);let h=i.clamp(e/.55,0,1);s=.3*(1-h*h),c=i.lerp(1.14,.62,h),l=i.lerp(.08,.38,h)}for(let e of n.stampMaterials)e.opacity=o;if(n.shadowMat.opacity=s,n.shadow.scale.set(1.15*c,1,.9*c),n.shadow.position.set(l+a.position.x*.45,.012,l+a.position.z*.35),n.impacted){let e=Math.max(0,r-.32),t=Math.min(e/.4,1);n.puffMat.opacity=Math.max(0,(1-t)*.82);for(let r of n.puffs){r.mesh.position.set(r.vx*e,Math.max(.025,.12+r.vy*e-2.3*e*e),r.vz*e);let n=1-t*.68;r.mesh.scale.setScalar(Math.max(.01,n))}}r>=n.duration&&(n.impacted||this._triggerStampImpact(n),this._disposeStampAnim(n),this.activeStamps.splice(t,1))}}_triggerStampImpact(e){e.impacted=!0,typeof e.onStampImpact==`function`&&e.onStampImpact();for(let t of e.puffs)t.mesh.visible=!0,t.mesh.position.set(0,.12,0);e.puffMat.opacity=.86}_disposeStampAnim(e){this.scene.remove(e.group);for(let t of e.stampMaterials)t.dispose();this.shadowMats.delete(e.shadowMat),e.shadowMat.dispose(),e.puffMat.dispose()}finishAllAnimations(){for(let e of this.activeClips)e.impacted||(e.impacted=!0,typeof e.onClampImpact==`function`&&e.onClampImpact()),e.creature.visible=!0,e.creature.scale.setScalar(e.baseScale),e.shadowMat.opacity=.26,this._disposeClipRig(e);this.activeClips.length=0;for(let e of this.activeStamps)e.impacted||(e.impacted=!0,typeof e.onStampImpact==`function`&&e.onStampImpact()),this._disposeStampAnim(e);this.activeStamps.length=0}_disposeClipRig(e){let t=new Set([this.cachedClipShells.snowPigeon.front,this.cachedClipShells.snowPigeon.back,this.cachedClipShells.snowDino.front,this.cachedClipShells.snowDino.back]);e.group.remove(e.clip.root),e.clip.root.traverse(e=>{e.isMesh&&e.geometry&&!t.has(e.geometry)&&e.geometry.dispose()});for(let t of e.clip.materials)t.dispose();for(let t of e.puffs)e.group.remove(t.mesh);e.puffMat.dispose()}_disposeGroup(e){e.traverse(e=>{e.isMesh&&e.geometry&&e.geometry!==this.shadowGeo&&e.geometry!==this.puffGeo&&e.geometry.dispose()}),e.userData&&e.userData.shadowMat&&(this.shadowMats.delete(e.userData.shadowMat),e.userData.shadowMat.dispose())}stashAll(){this.finishAllAnimations(),this.discardStash();for(let e of this.sculptures)this.scene.remove(e),this.stashed.push(e);this.sculptures.length=0}restoreStash(){this.finishAllAnimations();for(let e of this.sculptures)this.scene.remove(e),this._disposeGroup(e);this.sculptures.length=0;for(let e of this.stashed)this.scene.add(e),this.sculptures.push(e);this.stashed.length=0}discardStash(){for(let e of this.stashed)this._disposeGroup(e);this.stashed.length=0}hasStash(){return this.stashed.length>0}clear(){for(let e of this.activeClips)this._disposeClipRig(e);this.activeClips.length=0;for(let e of this.activeStamps)this._disposeStampAnim(e);this.activeStamps.length=0;for(let e of this.sculptures)this.scene.remove(e),this._disposeGroup(e);this.sculptures.length=0,this.discardStash()}dispose(){this.clear(),this.cachedClipShells.snowPigeon.front.dispose(),this.cachedClipShells.snowPigeon.back.dispose(),this.cachedClipShells.snowDino.front.dispose(),this.cachedClipShells.snowDino.back.dispose(),Object.values(this.cachedStampGeos).forEach(e=>e.dispose()),this.packedSnowMat.dispose(),this.shadowGeo.dispose(),this.shadowMat.dispose(),this.puffGeo.dispose()}};function Z(e,t,n){return Math.max(t,Math.min(n,e))}function ai(e,t,n){let r=(t-e+Math.PI)%(Math.PI*2)-Math.PI;return r<-Math.PI&&(r+=Math.PI*2),e+r*n}function oi(n,r,i){let a=document.createElement(`canvas`);a.width=n,a.height=r;let o=a.getContext(`2d`);o.imageSmoothingEnabled=!1,i(o,n,r);let s=new F(a);return s.colorSpace=t,s.minFilter=e,s.magFilter=e,s.generateMipmaps=!1,s.needsUpdate=!0,s}function si(){return oi(64,32,(e,t,n)=>{e.fillStyle=`#E8D1B2`,e.fillRect(0,0,t,n);let r=4219,i=()=>(r=r*1664525+0x3c6ef35f>>>0)/4294967296;for(let r=0;r<n;r++)for(let n=0;n<t;n++){let t=i();t<.14?(e.fillStyle=`#DFC4A0`,e.fillRect(n,r,1,1)):t>.88&&(e.fillStyle=`#F2E2CA`,e.fillRect(n,r,1,1))}e.fillStyle=`#F0DEC5`,e.fillRect(24,15,16,12),e.fillRect(26,13,12,15),e.fillStyle=`#A86B3B`,e.fillRect(31,4,2,9),e.fillStyle=`#945B2F`,e.fillRect(31,5,1,7),e.fillStyle=`#A86B3B`,e.fillRect(27,4,2,4),e.fillRect(26,7,2,5),e.fillRect(25,10,2,3),e.fillRect(35,4,2,4),e.fillRect(36,7,2,5),e.fillRect(37,10,2,3),e.fillStyle=`#A66939`,e.fillRect(16,15,7,2),e.fillRect(18,19,5,2),e.fillRect(41,15,7,2),e.fillRect(41,19,5,2),e.fillStyle=`#A46839`,e.fillRect(2,6,4,16),e.fillRect(58,6,4,16),e.fillRect(9,8,3,12),e.fillRect(52,8,3,12)})}function ci(){return oi(64,32,(e,t,n)=>{e.fillStyle=`#E5CCA8`,e.fillRect(0,0,t,n),e.fillStyle=`#F2E3CD`,e.fillRect(0,0,11,n),e.fillRect(53,0,11,n);let r=8831,i=()=>(r=r*1664525+0x3c6ef35f>>>0)/4294967296;for(let r=0;r<n;r++)for(let n=0;n<t;n++){let t=i();t<.14?(e.fillStyle=`#DABF99`,e.fillRect(n,r,1,1)):t>.89&&(e.fillStyle=`#F3E5D0`,e.fillRect(n,r,1,1))}for(let t of[6,13,20])e.fillStyle=`#A5693A`,e.fillRect(14,t,36,3),e.fillStyle=`#B77B4B`,e.fillRect(11,t+1,4,2),e.fillRect(49,t+1,4,2);e.fillStyle=`#975E31`,e.fillRect(30,3,4,24)})}function li(){return oi(32,32,(e,t,n)=>{e.fillStyle=`#E6CEAB`,e.fillRect(0,0,t,n),e.fillStyle=`#A6693A`,e.fillRect(0,8,t,4),e.fillRect(0,17,t,4),e.fillStyle=`#F0E0C9`,e.fillRect(0,25,t,7);let r=1923,i=()=>(r=r*1664525+0x3c6ef35f>>>0)/4294967296;for(let r=0;r<n;r++)for(let n=0;n<t;n++)i()<.12&&(e.fillStyle=`rgba(130, 82, 42, 0.14)`,e.fillRect(n,r,1,1))})}function ui(){let e=oi(32,32,(e,t,n)=>{e.fillStyle=`#B81E28`,e.fillRect(0,0,t,n),e.fillStyle=`#174A2E`,e.fillRect(0,4,t,8),e.fillRect(0,20,t,8),e.fillRect(4,0,8,n),e.fillRect(20,0,8,n),e.fillStyle=`#0D2F1D`,e.fillRect(4,4,8,8),e.fillRect(20,4,8,8),e.fillRect(4,20,8,8),e.fillRect(20,20,8,8),e.fillStyle=`#D92E3A`,e.fillRect(0,14,t,2),e.fillRect(14,0,2,n),e.fillStyle=`#E8C55A`,e.fillRect(0,7,t,1),e.fillRect(7,0,1,n),e.fillRect(0,23,t,1),e.fillRect(23,0,1,n),e.fillStyle=`#F2EFE6`,e.fillRect(0,15,t,1),e.fillRect(15,0,1,n)});return e.wrapS=ce,e.wrapT=ce,e}function di(){let e=[`................`,`................`,`...###....###...`,`..#ppp#..#ppp#..`,`.#pwwpp##ppppq#.`,`.#pwpppppppppq#.`,`.#pppppppppppq#.`,`.#pppppppppppq#.`,`..#pppppppppq#..`,`...#pppppppq#...`,`....#pppppq#....`,`.....#pppq#.....`,`......#pq#......`,`.......##.......`,`................`,`................`],t={"#":`#5E273A`,p:`#FF9EB8`,q:`#EC7697`,w:`#FFF0F5`};return oi(16,16,n=>{for(let r=0;r<16;r++)for(let i=0;i<16;i++){let a=t[e[r][i]];a&&(n.fillStyle=a,n.fillRect(i,r,1,1))}})}function Q(e){return new N({roughness:.88,metalness:.02,flatShading:!0,...e})}var ea=class{constructor(e,t){this.scene=e,this.camera=t,this._disposables={geometries:[],materials:[],textures:[]},this.raycaster=new g,this._ndc=new l,this._dragPlane=new h(new C(0,1,0),-1.05),this._rayHit=new C,this._tmpVec=new C,this.nightAmount=0,this._dayShadowColor=new O(8953272),this._nightShadowColor=new O(2370647),this.headTex=this._trackTex(si()),this.bodyTex=this._trackTex(ci()),this.legTex=this._trackTex(li()),this.scarfTex=this._trackTex(ui()),this.heartTex=this._trackTex(di()),this.root=new E;let n=-15.4,i=this._getSafeWanderBounds(n),a=Z(-1.2,i.xMin*.45,i.xMax*.45);this.root.position.set(a,0,n),this.root.rotation.y=.32,this._buildCatModel(),this.scene.add(this.root);let o=this._trackGeo(new D(.4,14));o.rotateX(-Math.PI/2),this.shadowMat=this._trackMat(new m({color:8953272,transparent:!0,opacity:.27,depthWrite:!1})),this.shadowMesh=new r(o,this.shadowMat),this.shadowMesh.scale.set(1.08,1,1.32),this.shadowMesh.position.set(this.root.position.x+.07,.014,this.root.position.z+.07),this.shadowMesh.renderOrder=2,this.scene.add(this.shadowMesh),this.puffGeo=this._trackGeo(new R(.045,.045,.045)),this.activePuffs=[],this.activeHearts=[],this.state=`idle`,this.stateTimer=1.1,this.walkPhase=0,this.idleTime=0,this.expression=`normal`,this.targetPos=new C(-.4,0,-14.8),this.yaw=.35,this.walkSpeed=.92,this.liftHeight=0,this.targetLiftPos=new C,this.dragVelX=0,this.dragVelZ=0,this.swingRoll=0,this.swingPitch=0,this.swingRollVel=0,this.swingPitchVel=0,this.fallVy=0,this.landingTimer=0,this.onLandCallback=null,this._hangBlend=0,this._happyBlend=0,this._eatBlend=0,this._eatBiteTimer=0,this._eatAnimTime=0,this._postMealTimer=0,this._legAngles={fl:0,fr:0,bl:0,br:0},this._legSplay=0,this._headNod=0,this._headTilt=0,this._headYaw=0,this._targetHeadYaw=0,this._targetHeadTilt=0,this.setExpression(`normal`)}_trackGeo(e){return this._disposables.geometries.push(e),e}_trackMat(e){return this._disposables.materials.push(e),e}_trackTex(e){return this._disposables.textures.push(e),e}_buildCatModel(){let e=this._trackMat(Q({map:this.headTex,roughness:.9})),t=this._trackMat(Q({map:this.bodyTex,roughness:.9})),n=this._trackMat(Q({map:this.legTex,roughness:.9})),i=this._trackMat(Q({color:0xe9d3b4,roughness:.9})),a=this._trackMat(Q({color:0xa6693a,roughness:.88})),o=this._trackMat(Q({color:0xf4d4da,roughness:.86})),s=this._trackMat(Q({color:0xd8bb92,roughness:.85})),c=this._trackMat(Q({color:4926491,roughness:.82})),l=this._trackMat(new N({color:0xffffff,roughness:.45,flatShading:!0})),d=this._trackMat(new m({color:0xff9fb8,transparent:!0,opacity:.78})),f=this._trackMat(Q({color:0xd4252e,roughness:.84})),p=this._trackMat(Q({color:0xf7f8fb,roughness:.95})),h=this._trackMat(Q({map:this.scarfTex,roughness:.86})),g=this._trackMat(Q({color:0xb81e28,roughness:.9})),v=this._trackMat(Q({color:1526318,roughness:.9}));this.modelRoot=new E,this.modelRoot.scale.setScalar(.53),this.root.add(this.modelRoot),this.bodyPivot=new E,this.bodyPivot.position.set(0,.64,.16),this.modelRoot.add(this.bodyPivot),this.bodyContent=new E,this.bodyContent.position.set(0,-.64,-.16),this.bodyPivot.add(this.bodyContent);let b=this._trackGeo(new re(.285,.54,4,10));b.rotateX(Math.PI*.5);let x=b.attributes.position;for(let e=0;e<x.count;e++){let t=x.getX(e),n=x.getY(e),r=x.getZ(e);if(n<-.04&&Math.abs(r)<.3){let t=Math.cos(r/.3*Math.PI*.5);x.setY(e,n+t*.032)}if(Math.abs(r)<.28){let n=1-Math.cos(r/.28*Math.PI*.5)*.045;x.setX(e,t*n)}}b.computeVertexNormals();let S=new r(b,t);S.scale.set(1.04,.96,1),S.position.set(0,.57,-.06),this.bodyContent.add(S);let C=(e,t,a,o)=>{let s=new E;s.position.set(e,t,a);let c=this._trackGeo(new y(o?.158:.145,8,6)),l=new r(c,i);l.scale.set(1,1.06,o?1.14:1.04),l.position.set(0,.02,0),s.add(l);let u=o?.47:.46,d=this._trackGeo(new I(.128,.114,u,7,1)),f=new r(d,n);f.position.set(0,-u*.46,0),s.add(f);let p=this._trackGeo(new y(.128,7,6)),m=new r(p,i);return m.scale.set(1.02,.72,1.18),m.position.set(0,-u+.05,.035),s.add(m),this.bodyContent.add(s),s};this.legs={fl:C(.165,.47,.21,!1),fr:C(-.165,.47,.21,!1),bl:C(.17,.48,-.31,!0),br:C(-.17,.48,-.31,!0)},this.tailBase=new E,this.tailBase.position.set(0,.65,-.46),this.tailBase.rotation.x=-.68,this.bodyContent.add(this.tailBase);let w=this._trackGeo(new y(.115,7,6)),T=new r(w,i);T.position.set(0,0,0),this.tailBase.add(T);let D=this._trackGeo(new I(.088,.108,.28,7)),O=new r(D,i);O.position.set(0,.13,0),this.tailBase.add(O);let ee=this._trackGeo(new I(.092,.098,.11,7)),A=new r(ee,a);A.position.set(0,.19,0),this.tailBase.add(A),this.tailMid=new E,this.tailMid.position.set(0,.25,0),this.tailMid.rotation.x=.12,this.tailBase.add(this.tailMid);let j=this._trackGeo(new y(.09,7,6)),M=new r(j,a);this.tailMid.add(M);let te=this._trackGeo(new I(.08,.089,.24,7)),ne=new r(te,i);ne.position.set(0,.11,0),this.tailMid.add(ne);let P=this._trackGeo(new I(.084,.087,.11,7)),F=new r(P,a);F.position.set(0,.14,0),this.tailMid.add(F),this.tailTip=new E,this.tailTip.position.set(0,.21,0),this.tailTip.rotation.x=.08,this.tailMid.add(this.tailTip);let L=this._trackGeo(new y(.082,7,6)),ie=new r(L,i);this.tailTip.add(ie);let ae=this._trackGeo(new y(.09,7,6)),z=new r(ae,a);z.scale.set(.95,1.45,.95),z.position.set(0,.09,0),this.tailTip.add(z);let oe=this._trackGeo(new u(.28,.088,6,12));oe.rotateX(Math.PI*.5);let se=new r(oe,h);se.position.set(0,.64,.33),se.rotation.x=.36,se.scale.set(1.06,1,.96),this.bodyContent.add(se);let B=(e,t,n,i,a,o)=>{let s=new E;s.position.set(n,.58,i),s.rotation.set(.22,a,o);let c=this._trackGeo(new R(t,e,.055)),l=new r(c,h);l.position.set(0,-e*.5,0),s.add(l);let u=this._trackGeo(new R(.022,.13,.022));for(let n=0;n<6;n++){let i=-t*.4+n/5*(t*.8),a=new r(u,n%2==0?g:v);a.position.set(i,-e-.055,(n%2==0?1:-1)*.008),a.rotation.z=(n-2.5)*.05,s.add(a)}return this.bodyContent.add(s),s};this.scarfTailA=B(.56,.23,-.18,.49,-.24,-.36),this.scarfTailB=B(.48,.21,-.29,.44,-.42,-.54),this.headPivot=new E,this.headPivot.position.set(0,.84,.44),this.bodyContent.add(this.headPivot);let ce=this._trackGeo(new y(.44,12,9)),le=new r(ce,e);le.scale.set(1.06,.88,1.24),le.rotation.y=-Math.PI*.5,this.headPivot.add(le);let ue=e=>{let t=new E;t.position.set(e*.36,.3,-.02),t.rotation.set(.1,e*.18,-e*.36);let n=this._trackGeo(new k(.18,.34,4));n.rotateY(Math.PI*.25);let i=new r(n,a);i.scale.set(1,1,.62),i.position.set(0,.12,0),t.add(i);let s=this._trackGeo(new k(.115,.23,4));s.rotateY(Math.PI*.25);let c=new r(s,o);return c.scale.set(1,1,.45),c.position.set(0,.1,.048),t.add(c),this.headPivot.add(t),t};this.earL=ue(1),this.earR=ue(-1);let V=this._trackGeo(new R(.24,.028,.028));for(let e of[-1,1]){let t=new r(V,s);t.position.set(e*.57,-.01,.16),t.rotation.set(0,-e*.25,e*.22),this.headPivot.add(t);let n=new r(V,s);n.position.set(e*.56,-.09,.18),n.rotation.set(0,-e*.22,-e*.08),this.headPivot.add(n)}this.hatGroup=new E,this.hatGroup.position.set(-.08,.33,.02),this.hatGroup.rotation.set(-.06,.1,-.26),this.headPivot.add(this.hatGroup);let H=this._trackGeo(new u(.245,.082,6,10));H.rotateX(Math.PI*.5);let U=new r(H,p);U.position.set(0,.03,0),this.hatGroup.add(U);let W=this._trackGeo(new I(.14,.24,.24,8)),G=new r(W,f);G.position.set(0,.16,0),this.hatGroup.add(G),this.hatTipPivot=new E,this.hatTipPivot.position.set(0,.26,0),this.hatTipPivot.rotation.set(.12,.15,-1.18),this.hatGroup.add(this.hatTipPivot);let de=this._trackGeo(new k(.145,.36,7)),et=new r(de,f);et.position.set(0,.16,0),this.hatTipPivot.add(et);let tt=this._trackGeo(new _(.105,1)),nt=new r(tt,p);nt.position.set(0,.36,0),this.hatTipPivot.add(nt),this.faceRoot=new E,this.faceRoot.position.set(0,-.02,.445),this.headPivot.add(this.faceRoot),this.expressions={normal:this._buildNormalFace(c),happy:this._buildHappyFace(c,d),dazed:this._buildDazedFace(c,l)};for(let e of Object.values(this.expressions))this.faceRoot.add(e);this.root.traverse(e=>{e.isMesh&&(e.renderOrder=5)});let rt=this._trackGeo(new y(1.25,8,6)),it=this._trackMat(new m({visible:!1}));this.hitProxy=new r(rt,it),this.hitProxy.position.set(0,.68,.08),this.bodyContent.add(this.hitProxy)}_addFaceCurve(e,t,n,i,a=.03){let o=this._trackGeo(new R(1,n,n*.9));for(let s=0;s<t.length-1;s++){let[c,l]=t[s],[u,d]=t[s+1],f=u-c,p=d-l,m=Math.hypot(f,p),h=(c+u)*.5,g=(l+d)*.5,_=-(h*h)*.42-g*g*.25+a,v=new r(o,i);v.scale.set(m+n*.45,1,1),v.position.set(h,g,_),v.rotation.z=Math.atan2(p,f),v.rotation.y=-h*.72,e.add(v)}}_buildNormalFace(e){let t=new E,n=this._trackGeo(new y(.056,7,6));for(let i of[-1,1]){let a=new r(n,e);a.scale.set(.76,1.18,.52),a.position.set(i*.215,.065,.005585500000000004),a.rotation.set(0,-i*.28,-i*.14),t.add(a)}return this._addFaceCurve(t,[[-.21,-.01],[-.17,-.09],[-.1,-.125],[-.03,-.095],[0,-.06],[.03,-.095],[.1,-.125],[.17,-.09],[.21,-.01]],.038,e,.025),t}_buildHappyFace(e,t){let n=new E;for(let t of[-1,1]){let r=t*.22,i=[[r-.075,.045],[r-.035,.105],[r+0,.118],[r+.035,.105],[r+.075,.045]];this._addFaceCurve(n,i,.036,e,.03)}this._addFaceCurve(n,[[-.245,.028],[-.195,-.065],[-.11,-.11],[-.03,-.08],[0,-.048],[.03,-.08],[.11,-.11],[.195,-.065],[.245,.028]],.04,e,.028);let i=this._trackGeo(new R(.11,.055,.02));for(let e of[-1,1]){let a=new r(i,t);a.position.set(e*.3,-.04,-.012),a.rotation.y=-e*.42,n.add(a)}return n}_buildDazedFace(e,t){let n=new E,i=this._trackGeo(new I(.082,.082,.028,10));i.rotateX(Math.PI*.5);let a=this._trackGeo(new u(.082,.018,6,10)),o=this._trackGeo(new y(.034,7,6)),s=this._trackGeo(new R(.022,.022,.022));for(let c of[-1,1]){let l=new E;l.position.set(c*.215,.075,.002585500000000001),l.rotation.y=-c*.26;let u=new r(i,t);l.add(u);let d=new r(a,e);d.position.z=.008,l.add(d);let f=new r(o,e);f.scale.set(1,1,.55),f.position.set(0,0,.014),l.add(f);let p=new r(s,t);p.position.set(.024,.026,.024),l.add(p),n.add(l)}return this._addFaceCurve(n,[[-.085,-.085],[-.04,-.072],[0,-.092],[.04,-.072],[.085,-.085]],.034,e,.026),n}setExpression(e){if(this.expressions[e]){this.expression=e;for(let[t,n]of Object.entries(this.expressions))n.visible=t===e}}setNight(e){let t=Z(e,0,1);this.nightAmount=t,this.shadowMat.color.copy(this._dayShadowColor).lerp(this._nightShadowColor,t)}_getSafeWanderBounds(e){let t=Z(e,-19.4,-12.6),n=this.camera.position,r=Math.hypot(n.y,n.z-t),a=i.degToRad(this.camera.fov),o=Math.tan(a*.5)*r*this.camera.aspect,s=Math.max(.68,o*.12),c=Math.max(.65,Math.min(12.5,o-s));return{xMin:-c,xMax:c,zMin:-19.2,zMax:-12.6}}handleResize(){let e=this._getSafeWanderBounds(this.root.position.z);this.root.position.x=Z(this.root.position.x,e.xMin,e.xMax),this.root.position.z=Z(this.root.position.z,e.zMin,e.zMax),this.targetPos.x=Z(this.targetPos.x,e.xMin,e.xMax),this.targetPos.z=Z(this.targetPos.z,e.zMin,e.zMax)}_pickNewWanderTarget(){let e=-12.6-Math.random()*6.6,t=this._getSafeWanderBounds(e),n=t.xMin+Math.random()*(t.xMax-t.xMin),r=this.root.position.x,i=this.root.position.z,a=t.xMax-t.xMin;Math.hypot(n-r,e-i)<Math.min(1.6,Math.max(.65,a*.55))&&(n=r>0?t.xMin*.65:t.xMax*.65),this.targetPos.set(Z(n,t.xMin,t.xMax),0,e)}hitTest(e,t,n,r){return this._ndc.x=e/n*2-1,this._ndc.y=-(t/r)*2+1,this.raycaster.setFromCamera(this._ndc,this.camera),this.root.updateMatrixWorld(!0),this.raycaster.intersectObject(this.hitProxy,!1).length>0}_screenToDragPoint(e,t,n,r){this._ndc.x=e/n*2-1,this._ndc.y=-(t/r)*2+1,this.raycaster.setFromCamera(this._ndc,this.camera);let i=this.raycaster.ray.intersectPlane(this._dragPlane,this._rayHit);if(!i)return null;let a=Z(i.z,-19.8,-11.8),o=this._getSafeWanderBounds(a);return{x:Z(i.x,o.xMin,o.xMax),z:a}}triggerPet(){this.state!==`held`&&this.state!==`falling`&&(this.state=`petted`,this.stateTimer=2.25,this.setExpression(`happy`),this._spawnHeartBurst(4))}_spawnHeartBurst(e=4){let t=this.root.position;for(let n=0;n<e;n++){let r=new o({map:this.heartTex,transparent:!0,opacity:0,depthWrite:!1}),i=new x(r);i.renderOrder=14;let a=(n-(e-1)*.5)*.21+(Math.random()-.5)*.09,s=(Math.random()-.5)*.16,c=t.y+.86+n%2*.1;i.position.set(t.x+a,c,t.z+s),i.scale.setScalar(.01),this.scene.add(i),this.activeHearts.push({sprite:i,mat:r,originX:t.x+a,startY:c,z:t.z+s,delay:n*.085,elapsed:0,duration:1.2+Math.random()*.22,riseSpeed:.72+Math.random()*.18,swayAmp:.1+Math.random()*.05,swayFreq:3.6+Math.random()*1.4,phase:Math.random()*Math.PI*2,maxScale:.26+n%2*.055})}}startScruffDrag(e,t,n,r){this.state=`held`,this.setExpression(`dazed`),this.fallVy=0,this.dragVelX=0,this.dragVelZ=0;let i=this._screenToDragPoint(e,t,n,r);i?this.targetLiftPos.set(i.x,1.05,i.z):this.targetLiftPos.set(this.root.position.x,1.05,this.root.position.z)}updateScruffDrag(e,t,n,r){if(this.state!==`held`)return;let i=this._screenToDragPoint(e,t,n,r);i&&this.targetLiftPos.set(i.x,1.05,i.z)}endScruffDrag(e){this.state===`held`&&(this.state=`falling`,this.fallVy=-.9,this.onLandCallback=typeof e==`function`?e:null)}_spawnLandingPuffs(){let e=this.root.position.x,t=this.root.position.z,n=new m({color:0xf7faff,transparent:!0,opacity:.85,depthWrite:!1}),i=[];for(let a=0;a<8;a++){let o=new r(this.puffGeo,n);o.position.set(e,.05,t),o.renderOrder=8,this.scene.add(o);let s=a/8*Math.PI*2+.2,c=.36+a%3*.14;i.push({mesh:o,cx:e,cz:t,vx:Math.cos(s)*c,vy:.45+a%2*.2,vz:Math.sin(s)*c})}this.activePuffs.push({mat:n,meshes:i,elapsed:0,duration:.38})}update(e,t=null,n=null){let r=Math.min(e,.05);this.idleTime+=r;let a=!1,o=t?t.getFishTarget():null;if(o&&(this.state===`idle`||this.state===`walking`||this.state===`petted`)&&(this.state=`chasingFish`,this.setExpression(`normal`),this._targetHeadYaw=0,this._targetHeadTilt=0),this.state===`idle`)this.stateTimer-=r,Math.random()<r*.7&&(this._targetHeadYaw=(Math.random()-.5)*.5,this._targetHeadTilt=(Math.random()-.5)*.14),this.stateTimer<=0&&(this._pickNewWanderTarget(),this.state=`walking`,this._targetHeadYaw=0,this._targetHeadTilt=0);else if(this.state===`walking`){a=!0;let e=this._getSafeWanderBounds(this.targetPos.z);this.targetPos.x=Z(this.targetPos.x,e.xMin,e.xMax),this.targetPos.z=Z(this.targetPos.z,e.zMin,e.zMax);let t=this.targetPos.x-this.root.position.x,n=this.targetPos.z-this.root.position.z,i=Math.hypot(t,n);if(i<.16)this.state=`idle`,this.stateTimer=1.9+Math.random()*2.4;else{let e=Math.atan2(t,n);this.yaw=ai(this.yaw,e,Math.min(1,r*5.2));let a=Math.abs((e-this.yaw+Math.PI)%(Math.PI*2)-Math.PI);a>Math.PI&&(a=Math.PI*2-a);let o=Z(1-a*.55,.35,1),s=Math.min(i,this.walkSpeed*o*r);this.root.position.x+=Math.sin(this.yaw)*s,this.root.position.z+=Math.cos(this.yaw)*s,this.walkPhase+=r*11.2*o}}else if(this.state===`chasingFish`){if(!o)this.state=`idle`,this.stateTimer=1.2;else{let e=o.x-this.root.position.x,t=o.z-this.root.position.z,n=Math.hypot(e,t),i=Math.atan2(e,t);this.yaw=ai(this.yaw,i,Math.min(1,r*8.5));let s=.56;if(n<=s&&(o.settled||o.bounces>=1))this.state=`eating`,this._eatAnimTime=0,this._eatBiteTimer=.24,this.setExpression(`happy`),this._spawnHeartBurst(2);else if(n>s*.92){a=!0;let e=Math.min(n-s*.85,1.65*r);this.root.position.x+=Math.sin(this.yaw)*Math.max(0,e),this.root.position.z+=Math.cos(this.yaw)*Math.max(0,e),this.walkPhase+=r*15.5}}}else if(this.state===`eating`){if(!o||!t)this.setExpression(`normal`),this.state=`idle`,this.stateTimer=1.4;else{this._eatAnimTime+=r,this._eatBiteTimer-=r;let e=o.x-this.root.position.x,i=o.z-this.root.position.z,a=Math.atan2(e,i);if(this.yaw=ai(this.yaw,a,Math.min(1,r*7)),this._eatBiteTimer<=0){let e=t.takeBite();n&&typeof n.onBite==`function`&&n.onBite(e.bitesTaken),e.finished?(this.state=`postMeal`,this._postMealTimer=0,this.stateTimer=.92,this.setExpression(`happy`),this._spawnHeartBurst(4),n&&typeof n.onMealFinished==`function`&&n.onMealFinished()):(this._spawnHeartBurst(2),this._eatBiteTimer=.62)}}}else if(this.state===`postMeal`)this._postMealTimer+=r,this.stateTimer-=r,this.yaw=ai(this.yaw,.14,Math.min(1,r*5)),this.stateTimer<=0&&(this.setExpression(`normal`),this.state=`idle`,this.stateTimer=1.6+Math.random()*1.8,this._targetHeadYaw=0,this._targetHeadTilt=0);else if(this.state===`petted`)this.stateTimer-=r,this.yaw=ai(this.yaw,.12,Math.min(1,r*4.5)),this._targetHeadYaw=Math.sin(this.idleTime*5.2)*.16,this._targetHeadTilt=Math.sin(this.idleTime*4.4)*.14,this.stateTimer<=0&&(this.setExpression(`normal`),this.state=`idle`,this.stateTimer=1.4+Math.random()*1.6,this._targetHeadYaw=0,this._targetHeadTilt=0);else if(this.state===`held`){let e=this.root.position.x,t=this.root.position.z,n=1-Math.exp(-r*18);this.root.position.x=i.lerp(e,this.targetLiftPos.x,n),this.root.position.z=i.lerp(t,this.targetLiftPos.z,n),this.root.position.y=i.lerp(this.root.position.y,this.targetLiftPos.y,1-Math.exp(-r*14));let a=(this.root.position.x-e)/Math.max(r,.001),o=(this.root.position.z-t)/Math.max(r,.001);this.dragVelX=i.lerp(this.dragVelX,a,.35),this.dragVelZ=i.lerp(this.dragVelZ,o,.35),this.yaw=ai(this.yaw,.24,Math.min(1,r*6.5));let s=Z(-this.dragVelX*.065,-.45,.45),c=Z(this.dragVelZ*.045,-.32,.32);this.swingRollVel+=(s-this.swingRoll)*42*r,this.swingRollVel*=Math.exp(-7.5*r),this.swingRoll=Z(this.swingRoll+this.swingRollVel*r,-.52,.52),this.swingPitchVel+=(c-this.swingPitch)*42*r,this.swingPitchVel*=Math.exp(-7.5*r),this.swingPitch=Z(this.swingPitch+this.swingPitchVel*r,-.38,.38)}else if(this.state===`falling`){this.fallVy-=26*r,this.root.position.y+=this.fallVy*r,this.root.position.x+=this.dragVelX*.22*r,this.root.position.z+=this.dragVelZ*.22*r,this.dragVelX*=Math.exp(-6*r),this.dragVelZ*=Math.exp(-6*r);let e=this._getSafeWanderBounds(this.root.position.z);if(this.root.position.x=Z(this.root.position.x,e.xMin,e.xMax),this.root.position.z=Z(this.root.position.z,e.zMin,e.zMax),this.swingRoll*=Math.exp(-9*r),this.swingPitch*=Math.exp(-9*r),this.root.position.y<=0&&(this.root.position.y=0,this.fallVy=0,this.state=`landing`,this.landingTimer=0,this._spawnLandingPuffs(),this.onLandCallback)){let e=Z((-this.root.position.z-10.2)/16.5,0,1);this.onLandCallback(e),this.onLandCallback=null}}else this.state===`landing`&&(this.landingTimer+=r,this.swingRoll*=Math.exp(-12*r),this.swingPitch*=Math.exp(-12*r),this.landingTimer>=.26&&this.expression!==`normal`&&this.setExpression(`normal`),this.landingTimer>=.48&&(this.setExpression(`normal`),this.state=`idle`,this.stateTimer=1.6+Math.random()*2));let s=this.state===`held`?1:this.state===`falling`?.55:0;this._hangBlend=i.lerp(this._hangBlend,s,1-Math.exp(-r*12));let c=+(this.state===`petted`||this.state===`eating`||this.state===`postMeal`);this._happyBlend=i.lerp(this._happyBlend,c,1-Math.exp(-r*10));let l=+(this.state===`eating`);this._eatBlend=i.lerp(this._eatBlend,l,1-Math.exp(-r*10)),this.root.rotation.y=this.yaw;let u=a?Math.sin(this.walkPhase):0,d=a?Math.max(0,Math.cos(this.walkPhase)):0,f=a?Math.max(0,-Math.cos(this.walkPhase)):0,p=u*.56-d*.14,m=u*.52-d*.12,h=-u*.56-f*.14,g=-u*.52-f*.12,_=Math.sin(this.idleTime*4)*.06,v=.72+_-this.swingPitch*.65,y=1.12-_*1.15-this.swingPitch*.85,b=1-Math.exp(-r*16);this._legAngles.fl=i.lerp(this._legAngles.fl,i.lerp(p,v,this._hangBlend),b),this._legAngles.fr=i.lerp(this._legAngles.fr,i.lerp(h,v+.06,this._hangBlend),b),this._legAngles.bl=i.lerp(this._legAngles.bl,i.lerp(g,y,this._hangBlend),b),this._legAngles.br=i.lerp(this._legAngles.br,i.lerp(m,y-.05,this._hangBlend),b),this.legs.fl.rotation.x=this._legAngles.fl,this.legs.fr.rotation.x=this._legAngles.fr,this.legs.bl.rotation.x=this._legAngles.bl,this.legs.br.rotation.x=this._legAngles.br;let x=this.swingRoll*.65*this._hangBlend;this.legs.fl.rotation.z=x-.12*this._hangBlend,this.legs.fr.rotation.z=x+.12*this._hangBlend,this.legs.bl.rotation.z=x*1.2+.07*this._hangBlend,this.legs.br.rotation.z=x*1.2-.07*this._hangBlend;let S=1+.22*this._hangBlend;this.legs.bl.scale.set(1,S,1),this.legs.br.scale.set(1,S,1);let C=a?Math.abs(Math.sin(this.walkPhase))*.055:0,w=a?Math.sin(this.walkPhase)*.048:0,T=this.state===`postMeal`?Math.sin(Math.min(this._postMealTimer/.36,1)*Math.PI)*.22:this._happyBlend*Math.abs(Math.sin(this.idleTime*6.5))*.045,E=1+Math.sin(this.idleTime*2.6)*.015,D=1,O=E,k=1;if(this.state===`landing`){let e=Z(this.landingTimer/.48,0,1),t=Math.exp(-e*5.2),n=-Math.sin(e*Math.PI*2.15)*t*.24;O=1+n,D=1-n*.65,k=1-n*.55}else this._hangBlend>.02&&(k=1+.18*this._hangBlend,D=1-.07*this._hangBlend);this.bodyPivot.position.y=.64+C+T;let ee=this._eatBlend*.14;this.bodyPivot.rotation.x=i.lerp((a?Math.sin(this.walkPhase*2)*.02:0)+ee,-1.05+this.swingPitch,this._hangBlend),this.bodyPivot.rotation.z=i.lerp(w,this.swingRoll,this._hangBlend),this.bodyPivot.scale.set(D,O,k),this._headYaw=i.lerp(this._headYaw,this._targetHeadYaw*(1-this._hangBlend),1-Math.exp(-r*7)),this._headTilt=i.lerp(this._headTilt,this._targetHeadTilt*(1-this._hangBlend),1-Math.exp(-r*7));let A=a?Math.sin(this.walkPhase*2)*.03:Math.sin(this.idleTime*2.6)*.02,j=this.state===`postMeal`?-.22*Math.sin(Math.min(this._postMealTimer/.55,1)*Math.PI):this._happyBlend*(1-this._eatBlend)*(Math.sin(this.idleTime*6.5)*.08-.06),M=this._eatBlend*(.28+Math.sin(this._eatAnimTime*12)*.16),N=.94-this.swingPitch*.55;this.headPivot.rotation.x=i.lerp(A+j+M,N,this._hangBlend),this.headPivot.rotation.y=this._headYaw,this.headPivot.rotation.z=this._headTilt+this._eatBlend*Math.sin(this._eatAnimTime*6)*.1-this.swingRoll*.45*this._hangBlend,this.hatTipPivot.rotation.z=-1.18+(a?Math.sin(this.walkPhase*2)*.08:Math.sin(this.idleTime*2.4)*.03)+this._eatBlend*Math.sin(this._eatAnimTime*12)*.09+this.swingRoll*.45;let te=this._happyBlend>.2||this.state===`chasingFish`?10.5:a?6.2:2.3,ne=this._happyBlend>.2||this.state===`chasingFish`?.36:a?.22:.11,P=Math.sin(this.idleTime*te)*ne*(1-this._hangBlend*.7);this.tailBase.rotation.x=i.lerp(-.68,-1.95-this.swingPitch*.5,this._hangBlend),this.tailBase.rotation.z=P+this.swingRoll*.7*this._hangBlend,this.tailMid.rotation.z=P*.85,this.tailTip.rotation.z=P*.75;let F=a?Math.sin(this.walkPhase+.7)*.14:Math.sin(this.idleTime*2)*.03;this.scarfTailA.rotation.x=i.lerp(.22+F,1.04-this.swingPitch*.6,this._hangBlend),this.scarfTailA.rotation.z=i.lerp(-.36,-.1+this.swingRoll*.85,this._hangBlend),this.scarfTailB.rotation.x=i.lerp(.24-F*.8,1.06-this.swingPitch*.65,this._hangBlend),this.scarfTailB.rotation.z=i.lerp(-.54,-.2+this.swingRoll*.9,this._hangBlend);let I=Math.max(0,this.root.position.y),L=Z(1-I*.28,.5,1.08),R=.07+I*.14;this.shadowMesh.position.set(this.root.position.x+R,.014,this.root.position.z+R),this.shadowMesh.rotation.y=this.yaw,this.shadowMesh.scale.set(1.08*L*D,1,1.32*L*k),this.shadowMat.opacity=Z(.27-I*.11,.1,.3);for(let e=this.activeHearts.length-1;e>=0;e--){let t=this.activeHearts[e];if(t.elapsed+=r,t.elapsed<t.delay)continue;let n=t.elapsed-t.delay,a=n/t.duration;if(a>=1){this.scene.remove(t.sprite),t.mat.dispose(),this.activeHearts.splice(e,1);continue}let o=Math.min(a/.18,1),s=o<1?Math.sin(o*Math.PI*.62)/Math.sin(Math.PI*.62):1,c=1-i.smoothstep(a,.58,1);t.sprite.scale.setScalar(Math.max(.01,t.maxScale*s)),t.mat.opacity=Math.min(o*1.4,1)*c;let l=Math.sin(n*t.swayFreq+t.phase)*t.swayAmp,u=t.startY+n*t.riseSpeed;t.sprite.position.set(t.originX+l,u,t.z)}for(let e=this.activePuffs.length-1;e>=0;e--){let t=this.activePuffs[e];t.elapsed+=r;let n=t.elapsed/t.duration;if(n>=1){for(let e of t.meshes)this.scene.remove(e.mesh);t.mat.dispose(),this.activePuffs.splice(e,1);continue}t.mat.opacity=Math.max(0,(1-n)*.82);let i=t.elapsed;for(let e of t.meshes)e.mesh.position.set(e.cx+e.vx*i,Math.max(.025,.08+e.vy*i-2.4*i*i),e.cz+e.vz*i),e.mesh.scale.setScalar(Math.max(.01,1-n*.65))}}dispose(){this.scene.remove(this.root),this.scene.remove(this.shadowMesh);for(let e of this.activeHearts)this.scene.remove(e.sprite),e.mat.dispose();this.activeHearts.length=0;for(let e of this.activePuffs){for(let t of e.meshes)this.scene.remove(t.mesh);e.mat.dispose()}this.activePuffs.length=0,this._disposables.geometries.forEach(e=>e.dispose()),this._disposables.materials.forEach(e=>e.dispose()),this._disposables.textures.forEach(e=>e.dispose())}},ta=`
  varying vec2 vLocalPos;
  varying vec3 vWorldPos;

  void main() {
    vLocalPos = position.xz;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`,na=`
  precision highp float;

  uniform float uTime;
  uniform float uNight;
  uniform vec2 uLakeRadius;

  varying vec2 vLocalPos;
  varying vec3 vWorldPos;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.12);
    return fract(p.x * p.y);
  }

  void main() {
    // Organic Scandinavian fjord-lake contour
    vec2 q = vLocalPos / uLakeRadius;
    float bayWave =
      sin(q.x * 3.1 + 0.55) * 0.14 +
      cos(q.x * 5.6 - 0.85) * 0.065 +
      sin(q.y * 2.2 + q.x * 1.4) * 0.07;
    float d = length(vec2(q.x, q.y * 1.08 + bayWave));

    float outerAlpha = 1.0 - smoothstep(0.84, 1.04, d);
    if (outerAlpha <= 0.005) discard;

    float iceCore   = 1.0 - smoothstep(0.56, 0.80, d);
    float frostBand = smoothstep(0.50, 0.76, d) * (1.0 - smoothstep(0.76, 0.94, d));
    float snowRim   = smoothstep(0.74, 0.92, d);

    // ---- Daytime calm Nordic glacial lake palette ----
    vec3 dayDeepIce  = vec3(0.615, 0.728, 0.842); // Tranquil Nordic fjord ice-blue
    vec3 dayShallow  = vec3(0.755, 0.832, 0.908); // Frosted shallow ice rim
    vec3 daySnowBank = vec3(0.885, 0.912, 0.946); // Seamless snowbank feather
    vec3 dayReflect  = vec3(0.855, 0.902, 0.955); // Soft reflected snow-peak veil

    // ---- Nighttime moonlit frozen lake palette ----
    vec3 nightDeepIce  = vec3(0.095, 0.140, 0.315);
    vec3 nightShallow  = vec3(0.185, 0.235, 0.435);
    vec3 nightSnowBank = vec3(0.258, 0.298, 0.508);
    vec3 nightReflect  = vec3(0.325, 0.388, 0.655);

    vec3 deepIce  = mix(dayDeepIce, nightDeepIce, uNight);
    vec3 shallow  = mix(dayShallow, nightShallow, uNight);
    vec3 snowBank = mix(daySnowBank, nightSnowBank, uNight);
    vec3 reflectC = mix(dayReflect, nightReflect, uNight);

    // Calm glassy depth gradient
    float depthGrad = smoothstep(-0.85, 0.75, q.y);
    vec3 col = mix(deepIce, shallow, depthGrad * 0.38 + (1.0 - iceCore) * 0.52);

    // Soft mirrored alpine reflection & calm horizontal ice sheen streaks
    float reflProfile =
      0.22 * sin(q.x * 2.8 + 0.8) +
      0.15 * cos(q.x * 5.0 - 0.6) -
      0.06;
    float reflMask = smoothstep(reflProfile + 0.36, reflProfile - 0.14, q.y) * iceCore;
    float streak = smoothstep(0.55, 0.95, sin(vWorldPos.z * 11.0 + sin(vWorldPos.x * 1.3) * 1.4) * 0.5 + 0.5);
    col = mix(col, reflectC, reflMask * (0.28 + 0.16 * streak));

    // Delicate brushed-ice micro texture
    float frostGrain = (hash21(floor(vWorldPos.xz / 0.065)) - 0.5) * 0.018;
    col += frostGrain * iceCore;

    // Fine, understated pinpoint ice/starlight sparkles (never chunky blocks)
    vec2 sparkCell = floor(vWorldPos.xz / 0.062);
    float sh = hash21(sparkCell + vec2(17.3, 53.9));
    float twinkle = 0.55 + 0.45 * sin(uTime * 1.35 + sh * 46.0);
    float glint = step(0.988, sh) * twinkle * iceCore;
    vec3 glintCol = mix(vec3(0.98, 0.99, 1.0), vec3(0.78, 0.86, 1.0), uNight);
    col = mix(col, glintCol, glint * mix(0.52, 0.72, uNight));

    // Subtle shaded far shoreline & bright frosted near ice rim
    float bankShade = smoothstep(-0.10, -0.78, q.y) * frostBand;
    vec3 bankShadow = mix(vec3(0.64, 0.72, 0.82), vec3(0.14, 0.18, 0.38), uNight);
    col = mix(col, bankShadow, bankShade * 0.42);
    col = mix(col, shallow, frostBand * 0.45);
    col = mix(col, snowBank, snowRim * 0.88);

    // Subtle horizon mist on the far shore
    vec3 mistCol = mix(vec3(0.863, 0.894, 0.933), vec3(0.235, 0.267, 0.455), uNight);
    float farMist = smoothstep(-0.15, -0.95, q.y) * 0.24;
    col = mix(col, mistCol, farMist);

    gl_FragColor = vec4(col, outerAlpha * 0.95);
  }
`,ra=`
  attribute float aHeightNorm;
  varying vec3 vNormal;
  varying float vHeightNorm;

  void main() {
    vNormal = normalize(mat3(modelMatrix) * normal);
    vHeightNorm = aHeightNorm;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`,ia=`
  precision highp float;

  uniform float uNight;
  uniform float uMistWeight;

  varying vec3 vNormal;
  varying float vHeightNorm;

  float hash21(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  void main() {
    vec3 N = normalize(vNormal);
    // Consistent winter morning sun from upper-left: left mountain faces glow snowy white,
    // right mountain faces show crisp cool Norwegian fjord-slate shadows!
    vec3 L = normalize(vec3(-0.76, 0.46, 0.44));
    float ndotl = clamp(dot(N, L) * 0.5 + 0.5, 0.0, 1.0);

    // Rich snow cap on upper ridges & sunlit slopes; cool alpine rock on steeper shadowed lower slopes
    float snowMask = smoothstep(0.30, 0.72, vHeightNorm + (ndotl - 0.50) * 0.45);

    // ---- Daytime Norway / Finland alpine palette ----
    vec3 dayRockShadow = vec3(0.465, 0.555, 0.672); // Muted fjord slate shadow
    vec3 dayRockLit    = vec3(0.665, 0.742, 0.835); // Frost-dusted rock
    vec3 daySnowShadow = vec3(0.735, 0.805, 0.892); // Shaded glacier snow
    vec3 daySnowLit    = vec3(0.955, 0.972, 0.992); // Sunlit winter morning summit

    vec3 dayRock = mix(dayRockShadow, dayRockLit, smoothstep(0.20, 0.82, ndotl));
    vec3 daySnow = mix(daySnowShadow, daySnowLit, smoothstep(0.26, 0.84, ndotl));
    vec3 dayCol  = mix(dayRock, daySnow, snowMask);

    // ---- Nighttime moonlit Nordic mountain palette ----
    vec3 nightRockShadow = vec3(0.090, 0.120, 0.265);
    vec3 nightRockLit    = vec3(0.185, 0.228, 0.430);
    vec3 nightSnowShadow = vec3(0.225, 0.272, 0.490);
    vec3 nightSnowLit    = vec3(0.485, 0.550, 0.820);

    vec3 nightRock = mix(nightRockShadow, nightRockLit, smoothstep(0.20, 0.82, ndotl));
    vec3 nightSnow = mix(nightSnowShadow, nightSnowLit, smoothstep(0.26, 0.84, ndotl));
    vec3 nightCol  = mix(nightRock, nightSnow, snowMask);

    vec3 col = mix(dayCol, nightCol, uNight);

    // Atmospheric perspective: dissolve mountain feet softly into the winter mist while keeping summits crisp
    vec3 horizonMist = mix(vec3(0.863, 0.894, 0.933), vec3(0.235, 0.267, 0.455), uNight);
    float footMist = (1.0 - smoothstep(0.0, 0.44, vHeightNorm)) * 0.62;
    float totalMist = clamp(uMistWeight + footMist * (1.0 - uMistWeight), 0.0, 0.90);
    col = mix(col, horizonMist, totalMist);

    // Subtle retro pixel dither
    float dither = (hash21(floor(gl_FragCoord.xy * 0.5)) - 0.5) * 0.010;
    col += dither;

    gl_FragColor = vec4(col, 1.0);
  }
`;function aa(e,t=.92,n={}){return new N({color:e,roughness:t,metalness:.02,flatShading:!0,...n})}function oa({profile:e,zCrest:t=-1,zFront:n=-.18,zBack:r=-1.75,baseY:a=-.32,maxPeakY:o=1}){let s=[],c=[],l=(e,t,n,r,i,a)=>{s.push(e[0],e[1],e[2],t[0],t[1],t[2],n[0],n[1],n[2]),c.push(r,i,a)},u=[],d=[],f=[],p=[];for(let s=0;s<e.length;s++){let c=e[s],l=i.clamp(c.y/o,0,1),p=t+(c.zJitter||0);u.push({pos:[c.x,c.y,p],h:l}),d.push({pos:[c.x,a,n],h:0}),f.push({pos:[c.x,a,r],h:0})}for(let r=0;r<e.length-1;r++){let s=e[r],c=e[r+1],l=(s.x+c.x)*.5+(s.spurShift||0),u=(s.y+c.y)*.5,d=Math.max(a+.16,u*.42),f=(t+n)*.5+(r%2==0?.14:-.06);p.push({pos:[l,d,f],h:i.clamp(d/o,0,1)})}for(let t=0;t<e.length-1;t++){let e=u[t],n=u[t+1],r=d[t],i=d[t+1],a=f[t],o=f[t+1],s=p[t];l(e.pos,r.pos,s.pos,e.h,r.h,s.h),l(e.pos,s.pos,n.pos,e.h,s.h,n.h),l(n.pos,s.pos,i.pos,n.h,s.h,i.h),l(s.pos,r.pos,i.pos,s.h,r.h,i.h),l(n.pos,o.pos,a.pos,n.h,o.h,a.h),l(n.pos,a.pos,e.pos,n.h,a.h,e.h)}let m=new T;return m.setAttribute(`position`,new B(s,3)),m.setAttribute(`aHeightNorm`,new B(c,1)),m.computeVertexNormals(),m}var sa=class{constructor(e){this.scene=e,this.nightAmount=0,this.anchorBaseZ=-27.45,this.root=new E,this.root.position.set(0,0,this.anchorBaseZ),this.scene.add(this.root),this._geometries=[],this._materials=[],this.pines=[],this._buildMountains(),this._buildFrozenLake(),this._buildSnowPines()}_trackGeo(e){return this._geometries.push(e),e}_trackMat(e){return this._materials.push(e),e}_buildMountains(){this.farMountainMat=this._trackMat(new s({vertexShader:ra,fragmentShader:ia,uniforms:{uNight:{value:0},uMistWeight:{value:.46}},depthWrite:!0})),this.nearMountainMat=this._trackMat(new s({vertexShader:ra,fragmentShader:ia,uniforms:{uNight:{value:0},uMistWeight:{value:.16}},depthWrite:!0}));let e=this._trackGeo(oa({profile:[{x:-34,y:.15},{x:-27.5,y:.82,zJitter:.15,spurShift:.4},{x:-22,y:.36,zJitter:-.1},{x:-16.2,y:.94,zJitter:.18,spurShift:-.3},{x:-11.4,y:.34,zJitter:-.12},{x:-6.4,y:.86,zJitter:.16,spurShift:.3},{x:-2,y:.3,zJitter:-.08},{x:2.2,y:.72,zJitter:.14,spurShift:-.2},{x:6.4,y:.32,zJitter:-.1},{x:11.8,y:.96,zJitter:.18,spurShift:.35},{x:17.5,y:.4,zJitter:-.12},{x:23.8,y:.88,zJitter:.15,spurShift:-.3},{x:29.8,y:.34,zJitter:-.08},{x:35,y:.15}],zCrest:-1.95,zFront:-1.05,zBack:-2.55,baseY:-.36,maxPeakY:.96})),t=new r(e,this.farMountainMat);t.renderOrder=-5,this.root.add(t);let n=this._trackGeo(oa({profile:[{x:-34,y:.1},{x:-25.5,y:.74,zJitter:.12,spurShift:-.3},{x:-19.8,y:.24,zJitter:-.08},{x:-13.6,y:.88,zJitter:.16,spurShift:.35},{x:-8.8,y:.26,zJitter:-.1},{x:-4.8,y:.68,zJitter:.14,spurShift:-.25},{x:-1.2,y:.22,zJitter:-.08},{x:1.4,y:.56,zJitter:.12,spurShift:.2},{x:4.5,y:.24,zJitter:-.08},{x:8.8,y:.92,zJitter:.18,spurShift:-.35},{x:13.6,y:.32,zJitter:-.1},{x:19.2,y:.8,zJitter:.14,spurShift:.3},{x:25,y:.28,zJitter:-.08},{x:30.8,y:.68,zJitter:.12},{x:35,y:.12}],zCrest:-.92,zFront:-.18,zBack:-1.55,baseY:-.3,maxPeakY:.92})),i=new r(n,this.nearMountainMat);i.renderOrder=-4,this.root.add(i)}_buildFrozenLake(){let e=11.4,t=2.65,n=this._trackGeo(new a(e,t,1,1));n.rotateX(-Math.PI/2),this.lakeMat=this._trackMat(new s({vertexShader:ta,fragmentShader:na,uniforms:{uTime:{value:0},uNight:{value:0},uLakeRadius:{value:new l(e*.46,t*.44)}},transparent:!0,depthWrite:!1}));let i=new r(n,this.lakeMat);i.position.set(2.35,.018,1.55),i.renderOrder=1,this.root.add(i)}_buildSnowPines(){this._dayFoliageA=new O(4941409),this._nightFoliageA=new O(1779517),this._dayFoliageB=new O(3822160),this._nightFoliageB=new O(1318450),this._daySnowTop=new O(0xf0f4fa),this._nightSnowTop=new O(7635900),this._dayTrunk=new O(6180164),this._nightTrunk=new O(2171960),this._dayShadow=new O(0x9ab0c8),this._nightShadow=new O(2173522),this.foliageMatA=this._trackMat(aa(this._dayFoliageA.getHex(),.94)),this.foliageMatB=this._trackMat(aa(this._dayFoliageB.getHex(),.95)),this.pineSnowMat=this._trackMat(aa(this._daySnowTop.getHex(),.88)),this.trunkMat=this._trackMat(aa(this._dayTrunk.getHex(),.96)),this.shadowMat=this._trackMat(new m({color:this._dayShadow.getHex(),transparent:!0,opacity:.24,depthWrite:!1}));let e=this._trackGeo(new I(.042,.068,.34,6)),t=this._trackGeo(new k(.38,.52,7)),n=this._trackGeo(new k(.365,.3,7)),i=this._trackGeo(new k(.3,.46,7)),a=this._trackGeo(new k(.288,.27,7)),o=this._trackGeo(new k(.21,.4,6)),s=this._trackGeo(new k(.205,.26,6)),c=this._trackGeo(new ee(.068,0)),l=this._trackGeo(new D(.42,10));l.rotateX(-Math.PI/2);let u=({x:u,z:d,scale:f,rotY:p,leanZ:m=0,phase:h=0})=>{let g=new E;g.position.set(u,0,d);let _=new r(l,this.shadowMat);_.scale.set(f*1.18,1,f*.72),_.position.set(.14*f,.015,.08*f),_.renderOrder=2,g.add(_);let v=new E;v.scale.setScalar(f),v.rotation.y=p,v.rotation.z=m;let y=new r(e,this.trunkMat);y.position.y=.16,v.add(y);let b=new r(t,this.foliageMatB);b.position.y=.48,v.add(b);let x=new r(n,this.pineSnowMat);x.position.y=.6,x.rotation.y=.22,v.add(x);let S=new r(i,this.foliageMatA);S.position.y=.8,S.rotation.y=.45,v.add(S);let C=new r(a,this.pineSnowMat);C.position.y=.91,C.rotation.y=.45,v.add(C);let w=new r(o,this.foliageMatA);w.position.y=1.09,w.rotation.y=.15,v.add(w);let T=new r(s,this.pineSnowMat);T.position.y=1.18,T.rotation.y=.15,v.add(T);let D=new r(c,this.pineSnowMat);D.position.y=1.32,D.scale.set(.92,.78,.92),v.add(D),v.traverse(e=>{e.isMesh&&(e.renderOrder=3)}),g.add(v),this.root.add(g),this.pines.push({treeBody:v,baseLeanZ:m,phase:h})};for(let e of[{x:-3.25,z:1.05,scale:.92,rotY:.4,leanZ:.025,phase:.2},{x:-2.42,z:.72,scale:.6,rotY:1.7,leanZ:-.02,phase:1.1},{x:2.95,z:.42,scale:.74,rotY:2.3,leanZ:-.015,phase:2.4},{x:-9.55,z:1.48,scale:1.2,rotY:.9,leanZ:.02,phase:.8},{x:-10.85,z:.95,scale:.88,rotY:2.1,leanZ:-.025,phase:1.9},{x:-8.35,z:.88,scale:.8,rotY:.2,leanZ:.015,phase:3.1},{x:8.85,z:1.52,scale:1.18,rotY:1.3,leanZ:-.02,phase:1.5},{x:10.15,z:1.02,scale:.86,rotY:2.8,leanZ:.02,phase:2.7},{x:7.75,z:.78,scale:.64,rotY:.5,leanZ:-.01,phase:3.8},{x:-15.6,z:1.18,scale:1.08,rotY:1.4,leanZ:.02,phase:.4},{x:-17.2,z:.68,scale:.76,rotY:2.5,leanZ:-.02,phase:2.1},{x:15.2,z:1.12,scale:1.04,rotY:.7,leanZ:-.018,phase:1.3},{x:16.9,z:.62,scale:.72,rotY:1.9,leanZ:.015,phase:3.4}])u(e)}setZoom(e,t){let n=i.clamp(e,.48,1.6),r=1+(1/Math.min(n,1)-1)*.55;this.root.position.set(0,0,-t),this.root.scale.setScalar(r)}setNight(e){let t=i.clamp(e,0,1);this.nightAmount=t,this.farMountainMat.uniforms.uNight.value=t,this.nearMountainMat.uniforms.uNight.value=t,this.lakeMat.uniforms.uNight.value=t,this.foliageMatA.color.copy(this._dayFoliageA).lerp(this._nightFoliageA,t),this.foliageMatB.color.copy(this._dayFoliageB).lerp(this._nightFoliageB,t),this.pineSnowMat.color.copy(this._daySnowTop).lerp(this._nightSnowTop,t),this.trunkMat.color.copy(this._dayTrunk).lerp(this._nightTrunk,t),this.shadowMat.color.copy(this._dayShadow).lerp(this._nightShadow,t),this.shadowMat.opacity=i.lerp(.24,.34,t)}update(e){this.lakeMat.uniforms.uTime.value=e;for(let t=0;t<this.pines.length;t++){let n=this.pines[t];n.treeBody.rotation.z=n.baseLeanZ+Math.sin(e*.65+n.phase)*.011}}dispose(){this.scene.remove(this.root);for(let e=0;e<this._geometries.length;e++)this._geometries[e].dispose();for(let e=0;e<this._materials.length;e++)this._materials[e].dispose();this._geometries.length=0,this._materials.length=0,this.pines.length=0}},ca=[{id:`handwriting`,label:`手写体`,cssFamily:`'Long Cang', 'Caveat', 'Klee One', 'Kaiti SC', 'STKaiti', 'Segoe Print', 'Bradley Hand', cursive`,weight:`400`,handSlant:-.06,strokeBoostPx:2.6},{id:`kaiti`,label:`正楷`,cssFamily:`'Kaiti SC', 'STKaiti', 'KaiTi', 'BiauKai', 'LXGW WenKai TC', 'Klee One', 'Noto Serif CJK SC', serif`,weight:`500`,handSlant:0,strokeBoostPx:1.8},{id:`yahei`,label:`微软雅黑`,cssFamily:`'Microsoft YaHei', 'PingFang SC', 'Hiragino Sans GB', 'Noto Sans CJK SC', 'Noto Sans SC', sans-serif`,weight:`600`,handSlant:0,strokeBoostPx:.6}];function la(e){return ca.find(t=>t.id===e)||ca[0]}async function ua(e,t=`冬日雪原Snow`){let n=la(e);if(typeof document<`u`&&document.fonts&&typeof document.fonts.load==`function`)try{await Promise.race([document.fonts.load(`${n.weight} 72px ${n.cssFamily}`,t),new Promise(e=>setTimeout(e,800))])}catch{}}function da(e,t,n){let r=Math.max(0,Math.min(1,(n-e)/(t-e)));return r*r*(3-2*r)}function eo(e,t,n,r){let i=new Uint16Array(t*n);for(let a=0;a<t*n;a++)i[a]=e[a]===r?0:6e4;for(let e=0;e<n;e++){let n=e*t;for(let r=0;r<t;r++){let a=n+r,o=i[a];if(o!==0){if(r>0){let e=i[a-1]+3;e<o&&(o=e)}if(e>0){let e=i[a-t]+3;if(e<o&&(o=e),r>0){let e=i[a-t-1]+4;e<o&&(o=e)}if(r<t-1){let e=i[a-t+1]+4;e<o&&(o=e)}}i[a]=o}}}for(let e=n-1;e>=0;e--){let r=e*t;for(let a=t-1;a>=0;a--){let o=r+a,s=i[o];if(s!==0){if(a<t-1){let e=i[o+1]+3;e<s&&(s=e)}if(e<n-1){let e=i[o+t]+3;if(e<s&&(s=e),a<t-1){let e=i[o+t+1]+4;e<s&&(s=e)}if(a>0){let e=i[o+t-1]+4;e<s&&(s=e)}}i[o]=s}}}return i}async function to(e,{text:t,fontId:n=`handwriting`,sizeScale:r=1,angleDeg:a=0,centerX:o=0,centerZ:s=-17}){let c=String(t||``).replace(/\r\n/g,`
`).replace(/\r/g,`
`).trim();if(!c||!e)return!1;let l=c.split(`
`).map(e=>e.trimEnd()).filter(e=>e.trim().length>0).slice(0,4);if(l.length===0)return!1;let u=la(n);await ua(n,c);let f=document.createElement(`canvas`).getContext(`2d`);if(!f)return!1;let p=`${u.weight} 96px ${u.cssFamily}`;f.font=p;let m=0;for(let e of l)m=Math.max(m,f.measureText(e).width);let h=Math.ceil(m+56+Math.abs(u.handSlant)*96*l.length),g=Math.ceil(l.length*119+56),_=Math.min(1,896/Math.max(1,h),448/Math.max(1,g)),y=Math.max(32,Math.ceil(h*_)),b=Math.max(32,Math.ceil(g*_)),x=document.createElement(`canvas`);x.width=y,x.height=b;let S=x.getContext(`2d`,{willReadFrequently:!0});if(!S)return!1;S.clearRect(0,0,y,b),S.save(),S.translate(y*.5,b*.5),S.scale(_,_),u.handSlant&&S.transform(1,0,u.handSlant,1,0,0),S.font=p,S.textAlign=`center`,S.textBaseline=`middle`,S.fillStyle=`#ffffff`,S.strokeStyle=`#ffffff`,S.lineJoin=`round`,S.lineCap=`round`;for(let e=0;e<l.length;e++){let t=(e-(l.length-1)*.5)*119;u.strokeBoostPx>0&&(S.lineWidth=u.strokeBoostPx,S.strokeText(l[e],0,t)),S.fillText(l[e],0,t)}S.restore();let C=S.getImageData(0,0,y,b).data,w=y,T=b,E=-1,D=-1;for(let e=0;e<b;e++){let t=e*y;for(let n=0;n<y;n++)C[(t+n)*4+3]>=28&&(n<w&&(w=n),n>E&&(E=n),e<T&&(T=e),e>D&&(D=e))}if(E<w||D<T)return!1;let O=Math.max(10,Math.round(12*_)),k=Math.max(0,w-O),ee=Math.max(0,T-O),A=Math.min(y-1,E+O),j=Math.min(b-1,D+O),M=A-k+1,N=j-ee+1,P=M*N,F=new Uint8Array(P),I=new Float32Array(P);for(let e=0;e<N;e++){let t=(ee+e)*y,n=e*M;for(let e=0;e<M;e++){let r=C[(t+k+e)*4+3]/255;I[n+e]=r,F[n+e]=+(r>=.42)}}let L=eo(F,M,N,0),R=eo(F,M,N,1),re=Math.max(1.8,3.3*_),ie=Math.max(1.2,2.2*_),ae=Math.max(3.6,6.6*_),z=Math.max(4.4,7.8*_),oe=new Uint8Array(P*4);for(let e=0;e<P;e++){let t=I[e],n=L[e]/3,r=R[e]/3,i=0,a=0,o=0;F[e]?i=(.34+.6*da(0,re,n+t*.45))*Math.min(1,t*1.35):(t>.04&&(i=t*.28),r>0&&r<ae&&(a=da(.25,ie,r)*(1-da(ie,ae,r))*.7),r>.6&&r<z&&(o=da(.6,ie*1.15,r)*(1-da(ie*1.3,z,r))));let s=e*4;oe[s+0]=Math.min(255,Math.round(i*255)),oe[s+1]=Math.min(255,Math.round(a*255)),oe[s+2]=Math.min(255,Math.round(o*255)),oe[s+3]=255}let se=1.62*i.clamp(r,.45,2)/(96*_),B=M*se,ce=N*se,le=G.width*.84,ue=G.depth*.74,V=Math.min(1,le/Math.max(.1,B),ue/Math.max(.1,ce));B*=V,ce*=V;let H=i.degToRad(a),U=Math.cos(H),W=Math.sin(H),de=B*.5,et=ce*.5,tt=Math.abs(de*U)+Math.abs(et*W),nt=Math.abs(de*W)+Math.abs(et*U),rt=i.clamp(o,G.xMin+tt+.6,G.xMax-tt-.6),it=i.clamp(s,G.zMin+nt+1.2,G.zMax-nt-.5),K=new ne(oe,M,N,d);return K.minFilter=v,K.magFilter=v,K.wrapS=te,K.wrapT=te,K.flipY=!1,K.needsUpdate=!0,e.stampTextField({texture:K,centerX:rt,centerZ:it,worldWidth:B,worldHeight:ce,angleRad:H}),K.dispose(),!0}var no={finger:{freq:1500,q:.85,gain:.46,lowGain:.14},mitten:{freq:950,q:.72,gain:.44,lowGain:.22},twig:{freq:2700,q:1.45,gain:.32,lowGain:.06},catPaw:{freq:1150,q:.78,gain:.52,lowGain:.22},dogPaw:{freq:880,q:.7,gain:.58,lowGain:.28},eraser:{freq:720,q:.6,gain:.38,lowGain:.18}},ro={catPaw:{bodyFreq:142,endFreq:56,noiseCut:920,gain:.44,decay:.11,snap:!1},dogPaw:{bodyFreq:96,endFreq:42,noiseCut:700,gain:.58,decay:.15,snap:!1},pigeonStamp:{bodyFreq:122,endFreq:52,noiseCut:1050,gain:.46,decay:.12,snap:!1},snowPigeon:{bodyFreq:108,endFreq:48,noiseCut:960,gain:.5,decay:.14,snap:!0},snowDino:{bodyFreq:92,endFreq:40,noiseCut:860,gain:.56,decay:.16,snap:!0}};function io(e,t,n){return Math.max(t,Math.min(n,e))}var ao=class{constructor(){this.ctx=null,this.muted=!1,this.initialized=!1,this.masterGain=null,this.compressor=null,this.grainBuffer=null,this.whiteBuffer=null,this.dragSource=null,this.dragHighpass=null,this.dragBandpass=null,this.dragGain=null,this.crunchLowpass=null,this.crunchGain=null}init(){if(this.initialized&&this.ctx){this.ctx.state===`suspended`&&this.ctx.resume().catch(()=>{});return}let e=window.AudioContext||window.webkitAudioContext;if(!e)return;try{this.ctx=new e}catch{return}let t=this.ctx.currentTime;this.compressor=this.ctx.createDynamicsCompressor(),this.compressor.threshold.setValueAtTime(-16,t),this.compressor.knee.setValueAtTime(18,t),this.compressor.ratio.setValueAtTime(4,t),this.compressor.attack.setValueAtTime(.004,t),this.compressor.release.setValueAtTime(.12,t),this.compressor.connect(this.ctx.destination),this.masterGain=this.ctx.createGain(),this.masterGain.gain.setValueAtTime(this.muted?0:.85,t),this.masterGain.connect(this.compressor),this.grainBuffer=this._createSnowGrainBuffer(this.ctx,2.2),this.whiteBuffer=this._createWhiteNoiseBuffer(this.ctx,1),this._setupDragGraph(),this.initialized=!0,this.ctx.state===`suspended`&&this.ctx.resume().catch(()=>{})}unlock(){this.init()}_createSnowGrainBuffer(e,t){let n=e.sampleRate,r=Math.floor(n*t),i=e.createBuffer(1,r,n),a=i.getChannelData(0),o=.4,s=.6,c=0,l=0;for(let e=0;e<r;e++){c<=0&&(c=Math.floor(n*(.002+Math.random()*.009)),s=Math.random()<.18?.85+Math.random()*.45:.2+Math.random()*.55),c--,o+=(s-o)*.06;let t=Math.random()*2-1,r=t-l*.35;l=t,a[e]=io(r*o*.72,-1,1)}let u=Math.min(Math.floor(n*.03),Math.floor(r*.1));for(let e=0;e<u;e++){let t=e/u,n=r-u+e;a[e]=a[e]*t+a[n]*(1-t)}return i}_createWhiteNoiseBuffer(e,t){let n=e.sampleRate,r=Math.floor(n*t),i=e.createBuffer(1,r,n),a=i.getChannelData(0);for(let e=0;e<r;e++)a[e]=Math.random()*2-1;return i}_setupDragGraph(){let e=this.ctx.currentTime;this.dragSource=this.ctx.createBufferSource(),this.dragSource.buffer=this.grainBuffer,this.dragSource.loop=!0,this.dragHighpass=this.ctx.createBiquadFilter(),this.dragHighpass.type=`highpass`,this.dragHighpass.frequency.setValueAtTime(260,e),this.dragBandpass=this.ctx.createBiquadFilter(),this.dragBandpass.type=`bandpass`,this.dragBandpass.frequency.setValueAtTime(1400,e),this.dragBandpass.Q.setValueAtTime(.85,e),this.dragGain=this.ctx.createGain(),this.dragGain.gain.setValueAtTime(0,e),this.dragSource.connect(this.dragHighpass),this.dragHighpass.connect(this.dragBandpass),this.dragBandpass.connect(this.dragGain),this.dragGain.connect(this.masterGain),this.crunchLowpass=this.ctx.createBiquadFilter(),this.crunchLowpass.type=`lowpass`,this.crunchLowpass.frequency.setValueAtTime(520,e),this.crunchLowpass.Q.setValueAtTime(.7,e),this.crunchGain=this.ctx.createGain(),this.crunchGain.gain.setValueAtTime(0,e),this.dragSource.connect(this.crunchLowpass),this.crunchLowpass.connect(this.crunchGain),this.crunchGain.connect(this.masterGain),this.dragSource.start(e)}_canPlay(){return this.muted||(this.initialized&&this.ctx||this.init(),!this.ctx)?!1:(this.ctx.state===`suspended`&&this.ctx.resume().catch(()=>{}),!0)}onStrokeStart(e,t){if(!this._canPlay())return;let n=t&&typeof t.depthFactor==`number`?t.depthFactor:.3;if(ro[e]){this.playSnowThump(e,n);return}let r=no[e]||no.finger,i=this.ctx.currentTime,a=this.ctx.createBufferSource();a.buffer=this.grainBuffer;let o=Math.random()*1.6,s=this.ctx.createBiquadFilter();s.type=`bandpass`,s.frequency.setValueAtTime(r.freq*.85,i),s.Q.setValueAtTime(r.q,i);let c=this.ctx.createGain(),l=r.gain*.32*(1-n*.25);c.gain.setValueAtTime(1e-4,i),c.gain.linearRampToValueAtTime(l,i+.012),c.gain.exponentialRampToValueAtTime(1e-4,i+.075),a.connect(s),s.connect(c),c.connect(this.masterGain),a.start(i,o,.09)}playSnowThump(e,t=.3){if(!this._canPlay())return;let n=ro[e]||ro.catPaw,r=this.ctx.currentTime,i=1-io(t,0,1)*.28,a=.94+Math.random()*.12,o=this.ctx.createOscillator();o.type=`triangle`,o.frequency.setValueAtTime(n.bodyFreq*a,r),o.frequency.exponentialRampToValueAtTime(n.endFreq*a,r+n.decay);let s=this.ctx.createBiquadFilter();s.type=`lowpass`,s.frequency.setValueAtTime(260,r);let c=this.ctx.createGain();c.gain.setValueAtTime(1e-4,r),c.gain.linearRampToValueAtTime(n.gain*.55*i,r+.008),c.gain.exponentialRampToValueAtTime(1e-4,r+n.decay+.02),o.connect(s),s.connect(c),c.connect(this.masterGain),o.start(r),o.stop(r+n.decay+.04);let l=this.ctx.createBufferSource();l.buffer=this.grainBuffer;let u=Math.random()*1.5,d=this.ctx.createBiquadFilter();d.type=`lowpass`,d.frequency.setValueAtTime(n.noiseCut*(.9+Math.random()*.2),r),d.frequency.exponentialRampToValueAtTime(320,r+n.decay);let f=this.ctx.createGain();if(f.gain.setValueAtTime(1e-4,r),f.gain.linearRampToValueAtTime(n.gain*.65*i,r+.01),f.gain.exponentialRampToValueAtTime(1e-4,r+n.decay+.03),l.connect(d),d.connect(f),f.connect(this.masterGain),l.start(r,u,n.decay+.05),n.snap){let e=this.ctx.createBufferSource();e.buffer=this.whiteBuffer;let t=this.ctx.createBiquadFilter();t.type=`bandpass`,t.frequency.setValueAtTime(1650*a,r),t.Q.setValueAtTime(2.6,r);let n=this.ctx.createGain();n.gain.setValueAtTime(1e-4,r),n.gain.linearRampToValueAtTime(.16*i,r+.004),n.gain.exponentialRampToValueAtTime(1e-4,r+.035),e.connect(t),t.connect(n),n.connect(this.masterGain),e.start(r,Math.random()*.6,.045)}}onStrokeMove(e,t,n=.3){if(!this._canPlay()||!this.dragGain)return;let r=no[e]||no.finger,i=this.ctx.currentTime,a=io(t/18,0,1),o=1-io(n,0,1)*.32,s=.14+.86*a**.72,c=r.gain*s*o,l=r.lowGain*s*o,u=r.freq*(.68+.84*a);this.dragBandpass.frequency.cancelScheduledValues(i),this.dragBandpass.frequency.setTargetAtTime(u,i,.025),this.dragBandpass.Q.cancelScheduledValues(i),this.dragBandpass.Q.setTargetAtTime(r.q,i,.03),this.dragGain.gain.cancelScheduledValues(i),this.dragGain.gain.setTargetAtTime(c,i,.022),this.dragGain.gain.setTargetAtTime(0,i+.09,.055),this.crunchGain.gain.cancelScheduledValues(i),this.crunchGain.gain.setTargetAtTime(l,i,.025),this.crunchGain.gain.setTargetAtTime(0,i+.09,.055)}onStrokeEnd(e){if(!this.ctx||!this.dragGain)return;let t=this.ctx.currentTime;this.dragGain.gain.cancelScheduledValues(t),this.dragGain.gain.setTargetAtTime(0,t,.035),this.crunchGain.gain.cancelScheduledValues(t),this.crunchGain.gain.setTargetAtTime(0,t,.035)}playToolSelect(e){if(!this._canPlay())return;let t=this.ctx.currentTime,n=this.ctx.createOscillator();n.type=`square`,n.frequency.setValueAtTime(860,t),n.frequency.exponentialRampToValueAtTime(520,t+.018);let r=this.ctx.createBiquadFilter();r.type=`lowpass`,r.frequency.setValueAtTime(2200,t);let i=this.ctx.createGain();i.gain.setValueAtTime(1e-4,t),i.gain.linearRampToValueAtTime(.06,t+.003),i.gain.exponentialRampToValueAtTime(1e-4,t+.024),n.connect(r),r.connect(i),i.connect(this.masterGain),n.start(t),n.stop(t+.028)}playShutter(){if(!this._canPlay())return;let e=this.ctx.currentTime;[0,.045].forEach((t,n)=>{let r=e+t,i=this.ctx.createBufferSource();i.buffer=this.whiteBuffer;let a=this.ctx.createBiquadFilter();a.type=`bandpass`,a.frequency.setValueAtTime(n===0?2400:1750,r),a.Q.setValueAtTime(1.8,r);let o=this.ctx.createGain();o.gain.setValueAtTime(1e-4,r),o.gain.linearRampToValueAtTime(n===0?.24:.18,r+.004),o.gain.exponentialRampToValueAtTime(1e-4,r+.038),i.connect(a),a.connect(o),o.connect(this.masterGain),i.start(r,Math.random()*.5,.045)})}playResetSnow(){if(!this._canPlay())return;let e=this.ctx.currentTime,t=this.ctx.createBufferSource();t.buffer=this.grainBuffer;let n=this.ctx.createBiquadFilter();n.type=`bandpass`,n.frequency.setValueAtTime(500,e),n.frequency.exponentialRampToValueAtTime(1600,e+.14),n.frequency.exponentialRampToValueAtTime(620,e+.36),n.Q.setValueAtTime(.9,e);let r=this.ctx.createGain();r.gain.setValueAtTime(1e-4,e),r.gain.linearRampToValueAtTime(.24,e+.06),r.gain.exponentialRampToValueAtTime(1e-4,e+.38),t.connect(n),n.connect(r),r.connect(this.masterGain),t.start(e,Math.random()*1.2,.4)}playCatPurr(){if(!this._canPlay())return;let e=this.ctx.currentTime,t=this.ctx.createOscillator();t.type=`triangle`,t.frequency.setValueAtTime(480,e),t.frequency.exponentialRampToValueAtTime(760,e+.09),t.frequency.exponentialRampToValueAtTime(620,e+.24);let n=this.ctx.createOscillator();n.type=`sine`,n.frequency.setValueAtTime(28,e);let r=this.ctx.createGain();r.gain.setValueAtTime(24,e),n.connect(r),r.connect(t.frequency);let i=this.ctx.createBiquadFilter();i.type=`lowpass`,i.frequency.setValueAtTime(1600,e);let a=this.ctx.createGain();a.gain.setValueAtTime(1e-4,e),a.gain.linearRampToValueAtTime(.14,e+.03),a.gain.exponentialRampToValueAtTime(1e-4,e+.26),t.connect(i),i.connect(a),a.connect(this.masterGain),t.start(e),n.start(e),t.stop(e+.28),n.stop(e+.28)}playCatPickup(){if(!this._canPlay())return;let e=this.ctx.currentTime,t=this.ctx.createOscillator();t.type=`sine`,t.frequency.setValueAtTime(420,e),t.frequency.exponentialRampToValueAtTime(720,e+.13);let n=this.ctx.createGain();n.gain.setValueAtTime(1e-4,e),n.gain.linearRampToValueAtTime(.11,e+.02),n.gain.exponentialRampToValueAtTime(1e-4,e+.16),t.connect(n),n.connect(this.masterGain),t.start(e),t.stop(e+.18)}playFishThrow(){if(!this._canPlay())return;let e=this.ctx.currentTime,t=this.ctx.createBufferSource();t.buffer=this.whiteBuffer;let n=this.ctx.createBiquadFilter();n.type=`bandpass`,n.frequency.setValueAtTime(520,e),n.frequency.exponentialRampToValueAtTime(1650,e+.12),n.Q.setValueAtTime(1.4,e);let r=this.ctx.createGain();r.gain.setValueAtTime(1e-4,e),r.gain.linearRampToValueAtTime(.14,e+.03),r.gain.exponentialRampToValueAtTime(1e-4,e+.16),t.connect(n),n.connect(r),r.connect(this.masterGain),t.start(e,Math.random()*.4,.18)}playCatEatBite(){if(!this._canPlay())return;let e=this.ctx.currentTime;[0,.065].forEach((t,n)=>{let r=e+t,i=this.ctx.createBufferSource();i.buffer=this.grainBuffer;let a=this.ctx.createBiquadFilter();a.type=`bandpass`,a.frequency.setValueAtTime((n===0?1850:2300)*(.9+Math.random()*.2),r),a.Q.setValueAtTime(1.6,r);let o=this.ctx.createGain();o.gain.setValueAtTime(1e-4,r),o.gain.linearRampToValueAtTime(n===0?.22:.17,r+.008),o.gain.exponentialRampToValueAtTime(1e-4,r+.065),i.connect(a),a.connect(o),o.connect(this.masterGain),i.start(r,Math.random()*1.4,.08)})}playCatHappyMeow(){if(!this._canPlay())return;let e=this.ctx.currentTime,t=this.ctx.createOscillator();t.type=`triangle`,t.frequency.setValueAtTime(560,e),t.frequency.exponentialRampToValueAtTime(920,e+.11),t.frequency.exponentialRampToValueAtTime(840,e+.22),t.frequency.exponentialRampToValueAtTime(510,e+.42);let n=this.ctx.createOscillator();n.type=`sine`,n.frequency.setValueAtTime(1120,e),n.frequency.exponentialRampToValueAtTime(1840,e+.11),n.frequency.exponentialRampToValueAtTime(1020,e+.42);let r=this.ctx.createBiquadFilter();r.type=`bandpass`,r.frequency.setValueAtTime(1250,e),r.frequency.exponentialRampToValueAtTime(2100,e+.13),r.frequency.exponentialRampToValueAtTime(1100,e+.42),r.Q.setValueAtTime(1.9,e);let i=this.ctx.createGain();i.gain.setValueAtTime(1e-4,e),i.gain.linearRampToValueAtTime(.2,e+.045),i.gain.setValueAtTime(.18,e+.2),i.gain.exponentialRampToValueAtTime(1e-4,e+.44);let a=this.ctx.createGain();a.gain.setValueAtTime(1e-4,e),a.gain.linearRampToValueAtTime(.08,e+.05),a.gain.exponentialRampToValueAtTime(1e-4,e+.4),t.connect(r),n.connect(r),r.connect(i),t.connect(a),i.connect(this.masterGain),a.connect(this.masterGain),t.start(e),n.start(e),t.stop(e+.46),n.stop(e+.46)}createRecordingTrack(){if(this.initialized&&this.ctx&&this.compressor||this.init(),!this.ctx||!this.compressor||typeof this.ctx.createMediaStreamDestination!=`function`)return null;try{let e=this.ctx.createMediaStreamDestination();this.compressor.connect(e);let t=e.stream.getAudioTracks()[0]||null;return t?{track:t,release:()=>{try{this.compressor.disconnect(e)}catch{}}}:(this.compressor.disconnect(e),null)}catch{return null}}setMuted(e){if(this.muted=!!e,this.ctx&&this.masterGain){let e=this.ctx.currentTime;this.masterGain.gain.cancelScheduledValues(e),this.masterGain.gain.setTargetAtTime(this.muted?0:.85,e,.02)}}isMuted(){return this.muted}setEnabled(e){this.setMuted(!e)}isEnabled(){return!this.muted}dispose(){if(this.dragSource){try{this.dragSource.stop()}catch{}this.dragSource=null}this.ctx&&typeof this.ctx.close==`function`&&(this.ctx.close().catch(()=>{}),this.ctx=null),this.masterGain=null,this.compressor=null,this.dragGain=null,this.crunchGain=null,this.initialized=!1}},oo=[{id:`finger`,key:`1`,label:`手指`},{id:`mitten`,key:`2`,label:`手套手指`},{id:`twig`,key:`3`,label:`树枝`},{id:`catPaw`,key:`4`,label:`猫爪`},{id:`dogPaw`,key:`5`,label:`狗爪`},{id:`snowPigeon`,key:`6`,label:`雪鸽子`},{id:`snowDino`,key:`7`,label:`雪恐龙`},{id:`pigeonStamp`,key:`8`,label:`鸽子印章`},{id:`eraser`,key:`9`,label:`橡皮擦`},{id:`driedFish`,key:`0`,label:`小鱼干`},{id:`snowWrite`,key:``,label:`雪地写字`}],so=[{id:`photo`,label:`拍照`},{id:`record`,label:`开始录像`},{id:`sound`,label:`关闭声音`},{id:`daynight`,label:`切换为夜晚`},{id:`newsnow`,label:`新雪重置`}],co={"#":`#181D26`,w:`#F9FBFE`,s:`#F3D7C2`,d:`#D9B196`,c:`#7D96B5`,b:`#4E7AC2`,r:`#D94B4B`,h:`#F07575`,k:`#B03434`,m:`#8A5E3B`,n:`#5F3E25`,t:`#C4956A`,p:`#F49BB0`,q:`#E37A93`,f:`#F7F1EB`,g:`#7B95B2`,l:`#B8C9DC`,v:`#536A85`,o:`#E49047`,e:`#E88C9A`,j:`#626D7F`,a:`#3C4452`,x:`#E0483E`,y:`#F4C54C`,z:`#E89538`,u:`#F5E7A8`,i:`#7FB2E6`,M:`#BFE5D3`,F:`#F39C7B`,G:`#75C93B`},$={finger:[`......##........`,`.....#ss#.......`,`.....#ss#.......`,`.....#ss###.....`,`.....#ss#s#.#...`,`...###ss#s##s#..`,`..#ss#ssss#s#s#.`,`..#ss#ssssssss#.`,`...#sssssssssd#.`,`....#sssssssd#..`,`....#sssssssd#..`,`.....#wwwwww#...`,`.....#cccccc#...`,`.....#cccccc#...`,`......######....`,`................`],mitten:[`.....#####......`,`....#hrrrr#.....`,`...#hrrrrrk#....`,`...#hrrrrrk#....`,`..##rrrrrrk#....`,`.#hr#rrrrrk#....`,`.#rr#rrrrrk#....`,`..#rrrrrrrr#....`,`...#rrrrrrk#....`,`....#rrrrk#.....`,`....#wwwww#.....`,`....#bbbbb#.....`,`....#bbbbb#.....`,`....#bbbbb#.....`,`.....#####......`,`................`],twig:[`................`,`...........##...`,`..........#tm#..`,`.........#mn#...`,`........#mn#.##.`,`.......#mn##tm#.`,`......#mn#mn#...`,`.....#tmnmn#....`,`....#tmnn#......`,`...#tmn#........`,`..#tmn#.........`,`.#mn#...........`,`.#n#............`,`..#.............`,`................`,`................`],catPaw:[`................`,`.....##..##.....`,`....#wp##wp#....`,`.##.#pq##pq#.##.`,`#wp#.##..##.#wp#`,`#pq#........#pq#`,`.##...####...##.`,`.....#wppp#.....`,`....#wppppq#....`,`...#pppppppq#...`,`...#pppppppq#...`,`...#ppq##qpp#...`,`....##....##....`,`................`,`................`,`................`],dogPaw:[`.....##..##.....`,`....#tm##tm#....`,`.##.#mn##mn#.##.`,`#tm##mn##mn##tm#`,`#mn#.##..##.#mn#`,`#mn#..####..#mn#`,`.##..#tmmm#..##.`,`....#tmmmmn#....`,`...#tmmmmmmn#...`,`..#tmmmmmmmmn#..`,`..#mmmnnnmmmn#..`,`..#mmmn##nmmm#..`,`...###....###...`,`................`,`................`,`................`],snowPigeon:[`................`,`....####........`,`...#lggg#.......`,`.###g#gg#.......`,`#oo#gggg#.......`,`.###lggg###.....`,`....#lggggg##...`,`...#lggwwwggg#..`,`...#lggvvgggg##.`,`...#ggggvvvvgg#.`,`....#ggggggvv#..`,`.....#gggggg#...`,`......#o##o#....`,`.....#oo##oo#...`,`......##..##....`,`................`],snowDino:[`................`,`...####.........`,`..#lggg#........`,`..#g#ggl#.......`,`..#####g#.......`,`.....#ggl#......`,`.....#ggg##.....`,`....#lgggggl#...`,`....#gggggggl#..`,`....#gllllgggg#.`,`....#ggggggggv#.`,`....#gg###gg#v#.`,`....#gg#.#gg##..`,`....#gg#.#gg#...`,`....####.####...`,`................`],pigeonStamp:[`................`,`......####......`,`.....#tmmm#.....`,`.....#tmmn#.....`,`......#mn#......`,`......#mn#......`,`.....#tmmn#.....`,`..############..`,`.#lggggggggggv#.`,`.#ggwwgggwwggv#.`,`.#gggggggggggv#.`,`.##############.`,`..#vvvvvvvvvv#..`,`..############..`,`................`,`................`],eraser:[`................`,`................`,`.......#####....`,`......#eeeew#...`,`.....#eeeew#b#..`,`....#eeeew#bb#..`,`...#eeeew#bbb#..`,`..#eeeew#bbbb#..`,`.#eeeew#bbbb#...`,`.#eeew#bbbb#....`,`..#ew#bbbb#.....`,`...##bbbb#......`,`....#####.......`,`................`,`................`,`................`],driedFish:[`...........##...`,`..........#wi#..`,`.........#wwii#.`,`........#wMMii#.`,`.......#wM#M#i#.`,`......#wwMMMii#.`,`.....#wwFFwii#..`,`....#wwwFFii#...`,`...#wwGFFii#....`,`...#wwwFii#.....`,`..###wiii#......`,`.#ii#iii#.......`,`.#ii#iii#.......`,`..###.#ii#......`,`......#ii#......`,`.......##.......`],snowWrite:[`................`,`...........###..`,`..........#iib#.`,`.........#ibbb#.`,`........#ibbv#..`,`.......#iyzv#...`,`......#ibbb#....`,`.....#ibbb#.....`,`....#ibbv#......`,`...#yyzv#.......`,`..#wyz##........`,`..#yz#..........`,`.#z##...........`,`.##...##..##....`,`................`,`................`],photo:[`................`,`................`,`.....######.....`,`....#wjjjjj#....`,`.##############.`,`#wwjjjjjjjjjwwj#`,`#jjjj######jjjj#`,`#jjj#aallaa#jjj#`,`#jjj#alwwla#jjj#`,`#jjj#albbba#jjj#`,`#jjj#aabbaa#jjj#`,`#jjjj######jjjj#`,`#aaaaaaaaaaaaaa#`,`.##############.`,`................`,`................`],record:[`................`,`................`,`.....######.....`,`...##hxxxxk##...`,`..#hhxxxxxxxk#..`,`..#hwwxxxxxxk#..`,`.#hwwxxxxxxxxk#.`,`.#hxxxxxxxxxxk#.`,`.#xxxxxxxxxxxk#.`,`.#xxxxxxxxxxxk#.`,`..#xxxxxxxxkk#..`,`..#kxxxxxxkkk#..`,`...##kkkkkk##...`,`.....######.....`,`................`,`................`],recordStop:[`................`,`................`,`................`,`...##########...`,`...#hxxxxxxk#...`,`...#hxxxxxxk#...`,`...#xxxxxxxx#...`,`...#xxxxxxxx#...`,`...#xxxxxxxx#...`,`...#xxxxxxxx#...`,`...#xxxxxxxk#...`,`...#xkkkkkkk#...`,`...##########...`,`................`,`................`,`................`],soundOn:[`................`,`................`,`......##........`,`.....#w#...##...`,`....#wl#.#..##..`,`.####ll#..#..#..`,`#wlllgl#..#..#..`,`#llllgl#..#..#..`,`#llllgl#..#..#..`,`#gggvgv#..#..#..`,`.####gv#..#..#..`,`....#gv#.#..##..`,`.....#v#...##...`,`......##........`,`................`,`................`],soundOff:[`................`,`................`,`......##........`,`.....#w#........`,`....#wl#.#...#..`,`.####ll##x#.#x#.`,`#wlllgl#.#x#x#..`,`#llllgl#..#x#...`,`#llllgl#..#x#...`,`#gggvgv#.#x#x#..`,`.####gv##x#.#x#.`,`....#gv#.#...#..`,`.....#v#........`,`......##........`,`................`,`................`],sun:[`.......##.......`,`..##...##...##..`,`..#z#......#z#..`,`...##.####.##...`,`.....#wyyy#.....`,`....#wyyyyz#....`,`...#yyyyyyyz#...`,`##.#yyyyyyyz#.##`,`##.#yyyyyyyz#.##`,`...#yyzzzzzz#...`,`....#zzzzzz#....`,`.....#zzzz#.....`,`...##.####.##...`,`..#z#......#z#..`,`..##...##...##..`,`.......##.......`],moon:[`................`,`.....#####......`,`...##wuuuu#.....`,`..#wuuu###..#...`,`.#wuuu#....#w#..`,`.#uuuu#.....#...`,`.#uuuu#.........`,`.#uuuu#.........`,`.#uuuu#.........`,`.#uuuu#....##...`,`.#uuuu#...#uu#..`,`..#uuuu###uuu#..`,`...#uuuuuuuu#...`,`....##uuuu##....`,`......####......`,`................`],newSnow:[`.......##.......`,`......#ii#......`,`..##..#wi#..##..`,`.#ii#.#ii#.#ii#.`,`..#ii##ii##ii#..`,`...#ii#ww#ii#...`,`.###i#wwww#i###.`,`#iiiiwwwwwwiiii#`,`#iiiiwwwwwwiiii#`,`.###i#wwww#i###.`,`...#ii#ww#ii#...`,`..#ii##ii##ii#..`,`.#ii#.#ii#.#ii#.`,`..##..#ii#..##..`,`......#ii#......`,`.......##.......`],undo:[`................`,`................`,`.....##.........`,`....#b#.........`,`...#bb#####.....`,`..#bbbbbbbb##...`,`.#bbbbbbbbbbb#..`,`..#bb#####bbbb#.`,`...#b#....#bbb#.`,`....##.....#bb#.`,`...........#bb#.`,`..........#bbb#.`,`.........#bbb#..`,`.........####...`,`................`,`................`]};function lo(e,t=28,n=`tool-pixel-icon`){let r=`http://www.w3.org/2000/svg`,i=document.createElementNS(r,`svg`);i.setAttribute(`viewBox`,`0 0 16 16`),i.setAttribute(`width`,String(t)),i.setAttribute(`height`,String(t)),i.setAttribute(`shape-rendering`,`crispEdges`),i.setAttribute(`aria-hidden`,`true`),i.classList.add(n);for(let t=0;t<e.length;t++){let n=e[t];for(let e=0;e<n.length;e++){let a=co[n[e]];if(!a)continue;let o=document.createElementNS(r,`rect`);o.setAttribute(`x`,String(e)),o.setAttribute(`y`,String(t)),o.setAttribute(`width`,`1`),o.setAttribute(`height`,`1`),o.setAttribute(`fill`,a),i.appendChild(o)}}return i}function uo(){let e=`http://www.w3.org/2000/svg`,t=document.createElementNS(e,`svg`);t.setAttribute(`viewBox`,`0 0 10 12`),t.setAttribute(`width`,`10`),t.setAttribute(`height`,`12`),t.setAttribute(`shape-rendering`,`crispEdges`),t.setAttribute(`aria-hidden`,`true`);for(let[n,r,i]of[[1,1,`#181D26`],[2,1,`#181D26`],[1,2,`#181D26`],[2,2,`#4A83D6`],[3,2,`#181D26`],[1,3,`#181D26`],[2,3,`#72A6F0`],[3,3,`#4A83D6`],[4,3,`#181D26`],[1,4,`#181D26`],[2,4,`#72A6F0`],[3,4,`#4A83D6`],[4,4,`#4A83D6`],[5,4,`#181D26`],[1,5,`#181D26`],[2,5,`#72A6F0`],[3,5,`#4A83D6`],[4,5,`#4A83D6`],[5,5,`#4A83D6`],[6,5,`#181D26`],[1,6,`#181D26`],[2,6,`#4A83D6`],[3,6,`#4A83D6`],[4,6,`#4A83D6`],[5,6,`#3669B8`],[6,6,`#181D26`],[1,7,`#181D26`],[2,7,`#4A83D6`],[3,7,`#4A83D6`],[4,7,`#3669B8`],[5,7,`#181D26`],[1,8,`#181D26`],[2,8,`#4A83D6`],[3,8,`#3669B8`],[4,8,`#181D26`],[1,9,`#181D26`],[2,9,`#3669B8`],[3,9,`#181D26`],[1,10,`#181D26`],[2,10,`#181D26`]]){let a=document.createElementNS(e,`rect`);a.setAttribute(`x`,String(n)),a.setAttribute(`y`,String(r)),a.setAttribute(`width`,`1`),a.setAttribute(`height`,`1`),a.setAttribute(`fill`,i),t.appendChild(a)}return t}function es(e,t){let n=new Date,r=e=>String(e).padStart(2,`0`);return`${e}-${n.getFullYear()}${r(n.getMonth()+1)}${r(n.getDate())}-${r(n.getHours())}${r(n.getMinutes())}${r(n.getSeconds())}.${t}`}function ts(e,t){let n=document.createElement(`a`);n.href=e,n.download=t,n.style.display=`none`,document.body.appendChild(n),n.click(),document.body.removeChild(n)}function ns(e){let t=`http://www.w3.org/2000/svg`,n=document.createElementNS(t,`svg`);n.setAttribute(`viewBox`,`0 0 9 9`),n.setAttribute(`width`,`12`),n.setAttribute(`height`,`12`),n.setAttribute(`shape-rendering`,`crispEdges`),n.setAttribute(`aria-hidden`,`true`);let r=`#181D26`,i=document.createElementNS(t,`rect`);if(i.setAttribute(`x`,`1`),i.setAttribute(`y`,`4`),i.setAttribute(`width`,`7`),i.setAttribute(`height`,`1`),i.setAttribute(`fill`,r),n.appendChild(i),e===`plus`){let e=document.createElementNS(t,`rect`);e.setAttribute(`x`,`4`),e.setAttribute(`y`,`1`),e.setAttribute(`width`,`1`),e.setAttribute(`height`,`7`),e.setAttribute(`fill`,r),n.appendChild(e)}return n}function rs(e){let t=e=>e.stopPropagation();e.addEventListener(`pointerdown`,t),e.addEventListener(`pointermove`,t),e.addEventListener(`pointerup`,t),e.addEventListener(`touchstart`,t,{passive:!0}),e.addEventListener(`touchmove`,t,{passive:!0})}var is=class{constructor(e={}){this.callbacks=e,this.activeTool=`finger`,this.activeDialog=null,this.visible=!0,this.mountParent=null,this.rootEl=null,this.scrollEl=null,this.scrollHintBtn=null,this.undoBtn=null,this.zoomControlEl=null,this.zoomTrackEl=null,this.zoomFillEl=null,this.zoomThumbEl=null,this.zoomInBtn=null,this.zoomOutBtn=null,this.dialogBackdropEl=null,this._activeObjectUrl=null,this.toolButtons=new Map,this.utilityButtons=new Map,this.isRecording=!1,this.soundEnabled=!0,this.isNight=!1,this.zoomMin=typeof e.zoomMin==`number`?e.zoomMin:.48,this.zoomMax=typeof e.zoomMax==`number`?e.zoomMax:1.6,this.zoomDefault=typeof e.zoomDefault==`number`?e.zoomDefault:1,this.zoomValue=this.zoomDefault,this._zoomDragPointerId=null,this.layoutMode=`desktop`,this.isLandscape=!1,this._orientationTimers=[]}init(e=document.getElementById(`app`)){if(!e||this.rootEl)return;this.mountParent=e;let t=document.createElement(`nav`);t.id=`snowfield-toolbar`,t.className=`snowfield-toolbar`,t.setAttribute(`aria-label`,`雪原绘画工具栏`);let n=document.createElement(`div`);n.className=`toolbar-scroll-track`;let r=document.createElement(`div`);r.className=`toolbar-group toolbar-group-draw`,r.setAttribute(`role`,`group`),r.setAttribute(`aria-label`,`绘画工具`);for(let e of oo){let t=document.createElement(`button`);t.type=`button`,t.id=`tool-btn-${e.id}`,t.className=`tool-btn`,t.dataset.toolId=e.id,t.setAttribute(`aria-label`,e.label),t.setAttribute(`aria-pressed`,e.id===this.activeTool?`true`:`false`),e.id===this.activeTool&&t.classList.add(`is-active`),t.appendChild(lo($[e.id])),t.addEventListener(`click`,t=>{t.stopPropagation(),this.setActiveTool(e.id),e.id===`snowWrite`&&typeof this.callbacks.onSnowWriteOpen==`function`&&this.callbacks.onSnowWriteOpen()}),this.toolButtons.set(e.id,t),r.appendChild(t)}let i=document.createElement(`div`);i.className=`toolbar-group toolbar-group-utility`,i.setAttribute(`role`,`group`),i.setAttribute(`aria-label`,`功能工具`);let a={photo:$.photo,record:$.record,sound:$.soundOn,daynight:$.sun,newsnow:$.newSnow};for(let e of so){let t=document.createElement(`button`);t.type=`button`,t.id=`tool-btn-${e.id}`,t.className=`tool-btn tool-btn-utility`,t.dataset.utilityId=e.id,t.setAttribute(`aria-label`,e.label),(e.id===`record`||e.id===`sound`||e.id===`daynight`)&&t.setAttribute(`aria-pressed`,e.id===`sound`?`true`:`false`),t.appendChild(lo(a[e.id])),t.addEventListener(`click`,t=>{t.stopPropagation(),this._handleUtilityClick(e.id)}),this.utilityButtons.set(e.id,t),i.appendChild(t)}n.appendChild(r),n.appendChild(i);let o=document.createElement(`button`);o.type=`button`,o.id=`toolbar-scroll-hint`,o.className=`toolbar-scroll-hint`,o.setAttribute(`aria-label`,`向右查看更多工具`),o.appendChild(uo()),o.addEventListener(`click`,e=>{e.stopPropagation(),n.scrollBy({left:132,behavior:`smooth`})}),t.appendChild(n),t.appendChild(o),rs(t);let s=document.createElement(`button`);s.type=`button`,s.id=`snowfield-undo-btn`,s.className=`snowfield-undo-btn`,s.setAttribute(`aria-label`,`撤销清空`),s.appendChild(lo($.undo,16,`undo-pixel-icon`));let c=document.createElement(`span`);c.textContent=`UNDO`,s.appendChild(c),s.addEventListener(`click`,e=>{e.stopPropagation(),typeof this.callbacks.onUndo==`function`&&this.callbacks.onUndo()}),rs(s);let l=document.createElement(`div`);l.id=`snowfield-zoom-control`,l.className=`snowfield-zoom-control`,l.setAttribute(`role`,`group`),l.setAttribute(`aria-label`,`地图与笔触缩放`);let u=document.createElement(`button`);u.type=`button`,u.id=`snowfield-zoom-in`,u.className=`zoom-step-btn`,u.setAttribute(`aria-label`,`放大地图`),u.appendChild(ns(`plus`)),u.addEventListener(`click`,e=>{e.stopPropagation(),this._stepZoom(1)});let d=document.createElement(`div`);d.className=`zoom-track-wrap`;let f=document.createElement(`div`);f.id=`snowfield-zoom-track`,f.className=`zoom-track`,f.setAttribute(`role`,`slider`),f.setAttribute(`tabindex`,`0`),f.setAttribute(`aria-label`,`地图缩放滑杆`),f.setAttribute(`aria-orientation`,`vertical`),f.setAttribute(`aria-valuemin`,String(Math.round(this.zoomMin*100))),f.setAttribute(`aria-valuemax`,String(Math.round(this.zoomMax*100))),f.setAttribute(`aria-valuenow`,String(Math.round(this.zoomValue*100)));let p=document.createElement(`div`);p.className=`zoom-track-fill`;let m=document.createElement(`div`);m.className=`zoom-default-tick`,m.style.bottom=`${this._zoomToNorm(this.zoomDefault)*100}%`;let h=document.createElement(`div`);h.id=`snowfield-zoom-thumb`,h.className=`zoom-thumb`,f.appendChild(p),f.appendChild(m),f.appendChild(h),d.appendChild(f);let g=document.createElement(`button`);g.type=`button`,g.id=`snowfield-zoom-out`,g.className=`zoom-step-btn`,g.setAttribute(`aria-label`,`缩小地图`),g.appendChild(ns(`minus`)),g.addEventListener(`click`,e=>{e.stopPropagation(),this._stepZoom(-1)});let _=(e,t=!1)=>{let n=f.getBoundingClientRect();if(n.height<=1)return;let r=Math.max(0,Math.min(1,(n.bottom-e)/n.height)),i=this._normToZoom(r);t&&Math.abs(i-this.zoomDefault)<.022&&(i=this.zoomDefault),this._applyZoom(i,!0)};d.addEventListener(`pointerdown`,e=>{if(e.preventDefault(),e.stopPropagation(),this._zoomDragPointerId=e.pointerId,l.classList.add(`is-dragging`),typeof d.setPointerCapture==`function`)try{d.setPointerCapture(e.pointerId)}catch{}_(e.clientY,!0)}),d.addEventListener(`pointermove`,e=>{this._zoomDragPointerId===e.pointerId&&(e.preventDefault(),e.stopPropagation(),_(e.clientY,!0))});let v=e=>{if(this._zoomDragPointerId===e.pointerId&&(e.stopPropagation(),this._zoomDragPointerId=null,l.classList.remove(`is-dragging`),typeof d.hasPointerCapture==`function`&&d.hasPointerCapture(e.pointerId)))try{d.releasePointerCapture(e.pointerId)}catch{}};d.addEventListener(`pointerup`,v),d.addEventListener(`pointercancel`,v),d.addEventListener(`dblclick`,e=>{e.preventDefault(),e.stopPropagation(),this._applyZoom(this.zoomDefault,!0)}),f.addEventListener(`keydown`,e=>{e.key===`ArrowUp`||e.key===`ArrowRight`?(e.preventDefault(),e.stopPropagation(),this._stepZoom(1)):e.key===`ArrowDown`||e.key===`ArrowLeft`?(e.preventDefault(),e.stopPropagation(),this._stepZoom(-1)):e.key===`Home`&&(e.preventDefault(),e.stopPropagation(),this._applyZoom(this.zoomDefault,!0))}),l.appendChild(u),l.appendChild(d),l.appendChild(g),rs(l),e.appendChild(t),e.appendChild(l),e.appendChild(s),this.rootEl=t,this.scrollEl=n,this.scrollHintBtn=o,this.undoBtn=s,this.zoomControlEl=l,this.zoomTrackEl=f,this.zoomFillEl=p,this.zoomThumbEl=h,this.zoomInBtn=u,this.zoomOutBtn=g,this._renderZoomVisual(),this._updateScrollHint=()=>{if(!this.scrollEl||!this.scrollHintBtn)return;let e=this.scrollEl.scrollWidth-this.scrollEl.clientWidth-this.scrollEl.scrollLeft>4;this.scrollHintBtn.classList.toggle(`is-visible`,e)},this._onViewportUpdate=()=>{this.updateLayoutState(),this._updateScrollHint()},this._onOrientationChange=()=>{this._onViewportUpdate();for(let e of[90,260]){let t=setTimeout(()=>{this._onViewportUpdate()},e);this._orientationTimers.push(t)}},this._onKeyDown=e=>{if(e.key===`Escape`&&this.isDialogOpen()){e.preventDefault(),this.closeDialog();return}if(this.isDialogOpen()||e.metaKey||e.ctrlKey||e.altKey)return;let t=e.target;if(t&&(t.tagName===`INPUT`||t.tagName===`TEXTAREA`))return;let n=oo.find(t=>t.key===e.key);n&&this.setActiveTool(n.id)},n.addEventListener(`scroll`,this._updateScrollHint,{passive:!0}),window.addEventListener(`resize`,this._onViewportUpdate),window.addEventListener(`orientationchange`,this._onOrientationChange),window.screen&&window.screen.orientation&&typeof window.screen.orientation.addEventListener==`function`&&window.screen.orientation.addEventListener(`change`,this._onOrientationChange),window.visualViewport&&typeof window.visualViewport.addEventListener==`function`&&window.visualViewport.addEventListener(`resize`,this._onViewportUpdate),window.addEventListener(`keydown`,this._onKeyDown),this.updateLayoutState(),requestAnimationFrame(this._onViewportUpdate)}_zoomToNorm(e){let t=Math.log(this.zoomMin),n=Math.log(this.zoomMax),r=Math.log(Math.max(this.zoomMin,Math.min(this.zoomMax,e)));return Math.max(0,Math.min(1,(r-t)/(n-t)))}_normToZoom(e){let t=Math.max(0,Math.min(1,e)),n=Math.log(this.zoomMin),r=Math.log(this.zoomMax);return Math.exp(n+(r-n)*t)}_renderZoomVisual(){let e=this._zoomToNorm(this.zoomValue)*100;this.zoomFillEl&&(this.zoomFillEl.style.height=`${e}%`),this.zoomThumbEl&&(this.zoomThumbEl.style.bottom=`${e}%`),this.zoomTrackEl&&this.zoomTrackEl.setAttribute(`aria-valuenow`,String(Math.round(this.zoomValue*100))),this.zoomInBtn&&(this.zoomInBtn.disabled=this.zoomValue>=this.zoomMax-.004),this.zoomOutBtn&&(this.zoomOutBtn.disabled=this.zoomValue<=this.zoomMin+.004)}_applyZoom(e,t=!0){let n=Math.max(this.zoomMin,Math.min(this.zoomMax,e));this.zoomValue=n,this._renderZoomVisual(),t&&typeof this.callbacks.onZoomChange==`function`&&this.callbacks.onZoomChange(n)}_stepZoom(e){let t=this._zoomToNorm(this.zoomValue),n=Math.max(0,Math.min(1,t+e*.14)),r=this._normToZoom(n);Math.abs(r-this.zoomDefault)<.045&&(r=this.zoomDefault),this._applyZoom(r,!0)}setZoom(e){this._applyZoom(e,!1)}updateLayoutState(){let e=window.innerWidth,t=window.innerHeight,n=e>t,r=!!(window.matchMedia&&window.matchMedia(`(pointer: coarse)`).matches),i=Math.min(e,t),a=i<=600||r&&i<=820,o=a?n?`mobile-landscape`:`mobile-portrait`:`desktop`,s=this.layoutMode;this.isLandscape=n,this.layoutMode=o;let c=n?`landscape`:`portrait`;return document.documentElement.dataset.orientation=c,document.documentElement.dataset.deviceLayout=o,this.mountParent&&(this.mountParent.dataset.orientation=c,this.mountParent.dataset.deviceLayout=o),s!==o&&typeof this.callbacks.onLayoutChange==`function`&&this.callbacks.onLayoutChange({mode:o,isLandscape:n,isMobile:a,width:e,height:t}),o}getLayoutMode(){return this.layoutMode}setToolCooldown(e,t){let n=this.toolButtons.get(e);n&&n.classList.toggle(`is-cooldown`,!!t)}_handleUtilityClick(e){e===`photo`&&typeof this.callbacks.onPhoto==`function`?this.callbacks.onPhoto():e===`record`&&typeof this.callbacks.onRecordToggle==`function`?this.callbacks.onRecordToggle():e===`sound`&&typeof this.callbacks.onSoundToggle==`function`?this.callbacks.onSoundToggle():e===`daynight`&&typeof this.callbacks.onDayNightToggle==`function`?this.callbacks.onDayNightToggle():e===`newsnow`&&typeof this.callbacks.onReset==`function`&&this.callbacks.onReset()}_setButtonIcon(e,t){e&&e.replaceChildren(lo(t))}setRecording(e){this.isRecording=!!e;let t=this.utilityButtons.get(`record`);t&&(t.classList.toggle(`is-recording`,this.isRecording),t.setAttribute(`aria-pressed`,this.isRecording?`true`:`false`),t.setAttribute(`aria-label`,this.isRecording?`停止录像`:`开始录像`),this._setButtonIcon(t,this.isRecording?$.recordStop:$.record))}setSoundEnabled(e){this.soundEnabled=!!e;let t=this.utilityButtons.get(`sound`);t&&(t.setAttribute(`aria-pressed`,this.soundEnabled?`true`:`false`),t.setAttribute(`aria-label`,this.soundEnabled?`关闭声音`:`开启声音`),this._setButtonIcon(t,this.soundEnabled?$.soundOn:$.soundOff))}setNight(e){this.isNight=!!e;let t=this.utilityButtons.get(`daynight`);t&&(t.setAttribute(`aria-pressed`,this.isNight?`true`:`false`),t.setAttribute(`aria-label`,this.isNight?`切换为白天`:`切换为夜晚`),this._setButtonIcon(t,this.isNight?$.moon:$.sun))}showUndo(e){this.undoBtn&&this.undoBtn.classList.toggle(`is-visible`,!!e)}isDialogOpen(){return!!this.dialogBackdropEl}_createRetroWindow(e){this.closeDialog();let t=document.createElement(`div`);t.id=`snowfield-dialog-backdrop`,t.className=`retro-dialog-backdrop`,t.setAttribute(`role`,`dialog`),t.setAttribute(`aria-modal`,`true`),t.setAttribute(`aria-label`,e),rs(t),t.addEventListener(`click`,e=>{e.target===t&&this.closeDialog()});let n=document.createElement(`div`);n.className=`retro-dialog`;let r=document.createElement(`div`);r.className=`retro-dialog-titlebar`;let i=document.createElement(`span`);i.className=`retro-dialog-title`,i.textContent=e;let a=document.createElement(`button`);a.type=`button`,a.id=`retro-dialog-close`,a.className=`retro-dialog-close`,a.setAttribute(`aria-label`,`关闭窗口`),a.textContent=`X`,a.addEventListener(`click`,e=>{e.stopPropagation(),this.closeDialog()}),r.appendChild(i),r.appendChild(a);let o=document.createElement(`div`);return o.className=`retro-dialog-body`,n.appendChild(r),n.appendChild(o),t.appendChild(n),(this.mountParent||document.body).appendChild(t),this.dialogBackdropEl=t,{backdrop:t,win:n,body:o,closeBtn:a}}openPhotoDialog(e){let t=es(`snowfield`,`png`),n=URL.createObjectURL(e),{body:r,closeBtn:i}=this._createRetroWindow(`SNAPSHOT.PNG`);this._activeObjectUrl=n,this.activeDialog={id:`photo`,filename:t};let a=document.createElement(`div`);a.className=`retro-media-frame`;let o=document.createElement(`img`);o.className=`retro-photo-preview`,o.src=n,o.alt=`雪原快照预览`,a.appendChild(o);let s=document.createElement(`div`);s.className=`retro-dialog-actions`;let c=document.createElement(`button`);return c.type=`button`,c.id=`retro-dialog-save`,c.className=`retro-btn`,c.textContent=`Save`,c.setAttribute(`aria-label`,`保存照片`),c.addEventListener(`click`,e=>{e.stopPropagation(),ts(n,t)}),s.appendChild(c),r.appendChild(a),r.appendChild(s),requestAnimationFrame(()=>c.focus()),i}openVideoDialog(e,t=`video/webm`){let n=typeof t==`string`&&t.includes(`mp4`),r=n?`mp4`:`webm`,i=n?`RECORDING.MP4`:`RECORDING.WEBM`,a=es(`snowfield`,r),o=URL.createObjectURL(e),{body:s}=this._createRetroWindow(i);this._activeObjectUrl=o,this.activeDialog={id:`video`,filename:a};let c=document.createElement(`div`);c.className=`retro-media-frame`;let l=document.createElement(`video`);l.className=`retro-video-preview`,l.src=o,l.autoplay=!0,l.loop=!0,l.muted=!0,l.playsInline=!0,l.controls=!0,l.setAttribute(`aria-label`,`雪原录像预览`),c.appendChild(l);let u=document.createElement(`div`);u.className=`retro-dialog-actions`;let d=document.createElement(`button`);d.type=`button`,d.id=`retro-dialog-save`,d.className=`retro-btn`,d.textContent=`Save`,d.setAttribute(`aria-label`,`保存录像`),d.addEventListener(`click`,e=>{e.stopPropagation(),ts(o,a)}),u.appendChild(d),s.appendChild(c),s.appendChild(u),l.play().catch(()=>{}),requestAnimationFrame(()=>d.focus())}openMessageDialog(e,t){let{body:n,closeBtn:r}=this._createRetroWindow(e);this.activeDialog={id:`message`,titleText:e};let i=document.createElement(`p`);i.className=`retro-message-text`,i.textContent=t;let a=document.createElement(`div`);a.className=`retro-dialog-actions`;let o=document.createElement(`button`);o.type=`button`,o.className=`retro-btn`,o.textContent=`OK`,o.setAttribute(`aria-label`,`确定`),o.addEventListener(`click`,e=>{e.stopPropagation(),this.closeDialog()}),a.appendChild(o),n.appendChild(i),n.appendChild(a),requestAnimationFrame(()=>r.focus())}openWriteDialog({defaultText:e=``,defaultFont:t=`handwriting`,defaultAngle:n=0,defaultSize:r=1,onConfirm:i}={}){let{win:a,body:o}=this._createRetroWindow(`SNOW WRITE`);a.classList.add(`retro-dialog-write`),this.activeDialog={id:`write`};let s=la(t).id,c=Math.round(Math.max(-45,Math.min(45,n))),l=Math.round(Math.max(50,Math.min(180,r*100))),u=document.createElement(`div`);u.className=`retro-media-frame write-preview-frame`;let d=document.createElement(`canvas`);d.id=`snow-write-preview`,d.className=`write-preview-canvas`,d.width=560,d.height=172,d.setAttribute(`aria-label`,`雪地文字预览`),u.appendChild(d);let f=document.createElement(`textarea`);f.id=`snow-write-input`,f.className=`retro-write-input`,f.rows=2,f.maxLength=32,f.placeholder=`输入想写在雪地上的字...`,f.value=e,f.setAttribute(`aria-label`,`雪地文字内容`),f.spellcheck=!1;let p=document.createElement(`div`);p.className=`write-font-row`,p.setAttribute(`role`,`group`),p.setAttribute(`aria-label`,`字体选择`);let m=new Map;for(let e of ca){let t=document.createElement(`button`);t.type=`button`,t.id=`snow-font-${e.id}`,t.className=`write-font-btn`,t.dataset.fontId=e.id,t.textContent=e.label,t.style.fontFamily=e.cssFamily,t.setAttribute(`aria-label`,e.label);let n=e.id===s;t.classList.toggle(`is-selected`,n),t.setAttribute(`aria-pressed`,n?`true`:`false`),m.set(e.id,t),p.appendChild(t)}let h=document.createElement(`div`);h.className=`write-sliders-grid`;let g=({id:e,label:t,min:n,max:r,step:i,value:a,formatVal:o,resetVal:s,onChange:c})=>{let l=document.createElement(`div`);l.className=`write-slider-row`;let u=document.createElement(`span`);u.className=`write-slider-label`,u.textContent=t;let d=document.createElement(`input`);d.type=`range`,d.id=e,d.className=`retro-range-input`,d.min=String(n),d.max=String(r),d.step=String(i),d.value=String(a),d.setAttribute(`aria-label`,t);let f=document.createElement(`button`);return f.type=`button`,f.className=`write-slider-value`,f.textContent=o(a),f.setAttribute(`aria-label`,`重置${t}`),d.addEventListener(`input`,e=>{e.stopPropagation();let t=Number(d.value);f.textContent=o(t),c(t)}),f.addEventListener(`click`,e=>{e.stopPropagation(),d.value=String(s),f.textContent=o(s),c(s)}),l.appendChild(u),l.appendChild(d),l.appendChild(f),l},_=()=>{let e=d.getContext(`2d`);if(!e)return;let t=d.width,n=d.height;e.setTransform(1,0,0,1,0,0),e.fillStyle=`#E6ECF5`,e.fillRect(0,0,t,n),e.fillStyle=`rgba(255, 255, 255, 0.55)`;for(let r=8;r<t;r+=22)for(let t=8;t<n;t+=18)(r*7+t*13)%5==0&&e.fillRect(r,t,3,3);let r=f.value.trim(),i=(r||`冬日雪原`).replace(/\r\n/g,`
`).replace(/\r/g,`
`).split(`
`).filter(e=>e.trim().length>0).slice(0,3),a=la(s),o=Math.round(l/100*44),u=Math.max(20,Math.min(72,o)),p=u*1.2;e.save(),e.translate(t*.5,n*.5),e.rotate(c*Math.PI/180),a.handSlant&&e.transform(1,0,a.handSlant,1,0,0),e.font=`${a.weight} ${u}px ${a.cssFamily}`,e.textAlign=`center`,e.textBaseline=`middle`,e.lineJoin=`round`,e.lineCap=`round`;let m=1;for(let t of i)m=Math.max(m,e.measureText(t).width);let h=i.length*p,g=Math.min(1,t*.84/m,n*.8/Math.max(1,h));g<1&&e.scale(g,g);let _=r.length===0,v=_?.36:.95;for(let t=0;t<i.length;t++){let n=(t-(i.length-1)*.5)*p,r=i[t];e.globalAlpha=v,e.lineWidth=Math.max(2.5,u*.08),e.strokeStyle=`#97ACC6`,e.strokeText(r,-1.5,n-1.5),e.fillStyle=`#FFFFFF`,e.fillText(r,1.5,n+1.5),e.fillStyle=_?`#7F94AE`:`#5E7694`,e.fillText(r,0,n)}e.restore()},v=g({id:`snow-write-angle`,label:`角度`,min:-45,max:45,step:1,value:c,formatVal:e=>`${e>0?`+`:``}${e}°`,resetVal:0,onChange:e=>{c=e,_()}}),y=g({id:`snow-write-size`,label:`大小`,min:50,max:180,step:5,value:l,formatVal:e=>`${e}%`,resetVal:100,onChange:e=>{l=e,_()}});h.appendChild(v),h.appendChild(y);for(let[e,t]of m.entries())t.addEventListener(`click`,t=>{t.stopPropagation(),s=e;for(let[t,n]of m.entries()){let r=t===e;n.classList.toggle(`is-selected`,r),n.setAttribute(`aria-pressed`,r?`true`:`false`)}_(),ua(e).then(()=>{this.activeDialog&&this.activeDialog.id===`write`&&_()})});let b=document.createElement(`div`);b.className=`retro-dialog-actions`;let x=document.createElement(`button`);x.type=`button`,x.id=`snow-write-confirm`,x.className=`retro-btn retro-btn-primary`,x.textContent=`确认写字`,x.setAttribute(`aria-label`,`确认写在雪地上`);let S=()=>{x.disabled=f.value.trim().length===0},C=()=>{let e=f.value.trim();if(!e)return;let t={text:e,fontId:s,angleDeg:c,sizeScale:l/100};this.closeDialog(),typeof i==`function`&&i(t)};f.addEventListener(`input`,()=>{S(),_()}),f.addEventListener(`keydown`,e=>{(e.metaKey||e.ctrlKey)&&e.key===`Enter`&&(e.preventDefault(),C())}),x.addEventListener(`click`,e=>{e.stopPropagation(),C()}),b.appendChild(x),o.appendChild(u),o.appendChild(f),o.appendChild(p),o.appendChild(h),o.appendChild(b),S(),_(),ua(s).then(()=>{this.activeDialog&&this.activeDialog.id===`write`&&_()}),requestAnimationFrame(()=>{f.focus(),f.select()})}setActiveTool(e){if(this.toolButtons.has(e)){this.activeTool=e;for(let[t,n]of this.toolButtons.entries()){let r=t===e;n.classList.toggle(`is-active`,r),n.setAttribute(`aria-pressed`,r?`true`:`false`)}typeof this.callbacks.onToolChange==`function`&&this.callbacks.onToolChange(e)}}getActiveTool(){return this.activeTool}openDialog(e,t={}){e===`photo`&&t.blob?this.openPhotoDialog(t.blob):e===`video`&&t.blob?this.openVideoDialog(t.blob,t.mimeType):this.openMessageDialog(t.title||`NOTICE`,t.message||``)}closeDialog(){if(this.dialogBackdropEl){let e=this.dialogBackdropEl.querySelector(`video`);e&&(e.pause(),e.removeAttribute(`src`),e.load()),this.dialogBackdropEl.parentNode&&this.dialogBackdropEl.parentNode.removeChild(this.dialogBackdropEl),this.dialogBackdropEl=null}this._activeObjectUrl&&=(URL.revokeObjectURL(this._activeObjectUrl),null),this.activeDialog=null}setVisible(e){this.visible=!!e;let t=this.visible?``:`none`;this.rootEl&&(this.rootEl.style.display=t),this.zoomControlEl&&(this.zoomControlEl.style.display=t)}dispose(){this.closeDialog();for(let e of this._orientationTimers)clearTimeout(e);this._orientationTimers.length=0,this.scrollEl&&this._updateScrollHint&&this.scrollEl.removeEventListener(`scroll`,this._updateScrollHint),this._onViewportUpdate&&(window.removeEventListener(`resize`,this._onViewportUpdate),window.visualViewport&&typeof window.visualViewport.removeEventListener==`function`&&window.visualViewport.removeEventListener(`resize`,this._onViewportUpdate)),this._onOrientationChange&&(window.removeEventListener(`orientationchange`,this._onOrientationChange),window.screen&&window.screen.orientation&&typeof window.screen.orientation.removeEventListener==`function`&&window.screen.orientation.removeEventListener(`change`,this._onOrientationChange)),this._onKeyDown&&window.removeEventListener(`keydown`,this._onKeyDown),this.rootEl&&this.rootEl.parentNode&&this.rootEl.parentNode.removeChild(this.rootEl),this.zoomControlEl&&this.zoomControlEl.parentNode&&this.zoomControlEl.parentNode.removeChild(this.zoomControlEl),this.undoBtn&&this.undoBtn.parentNode&&this.undoBtn.parentNode.removeChild(this.undoBtn),this.toolButtons.clear(),this.utilityButtons.clear(),this.rootEl=null,this.scrollEl=null,this.scrollHintBtn=null,this.undoBtn=null,this.zoomControlEl=null,this.zoomTrackEl=null,this.zoomFillEl=null,this.zoomThumbEl=null,this.zoomInBtn=null,this.zoomOutBtn=null,this.activeDialog=null}},as={finger:{id:`finger`,mode:`stroke`,shaderToolId:H.FINGER,blendMode:U.MAX,worldRadius:.175,pressure:1,stepRatio:.22},mitten:{id:`mitten`,mode:`stroke`,shaderToolId:H.MITTEN,blendMode:U.MAX,worldRadius:.235,pressure:.96,stepRatio:.22},twig:{id:`twig`,mode:`stroke`,shaderToolId:H.TWIG,blendMode:U.MAX,worldRadius:.088,pressure:1,stepRatio:.16},catPaw:{id:`catPaw`,mode:`paw`,tapToolId:H.CAT_PAW,dragToolId:H.PAW_DRAG,worldRadius:.42,dragRadius:.34,pressure:.92,longPressPressure:.26,stepRatio:.2},dogPaw:{id:`dogPaw`,mode:`paw`,tapToolId:H.DOG_PAW,dragToolId:H.PAW_DRAG,worldRadius:.64,dragRadius:.5,pressure:.96,longPressPressure:.28,stepRatio:.2},snowPigeon:{id:`snowPigeon`,mode:`sculpture`,sculptureType:`snowPigeon`,baseImprintRadius:.48},snowDino:{id:`snowDino`,mode:`sculpture`,sculptureType:`snowDino`,baseImprintRadius:.56},pigeonStamp:{id:`pigeonStamp`,mode:`stamp`,shaderToolId:H.PIGEON_STAMP,worldRadius:.56,pressure:.95},eraser:{id:`eraser`,mode:`stroke`,shaderToolId:H.ERASER,blendMode:U.ERASE,worldRadius:.44,pressure:.075,stepRatio:.28},driedFish:{id:`driedFish`,mode:`treat`},snowWrite:{id:`snowWrite`,mode:`write`}},os=9,ss=220,cs=class{constructor(e){this.container=e,this.width=window.innerWidth,this.height=window.innerHeight,this.pixelRatio=Math.min(window.devicePixelRatio||1,2),this.renderer=new ie({antialias:!0,alpha:!1,powerPreference:`high-performance`}),this.renderer.setPixelRatio(this.pixelRatio),this.renderer.setSize(this.width,this.height),this.renderer.outputColorSpace=t,this.renderer.domElement.id=`snowfield-canvas`,this.container.appendChild(this.renderer.domElement),this.snowEngine=new ut(this.renderer),this.backdrop=new sa(this.snowEngine.scene),this.toolCursor=new cr(this.renderer),this.sculptures=new ii(this.snowEngine.scene),this.cat=new ea(this.snowEngine.scene,this.snowEngine.camera),this.fishManager=new sn(this.snowEngine.scene,this.snowEngine.camera),this.audio=new ao,this.writePrefs={text:``,fontId:`handwriting`,angleDeg:0,sizeScale:1},this.ui=new is({zoomMin:V.min,zoomMax:V.max,zoomDefault:V.default,onToolChange:e=>this._handleToolChange(e),onSnowWriteOpen:()=>this._openSnowWriteDialog(),onPhoto:()=>this._handlePhoto(),onRecordToggle:()=>this._handleRecordToggle(),onSoundToggle:()=>this._handleSoundToggle(),onDayNightToggle:()=>this._handleDayNightToggle(),onReset:()=>this._handleReset(),onUndo:()=>this._handleUndo(),onZoomChange:e=>this._handleZoomChange(e),onLayoutChange:()=>this._scheduleResizeSync()}),this.ui.init(this.container),this.ui.setSoundEnabled(this.audio.isEnabled()),this.fishManager.onCooldownChange=e=>{this.ui.setToolCooldown(`driedFish`,e)},this.zoomTarget=V.default,this.zoomCurrent=V.default,this._resizeSyncTimers=[],this.activeTool=as.finger,this.activePointerId=null,this.isDrawing=!1,this.lastSnowPoint=null,this.lastMoveTime=0,this.catPointerId=null,this.catPressStart=null,this.catHoldTimer=null,this.catIsDragging=!1,this.pawStartClient=null,this.pawStartSnow=null,this.pawIsDragging=!1,this.longPressTimer=null,this.isNight=!1,this.nightTarget=0,this.nightProgress=0,this.canUndoReset=!1,this.isRecording=!1,this.mediaRecorder=null,this.recordChunks=[],this.recordStream=null,this.recordAudioTap=null,this.recordMimeType=``,this.clock=new ae,this.rafId=null,this._bindEvents(),this._startLoop()}_clearLongPressTimer(){this.longPressTimer!==null&&(clearTimeout(this.longPressTimer),this.longPressTimer=null)}_clearCatHoldTimer(){this.catHoldTimer!==null&&(clearTimeout(this.catHoldTimer),this.catHoldTimer=null)}_handleToolChange(e){let t=as[e];t&&(this._clearLongPressTimer(),this.activeTool=t,this.toolCursor.setTool(e),this.audio.playToolSelect(e))}_discardUndo(){this.canUndoReset&&(this.canUndoReset=!1,this.snowEngine.clearSnapshot(),this.sculptures.discardStash(),this.ui.showUndo(!1))}_handlePhoto(){this.audio.unlock(),this.audio.playShutter(),this.snowEngine.flushStamps(),this.snowEngine.render();let e=this.renderer.domElement,t=e.width,n=e.height;if(t<=0||n<=0)return;let r=t>=n?4/3:.75,i=t,a=n;t/n>r?i=Math.round(n*r):a=Math.round(t/r);let o=Math.floor((t-i)*.5),s=Math.floor((n-a)*.5),c=Math.min(1,1600/Math.max(i,a)),l=Math.max(1,Math.round(i*c)),u=Math.max(1,Math.round(a*c)),d=document.createElement(`canvas`);d.width=l,d.height=u;let f=d.getContext(`2d`);f&&(f.drawImage(e,o,s,i,a,0,0,l,u),d.toBlob(e=>{e?this.ui.openPhotoDialog(e):this.ui.openMessageDialog(`SNAPSHOT`,`Could not capture snowfield image.`)},`image/png`))}_pickRecordingMimeType(){if(window.MediaRecorder===void 0||typeof MediaRecorder.isTypeSupported!=`function`)return``;for(let e of[`video/webm;codecs=vp9,opus`,`video/webm;codecs=vp8,opus`,`video/webm;codecs=vp9`,`video/webm;codecs=vp8`,`video/webm`,`video/mp4;codecs=avc1.42E01E,mp4a.40.2`,`video/mp4;codecs=avc1`,`video/mp4`])try{if(MediaRecorder.isTypeSupported(e))return e}catch{}return``}_handleRecordToggle(){this.audio.unlock(),this.isRecording?this._stopRecording():this._startRecording()}_startRecording(){let e=this.renderer.domElement;if(typeof e.captureStream!=`function`||window.MediaRecorder===void 0){this.ui.openMessageDialog(`RECORDING`,`Video recording is not supported in this browser.`);return}let t=e.captureStream(30),n=this.audio.createRecordingTrack(),r=[...t.getVideoTracks()];n&&n.track&&r.push(n.track);let i=new MediaStream(r),a=this._pickRecordingMimeType(),o=null,s=(e,t)=>new MediaRecorder(e,t?{mimeType:t,videoBitsPerSecond:45e5}:{videoBitsPerSecond:45e5});try{o=s(i,a)}catch{n&&n.release(),i=t,a=``;try{o=s(i,``)}catch{t.getTracks().forEach(e=>e.stop()),this.ui.openMessageDialog(`RECORDING`,`Could not start video recorder.`);return}}this.recordChunks=[],this.recordStream=t,this.recordAudioTap=i===t?null:n,this.recordMimeType=o.mimeType||a||``,this.mediaRecorder=o,o.ondataavailable=e=>{e.data&&e.data.size>0&&this.recordChunks.push(e.data)},o.onstop=()=>{let e=this.recordChunks,t=e.length>0&&e[0].type?e[0].type:``,n=o.mimeType||this.recordMimeType||t||`video/webm`;this._cleanupRecordingStream(),this.isRecording=!1,this.mediaRecorder=null,this.ui.setRecording(!1);let r=new Blob(e,{type:n});r.size>0?this.ui.openVideoDialog(r,n):this.ui.openMessageDialog(`RECORDING`,`Recording was too short to save.`)},o.onerror=()=>{this._cleanupRecordingStream(),this.isRecording=!1,this.mediaRecorder=null,this.ui.setRecording(!1)};try{o.start(250),this.isRecording=!0,this.ui.setRecording(!0),this.audio.playToolSelect(`record`)}catch{this._cleanupRecordingStream(),this.mediaRecorder=null,this.ui.openMessageDialog(`RECORDING`,`Could not start video recorder.`)}}_stopRecording(){if(!this.mediaRecorder)this.isRecording=!1,this.ui.setRecording(!1);else if(this.audio.playToolSelect(`recordStop`),this.mediaRecorder.state!==`inactive`)try{this.mediaRecorder.stop()}catch{this._cleanupRecordingStream(),this.isRecording=!1,this.mediaRecorder=null,this.ui.setRecording(!1)}}_cleanupRecordingStream(){this.recordAudioTap&&=(this.recordAudioTap.release(),null),this.recordStream&&=(this.recordStream.getTracks().forEach(e=>e.stop()),null),this.recordChunks=[]}_handleSoundToggle(){this.audio.unlock();let e=!this.audio.isEnabled();this.audio.setEnabled(e),this.ui.setSoundEnabled(e),e&&this.audio.playToolSelect(`sound`)}_handleDayNightToggle(){this.audio.unlock(),this.isNight=!this.isNight,this.nightTarget=+!!this.isNight,this.ui.setNight(this.isNight),this.audio.playToolSelect(`daynight`)}_handleReset(){this.audio.unlock(),this.canUndoReset||(this.sculptures.finishAllAnimations(),this.snowEngine.snapshotHeightmap(),this.sculptures.stashAll(),this.snowEngine.clearSnow(),this.canUndoReset=!0,this.ui.showUndo(!0)),this.audio.playResetSnow()}_openSnowWriteDialog(e=null,t=null){this.audio.unlock();let n=typeof e==`number`?e:0,r=typeof t==`number`?t:-17;this.toolCursor.setState({visible:!1,isPressed:!1}),this.ui.openWriteDialog({defaultText:this.writePrefs.text,defaultFont:this.writePrefs.fontId,defaultAngle:this.writePrefs.angleDeg,defaultSize:this.writePrefs.sizeScale,onConfirm:({text:e,fontId:t,angleDeg:a,sizeScale:o})=>{this.writePrefs={text:e,fontId:t,angleDeg:a,sizeScale:o},this.audio.unlock(),this._discardUndo(),to(this.snowEngine,{text:e,fontId:t,angleDeg:a,sizeScale:o,centerX:n,centerZ:r}).then(e=>{if(e){let e=i.clamp((-r-10)/18,0,1);this.audio.playSnowThump(`pigeonStamp`,e)}})}})}_handleUndo(){this.audio.unlock(),this.canUndoReset&&(this.snowEngine.restoreHeightmap(),this.sculptures.restoreStash(),this.canUndoReset=!1,this.ui.showUndo(!1),this.audio.playToolSelect(`undo`))}_handleZoomChange(e){this.zoomTarget=i.clamp(e,V.min,V.max)}setZoom(e){let t=i.clamp(e,V.min,V.max);this.zoomTarget=t,this.zoomCurrent=t,this.snowEngine.setZoom(t),this.backdrop.setZoom(t,this.snowEngine.getHorizonEnd()),this.toolCursor.setZoom(t),this.ui.setZoom(t)}_scheduleResizeSync(){if(this._onResize){this._onResize();for(let e of[100,280]){let t=setTimeout(()=>{this._onResize&&this._onResize()},e);this._resizeSyncTimers.push(t)}}}_bindEvents(){let e=this.renderer.domElement;this._onResize=()=>{let e=window.innerWidth,t=window.innerHeight,n=Math.min(window.devicePixelRatio||1,2);e<=0||t<=0||(this.width=e,this.height=t,this.pixelRatio=n,this.renderer.setPixelRatio(this.pixelRatio),this.renderer.setSize(this.width,this.height),this.snowEngine.resize(this.width,this.height,this.pixelRatio),this.toolCursor.resize(this.width,this.height),this.cat.handleResize())},this._onOrientationChange=()=>{this._scheduleResizeSync()},this._onWheel=e=>{if(this.ui.isDialogOpen()||Math.abs(e.deltaY)<.5)return;e.preventDefault();let t=Math.exp(-e.deltaY*.0012),n=i.clamp(this.zoomTarget*t,V.min,V.max);this.zoomTarget=n,this.ui.setZoom(n)},this._onFirstGesture=()=>{this.audio.unlock(),window.removeEventListener(`pointerdown`,this._onFirstGesture,!0),window.removeEventListener(`keydown`,this._onFirstGesture,!0)},this._onPointerDown=t=>{if(this.ui.isDialogOpen()||t.pointerType===`mouse`&&t.button!==0||this.catPointerId!==null||this.activePointerId!==null&&this.activePointerId!==t.pointerId)return;if(this.cat.hitTest(t.clientX,t.clientY,this.width,this.height)){if(t.preventDefault(),this.audio.unlock(),this._clearCatHoldTimer(),this.catPointerId=t.pointerId,this.catPressStart={x:t.clientX,y:t.clientY},this.catIsDragging=!1,typeof e.setPointerCapture==`function`)try{e.setPointerCapture(t.pointerId)}catch{}this.toolCursor.setState({visible:!1,isPressed:!1}),e.style.cursor=`grabbing`;let n=t.clientX,r=t.clientY,i=t.pointerId;this.catHoldTimer=setTimeout(()=>{this.catHoldTimer=null,this.catPointerId===i&&!this.catIsDragging&&(this.catIsDragging=!0,this.cat.startScruffDrag(n,r,this.width,this.height),this.audio.playCatPickup())},210);return}if(t.preventDefault(),this._clearLongPressTimer(),this.audio.unlock(),this.activePointerId=t.pointerId,this.isDrawing=!0,this.lastMoveTime=performance.now(),typeof e.setPointerCapture==`function`)try{e.setPointerCapture(t.pointerId)}catch{}let n=this.snowEngine.screenToSnow(t.clientX,t.clientY,this.width,this.height),r=n?n.depthFactor:.85;this.toolCursor.setState({x:t.clientX,y:t.clientY,visible:!0,isPressed:!0,depthFactor:r});let i=this.activeTool;if(!n||!n.inSnow)this.lastSnowPoint=null,this.pawStartClient=null,this.pawStartSnow=null,this.pawIsDragging=!1;else if(i.mode===`stroke`)this._discardUndo(),this.snowEngine.queueStamp(n.x,n.z,i.worldRadius,i.pressure,i.shaderToolId,i.blendMode),this.lastSnowPoint={x:n.x,z:n.z},this.audio.onStrokeStart(i.id,n);else if(i.mode===`paw`){this._discardUndo(),this.snowEngine.queueStamp(n.x,n.z,i.worldRadius,i.pressure,i.tapToolId,U.SCREEN),this.toolCursor.triggerTapAnimation(),this.audio.onStrokeStart(i.id,n),this.pawStartClient={x:t.clientX,y:t.clientY},this.pawStartSnow={x:n.x,z:n.z},this.pawIsDragging=!1,this.lastSnowPoint={x:n.x,z:n.z};let e=n.x,r=n.z,a=i;this.longPressTimer=setTimeout(()=>{this.longPressTimer=null,this.isDrawing&&!this.pawIsDragging&&this.activeTool===a&&this.snowEngine.queueStamp(e,r,a.worldRadius,a.longPressPressure,a.tapToolId,U.SCREEN)},ss)}else if(i.mode===`stamp`){this._discardUndo();let e=n.x,r=n.z,a={x:n.x,z:n.z,depthFactor:n.depthFactor},o=i.worldRadius,s=i.pressure,c=i.shaderToolId,l=i.id;this.toolCursor.suppressBriefly(.84,t.clientX,t.clientY),this.sculptures.placePigeonStamp(e,r,()=>{this.snowEngine.queueStamp(e,r,o,s,c,U.SCREEN),this.audio.onStrokeStart(l,a)}),this.lastSnowPoint=null}else i.mode===`sculpture`?this.lastSnowPoint={x:n.x,z:n.z}:i.mode===`treat`?(this.fishManager.canThrow()&&this.fishManager.throwFish(n.x,n.z,e=>{this.audio.playSnowThump(`catPaw`,e)})&&(this.audio.playFishThrow(),this.toolCursor.triggerTapAnimation()),this.lastSnowPoint=null):i.mode===`write`&&(this.isDrawing=!1,this.activePointerId=null,this.lastSnowPoint=null,this._openSnowWriteDialog(n.x,n.z))},this._onPointerMove=t=>{if(this.catPointerId!==null){if(t.pointerId!==this.catPointerId)return;t.preventDefault(),!this.catIsDragging&&this.catPressStart&&Math.hypot(t.clientX-this.catPressStart.x,t.clientY-this.catPressStart.y)>=10&&(this._clearCatHoldTimer(),this.catIsDragging=!0,this.cat.startScruffDrag(t.clientX,t.clientY,this.width,this.height),this.audio.playCatPickup()),this.catIsDragging&&this.cat.updateScruffDrag(t.clientX,t.clientY,this.width,this.height);return}if(this.activePointerId!==null&&t.pointerId!==this.activePointerId)return;if(!this.isDrawing&&t.pointerType===`mouse`&&!this.ui.isDialogOpen()){let n=this.cat.hitTest(t.clientX,t.clientY,this.width,this.height);if(e.style.cursor=n?`grab`:`default`,n){this.toolCursor.setState({visible:!1,isPressed:!1});return}}let n=this.activeTool,r=this.isDrawing&&(n.mode===`stroke`||n.mode===`paw`)&&typeof t.getCoalescedEvents==`function`?t.getCoalescedEvents():[t],i=r&&r.length>0?r:[t],a=performance.now(),o=Math.max((a-this.lastMoveTime)*.001,.001),s=null,c=t.clientX,l=t.clientY,u=0;for(let e=0;e<i.length;e++){let t=i[e];c=t.clientX,l=t.clientY;let r=this.snowEngine.screenToSnow(t.clientX,t.clientY,this.width,this.height);s=r,this.isDrawing&&(n.mode===`stroke`?r&&r.inSnow?(this._discardUndo(),this.lastSnowPoint?(u+=Math.hypot(r.x-this.lastSnowPoint.x,r.z-this.lastSnowPoint.z),this.snowEngine.queueStrokeSegment(this.lastSnowPoint.x,this.lastSnowPoint.z,r.x,r.z,n.worldRadius,n.pressure,n.shaderToolId,n.blendMode,n.stepRatio)):this.snowEngine.queueStamp(r.x,r.z,n.worldRadius,n.pressure,n.shaderToolId,n.blendMode),this.lastSnowPoint={x:r.x,z:r.z}):this.lastSnowPoint=null:n.mode===`paw`?!this.pawIsDragging&&this.pawStartClient?Math.hypot(t.clientX-this.pawStartClient.x,t.clientY-this.pawStartClient.y)>=os&&(this._clearLongPressTimer(),this.pawIsDragging=!0,this.pawStartSnow&&r&&r.inSnow&&(this._discardUndo(),this.snowEngine.queueStrokeSegment(this.pawStartSnow.x,this.pawStartSnow.z,r.x,r.z,n.dragRadius,n.pressure,n.dragToolId,U.MAX,n.stepRatio),this.lastSnowPoint={x:r.x,z:r.z})):this.pawIsDragging&&(r&&r.inSnow?(this._discardUndo(),this.lastSnowPoint?(u+=Math.hypot(r.x-this.lastSnowPoint.x,r.z-this.lastSnowPoint.z),this.snowEngine.queueStrokeSegment(this.lastSnowPoint.x,this.lastSnowPoint.z,r.x,r.z,n.dragRadius,n.pressure,n.dragToolId,U.MAX,n.stepRatio)):this.snowEngine.queueStamp(r.x,r.z,n.dragRadius,n.pressure,n.dragToolId,U.MAX),this.lastSnowPoint={x:r.x,z:r.z}):this.lastSnowPoint=null):n.mode===`sculpture`&&(this.lastSnowPoint=r&&r.inSnow?{x:r.x,z:r.z}:null))}this.isDrawing&&u>0&&s&&this.audio.onStrokeMove(n.id,u/o,s.depthFactor),this.lastMoveTime=a,this.toolCursor.setState({x:c,y:l,visible:!0,isPressed:this.isDrawing,depthFactor:s?s.depthFactor:.85})},this._onPointerUp=t=>{if(this.catPointerId!==null){if(t.pointerId!==this.catPointerId)return;if(this._clearCatHoldTimer(),typeof e.hasPointerCapture==`function`&&e.hasPointerCapture(t.pointerId))try{e.releasePointerCapture(t.pointerId)}catch{}this.catIsDragging?this.cat.endScruffDrag(e=>{this.audio.playSnowThump(`catPaw`,e)}):(this.cat.triggerPet(),this.audio.playCatPurr()),this.catPointerId=null,this.catPressStart=null,this.catIsDragging=!1,e.style.cursor=`default`;return}if(this.activePointerId!==null&&t.pointerId!==this.activePointerId)return;if(this._clearLongPressTimer(),typeof e.hasPointerCapture==`function`&&e.hasPointerCapture(t.pointerId))try{e.releasePointerCapture(t.pointerId)}catch{}let n=this.activeTool;if(this.isDrawing&&n.mode===`sculpture`){let e=this.snowEngine.screenToSnow(t.clientX,t.clientY,this.width,this.height);if(e&&e.inSnow){this._discardUndo();let t=e.x,r=e.z,i=n.baseImprintRadius,a=n.id;this.sculptures.placeSculpture(n.sculptureType,t,r,()=>{this.snowEngine.queueStamp(t,r,i,.92,H.SCULPTURE_BASE,U.SCREEN),this.audio.onStrokeStart(a,e)}),this.toolCursor.triggerTapAnimation()}}this.isDrawing=!1,this.activePointerId=null,this.lastSnowPoint=null,this.pawStartClient=null,this.pawStartSnow=null,this.pawIsDragging=!1,this.audio.onStrokeEnd(n.id);let r=t.pointerType===`mouse`;this.toolCursor.setState({x:t.clientX,y:t.clientY,visible:r,isPressed:!1})},this._onPointerLeave=t=>{this.isDrawing||this.catPointerId!==null||t.pointerType===`mouse`&&(e.style.cursor=`default`,this.toolCursor.setState({visible:!1,isPressed:!1}))},this._onContextMenu=e=>{e.preventDefault()},this._onTouchMove=e=>{e.preventDefault()},window.addEventListener(`pointerdown`,this._onFirstGesture,!0),window.addEventListener(`keydown`,this._onFirstGesture,!0),window.addEventListener(`resize`,this._onResize),window.addEventListener(`orientationchange`,this._onOrientationChange),window.screen&&window.screen.orientation&&typeof window.screen.orientation.addEventListener==`function`&&window.screen.orientation.addEventListener(`change`,this._onOrientationChange),window.visualViewport&&typeof window.visualViewport.addEventListener==`function`&&window.visualViewport.addEventListener(`resize`,this._onResize),e.addEventListener(`pointerdown`,this._onPointerDown,{passive:!1}),e.addEventListener(`pointermove`,this._onPointerMove,{passive:!1}),e.addEventListener(`pointerup`,this._onPointerUp),e.addEventListener(`pointercancel`,this._onPointerUp),e.addEventListener(`pointerleave`,this._onPointerLeave),e.addEventListener(`contextmenu`,this._onContextMenu),e.addEventListener(`touchmove`,this._onTouchMove,{passive:!1}),e.addEventListener(`wheel`,this._onWheel,{passive:!1})}_startLoop(){let e=performance.now(),t=n=>{this.rafId=requestAnimationFrame(t);let r=Math.min((n-e)*.001,.05);e=n;let i=this.clock.getElapsedTime();if(Math.abs(this.zoomCurrent-this.zoomTarget)>5e-4){let e=1-Math.exp(-22*r);this.zoomCurrent+=(this.zoomTarget-this.zoomCurrent)*e,Math.abs(this.zoomCurrent-this.zoomTarget)<=5e-4&&(this.zoomCurrent=this.zoomTarget),this.snowEngine.setZoom(this.zoomCurrent),this.backdrop.setZoom(this.zoomCurrent,this.snowEngine.getHorizonEnd()),this.toolCursor.setZoom(this.zoomCurrent)}if(Math.abs(this.nightProgress-this.nightTarget)>5e-4){let e=r/.28;this.nightProgress=this.nightTarget>this.nightProgress?Math.min(1,this.nightProgress+e):Math.max(0,this.nightProgress-e);let t=this.nightProgress*this.nightProgress*(3-2*this.nightProgress);this.snowEngine.setNight(t),this.backdrop.setNight(t),this.sculptures.setNight(t),this.cat.setNight(t),this.fishManager.setNight(t),this.toolCursor.setNight(t)}this.backdrop.update(i),this.sculptures.update(r),this.fishManager.update(r,this.sculptures.sculptures,this.cat.root.position),this.cat.update(r,this.fishManager,{onBite:()=>this.audio.playCatEatBite(),onMealFinished:()=>this.audio.playCatHappyMeow()}),this.snowEngine.update(i),this.toolCursor.update(r),this.snowEngine.render(),this.toolCursor.render()};this.rafId=requestAnimationFrame(t)}dispose(){this._clearLongPressTimer(),this._clearCatHoldTimer();for(let e of this._resizeSyncTimers)clearTimeout(e);this._resizeSyncTimers.length=0,this.isRecording&&this._stopRecording(),this._cleanupRecordingStream(),this.rafId!==null&&cancelAnimationFrame(this.rafId);let e=this.renderer.domElement;window.removeEventListener(`pointerdown`,this._onFirstGesture,!0),window.removeEventListener(`keydown`,this._onFirstGesture,!0),window.removeEventListener(`resize`,this._onResize),window.removeEventListener(`orientationchange`,this._onOrientationChange),window.screen&&window.screen.orientation&&typeof window.screen.orientation.removeEventListener==`function`&&window.screen.orientation.removeEventListener(`change`,this._onOrientationChange),window.visualViewport&&typeof window.visualViewport.removeEventListener==`function`&&window.visualViewport.removeEventListener(`resize`,this._onResize),e.removeEventListener(`pointerdown`,this._onPointerDown),e.removeEventListener(`pointermove`,this._onPointerMove),e.removeEventListener(`pointerup`,this._onPointerUp),e.removeEventListener(`pointercancel`,this._onPointerUp),e.removeEventListener(`pointerleave`,this._onPointerLeave),e.removeEventListener(`contextmenu`,this._onContextMenu),e.removeEventListener(`touchmove`,this._onTouchMove),e.removeEventListener(`wheel`,this._onWheel),this.ui.dispose(),this.audio.dispose(),this.fishManager.dispose(),this.cat.dispose(),this.sculptures.dispose(),this.backdrop.dispose(),this.toolCursor.dispose(),this.snowEngine.dispose(),this.renderer.dispose()}},ls=document.getElementById(`app`);ls&&(window.__snowfieldApp=new cs(ls));