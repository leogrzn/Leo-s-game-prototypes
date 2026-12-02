'use strict';
// ===== Balance: copied from the Unity project's GameConfig (Assets/Config/GameConfig.asset + defaults) =====
const CFG = {
  startMoney: 250, startFood: 45, startMorale: 65, startMiners: 4, startSoldiers: 2,
  barricadeCost: 30, soldierCost: 100, towerCost: 220, minerCost: 80, foodOrderCost: 50, foodPerOrder: 40,
  goldPerTrip: 5, digTime: 3, goldValue: 2, digAtZero: 0.25, digAtFull: 2.2,
  truckFirst: 20, truckInterval: 30, truckSpeed: 7, truckHealth: 180, truckLoadTime: 4,
  foodPerUnitPerMin: 1, playerFoodPerMin: 0.5,
  moraleTarget: 55, moraleDrift: 0.25, moraleStarve: 2.5, moraleFriendlyDeath: -6, moraleExplosion: -1.5, moraleMineHit: -0.15,
  moraleTruckLost: -8, moraleFood: 12, moraleWave: 15, moraleRally: 8, nearMine: 22,
  fireAtZero: 0.6, fireAtFull: 1.4, spreadAtZero: 2, spreadAtFull: 0.5,
  playerHealth: 160, playerSpeed: 7, playerDamage: 26, playerFireInterval: 0.14, playerMag: 24, playerReload: 1.5, playerRange: 32, playerSpread: 1.5, playerRegen: 2,
  buildRange: 14, rallyRadius: 16, rallyDuration: 8, rallyMult: 1.7, rallyCooldown: 30,
  soldierSpeed: 4.5, soldierDetect: 26, soldierLeash: 16,
  mine: { cost: [450, 1000], health: [1200, 1800, 2600], dig: [1, 1.35, 1.8], maxMiners: [6, 9, 12] },
  // new gold mines the player builds anywhere: price grows with each one built
  smallMine: { base: 350, step: 150, cost: [300, 650], health: [700, 1000, 1400], dig: [1, 1.35, 1.8], maxMiners: [3, 4, 6] },
  medkitCost: 40, medkitHeal: 60, healRate: 0.25, repairRate: 0.15,
  // level III soldier carries a machine gun: lighter bullets, fired much faster
  soldier: { cost: [120, 250], health: [100, 150, 215], damage: [12, 17, 13], fire: [0.6, 0.5, 0.15], spread: [5, 3.5, 4], range: [20, 22, 25], weapon: ['Rifle', 'Assault rifle', 'Machine gun'] },
  tower: { cost: [200, 420], health: [320, 500, 760], damage: [18, 25, 34], range: [28, 33, 39], fire: [0.45, 0.4, 0.33], spread: 3 },
  miner: { cost: [60, 130], dig: [1, 1.4, 1.9], walk: [3.5, 4.3, 5.2], health: [60, 75, 95] },
  barricade: { cost: [40, 100], health: [260, 550, 950], width: [1, 1.25, 1.5] },
  totalWaves: 10, firstWave: 60, waveInterval: 60, spawnInterval: 0.7, hpGrowth: 0.04, bothSidesFrom: 3, roadFrom: 5,
  grenadeRadius: 4.5, grenadeFlight: 1.1, forestReveal: 11, forestRevealShot: 1.5, forestX: 14,
  enemies: {
    // raiders grow more slowly than in the Unity version (smaller 'per' and later 'first')
    rifleman:  { name: 'Rifleman',  hp: 60,  armor: 0,   speed: 3.6, dmg: 7,  interval: 1.1,  range: 16,  spread: 6, aggro: 18, reward: 8,  first: 1, base: 3, per: 0.8 },
    raider:    { name: 'Raider',    hp: 45,  armor: 0,   speed: 6.5, dmg: 12, interval: 0.8,  range: 1.8, spread: 0, aggro: 12, reward: 8,  first: 2, base: 1, per: 0.5 },
    ambusher:  { name: 'Ambusher',  hp: 55,  armor: 0,   speed: 4.6, dmg: 10, interval: 0.9,  range: 15,  spread: 5, aggro: 14, reward: 10, first: 3, base: 1, per: 0.3 },
    grenadier: { name: 'Grenadier', hp: 70,  armor: 0,   speed: 3.1, dmg: 45, interval: 3.5,  range: 17,  spread: 0, aggro: 20, reward: 12, first: 5, base: 1, per: 0.3 },
    heavy:     { name: 'Heavy',     hp: 380, armor: 0.4, speed: 2.2, dmg: 13, interval: 0.45, range: 14,  spread: 7, aggro: 16, reward: 30, first: 8, base: 1, per: 0.25 },
    drone:     { name: 'Drone',     hp: 50,  armor: 0,   speed: 6,   dmg: 28, interval: 4,    range: 1.6, spread: 0, aggro: 80, reward: 15, first: 4, base: 1, per: 0.3 },
  },
};
const ENEMY_ORDER = ['rifleman', 'raider', 'ambusher', 'grenadier', 'heavy', 'drone'];

