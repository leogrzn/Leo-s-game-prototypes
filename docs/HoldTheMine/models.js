'use strict';
// ===== Blocky models, rebuilt from the Unity builder (HoldTheMineBuilder.cs + .Levels.cs) =====
const BOXG = new THREE.BoxGeometry(1, 1, 1);
function box(parent, x, y, z, sx, sy, sz, color, rot, shadow = true) {
  const m = new THREE.Mesh(BOXG, mat(COL[color] || color));
  m.position.set(x, y, -z); m.scale.set(sx, sy, sz);
  if (rot) { m.rotation.order = 'YXZ'; m.rotation.set(-rot[0] * Math.PI / 180, -rot[1] * Math.PI / 180, rot[2] * Math.PI / 180); }
  m.castShadow = shadow; m.receiveShadow = true;
  parent.add(m); return m;
}
function empty(parent, x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.position.set(x, y, -z); parent.add(g); return g; }
function levelGroups(parent) { return [null, empty(parent), empty(parent), empty(parent)]; }
function showLevel(levels, l) { for (let i = 1; i <= 3; i++) if (levels[i]) levels[i].visible = i === l; }

function buildCharacter(look) {
  const root = new THREE.Group();
  const model = empty(root);
  const arms = look.arms || look.body;
  box(model, 0, 1.15, 0, 0.8, 0.9, 0.45, look.body);
  box(model, 0, 1.88, 0, 0.52, 0.52, 0.52, 'Skin');
  box(model, -0.11, 1.92, 0.265, 0.08, 0.1, 0.02, 'Black', null, false);
  box(model, 0.11, 1.92, 0.265, 0.08, 0.1, 0.02, 'Black', null, false);
  const hs = look.hatShape;
  if (hs === 'helmet') box(model, 0, 2.18, 0, 0.6, 0.18, 0.6, look.hat);
  else if (hs === 'bandana') box(model, 0, 1.85, 0.02, 0.54, 0.2, 0.54, look.hat);
  else if (hs === 'hood') box(model, 0, 1.98, -0.04, 0.6, 0.5, 0.56, look.hat);
  else if (hs === 'cap') { box(model, 0, 2.2, 0, 0.56, 0.16, 0.56, look.hat); box(model, 0, 2.14, 0.32, 0.4, 0.05, 0.22, look.hat); }
  if (look.armor) {
    box(model, 0, 1.2, 0.25, 0.84, 0.7, 0.1, 'Metal');
    box(model, -0.5, 1.58, 0, 0.36, 0.16, 0.5, 'Metal'); box(model, 0.5, 1.58, 0, 0.36, 0.16, 0.5, 'Metal');
  }
  if (look.grenades) for (let i = 0; i < 3; i++) box(model, -0.25 + i * 0.25, 0.8, 0.26, 0.18, 0.18, 0.18, 'Grenade', null, false);
  const legL = empty(model, -0.2, 0.7, 0); box(legL, 0, -0.35, 0, 0.36, 0.7, 0.4, look.legs);
  const legR = empty(model, 0.2, 0.7, 0); box(legR, 0, -0.35, 0, 0.36, 0.7, 0.4, look.legs);
  const armL = empty(model, -0.54, 1.52, 0); box(armL, 0, -0.34, 0, 0.26, 0.72, 0.3, arms); box(armL, 0, -0.74, 0, 0.24, 0.14, 0.26, 'Skin', null, false);
  const armR = empty(model, 0.54, 1.52, 0); box(armR, 0, -0.34, 0, 0.26, 0.72, 0.3, arms); box(armR, 0, -0.74, 0, 0.24, 0.14, 0.26, 'Skin', null, false);
  let gun = null, muzzle = null;
  if (look.gun) {
    gun = empty(model, 0.18, 1.3, 0.45);
    if (!look.customGun) { box(gun, 0, 0, 0.25, 0.12, 0.14, 0.95, 'Black'); box(gun, 0, -0.1, -0.1, 0.1, 0.22, 0.3, 'WoodDark'); }
    muzzle = empty(gun, 0, 0.02, 0.78);
  }
  if (look.machete) box(armR, 0, -0.85, 0.35, 0.04, 0.1, 0.75, 'Metal');
  if (!muzzle) muzzle = empty(model, 0.2, 1.4, 0.5);
  const hold = look.gun && look.armsHoldGun !== false;
  if (hold) { armL.rotation.x = 1.25; armR.rotation.x = 1.25; armL.rotation.z = -0.35; armR.rotation.z = 0.1; }
  if (look.scale) model.scale.setScalar(look.scale);
  return { root, model, legL, legR, armL, armR, gun, muzzle, hold, swing: 0 };
}
function animateChar(c, moving, dt, speed = 1) {
  if (moving) c.swing += dt * 9 * speed; else c.swing *= 0.85;
  const s = Math.sin(c.swing) * (moving ? 0.65 : 0);
  c.legL.rotation.x = s; c.legR.rotation.x = -s;
  if (!c.hold) { c.armL.rotation.x = -s * 0.8; c.armR.rotation.x = s * 0.8; }
}

