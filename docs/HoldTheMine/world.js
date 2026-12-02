'use strict';
// ===== Static world: ground, road, desert rocks, a lighter forest, ore piles (layout from HoldTheMineBuilder.cs) =====
const CIRCLES = [];              // static colliders {x,z,r}
const GRID = new Map(); const CELL = 8;
function gkey(cx, cz) { return cx * 1000 + cz; }
function addCircle(x, z, r) {
  const c = { x, z, r }; CIRCLES.push(c);
  const x0 = Math.floor((x - r) / CELL), x1 = Math.floor((x + r) / CELL), z0 = Math.floor((z - r) / CELL), z1 = Math.floor((z + r) / CELL);
  for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) { const k = gkey(i, j); if (!GRID.has(k)) GRID.set(k, []); GRID.get(k).push(c); }
  return c;
}
function removeCircle(c) {
  const i = CIRCLES.indexOf(c); if (i >= 0) CIRCLES.splice(i, 1);
  for (const a of GRID.values()) { const k = a.indexOf(c); if (k >= 0) a.splice(k, 1); }
}
// building a mine clears the forest under it; a new game puts the trees back
const CLEARED = [];
function clearTrees(x0, x1, z0, z1) {
  let n = 0;
  for (const t of WORLD.trees) if (!t.cut && t.x > x0 && t.x < x1 && t.z > z0 && t.z < z1) { t.cut = true; t.g.visible = false; removeCircle(t.c); CLEARED.push(t); n++; }
  return n;
}
function restoreTrees() {
  for (const t of CLEARED) { t.cut = false; t.g.visible = true; t.c = addCircle(t.x, t.z, 0.38); }
  CLEARED.length = 0;
}
function circlesNear(x, z, r, out) {
  out.length = 0;
  const x0 = Math.floor((x - r) / CELL), x1 = Math.floor((x + r) / CELL), z0 = Math.floor((z - r) / CELL), z1 = Math.floor((z + r) / CELL);
  for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) { const a = GRID.get(gkey(i, j)); if (a) for (const c of a) if (!out.includes(c)) out.push(c); }
  return out;
}
const _near = [];
function nearRoad(p, d) {
  const R = MAP.road;
  for (let i = 0; i < R.length - 1; i++) {
    const a = R[i], b = R[i + 1], abx = b.x - a.x, abz = b.z - a.z, L = abx * abx + abz * abz;
    const t = clamp(((p.x - a.x) * abx + (p.z - a.z) * abz) / L, 0, 1);
    if (Math.hypot(p.x - (a.x + abx * t), p.z - (a.z + abz * t)) < d) return true;
  }
  return Math.abs(p.x) < 6 && p.z > -9 && p.z < 1;
}
const nearAny = (p, arr, d) => arr.some(q => Math.hypot(p.x - q.x, p.z - q.z) < d);

