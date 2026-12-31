import { connect, sleep } from './cdp.mjs';

const BASE = 'http://127.0.0.1:8123';
const c = await connect();
const failures = [];
function check(name, cond, extra) {
  if (cond) console.log('  PASS  ' + name);
  else { console.log('  FAIL  ' + name + (extra !== undefined ? '  → ' + JSON.stringify(extra) : '')); failures.push(name); }
}
async function st() { return c.eval(`JSON.parse(JSON.stringify(BF.__dev.state()))`); }
async function tp(map, px, py, dir = 0) { await c.eval(`(() => { const s = BF.__dev.state(); s.map=${JSON.stringify(map)}; s.px=${px}; s.py=${py}; s.dir=${dir}; })()`); await sleep(320); }
async function viewportInfo() {
  return c.eval(`({ iw: innerWidth, ih: innerHeight, sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight, cq: getComputedStyle(document.getElementById('game-shell')).containerType })`);
}
async function inView(sel) {
  return c.eval(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return {missing: true}; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return {x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right), bottom: Math.round(r.bottom), display: cs.display, visible: r.width > 0 && r.height > 0, inView: r.top >= -1 && r.bottom <= innerHeight + 1 && r.left >= -1 && r.right <= innerWidth + 1}; })()`);
}
async function dlgVisible() { return c.eval(`!document.getElementById('dialogue-layer').classList.contains('hidden')`); }
async function advanceByClicks() {
  let n = 0;
  while ((await dlgVisible()) && n++ < 20) { await c.click('#dialogue-box'); await sleep(80); }
  await sleep(160);
}
async function finishBattleDom(finalBoss) {
  const t0 = Date.now();
  while (Date.now() - t0 < 90000) {
    const snap = await c.eval(`(() => { const b = BF.__dev.battle(); if (!b) return null; const s = BF.__dev.state(); return {busy: b.busy, over: b.over, res: b.resultShown, hp: s.player.hp, mp: s.player.mp, maxHp: s.player.maxHp, pot: s.inventory.potion || 0, name: b.def.name}; })()`);
    if (!snap) return 'gone';
    if (snap.res) return 'shown';
    if (!snap.busy && !snap.over) {
      let action = 'attack';
      if (snap.pot > 0 && snap.hp <= Math.min(36, snap.maxHp * 0.34)) action = 'item';
      else if (snap.mp >= 7) action = (finalBoss && snap.hp < snap.maxHp * 0.45) ? 'doa' : 'sinar';
      else if (snap.hp >= snap.maxHp * 0.32) action = 'guard';
      await c.click(`#battle-command .command-btn[data-action="${action}"]`);
    }
    await sleep(190);
  }
  return 'timeout';
}

console.log('=== A. PONSEL POTRET 390 × 844 ===');
await c.setViewport(390, 844, true, 1);
await c.navigate(BASE + '/?ui=' + Date.now());
await sleep(600);
await c.eval(`localStorage.clear()`);
await c.navigate(BASE + '/?ui2=' + Date.now());
await sleep(1000);
const errStart = c.errors.length;
console.log('  viewport:', await viewportInfo());
check('pointer kasar terdeteksi (perangkat sentuh)', await c.eval(`matchMedia('(pointer: coarse)').matches`));
await c.screenshot('tests/screens/ui-01-title-portrait.png');
let ti = await inView('#btn-new');
check('tombol Mulai berada di dalam layar potret', ti.inView && ti.w > 200, ti);
await c.click('#btn-new');
await sleep(500);
await c.screenshot('tests/screens/ui-02-intro-portrait.png');
let intro = await inView('.intro-card');
check('kartu intro muat di layar potret', intro.inView && intro.w <= 390, intro);
let introScroll = await c.eval(`(() => { const el = document.querySelector('.intro-card'); return {sh: el.scrollHeight, ch: el.clientHeight, overflowY: getComputedStyle(el).overflowY}; })()`);
console.log('  intro card scroll:', introScroll);
await c.click('#intro-next'); await sleep(400);
await c.click('#intro-next'); await sleep(400);
await c.click('#intro-next'); await sleep(800);
check('masuk dunia dari intro potret', await c.eval(`BF.__dev.mode() === 'world'`));
await c.screenshot('tests/screens/ui-03-world-portrait.png');
check('kontrol sentuh tampil', (await inView('.touch-controls')).display !== 'none' && (await inView('.dpad-right')).visible && (await inView('#touch-interact')).visible);
let dp = await inView('.dpad-right'), ti2 = await inView('#touch-interact'), worldRect = await inView('#world-canvas');
console.log('  dpad-right:', dp, '\n  interact:', ti2, '\n  world:', worldRect);
check('tombol arah & A berada dalam layar', dp.inView && ti2.inView);
check('kanvas dunia muat penuh secara lebar', worldRect.w === 390, worldRect.w);

