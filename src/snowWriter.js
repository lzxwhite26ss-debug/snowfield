import * as THREE from 'three';
import { createLowPolyTwig } from './models3D.js';
import { STAMP_TOOLS, STAMP_BLEND, SNOW_BOUNDS } from './snowEngine.js';

// ============================================================================
// Snowfield Stroke-by-Stroke Snow Writer (Glyph Skeletonizer + 3D Twig Rig)
// ============================================================================

export const SNOW_FONTS = [
  {
    id: 'handwriting',
    label: '手写体',
    cssFamily:
      "'Long Cang', 'Caveat', 'Klee One', 'Kaiti SC', 'STKaiti', 'Segoe Print', 'Bradley Hand', cursive",
    primaryWebFont: 'Long Cang',
    weight: '400',
    strokeScale: 0.94,
    handSlant: -0.07,
    fillBoldPx: 1.9,
  },
  {
    id: 'kaiti',
    label: '正楷',
    cssFamily:
      "'Kaiti SC', 'STKaiti', 'KaiTi', 'BiauKai', 'LXGW WenKai TC', 'Klee One', 'Noto Serif CJK SC', serif",
    primaryWebFont: 'LXGW WenKai TC',
    weight: '500',
    strokeScale: 1.0,
    handSlant: 0.0,
    fillBoldPx: 1.5,
  },
  {
    id: 'yahei',
    label: '微软雅黑',
    cssFamily:
      "'Microsoft YaHei', 'PingFang SC', 'Hiragino Sans GB', 'Noto Sans CJK SC', 'Noto Sans SC', sans-serif",
    primaryWebFont: 'Microsoft YaHei',
    weight: '600',
    strokeScale: 1.05,
    handSlant: 0.0,
    fillBoldPx: 1.0,
  },
];

export function getSnowFont(fontId) {
  return SNOW_FONTS.find((f) => f.id === fontId) || SNOW_FONTS[0];
}

/**
 * Triggers non-blocking font preloading when the writing dialog opens so the
 * offscreen canvas uses the loaded webfont whenever available.
 */
export async function ensureSnowFontLoaded(fontId) {
  const font = getSnowFont(fontId);
  if (typeof document === 'undefined' || !document.fonts || typeof document.fonts.load !== 'function') {
    return;
  }
  try {
    await Promise.race([
      document.fonts.load(`${font.weight} 48px ${font.cssFamily}`, '雪冬你好Aa'),
      new Promise((resolve) => setTimeout(resolve, 650)),
    ]);
  } catch {
    // Gracefully fall back to system fonts if offline
  }
}

// 8-neighbor clockwise offsets starting at North (P2..P9 for Zhang-Suen thinning)
const NB8_DX = [0, 1, 1, 1, 0, -1, -1, -1];
const NB8_DY = [-1, -1, 0, 1, 1, 1, 0, -1];

/**
 * Computes a fast 2-pass Chamfer distance map on a binary glyph grid so we can
 * preserve calligraphic stroke weight variation along skeleton points.
 */
function computeDistanceField(bin, w, h) {
  const dist = new Uint16Array(w * h);
  const INF = 999;

  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const idx = row + x;
      if (!bin[idx]) {
        dist[idx] = 0;
        continue;
      }
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) {
        dist[idx] = 1;
        continue;
      }
      const d = Math.min(dist[idx - 1], dist[idx - w]) + 1;
      dist[idx] = d < INF ? d : INF;
    }
  }

  for (let y = h - 2; y >= 1; y--) {
    const row = y * w;
    for (let x = w - 2; x >= 1; x--) {
      const idx = row + x;
      if (!bin[idx]) continue;
      const d = Math.min(dist[idx + 1], dist[idx + w]) + 1;
      if (d < dist[idx]) dist[idx] = d;
    }
  }

  return dist;
}

/**
 * Zhang-Suen morphological thinning: reduces any rasterized glyph into a clean,
 * 1-pixel-wide topological skeleton preserving curves, hooks, and crossings.
 */
function zhangSuenThin(bin, w, h) {
  const grid = new Uint8Array(bin);
  const toRemove = new Uint8Array(w * h);

  let changed = true;
  let iter = 0;
  const maxIter = 24;

  while (changed && iter < maxIter) {
    changed = false;
    iter++;

    for (let sub = 0; sub < 2; sub++) {
      let removeCount = 0;

      for (let y = 1; y < h - 1; y++) {
        const row = y * w;
        for (let x = 1; x < w - 1; x++) {
          const idx = row + x;
          if (!grid[idx]) continue;

          const p2 = grid[idx - w];
          const p3 = grid[idx - w + 1];
          const p4 = grid[idx + 1];
          const p5 = grid[idx + w + 1];
          const p6 = grid[idx + w];
          const p7 = grid[idx + w - 1];
          const p8 = grid[idx - 1];
          const p9 = grid[idx - w - 1];

          const neighbors = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;
          if (neighbors < 2 || neighbors > 6) continue;

          // Count 0->1 transitions in circular sequence P2..P9..P2
          const transitions =
            (p2 === 0 && p3 === 1 ? 1 : 0) +
            (p3 === 0 && p4 === 1 ? 1 : 0) +
            (p4 === 0 && p5 === 1 ? 1 : 0) +
            (p5 === 0 && p6 === 1 ? 1 : 0) +
            (p6 === 0 && p7 === 1 ? 1 : 0) +
            (p7 === 0 && p8 === 1 ? 1 : 0) +
            (p8 === 0 && p9 === 1 ? 1 : 0) +
            (p9 === 0 && p2 === 1 ? 1 : 0);

          if (transitions !== 1) continue;

          if (sub === 0) {
            if (p2 * p4 * p6 !== 0) continue;
            if (p4 * p6 * p8 !== 0) continue;
          } else {
            if (p2 * p4 * p8 !== 0) continue;
            if (p2 * p6 * p8 !== 0) continue;
          }

          toRemove[idx] = 1;
          removeCount++;
        }
      }

      if (removeCount > 0) {
        changed = true;
        for (let i = 0; i < grid.length; i++) {
          if (toRemove[i]) {
            grid[i] = 0;
            toRemove[i] = 0;
          }
        }
      }
    }
  }

  return grid;
}

