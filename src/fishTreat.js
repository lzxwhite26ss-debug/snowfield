import * as THREE from 'three';

// ============================================================================
// Snowfield Retro Low-Poly Pixel Dried Fish Treat (小鱼干)
// - Faithful to the plush saury reference:
//   * Pastel sky-blue dorsal side + snowy-white plush belly
//   * Diagonal coral-peach stripes on the white belly + snout accent
//   * Rounded silver-rimmed mint-green face hood with deadpan bead eyes & stitch mouth
//   * Two stubby mint-green plush hands resting right on the chest
//   * Tiny green lime wedge + white daikon puff on lower flank + forked blue tail fin
// - Parabolic throw trajectory with real collision volume, snow bounce physics,
//   and elastic deflection off 3D snow sculptures & cat.
// - 4-stage bite-by-bite consumption with pixel crumb particle bursts.
// ============================================================================

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function makePixelTexture(width, height, drawFn) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  drawFn(ctx, width, height);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates crisp pixel-art texture for the plush dried fish body:
 * Half sky-blue dorsal back, half snowy-white belly with diagonal coral-peach stripes.
 * Cylinder UV: u = 0..1 around circumference, v = 0 (tail) -> 1 (snout).
 * After orienting +Z face up, u ∈ [0.15..0.55] covers the visible front-right sky-blue dorsal strip
 * and u ∈ [0.55..1.0, 0.0..0.15] covers the snowy-white belly with coral stripes.
 */
function createFishBodyTexture() {
  return makePixelTexture(64, 64, (ctx, w, h) => {
    // Snowy plush white base
    ctx.fillStyle = '#F6F7FA';
    ctx.fillRect(0, 0, w, h);

    // Soft pastel sky-blue dorsal side (right side when viewed face-up, matching reference!)
    ctx.fillStyle = '#86AED6';
    ctx.fillRect(0, 0, 22, h);
    ctx.fillRect(58, 0, 6, h);
    // Subtle darker sky-blue dorsal spine edge
    ctx.fillStyle = '#739DC9';
    ctx.fillRect(6, 0, 10, h);

    // Subtle pixel plush grain
    let seed = 7319;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const r = rand();
        if (r < 0.09) {
          ctx.fillStyle = 'rgba(130, 155, 185, 0.14)';
          ctx.fillRect(x, y, 1, 1);
        } else if (r > 0.92) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }

    // Diagonal coral-peach grilled/belly stripes right below the mint hands (y = 30..54, center-white x = 22..38)
    ctx.fillStyle = '#F3A280';
    for (let s = 0; s < 5; s++) {
      const sy = 31 + s * 5;
      ctx.fillRect(22, sy, 8, 3);
      ctx.fillRect(26, sy + 1, 7, 2);
      ctx.fillStyle = '#E88B66';
      ctx.fillRect(23, sy + 1, 5, 1);
      ctx.fillStyle = '#F3A280';
    }

    // Cute tiny coral snout stripe & gill dot near pointed head (y = 5..14)
    ctx.fillStyle = '#E69170';
    ctx.fillRect(25, 4, 2, 7);
    ctx.fillRect(23, 12, 3, 2);
  });
}

/**
 * Generates crisp pixel-art texture for the iconic rounded mint-green face hood
 * with silver-gray stitched border, two wide-set dark bead eyes & straight little mouth.
 */
function createFishFaceTexture() {
  return makePixelTexture(32, 24, (ctx, w, h) => {
    // Silver-gray stitched outer rim
    ctx.fillStyle = '#9BA6A0';
    ctx.fillRect(0, 0, w, h);

    // Inner pale mint-green face plush
    ctx.fillStyle = '#CBE7D8';
    ctx.fillRect(2, 2, w - 4, h - 4);
    ctx.fillStyle = '#D9F0E4';
    ctx.fillRect(4, 3, w - 8, h - 7);

    // Rounded dark-corner trim hint
    ctx.fillStyle = '#7E8C86';
    ctx.fillRect(0, 0, 2, 2);
    ctx.fillRect(w - 2, 0, 2, 2);
    ctx.fillRect(0, h - 2, 2, 2);
    ctx.fillRect(w - 2, h - 2, 2, 2);

    // Two wide-set adorable dark espresso bead eyes
    ctx.fillStyle = '#522C18';
    ctx.fillRect(6, 9, 4, 4);
    ctx.fillRect(22, 9, 4, 4);
    // Warm amber eye glint pixel
    ctx.fillStyle = '#9B562A';
    ctx.fillRect(7, 10, 1, 1);
    ctx.fillRect(23, 10, 1, 1);

    // Deadpan cute horizontal stitched brown mouth
    ctx.fillStyle = '#8B4D27';
    ctx.fillRect(13, 13, 6, 2);
  });
}