const WORLD = {};
function buildWorld() {
  _seed = 1337;
  const root = new THREE.Group(); R.scene.add(root); WORLD.root = root;
  // ground
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), mat('#8C7356'));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.02; ground.receiveShadow = true; root.add(ground);
  WORLD.ground = ground;
  const E = MAP.edge;
  staticBox(-(E + 15) / 2, -0.005, 0, E - 15, 0.02, 2 * E + 4, COL.Sand, 0, 0, 0, false);
  staticBox(-13.5, -0.006, 0, 3, 0.02, 2 * E + 4, COL.SandDark, 0, 0, 0, false);
  staticBox((E + 15) / 2, -0.005, 0, E - 15, 0.02, 2 * E + 4, COL.Forest, 0, 0, 0, false);
  staticBox(15.5, -0.006, 0, 3, 0.02, 2 * E + 4, COL.ForestDark, 0, 0, 0, false);
  for (let i = 0; i < 100; i++) staticBox(srange(-E, -18), 0.012, srange(-E, E), srange(2, 6), 0.01, srange(0.4, 1.2), COL.SandDark, srange(-0.35, 0.35), 0, 0, false);
  for (let i = 0; i < 170; i++) staticBox(srange(18, E), 0.012, srange(-E, E), srange(1, 3), 0.01, srange(1, 3), i % 2 ? '#557a3e' : COL.ForestDark, srange(0, 1.5), 0, 0, false);
  // road
  const RP = MAP.road;
  for (let i = 0; i < RP.length - 1; i++) {
    const a = RP[i], b = RP[i + 1], mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, len = Math.hypot(b.x - a.x, b.z - a.z), yaw = Math.atan2(b.x - a.x, b.z - a.z);
    staticBox(mx, 0.02, mz, 6.5, 0.02, len + 6, COL.Road, yaw, 0, 0, false);
    staticBox(mx, 0.035, mz, 0.25, 0.01, len, COL.RoadLine, yaw, 0, 0, false);
  }
  staticBox(0, 0.025, -4, 10, 0.02, 8, COL.Road, 0, 0, 0, false);
  // ore piles
  for (const p of MAP.ores) {
    for (let i = 0; i < 5; i++) {
      const s = srange(0.8, 1.5), ox = srange(-1.3, 1.3), oz = srange(-1.3, 1.3), ry = srange(0, 1.5);
      staticBox(p.x + ox, srange(0.3, 0.6), p.z + oz, s, s, s, COL.Ore, ry, srange(0, 0.6));
      staticBox(p.x + ox, s * 0.65, p.z + oz - s * 0.3, 0.3, 0.2, 0.06, COL.Gold, ry, 0, 0, false);
    }
    addCircle(p.x, p.z, 0.9);
  }
  // desert rocks
  let placed = 0;
  for (let tries = 0; tries < 1200 && placed < 115; tries++) {
    const p = { x: srange(-E + 4, -16), z: srange(-E + 4, E - 4) };
    if (nearRoad(p, 7) || nearAny(p, MAP.ores, 5)) continue;
    const ry = srange(0, 6.28), w = srange(1.6, 3.6), h = srange(1.6, 3.2), d = srange(1.4, 3);
    staticBox(p.x, h / 2, p.z, w, h, d, srnd() < 0.5 ? COL.Rock : COL.RockDark, ry);
    staticBox(p.x + srange(-0.3, 0.3), h + 0.25, p.z, w * 0.6, 0.6, d * 0.7, COL.Rock, ry + srange(0, 0.8));
    addCircle(p.x, p.z, (w + d) / 4 * 0.95);
    placed++;
  }
  for (let i = 0; i < 34; i++) {
    const p = { x: srange(-E + 4, -18), z: srange(-E + 4, E - 4) };
    if (nearRoad(p, 7)) continue;
    staticBox(p.x, 1.1, p.z, 0.5, 2.2, 0.5, COL.Cactus); staticBox(p.x + 0.45, 1.3, p.z, 0.4, 0.3, 0.3, COL.Cactus); staticBox(p.x + 0.6, 1.65, p.z, 0.3, 0.7, 0.3, COL.Cactus);
    addCircle(p.x, p.z, 0.32);
  }
  // forest — lighter than the Unity version (about 120 trees, wider spacing, open lanes)
  const trees = [];
  for (let tries = 0; tries < 9000 && trees.length < 290; tries++) {
    const p = { x: srange(17, E - 2), z: srange(-E + 2, E - 2) };
    if (nearRoad(p, 8) || nearAny(p, MAP.ores, 5)) continue;
    if (p.x > 92 && Math.abs(p.z) < 70 && srnd() < 0.6) continue;
    if (p.x < 26 && Math.abs(p.z - 8) < 12 && srnd() < 0.7) continue;
    if (trees.some(q => (q.x - p.x) ** 2 + (q.z - p.z) ** 2 < 5.4 * 5.4)) continue;
    trees.push(p);
    const th = srange(2.2, 3.2), s = srange(2.6, 3.6), ry = srange(0, 1.57);
    const r = srnd(), leaf = r < 0.33 ? COL.Leaves : r < 0.66 ? COL.LeavesDark : COL.LeavesLight;
    // trees stay separate so the ones hiding your units can fade out
    const g = new THREE.Group(); g.position.set(p.x, 0, -p.z); g.rotation.y = -ry; root.add(g);
    p.meshes = [box(g, 0, th / 2, 0, 0.55, th, 0.55, COL.Trunk), box(g, 0, th + s * 0.4, 0, s, s * 0.8, s, leaf), box(g, 0, th + s * 0.95, 0, s * 0.6, s * 0.5, s * 0.6, leaf)];
    p.faded = false; p.g = g;
    p.c = addCircle(p.x, p.z, 0.38); p.c.tree = true;
  }
  WORLD.trees = trees;
  for (let i = 0; i < 110; i++) {
    const p = { x: srange(17, E), z: srange(-E, E) };
    if (nearRoad(p, 6)) continue;
    staticBox(p.x, 0.45, p.z, srange(1, 1.8), srange(0.7, 1.1), srange(1, 1.8), COL.LeavesDark, srange(0, 1.5));
  }
  // border posts
  for (let i = -E; i <= E; i += 6) {
    staticBox(i, 0.6, E + 1, 0.3, 1.2, 0.3, COL.WoodDark);
    if (Math.abs(i) > 8) staticBox(i, 0.6, -E - 1, 0.3, 1.2, 0.3, COL.WoodDark);
  }
  flushStatic(root);
}