/**
 * Lightly prunes 1-2px serif spurs attached to junctions so strokes flow cleanly.
 */
function pruneShortSpurs(skel, w, h, passes = 2) {
  for (let p = 0; p < passes; p++) {
    const remove = [];
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        if (!skel[idx]) continue;

        let deg = 0;
        let onlyNb = -1;
        for (let k = 0; k < 8; k++) {
          const nIdx = (y + NB8_DY[k]) * w + (x + NB8_DX[k]);
          if (skel[nIdx]) {
            deg++;
            onlyNb = nIdx;
          }
        }

        if (deg === 1 && onlyNb >= 0) {
          // Only prune if its single neighbor is a junction (deg >= 3)
          const ny = Math.floor(onlyNb / w);
          const nx = onlyNb - ny * w;
          let nbDeg = 0;
          for (let k = 0; k < 8; k++) {
            const mIdx = (ny + NB8_DY[k]) * w + (nx + NB8_DX[k]);
            if (skel[mIdx]) nbDeg++;
          }
          if (nbDeg >= 3) {
            remove.push(idx);
          }
        }
      }
    }
    if (remove.length === 0) break;
    for (let i = 0; i < remove.length; i++) {
      skel[remove[i]] = 0;
    }
  }
}

/**
 * Decomposes a 1px glyph skeleton into smooth, naturally ordered handwriting strokes:
 * 1. Traces unbranched chains between endpoints and junctions (plus closed loops).
 * 2. Merges straight-through crossings at junctions (so '十' becomes 2 clean strokes instead of 4!).
 * 3. Orients each stroke top-left -> bottom-right and sorts in natural calligraphic order.
 */
function extractGlyphStrokes(skel, distField, w, h) {
  const getNeighbors = (idx) => {
    const y = Math.floor(idx / w);
    const x = idx - y * w;
    const out = [];
    for (let k = 0; k < 8; k++) {
      const nx = x + NB8_DX[k];
      const ny = y + NB8_DY[k];
      if (nx >= 0 && nx < w && ny >= 0 && ny < h) {
        const nIdx = ny * w + nx;
        if (skel[nIdx]) out.push(nIdx);
      }
    }
    return out;
  };

  // Precompute neighbor lists for active skeleton pixels
  const adj = new Map();
  for (let i = 0; i < skel.length; i++) {
    if (skel[i]) {
      adj.set(i, getNeighbors(i));
    }
  }

  const edgeKey = (a, b) => (a < b ? `${a}_${b}` : `${b}_${a}`);
  const visitedEdges = new Set();
  const visitedNodes = new Set();
  const rawChains = [];

  const isNode = (idx) => {
    const nbs = adj.get(idx);
    return !nbs || nbs.length !== 2;
  };

  // 1. Trace every chain starting from endpoints (deg=1) and junctions (deg>=3)
  for (const [startIdx, nbs] of adj.entries()) {
    if (nbs.length === 0) {
      // Isolated dot (punctuation / tiny stroke) -> short dab
      const y = Math.floor(startIdx / w);
      const x = startIdx - y * w;
      const d = Math.max(1, distField[startIdx]);
      rawChains.push([
        { x: x - 0.35, y: y - 0.25, d },
        { x: x + 0.45, y: y + 0.35, d },
      ]);
      visitedNodes.add(startIdx);
      continue;
    }

    if (nbs.length === 2) continue;

    for (const firstNext of nbs) {
      const ek = edgeKey(startIdx, firstNext);
      if (visitedEdges.has(ek)) continue;

      const chain = [startIdx];
      visitedEdges.add(ek);
      visitedNodes.add(startIdx);

      let prev = startIdx;
      let curr = firstNext;
      let guard = 0;

      while (guard < 800) {
        guard++;
        chain.push(curr);
        visitedNodes.add(curr);
        if (isNode(curr)) break;

        const currNbs = adj.get(curr);
        const next = currNbs[0] === prev ? currNbs[1] : currNbs[0];
        const nextEk = edgeKey(curr, next);
        if (visitedEdges.has(nextEk)) break;
        visitedEdges.add(nextEk);
        prev = curr;
        curr = next;
      }

      if (chain.length >= 2) {
        rawChains.push(
          chain.map((idx) => {
            const y = Math.floor(idx / w);
            const x = idx - y * w;
            return { x, y, d: Math.max(1, distField[idx]), idx };
          })
        );
      }
    }
  }

  // 2. Trace any closed loops (all pixels have deg === 2, e.g. 'O', '口', '0')
  const remaining = [];
  for (const idx of adj.keys()) {
    if (!visitedNodes.has(idx)) remaining.push(idx);
  }
  remaining.sort((a, b) => {
    const ay = Math.floor(a / w);
    const ax = a - ay * w;
    const by = Math.floor(b / w);
    const bx = b - by * w;
    return ay - by || ax - bx;
  });

  for (const startIdx of remaining) {
    if (visitedNodes.has(startIdx)) continue;
    const nbs = adj.get(startIdx);
    if (!nbs || nbs.length < 1) continue;

    const chain = [startIdx];
    visitedNodes.add(startIdx);
    let prev = startIdx;
    let curr = nbs[0];
    visitedEdges.add(edgeKey(prev, curr));
    let guard = 0;

    while (curr !== startIdx && guard < 800) {
      guard++;
      chain.push(curr);
      visitedNodes.add(curr);
      const currNbs = adj.get(curr);
      let next = -1;
      for (const cand of currNbs) {
        if (cand !== prev && !visitedEdges.has(edgeKey(curr, cand))) {
          next = cand;
          break;
        }
      }
      if (next === -1) break;
      visitedEdges.add(edgeKey(curr, next));
      prev = curr;
      curr = next;
    }
    chain.push(startIdx); // Close loop neatly

    if (chain.length >= 3) {
      rawChains.push(
        chain.map((idx) => {
          const y = Math.floor(idx / w);
          const x = idx - y * w;
          return { x, y, d: Math.max(1, distField[idx]), idx };
        })
      );
    }
  }

  // 3. Straight-through junction merging so crossing strokes stay continuous ('十', '木', '雪')
  const merged = mergeCollinearChains(rawChains);

  // 4. Smooth, orient top-left -> bottom-right, and sort in natural writing order
  const finalStrokes = [];
  for (const chain of merged) {
    if (chain.length < 2) continue;
    const smoothed = smoothStroke(chain);
    const oriented = orientStrokeNaturally(smoothed);
    finalStrokes.push(oriented);
  }

  finalStrokes.sort((a, b) => {
    const sa = a[0];
    const sb = b[0];
    const scoreA = sa.y * 1.25 + sa.x * 0.78;
    const scoreB = sb.y * 1.25 + sb.x * 0.78;
    return scoreA - scoreB;
  });

  return finalStrokes;
}