/**
 * Generates crisp pixel-art texture for the tiny fresh lime slice garnish on the plush fish.
 */
function createLimeSliceTexture() {
  return makePixelTexture(16, 16, (ctx) => {
    ctx.fillStyle = '#4E9F24';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#F5F7F2';
    ctx.fillRect(2, 2, 12, 12);
    ctx.fillStyle = '#8ED648';
    ctx.fillRect(3, 3, 10, 10);
    // Crisp white citrus pith spokes
    ctx.fillStyle = '#F5F7F2';
    ctx.fillRect(7, 3, 2, 10);
    ctx.fillRect(3, 7, 10, 2);
  });
}

function makeFlatMat(params) {
  return new THREE.MeshStandardMaterial({
    roughness: 0.86,
    metalness: 0.02,
    flatShading: true,
    ...params,
  });
}

/**
 * Builds the segmented low-poly plush dried fish assembly along local +Y (tail at -Y, snout at +Y),
 * with the iconic mint face, two little hands, coral belly stripes & lime garnish facing +Z!
 * Returns { root, sections: [tailSec, lowerSec, snoutSec, centerSec], materials, geometries, textures }.
 * Bite order removes: 0 (tail) -> 1 (lower belly + lime) -> 2 (snout) -> 3 (final center face+hands!).
 */
