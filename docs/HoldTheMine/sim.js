'use strict';
// ===== Game state & simulation (ported from GameManager, WaveManager, SoldierAI, MinerAI, EnemyAI, Truck, PlayerController) =====
const G = {};
let ENTS = [];
const FLASH = new THREE.MeshBasicMaterial({ color: '#ffffff' });
let _id = 1;

function resetGame() {
  restoreTrees();
  for (const e of ENTS) if (e.obj && !(e.kind === 'mine' && e.main)) R.scene.remove(e.obj);
  for (const p of (G.pickups || [])) R.scene.remove(p.mesh);
  FX.clear();
  ENTS = [];
  Object.assign(G, {
    state: 'menu', time: 0, money: CFG.startMoney, goldWaiting: 0, food: CFG.startFood, morale: CFG.startMorale, pendingFood: 0,
    kills: 0, goldShipped: 0, soldierNum: 0, wave: 0, countdown: CFG.firstWave, spawning: 0, spawnQueue: [], waveLeft: {}, nextOrders: null,
    truckIn: CFG.truckFirst, truck: null,
    starvingWarned: false, foodLowWarned: false, nextMineWarn: 0, warned10: false, build: null, buildYaw: 0, buildIdx: 0, sel: null, hover: null,
    aim: { x: 0, z: 0 }, shake: 0, grenades: [], lost: null, hotspots: [], shots: 0, tutorial: false, minesBuilt: 0, mineNum: 1, maxMines: 1, pickups: [], wavesBeaten: 0,
  });
  // mine
  if (!G.mineModel) G.mineModel = buildMine();
  R.scene.add(G.mineModel.root);
  G.mine = addEnt({ kind: 'mine', main: true, num: 1, team: 'F', x: 0, z: 8, hp: CFG.mine.health[0], max: CFG.mine.health[0], level: 1, obj: G.mineModel.root, mdl: G.mineModel,
    rect: MAP.mineRect, entrance: MAP.entrance, pile: { x: MAP.goldPile.x + 0.9, z: MAP.goldPile.z - 0.9 }, digSpots: MAP.ores });
  G.mineModel.setLevel(1); refreshMineRects();
  // player
  const pc = buildPlayer(); R.scene.add(pc.root);
  G.player = addEnt({ kind: 'player', team: 'F', x: MAP.playerStart.x, z: MAP.playerStart.z, rad: 0.42, hp: CFG.playerHealth, max: CFG.playerHealth, char: pc, obj: pc.root, ang: 0, ammo: CFG.playerMag, reloadUntil: 0, nextShot: 0, rallyReady: 0 });
  for (let i = 0; i < CFG.startMiners; i++) spawnMiner(G.mine);
  for (let i = 0; i < CFG.startSoldiers; i++) spawnSoldier(MAP.soldierStarts[i].x, MAP.soldierStarts[i].z);
  G.nextOrders = buildWave(1);
  NAV.dirty = true;
}
function addEnt(e) { e.id = _id++; e.dead = false; e.lastDmg = -100; e.flash = 0; e.level = e.level || 1; ENTS.push(e); return e; }
const alive = k => ENTS.filter(e => !e.dead && e.kind === k);
const count = k => { let n = 0; for (const e of ENTS) if (!e.dead && e.kind === k) n++; return n; };
const mines = () => ENTS.filter(e => !e.dead && e.kind === 'mine');
const mineCfg = m => CFG.mine;
const mineSlots = m => mineCfg(m).maxMiners[m.level - 1];
const minersAt = m => ENTS.filter(e => !e.dead && e.kind === 'miner' && e.mine === m).length;
const maxMiners = () => mines().reduce((s, m) => s + mineSlots(m), 0);
const moraleDig = () => moraleLerp(CFG.digAtZero, 1, CFG.digAtFull, G.morale);
const mineDig = m => mineCfg(m).dig[m.level - 1];
const digMult = () => moraleDig();
const mineCost = () => CFG.smallMine.base + CFG.smallMine.step * G.minesBuilt;
function nameOf(e) { return e.kind === 'mine' ? 'Gold mine' : e.kind === 'soldier' ? `Soldier ${e.num}` : DISPLAY[e.kind]; }
// miners are one shared crew: each trip they pick the mine with the fewest miners on it (then the closest)
function workMine(e) {
  let best = null, bs = Infinity;
  for (const m of mines()) { const n = ENTS.filter(o => !o.dead && o.kind === 'miner' && o !== e && o.mine === m).length, sc = n * 30 + Math.hypot(m.x - e.x, m.z - e.z); if (sc < bs) { bs = sc; best = m; } }
  return best;
}
function freeMine(prefer) { return prefer && !prefer.dead && prefer.kind === 'mine' ? prefer : mines()[0] || null; }
const fireMult = () => moraleLerp(CFG.fireAtZero, 1, CFG.fireAtFull, G.morale);
const spreadMult = () => moraleLerp(CFG.spreadAtZero, 1, CFG.spreadAtFull, G.morale);
const foodPerMin = () => (count('soldier') + count('miner')) * CFG.foodPerUnitPerMin + CFG.playerFoodPerMin;
const nearMine = p => mines().some(m => Math.hypot(p.x - m.x, p.z - m.z) < CFG.nearMine);
function addMorale(d) { G.morale = clamp(G.morale + d, 0, 100); }

// ----- spawning -----
function spawnMiner(mine) {
  mine = mine || freeMine() || G.mine;
  const c = buildMiner(); R.scene.add(c.root);
  const sp = freeSpot(mine.entrance.x + rnd(-2, 2), mine.entrance.z + rnd(-1.5, 0), 0.4);
  const e = addEnt({ kind: 'miner', team: 'F', mine, x: sp.x, z: sp.z, rad: 0.4, hp: CFG.miner.health[0], max: CFG.miner.health[0], char: c, obj: c.root, side: Math.random() < 0.5 ? 1 : -1, state: 'toPile', timer: 0, carried: 0 });
  applyLevel(e); minerToPile(e); return e;
}
function spawnSoldier(x, z) {
  const c = buildSoldier(); R.scene.add(c.root);
  const p = freeSpot(x, z, 0.45);
  const e = addEnt({ kind: 'soldier', team: 'F', x: p.x, z: p.z, rad: 0.4, char: c, obj: c.root, mode: 'auto', home: { x: p.x, z: p.z }, hold: { x: p.x, z: p.z }, target: null, nextShot: G.time + rnd(0, 0.6), nextRetarget: 0, nextRepath: 0, rallyUntil: 0, side: Math.random() < 0.5 ? 1 : -1, ang: Math.PI });
  e.num = (G.soldierNum = (G.soldierNum || 0) + 1);
  setAnchor(e, p.x, p.z);
  applyLevel(e, true); return e;
}
function spawnTower(x, z, yaw) {
  const m = buildTower(); R.scene.add(m.root);
  const e = addEnt({ kind: 'tower', team: 'F', x, z, yaw, hx: 1.3, hz: 1.3, mdl: m, obj: m.root, target: null, nextShot: G.time, nextRetarget: 0, rallyUntil: 0, ang: 0 });
  applyLevel(e, true); NAV.dirty = true; return e;
}
function spawnBarricade(x, z, yaw) {
  const m = buildBarricade(); R.scene.add(m.root);
  const e = addEnt({ kind: 'barricade', team: 'F', x, z, yaw, hx: 1.6, hz: 0.45, mdl: m, obj: m.root });
  applyLevel(e, true); NAV.dirty = true; return e;
}
function spawnSmallMine(x, z) {
  const m = buildMine(); R.scene.add(m.root); m.root.position.set(x, 0, -(z - 8));
  const e = addEnt({ kind: 'mine', main: false, team: 'F', x, z, level: 1, mdl: m, obj: m.root,
    rect: { x0: x - 6, x1: x + 6, z0: z - 4, z1: z + 4 }, entrance: { x, z: z - 6.5 }, pile: { x: x + 5.4, z: z - 7.9 },
    digSpots: [{ x: x - 1, z: z - 4.8 }, { x: x + 1, z: z - 4.8 }, { x, z: z - 5.2 }] });
  applyLevel(e, true); refreshMineRects(); G.minesBuilt++;
  return e;
}
function freeSpot(x, z, r) {
  if (!pointBlocked(x, z, r)) return { x, z };
  for (let rr = 0.6; rr < 5; rr += 0.6) for (let a = 0; a < 6.28; a += 0.5) { const px = x + Math.cos(a) * rr, pz = z + Math.sin(a) * rr; if (!pointBlocked(px, pz, r)) return { x: px, z: pz }; }
  return { x, z };
}