// Uji D-pad kanan dengan pointer mouse (memicu pointerdown seperti sentuhan)
let p = await c.center('.dpad-right');
let px0 = (await st()).px;
await c.mouseDown(p.x, p.y);
await sleep(560);
await c.mouseUp(p.x, p.y);
await sleep(200);
let px1 = (await st()).px;
check('tombol kanan menggerakkan Nara', px1 > px0 + 25, { px0, px1 });
await c.screenshot('tests/screens/ui-04-world-prompt-portrait.png');

// Dekati Arsa, lalu interaksi lewat tombol A
await tp('village', 352, 300, 3);
await sleep(300);
await c.screenshot('tests/screens/ui-05-near-arsa-portrait.png');
p = await c.center('#touch-interact');
await c.mouseDown(p.x, p.y);
await sleep(80);
await c.mouseUp(p.x, p.y);
await sleep(450);
check('tombol A membuka dialog', await dlgVisible());
await c.screenshot('tests/screens/ui-06-dialogue-portrait.png');
let dbox = await inView('#dialogue-box');
check('kotak dialog muat di layar potret', dbox.inView, dbox);
await advanceByClicks();
check('dialog selesai lewat ketukan & misi maju', !(await dlgVisible()) && (await st()).mainQuest === 1);

// Jurnal lewat tombol tas HUD
p = await c.center('#btn-bag');
await c.mouseDown(p.x, p.y); await sleep(60); await c.mouseUp(p.x, p.y);
await sleep(450);
check('tombol tas HUD membuka jurnal', await c.eval(`!document.getElementById('menu-overlay').classList.contains('hidden')`));
await c.screenshot('tests/screens/ui-07-journal-bag-portrait.png');
let mw = await inView('.menu-window');
check('jurnal muat di layar potret', mw.inView, mw);
await c.click('[data-close="menu-overlay"]');
await sleep(350);
await c.press('Tab');
await sleep(350);
await c.screenshot('tests/screens/ui-08-journal-quest-portrait.png');
await c.click('.menu-tab[data-tab="save"]'); await sleep(300);
await c.screenshot('tests/screens/ui-09-journal-save-portrait.png');
await c.click('[data-close="menu-overlay"]'); await sleep(300);

// Toko
await tp('village', 711, 220, 0);
await sleep(300);
p = await c.center('#touch-interact');
await c.mouseDown(p.x, p.y); await sleep(70); await c.mouseUp(p.x, p.y);
await sleep(500);
check('tombol A membuka toko di dekat Ratna', await c.eval(`!document.getElementById('shop-overlay').classList.contains('hidden')`));
await c.screenshot('tests/screens/ui-10-shop-portrait.png');
let sw = await inView('.shop-window');
check('toko muat di layar potret', sw.inView, sw);
await c.click('[data-close="shop-overlay"]');
await sleep(350);

console.log('=== B. PERTARUNGAN DI PONSEL POTRET ===');
await tp('forest', 300, 362, 3);
let inBattle = false;
for (let i = 0; i < 60 && !inBattle; i++) {
  const sel = i % 2 === 0 ? '.dpad-right' : '.dpad-left';
  p = await c.center(sel);
  await c.mouseDown(p.x, p.y); await sleep(470); await c.mouseUp(p.x, p.y);
  await sleep(60);
  inBattle = await c.eval(`BF.__dev.mode() === 'battle'`);
}
check('pertemuan acak terpicu dengan D-pad sentuh', inBattle);
if (inBattle) {
  await sleep(400);
  await c.screenshot('tests/screens/ui-11-battle-start-portrait.png');
  await sleep(1200);
  await c.screenshot('tests/screens/ui-12-battle-ready-portrait.png');
  let btn = await inView('#battle-command .cmd-attack');
  let epl = await inView('#enemy-plate');
  console.log('  tombol Serang:', btn, '\n  piringan musuh:', epl);
  check('tombol aksi & piringan musuh terlihat di potret', btn.inView && epl.inView);
  const hit = await c.eval(`(() => { const r = document.querySelector('#battle-command .cmd-attack').getBoundingClientRect(); const el = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return {tag: el && el.tagName, action: el && el.closest('[data-action]') && el.closest('[data-action]').dataset.action}; })()`);
  check('tombol Serang dapat disentuh (tidak tertutup)', hit.action === 'attack', hit);
  p = await c.center('#battle-command .cmd-attack');
  await c.mouseDown(p.x, p.y); await sleep(70); await c.mouseUp(p.x, p.y);
  await sleep(300);
  const afterTap = await c.eval(`(() => { const b = BF.__dev.battle(); return {busy: b.busy, log: document.getElementById('battle-log-text').textContent, hp: b.enemy.hp}; })()`);
  check('ketukan tombol Serang melancarkan serangan', afterTap.busy === true && afterTap.hp < (await c.eval(`(() => { const d = BF.ENEMIES[BF.__dev.battle().enemyId]; return d.maxHp; })()`)), afterTap);
  const outcome = await finishBattleDom(false);
  check('pertarungan potret selesai', outcome === 'shown', outcome);
  await sleep(400);
  await c.screenshot('tests/screens/ui-13-battle-result-portrait.png');
  const card = await inView('.result-card');
  const cont = await inView('#result-continue');
  console.log('  kartu hasil:', card, '\n  tombol lanjut:', cont);
  check('kartu hasil & tombol Lanjutkan berada di layar', card.inView && cont.inView, { card, cont });
  await c.click('#result-continue');
  await sleep(600);
  check('kembali ke dunia potret setelah menang', await c.eval(`BF.__dev.mode() === 'world'`));
  await c.screenshot('tests/screens/ui-14-world-after-battle-portrait.png');
}