function buildSegmentedDriedFish(sharedAssets) {
  const { bodyMat, tailMat, mintMat, faceMat, limeMat, whiteMat, cutMat } = sharedAssets;

  const root = new THREE.Group();
  const geometries = [];
  const track = (g) => {
    geometries.push(g);
    return g;
  };

  // Helper to build a tapered ring segment with matching UV slice along the fish body (v = 0..1)
  const makeFishSlice = (rTop, rBot, height, vBot, vTop, capBot, capTop) => {
    const geo = track(new THREE.CylinderGeometry(rTop, rBot, height, 10, 1, true));
    // Remap cylinder V coordinates so each slice samples its exact region of the fish body texture
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      const v = uv.getY(i);
      uv.setY(i, vBot + (vTop - vBot) * v);
    }
    uv.needsUpdate = true;

    const grp = new THREE.Group();
    const shell = new THREE.Mesh(geo, bodyMat);
    // Rotate so white belly + coral stripes face +Z and sky-blue dorsal side sits on +X (right side)
    shell.rotation.y = Math.PI * 0.55;
    shell.scale.set(1.0, 1.0, 0.72); // Gently flattened plush fish cross-section
    grp.add(shell);

    if (capBot) {
      const capGeo = track(new THREE.CircleGeometry(rBot * 0.98, 10));
      capGeo.rotateX(Math.PI * 0.5);
      const cap = new THREE.Mesh(capGeo, cutMat);
      cap.position.y = -height * 0.5;
      cap.scale.set(1.0, 1.0, 0.72);
      grp.add(cap);
    }
    if (capTop) {
      const capGeo = track(new THREE.CircleGeometry(rTop * 0.98, 10));
      capGeo.rotateX(-Math.PI * 0.5);
      const cap = new THREE.Mesh(capGeo, cutMat);
      cap.position.y = height * 0.5;
      cap.scale.set(1.0, 1.0, 0.72);
      grp.add(cap);
    }
    return grp;
  };

  // === Section 0: Forked Pale-Blue Tail Fin (eaten on Bite 1!) ===
  const tailSec = new THREE.Group();
  const tailStem = makeFishSlice(0.115, 0.068, 0.17, 0.0, 0.14, false, true);
  tailStem.position.y = -0.50;
  tailSec.add(tailStem);

  // Two cute forked low-poly tail fin lobes
  const lobeGeo = track(new THREE.ConeGeometry(0.105, 0.28, 5));
  const lobeL = new THREE.Mesh(lobeGeo, tailMat);
  lobeL.scale.set(1.0, 1.0, 0.36);
  lobeL.position.set(-0.075, -0.66, 0);
  lobeL.rotation.z = -0.46;
  tailSec.add(lobeL);

  const lobeR = new THREE.Mesh(lobeGeo, tailMat);
  lobeR.scale.set(1.0, 1.0, 0.36);
  lobeR.position.set(0.075, -0.66, 0);
  lobeR.rotation.z = 0.46;
  tailSec.add(lobeR);
  root.add(tailSec);

  // === Section 1: Lower Belly + Coral Stripes + Iconic Lime Wedge & Daikon Puff (eaten on Bite 2!) ===
  const lowerSec = new THREE.Group();
  const lowerBody = makeFishSlice(0.205, 0.115, 0.34, 0.14, 0.43, true, true);
  lowerBody.position.y = -0.25;
  lowerSec.add(lowerBody);

  // Tiny green lime wedge attached on the lower-left side (matching the plush reference!)
  const limeGeo = track(new THREE.CylinderGeometry(0.095, 0.095, 0.036, 8, 1, false, 0, Math.PI));
  limeGeo.rotateX(Math.PI * 0.5);
  const lime = new THREE.Mesh(limeGeo, limeMat);
  lime.position.set(-0.155, -0.24, 0.09);
  lime.rotation.set(0.15, -0.35, 1.25);
  lowerSec.add(lime);

  // Tiny white plush grated-daikon puff right below the lime slice
  const daikonGeo = track(new THREE.SphereGeometry(0.062, 7, 6));
  const daikon = new THREE.Mesh(daikonGeo, whiteMat);
  daikon.scale.set(1.05, 0.92, 0.65);
  daikon.position.set(-0.125, -0.34, 0.115);
  lowerSec.add(daikon);
  root.add(lowerSec);

  // === Section 2: Pointed Snout Top (eaten on Bite 3!) ===
  const snoutSec = new THREE.Group();
  const upperTaper = makeFishSlice(0.115, 0.200, 0.25, 0.75, 0.94, true, false);
  upperTaper.position.y = 0.42;
  snoutSec.add(upperTaper);

  const snoutTipGeo = track(new THREE.ConeGeometry(0.115, 0.22, 10));
  const uvTip = snoutTipGeo.attributes.uv;
  for (let i = 0; i < uvTip.count; i++) {
    uvTip.setY(i, 0.93 + 0.07 * uvTip.getY(i));
  }
  uvTip.needsUpdate = true;
  const snoutTip = new THREE.Mesh(snoutTipGeo, bodyMat);
  snoutTip.rotation.y = Math.PI * 0.55;
  snoutTip.scale.set(1.0, 1.0, 0.72);
  snoutTip.position.y = 0.65;
  snoutSec.add(snoutTip);
  root.add(snoutSec);

  // === Section 3: Center Chest with Iconic Mint Face Window & Two Little Hands (final Bite 4!) ===
  const centerSec = new THREE.Group();
  const midBody = makeFishSlice(0.200, 0.205, 0.38, 0.43, 0.75, true, true);
  midBody.position.y = 0.11;
  centerSec.add(midBody);

  // Iconic rounded mint-green face hood on the front chest (+Z)
  const faceGeo = track(new THREE.BoxGeometry(0.25, 0.175, 0.055));
  const faceMesh = new THREE.Mesh(faceGeo, [
    mintMat,
    mintMat,
    mintMat,
    mintMat,
    faceMat, // +Z front displays the crisp pixel-art eyes & straight mouth + silver rim!
    mintMat,
  ]);
  faceMesh.position.set(-0.015, 0.21, 0.145);
  centerSec.add(faceMesh);

  // Two adorable stubby mint-green plush hands resting right beneath the face on the chest!
  const handGeo = track(new THREE.BoxGeometry(0.088, 0.105, 0.075));
  const handL = new THREE.Mesh(handGeo, mintMat);
  handL.position.set(-0.095, 0.065, 0.162);
  handL.rotation.set(0.12, 0.08, 0.08);
  centerSec.add(handL);

  const handR = new THREE.Mesh(handGeo, mintMat);
  handR.position.set(0.068, 0.065, 0.162);
  handR.rotation.set(0.12, -0.08, -0.08);
  centerSec.add(handR);

  root.add(centerSec);

  return {
    root,
    sections: [tailSec, lowerSec, snoutSec, centerSec],
    geometries,
  };
}