// ----- levels / upgrades (Upgradeable + LevelVisuals) -----
const DISPLAY = { mine: 'Gold Mine', soldier: 'Soldier', tower: 'Guard Tower', miner: 'Miner', barricade: 'Barricade' };
function upgradeCost(e) { const t = e.kind === 'mine' ? mineCfg(e) : CFG[e.kind]; if (!t || !t.cost || e.level >= 3) return -1; return t.cost[e.level - 1]; }
function applyLevel(e, refill) {
  const i = e.level - 1, setMax = m => { if (refill || !e.max) { e.max = m; e.hp = m; } else { const d = e.max - e.hp; e.max = m; e.hp = clamp(m - d, 1, m); } };
  switch (e.kind) {
    case 'soldier': { const s = CFG.soldier; setMax(s.health[i]); e.dmg = s.damage[i]; e.interval = s.fire[i]; e.range = s.range[i]; e.spread = s.spread[i]; e.char.setLevel(e.level); break; }
    case 'tower': { const s = CFG.tower; setMax(s.health[i]); e.dmg = s.damage[i]; e.interval = s.fire[i]; e.range = s.range[i]; e.spread = s.spread; e.mdl.setLevel(e.level); e.hx = e.hz = e.level === 3 ? 1.7 : e.level === 2 ? 1.5 : 1.3; break; }
    case 'miner': { const s = CFG.miner; setMax(s.health[i]); e.walk = s.walk[i]; e.dig = s.dig[i]; e.char.setLevel(e.level); break; }
    case 'barricade': { const s = CFG.barricade; setMax(s.health[i]); e.hx = 1.6 * s.width[i]; e.mdl.setLevel(e.level, s.width[i]); break; }
    case 'mine': { setMax(mineCfg(e).health[i]); e.mdl.setLevel(e.level); refreshMineRects(); break; }
  }
}
function tryUpgrade(e) {
  if (!e || e.dead) return false;
  if (e.level >= 3) { UI.msg(`${nameOf(e)} is already at maximum level.`, 'warn'); SFX.play('deny'); return false; }
  const cost = upgradeCost(e);
  if (!spend(cost, `the ${nameOf(e).toLowerCase()} upgrade`)) return false;
  e.level++; applyLevel(e, e.kind === 'soldier' || e.kind === 'miner' || e.kind === 'tower'); if (e.kind === 'barricade' || e.kind === 'tower' || e.kind === 'mine') NAV.dirty = true;
  FX.upgrade(e.x, e.z, e.kind === 'mine' ? 6 : e.kind === 'tower' ? 2.5 : e.kind === 'barricade' ? 2 : 1.2);
  SFX.play('upgrade');
  UI.msg(`${nameOf(e)} upgraded to level ${roman(e.level)}${e.kind === 'soldier' && e.level === 3 ? ' — machine gun!' : ''} (-$${cost})${e.kind === 'soldier' || e.kind === 'miner' || e.kind === 'tower' ? ' · fully healed' : ''}`, 'good');
  return true;
}
function describeNext(e) {
  const a = e.level - 1, b = e.level; if (b > 2) return 'Maximum level reached.';
  const f = (v, d = 0) => (+v).toFixed(d);
  switch (e.kind) {
    case 'mine': { const m = mineCfg(e); return `Health ${m.health[a]}→${m.health[b]} · Dig speed ×${m.dig[a]}→×${m.dig[b]} · Miner slots ${m.maxMiners[a]}→${m.maxMiners[b]}`; }
    case 'soldier': { const s = CFG.soldier; return b === 2 ? `${s.weapon[2]}: ${s.damage[2]} damage × ${f(1 / s.fire[2], 1)} shots/s (was ${f(s.damage[1] / s.fire[1])}/s, now ${f(s.damage[2] / s.fire[2])}/s) · Health ${s.health[a]}→${s.health[b]} · Healed to full` : `Health ${s.health[a]}→${s.health[b]} · Damage ${s.damage[a]}→${s.damage[b]} · Accuracy +${f((1 - s.spread[b] / s.spread[a]) * 100)}% · ${s.weapon[b]} · Healed to full`; }
    case 'tower': { const s = CFG.tower; return `Range ${s.range[a]}→${s.range[b]} · Damage ${s.damage[a]}→${s.damage[b]} · Health ${s.health[a]}→${s.health[b]} · Repaired to full`; }
    case 'miner': { const s = CFG.miner; return `Dig speed ×${s.dig[a]}→×${s.dig[b]} · Walk speed ${f(s.walk[a], 1)}→${f(s.walk[b], 1)} · Health ${s.health[a]}→${s.health[b]} · Healed to full`; }
    case 'barricade': { const s = CFG.barricade; return `Health ${s.health[a]}→${s.health[b]} · Width ×${s.width[a]}→×${s.width[b]}`; }
  }
  return '';
}

// ----- money / shop -----
function spend(cost, what) {
  if (G.money < cost) { UI.msg(`Not enough money for ${what} ($${cost}).`, 'warn'); SFX.play('deny'); return false; }
  G.money -= cost; return true;
}
function orderFood() {
  if (!spend(CFG.foodOrderCost, 'food')) return;
  G.pendingFood++; SFX.play('buy');
  UI.msg(`Food ordered (+${CFG.foodPerOrder}). It comes on the next truck.`, 'info');
}
function hireMiner() {
  if (count('miner') >= maxMiners()) { UI.msg('Your mines have no room for more miners. Build a new mine or upgrade one.', 'warn'); SFX.play('deny'); return; }
  if (!spend(CFG.minerCost, 'a miner')) return;
  spawnMiner(freeMine(G.sel)); SFX.play('buy'); UI.msg('New miner hired. Miners work at all your mines.', 'good');
}

// ----- health -----
function damage(e, amt) {
  if (e.dead || amt <= 0) return;
  amt *= 1 - (e.armor || 0);
  e.hp -= amt; e.lastDmg = G.time; e.flash = 0.08;
  if (e.team === 'F') markHotspot(e.x, e.z);
  if (SETTINGS.dmgNumbers && (e.team === 'E' || e.kind === 'player')) UI.dmgText(e, amt);
  switch (e.kind) {
    case 'enemy': e.lastShot = Math.max(e.lastShot, G.time - CFG.forestRevealShot * 0.5); break;
    case 'mine': addMorale(CFG.moraleMineHit); if (G.time > (e.nextWarn || 0)) { e.nextWarn = G.time + 12; UI.alert(`${nameOf(e)} is under attack!`, e); } break;
    case 'miner': if (e.state !== 'hide') { e.state = 'hide'; e.timer = 5; } break;
    case 'truck': if (G.time > (e.nextWarn || 0)) { e.nextWarn = G.time + 15; UI.alert('The truck is under attack!', e); } break;
  }
  if (e.hp <= 0) die(e);
}
function die(e) {
  if (e.dead) return;
  e.dead = true; e.hp = 0;
  if (G.sel === e) G.sel = null;
  switch (e.kind) {
    case 'player': lose('You were killed.'); break;
    case 'mine': {
      FX.fireball(e.x, e.z, 5); FX.debris(e.x, e.z, 4); SFX.play('boom');
      R.scene.remove(e.obj); refreshMineRects();
      if (!mines().length) { lose('All your gold mines were destroyed.'); break; }
      UI.alert(`${nameOf(e)} was destroyed!`, { x: e.x, z: e.z });
      for (const m of ENTS) if (!m.dead && m.kind === 'miner' && m.mine === e) minerToPile(m);
      break;
    }
    case 'soldier': case 'miner':
      if (nearMine(e)) addMorale(CFG.moraleFriendlyDeath);
      UI.alert(e.kind === 'miner' ? 'A miner was killed!' : 'A soldier went down!', { x: e.x, z: e.z }); break;
    case 'tower': UI.alert('A tower was destroyed!', { x: e.x, z: e.z }); NAV.dirty = true; break;
    case 'barricade': UI.msg('A barricade was broken.', 'warn'); NAV.dirty = true; break;
    case 'enemy': G.kills++; G.money += e.st.reward; onEnemyDied(e); dropPickup(e); break;
    case 'truck': onTruckDestroyed(e); break;
  }
  if (e.kind !== 'player' && e.kind !== 'mine') {
    FX.debris(e.x, e.z, e.kind === 'truck' || e.kind === 'tower' ? 2.5 : 1);
    if (e.kind === 'truck' || e.kind === 'tower') { FX.fireball(e.x, e.z, 3.5); SFX.play('boom', 0.7); }
    R.scene.remove(e.obj);
  }
}
function lose(reason) {
  if (G.state === 'won' || G.state === 'lost') return;
  G.lost = reason; G.state = 'lost'; UI.showEnd(false, reason);
}
function win() { if (G.state !== 'playing') return; G.state = 'won'; UI.showEnd(true); }

