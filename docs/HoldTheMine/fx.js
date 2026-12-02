'use strict';
// ===== Effects: tracers, sparks, debris, fireballs, upgrade glow, grenades =====
const FX = {
  parts: [], tracers: [], mats: {},
  basic(color, opts = {}) {
    const k = color + JSON.stringify(opts);
    if (!this.mats[k]) this.mats[k] = new THREE.MeshBasicMaterial(Object.assign({ color }, opts));
    return this.mats[k];
  },
  add(mesh, o) { R.scene.add(mesh); this.parts.push(Object.assign({ mesh, vx: 0, vy: 0, vz: 0, g: 0, life: 0.5, max: 0.5, grow: 0, shrink: true, spin: 0 }, o)); },
  tracer(x1, y1, z1, x2, y2, z2, color) {
    const a = toThree(x1, y1, z1), b = toThree(x2, y2, z2), len = a.distanceTo(b);
    if (len < 0.05) return;
    const m = new THREE.Mesh(BOXG, this.basic(color, { transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.position.copy(a).add(b).multiplyScalar(0.5); m.lookAt(b); m.scale.set(0.07, 0.07, len);
    R.scene.add(m); this.tracers.push({ mesh: m, life: 0.07 });
  },
  spark(x, y, z) {
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(BOXG, this.basic('#fff27a')); m.position.copy(toThree(x, y, z)); m.scale.setScalar(0.12);
      this.add(m, { vx: rnd(-3, 3), vy: rnd(1, 4), vz: rnd(-3, 3), g: 14, life: 0.25, max: 0.25 });
    }
  },
  debris(x, z, size) {
    const n = Math.round(6 * size);
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(BOXG, mat(i % 3 ? '#4A4038' : '#6a5a48')); m.castShadow = true;
      m.position.copy(toThree(x + rnd(-0.4, 0.4) * size, 1 + rnd(0, 1) * size, z + rnd(-0.4, 0.4) * size)); m.scale.setScalar(rnd(0.15, 0.35) * Math.sqrt(size));
      this.add(m, { vx: rnd(-4, 4), vy: rnd(3, 8), vz: rnd(-4, 4), g: 18, life: 1.1, max: 1.1, spin: rnd(-8, 8), floor: true });
    }
  },
  fireball(x, z, r) {
    const fm = new THREE.MeshBasicMaterial({ color: '#ff8a1e', transparent: true, opacity: 0.9, depthWrite: false });
    const m = new THREE.Mesh(BOXG, fm); m.position.copy(toThree(x, 0.8, z)); m.rotation.set(rnd(0, 3), rnd(0, 3), 0); m.scale.setScalar(0.6);
    this.add(m, { life: 0.45, max: 0.45, grow: r * 2.2, shrink: false, fade: true, spin: 4 });
    const core = new THREE.Mesh(BOXG, new THREE.MeshBasicMaterial({ color: '#fff2a0', transparent: true, opacity: 1, depthWrite: false }));
    core.position.copy(toThree(x, 0.8, z)); core.scale.setScalar(0.4);
    this.add(core, { life: 0.22, max: 0.22, grow: r * 1.2, shrink: false, fade: true });
    for (let i = 0; i < 8; i++) {
      const s = new THREE.Mesh(BOXG, mat('#5b5144')); s.position.copy(toThree(x + rnd(-1, 1), 0.6, z + rnd(-1, 1))); s.scale.setScalar(rnd(0.5, 1.1));
      this.add(s, { vx: rnd(-1.5, 1.5), vy: rnd(2, 4), vz: rnd(-1.5, 1.5), life: 1.2, max: 1.2, spin: rnd(-2, 2) });
    }
  },
  upgrade(x, z, size) {
    const n = 14;
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, m = new THREE.Mesh(BOXG, this.basic('#ffd34d'));
      m.position.copy(toThree(x + Math.cos(a) * size, 0.3, z + Math.sin(a) * size)); m.scale.setScalar(0.25);
      this.add(m, { vy: rnd(3, 5), vx: -Math.cos(a) * 0.6, vz: Math.sin(a) * 0.6, life: 1, max: 1, spin: 6 });
    }
    this.ring(x, z, size * 1.6, '#ffd34d');
  },
  ring(x, z, radius, color) {
    const g = new THREE.RingGeometry(0.85, 1, 48); g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }));
    m.position.copy(toThree(x, 0.08, z)); m.scale.setScalar(0.5);
    this.add(m, { life: 0.6, max: 0.6, grow: radius, shrink: false, fade: true, flat: true });
  },
  dust(x, z) {
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(BOXG, mat('#b39a74')); m.position.copy(toThree(x + rnd(-1.2, 1.2), 0.2, z + rnd(-1.2, 1.2))); m.scale.setScalar(rnd(0.2, 0.45));
      this.add(m, { vx: rnd(-1, 1), vy: rnd(1, 2.5), vz: rnd(-1, 1), life: 0.6, max: 0.6 });
    }
  },
  grenade(fx, fz, tx, tz, flight, dmg) {
    const m = new THREE.Mesh(BOXG, mat('#202020')); m.scale.setScalar(0.35); m.castShadow = true; R.scene.add(m);
    return { mesh: m, fx, fz, tx, tz, t: 0, flight, dmg, done: false };
  },
  dropBomb(x, z, alt, flight, dmg, radius) {
    const m = new THREE.Mesh(BOXG, mat('#202020')); m.scale.set(0.2, 0.32, 0.2); m.castShadow = true; R.scene.add(m);
    return { mesh: m, fx: x, fz: z, tx: x, tz: z, t: 0, flight, dmg, radius, drop: alt, done: false };
  },
  updateGrenade(g, dt) {
    g.t += dt; const k = Math.min(1, g.t / g.flight);
    const x = lerp(g.fx, g.tx, k), z = lerp(g.fz, g.tz, k), y = g.drop ? lerp(g.drop, 0.2, k * k) : 1.8 + Math.sin(k * Math.PI) * (2 + Math.hypot(g.tx - g.fx, g.tz - g.fz) * 0.25) - k * 1.6;
    g.mesh.position.copy(toThree(x, y, z)); g.mesh.rotation.x += 7 * dt; g.mesh.rotation.y += 4 * dt;
    if (k >= 1) { R.scene.remove(g.mesh); g.done = true; return true; }
    return false;
  },
  update(dt) {
    for (const t of this.tracers) { t.life -= dt; if (t.life <= 0) R.scene.remove(t.mesh); }
    this.tracers = this.tracers.filter(t => t.life > 0);
    for (const p of this.parts) {
      p.life -= dt; const m = p.mesh, k = Math.max(0, p.life / p.max);
      if (p.life <= 0) { R.scene.remove(m); continue; }
      p.vy -= p.g * dt; m.position.x += p.vx * dt; m.position.y += p.vy * dt; m.position.z -= p.vz * dt;
      if (p.floor && m.position.y < 0.1) { m.position.y = 0.1; p.vy = Math.abs(p.vy) * 0.3; p.vx *= 0.6; p.vz *= 0.6; }
      if (p.spin) { m.rotation.x += p.spin * dt; m.rotation.y += p.spin * 0.7 * dt; }
      if (p.grow) { const s = lerp(p.grow, m.userData.s0 || (m.userData.s0 = m.scale.x), k); m.scale.setScalar(s); }
      else if (p.shrink) { if (!m.userData.s0) m.userData.s0 = m.scale.x; m.scale.setScalar(m.userData.s0 * Math.max(0.05, k)); }
      if (p.fade) m.material.opacity = k * 0.9;
    }
    this.parts = this.parts.filter(p => p.life > 0);
  },
  clear() {
    for (const p of this.parts) R.scene.remove(p.mesh);
    for (const t of this.tracers) R.scene.remove(t.mesh);
    this.parts = []; this.tracers = [];
  },
};