/**
 * Creates a standalone low-poly Dried Fish model for the 3D pixelated tool cursor overlay.
 */
export function createLowPolyDriedFish() {
  const bodyTex = createFishBodyTexture();
  const faceTex = createFishFaceTexture();
  const limeTex = createLimeSliceTexture();

  const shared = {
    bodyMat: makeFlatMat({ map: bodyTex, roughness: 0.88 }),
    tailMat: makeFlatMat({ color: 0xb9cde4, roughness: 0.88 }),
    mintMat: makeFlatMat({ color: 0xcbe7d8, roughness: 0.88 }),
    faceMat: makeFlatMat({ map: faceTex, roughness: 0.86 }),
    limeMat: makeFlatMat({ map: limeTex, roughness: 0.84 }),
    whiteMat: makeFlatMat({ color: 0xf7f8fb, roughness: 0.92 }),
    cutMat: makeFlatMat({ color: 0xf4e0c8, roughness: 0.90 }),
  };

  const root = new THREE.Group();
  const rig = new THREE.Group();
  const built = buildSegmentedDriedFish(shared);
  built.root.scale.setScalar(1.42);
  rig.add(built.root);

  // Tilted playfully like holding a dried fish treat ready to toss!
  rig.rotation.set(0.18, -0.22, -0.52);
  rig.position.set(0.04, 0.02, 0.0);
  root.add(rig);

  root.userData = {
    rig,
    baseRot: new THREE.Euler(0.18, -0.22, -0.52),
    basePos: new THREE.Vector3(0.04, 0.02, 0.0),
    anchorX: 0.04,
    anchorY: -0.04,
    baseSize: 130,
    hasTapBounce: true,
  };
  return root;
}

/**
 * Manages the active thrown Dried Fish treat in world space:
 * - Single-treat cooldown (cannot throw another until cat finishes eating current one!)
 * - 3D parabolic toss + realistic snow bounce + collision deflection off snow sculptures & cat
 * - 4-stage bite-by-bite consumption + colorful pixel crumb particle bursts
 */
export class DriedFishManager {
  constructor(scene, camera) {
    this.scene = scene;
    this.camera = camera;

    this.bodyTex = createFishBodyTexture();
    this.faceTex = createFishFaceTexture();
    this.limeTex = createLimeSliceTexture();

    this.sharedMats = {
      bodyMat: makeFlatMat({ map: this.bodyTex, roughness: 0.88 }),
      tailMat: makeFlatMat({ color: 0xb9cde4, roughness: 0.88 }),
      mintMat: makeFlatMat({ color: 0xcbe7d8, roughness: 0.88 }),
      faceMat: makeFlatMat({ map: this.faceTex, roughness: 0.86 }),
      limeMat: makeFlatMat({ map: this.limeTex, roughness: 0.84 }),
      whiteMat: makeFlatMat({ color: 0xf7f8fb, roughness: 0.92 }),
      cutMat: makeFlatMat({ color: 0xf4e0c8, roughness: 0.90 }),
    };

    // Ground contact shadow beneath the fish
    this.shadowGeo = new THREE.CircleGeometry(0.36, 14);
    this.shadowGeo.rotateX(-Math.PI / 2);
    this.dayShadowColor = new THREE.Color(0x889db8);
    this.nightShadowColor = new THREE.Color(0x242c57);
    this.shadowMat = new THREE.MeshBasicMaterial({
      color: 0x889db8,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    });

    // Shared tiny pixel crumb geometry for eating particles & snow puffs
    this.crumbGeo = new THREE.BoxGeometry(0.048, 0.048, 0.048);
    this.crumbColors = [0xf3a280, 0x86aed6, 0xf6f7fa, 0xcbe7d8, 0x8ed648];
    this.activeCrumbBursts = [];

    this.activeFish = null;
    this.cooldownUnlockDelay = 0; // Tiny post-meal grace delay before next throw
    this.onCooldownChange = null;
    this._lastLocked = false;
  }

