'use strict';
// ===== Boot, input, camera, visual sync and the main loop =====
const MK = {};
function ringMesh(inner, color, opacity = 0.9) {
  const g = new THREE.RingGeometry(inner, 1, 56); g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
  m.renderOrder = 2; m.visible = false; R.scene.add(m); return m;
}
function initMarkers() {
  MK.sel = ringMesh(0.86, '#ffd34d'); MK.hover = ringMesh(0.9, '#ffffff', 0.55);
  MK.hold = ringMesh(0.8, '#ffe089'); MK.range = ringMesh(0.985, '#ffffff', 0.35); MK.build = ringMesh(0.99, '#ffffff', 0.3);
  MK.post = new THREE.Mesh(BOXG, new THREE.MeshBasicMaterial({ color: '#ffe089' })); MK.post.scale.set(0.12, 2.2, 0.12); MK.post.visible = false; R.scene.add(MK.post);
  const lg = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(1, 0, 0)]);
  MK.line = new THREE.Line(lg, new THREE.LineDashedMaterial({ color: '#ffe089', dashSize: 0.6, gapSize: 0.4, transparent: true, opacity: 0.8 })); MK.line.visible = false; R.scene.add(MK.line);
  MK.aim = ringMesh(0.7, '#ffe089', 0.75);
  const ag = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(1, 0, 0)]);
  MK.aimLine = new THREE.Line(ag, new THREE.LineBasicMaterial({ color: '#ffe089', transparent: true, opacity: 0.35 })); MK.aimLine.visible = false; R.scene.add(MK.aimLine);
  MK.ghost = {};
  const b = buildBarricade(); b.setLevel(1, 1); ghostify(b.root, GHOST_OK); MK.ghost.barricade = b.root;
  const t = buildTower(); t.setLevel(1); ghostify(t.root, GHOST_OK); MK.ghost.tower = t.root;
  const s = buildSoldier(); s.rally.visible = false; ghostify(s.root, GHOST_OK); MK.ghost.soldier = s.root;
  const sm = buildMine(); sm.setLevel(1); ghostify(sm.root, GHOST_OK); MK.ghost.mine = sm.root;
  for (const k in MK.ghost) { MK.ghost[k].visible = false; R.scene.add(MK.ghost[k]); }
}
function setRing(m, x, z, r, y = 0.06) { m.visible = true; m.position.copy(toThree(x, y, z)); m.scale.set(r, 1, r); }