function buildPlayer() {
  const c = buildCharacter({ body: 'PlayerBlue', legs: 'PlayerDark', hat: 'PlayerDark', hatShape: 'cap', gun: true });
  box(c.model, -0.2, 2.55, -0.2, 0.06, 0.7, 0.06, 'Black');
  box(c.model, 0.0, 2.75, -0.2, 0.4, 0.28, 0.04, 'PlayerBlue');
  return c;
}

function buildSoldier() {
  const c = buildCharacter({ body: 'SoldierGreen', legs: 'SoldierDark', gun: true, customGun: true });
  const L = levelGroups(c.model), G = levelGroups(c.gun);
  box(L[1], 0, 2.2, 0, 0.56, 0.16, 0.56, 'SoldierDark'); box(L[1], 0, 2.14, 0.32, 0.4, 0.05, 0.22, 'SoldierDark');
  box(G[1], 0, 0, 0.25, 0.12, 0.14, 0.95, 'Black'); box(G[1], 0, -0.1, -0.1, 0.1, 0.22, 0.3, 'WoodDark');
  box(L[2], 0, 2.2, 0, 0.64, 0.24, 0.64, 'HelmetOlive'); box(L[2], 0, 2.1, 0, 0.7, 0.06, 0.7, 'HelmetOlive');
  box(L[2], 0, 1.22, 0, 0.86, 0.62, 0.52, 'Khaki'); box(L[2], -0.2, 1.05, 0.29, 0.2, 0.2, 0.1, 'OliveDark'); box(L[2], 0.2, 1.05, 0.29, 0.2, 0.2, 0.1, 'OliveDark');
  box(G[2], 0, 0, 0.35, 0.12, 0.15, 1.2, 'Metal'); box(G[2], 0, -0.17, 0.25, 0.08, 0.25, 0.14, 'Black'); box(G[2], 0, -0.08, -0.15, 0.1, 0.22, 0.35, 'Black');
  box(L[3], 0, 2.22, -0.02, 0.68, 0.3, 0.68, 'SteelDark'); box(L[3], 0, 1.94, 0.28, 0.54, 0.16, 0.05, 'Visor');
  box(L[3], 0, 1.2, 0, 0.9, 0.72, 0.56, 'SteelDark'); box(L[3], 0, 1.35, 0.285, 0.6, 0.08, 0.02, 'Hazard');
  box(L[3], -0.54, 1.6, 0, 0.36, 0.18, 0.52, 'SteelDark'); box(L[3], 0.54, 1.6, 0, 0.36, 0.18, 0.52, 'SteelDark'); box(L[3], 0, 0.78, 0, 0.84, 0.12, 0.5, 'Black');
  // level III: belt-fed machine gun (long ribbed barrel, box receiver, ammo can + belt, bipod)
  box(G[3], 0, 0.02, 0.1, 0.22, 0.24, 0.7, 'SteelDark');
  box(G[3], 0, 0.06, 0.85, 0.11, 0.11, 1.1, 'Black');
  for (let i = 0; i < 5; i++) box(G[3], 0, 0.06, 0.55 + i * 0.12, 0.16, 0.16, 0.05, 'SteelDark', null, false);
  box(G[3], 0, 0.06, 1.42, 0.15, 0.15, 0.1, 'SteelDark', null, false);
  box(G[3], 0, 0.17, 0.05, 0.16, 0.06, 0.4, 'Black', null, false);
  box(G[3], -0.2, -0.12, 0.1, 0.22, 0.26, 0.34, 'OliveDark');
  for (let i = 0; i < 4; i++) box(G[3], -0.12, -0.02 - i * 0.04, 0.02 + i * 0.07, 0.05, 0.05, 0.05, 'Hazard', null, false);
  box(G[3], 0, -0.1, -0.35, 0.12, 0.22, 0.4, 'SteelDark');
  box(G[3], -0.08, -0.2, 1.2, 0.03, 0.35, 0.03, 'Black', [20, 0, 15], false); box(G[3], 0.08, -0.2, 1.2, 0.03, 0.35, 0.03, 'Black', [20, 0, -15], false);
  c.muzzle.position.z = -0.95;
  c.setLevel = l => { showLevel(L, l); showLevel(G, l); c.muzzle.position.z = -[0, 0.78, 0.95, 1.5][l]; };
  c.setLevel(1);
  // rally marker
  c.rally = box(c.model, 0, 2.95, 0, 0.3, 0.3, 0.3, '#fff27a', [0, 45, 0], false);
  c.rally.material = new THREE.MeshBasicMaterial({ color: '#fff27a' }); c.rally.visible = false;
  return c;
}