  setNight(value) {
    const v = clamp(value, 0, 1);
    this.shadowMat.color.copy(this.dayShadowColor).lerp(this.nightShadowColor, v);
  }

  hasActiveFish() {
    return this.activeFish !== null;
  }

  canThrow() {
    return this.activeFish === null && this.cooldownUnlockDelay <= 0;
  }

  _notifyCooldownIfChanged() {
    const locked = !this.canThrow();
    if (locked !== this._lastLocked) {
      this._lastLocked = locked;
      if (typeof this.onCooldownChange === 'function') {
        this.onCooldownChange(locked);
      }
    }
  }

  /**
   * Computes safe front-mid-back snowfield landing coordinates so the cat can always reach the fish.
   */
  _clampLandingTarget(worldX, worldZ) {
    const z = clamp(worldZ, -21.2, -10.2);
    const camPos = this.camera.position;
    const dist = Math.hypot(camPos.y, camPos.z - z);
    const halfH = Math.tan(THREE.MathUtils.degToRad(this.camera.fov) * 0.5) * dist;
    const halfW = halfH * this.camera.aspect;
    const xMargin = Math.max(0.75, halfW * 0.12);
    const xLimit = Math.max(0.60, Math.min(12.5, halfW - xMargin));
    return {
      x: clamp(worldX, -xLimit, xLimit),
      z,
    };
  }

  /**
   * Launches a dried fish along a physical 3D parabolic arc toward (targetX, targetZ).
   * Returns true if thrown, false if cooldown is active.
   */
  throwFish(targetX, targetZ, onBounceSound) {
    if (!this.canThrow()) return false;

    const target = this._clampLandingTarget(targetX, targetZ);

    // Launch from lower-foreground tossing arc so the parabola reads clearly at any zoom level
    const camZ = this.camera.position.z;
    const startX = target.x * 0.35 + (Math.random() - 0.5) * 0.6;
    const startY = 3.5;
    const startZ = Math.min(-8.6, camZ - 2.6);

    const gravity = -24.0;
    const flightTime = 0.54;
    const restHeight = 0.105; // Real collision half-height when lying flat on snow

    const vx = (target.x - startX) / flightTime;
    const vz = (target.z - startZ) / flightTime;
    const vy = (restHeight - startY - 0.5 * gravity * flightTime * flightTime) / flightTime;

    const built = buildSegmentedDriedFish(this.sharedMats);
    const group = new THREE.Group();
    group.position.set(startX, startY, startZ);

    // Compact mascot-matching treat scale (~0.74 world units long, super readable & cute next to the cat!)
    built.root.scale.setScalar(0.56);
    // Lay flat along X-Z plane when resting (face & two little hands facing UP toward viewer!)
    built.root.rotation.set(-Math.PI * 0.5, 0, Math.PI * 0.35);
    built.root.traverse((obj) => {
      if (obj.isMesh) obj.renderOrder = 6;
    });
    group.add(built.root);
    this.scene.add(group);

    const shadow = new THREE.Mesh(this.shadowGeo, this.shadowMat);
    shadow.scale.set(1.35, 1.0, 0.65);
    shadow.position.set(startX + 0.08, 0.013, startZ + 0.08);
    shadow.renderOrder = 2;
    this.scene.add(shadow);

    this.activeFish = {
      group,
      meshRoot: built.root,
      sections: built.sections,
      geometries: built.geometries,
      shadow,
      pos: group.position,
      vel: new THREE.Vector3(vx, vy, vz),
      gravity,
      restHeight,
      collisionRadius: 0.34,
      // Playful mid-air spin that settles face-up on snow after bouncing
      rotX: -Math.PI * 0.5 + 0.8,
      rotY: 0.0,
      rotZ: Math.PI * 0.35,
      angVelX: 7.5,
      angVelZ: 5.2,
      bounces: 0,
      settled: false,
      bitesTaken: 0,
      maxBites: 4,
      biteRecoil: 0,
      onBounceSound: typeof onBounceSound === 'function' ? onBounceSound : null,
    };

    this._notifyCooldownIfChanged();
    return true;
  }