// ----- geometry of entities -----
function closest(e, px, pz) {
  if (e.kind === 'mine') { const m = e.rect; return { x: clamp(px, m.x0, m.x1), z: clamp(pz, m.z0, m.z1) }; }
  if (e.hx) return obbClosest(px, pz, e.x, e.z, e.hx, e.hz, e.yaw);
  return { x: e.x, z: e.z };
}
function distTo(e, p) { const c = closest(e, p.x, p.z); return Math.hypot(c.x - p.x, c.z - p.z); }
function obbEnts() { return ENTS.filter(e => !e.dead && (e.kind === 'barricade' || e.kind === 'tower')); }
let OBB_CACHE = [];
function pointBlocked(x, z, r, self, treesOk) {
  if (Math.abs(x) > MAP.edge || Math.abs(z) > MAP.edge) return true;
  if (inMineRect(x, z, r)) return true;
  for (const c of circlesNear(x, z, r + 1, _near)) if (!(treesOk && c.tree) && (c.x - x) ** 2 + (c.z - z) ** 2 < (c.r + r) ** 2) return true;
  for (const o of OBB_CACHE) { if (o === self) continue; const p = obbClosest(x, z, o.x, o.z, o.hx, o.hz, o.yaw); if ((p.x - x) ** 2 + (p.z - z) ** 2 < r * r) return true; }
  return false;
}
function resolve(e, lim = MAP.edge) {
  const r = e.rad;
  for (const c of circlesNear(e.x, e.z, r + 1, _near)) {
    const dx = e.x - c.x, dz = e.z - c.z, d = Math.hypot(dx, dz), m = c.r + r;
    if (d < m && d > 1e-4) { e.x = c.x + dx / d * m; e.z = c.z + dz / d * m; }
  }
  const mr = inMineRect(e.x, e.z, r);
  if (mr) {
    const pl = e.x - (mr.x0 - r), pr = (mr.x1 + r) - e.x, pb = e.z - (mr.z0 - r), pt = (mr.z1 + r) - e.z, mn = Math.min(pl, pr, pb, pt);
    if (mn === pl) e.x = mr.x0 - r; else if (mn === pr) e.x = mr.x1 + r; else if (mn === pb) e.z = mr.z0 - r; else e.z = mr.z1 + r;
  }
  for (const o of OBB_CACHE) {
    if (o === e) continue;
    const c = Math.cos(o.yaw), s = Math.sin(o.yaw), rx = e.x - o.x, rz = e.z - o.z;
    let lx = rx * c - rz * s, lz = rx * s + rz * c;
    const ex = o.hx + r - Math.abs(lx), ez = o.hz + r - Math.abs(lz);
    if (ex > 0 && ez > 0) {
      if (ex < ez) lx += Math.sign(lx || 1) * ex; else lz += Math.sign(lz || 1) * ez;
      e.x = o.x + lx * c + lz * s; e.z = o.z - lx * s + lz * c;
    }
  }
  e.x = clamp(e.x, -lim, lim); e.z = clamp(e.z, -lim, lim);
}
function moveToward(e, tx, tz, speed, dt, stop = 0.05) {
  const dx = tx - e.x, dz = tz - e.z, d = Math.hypot(dx, dz);
  if (d <= stop) { e.moving = false; return true; }
  let ux = dx / d, uz = dz / d;
  const look = Math.min(1.8, d);
  if (pointBlocked(e.x + ux * look, e.z + uz * look, e.rad, e)) {
    outer: for (const a of [0.45, 0.9, 1.4, 1.9, 2.5]) for (const sg of [e.side || 1, -(e.side || 1)]) {
      const an = a * sg, c = Math.cos(an), s = Math.sin(an), vx = ux * c - uz * s, vz = ux * s + uz * c;
      if (!pointBlocked(e.x + vx * look, e.z + vz * look, e.rad, e)) { ux = vx; uz = vz; break outer; }
    }
  }
  const step = Math.min(speed * dt, d);
  e.x += ux * step; e.z += uz * step; resolve(e);
  e.moving = true; e.ang = Math.atan2(ux, uz);
  // stuck detection: flip preferred side
  e._prog = (e._prog || 0) + dt;
  if (e._prog > 1.2) { const moved = Math.hypot(e.x - (e._px ?? e.x), e.z - (e._pz ?? e.z)); if (moved < speed * 0.25) e.side = -(e.side || 1); e._px = e.x; e._pz = e.z; e._prog = 0; }
  return false;
}

// ----- combat -----
function lineOfSight(fx, fz, t, team) {
  if (t.drone) return true;
  const dx = t.x - fx, dz = t.z - fz, d = Math.hypot(dx, dz); if (d < 0.01) return true;
  const ux = dx / d, uz = dz / d;
  const tgt = (t.kind === 'mine' || t.hx) ? distTo(t, { x: fx, z: fz }) : d;
  if (rayStatic(fx, fz, ux, uz, d) < tgt - 0.3) return false;
  if (team === 'E') {
    if (rayMine(fx, fz, ux, uz, t.kind === 'mine' ? t : null).t < tgt - 0.3) return false;
    for (const o of OBB_CACHE) if (o !== t && rayOBB(fx, fz, ux, uz, o.x, o.z, o.hx, o.hz, o.yaw) < tgt - 0.3) return false;
  }
  return true;
}
function fire(o, y, dx, dz, range, dmg, team, spreadDeg, color) {
  let a = Math.atan2(dx, dz) + (spreadDeg > 0 ? rnd(-spreadDeg, spreadDeg) * Math.PI / 180 : 0);
  const ux = Math.sin(a), uz = Math.cos(a);
  const ox = o.x + ux * 0.45, oz = o.z + uz * 0.45;
  let best = rayStatic(ox, oz, ux, uz, range), hit = null;
  if (team === 'E') {
    const rm = rayMine(ox, oz, ux, uz); if (rm.t < best) { best = rm.t; hit = rm.mine; }
    for (const b of OBB_CACHE) { const t2 = rayOBB(ox, oz, ux, uz, b.x, b.z, b.hx, b.hz, b.yaw); if (t2 < best) { best = t2; hit = b; } }
    for (const u of ENTS) {
      if (u.dead || u.team !== 'F' || !u.rad && u.kind !== 'truck') continue;
      const t3 = u.kind === 'truck' ? rayOBB(ox, oz, ux, uz, u.x, u.z, 1.2, 2.6, u.yaw) : rayCircle(ox, oz, ux, uz, u.x, u.z, u.rad + 0.08);
      if (t3 < best) { best = t3; hit = u; }
    }
  } else {
    for (const u of ENTS) { if (u.dead || u.team !== 'E' || u.drone) continue; const t3 = rayCircle(ox, oz, ux, uz, u.x, u.z, u.rad + 0.08); if (t3 < best) { best = t3; hit = u; } }
    // drones fly over rocks and trees: they can be hit even when the ground line is blocked
    for (const u of ENTS) { if (u.dead || !u.drone) continue; const t3 = rayCircle(ox, oz, ux, uz, u.x, u.z, u.rad); if (t3 < range && (hit ? t3 < best : true)) { best = t3; hit = u; } }
  }
  const ex = ox + ux * best, ez = oz + uz * best;
  const hy = hit ? (hit.drone ? hit.alt : hit.kind === 'mine' ? 1.6 : 1.1) : y * 0.6;
  FX.tracer(ox, y, oz, ex, hy, ez, color);
  if (best < range) FX.spark(ex, hy, ez);
  if (hit) damage(hit, dmg);
  return hit;
}
function explode(x, z, radius, dmg, team) {
  FX.fireball(x, z, radius); SFX.play('boom');
  if (SETTINGS.shake) G.shake = Math.max(G.shake, clamp(1.2 - Math.hypot(x - G.player.x, z - G.player.z) / 40, 0, 1) * 0.7);
  for (const h of ENTS) {
    if (h.dead || h.team === team || h.kind === 'mine' && team === 'F') continue;
    const d = distTo(h, { x, z });
    if (d > radius) continue;
    const fall = clamp(1 - d / (radius * 1.2), 0, 1);
    damage(h, dmg * lerp(0.35, 1, fall));
  }
  if (nearMine({ x, z })) addMorale(CFG.moraleExplosion);
}
function findNearest(p, range, team, filter) {
  let best = null, bd = range * range;
  for (const h of ENTS) {
    if (h.dead || h.team !== team || (filter && !filter(h))) continue;
    const d = (h.x - p.x) ** 2 + (h.z - p.z) ** 2;
    if (d < bd) { bd = d; best = h; }
  }
  return best;
}

