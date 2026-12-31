(() => {
  'use strict';

  if (typeof THREE === 'undefined') {
    document.body.innerHTML = '<div style="padding:30px;text-align:center;color:#f87171;font-weight:800;">Three.js 엔진을 불러오지 못했습니다. 네트워크 연결을 확인 후 새로고침해 주세요.</div>';
    return;
  }

  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  function showToast(msg) {
    const el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.remove('show'), 1800);
  }

  // ===== SAFE LOCALSTORAGE =====
  const STORAGE_KEY = 'ss3d_hud_layout_v4';
  const defaultHudLayout = {
    joy:    { x: 0.125, y: 0.770, scale: 1.0, alpha: 0.92 },
    slots:  { x: 0.895, y: 0.440, scale: 1.0, alpha: 0.94 },
    flash:  { x: 0.945, y: 0.545, scale: 1.0, alpha: 0.90 },
    frag:   { x: 0.902, y: 0.605, scale: 1.0, alpha: 0.90 },
    crouch: { x: 0.928, y: 0.695, scale: 1.0, alpha: 0.90 },
    zoom:   { x: 0.805, y: 0.705, scale: 1.0, alpha: 0.92 },
    fire:   { x: 0.845, y: 0.795, scale: 1.0, alpha: 0.96 },
    reload: { x: 0.752, y: 0.835, scale: 1.0, alpha: 0.92 },
    jump:   { x: 0.850, y: 0.915, scale: 1.0, alpha: 0.90 }
  };
  let userSettings = {
    sens: 1.0,
    globalScale: 1.0,
    showTouch: ('ontouchstart' in window) || navigator.maxTouchPoints > 0,
    showMinimap: true,
    hud: JSON.parse(JSON.stringify(defaultHudLayout))
  };
  function loadSettings() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        if (typeof p.sens === 'number') userSettings.sens = clamp(p.sens, 0.4, 2.5);
        if (typeof p.globalScale === 'number') userSettings.globalScale = clamp(p.globalScale, 0.7, 1.4);
        if (typeof p.showTouch === 'boolean') userSettings.showTouch = p.showTouch;
        if (typeof p.showMinimap === 'boolean') userSettings.showMinimap = p.showMinimap;
        if (p.hud && typeof p.hud === 'object') {
          for (const k of Object.keys(defaultHudLayout)) {
            if (p.hud[k]) userSettings.hud[k] = Object.assign({}, defaultHudLayout[k], p.hud[k]);
          }
        }
      }
    } catch (e) {}
  }
  function saveSettings() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(userSettings)); } catch (e) {}
  }
  loadSettings();

  // ===== SAFE WEB AUDIO ENGINE (iOS Safari Unlock Compatible) =====
  const sfx = {
    ctx: null,
    init() {
      try {
        if (!this.ctx) {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (AC) this.ctx = new AC();
        }
        if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
      } catch (e) {}
    },
    tone(freq, type, dur, vol, endFreq) {
      try {
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type || 'sine';
        osc.frequency.setValueAtTime(freq, now);
        if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
        gain.gain.setValueAtTime(vol || 0.1, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
        osc.connect(gain); gain.connect(this.ctx.destination);
        osc.start(now); osc.stop(now + dur + 0.02);
      } catch (e) {}
    },
    noise(dur, vol, filterFreq, filterType) {
      try {
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.45));
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        const flt = this.ctx.createBiquadFilter();
        flt.type = filterType || 'bandpass';
        flt.frequency.setValueAtTime(filterFreq || 1200, now);
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(vol || 0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
        src.connect(flt); flt.connect(gain); gain.connect(this.ctx.destination);
        src.start(now);
      } catch (e) {}
    },
    m16() { this.noise(0.09, 0.22, 1400, 'bandpass'); this.tone(180, 'sawtooth', 0.07, 0.12, 55); },
    awm() { this.noise(0.22, 0.26, 750, 'lowpass'); this.tone(140, 'triangle', 0.18, 0.18, 42); },
    shotgun() { this.noise(0.2, 0.34, 600, 'lowpass'); this.tone(110, 'sawtooth', 0.16, 0.22, 35); },
    pump() { this.noise(0.07, 0.12, 2400, 'highpass'); setTimeout(() => this.noise(0.07, 0.12, 2800, 'highpass'), 110); },
    pistol() { this.noise(0.07, 0.16, 1800, 'bandpass'); this.tone(240, 'square', 0.05, 0.09, 90); },
    shell() { this.tone(3600 + Math.random() * 700, 'sine', 0.04, 0.03, 2400); },
    hs() { this.tone(1600, 'triangle', 0.09, 0.18, 2200); this.tone(2600, 'sine', 0.12, 0.12, 1800); },
    hit() { this.tone(900, 'triangle', 0.04, 0.09, 450); },
    explosion() { this.noise(0.55, 0.42, 240, 'lowpass'); this.tone(75, 'sawtooth', 0.45, 0.28, 22); },
    flashbang() { this.noise(0.25, 0.3, 2600, 'highpass'); this.tone(3800, 'sine', 1.4, 0.12, 3200); },
    pickup() { this.tone(660, 'triangle', 0.07, 0.12, 990); setTimeout(() => this.tone(990, 'triangle', 0.09, 0.12, 1320), 70); },
    pinPull() { this.tone(1450, 'triangle', 0.05, 0.08, 2100); },
    knifeDraw() { this.noise(0.14, 0.13, 3400, 'highpass'); this.tone(1850, 'triangle', 0.16, 0.09, 3200); },
    knifeSlash() { this.noise(0.11, 0.16, 2200, 'highpass'); this.tone(540, 'sine', 0.09, 0.08, 190); },
    knifeStab() { this.noise(0.16, 0.22, 1100, 'bandpass'); this.tone(280, 'sawtooth', 0.15, 0.14, 80); },
    knifeHitFlesh(heavy) { this.noise(heavy ? 0.16 : 0.1, heavy ? 0.28 : 0.2, 900, 'lowpass'); this.tone(heavy ? 120 : 185, 'sawtooth', 0.12, 0.2, 42); },
    knifeHitWall() { this.noise(0.08, 0.18, 3200, 'highpass'); this.tone(2650, 'square', 0.12, 0.11, 1850); },
    streak(n) { this.tone(440 + Math.min(n, 7) * 90, 'triangle', 0.18, 0.14, 660 + Math.min(n, 7) * 110); }
  };

  // ===== 45+ CLASSIC KOREAN FPS NICKNAMES =====
  const NICKNAMES = [
    '헤드헌터', '스나이퍼킹', '특수요원77', '검은그림자', '백발백중', '고스트킬러', '레드드래곤', '블루호크',
    '폭풍전사', '강철심장', '천둥번개', '야간침투', '독수리눈', '사막의여우', '전설의총잡이', '불사조',
    '암살자K', '서든마스터', '보급창고지킴이', '총검달인', '섬광탄장인', '에이스저격', '무적해병', '특전사령관',
    '치명타99', '원샷원킬', '전장의지배자', '은빛늑대', '화력지원', '돌격대장', '냉혈한', '최후의생존자',
    '밀리터리덕후', '카운터어택', '스페셜포스', '클러치장인', '에임신', '무빙고수', '샷건마니아', '칼전장인',
    '피닉스', '바이퍼', '코브라', '타이거', '레오파드', '팬텀', '블랙옵스'
  ];
  function randomNick(excludeSet) {
    const pool = NICKNAMES.filter(n => !excludeSet || !excludeSet.has(n));
    return pool.length ? pool[Math.floor(Math.random() * pool.length)] : '요원' + Math.floor(Math.random() * 99);
  }


  // ===== SHARED MODULE REFERENCES =====
  const { WEAPONS, KNIFE_IDLE, KNIFE_ANIMS, evalKeyframes } = window.SS3D;

  // ===== THREE.JS RENDERER & 2-PASS SCENES =====
  const canvas = $('game-canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.autoClear = false;
  renderer.shadowMap.enabled = false;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x8fa8be);
  scene.fog = new THREE.Fog(0x8fa8be, 42, 240);

  const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 360);
  camera.rotation.order = 'YXZ';

  // 2-Pass Weapon Scene (3-point lighting, prevents wall clipping)
  const weaponScene = new THREE.Scene();
  const weaponCamera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.02, 10);
  const wAmb = new THREE.AmbientLight(0xffffff, 0.78);
  const wKey = new THREE.DirectionalLight(0xfff5e0, 0.92);
  wKey.position.set(1.5, 2.5, 1.5);
  const wRim = new THREE.DirectionalLight(0x93c5fd, 0.48);
  wRim.position.set(-2, 1, -2);
  const muzzleLight = new THREE.PointLight(0xffb74d, 0, 3.8);
  muzzleLight.position.set(0.18, -0.1, -0.7);
  weaponScene.add(wAmb, wKey, wRim, muzzleLight);

  const weaponRig = new THREE.Group();
  weaponScene.add(weaponRig);

  const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x334155, 0.9);
  const sunLight = new THREE.DirectionalLight(0xfffbeb, 0.95);
  sunLight.position.set(45, 78, 35);
  scene.add(hemiLight, sunLight);

  const mapGroup = new THREE.Group();
  const botGroup = new THREE.Group();
  const fxGroup = new THREE.Group();
  const pickupGroup = new THREE.Group();
  scene.add(mapGroup, botGroup, fxGroup, pickupGroup);


  // ===== INITIALIZE TEXTURES, MATERIALS & 3D WEAPON MODELS =====
  const { TEX, MAT } = window.SS3D.initTextures();
  const {
    weaponModels,
    knifeRigParts,
    muzzleFlash,
    knifeTrails,
    createGrenadeMesh,
    createSoldierMesh
  } = window.SS3D.initWeaponSystem(weaponRig, weaponScene);

  // ===== GAME STATE =====
  const gameState = {
    running: false,
    paused: false,
    editingHud: false,
    mapId: 'warehouse',
    diff: 'hard',
    redScore: 0,
    blueScore: 0,
    targetKills: 30,
    timeLeft: 180,
    elapsed: 0,
    firstBloodDone: false,
    mapW: 72,
    mapL: 96
  };

  const player = {
    name: '특수요원77',
    pos: new THREE.Vector3(0, 1.75, 38),
    vel: new THREE.Vector3(),
    yaw: 0,
    pitch: 0,
    hp: 100,
    maxHp: 100,
    alive: true,
    onGround: true,
    jumpBufferTimer: 0,
    crouching: false,
    primaryId: 0,
    weaponId: 0,
    ammo: [30, 5, 6, 15, 1],
    reserve: [120, 25, 36, 75, 1],
    frags: 2,
    flashes: 2,
    fireCd: 0,
    reloading: false,
    reloadTimer: 0,
    isFiring: false,
    isZoomed: false,
    spawnProtect: 2,
    lastCombatTime: 0,
    kills: 0,
    deaths: 0,
    hs: 0,
    streak: 0,
    recoilPitch: 0,
    fovPunch: 0,
    pumpAnim: 0,
    boltAnim: 0,
    slideAnim: 0,
    knifeAnim: null,
    knifeCombo: 0,
    knifeComboWindow: 0,
    throwAnim: 0,
    throwKind: null,
    prevWeapon: 0,
    flashBlind: 0,
    respawnTimer: 0,
    respawnPick: 0,
    lastHitDir: 0,
    hitDirTimer: 0
  };

  const isSniperMap = () => gameState.mapId === 'sniper';
  const isKnifeMap = () => gameState.mapId === 'knife';


  // ===== INITIALIZE MAP & COLLISION SYSTEM =====
  const mapSys = window.SS3D.createMapSystem(scene, mapGroup, gameState);
  const {
    clearGroup,
    buildMap,
    getGroundHeight,
    resolveCollisions,
    hasLineOfSight
  } = mapSys;

  // ===== PARTICLES, SHELLS, DECALS, CORPSES & 18s AUTO-DESPAWN MAGAZINE DROPS =====
  let decals = [];
  let particles = [];
  let shells = [];
  let grenades = [];
  let corpses = [];
  let pickups = [];
  let dmgNumbers = [];

  function clearFx() {
    clearGroup(fxGroup); clearGroup(pickupGroup);
    decals = []; particles = []; shells = []; grenades = []; corpses = []; pickups = [];
    dmgNumbers.forEach(d => d.el.remove()); dmgNumbers = [];
    $('floating-layer').innerHTML = '';
  }

  function spawnBulletHole(pos, normal, isSlash) {
    if (decals.length >= 80) { const old = decals.shift(); fxGroup.remove(old); }
    const d = new THREE.Mesh(new THREE.PlaneGeometry(isSlash ? 0.44 : 0.22, isSlash ? 0.44 : 0.22), isSlash ? MAT.decalSlash : MAT.decalBullet);
    d.position.copy(pos).addScaledVector(normal, 0.025);
    d.lookAt(pos.clone().add(normal));
    fxGroup.add(d); decals.push(d);
  }

  function spawnBurst(pos, colorHex, count, speed) {
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    const geo = new THREE.BoxGeometry(0.07, 0.07, 0.07);
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(pos);
      const vel = new THREE.Vector3((Math.random() - 0.5) * speed, Math.random() * speed * 0.8 + 1, (Math.random() - 0.5) * speed);
      fxGroup.add(m);
      particles.push({ mesh: m, vel, life: 0.35 + Math.random() * 0.25 });
    }
  }

  function spawnShell(wId) {
    const isShotgun = wId === 2;
    const m = new THREE.Mesh(
      new THREE.CylinderGeometry(isShotgun ? 0.014 : 0.008, isShotgun ? 0.014 : 0.008, isShotgun ? 0.065 : (wId === 1 ? 0.055 : 0.038), 6),
      isShotgun ? MAT.redShell : MAT.brass
    );
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    m.position.copy(camera.position).addScaledVector(right, 0.24).addScaledVector(fwd, 0.35).add(new THREE.Vector3(0, -0.12, 0));
    const vel = right.multiplyScalar(2.2 + Math.random() * 0.8).add(new THREE.Vector3(0, 1.8 + Math.random() * 0.6, 0));
    fxGroup.add(m);
    shells.push({ mesh: m, vel, life: 1.8, bounced: false });
  }

  function spawnCorpse(bot) {
    const mesh = createSoldierMesh(bot.team, bot.weaponId);
    mesh.position.set(bot.pos.x, bot.pos.y - 1.75, bot.pos.z);
    mesh.rotation.y = bot.yaw;
    fxGroup.add(mesh);
    corpses.push({ mesh, fallT: 0, life: 14.0 });
  }

  function spawnPickup(pos, kind, amount) {
    const g = new THREE.Group();
    if (kind === 'medkit') {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.32), new THREE.MeshStandardMaterial({ color: 0xf8fafc }));
      const cross1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.06), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
      const cross2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.18), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
      g.add(box, cross1, cross2);
    } else if (kind === 'shotgun') {
      for (let i = -1; i <= 1; i++) {
        const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.18, 8), MAT.redShell);
        sh.position.set(i * 0.08, 0.09, 0); g.add(sh);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.04, 8), MAT.brass);
        cap.position.set(i * 0.08, 0.02, 0); g.add(cap);
      }
    } else {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.26, 0.22), MAT.polymer);
      body.position.y = 0.14; g.add(body);
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.035, 0.24), MAT.steel);
      base.position.y = 0.02; g.add(base);
      const casing = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.026, 0.11, 8), MAT.brass);
      casing.rotation.x = Math.PI / 2; casing.position.set(0, 0.285, -0.02); g.add(casing);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.065, 8), MAT.copper);
      tip.rotation.x = -Math.PI / 2; tip.position.set(0, 0.285, -0.105); g.add(tip);
    }
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.42, 18), new THREE.MeshBasicMaterial({ color: kind === 'medkit' ? 0x4ade80 : 0xfacc15, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02; g.add(ring);

    const gy = getGroundHeight(pos.x, pos.z, pos.y);
    g.position.set(pos.x, gy + 0.03, pos.z);
    pickupGroup.add(g);

    const tag = document.createElement('div');
    tag.className = 'pickup-tag';
    $('floating-layer').appendChild(tag);
    pickups.push({ mesh: g, pos: g.position.clone(), kind, amount, life: 18.0, tag });
  }

  function spawnDmgNumber(worldPos, dmg, isHs, extra) {
    const el = document.createElement('div');
    el.className = 'dmg-num' + (isHs ? ' hs' : '');
    el.textContent = `-${Math.round(dmg)}${isHs ? ' ★HS' : ''}${extra ? ' ' + extra : ''}`;
    $('floating-layer').appendChild(el);
    dmgNumbers.push({ pos: worldPos.clone(), el, life: 0.75, vy: 1.4 });
  }

  // ===== BOTS & SMART AI =====
  let bots = [];
  const DIFF_CFG = {
    normal: { acc: 0.14, react: 0.75, speed: 5.2, throwChance: 0.0 },
    hard:   { acc: 0.08, react: 0.42, speed: 6.4, throwChance: 0.12 },
    pro:    { acc: 0.045, react: 0.22, speed: 7.4, throwChance: 0.24 }
  };

  function createBots() {
    clearGroup(botGroup);
    bots.forEach(b => { if (b.hpTag) b.hpTag.remove(); });
    bots = [];
    const used = new Set([player.name]);
    const teamSetup = [
      { team: 'red', ace: true }, { team: 'red', ace: false }, { team: 'red', ace: false },
      { team: 'blue', ace: true }, { team: 'blue', ace: true }, { team: 'blue', ace: false }, { team: 'blue', ace: false }
    ];
    teamSetup.forEach((cfg, idx) => {
      const name = randomNick(used); used.add(name);
      const wId = isKnifeMap() ? 4 : (isSniperMap() ? 1 : (idx % 3));
      const mesh = createSoldierMesh(cfg.team, wId);
      botGroup.add(mesh);
      let hpTag = null;
      if (cfg.team === 'blue') {
        hpTag = document.createElement('div');
        hpTag.className = 'enemy-hp-tag';
        hpTag.innerHTML = `<div class="enemy-hp-name">${cfg.ace ? '<span class="ace-star">★</span>' : ''}${name}</div><div class="enemy-hp-bar"><div class="enemy-hp-trail" style="width:100%"></div><div class="enemy-hp-fill" style="width:100%"></div></div><div class="enemy-hp-num">100</div>`;
        hpTag.style.display = 'none';
        $('floating-layer').appendChild(hpTag);
      }
      const bot = {
        id: idx, name: (cfg.ace ? '★' : '') + name, team: cfg.team, ace: cfg.ace,
        weaponId: wId, mesh, hpTag,
        pos: new THREE.Vector3(), yaw: 0, hp: 100, alive: true,
        fireCd: 0.5, respawnTimer: 0, blindTimer: 0, lastHitTime: 0,
        strafeDir: Math.random() > 0.5 ? 1 : -1, strafeT: 1.5,
        wpIdx: Math.floor(Math.random() * Math.max(1, mapSys.waypoints.length)),
        stuckTimer: 0, lastPos: new THREE.Vector3(), ammoLeft: WEAPONS[wId].mag || 20,
        kills: 0, deaths: 0, hs: 0, nadeCd: 6 + Math.random() * 8
      };
      respawnBot(bot);
      bots.push(bot);
    });
  }

  function respawnBot(bot) {
    const list = bot.team === 'red' ? mapSys.redSpawns : mapSys.blueSpawns;
    const sp = list[Math.floor(Math.random() * list.length)] || new THREE.Vector3(0, 1.75, 0);
    bot.pos.copy(sp).add(new THREE.Vector3((Math.random() - 0.5) * 3, 0, (Math.random() - 0.5) * 3));
    bot.hp = 100; bot.alive = true; bot.blindTimer = 0;
    bot.ammoLeft = WEAPONS[bot.weaponId].mag || 20;
    bot.mesh.visible = true;
    bot.mesh.position.set(bot.pos.x, bot.pos.y - 1.75, bot.pos.z);
  }

  // ===== KILLFEED & OFFICIAL SPECIAL SOLDIER KILLSTREAKS =====
  const STREAK_NAMES = [
    null,
    { title: 'FIRST KILL', sub: '퍼스트 킬!' },
    { title: 'DOUBLE KILL', sub: '2연속 킬 · 더블킬!' },
    { title: 'MULTI KILL', sub: '3연속 킬 · 멀티킬!' },
    { title: 'ULTRA KILL', sub: '4연속 킬 · 울트라킬!' },
    { title: 'GREAT KILL', sub: '5연속 킬 · 그레이트킬!' },
    { title: 'UNBELIEVABLE', sub: '6연속 킬 · 언빌리버블!' },
    { title: 'GOD HAND', sub: '7연속 킬 이상 · 갓핸드!!' }
  ];

  function addKillfeed(killerName, victimName, wName, isHs) {
    const kf = $('killfeed');
    const div = document.createElement('div');
    div.className = 'kf-item';
    div.textContent = `${killerName} [${wName}${isHs ? ' 🎯HS' : ''}] ${victimName}`;
    kf.prepend(div);
    while (kf.children.length > 4) kf.lastChild.remove();
    setTimeout(() => div.remove(), 4500);
  }

  function showKillBanner(title, sub) {
    $('kill-banner-title').textContent = title;
    $('kill-banner-sub').textContent = sub;
    $('kill-banner').classList.add('show');
    clearTimeout(showKillBanner._t);
    showKillBanner._t = setTimeout(() => $('kill-banner').classList.remove('show'), 2000);
  }

  function showHitmarker(isHs) {
    const hm = $('hitmarker');
    hm.className = isHs ? 'show hs' : 'show';
    clearTimeout(showHitmarker._t);
    showHitmarker._t = setTimeout(() => hm.className = '', 120);
  }

  function damageBot(bot, dmg, isHs, attacker, extra) {
    if (!bot.alive) return;
    bot.hp -= dmg;
    bot.lastHitTime = gameState.elapsed;
    if (attacker === player) {
      showHitmarker(isHs);
      isHs ? sfx.hs() : sfx.hit();
      spawnDmgNumber(new THREE.Vector3(bot.pos.x, bot.pos.y + 0.25, bot.pos.z), dmg, isHs, extra);
    }
    if (bot.hp <= 0) {
      bot.alive = false;
      bot.deaths++;
      bot.mesh.visible = false;
      if (bot.hpTag) bot.hpTag.style.display = 'none';
      bot.respawnTimer = isKnifeMap() ? 3.0 : 4.5;
      spawnCorpse(bot);

      if (isKnifeMap()) {
        spawnPickup(bot.pos, 'medkit', 25);
      } else {
        const dropAmt = Math.max(4, bot.ammoLeft);
        spawnPickup(bot.pos, bot.weaponId === 2 ? 'shotgun' : 'mag', dropAmt);
      }

      if (bot.team === 'blue') gameState.redScore++;
      else gameState.blueScore++;
      $('score-red').textContent = gameState.redScore;
      $('score-blue').textContent = gameState.blueScore;

      const wName = attacker === player ? WEAPONS[player.weaponId].name : WEAPONS[attacker.weaponId].name;
      addKillfeed(attacker.name, bot.name, wName, isHs);

      if (attacker === player) {
        player.kills++;
        if (isHs) player.hs++;
        player.streak++;
        if (!gameState.firstBloodDone) {
          gameState.firstBloodDone = true;
          showKillBanner('FIRST KILL', '퍼스트 킬!');
          sfx.streak(1);
        } else if (player.streak >= 2) {
          const info = STREAK_NAMES[Math.min(player.streak, 7)];
          showKillBanner(info.title, info.sub);
          sfx.streak(player.streak);
        } else if (isHs) {
          showKillBanner('HEADSHOT!', '치명적 헤드샷');
        }
        updateStreakBadge();
      } else {
        attacker.kills++;
      }
      checkMatchEnd();
    }
  }

  function damagePlayer(dmg, attackerPos, killerName, wName) {
    if (!player.alive || player.spawnProtect > 0) return;
    player.hp = Math.max(0, player.hp - dmg);
    player.lastCombatTime = gameState.elapsed;
    updatePlayerHpUi();
    $('dmg-vignette').style.opacity = '0.85';
    setTimeout(() => { $('dmg-vignette').style.opacity = '0'; }, 180);

    if (attackerPos) {
      const angToAtk = Math.atan2(attackerPos.x - player.pos.x, attackerPos.z - player.pos.z);
      player.lastHitDir = angToAtk - player.yaw + Math.PI;
      player.hitDirTimer = 0.8;
    }

    if (player.hp <= 0) {
      player.alive = false;
      player.deaths++;
      player.streak = 0;
      player.isFiring = false;
      setZoom(false);
      updateStreakBadge();
      gameState.blueScore++;
      $('score-blue').textContent = gameState.blueScore;
      addKillfeed(killerName || '적군', player.name, wName || '소총', false);
      checkMatchEnd();
      if (gameState.running) openRespawnModal(killerName);
    }
  }

  function updatePlayerHpUi() {
    const pct = clamp((player.hp / player.maxHp) * 100, 0, 100);
    $('player-hp-fill').style.width = pct + '%';
    $('player-hp-fill').style.background = pct > 50 ? 'linear-gradient(90deg,#16a34a,#4ade80)' : (pct > 25 ? '#f59e0b' : '#ef4444');
    $('player-hp-text').textContent = Math.ceil(player.hp);
  }
  function updateStreakBadge() {
    const b = $('badge-streak');
    if (player.streak >= 2) { b.textContent = `🔥 ${player.streak}연속 킬`; b.classList.add('show'); }
    else b.classList.remove('show');
  }

  // ===== WEAPON SWITCHING, ZOOM, SHOOTING & MELEE =====
  function showOnlyWeaponModel(wId) {
    Object.keys(weaponModels).forEach(k => { weaponModels[k].visible = (Number(k) === wId); });
  }
  function updateAmmoUi() {
    const w = WEAPONS[player.weaponId];
    $('weapon-name').textContent = w.name;
    if (w.type === 'melee') {
      $('ammo-count').textContent = '∞';
      $('ammo-reserve').textContent = '';
    } else {
      $('ammo-count').textContent = player.ammo[w.id];
      $('ammo-reserve').textContent = '/ ' + player.reserve[w.id];
    }
    $('slot-1').classList.toggle('active', player.weaponId === player.primaryId);
    $('slot-2').classList.toggle('active', player.weaponId === 3);
    $('slot-3').classList.toggle('active', player.weaponId === 4);

    const knifeMode = isKnifeMap();
    const holdingKnife = player.weaponId === 4;
    $('ctrl-zoom').textContent = holdingKnife ? '🗡️강공격' : '줌';
    $('ctrl-reload').textContent = holdingKnife ? '👁️' : 'R';
    $('ctrl-frag').classList.toggle('hidden-mode', knifeMode);
    $('ctrl-flash').classList.toggle('hidden-mode', knifeMode);
    $('ctrl-slots').classList.toggle('hidden-mode', knifeMode);
  }

  function setZoom(on) {
    if (player.weaponId === 4 || player.reloading || !player.alive) on = false;
    player.isZoomed = on;
    const w = WEAPONS[player.weaponId];
    const isSniper = on && player.weaponId === 1;
    $('scope-overlay').classList.toggle('active', isSniper);
    $('crosshair').style.display = isSniper ? 'none' : 'block';
    weaponRig.visible = !isSniper;
    camera.fov = on ? w.zoomFov : 72;
    camera.updateProjectionMatrix();
  }

  function switchWeapon(slot) {
    if (!player.alive) return;
    if (isKnifeMap() && slot !== 4) return;
    const target = slot === 0 ? player.primaryId : slot;
    player.weaponId = target;
    player.reloading = false;
    $('reload-bar-wrap').style.display = 'none';
    setZoom(false);
    showOnlyWeaponModel(target);
    updateAmmoUi();
    if (target === 4) {
      player.knifeAnim = { type: 'draw', t: 0, dur: 0.42, hitDone: true, hitstop: 0 };
      sfx.knifeDraw();
    } else {
      player.knifeAnim = null;
      Object.values(knifeTrails).forEach(tr => { tr.visible = false; tr.material.opacity = 0; });
    }
  }

  function startReload() {
    if (!player.alive) return;
    if (player.weaponId === 4) {
      if (!player.knifeAnim || player.knifeAnim.type === 'inspect') {
        player.knifeAnim = { type: 'inspect', t: 0, dur: 1.4, hitDone: true, hitstop: 0 };
        sfx.knifeDraw();
      }
      return;
    }
    if (player.reloading) return;
    const w = WEAPONS[player.weaponId];
    if (player.ammo[w.id] >= w.mag || player.reserve[w.id] <= 0) return;
    setZoom(false);
    player.reloading = true;
    player.reloadTimer = w.reload;
    $('reload-bar-wrap').style.display = 'block';
    sfx.tone(320, 'square', 0.08, 0.07, 480);
  }

  function performMelee(isHeavy) {
    const w = WEAPONS[4];
    player.fireCd = isHeavy ? w.heavyCd : w.cd;
    if (isHeavy) {
      player.knifeAnim = { type: 'stab', t: 0, dur: 0.62, hitDone: false, hitAt: 0.30, isHeavy: true, hitstop: 0 };
      sfx.knifeStab();
    } else {
      const use2 = player.knifeComboWindow > 0 && player.knifeCombo === 1;
      player.knifeCombo = use2 ? 0 : 1;
      player.knifeComboWindow = 0.85;
      player.knifeAnim = { type: use2 ? 'slash2' : 'slash1', t: 0, dur: 0.36, hitDone: false, hitAt: use2 ? 0.26 : 0.28, isHeavy: false, hitstop: 0 };
      sfx.knifeSlash();
    }
  }

  function resolveMeleeHit(isHeavy) {
    const w = WEAPONS[4];
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    let bestBot = null, bestDist = w.range + (isHeavy ? 0.48 : 0);
    for (const b of bots) {
      if (!b.alive || b.team === 'red') continue;
      const toBot = new THREE.Vector3(b.pos.x - player.pos.x, (b.pos.y - 0.3) - player.pos.y, b.pos.z - player.pos.z);
      const dist = toBot.length();
      if (dist <= bestDist && fwd.dot(toBot.clone().normalize()) > 0.58) { bestDist = dist; bestBot = b; }
    }
    if (bestBot) {
      const botFwd = new THREE.Vector3(Math.sin(bestBot.yaw), 0, Math.cos(bestBot.yaw));
      const pFwd2D = new THREE.Vector3(fwd.x, 0, fwd.z).normalize();
      const isBackstab = isHeavy && botFwd.dot(pFwd2D) > 0.45;
      const isHs = camera.position.y + fwd.y * bestDist > bestBot.pos.y - 0.25;
      let dmg = isHeavy ? w.heavyDmg : w.dmg;
      if (isBackstab) dmg *= w.backstabMult;
      else if (isHs) dmg *= w.hsMult;
      sfx.knifeHitFlesh(isHeavy);
      spawnBurst(new THREE.Vector3(bestBot.pos.x, bestBot.pos.y - 0.2, bestBot.pos.z), 0xdc2626, isHeavy ? 10 : 6, 4.2);
      if (player.knifeAnim) player.knifeAnim.hitstop = isHeavy ? 0.055 : 0.035;
      damageBot(bestBot, dmg, isHs, player, isBackstab ? '★BACKSTAB!' : '');
      return;
    }
    const ray = new THREE.Raycaster(camera.position, fwd, 0.1, w.range + (isHeavy ? 0.35 : 0));
    const wallHits = ray.intersectObjects(mapGroup.children, false);
    if (wallHits.length) {
      const wh = wallHits[0];
      sfx.knifeHitWall();
      if (wh.face) spawnBulletHole(wh.point, wh.face.normal.clone(), true);
      spawnBurst(wh.point, 0xfef08a, 7, 4.8);
      spawnBurst(wh.point, 0xf97316, 4, 3.6);
      if (player.knifeAnim) player.knifeAnim.hitstop = isHeavy ? 0.045 : 0.025;
    }
  }

  function firePlayerWeapon() {
    if (!player.alive || player.fireCd > 0 || player.throwAnim > 0) return;
    if (player.reloading) {
      // Allow shotgun mid-reload fire interrupt if at least 1 shell is loaded
      if (player.weaponId === 2 && player.ammo[2] > 0) {
        player.reloading = false;
        $('reload-bar-wrap').style.display = 'none';
      } else {
        return;
      }
    }
    if (player.weaponId === 4) { performMelee(false); return; }
    const w = WEAPONS[player.weaponId];
    if (player.ammo[w.id] <= 0) { startReload(); return; }

    player.ammo[w.id]--;
    player.fireCd = w.cd;
    player.lastCombatTime = gameState.elapsed;
    player.recoilPitch += w.recoil * (player.isZoomed ? 0.55 : 1);
    updateAmmoUi();

    if (w.id === 0) { sfx.m16(); spawnShell(0); }
    else if (w.id === 1) { sfx.awm(); player.boltAnim = 1; setTimeout(() => spawnShell(1), 350); }
    else if (w.id === 2) { sfx.shotgun(); player.pumpAnim = 1; setTimeout(() => { sfx.pump(); spawnShell(2); }, 220); }
    else if (w.id === 3) { sfx.pistol(); player.slideAnim = 1; spawnShell(3); }

    muzzleFlash.position.set(0, w.id === 0 ? 0.016 : (w.id === 3 ? 0.023 : 0.02), w.id === 1 ? -0.78 : (w.id === 3 ? -0.13 : (w.id === 0 ? -0.62 : -0.58)));
    muzzleFlash.rotation.z = Math.random() * Math.PI;
    muzzleFlash.visible = true;
    muzzleLight.intensity = 2.6;
    setTimeout(() => { muzzleFlash.visible = false; muzzleLight.intensity = 0; }, 45);

    const pellets = w.pellets || 1;
    const spread = player.isZoomed ? w.zoomSpread : w.spread;
    const hitMap = new Map();

    for (let p = 0; p < pellets; p++) {
      const dir = new THREE.Vector3((Math.random() - 0.5) * spread, (Math.random() - 0.5) * spread, -1).normalize().applyQuaternion(camera.quaternion);
      const ray = new THREE.Raycaster(camera.position, dir, 0.1, w.range);
      const wallHits = ray.intersectObjects(mapGroup.children, false);
      const maxD = wallHits.length ? wallHits[0].distance : w.range;

      let bestBot = null, bestD = maxD, isHs = false;
      for (const b of bots) {
        if (!b.alive || b.team === 'red') continue;
        const toB = new THREE.Vector3(b.pos.x - camera.position.x, b.pos.y - 0.35 - camera.position.y, b.pos.z - camera.position.z);
        const proj = toB.dot(dir);
        if (proj < 0.2 || proj > bestD) continue;
        const closest = camera.position.clone().addScaledVector(dir, proj);
        const dx = closest.x - b.pos.x, dz = closest.z - b.pos.z;
        if (dx * dx + dz * dz < 0.34 && closest.y >= b.pos.y - 1.75 && closest.y <= b.pos.y + 0.15) {
          bestD = proj; bestBot = b; isHs = closest.y >= b.pos.y - 0.32;
        }
      }

      if (bestBot) {
        const cur = hitMap.get(bestBot) || { dmg: 0, hs: false };
        cur.dmg += w.dmg * (isHs ? w.hsMult : 1);
        cur.hs = cur.hs || isHs;
        hitMap.set(bestBot, cur);
        spawnBurst(camera.position.clone().addScaledVector(dir, bestD), 0xdc2626, 3, 3.2);
      } else if (wallHits.length) {
        const wh = wallHits[0];
        if (wh.face) spawnBulletHole(wh.point, wh.face.normal.clone(), false);
        spawnBurst(wh.point, 0xcbd5e1, 3, 2.5);
      }
    }

    hitMap.forEach((val, b) => damageBot(b, val.dmg, val.hs, player, ''));
    if (player.ammo[w.id] === 0 && player.reserve[w.id] > 0) setTimeout(startReload, 220);
  }

  function throwGrenade(kind) {
    if (!player.alive || isKnifeMap() || player.throwAnim > 0) return;
    if (kind === 'frag' && player.frags <= 0) return;
    if (kind === 'flash' && player.flashes <= 0) return;
    if (player.reloading) {
      player.reloading = false;
      $('reload-bar-wrap').style.display = 'none';
    }
    if (player.knifeAnim) player.knifeAnim = null;
    if (kind === 'frag') player.frags--; else player.flashes--;
    setZoom(false);
    player.prevWeapon = player.weaponId;
    player.throwKind = kind;
    player.throwAnim = 0.68;
    player.throwReleased = false;
    showOnlyWeaponModel(5);
    const fm = weaponModels[5].getObjectByName('fragModel');
    const flm = weaponModels[5].getObjectByName('flashModel');
    if (fm) { fm.visible = (kind === 'frag'); const gp = fm.getObjectByName('gPin'); if (gp) gp.position.set(-0.008, 0.056, -0.012); }
    if (flm) { flm.visible = (kind === 'flash'); const gp = flm.getObjectByName('gPin'); if (gp) gp.position.set(-0.014, 0.078, 0.006); }
    const th = weaponModels[5].getObjectByName('thrHold');
    if (th) { th.position.set(0, 0, 0); th.rotation.set(0, 0, 0); }
    const ph = weaponModels[5].getObjectByName('pinHand');
    if (ph) ph.position.set(-0.055, 0.048, 0.015);
    sfx.pinPull();
  }

  function explodeGrenade(g) {
    const pos = g.mesh.position;
    if (g.kind === 'frag') {
      sfx.explosion();
      spawnBurst(pos, 0xf97316, 18, 8);
      spawnBurst(pos, 0xfef08a, 10, 6);
      for (const b of bots) {
        if (!b.alive) continue;
        const d = b.pos.distanceTo(pos);
        if (d < 11) damageBot(b, (1 - d / 11) * 125, false, g.owner, '');
      }
      const pd = player.pos.distanceTo(pos);
      if (pd < 10 && g.owner !== player) damagePlayer((1 - pd / 10) * 95, pos, g.owner.name, 'M67 수류탄');
    } else {
      sfx.flashbang();
      spawnBurst(pos, 0xffffff, 14, 7);
      for (const b of bots) {
        if (!b.alive) continue;
        if (b.pos.distanceTo(pos) < 20) b.blindTimer = 3.5;
      }
      const toG = pos.clone().sub(camera.position);
      const dist = toG.length();
      if (dist < 22) {
        const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
        if (fwd.dot(toG.normalize()) > 0.25) player.flashBlind = Math.max(player.flashBlind, 2.8 * (1 - dist / 24));
      }
    }
    fxGroup.remove(g.mesh);
  }

  // ===== MATCH LIFECYCLE =====
  function startMatch() {
    sfx.init();
    player.name = ($('nick-input').value || '특수요원77').trim();
    gameState.running = true;
    gameState.paused = false;
    gameState.redScore = 0;
    gameState.blueScore = 0;
    gameState.timeLeft = 180;
    gameState.elapsed = 0;
    gameState.firstBloodDone = false;

    $('score-red').textContent = '0';
    $('score-blue').textContent = '0';
    const bm = $('badge-mode');
    if (isSniperMap()) { bm.textContent = '🎯 스나이퍼 전용전'; bm.classList.add('show'); player.primaryId = 1; }
    else if (isKnifeMap()) { bm.textContent = '🔪 칼전 전용전'; bm.classList.add('show'); }
    else { bm.classList.remove('show'); }

    clearFx();
    buildMap(gameState.mapId);
    createBots();

    player.kills = 0; player.deaths = 0; player.hs = 0; player.streak = 0;
    respawnPlayer();

    $('lobby-modal').classList.remove('open');
    $('result-modal').classList.remove('open');
    $('settings-modal').classList.remove('open');
    $('hud').classList.add('active');
    applyHudLayout();
    updateStreakBadge();
  }

  function respawnPlayer() {
    const sp = mapSys.redSpawns[Math.floor(Math.random() * mapSys.redSpawns.length)] || new THREE.Vector3(0, 1.75, 35);
    player.pos.copy(sp);
    player.vel.set(0, 0, 0);
    player.yaw = 0; player.pitch = 0;
    player.hp = 100; player.alive = true; player.spawnProtect = 2.0;
    player.ammo = [30, 5, 6, 15, 1];
    player.reserve = [120, 25, 36, 75, 1];
    player.frags = 2; player.flashes = 2;
    player.flashBlind = 0;
    $('respawn-modal').classList.remove('open');
    updatePlayerHpUi();
    switchWeapon(isKnifeMap() ? 4 : (isSniperMap() ? 1 : player.primaryId));
  }

  function openRespawnModal(killerName) {
    resetAllPointers();
    $('respawn-killer').textContent = `${killerName || '적군'}에게 처치당했습니다.`;
    $('respawn-weapon-grid').style.display = (isKnifeMap() || isSniperMap()) ? 'none' : 'grid';
    player.respawnTimer = isKnifeMap() ? 3.0 : 6.0;
    player.respawnPick = player.primaryId;
    document.querySelectorAll('#respawn-weapon-grid .pick-card').forEach(c => {
      c.classList.toggle('selected', Number(c.dataset.rw) === player.respawnPick);
    });
    $('respawn-modal').classList.add('open');
    if (document.pointerLockElement) document.exitPointerLock();
  }

  function checkMatchEnd() {
    if (!gameState.running) return;
    if (gameState.redScore >= gameState.targetKills || gameState.blueScore >= gameState.targetKills || gameState.timeLeft <= 0) {
      gameState.running = false;
      resetAllPointers();
      setZoom(false);
      if (document.pointerLockElement) {
        try { document.exitPointerLock(); } catch (e) {}
      }
      const win = gameState.redScore >= gameState.blueScore;
      $('result-title').textContent = win ? 'VICTORY' : 'DEFEAT';
      $('result-title').style.color = win ? '#fde047' : '#f87171';
      $('result-score').textContent = `RED ${gameState.redScore} : ${gameState.blueScore} BLUE`;
      $('result-stats').textContent = `킬 ${player.kills} · 데스 ${player.deaths} · 헤드샷 ${player.hs}`;
      $('respawn-modal').classList.remove('open');
      $('result-modal').classList.add('open');
    }
  }

  // ===== ROCK-SOLID ZERO-DROP MULTITOUCH POINTER ENGINE (PC + ANDROID/iOS TABLET) =====
  const keys = {};
  const joyState = { active: false, pointerId: null, dx: 0, dy: 0 };
  const lookState = { active: false, pointerId: null, lx: 0, ly: 0 };
  const fireState = { active: false, pointerId: null, lx: 0, ly: 0 };
  const uiPointerMap = new Map(); // pointerId -> pressed DOM element

  function resetAllPointers() {
    joyState.active = false;
    joyState.pointerId = null;
    joyState.dx = 0;
    joyState.dy = 0;
    if ($('joy-knob')) $('joy-knob').style.transform = 'translate(-50%,-50%)';

    lookState.active = false;
    lookState.pointerId = null;

    fireState.active = false;
    fireState.pointerId = null;
    player.isFiring = false;
    if ($('ctrl-fire')) $('ctrl-fire').classList.remove('is-pressed');

    uiPointerMap.forEach((el) => { if (el) el.classList.remove('is-pressed'); });
    uiPointerMap.clear();
  }

  window.addEventListener('blur', resetAllPointers);
  document.addEventListener('visibilitychange', () => { if (document.hidden) resetAllPointers(); });

  // Prevent browser scroll, pinch-zoom, double-tap zoom, and long-press menus on canvas & HUD
  canvas.addEventListener('touchstart', (e) => { if (gameState.running && !gameState.paused && !gameState.editingHud) e.preventDefault(); }, { passive: false });
  $('touch-controls').addEventListener('touchstart', (e) => { e.preventDefault(); }, { passive: false });
  $('util-btns').addEventListener('touchstart', (e) => { e.preventDefault(); }, { passive: false });

  window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (!gameState.running || gameState.paused) return;
    if (e.code === 'Digit1') switchWeapon(0);
    else if (e.code === 'Digit2') switchWeapon(3);
    else if (e.code === 'Digit3') switchWeapon(4);
    else if (e.code === 'KeyR') startReload();
    else if (e.code === 'KeyG') throwGrenade('frag');
    else if (e.code === 'KeyF') throwGrenade('flash');
    else if (e.code === 'Space') player.jumpBufferTimer = 0.15;
    else if (e.code === 'ShiftLeft') { if (player.weaponId !== 4) setZoom(true); }
    else if (e.code === 'KeyC' || e.code === 'ControlLeft') player.crouching = !player.crouching;
    else if (e.code === 'Tab') { e.preventDefault(); toggleScoreboard(true); }
    else if (e.code === 'Escape') openSettings();
  });
  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
    if (e.code === 'ShiftLeft' && player.isZoomed) setZoom(false);
    if (e.code === 'Tab') toggleScoreboard(false);
  });

  // PC Mouse & Pointer Lock + Touch Camera Look on Canvas
  canvas.addEventListener('pointerdown', (e) => {
    if (!gameState.running || gameState.paused || gameState.editingHud || !player.alive) return;
    if (e.target && e.target.closest && e.target.closest('.hud-interactive')) return;
    sfx.init();

    if (e.pointerType === 'mouse') {
      if (!userSettings.showTouch && document.pointerLockElement !== canvas) {
        try { canvas.requestPointerLock(); } catch (err) {}
      }
      if (e.button === 0) { player.isFiring = true; firePlayerWeapon(); }
      else if (e.button === 2) {
        if (player.weaponId === 4) { if (player.fireCd <= 0) performMelee(true); }
        else setZoom(!player.isZoomed);
      }
    } else {
      e.preventDefault();
      if (!lookState.active) {
        lookState.active = true;
        lookState.pointerId = e.pointerId;
        lookState.lx = e.clientX;
        lookState.ly = e.clientY;
      }
    }
  });
  window.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('mousemove', (e) => {
    if (document.pointerLockElement === canvas && gameState.running && !gameState.paused && player.alive) {
      const mul = (player.isZoomed ? 0.0009 : 0.0022) * userSettings.sens;
      player.yaw -= e.movementX * mul;
      player.pitch = clamp(player.pitch - e.movementY * mul, -1.45, 1.45);
    }
  });

  // Virtual Joystick (Independent pointerId, never checks isPrimary)
  const joyEl = $('ctrl-joy'), joyKnob = $('joy-knob');
  function updateJoy(cx, cy) {
    const r = joyEl.getBoundingClientRect();
    const mx = r.left + r.width / 2, my = r.top + r.height / 2;
    const maxR = r.width * 0.38;
    let dx = cx - mx, dy = cy - my;
    const d = Math.hypot(dx, dy) || 1;
    if (d > maxR) { dx = (dx / d) * maxR; dy = (dy / d) * maxR; }
    joyState.dx = dx / maxR; joyState.dy = dy / maxR;
    joyKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  }
  joyEl.addEventListener('pointerdown', (e) => {
    if (gameState.editingHud) return;
    e.preventDefault(); e.stopPropagation();
    sfx.init();
    if (!joyState.active) {
      joyState.active = true;
      joyState.pointerId = e.pointerId;
      updateJoy(e.clientX, e.clientY);
    }
  });

  // Fire Button (Instant pointerdown + Simultaneous Drag-to-Aim)
  const fireEl = $('ctrl-fire');
  fireEl.addEventListener('pointerdown', (e) => {
    if (gameState.editingHud) return;
    e.preventDefault(); e.stopPropagation();
    sfx.init();
    fireEl.classList.add('is-pressed');
    if (!fireState.active) {
      fireState.active = true;
      fireState.pointerId = e.pointerId;
      fireState.lx = e.clientX;
      fireState.ly = e.clientY;
    }
    player.isFiring = true;
    firePlayerWeapon();
  });

  // Instant pointerdown helper for all tap HUD buttons (Zero-drop, works with 3rd/4th finger!)
  function bindInstantHudBtn(id, actionFn) {
    const el = $(id);
    if (!el) return;
    el.addEventListener('pointerdown', (e) => {
      if (gameState.editingHud) return;
      e.preventDefault();
      e.stopPropagation();
      sfx.init();
      uiPointerMap.set(e.pointerId, el);
      el.classList.add('is-pressed');
      actionFn();
    });
  }

  bindInstantHudBtn('ctrl-zoom', () => {
    if (player.weaponId === 4) { if (player.fireCd <= 0) performMelee(true); }
    else setZoom(!player.isZoomed);
  });
  bindInstantHudBtn('ctrl-reload', () => startReload());
  bindInstantHudBtn('ctrl-jump', () => { player.jumpBufferTimer = 0.15; });
  bindInstantHudBtn('ctrl-crouch', () => { player.crouching = !player.crouching; });
  bindInstantHudBtn('ctrl-frag', () => throwGrenade('frag'));
  bindInstantHudBtn('ctrl-flash', () => throwGrenade('flash'));
  bindInstantHudBtn('slot-1', () => switchWeapon(0));
  bindInstantHudBtn('slot-2', () => switchWeapon(3));
  bindInstantHudBtn('slot-3', () => switchWeapon(4));
  bindInstantHudBtn('btn-sb', () => toggleScoreboard(true));
  bindInstantHudBtn('btn-pause', () => openSettings());

  // Unified Window Pointer Move / Up / Cancel (No fragile setPointerCapture)
  window.addEventListener('pointermove', (e) => {
    if (gameState.editingHud) {
      if (dragEl && selectedCtrlKey && e.pointerId === dragPointerId) moveDrag(e.clientX, e.clientY);
      return;
    }
    if (!gameState.running || gameState.paused) return;

    if (joyState.active && e.pointerId === joyState.pointerId) {
      updateJoy(e.clientX, e.clientY);
      return;
    }
    if (fireState.active && e.pointerId === fireState.pointerId && e.pointerType !== 'mouse') {
      const mul = (player.isZoomed ? 0.0022 : 0.0052) * userSettings.sens;
      player.yaw -= (e.clientX - fireState.lx) * mul;
      player.pitch = clamp(player.pitch - (e.clientY - fireState.ly) * mul, -1.45, 1.45);
      fireState.lx = e.clientX;
      fireState.ly = e.clientY;
      return;
    }
    if (lookState.active && e.pointerId === lookState.pointerId) {
      const mul = (player.isZoomed ? 0.0022 : 0.0052) * userSettings.sens;
      player.yaw -= (e.clientX - lookState.lx) * mul;
      player.pitch = clamp(player.pitch - (e.clientY - lookState.ly) * mul, -1.45, 1.45);
      lookState.lx = e.clientX;
      lookState.ly = e.clientY;
    }
  });

  function handlePointerEnd(e) {
    if (dragEl && e.pointerId === dragPointerId) { dragEl = null; dragPointerId = null; }
    if (e.pointerType === 'mouse' && e.button === 0) player.isFiring = false;

    if (joyState.active && e.pointerId === joyState.pointerId) {
      joyState.active = false;
      joyState.pointerId = null;
      joyState.dx = 0;
      joyState.dy = 0;
      joyKnob.style.transform = 'translate(-50%,-50%)';
    }
    if (fireState.active && e.pointerId === fireState.pointerId) {
      fireState.active = false;
      fireState.pointerId = null;
      player.isFiring = false;
      fireEl.classList.remove('is-pressed');
    }
    if (lookState.active && e.pointerId === lookState.pointerId) {
      lookState.active = false;
      lookState.pointerId = null;
    }
    if (uiPointerMap.has(e.pointerId)) {
      const el = uiPointerMap.get(e.pointerId);
      if (el) el.classList.remove('is-pressed');
      uiPointerMap.delete(e.pointerId);
    }
  }
  window.addEventListener('pointerup', handlePointerEnd);
  window.addEventListener('pointercancel', handlePointerEnd);

  // ===== HUD BUTTON CUSTOMIZER =====
  let selectedCtrlKey = null;
  let hudBackup = null;
  const ctrlNames = { joy: '이동 조이스틱', fire: '사격 버튼', zoom: '줌/강공격', reload: '재장전/칼보기', jump: '점프', crouch: '앉기', frag: '수류탄', flash: '섬광탄', slots: '무기 슬롯' };

  function applyHudLayout() {
    $('touch-controls').style.display = (userSettings.showTouch || gameState.editingHud) ? 'block' : 'none';
    $('minimap-wrap').style.display = userSettings.showMinimap ? 'block' : 'none';
    document.querySelectorAll('.hud-ctrl').forEach(el => {
      const k = el.dataset.ctrl;
      const cfg = userSettings.hud[k] || defaultHudLayout[k];
      el.style.left = (cfg.x * window.innerWidth) + 'px';
      el.style.top = (cfg.y * window.innerHeight) + 'px';
      el.style.transform = `translate(-50%, -50%) scale(${(cfg.scale * userSettings.globalScale).toFixed(2)})`;
      el.style.opacity = cfg.alpha;
    });
  }

  function openHudEditor() {
    resetAllPointers();
    hudBackup = JSON.parse(JSON.stringify(userSettings.hud));
    gameState.editingHud = true;
    $('settings-modal').classList.remove('open');
    $('lobby-modal').classList.remove('open');
    $('hud').classList.add('active');
    $('hud-editor-bar').classList.add('open');
    applyHudLayout();
  }
  function closeHudEditor(save) {
    resetAllPointers();
    if (!save && hudBackup) userSettings.hud = hudBackup;
    if (save) { saveSettings(); showToast('버튼 배치가 저장되었습니다!'); }
    gameState.editingHud = false;
    selectedCtrlKey = null;
    dragEl = null; dragPointerId = null;
    document.querySelectorAll('.hud-ctrl').forEach(el => el.classList.remove('edit-selected'));
    $('hud-editor-bar').classList.remove('open');
    applyHudLayout();
    if (!gameState.running) { $('hud').classList.remove('active'); $('lobby-modal').classList.add('open'); }
    else { $('settings-modal').classList.add('open'); }
  }

  let dragEl = null, dragPointerId = null;
  document.querySelectorAll('.hud-ctrl').forEach(el => {
    el.addEventListener('pointerdown', (ev) => {
      if (!gameState.editingHud) return;
      ev.preventDefault(); ev.stopPropagation();
      selectedCtrlKey = el.dataset.ctrl;
      dragEl = el;
      dragPointerId = ev.pointerId;
      document.querySelectorAll('.hud-ctrl').forEach(c => c.classList.remove('edit-selected'));
      el.classList.add('edit-selected');
      const cfg = userSettings.hud[selectedCtrlKey];
      $('ed-selected-name').textContent = ctrlNames[selectedCtrlKey] || selectedCtrlKey;
      $('ed-scale').value = cfg.scale; $('ed-scale-val').textContent = cfg.scale.toFixed(2) + 'x';
      $('ed-alpha').value = cfg.alpha; $('ed-alpha-val').textContent = Math.round(cfg.alpha * 100) + '%';
    });
  });
  const moveDrag = (cx, cy) => {
    if (!gameState.editingHud || !dragEl || !selectedCtrlKey) return;
    userSettings.hud[selectedCtrlKey].x = clamp(cx / window.innerWidth, 0.05, 0.95);
    userSettings.hud[selectedCtrlKey].y = clamp(cy / window.innerHeight, 0.14, 0.95);
    applyHudLayout();
  };

  $('ed-scale').addEventListener('input', (e) => {
    if (!selectedCtrlKey) return;
    const v = parseFloat(e.target.value);
    userSettings.hud[selectedCtrlKey].scale = v;
    $('ed-scale-val').textContent = v.toFixed(2) + 'x';
    applyHudLayout();
  });
  $('ed-alpha').addEventListener('input', (e) => {
    if (!selectedCtrlKey) return;
    const v = parseFloat(e.target.value);
    userSettings.hud[selectedCtrlKey].alpha = v;
    $('ed-alpha-val').textContent = Math.round(v * 100) + '%';
    applyHudLayout();
  });
  $('ed-reset').addEventListener('click', () => { userSettings.hud = JSON.parse(JSON.stringify(defaultHudLayout)); applyHudLayout(); });
  $('ed-cancel').addEventListener('click', () => closeHudEditor(false));
  $('ed-save').addEventListener('click', () => closeHudEditor(true));

  // ===== LOBBY & MODAL EVENT BINDINGS =====
  $('btn-rand-nick').addEventListener('click', () => { $('nick-input').value = randomNick(); });
  document.querySelectorAll('#map-grid .pick-card').forEach(c => {
    c.addEventListener('click', () => {
      document.querySelectorAll('#map-grid .pick-card').forEach(x => x.classList.remove('selected'));
      c.classList.add('selected');
      gameState.mapId = c.dataset.map;
    });
  });
  document.querySelectorAll('#weapon-grid .pick-card').forEach(c => {
    c.addEventListener('click', () => {
      document.querySelectorAll('#weapon-grid .pick-card').forEach(x => x.classList.remove('selected'));
      c.classList.add('selected');
      player.primaryId = Number(c.dataset.weapon);
    });
  });
  document.querySelectorAll('#throw-grid .seg-btn').forEach(c => {
    c.addEventListener('click', () => {
      document.querySelectorAll('#throw-grid .seg-btn').forEach(x => x.classList.remove('selected'));
      c.classList.add('selected');
    });
  });
  document.querySelectorAll('#diff-grid .seg-btn').forEach(c => {
    c.addEventListener('click', () => {
      document.querySelectorAll('#diff-grid .seg-btn').forEach(x => x.classList.remove('selected'));
      c.classList.add('selected');
      gameState.diff = c.dataset.diff;
    });
  });
  document.querySelectorAll('#respawn-weapon-grid .pick-card').forEach(c => {
    c.addEventListener('click', () => {
      document.querySelectorAll('#respawn-weapon-grid .pick-card').forEach(x => x.classList.remove('selected'));
      c.classList.add('selected');
      player.respawnPick = Number(c.dataset.rw);
    });
  });

  $('btn-start-game').addEventListener('click', startMatch);
  $('btn-rematch').addEventListener('click', startMatch);
  $('btn-result-lobby').addEventListener('click', () => { $('result-modal').classList.remove('open'); $('hud').classList.remove('active'); $('lobby-modal').classList.add('open'); });
  $('btn-respawn-now').addEventListener('click', () => { player.primaryId = player.respawnPick; respawnPlayer(); });

  function openSettings() {
    resetAllPointers();
    gameState.paused = true;
    if (document.pointerLockElement) document.exitPointerLock();
    $('set-sens').value = userSettings.sens; $('set-sens-val').textContent = userSettings.sens.toFixed(1);
    $('set-gscale').value = userSettings.globalScale; $('set-gscale-val').textContent = userSettings.globalScale.toFixed(2) + 'x';
    $('set-show-touch').checked = userSettings.showTouch;
    $('set-minimap').checked = userSettings.showMinimap;
    $('settings-modal').classList.add('open');
  }
  $('btn-lobby-settings').addEventListener('click', openSettings);
  $('btn-lobby-hud').addEventListener('click', openHudEditor);
  $('btn-close-settings').addEventListener('click', () => { $('settings-modal').classList.remove('open'); gameState.paused = false; });
  $('btn-resume-game').addEventListener('click', () => { $('settings-modal').classList.remove('open'); gameState.paused = false; });
  $('btn-to-lobby').addEventListener('click', () => { gameState.running = false; gameState.paused = false; $('settings-modal').classList.remove('open'); $('hud').classList.remove('active'); $('lobby-modal').classList.add('open'); });
  $('btn-open-hud-ed').addEventListener('click', openHudEditor);
  $('set-sens').addEventListener('input', (e) => { userSettings.sens = parseFloat(e.target.value); $('set-sens-val').textContent = userSettings.sens.toFixed(1); saveSettings(); });
  $('set-gscale').addEventListener('input', (e) => { userSettings.globalScale = parseFloat(e.target.value); $('set-gscale-val').textContent = userSettings.globalScale.toFixed(2) + 'x'; saveSettings(); applyHudLayout(); });
  $('set-show-touch').addEventListener('change', (e) => { userSettings.showTouch = e.target.checked; saveSettings(); applyHudLayout(); });
  $('set-minimap').addEventListener('change', (e) => { userSettings.showMinimap = e.target.checked; saveSettings(); applyHudLayout(); });

  function toggleScoreboard(show) {
    const m = $('scoreboard-modal');
    if (show) {
      const rows = [
        { name: player.name + ' (나)', team: 'RED', k: player.kills, d: player.deaths, hs: player.hs },
        ...bots.map(b => ({ name: b.name, team: b.team.toUpperCase(), k: b.kills, d: b.deaths, hs: b.hs }))
      ].sort((a, b) => b.k - a.k);
      $('sb-content').innerHTML = `<table class="sb-table"><thead><tr><th>팀</th><th>닉네임</th><th>킬</th><th>데스</th><th>HS</th></tr></thead><tbody>` +
        rows.map(r => `<tr><td style="color:${r.team==='RED'?'#f87171':'#60a5fa'};font-weight:800;">${r.team}</td><td>${r.name}</td><td>${r.k}</td><td>${r.d}</td><td>${r.hs}</td></tr>`).join('') +
        `</tbody></table>`;
      m.classList.add('open');
    } else {
      m.classList.remove('open');
    }
  }
  $('btn-close-sb').addEventListener('click', () => toggleScoreboard(false));

  // ===== MINIMAP & FLOATING 2D PROJECTION =====
  const mmCtx = $('minimap').getContext('2d');
  const tmpVec = new THREE.Vector3();
  const _camFwd = new THREE.Vector3();
  const _losDir = new THREE.Vector3();
  const _headPt = new THREE.Vector3();
  const _chestPt = new THREE.Vector3();

  function projectToScreen(v) {
    tmpVec.copy(v).project(camera);
    return {
      x: (tmpVec.x * 0.5 + 0.5) * window.innerWidth,
      y: (-tmpVec.y * 0.5 + 0.5) * window.innerHeight,
      ndcZ: tmpVec.z,
      behind: tmpVec.z < -1 || tmpVec.z > 1
    };
  }

  function isTargetOnScreen(pos, maxDist) {
    if (player.flashBlind > 0 && clamp(player.flashBlind / 2.2, 0, 0.96) > 0.55) return null;
    const dist = pos.distanceTo(camera.position);
    if (dist > maxDist) return null;
    camera.getWorldDirection(_camFwd);
    _losDir.subVectors(pos, camera.position);
    if (_camFwd.dot(_losDir) <= 0) return null;
    const p2 = projectToScreen(pos);
    if (p2.behind || p2.x < 0 || p2.x > window.innerWidth || p2.y < 0 || p2.y > window.innerHeight) return null;
    if (player.isZoomed && player.weaponId === 1) {
      const cx = window.innerWidth * 0.5;
      const cy = window.innerHeight * 0.5;
      const scopeR = Math.min(window.innerWidth, window.innerHeight) * 0.34;
      if (Math.hypot(p2.x - cx, p2.y - cy) > scopeR) return null;
    }
    return p2;
  }

  function drawMinimap() {
    if (!userSettings.showMinimap) return;
    const w = 114, h = 114;
    mmCtx.fillStyle = '#090e17'; mmCtx.fillRect(0, 0, w, h);
    const sx = w / gameState.mapW, sz = h / gameState.mapL;
    mmCtx.fillStyle = 'rgba(148,163,184,0.36)';
    for (const c of mapSys.colliders) {
      const rx = (c.minX + gameState.mapW / 2) * sx;
      const rz = (c.minZ + gameState.mapL / 2) * sz;
      mmCtx.fillRect(rx, rz, (c.maxX - c.minX) * sx, (c.maxZ - c.minZ) * sz);
    }
    mmCtx.fillStyle = '#facc15';
    for (const p of pickups) {
      const px = (p.pos.x + gameState.mapW / 2) * sx, pz = (p.pos.z + gameState.mapL / 2) * sz;
      mmCtx.fillRect(px - 2, pz - 2, 4, 4);
    }
    for (const b of bots) {
      if (!b.alive) continue;
      if (b.team === 'blue' && b.pos.distanceTo(player.pos) > 36 && gameState.elapsed - b.lastHitTime > 2.5) continue;
      mmCtx.fillStyle = b.team === 'red' ? '#4ade80' : '#ef4444';
      mmCtx.beginPath();
      mmCtx.arc((b.pos.x + gameState.mapW / 2) * sx, (b.pos.z + gameState.mapL / 2) * sz, 2.5, 0, Math.PI * 2);
      mmCtx.fill();
    }
    const px = (player.pos.x + gameState.mapW / 2) * sx, pz = (player.pos.z + gameState.mapL / 2) * sz;
    mmCtx.fillStyle = '#fff';
    mmCtx.beginPath(); mmCtx.arc(px, pz, 3.2, 0, Math.PI * 2); mmCtx.fill();
  }

  // ===== MAIN UPDATE LOOP =====
  let lastTime = performance.now();

  function update(dt) {
    if (!gameState.running || gameState.paused || gameState.editingHud) return;
    gameState.elapsed += dt;
    gameState.timeLeft = Math.max(0, gameState.timeLeft - dt);
    const mins = String(Math.floor(gameState.timeLeft / 60)).padStart(2, '0');
    const secs = String(Math.floor(gameState.timeLeft % 60)).padStart(2, '0');
    $('match-timer').textContent = `${mins}:${secs}`;
    if (gameState.timeLeft <= 0) { checkMatchEnd(); return; }

    // Respawn Modal Countdown
    if (!player.alive) {
      player.respawnTimer -= dt;
      const btn = $('btn-respawn-now');
      const unlockAt = isKnifeMap() ? 1.5 : 4.0;
      if (player.respawnTimer <= unlockAt) {
        btn.disabled = false;
        btn.textContent = `지금 부활 (자동 ${Math.max(0, Math.ceil(player.respawnTimer))}초)`;
      } else {
        btn.disabled = true;
        btn.textContent = `부활 대기 (${Math.ceil(player.respawnTimer - unlockAt)}초)`;
      }
      if (player.respawnTimer <= 0) { player.primaryId = player.respawnPick; respawnPlayer(); }
    }

    let moveLen = 0;
    if (player.alive) {
      if (player.spawnProtect > 0) player.spawnProtect -= dt;
      if (player.fireCd > 0) player.fireCd -= dt;
      if (player.flashBlind > 0) {
        player.flashBlind = Math.max(0, player.flashBlind - dt);
        $('flash-overlay').style.opacity = clamp(player.flashBlind / 2.2, 0, 0.96);
      } else { $('flash-overlay').style.opacity = '0'; }

      if (player.hp < player.maxHp && gameState.elapsed - player.lastCombatTime > 5.0) {
        player.hp = Math.min(player.maxHp, player.hp + 12 * dt);
        updatePlayerHpUi();
      }

      if (player.hitDirTimer > 0) {
        player.hitDirTimer -= dt;
        $('dmg-dir-wrap').style.opacity = clamp(player.hitDirTimer * 1.4, 0, 1);
        $('dmg-dir-wrap').style.transform = `translate(-50%, -50%) rotate(${player.lastHitDir}rad)`;
      } else { $('dmg-dir-wrap').style.opacity = '0'; }

      if (player.reloading) {
        const w = WEAPONS[player.weaponId];
        player.reloadTimer -= dt;
        $('reload-bar-fill').style.width = clamp((1 - player.reloadTimer / w.reload) * 100, 0, 100) + '%';
        if (player.reloadTimer <= 0) {
          const need = w.mag - player.ammo[w.id];
          const take = Math.min(need, player.reserve[w.id]);
          player.ammo[w.id] += take; player.reserve[w.id] -= take;
          player.reloading = false;
          $('reload-bar-wrap').style.display = 'none';
          updateAmmoUi();
        }
      }

      if (player.throwAnim > 0) {
        player.throwAnim -= dt;
        if (!player.throwReleased && player.throwAnim <= 0.24) {
          player.throwReleased = true;
          const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
          const m = createGrenadeMesh(player.throwKind || 'frag');
          m.scale.setScalar(2.05);
          m.position.copy(camera.position).addScaledVector(fwd, 0.72);
          fxGroup.add(m);
          grenades.push({ mesh: m, vel: fwd.multiplyScalar(18).add(new THREE.Vector3(0, 4.5, 0)), kind: player.throwKind || 'frag', fuse: 2.1, owner: player });
          const fm = weaponModels[5].getObjectByName('fragModel');
          const flm = weaponModels[5].getObjectByName('flashModel');
          if (fm) fm.visible = false;
          if (flm) flm.visible = false;
        }
        if (player.throwAnim <= 0) {
          player.throwAnim = 0;
          showOnlyWeaponModel(player.weaponId);
        }
      }

      let mx = (keys['KeyD'] ? 1 : 0) - (keys['KeyA'] ? 1 : 0) + joyState.dx;
      let mz = (keys['KeyS'] ? 1 : 0) - (keys['KeyW'] ? 1 : 0) + joyState.dy;
      moveLen = Math.hypot(mx, mz);
      if (moveLen > 1) { mx /= moveLen; mz /= moveLen; }
      const baseSpeed = 8.2 * (player.weaponId === 4 ? 1.18 : 1.0) * (player.crouching ? 0.58 : 1.0) * (player.isZoomed ? 0.65 : 1.0);
      const sin = Math.sin(player.yaw), cos = Math.cos(player.yaw);
      player.pos.x += (mx * cos + mz * sin) * baseSpeed * dt;
      player.pos.z += (-mx * sin + mz * cos) * baseSpeed * dt;

      if (player.jumpBufferTimer > 0) player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - dt);
      if ((keys['Space'] || player.jumpBufferTimer > 0) && player.onGround) {
        player.vel.y = 7.4;
        player.onGround = false;
        player.jumpBufferTimer = 0;
      }
      player.vel.y -= 20 * dt;
      player.pos.y += player.vel.y * dt;

      const eyeH = player.crouching ? 1.18 : 1.75;
      const gy = getGroundHeight(player.pos.x, player.pos.z, player.pos.y - eyeH);
      if (player.pos.y - eyeH <= gy) {
        player.pos.y = gy + eyeH;
        player.vel.y = 0;
        player.onGround = true;
      }
      resolveCollisions(player.pos, 0.55, eyeH);

      if (player.isFiring && WEAPONS[player.weaponId].type === 'auto') firePlayerWeapon();
      player.recoilPitch = Math.max(0, player.recoilPitch - 0.14 * dt);

      if (player.fovPunch > 0) {
        player.fovPunch = Math.max(0, player.fovPunch - dt * 18);
        if (!player.isZoomed) { camera.fov = 72 + player.fovPunch; camera.updateProjectionMatrix(); }
      }

      // STRICT HORIZON LOCK: camera.rotation.z = 0 EVERY FRAME
      camera.position.copy(player.pos);
      camera.rotation.set(clamp(player.pitch + player.recoilPitch, -1.45, 1.45), player.yaw, 0, 'YXZ');

      const bobX = (moveLen > 0.1 && player.onGround) ? Math.cos(gameState.elapsed * 5.5) * 0.012 : 0;
      const bobY = (moveLen > 0.1 && player.onGround) ? Math.sin(gameState.elapsed * 11) * 0.014 : Math.sin(gameState.elapsed * 2.2) * 0.004;

      if (player.weaponId === 4 && knifeRigParts && player.throwAnim <= 0) {
        weaponRig.position.set(0, 0, 0); weaponRig.rotation.set(0, 0, 0);
        if (player.knifeComboWindow > 0) player.knifeComboWindow = Math.max(0, player.knifeComboWindow - dt);
        let pose = KNIFE_IDLE;
        Object.values(knifeTrails).forEach(tr => {
          if (tr.material.opacity > 0) {
            tr.material.opacity = Math.max(0, tr.material.opacity - dt * 7.5);
            if (tr.material.opacity <= 0.01) tr.visible = false;
          }
        });
        if (player.knifeAnim) {
          const ka = player.knifeAnim;
          if (ka.hitstop > 0) ka.hitstop -= dt;
          else ka.t += dt / ka.dur;
          const tNorm = Math.min(1, ka.t);
          pose = evalKeyframes(tNorm, KNIFE_ANIMS[ka.type] || [KNIFE_IDLE]);
          if (!ka.hitDone && tNorm >= ka.hitAt) {
            ka.hitDone = true;
            resolveMeleeHit(ka.isHeavy);
            const tr = knifeTrails[ka.type];
            if (tr) { tr.visible = true; tr.material.opacity = 0.88; }
            if (ka.isHeavy) { player.fovPunch = 3.5; player.recoilPitch -= 0.03; }
          }
          if (ka.t >= 1) player.knifeAnim = null;
        }
        const { rightArmPivot, knifePivot, leftArmPivot } = knifeRigParts;
        rightArmPivot.position.set(pose.x + bobX, pose.y + bobY, pose.z);
        rightArmPivot.rotation.set(pose.rx, pose.ry, pose.rz);
        knifePivot.rotation.set(pose.krx || 0, pose.kry || 0, pose.krz || 0);
        leftArmPivot.position.set(pose.lx - bobX * 0.6, pose.ly + bobY * 0.8, pose.lz);
        leftArmPivot.rotation.set(pose.lrx, pose.lry, pose.lrz);
      } else if (player.throwAnim > 0) {
        // 2-Stage Detailed Pin-Pull & Throw Animation for M67 & M84
        const pNorm = clamp(1 - player.throwAnim / 0.68, 0, 1);
        const th = weaponModels[5].getObjectByName('thrHold');
        const ph = weaponModels[5].getObjectByName('pinHand');
        const activeModel = weaponModels[5].getObjectByName(player.throwKind === 'flash' ? 'flashModel' : 'fragModel');
        const gPin = activeModel ? activeModel.getObjectByName('gPin') : null;
        weaponRig.position.set(0.14 + bobX * 0.5, -0.13 + bobY * 0.5, -0.34);
        weaponRig.rotation.set(0, 0, 0);
        if (pNorm < 0.50) {
          // Stage 1: Hold M67/M84 up clearly & pull pin ring with left hand
          const u = pNorm / 0.50;
          const pull = Math.sin(u * Math.PI * 0.5);
          if (th) { th.position.set(0, 0.02 * pull, 0); th.rotation.set(0.12 * pull, -0.25 * pull, 0.08 * pull); }
          if (ph) ph.position.set(-0.045 - 0.13 * pull, 0.048 + 0.02 * pull, 0.015);
          if (gPin) {
            const bx = player.throwKind === 'flash' ? -0.014 : -0.008;
            const by = player.throwKind === 'flash' ? 0.078 : 0.056;
            const bz = player.throwKind === 'flash' ? 0.006 : -0.012;
            gPin.position.set(bx - 0.12 * pull, by + 0.015 * pull, bz);
          }
        } else {
          // Stage 2: Wind back & whip forward to throw
          const u = (pNorm - 0.50) / 0.50;
          const whip = u < 0.32 ? -u / 0.32 : (u - 0.32) / 0.68;
          if (th) {
            th.position.set(0.02 * whip, 0.04 - 0.06 * Math.max(0, whip), -0.18 * whip);
            th.rotation.set(-0.75 * whip, -0.25, 0.15);
          }
          if (ph) ph.position.set(-0.22, -0.08, 0.04);
        }
      } else {
        // Precise Iron-Sight ADS Alignment & Hip-Fire Pose
        let rigX = 0.22, rigY = -0.20, rigZ = -0.43;
        if (player.isZoomed) {
          if (player.weaponId === 0) { rigX = 0; rigY = -0.072; rigZ = -0.34; }
          else if (player.weaponId === 3) { rigX = 0; rigY = -0.043; rigZ = -0.32; }
          else { rigX = 0; rigY = -0.11; rigZ = -0.40; }
        } else if (player.weaponId === 3) {
          rigX = 0.19; rigY = -0.18; rigZ = -0.38;
        }
        let rotX = 0, rotZ = 0;
        if (player.reloading) {
          const w = WEAPONS[player.weaponId];
          const prog = clamp(1 - player.reloadTimer / w.reload, 0, 1);
          const tilt = Math.sin(prog * Math.PI);
          rotZ = 0.30 * tilt;
          rotX = 0.15 * tilt;
          rigY -= 0.04 * tilt;
          if (player.weaponId === 0) {
            const m4Mag = weaponModels[0].getObjectByName('mag');
            if (m4Mag) m4Mag.position.y = -0.055 - Math.sin(prog * Math.PI) * 0.14;
          }
        } else {
          const m4Mag = weaponModels[0].getObjectByName('mag');
          if (m4Mag) m4Mag.position.y = -0.055;
        }
        weaponRig.position.set(rigX + bobX, rigY + bobY, rigZ + player.recoilPitch * (player.isZoomed ? 0.7 : 1.35));
        weaponRig.rotation.set(rotX + player.recoilPitch * 0.65, 0, rotZ);

        if (player.pumpAnim > 0) {
          player.pumpAnim = Math.max(0, player.pumpAnim - dt * 2.8);
          const p = weaponModels[2].getObjectByName('pump');
          if (p) p.position.z = -0.34 + Math.sin(player.pumpAnim * Math.PI) * 0.11;
        }
        if (player.boltAnim > 0) {
          player.boltAnim = Math.max(0, player.boltAnim - dt * 1.6);
          const b = weaponModels[1].getObjectByName('bolt');
          if (b) { b.position.z = 0.06 + Math.sin(player.boltAnim * Math.PI) * 0.07; }
        }
        if (player.slideAnim > 0) {
          player.slideAnim = Math.max(0, player.slideAnim - dt * 9);
          const s = weaponModels[3].getObjectByName('slide');
          const h = weaponModels[3].getObjectByName('hammer');
          const kick = Math.sin(player.slideAnim * Math.PI);
          if (s) s.position.z = kick * 0.048;
          if (h) h.rotation.x = -kick * 0.85;
        } else {
          const s = weaponModels[3].getObjectByName('slide');
          const h = weaponModels[3].getObjectByName('hammer');
          if (s) s.position.z = 0;
          if (h) h.rotation.x = 0;
        }
      }
    }

    // Update Bots & Tactical AI
    const dCfg = DIFF_CFG[gameState.diff] || DIFF_CFG.hard;
    let allyHtml = '';
    for (const b of bots) {
      if (!b.alive) {
        b.respawnTimer -= dt;
        if (b.respawnTimer <= 0) respawnBot(b);
        continue;
      }
      if (b.team === 'red') {
        allyHtml += `<div class="ally-row"><span>${b.name}</span><div class="ally-bar"><div style="width:${clamp(b.hp,0,100)}%"></div></div></div>`;
      }
      if (b.blindTimer > 0) {
        b.blindTimer -= dt;
        b.yaw += dt * 3;
        b.mesh.rotation.y = b.yaw;
        continue;
      }

      let target = null, bestD = 999;
      if (b.team === 'blue' && player.alive) {
        const d = b.pos.distanceTo(player.pos);
        if (d < 55) { target = { pos: player.pos, isPlayer: true }; bestD = d; }
      }
      for (const ob of bots) {
        if (!ob.alive || ob.team === b.team) continue;
        const d = b.pos.distanceTo(ob.pos);
        if (d < bestD && d < 52) { bestD = d; target = { pos: ob.pos, bot: ob }; }
      }

      const speed = dCfg.speed * (b.ace ? 1.12 : 1.0);
      b.strafeT -= dt;
      if (b.strafeT <= 0) { b.strafeDir *= -1; b.strafeT = 0.8 + Math.random() * 1.4; }

      if (target) {
        const dx = target.pos.x - b.pos.x, dz = target.pos.z - b.pos.z;
        b.yaw = Math.atan2(dx, dz);
        const wantDist = b.weaponId === 4 ? 1.8 : (b.weaponId === 2 ? 10 : (b.weaponId === 1 ? 38 : 18));
        const dirX = dx / (bestD || 1), dirZ = dz / (bestD || 1);
        const moveSign = b.hp < 35 ? -0.8 : (bestD > wantDist ? 1 : (bestD < wantDist * 0.55 ? -0.6 : 0));
        b.pos.x += (dirX * moveSign - dirZ * b.strafeDir * 0.65) * speed * dt;
        b.pos.z += (dirZ * moveSign + dirX * b.strafeDir * 0.65) * speed * dt;

        b.fireCd -= dt;
        if (b.fireCd <= 0) {
          const w = WEAPONS[b.weaponId];
          b.fireCd = (w.cd || 0.4) + dCfg.react * (b.ace ? 0.6 : 1.0) * Math.random();
          if (b.weaponId === 4) {
            if (bestD < 3.2) {
              if (target.isPlayer) damagePlayer(36, b.pos, b.name, 'M9 총검');
              else damageBot(target.bot, 42, false, b, '');
            }
          } else {
            const from = new THREE.Vector3(b.pos.x, b.pos.y - 0.2, b.pos.z);
            const to = new THREE.Vector3(target.pos.x, target.pos.y - 0.3, target.pos.z);
            if (hasLineOfSight(from, to)) {
              b.ammoLeft = Math.max(0, b.ammoLeft - 1);
              if (b.ammoLeft === 0) b.ammoLeft = w.mag;
              const hitChance = clamp(0.68 - dCfg.acc * 2.4 - bestD * 0.005 + (b.ace ? 0.14 : 0), 0.12, 0.85);
              if (Math.random() < hitChance) {
                const dmg = w.dmg * (b.weaponId === 2 ? 2.2 : 0.72);
                if (target.isPlayer) damagePlayer(dmg, b.pos, b.name, w.name);
                else damageBot(target.bot, dmg, Math.random() < 0.15, b, '');
              }
            }
          }
        }
        b.nadeCd -= dt;
        if (b.nadeCd <= 0 && !isKnifeMap() && dCfg.throwChance > 0 && bestD > 10 && bestD < 28 && Math.random() < dCfg.throwChance) {
          b.nadeCd = 12 + Math.random() * 8;
          const m = createGrenadeMesh('frag');
          m.scale.setScalar(2.1);
          m.position.set(b.pos.x, b.pos.y, b.pos.z); fxGroup.add(m);
          const v = target.pos.clone().sub(b.pos).normalize().multiplyScalar(15); v.y = 5.5;
          grenades.push({ mesh: m, vel: v, kind: 'frag', fuse: 2.2, owner: b });
        }
      } else if (mapSys.waypoints.length) {
        const wp = mapSys.waypoints[b.wpIdx % mapSys.waypoints.length];
        const dx = wp.x - b.pos.x, dz = wp.z - b.pos.z;
        const d = Math.hypot(dx, dz);
        if (d < 2.2) b.wpIdx = Math.floor(Math.random() * mapSys.waypoints.length);
        else {
          b.yaw = Math.atan2(dx, dz);
          b.pos.x += (dx / d) * speed * dt;
          b.pos.z += (dz / d) * speed * dt;
        }
      }

      if (b.pos.distanceTo(b.lastPos) < 0.05 * dt) {
        b.stuckTimer += dt;
        if (b.stuckTimer > 1.2) { b.wpIdx = Math.floor(Math.random() * Math.max(1, mapSys.waypoints.length)); b.stuckTimer = 0; }
      } else b.stuckTimer = 0;
      b.lastPos.copy(b.pos);

      const gy = getGroundHeight(b.pos.x, b.pos.z, b.pos.y - 1.75);
      b.pos.y = gy + 1.75;
      resolveCollisions(b.pos, 0.5, 1.75);
      b.mesh.position.set(b.pos.x, b.pos.y - 1.75, b.pos.z);
      b.mesh.rotation.y = b.yaw;
      const legL = b.mesh.getObjectByName('legL'), legR = b.mesh.getObjectByName('legR');
      if (legL && legR) {
        const swing = Math.sin(gameState.elapsed * 9 + b.id) * 0.45;
        legL.rotation.x = swing; legR.rotation.x = -swing;
      }

      // Slim Overhead Enemy HP Bar — STRICT line-of-sight occlusion check (NEVER shows through walls)
      if (b.hpTag) {
        _headPt.set(b.pos.x, b.pos.y + 0.15, b.pos.z);
        _chestPt.set(b.pos.x, b.pos.y - 0.35, b.pos.z);
        const tagPos = new THREE.Vector3(b.pos.x, b.pos.y + 0.38, b.pos.z);
        const p2 = isTargetOnScreen(tagPos, 110);
        if (p2 && (hasLineOfSight(camera.position, _headPt) || hasLineOfSight(camera.position, _chestPt))) {
          const pct = clamp(b.hp, 0, 100);
          b.hpTag.style.display = 'flex';
          b.hpTag.style.left = p2.x + 'px';
          b.hpTag.style.top = p2.y + 'px';
          b.hpTag.querySelector('.enemy-hp-fill').style.width = pct + '%';
          b.hpTag.querySelector('.enemy-hp-trail').style.width = pct + '%';
          b.hpTag.querySelector('.enemy-hp-num').textContent = Math.ceil(pct);
        } else {
          b.hpTag.style.display = 'none';
        }
      }
    }
    $('ally-list').innerHTML = allyHtml;

    // Update Particles, Shells, Grenades, Corpses, Pickups, Floating Damage
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i]; p.life -= dt; p.vel.y -= 12 * dt; p.mesh.position.addScaledVector(p.vel, dt);
      if (p.life <= 0) { fxGroup.remove(p.mesh); particles.splice(i, 1); }
    }
    for (let i = shells.length - 1; i >= 0; i--) {
      const s = shells[i]; s.life -= dt; s.vel.y -= 16 * dt; s.mesh.position.addScaledVector(s.vel, dt); s.mesh.rotation.x += 12 * dt;
      if (s.mesh.position.y < 0.04 && !s.bounced) { s.mesh.position.y = 0.04; s.vel.y *= -0.35; s.vel.x *= 0.5; s.vel.z *= 0.5; s.bounced = true; sfx.shell(); }
      if (s.life <= 0) { fxGroup.remove(s.mesh); shells.splice(i, 1); }
    }
    for (let i = grenades.length - 1; i >= 0; i--) {
      const g = grenades[i]; g.fuse -= dt; g.vel.y -= 18 * dt; g.mesh.position.addScaledVector(g.vel, dt);
      const spd = g.vel.length();
      if (spd > 0.4) { g.mesh.rotation.x += dt * Math.min(9, spd * 0.65); g.mesh.rotation.z += dt * Math.min(6, spd * 0.4); }
      if (g.mesh.position.y < 0.12) { g.mesh.position.y = 0.12; g.vel.y *= -0.45; g.vel.x *= 0.7; g.vel.z *= 0.7; }
      if (g.fuse <= 0) { explodeGrenade(g); grenades.splice(i, 1); }
    }
    for (let i = corpses.length - 1; i >= 0; i--) {
      const c = corpses[i]; c.life -= dt;
      if (c.fallT < 1) { c.fallT = Math.min(1, c.fallT + dt * 2.4); c.mesh.rotation.x = -c.fallT * (Math.PI / 2); }
      if (c.life <= 0) { fxGroup.remove(c.mesh); corpses.splice(i, 1); }
    }
    for (let i = pickups.length - 1; i >= 0; i--) {
      const pk = pickups[i]; pk.life -= dt;
      pk.mesh.rotation.y += dt * 1.8;
      if (pk.life <= 4.0) pk.mesh.visible = Math.floor(pk.life * 8) % 2 === 0;

      // Auto-pickup within 2.5m
      if (player.alive && player.pos.distanceTo(pk.pos) < 2.5) {
        if (pk.kind === 'medkit') {
          player.hp = Math.min(player.maxHp, player.hp + pk.amount);
          updatePlayerHpUi();
          showToast(`+${pk.amount} HP 회복!`);
        } else {
          const targetW = player.weaponId === 4 ? player.primaryId : player.weaponId;
          player.reserve[targetW] += pk.amount;
          updateAmmoUi();
          showToast(`탄창 획득 +${pk.amount}발`);
        }
        sfx.pickup();
        pickupGroup.remove(pk.mesh); pk.tag.remove(); pickups.splice(i, 1);
        continue;
      }

      const labelPos = new THREE.Vector3(pk.pos.x, pk.pos.y + 0.55, pk.pos.z);
      const p2 = isTargetOnScreen(labelPos, 24);
      if (p2 && hasLineOfSight(camera.position, labelPos)) {
        pk.tag.style.display = 'block'; pk.tag.style.left = p2.x + 'px'; pk.tag.style.top = p2.y + 'px';
        const cd = pk.life <= 4.0 ? ` (${Math.ceil(pk.life)}초)` : '';
        pk.tag.textContent = (pk.kind === 'medkit' ? `+${pk.amount} HP` : `탄창 +${pk.amount}`) + cd;
      } else {
        pk.tag.style.display = 'none';
      }
      if (pk.life <= 0) { pickupGroup.remove(pk.mesh); pk.tag.remove(); pickups.splice(i, 1); }
    }
    for (let i = dmgNumbers.length - 1; i >= 0; i--) {
      const d = dmgNumbers[i]; d.life -= dt; d.pos.y += d.vy * dt;
      const p2 = projectToScreen(d.pos);
      if (!p2.behind) { d.el.style.left = p2.x + 'px'; d.el.style.top = p2.y + 'px'; d.el.style.opacity = clamp(d.life * 2, 0, 1); }
      if (d.life <= 0) { d.el.remove(); dmgNumbers.splice(i, 1); }
    }

    drawMinimap();
  }

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    renderer.clear();
    renderer.render(scene, camera);
    if (gameState.running && player.alive && (!player.isZoomed || player.weaponId !== 1)) {
      renderer.clearDepth();
      renderer.render(weaponScene, weaponCamera);
    }
  }

  window.addEventListener('resize', () => {
    const w = window.innerWidth, h = window.innerHeight;
    camera.aspect = w / h; camera.updateProjectionMatrix();
    weaponCamera.aspect = w / h; weaponCamera.updateProjectionMatrix();
    renderer.setSize(w, h);
    applyHudLayout();
  });

  function bootGame() {
    applyHudLayout();
    lastTime = performance.now();
    requestAnimationFrame(animate);
  }
  if (document.readyState === 'complete') bootGame();
  else window.addEventListener('load', bootGame);
})();