  /**
   * Returns current fish world position for the cat to chase/eat (once airborne or landed).
   */
  getFishTarget() {
    if (!this.activeFish) return null;
    return {
      x: this.activeFish.pos.x,
      y: this.activeFish.pos.y,
      z: this.activeFish.pos.z,
      settled: this.activeFish.settled,
      bounces: this.activeFish.bounces,
      remainingBites: this.activeFish.maxBites - this.activeFish.bitesTaken,
    };
  }

  /**
   * Called by the cat on each chomp: removes the next fish section, triggers recoil & pixel crumb burst.
   * Returns { finished: boolean, bitesTaken: number }.
   */
  takeBite() {
    const f = this.activeFish;
    if (!f) return { finished: true, bitesTaken: 4 };

    const idx = f.bitesTaken;
    if (idx < f.sections.length) {
      f.sections[idx].visible = false;
    }
    f.bitesTaken += 1;
    f.biteRecoil = 1.0;

    // Burst crisp pixel treat crumbs (coral, blue, white, mint, lime) right out of the chomped fish!
    const isFinal = f.bitesTaken >= f.maxBites;
    this._spawnCrumbBurst(f.pos.x, f.pos.y + 0.08, f.pos.z, isFinal ? 14 : 9);

    if (isFinal) {
      this._removeActiveFish();
      this.cooldownUnlockDelay = 0.25;
      this._notifyCooldownIfChanged();
      return { finished: true, bitesTaken: 4 };
    }

    return { finished: false, bitesTaken: f.bitesTaken };
  }

