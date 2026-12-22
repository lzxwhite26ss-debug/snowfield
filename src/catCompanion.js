import * as THREE from 'three';

// ============================================================================
// Snowfield Retro Low-Poly Pixel Christmas Cat Companion
// - 100% code-authored geometry + crisp NearestFilter pixel-art CanvasTextures
// - Faithful to the plush tabby reference: cream-beige fur, caramel tabby stripes
//   (forehead, cheeks, back, legs, banded tail), tilted Santa hat with fluffy trim
//   & pom-pom, red-green tartan plaid Christmas scarf with fringe tassels,
//   2 stiff whiskers per cheek, and 3 tactile expressions (idle, blissful happy,
//   wide-eyed stunned when picked up by the scruff).
// - Autonomous walking confined to front-mid-back snowfield so it never shrinks tiny.
// - Click/tap: blissful happy face + upturned smile + floating sakura-pink pixel hearts.
// - Long-press/drag: lifted by scruff of neck with hanging body, dangling hind legs,
//   pendulum physics & wide stunned eyes; drops with cushioned squash-rebound recovery.
// ============================================================================

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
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
 * Generates crisp pixel-art tabby fur texture for the cat's head:
 * warm biscuit-cream plush grain + 3 caramel forehead stripes + cheek stripes.
 */
function createHeadTabbyTexture() {
  return makePixelTexture(64, 32, (ctx, w, h) => {
    // Warm cream-beige plush base
    ctx.fillStyle = '#E8D1B2';
    ctx.fillRect(0, 0, w, h);

    // Subtle retro pixel plush dither
    let seed = 4219;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const r = rand();
        if (r < 0.14) {
          ctx.fillStyle = '#DFC4A0';
          ctx.fillRect(x, y, 1, 1);
        } else if (r > 0.88) {
          ctx.fillStyle = '#F2E2CA';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }

    // Slightly brighter soft cream muzzle area on front (+Z maps around u=0.25 on SphereGeometry)
    // Note: In Three.js SphereGeometry, phi=0 is -X, phi=PI/2 is +Z (u=0.25), phi=PI is +X (u=0.5),
    // phi=3PI/2 is -Z (u=0.75). We rotate head mesh Y by -PI/2 so u=0.5 (x=32) faces straight +Z!
    ctx.fillStyle = '#F0DEC5';
    ctx.fillRect(24, 15, 16, 12);
    ctx.fillRect(26, 13, 12, 15);

    // 3 bold caramel-ginger tabby forehead stripes fanning upward from brow (centered around x=32)
    ctx.fillStyle = '#A86B3B';
    // Center stripe
    ctx.fillRect(31, 4, 2, 9);
    ctx.fillStyle = '#945B2F';
    ctx.fillRect(31, 5, 1, 7);

    // Left forehead stripe (angled slightly outward)
    ctx.fillStyle = '#A86B3B';
    ctx.fillRect(27, 4, 2, 4);
    ctx.fillRect(26, 7, 2, 5);
    ctx.fillRect(25, 10, 2, 3);

    // Right forehead stripe
    ctx.fillRect(35, 4, 2, 4);
    ctx.fillRect(36, 7, 2, 5);
    ctx.fillRect(37, 10, 2, 3);

    // Iconic cheek tabby stripes (2 horizontal caramel strokes on each cheek)
    ctx.fillStyle = '#A66939';
    // Left cheek (x ~ 17..24)
    ctx.fillRect(16, 15, 7, 2);
    ctx.fillRect(18, 19, 5, 2);
    // Right cheek (x ~ 41..48)
    ctx.fillRect(41, 15, 7, 2);
    ctx.fillRect(41, 19, 5, 2);

    // Back-of-head tabby stripes so rear view is equally detailed
    ctx.fillStyle = '#A46839';
    ctx.fillRect(2, 6, 4, 16);
    ctx.fillRect(58, 6, 4, 16);
    ctx.fillRect(9, 8, 3, 12);
    ctx.fillRect(52, 8, 3, 12);
  });
}

/**
 * Generates crisp pixel-art tabby saddle stripes mapped specifically for the
 * horizontal CapsuleGeometry cat torso (u wraps belly -> flank -> spine -> flank -> belly;
 * v runs lengthwise from chest to rump).
 */
function createBodyTabbyTexture() {
  return makePixelTexture(64, 32, (ctx, w, h) => {
    // Warm biscuit-cream fur base
    ctx.fillStyle = '#E5CCA8';
    ctx.fillRect(0, 0, w, h);

    // Lighter soft cream underside along u ≈ 0 and u ≈ 1 (belly)
    ctx.fillStyle = '#F2E3CD';
    ctx.fillRect(0, 0, 11, h);
    ctx.fillRect(53, 0, 11, h);

    let seed = 8831;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const r = rand();
        if (r < 0.14) {
          ctx.fillStyle = '#DABF99';
          ctx.fillRect(x, y, 1, 1);
        } else if (r > 0.89) {
          ctx.fillStyle = '#F3E5D0';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }

    // Caramel-ginger tabby saddle stripes arching transversely over the spine (x=32) down both flanks
    const stripeRows = [6, 13, 20];
    for (const sy of stripeRows) {
      ctx.fillStyle = '#A5693A';
      ctx.fillRect(14, sy, 36, 3);
      ctx.fillStyle = '#B77B4B';
      ctx.fillRect(11, sy + 1, 4, 2);
      ctx.fillRect(49, sy + 1, 4, 2);
    }

    // Subtle dorsal tabby spine line along top center of the back (x ≈ 30..34)
    ctx.fillStyle = '#975E31';
    ctx.fillRect(30, 3, 4, 24);
  });
}

/**
 * Generates striped tabby leg texture (2 caramel rings on warm cream fur).
 */