// ===== Map points (Unity world coordinates: x = east, z = north) =====
const MAP = {
  half: 100, edge: 104,   // the map is 208 m across (it was 132 m in the Unity version)
  mineRect: { x0: -6, x1: 6, z0: 4, z1: 12 },
  mineCenter: { x: 0, z: 8 },
  entrance: { x: 0, z: 1.5 },
  goldPile: { x: 4.5, z: 1 },
  ores: [{ x: -17, z: 9 }, { x: 16, z: 11 }, { x: -2, z: 23 }],
  road: [{ x: 0, z: -106 }, { x: -6, z: -84 }, { x: 5, z: -62 }, { x: -5, z: -44 }, { x: 4, z: -28 }, { x: 0, z: -16 }, { x: 0, z: -5 }],
  desertSpawns: [{ x: -98, z: -60 }, { x: -98, z: -30 }, { x: -98, z: 0 }, { x: -98, z: 30 }, { x: -98, z: 60 }],
  forestSpawns: [{ x: 98, z: -60 }, { x: 98, z: -30 }, { x: 98, z: 0 }, { x: 98, z: 30 }, { x: 98, z: 60 }],
  roadSpawns: [{ x: -30, z: -98 }, { x: 30, z: -98 }],
  ambush: [{ x: -16, z: -74 }, { x: 15, z: -54 }, { x: -12, z: -36 }, { x: 12, z: -88 }],
  soldierStarts: [{ x: -9, z: -3 }, { x: 9, z: -3 }],
  playerStart: { x: 0, z: -4 },
};

// ===== Utils =====
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[(Math.random() * a.length) | 0];
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const fmtTime = s => { s = Math.max(0, Math.ceil(s)); return (s / 60 | 0) + ':' + String(s % 60).padStart(2, '0'); };
const roman = l => l === 1 ? 'I' : l === 2 ? 'II' : 'III';
function moraleLerp(a0, a50, a100, m) { m = clamp(m, 0, 100); return m < 50 ? lerp(a0, a50, m / 50) : lerp(a50, a100, (m - 50) / 50); }
// seeded random for the map so it is the same every run
let _seed = 1337;
const srnd = () => { _seed = (_seed * 16807) % 2147483647; return (_seed - 1) / 2147483646; };
const srange = (a, b) => a + srnd() * (b - a);

// ===== Settings (kept per viewer) =====
let PLAYER_NAME = '';
try { PLAYER_NAME = localStorage.getItem('htm-name') || ''; } catch (e) {}
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SETTINGS = { layout: 'qwerty', volume: 0.6, music: 0.45, shake: true, dmgNumbers: true, bars: 'damaged', ui: 1 };
try { Object.assign(SETTINGS, JSON.parse(localStorage.getItem('htm-settings') || '{}')); } catch (e) {}
function saveSettings() { try { localStorage.setItem('htm-settings', JSON.stringify(SETTINGS)); } catch (e) {} }
let layoutDetected = false;
try {
  if (!localStorage.getItem('htm-settings') && navigator.keyboard && navigator.keyboard.getLayoutMap) {
    navigator.keyboard.getLayoutMap().then(m => { if (m.get('KeyQ') === 'a') { SETTINGS.layout = 'azerty'; layoutDetected = true; if (window.UI) UI.refreshKeys(); } }).catch(() => {});
  }
} catch (e) {}