  _spawnCrumbBurst(cx, cy, cz, count = 10) {
    const particles = [];
    for (let i = 0; i < count; i++) {
      const color = this.crumbColors[i % this.crumbColors.length];
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.crumbGeo, mat);
      mesh.position.set(cx, cy, cz);
      mesh.renderOrder = 10;
      this.scene.add(mesh);

      const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
      const speed = 0.65 + Math.random() * 0.65;
      particles.push({
        mesh,
        mat,
        cx,
        cy,
        cz,
        vx: Math.cos(angle) * speed,
        vy: 1.15 + Math.random() * 0.85,
        vz: Math.sin(angle) * speed,
        spinX: (Math.random() - 0.5) * 14,
        spinY: (Math.random() - 0.5) * 14,
      });
    }
    this.activeCrumbBursts.push({ particles, elapsed: 0, duration: 0.52 });
  }

  _spawnSnowBouncePuff(cx, cz, intensity = 1.0) {
    const particles = [];
    const count = Math.round(6 * intensity);
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xf7faff,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.crumbGeo, mat);
      mesh.position.set(cx, 0.05, cz);
      mesh.renderOrder = 8;
      this.scene.add(mesh);

      const angle = (i / Math.max(count, 1)) * Math.PI * 2 + 0.25;
      const speed = (0.35 + (i % 3) * 0.14) * intensity;
      particles.push({
        mesh,
        mat,
        cx,
        cy: 0.05,
        cz,
        vx: Math.cos(angle) * speed,
        vy: (0.48 + (i % 2) * 0.22) * intensity,
        vz: Math.sin(angle) * speed,
        spinX: 4,
        spinY: 5,
      });
    }
    if (particles.length > 0) {
      this.activeCrumbBursts.push({ particles, elapsed: 0, duration: 0.36 });
    }
  }

  _removeActiveFish() {
    const f = this.activeFish;
    if (!f) return;
    this.scene.remove(f.group);
    this.scene.remove(f.shadow);
    f.geometries.forEach((g) => g.dispose());
    this.activeFish = null;
  }

  /**
   * Advances parabolic flight, multi-bounce snow collision, sculpture deflection & crumb VFX at 60fps.
   * @param {number} dt
   * @param {Array<THREE.Object3D>} sculptureGroups - placed 3D snow sculptures for elastic collision
   * @param {{ x: number, y: number, z: number } | null} catPos - cat world pos for gentle bounce deflection
   */
  update(dt, sculptureGroups = [], catPos = null) {
    const safeDt = Math.min(dt, 0.05);

    if (this.cooldownUnlockDelay > 0) {
      this.cooldownUnlockDelay = Math.max(0, this.cooldownUnlockDelay - safeDt);
      if (this.cooldownUnlockDelay === 0) {
        this._notifyCooldownIfChanged();
      }
    }

    const f = this.activeFish;
    if (f) {
      if (!f.settled) {
        // Ballistic gravity integration
        f.vel.y += f.gravity * safeDt;
        f.pos.x += f.vel.x * safeDt;
        f.pos.y += f.vel.y * safeDt;
        f.pos.z += f.vel.z * safeDt;

        // Mid-air tumble rotation
        f.rotX += f.angVelX * safeDt;
        f.rotZ += f.angVelZ * safeDt;

        // Real horizontal collision against placed 3D Snow Pigeon / Snow Dino sculptures!
        if (f.pos.y < 0.92 && Array.isArray(sculptureGroups)) {
          const minDist = f.collisionRadius + 0.42;
          for (let i = 0; i < sculptureGroups.length; i++) {
            const sc = sculptureGroups[i];
            const dx = f.pos.x - sc.position.x;
            const dz = f.pos.z - sc.position.z;
            const d = Math.hypot(dx, dz);
            if (d > 0.001 && d < minDist) {
              const nx = dx / d;
              const nz = dz / d;
              f.pos.x = sc.position.x + nx * minDist;
              f.pos.z = sc.position.z + nz * minDist;
              const vn = f.vel.x * nx + f.vel.z * nz;
              if (vn < 0) {
                f.vel.x -= 1.55 * vn * nx;
                f.vel.z -= 1.55 * vn * nz;
                f.vel.y = Math.max(f.vel.y, 1.8);
                f.angVelZ += (Math.random() - 0.5) * 6;
              }
            }
          }
        }

        // Gentle deflection if thrown directly onto the cat's body while airborne
        if (catPos && f.bounces === 0 && f.pos.y < 0.72 && catPos.y < 0.25) {
          const dx = f.pos.x - catPos.x;
          const dz = f.pos.z - catPos.z;
          const d = Math.hypot(dx, dz);
          const minDist = f.collisionRadius + 0.36;
          if (d > 0.001 && d < minDist) {
            const nx = dx / d;
            const nz = dz / d;
            f.pos.x = catPos.x + nx * minDist;
            f.pos.z = catPos.z + nz * minDist;
            f.vel.x = nx * 2.2;
            f.vel.z = nz * 2.2;
            f.vel.y = Math.max(f.vel.y, 2.4);
          }
        }

        // Keep bounced fish inside reachable snowfield bounds
        const bounds = this._clampLandingTarget(f.pos.x, f.pos.z);
        if (Math.abs(f.pos.x - bounds.x) > 0.001) {
          f.pos.x = bounds.x;
          f.vel.x *= -0.5;
        }
        if (Math.abs(f.pos.z - bounds.z) > 0.001) {
          f.pos.z = bounds.z;
          f.vel.z *= -0.5;
        }

        // Snow-plane collision & realistic multi-hop elastic bounce!
        if (f.pos.y <= f.restHeight) {
          f.pos.y = f.restHeight;
          const impactSpeed = Math.abs(f.vel.y);
          f.bounces += 1;

          if (impactSpeed > 1.35 && f.bounces <= 3) {
            // Rebound off packed winter snow with damped energy & horizontal friction
            const restitution = f.bounces === 1 ? 0.44 : 0.34;
            f.vel.y = impactSpeed * restitution;
            f.vel.x *= 0.58;
            f.vel.z *= 0.58;
            f.angVelX *= 0.42;
            f.angVelZ *= 0.48;

            const intensity = clamp(impactSpeed / 9.0, 0.45, 1.0);
            this._spawnSnowBouncePuff(f.pos.x, f.pos.z, intensity);
            if (f.onBounceSound) {
              const depthFactor = clamp((-f.pos.z - 10.2) / 16.5, 0, 1);
              f.onBounceSound(depthFactor, intensity);
            }
          } else {
            // Settle smoothly face-up on snow
            f.vel.set(0, 0, 0);
            f.angVelX = 0;
            f.angVelZ = 0;
            f.settled = true;
          }
        }
      }

      // Smoothly level the fish face-up once it bounces / settles so its mint face & little hands face camera!
      if (f.settled || f.bounces >= 1) {
        const settleRate = f.settled ? 14 : 6;
        const k = 1 - Math.exp(-safeDt * settleRate);
        f.rotX = THREE.MathUtils.lerp(f.rotX, -Math.PI * 0.5, k);
        // Settle Z rotation neatly diagonally across the snow
        f.rotZ = THREE.MathUtils.lerp(f.rotZ, Math.PI * 0.32, k * 0.7);
      }

      // Juicy bite squash-recoil when cat takes a chomp!
      let scaleX = 0.56;
      let scaleY = 0.56;
      let scaleZ = 0.56;
      let biteHop = 0;
      if (f.biteRecoil > 0.001) {
        f.biteRecoil = Math.max(0, f.biteRecoil - safeDt * 4.5);
        const w = Math.sin(f.biteRecoil * Math.PI);
        scaleX = 0.56 * (1 + w * 0.18);
        scaleY = 0.56 * (1 - w * 0.14);
        scaleZ = 0.56 * (1 + w * 0.16);
        biteHop = w * 0.07;
      }

      f.meshRoot.rotation.set(f.rotX, f.rotY, f.rotZ);
      f.meshRoot.scale.set(scaleX, scaleY, scaleZ);
      f.meshRoot.position.y = biteHop;

      // Update dynamic ground contact shadow
      const h = Math.max(0, f.pos.y - f.restHeight);
      const hScale = clamp(1.0 - h * 0.18, 0.42, 1.0);
      const remainRatio = (f.maxBites - f.bitesTaken) / f.maxBites;
      const off = 0.06 + h * 0.12;
      f.shadow.position.set(f.pos.x + off, 0.013, f.pos.z + off);
      f.shadow.rotation.y = f.rotZ;
      f.shadow.scale.set(1.35 * hScale * (0.45 + 0.55 * remainRatio), 1.0, 0.65 * hScale);
      this.shadowMat.opacity = clamp(0.26 - h * 0.055, 0.07, 0.28);
    }

    // Update pixel crumb & snow bounce particles
    for (let i = this.activeCrumbBursts.length - 1; i >= 0; i--) {
      const burst = this.activeCrumbBursts[i];
      burst.elapsed += safeDt;
      const life = burst.elapsed / burst.duration;
      if (life >= 1.0) {
        for (const p of burst.particles) {
          this.scene.remove(p.mesh);
          p.mat.dispose();
        }
        this.activeCrumbBursts.splice(i, 1);
        continue;
      }
      const pt = burst.elapsed;
      const fade = Math.max(0, 1 - life * life);
      for (const p of burst.particles) {
        p.mesh.position.set(
          p.cx + p.vx * pt,
          Math.max(0.025, p.cy + p.vy * pt - 4.4 * pt * pt),
          p.cz + p.vz * pt
        );
        p.mesh.rotation.x += p.spinX * safeDt;
        p.mesh.rotation.y += p.spinY * safeDt;
        p.mesh.scale.setScalar(Math.max(0.01, 1 - life * 0.55));
        p.mat.opacity = fade * 0.95;
      }
    }
  }

  dispose() {
    this._removeActiveFish();
    for (const b of this.activeCrumbBursts) {
      for (const p of b.particles) {
        this.scene.remove(p.mesh);
        p.mat.dispose();
      }
    }
    this.activeCrumbBursts.length = 0;

    this.bodyTex.dispose();
    this.faceTex.dispose();
    this.limeTex.dispose();
    Object.values(this.sharedMats).forEach((m) => m.dispose());
    this.shadowGeo.dispose();
    this.shadowMat.dispose();
    this.crumbGeo.dispose();
  }
}
