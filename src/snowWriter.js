import * as THREE from 'three';
import { SNOW_BOUNDS } from './snowEngine.js';

// ============================================================================
// Snowfield Direct Snow-Carving Text Generator (3 Fonts + SDF Relief Stamp)
// ============================================================================

export const SNOW_FONTS = [
  {
    id: 'handwriting',
    label: '手写体',
    cssFamily:
      "'Long Cang', 'Caveat', 'Klee One', 'Kaiti SC', 'STKaiti', 'Segoe Print', 'Bradley Hand', cursive",
    weight: '400',
    handSlant: -0.06,
    strokeBoostPx: 2.6, // Keeps delicate brush/pen strokes full & crisp in snow
  },
  {
    id: 'kaiti',
    label: '正楷',
    cssFamily:
      "'Kaiti SC', 'STKaiti', 'KaiTi', 'BiauKai', 'LXGW WenKai TC', 'Klee One', 'Noto Serif CJK SC', serif",
    weight: '500',
    handSlant: 0.0,
    strokeBoostPx: 1.8,
  },
  {
    id: 'yahei',
    label: '微软雅黑',
    cssFamily:
      "'Microsoft YaHei', 'PingFang SC', 'Hiragino Sans GB', 'Noto Sans CJK SC', 'Noto Sans SC', sans-serif",
    weight: '600',
    handSlant: 0.0,
    strokeBoostPx: 0.6,
  },
];

export function getSnowFont(fontId) {
  return SNOW_FONTS.find((f) => f.id === fontId) || SNOW_FONTS[0];
}

/**
 * Triggers non-blocking font preloading so canvas rendering uses the chosen
 * webfont (e.g. Long Cang / Caveat / LXGW WenKai TC) whenever available.
 */
export async function ensureSnowFontLoaded(fontId, sampleText = '冬日雪原Snow') {
  const font = getSnowFont(fontId);
  if (typeof document === 'undefined' || !document.fonts || typeof document.fonts.load !== 'function') {
    return;
  }
  try {
    await Promise.race([
      document.fonts.load(`${font.weight} 72px ${font.cssFamily}`, sampleText),
      new Promise((resolve) => setTimeout(resolve, 800)),
    ]);
  } catch {
    // Gracefully fall back to system fonts if offline
  }
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Computes a fast 2-pass 3-4 Chamfer Euclidean distance approximation (in pixels)
 * from every pixel where `targetMask[i] === 0` to the nearest pixel where `targetMask[i] === 1`.
 */
function computeChamferDistance(mask, w, h, targetValue) {
  const INF = 60000;
  const dist = new Uint16Array(w * h);

  for (let i = 0; i < w * h; i++) {
    dist[i] = mask[i] === targetValue ? 0 : INF;
  }

  // Forward pass (top-left -> bottom-right)
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const idx = row + x;
      let d = dist[idx];
      if (d === 0) continue;

      if (x > 0) {
        const c = dist[idx - 1] + 3;
        if (c < d) d = c;
      }
      if (y > 0) {
        const c = dist[idx - w] + 3;
        if (c < d) d = c;
        if (x > 0) {
          const c2 = dist[idx - w - 1] + 4;
          if (c2 < d) d = c2;
        }
        if (x < w - 1) {
          const c3 = dist[idx - w + 1] + 4;
          if (c3 < d) d = c3;
        }
      }
      dist[idx] = d;
    }
  }

  // Backward pass (bottom-right -> top-left)
  for (let y = h - 1; y >= 0; y--) {
    const row = y * w;
    for (let x = w - 1; x >= 0; x--) {
      const idx = row + x;
      let d = dist[idx];
      if (d === 0) continue;

      if (x < w - 1) {
        const c = dist[idx + 1] + 3;
        if (c < d) d = c;
      }
      if (y < h - 1) {
        const c = dist[idx + w] + 3;
        if (c < d) d = c;
        if (x < w - 1) {
          const c2 = dist[idx + w + 1] + 4;
          if (c2 < d) d = c2;
        }
        if (x > 0) {
          const c3 = dist[idx + w - 1] + 4;
          if (c3 < d) d = c3;
        }
      }
      dist[idx] = d;
    }
  }

  return dist;
}

