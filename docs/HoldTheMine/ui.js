'use strict';
// ===== HUD, menus and overlays (Rogue Legacy 2 inspired) =====
const $ = s => document.querySelector(s);
const UI = {
  feed: [], threats: [], floats: new Map(), dmgs: [], t: 0, slow: 0, squadSig: '', selSig: '',
  init() {
    // hotbar
    const slot = (id, icon, name, price, key) => `<button class="slot" id="s_${id}" data-slot="${id}" title="${name}"><kbd data-key="${key}">${keyLabel(key)}</kbd><svg class="ico"><use href="#i-${icon}"/></svg><span class="nm">${name}</span><span class="pr">${price}</span></button>`;
    $('#bar').innerHTML = `<div class="grp">${slot('barricade', 'barricade', 'Barricade', '$' + CFG.barricadeCost, 'b1')}${slot('soldier', 'soldier', 'Soldier', '$' + CFG.soldierCost, 'b2')}${slot('tower', 'tower', 'Tower', '$' + CFG.towerCost, 'b3')}${slot('mine', 'newmine', 'Gold mine', '$' + CFG.smallMine.base, 'b4')}</div><div class="sep"></div>
      <div class="grp">${slot('food', 'bread', 'Order food', '$' + CFG.foodOrderCost, 'food')}${slot('miner', 'miner', 'Hire miner', '$' + CFG.minerCost, 'miner')}${slot('medkit', 'medkit', 'Medkit', '$' + CFG.medkitCost, 'medkit')}</div>`;
    $('#bar').addEventListener('click', ev => {
      const b = ev.target.closest('[data-slot]'); if (!b) return; SFX.play('click');
      const s = b.dataset.slot;
      if (BUILD_TYPES.includes(s)) setBuild(G.build === s ? null : s);
      else if (s === 'food') orderFood(); else if (s === 'miner') hireMiner(); else if (s === 'medkit') useMedkit();
    });
    $('#selCard').addEventListener('click', ev => {
      const b = ev.target.closest('[data-cmd]'); if (!b || !G.sel) return; SFX.play('click');
      if (b.dataset.cmd === 'up') tryUpgrade(G.sel); else if (b.dataset.cmd === 'heal') healUnit(G.sel); else if (b.dataset.cmd === 'rel') releaseSoldier(G.sel); else if (b.dataset.cmd === 'hire') hireMiner(); else if (b.dataset.cmd === 'x') G.sel = null;
      this.selSig = '';
    });
    $('#squadList').addEventListener('click', ev => { const c = ev.target.closest('[data-id]'); if (!c) return; const e = ENTS.find(x => x.id === +c.dataset.id); if (e) { G.sel = e; SFX.play('click'); } });
    document.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => { SFX.init(); SFX.play('click'); GAME.action(b.dataset.act); }));
    document.querySelectorAll('[data-book]').forEach(b => b.addEventListener('click', () => { SFX.init(); SFX.play('click'); this.book(b.closest('.screen'), b.dataset.book); }));
    this.applyScale();
  },
  applyScale() {
    const small = innerHeight < 560 || innerWidth < 760;
    document.body.classList.toggle('compact', small); document.body.classList.toggle('touch', TOUCH);
    const auto = small ? clamp(Math.min(innerWidth / 1280, innerHeight / 800) * 1.3, 0.62, 1) : innerWidth < 1100 ? 0.85 : 1;
    document.documentElement.style.setProperty('--ui', SETTINGS.ui); document.getElementById('hud').style.zoom = SETTINGS.ui * auto;
  },
  refreshKeys() {
    document.querySelectorAll('kbd[data-key]').forEach(k => { k.textContent = keyLabel(k.dataset.key); });
    const open = document.querySelector('.screen.on .book.on'); if (open) this.book(open.closest('.screen'), open.dataset.kind, true);
    this.selSig = '';
  },
  // ---------- messages ----------
  msg(text, type = 'info') {
    const el = document.createElement('div'); el.className = 'msg ' + type; el.textContent = text;
    const feed = $('#feed'); feed.appendChild(el); this.feed.push({ el, t: 6 });
    while (this.feed.length > 6) { const f = this.feed.shift(); f.el.remove(); }
  },
  alert(text, target, type = 'bad') {
    const a = $('#alert'); a.textContent = text; a.classList.add('on'); a.style.background = type === 'warn' ? 'linear-gradient(180deg,rgba(150,100,10,.92),rgba(100,60,5,.92))' : '';
    clearTimeout(this._at); this._at = setTimeout(() => a.classList.remove('on'), 3200);
    this.msg(text, type); SFX.play('alert');
    if (target) this.threat(target, 8);
  },
  threat(target, dur) { this.threats.push({ target, until: performance.now() + dur * 1000 }); },
  banner(title, sub) {
    let b = $('#banner');
    if (!b) { b = document.createElement('div'); b.id = 'banner'; b.style.cssText = 'position:fixed;left:50%;top:28%;transform:translate(-50%,-50%);text-align:center;pointer-events:none;transition:opacity .5s;z-index:5'; document.body.appendChild(b); }
    b.innerHTML = `<div class="ribbon sc" style="font-size:48px;padding:14px 70px 18px">${title}</div><div class="plate" style="display:inline-block;margin-top:8px;padding:6px 18px;font:800 18px 'Alegreya Sans'">${sub}</div>`;
    b.style.opacity = 1; clearTimeout(this._bt); this._bt = setTimeout(() => b.style.opacity = 0, 2600);
  },
  pickText(p) {
    const el = document.createElement('div'); el.className = 'dmg'; el.style.color = p.type === 'coins' ? '#ffe089' : p.type === 'medkit' ? '#ff8a7a' : '#9be36d';
    el.textContent = p.type === 'coins' ? `+$${p.value}` : p.type === 'medkit' ? '+35 HP' : '+8 food';
    $('#float').appendChild(el); this.dmgs.push({ el, x: p.x, z: p.z, y: 2.2, t: 1.1 });
  },
  dmgText(e, amt) {
    if (this.dmgs.length > 40) return;
    const el = document.createElement('div'); el.className = 'dmg'; el.textContent = Math.round(amt);
    el.style.color = e.team === 'E' ? '#fff' : '#ff8a7a';
    $('#float').appendChild(el);
    this.dmgs.push({ el, x: e.x + rnd(-0.3, 0.3), z: e.z + rnd(-0.3, 0.3), y: 2.4, t: 0.8 });
  },
  // ---------- per-frame ----------
  update(dt) {
    this.t += dt; this.slow -= dt;
    for (const f of this.feed) { f.t -= dt; if (f.t < 1) f.el.style.opacity = Math.max(0, f.t); }
    while (this.feed.length && this.feed[0].t <= 0) this.feed.shift().el.remove();
    if (G.state === 'playing' || G.state === 'paused') this.hud();
    this.floatsUpdate(dt);
    if (this.slow <= 0) { this.slow = 0.2; this.minimap(); this.squad(); this.selCard(); }
  },
  hud() {
    const p = G.player;
    $('#hpFill').style.width = (p.hp / p.max * 100) + '%'; $('#hpTxt').textContent = `${Math.ceil(p.hp)} / ${p.max}`;
    const rl = p.reloadUntil ? 1 - (p.reloadUntil - G.time) / CFG.playerReload : p.ammo / CFG.playerMag;
    $('#ammoFill').style.width = (rl * 100) + '%'; $('#ammoTxt').textContent = p.reloadUntil ? `Reloading…` : `${p.ammo} / ${CFG.playerMag}  ·  ${keyLabel('reload')} reload`;
    // wave
    const enemies = ENTS.filter(e => !e.dead && e.kind === 'enemy').length + G.spawnQueue.length;
    $('#waveTitle').textContent = G.wave === 0 ? 'Prepare the camp' : `Wave ${G.wave}`;
    {
      const sides = G.nextOrders ? sidesOf(G.nextOrders).join(' + ') : '';
      if (G.tutorial) $('#waveSub').innerHTML = `Tutorial · raids start when you finish`; else $('#waveSub').innerHTML = `Next raid in <b>${fmtTime(G.countdown)}</b> · from ${sides}` + (enemies ? ` · <b>${enemies}</b> raiders on the field` : '');
    }
    // treasury
    $('#rMoney').textContent = '$' + G.money;
    $('#rGold').innerHTML = `${G.goldWaiting.toFixed(0)} <span class="s">($${Math.round(G.goldWaiting * CFG.goldValue)})</span>`;
    const fpm = foodPerMin(), mins = G.food / Math.max(0.01, fpm);
    $('#rFood').textContent = G.food.toFixed(0);
    $('#rFoodS').textContent = G.food <= 0 ? '· STARVING' : `· ${mins >= 10 ? '10+' : mins.toFixed(1)} min` + (G.pendingFood ? ` · ${G.pendingFood} ordered` : '');
    $('#rFoodS').style.color = G.food <= 0 ? '#ff6a5a' : mins < 1 ? '#f0b43a' : '';
    const m = G.morale, mf = $('#moraleFill');
    mf.style.width = m + '%'; mf.style.background = m < 25 ? 'linear-gradient(180deg,#ff6a5a,#b8312c)' : m < 50 ? 'linear-gradient(180deg,#ffcf5a,#d3901c)' : 'linear-gradient(180deg,#9be36d,#4e9a3e)';
    $('#moraleTxt').textContent = Math.round(m) + (m >= 75 ? ' · Inspired' : m >= 50 ? ' · Steady' : m >= 25 ? ' · Shaken' : ' · Breaking');
    $('#rMoraleS').textContent = `dig ×${digMult().toFixed(2)} · fire ×${fireMult().toFixed(2)}`;
    const ms = mines(), weakest = ms.reduce((w, m) => Math.min(w, m.hp / m.max), 1);
    $('#mineFill').style.width = Math.min(100, count('miner') / Math.max(1, maxMiners()) * 100) + '%'; $('#mineTxt').textContent = `${count('miner')}/${maxMiners()} miners`;
    $('#rMineS').textContent = `${ms.length} mine${ms.length > 1 ? 's' : ''}` + (weakest < 0.99 ? ` · weakest ${Math.round(weakest * 100)}%` : '');
    $('#rMineS').style.color = weakest < 0.35 ? '#ff6a5a' : '';
    const ms4 = $('#s_mine .pr'); if (ms4) ms4.textContent = '$' + mineCost();
    $('#s_medkit').classList.toggle('off', G.money < CFG.medkitCost || p.hp >= p.max - 0.5);
    const tr = (t, inS, kind) => t ? (t.loading ? 'loading' : t.leaving ? 'leaving' : 'on the road') : `in ${fmtTime(inS)}`;
    $('#tGold').textContent = `Truck: ${tr(G.truck, G.truckIn)}`; $('#tFood').textContent = G.pendingFood > 0 ? `Food ordered: ${G.pendingFood * CFG.foodPerOrder}` : 'No food ordered';
    $('#mmWrap').style.setProperty('--mmTop', ($('#res').offsetHeight + 28) + 'px');
    // hotbar state
    for (const s of BUILD_TYPES) { const el = $('#s_' + s); el.classList.toggle('on', G.build === s); el.classList.toggle('off', G.money < BUILD_COST[s]()); }
    $('#s_food').classList.toggle('off', G.money < CFG.foodOrderCost); $('#s_miner').classList.toggle('off', G.money < CFG.minerCost || count('miner') >= maxMiners());
    const bh = $('#buildHint');
    if (G.build) { bh.classList.add('on'); bh.innerHTML = `<b style="color:var(--gold2)">Build: ${G.build}</b><span>Click to place</span><span><kbd data-key="build">${keyLabel('build')}</kbd> next building</span><span><kbd data-key="reload">${keyLabel('reload')}</kbd> rotate</span><span><kbd>Esc</kbd> or <kbd>Shift</kbd>+click cancel</span>`; }
    else bh.classList.remove('on');
  },
  project(x, y, z) {
    const v = toThree(x, y, z).project(R.camera);
    return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, behind: v.z > 1 };
  },
  floatsUpdate(dt) {
    const host = $('#float'), seen = new Set(), showAll = SETTINGS.bars === 'always';
    if (G.state === 'playing' || G.state === 'paused') for (const e of ENTS) {
      if (e.dead || e.kind === 'player' || e.hidden) continue;
      const upg = e.level > 1, dmg = e.hp < e.max - 0.5, sel = e === G.sel || e === G.hover;
      if (!(showAll || dmg || sel || upg)) continue;
      const top = e.drone ? e.alt + 0.9 : e.kind === 'mine' ? 9.5 : e.kind === 'tower' ? e.mdl.topY(e.level) + 0.6 : e.kind === 'barricade' ? 2.1 : e.kind === 'truck' ? 3.4 : e.type === 'heavy' ? 2.95 : 2.65;
      const p = this.project(e.x, top, e.z); if (p.behind) continue;
      let el = this.floats.get(e.id);
      if (!el) { el = document.createElement('div'); el.className = 'ub'; el.innerHTML = '<span class="lv"></span><div class="bar"><i></i></div>'; host.appendChild(el); this.floats.set(e.id, el); el._lv = el.firstChild; el._b = el.querySelector('.bar'); el._i = el.querySelector('i'); }
      seen.add(e.id);
      el.style.left = p.x + 'px'; el.style.top = p.y + 'px';
      el._lv.textContent = upg ? roman(e.level) : '';
      const showBar = showAll || dmg || sel; el._b.style.display = showBar ? '' : 'none';
      el._i.style.width = (e.hp / e.max * 100) + '%';
      el._i.style.background = e.team === 'E' ? 'linear-gradient(180deg,#ff6a5a,#b8312c)' : e.kind === 'truck' ? 'linear-gradient(180deg,#ffe089,#d39a24)' : 'linear-gradient(180deg,#9be36d,#4e9a3e)';
    }
    for (const [id, el] of this.floats) if (!seen.has(id)) { el.remove(); this.floats.delete(id); }
    // damage numbers
    for (const d of this.dmgs) { d.t -= dt; d.y += dt * 1.6; const p = this.project(d.x, d.y, d.z); d.el.style.left = p.x + 'px'; d.el.style.top = p.y + 'px'; d.el.style.opacity = Math.min(1, d.t * 2); if (d.t <= 0) d.el.remove(); }
    this.dmgs = this.dmgs.filter(d => d.t > 0);
    // off-screen threat arrows
    const now = performance.now(); this.threats = this.threats.filter(t => t.until > now && !(t.target.dead));
    let arrows = host.querySelectorAll('.arrow'); let ai = 0;
    if (G.state === 'playing' || G.state === 'paused') for (const t of this.threats) {
      const p = this.project(t.target.x, 1, t.target.z), m = 50;
      const off = p.behind || p.x < m || p.x > innerWidth - m || p.y < m || p.y > innerHeight - m;
      if (!off) continue;
      const cx = innerWidth / 2, cy = innerHeight / 2; let dx = p.x - cx, dy = p.y - cy; if (p.behind) { dx = -dx; dy = -dy; }
      const sc = Math.min((cx - m) / Math.abs(dx || 1e-3), (cy - m) / Math.abs(dy || 1e-3));
      let el = arrows[ai++]; if (!el) { el = document.createElement('div'); el.className = 'arrow'; el.innerHTML = '<svg style="color:#ff5a48"><use href="#i-arrow"/></svg>'; host.appendChild(el); }
      el.style.display = ''; el.style.left = (cx + dx * sc) + 'px'; el.style.top = (cy + dy * sc) + 'px';
      el.style.transform = `rotate(${Math.atan2(dy, dx) * 180 / Math.PI + 90}deg) scale(${1 + 0.12 * Math.sin(now / 120)})`;
    }
    arrows = host.querySelectorAll('.arrow'); for (let i = ai; i < arrows.length; i++) arrows[i].style.display = 'none';
  },
  minimap() {
    const cv = $('#mm'), c = cv.getContext('2d'), W = cv.width, s = W / 2 / (MAP.edge * 1.45), cx = W / 2, cy = W / 2;
    const P = (x, z) => [cx + (x - z) * Math.SQRT1_2 * s, cy - (x + z) * Math.SQRT1_2 * s];
    const poly = (pts, fill) => { c.beginPath(); pts.forEach(([x, z], i) => { const [a, b] = P(x, z); i ? c.lineTo(a, b) : c.moveTo(a, b); }); c.closePath(); c.fillStyle = fill; c.fill(); };
    c.clearRect(0, 0, W, W);
    const E = MAP.edge;
    poly([[-E, -E], [E, -E], [E, E], [-E, E]], '#8C7356');
    poly([[-E, -E], [-15, -E], [-15, E], [-E, E]], '#d9be83');
    poly([[15, -E], [E, -E], [E, E], [15, E]], '#4a6a36');
    c.strokeStyle = '#4a4038'; c.lineWidth = 4; c.beginPath(); MAP.road.forEach((p, i) => { const [a, b] = P(p.x, p.z); i ? c.lineTo(a, b) : c.moveTo(a, b); }); c.stroke();
    c.fillStyle = '#2a5a24'; for (const t of WORLD.trees) { const [a, b] = P(t.x, t.z); c.fillRect(a - 1.5, b - 1.5, 3, 3); }
    for (const m of MINE_RECTS) poly([[m.x0, m.z0], [m.x1, m.z0], [m.x1, m.z1], [m.x0, m.z1]], '#3a3028');
    for (const m of mines()) { const [a, b] = P(m.x, m.z); c.fillStyle = '#ffc928'; c.beginPath(); c.arc(a, b, m.main ? 4 : 3.2, 0, 7); c.fill(); c.strokeStyle = '#120f0b'; c.lineWidth = 1; c.stroke(); }
    for (const p of G.pickups || []) { const [a, b] = P(p.x, p.z); c.fillStyle = '#fff3a6'; c.fillRect(a - 1.5, b - 1.5, 3, 3); }
    for (const o of MAP.ores) { const [a, b] = P(o.x, o.z); c.fillStyle = '#5c4a3a'; c.fillRect(a - 3, b - 3, 6, 6); }
    const dot = (e, col, r) => { const [a, b] = P(e.x, e.z); c.fillStyle = col; c.beginPath(); c.arc(a, b, r, 0, 7); c.fill(); c.strokeStyle = '#120f0b'; c.lineWidth = 1; c.stroke(); };
    for (const e of ENTS) {
      if (e.dead) continue;
      if (e.kind === 'barricade') dot(e, '#d9be86', 2.2);
      else if (e.kind === 'tower') { const [a, b] = P(e.x, e.z); c.fillStyle = '#7ed957'; c.fillRect(a - 3.5, b - 3.5, 7, 7); c.strokeStyle = '#120f0b'; c.strokeRect(a - 3.5, b - 3.5, 7, 7); }
      else if (e.kind === 'soldier') dot(e, e === G.sel ? '#ffe089' : '#7ed957', 3);
      else if (e.kind === 'miner') dot(e, '#f08a24', 2.3);
      else if (e.kind === 'truck') dot(e, '#ffc928', 3.6);
      else if (e.kind === 'enemy' && e.drone) { const [a, b] = P(e.x, e.z); c.fillStyle = '#ff4a3a'; c.beginPath(); c.moveTo(a, b - 4); c.lineTo(a + 3.5, b + 3); c.lineTo(a - 3.5, b + 3); c.closePath(); c.fill(); }
      else if (e.kind === 'enemy' && !e.hidden) dot(e, '#ff4a3a', 2.8);
    }
    const p = G.player; if (p) { const [a, b] = P(p.x, p.z); c.save(); c.translate(a, b); c.rotate(p.ang - Math.PI / 4); c.fillStyle = '#4f8cff'; c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, -7); c.lineTo(5, 5); c.lineTo(-5, 5); c.closePath(); c.fill(); c.stroke(); c.restore(); }
  },
  squad() {
    const list = ENTS.filter(e => !e.dead && e.kind === 'soldier').sort((a, b) => a.num - b.num);
    const sig = list.map(e => e.id + e.mode + e.task + e.level + (e === G.sel)).join('|');
    const host = $('#squadList');
    if (sig !== this.squadSig) {
      this.squadSig = sig;
      host.innerHTML = list.length ? list.map(e => `<button class="card ${e === G.sel ? 'sel' : ''}" data-id="${e.id}"><span class="face" style="background:${['', '#4e9a3e', '#7a8a3e', '#4a5560'][e.level]}">${e.num}</span><span><span class="t"><span>Soldier ${roman(e.level)}</span><span class="tag ${e.mode === 'hold' ? 'hold' : e.mode === 'move' ? 'move' : ''}">${e.mode === 'auto' ? (e.task === 'fight' ? 'Fighting' : e.task === 'respond' ? 'Helping' : 'Patrol') : e.mode === 'move' ? 'Moving' : 'Holding'}</span></span><div class="bar hp"><i style="width:${e.hp / e.max * 100}%"></i></div></span></button>`).join('')
        : `<p style="margin:2px 0;font-size:13px;color:var(--muted)">No soldiers. Build one with <kbd data-key="b2">${keyLabel('b2')}</kbd>.</p>`;
    } else host.querySelectorAll('.card').forEach((c, i) => { const e = list[i]; if (e) c.querySelector('i').style.width = (e.hp / e.max * 100) + '%'; });
  },
  selCard() {
    const e = G.sel, card = $('#selCard');
    if (!e || e.dead) { card.classList.remove('on'); this.selSig = ''; return; }
    card.classList.add('on');
    const cost = upgradeCost(e), canUp = cost > 0 && G.money >= cost;
    const sig = [e.id, e.level, e.mode, e.task, e.state, Math.round(e.hp), canUp, healCost(e), G.money >= healCost(e), e.kind === 'mine' ? count('miner') : 0, G.money >= CFG.minerCost, SETTINGS.layout].join('|');
    if (sig === this.selSig) return; this.selSig = sig;
    const pips = [1, 2, 3].map(l => `<span class="${l <= e.level ? 'on' : ''}">${roman(l)}</span>`).join('');
    let status = '', stats = [];
    const rate = v => (1 / v).toFixed(1) + '/s';
    switch (e.kind) {
      case 'soldier': status = e.mode === 'auto' ? (e.task === 'fight' ? 'Fighting raiders' : e.task === 'respond' ? 'Running to help — the camp is under attack' : 'Patrolling around his post') : e.mode === 'move' ? 'Moving to his new post' : 'Holding his post'; stats = [['Gun', CFG.soldier.weapon[e.level - 1]], ['Damage', e.dmg], ['Fire rate', rate(e.interval)], ['Range', e.range]]; break;
      case 'tower': status = e.target ? 'Engaging a raider' : 'Watching for raiders'; stats = [['Damage', e.dmg], ['Fire rate', rate(e.interval)], ['Range', e.range], ['Gunner', 'Hold']]; break;
      case 'miner': status = { toPile: 'Walking to the ore', dig: 'Digging', ret: e.carried > 0 ? `Carrying ${e.carried.toFixed(0)} gold` : 'Returning', hide: 'Taking cover' }[e.state]; stats = [['Dig speed', '×' + e.dig], ['Walk speed', e.walk], ['Gold / trip', (CFG.goldPerTrip * digMult()).toFixed(1)], ['Morale', '×' + digMult().toFixed(2)]]; break;
      case 'barricade': status = 'Stops raiders and absorbs their fire'; stats = [['Width', '×' + CFG.barricade.width[e.level - 1]], ['Blocks', 'Bullets']]; break;
      case 'mine': status = `${minersAt(e)} miners working here · ${mines().length} mine${mines().length > 1 ? 's' : ''} in your village`; stats = [['Dig speed', '×' + mineDig(e)], ['Adds room for', mineSlots(e) + ' miners'], ['Gold waiting', G.goldWaiting.toFixed(0)], ['Value', '$' + Math.round(G.goldWaiting * CFG.goldValue)]]; break;
    }
    stats.unshift(['Health', `${Math.ceil(e.hp)}/${e.max}`]);
    const up = e.level >= 3 ? `<button class="btn" disabled>Max level</button>` : `<button class="btn" data-cmd="up" ${canUp ? '' : 'disabled'}>Upgrade $${cost} <kbd data-key="upgrade">${keyLabel('upgrade')}</kbd></button>`;
    const hc = healCost(e), heal = hc ? `<button class="btn red" data-cmd="heal" ${G.money >= hc ? '' : 'disabled'}>${isLiving(e) ? 'Heal' : 'Repair'} $${hc}</button>` : '';
    const extra = heal + (e.kind === 'soldier' && e.mode !== 'auto' ? `<button class="btn blue" data-cmd="rel">Release <kbd data-key="release">${keyLabel('release')}</kbd></button>` : e.kind === 'mine' ? `<button class="btn blue" data-cmd="hire" ${G.money >= CFG.minerCost && minersAt(e) < mineSlots(e) ? '' : 'disabled'}>Hire $${CFG.minerCost}</button>` : '');
    const hint = e.kind === 'soldier' ? `<p style="margin:8px 0 0;font-size:13px;color:#6b4f2c">Shift+click the ground, or point and press <kbd data-key="order">${keyLabel('order')}</kbd>, to send him there. He holds that spot until released.</p>` : '';
    card.innerHTML = `<h3>${nameOf(e)}<span class="pips">${pips}</span></h3><div class="st">${status}</div>
      <div class="stats">${stats.map(([k, v]) => `<span>${k} <b>${v}</b></span>`).join('')}</div>
      ${e.level < 3 ? `<div class="next"><b>Next level:</b> ${describeNext(e)}</div>` : ''}
      <div class="btns">${up}${extra}</div>${hint}`;
  },
  // ---------- screens ----------
  clearOverlays() { const b = $('#banner'); if (b) b.style.opacity = 0; for (const d of this.dmgs) d.el.remove(); this.dmgs = []; this.threats = []; $('#alert').classList.remove('on'); },
  show(id) { if (id === 'end' || id === 'menu') this.clearOverlays(); document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === id)); document.querySelectorAll('.book').forEach(b => b.classList.remove('on')); },
  showEnd(won, reason) {
    $('#endTitle').textContent = won ? 'Victory' : 'The village has fallen';
    $('#endTitle').style.background = won ? 'linear-gradient(180deg,#d9a441,#8a5a10)' : '';
    $('#endWhy').textContent = won ? '' : `${PLAYER_NAME || 'Commander'}, ${reason.charAt(0).toLowerCase() + reason.slice(1)}`;
    const st = [['Most mines at once', G.maxMines], ['Waves beaten', G.wavesBeaten], ['Raiders defeated', G.kills], ['Gold shipped', '$' + G.goldShipped], ['Mines built', G.minesBuilt], ['Time', fmtTime(G.time)]];
    $('#endStats').innerHTML = st.map(([k, v]) => `<div>${k}<b>${v}</b></div>`).join('');
    this.show('end'); document.getElementById('hud').hidden = true;
  },
  book(screen, kind, keep) {
    const host = screen.querySelector('[data-bookhost]');
    if (!keep && host.classList.contains('on') && host.dataset.kind === kind) { host.classList.remove('on'); return; }
    host.dataset.kind = kind; host.classList.add('on');
    const K = a => `<kbd data-key="${a}">${keyLabel(a)}</kbd>`;
    const layoutSeg = `<span class="seg" data-set="layout"><button data-v="qwerty" class="${SETTINGS.layout === 'qwerty' ? 'on' : ''}">QWERTY</button><button data-v="azerty" class="${SETTINGS.layout === 'azerty' ? 'on' : ''}">AZERTY</button></span>`;
    if (kind === 'how') host.innerHTML = `<h2>How to play</h2>
      <p><b>Goal:</b> there is no end. Grow your mining village as big as you can: build new gold mines anywhere on the map (${keyLabel('b4')}), each one costing a bit more than the last, hire miners and defend it all. You lose if every mine is destroyed or you are killed.</p>
      <h3>The gold economy</h3><ul><li>Miners dig ore and carry gold to the pile by the mine entrance.</li><li>Every 30 seconds a truck comes down the road. It drops off the food you ordered, loads the gold pile and drives away. You are paid <b>when it leaves the map safely</b>, so escort it.</li><li>Miners are one crew working for all your mines: each trip they go to the mine that needs them most. Every mine adds room for more miners; hire them with ${keyLabel('miner')}. A new mine comes with one new miner.</li><li>Money buys mines, barricades, soldiers, towers, miners, food, medkits, healing, repairs and upgrades.</li><li>Raiders sometimes drop gold, medkits or food crates. Walk over them to pick them up.</li></ul>
      <h3>Food and morale</h3><ul><li>Everyone eats. Order food, and it arrives on the next truck.</li><li>One shared morale meter: high morale means faster digging and better shooting. If food runs out, morale crashes.</li></ul>
      <h3>Raids</h3><ul><li>A new wave every minute, each harder. Waves alternate desert and forest, then come from both sides. Later waves also come up the road.</li><li>In the forest, raiders stay hidden until someone is close or they open fire.</li><li>Raiders stop at barricades and smash them. Ambushers go for the trucks. Raiders with machetes go for your miners.</li><li>From wave 4, drones fly over everything and drop bombs on miners and mines. Shoot them down.</li><li>Raiders get stronger slowly, wave after wave, forever: keep growing.</li></ul>
      <h3>Your squad</h3><ul><li>Left alone, each soldier patrols a small loop around the spot where you placed him and fights any raider he spots. When something is attacked, the one or two closest soldiers run to help, then go back to their posts.</li><li>Shift+click a soldier (or pick him in the squad list), then Shift+click the ground, or point and press ${keyLabel('order')}, to post him there. Release him and he patrols around that new spot.</li><li>Shift+click any building or unit to see its card: upgrade it (levels I → III), heal it or repair it for money. ${keyLabel('medkit')} uses a medkit on yourself.</li><li>Right click does the same as Shift+click if you have a mouse.</li></ul>`;
    else if (kind === 'controls') host.innerHTML = `<h2>Controls</h2><div class="setrow"><span>Keyboard</span>${layoutSeg}</div>
      <div class="krow" style="margin-top:12px">
        <span>${K('up')}${K('left')}${K('down')}${K('right')}</span><span>Move</span>
        <span><kbd>Click</kbd></span><span>Shoot (hold). Places a building in build mode.</span>
        <span><kbd>Shift</kbd><kbd>Click</kbd></span><span>Select a unit or building · send the selected soldier to a spot · cancel build. Right click works too.</span>
        <span>${K('order')}</span><span>Send the selected soldier to the cursor</span>
        <span>${K('reload')}</span><span>Reload · rotate the building in build mode</span>
        <span>${K('build')}</span><span>Build mode; press again for the next building (barricade → soldier → tower)</span>
        <span>${K('b1')}${K('b2')}${K('b3')}${K('b4')}</span><span>Pick barricade, soldier, tower or gold mine directly</span>
        <span>${K('medkit')}</span><span>Use a medkit on yourself ($${CFG.medkitCost}, +${CFG.medkitHeal} health)</span>
        <span>${K('food')}</span><span>Order food</span>
        <span>${K('miner')}</span><span>Hire a miner</span>
        <span>${K('next')}</span><span>Select the next soldier</span>
        <span>${K('upgrade')}</span><span>Upgrade the selection</span>
        <span>${K('release')}</span><span>Release the selected soldier (he patrols on his own again)</span>
        <span>${K('mine')}</span><span>Select the gold mine</span>
        <span><kbd>Esc</kbd>${K('pause')}</span><span>Cancel · pause menu</span>
      </div><p style="font-size:14px;margin-top:12px">Everything works on a trackpad: no right click or scroll wheel needed. Keys follow their position on the keyboard, so they work on both layouts. The switch only changes the labels.</p>`;
    else if (kind === 'settings') {
      const seg = (k, opts) => `<span class="seg" data-set="${k}">${opts.map(([v, l]) => `<button data-v="${v}" class="${String(SETTINGS[k]) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</span>`;
      host.innerHTML = `<h2>Settings</h2>
        <div class="setrow"><span>Keyboard layout</span>${layoutSeg}</div>
        <div class="setrow"><span>Sound effects</span><input type="range" min="0" max="1" step="0.05" value="${SETTINGS.volume}" data-range="volume" aria-label="Sound effects volume"></div>
        <div class="setrow"><span>Music</span><input type="range" min="0" max="1" step="0.05" value="${SETTINGS.music}" data-range="music" aria-label="Music volume"></div>
        <div class="setrow"><span>Screen shake</span>${seg('shake', [[true, 'On'], [false, 'Off']])}</div>
        <div class="setrow"><span>Damage numbers</span>${seg('dmgNumbers', [[true, 'On'], [false, 'Off']])}</div>
        <div class="setrow"><span>Health bars</span>${seg('bars', [['damaged', 'When hurt'], ['always', 'Always']])}</div>
        <div class="setrow"><span>Interface size</span>${seg('ui', [[0.85, 'Small'], [1, 'Normal'], [1.15, 'Large']])}</div>`;
    }
    host.querySelectorAll('.seg[data-set] button').forEach(b => b.addEventListener('click', () => {
      const k = b.parentElement.dataset.set; let v = b.dataset.v; v = v === 'true' ? true : v === 'false' ? false : isNaN(+v) ? v : +v;
      SETTINGS[k] = v; saveSettings(); SFX.play('click');
      if (k === 'ui') this.applyScale();
      this.refreshKeys(); this.book(screen, kind, true);
    }));
    host.querySelectorAll('[data-range]').forEach(r => r.addEventListener('input', () => { SETTINGS[r.dataset.range] = +r.value; if (r.dataset.range === 'music') { SFX.init(); MUSIC.setVol(+r.value); } else SFX.setVol(+r.value); saveSettings(); }));
  },
};