/**
 * Greedily merges pairs of chains that meet at the same junction (or within 2.2px)
 * with nearly collinear tangent directions (< 42 deg turn).
 */
function mergeCollinearChains(chains) {
  const list = chains.map((c) => c.slice());

  const getEndTangent = (pts, atStart) => {
    const n = pts.length;
    const span = Math.min(4, n - 1);
    if (atStart) {
      // Outward vector pointing AWAY from start into the chain
      const dx = pts[span].x - pts[0].x;
      const dy = pts[span].y - pts[0].y;
      const len = Math.hypot(dx, dy) || 1;
      return { x: dx / len, y: dy / len };
    }
    // Outward vector pointing AWAY from end back into the chain
    const dx = pts[n - 1 - span].x - pts[n - 1].x;
    const dy = pts[n - 1 - span].y - pts[n - 1].y;
    const len = Math.hypot(dx, dy) || 1;
    return { x: dx / len, y: dy / len };
  };

  let didMerge = true;
  let guard = 0;

  while (didMerge && guard < 120) {
    didMerge = false;
    guard++;

    let bestI = -1;
    let bestJ = -1;
    let bestRevI = false;
    let bestRevJ = false;
    let bestScore = -Infinity;

    for (let i = 0; i < list.length; i++) {
      const ci = list[i];
      if (ci.length < 2) continue;

      for (let j = i + 1; j < list.length; j++) {
        const cj = list[j];
        if (cj.length < 2) continue;

        const combos = [
          { pi: ci[ci.length - 1], pj: cj[0], ti: getEndTangent(ci, false), tj: getEndTangent(cj, true), revI: false, revJ: false },
          { pi: ci[ci.length - 1], pj: cj[cj.length - 1], ti: getEndTangent(ci, false), tj: getEndTangent(cj, false), revI: false, revJ: true },
          { pi: ci[0], pj: cj[0], ti: getEndTangent(ci, true), tj: getEndTangent(cj, true), revI: true, revJ: false },
          { pi: ci[0], pj: cj[cj.length - 1], ti: getEndTangent(ci, true), tj: getEndTangent(cj, false), revI: true, revJ: true },
        ];

        for (const c of combos) {
          const gap = Math.hypot(c.pi.x - c.pj.x, c.pi.y - c.pj.y);
          if (gap > 2.4) continue;

          // If both tangents point into their own chains, opposite directions (dot near -1) = straight-through!
          const straightness = -(c.ti.x * c.tj.x + c.ti.y * c.tj.y);
          if (straightness > 0.74) {
            const score = straightness - gap * 0.08;
            if (score > bestScore) {
              bestScore = score;
              bestI = i;
              bestJ = j;
              bestRevI = c.revI;
              bestRevJ = c.revJ;
            }
          }
        }
      }
    }

    if (bestI >= 0 && bestJ >= 0) {
      const a = bestRevI ? list[bestI].slice().reverse() : list[bestI];
      const b = bestRevJ ? list[bestJ].slice().reverse() : list[bestJ];
      const skipFirst =
        Math.hypot(a[a.length - 1].x - b[0].x, a[a.length - 1].y - b[0].y) < 0.8 ? 1 : 0;
      list[bestI] = a.concat(b.slice(skipFirst));
      list.splice(bestJ, 1);
      didMerge = true;
    }
  }

  return list;
}