// ----- waves -----
function buildWave(w) {
  const orders = [], both = w >= CFG.bothSidesFrom, desertOnly = !both && w % 2 === 1;
  for (const type of ENEMY_ORDER) {
    const s = CFG.enemies[type]; if (w < s.first) continue;
    const n = Math.floor(s.base + s.per * (w - s.first));
    for (let i = 0; i < n; i++) {
      let at, side;
      if (type === 'ambusher') { at = pick(MAP.roadSpawns); side = 'road'; }
      else if (type === 'rifleman' && w >= CFG.roadFrom && i % 4 === 3) { at = pick(MAP.roadSpawns); side = 'road'; }
      else if (both) { side = Math.random() < 0.5 ? 'desert' : 'forest'; at = pick(side === 'desert' ? MAP.desertSpawns : MAP.forestSpawns); }
      else { side = desertOnly ? 'desert' : 'forest'; at = pick(side === 'desert' ? MAP.desertSpawns : MAP.forestSpawns); }
      orders.push({ type, at, side });
    }
  }
  for (let i = orders.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [orders[i], orders[j]] = [orders[j], orders[i]]; }
  return orders;
}
function sidesOf(orders) { const s = []; for (const k of ['desert', 'forest', 'road']) if (orders.some(o => o.side === k)) s.push(k); return s; }
function sideCentre(side) { const a = side === 'desert' ? MAP.desertSpawns : side === 'forest' ? MAP.forestSpawns : MAP.roadSpawns; return { x: a.reduce((s, p) => s + p.x, 0) / a.length, z: a.reduce((s, p) => s + p.z, 0) / a.length }; }
function launchWave() {
  G.wave++; G.countdown = CFG.waveInterval; G.warned10 = false;
  const list = G.nextOrders || buildWave(G.wave);
  G.nextOrders = buildWave(G.wave + 1);
  G.waveLeft[G.wave] = list.length;
  const sides = sidesOf(list);
  UI.msg(`WAVE ${G.wave}: ${list.length} raiders from ${sides.join(' + ')}!`, 'bad');
  UI.banner(`Wave ${G.wave}`, `${list.length} raiders · ${sides.join(' + ')}`);
  for (const s of sides) UI.threat(sideCentre(s), 8);
  SFX.play('wave');
  const hpMult = 1 + CFG.hpGrowth * (G.wave - 1);
  list.forEach((o, i) => G.spawnQueue.push({ at: G.time + i * CFG.spawnInterval, o, hpMult, wave: G.wave }));
  G.spawning++;
}
function spawnEnemy(q) {
  const { o, hpMult, wave } = q, s = CFG.enemies[o.type];
  const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * 4;
  const isDrone = o.type === 'drone', c = isDrone ? buildDrone() : buildEnemy(o.type); R.scene.add(c.root);
  const e = addEnt({ kind: 'enemy', team: 'E', type: o.type, st: s, x: o.at.x + Math.cos(a) * r, z: o.at.z + Math.sin(a) * r, rad: isDrone ? 0.75 : o.type === 'heavy' ? 0.55 : 0.42,
    hp: s.hp * hpMult, max: s.hp * hpMult, armor: s.armor, char: isDrone ? null : c, drone: isDrone ? c : null, alt: isDrone ? 6 : 0, obj: c.root, target: null, nextRetarget: 0, nextAttack: G.time + rnd(0.5, s.interval + 0.5), lastShot: -100, hidden: false, wave, side: Math.random() < 0.5 ? 1 : -1, ang: 0 });
  if (!isDrone) resolve(e);
  let best = MAP.ambush[0]; for (const p of MAP.ambush) if (dist(p, e) < dist(best, e)) best = p; e.ambush = best;
}
function onEnemyDied(e) {
  const left = (G.waveLeft[e.wave] || 0) - 1; G.waveLeft[e.wave] = left;
  if (left === 0 && G.state === 'playing') { G.wavesBeaten = Math.max(G.wavesBeaten, e.wave); addMorale(CFG.moraleWave); UI.msg(`Wave ${e.wave} beaten! Morale up.`, 'good'); SFX.play('coins'); }
}

// ----- trucks: one truck brings the ordered food in and takes the gold out -----
function sendTruck() {
  const t = buildTruck(); R.scene.add(t.root);
  const p = MAP.road;
  const e = addEnt({ kind: 'truck', team: 'F', x: p[0].x, z: p[0].z, hp: CFG.truckHealth, max: CFG.truckHealth, obj: t.root, mdl: t, idx: 1, leaving: false, loading: false, loadT: 0, cargo: 0, food: G.pendingFood * CFG.foodPerOrder, yaw: Math.atan2(p[1].x - p[0].x, p[1].z - p[0].z), hx: 1.2, hz: 2.6 });
  G.pendingFood = 0; t.food.visible = e.food > 0;
  return e;
}
function updateTruck(e, dt) {
  if (e.loading) { e.loadT -= dt; if (e.loadT <= 0) finishLoading(e); return; }
  const p = MAP.road, tg = p[e.idx], dx = tg.x - e.x, dz = tg.z - e.z, d = Math.hypot(dx, dz), step = CFG.truckSpeed * dt;
  if (d <= step) {
    e.x = tg.x; e.z = tg.z;
    if (!e.leaving) { if (e.idx === p.length - 1) { e.loading = true; e.loadT = CFG.truckLoadTime; UI.msg(e.food > 0 ? 'Truck arrived: unloading food, loading gold.' : 'Truck arrived: loading gold.', 'info'); } else e.idx++; }
    else { if (e.idx === 0) { leaveMap(e); return; } e.idx--; }
  } else {
    e.x += dx / d * step; e.z += dz / d * step;
    const want = Math.atan2(dx, dz); let diff = want - e.yaw; diff = Math.atan2(Math.sin(diff), Math.cos(diff)); e.yaw += diff * Math.min(1, 6 * dt);
  }
}
function finishLoading(e) {
  e.loading = false; e.leaving = true; e.idx = MAP.road.length - 2;
  // food off
  const food = e.food; e.food = 0; e.mdl.food.visible = false;
  if (food > 0) { G.food += food; addMorale(CFG.moraleFood); UI.msg(`Food delivered: +${food} food. Morale up!`, 'good'); }
  else UI.msg(`No food on this truck: order food (${keyLabel('food')}) for the next one.`, 'warn');
  // gold on
  e.cargo = G.goldWaiting; G.goldWaiting = 0;
  const value = Math.round(e.cargo * CFG.goldValue);
  e.mdl.gold.visible = e.cargo > 0;
  UI.msg(e.cargo > 0 ? `Truck loaded ${e.cargo.toFixed(0)} gold ($${value}). Protect it until it leaves!` : 'Truck left with no gold. Dig more!', e.cargo > 0 ? 'info' : 'warn');
}
function leaveMap(e) {
  if (e.cargo > 0) { const v = Math.round(e.cargo * CFG.goldValue); G.money += v; G.goldShipped += v; UI.msg(`Truck got through: +$${v}`, 'good'); SFX.play('coins'); }
  e.dead = true; R.scene.remove(e.obj); truckGone(e);
}
function onTruckDestroyed(e) {
  addMorale(CFG.moraleTruckLost);
  if (!e.leaving) UI.msg(e.food > 0 ? `Truck destroyed: ${e.food} food lost!` : 'Truck destroyed before reaching the mine!', 'bad');
  else UI.msg(e.cargo > 0 ? `Truck destroyed: ${e.cargo.toFixed(0)} gold lost!` : 'Truck destroyed on its way out.', 'bad');
  truckGone(e);
}
function truckGone(e) {
  if (e === G.truck) { G.truck = null; G.truckIn = CFG.truckInterval; }
}