console.log('=== C. PONSEL LANSKAP 844 × 390 ===');
await c.setViewport(844, 390, true, 1);
await sleep(500);
console.log('  viewport:', await viewportInfo());
await c.screenshot('tests/screens/ui-15-world-landscape.png');
let tw = await c.eval(`getComputedStyle(document.getElementById('touch-controls')).display`);
check('kontrol sentuh tetap tampil di lanskap', tw === 'block', tw);
await c.click('#btn-menu'); await sleep(400);
await c.screenshot('tests/screens/ui-16-journal-landscape.png');
let lm = await inView('.menu-window');
check('jurnal muat di layar lanskap', lm.inView, lm);
await c.click('[data-close="menu-overlay"]'); await sleep(300);

// paksa pertarungan di lanskap lewat penjelajahan
await tp('forest', 300, 362, 3);
inBattle = false;
for (let i = 0; i < 50 && !inBattle; i++) {
  const sel = i % 2 === 0 ? '.dpad-right' : '.dpad-left';
  p = await c.center(sel);
  await c.mouseDown(p.x, p.y); await sleep(470); await c.mouseUp(p.x, p.y);
  await sleep(60);
  inBattle = await c.eval(`BF.__dev.mode() === 'battle'`);
}
check('pertarungan dapat dimulai di lanskap', inBattle);
if (inBattle) {
  await sleep(1400);
  await c.screenshot('tests/screens/ui-17-battle-landscape.png');
  let cb = await inView('#battle-command');
  let hp = await inView('#enemy-plate');
  let hero = await inView('.hero-plate');
  console.log('  panel perintah:', cb, '\n  piringan musuh:', hp, '\n  panel pahlawan:', hero);
  check('semua panel pertarungan muat di lanskap', cb.inView && hp.inView && hero.inView);
  const outcome = await finishBattleDom(false);
  check('pertarungan lanskap selesai', outcome === 'shown', outcome);
  await sleep(350);
  await c.screenshot('tests/screens/ui-18-battle-result-landscape.png');
  const card = await inView('.result-card');
  check('kartu hasil muat di lanskap', card.inView, card);
  await c.click('#result-continue');
  await sleep(500);
}

console.log('=== D. KEMBALI KE DESKTOP & JUDUL BARU ===');
await c.setViewport(1440, 900, false, 1);
await c.navigate(BASE + '/?title=' + Date.now());
await sleep(1300);
await c.screenshot('tests/screens/ui-19-title-desktop-final.png');
check('judul desktop memakai pointer halus (tanpa kontrol sentuh)', !(await c.eval(`matchMedia('(pointer: coarse)').matches`)));
await c.setViewport(320, 640, true, 1); // layar sangat kecil
await c.navigate(BASE + '/?small=' + Date.now());
await sleep(1000);
await c.screenshot('tests/screens/ui-20-title-small.png');
let bt = await inView('#btn-new');
check('layar 320×640: tombol Mulai tetap dalam layar', bt.inView, bt);
await c.click('#btn-new'); await sleep(350);

console.log('=== HASIL AKHIR UI ===');
check('tidak ada error JavaScript baru', c.errors.length === errStart, c.errors.slice(errStart));
if (failures.length) console.log('GAGAL:', failures);
else console.log('SEMUA PEMERIKSAAN UI LULUS');
await c.close();
process.exit(failures.length ? 1 : 0);