function smoothStroke(pts) {
  if (pts.length <= 2) return pts;
  let cur = pts.map((p) => ({ x: p.x, y: p.y, d: p.d }));
  for (let pass = 0; pass < 2; pass++) {
    const next = [cur[0]];
    for (let i = 1; i < cur.length - 1; i++) {
      next.push({
        x: cur[i - 1].x * 0.24 + cur[i].x * 0.52 + cur[i + 1].x * 0.24,
        y: cur[i - 1].y * 0.24 + cur[i].y * 0.52 + cur[i + 1].y * 0.24,
        d: cur[i - 1].d * 0.25 + cur[i].d * 0.5 + cur[i + 1].d * 0.25,
      });
    }
    next.push(cur[cur.length - 1]);
    cur = next;
  }

  // Downsample dense 1px steps while keeping curves crisp
  const res = [cur[0]];
  let last = cur[0];
  for (let i = 1; i < cur.length - 1; i++) {
    if (Math.hypot(cur[i].x - last.x, cur[i].y - last.y) >= 1.55) {
      res.push(cur[i]);
      last = cur[i];
    }
  }
  res.push(cur[cur.length - 1]);
  return res;
}

function orientStrokeNaturally(pts) {
  const s = pts[0];
  const e = pts[pts.length - 1];
  const dx = e.x - s.x;
  const dy = e.y - s.y;

  // Closed loop: keep top-left starting orientation
  if (Math.hypot(dx, dy) < 2.2) return pts;

  // Mostly horizontal -> draw left to right; otherwise -> draw top to bottom
  if (Math.abs(dx) > Math.abs(dy) * 1.12) {
    return dx < 0 ? pts.slice().reverse() : pts;
  }
  return dy < 0 ? pts.slice().reverse() : pts;
}

/**
 * Converts arbitrary user text (Chinese, English, numbers, multi-line) into
 * ordered 3D world-space stroke polylines on the y = 0 snowfield plane.
 */
