import * as THREE from 'three';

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

    vec3 shadowColor = vec3(0.46, 0.54, 0.66);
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
// 4. CAT PAW (HERO MODEL: higher-poly sculpted fluffy paw + glossy pink pads)
// ============================================================================
export function createLowPolyCatPaw() {
  const root = new THREE.Group();

  // Matte fluffy cream-white feline fur + subtle warm cream-biscuit dorsal shading
  const furMainMat = makeMat(0xf8f4ef, 0.90, true, 0.0);
  const furTuftMat = makeMat(0xefe8df, 0.92, true, 0.0);
  const furBackMat = makeMat(0xe5d8c8, 0.90, true, 0.0);

  // Smooth glossy pink paw pads with subtle moist specular highlight!
  const pinkPadMat = new THREE.MeshStandardMaterial({
    color: 0xf4a0b2,
    roughness: 0.20,
    metalness: 0.04,
    flatShading: false, // Smooth low-poly shading so specular sheen reads moist & plump
  });
  const pinkDeepMat = new THREE.MeshStandardMaterial({
    color: 0xec8da3,
    roughness: 0.24,
    metalness: 0.03,
    flatShading: false,
  });

  const rig = new THREE.Group();

  // --- Sculpted furry paw body & wrist ---
  const palmCore = new THREE.Mesh(new THREE.SphereGeometry(0.76, 12, 9), furMainMat);
  palmCore.scale.set(1.06, 0.68, 1.02);
  palmCore.position.set(0, 0.02, 0.10);
  rig.add(palmCore);

  // Cozy plump forearm / wrist extending back
  const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.64, 1.05, 10), furMainMat);
  wrist.rotation.x = Math.PI / 2;
  wrist.scale.set(1.04, 1.0, 0.76);
  wrist.position.set(0, 0.12, 0.85);
  rig.add(wrist);

  // Warm soft fur dorsal patch on the back of the paw
  const dorsalCap = new THREE.Mesh(new THREE.SphereGeometry(0.68, 10, 8), furBackMat);
  dorsalCap.scale.set(1.02, 0.45, 1.05);
  dorsalCap.position.set(0, 0.34, 0.22);
  rig.add(dorsalCap);

  // --- Fluffy fur silhouette tufts around the paw back, sides & wrist ---
  const tuftSpecs = [
    { pos: [-0.72, 0.14, 0.16], rot: [0.2, 0.3, 1.1], s: [0.24, 0.34, 0.24] },
    { pos: [ 0.72, 0.14, 0.16], rot: [0.2, -0.3, -1.1], s: [0.24, 0.34, 0.24] },
    { pos: [-0.62, 0.28, 0.56], rot: [0.5, 0.2, 0.85], s: [0.26, 0.38, 0.26] },
    { pos: [ 0.62, 0.28, 0.56], rot: [0.5, -0.2, -0.85], s: [0.26, 0.38, 0.26] },
    { pos: [-0.46, 0.40, 0.88], rot: [0.8, 0.1, 0.55], s: [0.25, 0.40, 0.25] },
    { pos: [ 0.46, 0.40, 0.88], rot: [0.8, -0.1, -0.55], s: [0.25, 0.40, 0.25] },
    { pos: [ 0.00, 0.48, 0.62], rot: [0.95, 0.0, 0.0], s: [0.32, 0.42, 0.26] },
    { pos: [-0.30, 0.42, 0.02], rot: [0.35, 0.1, 0.3], s: [0.24, 0.30, 0.24] },
    { pos: [ 0.30, 0.42, 0.02], rot: [0.35, -0.1, -0.3], s: [0.24, 0.30, 0.24] },
  ];
  for (const t of tuftSpecs) {
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.35, 6), furTuftMat);
    tuft.position.set(...t.pos);
    tuft.rotation.set(...t.rot);
    tuft.scale.set(...t.s);
    rig.add(tuft);
  }

  // --- Plump heart-rounded glossy pink MAIN METACARPAL PAD (3 fused plump domes) ---
  const mainTop = new THREE.Mesh(new THREE.SphereGeometry(0.29, 12, 10), pinkPadMat);
  mainTop.scale.set(1.12, 0.54, 1.02);
  mainTop.position.set(0.0, -0.35, -0.02);
  rig.add(mainTop);

  const mainL = new THREE.Mesh(new THREE.SphereGeometry(0.255, 12, 10), pinkDeepMat);
  mainL.scale.set(1.06, 0.52, 1.04);
  mainL.position.set(-0.23, -0.35, 0.20);
  rig.add(mainL);

  const mainR = new THREE.Mesh(new THREE.SphereGeometry(0.255, 12, 10), pinkDeepMat);
  mainR.scale.set(1.06, 0.52, 1.04);
  mainR.position.set(0.23, -0.35, 0.20);
  rig.add(mainR);

  // --- 4 Distinct Furry Toes with Natural Inter-Toe Valleys & Glossy Pink Toe Beans ---
  const toeSpecs = [
    // Outer-left toe (smaller, angled outward)
    { x: -0.62, z: -0.36, furR: 0.245, padRx: 0.145, padRz: 0.195, rotY: 0.36, yOff: -0.02 },
    // Inner-left toe (medium-large)
    { x: -0.24, z: -0.68, furR: 0.268, padRx: 0.162, padRz: 0.220, rotY: 0.12, yOff:  0.01 },
    // Inner-right toe (largest / plumpest middle toe!)
    { x:  0.22, z: -0.71, furR: 0.278, padRx: 0.170, padRz: 0.230, rotY: -0.10, yOff: 0.01 },
    // Outer-right toe (smaller, angled outward)
    { x:  0.61, z: -0.39, furR: 0.250, padRx: 0.148, padRz: 0.200, rotY: -0.34, yOff: -0.02 },
  ];

  for (const toe of toeSpecs) {
    const toeGroup = new THREE.Group();
    toeGroup.position.set(toe.x, toe.yOff, toe.z);
    toeGroup.rotation.y = toe.rotY;

    // Furry toe mound (separated from neighbors so natural inter-toe valleys remain clear)
    const furMound = new THREE.Mesh(new THREE.SphereGeometry(toe.furR, 10, 8), furMainMat);
    furMound.scale.set(0.92, 0.86, 1.18);
    furMound.position.set(0, 0.04, 0.02);
    toeGroup.add(furMound);

    // Subtle fluffy toe tip tuft on top edge
    const toeTuft = new THREE.Mesh(new THREE.ConeGeometry(toe.furR * 0.55, 0.22, 6), furTuftMat);
    toeTuft.rotation.x = -Math.PI / 2 + 0.35;
    toeTuft.position.set(0, 0.13, -toe.furR * 0.85);
    toeGroup.add(toeTuft);

    // Plump, glossy pink toe bean peeking cleanly on the underside
    const bean = new THREE.Mesh(new THREE.SphereGeometry(1.0, 12, 10), pinkPadMat);
    bean.scale.set(toe.padRx, 0.125, toe.padRz);
    bean.position.set(0, -0.18, -0.04);
    toeGroup.add(bean);

    rig.add(toeGroup);
  }

  // Intrinsic XYZ order (Rx * Ry * Rz): Rz(PI) flips pads to +Y, then Rx(+1.30) points pads straight toward +Z camera!
  rig.rotation.set(1.30, 0.18, Math.PI - 0.20);
  rig.position.set(0.06, -0.06, 0.0);
  root.add(rig);

  root.userData = {
    rig,
    baseRot: new THREE.Euler(1.30, 0.18, Math.PI - 0.20),
    basePos: new THREE.Vector3(0.06, -0.06, 0.0),
    anchorX: 0.04,
    anchorY: 0.04,
    baseSize: 138,
    hasTapBounce: true,
  };
  return root;
}