// ===== Geometry helpers for movement & bullets =====
// the mine plus the buildings its upgrades add (shed at II, plant + silo at III)
let MINE_RECTS = [MAP.mineRect];
const MINE_EXTRA = { 2: [{ x0: -10.6, x1: -6.4, z0: 3.6, z1: 7.4 }], 3: [{ x0: -10.6, x1: -6.4, z0: 3.6, z1: 7.4 }, { x0: 6.9, x1: 12.1, z0: 4.6, z1: 9.4 }, { x0: 8.5, x1: 10.5, z0: 10.5, z1: 12.5 }] };
// every mine has the same footprint as the first one (12 × 8 m), plus the buildings its upgrades add
function mineRects(m) {
  const dx = m.x - 0, dz = m.z - 8;
  return [MAP.mineRect].concat(MINE_EXTRA[m.level] || []).map(r => ({ x0: r.x0 + dx, x1: r.x1 + dx, z0: r.z0 + dz, z1: r.z1 + dz, mine: m }));
}
function refreshMineRects() { MINE_RECTS = []; for (const e of ENTS) if (!e.dead && e.kind === 'mine') MINE_RECTS.push(...mineRects(e)); NAV.dirty = true; }
function inMineRect(x, z, pad = 0) { for (const m of MINE_RECTS) if (x > m.x0 - pad && x < m.x1 + pad && z > m.z0 - pad && z < m.z1 + pad) return m; return null; }
function rayMine(ox, oz, dx, dz, skip) { let t = Infinity, mine = null; for (const m of MINE_RECTS) { if (skip && m.mine === skip) continue; const v = rayAABB(ox, oz, dx, dz, m.x0, m.x1, m.z0, m.z1); if (v < t) { t = v; mine = m.mine; } } return { t, mine }; }
function rayCircle(ox, oz, dx, dz, cx, cz, r) {
  const fx = ox - cx, fz = oz - cz, b = fx * dx + fz * dz, c = fx * fx + fz * fz - r * r;
  if (c < 0) return 0;
  const disc = b * b - c; if (disc < 0) return Infinity;
  const t = -b - Math.sqrt(disc); return t >= 0 ? t : Infinity;
}
function rayAABB(ox, oz, dx, dz, x0, x1, z0, z1) {
  let tmin = 0, tmax = Infinity;
  if (Math.abs(dx) < 1e-9) { if (ox < x0 || ox > x1) return Infinity; }
  else { let t1 = (x0 - ox) / dx, t2 = (x1 - ox) / dx; if (t1 > t2) [t1, t2] = [t2, t1]; tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2); }
  if (Math.abs(dz) < 1e-9) { if (oz < z0 || oz > z1) return Infinity; }
  else { let t1 = (z0 - oz) / dz, t2 = (z1 - oz) / dz; if (t1 > t2) [t1, t2] = [t2, t1]; tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2); }
  return tmin <= tmax ? tmin : Infinity;
}
// oriented box: centre (cx,cz), half sizes hx (along local x) hz, yaw (Unity yaw radians)
function rayOBB(ox, oz, dx, dz, cx, cz, hx, hz, yaw) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  // local axes: right = (c, -s), forward = (s, c)
  const rx = ox - cx, rz = oz - cz;
  const lx = rx * c - rz * s, lz = rx * s + rz * c, ldx = dx * c - dz * s, ldz = dx * s + dz * c;
  return rayAABB(lx, lz, ldx, ldz, -hx, hx, -hz, hz);
}
function obbClosest(px, pz, cx, cz, hx, hz, yaw) {
  const c = Math.cos(yaw), s = Math.sin(yaw), rx = px - cx, rz = pz - cz;
  let lx = rx * c - rz * s, lz = rx * s + rz * c;
  lx = clamp(lx, -hx, hx); lz = clamp(lz, -hz, hz);
  return { x: cx + lx * c + lz * s, z: cz - lx * s + lz * c };
}
function rayStatic(ox, oz, dx, dz, maxT) {
  let best = maxT;
  const steps = Math.ceil(maxT / CELL) + 1, seen = new Set();
  for (let i = 0; i <= steps; i++) {
    const px = ox + dx * i * CELL, pz = oz + dz * i * CELL;
    for (const c of circlesNear(px, pz, CELL, _near)) {
      if (seen.has(c)) continue; seen.add(c);
      const t = rayCircle(ox, oz, dx, dz, c.x, c.z, c.r);
      if (t < best) best = t;
    }
    if (i * CELL > best) break;
  }
  return best;
}

const FADE_MATS = {};
function fadeMat(m) { const k = m.color.getHexString(); return FADE_MATS[k] || (FADE_MATS[k] = new THREE.MeshLambertMaterial({ color: m.color, transparent: true, opacity: 0.22, depthWrite: false })); }
function treeFade(points) {
  for (const t of WORLD.trees) {
    if (t.cut) continue;
    let fade = false;
    for (const p of points) {
      const vx = t.x - p.x, vz = t.z - p.z; if (vx * vx + vz * vz > 200) continue;
      const along = -(vx + vz) * Math.SQRT1_2, perp = Math.abs(vx - vz) * Math.SQRT1_2;
      if (along > -1.8 && along < 7.5 && perp < 3.4) { fade = true; break; }
    }
    if (fade !== t.faded) {
      t.faded = fade;
      for (const m of t.meshes) { if (fade) { m.userData.base = m.userData.base || m.material; m.material = fadeMat(m.userData.base); m.castShadow = true; } else if (m.userData.base) m.material = m.userData.base; }
    }
  }
}