function buildMiner() {
  const c = buildCharacter({ body: 'MinerShirt', legs: 'MinerJeans', gun: false });
  const L = levelGroups(c.model), P = levelGroups(c.armR);
  box(c.armR, 0, -0.8, 0.3, 0.07, 0.07, 0.8, 'Wood');
  box(L[1], 0, 2.2, 0, 0.58, 0.2, 0.58, 'HardHat'); box(L[1], 0, 2.12, 0.1, 0.66, 0.05, 0.72, 'HardHat');
  box(P[1], 0, -0.8, 0.68, 0.08, 0.5, 0.08, 'Metal');
  box(L[2], 0, 2.2, 0, 0.6, 0.22, 0.6, 'HardHatOrange'); box(L[2], 0, 2.12, 0.1, 0.68, 0.05, 0.74, 'HardHatOrange');
  box(P[2], 0, -0.8, 0.68, 0.1, 0.6, 0.1, 'Metal');
  const f2 = empty(c.model);
  box(f2, 0, 2.2, 0.31, 0.16, 0.12, 0.06, 'Lamp', null, false); box(f2, 0, 1.35, 0, 0.82, 0.07, 0.47, 'Reflective', null, false); box(f2, 0, 1.0, 0, 0.82, 0.07, 0.47, 'Reflective', null, false);
  box(L[3], 0, 2.22, 0, 0.62, 0.24, 0.62, 'HardHatWhite'); box(L[3], 0, 2.13, 0.1, 0.7, 0.05, 0.76, 'HardHatWhite');
  box(L[3], 0, 0.8, 0, 0.84, 0.12, 0.5, 'Gold'); box(L[3], 0, 1.3, -0.36, 0.6, 0.7, 0.3, 'Crate');
  box(P[3], 0, -0.8, 0.7, 0.12, 0.72, 0.12, 'Gold');
  c.carry = box(c.model, 0, 1.3, -0.45, 0.55, 0.55, 0.35, 'Gold'); c.carry.visible = false;
  c.setLevel = l => { showLevel(L, l); showLevel(P, l); f2.visible = l >= 2; };
  c.setLevel(1);
  return c;
}

const ENEMY_LOOK = {
  rifleman: { body: 'Rifleman', legs: 'EnemyPants', hat: 'Bandana', hatShape: 'bandana', gun: true },
  raider: { body: 'Raider', legs: 'EnemyPants', hat: 'Bandana', hatShape: 'bandana', gun: false, machete: true },
  ambusher: { body: 'Ambusher', legs: 'EnemyPants', hat: 'Ambusher', hatShape: 'hood', gun: true },
  grenadier: { body: 'Grenadier', legs: 'EnemyPants', hat: 'Bandana', hatShape: 'helmet', gun: false, grenades: true },
  heavy: { body: 'Heavy', legs: 'Black', hat: 'Metal', hatShape: 'helmet', armor: true, gun: true, scale: 1.12 },
};
function buildEnemy(type) { return buildCharacter(ENEMY_LOOK[type]); }

function buildBarricade() {
  const root = new THREE.Group(); const body = empty(root); const V = levelGroups(body);
  for (let i = 0; i < 3; i++) box(V[1], -1.05 + i * 1.05, 0.3, 0.1, 1, 0.6, 0.6, 'Sandbag');
  for (let i = 0; i < 2; i++) box(V[1], -0.52 + i * 1.05, 0.85, 0.1, 1, 0.5, 0.55, 'Sandbag');
  box(V[1], 0, 0.95, -0.25, 3.2, 0.25, 0.12, 'Wood', [0, 0, 4]);
  box(V[1], -1.5, 0.75, -0.25, 0.18, 1.5, 0.18, 'WoodDark'); box(V[1], 1.5, 0.75, -0.25, 0.18, 1.5, 0.18, 'WoodDark');
  box(V[2], 0, 0.22, 0, 3.2, 0.45, 0.95, 'Concrete'); box(V[2], 0, 0.87, 0, 3.0, 0.85, 0.5, 'Concrete'); box(V[2], 0, 1.33, 0, 3.04, 0.08, 0.54, 'ConcreteDark');
  for (const i of [-1, 1]) box(V[2], i * 0.8, 0.65, 0, 0.05, 1.32, 0.98, 'ConcreteDark');
  for (let i = 0; i < 3; i++) box(V[2], -1 + i, 1.45, 0, 0.05, 0.2, 0.05, 'Metal', null, false);
  box(V[3], 0, 0.85, 0, 3.2, 1.7, 0.24, 'SteelDark');
  for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) box(V[3], -1.35 + i * 0.54, 0.35 + r * 0.75, -0.13, 0.08, 0.08, 0.04, 'Metal', null, false);
  for (let i = 0; i < 8; i++) box(V[3], -1.4 + i * 0.4, 1.48, -0.01, 0.4, 0.18, 0.27, i % 2 ? 'Black' : 'Hazard', null, false);
  for (const i of [-1, 1]) box(V[3], i * 1.2, 0.65, 0.45, 0.15, 1.4, 0.15, 'Metal', [-35, 0, 0]);
  for (let i = 0; i < 6; i++) box(V[3], -1.4 + i * 0.56, 1.78, 0, 0.14, 0.14, 0.14, 'Metal', [45, 0, 45], false);
  return { root, body, setLevel: (l, w) => { showLevel(V, l); body.scale.x = w; } };
}

