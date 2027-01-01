import {
  BASE, advanceDialogue, connect, createSuite, dialogVisible, finishBattle, inView, sleep, state, tp, viewportInfo,
} from './harness.mjs';

const c = await connect();
const suite = createSuite({ name: 'UI' });
const check = (name, cond, extra) => suite.check(name, cond, extra);

console.log('=== A. PONSEL POTRET 390 × 844 ===');
await c.setViewport(390, 844, true, 1);
await c.navigate(BASE + '/?ui=' + Date.now());
await sleep(600);
await c.eval(`localStorage.clear()`);
await c.navigate(BASE + '/?ui2=' + Date.now());
await sleep(1000);
const errStart = c.errors.length;
console.log('  viewport:', await viewportInfo(c));
check('pointer kasar terdeteksi (perangkat sentuh)', await c.eval(`matchMedia('(pointer: coarse)').matches`));
await c.screenshot('tests/screens/ui-01-title-portrait.png');
let ti = await inView(c, '#btn-new');
check('tombol Mulai berada di dalam layar potret', ti.inView && ti.w > 200, ti);
await c.click('#btn-new');
await sleep(500);
await c.screenshot('tests/screens/ui-02-intro-portrait.png');
let intro = await inView(c, '.intro-card');
check('kartu intro muat di layar potret', intro.inView && intro.w <= 390, intro);
let introScroll = await c.eval(`(() => { const el = document.querySelector('.intro-card'); return {sh: el.scrollHeight, ch: el.clientHeight, overflowY: getComputedStyle(el).overflowY}; })()`);
console.log('  intro card scroll:', introScroll);
await c.click('#intro-next'); await sleep(400);
await c.click('#intro-next'); await sleep(400);
await c.click('#intro-next'); await sleep(800);
check('masuk dunia dari intro potret', await c.eval(`BF.__dev.mode() === 'world'`));
await c.screenshot('tests/screens/ui-03-world-portrait.png');
check('kontrol sentuh tampil', (await inView(c, '.touch-controls')).display !== 'none' && (await inView(c, '.dpad-right')).visible && (await inView(c, '#touch-interact')).visible);
let dp = await inView(c, '.dpad-right'), ti2 = await inView(c, '#touch-interact'), worldRect = await inView(c, '#world-canvas');
console.log('  dpad-right:', dp, '\n  interact:', ti2, '\n  world:', worldRect);
check('tombol arah & A berada dalam layar', dp.inView && ti2.inView);
check('kanvas dunia muat penuh secara lebar', worldRect.w === 390, worldRect.w);

// Uji D-pad kanan dengan pointer mouse (memicu pointerdown seperti sentuhan)
let p = await c.center('.dpad-right');
let px0 = (await state(c)).px;
await c.mouseDown(p.x, p.y);
await sleep(560);
await c.mouseUp(p.x, p.y);
await sleep(200);
let px1 = (await state(c)).px;
check('tombol kanan menggerakkan Nara', px1 > px0 + 25, { px0, px1 });
await c.screenshot('tests/screens/ui-04-world-prompt-portrait.png');

// Dekati Arsa, lalu interaksi lewat tombol A
await tp(c, 'village', 352, 300, 3);
await sleep(300);
await c.screenshot('tests/screens/ui-05-near-arsa-portrait.png');
p = await c.center('#touch-interact');
await c.mouseDown(p.x, p.y);
await sleep(80);
await c.mouseUp(p.x, p.y);
await sleep(450);
check('tombol A membuka dialog', await dialogVisible(c));
await c.screenshot('tests/screens/ui-06-dialogue-portrait.png');
let dbox = await inView(c, '#dialogue-box');
check('kotak dialog muat di layar potret', dbox.inView, dbox);
await advanceDialogue(c, { click: '#dialogue-box' });
check('dialog selesai lewat ketukan & misi maju', !(await dialogVisible(c)) && (await state(c)).quests.main === 1);

// Jurnal lewat tombol tas HUD
p = await c.center('#btn-bag');
await c.mouseDown(p.x, p.y); await sleep(60); await c.mouseUp(p.x, p.y);
await sleep(450);
check('tombol tas HUD membuka jurnal', await c.eval(`!document.getElementById('menu-overlay').classList.contains('hidden')`));
await c.screenshot('tests/screens/ui-07-journal-bag-portrait.png');
let mw = await inView(c, '.menu-window');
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
await tp(c, 'village', 711, 220, 0);
await sleep(300);
p = await c.center('#touch-interact');
await c.mouseDown(p.x, p.y); await sleep(70); await c.mouseUp(p.x, p.y);
await sleep(500);
check('tombol A membuka toko di dekat Ratna', await c.eval(`!document.getElementById('shop-overlay').classList.contains('hidden')`));
await c.screenshot('tests/screens/ui-10-shop-portrait.png');
let sw = await inView(c, '.shop-window');
check('toko muat di layar potret', sw.inView, sw);
await c.click('[data-close="shop-overlay"]');
await sleep(350);

