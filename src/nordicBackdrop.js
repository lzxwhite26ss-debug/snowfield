import * as THREE from 'three';

// ============================================================================
// Nordic Winter Horizon Backdrop (Norway / Finland Lapland Aesthetic)
// - Sculpted low-poly snow-capped fjord mountains with open sky breathing room above
// - Calm glassy frozen Nordic lake with frosted shoreline & soft mountain reflection
// - Sparse, airy clusters of snow-laden conifer pines with generous open space
// - Full Day <-> Night lighting & horizon-anchored zoom synchronization
// ============================================================================

const LAKE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vLocalPos;
  varying vec3 vWorldPos;

  void main() {
    vLocalPos = position.xz;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const LAKE_FRAGMENT_SHADER = /* glsl */ `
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
`;

const MOUNTAIN_VERTEX_SHADER = /* glsl */ `
  attribute float aHeightNorm;
  varying vec3 vNormal;
  varying float vHeightNorm;

  void main() {
    vNormal = normalize(mat3(modelMatrix) * normal);
    vHeightNorm = aHeightNorm;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const MOUNTAIN_FRAGMENT_SHADER = /* glsl */ `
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
`;

function makeFlatMat(colorHex, roughness = 0.92, extra = {}) {
  return new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness,
    metalness: 0.02,
    flatShading: true,
    ...extra,
  });
}

/**
 * Builds a seamless, zero-overlap continuous low-poly faceted mountain range
 * strictly confined to [zBack, zFront] behind the snow horizon so it NEVER
 * juts forward across the frozen lake or conifer pines!
 */
function createContinuousMountainRidgeGeometry({
  profile,
  zCrest = -1.0,
  zFront = -0.18,
  zBack = -1.75,
  baseY = -0.32,
  maxPeakY = 1.0,
}) {
  const positions = [];
  const heights = [];

  const pushTri = (a, b, c, ha, hb, hc) => {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    heights.push(ha, hb, hc);
  };

  // Precompute shared front-base & mid-ridge vertices along the exact same X cadence -> zero seams!
  const crestPts = [];
  const frontPts = [];
  const backPts = [];
  const midPts = [];

  for (let i = 0; i < profile.length; i++) {
    const p = profile[i];
    const hNorm = THREE.MathUtils.clamp(p.y / maxPeakY, 0, 1);
    // Slightly pull tall peaks forward along the crest for rich 3D normal variation (still <= zFront - 0.55)
    const cz = zCrest + (p.zJitter || 0);
    crestPts.push({ pos: [p.x, p.y, cz], h: hNorm });
    frontPts.push({ pos: [p.x, baseY, zFront], h: 0.0 });
    backPts.push({ pos: [p.x, baseY, zBack], h: 0.0 });
  }

  // Faceted mid-slope spur vertices centered cleanly between consecutive profile points
  for (let i = 0; i < profile.length - 1; i++) {
    const a = profile[i];
    const b = profile[i + 1];
    const mx = (a.x + b.x) * 0.5 + (a.spurShift || 0);
    const avgY = (a.y + b.y) * 0.5;
    const my = Math.max(baseY + 0.16, avgY * 0.42);
    const mz = (zCrest + zFront) * 0.5 + (i % 2 === 0 ? 0.14 : -0.06);
    midPts.push({ pos: [mx, my, mz], h: THREE.MathUtils.clamp(my / maxPeakY, 0, 1) });
  }

  for (let i = 0; i < profile.length - 1; i++) {
    const c0 = crestPts[i];
    const c1 = crestPts[i + 1];
    const f0 = frontPts[i];
    const f1 = frontPts[i + 1];
    const b0 = backPts[i];
    const b1 = backPts[i + 1];
    const m = midPts[i];

    // 4 crisp low-poly front mountain facets per ridge span (CCW front-facing toward +Z camera!)
    pushTri(c0.pos, f0.pos, m.pos, c0.h, f0.h, m.h);
    pushTri(c0.pos, m.pos, c1.pos, c0.h, m.h, c1.h);
    pushTri(c1.pos, m.pos, f1.pos, c1.h, m.h, f1.h);
    pushTri(m.pos, f0.pos, f1.pos, m.h, f0.h, f1.h);

    // Back skirt
    pushTri(c1.pos, b1.pos, b0.pos, c1.h, b1.h, b0.h);
    pushTri(c1.pos, b0.pos, c0.pos, c1.h, b0.h, c0.h);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('aHeightNorm', new THREE.Float32BufferAttribute(heights, 1));
  geo.computeVertexNormals();
  return geo;
}

export class NordicBackdrop {
  constructor(scene) {
    this.scene = scene;
    this.nightAmount = 0;

    // Anchor group placed right along the calibrated horizon z = -27.45 at zoom = 1.0
    this.anchorBaseZ = -27.45;
    this.root = new THREE.Group();
    this.root.position.set(0, 0, this.anchorBaseZ);
    this.scene.add(this.root);

    this._geometries = [];
    this._materials = [];
    this.pines = [];

    this._buildMountains();
    this._buildFrozenLake();
    this._buildSnowPines();
  }

  _trackGeo(g) {
    this._geometries.push(g);
    return g;
  }

  _trackMat(m) {
    this._materials.push(m);
    return m;
  }

  /**
   * Two continuous, seamless low-poly Nordic mountain ranges strictly behind the snow
   * horizon (localZ <= -0.18). Peak heights (0.20 - 0.96) are geometrically calibrated
   * so EVERY summit sits cleanly below the upper ~10% open winter sky & twinkling stars!
   */
  _buildMountains() {
    this.farMountainMat = this._trackMat(
      new THREE.ShaderMaterial({
        vertexShader: MOUNTAIN_VERTEX_SHADER,
        fragmentShader: MOUNTAIN_FRAGMENT_SHADER,
        uniforms: {
          uNight: { value: 0 },
          uMistWeight: { value: 0.46 },
        },
        depthWrite: true,
      })
    );

    this.nearMountainMat = this._trackMat(
      new THREE.ShaderMaterial({
        vertexShader: MOUNTAIN_VERTEX_SHADER,
        fragmentShader: MOUNTAIN_FRAGMENT_SHADER,
        uniforms: {
          uNight: { value: 0 },
          uMistWeight: { value: 0.16 },
        },
        depthWrite: true,
      })
    );

    // 1. Far misty Nordic ridge (soft high peaks peeking gently behind the nearer saddles)
    const farProfile = [
      { x: -34.0, y: 0.15 },
      { x: -27.5, y: 0.82, zJitter: 0.15, spurShift: 0.4 },
      { x: -22.0, y: 0.36, zJitter: -0.10 },
      { x: -16.2, y: 0.94, zJitter: 0.18, spurShift: -0.3 },
      { x: -11.4, y: 0.34, zJitter: -0.12 },
      { x: -6.4,  y: 0.86, zJitter: 0.16, spurShift: 0.3 },
      { x: -2.0,  y: 0.30, zJitter: -0.08 },
      { x: 2.2,   y: 0.72, zJitter: 0.14, spurShift: -0.2 }, // Soft portrait-visible far peak
      { x: 6.4,   y: 0.32, zJitter: -0.10 },
      { x: 11.8,  y: 0.96, zJitter: 0.18, spurShift: 0.35 },
      { x: 17.5,  y: 0.40, zJitter: -0.12 },
      { x: 23.8,  y: 0.88, zJitter: 0.15, spurShift: -0.3 },
      { x: 29.8,  y: 0.34, zJitter: -0.08 },
      { x: 35.0,  y: 0.15 },
    ];
    const farGeo = this._trackGeo(
      createContinuousMountainRidgeGeometry({
        profile: farProfile,
        zCrest: -1.95,
        zFront: -1.05,
        zBack: -2.55,
        baseY: -0.36,
        maxPeakY: 0.96,
      })
    );
    const farMesh = new THREE.Mesh(farGeo, this.farMountainMat);
    farMesh.renderOrder = -5;
    this.root.add(farMesh);

    // 2. Nearer sculpted snow-capped fjord range (strictly behind localZ = -0.18 -> NEVER touches lake or pines!)
    const nearProfile = [
      { x: -34.0, y: 0.10 },
      { x: -25.5, y: 0.74, zJitter: 0.12, spurShift: -0.3 },
      { x: -19.8, y: 0.24, zJitter: -0.08 },
      { x: -13.6, y: 0.88, zJitter: 0.16, spurShift: 0.35 },
      { x: -8.8,  y: 0.26, zJitter: -0.10 },
      { x: -4.8,  y: 0.68, zJitter: 0.14, spurShift: -0.25 },
      // Serene open central valley saddle so the sky & starry night breathe effortlessly
      { x: -1.2,  y: 0.22, zJitter: -0.08 },
      { x: 1.4,   y: 0.56, zJitter: 0.12, spurShift: 0.2 },
      { x: 4.5,   y: 0.24, zJitter: -0.08 },
      // Signature Norwegian fjord peak overlooking the frozen lake
      { x: 8.8,   y: 0.92, zJitter: 0.18, spurShift: -0.35 },
      { x: 13.6,  y: 0.32, zJitter: -0.10 },
      { x: 19.2,  y: 0.80, zJitter: 0.14, spurShift: 0.3 },
      { x: 25.0,  y: 0.28, zJitter: -0.08 },
      { x: 30.8,  y: 0.68, zJitter: 0.12 },
      { x: 35.0,  y: 0.12 },
    ];
    const nearGeo = this._trackGeo(
      createContinuousMountainRidgeGeometry({
        profile: nearProfile,
        zCrest: -0.92,
        zFront: -0.18,
        zBack: -1.55,
        baseY: -0.30,
        maxPeakY: 0.92,
      })
    );
    const nearMesh = new THREE.Mesh(nearGeo, this.nearMountainMat);
    nearMesh.renderOrder = -4;
    this.root.add(nearMesh);
  }

  /**
   * Calm frozen Nordic fjord-lake nestled gently in the far-horizon valley
   * right at the foot of the mountains (leaves 75%+ of snowfield completely open!).
   */
  _buildFrozenLake() {
    const lakeW = 11.4;
    const lakeD = 2.65;
    const lakeGeo = this._trackGeo(new THREE.PlaneGeometry(lakeW, lakeD, 1, 1));
    lakeGeo.rotateX(-Math.PI / 2);

    this.lakeMat = this._trackMat(
      new THREE.ShaderMaterial({
        vertexShader: LAKE_VERTEX_SHADER,
        fragmentShader: LAKE_FRAGMENT_SHADER,
        uniforms: {
          uTime: { value: 0 },
          uNight: { value: 0 },
          uLakeRadius: { value: new THREE.Vector2(lakeW * 0.46, lakeD * 0.44) },
        },
        transparent: true,
        depthWrite: false,
      })
    );

    const lakeMesh = new THREE.Mesh(lakeGeo, this.lakeMat);
    lakeMesh.position.set(2.35, 0.018, 1.55);
    lakeMesh.renderOrder = 1;
    this.root.add(lakeMesh);
  }

  /**
   * Sculpted low-poly Nordic conifer pines weighted down with fresh Finnish snow,
   * arranged in sparse, natural breathing groves along the distant shoreline.
   */
  _buildSnowPines() {
    this._dayFoliageA = new THREE.Color(0x4b6661);
    this._nightFoliageA = new THREE.Color(0x1b273d);
    this._dayFoliageB = new THREE.Color(0x3a5250);
    this._nightFoliageB = new THREE.Color(0x141e32);
    this._daySnowTop = new THREE.Color(0xf0f4fa);
    this._nightSnowTop = new THREE.Color(0x7483bc);
    this._dayTrunk = new THREE.Color(0x5e4d44);
    this._nightTrunk = new THREE.Color(0x212438);
    this._dayShadow = new THREE.Color(0x9ab0c8);
    this._nightShadow = new THREE.Color(0x212a52);

    this.foliageMatA = this._trackMat(makeFlatMat(this._dayFoliageA.getHex(), 0.94));
    this.foliageMatB = this._trackMat(makeFlatMat(this._dayFoliageB.getHex(), 0.95));
    this.pineSnowMat = this._trackMat(makeFlatMat(this._daySnowTop.getHex(), 0.88));
    this.trunkMat = this._trackMat(makeFlatMat(this._dayTrunk.getHex(), 0.96));
    this.shadowMat = this._trackMat(
      new THREE.MeshBasicMaterial({
        color: this._dayShadow.getHex(),
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      })
    );

    const trunkGeo = this._trackGeo(new THREE.CylinderGeometry(0.042, 0.068, 0.34, 6));
    const tier1Geo = this._trackGeo(new THREE.ConeGeometry(0.38, 0.52, 7));
    const snow1Geo = this._trackGeo(new THREE.ConeGeometry(0.365, 0.30, 7));
    const tier2Geo = this._trackGeo(new THREE.ConeGeometry(0.30, 0.46, 7));
    const snow2Geo = this._trackGeo(new THREE.ConeGeometry(0.288, 0.27, 7));
    const tier3Geo = this._trackGeo(new THREE.ConeGeometry(0.21, 0.40, 6));
    const snow3Geo = this._trackGeo(new THREE.ConeGeometry(0.205, 0.26, 6));
    const capGeo = this._trackGeo(new THREE.DodecahedronGeometry(0.068, 0));
    const shadowGeo = this._trackGeo(new THREE.CircleGeometry(0.42, 10));
    shadowGeo.rotateX(-Math.PI / 2);

    const createPineTree = ({ x, z, scale, rotY, leanZ = 0, phase = 0 }) => {
      const group = new THREE.Group();
      group.position.set(x, 0, z);

      const shadow = new THREE.Mesh(shadowGeo, this.shadowMat);
      shadow.scale.set(scale * 1.18, 1.0, scale * 0.72);
      shadow.position.set(0.14 * scale, 0.015, 0.08 * scale);
      shadow.renderOrder = 2;
      group.add(shadow);

      const treeBody = new THREE.Group();
      treeBody.scale.setScalar(scale);
      treeBody.rotation.y = rotY;
      treeBody.rotation.z = leanZ;

      const trunk = new THREE.Mesh(trunkGeo, this.trunkMat);
      trunk.position.y = 0.16;
      treeBody.add(trunk);

      const b1 = new THREE.Mesh(tier1Geo, this.foliageMatB);
      b1.position.y = 0.48;
      treeBody.add(b1);

      const s1 = new THREE.Mesh(snow1Geo, this.pineSnowMat);
      s1.position.y = 0.60;
      s1.rotation.y = 0.22;
      treeBody.add(s1);

      const b2 = new THREE.Mesh(tier2Geo, this.foliageMatA);
      b2.position.y = 0.80;
      b2.rotation.y = 0.45;
      treeBody.add(b2);

      const s2 = new THREE.Mesh(snow2Geo, this.pineSnowMat);
      s2.position.y = 0.91;
      s2.rotation.y = 0.45;
      treeBody.add(s2);

      const b3 = new THREE.Mesh(tier3Geo, this.foliageMatA);
      b3.position.y = 1.09;
      b3.rotation.y = 0.15;
      treeBody.add(b3);

      const s3 = new THREE.Mesh(snow3Geo, this.pineSnowMat);
      s3.position.y = 1.18;
      s3.rotation.y = 0.15;
      treeBody.add(s3);

      const topDollop = new THREE.Mesh(capGeo, this.pineSnowMat);
      topDollop.position.y = 1.32;
      topDollop.scale.set(0.92, 0.78, 0.92);
      treeBody.add(topDollop);

      treeBody.traverse((obj) => {
        if (obj.isMesh) obj.renderOrder = 3;
      });

      group.add(treeBody);
      this.root.add(group);
      this.pines.push({ treeBody, baseLeanZ: leanZ, phase });
    };

    // Airy, asymmetric Scandinavian pine clusters with wide open breathing space
    const pineSpecs = [
      // Gentle center-left pair (visible on narrow portrait phones too!)
      { x: -3.25, z: 1.05, scale: 0.92, rotY: 0.4, leanZ: 0.025, phase: 0.2 },
      { x: -2.42, z: 0.72, scale: 0.60, rotY: 1.7, leanZ: -0.02, phase: 1.1 },

      // Calm lone spruce on the far bank across the frozen lake
      { x: 2.95, z: 0.42, scale: 0.74, rotY: 2.3, leanZ: -0.015, phase: 2.4 },

      // Left Nordic spruce grove (3 trees, staggered heights)
      { x: -9.55, z: 1.48, scale: 1.20, rotY: 0.9, leanZ: 0.02, phase: 0.8 },
      { x: -10.85, z: 0.95, scale: 0.88, rotY: 2.1, leanZ: -0.025, phase: 1.9 },
      { x: -8.35, z: 0.88, scale: 0.80, rotY: 0.2, leanZ: 0.015, phase: 3.1 },

      // Right lakeside Nordic cluster (3 trees framing the eastern bay)
      { x: 8.85, z: 1.52, scale: 1.18, rotY: 1.3, leanZ: -0.02, phase: 1.5 },
      { x: 10.15, z: 1.02, scale: 0.86, rotY: 2.8, leanZ: 0.02, phase: 2.7 },
      { x: 7.75, z: 0.78, scale: 0.64, rotY: 0.5, leanZ: -0.01, phase: 3.8 },

      // Outer panoramic wings (revealed in landscape & zoomed-out 0.5x vistas)
      { x: -15.6, z: 1.18, scale: 1.08, rotY: 1.4, leanZ: 0.02, phase: 0.4 },
      { x: -17.2, z: 0.68, scale: 0.76, rotY: 2.5, leanZ: -0.02, phase: 2.1 },
      { x: 15.2, z: 1.12, scale: 1.04, rotY: 0.7, leanZ: -0.018, phase: 1.3 },
      { x: 16.9, z: 0.62, scale: 0.72, rotY: 1.9, leanZ: 0.015, phase: 3.4 },
    ];

    for (const spec of pineSpecs) {
      createPineTree(spec);
    }
  }

  /**
   * Synchronizes horizon backdrop depth & scale smoothly with map zoom so the
   * mountains, frozen lake, and snow pines always sit seamlessly on the horizon mist line.
   */
  setZoom(zoomValue, horizonEnd) {
    const z = THREE.MathUtils.clamp(zoomValue, 0.48, 1.60);
    const outZoom = Math.min(z, 1.0);
    const scale = 1.0 + (1.0 / outZoom - 1.0) * 0.55;
    this.root.position.set(0, 0, -horizonEnd);
    this.root.scale.setScalar(scale);
  }

  setNight(value) {
    const v = THREE.MathUtils.clamp(value, 0, 1);
    this.nightAmount = v;

    this.farMountainMat.uniforms.uNight.value = v;
    this.nearMountainMat.uniforms.uNight.value = v;
    this.lakeMat.uniforms.uNight.value = v;

    this.foliageMatA.color.copy(this._dayFoliageA).lerp(this._nightFoliageA, v);
    this.foliageMatB.color.copy(this._dayFoliageB).lerp(this._nightFoliageB, v);
    this.pineSnowMat.color.copy(this._daySnowTop).lerp(this._nightSnowTop, v);
    this.trunkMat.color.copy(this._dayTrunk).lerp(this._nightTrunk, v);
    this.shadowMat.color.copy(this._dayShadow).lerp(this._nightShadow, v);
    this.shadowMat.opacity = THREE.MathUtils.lerp(0.24, 0.34, v);
  }

  update(elapsedTime) {
    this.lakeMat.uniforms.uTime.value = elapsedTime;

    for (let i = 0; i < this.pines.length; i++) {
      const p = this.pines[i];
      p.treeBody.rotation.z = p.baseLeanZ + Math.sin(elapsedTime * 0.65 + p.phase) * 0.011;
    }
  }

  dispose() {
    this.scene.remove(this.root);
    for (let i = 0; i < this._geometries.length; i++) {
      this._geometries[i].dispose();
    }
    for (let i = 0; i < this._materials.length; i++) {
      this._materials[i].dispose();
    }
    this._geometries.length = 0;
    this._materials.length = 0;
    this.pines.length = 0;
  }
}
