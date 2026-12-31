(() => {
  'use strict';
  window.SS3D = window.SS3D || {};

  // ===== WEAPON DEFINITIONS =====
  const WEAPONS = [
    { id: 0, name: 'M4A1', type: 'auto', dmg: 26, hsMult: 2.2, cd: 0.105, mag: 30, reserve: 120, reload: 1.9, spread: 0.015, zoomSpread: 0.0045, recoil: 0.022, zoomFov: 46, range: 170 },
    { id: 1, name: 'AWM 소음기 저격총', type: 'bolt', dmg: 92, hsMult: 2.4, cd: 1.25, mag: 5, reserve: 25, reload: 2.5, spread: 0.05, zoomSpread: 0.001, recoil: 0.075, zoomFov: 18, range: 260 },
    { id: 2, name: '이사카 37 샷건', type: 'pump', dmg: 15, pellets: 8, hsMult: 1.7, cd: 0.78, mag: 6, reserve: 36, reload: 2.2, spread: 0.075, zoomSpread: 0.052, recoil: 0.06, zoomFov: 58, range: 58 },
    { id: 3, name: 'M1911A1 권총', type: 'semi', dmg: 22, hsMult: 2.0, cd: 0.22, mag: 15, reserve: 75, reload: 1.4, spread: 0.018, zoomSpread: 0.007, recoil: 0.025, zoomFov: 56, range: 95 },
    { id: 4, name: 'M9 총검', type: 'melee', dmg: 48, heavyDmg: 95, hsMult: 1.6, backstabMult: 1.6, cd: 0.36, heavyCd: 0.64, range: 3.1 }
  ];

  // ===== M9 BAYONET KEYFRAME ENGINE =====
  const KNIFE_IDLE = { x: 0.24, y: -0.22, z: -0.34, rx: 0.26, ry: -0.58, rz: 0.34, krx: 0, kry: 0, krz: 0, lx: -0.28, ly: -0.26, lz: -0.36, lrx: 0.25, lry: 0.42, lrz: -0.22 };
  const KNIFE_ANIMS = {
    draw: [
      { t: 0.00, x: -0.18, y: -0.62, z: -0.20, rx: 1.15, ry: 0.65, rz: -0.95, krx: 0.5, kry: 0, krz: -1.4, lx: -0.44, ly: -0.52, lz: -0.26, lrx: 0.6, lry: 0.2, lrz: -0.4 },
      { t: 0.48, x: 0.14,  y: -0.26, z: -0.32, rx: 0.42, ry: -0.22, rz: 0.58, krx: 0.1, kry: 0, krz: 0.35, lx: -0.30, ly: -0.28, lz: -0.34, lrx: 0.3, lry: 0.38, lrz: -0.25 },
      { t: 1.00, ...KNIFE_IDLE }
    ],
    slash1: [
      { t: 0.00, ...KNIFE_IDLE },
      { t: 0.18, x: 0.44,  y: -0.06, z: -0.24, rx: 0.52, ry: -0.98, rz: -0.45, krx: 0.25, kry: -0.35, krz: -0.55, lx: -0.22, ly: -0.28, lz: -0.42, lrx: 0.35, lry: 0.55, lrz: -0.10 },
      { t: 0.30, x: -0.04, y: -0.24, z: -0.56, rx: -0.32, ry: 0.35, rz: 1.18, krx: -0.45, kry: 0.42, krz: 0.55, lx: -0.38, ly: -0.32, lz: -0.26, lrx: 0.15, lry: 0.22, lrz: -0.45 },
      { t: 0.56, x: -0.26, y: -0.38, z: -0.46, rx: -0.55, ry: 0.78, rz: 1.48, krx: -0.35, kry: 0.55, krz: 0.65, lx: -0.42, ly: -0.35, lz: -0.24, lrx: 0.12, lry: 0.18, lrz: -0.48 },
      { t: 1.00, ...KNIFE_IDLE }
    ],
    slash2: [
      { t: 0.00, ...KNIFE_IDLE },
      { t: 0.16, x: -0.28, y: -0.40, z: -0.32, rx: -0.35, ry: 0.88, rz: 1.75, krx: -0.2, kry: 0.45, krz: 0.85, lx: -0.40, ly: -0.34, lz: -0.28, lrx: 0.18, lry: 0.18, lrz: -0.42 },
      { t: 0.28, x: 0.18,  y: -0.14, z: -0.54, rx: 0.18, ry: -0.42, rz: -0.68, krx: 0.35, kry: -0.48, krz: -0.65, lx: -0.24, ly: -0.24, lz: -0.44, lrx: 0.38, lry: 0.56, lrz: -0.12 },
      { t: 0.54, x: 0.46,  y: -0.02, z: -0.38, rx: 0.44, ry: -0.95, rz: -0.92, krx: 0.3, kry: -0.55, krz: -0.75, lx: -0.22, ly: -0.26, lz: -0.42, lrx: 0.32, lry: 0.52, lrz: -0.16 },
      { t: 1.00, ...KNIFE_IDLE }
    ],
    stab: [
      { t: 0.00, ...KNIFE_IDLE },
      { t: 0.22, x: 0.38,  y: -0.04, z: -0.14, rx: 0.58, ry: -0.35, rz: 0.18, krx: 0.32, kry: 0.15, krz: -0.25, lx: -0.20, ly: -0.18, lz: -0.46, lrx: 0.45, lry: 0.62, lrz: -0.08 },
      { t: 0.34, x: 0.03,  y: -0.15, z: -0.72, rx: -0.22, ry: 0.08, rz: -0.32, krx: -0.26, kry: -0.12, krz: -0.48, lx: -0.38, ly: -0.32, lz: -0.24, lrx: 0.14, lry: 0.25, lrz: -0.38 },
      { t: 0.56, x: 0.02,  y: -0.17, z: -0.68, rx: -0.24, ry: 0.10, rz: -0.36, krx: -0.28, kry: -0.12, krz: -0.52, lx: -0.38, ly: -0.32, lz: -0.24, lrx: 0.14, lry: 0.25, lrz: -0.38 },
      { t: 1.00, ...KNIFE_IDLE }
    ],
    inspect: [
      { t: 0.00, ...KNIFE_IDLE },
      { t: 0.22, x: 0.08,  y: -0.14, z: -0.42, rx: 0.12, ry: -1.15, rz: 0.72, krx: 0.15, kry: 0.25, krz: 0.35, lx: -0.34, ly: -0.30, lz: -0.34, lrx: 0.22, lry: 0.35, lrz: -0.28 },
      { t: 0.52, x: 0.04,  y: -0.12, z: -0.44, rx: -0.05, ry: -1.35, rz: 1.25, krx: 0.10, kry: 0.35, krz: 1.10, lx: -0.36, ly: -0.32, lz: -0.32, lrx: 0.20, lry: 0.32, lrz: -0.30 },
      { t: 0.80, x: 0.10,  y: -0.14, z: -0.42, rx: 0.18, ry: -0.95, rz: -0.35, krx: 0.20, kry: -0.25, krz: -0.65, lx: -0.32, ly: -0.29, lz: -0.35, lrx: 0.24, lry: 0.38, lrz: -0.25 },
      { t: 1.00, ...KNIFE_IDLE }
    ]
  };
  function evalKeyframes(t, keys) {
    if (t <= keys[0].t) return keys[0];
    if (t >= keys[keys.length - 1].t) return keys[keys.length - 1];
    for (let i = 0; i < keys.length - 1; i++) {
      const a = keys[i], b = keys[i + 1];
      if (t >= a.t && t <= b.t) {
        const raw = (t - a.t) / Math.max(0.0001, b.t - a.t);
        const u = raw * raw * (3 - 2 * raw);
        const out = {};
        for (const k of ['x','y','z','rx','ry','rz','krx','kry','krz','lx','ly','lz','lrx','lry','lrz']) {
          out[k] = (a[k] || 0) + ((b[k] || 0) - (a[k] || 0)) * u;
        }
        return out;
      }
    }
    return keys[keys.length - 1];
  }

  window.SS3D.WEAPONS = WEAPONS;
  window.SS3D.KNIFE_IDLE = KNIFE_IDLE;
  window.SS3D.KNIFE_ANIMS = KNIFE_ANIMS;
  window.SS3D.evalKeyframes = evalKeyframes;

  window.SS3D.initWeaponSystem = function(weaponRig, weaponScene) {
    const MAT = window.SS3D.MAT;

  // ===== 1ST-PERSON WEAPON MODELS & ARTICULATED M9 BAYONET =====
  function createGlovedHand(side) {
    const g = new THREE.Group();
    const s = side === 'left' ? -1 : 1;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.065, 0.24), MAT.sleeve);
    arm.position.set(s * 0.02, -0.04, 0.18); g.add(arm);
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.05, 0.09), MAT.glove);
    palm.position.set(0, -0.015, 0.03); g.add(palm);
    const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.05), MAT.glove);
    thumb.position.set(-s * 0.03, 0.005, 0.01); g.add(thumb);
    return g;
  }

  const weaponModels = {};
  let knifeRigParts = null;

  const muzzleFlash = new THREE.Group();
  const mfMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.92, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
  for (let i = 0; i < 3; i++) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.07), mfMat);
    p.rotation.z = (i * Math.PI) / 3;
    muzzleFlash.add(p);
  }
  muzzleFlash.visible = false;
  weaponRig.add(muzzleFlash);

  const knifeTrails = {
    slash1: new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.48, 22, 1, -Math.PI * 0.48, Math.PI * 0.96),
      new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
    ),
    slash2: new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.48, 22, 1, -Math.PI * 0.48, Math.PI * 0.96),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
    ),
    stab: new THREE.Mesh(
      new THREE.PlaneGeometry(0.09, 0.56),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
    )
  };
  knifeTrails.slash1.position.set(0.02, -0.05, -0.62); knifeTrails.slash1.rotation.set(0.22, 0.15, -0.58);
  knifeTrails.slash2.position.set(-0.02, -0.04, -0.62); knifeTrails.slash2.rotation.set(-0.18, -0.15, 2.48);
  knifeTrails.stab.position.set(0.02, -0.04, -0.68); knifeTrails.stab.rotation.set(Math.PI / 2 - 0.15, 0, 0.08);
  Object.values(knifeTrails).forEach(t => { t.visible = false; weaponScene.add(t); });

  // Reusable detailed 3D M67 Frag & M84 Stun Grenade Builder (1st-person viewmodel & world projectile)
  function createGrenadeMesh(kind) {
    const g = new THREE.Group();
    if (kind === 'flash') {
      // === M84 STUN GRENADE (FLASHBANG) ===
      // Inner metallic brass flash tube core visible through vent holes
      const innerCore = new THREE.Mesh(new THREE.CylinderGeometry(0.0145, 0.0145, 0.094, 12), MAT.brass);
      g.add(innerCore);
      // Perforated dark olive cylinder with green band & 3 rows of transparent circular vents
      const outerShell = new THREE.Mesh(new THREE.CylinderGeometry(0.0225, 0.0225, 0.090, 20, 1, true), MAT.m84Shell);
      g.add(outerShell);
      // Chunky Top & Bottom Hexagonal End Caps (signature M84 silhouette)
      const topHex = new THREE.Mesh(new THREE.CylinderGeometry(0.0285, 0.0285, 0.023, 6), MAT.m84HexTop);
      topHex.position.y = 0.052; g.add(topHex);
      const topBevel = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.0225, 0.008, 6), MAT.m84Metal);
      topBevel.position.y = 0.039; g.add(topBevel);
      const botHex = new THREE.Mesh(new THREE.CylinderGeometry(0.0285, 0.0285, 0.024, 6), MAT.m84Metal);
      botHex.position.y = -0.053; g.add(botHex);
      const botBevel = new THREE.Mesh(new THREE.CylinderGeometry(0.0225, 0.026, 0.008, 6), MAT.m84Metal);
      botBevel.position.y = -0.039; g.add(botBevel);
      // Top brass collar & compact striker fuze head
      const fCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.005, 12), MAT.brass);
      fCollar.position.y = 0.065; g.add(fCollar);
      const fHead = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.021, 0.024), MAT.m84Metal);
      fHead.position.set(0.001, 0.076, 0); g.add(fHead);
      const fHinge = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.024, 8), MAT.gunmetal);
      fHinge.rotation.x = Math.PI / 2; fHinge.position.set(0.014, 0.084, 0); g.add(fHinge);
      // Long straight vertical safety lever (spoon) with signature 90-degree bent L-foot at bottom
      const spoonTop = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.004, 0.012), MAT.gunmetal);
      spoonTop.position.set(-0.018, 0.076, 0); spoonTop.rotation.z = 0.45; g.add(spoonTop);
      const spoonStem = new THREE.Mesh(new THREE.BoxGeometry(0.0035, 0.098, 0.011), MAT.gunmetal);
      spoonStem.position.set(-0.031, 0.020, 0); g.add(spoonStem);
      const spoonFoot = new THREE.Mesh(new THREE.BoxGeometry(0.013, 0.0035, 0.011), MAT.gunmetal);
      spoonFoot.position.set(-0.025, -0.029, 0); g.add(spoonFoot);
      // Double pull ring assembly (can be animated when pulling pin)
      const pinGrp = new THREE.Group(); pinGrp.name = 'gPin';
      pinGrp.position.set(-0.014, 0.078, 0.006);
      const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.0022, 8, 18), MAT.gunmetal);
      ring1.position.set(-0.014, 0.008, 0.002); ring1.rotation.set(0.25, 0.55, 0.35); pinGrp.add(ring1);
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.0020, 8, 18), MAT.steel);
      ring2.position.set(-0.012, 0.005, -0.002); ring2.rotation.set(0.32, 0.48, 0.25); pinGrp.add(ring2);
      g.add(pinGrp);
    } else {
      // === M67 FRAGMENTATION GRENADE ===
      // Spherical olive drab steel body with yellow stenciled markings
      const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.044, 18, 14), MAT.m67Body);
      sphere.rotation.y = -0.7;
      g.add(sphere);
      // Neck & copper/brass sealing collar visible right under fuze
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.0165, 0.019, 0.012, 14), MAT.m67Olive);
      neck.position.y = 0.044; g.add(neck);
      const copperRing = new THREE.Mesh(new THREE.TorusGeometry(0.0175, 0.0028, 8, 16), MAT.copper);
      copperRing.rotation.x = Math.PI / 2; copperRing.position.y = 0.044; g.add(copperRing);
      // M213 Fuze assembly head
      const fuze = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.023, 0.027), MAT.m67Fuze);
      fuze.position.set(0, 0.058, 0); g.add(fuze);
      const fCap = new THREE.Mesh(new THREE.BoxGeometry(0.029, 0.006, 0.029), MAT.m67Fuze);
      fCap.position.set(0.002, 0.071, 0); fCap.rotation.z = -0.14; g.add(fCap);
      const fLug = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.022, 8), MAT.m67Fuze);
      fLug.rotation.x = Math.PI / 2; fLug.position.set(-0.015, 0.071, 0); g.add(fLug);
      // Curved olive drab safety lever (spoon) hugging the round body
      const spShoulder = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.006, 0.018), MAT.m67Fuze);
      spShoulder.position.set(0.020, 0.065, 0); spShoulder.rotation.z = -0.58; g.add(spShoulder);
      const spUpper = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.044, 0.016), MAT.m67Fuze);
      spUpper.position.set(0.036, 0.038, 0); spUpper.rotation.z = -0.34; g.add(spUpper);
      const spLower = new THREE.Mesh(new THREE.BoxGeometry(0.0055, 0.048, 0.014), MAT.m67Fuze);
      spLower.position.set(0.044, -0.004, 0); spLower.rotation.z = 0.08; g.add(spLower);
      const spTip = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.022, 0.012), MAT.m67Fuze);
      spTip.position.set(0.041, -0.036, 0); spTip.rotation.z = 0.24; g.add(spTip);
      // Wire safety clip ("jungle clip") protruding off the spoon
      const clip = new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.0014, 6, 10), MAT.steel);
      clip.position.set(0.044, 0.032, 0); clip.rotation.y = Math.PI / 2; clip.scale.set(0.65, 1.3, 1); g.add(clip);
      // Large brass pull ring & cotter pin
      const pinGrp = new THREE.Group(); pinGrp.name = 'gPin';
      pinGrp.position.set(-0.008, 0.056, -0.012);
      const cotter = new THREE.Mesh(new THREE.CylinderGeometry(0.0018, 0.0018, 0.024, 6), MAT.brass);
      cotter.rotation.z = Math.PI / 2; cotter.position.set(0.004, 0, 0); pinGrp.add(cotter);
      const pullRing = new THREE.Mesh(new THREE.TorusGeometry(0.021, 0.003, 8, 20), MAT.brass);
      pullRing.position.set(-0.014, -0.008, -0.012); pullRing.rotation.set(0.18, 0.42, 0.12); pinGrp.add(pullRing);
      g.add(pinGrp);
    }
    return g;
  }

  function buildWeapons() {
    // 0: M4A1 Carbine (Flat-top Picatinny rail, flip-up rear sight, KAC RAS ribbed handguard, A-frame front sight, stepped barrel + birdcage flash hider, curved STANAG mag, LE collapsible stock)
    const m4 = new THREE.Group();

    // Upper Receiver (Flat-top)
    const upperRec = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.042, 0.196), MAT.m4Metal);
    upperRec.position.set(0, 0.017, 0.005); m4.add(upperRec);
    const upperRailBase = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.008, 0.196), MAT.m4Dark);
    upperRailBase.position.set(0, 0.041, 0.005); m4.add(upperRailBase);
    for (let rz = -0.084; rz <= 0.088; rz += 0.0155) {
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.027, 0.0055, 0.0075), MAT.m4Metal);
      tooth.position.set(0, 0.0465, rz); m4.add(tooth);
    }
    // Ejection port dust cover, steel bolt carrier, brass deflector & forward assist (right side)
    const dustCover = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.018, 0.068), MAT.m4Dark);
    dustCover.position.set(0.0225, 0.019, -0.016); m4.add(dustCover);
    const boltFace = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.012, 0.048), MAT.steel);
    boltFace.position.set(0.0218, 0.020, -0.016); m4.add(boltFace);
    const deflector = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.018, 0.018), MAT.m4Metal);
    deflector.position.set(0.025, 0.019, 0.030); deflector.rotation.y = 0.35; m4.add(deflector);
    const fwdAssist = new THREE.Mesh(new THREE.CylinderGeometry(0.0068, 0.0082, 0.032, 8), MAT.m4Metal);
    fwdAssist.rotation.x = Math.PI / 2; fwdAssist.rotation.z = -0.35;
    fwdAssist.position.set(0.026, 0.013, 0.068); m4.add(fwdAssist);
    // T-shaped Charging Handle at rear
    const chHandle = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.011, 0.016), MAT.m4Dark);
    chHandle.position.set(0, 0.035, 0.106); m4.add(chHandle);

    // Flip-Up Rear Backup Iron Sight (BUIS) on rear of flat-top rail
    const rearBase = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.015, 0.030), MAT.m4Dark);
    rearBase.position.set(0, 0.054, 0.072); m4.add(rearBase);
    const rearEarL = new THREE.Mesh(new THREE.BoxGeometry(0.0048, 0.021, 0.018), MAT.m4Metal);
    rearEarL.position.set(-0.011, 0.069, 0.074); m4.add(rearEarL);
    const rearEarR = rearEarL.clone(); rearEarR.position.x = 0.011; m4.add(rearEarR);
    const rearPeep = new THREE.Mesh(new THREE.TorusGeometry(0.0072, 0.0022, 6, 12), MAT.m4Dark);
    rearPeep.position.set(0, 0.072, 0.074); m4.add(rearPeep);
    const rearKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.0058, 0.0058, 0.009, 8), MAT.m4Dark);
    rearKnob.rotation.z = Math.PI / 2; rearKnob.position.set(0.018, 0.058, 0.074); m4.add(rearKnob);

    // Lower Receiver, Magwell, Trigger Guard & Controls
    const lowerRec = new THREE.Mesh(new THREE.BoxGeometry(0.040, 0.036, 0.168), MAT.m4Metal);
    lowerRec.position.set(0, -0.018, 0.010); m4.add(lowerRec);
    const magwell = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.052, 0.070), MAT.m4Metal);
    magwell.position.set(0, -0.028, -0.046); m4.add(magwell);
    const magFlare = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.008, 0.074), MAT.m4Dark);
    magFlare.position.set(0, -0.054, -0.046); m4.add(magFlare);
    const tGuard = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.0055, 0.058), MAT.m4Dark);
    tGuard.position.set(0, -0.056, 0.020); m4.add(tGuard);
    const trigger = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.022, 0.009), MAT.steel);
    trigger.position.set(0, -0.043, 0.024); trigger.rotation.x = 0.28; m4.add(trigger);
    const selector = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.007, 0.022), MAT.m4Dark);
    selector.position.set(-0.022, -0.018, 0.056); m4.add(selector);

    // Curved 30-Round STANAG Magazine
    const magGrp = new THREE.Group(); magGrp.name = 'mag';
    magGrp.position.set(0, -0.055, -0.048);
    const magUp = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.068, 0.056), MAT.m4Mag);
    magUp.position.set(0, -0.028, 0); magGrp.add(magUp);
    const magLow = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.088, 0.056), MAT.m4Mag);
    magLow.position.set(0, -0.098, -0.014); magLow.rotation.x = 0.24; magGrp.add(magLow);
    const magFloor = new THREE.Mesh(new THREE.BoxGeometry(0.029, 0.008, 0.060), MAT.m4Dark);
    magFloor.position.set(0, -0.142, -0.024); magFloor.rotation.x = 0.24; magGrp.add(magFloor);
    for (const side of [-1, 1]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.082, 0.014), MAT.m4Dark);
      rib.position.set(side * 0.0135, -0.094, -0.016); rib.rotation.x = 0.24; magGrp.add(rib);
    }
    m4.add(magGrp);

    // Angled A2 Textured Pistol Grip
    const pGrip4 = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.106, 0.044), MAT.m4Dark);
    pGrip4.position.set(0, -0.078, 0.078); pGrip4.rotation.x = -0.34; m4.add(pGrip4);
    const gripNub = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.012, 0.010), MAT.m4Dark);
    gripNub.position.set(0, -0.072, 0.055); m4.add(gripNub);

    // Delta Ring & KAC RAS Ribbed Carbine Handguard
    const deltaRing = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.028, 0.028, 14), MAT.m4Dark);
    deltaRing.rotation.x = Math.PI / 2; deltaRing.position.set(0, 0.015, -0.105); m4.add(deltaRing);
    const handguard = new THREE.Mesh(new THREE.CylinderGeometry(0.0255, 0.0265, 0.205, 16), MAT.m4Handguard);
    handguard.rotation.x = Math.PI / 2; handguard.position.set(0, 0.015, -0.220); m4.add(handguard);
    // Top & bottom Picatinny rail strips + side KAC rail panels
    const hgTopRail = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.009, 0.200), MAT.m4Dark);
    hgTopRail.position.set(0, 0.041, -0.220); m4.add(hgTopRail);
    for (let rz = -0.130; rz >= -0.308; rz -= 0.018) {
      const hTooth = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.005, 0.008), MAT.m4Metal);
      hTooth.position.set(0, 0.0465, rz); m4.add(hTooth);
    }
    const hgBotRail = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.009, 0.195), MAT.m4Dark);
    hgBotRail.position.set(0, -0.012, -0.220); m4.add(hgBotRail);
    for (const side of [-1, 1]) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.022, 0.186), MAT.m4Handguard);
      panel.position.set(side * 0.0255, 0.015, -0.220); m4.add(panel);
    }
    const hgCap = new THREE.Mesh(new THREE.CylinderGeometry(0.0255, 0.0255, 0.011, 14), MAT.m4Metal);
    hgCap.rotation.x = Math.PI / 2; hgCap.position.set(0, 0.015, -0.326); m4.add(hgCap);

    // Iconic Triangular A-Frame Front Sight Post (Gas Block)
    const gasBlock = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.028, 0.052), MAT.m4Metal);
    gasBlock.position.set(0, 0.015, -0.362); m4.add(gasBlock);
    const fsFrontLeg = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.056, 0.011), MAT.m4Metal);
    fsFrontLeg.position.set(0, 0.051, -0.382); m4.add(fsFrontLeg);
    const fsRearLeg = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.068, 0.011), MAT.m4Metal);
    fsRearLeg.position.set(0, 0.048, -0.354); fsRearLeg.rotation.x = -0.52; m4.add(fsRearLeg);
    const fsBridge = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.008, 0.014), MAT.m4Metal);
    fsBridge.position.set(0, 0.062, -0.382); m4.add(fsBridge);
    const fsEarL = new THREE.Mesh(new THREE.BoxGeometry(0.0035, 0.020, 0.012), MAT.m4Metal);
    fsEarL.position.set(-0.008, 0.074, -0.382); m4.add(fsEarL);
    const fsEarR = fsEarL.clone(); fsEarR.position.x = 0.008; m4.add(fsEarR);
    const fsPin = new THREE.Mesh(new THREE.CylinderGeometry(0.0014, 0.0014, 0.014, 6), MAT.m4Dark);
    fsPin.position.set(0, 0.072, -0.382); m4.add(fsPin);
    const fsSwivel = new THREE.Mesh(new THREE.TorusGeometry(0.010, 0.0022, 6, 12), MAT.m4Dark);
    fsSwivel.position.set(0, -0.010, -0.366); fsSwivel.rotation.y = Math.PI / 2; m4.add(fsSwivel);

    // Stepped M4 Carbine Barrel (with M203 cut) & Birdcage A2 Flash Hider
    const brlRear = new THREE.Mesh(new THREE.CylinderGeometry(0.0105, 0.0105, 0.076, 10), MAT.m4Metal);
    brlRear.rotation.x = Math.PI / 2; brlRear.position.set(0, 0.016, -0.424); m4.add(brlRear);
    const brlCut = new THREE.Mesh(new THREE.CylinderGeometry(0.0080, 0.0080, 0.048, 10), MAT.gunmetal);
    brlCut.rotation.x = Math.PI / 2; brlCut.position.set(0, 0.016, -0.484); m4.add(brlCut);
    const brlFront = new THREE.Mesh(new THREE.CylinderGeometry(0.0098, 0.0098, 0.044, 10), MAT.m4Metal);
    brlFront.rotation.x = Math.PI / 2; brlFront.position.set(0, 0.016, -0.528); m4.add(brlFront);
    const flashHider = new THREE.Mesh(new THREE.CylinderGeometry(0.0124, 0.0124, 0.052, 10), MAT.m4Dark);
    flashHider.rotation.x = Math.PI / 2; flashHider.position.set(0, 0.016, -0.576); m4.add(flashHider);
    // Birdcage vent slots around flash hider
    for (let a = 0; a < 5; a++) {
      const ang = (a / 5) * Math.PI * 2;
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.0035, 0.0035, 0.022), MAT.polymer);
      slot.position.set(Math.cos(ang) * 0.0118, 0.016 + Math.sin(ang) * 0.0118, -0.578);
      m4.add(slot);
    }

    // Collapsible M4 LE Buttstock + Buffer Tube + Adjustment Lever + Sling Loop
    const bufTube = new THREE.Mesh(new THREE.CylinderGeometry(0.0155, 0.0155, 0.21, 12), MAT.m4Metal);
    bufTube.rotation.x = Math.PI / 2; bufTube.position.set(0, 0.018, 0.200); m4.add(bufTube);
    const castleNut = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.014, 10), MAT.m4Dark);
    castleNut.rotation.x = Math.PI / 2; castleNut.position.set(0, 0.018, 0.110); m4.add(castleNut);
    const stkTop = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.046, 0.185), MAT.m4Dark);
    stkTop.position.set(0, 0.012, 0.242); m4.add(stkTop);
    const stkButt = new THREE.Mesh(new THREE.BoxGeometry(0.040, 0.116, 0.034), MAT.m4Dark);
    stkButt.position.set(0, -0.022, 0.324); m4.add(stkButt);
    const stkStrut = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.026, 0.135), MAT.m4Dark);
    stkStrut.position.set(0, -0.038, 0.258); stkStrut.rotation.x = -0.34; m4.add(stkStrut);
    const stkLatch = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.022, 0.054), MAT.m4Metal);
    stkLatch.position.set(0, -0.024, 0.215); m4.add(stkLatch);
    const stkSwivel = new THREE.Mesh(new THREE.TorusGeometry(0.010, 0.0022, 6, 10), MAT.m4Metal);
    stkSwivel.position.set(0, -0.086, 0.312); stkSwivel.rotation.y = Math.PI / 2; m4.add(stkSwivel);

    const rh0 = createGlovedHand('right'); rh0.position.set(0.018, -0.082, 0.088); m4.add(rh0);
    const lh0 = createGlovedHand('left'); lh0.position.set(-0.026, -0.028, -0.222); m4.add(lh0);
    weaponModels[0] = m4;

    // 1: AWM Silenced Sniper
    const awm = new THREE.Group();
    const chas = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.075, 0.42), MAT.awmGreen); awm.add(chas);
    const sBrl = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.015, 0.44, 10), MAT.gunmetal); sBrl.rotation.x = Math.PI / 2; sBrl.position.set(0, 0.02, -0.38); awm.add(sBrl);
    const sup = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.22, 10), MAT.polymer); sup.rotation.x = Math.PI / 2; sup.position.set(0, 0.02, -0.66); awm.add(sup);
    const scp = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.02, 0.24, 12), MAT.polymer); scp.rotation.x = Math.PI / 2; scp.position.set(0, 0.072, -0.04); awm.add(scp);
    const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.014, 0.014), MAT.steel); bolt.name = 'bolt'; bolt.position.set(0.04, 0.025, 0.06); awm.add(bolt);
    const bipodL = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.14, 6), MAT.gunmetal); bipodL.position.set(-0.03, -0.06, -0.32); bipodL.rotation.z = 0.25; awm.add(bipodL);
    const bipodR = bipodL.clone(); bipodR.position.x = 0.03; bipodR.rotation.z = -0.25; awm.add(bipodR);
    const rh1 = createGlovedHand('right'); rh1.position.set(0.02, -0.06, 0.12); awm.add(rh1);
    const lh1 = createGlovedHand('left'); lh1.position.set(-0.04, -0.04, -0.18); awm.add(lh1);
    weaponModels[1] = awm;

    // 2: Ithaca 37 Pump Shotgun
    const sg = new THREE.Group();
    const sgRec = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.072, 0.24), MAT.gunmetal); sg.add(sgRec);
    const sgBrl = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.5, 10), MAT.gunmetal); sgBrl.rotation.x = Math.PI / 2; sgBrl.position.set(0, 0.022, -0.36); sg.add(sgBrl);
    const sgTube = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 10), MAT.steel); sgTube.rotation.x = Math.PI / 2; sgTube.position.set(0, -0.005, -0.32); sg.add(sgTube);
    const pump = new THREE.Group(); pump.name = 'pump'; pump.position.set(0, -0.008, -0.34);
    const pWood = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.16, 10), MAT.walnut); pWood.rotation.x = Math.PI / 2; pump.add(pWood);
    const lh2 = createGlovedHand('left'); lh2.position.set(-0.03, -0.035, 0.02); pump.add(lh2);
    sg.add(pump);
    const sgStk = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.088, 0.26), MAT.walnut); sgStk.position.set(0, -0.025, 0.22); sgStk.rotation.x = -0.12; sg.add(sgStk);
    const rh2 = createGlovedHand('right'); rh2.position.set(0.02, -0.055, 0.1); sg.add(rh2);
    weaponModels[2] = sg;

    // 3: Colt M1911A1 Pistol (Blued steel rounded-top slide, rear serrations, exposed spur hammer, beavertail, open trigger guard, checkered walnut grips, lanyard loop)
    const pis = new THREE.Group();

    // Blued Steel Lower Frame & Dust Cover
    const pFrame = new THREE.Mesh(new THREE.BoxGeometry(0.029, 0.023, 0.186), MAT.bluedSteel);
    pFrame.position.set(0, -0.002, -0.006); pis.add(pFrame);
    const pDustCover = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.014, 0.082), MAT.bluedSteel);
  pDustCover.position.set(0, -0.005, -0.062); pis.add(pDustCover);
    // Beavertail grip safety & thumb safety
    const beavertail = new THREE.Mesh(new THREE.BoxGeometry(0.021, 0.013, 0.034), MAT.bluedSteel);
    beavertail.position.set(0, 0.002, 0.096); beavertail.rotation.x = -0.18; pis.add(beavertail);
    const thumbSafety = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.009, 0.022), MAT.bluedSteel);
    thumbSafety.position.set(-0.0165, 0.004, 0.072); pis.add(thumbSafety);
    const slideStop = new THREE.Mesh(new THREE.BoxGeometry(0.0045, 0.007, 0.036), MAT.bluedSteel);
    slideStop.position.set(-0.016, 0.001, 0.012); pis.add(slideStop);
    // Rounded Open Trigger Guard & Solid 1911 Trigger
    const tgBot = new THREE.Mesh(new THREE.BoxGeometry(0.013, 0.0048, 0.046), MAT.bluedSteel);
    tgBot.position.set(0, -0.038, 0.008); pis.add(tgBot);
    const tgFront = new THREE.Mesh(new THREE.BoxGeometry(0.013, 0.028, 0.0055), MAT.bluedSteel);
    tgFront.position.set(0, -0.024, -0.014); tgFront.rotation.x = 0.14; pis.add(tgFront);
    const pTrig = new THREE.Mesh(new THREE.BoxGeometry(0.0095, 0.019, 0.014), MAT.gunmetal);
    pTrig.position.set(0, -0.021, 0.018); pis.add(pTrig);

    // Exposed Spur Hammer (pivots back when firing)
    const hammer = new THREE.Group(); hammer.name = 'hammer';
    hammer.position.set(0, 0.012, 0.092);
    const hBody = new THREE.Mesh(new THREE.BoxGeometry(0.0075, 0.020, 0.014), MAT.bluedSteel);
    hBody.position.set(0, 0.008, 0.004); hBody.rotation.x = -0.35; hammer.add(hBody);
    const hSpur = new THREE.Mesh(new THREE.BoxGeometry(0.0075, 0.006, 0.016), MAT.steel);
    hSpur.position.set(0, 0.018, 0.012); hSpur.rotation.x = 0.25; hammer.add(hSpur);
    pis.add(hammer);

    // Fixed Internal Steel Barrel & Muzzle Bushing (revealed when slide recoils!)
    const pBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.0082, 0.0082, 0.168, 12), MAT.steel);
    pBarrel.rotation.x = Math.PI / 2; pBarrel.position.set(0, 0.022, -0.028); pis.add(pBarrel);
    const pHood = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.015, 0.036), MAT.steel);
    pHood.position.set(0, 0.026, 0.008); pis.add(pHood);
    const pBore = new THREE.Mesh(new THREE.CylinderGeometry(0.0056, 0.0056, 0.004, 10), MAT.polymer);
    pBore.rotation.x = Math.PI / 2; pBore.position.set(0, 0.022, -0.112); pis.add(pBore);

    // Animated Classic 1911 Rounded-Top Slide Group (recoils cleanly on fire!)
    const pSlide = new THREE.Group(); pSlide.name = 'slide';
    const slLower = new THREE.Mesh(new THREE.BoxGeometry(0.0315, 0.021, 0.204), MAT.m1911Slide);
    slLower.position.set(0, 0.018, -0.005); pSlide.add(slLower);
    const slCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.0155, 0.0155, 0.204, 14), MAT.bluedSteel);
    slCrown.rotation.x = Math.PI / 2; slCrown.position.set(0, 0.0235, -0.005); pSlide.add(slCrown);
    // Ejection port cutout highlight on upper-right side
    const ejPort = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.011, 0.034), MAT.steel);
    ejPort.position.set(0.014, 0.026, 0.008); pSlide.add(ejPort);
    // Recoil spring plug under barrel at front of slide
    const plug = new THREE.Mesh(new THREE.CylinderGeometry(0.0058, 0.0058, 0.012, 8), MAT.gunmetal);
    plug.rotation.x = Math.PI / 2; plug.position.set(0, 0.007, -0.104); pSlide.add(plug);
    // Classic M1911 Front Blade Sight & Rear Notch Sight
    const pFrontSight = new THREE.Mesh(new THREE.BoxGeometry(0.0032, 0.0085, 0.011), MAT.bluedSteel);
    pFrontSight.position.set(0, 0.0425, -0.095); pSlide.add(pFrontSight);
    const pRearL = new THREE.Mesh(new THREE.BoxGeometry(0.0058, 0.0075, 0.007), MAT.bluedSteel);
    pRearL.position.set(-0.0062, 0.0415, 0.088); pSlide.add(pRearL);
    const pRearR = pRearL.clone(); pRearR.position.x = 0.0062; pSlide.add(pRearR);
    pis.add(pSlide);

    // Angled Blued Steel Grip Frame + Checkered Walnut Double-Diamond Wood Panels + Lanyard Loop
    const gripGrp = new THREE.Group();
    gripGrp.position.set(0, -0.056, 0.064);
    gripGrp.rotation.x = -0.24;
    const pGripCore = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.106, 0.047), MAT.bluedSteel);
    gripGrp.add(pGripCore);
    // Left & Right warm brown checkered walnut panels (matching Colt 1911 photo!)
    const woodL = new THREE.Mesh(new THREE.BoxGeometry(0.0055, 0.090, 0.039), MAT.m1911Grip);
    woodL.position.set(-0.0148, 0.001, 0); gripGrp.add(woodL);
    const woodR = new THREE.Mesh(new THREE.BoxGeometry(0.0055, 0.090, 0.039), MAT.m1911Grip);
    woodR.position.set(0.0148, 0.001, 0); gripGrp.add(woodR);
    // Magazine floorplate + iconic bottom rear lanyard loop
    const pMagBase = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.007, 0.044), MAT.gunmetal);
    pMagBase.name = 'mag'; pMagBase.position.set(0, -0.056, 0); gripGrp.add(pMagBase);
    const lanyardLoop = new THREE.Mesh(new THREE.TorusGeometry(0.0068, 0.0017, 6, 12), MAT.bluedSteel);
    lanyardLoop.position.set(0, -0.061, 0.019); lanyardLoop.rotation.y = Math.PI / 2; gripGrp.add(lanyardLoop);
    pis.add(gripGrp);

    const rh3 = createGlovedHand('right'); rh3.position.set(0.016, -0.068, 0.088); pis.add(rh3);
    const lh3 = createGlovedHand('left'); lh3.position.set(-0.026, -0.072, 0.082); pis.add(lh3);
    weaponModels[3] = pis;

    // 4: M9 Tactical Bayonet (2-Handed Articulated CQB Rig)
    const knf = new THREE.Group();
    const rightArmPivot = new THREE.Group();
    const knifePivot = new THREE.Group();
    const leftArmPivot = new THREE.Group();
    const rh4 = createGlovedHand('right'); rh4.position.set(0.01, -0.01, 0.04); rightArmPivot.add(rh4);

    const m9Dark = new THREE.MeshStandardMaterial({ color: 0x3b424c, metalness: 0.86, roughness: 0.3 });
    const m9Edge = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.96, roughness: 0.14 });
    const kGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.023, 0.145, 10), MAT.awmGreen);
    kGrip.rotation.x = Math.PI / 2; kGrip.position.set(0, 0, 0.04); knifePivot.add(kGrip);
    for (let gz = -0.01; gz <= 0.09; gz += 0.022) {
      const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.0235, 0.0235, 0.007, 10), MAT.polymer);
      rib.rotation.x = Math.PI / 2; rib.position.set(0, 0, gz); knifePivot.add(rib);
    }
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.088, 0.016), MAT.gunmetal); guard.position.set(0, 0.004, -0.036); knifePivot.add(guard);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.015, 0.004, 8, 12), MAT.gunmetal); ring.position.set(0, 0.055, -0.036); knifePivot.add(ring);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.042, 0.23), m9Dark); blade.position.set(0, 0.004, -0.158); knifePivot.add(blade);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.085, 4), m9Dark);
    tip.rotation.x = -Math.PI / 2; tip.rotation.y = Math.PI / 4; tip.scale.set(0.32, 1, 1); tip.position.set(0, 0.002, -0.312); knifePivot.add(tip);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.008, 0.27), m9Edge); edge.position.set(0, -0.018, -0.175); knifePivot.add(edge);
    const fuller = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.009, 0.145), MAT.polymer); fuller.position.set(0, 0.01, -0.14); knifePivot.add(fuller);
    for (let sz = -0.075; sz >= -0.21; sz -= 0.02) {
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.005, 0.012, 4), MAT.steel);
      tooth.position.set(0, 0.029, sz); knifePivot.add(tooth);
    }
    rightArmPivot.add(knifePivot);
    const lh4 = createGlovedHand('left'); leftArmPivot.add(lh4);
    knf.add(rightArmPivot, leftArmPivot);
    knifeRigParts = { root: knf, rightArmPivot, knifePivot, leftArmPivot };
    weaponModels[4] = knf;

    // 5: Detailed Throwable Viewmodel (switches cleanly between M67 Frag & M84 Stun Grenade)
    const thr = new THREE.Group();
    const thrHold = new THREE.Group(); thrHold.name = 'thrHold';
    const fragModel = createGrenadeMesh('frag'); fragModel.name = 'fragModel';
    fragModel.rotation.set(0.12, 0.35, -0.08);
    const flashModel = createGrenadeMesh('flash'); flashModel.name = 'flashModel';
    flashModel.rotation.set(0.10, -0.25, -0.06);
    flashModel.visible = false;
    thrHold.add(fragModel, flashModel);
    const rh5 = createGlovedHand('right'); rh5.name = 'throwHand'; rh5.position.set(0.038, -0.032, 0.042); thrHold.add(rh5);
    thr.add(thrHold);
    const lh5 = createGlovedHand('left'); lh5.name = 'pinHand'; lh5.position.set(-0.055, 0.048, 0.015); thr.add(lh5);
    weaponModels[5] = thr;

    Object.values(weaponModels).forEach(m => { m.visible = false; weaponRig.add(m); });
  }

    buildWeapons();

  // ===== ARTICULATED 3D SOLDIER BOT MODEL =====
  function createSoldierMesh(team, wId) {
    const g = new THREE.Group();
    const isRed = team === 'red';
    const bodyMat = new THREE.MeshStandardMaterial({ color: isRed ? 0x7f1d1d : 0x1e3a8a, roughness: 0.75 });
    const vestMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.85 });
    const visorMat = new THREE.MeshBasicMaterial({ color: isRed ? 0xf87171 : 0x38bdf8 });

    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.75, 0.24), bodyMat); legL.position.set(-0.15, 0.375, 0); legL.name = 'legL'; g.add(legL);
    const legR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.75, 0.24), bodyMat); legR.position.set(0.15, 0.375, 0); legR.name = 'legR'; g.add(legR);
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.68, 0.32), vestMat); torso.position.set(0, 1.08, 0); g.add(torso);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.32), new THREE.MeshStandardMaterial({ color: 0xd6b08c })); head.position.set(0, 1.58, 0); head.name = 'head'; g.add(head);
    const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.36), vestMat); helmet.position.set(0, 1.69, 0); g.add(helmet);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.05), visorMat); visor.position.set(0, 1.60, 0.16); g.add(visor);
    const gun = new THREE.Group();
    gun.position.set(0.30, 1.12, 0.32);
    if (wId === 4) {
      const kBlade = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.05, 0.30), MAT.steel);
      kBlade.position.set(0, 0, 0.14); gun.add(kBlade);
    } else if (wId === 0) {
      // Compact 3D M4A1 silhouette for bots
      const bRec = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.09, 0.28), MAT.m4Metal); gun.add(bRec);
      const bHg = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.036, 0.26, 8), MAT.m4Handguard);
      bHg.rotation.x = Math.PI / 2; bHg.position.set(0, 0.01, 0.24); gun.add(bHg);
      const bBrl = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.28, 6), MAT.m4Dark);
      bBrl.rotation.x = Math.PI / 2; bBrl.position.set(0, 0.015, 0.48); gun.add(bBrl);
      const bFs = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.075, 0.03), MAT.m4Metal);
      bFs.position.set(0, 0.06, 0.40); gun.add(bFs);
      const bMag = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.16, 0.065), MAT.m4Mag);
      bMag.position.set(0, -0.10, 0.06); bMag.rotation.x = -0.18; gun.add(bMag);
      const bStk = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.11, 0.22), MAT.m4Dark);
      bStk.position.set(0, -0.01, -0.22); gun.add(bStk);
    } else if (wId === 1) {
      const sCh = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.56), MAT.awmGreen); gun.add(sCh);
      const sBr = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.48, 6), MAT.m4Dark);
      sBr.rotation.x = Math.PI / 2; sBr.position.set(0, 0.02, 0.45); gun.add(sBr);
      const sSc = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.024, 0.28, 8), MAT.polymer);
      sSc.rotation.x = Math.PI / 2; sSc.position.set(0, 0.08, 0.06); gun.add(sSc);
    } else {
      const sgB = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.62), MAT.gunmetal); gun.add(sgB);
      const sgW = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.10, 0.24), MAT.walnut);
      sgW.position.set(0, -0.02, -0.24); gun.add(sgW);
    }
    g.add(gun);
    return g;
  }

    return {
      weaponModels,
      knifeRigParts,
      muzzleFlash,
      knifeTrails,
      createGrenadeMesh,
      createSoldierMesh
    };
  };
})();