function gunner(parent, y, body, helmet, gunLen, gunMat, twin) {
  const pivot = empty(parent, 0, y, 0);
  box(pivot, 0, 0.75, 0, 0.7, 0.8, 0.45, body); box(pivot, 0, 1.4, 0, 0.48, 0.48, 0.48, 'Skin'); box(pivot, 0, 1.68, 0, 0.58, 0.2, 0.58, helmet);
  if (twin) { box(pivot, -0.18, 0.95, 0.15 + gunLen / 2, 0.16, 0.2, gunLen, gunMat); box(pivot, 0.18, 0.95, 0.15 + gunLen / 2, 0.16, 0.2, gunLen, gunMat); box(pivot, 0.45, 0.8, 0.4, 0.3, 0.3, 0.4, 'OliveDark'); }
  else box(pivot, 0, 0.95, 0.1 + gunLen / 2, 0.18, 0.2, gunLen, gunMat);
  const muzzle = empty(pivot, 0, 0.95, 0.2 + gunLen);
  return { pivot, muzzle, y };
}
function corners(o) { return [[-o, -o], [o, -o], [-o, o], [o, o]]; }
function buildTower() {
  const root = new THREE.Group(); const V = levelGroups(root); const gun = [null];
  for (const [x, z] of corners(1)) box(V[1], x, 1.5, z, 0.3, 3, 0.3, 'WoodDark');
  box(V[1], 0, 1.4, -1, 2.6, 0.15, 0.15, 'Wood', [0, 0, 40]); box(V[1], 0, 1.4, 1, 2.6, 0.15, 0.15, 'Wood', [0, 0, -40]);
  box(V[1], 0, 3.05, 0, 2.7, 0.2, 2.7, 'Wood');
  for (const [x, z] of corners(1.25)) box(V[1], x, 3.55, z, 0.14, 0.8, 0.14, 'WoodDark');
  box(V[1], 0, 3.75, 1.25, 2.6, 0.12, 0.1, 'Wood'); box(V[1], 0, 3.75, -1.25, 2.6, 0.12, 0.1, 'Wood'); box(V[1], 1.25, 3.75, 0, 0.1, 0.12, 2.6, 'Wood'); box(V[1], -1.25, 3.75, 0, 0.1, 0.12, 2.6, 'Wood');
  gun[1] = gunner(V[1], 3.15, 'SoldierGreen', 'SoldierDark', 1.0, 'Black', false);
  for (const [x, z] of corners(1.15)) box(V[2], x, 2.15, z, 0.45, 4.3, 0.45, 'Concrete');
  for (const z of [-1.15, 1.15]) { box(V[2], 0, 2.1, z, 3.0, 0.14, 0.14, 'Metal', [0, 0, 50]); box(V[2], 0, 2.1, z, 3.0, 0.14, 0.14, 'Metal', [0, 0, -50]); }
  box(V[2], 0, 4.38, 0, 3.0, 0.25, 3.0, 'Wood');
  for (const [x, z] of corners(1.3)) box(V[2], x, 4.7, z, 0.5, 0.4, 0.5, 'Sandbag');
  box(V[2], 0, 4.7, 1.3, 1.6, 0.4, 0.4, 'Sandbag'); box(V[2], 0, 4.7, -1.3, 1.6, 0.4, 0.4, 'Sandbag'); box(V[2], 1.3, 4.7, 0, 0.4, 0.4, 1.6, 'Sandbag'); box(V[2], -1.3, 4.7, 0, 0.4, 0.4, 1.6, 'Sandbag');
  for (const i of [-1, 1]) box(V[2], i * 0.3, 2.15, -1.65, 0.08, 4.3, 0.08, 'Metal', null, false);
  for (let i = 0; i < 8; i++) box(V[2], 0, 0.4 + i * 0.5, -1.65, 0.6, 0.06, 0.06, 'Metal', null, false);
  gun[2] = gunner(V[2], 4.5, 'SoldierGreen', 'HelmetOlive', 1.25, 'Metal', false);
  box(V[3], 0, 0.5, 0, 3.4, 1, 3.4, 'ConcreteDark');
  for (const [x, z] of corners(1.3)) box(V[3], x, 3.4, z, 0.4, 4.8, 0.4, 'SteelDark');
  for (const y of [2.2, 4.2]) { box(V[3], 0, y, 1.3, 2.6, 0.2, 0.2, 'SteelRed'); box(V[3], 0, y, -1.3, 2.6, 0.2, 0.2, 'SteelRed'); box(V[3], 1.3, y, 0, 0.2, 0.2, 2.6, 'SteelRed'); box(V[3], -1.3, y, 0, 0.2, 0.2, 2.6, 'SteelRed'); }
  box(V[3], 0, 5.85, 0, 3.4, 0.3, 3.4, 'SteelDark');
  box(V[3], 0, 6.35, 1.6, 3.2, 0.7, 0.12, 'SteelDark'); box(V[3], 0, 6.35, -1.6, 3.2, 0.7, 0.12, 'SteelDark'); box(V[3], 1.6, 6.35, 0, 0.12, 0.7, 3.2, 'SteelDark'); box(V[3], -1.6, 6.35, 0, 0.12, 0.7, 3.2, 'SteelDark');
  for (const [x, z] of corners(1.5)) box(V[3], x, 7.3, z, 0.15, 2.2, 0.15, 'SteelDark', null, false);
  box(V[3], 0, 8.45, 0, 3.8, 0.25, 3.8, 'RoofRed'); box(V[3], 0, 8.8, 0, 2.4, 0.5, 2.4, 'RoofRed', [0, 45, 0]);
  box(V[3], 0, 9.6, 0, 0.08, 1.4, 0.08, 'Black', null, false); box(V[3], 0.35, 10, 0, 0.65, 0.4, 0.04, 'PlayerBlue', null, false);
  box(V[3], 1.5, 6.95, 1.5, 0.4, 0.3, 0.4, 'Lamp', null, false);
  gun[3] = gunner(V[3], 6.0, 'SoldierGreen', 'SteelDark', 1.4, 'SteelDark', true);
  let cur = 1;
  return { root, get pivot() { return gun[cur].pivot; }, get muzzle() { return gun[cur].muzzle; }, setLevel: l => { cur = l; showLevel(V, l); }, topY: l => [0, 4.6, 6, 10.4][l] };
}