console.log('=== B. PERTARUNGAN DI PONSEL POTRET ===');
await tp(c, 'forest', 300, 362, 3);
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
  const cmdUi = await c.eval(`(() => {
    const btns = Array.from(document.querySelectorAll('#battle-command .command-btn[data-action]'));
    return {
      count: btns.length,
      actions: btns.map((b) => b.dataset.action),
      hints: btns.map((b) => { const h = b.querySelector('[data-action-hint]'); return h ? h.textContent : ''; })
    };
  })()`);
  check('enam tombol aksi dirender dari data & hint terisi', cmdUi.count === 6 && new Set(cmdUi.actions).size === 6 && cmdUi.hints.every((h) => h.length > 0), cmdUi);
  let btn = await inView(c, '#battle-command .cmd-attack');
  let epl = await inView(c, '#enemy-plate');
  console.log('  tombol Serang:', btn, '\n  piringan musuh:', epl);
  check('tombol aksi & piringan musuh terlihat di potret', btn.inView && epl.inView);
  const hit = await c.eval(`(() => { const r = document.querySelector('#battle-command .cmd-attack').getBoundingClientRect(); const el = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return {tag: el && el.tagName, action: el && el.closest('[data-action]') && el.closest('[data-action]').dataset.action}; })()`);
  check('tombol Serang dapat disentuh (tidak tertutup)', hit.action === 'attack', hit);
  p = await c.center('#battle-command .cmd-attack');
  await c.mouseDown(p.x, p.y); await sleep(70); await c.mouseUp(p.x, p.y);
  await sleep(300);
  const afterTap = await c.eval(`(() => { const b = BF.__dev.battle(); return {busy: b.busy, log: document.getElementById('battle-log-text').textContent, hp: b.enemy.hp}; })()`);
  check('ketukan tombol Serang melancarkan serangan', afterTap.busy === true && afterTap.hp < (await c.eval(`(() => { const d = BF.ENEMIES[BF.__dev.battle().enemyId]; return d.maxHp; })()`)), afterTap);
  const outcome = await finishBattle(c, { mode: 'click', finalBoss: false, timeout: 90000 });
  check('pertarungan potret selesai', outcome && outcome.resultShown === true, outcome);
  await sleep(400);
  await c.screenshot('tests/screens/ui-13-battle-result-portrait.png');
  const card = await inView(c, '.result-card');
  const cont = await inView(c, '#result-continue');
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
console.log('  viewport:', await viewportInfo(c));
await c.screenshot('tests/screens/ui-15-world-landscape.png');
let tw = await c.eval(`getComputedStyle(document.getElementById('touch-controls')).display`);
check('kontrol sentuh tetap tampil di lanskap', tw === 'block', tw);
await c.click('#btn-menu'); await sleep(400);
await c.screenshot('tests/screens/ui-16-journal-landscape.png');
let lm = await inView(c, '.menu-window');
check('jurnal muat di layar lanskap', lm.inView, lm);
await c.click('[data-close="menu-overlay"]'); await sleep(300);

// paksa pertarungan di lanskap lewat penjelajahan
await tp(c, 'forest', 300, 362, 3);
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
  let cb = await inView(c, '#battle-command');
  let hp = await inView(c, '#enemy-plate');
  let hero = await inView(c, '.hero-plate');
  console.log('  panel perintah:', cb, '\n  piringan musuh:', hp, '\n  panel pahlawan:', hero);
  check('semua panel pertarungan muat di lanskap', cb.inView && hp.inView && hero.inView);
  const outcome = await finishBattle(c, { mode: 'click', finalBoss: false, timeout: 90000 });
  check('pertarungan lanskap selesai', outcome && outcome.resultShown === true, outcome);
  await sleep(350);
  await c.screenshot('tests/screens/ui-18-battle-result-landscape.png');
  const card = await inView(c, '.result-card');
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
let bt = await inView(c, '#btn-new');
check('layar 320×640: tombol Mulai tetap dalam layar', bt.inView, bt);
await c.click('#btn-new'); await sleep(350);

console.log('=== HASIL AKHIR UI ===');
check('tidak ada error JavaScript baru', c.errors.length === errStart, c.errors.slice(errStart));
const code = suite.finish();
await c.close();
process.exit(code);