// ============================================================================
// 5. DOG PAW (Sturdy warm brown canine paw + darker leather pads + tiny claws)
// ============================================================================
export function createLowPolyDogPaw() {
  const root = new THREE.Group();
  const furBrownMat = makeMat(0x9b6b45, 0.88);
  const furTanMat = makeMat(0xc3946c, 0.90);
  const padDarkMat = makeMat(0x4b3629, 0.58, false, 0.02);
  const clawMat = makeMat(0xdcd1c1, 0.65);

  const rig = new THREE.Group();

  // Sturdy broader canine palm & forearm
  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.84, 10, 8), furBrownMat);
  palm.scale.set(1.12, 0.68, 1.04);
  palm.position.set(0, 0.02, 0.10);
  rig.add(palm);

  const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.72, 1.05, 8), furBrownMat);
  wrist.rotation.x = Math.PI / 2;
  wrist.scale.set(1.06, 1.0, 0.78);
  wrist.position.set(0, 0.14, 0.88);
  rig.add(wrist);

  // Tan fuzzy trim around paw sides
  const sideL = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.42, 6), furTanMat);
  sideL.position.set(-0.82, 0.12, 0.24);
  sideL.rotation.set(0.3, 0.2, 1.15);
  rig.add(sideL);

  const sideR = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.42, 6), furTanMat);
  sideR.position.set(0.82, 0.12, 0.24);
  sideR.rotation.set(0.3, -0.2, -1.15);
  rig.add(sideR);

  // Broad dark leather main pad
  const mainTop = new THREE.Mesh(new THREE.SphereGeometry(0.33, 10, 8), padDarkMat);
  mainTop.scale.set(1.14, 0.52, 1.08);
  mainTop.position.set(0, -0.37, -0.02);
  rig.add(mainTop);

  const mainL = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), padDarkMat);
  mainL.scale.set(1.08, 0.50, 1.05);
  mainL.position.set(-0.27, -0.37, 0.22);
  rig.add(mainL);

  const mainR = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), padDarkMat);
  mainR.scale.set(1.08, 0.50, 1.05);
  mainR.position.set(0.27, -0.37, 0.22);
  rig.add(mainR);

  // 4 bold wide canine toes + blunt claw tips
  const dogToes = [
    { x: -0.68, z: -0.34, rotY: 0.34, s: 0.96 },
    { x: -0.25, z: -0.72, rotY: 0.10, s: 1.06 },
    { x:  0.25, z: -0.72, rotY: -0.10, s: 1.06 },
    { x:  0.68, z: -0.34, rotY: -0.34, s: 0.96 },
  ];
  for (const t of dogToes) {
    const g = new THREE.Group();
    g.position.set(t.x, 0, t.z);
    g.rotation.y = t.rotY;

    const fur = new THREE.Mesh(new THREE.SphereGeometry(0.285 * t.s, 9, 7), furBrownMat);
    fur.scale.set(0.95, 0.85, 1.24);
    fur.position.set(0, 0.04, 0.02);
    g.add(fur);

    const pad = new THREE.Mesh(new THREE.SphereGeometry(1.0, 10, 8), padDarkMat);
    pad.scale.set(0.18 * t.s, 0.14, 0.25 * t.s);
    pad.position.set(0, -0.19, -0.02);
    g.add(pad);

    const claw = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.24, 5), clawMat);
    claw.rotation.x = -Math.PI / 2 - 0.15;
    claw.position.set(0, -0.05, -0.36 * t.s);
    g.add(claw);

    rig.add(g);
  }

  rig.rotation.set(1.28, 0.18, Math.PI - 0.20);
  rig.position.set(0.06, -0.06, 0.0);
  root.add(rig);

  root.userData = {
    rig,
    baseRot: new THREE.Euler(1.28, 0.18, Math.PI - 0.20),
    basePos: new THREE.Vector3(0.06, -0.06, 0.0),
    anchorX: 0.04,
    anchorY: 0.04,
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

    // Tactile press-down + lift spring animation (for Cat Paw, Dog Paw, Stamps)
    this._tapAnimProgress = 1.0; // 0..1 active, >=1 idle
    this._tapAnimDuration = 0.24; // seconds

    this._needsToolRender = true;
    this._lastPoseKey = '';

    this._updateQuadTransform();
  }

  setTool(toolId) {
    if (!this.models[toolId] || toolId === this.activeToolId) return;
    this.activeModel.visible = false;
    this.activeToolId = toolId;
    this.activeModel = this.models[toolId];
    this.activeModel.visible = true;
    this._tapAnimProgress = 1.0;
    this._lastPoseKey = '';
    this._needsToolRender = true;
    this._updatePose();
    this._updateQuadTransform();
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

    this._updatePose();
    this._updateQuadTransform();
  }

  update(dt) {
    if (this._tapAnimProgress < 1.0) {
      this._tapAnimProgress = Math.min(1.0, this._tapAnimProgress + dt / this._tapAnimDuration);
      this._needsToolRender = true;
      this._updatePose();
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
    const sAlpha = THREE.MathUtils.lerp(0.30, 0.38, pressFactor);
    const sBlur = THREE.MathUtils.lerp(0.032, 0.018, pressFactor);

    this.overlayMaterial.uniforms.uShadowOffset.value.set(sOffX, sOffY);
    this.overlayMaterial.uniforms.uShadowAlpha.value = sAlpha;
    this.overlayMaterial.uniforms.uBlurRadius.value = sBlur;
    this.overlayMaterial.uniforms.uOpacity.value = this.visible ? 1.0 : 0.0;

    const poseKey = `${this.activeToolId}_${Math.round(pressFactor * 20)}_${Math.round(normX * 20)}`;
    if (poseKey !== this._lastPoseKey) {
      this._lastPoseKey = poseKey;
      this._needsToolRender = true;
    }
  }

  _updateQuadTransform() {
    const meta = this.activeModel.userData;
    const depthScale = THREE.MathUtils.lerp(1.02, 0.74, this.depthFactor);
    const quadSize = Math.round((meta.baseSize || 138) * depthScale);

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
    if (!this.visible) return;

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
// EXTRUDED COOKIE-CUTTER SNOW SCULPTURES (Snow Pigeon & Snow Dinosaur)
// ============================================================================
function buildPigeonSilhouetteShape() {
  // Iconic cozy perched pigeon silhouette (cookie-cutter flat extruded snow block)
  const s = new THREE.Shape();
  s.moveTo(-0.34, 0.0);
  // Plump chest curving up to head
  s.quadraticCurveTo(-0.50, 0.24, -0.34, 0.56);
  s.quadraticCurveTo(-0.46, 0.72, -0.44, 0.88);
  // Little beak pointing left
  s.lineTo(-0.66, 0.84);
  s.lineTo(-0.46, 0.98);
  // Rounded crown of head
  s.quadraticCurveTo(-0.36, 1.16, -0.14, 1.06);
  // Soft curve down neck & back
  s.quadraticCurveTo(-0.02, 0.94, 0.04, 0.74);
  s.quadraticCurveTo(0.32, 0.68, 0.54, 0.44);
  // Sweeping tail feather tip
  s.lineTo(0.84, 0.24);
  s.lineTo(0.68, 0.08);
  s.quadraticCurveTo(0.46, 0.14, 0.34, 0.0);
  // Base resting solidly on snow
  s.lineTo(-0.34, 0.0);
  return s;
}

function buildDinoSilhouetteShape() {
  // Iconic adorable standing brontosaurus/dino silhouette (cookie-cutter snow block)
  const s = new THREE.Shape();
  // Front leg base
  s.moveTo(-0.42, 0.0);
  s.lineTo(-0.42, 0.42);
  // Chest & long graceful upright neck
  s.quadraticCurveTo(-0.56, 0.72, -0.62, 1.06);
  // Snout facing left
  s.lineTo(-0.88, 1.04);
  s.quadraticCurveTo(-0.96, 1.16, -0.84, 1.26);
  // Rounded crown of head
  s.quadraticCurveTo(-0.62, 1.34, -0.46, 1.20);
  // Down back of neck into cute plump back arch
  s.quadraticCurveTo(-0.38, 0.90, -0.24, 0.72);
  s.quadraticCurveTo(0.06, 0.86, 0.38, 0.64);
  // Sweeping tail tapering to cute tip
  s.quadraticCurveTo(0.66, 0.48, 0.98, 0.20);
  s.lineTo(0.92, 0.12);
  s.quadraticCurveTo(0.62, 0.22, 0.44, 0.24);
  // Back leg
  s.lineTo(0.44, 0.0);
  s.lineTo(0.18, 0.0);
  s.lineTo(0.18, 0.24);
  // Belly arch between legs
  s.quadraticCurveTo(-0.02, 0.28, -0.16, 0.24);
  s.lineTo(-0.16, 0.0);
  s.lineTo(-0.42, 0.0);
  return s;
}

/**
 * Manages flat-extruded cookie-cutter snow sculptures placed on the snowfield.
 * Automatically scales in true 3D perspective and shares winter morning lighting.
 */
export class SnowSculptureManager {
  constructor(scene) {
    this.scene = scene;
    this.sculptures = [];

    // Shared geometries & snow-block materials for crisp 60fps performance
    const extrudeSettings = {
      depth: 0.28,
      bevelEnabled: true,
      bevelThickness: 0.038,
      bevelSize: 0.032,
      bevelSegments: 1,
      curveSegments: 6, // Crisp low-poly silhouette facets!
    };

    this.pigeonGeo = new THREE.ExtrudeGeometry(buildPigeonSilhouetteShape(), extrudeSettings);
    this.pigeonGeo.translate(0, 0, -extrudeSettings.depth * 0.5);

    this.dinoGeo = new THREE.ExtrudeGeometry(buildDinoSilhouetteShape(), extrudeSettings);
    this.dinoGeo.translate(0, 0, -extrudeSettings.depth * 0.5);

    // Bright gray-white snowy front/back faces + cool blue-gray shaded extrusion side walls
    this.frontSnowMat = new THREE.MeshStandardMaterial({
      color: 0xf4f7fb,
      emissive: 0x2c3442,
      emissiveIntensity: 0.35,
      roughness: 0.92,
      metalness: 0.0,
      flatShading: true,
    });
    this.sideSnowMat = new THREE.MeshStandardMaterial({
      color: 0xb9c9de,
      emissive: 0x1c2533,
      emissiveIntensity: 0.22,
      roughness: 0.95,
      metalness: 0.0,
      flatShading: true,
    });
    this.sculptureMaterials = [this.frontSnowMat, this.sideSnowMat];

    // Soft blue-gray ground contact shadow offset bottom-right
    this.shadowGeo = new THREE.CircleGeometry(0.62, 14);
    this.shadowGeo.rotateX(-Math.PI / 2);
    this.shadowMat = new THREE.MeshBasicMaterial({
      color: 0x8ea3be,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    });
  }

  /**
   * Places an extruded silhouette snow sculpture ('snowPigeon' | 'snowDino') at world (x, z).
   */
  placeSculpture(type, worldX, worldZ) {
    const group = new THREE.Group();
    const geo = type === 'snowDino' ? this.dinoGeo : this.pigeonGeo;
    const scale = type === 'snowDino' ? 1.02 : 0.96;

    const mesh = new THREE.Mesh(geo, this.sculptureMaterials);
    mesh.scale.setScalar(scale);
    // Slight angled turn so the cookie-cutter extruded side thickness & blue-gray shadow face show clearly
    mesh.rotation.y = -0.26;
    mesh.position.y = 0.02;
    mesh.renderOrder = 4;
    group.add(mesh);

    // Subtle ground shadow offset bottom-right (+x, +z) matching upper-left sun
    const shadow = new THREE.Mesh(this.shadowGeo, this.shadowMat);
    shadow.scale.set(type === 'snowDino' ? 1.45 : 1.15, 1.0, 0.58);
    shadow.position.set(0.18, 0.012, 0.16);
    shadow.renderOrder = 2;
    group.add(shadow);

    group.position.set(worldX, 0, worldZ);
    this.scene.add(group);
    this.sculptures.push(group);
    return group;
  }

  clear() {
    for (const group of this.sculptures) {
      this.scene.remove(group);
    }
    this.sculptures.length = 0;
  }

  dispose() {
    this.clear();
    this.pigeonGeo.dispose();
    this.dinoGeo.dispose();
    this.shadowGeo.dispose();
    this.frontSnowMat.dispose();
    this.sideSnowMat.dispose();
    this.shadowMat.dispose();
  }
}