function buildMine() {
  const root = new THREE.Group();
  const mt = empty(root, 0, 0, 7);
  box(mt, 0, 2.5, 1, 12, 5, 8, 'MineRock'); box(mt, -1, 5.5, 1.5, 8, 2, 6, 'MineRock', [0, 8, 0]);
  box(mt, -5.5, 1.8, 0.5, 3, 3.6, 5, 'RockDark', [0, 20, 0]); box(mt, 5.4, 2, 1.2, 3.2, 4, 5.5, 'RockDark', [0, -15, 0]);
  box(mt, 0, 1.5, -3.02, 3, 3, 0.1, 'Black'); box(mt, -1.65, 1.6, -3.1, 0.35, 3.2, 0.35, 'Wood'); box(mt, 1.65, 1.6, -3.1, 0.35, 3.2, 0.35, 'Wood');
  box(mt, 0, 3.3, -3.1, 3.8, 0.4, 0.45, 'Wood'); box(mt, 0, 4.0, -3.15, 2.6, 0.7, 0.1, 'WoodDark'); box(mt, 0, 4.0, -3.22, 2.0, 0.3, 0.05, 'Gold');
  for (let i = 0; i < 4; i++) box(mt, i % 2 === 0 ? -0.5 : 0.5, 0.05, -4.5 - (i >> 1) * 1.5, 0.1, 0.1, 1.6, 'Metal', null, false);
  const veins = [[-4.2, 1.6], [-2.8, 3.8], [2.6, 2.1], [4.1, 4.2], [-4.6, 3.9], [3.3, 1.2]];
  for (const [x, y] of veins) box(mt, x, y, -3.03, 0.6, 0.3, 0.08, 'Gold', null, false);
  const H = levelGroups(mt);
  const h1 = empty(H[1], 2.2, 6.3, 2);
  for (const i of [-1, 1]) box(h1, i * 0.8, 1.5, 0, 0.25, 3, 0.25, 'Wood'); box(h1, 0, 3, 0, 2, 0.25, 0.3, 'Wood'); box(h1, 0, 3.4, 0, 0.12, 1, 1, 'Metal', [45, 0, 0]);
  const h2 = empty(H[2], 2.2, 6.3, 2);
  for (const [x, z] of corners(1)) box(h2, x, 3, z * 0.8, 0.3, 6, 0.3, 'Wood');
  for (let k = 1; k <= 2; k++) box(h2, 0, k * 2, -0.8, 2.2, 0.18, 0.18, 'WoodDark');
  box(h2, 0, 6.1, 0, 2.8, 0.3, 2.2, 'WoodDark'); box(h2, 0, 7.1, 0, 0.18, 1.9, 1.9, 'Metal', [45, 0, 0]); box(h2, 0, 7.1, 0, 0.18, 1.9, 1.9, 'Metal'); box(h2, 0, 3, 2, 0.25, 6.5, 0.25, 'Wood', [-28, 0, 0]);
  const shed = empty(H[2], -8.5, 0, -1.5);
  box(shed, 0, 1.45, 0, 4, 2.9, 3.5, 'Wood'); box(shed, 0, 3.15, 0, 4.4, 0.3, 3.9, 'RoofRed'); box(shed, 0, 3.55, 0, 4.4, 0.6, 2.4, 'RoofRed');
  box(shed, 0.8, 0.9, -1.76, 1, 1.8, 0.05, 'WoodDark', null, false); box(shed, -0.9, 1.8, -1.76, 0.8, 0.6, 0.05, 'Glass', null, false);
  for (const x of [-4.5, 4.5]) { const lp = empty(H[2], x, 0, -4.5); box(lp, 0, 1.5, 0, 0.15, 3, 0.15, 'Black'); box(lp, 0, 3.1, 0, 0.35, 0.25, 0.35, 'Lamp', null, false); }
  const h3 = empty(H[3], 2.2, 6.3, 2);
  for (const [x, z] of corners(1.2)) box(h3, x, 4.5, z * 0.85, 0.35, 9, 0.35, 'SteelRed');
  for (let k = 1; k <= 3; k++) { box(h3, 0, k * 2.4, -1, 2.6, 0.2, 0.2, 'SteelDark'); box(h3, 0, k * 2.4, 1, 2.6, 0.2, 0.2, 'SteelDark'); }
  box(h3, 0, 9.1, 0, 3.4, 0.35, 2.8, 'SteelDark');
  for (const i of [-1, 1]) { box(h3, i * 0.7, 10.4, 0, 0.2, 2.4, 2.4, 'SteelDark', [45, 0, 0]); box(h3, i * 0.7, 10.4, 0, 0.2, 2.4, 2.4, 'SteelDark'); box(h3, i * 0.7, 10.4, 0, 0.3, 0.5, 0.5, 'Hazard'); }
  box(h3, 0, 4.5, 2.6, 0.3, 9.6, 0.3, 'SteelRed', [-26, 0, 0]); box(h3, 0, 12, 0, 0.35, 0.35, 0.35, 'Lamp', null, false);
  const shed3 = empty(H[3], -8.5, 0, -1.5);
  box(shed3, 0, 1.45, 0, 4, 2.9, 3.5, 'Concrete'); box(shed3, 0, 3.15, 0, 4.4, 0.3, 3.9, 'SteelDark'); box(shed3, 0.8, 0.9, -1.76, 1, 1.8, 0.05, 'SteelDark', null, false);
  const plant = empty(H[3], 9.5, 0, 0);
  box(plant, 0, 2.25, 0, 5, 4.5, 4.5, 'Concrete'); box(plant, 0, 4.7, 0, 5.4, 0.4, 4.9, 'SteelDark'); box(plant, 1.5, 6, 1, 0.8, 3, 0.8, 'ConcreteDark'); box(plant, 1.5, 7.2, 1, 0.84, 0.3, 0.84, 'SteelRed');
  box(plant, 0, 3, -2.26, 4.2, 0.6, 0.05, 'Glass', null, false); box(plant, -1.4, 1.2, -2.26, 1.6, 2.4, 0.05, 'SteelDark', null, false); box(plant, 0, 0.25, -2.27, 5, 0.2, 0.05, 'Hazard', null, false);
  const silo = empty(H[3], 9.5, 0, 4.5); box(silo, 0, 3, 0, 1.8, 6, 1.8, 'Metal'); box(silo, 0, 6.3, 0, 1.8, 0.8, 1.8, 'Metal', [0, 45, 0]);
  for (const x of [-4.5, 4.5]) { const lp = empty(H[3], x, 0, -4.5); box(lp, 0, 1.5, 0, 0.15, 3, 0.15, 'Black'); box(lp, 0, 3.1, 0, 0.35, 0.25, 0.35, 'Lamp', null, false); }
  // gold pile + cart near the entrance
  const pile = empty(root, MAP.goldPile.x, 0, MAP.goldPile.z);
  const heap = box(pile, 0, 0.1, 0, 0.5, 0.2, 0.5, 'Gold');
  box(pile, -1.4, 0.45, 0.3, 1, 0.6, 1.4, 'Metal');
  return { root, heap, setLevel: l => showLevel(H, l) };
}

