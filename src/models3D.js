import * as THREE from 'three';
import { createLowPolyDriedFish } from './fishTreat.js';

const CURSOR_FBO_SIZE = 64; // Low-res offscreen FBO upscaled with NearestFilter for retro pixelated 3D charm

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
`;

function makeFacetedLimb(topRadius, bottomRadius, length, radialSegments = 6) {
  const geo = new THREE.CylinderGeometry(topRadius, bottomRadius, length, radialSegments, 1);
  geo.computeVertexNormals();
  return geo;
}

function makeMat(color, roughness = 0.82, flatShading = true, metalness = 0.02) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    flatShading,
  });
}

// ============================================================================
// 1. FINGER (Original low-poly pointing hand + blue-gray knit cuff)
// ============================================================================
export function createLowPolyHand() {
  const root = new THREE.Group();
  const skinMat = makeMat(0xf2d7c4, 0.78);
  const skinShadeMat = makeMat(0xe6c3ae, 0.82);
  const nailMat = makeMat(0xfbf4ee, 0.45);
  const cuffMat = makeMat(0x869db8, 0.88);
  const cuffTrimMat = makeMat(0xd9e2ee, 0.85);

  const rig = new THREE.Group();

  const palmGeo = new THREE.BoxGeometry(0.92, 0.42, 0.96, 1, 1, 1);
  const posAttr = palmGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    if (z > 0) {
      posAttr.setX(i, x * 0.84);
      posAttr.setY(i, y * 0.92);
    } else if (y > 0) {
      posAttr.setX(i, x * 0.95);
    }
  }
  palmGeo.computeVertexNormals();
  const palm = new THREE.Mesh(palmGeo, skinMat);
  palm.position.set(0, 0, 0.08);
  rig.add(palm);

  const knuckleGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.90, 6);
  knuckleGeo.rotateZ(Math.PI / 2);
  const knuckleBar = new THREE.Mesh(knuckleGeo, skinMat);
  knuckleBar.position.set(0, 0.03, -0.37);
  rig.add(knuckleBar);

  const indexGroup = new THREE.Group();
  indexGroup.position.set(-0.31, 0.02, -0.40);
  indexGroup.rotation.x = -0.14;

  const idxProx = new THREE.Mesh(makeFacetedLimb(0.125, 0.145, 0.46, 6), skinMat);
  idxProx.rotation.x = Math.PI / 2;
  idxProx.position.set(0, 0, -0.22);
  indexGroup.add(idxProx);

  const idxMid = new THREE.Mesh(makeFacetedLimb(0.11, 0.125, 0.36, 6), skinMat);
  idxMid.position.set(0, -0.015, -0.60);
  idxMid.rotation.x = Math.PI / 2 + 0.08;
  indexGroup.add(idxMid);

  const idxDist = new THREE.Mesh(makeFacetedLimb(0.082, 0.108, 0.30, 6), skinMat);
  idxDist.position.set(0, -0.045, -0.90);
  idxDist.rotation.x = Math.PI / 2 + 0.14;
  indexGroup.add(idxDist);

  const tipCap = new THREE.Mesh(new THREE.IcosahedronGeometry(0.084, 0), skinMat);
  tipCap.position.set(0, -0.068, -1.05);
  indexGroup.add(tipCap);

  const nail = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.03, 0.13), nailMat);
  nail.position.set(0, 0.025, -0.95);
  nail.rotation.x = 0.18;
  indexGroup.add(nail);

  rig.add(indexGroup);

  const curledSpecs = [
    { x: -0.07, scale: 1.0, zOff: -0.40, curl: 1.42 },
    { x: 0.16, scale: 0.92, zOff: -0.37, curl: 1.52 },
    { x: 0.37, scale: 0.78, zOff: -0.31, curl: 1.60 },
  ];
  for (const f of curledSpecs) {
    const fGroup = new THREE.Group();
    fGroup.position.set(f.x, -0.01, f.zOff);
    const seg1 = new THREE.Mesh(
      makeFacetedLimb(0.11 * f.scale, 0.128 * f.scale, 0.36 * f.scale, 6),
      skinMat
    );
    seg1.position.set(0, -0.10 * f.scale, -0.14 * f.scale);
    seg1.rotation.x = f.curl * 0.65;
    fGroup.add(seg1);

    const seg2 = new THREE.Mesh(
      makeFacetedLimb(0.095 * f.scale, 0.11 * f.scale, 0.34 * f.scale, 6),
      skinShadeMat
    );
    seg2.position.set(0, -0.27 * f.scale, -0.10 * f.scale);
    seg2.rotation.x = f.curl * 1.38;
    fGroup.add(seg2);
    rig.add(fGroup);
  }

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
  rig.add(thumbGroup);

  const wrist = new THREE.Mesh(makeFacetedLimb(0.35, 0.38, 0.30, 7), skinShadeMat);
  wrist.rotation.x = Math.PI / 2;
  wrist.scale.set(1.08, 1.0, 0.68);
  wrist.position.set(0, -0.02, 0.64);
  rig.add(wrist);

  const cuffTrim = new THREE.Mesh(makeFacetedLimb(0.45, 0.46, 0.16, 8), cuffTrimMat);
  cuffTrim.rotation.x = Math.PI / 2;
  cuffTrim.scale.set(1.12, 1.0, 0.78);
  cuffTrim.position.set(0, -0.02, 0.78);
  rig.add(cuffTrim);

  const cuffSleeve = new THREE.Mesh(makeFacetedLimb(0.47, 0.52, 0.56, 8), cuffMat);
  cuffSleeve.rotation.x = Math.PI / 2;
  cuffSleeve.scale.set(1.12, 1.0, 0.80);
  cuffSleeve.position.set(0, -0.02, 1.12);
  rig.add(cuffSleeve);

  rig.rotation.set(0.58, 0.62, 0.34);
  rig.position.set(0.32, -0.18, 0.0);
  root.add(rig);

  root.userData = {
    rig,
    baseRot: new THREE.Euler(0.58, 0.62, 0.34),
    basePos: new THREE.Vector3(0.32, -0.18, 0.0),
    anchorX: 0.23,
    anchorY: 0.06,
    baseSize: 138,
  };
  return root;
}

// ============================================================================
// 2. MITTEN FINGER (Red winter mitten + blue knit cuff)
// ============================================================================
export function createLowPolyMitten() {
  const root = new THREE.Group();
  const redMat = makeMat(0xd64848, 0.82);
  const redShadeMat = makeMat(0xba3636, 0.86);
  const trimMat = makeMat(0xeef2f7, 0.88);
  const blueCuffMat = makeMat(0x4a76b8, 0.85);

  const rig = new THREE.Group();

  // Cozy plump red mitten palm & finger dome
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.50, 1.15, 8), redMat);
  body.rotation.x = Math.PI / 2;
  body.scale.set(1.06, 1.0, 0.56);
  body.position.set(0.02, 0, -0.18);
  rig.add(body);

  const tipDome = new THREE.Mesh(new THREE.IcosahedronGeometry(0.56, 1), redMat);
  tipDome.scale.set(1.04, 0.56, 0.88);
  tipDome.position.set(0.02, -0.01, -0.78);
  rig.add(tipDome);

  // Extended cozy mitten pointing bulge
  const pokeTip = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 1), redMat);
  pokeTip.scale.set(0.95, 0.72, 1.25);
  pokeTip.position.set(-0.20, -0.02, -1.06);
  rig.add(pokeTip);

  // Side red thumb pocket
  const thumb = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.58, 7), redShadeMat);
  thumb.position.set(-0.56, -0.05, 0.02);
  thumb.rotation.set(Math.PI / 2 - 0.15, 0, 0.58);
  rig.add(thumb);

  const thumbCap = new THREE.Mesh(new THREE.IcosahedronGeometry(0.18, 1), redShadeMat);
  thumbCap.position.set(-0.72, -0.08, -0.22);
  rig.add(thumbCap);

  // Cream rib stripe + vibrant winter blue cuff
  const rib = new THREE.Mesh(makeFacetedLimb(0.54, 0.55, 0.18, 8), trimMat);
  rib.rotation.x = Math.PI / 2;
  rib.scale.set(1.08, 1.0, 0.70);
  rib.position.set(0.02, 0, 0.48);
  rig.add(rib);

  const cuff = new THREE.Mesh(makeFacetedLimb(0.53, 0.58, 0.62, 8), blueCuffMat);
  cuff.rotation.x = Math.PI / 2;
  cuff.scale.set(1.08, 1.0, 0.72);
  cuff.position.set(0.02, 0, 0.88);
  rig.add(cuff);

  rig.rotation.set(0.56, 0.62, 0.34);
  rig.position.set(0.28, -0.18, 0.0);
  root.add(rig);

  root.userData = {
    rig,
    baseRot: new THREE.Euler(0.56, 0.62, 0.34),
    basePos: new THREE.Vector3(0.28, -0.18, 0.0),
    anchorX: 0.22,
    anchorY: 0.07,
    baseSize: 142,
  };
  return root;
}

// ============================================================================
// 3. TWIG (Slender brown wooden branch lying horizontally/diagonally)
// ============================================================================
export function createLowPolyTwig() {
  const root = new THREE.Group();
  const barkMat = makeMat(0x7c5638, 0.90);
  const barkDarkMat = makeMat(0x5b3c25, 0.92);
  const budMat = makeMat(0x9a7554, 0.85);

  const rig = new THREE.Group();

  // Main slender slightly bent branch spanning from tip (-X) to handle (+X)
  const seg1 = new THREE.Mesh(makeFacetedLimb(0.055, 0.09, 0.95, 6), barkMat);
  seg1.rotation.z = Math.PI / 2 - 0.10;
  seg1.position.set(-0.72, -0.02, 0.0);
  rig.add(seg1);

  const seg2 = new THREE.Mesh(makeFacetedLimb(0.09, 0.125, 1.05, 6), barkMat);
  seg2.rotation.z = Math.PI / 2 + 0.06;
  seg2.position.set(0.22, 0.06, 0.04);
  rig.add(seg2);

  const seg3 = new THREE.Mesh(makeFacetedLimb(0.125, 0.145, 0.78, 6), barkDarkMat);
  seg3.rotation.z = Math.PI / 2 - 0.08;
  seg3.position.set(1.06, 0.05, 0.08);
  rig.add(seg3);

  // Fine tapered drawing tip
  const tip = new THREE.Mesh(makeFacetedLimb(0.022, 0.055, 0.36, 5), barkDarkMat);
  tip.rotation.z = Math.PI / 2 - 0.14;
  tip.position.set(-1.32, -0.08, -0.02);
  rig.add(tip);

  // Natural forked side twiglet + tiny winter bud
  const fork = new THREE.Mesh(makeFacetedLimb(0.032, 0.065, 0.56, 5), barkDarkMat);
  fork.position.set(0.42, 0.28, -0.04);
  fork.rotation.set(0.12, 0.0, -0.78);
  rig.add(fork);

  const bud = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), budMat);
  bud.position.set(0.64, 0.46, -0.06);
  rig.add(bud);

  const knot = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), barkDarkMat);
  knot.position.set(-0.22, -0.08, 0.05);
  rig.add(knot);

  // Gently tilted horizontal twig pose
  rig.rotation.set(0.28, -0.18, -0.26);
  rig.position.set(0.24, -0.06, 0.0);
  root.add(rig);

  root.userData = {
    rig,
    baseRot: new THREE.Euler(0.28, -0.18, -0.26),
    basePos: new THREE.Vector3(0.24, -0.06, 0.0),
    anchorX: 0.34,
    anchorY: 0.06,
    baseSize: 138,
  };
  return root;
}

// ============================================================================
// 4. CAT PAW (HERO MODEL: fluffy dorsal paw back facing viewer, glossy pink pads underneath facing snow!)
// ============================================================================
export function createLowPolyCatPaw() {
  const root = new THREE.Group();

  // Soft cream-white cat sock toes + delicate warm cream-biscuit dorsal fur + fluffy tufts
  const furWhiteMat = makeMat(0xfaf8f5, 0.90, true, 0.0);
  const furCreamMat = makeMat(0xf1e5d8, 0.91, true, 0.0);
  const furWarmMat = makeMat(0xe2ceba, 0.92, true, 0.0);
  const furCreaseMat = makeMat(0xdcd4cb, 0.94, true, 0.0);

  // Glossy moist sakura-pink pads facing DOWNWARD toward the snow
  const pinkPadMat = new THREE.MeshStandardMaterial({
    color: 0xf49bb0,
    roughness: 0.18,
    metalness: 0.04,
    flatShading: false,
  });

  const rig = new THREE.Group();

  // --- Sculpted plump dorsal paw dome (warm cream fur tapering softly into white toes) ---
  const palmCore = new THREE.Mesh(new THREE.SphereGeometry(0.76, 12, 9), furCreamMat);
  palmCore.scale.set(1.06, 0.64, 0.98);
  palmCore.position.set(0, 0.04, 0.12);
  rig.add(palmCore);

  // Soft warm biscuit dorsal patch on upper paw back (like a cozy cream-tabby glove)
  const dorsalPatch = new THREE.Mesh(new THREE.SphereGeometry(0.60, 10, 8), furWarmMat);
  dorsalPatch.scale.set(0.98, 0.42, 0.92);
  dorsalPatch.position.set(0, 0.28, 0.30);
  rig.add(dorsalPatch);

  // Subtle soft tabby fur stripes across the dorsal back
  const stripe1 = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6), furWarmMat);
  stripe1.scale.set(1.45, 0.22, 0.36);
  stripe1.position.set(0, 0.41, 0.46);
  rig.add(stripe1);

  const stripe2 = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), furWarmMat);
  stripe2.scale.set(1.32, 0.20, 0.32);
  stripe2.position.set(0, 0.38, 0.78);
  rig.add(stripe2);

  // Softly rounded, organically tapered fluffy wrist/forearm (no harsh flat cylinder cut)
  const wrist = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 8), furCreamMat);
  wrist.scale.set(0.96, 0.72, 1.42);
  wrist.position.set(0, 0.12, 0.86);
  rig.add(wrist);

  // --- Fluffy fur tufts framing the dorsal paw contour & sides ---
  const tuftSpecs = [
    { pos: [-0.74, 0.08, 0.18], rot: [0.2, 0.3, 1.15], s: [0.22, 0.32, 0.22], mat: furWhiteMat },
    { pos: [ 0.74, 0.08, 0.18], rot: [0.2, -0.3, -1.15], s: [0.22, 0.32, 0.22], mat: furWhiteMat },
    { pos: [-0.66, 0.18, 0.62], rot: [0.55, 0.2, 0.92], s: [0.24, 0.36, 0.24], mat: furCreamMat },
    { pos: [ 0.66, 0.18, 0.62], rot: [0.55, -0.2, -0.92], s: [0.24, 0.36, 0.24], mat: furCreamMat },
    { pos: [-0.48, 0.26, 1.06], rot: [0.85, 0.15, 0.62], s: [0.24, 0.38, 0.24], mat: furCreamMat },
    { pos: [ 0.48, 0.26, 1.06], rot: [0.85, -0.15, -0.62], s: [0.24, 0.38, 0.24], mat: furCreamMat },
    { pos: [ 0.00, 0.42, 0.96], rot: [1.05, 0.0, 0.0], s: [0.28, 0.38, 0.24], mat: furWarmMat },
    { pos: [-0.44, 0.24, -0.18], rot: [0.2, 0.2, 0.45], s: [0.18, 0.24, 0.18], mat: furWhiteMat },
    { pos: [ 0.44, 0.24, -0.18], rot: [0.2, -0.2, -0.45], s: [0.18, 0.24, 0.18], mat: furWhiteMat },
  ];
  for (const t of tuftSpecs) {
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.32, 6), t.mat);
    tuft.position.set(...t.pos);
    tuft.rotation.set(...t.rot);
    tuft.scale.set(...t.s);
    rig.add(tuft);
  }

  // --- 4 Plump Distinct White Furry Toes with Clear Inter-Toe Valleys (pointing forward -Z) ---
  const toeSpecs = [
    { x: -0.60, z: -0.34, furR: 0.255, padRx: 0.145, padRz: 0.195, rotY: 0.34, yOff: -0.02 },
    { x: -0.22, z: -0.64, furR: 0.275, padRx: 0.160, padRz: 0.215, rotY: 0.11, yOff:  0.02 },
    { x:  0.22, z: -0.66, furR: 0.282, padRx: 0.165, padRz: 0.220, rotY: -0.10, yOff: 0.02 },
    { x:  0.60, z: -0.36, furR: 0.258, padRx: 0.148, padRz: 0.198, rotY: -0.33, yOff: -0.02 },
  ];

  for (const toe of toeSpecs) {
    const toeGroup = new THREE.Group();
    toeGroup.position.set(toe.x, toe.yOff, toe.z);
    toeGroup.rotation.y = toe.rotY;

    // Plump white snow-sock toe mound with cute rounded dorsal knuckle
    const furMound = new THREE.Mesh(new THREE.SphereGeometry(toe.furR, 11, 8), furWhiteMat);
    furMound.scale.set(0.90, 0.88, 1.22);
    furMound.position.set(0, 0.06, 0.0);
    toeGroup.add(furMound);

    // Subtle fluffy toe tip tuft
    const toeTuft = new THREE.Mesh(new THREE.ConeGeometry(toe.furR * 0.45, 0.18, 6), furWhiteMat);
    toeTuft.rotation.x = -Math.PI / 2 + 0.25;
    toeTuft.position.set(0, 0.12, -toe.furR * 0.90);
    toeGroup.add(toeTuft);

    // Glossy pink toe bean tucked underneath facing the snow (tiny cute pink hint visible at front rim!)
    const bean = new THREE.Mesh(new THREE.SphereGeometry(1.0, 10, 8), pinkPadMat);
    bean.scale.set(toe.padRx, 0.125, toe.padRz);
    bean.position.set(0, -0.17, -0.07);
    toeGroup.add(bean);

    rig.add(toeGroup);
  }

  // Subtle shaded inter-toe crease accents on the dorsal side so the 4 toes stay super clear
  const creasePositions = [
    [-0.41, 0.10, -0.44,  0.22],
    [ 0.00, 0.12, -0.58,  0.00],
    [ 0.41, 0.10, -0.45, -0.22],
  ];
  for (const [cx, cy, cz, ry] of creasePositions) {
    const crease = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.12, 0.34), furCreaseMat);
    crease.position.set(cx, cy, cz);
    crease.rotation.y = ry;
    rig.add(crease);
  }

  // Plump glossy pink main pad underneath facing the snow
  const mainPad = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8), pinkPadMat);
  mainPad.scale.set(1.22, 0.42, 1.05);
  mainPad.position.set(0, -0.28, 0.06);
  rig.add(mainPad);

  // Dorsal view facing camera (+Z) with 4 toes pointing UP-LEFT toward horizon & pads facing DOWN into snow!
  rig.rotation.set(0.92, -0.18, 0.22);
  rig.position.set(0.06, -0.08, 0.0);
  root.add(rig);

  root.userData = {
    rig,
    baseRot: new THREE.Euler(0.92, -0.18, 0.22),
    basePos: new THREE.Vector3(0.06, -0.08, 0.0),
    anchorX: 0.06,
    anchorY: 0.06,
    baseSize: 138,
    hasTapBounce: true,
  };
  return root;
}

// ============================================================================
// 5. DOG PAW (Sturdy brown dorsal paw back + 4 distinct toes + visible blunt claws, pads facing snow!)
// ============================================================================
export function createLowPolyDogPaw() {
  const root = new THREE.Group();
  const furBrownMat = makeMat(0x9a6943, 0.88);
  const furDarkMat = makeMat(0x764c2e, 0.90);
  const furTanMat = makeMat(0xc89a6f, 0.90);
  const padDarkMat = makeMat(0x463226, 0.62, false, 0.02);
  const clawMat = makeMat(0xe4d9c9, 0.62);
  const clawBaseMat = makeMat(0x5c4230, 0.78);

  const rig = new THREE.Group();

  // Sturdy broad chestnut-brown dorsal canine paw
  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.84, 11, 8), furBrownMat);
  palm.scale.set(1.12, 0.66, 1.02);
  palm.position.set(0, 0.04, 0.12);
  rig.add(palm);

  // Deeper rich brown saddle patch on the dorsal paw back
  const dorsalSaddle = new THREE.Mesh(new THREE.SphereGeometry(0.66, 9, 7), furDarkMat);
  dorsalSaddle.scale.set(1.04, 0.40, 0.96);
  dorsalSaddle.position.set(0, 0.30, 0.28);
  rig.add(dorsalSaddle);

  // Softly tapered sturdy brown forearm/wrist (rounded, no harsh flat cut)
  const wrist = new THREE.Mesh(new THREE.SphereGeometry(0.68, 9, 7), furBrownMat);
  wrist.scale.set(1.02, 0.74, 1.42);
  wrist.position.set(0, 0.14, 0.90);
  rig.add(wrist);

  // Tan fluffy side feathering
  const sideTufts = [
    { pos: [-0.84, 0.10, 0.24], rot: [0.3, 0.2, 1.15], s: [0.24, 0.40, 0.24] },
    { pos: [ 0.84, 0.10, 0.24], rot: [0.3, -0.2, -1.15], s: [0.24, 0.40, 0.24] },
    { pos: [-0.68, 0.20, 0.76], rot: [0.6, 0.15, 0.85], s: [0.25, 0.42, 0.25] },
    { pos: [ 0.68, 0.20, 0.76], rot: [0.6, -0.15, -0.85], s: [0.25, 0.42, 0.25] },
  ];
  for (const t of sideTufts) {
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.25, 6), furTanMat);
    tuft.position.set(...t.pos);
    tuft.rotation.set(...t.rot);
    tuft.scale.set(...t.s);
    rig.add(tuft);
  }

  // 4 Bold Wide Canine Toes with Light-Tan Tips & Clearly Visible Dorsal Blunt Claws!
  const dogToes = [
    { x: -0.66, z: -0.32, rotY: 0.34, s: 0.96 },
    { x: -0.24, z: -0.68, rotY: 0.10, s: 1.06 },
    { x:  0.24, z: -0.68, rotY: -0.10, s: 1.06 },
    { x:  0.66, z: -0.32, rotY: -0.34, s: 0.96 },
  ];
  for (const t of dogToes) {
    const g = new THREE.Group();
    g.position.set(t.x, 0, t.z);
    g.rotation.y = t.rotY;

    const fur = new THREE.Mesh(new THREE.SphereGeometry(0.285 * t.s, 9, 7), furBrownMat);
    fur.scale.set(0.94, 0.86, 1.24);
    fur.position.set(0, 0.06, 0.0);
    g.add(fur);

    // Warm tan toe tip cap
    const tanCap = new THREE.Mesh(new THREE.SphereGeometry(0.21 * t.s, 8, 6), furTanMat);
    tanCap.scale.set(0.92, 0.78, 1.0);
    tanCap.position.set(0, 0.04, -0.16 * t.s);
    g.add(tanCap);

    // Distinct visible canine claw extending forward from the dorsal toe tip!
    const clawBase = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.082, 0.12, 5), clawBaseMat);
    clawBase.rotation.x = Math.PI / 2 - 0.18;
    clawBase.position.set(0, 0.01, -0.33 * t.s);
    g.add(clawBase);

    const clawTip = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.24, 5), clawMat);
    clawTip.rotation.x = -Math.PI / 2 + 0.22;
    clawTip.position.set(0, -0.02, -0.46 * t.s);
    g.add(clawTip);

    // Dark leather pad underneath facing snow
    const pad = new THREE.Mesh(new THREE.SphereGeometry(1.0, 8, 6), padDarkMat);
    pad.scale.set(0.18 * t.s, 0.13, 0.24 * t.s);
    pad.position.set(0, -0.18, -0.02);
    g.add(pad);

    rig.add(g);
  }

  // Inter-toe dorsal shadow valleys
  const dogCreases = [
    [-0.45, 0.12, -0.44,  0.22],
    [ 0.00, 0.14, -0.60,  0.00],
    [ 0.45, 0.12, -0.44, -0.22],
  ];
  for (const [cx, cy, cz, ry] of dogCreases) {
    const crease = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.14, 0.36), furDarkMat);
    crease.position.set(cx, cy, cz);
    crease.rotation.y = ry;
    rig.add(crease);
  }

  // Broad dark leather main pad facing downward toward the snow
  const mainPad = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), padDarkMat);
  mainPad.scale.set(1.20, 0.42, 1.08);
  mainPad.position.set(0, -0.30, 0.06);
  rig.add(mainPad);

  // Dorsal view facing camera (+Z), 4 toes & claws pointing UP-LEFT, pads facing DOWN into snow!
  rig.rotation.set(0.90, -0.18, 0.22);
  rig.position.set(0.06, -0.08, 0.0);
  root.add(rig);

  root.userData = {
    rig,
    baseRot: new THREE.Euler(0.90, -0.18, 0.22),
    basePos: new THREE.Vector3(0.06, -0.08, 0.0),
    anchorX: 0.06,
    anchorY: 0.06,
    baseSize: 152,
    hasTapBounce: true,
  };
  return root;
}

// ============================================================================
// 6. SNOW PIGEON CURSOR (Colorful low-poly blue-gray winter pigeon)
// ============================================================================
export function createLowPolyPigeon() {
  const root = new THREE.Group();
  const bodyBlueMat = makeMat(0x7e96b2, 0.82);
  const wingDarkMat = makeMat(0x5b7290, 0.85);
  const wingBarMat = makeMat(0xd5e0ec, 0.84);
  const neckTealMat = makeMat(0x63949c, 0.72);
  const beakMat = makeMat(0xe08d45, 0.70);
  const eyeMat = makeMat(0x1f2530, 0.35);

  const rig = new THREE.Group();

  // Plump pigeon body
  const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.66, 1), bodyBlueMat);
  body.scale.set(1.22, 0.84, 0.82);
  body.position.set(0.06, -0.10, 0);
  body.rotation.z = -0.18;
  rig.add(body);

  // Wing panels + pale frost wing bars
  const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.42, 0.14), wingDarkMat);
  wingL.position.set(0.14, -0.04, 0.46);
  wingL.rotation.set(0.08, -0.12, -0.22);
  rig.add(wingL);

  const wingR = wingL.clone();
  wingR.position.z = -0.46;
  wingR.rotation.y = 0.12;
  rig.add(wingR);

  const barL = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.10, 0.16), wingBarMat);
  barL.position.set(0.16, -0.08, 0.48);
  barL.rotation.z = -0.22;
  rig.add(barL);

  // Subtle iridescent muted teal neck collar
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.42, 7), neckTealMat);
  neck.position.set(-0.46, 0.34, 0);
  neck.rotation.z = 0.25;
  rig.add(neck);

  // Cute round head + eye + warm orange beak
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 1), bodyBlueMat);
  head.position.set(-0.56, 0.64, 0);
  rig.add(head);

  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.32, 5), beakMat);
  beak.rotation.z = Math.PI / 2 + 0.12;
  beak.position.set(-0.92, 0.60, 0);
  rig.add(beak);

  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.08), eyeMat);
  eyeL.position.set(-0.68, 0.70, 0.24);
  rig.add(eyeL);

  // Fanned tail feathers
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.14, 0.42), wingDarkMat);
  tail.position.set(0.92, -0.34, 0);
  tail.rotation.z = -0.34;
  rig.add(tail);

  // Tiny orange feet
  const footL = new THREE.Mesh(makeFacetedLimb(0.045, 0.055, 0.34, 5), beakMat);
  footL.position.set(-0.08, -0.72, 0.16);
  rig.add(footL);

  const footR = footL.clone();
  footR.position.set(0.12, -0.72, -0.16);
  rig.add(footR);

  rig.rotation.set(0.20, 0.42, 0.0);
  rig.position.set(0.0, 0.0, 0.0);
  root.add(rig);

  root.userData = {
    rig,
    baseRot: new THREE.Euler(0.20, 0.42, 0.0),
    basePos: new THREE.Vector3(0.0, 0.0, 0.0),
    anchorX: 0.0,
    anchorY: -0.06,
    baseSize: 132,
    hasTapBounce: true,
  };
  return root;
}

// ============================================================================
// 7. SNOW DINO CURSOR (Colorful low-poly blue-gray winter dinosaur)
// ============================================================================
export function createLowPolyDino() {
  const root = new THREE.Group();
  const bodyBlueMat = makeMat(0x6c89aa, 0.82);
  const bellyMat = makeMat(0xc9d8e8, 0.85);
  const plateMat = makeMat(0x90b6ce, 0.78);
  const eyeMat = makeMat(0x1f2530, 0.35);

  const rig = new THREE.Group();

  // Plump friendly dino torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.68, 0.62), bodyBlueMat);
  torso.position.set(0.05, -0.16, 0);
  rig.add(torso);

  const belly = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.24, 0.56), bellyMat);
  belly.position.set(0.04, -0.42, 0);
  rig.add(belly);

  // Curved upright neck & friendly snout
  const neck = new THREE.Mesh(makeFacetedLimb(0.20, 0.28, 0.86, 6), bodyBlueMat);
  neck.position.set(-0.50, 0.38, 0);
  neck.rotation.z = 0.24;
  rig.add(neck);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.34, 0.36), bodyBlueMat);
  head.position.set(-0.74, 0.78, 0);
  rig.add(head);

  const eye = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.08), eyeMat);
  eye.position.set(-0.82, 0.84, 0.18);
  rig.add(eye);

  // Sweeping tail
  const tail1 = new THREE.Mesh(makeFacetedLimb(0.14, 0.28, 0.76, 6), bodyBlueMat);
  tail1.rotation.z = Math.PI / 2 - 0.18;
  tail1.position.set(0.84, -0.26, 0);
  rig.add(tail1);

  const tail2 = new THREE.Mesh(makeFacetedLimb(0.05, 0.14, 0.50, 5), bodyBlueMat);
  tail2.rotation.z = Math.PI / 2 - 0.05;
  tail2.position.set(1.36, -0.34, 0);
  rig.add(tail2);

  // Cute dorsal plates down neck & back
  const platePositions = [
    [-0.46, 0.62],
    [-0.36, 0.36],
    [-0.14, 0.26],
    [ 0.16, 0.26],
    [ 0.44, 0.16],
    [ 0.74, -0.04],
  ];
  for (const [px, py] of platePositions) {
    const plate = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.22, 4), plateMat);
    plate.position.set(px, py, 0);
    rig.add(plate);
  }

  // 4 sturdy stubby legs
  const legPos = [
    [-0.28, -0.66,  0.20],
    [-0.28, -0.66, -0.20],
    [ 0.32, -0.66,  0.20],
    [ 0.32, -0.66, -0.20],
  ];
  for (const [lx, ly, lz] of legPos) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.42, 0.22), bodyBlueMat);
    leg.position.set(lx, ly, lz);
    rig.add(leg);
  }

  rig.rotation.set(0.22, 0.44, 0.0);
  rig.position.set(-0.08, 0.0, 0.0);
  root.add(rig);

  root.userData = {
    rig,
    baseRot: new THREE.Euler(0.22, 0.44, 0.0),
    basePos: new THREE.Vector3(-0.08, 0.0, 0.0),
    anchorX: 0.0,
    anchorY: -0.06,
    baseSize: 138,
    hasTapBounce: true,
  };
  return root;
}

// ============================================================================
// 8. PIGEON STAMP (Retro wooden & blue-gray hand seal stamp)
// ============================================================================
export function createLowPolyPigeonStamp() {
  const root = new THREE.Group();
  const woodMat = makeMat(0xb98558, 0.78);
  const woodDarkMat = makeMat(0x8c603c, 0.82);
  const mountBlueMat = makeMat(0x637f9f, 0.80);
  const rubberMat = makeMat(0x45566c, 0.88);
  const embossMat = makeMat(0xcad7e6, 0.72);

  const rig = new THREE.Group();

  // Turned wooden knob handle
  const knobTop = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 1), woodMat);
  knobTop.position.set(0, 0.74, 0);
  rig.add(knobTop);

  const stem = new THREE.Mesh(makeFacetedLimb(0.16, 0.28, 0.62, 7), woodDarkMat);
  stem.position.set(0, 0.30, 0);
  rig.add(stem);

  // Retro beveled blue-gray stamp block
  const block = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.34, 0.92), mountBlueMat);
  block.position.set(0, -0.16, 0);
  rig.add(block);

  // Rubber embossing pad + tiny pigeon badge accent on front
  const pad = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.14, 0.84), rubberMat);
  pad.position.set(0, -0.40, 0);
  rig.add(pad);

  const badge = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.06), embossMat);
  badge.position.set(0, -0.15, 0.47);
  rig.add(badge);

  rig.rotation.set(0.38, -0.44, -0.08);
  rig.position.set(0.06, 0.04, 0.0);
  root.add(rig);

  root.userData = {
    rig,
    baseRot: new THREE.Euler(0.38, -0.44, -0.08),
    basePos: new THREE.Vector3(0.06, 0.04, 0.0),
    anchorX: 0.02,
    anchorY: -0.08,
    baseSize: 132,
    hasTapBounce: true,
  };
  return root;
}

// ============================================================================
// 9. ERASER (Classic retro pink-and-blue block eraser with paper sleeve)
// ============================================================================
export function createLowPolyEraser() {
  const root = new THREE.Group();
  const pinkRubberMat = makeMat(0xe38b98, 0.84);
  const blueRubberMat = makeMat(0x6997c8, 0.84);
  const sleeveMat = makeMat(0xf1f4f9, 0.86);
  const stripeMat = makeMat(0x3a4d66, 0.80);

  const rig = new THREE.Group();

  // Pink half (wiping edge pointing toward cursor tip)
  const pinkPart = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.38, 0.72), pinkRubberMat);
  pinkPart.position.set(-0.52, 0, 0);
  rig.add(pinkPart);

  // Blue half
  const bluePart = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.38, 0.72), blueRubberMat);
  bluePart.position.set(0.58, 0, 0);
  rig.add(bluePart);

  // Crisp off-white retro paper band around the middle
  const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.76), sleeveMat);
  sleeve.position.set(0.04, 0, 0);
  rig.add(sleeve);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.43, 0.78), stripeMat);
  stripe.position.set(0.16, 0, 0);
  rig.add(stripe);

  rig.rotation.set(0.52, -0.46, 0.48);
  rig.position.set(0.20, -0.04, 0.0);
  root.add(rig);

  root.userData = {
    rig,
    baseRot: new THREE.Euler(0.52, -0.46, 0.48),
    basePos: new THREE.Vector3(0.20, -0.04, 0.0),
    anchorX: 0.16,
    anchorY: -0.04,
    baseSize: 132,
  };
  return root;
}

// ============================================================================
// TOOL CURSOR RENDERER (Supports all 9 tools + tap press/lift spring animation)
// ============================================================================
export class ToolCursorRenderer {
  constructor(renderer) {
    this.renderer = renderer;

    this.cursorRT = new THREE.WebGLRenderTarget(CURSOR_FBO_SIZE, CURSOR_FBO_SIZE, {
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthBuffer: true,
      stencilBuffer: false,
    });

    this.toolScene = new THREE.Scene();
    this.toolCamera = new THREE.OrthographicCamera(-1.85, 1.85, 1.85, -1.85, 0.1, 20);
    this.toolCamera.position.set(0, 0.15, 6.0);
    this.toolCamera.lookAt(0, -0.08, 0);

    // Winter morning studio lighting + crisp highlight for cat paw moist pink pads
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0x90a8c8, 1.38);
    this.toolScene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffaf4, 1.40);
    keyLight.position.set(-3.2, 4.4, 4.2);
    this.toolScene.add(keyLight);

    const specLight = new THREE.DirectionalLight(0xffffff, 0.65);
    specLight.position.set(1.8, -1.6, 4.8);
    this.toolScene.add(specLight);

    // Instantiate all 9 original low-poly tool models
    this.models = {
      finger: createLowPolyHand(),
      mitten: createLowPolyMitten(),
      twig: createLowPolyTwig(),
      catPaw: createLowPolyCatPaw(),
      dogPaw: createLowPolyDogPaw(),
      snowPigeon: createLowPolyPigeon(),
      snowDino: createLowPolyDino(),
      pigeonStamp: createLowPolyPigeonStamp(),
      eraser: createLowPolyEraser(),
      driedFish: createLowPolyDriedFish(),
      snowWrite: createLowPolyTwig(),
    };

    for (const [id, model] of Object.entries(this.models)) {
      model.visible = id === 'finger';
      this.toolScene.add(model);
    }

    this.activeToolId = 'finger';
    this.activeModel = this.models.finger;

    // Screen-space orthographic overlay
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
        uShadowOffset: { value: new THREE.Vector2(0.088, 0.104) },
        uShadowAlpha: { value: 0.30 },
        uBlurRadius: { value: 0.032 },
        uOpacity: { value: 0.0 },
        uShadowColor: { value: new THREE.Vector3(0.46, 0.54, 0.66) },
      },
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });

    this.overlayQuad = new THREE.Mesh(quadGeo, this.overlayMaterial);
    this.overlayScene.add(this.overlayQuad);

    this.viewportWidth = window.innerWidth;
    this.viewportHeight = window.innerHeight;
    this.pointerX = window.innerWidth * 0.5;
    this.pointerY = window.innerHeight * 0.55;
    this.visible = false;
    this.isPressed = false;
    this.depthFactor = 0.3;
    this.zoomScale = 1.0;

    // Tactile press-down + lift spring animation (for Cat Paw, Dog Paw, Stamps)
    this._tapAnimProgress = 1.0; // 0..1 active, >=1 idle
    this._tapAnimDuration = 0.24; // seconds

    // Temporary cursor suppression while a 3D world-space stamp animates at the click spot
    this._suppressTimer = 0.0;
    this._suppressOrigin = null;
    this._suppressFade = 1.0;
    this._nightAmount = 0.0;

    this._needsToolRender = true;
    this._lastPoseKey = '';

    this._updateQuadTransform();
  }

  setZoom(zoomValue) {
    const clamped = THREE.MathUtils.clamp(zoomValue, 0.48, 1.60);
    if (Math.abs(clamped - this.zoomScale) < 0.0005) return;
    this.zoomScale = clamped;
    this._updateQuadTransform();
  }

  setNight(value) {
    const v = THREE.MathUtils.clamp(value, 0, 1);
    this._nightAmount = v;
    this.overlayMaterial.uniforms.uShadowColor.value.set(
      THREE.MathUtils.lerp(0.46, 0.14, v),
      THREE.MathUtils.lerp(0.54, 0.16, v),
      THREE.MathUtils.lerp(0.66, 0.32, v)
    );
    this.overlayMaterial.uniforms.uShadowAlpha.value = THREE.MathUtils.lerp(0.30, 0.42, v);
  }

  setTool(toolId) {
    if (!this.models[toolId] || toolId === this.activeToolId) return;
    this.activeModel.visible = false;
    this.activeToolId = toolId;
    this.activeModel = this.models[toolId];
    this.activeModel.visible = true;
    this._tapAnimProgress = 1.0;
    this._suppressTimer = 0.0;
    this._suppressOrigin = null;
    this._suppressFade = 1.0;
    this._lastPoseKey = '';
    this._needsToolRender = true;
    this._updatePose();
    this._updateQuadTransform();
  }

  /**
   * Briefly hides the 2D hover cursor right at the click spot while a 3D world-space
   * stamp animation plays so the user sees only the crisp animated stamp (never doubled).
   */
  suppressBriefly(seconds, originX, originY) {
    this._suppressTimer = seconds;
    this._suppressOrigin = { x: originX, y: originY };
    this._suppressFade = 0.0;
    this.overlayMaterial.uniforms.uOpacity.value = 0.0;
  }

  /**
   * Triggers a crisp press-down-and-lift physical stamp animation (used by Cat Paw,
   * Dog Paw, Pigeon Stamp, and Snow Sculptures).
   */
  triggerTapAnimation() {
    this._tapAnimProgress = 0.0;
    this._needsToolRender = true;
  }

  setState({ x, y, visible, isPressed, depthFactor }) {
    if (typeof x === 'number') this.pointerX = x;
    if (typeof y === 'number') this.pointerY = y;
    if (typeof visible === 'boolean') this.visible = visible;
    if (typeof isPressed === 'boolean') this.isPressed = isPressed;
    if (typeof depthFactor === 'number') this.depthFactor = depthFactor;

    if (this._suppressTimer > 0 && this._suppressOrigin) {
      const moved = Math.hypot(
        this.pointerX - this._suppressOrigin.x,
        this.pointerY - this._suppressOrigin.y
      );
      if (moved > 36) {
        this._suppressTimer = 0.0;
        this._suppressOrigin = null;
      }
    }

    this._updatePose();
    this._updateQuadTransform();
  }

  update(dt) {
    if (this._tapAnimProgress < 1.0) {
      this._tapAnimProgress = Math.min(1.0, this._tapAnimProgress + dt / this._tapAnimDuration);
      this._needsToolRender = true;
      this._updatePose();
    }

    if (this._suppressTimer > 0) {
      this._suppressTimer = Math.max(0, this._suppressTimer - dt);
      this._suppressFade = 0.0;
      this.overlayMaterial.uniforms.uOpacity.value = 0.0;
    } else if (this._suppressFade < 1.0) {
      this._suppressFade = Math.min(1.0, this._suppressFade + dt / 0.14);
      this.overlayMaterial.uniforms.uOpacity.value = this.visible ? this._suppressFade : 0.0;
    }
  }

  _getTapDipAmount() {
    if (this._tapAnimProgress >= 1.0) return 0.0;
    const t = this._tapAnimProgress;
    // Fast downward press (0..0.32), then smooth buoyant lift back up (0.32..1.0)
    if (t < 0.32) {
      const k = t / 0.32;
      return Math.sin(k * Math.PI * 0.5);
    }
    const k = (t - 0.32) / 0.68;
    return Math.cos(k * Math.PI * 0.5);
  }

  _updatePose() {
    const meta = this.activeModel.userData;
    const rig = meta.rig;
    const normX = THREE.MathUtils.clamp(
      (this.pointerX / Math.max(this.viewportWidth, 1)) * 2 - 1,
      -1,
      1
    );

    const tapDip = this._getTapDipAmount();
    const pressFactor = Math.max(this.isPressed ? 1.0 : 0.0, tapDip);

    const pressPitch = pressFactor * (meta.hasTapBounce ? 0.22 : 0.14);
    const pressDipY = -pressFactor * (meta.hasTapBounce ? 0.24 : 0.10);
    const pressScale = meta.hasTapBounce ? 1.0 - pressFactor * 0.06 : 1.0;
    const yawOffset = normX * 0.12;

    rig.rotation.set(
      meta.baseRot.x + pressPitch,
      meta.baseRot.y + yawOffset,
      meta.baseRot.z - pressFactor * 0.05
    );
    rig.position.set(meta.basePos.x, meta.basePos.y + pressDipY, meta.basePos.z);
    rig.scale.setScalar(pressScale);

    // Shadow smoothly tightens & deepens as the tool presses onto snow
    const sOffX = THREE.MathUtils.lerp(0.088, 0.036, pressFactor);
    const sOffY = THREE.MathUtils.lerp(0.104, 0.044, pressFactor);
    const baseShadowAlpha = THREE.MathUtils.lerp(0.30, 0.42, this._nightAmount);
    const sAlpha = THREE.MathUtils.lerp(baseShadowAlpha, baseShadowAlpha + 0.08, pressFactor);
    const sBlur = THREE.MathUtils.lerp(0.032, 0.018, pressFactor);

    this.overlayMaterial.uniforms.uShadowOffset.value.set(sOffX, sOffY);
    this.overlayMaterial.uniforms.uShadowAlpha.value = sAlpha;
    this.overlayMaterial.uniforms.uBlurRadius.value = sBlur;
    this.overlayMaterial.uniforms.uOpacity.value = this.visible ? this._suppressFade : 0.0;

    const poseKey = `${this.activeToolId}_${Math.round(pressFactor * 20)}_${Math.round(normX * 20)}`;
    if (poseKey !== this._lastPoseKey) {
      this._lastPoseKey = poseKey;
      this._needsToolRender = true;
    }
  }

  _updateQuadTransform() {
    const meta = this.activeModel.userData;
    const depthScale = THREE.MathUtils.lerp(1.02, 0.74, this.depthFactor);
    const quadSize = Math.round((meta.baseSize || 138) * depthScale * this.zoomScale);

    const tipAnchorOffsetX = quadSize * meta.anchorX + 2;
    const tipAnchorOffsetY = quadSize * meta.anchorY + 2;

    const screenX = this.pointerX + tipAnchorOffsetX;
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
    if (!this.visible || this._suppressFade <= 0.005) return;

    const prevTarget = this.renderer.getRenderTarget();
    const prevAutoClear = this.renderer.autoClear;
    const prevClearColor = new THREE.Color();
    this.renderer.getClearColor(prevClearColor);
    const prevClearAlpha = this.renderer.getClearAlpha();

    if (this._needsToolRender) {
      this.renderer.setRenderTarget(this.cursorRT);
      this.renderer.setClearColor(0x000000, 0);
      this.renderer.autoClear = true;
      this.renderer.render(this.toolScene, this.toolCamera);
      this._needsToolRender = false;
    }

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
    Object.values(this.models).forEach((group) => {
      group.traverse((obj) => {
        if (obj.isMesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else if (obj.material) obj.material.dispose();
        }
      });
    });
  }
}

// ============================================================================
// SNOW-CLIP MOLDED 3D SCULPTURES (Plump packed-snow Pigeon & Dino + Clip Animation)
// ============================================================================
const PACKED_SNOW_VERTEX_SHADER = /* glsl */ `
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
`;

const PACKED_SNOW_FRAGMENT_SHADER = /* glsl */ `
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
`;

function createPackedSnowMaterial() {
  return new THREE.ShaderMaterial({
    vertexShader: PACKED_SNOW_VERTEX_SHADER,
    fragmentShader: PACKED_SNOW_FRAGMENT_SHADER,
    uniforms: {
      uNight: { value: 0 },
    },
  });
}

/**
 * Adds a subtle organic snow-press jitter to low-poly geometry vertices so
 * molded snow creatures look authentically compacted from real snow, never slick plastic.
 */
function softenSnowGeo(geo, amount = 0.016) {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const h = Math.sin(x * 19.7 + y * 27.3 + z * 31.1) * 43758.5453;
    const n = (h - Math.floor(h) - 0.5) * 2.0;
    const len = Math.hypot(x, y, z) || 1;
    pos.setXYZ(i, x + (x / len) * n * amount, y + (y / len) * n * amount, z + (z / len) * n * amount);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a plump, chubby low-poly packed-snow Pigeon that looks pressed out of a snow clip!
 */
function createMoldedSnowPigeon(snowMat) {
  const group = new THREE.Group();

  // Chubby rounded snow belly/body sitting stably on snow (inspired by snowball-clip birds!)
  const bodyGeo = softenSnowGeo(new THREE.SphereGeometry(0.45, 11, 8), 0.018);
  const body = new THREE.Mesh(bodyGeo, snowMat);
  body.scale.set(1.18, 0.86, 0.94);
  body.position.set(0.05, 0.34, 0);
  group.add(body);

  // Plump rounded chest smoothly joining head
  const chestGeo = softenSnowGeo(new THREE.SphereGeometry(0.32, 10, 7), 0.014);
  const chest = new THREE.Mesh(chestGeo, snowMat);
  chest.scale.set(0.95, 1.04, 0.92);
  chest.position.set(-0.24, 0.44, 0);
  group.add(chest);

  // Cute round molded snow head
  const headGeo = softenSnowGeo(new THREE.SphereGeometry(0.28, 10, 8), 0.012);
  const head = new THREE.Mesh(headGeo, snowMat);
  head.scale.set(1.02, 0.98, 0.96);
  head.position.set(-0.28, 0.78, 0);
  group.add(head);

  // Softly blunted snow-molded beak pointing left
  const beakGeo = new THREE.ConeGeometry(0.095, 0.22, 6);
  beakGeo.rotateZ(Math.PI / 2 + 0.14);
  const beak = new THREE.Mesh(beakGeo, snowMat);
  beak.position.set(-0.58, 0.76, 0);
  group.add(beak);

  // Adorable embossed molded snow eye bumps (just like snowball-clip birds!)
  const eyeGeo = new THREE.SphereGeometry(0.052, 7, 5);
  const eyeL = new THREE.Mesh(eyeGeo, snowMat);
  eyeL.position.set(-0.44, 0.84, 0.18);
  group.add(eyeL);
  const eyeR = eyeL.clone();
  eyeR.position.z = -0.18;
  group.add(eyeR);

  // Soft sculpted folded snow wings hugging both flanks
  const wingGeo = softenSnowGeo(new THREE.SphereGeometry(0.28, 9, 6), 0.012);
  const wingL = new THREE.Mesh(wingGeo, snowMat);
  wingL.scale.set(1.26, 0.64, 0.44);
  wingL.position.set(0.10, 0.39, 0.36);
  wingL.rotation.set(0.12, -0.18, -0.22);
  group.add(wingL);

  const wingR = wingL.clone();
  wingR.position.z = -0.36;
  wingR.rotation.set(-0.12, 0.18, -0.22);
  group.add(wingR);

  // Plump upturned molded snow tail
  const tailGeo = softenSnowGeo(new THREE.ConeGeometry(0.22, 0.46, 7), 0.014);
  tailGeo.rotateZ(-Math.PI / 2 + 0.32);
  const tail = new THREE.Mesh(tailGeo, snowMat);
  tail.scale.set(1.0, 0.72, 0.92);
  tail.position.set(0.62, 0.36, 0);
  group.add(tail);

  return group;
}

/**
 * Builds a plump, adorable low-poly packed-snow Dinosaur pressed from a snow clip!
 */
function createMoldedSnowDino(snowMat) {
  const group = new THREE.Group();

  // Chunky plump packed-snow torso
  const torsoGeo = softenSnowGeo(new THREE.SphereGeometry(0.42, 11, 8), 0.018);
  const torso = new THREE.Mesh(torsoGeo, snowMat);
  torso.scale.set(1.26, 0.84, 0.88);
  torso.position.set(0.04, 0.46, 0);
  group.add(torso);

  // 4 sturdy chunky rounded snow legs planted firmly into the snow
  const legGeo = softenSnowGeo(new THREE.CylinderGeometry(0.12, 0.145, 0.36, 7), 0.010);
  const legPositions = [
    [-0.24, 0.17,  0.17],
    [-0.24, 0.17, -0.17],
    [ 0.28, 0.17,  0.17],
    [ 0.28, 0.17, -0.17],
  ];
  for (const [lx, ly, lz] of legPositions) {
    const leg = new THREE.Mesh(legGeo, snowMat);
    leg.position.set(lx, ly, lz);
    group.add(leg);
  }

  // Thick curved packed-snow neck
  const neckGeo = softenSnowGeo(new THREE.CylinderGeometry(0.155, 0.24, 0.58, 8), 0.014);
  const neck = new THREE.Mesh(neckGeo, snowMat);
  neck.position.set(-0.38, 0.82, 0);
  neck.rotation.z = 0.26;
  group.add(neck);

  // Plump friendly rounded snow dino head + snout + cute eye bumps
  const headGeo = softenSnowGeo(new THREE.SphereGeometry(0.22, 10, 7), 0.012);
  const head = new THREE.Mesh(headGeo, snowMat);
  head.scale.set(1.25, 0.92, 0.92);
  head.position.set(-0.56, 1.09, 0);
  group.add(head);

  const snoutGeo = softenSnowGeo(new THREE.SphereGeometry(0.15, 8, 6), 0.010);
  const snout = new THREE.Mesh(snoutGeo, snowMat);
  snout.scale.set(1.15, 0.82, 0.86);
  snout.position.set(-0.78, 1.05, 0);
  group.add(snout);

  const eyeGeo = new THREE.SphereGeometry(0.045, 7, 5);
  const eyeL = new THREE.Mesh(eyeGeo, snowMat);
  eyeL.position.set(-0.62, 1.15, 0.16);
  group.add(eyeL);
  const eyeR = eyeL.clone();
  eyeR.position.z = -0.16;
  group.add(eyeR);

  // Plump sweeping snow tail
  const tailGeo = softenSnowGeo(new THREE.ConeGeometry(0.24, 0.78, 8), 0.015);
  tailGeo.rotateZ(-Math.PI / 2 - 0.14);
  const tail = new THREE.Mesh(tailGeo, snowMat);
  tail.scale.set(1.0, 0.86, 0.86);
  tail.position.set(0.72, 0.36, 0);
  group.add(tail);

  // Cute row of softly molded rounded snow dorsal bumps down neck, back & tail
  const bumpGeo = new THREE.SphereGeometry(0.082, 7, 5);
  const bumpPositions = [
    [-0.36, 1.00],
    [-0.24, 0.82],
    [-0.02, 0.79],
    [ 0.24, 0.74],
    [ 0.50, 0.58],
  ];
  for (const [bx, by] of bumpPositions) {
    const bump = new THREE.Mesh(bumpGeo, snowMat);
    bump.scale.set(1.0, 1.12, 0.72);
    bump.position.set(bx, by, 0);
    group.add(bump);
  }

  return group;
}

/**
 * Clips a group of 3D meshes along the local z = 0 plane (Sutherland-Hodgman)
 * to produce an exact hollow clamshell half-mold (+Z or -Z) matching the
 * sculpted Pigeon or Dinosaur silhouette with subtle mold wall thickness.
 */
function buildClippedHalfShellGeometry(templateGroup, sideSign, inflateScale = 1.09) {
  templateGroup.updateMatrixWorld(true);
  const outPositions = [];
  const EPS = 1e-5;

  const isInside = (v) => v[2] * sideSign >= -EPS;
  const intersectZ0 = (a, b) => {
    const dz = b[2] - a[2];
    const t = Math.abs(dz) > 1e-7 ? -a[2] / dz : 0.5;
    return [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t,
      0,
    ];
  };

  // Compute approximate center for uniform outward mold-shell inflation
  const box = new THREE.Box3().setFromObject(templateGroup);
  const center = new THREE.Vector3();
  box.getCenter(center);

  templateGroup.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry) return;
    const raw = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry.clone();
    raw.applyMatrix4(obj.matrixWorld);

    const pos = raw.attributes.position;
    // Slightly inflate around creature center so the mold shell wraps cleanly outside the snow figure
    for (let i = 0; i < pos.count; i++) {
      const x = center.x + (pos.getX(i) - center.x) * inflateScale;
      const y = center.y + (pos.getY(i) - center.y) * inflateScale;
      const z = pos.getZ(i) * (inflateScale + 0.05);
      pos.setXYZ(i, x, y, z);
    }

    for (let i = 0; i < pos.count; i += 3) {
      const tri = [
        [pos.getX(i), pos.getY(i), pos.getZ(i)],
        [pos.getX(i + 1), pos.getY(i + 1), pos.getZ(i + 1)],
        [pos.getX(i + 2), pos.getY(i + 2), pos.getZ(i + 2)],
      ];

      const poly = [];
      for (let e = 0; e < 3; e++) {
        const curr = tri[e];
        const next = tri[(e + 1) % 3];
        const currIn = isInside(curr);
        const nextIn = isInside(next);
        if (currIn && nextIn) {
          poly.push(next);
        } else if (currIn && !nextIn) {
          poly.push(intersectZ0(curr, next));
        } else if (!currIn && nextIn) {
          poly.push(intersectZ0(curr, next));
          poly.push(next);
        }
      }

      if (poly.length >= 3) {
        for (let k = 1; k < poly.length - 1; k++) {
          outPositions.push(
            poly[0][0], poly[0][1], poly[0][2],
            poly[k][0], poly[k][1], poly[k][2],
            poly[k + 1][0], poly[k + 1][1], poly[k + 1][2]
          );
        }
      }
    }

    raw.dispose();
  });

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(outPositions, 3));
  merged.computeVertexNormals();
  return merged;
}

/**
 * Builds an animated two-half hinged scissor Snow Clip (雪夹子) whose molded
 * half-shells match the EXACT sculpted Pigeon or Dinosaur shape, paired with
 * curved ribbed ergonomic scissor handles and a central hinge pin.
 */
function createSnowClipRig(type, cachedShells) {
  const isDino = type === 'snowDino';
  const shellColor = isDino ? 0x628ea8 : 0x7398c2; // Soft winter blue-gray / teal-blue clip
  const innerColor = isDino ? 0x486d85 : 0x55779e;
  const pinColor = 0xe8eff8;

  const outerMat = new THREE.MeshStandardMaterial({
    color: shellColor,
    roughness: 0.36,
    metalness: 0.04,
    flatShading: true,
    transparent: true,
    opacity: 1.0,
    side: THREE.FrontSide,
  });

  const innerMat = new THREE.MeshStandardMaterial({
    color: innerColor,
    roughness: 0.56,
    metalness: 0.02,
    flatShading: true,
    transparent: true,
    opacity: 1.0,
    side: THREE.BackSide,
  });

  const pinMat = new THREE.MeshStandardMaterial({
    color: pinColor,
    roughness: 0.45,
    flatShading: true,
    transparent: true,
    opacity: 1.0,
  });

  const root = new THREE.Group();
  // Hinge sits cleanly behind the creature's tail so the matching animal shells swing open from the front!
  const pivotX = isDino ? 1.10 : 0.94;
  const pivotY = isDino ? 0.46 : 0.40;

  const buildHalf = (sideSign, shellGeo) => {
    const arm = new THREE.Group();
    arm.position.set(pivotX, pivotY, 0);

    // 1. Exact sculpted animal half-shell mold cavity (outer molded shell + hollow concave interior)
    const shellHolder = new THREE.Group();
    shellHolder.position.set(-pivotX, -pivotY, sideSign * 0.012);
    const outerMesh = new THREE.Mesh(shellGeo, outerMat);
    const innerMesh = new THREE.Mesh(shellGeo, innerMat);
    shellHolder.add(outerMesh, innerMesh);
    arm.add(shellHolder);

    // 2. Molded connecting lug joining the back of the animal shell to the central scissor hinge
    const lugLen = isDino ? 0.34 : 0.30;
    const lug = new THREE.Mesh(new THREE.BoxGeometry(lugLen, 0.14, 0.09), outerMat);
    lug.position.set(-lugLen * 0.52, -0.02, sideSign * 0.06);
    arm.add(lug);

    // Hinge collar ring around the pivot pin
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.09, 8), outerMat);
    collar.position.set(0, sideSign * 0.05, 0);
    arm.add(collar);

    // 3. Curved ergonomic ribbed scissor handle (2 gently angled segments + tactile grip ribs + end stop)
    const hSeg1 = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.14, 0.09), outerMat);
    hSeg1.position.set(0.32, 0.01, -sideSign * 0.12);
    hSeg1.rotation.y = sideSign * 0.24;
    arm.add(hSeg1);

    const hSeg2 = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.13, 0.09), outerMat);
    hSeg2.position.set(0.92, 0.02, -sideSign * 0.28);
    hSeg2.rotation.y = sideSign * 0.12;
    arm.add(hSeg2);

    // Subtle molded grip ribs along the outer scissor handle (just like real snowball clips!)
    for (let r = 0; r < 4; r++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.16, 0.115), outerMat);
      rib.position.set(0.68 + r * 0.14, 0.02, -sideSign * (0.24 + r * 0.022));
      rib.rotation.y = sideSign * 0.12;
      arm.add(rib);
    }

    // Rounded handle grip end tab
    const gripEnd = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.20, 0.13), outerMat);
    gripEnd.position.set(1.26, 0.02, -sideSign * 0.33);
    arm.add(gripEnd);

    return arm;
  };

  const frontHalf = buildHalf(1, cachedShells.front);
  const backHalf = buildHalf(-1, cachedShells.back);
  root.add(frontHalf, backHalf);

  // Central hinge pivot pin
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.30, 8), pinMat);
  pin.position.set(pivotX, pivotY, 0);
  root.add(pin);

  return {
    root,
    frontHalf,
    backHalf,
    materials: [outerMat, innerMat, pinMat],
  };
}

/**
 * Manages plump snow-clip molded 3D Pigeon & Dino sculptures with animated
 * anatomy-matched scissor snow-clip clamping transitions and snow-powder puff particles.
 */
export class SnowSculptureManager {
  constructor(scene) {
    this.scene = scene;
    this.sculptures = [];
    this.stashed = [];
    this.activeClips = [];
    this.activeStamps = [];
    this.shadowMats = new Set();

    this.nightAmount = 0;
    this._dayShadowColor = new THREE.Color(0x8ea3be);
    this._nightShadowColor = new THREE.Color(0x28305c);

    this.packedSnowMat = createPackedSnowMaterial();

    // Pre-compute and cache exact matching clamshell half-mold geometries ONCE at startup!
    const tmpPigeon = createMoldedSnowPigeon(this.packedSnowMat);
    const tmpDino = createMoldedSnowDino(this.packedSnowMat);
    this.cachedClipShells = {
      snowPigeon: {
        front: buildClippedHalfShellGeometry(tmpPigeon, 1, 1.10),
        back: buildClippedHalfShellGeometry(tmpPigeon, -1, 1.10),
      },
      snowDino: {
        front: buildClippedHalfShellGeometry(tmpDino, 1, 1.10),
        back: buildClippedHalfShellGeometry(tmpDino, -1, 1.10),
      },
    };
    tmpPigeon.traverse((o) => {
      if (o.isMesh && o.geometry) o.geometry.dispose();
    });
    tmpDino.traverse((o) => {
      if (o.isMesh && o.geometry) o.geometry.dispose();
    });

    // Pre-cache world-space low-poly Pigeon Stamp geometries ONCE so rapid stamping is 60fps & GC-free
    this.cachedStampGeos = {
      knob: new THREE.IcosahedronGeometry(0.28, 1),
      stem: makeFacetedLimb(0.14, 0.25, 0.56, 7),
      block: new THREE.BoxGeometry(1.06, 0.30, 0.84),
      pad: new THREE.BoxGeometry(0.98, 0.14, 0.76),
      badge: new THREE.BoxGeometry(0.38, 0.16, 0.055),
    };

    // Soft blue-gray ground contact shadow offset bottom-right
    this.shadowGeo = new THREE.CircleGeometry(0.58, 16);
    this.shadowGeo.rotateX(-Math.PI / 2);
    this.shadowMat = new THREE.MeshBasicMaterial({
      color: 0x8ea3be,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    });

    // Shared tiny cube geometry for crisp pixelated snow-powder puffs during clamping & stamping
    this.puffGeo = new THREE.BoxGeometry(0.075, 0.075, 0.075);
  }

  setNight(value) {
    const v = THREE.MathUtils.clamp(value, 0, 1);
    this.nightAmount = v;
    this.packedSnowMat.uniforms.uNight.value = v;
    this.shadowMat.color.copy(this._dayShadowColor).lerp(this._nightShadowColor, v);
    for (const mat of this.shadowMats) {
      mat.color.copy(this.shadowMat.color);
    }
  }

  /**
   * Starts a punchy, silky 60fps 3D stamp transition at world (x, z):
   * 1) Anticipation lift up  2) Brief apex cadence pause  3) Brisk downward strike
   *    -> invokes onStampImpact() right as the pad hits snow!
   * 4) Tactile press-in hold  5) Smooth curved arc lift-off fading smoothly to transparent.
   */
  placePigeonStamp(worldX, worldZ, onStampImpact) {
    const group = new THREE.Group();
    group.position.set(worldX, 0, worldZ);

    const makeStampMat = (color, roughness) =>
      new THREE.MeshStandardMaterial({
        color,
        roughness,
        metalness: 0.02,
        flatShading: true,
        transparent: true,
        opacity: 0.72,
      });

    const woodMat = makeStampMat(0xb98558, 0.78);
    const woodDarkMat = makeStampMat(0x8c603c, 0.82);
    const mountBlueMat = makeStampMat(0x637f9f, 0.80);
    const rubberMat = makeStampMat(0x45566c, 0.88);
    const embossMat = makeStampMat(0xcad7e6, 0.72);
    const stampMaterials = [woodMat, woodDarkMat, mountBlueMat, rubberMat, embossMat];

    // Pivot sits at the bottom center of the rubber pad (y = 0 touches snow cleanly)
    const stampRig = new THREE.Group();
    const g = this.cachedStampGeos;

    const knob = new THREE.Mesh(g.knob, woodMat);
    knob.position.set(0, 1.14, 0);
    stampRig.add(knob);

    const stem = new THREE.Mesh(g.stem, woodDarkMat);
    stem.position.set(0, 0.72, 0);
    stampRig.add(stem);

    const block = new THREE.Mesh(g.block, mountBlueMat);
    block.position.set(0, 0.29, 0);
    stampRig.add(block);

    const pad = new THREE.Mesh(g.pad, rubberMat);
    pad.position.set(0, 0.07, 0);
    stampRig.add(pad);

    const badge = new THREE.Mesh(g.badge, embossMat);
    badge.position.set(0, 0.29, 0.43);
    stampRig.add(badge);

    stampRig.traverse((obj) => {
      if (obj.isMesh) obj.renderOrder = 7;
    });
    stampRig.position.set(0, 0.28, 0);
    stampRig.rotation.set(0.04, -0.24, 0.05);
    group.add(stampRig);

    // Dynamic ground contact shadow tracking the stamp height
    const shadowMat = this.shadowMat.clone();
    shadowMat.color.copy(this.shadowMat.color);
    shadowMat.opacity = 0.16;
    this.shadowMats.add(shadowMat);
    const shadow = new THREE.Mesh(this.shadowGeo, shadowMat);
    shadow.scale.set(1.15, 1.0, 0.90);
    shadow.position.set(0.16, 0.012, 0.16);
    shadow.renderOrder = 2;
    group.add(shadow);

    // Subtle crisp snow-powder puffs bursting right on stamp impact
    const puffMat = new THREE.MeshBasicMaterial({
      color: 0xf7faff,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    const puffs = [];
    for (let i = 0; i < 10; i++) {
      const m = new THREE.Mesh(this.puffGeo, puffMat);
      m.visible = false;
      m.renderOrder = 8;
      const angle = (i / 10) * Math.PI * 2 + (i % 2) * 0.18;
      const speed = 0.58 + (i % 3) * 0.24;
      group.add(m);
      puffs.push({
        mesh: m,
        vx: Math.cos(angle) * speed,
        vy: 0.68 + (i % 3) * 0.28,
        vz: Math.sin(angle) * speed,
      });
    }

    this.scene.add(group);

    this.activeStamps.push({
      group,
      stampRig,
      stampMaterials,
      shadow,
      shadowMat,
      puffMat,
      puffs,
      onStampImpact,
      impacted: false,
      elapsed: 0,
      duration: 0.86,
    });
  }

  /**
   * Starts an anatomy-matched hinged snow-clip clamping animation at world (x, z)
   * that squeezes snow into a plump 3D Snow Pigeon or Snow Dino and opens to reveal it!
   */
  placeSculpture(type, worldX, worldZ, onClampImpact) {
    const group = new THREE.Group();
    group.position.set(worldX, 0, worldZ);
    group.rotation.y = -0.22;

    // 1. Plump packed-snow sculpture (starts hidden inside clip until clamp closes!)
    const creature =
      type === 'snowDino'
        ? createMoldedSnowDino(this.packedSnowMat)
        : createMoldedSnowPigeon(this.packedSnowMat);
    const baseScale = type === 'snowDino' ? 0.94 : 0.96;
    creature.scale.setScalar(baseScale);
    creature.visible = false;
    creature.traverse((obj) => {
      if (obj.isMesh) obj.renderOrder = 4;
    });
    group.add(creature);

    // 2. Soft ground contact shadow (fades in smoothly as sculpture is formed)
    const shadowMat = this.shadowMat.clone();
    shadowMat.color.copy(this.shadowMat.color);
    shadowMat.opacity = 0.0;
    this.shadowMats.add(shadowMat);
    const shadow = new THREE.Mesh(this.shadowGeo, shadowMat);
    shadow.scale.set(type === 'snowDino' ? 1.38 : 1.15, 1.0, 0.85);
    shadow.position.set(0.14, 0.012, 0.14);
    shadow.renderOrder = 2;
    group.add(shadow);
    group.userData.shadowMat = shadowMat;

    // 3. Anatomy-matched hinged scissor Snow Clip (雪夹子) wrapping the exact Pigeon/Dino shape
    const shells = type === 'snowDino' ? this.cachedClipShells.snowDino : this.cachedClipShells.snowPigeon;
    const clip = createSnowClipRig(type, shells);
    clip.root.scale.setScalar(baseScale);
    clip.root.position.y = 1.35;
    clip.frontHalf.rotation.y = 0.64;
    clip.backHalf.rotation.y = -0.64;
    clip.root.traverse((obj) => {
      if (obj.isMesh) obj.renderOrder = 7;
    });
    group.add(clip.root);

    // 4. Snow-powder puff particles burst right when the snow clip snaps shut
    const puffMat = new THREE.MeshBasicMaterial({
      color: 0xf7faff,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    const puffs = [];
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(this.puffGeo, puffMat);
      m.visible = false;
      m.renderOrder = 8;
      const angle = (i / 12) * Math.PI * 2 + (i % 3) * 0.2;
      const speed = 0.55 + (i % 4) * 0.22;
      group.add(m);
      puffs.push({
        mesh: m,
        vx: Math.cos(angle) * speed,
        vy: 0.75 + (i % 3) * 0.35,
        vz: Math.sin(angle) * speed,
      });
    }

    this.scene.add(group);
    this.sculptures.push(group);

    this.activeClips.push({
      group,
      creature,
      baseScale,
      shadowMat,
      clip,
      puffMat,
      puffs,
      onClampImpact,
      impacted: false,
      elapsed: 0,
      duration: 0.78,
    });

    return group;
  }

  /**
   * Advances all in-progress snow-clip and pigeon-stamp animations smoothly at 60fps.
   */
  update(dt) {
    for (let i = this.activeClips.length - 1; i >= 0; i--) {
      const a = this.activeClips[i];
      a.elapsed += dt;
      const t = a.elapsed;

      // Phase 1 (0.00 - 0.17s): Open animal-shaped snow-clip swoops down into snow
      if (t < 0.17) {
        const k = t / 0.17;
        const easeOut = 1 - Math.pow(1 - k, 3);
        a.clip.root.position.y = THREE.MathUtils.lerp(1.35, 0.0, easeOut);
        a.clip.frontHalf.rotation.y = 0.64;
        a.clip.backHalf.rotation.y = -0.64;
      }
      // Phase 2 (0.17 - 0.36s): Matching half-shells SNAP SHUT packing snow!
      else if (t < 0.36) {
        const k = (t - 0.17) / 0.19;
        const ease = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        const openAngle = THREE.MathUtils.lerp(0.64, 0.0, ease);
        a.clip.root.position.y = -Math.sin(k * Math.PI) * 0.06;
        a.clip.frontHalf.rotation.y = openAngle;
        a.clip.backHalf.rotation.y = -openAngle;

        if (!a.impacted && k >= 0.72) {
          a.impacted = true;
          a.creature.visible = true;
          a.creature.scale.set(a.baseScale, a.baseScale * 0.86, a.baseScale);
          if (typeof a.onClampImpact === 'function') {
            a.onClampImpact();
          }
          for (const p of a.puffs) {
            p.mesh.visible = true;
            p.mesh.position.set(0, 0.24, 0);
          }
          a.puffMat.opacity = 0.92;
        }
      }
      // Phase 3 (0.36 - 0.57s): Matching shells swing OPEN revealing the freshly packed creature!
      else if (t < 0.57) {
        const k = (t - 0.36) / 0.21;
        const ease = 1 - Math.pow(1 - k, 3);
        const openAngle = THREE.MathUtils.lerp(0.0, 0.76, ease);
        a.clip.root.position.y = 0.0;
        a.clip.frontHalf.rotation.y = openAngle;
        a.clip.backHalf.rotation.y = -openAngle;

        const sy = THREE.MathUtils.lerp(0.86, 1.0, ease);
        a.creature.scale.set(a.baseScale, a.baseScale * sy, a.baseScale);
        a.shadowMat.opacity = 0.26 * ease;
      }
      // Phase 4 (0.57 - 0.78s): Open snow-clip lifts gracefully away & fades out
      else if (t < a.duration) {
        const k = (t - 0.57) / (a.duration - 0.57);
        const easeIn = k * k;
        a.clip.root.position.y = THREE.MathUtils.lerp(0.0, 1.45, easeIn);
        a.clip.frontHalf.rotation.y = 0.76 + k * 0.12;
        a.clip.backHalf.rotation.y = -(0.76 + k * 0.12);
        a.creature.scale.setScalar(a.baseScale);
        a.shadowMat.opacity = 0.26;

        const opacity = Math.max(0, 1 - k * 1.15);
        for (const mat of a.clip.materials) {
          mat.opacity = opacity;
        }
      }

      // Animate snow-powder burst puffs after clamp impact
      if (a.impacted) {
        const pt = Math.max(0, t - 0.30);
        const puffLife = Math.min(pt / 0.44, 1.0);
        a.puffMat.opacity = Math.max(0, (1 - puffLife) * 0.85);
        for (const p of a.puffs) {
          p.mesh.position.set(
            p.vx * pt,
            Math.max(0.03, 0.22 + p.vy * pt - 2.1 * pt * pt),
            p.vz * pt
          );
          const s = 1.0 - puffLife * 0.65;
          p.mesh.scale.setScalar(Math.max(0.01, s));
        }
      }

      if (t >= a.duration) {
        a.creature.visible = true;
        a.creature.scale.setScalar(a.baseScale);
        a.shadowMat.opacity = 0.26;
        this._disposeClipRig(a);
        this.activeClips.splice(i, 1);
      }
    }

    // === Update active Pigeon Stamp transitions ===
    for (let i = this.activeStamps.length - 1; i >= 0; i--) {
      const a = this.activeStamps[i];
      a.elapsed += dt;
      const t = a.elapsed;
      const rig = a.stampRig;

      let opacity = 1.0;
      let shadowAlpha = 0.22;
      let shadowScale = 1.0;
      let shadowShift = 0.14;

      // Beat 1 (0.00 - 0.16s): Snappy anticipation lift up & slight wind-up tilt
      if (t < 0.16) {
        const k = t / 0.16;
        const easeOut = 1 - Math.pow(1 - k, 3);
        const y = THREE.MathUtils.lerp(0.28, 1.48, easeOut);
        rig.position.set(
          THREE.MathUtils.lerp(0.0, -0.10, easeOut),
          y,
          THREE.MathUtils.lerp(0.0, -0.05, easeOut)
        );
        rig.rotation.set(
          THREE.MathUtils.lerp(0.04, -0.22, easeOut),
          -0.24,
          THREE.MathUtils.lerp(0.05, -0.15, easeOut)
        );
        const stretch = Math.sin(k * Math.PI) * 0.07;
        rig.scale.set(1 - stretch * 0.55, 1 + stretch, 1 - stretch * 0.55);

        opacity = THREE.MathUtils.lerp(0.72, 1.0, Math.min(t / 0.06, 1.0));
        shadowAlpha = THREE.MathUtils.lerp(0.20, 0.10, easeOut);
        shadowScale = THREE.MathUtils.lerp(1.05, 0.72, easeOut);
        shadowShift = THREE.MathUtils.lerp(0.14, 0.34, easeOut);
      }
      // Beat 2 (0.16 - 0.22s): Crisp apex cadence hang ("顿挫" pause before slam)
      else if (t < 0.22) {
        const k = (t - 0.16) / 0.06;
        const crest = Math.sin(k * Math.PI * 0.5);
        rig.position.set(-0.10, 1.48 + crest * 0.06, -0.05);
        rig.rotation.set(-0.22 - crest * 0.03, -0.24, -0.15 - crest * 0.02);
        rig.scale.set(0.98, 1.03, 0.98);

        shadowAlpha = 0.09;
        shadowScale = 0.70;
        shadowShift = 0.36;
      }
      // Beat 3 (0.22 - 0.32s): Fast accelerating downward strike into snow!
      else if (t < 0.32) {
        const k = (t - 0.22) / 0.10;
        const slam = Math.pow(k, 2.35);
        rig.position.set(
          THREE.MathUtils.lerp(-0.10, 0.0, slam),
          THREE.MathUtils.lerp(1.54, -0.055, slam),
          THREE.MathUtils.lerp(-0.05, 0.0, slam)
        );
        rig.rotation.set(
          THREE.MathUtils.lerp(-0.25, 0.0, slam),
          -0.24,
          THREE.MathUtils.lerp(-0.17, 0.0, slam)
        );
        const speedStretch = Math.sin(k * Math.PI) * 0.09;
        rig.scale.set(1 - speedStretch * 0.45, 1 + speedStretch, 1 - speedStretch * 0.45);

        shadowAlpha = THREE.MathUtils.lerp(0.09, 0.30, slam);
        shadowScale = THREE.MathUtils.lerp(0.70, 1.18, slam);
        shadowShift = THREE.MathUtils.lerp(0.36, 0.08, slam);
      }
      // Beat 4 (0.32 - 0.46s): Tactile press hold & damped squash-settle ("顿挫"按实)
      else if (t < 0.46) {
        if (!a.impacted) {
          this._triggerStampImpact(a);
        }
        const k = (t - 0.32) / 0.14;
        const settle = 1 - Math.pow(1 - k, 3);
        // Damped squash impulse right at impact that rebounds cleanly into firm press
        const squash = (1 - settle) * 0.15;
        rig.position.set(0.0, THREE.MathUtils.lerp(-0.055, -0.02, settle), 0.0);
        rig.rotation.set(0.0, -0.24, Math.sin(k * Math.PI) * 0.03);
        rig.scale.set(1 + squash * 0.72, 1 - squash, 1 + squash * 0.72);

        shadowAlpha = 0.30;
        shadowScale = THREE.MathUtils.lerp(1.22, 1.14, settle);
        shadowShift = 0.08;
      }
      // Beat 5 (0.46 - 0.86s): Silky curved arc lift-off + gradual fade to transparent
      else if (t < a.duration) {
        if (!a.impacted) {
          this._triggerStampImpact(a);
        }
        const k = (t - 0.46) / (a.duration - 0.46);
        const smoothK = k * k * (3 - 2 * k);

        // Parabolic 3D lifting arc: rises swiftly at first while sweeping smoothly to upper-right-back
        const arcX = 0.98 * Math.pow(k, 1.38);
        const arcY = -0.02 + 2.02 * (1 - Math.pow(1 - k, 2.25));
        const arcZ = -0.34 * Math.pow(k, 1.45);
        rig.position.set(arcX, arcY, arcZ);

        // Natural wrist follow-through tilt along the exit arc
        rig.rotation.set(
          -0.16 * Math.sin(k * Math.PI * 0.85),
          -0.24 + 0.34 * smoothK,
          -0.46 * smoothK
        );
        const liftStretch = Math.sin(Math.min(k * 2.2, 1.0) * Math.PI) * 0.04;
        rig.scale.set(1 - liftStretch * 0.4, 1 + liftStretch, 1 - liftStretch * 0.4);

        // Hold crisp briefly as it reveals the fresh pigeon imprint, then fade smoothly to 0
        const fadeT = THREE.MathUtils.clamp((k - 0.14) / 0.84, 0, 1);
        opacity = 1.0 - fadeT * fadeT * (3 - 2 * fadeT);

        const sFade = THREE.MathUtils.clamp(k / 0.55, 0, 1);
        shadowAlpha = 0.30 * (1 - sFade * sFade);
        shadowScale = THREE.MathUtils.lerp(1.14, 0.62, sFade);
        shadowShift = THREE.MathUtils.lerp(0.08, 0.38, sFade);
      }

      // Apply opacity & shadow transforms
      for (const mat of a.stampMaterials) {
        mat.opacity = opacity;
      }
      a.shadowMat.opacity = shadowAlpha;
      a.shadow.scale.set(1.15 * shadowScale, 1.0, 0.90 * shadowScale);
      a.shadow.position.set(shadowShift + rig.position.x * 0.45, 0.012, shadowShift + rig.position.z * 0.35);

      // Animate radial snow-powder puffs after stamp impact
      if (a.impacted) {
        const pt = Math.max(0, t - 0.32);
        const puffLife = Math.min(pt / 0.40, 1.0);
        a.puffMat.opacity = Math.max(0, (1 - puffLife) * 0.82);
        for (const p of a.puffs) {
          p.mesh.position.set(
            p.vx * pt,
            Math.max(0.025, 0.12 + p.vy * pt - 2.3 * pt * pt),
            p.vz * pt
          );
          const s = 1.0 - puffLife * 0.68;
          p.mesh.scale.setScalar(Math.max(0.01, s));
        }
      }

      if (t >= a.duration) {
        if (!a.impacted) {
          this._triggerStampImpact(a);
        }
        this._disposeStampAnim(a);
        this.activeStamps.splice(i, 1);
      }
    }
  }

  _triggerStampImpact(anim) {
    anim.impacted = true;
    if (typeof anim.onStampImpact === 'function') {
      anim.onStampImpact();
    }
    for (const p of anim.puffs) {
      p.mesh.visible = true;
      p.mesh.position.set(0, 0.12, 0);
    }
    anim.puffMat.opacity = 0.86;
  }

  _disposeStampAnim(anim) {
    this.scene.remove(anim.group);
    for (const mat of anim.stampMaterials) {
      mat.dispose();
    }
    this.shadowMats.delete(anim.shadowMat);
    anim.shadowMat.dispose();
    anim.puffMat.dispose();
  }

  finishAllAnimations() {
    for (const a of this.activeClips) {
      if (!a.impacted) {
        a.impacted = true;
        if (typeof a.onClampImpact === 'function') {
          a.onClampImpact();
        }
      }
      a.creature.visible = true;
      a.creature.scale.setScalar(a.baseScale);
      a.shadowMat.opacity = 0.26;
      this._disposeClipRig(a);
    }
    this.activeClips.length = 0;

    for (const a of this.activeStamps) {
      if (!a.impacted) {
        a.impacted = true;
        if (typeof a.onStampImpact === 'function') {
          a.onStampImpact();
        }
      }
      this._disposeStampAnim(a);
    }
    this.activeStamps.length = 0;
  }

  _disposeClipRig(anim) {
    const sharedGeos = new Set([
      this.cachedClipShells.snowPigeon.front,
      this.cachedClipShells.snowPigeon.back,
      this.cachedClipShells.snowDino.front,
      this.cachedClipShells.snowDino.back,
    ]);
    anim.group.remove(anim.clip.root);
    anim.clip.root.traverse((obj) => {
      if (obj.isMesh && obj.geometry && !sharedGeos.has(obj.geometry)) {
        obj.geometry.dispose();
      }
    });
    for (const mat of anim.clip.materials) mat.dispose();
    for (const p of anim.puffs) {
      anim.group.remove(p.mesh);
    }
    anim.puffMat.dispose();
  }

  _disposeGroup(group) {
    group.traverse((obj) => {
      if (obj.isMesh && obj.geometry && obj.geometry !== this.shadowGeo && obj.geometry !== this.puffGeo) {
        obj.geometry.dispose();
      }
    });
    if (group.userData && group.userData.shadowMat) {
      this.shadowMats.delete(group.userData.shadowMat);
      group.userData.shadowMat.dispose();
    }
  }

  stashAll() {
    this.finishAllAnimations();
    this.discardStash();
    for (const group of this.sculptures) {
      this.scene.remove(group);
      this.stashed.push(group);
    }
    this.sculptures.length = 0;
  }

  restoreStash() {
    this.finishAllAnimations();
    for (const group of this.sculptures) {
      this.scene.remove(group);
      this._disposeGroup(group);
    }
    this.sculptures.length = 0;

    for (const group of this.stashed) {
      this.scene.add(group);
      this.sculptures.push(group);
    }
    this.stashed.length = 0;
  }

  discardStash() {
    for (const group of this.stashed) {
      this._disposeGroup(group);
    }
    this.stashed.length = 0;
  }

  hasStash() {
    return this.stashed.length > 0;
  }

  clear() {
    for (const anim of this.activeClips) {
      this._disposeClipRig(anim);
    }
    this.activeClips.length = 0;

    for (const anim of this.activeStamps) {
      this._disposeStampAnim(anim);
    }
    this.activeStamps.length = 0;

    for (const group of this.sculptures) {
      this.scene.remove(group);
      this._disposeGroup(group);
    }
    this.sculptures.length = 0;
    this.discardStash();
  }

  dispose() {
    this.clear();
    this.cachedClipShells.snowPigeon.front.dispose();
    this.cachedClipShells.snowPigeon.back.dispose();
    this.cachedClipShells.snowDino.front.dispose();
    this.cachedClipShells.snowDino.back.dispose();
    Object.values(this.cachedStampGeos).forEach((geo) => geo.dispose());
    this.packedSnowMat.dispose();
    this.shadowGeo.dispose();
    this.shadowMat.dispose();
    this.puffGeo.dispose();
  }
}