export function buildSnowTextStrokes({
  text,
  fontId = 'handwriting',
  sizeScale = 1.0,
  angleDeg = 0,
  centerX = 0,
  centerZ = -17.0,
}) {
  const cleaned = String(text || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .trim();
  if (!cleaned) return [];

  const font = getSnowFont(fontId);
  const rawLines = cleaned
    .split('\n')
    .map((l) => l.trimEnd())
    .filter((l) => l.trim().length > 0)
    .slice(0, 4);
  if (rawLines.length === 0) return [];

  const cellPx = 84;
  const fontPx = 58;
  const glyphCanvas = document.createElement('canvas');
  glyphCanvas.width = cellPx;
  glyphCanvas.height = cellPx;
  const ctx = glyphCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return [];

  const fontSpec = `${font.weight} ${fontPx}px ${font.cssFamily}`;
  ctx.font = fontSpec;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Measure each character and compute centered multi-line layout in glyph-pixel units
  const lineSpacingPx = fontPx * 1.24;
  const lineEntries = [];
  let maxLineWidthPx = 0;

  for (const line of rawLines) {
    const chars = Array.from(line).slice(0, 18);
    const items = [];
    let cursorX = 0;

    for (const ch of chars) {
      const isSpace = /\s/.test(ch);
      const measured = ctx.measureText(ch).width;
      const advance = isSpace
        ? fontPx * 0.42
        : Math.max(fontPx * 0.46, Math.min(fontPx * 1.18, measured * 1.04));
      items.push({
        ch,
        isSpace,
        centerX: cursorX + advance * 0.5,
      });
      cursorX += advance;
    }

    maxLineWidthPx = Math.max(maxLineWidthPx, cursorX);
    lineEntries.push({ items, width: cursorX });
  }

  const totalHeightPx =
    lineEntries.length === 1 ? fontPx : (lineEntries.length - 1) * lineSpacingPx + fontPx;

  // World-space conversion: at sizeScale = 1.0, each character is ~1.58 world units tall
  const baseCharWorld = 1.58 * THREE.MathUtils.clamp(sizeScale, 0.45, 2.0);
  let pxToWorld = baseCharWorld / fontPx;

  // Keep extremely long sentences gracefully inside the interactive FBO bounds
  const maxAllowedW = SNOW_BOUNDS.width * 0.82;
  const maxAllowedH = SNOW_BOUNDS.depth * 0.72;
  const estW = Math.max(1, maxLineWidthPx) * pxToWorld;
  const estH = Math.max(1, totalHeightPx) * pxToWorld;
  const fitFactor = Math.min(1.0, maxAllowedW / estW, maxAllowedH / estH);
  pxToWorld *= fitFactor;

  const angleRad = THREE.MathUtils.degToRad(angleDeg);
  const cosA = Math.cos(angleRad);
  const sinA = Math.sin(angleRad);

  const halfWorldW = (maxLineWidthPx * pxToWorld) * 0.5;
  const halfWorldH = (totalHeightPx * pxToWorld) * 0.5;
  const rotHalfX = Math.abs(halfWorldW * cosA) + Math.abs(halfWorldH * sinA);
  const rotHalfZ = Math.abs(halfWorldW * sinA) + Math.abs(halfWorldH * cosA);

  const safeCenterX = THREE.MathUtils.clamp(
    centerX,
    SNOW_BOUNDS.xMin + rotHalfX + 0.8,
    SNOW_BOUNDS.xMax - rotHalfX - 0.8
  );
  const safeCenterZ = THREE.MathUtils.clamp(
    centerZ,
    SNOW_BOUNDS.zMin + rotHalfZ + 1.4,
    SNOW_BOUNDS.zMax - rotHalfZ - 0.6
  );

  // Calibrated snow groove radius (crisp readable strokes even in dense kanji!)
  const baseRadius =
    0.072 * font.strokeScale * Math.pow(THREE.MathUtils.clamp(sizeScale * fitFactor, 0.45, 2.0), 0.68);

  const allStrokes = [];
  let charIndex = 0;

  for (let li = 0; li < lineEntries.length; li++) {
    const line = lineEntries[li];
    const lineOffsetY = (li - (lineEntries.length - 1) * 0.5) * lineSpacingPx;

    for (const item of line.items) {
      if (item.isSpace) continue;

      const glyphOffsetX = item.centerX - line.width * 0.5;

      // Render crisp glyph into offscreen bitmap
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cellPx, cellPx);
      ctx.font = fontSpec;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#000000';
      ctx.strokeStyle = '#000000';
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      if (font.handSlant) {
        ctx.translate(cellPx * 0.5, cellPx * 0.5);
        ctx.transform(1, 0, font.handSlant, 1, 0, 0);
        ctx.translate(-cellPx * 0.5, -cellPx * 0.5);
      }

      if (font.fillBoldPx > 0) {
        ctx.lineWidth = font.fillBoldPx;
        ctx.strokeText(item.ch, cellPx * 0.5, cellPx * 0.5);
      }
      ctx.fillText(item.ch, cellPx * 0.5, cellPx * 0.5);

      const img = ctx.getImageData(0, 0, cellPx, cellPx).data;
      const bin = new Uint8Array(cellPx * cellPx);
      let inkCount = 0;
      for (let i = 0; i < cellPx * cellPx; i++) {
        if (img[i * 4 + 3] >= 92) {
          bin[i] = 1;
          inkCount++;
        }
      }
      if (inkCount === 0) continue;

      const distField = computeDistanceField(bin, cellPx, cellPx);
      const skel = zhangSuenThin(bin, cellPx, cellPx);
      pruneShortSpurs(skel, cellPx, cellPx, 2);

      const glyphStrokes = extractGlyphStrokes(skel, distField, cellPx, cellPx);

      for (const stroke of glyphStrokes) {
        const worldPts = [];
        let totalLen = 0;

        for (let k = 0; k < stroke.length; k++) {
          const p = stroke[k];
          const lx = (glyphOffsetX + (p.x - cellPx * 0.5)) * pxToWorld;
          const lz = (lineOffsetY + (p.y - cellPx * 0.5)) * pxToWorld;

          const wx = safeCenterX + (lx * cosA - lz * sinA);
          const wz = safeCenterZ + (lx * sinA + lz * cosA);
          const weightFactor = THREE.MathUtils.clamp(0.78 + p.d * 0.11, 0.80, 1.28);
          const radius = baseRadius * weightFactor;

          if (worldPts.length > 0) {
            const prev = worldPts[worldPts.length - 1];
            totalLen += Math.hypot(wx - prev.x, wz - prev.z);
          }

          worldPts.push({ x: wx, z: wz, radius, cumLen: totalLen });
        }

        if (worldPts.length >= 2) {
          allStrokes.push({
            charIndex,
            points: worldPts,
            length: Math.max(totalLen, 0.04),
          });
        }
      }

      charIndex++;
    }
  }

  return allStrokes;
}

/**
 * Animates the reused low-poly 3D wooden twig (same model & bark materials as the
 * toolbar Twig tool!) carving extracted text strokes one by one into the snow heightmap.
 */
export class SnowWritingManager {
  constructor(scene, snowEngine, audio) {
    this.scene = scene;
    this.snowEngine = snowEngine;
    this.audio = audio;

    this.nightAmount = 0;
    this.dayShadowColor = new THREE.Color(0x7c90aa);
    this.nightShadowColor = new THREE.Color(0x242c57);

    this.activeJob = null;
    this.puffGeo = new THREE.BoxGeometry(0.052, 0.052, 0.052);
    this.shadowGeo = new THREE.CircleGeometry(0.32, 14);
    this.shadowGeo.rotateX(-Math.PI / 2);
  }

  isWriting() {
    return this.activeJob !== null;
  }

  setNight(value) {
    const v = THREE.MathUtils.clamp(value, 0, 1);
    this.nightAmount = v;
    if (this.activeJob && this.activeJob.shadowMat) {
      this.activeJob.shadowMat.color.copy(this.dayShadowColor).lerp(this.nightShadowColor, v);
    }
  }