// one truck does both jobs: brings the food in, takes the gold out
function buildTruck() {
  const root = new THREE.Group(); const t = empty(root);
  const body = 'TruckYellow';
  box(t, 0, 0.75, 0, 2.3, 0.4, 5.2, 'Black'); box(t, 0, 1.6, 1.75, 2.2, 1.4, 1.5, body); box(t, 0, 1.9, 2.51, 1.9, 0.6, 0.05, 'Glass', null, false);
  box(t, 0, 1.15, -0.85, 2.3, 0.4, 3.4, body); box(t, -1.1, 1.6, -0.85, 0.1, 0.6, 3.4, body); box(t, 1.1, 1.6, -0.85, 0.1, 0.6, 3.4, body);
  for (const x of [-1.15, 1.15]) for (const z of [1.7, -0.6, -1.9]) box(t, x, 0.5, z, 0.35, 1, 1, 'Black');
  const gold = empty(t), food = empty(t);
  for (let i = 0; i < 6; i++) box(gold, -0.5 + (i % 2), 1.5 + ((i / 4) | 0) * 0.35, -1.8 + (i % 3) * 0.9, 0.8, 0.3, 0.7, 'Gold');
  box(food, 0, 2.0, -0.85, 2.2, 1.2, 3.3, 'Tarp'); for (let i = 0; i < 2; i++) box(food, -0.5 + i, 1.6, -2.75, 0.8, 0.6, 0.4, 'Crate');
  gold.visible = food.visible = false;
  return { root, gold, food };
}