/**
 * Renders user text in the selected font into a smooth RGBA snow-relief DataTexture
 * (R = carved trough depth, G = raised snow rim, B = outer snow crumb halo) and
 * stamps it directly into SnowEngine's GPU heightmap FBO.
 */
export async function carveSnowText(
  snowEngine,
  {
    text,
    fontId = 'handwriting',
    sizeScale = 1.0,
    angleDeg = 0,
    centerX = 0,
    centerZ = -17.0,
  }
) {
  const cleaned = String(text || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .trim();
  if (!cleaned || !snowEngine) return false;

  const lines = cleaned
    .split('\n')
    .map((l) => l.trimEnd())
    .filter((l) => l.trim().length > 0)
    .slice(0, 4);
  if (lines.length === 0) return false;

  const font = getSnowFont(fontId);
  await ensureSnowFontLoaded(fontId, cleaned);

  // 1. Measure text layout at crisp high resolution
  const fontPx = 96;
  const lineH = Math.round(fontPx * 1.24);
  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d');
  if (!mctx) return false;

  const fontSpec = `${font.weight} ${fontPx}px ${font.cssFamily}`;
  mctx.font = fontSpec;

  let maxLineW = 0;
  for (const line of lines) {
    maxLineW = Math.max(maxLineW, mctx.measureText(line).width);
  }

  const pad = 28;
  const rawW = Math.ceil(maxLineW + pad * 2 + Math.abs(font.handSlant) * fontPx * lines.length);
  const rawH = Math.ceil(lines.length * lineH + pad * 2);

  // Cap raster resolution for ultra-fast (<5ms) SDF computation even on long multi-line text
  const maxTexW = 896;
  const maxTexH = 448;
  const rasterScale = Math.min(1.0, maxTexW / Math.max(1, rawW), maxTexH / Math.max(1, rawH));

  const cw = Math.max(32, Math.ceil(rawW * rasterScale));
  const ch = Math.max(32, Math.ceil(rawH * rasterScale));

  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return false;

  ctx.clearRect(0, 0, cw, ch);
  ctx.save();
  ctx.translate(cw * 0.5, ch * 0.5);
  ctx.scale(rasterScale, rasterScale);
  if (font.handSlant) {
    ctx.transform(1, 0, font.handSlant, 1, 0, 0);
  }
  ctx.font = fontSpec;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#ffffff';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  for (let i = 0; i < lines.length; i++) {
    const y = (i - (lines.length - 1) * 0.5) * lineH;
    if (font.strokeBoostPx > 0) {
      ctx.lineWidth = font.strokeBoostPx;
      ctx.strokeText(lines[i], 0, y);
    }
    ctx.fillText(lines[i], 0, y);
  }
  ctx.restore();

  // 2. Find tight ink bounding box so the SDF buffer & world quad are compact and crisp
  const imgData = ctx.getImageData(0, 0, cw, ch).data;
  let minX = cw;
  let minY = ch;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < ch; y++) {
    const row = y * cw;
    for (let x = 0; x < cw; x++) {
      if (imgData[(row + x) * 4 + 3] >= 28) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) return false;

  const cropPad = Math.max(10, Math.round(12 * rasterScale));
  const x0 = Math.max(0, minX - cropPad);
  const y0 = Math.max(0, minY - cropPad);
  const x1 = Math.min(cw - 1, maxX + cropPad);
  const y1 = Math.min(ch - 1, maxY + cropPad);
  const bw = x1 - x0 + 1;
  const bh = y1 - y0 + 1;

  // Build binary mask & preserve anti-aliased alpha for silky-smooth glyph edges
  const totalPx = bw * bh;
  const bin = new Uint8Array(totalPx);
  const alphaNorm = new Float32Array(totalPx);

  for (let y = 0; y < bh; y++) {
    const srcRow = (y0 + y) * cw;
    const dstRow = y * bw;
    for (let x = 0; x < bw; x++) {
      const a = imgData[(srcRow + x0 + x) * 4 + 3] / 255;
      alphaNorm[dstRow + x] = a;
      bin[dstRow + x] = a >= 0.42 ? 1 : 0;
    }
  }

  // 3. Dual Chamfer distance transforms -> smooth concave snow depth + raised snow rim
  const inChamfer = computeChamferDistance(bin, bw, bh, 0);  // distance inside stroke from boundary
  const outChamfer = computeChamferDistance(bin, bw, bh, 1); // distance outside stroke from boundary

  const bevelPx = Math.max(1.8, 3.3 * rasterScale);
  const rimPeakPx = Math.max(1.2, 2.2 * rasterScale);
  const rimEndPx = Math.max(3.6, 6.6 * rasterScale);
  const crumbEndPx = Math.max(4.4, 7.8 * rasterScale);

  const rgba = new Uint8Array(totalPx * 4);
  for (let i = 0; i < totalPx; i++) {
    const a = alphaNorm[i];
    const inDist = inChamfer[i] / 3.0;
    const outDist = outChamfer[i] / 3.0;

    let depth = 0;
    let rim = 0;
    let crumbZone = 0;

    if (bin[i]) {
      // Smooth concave snow trough wall ramping quickly into a bright carved groove bottom
      const wallCurve = smoothstep(0.0, bevelPx, inDist + a * 0.45);
      depth = (0.34 + 0.60 * wallCurve) * Math.min(1, a * 1.35);
    } else {
      // Soft anti-aliased edge entry + displaced raised snow crest hugging every stroke
      if (a > 0.04) {
        depth = a * 0.28;
      }
      if (outDist > 0.0 && outDist < rimEndPx) {
        rim =
          smoothstep(0.25, rimPeakPx, outDist) *
          (1.0 - smoothstep(rimPeakPx, rimEndPx, outDist)) *
          0.70;
      }
      if (outDist > 0.6 && outDist < crumbEndPx) {
        crumbZone =
          smoothstep(0.6, rimPeakPx * 1.15, outDist) *
          (1.0 - smoothstep(rimPeakPx * 1.3, crumbEndPx, outDist));
      }
    }

    const idx = i * 4;
    rgba[idx + 0] = Math.min(255, Math.round(depth * 255));
    rgba[idx + 1] = Math.min(255, Math.round(rim * 255));
    rgba[idx + 2] = Math.min(255, Math.round(crumbZone * 255));
    rgba[idx + 3] = 255;
  }

  // 4. Compute exact world dimensions & clamp safely inside SNOW_BOUNDS
  const baseCharWorld = 1.62 * THREE.MathUtils.clamp(sizeScale, 0.45, 2.0);
  let pxToWorld = baseCharWorld / (fontPx * rasterScale);

  let worldWidth = bw * pxToWorld;
  let worldHeight = bh * pxToWorld;

  const maxAllowedW = SNOW_BOUNDS.width * 0.84;
  const maxAllowedH = SNOW_BOUNDS.depth * 0.74;
  const fitFactor = Math.min(1.0, maxAllowedW / Math.max(0.1, worldWidth), maxAllowedH / Math.max(0.1, worldHeight));
  worldWidth *= fitFactor;
  worldHeight *= fitFactor;

  const angleRad = THREE.MathUtils.degToRad(angleDeg);
  const cosA = Math.cos(angleRad);
  const sinA = Math.sin(angleRad);

  const halfW = worldWidth * 0.5;
  const halfH = worldHeight * 0.5;
  const rotHalfX = Math.abs(halfW * cosA) + Math.abs(halfH * sinA);
  const rotHalfZ = Math.abs(halfW * sinA) + Math.abs(halfH * cosA);

  const safeCenterX = THREE.MathUtils.clamp(
    centerX,
    SNOW_BOUNDS.xMin + rotHalfX + 0.6,
    SNOW_BOUNDS.xMax - rotHalfX - 0.6
  );
  const safeCenterZ = THREE.MathUtils.clamp(
    centerZ,
    SNOW_BOUNDS.zMin + rotHalfZ + 1.2,
    SNOW_BOUNDS.zMax - rotHalfZ - 0.5
  );

  // 5. Upload RGBA relief DataTexture, stamp once into GPU snow heightmap FBO, and dispose
  const tex = new THREE.DataTexture(rgba, bw, bh, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.flipY = false;
  tex.needsUpdate = true;

  snowEngine.stampTextField({
    texture: tex,
    centerX: safeCenterX,
    centerZ: safeCenterZ,
    worldWidth,
    worldHeight,
    angleRad,
  });

  tex.dispose();
  return true;
}