// Bindings use physical key positions (event.code), so they work on any layout; labels follow the chosen layout.
const BIND = {
  up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', reload: 'KeyR', build: 'KeyE',
  food: 'KeyF', miner: 'KeyG', order: 'KeyT', release: 'KeyX', upgrade: 'KeyV', mine: 'KeyH', next: 'Tab', pause: 'KeyP',
  b1: 'Digit1', b2: 'Digit2', b3: 'Digit3', b4: 'Digit4', medkit: 'KeyC',
};
const AZERTY_LABEL = { KeyW: 'Z', KeyA: 'Q', KeyQ: 'A', KeyZ: 'W', KeyM: ',', Semicolon: 'M' };
function keyLabel(action) {
  const code = BIND[action] || action;
  if (SETTINGS.layout === 'azerty' && AZERTY_LABEL[code]) return AZERTY_LABEL[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  return code;
}

// Touch device (phone / tablet): on-screen stick and buttons
const TOUCH = (window.matchMedia && matchMedia('(pointer: coarse)').matches) || ('ontouchstart' in window && navigator.maxTouchPoints > 0);

// ===== Three.js scene =====
const R = {};
function initRenderer() {
  const host = document.getElementById('game');
  R.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  R.renderer.setPixelRatio(Math.min(TOUCH ? 1.5 : 2, window.devicePixelRatio || 1));
  R.renderer.setSize(host.clientWidth, host.clientHeight);
  R.renderer.shadowMap.enabled = true;
  R.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  host.appendChild(R.renderer.domElement);
  R.scene = new THREE.Scene();
  const sky = new THREE.Color('#cbbf9f');
  R.scene.background = sky;
  R.scene.fog = new THREE.Fog(sky, 70, 150);
  R.camera = new THREE.PerspectiveCamera(38, host.clientWidth / host.clientHeight, 0.5, 260);
  const hemi = new THREE.HemisphereLight('#b8c6dd', '#5a4a38', 0.72);
  R.scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff1d8', 0.95);
  sun.castShadow = true;
  sun.shadow.mapSize.set(TOUCH ? 1024 : 2048, TOUCH ? 1024 : 2048);
  const sc = sun.shadow.camera; sc.left = -48; sc.right = 48; sc.top = 48; sc.bottom = -48; sc.near = 1; sc.far = 160;
  sun.shadow.bias = -0.0006;
  R.scene.add(sun); R.scene.add(sun.target);
  R.sun = sun;
  R.raycaster = new THREE.Raycaster();
  R.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  window.addEventListener('resize', () => {
    const w = host.clientWidth, h = host.clientHeight;
    R.renderer.setSize(w, h); R.camera.aspect = w / h; R.camera.updateProjectionMatrix();
  });
}
// Unity (x, y, z north) -> three (x, y, -z)
function toThree(x, y, z) { return new THREE.Vector3(x, y, -z); }
function place(obj, x, z, y = 0) { obj.position.set(x, y, -z); }
function faceYaw(obj, dx, dz) { obj.rotation.y = -Math.atan2(dx, dz); }

const MATS = {};
function mat(color) {
  if (!MATS[color]) MATS[color] = new THREE.MeshLambertMaterial({ color });
  return MATS[color];
}
const COL = {
  Sand: '#D9BE83', SandDark: '#C7A86C', Rock: '#9C8A74', RockDark: '#7A6A58', Dirt: '#8C7356', Forest: '#4a6a36', ForestDark: '#3E5A2E',
  Road: '#5B5149', RoadLine: '#8F8270', Trunk: '#5A3D24', Leaves: '#2F6B2A', LeavesDark: '#24521F', LeavesLight: '#3F8436',
  MineRock: '#6E6257', Wood: '#8A5A2E', WoodDark: '#5E3B1D', Gold: '#FFC928', Ore: '#5C4A3A', Black: '#1E1E22', Metal: '#5E646B',
  Concrete: '#8B8F93', ConcreteDark: '#6a6e72', Sandbag: '#B79E6E', Skin: '#F2C79B', Cactus: '#5F8F3A',
  PlayerBlue: '#2F6FE4', PlayerDark: '#1D3F8A', SoldierGreen: '#4E9A3E', SoldierDark: '#2F5E26', HelmetOlive: '#55603a', Khaki: '#a89466', OliveDark: '#3c4a28',
  SteelDark: '#3d434a', Visor: '#7fd0ff', Hazard: '#f2c01e', SteelRed: '#a8352c', RoofRed: '#b8312c', Lamp: '#fff2a0', Glass: '#9fd4e8',
  MinerShirt: '#F08A24', MinerJeans: '#2E4D7A', HardHat: '#FFE03A', HardHatOrange: '#ff8c1a', HardHatWhite: '#f2f2ee', Reflective: '#e8ff6a', Crate: '#A37444',
  Rifleman: '#C8332B', Raider: '#E2552A', Ambusher: '#7B3FA8', Grenadier: '#7D1F2C', Heavy: '#3B3B42', EnemyPants: '#3A2A22', Bandana: '#111111',
  TruckYellow: '#D9A21B', TruckWhite: '#E8E8E2', Tarp: '#3D7A5A', Grenade: '#202020',
};

// Merge many static boxes into one mesh per colour (keeps draw calls low).
const STATIC = {};
function staticBox(x, y, z, sx, sy, sz, color, rotY = 0, rotX = 0, rotZ = 0, shadow = true) {
  const key = color + (shadow ? '' : '_ns');
  (STATIC[key] = STATIC[key] || { color, shadow, items: [] }).items.push([x, y, z, sx, sy, sz, rotY, rotX, rotZ]);
}
function flushStatic(parent) {
  const base = new THREE.BoxGeometry(1, 1, 1);
  const bp = base.attributes.position.array, bn = base.attributes.normal.array, bi = base.index.array;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3();
  for (const k in STATIC) {
    const { color, shadow, items } = STATIC[k];
    const nv = bp.length / 3, ni = bi.length;
    const pos = new Float32Array(items.length * nv * 3), nor = new Float32Array(items.length * nv * 3), idx = new Uint32Array(items.length * ni);
    items.forEach((it, j) => {
      const [x, y, z, sx, sy, sz, ry, rx, rz] = it;
      e.set(-rx, -ry, rz, 'YXZ'); q.setFromEuler(e);
      m4.compose(new THREE.Vector3(x, y, -z), q, new THREE.Vector3(sx, sy, sz));
      nm.getNormalMatrix(m4);
      for (let i = 0; i < nv; i++) {
        v.set(bp[i * 3], bp[i * 3 + 1], bp[i * 3 + 2]).applyMatrix4(m4);
        n.set(bn[i * 3], bn[i * 3 + 1], bn[i * 3 + 2]).applyMatrix3(nm).normalize();
        const o = (j * nv + i) * 3; pos[o] = v.x; pos[o + 1] = v.y; pos[o + 2] = v.z; nor[o] = n.x; nor[o + 1] = n.y; nor[o + 2] = n.z;
      }
      for (let i = 0; i < ni; i++) idx[j * ni + i] = bi[i] + j * nv;
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    const mesh = new THREE.Mesh(g, mat(color));
    mesh.castShadow = shadow; mesh.receiveShadow = true;
    parent.add(mesh);
  }
  for (const k in STATIC) delete STATIC[k];
}

// ===== Sound (tiny procedural effects, no files) =====
const SFX = {
  ctx: null, master: null, last: {},
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); MUSIC.start(); return; }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain(); this.master.gain.value = SETTINGS.volume; this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 0.6; this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { this.ctx = null; }
    MUSIC.start();
  },
  setVol(v) { if (this.master) this.master.gain.value = v; },
  burst(dur, freq, q, vol, type = 'bandpass') {
    const c = this.ctx; if (!c) return;
    const s = c.createBufferSource(); s.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain(); g.gain.setValueAtTime(vol, c.currentTime); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(); s.stop(c.currentTime + dur);
  },
  tone(freq, dur, vol, type = 'square', when = 0, slide = 0) {
    const c = this.ctx; if (!c) return;
    const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(freq, c.currentTime + when);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, c.currentTime + when + dur);
    g.gain.setValueAtTime(0.0001, c.currentTime + when); g.gain.exponentialRampToValueAtTime(vol, c.currentTime + when + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + when + dur);
    o.connect(g); g.connect(this.master); o.start(c.currentTime + when); o.stop(c.currentTime + when + dur + 0.02);
  },
  play(name, vol = 1) {
    if (!this.ctx || SETTINGS.volume <= 0) return;
    const now = performance.now(); const gap = { shot: 35, eshot: 45, hit: 40 }[name] || 0;
    if (gap && now - (this.last[name] || 0) < gap) return; this.last[name] = now;
    switch (name) {
      case 'shot': this.burst(0.09, 1800, 0.8, 0.22 * vol); this.tone(160, 0.06, 0.08 * vol, 'square', 0, 60); break;
      case 'eshot': this.burst(0.12, 900, 0.9, 0.12 * vol); break;
      case 'tower': this.burst(0.1, 1300, 0.7, 0.16 * vol); break;
      case 'boom': this.burst(0.7, 220, 0.6, 0.55 * vol, 'lowpass'); this.tone(80, 0.5, 0.3 * vol, 'sine', 0, 30); break;
      case 'hit': this.tone(520, 0.05, 0.05 * vol, 'square'); break;
      case 'click': this.tone(660, 0.05, 0.08, 'triangle'); break;
      case 'buy': this.tone(523, 0.08, 0.1, 'triangle'); this.tone(784, 0.12, 0.1, 'triangle', 0.07); break;
      case 'upgrade': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.16, 0.1, 'triangle', i * 0.07)); break;
      case 'alert': this.tone(440, 0.14, 0.12, 'sawtooth'); this.tone(330, 0.2, 0.12, 'sawtooth', 0.15); break;
      case 'wave': [196, 196, 262].forEach((f, i) => this.tone(f, 0.3, 0.14, 'sawtooth', i * 0.22)); break;
      case 'deny': this.tone(180, 0.12, 0.1, 'square'); break;
      case 'coins': [988, 1318].forEach((f, i) => this.tone(f, 0.1, 0.08, 'triangle', i * 0.06)); break;
      case 'rally': [392, 523, 659].forEach((f, i) => this.tone(f, 0.18, 0.12, 'square', i * 0.08)); break;
    }
  },
};