// Ghost (placement preview): a translucent copy of the real model
const GHOST_OK = new THREE.MeshBasicMaterial({ color: '#6dff7a', transparent: true, opacity: 0.45, depthWrite: false });
const GHOST_BAD = new THREE.MeshBasicMaterial({ color: '#ff5a48', transparent: true, opacity: 0.45, depthWrite: false });
function ghostify(obj, m) { obj.traverse(o => { if (o.isMesh) { o.material = m; o.castShadow = false; } }); }

// A new gold mine the player builds (7 × 5 m footprint, entrance facing south), levels I–III
function buildSmallMine() {
  const root = new THREE.Group(); const m = empty(root); const H = levelGroups(m);
  box(m, 0, 1.4, 0.3, 7, 2.8, 4.4, 'MineRock'); box(m, -0.6, 3.1, 0.6, 4.6, 1.2, 3.2, 'MineRock', [0, 10, 0]);
  box(m, -3.1, 1.1, 0, 1.6, 2.2, 3, 'RockDark', [0, 18, 0]); box(m, 3.1, 1.2, 0.4, 1.8, 2.4, 3.2, 'RockDark', [0, -14, 0]);
  box(m, 0, 1.1, -1.93, 2, 2.1, 0.1, 'Black'); box(m, -1.15, 1.15, -2.0, 0.28, 2.3, 0.28, 'Wood'); box(m, 1.15, 1.15, -2.0, 0.28, 2.3, 0.28, 'Wood');
  box(m, 0, 2.35, -2.0, 2.7, 0.3, 0.35, 'Wood'); box(m, 0, 2.85, -2.05, 1.8, 0.5, 0.08, 'WoodDark'); box(m, 0, 2.85, -2.1, 1.3, 0.2, 0.04, 'Gold', null, false);
  for (const [x, y] of [[-2.6, 1.2], [2.4, 1.8], [-1.9, 2.3], [2.8, 0.8]]) box(m, x, y, -1.94, 0.45, 0.22, 0.06, 'Gold', null, false);
  for (let i = 0; i < 4; i++) box(m, i % 2 ? 0.45 : -0.45, 0.05, -2.7 - (i >> 1) * 1.3, 0.08, 0.08, 1.4, 'Metal', null, false);
  // gold cart by the entrance
  const cart = empty(m, 2.3, 0, -3.6); box(cart, 0, 0.45, 0, 1, 0.6, 1.3, 'Metal'); box(cart, 0, 0.82, 0, 0.8, 0.2, 1.1, 'Gold', null, false);
  // level I: little wooden headframe
  const h1 = empty(H[1], 1.6, 3.6, 1.2); for (const i of [-1, 1]) box(h1, i * 0.6, 1.1, 0, 0.2, 2.2, 0.2, 'Wood'); box(h1, 0, 2.2, 0, 1.5, 0.2, 0.25, 'Wood'); box(h1, 0, 2.55, 0, 0.1, 0.8, 0.8, 'Metal', [45, 0, 0]);
  // level II: taller headframe + lamp post + tool shed
  const h2 = empty(H[2], 1.6, 3.6, 1.2); for (const [x, z] of corners(0.75)) box(h2, x, 2, z, 0.22, 4, 0.22, 'Wood'); box(h2, 0, 4.1, 0, 2, 0.25, 1.7, 'WoodDark'); box(h2, 0, 4.8, 0, 0.15, 1.4, 1.4, 'Metal', [45, 0, 0]); box(h2, 0, 4.8, 0, 0.15, 1.4, 1.4, 'Metal');
  const lp = empty(H[2], -3.2, 0, -3); box(lp, 0, 1.3, 0, 0.13, 2.6, 0.13, 'Black'); box(lp, 0, 2.7, 0, 0.3, 0.22, 0.3, 'Lamp', null, false);
  const sh = empty(H[2], -4.6, 0, 1.6); box(sh, 0, 1, 0, 1.8, 2, 1.8, 'Wood'); box(sh, 0, 2.15, 0, 2.1, 0.25, 2.1, 'RoofRed');
  // level III: steel headframe, silo and a second lamp
  const h3 = empty(H[3], 1.6, 3.6, 1.2); for (const [x, z] of corners(0.85)) box(h3, x, 2.8, z, 0.26, 5.6, 0.26, 'SteelRed'); for (let k = 1; k <= 2; k++) box(h3, 0, k * 1.8, -0.85, 1.9, 0.16, 0.16, 'SteelDark');
  box(h3, 0, 5.7, 0, 2.3, 0.3, 2, 'SteelDark'); box(h3, 0, 6.6, 0, 0.18, 1.8, 1.8, 'SteelDark', [45, 0, 0]); box(h3, 0, 6.6, 0, 0.18, 1.8, 1.8, 'SteelDark'); box(h3, 0, 7.7, 0, 0.3, 0.3, 0.3, 'Lamp', null, false);
  const silo = empty(H[3], -4.6, 0, 1.4); box(silo, 0, 2.2, 0, 1.6, 4.4, 1.6, 'Metal'); box(silo, 0, 4.7, 0, 1.6, 0.6, 1.6, 'Metal', [0, 45, 0]);
  for (const x of [-3.2, 3.6]) { const l = empty(H[3], x, 0, -3); box(l, 0, 1.3, 0, 0.13, 2.6, 0.13, 'Black'); box(l, 0, 2.7, 0, 0.3, 0.22, 0.3, 'Lamp', null, false); }
  return { root, setLevel: l => showLevel(H, l) };
}