// ===== Interactive tutorial: each step ends when the player does the thing =====
const TUT = {
  i: -1, wait: 0, glowEl: null,
  seen() { try { return localStorage.getItem('htm-tut') === '1'; } catch (e) { return false; } },
  markSeen() { try { localStorage.setItem('htm-tut', '1'); } catch (e) {} },
  steps() {
    const K = a => `<kbd data-key="${a}">${keyLabel(a)}</kbd>`;
    const soldier = () => ENTS.filter(e => !e.dead && e.kind === 'soldier').sort((a, b) => dist(a, G.player) - dist(b, G.player))[0];
    const T = TOUCH;
    return [
      { t: `Welcome, ${esc(PLAYER_NAME || 'Commander')}`, b: T ? 'You run this gold mine and fight for it. Drag the gold stick at the bottom left to walk around.' : `You run this gold mine and fight for it. First, walk with ${K('up')} ${K('left')} ${K('down')} ${K('right')}. The camera follows you.`, done: () => dist(G.player, this.from) > 3.5 },
      { t: 'Shoot', b: T ? 'Hold the red <b>FIRE</b> button (bottom right). You aim at the nearest raider automatically, or straight ahead. Fire a few shots.' : `Hold the <b>click</b> to fire at the gold aim circle. ${K('reload')} reloads. Fire a few shots.`, done: () => G.shots >= 5, glow: T ? '#tFire' : null },
      { t: 'Select a soldier', b: T ? 'Tap one of your green soldiers, or tap him in the squad list on the left.' : `Hold <kbd>Shift</kbd> and click one of your green soldiers, or click him in the squad list on the left.`, done: () => G.sel && G.sel.kind === 'soldier', glow: '#squad', pin: soldier },
      { t: 'Give him an order', b: T ? 'Now tap the ground: he walks there and holds that spot.' : `Point somewhere and press ${K('order')} (or Shift+click the ground). He walks there and holds that spot. ${K('release')} lets him patrol on his own again.`, done: () => ENTS.some(e => !e.dead && e.kind === 'soldier' && e.mode !== 'auto'), pin: () => G.sel },
      { t: 'Build a barricade', b: T ? 'Tap the <b>Barricade</b> button, then tap the ground near you. Raiders stop to smash barricades.' : `Press ${K('build')} for build mode (press again for the next building), then click near you to place a barricade. Raiders stop to smash them.`, done: () => count('barricade') > 0, glow: '#s_barricade' },
      { t: 'Gold and food', b: `Miners carry gold to the pile; the truck pays you for it when it leaves the map safely. Everyone eats: ${T ? 'tap <b>Order food</b>' : `press ${K('food')}`} to order food for the next truck.`, done: () => G.pendingFood > 0 || (G.truck && G.truck.food > 0) || G.food > CFG.startFood, glow: '#res' },
      { t: 'Upgrades and repairs', b: `${T ? 'Tap your gold mine' : `Press ${K('mine')} (or Shift+click it)`} to open its card. Every unit and building has one: upgrades from I to III, healing and repairs for money.`, done: () => G.sel && G.sel.kind === 'mine', glow: '#selCard', pin: () => G.mine },
      { t: 'Build your village', b: `There is no limit: build as many gold mines as you can. Save up and ${T ? 'tap the <b>Gold mine</b> button' : `press ${K('b4')}`} to build one anywhere, then hire more miners; they work for all your mines. Raids come every minute and slowly get stronger; drones arrive from wave 4.${T ? '' : ' <kbd>Esc</kbd> opens the pause menu.'}`, final: true },
    ];
  },
  start() { this.i = 0; this.wait = 0; this.from = { x: G.player.x, z: G.player.z }; G.tutorial = true; document.body.classList.add('tutorial'); this.render(); },
  stop() { this.i = -1; G.tutorial = false; document.body.classList.remove('tutorial'); $('#tut').hidden = true; $('#tutPin').hidden = true; this.glow(null); },
  finish() { this.markSeen(); this.stop(); G.countdown = CFG.firstWave; UI.banner('Hold the mine', `First raid in ${fmtTime(CFG.firstWave)}`); UI.msg('Tutorial complete. The raiders are coming!', 'good'); SFX.play('wave'); },
  next() { this.i++; this.wait = 0; if (this.i >= this.steps().length) return this.finish(); this.render(); },
  glow(sel) { if (this.glowEl) this.glowEl.classList.remove('tut-glow'); this.glowEl = sel ? $(sel) : null; if (this.glowEl) this.glowEl.classList.add('tut-glow'); },
  render() {
    const st = this.steps(), s = st[this.i], el = $('#tut');
    el.hidden = false; el.classList.remove('done');
    el.innerHTML = `<div class="tk"><span>Tutorial · step ${this.i + 1} of ${st.length}</span><span class="dots">${st.map((_, k) => `<i class="${k < this.i ? 'done' : k === this.i ? 'on' : ''}"></i>`).join('')}</span></div>
      <h3>${s.t} <span class="ok">✓ Done!</span></h3><p>${s.b}</p>
      <div class="row">${s.final ? `<button class="btn" data-tut="go">Start the raids</button>` : `<button class="btn blue" data-tut="skip">Skip step</button>`}<button class="lnk" data-tut="end">Skip tutorial</button></div>`;
    el.querySelectorAll('[data-tut]').forEach(b => b.addEventListener('click', () => { SFX.play('click'); const a = b.dataset.tut; if (a === 'skip') this.next(); else this.finish(); R.renderer.domElement.focus(); }));
    this.glow(s.glow || null);
  },
  update(dt) {
    if (this.i < 0 || G.state !== 'playing' && G.state !== 'paused') { if (this.i >= 0 && G.state !== 'playing' && G.state !== 'paused') this.stop(); return; }
    const s = this.steps()[this.i], el = $('#tut');
    if (this.wait > 0) { this.wait -= dt; if (this.wait <= 0) this.next(); }
    else if (!s.final && s.done()) { this.wait = 1.1; el.classList.add('done'); SFX.play('coins'); }
    const pin = $('#tutPin'), tgt = s.pin && s.pin();
    if (tgt && !tgt.dead && this.wait <= 0) {
      const p = UI.project(tgt.x, tgt.kind === 'mine' ? 8 : 3, tgt.kind === 'mine' ? 8 : tgt.z);
      if (!p.behind) { pin.hidden = false; pin.style.left = p.x + 'px'; pin.style.top = p.y + 'px'; } else pin.hidden = true;
    } else pin.hidden = true;
  },
};