function createLegTabbyTexture() {
  return makePixelTexture(32, 32, (ctx, w, h) => {
    ctx.fillStyle = '#E6CEAB';
    ctx.fillRect(0, 0, w, h);

    // Two distinct caramel tabby rings around the plush legs (just like reference photo!)
    ctx.fillStyle = '#A6693A';
    ctx.fillRect(0, 8, w, 4);
    ctx.fillRect(0, 17, w, 4);

    // Lighter cream paw tip at bottom
    ctx.fillStyle = '#F0E0C9';
    ctx.fillRect(0, 25, w, 7);

    let seed = 1923;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (rand() < 0.12) {
          ctx.fillStyle = 'rgba(130, 82, 42, 0.14)';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  });
}

/**
 * Generates festive red & forest-green Christmas tartan plaid pixel texture
 * with delicate gold & white thread accents matching the plush cat's scarf.
 */
function createTartanScarfTexture() {
  const tex = makePixelTexture(32, 32, (ctx, w, h) => {
    // Rich Christmas crimson red base
    ctx.fillStyle = '#B81E28';
    ctx.fillRect(0, 0, w, h);

    // Deep forest-green plaid blocks & bars
    ctx.fillStyle = '#174A2E';
    ctx.fillRect(0, 4, w, 8);
    ctx.fillRect(0, 20, w, 8);
    ctx.fillRect(4, 0, 8, h);
    ctx.fillRect(20, 0, 8, h);

    // Darker navy-pine intersections where green bands cross
    ctx.fillStyle = '#0D2F1D';
    ctx.fillRect(4, 4, 8, 8);
    ctx.fillRect(20, 4, 8, 8);
    ctx.fillRect(4, 20, 8, 8);
    ctx.fillRect(20, 20, 8, 8);

    // Bright crimson woven accent stripes
    ctx.fillStyle = '#D92E3A';
    ctx.fillRect(0, 14, w, 2);
    ctx.fillRect(14, 0, 2, h);

    // Fine Christmas gold & cream tartan overcheck lines
    ctx.fillStyle = '#E8C55A';
    ctx.fillRect(0, 7, w, 1);
    ctx.fillRect(7, 0, 1, h);
    ctx.fillRect(0, 23, w, 1);
    ctx.fillRect(23, 0, 1, h);

    ctx.fillStyle = '#F2EFE6';
    ctx.fillRect(0, 15, w, 1);
    ctx.fillRect(15, 0, 1, h);
  });
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Generates a crisp 16x16 sakura-pink pixel-art heart texture for click-pet particles.
 */
function createSakuraPixelHeartTexture() {
  const grid = [
    '................',
    '................',
    '...###....###...',
    '..#ppp#..#ppp#..',
    '.#pwwpp##ppppq#.',
    '.#pwpppppppppq#.',
    '.#pppppppppppq#.',
    '.#pppppppppppq#.',
    '..#pppppppppq#..',
    '...#pppppppq#...',
    '....#pppppq#....',
    '.....#pppq#.....',
    '......#pq#......',
    '.......##.......',
    '................',
    '................',
  ];
  const palette = {
    '#': '#5E273A', // Warm plum-ink retro pixel outline
    p: '#FF9EB8',   // Pure sakura pink fill
    q: '#EC7697',   // Soft rose-sakura lower shade
    w: '#FFF0F5',   // Crisp specular pixel highlight
  };
  return makePixelTexture(16, 16, (ctx) => {
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const fill = palette[grid[y][x]];
        if (fill) {
          ctx.fillStyle = fill;
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  });
}

function makeFlatMat(params) {
  return new THREE.MeshStandardMaterial({
    roughness: 0.88,
    metalness: 0.02,
    flatShading: true,
    ...params,
  });
}

export class SnowCatCompanion {
  constructor(scene, camera) {
    this.scene = scene;
    this.camera = camera;

    this._disposables = { geometries: [], materials: [], textures: [] };
    this.raycaster = new THREE.Raycaster();
    this._ndc = new THREE.Vector2();
    this._dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.05);
    this._rayHit = new THREE.Vector3();
    this._tmpVec = new THREE.Vector3();

    this.nightAmount = 0;
    this._dayShadowColor = new THREE.Color(0x889db8);
    this._nightShadowColor = new THREE.Color(0x242c57);

    // Core textures (crisp NearestFilter pixel art)
    this.headTex = this._trackTex(createHeadTabbyTexture());
    this.bodyTex = this._trackTex(createBodyTabbyTexture());
    this.legTex = this._trackTex(createLegTabbyTexture());
    this.scarfTex = this._trackTex(createTartanScarfTexture());
    this.heartTex = this._trackTex(createSakuraPixelHeartTexture());

    // Build hierarchical low-poly cat rig
    this.root = new THREE.Group();
    const initZ = -15.4;
    const initBounds = this._getSafeWanderBounds(initZ);
    const initX = clamp(-1.2, initBounds.xMin * 0.45, initBounds.xMax * 0.45);
    this.root.position.set(initX, 0, initZ);
    this.root.rotation.y = 0.32;
    this._buildCatModel();
    this.scene.add(this.root);

    // Independent ground contact shadow staying flat on y = 0.014 directly beneath the cat (1/2 mascot scale)
    const shadowGeo = this._trackGeo(new THREE.CircleGeometry(0.40, 14));
    shadowGeo.rotateX(-Math.PI / 2);
    this.shadowMat = this._trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x889db8,
        transparent: true,
        opacity: 0.27,
        depthWrite: false,
      })
    );
    this.shadowMesh = new THREE.Mesh(shadowGeo, this.shadowMat);
    this.shadowMesh.scale.set(1.08, 1.0, 1.32);
    this.shadowMesh.position.set(this.root.position.x + 0.07, 0.014, this.root.position.z + 0.07);
    this.shadowMesh.renderOrder = 2;
    this.scene.add(this.shadowMesh);

    // Landing snow-powder puffs (scaled for compact mascot)
    this.puffGeo = this._trackGeo(new THREE.BoxGeometry(0.045, 0.045, 0.045));
    this.activePuffs = [];

    // Floating sakura-pink pixel hearts
    this.activeHearts = [];

    // AI & animation state machine: 'idle' | 'walking' | 'petted' | 'held' | 'falling' | 'landing'
    this.state = 'idle';
    this.stateTimer = 1.1;
    this.walkPhase = 0;
    this.idleTime = 0;
    this.expression = 'normal';

    this.targetPos = new THREE.Vector3(-0.4, 0, -14.8);
    this.yaw = 0.35;
    this.walkSpeed = 0.92;

    // Scruff-drag & drop physics state
    this.liftHeight = 0;
    this.targetLiftPos = new THREE.Vector3();
    this.dragVelX = 0;
    this.dragVelZ = 0;
    this.swingRoll = 0;
    this.swingPitch = 0;
    this.swingRollVel = 0;
    this.swingPitchVel = 0;
    this.fallVy = 0;
    this.landingTimer = 0;
    this.onLandCallback = null;

    // Smooth blended pose values (so every state transition is 100% buttery & never snaps!)
    this._hangBlend = 0;
    this._happyBlend = 0;
    this._eatBlend = 0;
    this._eatBiteTimer = 0;
    this._eatAnimTime = 0;
    this._postMealTimer = 0;
    this._legAngles = { fl: 0, fr: 0, bl: 0, br: 0 };
    this._legSplay = 0;
    this._headNod = 0;
    this._headTilt = 0;
    this._headYaw = 0;
    this._targetHeadYaw = 0;
    this._targetHeadTilt = 0;

    this.setExpression('normal');
  }

  _trackGeo(g) {
    this._disposables.geometries.push(g);
    return g;
  }

  _trackMat(m) {
    this._disposables.materials.push(m);
    return m;
  }

  _trackTex(t) {
    this._disposables.textures.push(t);
    return t;
  }

  _buildCatModel() {
    const headMat = this._trackMat(makeFlatMat({ map: this.headTex, roughness: 0.90 }));
    const bodyMat = this._trackMat(makeFlatMat({ map: this.bodyTex, roughness: 0.90 }));
    const legMat = this._trackMat(makeFlatMat({ map: this.legTex, roughness: 0.90 }));
    const creamMat = this._trackMat(makeFlatMat({ color: 0xe9d3b4, roughness: 0.90 }));
    const caramelMat = this._trackMat(makeFlatMat({ color: 0xa6693a, roughness: 0.88 }));
    const earPinkMat = this._trackMat(makeFlatMat({ color: 0xf4d4da, roughness: 0.86 }));
    const whiskerMat = this._trackMat(makeFlatMat({ color: 0xd8bb92, roughness: 0.85 }));
    const stitchDarkMat = this._trackMat(makeFlatMat({ color: 0x4b2c1b, roughness: 0.82 }));
    const eyeWhiteMat = this._trackMat(
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, flatShading: true })
    );
    const blushMat = this._trackMat(
      new THREE.MeshBasicMaterial({ color: 0xff9fb8, transparent: true, opacity: 0.78 })
    );
    const hatRedMat = this._trackMat(makeFlatMat({ color: 0xd4252e, roughness: 0.84 }));
    const hatFurMat = this._trackMat(makeFlatMat({ color: 0xf7f8fb, roughness: 0.95 }));
    const scarfMat = this._trackMat(makeFlatMat({ map: this.scarfTex, roughness: 0.86 }));
    const fringeRedMat = this._trackMat(makeFlatMat({ color: 0xb81e28, roughness: 0.90 }));
    const fringeGreenMat = this._trackMat(makeFlatMat({ color: 0x174a2e, roughness: 0.90 }));

    // Compact mascot scale (1/2 of previous size) so the cat accents the snowfield without overpowering drawings
    this.modelRoot = new THREE.Group();
    this.modelRoot.scale.setScalar(0.53);
    this.root.add(this.modelRoot);

    // Body pivot placed near the scruff/shoulders (y = 0.64, z = 0.16) so picking up by scruff
    // naturally dangles the torso & hind legs underneath!
    this.bodyPivot = new THREE.Group();
    this.bodyPivot.position.set(0, 0.64, 0.16);
    this.modelRoot.add(this.bodyPivot);

    // Everything inside bodyContent is offset relative to bodyPivot (0, 0.64, 0.16)
    this.bodyContent = new THREE.Group();
    this.bodyContent.position.set(0, -0.64, -0.16);
    this.bodyPivot.add(this.bodyContent);

    // === 1. Sleek Feline Capsule Torso (straight cylinder middle + rounded chest & rump hemispheres) ===
    const torsoGeo = this._trackGeo(new THREE.CapsuleGeometry(0.285, 0.54, 4, 10));
    torsoGeo.rotateX(Math.PI * 0.5); // Axis runs lengthwise from rump (-Z) to chest (+Z)
    // Gentle real-cat tummy tuck in the middle underside so the silhouette reads lithe & natural
    const tPos = torsoGeo.attributes.position;
    for (let i = 0; i < tPos.count; i++) {
      const x = tPos.getX(i);
      const y = tPos.getY(i);
      const z = tPos.getZ(i);
      if (y < -0.04 && Math.abs(z) < 0.30) {
        const waistFactor = Math.cos((z / 0.30) * Math.PI * 0.5);
        tPos.setY(i, y + waistFactor * 0.032);
      }
      // Very subtle slimming at the waist for realistic feline proportions
      if (Math.abs(z) < 0.28) {
        const slim = 1.0 - Math.cos((z / 0.28) * Math.PI * 0.5) * 0.045;
        tPos.setX(i, x * slim);
      }
    }
    torsoGeo.computeVertexNormals();

    const torso = new THREE.Mesh(torsoGeo, bodyMat);
    torso.scale.set(1.04, 0.96, 1.0);
    torso.position.set(0, 0.57, -0.06);
    this.bodyContent.add(torso);

    // === 2. Four Articulated Tabby Legs with Embedded Plush Hip/Shoulder Sockets ===
    const makeLeg = (x, y, z, isBack) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, y, z);

      // Rounded plush hip/shoulder ball joint embedded seamlessly into the capsule torso
      const jointGeo = this._trackGeo(new THREE.SphereGeometry(isBack ? 0.158 : 0.145, 8, 6));
      const joint = new THREE.Mesh(jointGeo, creamMat);
      joint.scale.set(1.0, 1.06, isBack ? 1.14 : 1.04);
      joint.position.set(0, 0.02, 0);
      pivot.add(joint);

      const legLen = isBack ? 0.47 : 0.46;
      const limbGeo = this._trackGeo(new THREE.CylinderGeometry(0.128, 0.114, legLen, 7, 1));
      const limb = new THREE.Mesh(limbGeo, legMat);
      limb.position.set(0, -legLen * 0.46, 0);
      pivot.add(limb);

      // Soft rounded plush paw foot at bottom of leg
      const pawGeo = this._trackGeo(new THREE.SphereGeometry(0.128, 7, 6));
      const paw = new THREE.Mesh(pawGeo, creamMat);
      paw.scale.set(1.02, 0.72, 1.18);
      paw.position.set(0, -legLen + 0.05, 0.035);
      pivot.add(paw);

      this.bodyContent.add(pivot);
      return pivot;
    };

    // Pivots aligned cleanly to the front chest and rear rump ends of the cylindrical torso
    this.legs = {
      fl: makeLeg(0.165, 0.47, 0.21, false),
      fr: makeLeg(-0.165, 0.47, 0.21, false),
      bl: makeLeg(0.170, 0.48, -0.31, true),
      br: makeLeg(-0.170, 0.48, -0.31, true),
    };

    // === 3. Articulated 3-Segment Banded Tabby Tail (deeply rooted into rear hemisphere) ===
    this.tailBase = new THREE.Group();
    this.tailBase.position.set(0, 0.65, -0.46); // Embedded inside rear rump hemisphere — zero gap!
    this.tailBase.rotation.x = -0.68;
    this.bodyContent.add(this.tailBase);

    // Rounded tail-root socket seamlessly bridging rump & first tail segment
    const tRootGeo = this._trackGeo(new THREE.SphereGeometry(0.115, 7, 6));
    const tRoot = new THREE.Mesh(tRootGeo, creamMat);
    tRoot.position.set(0, 0.0, 0);
    this.tailBase.add(tRoot);

    const tSeg1Geo = this._trackGeo(new THREE.CylinderGeometry(0.088, 0.108, 0.28, 7));
    const tSeg1 = new THREE.Mesh(tSeg1Geo, creamMat);
    tSeg1.position.set(0, 0.13, 0);
    this.tailBase.add(tSeg1);

    const tBand1Geo = this._trackGeo(new THREE.CylinderGeometry(0.092, 0.098, 0.11, 7));
    const tBand1 = new THREE.Mesh(tBand1Geo, caramelMat);
    tBand1.position.set(0, 0.19, 0);
    this.tailBase.add(tBand1);

    this.tailMid = new THREE.Group();
    this.tailMid.position.set(0, 0.25, 0);
    this.tailMid.rotation.x = 0.12;
    this.tailBase.add(this.tailMid);

    // Smooth ball joint between tail segment 1 & 2
    const tJoint1Geo = this._trackGeo(new THREE.SphereGeometry(0.090, 7, 6));
    const tJoint1 = new THREE.Mesh(tJoint1Geo, caramelMat);
    this.tailMid.add(tJoint1);

    const tSeg2Geo = this._trackGeo(new THREE.CylinderGeometry(0.080, 0.089, 0.24, 7));
    const tSeg2 = new THREE.Mesh(tSeg2Geo, creamMat);
    tSeg2.position.set(0, 0.11, 0);
    this.tailMid.add(tSeg2);

    const tBand2Geo = this._trackGeo(new THREE.CylinderGeometry(0.084, 0.087, 0.11, 7));
    const tBand2 = new THREE.Mesh(tBand2Geo, caramelMat);
    tBand2.position.set(0, 0.14, 0);
    this.tailMid.add(tBand2);

    this.tailTip = new THREE.Group();
    this.tailTip.position.set(0, 0.21, 0);
    this.tailTip.rotation.x = 0.08;
    this.tailMid.add(this.tailTip);

    // Smooth ball joint between tail segment 2 & tip
    const tJoint2Geo = this._trackGeo(new THREE.SphereGeometry(0.082, 7, 6));
    const tJoint2 = new THREE.Mesh(tJoint2Geo, creamMat);
    this.tailTip.add(tJoint2);

    const tTipGeo = this._trackGeo(new THREE.SphereGeometry(0.090, 7, 6));
    const tTip = new THREE.Mesh(tTipGeo, caramelMat);
    tTip.scale.set(0.95, 1.45, 0.95);
    tTip.position.set(0, 0.09, 0);
    this.tailTip.add(tTip);

    // === 4. Festive Red-Green Tartan Plaid Christmas Scarf (Collar + 2 Swaying Fringe Tails) ===
    const collarGeo = this._trackGeo(new THREE.TorusGeometry(0.28, 0.088, 6, 12));
    collarGeo.rotateX(Math.PI * 0.5);
    const collar = new THREE.Mesh(collarGeo, scarfMat);
    collar.position.set(0, 0.64, 0.33);
    collar.rotation.x = 0.36;
    collar.scale.set(1.06, 1.0, 0.96);
    this.bodyContent.add(collar);

    const buildScarfTail = (length, width, xOff, zOff, rotY, rotZ) => {
      const pivot = new THREE.Group();
      pivot.position.set(xOff, 0.58, zOff);
      pivot.rotation.set(0.22, rotY, rotZ);

      const ribbonGeo = this._trackGeo(new THREE.BoxGeometry(width, length, 0.055));
      const ribbon = new THREE.Mesh(ribbonGeo, scarfMat);
      ribbon.position.set(0, -length * 0.5, 0);
      pivot.add(ribbon);

      // Cute alternating red & forest-green fringe tassels at the scarf end!
      const tasselGeo = this._trackGeo(new THREE.BoxGeometry(0.022, 0.13, 0.022));
      for (let i = 0; i < 6; i++) {
        const tx = -width * 0.40 + (i / 5) * (width * 0.80);
        const tMesh = new THREE.Mesh(tasselGeo, i % 2 === 0 ? fringeRedMat : fringeGreenMat);
        tMesh.position.set(tx, -length - 0.055, (i % 2 === 0 ? 1 : -1) * 0.008);
        tMesh.rotation.z = (i - 2.5) * 0.05;
        pivot.add(tMesh);
      }

      this.bodyContent.add(pivot);
      return pivot;
    };

    // Two overlapping dangling plaid scarf tails draped prominently to the cat's front-left
    this.scarfTailA = buildScarfTail(0.56, 0.23, -0.18, 0.49, -0.24, -0.36);
    this.scarfTailB = buildScarfTail(0.48, 0.21, -0.29, 0.44, -0.42, -0.54);

    // === 5. Plump Wide Plush Head + Ears + Whiskers + Santa Hat + 3 Expressions ===
    this.headPivot = new THREE.Group();
    this.headPivot.position.set(0, 0.84, 0.44);
    this.bodyContent.add(this.headPivot);

    // Wide rounded plush head (rotated -PI/2 around Y so u=0.5 forehead stripes face +Z!)
    const headGeo = this._trackGeo(new THREE.SphereGeometry(0.44, 12, 9));
    const headMesh = new THREE.Mesh(headGeo, headMat);
    headMesh.scale.set(1.06, 0.88, 1.24); // After -PI/2 Y rotation: X becomes width 1.24, Z becomes depth 1.06!
    headMesh.rotation.y = -Math.PI * 0.5;
    this.headPivot.add(headMesh);

    // Cute triangular low-poly ears with caramel backs and blush-pink inner triangles
    const makeEar = (side) => {
      const earGroup = new THREE.Group();
      earGroup.position.set(side * 0.36, 0.30, -0.02);
      earGroup.rotation.set(0.10, side * 0.18, -side * 0.36);

      const outerGeo = this._trackGeo(new THREE.ConeGeometry(0.18, 0.34, 4));
      outerGeo.rotateY(Math.PI * 0.25);
      const outer = new THREE.Mesh(outerGeo, caramelMat);
      outer.scale.set(1.0, 1.0, 0.62);
      outer.position.set(0, 0.12, 0);
      earGroup.add(outer);

      const innerGeo = this._trackGeo(new THREE.ConeGeometry(0.115, 0.23, 4));
      innerGeo.rotateY(Math.PI * 0.25);
      const inner = new THREE.Mesh(innerGeo, earPinkMat);
      inner.scale.set(1.0, 1.0, 0.45);
      inner.position.set(0, 0.10, 0.048);
      earGroup.add(inner);

      this.headPivot.add(earGroup);
      return earGroup;
    };
    this.earL = makeEar(1);
    this.earR = makeEar(-1);

    // 2 stiff cream-tan whiskers poking from each cheek (faithful to the plush reference!)
    const whiskerGeo = this._trackGeo(new THREE.BoxGeometry(0.24, 0.028, 0.028));
    for (const side of [-1, 1]) {
      const wTop = new THREE.Mesh(whiskerGeo, whiskerMat);
      wTop.position.set(side * 0.57, -0.01, 0.16);
      wTop.rotation.set(0, -side * 0.25, side * 0.22);
      this.headPivot.add(wTop);

      const wBot = new THREE.Mesh(whiskerGeo, whiskerMat);
      wBot.position.set(side * 0.56, -0.09, 0.18);
      wBot.rotation.set(0, -side * 0.22, -side * 0.08);
      this.headPivot.add(wBot);
    }

    // === 6. Iconic Tilted Christmas Santa Hat (perched between ears, flopping to one side) ===
    this.hatGroup = new THREE.Group();
    this.hatGroup.position.set(-0.08, 0.33, 0.02);
    this.hatGroup.rotation.set(-0.06, 0.10, -0.26);
    this.headPivot.add(this.hatGroup);

    // Fluffy white brim ring
    const brimGeo = this._trackGeo(new THREE.TorusGeometry(0.245, 0.082, 6, 10));
    brimGeo.rotateX(Math.PI * 0.5);
    const brim = new THREE.Mesh(brimGeo, hatFurMat);
    brim.position.set(0, 0.03, 0);
    this.hatGroup.add(brim);

    // Lower festive red cap cone
    const hatBaseGeo = this._trackGeo(new THREE.CylinderGeometry(0.14, 0.24, 0.24, 8));
    const hatBase = new THREE.Mesh(hatBaseGeo, hatRedMat);
    hatBase.position.set(0, 0.16, 0);
    this.hatGroup.add(hatBase);

    // Floppy folded Santa hat tip + fluffy white pom-pom (subtle spring bounce when walking!)
    this.hatTipPivot = new THREE.Group();
    this.hatTipPivot.position.set(0, 0.26, 0);
    this.hatTipPivot.rotation.set(0.12, 0.15, -1.18);
    this.hatGroup.add(this.hatTipPivot);

    const hatTipGeo = this._trackGeo(new THREE.ConeGeometry(0.145, 0.36, 7));
    const hatTip = new THREE.Mesh(hatTipGeo, hatRedMat);
    hatTip.position.set(0, 0.16, 0);
    this.hatTipPivot.add(hatTip);

    const pomGeo = this._trackGeo(new THREE.IcosahedronGeometry(0.105, 1));
    const pom = new THREE.Mesh(pomGeo, hatFurMat);
    pom.position.set(0, 0.36, 0);
    this.hatTipPivot.add(pom);

    // === 7. Three Crisp Swappable 3D Facial Expression Groups ===
    this.faceRoot = new THREE.Group();
    this.faceRoot.position.set(0, -0.02, 0.445);
    this.headPivot.add(this.faceRoot);

    this.expressions = {
      normal: this._buildNormalFace(stitchDarkMat),
      happy: this._buildHappyFace(stitchDarkMat, blushMat),
      dazed: this._buildDazedFace(stitchDarkMat, eyeWhiteMat),
    };
    for (const grp of Object.values(this.expressions)) {
      this.faceRoot.add(grp);
    }

    // Make all cat meshes render cleanly over snow & shadows
    this.root.traverse((obj) => {
      if (obj.isMesh) {
        obj.renderOrder = 5;
      }
    });

    // Invisible generous hitbox sphere so even at 1/2 mascot size tapping & dragging on mobile is effortless
    const hitGeo = this._trackGeo(new THREE.SphereGeometry(1.25, 8, 6));
    const hitMat = this._trackMat(new THREE.MeshBasicMaterial({ visible: false }));
    this.hitProxy = new THREE.Mesh(hitGeo, hitMat);
    this.hitProxy.position.set(0, 0.68, 0.08);
    this.bodyContent.add(this.hitProxy);
  }

  /**
   * Builds a crisp 3D curved dark-brown stroke from an array of (x, y) points on the plush face.
   */
  _addFaceCurve(parent, points, thickness, mat, zCurve = 0.03) {
    const segGeo = this._trackGeo(new THREE.BoxGeometry(1, thickness, thickness * 0.9));
    for (let i = 0; i < points.length - 1; i++) {
      const [x0, y0] = points[i];
      const [x1, y1] = points[i + 1];
      const dx = x1 - x0;
      const dy = y1 - y0;
      const len = Math.hypot(dx, dy);
      const mx = (x0 + x1) * 0.5;
      const my = (y0 + y1) * 0.5;
      // Gently hug the curved plush cheek contour
      const mz = -(mx * mx) * 0.42 - (my * my) * 0.25 + zCurve;

      const seg = new THREE.Mesh(segGeo, mat);
      seg.scale.set(len + thickness * 0.45, 1, 1);
      seg.position.set(mx, my, mz);
      seg.rotation.z = Math.atan2(dy, dx);
      seg.rotation.y = -mx * 0.72;
      parent.add(seg);
    }
  }

  /**
   * 1. Normal / Idle Expression (exact reference plush face: cute oval eyes + wide friendly ω smile!)
   */
  _buildNormalFace(darkMat) {
    const g = new THREE.Group();
    const eyeGeo = this._trackGeo(new THREE.SphereGeometry(0.056, 7, 6));

    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(eyeGeo, darkMat);
      eye.scale.set(0.76, 1.18, 0.52);
      eye.position.set(side * 0.215, 0.065, -(0.215 * 0.215) * 0.42 + 0.025);
      eye.rotation.set(0, -side * 0.28, -side * 0.14);
      g.add(eye);
    }

    // Wide, iconic stitched plush :3 / ω smile mouth
    const smilePts = [
      [-0.21, -0.01],
      [-0.17, -0.09],
      [-0.10, -0.125],
      [-0.03, -0.095],
      [0.0, -0.06],
      [0.03, -0.095],
      [0.10, -0.125],
      [0.17, -0.09],
      [0.21, -0.01],
    ];
    this._addFaceCurve(g, smilePts, 0.038, darkMat, 0.025);
    return g;
  }

  /**
   * 2. Happy / Petted Expression (享受表情：弯弯笑眼 ^ ^ + 嘴角明显上扬 + 樱花粉害羞腮红)
   */
  _buildHappyFace(darkMat, blushMat) {
    const g = new THREE.Group();

    // Joyful arched closed eyes (^ ^)
    for (const side of [-1, 1]) {
      const cx = side * 0.22;
      const eyeArc = [
        [cx - 0.075, 0.045],
        [cx - 0.035, 0.105],
        [cx + 0.0, 0.118],
        [cx + 0.035, 0.105],
        [cx + 0.075, 0.045],
      ];
      this._addFaceCurve(g, eyeArc, 0.036, darkMat, 0.03);
    }

    // Blissful wide smiling mouth with visibly upturned corners (嘴角上扬!)
    const happySmile = [
      [-0.245, 0.028],
      [-0.195, -0.065],
      [-0.11, -0.11],
      [-0.03, -0.08],
      [0.0, -0.048],
      [0.03, -0.08],
      [0.11, -0.11],
      [0.195, -0.065],
      [0.245, 0.028],
    ];
    this._addFaceCurve(g, happySmile, 0.040, darkMat, 0.028);

    // Cute sakura-pink pixel blush cheeks
    const blushGeo = this._trackGeo(new THREE.BoxGeometry(0.11, 0.055, 0.02));
    for (const side of [-1, 1]) {
      const blush = new THREE.Mesh(blushGeo, blushMat);
      blush.position.set(side * 0.30, -0.04, -0.012);
      blush.rotation.y = -side * 0.42;
      g.add(blush);
    }

    return g;
  }

  /**
   * 3. Scruff-Dragged / Dazed Expression (两眼圆睁呆呆表情 ○ ○ + 呆萌小嘴)
   */
  _buildDazedFace(darkMat, whiteMat) {
    const g = new THREE.Group();
    const scleraGeo = this._trackGeo(new THREE.CylinderGeometry(0.082, 0.082, 0.028, 10));
    scleraGeo.rotateX(Math.PI * 0.5);
    const rimGeo = this._trackGeo(new THREE.TorusGeometry(0.082, 0.018, 6, 10));
    const pupilGeo = this._trackGeo(new THREE.SphereGeometry(0.034, 7, 6));
    const glintGeo = this._trackGeo(new THREE.BoxGeometry(0.022, 0.022, 0.022));

    for (const side of [-1, 1]) {
      const eyeGrp = new THREE.Group();
      eyeGrp.position.set(side * 0.215, 0.075, -(0.215 * 0.215) * 0.42 + 0.022);
      eyeGrp.rotation.y = -side * 0.26;

      // Big round wide-open white sclera + crisp dark outline ring
      const sclera = new THREE.Mesh(scleraGeo, whiteMat);
      eyeGrp.add(sclera);

      const rim = new THREE.Mesh(rimGeo, darkMat);
      rim.position.z = 0.008;
      eyeGrp.add(rim);

      // Small dead-center stunned dark pupil + tiny white glint -> classic hilarious blank/dazed cat stare!
      const pupil = new THREE.Mesh(pupilGeo, darkMat);
      pupil.scale.set(1.0, 1.0, 0.55);
      pupil.position.set(0, 0, 0.014);
      eyeGrp.add(pupil);

      const glint = new THREE.Mesh(glintGeo, whiteMat);
      glint.position.set(0.024, 0.026, 0.024);
      eyeGrp.add(glint);

      g.add(eyeGrp);
    }

    // Small bewildered flat-wavy stunned mouth ("—ω—" / tiny o)
    const dazedMouth = [
      [-0.085, -0.085],
      [-0.04, -0.072],
      [0.0, -0.092],
      [0.04, -0.072],
      [0.085, -0.085],
    ];
    this._addFaceCurve(g, dazedMouth, 0.034, darkMat, 0.026);
    return g;
  }

  setExpression(name) {
    if (!this.expressions[name]) return;
    this.expression = name;
    for (const [key, grp] of Object.entries(this.expressions)) {
      grp.visible = key === name;
    }
  }

  setNight(value) {
    const v = clamp(value, 0, 1);
    this.nightAmount = v;
    this.shadowMat.color.copy(this._dayShadowColor).lerp(this._nightShadowColor, v);
  }

  /**
   * Computes safe front-middle-back wander boundaries strictly inside the current camera frustum
   * so the cat stays fully visible and comfortably sized on both desktop 16:9 and narrow phones (390x844).
   */
  _getSafeWanderBounds(z) {
    const zClamped = clamp(z, -19.4, -12.6);
    const camPos = this.camera.position;
    const dist = Math.hypot(camPos.y, camPos.z - zClamped);
    const vFovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const halfH = Math.tan(vFovRad * 0.5) * dist;
    const halfW = halfH * this.camera.aspect;
    // Account for compact 1/2 mascot radius (~0.6 world units) so it strolls freely without clipping edges
    const xMargin = Math.max(0.68, halfW * 0.12);
    const xLimit = Math.max(0.65, Math.min(12.5, halfW - xMargin));
    return { xMin: -xLimit, xMax: xLimit, zMin: -19.2, zMax: -12.6 };
  }

  /**
   * Keeps the cat cleanly inside the visible snowfield whenever the viewport resizes or rotates.
   */
  handleResize() {
    const bounds = this._getSafeWanderBounds(this.root.position.z);
    this.root.position.x = clamp(this.root.position.x, bounds.xMin, bounds.xMax);
    this.root.position.z = clamp(this.root.position.z, bounds.zMin, bounds.zMax);
    this.targetPos.x = clamp(this.targetPos.x, bounds.xMin, bounds.xMax);
    this.targetPos.z = clamp(this.targetPos.z, bounds.zMin, bounds.zMax);
  }

  _pickNewWanderTarget() {
    // Stay strictly in the front-mid-back comfortable band (z: -19.2 to -12.6)
    const z = -12.6 - Math.random() * 6.6;
    const bounds = this._getSafeWanderBounds(z);
    let x = bounds.xMin + Math.random() * (bounds.xMax - bounds.xMin);

    // Ensure the new waypoint is a meaningful stroll away from current position
    const curX = this.root.position.x;
    const curZ = this.root.position.z;
    const spanX = bounds.xMax - bounds.xMin;
    if (Math.hypot(x - curX, z - curZ) < Math.min(1.6, Math.max(0.65, spanX * 0.55))) {
      x = curX > 0 ? bounds.xMin * 0.65 : bounds.xMax * 0.65;
    }

    this.targetPos.set(clamp(x, bounds.xMin, bounds.xMax), 0, z);
  }

  /**
   * Raycasts screen coordinates against the cat's generous hitbox.
   */
  hitTest(clientX, clientY, viewportWidth, viewportHeight) {
    this._ndc.x = (clientX / viewportWidth) * 2 - 1;
    this._ndc.y = -(clientY / viewportHeight) * 2 + 1;
    this.raycaster.setFromCamera(this._ndc, this.camera);
    this.root.updateMatrixWorld(true);
    const hits = this.raycaster.intersectObject(this.hitProxy, false);
    return hits.length > 0;
  }

  /**
   * Projects pointer coordinates onto the elevated scruff-drag plane (y = 1.05)
   * with proper perspective scaling and viewport clamping.
   */
  _screenToDragPoint(clientX, clientY, viewportWidth, viewportHeight) {
    this._ndc.x = (clientX / viewportWidth) * 2 - 1;
    this._ndc.y = -(clientY / viewportHeight) * 2 + 1;
    this.raycaster.setFromCamera(this._ndc, this.camera);
    const hit = this.raycaster.ray.intersectPlane(this._dragPlane, this._rayHit);
    if (!hit) return null;

    const z = clamp(hit.z, -19.8, -11.8);
    const bounds = this._getSafeWanderBounds(z);
    const x = clamp(hit.x, bounds.xMin, bounds.xMax);
    return { x, z };
  }

  /**
   * Called on short click/tap: blissfully happy expression + sakura-pink pixel heart burst!
   */
  triggerPet() {
    if (this.state === 'held' || this.state === 'falling') return;
    this.state = 'petted';
    this.stateTimer = 2.25;
    this.setExpression('happy');
    this._spawnHeartBurst(4);
  }

  /**
   * Spawns crisp sakura-pink pixel-art hearts floating cheerfully above the compact mascot's head.
   */
  _spawnHeartBurst(count = 4) {
    const basePos = this.root.position;
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.heartTex,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.renderOrder = 14;
      const spreadX = (i - (count - 1) * 0.5) * 0.21 + (Math.random() - 0.5) * 0.09;
      const spreadZ = (Math.random() - 0.5) * 0.16;
      const startY = basePos.y + 0.86 + (i % 2) * 0.10;

      sprite.position.set(basePos.x + spreadX, startY, basePos.z + spreadZ);
      sprite.scale.setScalar(0.01);
      this.scene.add(sprite);

      this.activeHearts.push({
        sprite,
        mat,
        originX: basePos.x + spreadX,
        startY,
        z: basePos.z + spreadZ,
        delay: i * 0.085,
        elapsed: 0,
        duration: 1.2 + Math.random() * 0.22,
        riseSpeed: 0.72 + Math.random() * 0.18,
        swayAmp: 0.10 + Math.random() * 0.05,
        swayFreq: 3.6 + Math.random() * 1.4,
        phase: Math.random() * Math.PI * 2,
        maxScale: 0.26 + (i % 2) * 0.055,
      });
    }
  }

  /**
   * Begins scruff-pickup drag: lifts the cat up, switches to wide-eyed dazed face,
   * and dangles the body & hind legs naturally under gravity.
   */
  startScruffDrag(clientX, clientY, viewportWidth, viewportHeight) {
    this.state = 'held';
    this.setExpression('dazed');
    this.fallVy = 0;
    this.dragVelX = 0;
    this.dragVelZ = 0;

    const pt = this._screenToDragPoint(clientX, clientY, viewportWidth, viewportHeight);
    if (pt) {
      this.targetLiftPos.set(pt.x, 1.05, pt.z);
    } else {
      this.targetLiftPos.set(this.root.position.x, 1.05, this.root.position.z);
    }
  }

  /**
   * Updates dragged target position smoothly in perspective space.
   */
  updateScruffDrag(clientX, clientY, viewportWidth, viewportHeight) {
    if (this.state !== 'held') return;
    const pt = this._screenToDragPoint(clientX, clientY, viewportWidth, viewportHeight);
    if (pt) {
      this.targetLiftPos.set(pt.x, 1.05, pt.z);
    }
  }

  /**
   * Releases the cat from scruff-drag so it falls onto the snow with a soft cushion rebound.
   */
  endScruffDrag(onLand) {
    if (this.state !== 'held') return;
    this.state = 'falling';
    this.fallVy = -0.9;
    this.onLandCallback = typeof onLand === 'function' ? onLand : null;
  }

  _spawnLandingPuffs() {
    const cx = this.root.position.x;
    const cz = this.root.position.z;
    const puffMat = new THREE.MeshBasicMaterial({
      color: 0xf7faff,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    const meshes = [];
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(this.puffGeo, puffMat);
      m.position.set(cx, 0.05, cz);
      m.renderOrder = 8;
      this.scene.add(m);
      const angle = (i / 8) * Math.PI * 2 + 0.2;
      const speed = 0.36 + (i % 3) * 0.14;
      meshes.push({
        mesh: m,
        cx,
        cz,
        vx: Math.cos(angle) * speed,
        vy: 0.45 + (i % 2) * 0.20,
        vz: Math.sin(angle) * speed,
      });
    }
    this.activePuffs.push({ mat: puffMat, meshes, elapsed: 0, duration: 0.38 });
  }

  /**
   * Main 60fps animation, skeletal walk cycle, dried-fish eating, scruff-drag physics & heart particle update.
   */
  update(dt, fishManager = null, eatCallbacks = null) {
    const safeDt = Math.min(dt, 0.05);
    this.idleTime += safeDt;

    // 1. Update AI & physics state machine
    let isWalking = false;

    // Notice any thrown dried fish immediately whenever cat is free on the ground!
    const fishTarget = fishManager ? fishManager.getFishTarget() : null;
    if (
      fishTarget &&
      (this.state === 'idle' || this.state === 'walking' || this.state === 'petted')
    ) {
      this.state = 'chasingFish';
      this.setExpression('normal');
      this._targetHeadYaw = 0;
      this._targetHeadTilt = 0;
    }

    if (this.state === 'idle') {
      this.stateTimer -= safeDt;
      // Gentle curious head look-around during idle
      if (Math.random() < safeDt * 0.7) {
        this._targetHeadYaw = (Math.random() - 0.5) * 0.50;
        this._targetHeadTilt = (Math.random() - 0.5) * 0.14;
      }
      if (this.stateTimer <= 0) {
        this._pickNewWanderTarget();
        this.state = 'walking';
        this._targetHeadYaw = 0;
        this._targetHeadTilt = 0;
      }
    } else if (this.state === 'walking') {
      isWalking = true;
      // Clamp target inside current viewport bounds (handles window resize gracefully)
      const bounds = this._getSafeWanderBounds(this.targetPos.z);
      this.targetPos.x = clamp(this.targetPos.x, bounds.xMin, bounds.xMax);
      this.targetPos.z = clamp(this.targetPos.z, bounds.zMin, bounds.zMax);

      const dx = this.targetPos.x - this.root.position.x;
      const dz = this.targetPos.z - this.root.position.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 0.16) {
        this.state = 'idle';
        this.stateTimer = 1.9 + Math.random() * 2.4;
      } else {
        const desiredYaw = Math.atan2(dx, dz);
        this.yaw = lerpAngle(this.yaw, desiredYaw, Math.min(1, safeDt * 5.2));

        // Turn mostly toward target before walking full speed so steps look coordinated
        let yawErr = Math.abs(((desiredYaw - this.yaw + Math.PI) % (Math.PI * 2)) - Math.PI);
        if (yawErr > Math.PI) yawErr = Math.PI * 2 - yawErr;
        const speedFactor = clamp(1.0 - yawErr * 0.55, 0.35, 1.0);
        const step = Math.min(dist, this.walkSpeed * speedFactor * safeDt);

        this.root.position.x += Math.sin(this.yaw) * step;
        this.root.position.z += Math.cos(this.yaw) * step;
        this.walkPhase += safeDt * 11.2 * speedFactor;
      }
    } else if (this.state === 'chasingFish') {
      if (!fishTarget) {
        this.state = 'idle';
        this.stateTimer = 1.2;
      } else {
        const dx = fishTarget.x - this.root.position.x;
        const dz = fishTarget.z - this.root.position.z;
        const dist = Math.hypot(dx, dz);
        const desiredYaw = Math.atan2(dx, dz);
        this.yaw = lerpAngle(this.yaw, desiredYaw, Math.min(1, safeDt * 8.5));

        const eatReach = 0.56;
        if (dist <= eatReach && (fishTarget.settled || fishTarget.bounces >= 1)) {
          // Arrived right beside the dried fish — start blissful bite-by-bite feast!
          this.state = 'eating';
          this._eatAnimTime = 0;
          this._eatBiteTimer = 0.24;
          this.setExpression('happy');
          this._spawnHeartBurst(2);
        } else if (dist > eatReach * 0.92) {
          isWalking = true;
          const trotSpeed = 1.65;
          const step = Math.min(dist - eatReach * 0.85, trotSpeed * safeDt);
          this.root.position.x += Math.sin(this.yaw) * Math.max(0, step);
          this.root.position.z += Math.cos(this.yaw) * Math.max(0, step);
          this.walkPhase += safeDt * 15.5;
        }
      }
    } else if (this.state === 'eating') {
      if (!fishTarget || !fishManager) {
        this.setExpression('normal');
        this.state = 'idle';
        this.stateTimer = 1.4;
      } else {
        this._eatAnimTime += safeDt;
        this._eatBiteTimer -= safeDt;

        // Keep oriented warmly toward the fish while chewing with beaming happy eyes
        const dx = fishTarget.x - this.root.position.x;
        const dz = fishTarget.z - this.root.position.z;
        const desiredYaw = Math.atan2(dx, dz);
        this.yaw = lerpAngle(this.yaw, desiredYaw, Math.min(1, safeDt * 7.0));

        if (this._eatBiteTimer <= 0) {
          const res = fishManager.takeBite();
          if (eatCallbacks && typeof eatCallbacks.onBite === 'function') {
            eatCallbacks.onBite(res.bitesTaken);
          }

          if (res.finished) {
            // Finished the last bite — happy celebratory meow + joyful heart burst!
            this.state = 'postMeal';
            this._postMealTimer = 0;
            this.stateTimer = 0.92;
            this.setExpression('happy');
            this._spawnHeartBurst(4);
            if (eatCallbacks && typeof eatCallbacks.onMealFinished === 'function') {
              eatCallbacks.onMealFinished();
            }
          } else {
            // More bites remaining: keep spawning loving sakura-pink pixel hearts!
            this._spawnHeartBurst(2);
            this._eatBiteTimer = 0.62;
          }
        }
      }
    } else if (this.state === 'postMeal') {
      this._postMealTimer += safeDt;
      this.stateTimer -= safeDt;
      // Turn warmly toward the viewer for the happy post-meal meow, then smoothly return to idle
      this.yaw = lerpAngle(this.yaw, 0.14, Math.min(1, safeDt * 5.0));
      if (this.stateTimer <= 0) {
        this.setExpression('normal');
        this.state = 'idle';
        this.stateTimer = 1.6 + Math.random() * 1.8;
        this._targetHeadYaw = 0;
        this._targetHeadTilt = 0;
      }
    } else if (this.state === 'petted') {
      this.stateTimer -= safeDt;
      // Turn slightly toward the viewer while enjoying pets!
      this.yaw = lerpAngle(this.yaw, 0.12, Math.min(1, safeDt * 4.5));
      this._targetHeadYaw = Math.sin(this.idleTime * 5.2) * 0.16;
      this._targetHeadTilt = Math.sin(this.idleTime * 4.4) * 0.14;
      if (this.stateTimer <= 0) {
        this.setExpression('normal');
        this.state = 'idle';
        this.stateTimer = 1.4 + Math.random() * 1.6;
        this._targetHeadYaw = 0;
        this._targetHeadTilt = 0;
      }
    } else if (this.state === 'held') {
      // Smoothly follow pointer at scruff height (y = 1.05) and compute drag inertia for pendulum sway
      const prevX = this.root.position.x;
      const prevZ = this.root.position.z;
      const followT = 1 - Math.exp(-safeDt * 18);

      this.root.position.x = THREE.MathUtils.lerp(prevX, this.targetLiftPos.x, followT);
      this.root.position.z = THREE.MathUtils.lerp(prevZ, this.targetLiftPos.z, followT);
      this.root.position.y = THREE.MathUtils.lerp(this.root.position.y, this.targetLiftPos.y, 1 - Math.exp(-safeDt * 14));

      const vx = (this.root.position.x - prevX) / Math.max(safeDt, 0.001);
      const vz = (this.root.position.z - prevZ) / Math.max(safeDt, 0.001);
      this.dragVelX = THREE.MathUtils.lerp(this.dragVelX, vx, 0.35);
      this.dragVelZ = THREE.MathUtils.lerp(this.dragVelZ, vz, 0.35);

      // Gentle 3/4 forward-facing yaw so BOTH the wide stunned eyes AND vertical dangling hind legs read clearly!
      this.yaw = lerpAngle(this.yaw, 0.24, Math.min(1, safeDt * 6.5));

      // Damped spring-pendulum sway driven by drag acceleration
      const targetRoll = clamp(-this.dragVelX * 0.065, -0.45, 0.45);
      const targetPitch = clamp(this.dragVelZ * 0.045, -0.32, 0.32);
      this.swingRollVel += (targetRoll - this.swingRoll) * 42 * safeDt;
      this.swingRollVel *= Math.exp(-7.5 * safeDt);
      this.swingRoll = clamp(this.swingRoll + this.swingRollVel * safeDt, -0.52, 0.52);

      this.swingPitchVel += (targetPitch - this.swingPitch) * 42 * safeDt;
      this.swingPitchVel *= Math.exp(-7.5 * safeDt);
      this.swingPitch = clamp(this.swingPitch + this.swingPitchVel * safeDt, -0.38, 0.38);
    } else if (this.state === 'falling') {
      // Smooth gravity drop + damped horizontal drift
      this.fallVy -= 26.0 * safeDt;
      this.root.position.y += this.fallVy * safeDt;
      this.root.position.x += this.dragVelX * 0.22 * safeDt;
      this.root.position.z += this.dragVelZ * 0.22 * safeDt;
      this.dragVelX *= Math.exp(-6 * safeDt);
      this.dragVelZ *= Math.exp(-6 * safeDt);

      // Keep within safe snow bounds while landing
      const bounds = this._getSafeWanderBounds(this.root.position.z);
      this.root.position.x = clamp(this.root.position.x, bounds.xMin, bounds.xMax);
      this.root.position.z = clamp(this.root.position.z, bounds.zMin, bounds.zMax);

      this.swingRoll *= Math.exp(-9 * safeDt);
      this.swingPitch *= Math.exp(-9 * safeDt);

      if (this.root.position.y <= 0) {
        this.root.position.y = 0;
        this.fallVy = 0;
        this.state = 'landing';
        this.landingTimer = 0;
        this._spawnLandingPuffs();
        if (this.onLandCallback) {
          const depthFactor = clamp((-this.root.position.z - 10.2) / 16.5, 0, 1);
          this.onLandCallback(depthFactor);
          this.onLandCallback = null;
        }
      }
    } else if (this.state === 'landing') {
      this.landingTimer += safeDt;
      this.swingRoll *= Math.exp(-12 * safeDt);
      this.swingPitch *= Math.exp(-12 * safeDt);

      // Halfway through the cushion recovery, blink back from dazed to cozy normal smile!
      if (this.landingTimer >= 0.26 && this.expression !== 'normal') {
        this.setExpression('normal');
      }
      if (this.landingTimer >= 0.48) {
        this.setExpression('normal');
        this.state = 'idle';
        this.stateTimer = 1.6 + Math.random() * 2.0;
      }
    }

    // 2. Smooth pose blend weights (hang vs standing, happy bounce, eating chomp)
    const hangTarget = this.state === 'held' ? 1.0 : this.state === 'falling' ? 0.55 : 0.0;
    this._hangBlend = THREE.MathUtils.lerp(this._hangBlend, hangTarget, 1 - Math.exp(-safeDt * 12));

    const happyTarget = this.state === 'petted' || this.state === 'eating' || this.state === 'postMeal' ? 1.0 : 0.0;
    this._happyBlend = THREE.MathUtils.lerp(this._happyBlend, happyTarget, 1 - Math.exp(-safeDt * 10));

    const eatTarget = this.state === 'eating' ? 1.0 : 0.0;
    this._eatBlend = THREE.MathUtils.lerp(this._eatBlend, eatTarget, 1 - Math.exp(-safeDt * 10));

    // Apply yaw
    this.root.rotation.y = this.yaw;

    // 3. Coordinated 4-Legged Skeleton & Realistic Scruff Gravity Dangle Pose
    const swing = isWalking ? Math.sin(this.walkPhase) : 0;
    const liftA = isWalking ? Math.max(0, Math.cos(this.walkPhase)) : 0;
    const liftB = isWalking ? Math.max(0, -Math.cos(this.walkPhase)) : 0;

    // Standing / Walking leg angles (diagonal gait: FL+BR in phase, FR+BL opposite)
    const walkFL = swing * 0.56 - liftA * 0.14;
    const walkBR = swing * 0.52 - liftA * 0.12;
    const walkFR = -swing * 0.56 - liftB * 0.14;
    const walkBL = -swing * 0.52 - liftB * 0.12;

    // Scruff-held pose:
    const gentleDangleSway = Math.sin(this.idleTime * 4.0) * 0.06;
    const hangFront = 0.72 + gentleDangleSway - this.swingPitch * 0.65;
    const hangBack = 1.12 - gentleDangleSway * 1.15 - this.swingPitch * 0.85;

    const legLerp = 1 - Math.exp(-safeDt * 16);
    this._legAngles.fl = THREE.MathUtils.lerp(this._legAngles.fl, THREE.MathUtils.lerp(walkFL, hangFront, this._hangBlend), legLerp);
    this._legAngles.fr = THREE.MathUtils.lerp(this._legAngles.fr, THREE.MathUtils.lerp(walkFR, hangFront + 0.06, this._hangBlend), legLerp);
    this._legAngles.bl = THREE.MathUtils.lerp(this._legAngles.bl, THREE.MathUtils.lerp(walkBL, hangBack, this._hangBlend), legLerp);
    this._legAngles.br = THREE.MathUtils.lerp(this._legAngles.br, THREE.MathUtils.lerp(walkBR, hangBack - 0.05, this._hangBlend), legLerp);

    this.legs.fl.rotation.x = this._legAngles.fl;
    this.legs.fr.rotation.x = this._legAngles.fr;
    this.legs.bl.rotation.x = this._legAngles.bl;
    this.legs.br.rotation.x = this._legAngles.br;

    // Slight relaxed limp leg roll & elongation on dangling hind legs
    const legRoll = this.swingRoll * 0.65 * this._hangBlend;
    this.legs.fl.rotation.z = legRoll - 0.12 * this._hangBlend;
    this.legs.fr.rotation.z = legRoll + 0.12 * this._hangBlend;
    this.legs.bl.rotation.z = legRoll * 1.2 + 0.07 * this._hangBlend;
    this.legs.br.rotation.z = legRoll * 1.2 - 0.07 * this._hangBlend;
    const hindStretch = 1.0 + 0.22 * this._hangBlend;
    this.legs.bl.scale.set(1.0, hindStretch, 1.0);
    this.legs.br.scale.set(1.0, hindStretch, 1.0);

    // 4. Body Pivot: walk bob + breathing + happy post-meal hop + steep vertical scruff hang + landing cushion
    const walkBob = isWalking ? Math.abs(Math.sin(this.walkPhase)) * 0.055 : 0;
    const walkRoll = isWalking ? Math.sin(this.walkPhase) * 0.048 : 0;
    const happyBounce =
      this.state === 'postMeal'
        ? Math.sin(Math.min(this._postMealTimer / 0.36, 1.0) * Math.PI) * 0.22
        : this._happyBlend * Math.abs(Math.sin(this.idleTime * 6.5)) * 0.045;
    const breathScale = 1 + Math.sin(this.idleTime * 2.6) * 0.015;

    let squashX = 1.0;
    let squashY = breathScale;
    let squashZ = 1.0;

    if (this.state === 'landing') {
      const k = clamp(this.landingTimer / 0.48, 0, 1);
      const damping = Math.exp(-k * 5.2);
      const impulse = -Math.sin(k * Math.PI * 2.15) * damping * 0.24;
      squashY = 1.0 + impulse;
      squashX = 1.0 - impulse * 0.65;
      squashZ = 1.0 - impulse * 0.55;
    } else if (this._hangBlend > 0.02) {
      squashZ = 1.0 + 0.18 * this._hangBlend;
      squashX = 1.0 - 0.07 * this._hangBlend;
    }

    this.bodyPivot.position.y = 0.64 + walkBob + happyBounce;
    const eatLeanPitch = this._eatBlend * 0.14;
    this.bodyPivot.rotation.x = THREE.MathUtils.lerp(
      (isWalking ? Math.sin(this.walkPhase * 2) * 0.02 : 0) + eatLeanPitch,
      -1.05 + this.swingPitch,
      this._hangBlend
    );
    this.bodyPivot.rotation.z = THREE.MathUtils.lerp(walkRoll, this.swingRoll, this._hangBlend);
    this.bodyPivot.scale.set(squashX, squashY, squashZ);

    // 5. Head Stabilization, Eating Chomp Dip, Happy Meow Lift & Scruff Compensation
    this._headYaw = THREE.MathUtils.lerp(this._headYaw, this._targetHeadYaw * (1 - this._hangBlend), 1 - Math.exp(-safeDt * 7));
    this._headTilt = THREE.MathUtils.lerp(this._headTilt, this._targetHeadTilt * (1 - this._hangBlend), 1 - Math.exp(-safeDt * 7));
    const headPitchStand = isWalking ? Math.sin(this.walkPhase * 2) * 0.03 : Math.sin(this.idleTime * 2.6) * 0.02;
    const headPitchHappy =
      this.state === 'postMeal'
        ? -0.22 * Math.sin(Math.min(this._postMealTimer / 0.55, 1.0) * Math.PI)
        : this._happyBlend * (1 - this._eatBlend) * (Math.sin(this.idleTime * 6.5) * 0.08 - 0.06);
    const headPitchEat = this._eatBlend * (0.28 + Math.sin(this._eatAnimTime * 12.0) * 0.16);
    const headPitchHang = 0.94 - this.swingPitch * 0.55;

    this.headPivot.rotation.x = THREE.MathUtils.lerp(
      headPitchStand + headPitchHappy + headPitchEat,
      headPitchHang,
      this._hangBlend
    );
    this.headPivot.rotation.y = this._headYaw;
    this.headPivot.rotation.z =
      this._headTilt +
      this._eatBlend * Math.sin(this._eatAnimTime * 6.0) * 0.10 -
      this.swingRoll * 0.45 * this._hangBlend;

    // Santa hat pom-pom playful jiggle
    this.hatTipPivot.rotation.z =
      -1.18 +
      (isWalking ? Math.sin(this.walkPhase * 2) * 0.08 : Math.sin(this.idleTime * 2.4) * 0.03) +
      this._eatBlend * Math.sin(this._eatAnimTime * 12.0) * 0.09 +
      this.swingRoll * 0.45;

    // 6. Articulated Banded Tail (extra enthusiastic wag while chasing & eating dried fish!)
    const tailFreq =
      this._happyBlend > 0.2 || this.state === 'chasingFish' ? 10.5 : isWalking ? 6.2 : 2.3;
    const tailAmp =
      this._happyBlend > 0.2 || this.state === 'chasingFish' ? 0.36 : isWalking ? 0.22 : 0.11;
    const tailWag = Math.sin(this.idleTime * tailFreq) * tailAmp * (1 - this._hangBlend * 0.7);
    this.tailBase.rotation.x = THREE.MathUtils.lerp(-0.68, -1.95 - this.swingPitch * 0.5, this._hangBlend);
    this.tailBase.rotation.z = tailWag + this.swingRoll * 0.7 * this._hangBlend;
    this.tailMid.rotation.z = tailWag * 0.85;
    this.tailTip.rotation.z = tailWag * 0.75;

    // 7. Plaid Christmas Scarf Tails (gentle walk flutter + straight gravity dangle when lifted!)
    const scarfFlutter = isWalking ? Math.sin(this.walkPhase + 0.7) * 0.14 : Math.sin(this.idleTime * 2.0) * 0.03;
    this.scarfTailA.rotation.x = THREE.MathUtils.lerp(0.22 + scarfFlutter, 1.04 - this.swingPitch * 0.6, this._hangBlend);
    this.scarfTailA.rotation.z = THREE.MathUtils.lerp(-0.36, -0.10 + this.swingRoll * 0.85, this._hangBlend);
    this.scarfTailB.rotation.x = THREE.MathUtils.lerp(0.24 - scarfFlutter * 0.8, 1.06 - this.swingPitch * 0.65, this._hangBlend);
    this.scarfTailB.rotation.z = THREE.MathUtils.lerp(-0.54, -0.20 + this.swingRoll * 0.9, this._hangBlend);

    // 8. Ground Contact Shadow (always pinned on snow y = 0.014, scales & softens with height!)
    const h = Math.max(0, this.root.position.y);
    const heightScale = clamp(1.0 - h * 0.28, 0.50, 1.08);
    const shadowOffset = 0.07 + h * 0.14;
    this.shadowMesh.position.set(this.root.position.x + shadowOffset, 0.014, this.root.position.z + shadowOffset);
    this.shadowMesh.rotation.y = this.yaw;
    this.shadowMesh.scale.set(1.08 * heightScale * squashX, 1.0, 1.32 * heightScale * squashZ);
    this.shadowMat.opacity = clamp(0.27 - h * 0.11, 0.10, 0.30);

    // 9. Update floating sakura-pink pixel hearts
    for (let i = this.activeHearts.length - 1; i >= 0; i--) {
      const hObj = this.activeHearts[i];
      hObj.elapsed += safeDt;
      if (hObj.elapsed < hObj.delay) continue;

      const t = hObj.elapsed - hObj.delay;
      const life = t / hObj.duration;
      if (life >= 1.0) {
        this.scene.remove(hObj.sprite);
        hObj.mat.dispose();
        this.activeHearts.splice(i, 1);
        continue;
      }

      // Crisp bouncy pop-in then gentle float & fade
      const popIn = Math.min(life / 0.18, 1.0);
      const scaleEase = popIn < 1 ? Math.sin(popIn * Math.PI * 0.62) / Math.sin(Math.PI * 0.62) : 1.0;
      const fadeOut = 1.0 - THREE.MathUtils.smoothstep(life, 0.58, 1.0);

      hObj.sprite.scale.setScalar(Math.max(0.01, hObj.maxScale * scaleEase));
      hObj.mat.opacity = Math.min(popIn * 1.4, 1.0) * fadeOut;

      const driftX = Math.sin(t * hObj.swayFreq + hObj.phase) * hObj.swayAmp;
      const y = hObj.startY + t * hObj.riseSpeed;
      hObj.sprite.position.set(hObj.originX + driftX, y, hObj.z);
    }

    // 10. Update landing snow-powder puffs
    for (let i = this.activePuffs.length - 1; i >= 0; i--) {
      const burst = this.activePuffs[i];
      burst.elapsed += safeDt;
      const life = burst.elapsed / burst.duration;
      if (life >= 1.0) {
        for (const p of burst.meshes) this.scene.remove(p.mesh);
        burst.mat.dispose();
        this.activePuffs.splice(i, 1);
        continue;
      }
      burst.mat.opacity = Math.max(0, (1 - life) * 0.82);
      const pt = burst.elapsed;
      for (const p of burst.meshes) {
        p.mesh.position.set(
          p.cx + p.vx * pt,
          Math.max(0.025, 0.08 + p.vy * pt - 2.4 * pt * pt),
          p.cz + p.vz * pt
        );
        p.mesh.scale.setScalar(Math.max(0.01, 1 - life * 0.65));
      }
    }
  }

  dispose() {
    this.scene.remove(this.root);
    this.scene.remove(this.shadowMesh);
    for (const h of this.activeHearts) {
      this.scene.remove(h.sprite);
      h.mat.dispose();
    }
    this.activeHearts.length = 0;

    for (const b of this.activePuffs) {
      for (const p of b.meshes) this.scene.remove(p.mesh);
      b.mat.dispose();
    }
    this.activePuffs.length = 0;

    this._disposables.geometries.forEach((g) => g.dispose());
    this._disposables.materials.forEach((m) => m.dispose());
    this._disposables.textures.forEach((t) => t.dispose());
  }
}