const GAME = {
  last: 0,
  init() {
    initRenderer(); buildWorld(); resetGame(); initMarkers(); UI.init(); this.bindInput();
    if (TOUCH) document.getElementById('playHint').textContent = 'Touch controls: stick to move, hold FIRE to shoot (it aims for you), tap units to select and the ground to send them.';
    const inp = document.getElementById('pname'); inp.value = PLAYER_NAME; inp.addEventListener('input', () => { document.getElementById('nameErr').hidden = true; inp.closest('.namebox').classList.remove('err'); });
    if (PLAYER_NAME) document.getElementById('heroName').textContent = PLAYER_NAME; else setTimeout(() => inp.focus(), 50);
    this.camFocus = new THREE.Vector3(0, 0, -8);
    document.getElementById('loading').remove();
    requestAnimationFrame(t => this.loop(t));
  },
  action(a) {
    if ((a === 'play' || a === 'tutorial') && !this.checkName()) return;
    if (a === 'play') this.start(!TUT.seen());
    else if (a === 'tutorial') this.start(true);
    else if (a === 'restart') this.start(false);
    else if (a === 'resume') this.togglePause();
    else if (a === 'menu') { TUT.stop(); resetGame(); G.state = 'menu'; UI.show('menu'); document.getElementById('hud').hidden = true; }
  },
  start(tutorial) {
    SFX.init(); resetGame(); G.state = 'playing'; TUT.stop(); this.setFocusLost(false);
    UI.show(null); document.getElementById('hud').hidden = false;
    document.getElementById('feed').innerHTML = ''; UI.feed = []; UI.threats = [];
    UI.msg(`Hold the mine, ${PLAYER_NAME}! First raid incoming soon.`, 'info');
    UI.msg(TOUCH ? 'Stick to move · hold FIRE to shoot · tap a soldier, then tap the ground to send him.' : `Click shoots · Shift+click selects and gives orders · ${keyLabel('build')} to build.`, 'info');
    if (tutorial) { UI.banner('Tutorial', 'The first raid waits until you are done'); TUT.start(); }
    else UI.banner('Hold the mine', `First raid in ${fmtTime(CFG.firstWave)}`);
    R.renderer.domElement.focus();
  },
  bindTouch() {
    const joy = document.getElementById('joy'), knob = document.getElementById('knob');
    const move = e => {
      const r = joy.getBoundingClientRect(); let dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2), dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
      const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
      INPUT.joy.x = dx; INPUT.joy.y = -dy; knob.style.left = (50 + dx * 32) + '%'; knob.style.top = (50 + dy * 32) + '%';
    };
    const end = e => { if (e.pointerId !== this.joyId) return; this.joyId = null; INPUT.joy.x = INPUT.joy.y = 0; knob.style.left = knob.style.top = '50%'; };
    joy.addEventListener('pointerdown', e => { e.preventDefault(); SFX.init(); this.joyId = e.pointerId; joy.setPointerCapture(e.pointerId); move(e); });
    joy.addEventListener('pointermove', e => { if (e.pointerId === this.joyId) move(e); });
    joy.addEventListener('pointerup', end); joy.addEventListener('pointercancel', end);
    const fb = document.getElementById('tFire');
    const fireOn = e => { e.preventDefault(); SFX.init(); if (G.build) setBuild(null); INPUT.fire = true; this.firePtr = e.pointerId; try { fb.setPointerCapture(e.pointerId); } catch (_) {} fb.classList.add('on'); };
    const fireOff = e => { if (e.pointerId !== this.firePtr) return; INPUT.fire = false; this.firePtr = null; fb.classList.remove('on'); };
    fb.addEventListener('pointerdown', fireOn); fb.addEventListener('pointerup', fireOff); fb.addEventListener('pointercancel', fireOff);
    fb.addEventListener('contextmenu', e => e.preventDefault());
    document.getElementById('tReload').addEventListener('click', () => { reload(); SFX.play('click'); });
    document.getElementById('tPause').addEventListener('click', () => this.togglePause());
    const rot = document.getElementById('rotate'), checkRot = () => { rot.hidden = !(TOUCH && innerHeight > innerWidth && !this.rotOk); };
    document.getElementById('rotateOk').addEventListener('click', () => { this.rotOk = true; checkRot(); });
    addEventListener('resize', () => { checkRot(); UI.applyScale(); }); checkRot();
  },
  checkName() {
    const inp = document.getElementById('pname'), box = inp.closest('.namebox'), err = document.getElementById('nameErr');
    PLAYER_NAME = inp.value.trim().slice(0, 16);
    if (!PLAYER_NAME) { box.classList.remove('err'); void box.offsetWidth; box.classList.add('err'); err.hidden = false; inp.focus(); SFX.play('deny'); return false; }
    box.classList.remove('err'); err.hidden = true;
    try { localStorage.setItem('htm-name', PLAYER_NAME); } catch (e) {}
    document.getElementById('heroName').textContent = PLAYER_NAME;
    return true;
  },
  setFocusLost(on) {
    G.focusLost = on;
    document.getElementById('focusMsg').hidden = !(on && G.state === 'playing');
  },
  togglePause() {
    this.setFocusLost(false);
    if (G.state === 'playing') { G.state = 'paused'; UI.show('pause'); INPUT.fire = false; INPUT.keys.clear(); }
    else if (G.state === 'paused') { G.state = 'playing'; UI.show(null); }
  },
  command() {
    if (G.build) { setBuild(null); return; }
    const p = this.pick();
    if (p) { G.sel = G.sel === p ? null : p; SFX.play('click'); }
    else if (G.sel && G.sel.kind === 'soldier') this.sendSelected();
    else G.sel = null;
  },
  sendSelected() {
    if (!G.sel || G.sel.kind !== 'soldier') { UI.msg('Select a soldier first (Shift+click him or use the squad list).', 'warn'); SFX.play('deny'); return; }
    orderMove(G.sel, G.aim.x, G.aim.z); FX.ring(G.sel.hold.x, G.sel.hold.z, 1.4, '#ffe089'); SFX.play('click');
  },
  pick() {
    R.raycaster.setFromCamera({ x: INPUT.mx / innerWidth * 2 - 1, y: -(INPUT.my / innerHeight) * 2 + 1 }, R.camera);
    const roots = [];
    for (const e of ENTS) if (!e.dead && ['soldier', 'tower', 'miner', 'barricade', 'mine'].includes(e.kind)) { e.obj.userData.ent = e; roots.push(e.obj); }
    const hits = R.raycaster.intersectObjects(roots, true);
    for (const h of hits) { let o = h.object; while (o && !o.userData.ent) o = o.parent; if (o && o.visible !== false) return o.userData.ent; }
    let best = null, bd = 1.1;
    for (const e of ENTS) { if (e.dead || (e.kind !== 'soldier' && e.kind !== 'miner')) continue; const d = Math.hypot(e.x - G.aim.x, e.z - G.aim.z); if (d < bd) { bd = d; best = e; } }
    return best;
  },
  bindInput() {
    const cv = R.renderer.domElement; cv.tabIndex = 0;
    cv.style.cursor = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><g fill="none" stroke-width="2"><circle cx="16" cy="16" r="8" stroke="#120f0b" stroke-width="4"/><circle cx="16" cy="16" r="8" stroke="#ffe089"/><path d="M16 2v8M16 22v8M2 16h8M22 16h8" stroke="#120f0b" stroke-width="4"/><path d="M16 2v8M16 22v8M2 16h8M22 16h8" stroke="#ffe089"/></g></svg>')}") 16 16, crosshair`;
    this.crossCursor = cv.style.cursor;
    addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.pointerId === INPUT.firePtr) { INPUT.mx = e.clientX; INPUT.my = e.clientY; } });
    cv.addEventListener('pointerdown', e => {
      if (G.state !== 'playing') return;
      SFX.init();
      if (e.pointerType !== 'mouse') {
        // touch: a tap never shoots (the FIRE button does). Tap = place a building, select a unit, or send the selected soldier
        INPUT.mx = e.clientX; INPUT.my = e.clientY; this.updateAim(); this.tapAim = { x: G.aim.x, z: G.aim.z };
        if (G.build) { tryPlace(); return; }
        this.command(); return;
      }
      // Shift+click (or Ctrl+click on a Mac trackpad) does everything right click does
      const command = e.button === 2 || (e.button === 0 && (e.shiftKey || e.ctrlKey));
      if (command) this.command();
      else if (e.button === 0) { if (G.build) tryPlace(); else INPUT.fire = true; }
    });
    const stopFire = e => { if (e.pointerType === 'mouse' ? e.button === 0 : e.pointerId === INPUT.firePtr) { INPUT.fire = false; INPUT.firePtr = null; } };
    addEventListener('pointerup', stopFire); addEventListener('pointercancel', stopFire);
    this.bindTouch();
    cv.addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener('wheel', e => {
      if (G.state !== 'playing' || !G.build) return; e.preventDefault();
      const n = BUILD_TYPES.length, i = (BUILD_TYPES.indexOf(G.build) + (e.deltaY > 0 ? 1 : -1) + n) % n; setBuild(BUILD_TYPES[i]); SFX.play('click');
    }, { passive: false });
    // If the game window loses keyboard focus (e.g. the page around it takes it), keys stop arriving.
    // Freeze the game and say so, instead of silently ignoring the keyboard.
    addEventListener('blur', () => { INPUT.keys.clear(); INPUT.fire = false; if (G.state === 'playing') this.setFocusLost(true); });
    addEventListener('focus', () => this.setFocusLost(false));
    document.addEventListener('pointerdown', e => {
      if (G.focusLost) { this.setFocusLost(false); e.preventDefault(); }
      if (!e.target.closest('input,.book,.namebox') && G.state !== 'menu') setTimeout(() => cv.focus({ preventScroll: true }), 0);
    }, true);
    document.addEventListener('visibilitychange', () => { if (document.hidden) { INPUT.keys.clear(); INPUT.fire = false; } });
    addEventListener('keyup', e => { INPUT.keys.delete(e.code); if (e.key === 'Meta') INPUT.keys.clear(); });
    addEventListener('keydown', e => {
      const c = e.code;
      if (e.target.matches && e.target.matches('input')) { if (e.key === 'Enter' && e.target.id === 'pname') this.action('play'); return; }
      if (c === 'Tab' || c === 'Space' || c.startsWith('Arrow')) e.preventDefault();
      if (c === 'Escape' || c === BIND.pause) {
        if (G.state === 'playing' && c === 'Escape' && G.build) { setBuild(null); return; }
        if (G.state === 'playing' && c === 'Escape' && G.sel) { G.sel = null; return; }
        if (G.state === 'playing' || G.state === 'paused') this.togglePause();
        return;
      }
      if (G.focusLost) this.setFocusLost(false);
      if (G.state !== 'playing') return;
      if (e.metaKey || e.altKey) return;
      INPUT.keys.add(c);
      if (e.repeat) return;
      if (c === BIND.build) setBuild(G.build ? BUILD_TYPES[(BUILD_TYPES.indexOf(G.build) + 1) % BUILD_TYPES.length] : BUILD_TYPES[G.buildIdx]);
      else if (c === BIND.b4) setBuild(G.build === 'mine' ? null : 'mine');
      else if (c === BIND.medkit) useMedkit();
      else if (c === BIND.order) this.sendSelected();
      else if (c === BIND.b1) setBuild(G.build === 'barricade' ? null : 'barricade');
      else if (c === BIND.b2) setBuild(G.build === 'soldier' ? null : 'soldier');
      else if (c === BIND.b3) setBuild(G.build === 'tower' ? null : 'tower');
      else if (c === BIND.reload) { if (G.build) G.buildYaw += Math.PI / 4; else reload(); }
      else if (c === BIND.food) orderFood();
      else if (c === BIND.miner) hireMiner();
      else if (c === BIND.release) releaseSoldier(G.sel);
      else if (c === BIND.upgrade) { if (G.sel) tryUpgrade(G.sel); else UI.msg('Shift+click a unit or building to select it first.', 'warn'); }
      else if (c === BIND.mine) { const ms = mines(); if (ms.length) { const i = ms.indexOf(G.sel); G.sel = ms[(i + 1) % ms.length]; } }
      else if (c === BIND.next) {
        const list = ENTS.filter(x => !x.dead && x.kind === 'soldier').sort((a, b) => a.num - b.num);
        if (!list.length) { UI.msg('You have no soldiers yet.', 'warn'); return; }
        const i = list.indexOf(G.sel); G.sel = list[(i + 1) % list.length]; SFX.play('click');
      }
    });
  },
  updateAim() {
    if (TOUCH) return this.touchAim();
    R.raycaster.setFromCamera({ x: INPUT.mx / innerWidth * 2 - 1, y: -(INPUT.my / innerHeight) * 2 + 1 }, R.camera);
    const p = new THREE.Vector3();
    if (R.raycaster.ray.intersectPlane(R.groundPlane, p)) { G.aim.x = p.x; G.aim.z = -p.z; }
  },
  touchAim() {
    // build mode: the ghost stays where you tapped
    if (G.build) { if (this.tapAim) { G.aim.x = this.tapAim.x; G.aim.z = this.tapAim.z; } return; }
    const p = G.player; if (!p) return;
    let best = null, bd = CFG.playerRange;
    for (const e of ENTS) {
      if (e.dead || e.kind !== 'enemy') continue;
      const d = Math.hypot(e.x - p.x, e.z - p.z); if (d < bd && lineOfSight(p.x, p.z, e, 'F')) { bd = d; best = e; }
    }
    if (best) { G.aim.x = best.x; G.aim.z = best.z; this.aimDir = { x: (best.x - p.x) / Math.max(bd, 0.01), z: (best.z - p.z) / Math.max(bd, 0.01) }; return; }
    const jx = INPUT.joy.x, jy = INPUT.joy.y;
    if (Math.hypot(jx, jy) > 0.15) { const mx = (jy + jx) * Math.SQRT1_2, mz = (jy - jx) * Math.SQRT1_2, l = Math.hypot(mx, mz); this.aimDir = { x: mx / l, z: mz / l }; }
    const d = this.aimDir || { x: 0.7, z: 0.7 };
    G.aim.x = p.x + d.x * 7; G.aim.z = p.z + d.z * 7;
  },
  camera(dt) {
    const cam = R.camera;
    if (G.state === 'menu') {
      const t = performance.now() / 1000 * 0.06, d = 62;
      cam.position.set(Math.sin(t) * d * 0.75, 34, -8 + Math.cos(t) * d * 0.75); cam.lookAt(0, 0, -6);
      this.camFocus.set(0, 0, -8);
    } else {
      const p = G.player; let fx = p.x, fz = p.z;
      if (G.state === 'playing') { let lx = (G.aim.x - p.x) * 0.25, lz = (G.aim.z - p.z) * 0.25; const l = Math.hypot(lx, lz); if (l > 5) { lx *= 5 / l; lz *= 5 / l; } fx += lx; fz += lz; }
      const k = 1 - Math.exp(-6 * dt);
      this.camFocus.lerp(toThree(fx, 0, fz), k);
      // Unity IsoCamera: pitch 50°, yaw 45°, distance 34
      const off = new THREE.Vector3(-15.45, 26.04, 15.45);
      cam.position.copy(this.camFocus).add(off);
      const sh = new THREE.Vector3();
      if (G.shake > 0) { sh.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(G.shake); G.shake = Math.max(0, G.shake - dt * 2.5); }
      cam.position.add(sh); cam.lookAt(this.camFocus.clone().add(sh));
    }
    R.sun.position.set(this.camFocus.x - 30, 60, this.camFocus.z + 25); R.sun.target.position.copy(this.camFocus);
  },
  sync(dt) {
    for (const e of ENTS) {
      if (e.dead || e.kind === 'mine') continue;
      const o = e.obj;
      o.position.set(e.x, 0, -e.z);
      if (e.drone) { e.drone.body.position.y = e.alt; e.drone.shadow.position.y = 0.06; o.rotation.y = -e.ang; for (const r of e.drone.rotors) r.rotation.y += dt * 40; e.drone.bomb.visible = G.time >= e.nextAttack - 0.6; if (e.flash > 0) e.flash -= dt; continue; }
      if (e.char) {
        o.rotation.y = -e.ang;
        const moving = e.moving && G.state === 'playing';
        animateChar(e.char, moving, G.state === 'playing' ? dt : 0, e.kind === 'enemy' ? e.st.speed / 3.5 : 1.2);
        if (e.kind === 'miner' && e.state === 'dig' && G.state === 'playing') e.char.armR.rotation.x = 1.6 + Math.sin(G.time * 12) * 0.9;
      } else { o.rotation.y = -(e.yaw || 0); }
      if (e.kind === 'tower') e.mdl.pivot.rotation.y = -((e.ang || 0) - e.yaw);
      if (e.kind === 'enemy') o.visible = !e.hidden;
      if (e.flash > 0) { if (!e._fl) { o.traverse(m => { if (m.isMesh) { m.userData.om = m.material; m.material = FLASH; } }); e._fl = true; } e.flash -= dt; }
      else if (e._fl) { o.traverse(m => { if (m.isMesh && m.userData.om) { m.material = m.userData.om; m.userData.om = null; } }); e._fl = false; }
    }
    const ms = mines(), s = clamp(G.goldWaiting / 60 / Math.max(1, ms.length), 0.05, 1.6);
    for (const m of ms) { const h = m.mdl.heap; h.scale.set(1.6 * Math.sqrt(s), s, 1.6 * Math.sqrt(s)); h.position.y = s * 0.5; }
  },
  markers() {
    const playing = G.state === 'playing' || G.state === 'paused';
    const radius = e => e.kind === 'mine' ? 8 : e.kind === 'tower' ? e.hx + 1 : e.kind === 'barricade' ? e.hx + 0.3 : 0.85;
    const pulse = 1 + Math.sin(performance.now() / 160) * 0.04;
    const sel = playing && G.sel && !G.sel.dead ? G.sel : null;
    if (sel) setRing(MK.sel, sel.x, sel.z, radius(sel) * pulse); else MK.sel.visible = false;
    const hov = playing && G.hover && G.hover !== sel && !G.build ? G.hover : null;
    if (hov) setRing(MK.hover, hov.x, hov.z, radius(hov)); else MK.hover.visible = false;
    if (sel && sel.kind === 'soldier' && sel.mode !== 'auto') {
      setRing(MK.hold, sel.hold.x, sel.hold.z, 0.6 + Math.abs(Math.sin(performance.now() / 300)) * 0.3);
      MK.post.visible = true; MK.post.position.copy(toThree(sel.hold.x, 1.1, sel.hold.z));
      const pos = MK.line.geometry.attributes.position; pos.setXYZ(0, sel.x, 0.15, -sel.z); pos.setXYZ(1, sel.hold.x, 0.15, -sel.hold.z); pos.needsUpdate = true;
      MK.line.computeLineDistances(); MK.line.visible = true;
    } else { MK.hold.visible = MK.post.visible = MK.line.visible = false; }
    // aim reticle + faint aim line (helps with shooting)
    if (G.state === 'playing' && !G.build && G.player) {
      const p = G.player, dx = G.aim.x - p.x, dz = G.aim.z - p.z, d = Math.hypot(dx, dz), r = Math.min(d, CFG.playerRange);
      const ax = p.x + (d > 0 ? dx / d * r : 0), az = p.z + (d > 0 ? dz / d * r : 0);
      setRing(MK.aim, ax, az, 0.55);
      const pos = MK.aimLine.geometry.attributes.position; pos.setXYZ(0, p.x + (d > 0 ? dx / d : 0) * 0.8, 0.12, -(p.z + (d > 0 ? dz / d : 0) * 0.8)); pos.setXYZ(1, ax, 0.12, -az); pos.needsUpdate = true; MK.aimLine.visible = true;
    } else { MK.aim.visible = false; MK.aimLine.visible = false; }
    // range ring (selected shooter or building preview)
    for (const k in MK.ghost) MK.ghost[k].visible = false;
    if (playing && G.build) {
      const pl = placement(), g = MK.ghost[G.build];
      g.visible = true; g.position.copy(toThree(pl.x, 0, G.build === 'mine' ? pl.z - 8 : pl.z)); g.rotation.y = -pl.yaw;
      if (g.userData.ok !== pl.ok) { ghostify(g, pl.ok ? GHOST_OK : GHOST_BAD); g.userData.ok = pl.ok; }
      const r = G.build === 'tower' ? CFG.tower.range[0] : G.build === 'soldier' ? CFG.soldier.range[0] : 0;
      if (r) setRing(MK.range, pl.x, pl.z, r); else MK.range.visible = false;
      setRing(MK.build, G.player.x, G.player.z, CFG.buildRange);
    } else {
      MK.build.visible = false;
      if (sel && (sel.kind === 'tower' || sel.kind === 'soldier')) setRing(MK.range, sel.x, sel.z, sel.range); else MK.range.visible = false;
    }
  },
  hover() {
    if (G.state !== 'playing' || TOUCH) { G.hover = null; document.getElementById('crossTip').style.display = 'none'; return; }
    this._ht = (this._ht || 0) + 1;
    if (this._ht % 3 === 0) G.hover = G.build ? null : this.pick();
    const cv = R.renderer.domElement, tip = document.getElementById('crossTip');
    cv.style.cursor = G.hover ? 'pointer' : this.crossCursor;
    let text = '';
    if (G.hover) text = G.hover === G.sel ? 'Shift+click: deselect' : `Shift+click: select ${nameOf(G.hover)}`;
    else if (G.sel && G.sel.kind === 'soldier' && !G.build) text = `Shift+click or ${keyLabel('order')}: post soldier here`;
    tip.style.display = text ? 'block' : 'none';
    if (text) { tip.textContent = text; tip.style.left = (INPUT.mx + 18) + 'px'; tip.style.top = (INPUT.my + 14) + 'px'; }
  },
  loop(now) {
    const dt = Math.min(0.05, (now - this.last) / 1000 || 0); this.last = now;
    if (G.state === 'playing' && !G.focusLost) { this.updateAim(); step(dt); FX.update(dt); updatePickups(dt); }
    MUSIC.setBattle(G.state === 'playing' && ENTS.some(e => !e.dead && e.kind === 'enemy'));
    this.sync(dt); this.camera(dt); this.markers(); this.hover(); UI.update(dt); TUT.update(dt);
    if (G.state === 'playing' || G.state === 'paused') { const pts = [G.player, G.aim]; if (G.sel && !G.sel.dead) pts.push(G.sel); treeFade(pts); }
    R.renderer.render(R.scene, R.camera);
    requestAnimationFrame(t => this.loop(t));
  },
};
function setBuild(t) {
  G.build = t;
  if (t) { G.buildIdx = BUILD_TYPES.indexOf(t); G.sel = null; INPUT.fire = false; }
}
window.addEventListener('error', ev => { const l = document.getElementById('loading'); if (l) l.textContent = 'Something went wrong: ' + ev.message; });
GAME.init();