// Raider drone: small quadcopter with a red light and a bomb underneath
function buildDrone() {
  const root = new THREE.Group(); const body = empty(root, 0, 0, 0);
  box(body, 0, 0, 0, 0.7, 0.22, 0.7, 'SteelDark'); box(body, 0, 0.14, 0, 0.36, 0.1, 0.36, 'Black');
  box(body, 0, -0.05, 0.36, 0.14, 0.1, 0.06, '#ff2a1a', null, false);
  const rotors = [];
  for (const [x, z] of corners(0.62)) { box(body, x / 2, 0, z / 2, 0.12, 0.08, 0.9, 'Black', [0, x * z > 0 ? 45 : -45, 0]); const r = box(body, x, 0.12, z, 0.75, 0.03, 0.12, '#cfcfcf', null, false); rotors.push(r); box(body, x, 0.06, z, 0.12, 0.14, 0.12, 'Black', null, false); }
  const bomb = box(body, 0, -0.28, 0, 0.18, 0.28, 0.18, 'Grenade');
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.55, 16), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.3, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; root.add(shadow);
  return { root, body, rotors, bomb, shadow };
}

// Pick-ups dropped by raiders
function buildPickup(type) {
  const root = new THREE.Group(); const g = empty(root, 0, 0.6, 0);
  if (type === 'coins') { for (let i = 0; i < 3; i++) box(g, (i - 1) * 0.12, i * 0.12, 0, 0.42, 0.1, 0.42, 'Gold', [0, i * 25, 0], false); }
  else if (type === 'medkit') { box(g, 0, 0, 0, 0.6, 0.4, 0.45, '#f2f2ee', null, false); box(g, 0, 0, -0.235, 0.36, 0.1, 0.02, '#d8383a', null, false); box(g, 0, 0, -0.235, 0.1, 0.32, 0.02, '#d8383a', null, false); box(g, 0, 0.24, 0, 0.25, 0.08, 0.1, 'Black', null, false); }
  else { box(g, 0, 0, 0, 0.6, 0.42, 0.5, 'Crate', null, false); box(g, 0, 0.24, 0, 0.5, 0.12, 0.3, '#e0a85a', null, false); }
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.6, 24), new THREE.MeshBasicMaterial({ color: type === 'coins' ? '#ffd34d' : type === 'medkit' ? '#ff6a5a' : '#9be36d', transparent: true, opacity: 0.7, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; root.add(ring);
  return { root, g, ring };
}