// ----- units -----
function minerToPile(e) {
  e.mine = workMine(e) || e.mine;
  const m = e.mine;
  e.pile = pick(m.digSpots); e.state = 'toPile';
  if (!m.main) { e.dest = freeSpot(e.pile.x + rnd(-0.5, 0.5), e.pile.z + rnd(-0.4, 0.2), 0.45); return; }
  const a = Math.random() * 6.28, r = Math.random() * 1.5, tx = m.entrance.x - e.pile.x, tz = m.entrance.z - e.pile.z, l = Math.hypot(tx, tz);
  e.dest = freeSpot(e.pile.x + Math.cos(a) * r + tx / l * 1.8, e.pile.z + Math.sin(a) * r + tz / l * 1.8, 0.5);
}
function updateMiner(e, dt) {
  switch (e.state) {
    case 'toPile': if (navTo(e, e.dest.x, e.dest.z, e.walk, dt, 0.4)) { e.state = 'dig'; e.timer = CFG.digTime / Math.max(0.1, e.dig); } break;
    case 'dig':
      e.timer -= dt; e.moving = false; e.ang += Math.sin(G.time * 12) * 0.7 * dt;
      if (e.timer <= 0) { e.carried = CFG.goldPerTrip * moraleDig() * mineDig(e.mine); e.char.carry.visible = true; e.state = 'ret'; e.dest = freeSpot(e.mine.pile.x, e.mine.pile.z, 0.45); }
      break;
    case 'ret':
      if (navTo(e, e.dest.x, e.dest.z, e.walk, dt, 0.5)) { G.goldWaiting += e.carried; e.carried = 0; e.char.carry.visible = false; minerToPile(e); }
      break;
    case 'hide':
      e.timer -= dt; if (e.mine.dead) { minerToPile(e); break; } navTo(e, e.mine.entrance.x, e.mine.entrance.z - 0.5, e.walk * 1.5, dt, 0.6);
      if (e.timer <= 0 && G.time - e.lastDmg > 4) { if (e.carried > 0) { e.state = 'ret'; e.dest = freeSpot(e.mine.pile.x, e.mine.pile.z, 0.45); } else minerToPile(e); }
      break;
  }
}
const isUnitOrStructure = h => h.kind === 'player' || h.kind === 'soldier' || h.kind === 'miner' || h.kind === 'tower' || h.kind === 'truck';
function enemyVisible(h) { return h.team !== 'E' || !h.hidden; }
function findTargetInRange(e) {
  let best = null, bd = e.range;
  for (const h of ENTS) {
    if (h.dead || h.team !== 'E' || h.hidden) continue;
    const d = Math.hypot(h.x - e.x, h.z - e.z) - (h.drone ? 3 : 0); if (d >= bd) continue;
    if (!lineOfSight(e.x, e.z, h, 'F')) continue;
    best = h; bd = d;
  }
  return best;
}
function findTargetAuto(e) {
  const r = findTargetInRange(e); if (r) return r;
  let best = null, bd = CFG.soldierDetect; const leash = CFG.soldierLeash + e.range;
  for (const h of ENTS) {
    if (h.dead || h.team !== 'E' || h.hidden) continue;
    const d = Math.hypot(h.x - e.x, h.z - e.z); if (d >= bd) continue;
    if (Math.hypot(h.x - e.home.x, h.z - e.home.z) > leash) continue;
    best = h; bd = d;
  }
  return best;
}
function orderMove(e, x, z) {
  if (e.kind !== 'soldier') return;
  const p = freeSpot(clamp(x, -MAP.half, MAP.half), clamp(z, -MAP.half, MAP.half), 0.45);
  e.hold = p; e.mode = 'move'; e.respondTo = null;
  UI.msg('Soldier moving — he will hold that position.', 'info');
}
function releaseSoldier(e) {
  if (!e || e.kind !== 'soldier') { UI.msg('Select a soldier to release him.', 'warn'); return; }
  if (e.mode === 'auto') { UI.msg('This soldier is already autonomous.', 'info'); return; }
  e.mode = 'auto'; setAnchor(e, e.hold.x, e.hold.z); e.respondTo = null;
  UI.msg('Soldier released — he will patrol around this spot and fight on his own.', 'info');
}
function updateShooter(e, dt) {
  const isTower = e.kind === 'tower';
  if (G.time >= e.nextRetarget || !e.target || e.target.dead || e.target.hidden) {
    e.nextRetarget = G.time + 0.3;
    e.target = e.mode === 'auto' && !isTower ? findTargetAuto(e) : findTargetInRange(e);
  }
  let canShoot = false, d = 0;
  const t = e.target;
  if (t) { d = Math.hypot(t.x - e.x, t.z - e.z); canShoot = d <= e.range && lineOfSight(e.x, e.z, t, 'F'); }
  if (!isTower) {
    if (e.mode === 'move') { if (navTo(e, e.hold.x, e.hold.z, CFG.soldierSpeed, dt, 0.5)) e.mode = 'hold'; }
    else if (e.mode === 'hold') { if (Math.hypot(e.x - e.hold.x, e.z - e.hold.z) > 1.5) navTo(e, e.hold.x, e.hold.z, CFG.soldierSpeed, dt, 0.4); else e.moving = false; }
    else {
      // autonomous: patrol the camp, answer attacks, chase raiders it spots
      const leash = CFG.soldierLeash;
      if (t && canShoot) { e.moving = false; e.task = 'fight'; e.patrol = null; }
      else if (t && Math.hypot(t.x - e.home.x, t.z - e.home.z) < leash + e.range) {
        e.task = 'fight';
        let tx = t.x, tz = t.z; const fx = tx - e.home.x, fz = tz - e.home.z, fl = Math.hypot(fx, fz);
        if (fl > leash) { tx = e.home.x + fx / fl * leash; tz = e.home.z + fz / fl * leash; }
        navTo(e, tx, tz, CFG.soldierSpeed, dt, 0.5);
      } else patrol(e, dt);
    }
  }
  if (canShoot) {
    e.ang = Math.atan2(t.x - e.x, t.z - e.z);
    if (G.time >= e.nextShot) {
      const rate = fireMult();
      e.nextShot = G.time + e.interval / Math.max(0.1, rate);
      fire(e, isTower ? e.mdl.topY(e.level) - 0.4 : 1.3, t.x - e.x, t.z - e.z, e.range + 2, e.dmg, 'F', e.spread * spreadMult(), isTower ? '#ffb24d' : '#a6ff8a');
      SFX.play(isTower ? 'tower' : 'shot', 0.5);
    }
  }
}
// Each soldier patrols a small loop around his own post. When something is attacked,
// only the one or two closest free soldiers go to help; the others keep their posts.
function markHotspot(x, z) {
  let h = G.hotspots.find(h => Math.hypot(h.x - x, h.z - z) < 8);
  if (h) h.until = G.time + 10; else { h = { x, z, until: G.time + 10 }; G.hotspots.push(h); }
  const busy = ENTS.filter(s => !s.dead && s.kind === 'soldier' && s.respondTo === h).length;
  if (busy >= 2) return;
  const free = ENTS.filter(s => !s.dead && s.kind === 'soldier' && s.mode === 'auto' && !s.respondTo && Math.hypot(s.x - x, s.z - z) < 40)
    .sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
  for (const s of free.slice(0, 2 - busy)) { s.respondTo = h; s.patrol = null; s.target = null; s.nextRetarget = 0; }
}
function setAnchor(e, x, z) {
  e.anchor = { x, z }; e.home = { x, z }; e.patrol = null;
  e.loopR = rnd(2.5, 5); e.loopA = Math.random() * Math.PI * 2; e.loopDir = Math.random() < 0.5 ? 1 : -1;
}
function patrol(e, dt) {
  if (!e.anchor) setAnchor(e, e.x, e.z);
  const h = e.respondTo;
  if (h && (h.until < G.time || !G.hotspots.includes(h))) { e.respondTo = null; e.patrol = null; }
  if (e.respondTo) {
    e.task = 'respond'; e.home = { x: h.x, z: h.z };
    if (!e.patrol) e.patrol = freeSpot(h.x + rnd(-3, 3), h.z + rnd(-3, 3), 0.45);
    if (navTo(e, e.patrol.x, e.patrol.z, CFG.soldierSpeed, dt, 1)) e.moving = false;
    return;
  }
  e.task = 'patrol'; e.home = e.anchor;
  if (!e.patrol) {
    e.loopA += e.loopDir * rnd(0.9, 1.4);
    e.patrol = freeSpot(e.anchor.x + Math.cos(e.loopA) * e.loopR, e.anchor.z + Math.sin(e.loopA) * e.loopR, 0.45);
    e.patrolWait = Math.random() < 0.35 ? rnd(1.5, 3.5) : 0.2;
  }
  if (navTo(e, e.patrol.x, e.patrol.z, CFG.soldierSpeed * 0.45, dt, 0.4)) {
    e.moving = false; e.patrolWait -= dt;
    if (e.patrolWait <= 0) e.patrol = null;
  }
}
function chooseEnemyTarget(e) {
  const s = e.st;
  const bar = findNearest(e, 2.8, 'F', h => h.kind === 'barricade'); if (bar) return bar;
  if (e.type === 'raider') { const m = findNearest(e, 200, 'F', h => h.kind === 'miner'); if (m) return m; }
  if (e.type === 'ambusher') { const tr = findNearest(e, 200, 'F', h => h.kind === 'truck'); if (tr) return tr; return findNearest(e, s.aggro, 'F', isUnitOrStructure); }
  if (e.type === 'grenadier') {
    const st = findNearest(e, s.aggro * 1.3, 'F', h => h.kind === 'barricade' || h.kind === 'tower'); if (st) return st;
    let best = null, bc = 1;
    for (const h of ENTS) {
      if (h.dead || h.team !== 'F' || !isUnitOrStructure(h) || dist(h, e) > s.aggro) continue;
      let c = 0; for (const o of ENTS) if (!o.dead && o.team === 'F' && isUnitOrStructure(o) && dist(o, h) < 4.5) c++;
      if (c > bc || !best) { bc = c; best = h; }
    }
    if (best) return best;
  }
  const n = findNearest(e, s.aggro, 'F', isUnitOrStructure); if (n) return n;
  let best = null, bd = Infinity; for (const m of mines()) { const d = distTo(m, e); if (d < bd) { bd = d; best = m; } } return best;
}
function updateEnemy(e, dt) {
  if (e.drone) return updateDrone(e, dt);
  const s = e.st;
  // forest concealment
  if ((e._cc = (e._cc || 0) - dt) <= 0) {
    e._cc = 0.2; let hidden = false;
    if (e.x > CFG.forestX && G.time - e.lastShot > CFG.forestRevealShot) {
      hidden = true; const r = CFG.forestReveal;
      if (Math.hypot(G.player.x - e.x, G.player.z - e.z) < r) hidden = false;
      else for (const f of ENTS) if (!f.dead && (f.kind === 'soldier' || f.kind === 'tower') && Math.hypot(f.x - e.x, f.z - e.z) < r * (f.kind === 'tower' ? 1.4 : 1)) { hidden = false; break; }
    }
    e.hidden = hidden;
  }
  if (G.time >= e.nextRetarget || !e.target || e.target.dead) { e.nextRetarget = G.time + 0.4; e.target = chooseEnemyTarget(e); }
  const t = e.target;
  if (!t) { navTo(e, e.ambush.x, e.ambush.z, s.speed, dt, 1); return; }
  const cp = closest(t, e.x, e.z), d = Math.hypot(cp.x - e.x, cp.z - e.z);
  const los = e.type === 'grenadier' || e.type === 'raider' || lineOfSight(e.x, e.z, t, 'E');
  if (d <= s.range && los) {
    e.moving = false; e.ang = Math.atan2(cp.x - e.x, cp.z - e.z);
    if (G.time >= e.nextAttack) {
      e.nextAttack = G.time + s.interval * rnd(0.85, 1.15); e.lastShot = G.time;
      if (e.type === 'raider') { damage(t, s.dmg); FX.spark(cp.x, 1.1, cp.z); SFX.play('hit', 0.6); }
      else if (e.type === 'grenadier') G.grenades.push(FX.grenade(e.x, e.z, cp.x + rnd(-1.2, 1.2), cp.z + rnd(-1.2, 1.2), CFG.grenadeFlight, s.dmg));
      else {
        const aimx = t.kind === 'mine' ? cp.x : t.x, aimz = t.kind === 'mine' ? cp.z : t.z;
        fire(e, 1.3, aimx - e.x, aimz - e.z, s.range + 4, s.dmg, 'E', s.spread, e.type === 'heavy' ? '#ff4a33' : '#ff7359');
        SFX.play('eshot', 0.45);
      }
    }
  } else navTo(e, cp.x, cp.z, s.speed, dt, 0.3, t);
}