  /**
   * Builds a world-space writing rig reusing the exact toolbar createLowPolyTwig() mesh,
   * re-anchored so its sharp tapered tip sits at exact local origin (0, 0, 0).
   */
  _createTwigActor() {
    const root = new THREE.Group();
    const tiltPivot = new THREE.Group();

    const twig = createLowPolyTwig();
    const innerRig = twig.userData.rig;
    // Shift innerRig so the fine tapered tip sits at exact (0, 0, 0)
    innerRig.rotation.set(0, 0, 0);
    innerRig.position.set(1.50, 0.055, 0.02);

    const materials = [];
    twig.traverse((obj) => {
      if (obj.isMesh && obj.material) {
        const cloned = obj.material.clone();
        cloned.transparent = true;
        cloned.opacity = 0;
        obj.material = cloned;
        obj.renderOrder = 9;
        materials.push(cloned);
      }
    });

    // Natural handheld stick angle pointing down-left into the snow
    twig.scale.setScalar(0.76);
    twig.rotation.set(0.14, 0.34, 0.88);
    tiltPivot.add(twig);
    root.add(tiltPivot);

    const shadowMat = new THREE.MeshBasicMaterial({
      color: this.dayShadowColor.clone().lerp(this.nightShadowColor, this.nightAmount),
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const shadow = new THREE.Mesh(this.shadowGeo, shadowMat);
    shadow.scale.set(1.65, 1.0, 0.65);
    shadow.renderOrder = 2;

    const puffMat = new THREE.MeshBasicMaterial({
      color: 0xf7faff,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    });
    const puffs = [];
    for (let i = 0; i < 10; i++) {
      const mesh = new THREE.Mesh(this.puffGeo, puffMat);
      mesh.visible = false;
      mesh.renderOrder = 8;
      this.scene.add(mesh);
      puffs.push({
        mesh,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 1,
        life: 0.32,
      });
    }

    this.scene.add(root);
    this.scene.add(shadow);

    return { root, tiltPivot, twig, materials, shadow, shadowMat, puffs, puffMat, puffCursor: 0 };
  }

  /**
   * Starts a stroke-by-stroke 3D twig writing job on the snowfield.
   * Returns true if at least one drawable stroke was extracted.
   */
  startWriting(options) {
    this.finishImmediately();

    const strokes = buildSnowTextStrokes(options);
    if (!strokes || strokes.length === 0) return false;

    const actor = this._createTwigActor();
    const firstPt = strokes[0].points[0];

    // Total length scaling: keep short phrases lively & deliberate, long phrases brisk and enjoyable
    let totalArc = 0;
    for (let i = 0; i < strokes.length; i++) totalArc += strokes[i].length;
    const speedBoost = THREE.MathUtils.clamp(totalArc / 18.0, 1.0, 1.85);
    const writeSpeed = 4.6 * speedBoost;

    actor.root.position.set(firstPt.x + 0.35, 1.65, firstPt.z + 0.20);
    actor.shadow.position.set(firstPt.x + 0.55, 0.015, firstPt.z + 0.30);

    this.activeJob = {
      strokes,
      actor,
      phase: 'enter', // enter -> writing -> lift -> exit
      phaseTime: 0,
      strokeIndex: 0,
      strokeDist: 0,
      lastTip: { x: firstPt.x, z: firstPt.z },
      liftFrom: { x: firstPt.x, z: firstPt.z },
      liftTo: { x: firstPt.x, z: firstPt.z },
      liftDuration: 0.16,
      liftHeight: 0.36,
      writeSpeed,
      puffCooldown: 0,
      leanX: 0,
      leanZ: 0,
    };

    return true;
  }

  _sampleStrokeAt(stroke, dist) {
    const pts = stroke.points;
    if (dist <= 0) return pts[0];
    const last = pts[pts.length - 1];
    if (dist >= last.cumLen) return last;

    for (let i = 1; i < pts.length; i++) {
      const b = pts[i];
      if (dist <= b.cumLen) {
        const a = pts[i - 1];
        const segLen = Math.max(b.cumLen - a.cumLen, 0.0001);
        const t = (dist - a.cumLen) / segLen;
        return {
          x: a.x + (b.x - a.x) * t,
          z: a.z + (b.z - a.z) * t,
          radius: a.radius + (b.radius - a.radius) * t,
        };
      }
    }
    return last;
  }

  _emitSnowPuff(actor, x, z, dirX, dirZ) {
    const p = actor.puffs[actor.puffCursor];
    actor.puffCursor = (actor.puffCursor + 1) % actor.puffs.length;
    p.mesh.visible = true;
    p.mesh.position.set(x, 0.06, z);
    p.mesh.scale.setScalar(0.85 + Math.random() * 0.55);
    p.vx = -dirX * 0.55 + (Math.random() - 0.5) * 0.85;
    p.vy = 0.75 + Math.random() * 0.65;
    p.vz = -dirZ * 0.55 + (Math.random() - 0.5) * 0.85;
    p.age = 0;
    p.life = 0.26 + Math.random() * 0.14;
  }

  _updatePuffs(actor, dt) {
    for (let i = 0; i < actor.puffs.length; i++) {
      const p = actor.puffs[i];
      if (!p.mesh.visible) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.mesh.visible = false;
        continue;
      }
      const t = p.age / p.life;
      p.vy -= 4.2 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y = Math.max(0.02, p.mesh.position.y + p.vy * dt);
      p.mesh.position.z += p.vz * dt;
      p.mesh.scale.setScalar(Math.max(0.01, (1 - t) * 1.1));
    }
  }

  _setTwigOpacity(actor, alpha) {
    const a = THREE.MathUtils.clamp(alpha, 0, 1);
    for (let i = 0; i < actor.materials.length; i++) {
      actor.materials[i].opacity = a;
    }
  }

  _updateShadow(actor, tipX, tipY, tipZ, opacityFactor) {
    const liftRatio = THREE.MathUtils.clamp(tipY / 1.4, 0, 1);
    actor.shadow.position.set(
      tipX + 0.48 + tipY * 0.34,
      0.015,
      tipZ + 0.16 + tipY * 0.18
    );
    const s = 1.0 - liftRatio * 0.25;
    actor.shadow.scale.set(1.65 * s, 1.0, 0.62 * s);
    actor.shadowMat.opacity = (0.28 - liftRatio * 0.16) * opacityFactor;
  }

  update(dt) {
    const job = this.activeJob;
    if (!job) return;

    const safeDt = Math.min(dt, 0.05);
    const { actor, strokes } = job;
    this._updatePuffs(actor, safeDt);

    if (job.phase === 'enter') {
      job.phaseTime += safeDt;
      const dur = 0.28;
      const k = Math.min(1, job.phaseTime / dur);
      const easeOut = 1 - Math.pow(1 - k, 3);

      const firstPt = strokes[0].points[0];
      const tipX = THREE.MathUtils.lerp(firstPt.x + 0.35, firstPt.x, easeOut);
      const tipY = THREE.MathUtils.lerp(1.65, 0.02, easeOut);
      const tipZ = THREE.MathUtils.lerp(firstPt.z + 0.20, firstPt.z, easeOut);

      actor.root.position.set(tipX, tipY, tipZ);
      this._setTwigOpacity(actor, Math.min(1, k * 1.8));
      this._updateShadow(actor, tipX, tipY, tipZ, Math.min(1, k * 1.8));

      if (k >= 1) {
        job.phase = 'writing';
        job.phaseTime = 0;
        job.strokeIndex = 0;
        job.strokeDist = 0;
        job.lastTip = { x: firstPt.x, z: firstPt.z };
        this.snowEngine.queueStamp(
          firstPt.x,
          firstPt.z,
          firstPt.radius,
          0.98,
          STAMP_TOOLS.TWIG,
          STAMP_BLEND.MAX
        );
      }
      return;
    }

    if (job.phase === 'writing') {
      const stroke = strokes[job.strokeIndex];
      const progress = THREE.MathUtils.clamp(job.strokeDist / stroke.length, 0, 1);
      // Slight calligraphic rhythm: deliberate start & crisp finish on each stroke
      const rhythm = 0.78 + 0.34 * Math.sin(progress * Math.PI);
      const stepDist = job.writeSpeed * rhythm * safeDt;
      const prevDist = job.strokeDist;
      const nextDist = Math.min(stroke.length, prevDist + stepDist);

      // Sub-step along the stroke so sharp turns stay razor-accurate even at high speed
      const subSteps = Math.max(1, Math.ceil((nextDist - prevDist) / 0.065));
      let curSample = null;
      let moveDx = 0;
      let moveDz = 0;

      for (let s = 1; s <= subSteps; s++) {
        const d = prevDist + ((nextDist - prevDist) * s) / subSteps;
        curSample = this._sampleStrokeAt(stroke, d);
        moveDx += curSample.x - job.lastTip.x;
        moveDz += curSample.z - job.lastTip.z;

        this.snowEngine.queueStrokeSegment(
          job.lastTip.x,
          job.lastTip.z,
          curSample.x,
          curSample.z,
          curSample.radius,
          0.98,
          STAMP_TOOLS.TWIG,
          STAMP_BLEND.MAX,
          0.16
        );
        job.lastTip.x = curSample.x;
        job.lastTip.z = curSample.z;
      }

      job.strokeDist = nextDist;

      if (curSample) {
        const segMoved = Math.hypot(moveDx, moveDz);
        const speed = segMoved / Math.max(safeDt, 0.001);
        const depthFactor = THREE.MathUtils.clamp((-curSample.z - 10.0) / 18.0, 0, 1);

        if (this.audio && segMoved > 0.001) {
          this.audio.onStrokeMove('twig', speed, depthFactor);
        }

        // Dynamic hand-wrist tilt subtly following the stroke direction
        const nx = segMoved > 0.001 ? moveDx / segMoved : 0;
        const nz = segMoved > 0.001 ? moveDz / segMoved : 0;
        job.leanX += (nx * 0.11 - job.leanX) * Math.min(1, safeDt * 14);
        job.leanZ += (nz * 0.09 - job.leanZ) * Math.min(1, safeDt * 14);
        actor.tiltPivot.rotation.set(job.leanZ, 0, -job.leanX);

        actor.root.position.set(curSample.x, 0.02, curSample.z);
        this._setTwigOpacity(actor, 1.0);
        this._updateShadow(actor, curSample.x, 0.02, curSample.z, 1.0);

        job.puffCooldown -= safeDt;
        if (job.puffCooldown <= 0 && segMoved > 0.005) {
          this._emitSnowPuff(actor, curSample.x, curSample.z, nx, nz);
          job.puffCooldown = 0.048;
        }
      }

      // Finished current stroke -> lift twig to next stroke, or exit after last stroke
      if (job.strokeDist >= stroke.length - 0.0001) {
        if (this.audio) this.audio.onStrokeEnd('twig');

        if (job.strokeIndex + 1 < strokes.length) {
          const nextStroke = strokes[job.strokeIndex + 1];
          const nextStart = nextStroke.points[0];
          const sameChar = nextStroke.charIndex === stroke.charIndex;
          const hopDist = Math.hypot(nextStart.x - job.lastTip.x, nextStart.z - job.lastTip.z);

          job.phase = 'lift';
          job.phaseTime = 0;
          job.liftFrom = { x: job.lastTip.x, z: job.lastTip.z };
          job.liftTo = { x: nextStart.x, z: nextStart.z };
          job.liftHeight = sameChar ? 0.34 : 0.54;
          job.liftDuration = THREE.MathUtils.clamp(
            (sameChar ? 0.11 : 0.19) + hopDist * 0.045,
            0.12,
            0.34
          );
          job.strokeIndex++;
        } else {
          job.phase = 'exit';
          job.phaseTime = 0;
          job.liftFrom = { x: job.lastTip.x, z: job.lastTip.z };
        }
      }
      return;
    }

    if (job.phase === 'lift') {
      job.phaseTime += safeDt;
      const k = Math.min(1, job.phaseTime / job.liftDuration);
      const ease = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;

      const tipX = THREE.MathUtils.lerp(job.liftFrom.x, job.liftTo.x, ease);
      const tipZ = THREE.MathUtils.lerp(job.liftFrom.z, job.liftTo.z, ease);
      const tipY = 0.02 + Math.sin(k * Math.PI) * job.liftHeight;

      // Gently lift wrist angle at peak of pen-lift arc
      const liftTilt = Math.sin(k * Math.PI) * 0.14;
      actor.tiltPivot.rotation.set(job.leanZ * (1 - k), 0, -job.leanX * (1 - k) + liftTilt);
      actor.root.position.set(tipX, tipY, tipZ);
      this._setTwigOpacity(actor, 1.0);
      this._updateShadow(actor, tipX, tipY, tipZ, 1.0);

      if (k >= 1) {
        const stroke = strokes[job.strokeIndex];
        const startPt = stroke.points[0];
        job.phase = 'writing';
        job.phaseTime = 0;
        job.strokeDist = 0;
        job.lastTip = { x: startPt.x, z: startPt.z };
        this.snowEngine.queueStamp(
          startPt.x,
          startPt.z,
          startPt.radius,
          0.98,
          STAMP_TOOLS.TWIG,
          STAMP_BLEND.MAX
        );
      }
      return;
    }

    if (job.phase === 'exit') {
      job.phaseTime += safeDt;
      const dur = 0.38;
      const k = Math.min(1, job.phaseTime / dur);
      const easeOut = 1 - Math.pow(1 - k, 2);

      const tipX = job.liftFrom.x + easeOut * 0.45;
      const tipY = 0.02 + easeOut * 1.65;
      const tipZ = job.liftFrom.z + easeOut * 0.22;
      const opacity = Math.max(0, 1 - k * 1.15);

      actor.tiltPivot.rotation.set(0, 0, easeOut * 0.18);
      actor.root.position.set(tipX, tipY, tipZ);
      this._setTwigOpacity(actor, opacity);
      this._updateShadow(actor, tipX, tipY, tipZ, opacity);

      if (k >= 1) {
        this._cleanupActiveJob();
      }
    }
  }

  /**
   * Immediately stamps any remaining strokes into the snow heightmap and clears
   * the twig rig (called before New Snow Reset so nothing is lost on Undo).
   */
  finishImmediately() {
    const job = this.activeJob;
    if (!job) return;

    if (job.phase !== 'exit') {
      for (let i = job.strokeIndex; i < job.strokes.length; i++) {
        const stroke = job.strokes[i];
        const pts = stroke.points;
        if (pts.length === 0) continue;

        let startIdx = 0;
        if (i === job.strokeIndex && job.phase === 'writing') {
          const cur = this._sampleStrokeAt(stroke, job.strokeDist);
          let prevX = cur.x;
          let prevZ = cur.z;
          for (let k = 0; k < pts.length; k++) {
            if (pts[k].cumLen <= job.strokeDist) continue;
            this.snowEngine.queueStrokeSegment(
              prevX,
              prevZ,
              pts[k].x,
              pts[k].z,
              pts[k].radius,
              0.98,
              STAMP_TOOLS.TWIG,
              STAMP_BLEND.MAX,
              0.18
            );
            prevX = pts[k].x;
            prevZ = pts[k].z;
          }
          continue;
        }

        this.snowEngine.queueStamp(
          pts[startIdx].x,
          pts[startIdx].z,
          pts[startIdx].radius,
          0.98,
          STAMP_TOOLS.TWIG,
          STAMP_BLEND.MAX
        );
        for (let k = startIdx + 1; k < pts.length; k++) {
          this.snowEngine.queueStrokeSegment(
            pts[k - 1].x,
            pts[k - 1].z,
            pts[k].x,
            pts[k].z,
            pts[k].radius,
            0.98,
            STAMP_TOOLS.TWIG,
            STAMP_BLEND.MAX,
            0.18
          );
        }
      }
    }

    if (this.audio) this.audio.onStrokeEnd('twig');
    this._cleanupActiveJob();
  }

  _cleanupActiveJob() {
    const job = this.activeJob;
    if (!job) return;
    const { actor } = job;

    this.scene.remove(actor.root);
    this.scene.remove(actor.shadow);
    actor.twig.traverse((obj) => {
      if (obj.isMesh && obj.geometry) {
        obj.geometry.dispose();
      }
    });
    for (let i = 0; i < actor.materials.length; i++) {
      actor.materials[i].dispose();
    }
    actor.shadowMat.dispose();
    for (let i = 0; i < actor.puffs.length; i++) {
      this.scene.remove(actor.puffs[i].mesh);
    }
    actor.puffMat.dispose();

    this.activeJob = null;
  }

  dispose() {
    this._cleanupActiveJob();
    this.puffGeo.dispose();
    this.shadowGeo.dispose();
  }
}