// ===== Music: a small procedural soundtrack (A minor, Am–F–C–G). Calm in the menu and between raids,
// drums, bass and a lead come in while raiders are on the field. No audio files needed. =====
const MUSIC = {
  timer: null, step: 0, next: 0, tempo: 100, battle: 0, target: 0,
  start() {
    const c = SFX.ctx; if (!c || this.timer) return;
    this.c = c; this.out = c.createGain(); this.out.gain.value = SETTINGS.music * 0.55; this.out.connect(c.destination);
    this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 1400; this.lp.connect(this.out);
    this.drums = c.createGain(); this.drums.gain.value = 0; this.drums.connect(this.out);
    this.lead = c.createGain(); this.lead.gain.value = 0; this.lead.connect(this.lp);
    this.next = c.currentTime + 0.15;
    this.timer = setInterval(() => this.tick(), 25);
  },
  setVol(v) { if (this.out) this.out.gain.value = v * 0.55; },
  setBattle(on) { this.target = on ? 1 : 0; },
  freq: m => 440 * Math.pow(2, (m - 69) / 12),
  note(m, t, dur, vol, type, dest) {
    const c = this.c, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(this.freq(m), t);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.03, dur * 0.3)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || this.lp); o.start(t); o.stop(t + dur + 0.05);
  },
  hit(t, kind) {
    const c = this.c;
    if (kind === 'kick') { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.18); g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25); o.connect(g); g.connect(this.drums); o.start(t); o.stop(t + 0.3); return; }
    const s = c.createBufferSource(); s.buffer = SFX.noise; const f = c.createBiquadFilter(), g = c.createGain();
    f.type = kind === 'hat' ? 'highpass' : 'bandpass'; f.frequency.value = kind === 'hat' ? 7000 : 1800; f.Q.value = 0.8;
    const d = kind === 'hat' ? 0.04 : 0.16, v = kind === 'hat' ? 0.07 : 0.22;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); s.connect(f); f.connect(g); g.connect(this.drums); s.start(t); s.stop(t + d + 0.02);
  },
  tick() {
    if (!this.c || SETTINGS.music <= 0) { if (this.c) this.next = this.c.currentTime + 0.1; return; }
    this.battle += (this.target - this.battle) * 0.02;
    this.drums.gain.value = this.battle * 0.9; this.lead.gain.value = this.battle * 0.8; this.lp.frequency.value = 1100 + this.battle * 1600;
    this.tempo = 100 + this.battle * 24;
    const st = 60 / this.tempo / 4;
    while (this.next < this.c.currentTime + 0.15) { this.play(this.step, this.next, st); this.next += st; this.step = (this.step + 1) % 64; }
  },
  play(i, t, st) {
    const bar = (i / 16) | 0, s = i % 16;
    const chords = [[57, 60, 64], [53, 57, 60], [55, 60, 64], [55, 59, 62]], roots = [45, 41, 48, 43];
    const ch = chords[bar], root = roots[bar];
    if (s === 0) for (const m of ch) this.note(m, t, st * 16, 0.045, 'sawtooth');
    if (s === 0 || s === 8) this.note(root, t, st * 7, 0.16, 'triangle');
    if (this.battle > 0.05 && s % 2 === 0 && s !== 0 && s !== 8) this.note(root + (s % 4 === 2 ? 12 : 0), t, st * 1.6, 0.08 * this.battle, 'square');
    if (s % 2 === 0) { const arp = [ch[0], ch[1], ch[2], ch[1] + 12, ch[2], ch[1], ch[0] + 12, ch[2]]; this.note(arp[(s / 2) % 8] + 12, t, st * 1.8, 0.03, 'triangle'); }
    if (this.battle > 0.05) {
      if (s % 8 === 0 || s === 10) this.hit(t, 'kick');
      if (s === 4 || s === 12) this.hit(t, 'snare');
      this.hit(t, 'hat');
      const lead = [69, 72, 76, 74, 72, 69, 67, 69, 65, 69, 72, 69, 67, 71, 74, 71];
      if (s % 4 === 0 && bar % 2 === 1) this.note(lead[(bar * 4 + s / 4) % 16], t, st * 3.5, 0.06, 'square', this.lead);
    }
  },
};