// ----- player -----
const INPUT = { keys: new Set(), fire: false, mx: 0, my: 0, joy: { x: 0, y: 0 }, firePtr: null };
function updatePlayer(p, dt) {
  const k = INPUT.keys;
  let ix = 0, iy = 0;
  if (k.has(BIND.up)) iy += 1; if (k.has(BIND.down)) iy -= 1; if (k.has(BIND.right)) ix += 1; if (k.has(BIND.left)) ix -= 1;
  ix += INPUT.joy.x; iy += INPUT.joy.y;
  // camera yaw 45°: forward = NE, right = SE (Unity space)
  let mx = (iy + ix) * Math.SQRT1_2, mz = (iy - ix) * Math.SQRT1_2; const ml = Math.hypot(mx, mz);
  if (ml > 0) { mx /= Math.max(1, ml); mz /= Math.max(1, ml); p.x += mx * CFG.playerSpeed * dt; p.z += mz * CFG.playerSpeed * dt; p.moving = true; } else p.moving = false;
  resolve(p, MAP.half);
  p.ang = Math.atan2(G.aim.x - p.x, G.aim.z - p.z);
  if (p.reloadUntil && G.time >= p.reloadUntil) { p.reloadUntil = 0; p.ammo = CFG.playerMag; }
  if ((INPUT.fire || performance.now() < (INPUT.fireUntil || 0)) && !G.build && !p.reloadUntil && p.ammo > 0 && G.time >= p.nextShot) {
    p.nextShot = G.time + CFG.playerFireInterval; p.ammo--; G.shots++;
    fire(p, 1.3, G.aim.x - p.x, G.aim.z - p.z, CFG.playerRange, CFG.playerDamage, 'F', CFG.playerSpread, '#fff36a');
    SFX.play('shot');
    if (SETTINGS.shake) G.shake = Math.max(G.shake, 0.05);
  }
  if (p.ammo <= 0 && !p.reloadUntil) p.reloadUntil = G.time + CFG.playerReload;
  if (G.time - p.lastDmg > 5) p.hp = Math.min(p.max, p.hp + CFG.playerRegen * dt);
}
function reload() { const p = G.player; if (!p.reloadUntil && p.ammo < CFG.playerMag) p.reloadUntil = G.time + CFG.playerReload; }

// ----- building -----
const BUILD_TYPES = ['barricade', 'soldier', 'tower', 'mine'];
const BUILD_COST = { barricade: () => CFG.barricadeCost, soldier: () => CFG.soldierCost, tower: () => CFG.towerCost, mine: () => mineCost() };
function placement() {
  const p = G.player, t = G.build;
  let x = G.aim.x, z = G.aim.z; const fx = x - p.x, fz = z - p.z, fl = Math.hypot(fx, fz);
  if (fl > CFG.buildRange) { x = p.x + fx / fl * CFG.buildRange; z = p.z + fz / fl * CFG.buildRange; }
  const ax = x - MAP.mineCenter.x, az = z - MAP.mineCenter.z;
  const yaw = t === 'mine' ? 0 : (Math.hypot(ax, az) > 0.3 ? Math.atan2(ax, az) : 0) + G.buildYaw;
  let ok = Math.abs(x) < MAP.half && Math.abs(z) < MAP.half && G.money >= BUILD_COST[t]();
  const hx = t === 'barricade' ? 1.6 : t === 'tower' ? 1.3 : t === 'mine' ? 6.1 : 0.45, hz = t === 'barricade' ? 0.45 : t === 'tower' ? 1.3 : t === 'mine' ? 4.1 : 0.45;
  if (ok && t === 'mine') {
    // room for the mine, the buildings its upgrades add (west and east) and the yard in front of the entrance
    for (let i = -11; i <= 12.5 && ok; i += 1.5) for (let j = -8.5; j <= 4.5 && ok; j += 1.5) {
      const px = x + i, pz = z + j; if (Math.abs(px) > MAP.half || Math.abs(pz) > MAP.half || inMineRect(px, pz, 1.5) || nearRoad({ x: px, z: pz }, 4) || pointBlocked(px, pz, 0.3, null, true)) ok = false;
    }
  }
  if (ok) {
    // sample the footprint
    const c = Math.cos(yaw), s = Math.sin(yaw);
    for (let i = -1; i <= 1 && ok; i++) for (let j = -1; j <= 1 && ok; j++) {
      const lx = i * hx * 0.9, lz = j * hz * 0.9, px = x + lx * c + lz * s, pz = z - lx * s + lz * c;
      if (pointBlocked(px, pz, 0.2, null, t === 'mine')) ok = false;
    }
    if (ok) for (const u of ENTS) { if (u.dead || u === p || !u.rad) continue; const q = obbClosest(u.x, u.z, x, z, hx, hz, yaw); if (Math.hypot(q.x - u.x, q.z - u.z) < u.rad) { ok = false; break; } }
    if (ok) for (const u of ENTS) { if (u.dead || u.kind !== 'truck') continue; if (Math.hypot(u.x - x, u.z - z) < 3.5) { ok = false; break; } }
  }
  return { x, z, yaw, ok };
}
function tryPlace() {
  const t = G.build, pl = placement(), cost = BUILD_COST[t]();
  if (!pl.ok) { UI.msg(G.money < cost ? `Not enough money ($${cost}).` : "Can't build there.", 'warn'); SFX.play('deny'); return false; }
  if (!spend(cost, t)) return false;
  if (t === 'barricade') spawnBarricade(pl.x, pl.z, pl.yaw);
  else if (t === 'soldier') spawnSoldier(pl.x, pl.z);
  else if (t === 'mine') { clearTrees(pl.x - 12, pl.x + 13.5, pl.z - 9.5, pl.z + 5.5); NAV.dirty = true; const m = spawnSmallMine(pl.x, pl.z); spawnMiner(m); FX.upgrade(pl.x, pl.z, 6); G.maxMines = Math.max(G.maxMines || 1, mines().length); UI.msg(`New gold mine built, a new miner joins the crew. Your village has ${mines().length} mines.`, 'good'); return true; }
  else spawnTower(pl.x, pl.z, pl.yaw);
  SFX.play('buy'); FX.dust(pl.x, pl.z);
  UI.msg(`${t[0].toUpperCase() + t.slice(1)} placed (-$${cost}).`, 'good');
  return true;
}

// ----- main update -----
function step(dt) {
  if (G.state !== 'playing') return;
  G.time += dt;
  OBB_CACHE = obbEnts();
  // waves
  if (!G.tutorial) {
    G.countdown -= dt;
    if (G.countdown <= 10 && !G.warned10) {
      G.warned10 = true; const sides = sidesOf(G.nextOrders);
      UI.msg(`Wave ${G.wave + 1} incoming in 10 seconds from ${sides.join(' + ')}!`, 'warn'); SFX.play('alert');
      for (const s of sides) UI.threat(sideCentre(s), 10);
    }
    if (G.countdown <= 0) launchWave();
  }
  while (G.spawnQueue.length && G.spawnQueue[0].at <= G.time) { spawnEnemy(G.spawnQueue.shift()); if (!G.spawnQueue.length) G.spawning = 0; }
  // trucks
  if (!G.truck) { G.truckIn -= dt; if (G.truckIn <= 0) { const f = G.pendingFood; G.truck = sendTruck(); UI.msg(f > 0 ? 'Truck on the road with your food. It will take the gold back out.' : `Truck on the road to collect the gold. No food on board: order some (${keyLabel('food')}).`, f > 0 ? 'info' : 'warn'); } }
  // food & morale
  const eat = foodPerMin() / 60 * dt; G.food = Math.max(0, G.food - eat);
  if (G.food <= 0) { addMorale(-CFG.moraleStarve * dt); if (!G.starvingWarned) { G.starvingWarned = true; UI.alert(`FOOD RAN OUT! Morale is crashing — order food (${keyLabel('food')}).`); } }
  else {
    G.starvingWarned = false;
    const minLeft = G.food / Math.max(0.01, foodPerMin());
    if (minLeft < 1 && G.pendingFood === 0 && !(G.truck && G.truck.food > 0) && !G.foodLowWarned) { G.foodLowWarned = true; UI.alert(`Food is running out! Order food (${keyLabel('food')}).`, null, 'warn'); }
    if (minLeft > 1.5) G.foodLowWarned = false;
    const dm = G.morale - CFG.moraleTarget, mv = CFG.moraleDrift * dt; G.morale = Math.abs(dm) <= mv ? CFG.moraleTarget : G.morale - Math.sign(dm) * mv;
  }
  // entities
  updatePlayer(G.player, dt);
  for (const e of ENTS) {
    if (e.dead) continue;
    switch (e.kind) {
      case 'soldier': case 'tower': updateShooter(e, dt); break;
      case 'miner': updateMiner(e, dt); break;
      case 'enemy': updateEnemy(e, dt); break;
      case 'truck': updateTruck(e, dt); break;
    }
    if (G.state !== 'playing') return;
  }
  // grenades
  for (const g of G.grenades) if (FX.updateGrenade(g, dt)) explode(g.tx, g.tz, g.radius || CFG.grenadeRadius, g.dmg, 'E');
  G.grenades = G.grenades.filter(g => !g.done);
  // soft separation between walkers
  const walkers = ENTS.filter(e => !e.dead && e.rad && e.kind !== 'player' && !e.drone);
  for (let i = 0; i < walkers.length; i++) for (let j = i + 1; j < walkers.length; j++) {
    const a = walkers[i], b = walkers[j], dx = b.x - a.x, dz = b.z - a.z, m = a.rad + b.rad;
    if (Math.abs(dx) > m || Math.abs(dz) > m) continue;
    const d = Math.hypot(dx, dz);
    if (d < m && d > 1e-4) { const push = (m - d) * 0.5, ux = dx / d, uz = dz / d; a.x -= ux * push; a.z -= uz * push; b.x += ux * push; b.z += uz * push; }
  }
  ENTS = ENTS.filter(e => !e.dead || e.kind === 'player');
}

// ----- navigation: grid A* used only when a big obstacle (mine, its buildings, barricades, towers) is in the way -----
const NAV = { N: 212, off: 106, grid: null, dirty: true, g: null, f: null, came: null, stamp: null, closed: null, run: 0 };
function navRebuild() {
  OBB_CACHE = obbEnts();
  const N = NAV.N; if (!NAV.grid) { const n = N * N; NAV.grid = new Uint8Array(n); NAV.g = new Float32Array(n); NAV.came = new Int32Array(n); NAV.stamp = new Int32Array(n); NAV.closed = new Int32Array(n); }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) NAV.grid[j * N + i] = pointBlocked(i - NAV.off + 0.5, j - NAV.off + 0.5, 0.5) ? 1 : 0;
  NAV.dirty = false;
}
function segBlockedBig(ax, az, bx, bz, r, ignore) {
  const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz); if (L < 0.01) return false;
  const ux = dx / L, uz = dz / L;
  for (const m of MINE_RECTS) if (m.mine !== ignore && rayAABB(ax, az, ux, uz, m.x0 - r, m.x1 + r, m.z0 - r, m.z1 + r) < L) return true;
  for (const o of OBB_CACHE) if (o !== ignore && rayOBB(ax, az, ux, uz, o.x, o.z, o.hx + r, o.hz + r, o.yaw) < L) return true;
  return false;
}
function navLineClear(ax, az, bx, bz, skipStart = 0, skipEnd = 0) {
  const N = NAV.N, L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 0.35);
  for (let k = 1; k <= n; k++) {
    const t = k / n, d = t * L; if (d < skipStart || d > L - skipEnd) continue;
    const i = Math.floor(ax + (bx - ax) * t + NAV.off), j = Math.floor(az + (bz - az) * t + NAV.off);
    if (i < 0 || j < 0 || i >= N || j >= N || NAV.grid[j * N + i]) return false;
  }
  return true;
}
function findPath(sx, sz, tx, tz) {
  if (NAV.dirty) navRebuild();
  const N = NAV.N, grid = NAV.grid, run = ++NAV.run;
  const cell = (x, z) => [clamp(Math.floor(x + NAV.off), 0, N - 1), clamp(Math.floor(z + NAV.off), 0, N - 1)];
  const free = (i, j) => { if (!grid[j * N + i]) return j * N + i; for (let r = 1; r < 8; r++) for (let di = -r; di <= r; di++) for (let dj = -r; dj <= r; dj++) { const a = i + di, b = j + dj; if (a >= 0 && b >= 0 && a < N && b < N && !grid[b * N + a]) return b * N + a; } return -1; };
  const s = free(...cell(sx, sz)), t = free(...cell(tx, tz));
  if (s < 0 || t < 0) return null;
  const ti = t % N, tj = (t / N) | 0;
  const h = k => { const dx = Math.abs(k % N - ti), dz = Math.abs(((k / N) | 0) - tj); return dx + dz - 0.59 * Math.min(dx, dz); };
  const heap = [], fs = [];
  const push = (k, f) => { heap.push(k); fs.push(f); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (fs[p] <= fs[i]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; [fs[p], fs[i]] = [fs[i], fs[p]]; i = p; } };
  const pop = () => { const top = heap[0], lk = heap.pop(), lf = fs.pop(); if (heap.length) { heap[0] = lk; fs[0] = lf; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && fs[l] < fs[m]) m = l; if (r < heap.length && fs[r] < fs[m]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; [fs[m], fs[i]] = [fs[i], fs[m]]; i = m; } } return top; };
  NAV.stamp[s] = run; NAV.g[s] = 0; NAV.came[s] = -1; push(s, h(s));
  let found = false, iter = 0;
  while (heap.length && iter++ < 24000) {
    const k = pop(); if (k === t) { found = true; break; }
    if (NAV.closed[k] === run) continue; NAV.closed[k] = run;
    const i = k % N, j = (k / N) | 0;
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      if (!di && !dj) continue; const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= N || b >= N) continue;
      const nk = b * N + a; if (grid[nk] || NAV.closed[nk] === run) continue;
      if (di && dj && (grid[j * N + a] || grid[b * N + i])) continue;
      const ng = NAV.g[k] + (di && dj ? 1.414 : 1);
      if (NAV.stamp[nk] !== run || ng < NAV.g[nk]) { NAV.stamp[nk] = run; NAV.g[nk] = ng; NAV.came[nk] = k; push(nk, ng + h(nk)); }
    }
  }
  if (!found) return null;
  const pts = []; for (let k = t; k !== -1; k = NAV.came[k]) pts.push({ x: k % N - NAV.off + 0.5, z: ((k / N) | 0) - NAV.off + 0.5 });
  pts.reverse(); pts.push({ x: tx, z: tz });
  const out = []; let cx = sx, cz = sz, i = 0;
  while (i < pts.length - 1) { let k = pts.length - 1; while (k > i + 1 && !navLineClear(cx, cz, pts[k].x, pts[k].z)) k--; out.push(pts[k]); cx = pts[k].x; cz = pts[k].z; i = k; }
  return out;
}
// Walk to a point, contouring anything in the way: straight line when it is clear,
// otherwise a grid path around rocks, trees, mines, barricades and towers.
function navTo(e, tx, tz, speed, dt, stop = 0.05, ignore) {
  if (NAV.dirty) navRebuild();
  const retarget = e._ntx === undefined || Math.hypot(e._ntx - tx, e._ntz - tz) > 1.5;
  if (retarget || G.time > (e._nchk || 0)) {
    e._nchk = G.time + 0.3;
    const d = Math.hypot(tx - e.x, tz - e.z);
    e._needPath = (e._stuckUntil || 0) > G.time || segBlockedBig(e.x, e.z, tx, tz, e.rad + 0.15, ignore) || !navLineClear(e.x, e.z, tx, tz, 0.7, Math.min(d, 1.3));
    if (retarget) { e._ntx = tx; e._ntz = tz; e.path = null; e._bestD = Infinity; e._bestT = G.time; }
  }
  // stuck detection: no real progress towards the goal for 1.5 s -> force a fresh grid path
  const dNow = Math.hypot(tx - e.x, tz - e.z);
  if (dNow < (e._bestD ?? Infinity) - 0.5) { e._bestD = dNow; e._bestT = G.time; }
  else if (dNow > stop + 0.6 && G.time - (e._bestT ?? G.time) > 1.5) { e._stuckUntil = G.time + 4; e._needPath = true; e.path = null; e._bestT = G.time; e.side = -(e.side || 1); }
  if (!e._needPath) { e.path = null; return moveToward(e, tx, tz, speed, dt, stop); }
  if (!e.path || G.time > (e.pathT || 0)) { e.path = findPath(e.x, e.z, tx, tz); e.pathT = G.time + 2.5; }
  if (!e.path || !e.path.length) return moveToward(e, tx, tz, speed, dt, stop);
  while (e.path.length > 1 && Math.hypot(e.path[0].x - e.x, e.path[0].z - e.z) < 0.7) e.path.shift();
  if (e.path.length === 1) return moveToward(e, tx, tz, speed, dt, stop);
  moveToward(e, e.path[0].x, e.path[0].z, speed, dt, 0.05);
  return false;
}

// ----- drones: fly over everything, hover above a target and drop a bomb -----
function updateDrone(e, dt) {
  const s = e.st; e.hidden = false;
  if (G.time >= (e.nextRetarget || 0) || !e.target || e.target.dead) {
    e.nextRetarget = G.time + 0.6;
    let best = null, bd = s.aggro;
    for (const h of ENTS) {
      if (h.dead || h.team !== 'F' || !(h.kind === 'miner' || h.kind === 'tower' || h.kind === 'mine' || h.kind === 'truck' || h.kind === 'soldier')) continue;
      const d = distTo(h, e) - (h.kind === 'miner' || h.kind === 'mine' ? 8 : 0);
      if (d < bd) { bd = d; best = h; }
    }
    e.target = best || (G.player.dead ? null : G.player);
  }
  const t = e.target; if (!t) return;
  const cp = closest(t, e.x, e.z), dx = cp.x - e.x, dz = cp.z - e.z, d = Math.hypot(dx, dz);
  e.alt = 6 + Math.sin(G.time * 3 + e.id) * 0.25;
  if (d > 0.6) { const st = Math.min(d, s.speed * dt); e.x += dx / d * st; e.z += dz / d * st; e.ang = Math.atan2(dx, dz); }
  for (const o of ENTS) if (o !== e && o.drone && !o.dead) { const ox = e.x - o.x, oz = e.z - o.z, od = Math.hypot(ox, oz); if (od < 1.6 && od > 0.01) { e.x += ox / od * (1.6 - od) * 0.5; e.z += oz / od * (1.6 - od) * 0.5; } }
  if (d <= s.range && G.time >= e.nextAttack) {
    e.nextAttack = G.time + s.interval * rnd(0.85, 1.15); e.lastShot = G.time;
    G.grenades.push(FX.dropBomb(e.x, e.z, e.alt - 0.3, 0.75, s.dmg, 3.2));
  }
}

// ----- healing for money -----
function useMedkit() {
  const p = G.player;
  if (p.hp >= p.max - 0.5) { UI.msg('You are already at full health.', 'info'); return; }
  if (!spend(CFG.medkitCost, 'a medkit')) return;
  p.hp = Math.min(p.max, p.hp + CFG.medkitHeal); FX.upgrade(p.x, p.z, 0.8); SFX.play('buy');
  UI.msg(`Medkit used: +${CFG.medkitHeal} health (-$${CFG.medkitCost}).`, 'good');
}
const isLiving = e => e.kind === 'soldier' || e.kind === 'miner' || e.kind === 'player';
function healCost(e) { return e.hp >= e.max - 0.5 ? 0 : Math.max(5, Math.ceil((e.max - e.hp) * (isLiving(e) ? CFG.healRate : CFG.repairRate))); }
function healUnit(e) {
  if (!e || e.dead) return;
  const c = healCost(e); if (!c) { UI.msg(`${nameOf(e)} is already at full health.`, 'info'); return; }
  if (!spend(c, isLiving(e) ? 'healing' : 'repairs')) return;
  e.hp = e.max; FX.upgrade(e.x, e.z, e.kind === 'mine' ? 5 : e.kind === 'tower' ? 2 : 1); SFX.play('buy');
  UI.msg(`${nameOf(e)} ${isLiving(e) ? 'healed' : 'repaired'} (-$${c}).`, 'good');
}

// ----- pick-ups dropped by raiders -----
function dropPickup(e) {
  if (Math.random() > 0.4) return;
  const r = Math.random(), type = r < 0.55 ? 'coins' : r < 0.8 ? 'medkit' : 'food';
  const m = buildPickup(type); R.scene.add(m.root);
  const p = { type, x: e.x, z: e.z, mdl: m, mesh: m.root, life: 30, value: type === 'coins' ? Math.round(10 + G.wave * 1.5 + rnd(0, 10)) : 0 };
  if (e.drone) { p.x += rnd(-1, 1); p.z += rnd(-1, 1); }
  m.root.position.set(p.x, 0, -p.z); G.pickups.push(p);
}
function updatePickups(dt) {
  const pl = G.player;
  for (const p of G.pickups) {
    p.life -= dt;
    p.mdl.g.rotation.y += dt * 2; p.mdl.g.position.y = 0.6 + Math.sin(G.time * 4 + p.x) * 0.15;
    p.mesh.visible = p.life > 5 || Math.sin(G.time * 18) > 0;
    const d = Math.hypot(pl.x - p.x, pl.z - p.z);
    if (d < 3.2 && !pl.dead) { const k = Math.min(1, dt * 8 / Math.max(d, 0.3)); p.x += (pl.x - p.x) * k; p.z += (pl.z - p.z) * k; }
    p.mesh.position.set(p.x, 0, -p.z);
    if (d < 1.1) {
      p.life = 0;
      if (p.type === 'coins') { G.money += p.value; UI.msg(`Picked up $${p.value}.`, 'good'); SFX.play('coins'); }
      else if (p.type === 'medkit') { pl.hp = Math.min(pl.max, pl.hp + 35); UI.msg('Picked up a medkit: +35 health.', 'good'); SFX.play('buy'); }
      else { G.food += 8; UI.msg('Picked up a food crate: +8 food.', 'good'); SFX.play('buy'); }
      UI.pickText(p);
    }
    if (p.life <= 0) R.scene.remove(p.mesh);
  }
  G.pickups = G.pickups.filter(p => p.life > 0);
}
