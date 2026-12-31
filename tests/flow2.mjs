import { connect, sleep } from './cdp.mjs';

const BASE = 'http://127.0.0.1:8123';
const c = await connect();
const failures = [];
function check(name, cond, extra) {
  if (cond) console.log('  PASS  ' + name);
  else { console.log('  FAIL  ' + name + (extra !== undefined ? '  → ' + JSON.stringify(extra) : '')); failures.push(name); }
}
async function tp(map, px, py, dir = 0) { await c.eval(`(() => { const s = BF.__dev.state(); s.map=${JSON.stringify(map)}; s.px=${px}; s.py=${py}; s.dir=${dir}; })()`); await sleep(300); }
async function st() { return c.eval(`JSON.parse(JSON.stringify(BF.__dev.state()))`); }
async function dev(expr) { return c.eval(`(() => { const s = BF.__dev.state(); ${expr} })()`); }
async function dialogVisible() { return c.eval(`!document.getElementById('dialogue-layer').classList.contains('hidden')`); }
async function advanceDialogue(max = 100) {
  let guard = 0;
  while ((await dialogVisible()) && guard++ < max) { await c.press('Space'); await sleep(95); }
  await sleep(180);
  return guard;
}
async function closeMenu() { if (await c.eval(`!document.getElementById('menu-overlay').classList.contains('hidden')`)) { await c.press('Escape'); await sleep(280); } }

await c.setViewport(1440, 900, false, 1);
await c.navigate(BASE + '/?flow2=' + Date.now());
await sleep(900);
const errStart = c.errors.length;

console.log('=== MENYIAPKAN SIMPANAN DEKAT JEMBATAN ===');
let base = await c.save();
if (!base) base = { version: 1, inventory: {}, equipment: {}, keyItems: [], flags: {}, defeated: {}, stats: {} };
base.player = { lvl: 4, xp: 125, maxHp: 94, hp: 94, maxMp: 41, mp: 41, atk: 18, def: 8, gold: 150 };
base.equipment = { weapon: 'stick', armor: 'cloak' };
base.inventory = { potion: 6, tea: 3, hipotion: 2 };
base.keyItems = ['lamp'];
base.flags = { moonflowerPicked: true, brazier1: false, brazier2: false };
base.defeated = { serigala: false, raja: false };
base.mainQuest = 1; base.sideQuest = 3; base.litPillars = 0; base.completed = false;
base.map = 'forest'; base.px = 585; base.py = 348; base.dir = 3;
base.playTime = 640; base.stats = { battles: 12, wins: 10, coinsEarned: 130, steps: 3000 };
base.savedAt = Date.now() - 5000;
await c.setSave(base);
await c.navigate(BASE + '/?flow2b=' + Date.now());
await sleep(900);
check('tombol Lanjutkan tampil dengan simpanan', !(await c.eval(`document.getElementById('btn-continue').classList.contains('hidden')`)));
await c.click('#btn-continue');
await sleep(700);
check('simpanan dimuat ke Hutan Kunang', (await c.eval(`BF.__dev.mode()`)) === 'world' && (await st()).map === 'forest');
await c.screenshot('tests/screens/f2-01-forest-near-plaza.png');

console.log('=== A. SERIGALA BAYANG (GERBANG AKAR) ===');
await c.hold('ArrowRight', 520);
let inBattle = await c.waitFor(`BF.__dev.mode() === 'battle'`, 3500);
check('memasuki arena memicu Serigala Bayang', inBattle && (await c.eval(`document.getElementById('enemy-name').textContent`)) === 'Serigala Bayang', await c.eval(`BF.__dev.mode()`));
await sleep(450);
await c.screenshot('tests/screens/f2-02-wolf-start.png');
await sleep(1100);
let b = await c.eval(`(() => { const b = BF.__dev.battle(); return {name: b.def.name, maxHp: b.enemy.maxHp, busy: b.busy}; })()`);
check('statistik Serigala Bayang benar', b.maxHp === 98 && b.busy === false, b);
await c.press('Digit6');
await sleep(350);
b = await c.eval(`(() => { const b = BF.__dev.battle(); return {alive: !!b, busy: b && b.busy, log: document.getElementById('battle-log-text').textContent}; })()`);
check('bos tidak dapat dikabur', b.alive === true && b.busy === false && b.log.includes('Tidak ada jalan mundur'), b);
await c.press('Digit2'); // Sinar pembuka
await sleep(140);

async function finishBattle(finalBoss) {
  const t0 = Date.now();
  let last = '';
  while (Date.now() - t0 < 120000) {
    const snap = await c.eval(`(() => { const bb = BF.__dev.battle(); if (!bb) return null; const ss = BF.__dev.state(); return {busy: bb.busy, over: bb.over, res: bb.resultShown, hp: ss.player.hp, mp: ss.player.mp, maxHp: ss.player.maxHp, maxMp: ss.player.maxMp, pot: ss.inventory.potion || 0, eh: bb.enemy.hp, emax: bb.enemy.maxHp, name: bb.def.name}; })()`);
    if (!snap) return { gone: true };
    if (snap.res) return snap;
    if (!snap.busy && !snap.over) {
      let key = 'Digit1';
      if (snap.pot > 0 && snap.hp <= Math.min(36, snap.maxHp * 0.34)) key = 'Digit3';
      else if (snap.mp >= 7) key = (finalBoss && snap.hp < snap.maxHp * 0.66) ? 'Digit4' : 'Digit2';
      else if (finalBoss && snap.hp >= snap.maxHp * 0.4) key = 'Digit5';
      else key = 'Digit1';
      if (snap.name === 'Serigala Bayang' && snap.mp < 7 && snap.hp < snap.maxHp * 0.45 && snap.pot > 0) key = 'Digit3';
      last = key;
      await c.press(key, 55);
    }
    await sleep(170);
  }
  throw new Error('Pertarungan tidak selesai. Aksi terakhir: ' + last);
}

// Uji enrage: turunkan HP Serigala sedikit agar melewati ambang amarah, lalu selesaikan
await c.eval(`(() => { const b = BF.__dev.battle(); b.enemy.hp = 36; return b.enemy.hp; })()`);
await sleep(200);
let res = await finishBattle(false);
check('pertarungan Serigala selesai', res && res.res === true, res);
await c.screenshot('tests/screens/f2-03-wolf-result.png');
let rtxt = await c.eval(`({ title: document.getElementById('result-title').textContent, rewards: document.getElementById('result-rewards').textContent, levelups: document.getElementById('result-levelups').textContent, loot: (document.querySelector('.result-loot') || {}).textContent || '' })`);
console.log('  hasil Serigala:', JSON.stringify(rtxt));
check('kartu kemenangan Serigala tampil', rtxt.title === 'Kemenangan!' && rtxt.rewards.includes('EXP') && rtxt.rewards.includes('+78'), rtxt);
check('naik level setelah Serigala', rtxt.levelups.includes('Level 5'), rtxt.levelups);
await c.click('#result-continue');
await sleep(900);
let s = await st();
check('Serigala tercatat kalah & misi maju ke Kuil', s.defeated.serigala === true && s.mainQuest === 2, { d: s.defeated, q: s.mainQuest });
check('mendapat Embun Fajar', s.keyItems.includes('embun'), s.keyItems);
check('naik ke level 5 dengan stat bertambah', s.player.lvl === 5 && s.player.maxHp === 104 && s.player.maxMp === 46 && s.player.atk === 20 && s.player.def === 9, { lvl: s.player.lvl, hp: s.player.maxHp, mp: s.player.maxMp, atk: s.player.atk, def: s.player.def });
check('HUD menampilkan Lv. 5 & tugas baru', (await c.eval(`document.getElementById('hud-lv').textContent`)) === 'Lv. 5' && (await c.eval(`document.getElementById('hud-quest-text').textContent`)).includes('Percikan Fajar'));
check('simpanan otomatis setelah bos', (await c.save()).mainQuest === 2 && (await c.save()).defeated.serigala === true);
await c.screenshot('tests/screens/f2-04-after-wolf.png');

console.log('=== B. JEMBATAN TERBUKA & PINDAH KE KUIL ===');
await tp('forest', 770, 348, 3);
await sleep(250);
await c.screenshot('tests/screens/f2-05-bridge-open.png');
await c.hold('ArrowRight', 640);
s = await st();
check('akar penghalang tidak lagi menahan langkah', s.px > 838, Math.round(s.px));
await c.screenshot('tests/screens/f2-06-bridge-crossed.png');
await tp('forest', 1034, 348, 3);
await c.hold('ArrowRight', 420);
await sleep(1300);
s = await st();
check('pintu timur hutan membawa ke Kuil Embun', s.map === 'temple' && Math.abs(s.px - 64) < 3 && Math.abs(s.py - 368) < 3, { map: s.map, px: s.px, py: s.py });
check('HUD lokasi menjadi Kuil Embun', (await c.eval(`document.getElementById('hud-location-text').textContent`)) === 'Kuil Embun');
await c.screenshot('tests/screens/f2-07-temple-arrival.png');

console.log('=== C. DUA PERCIKAN FAJAR ===');
await tp('temple', 416, 240, 1);
await c.hold('ArrowUp', 450);
s = await st();
check('gerbang kabut menahan sebelum dua percikan menyala', s.py >= 232, Math.round(s.py));
await c.screenshot('tests/screens/f2-08-temple-mist-closed.png');
await tp('temple', 208, 332, 1);
check('prompt brazier kiri', (await c.eval(`document.getElementById('prompt-text').textContent`)) === 'Nyalakan Percikan Fajar', await c.eval(`document.getElementById('prompt-text').textContent`));
await c.press('KeyE');
await sleep(350);
check('dialog menyalakan percikan terbuka', await dialogVisible());
await c.screenshot('tests/screens/f2-09-brazier-dialog.png');
await advanceDialogue();
s = await st();
check('percikan kiri menyala (1/2)', s.litPillars === 1 && s.flags.brazier1 === true, { lit: s.litPillars, flags: s.flags });
await tp('temple', 416, 240, 1);
await c.hold('ArrowUp', 450);
s = await st();
check('gerbang masih tertutup dengan satu percikan', s.py >= 232, Math.round(s.py));
await tp('temple', 624, 332, 1);
check('prompt brazier kanan', (await c.eval(`document.getElementById('prompt-text').textContent`)) === 'Nyalakan Percikan Fajar', await c.eval(`document.getElementById('prompt-text').textContent`));
await c.press('KeyE');
await sleep(300);
// lanjutkan sampai dua percikan menyala dan dialog susulan selesai
let guard = 0;
while (guard++ < 100) {
  if (await dialogVisible()) { await c.press('Space'); await sleep(90); continue; }
  if ((await c.eval(`BF.__dev.state().litPillars`)) >= 2) break;
  await sleep(120);
}
await sleep(300);
s = await st();
check('kedua percikan menyala (2/2)', s.litPillars === 2 && s.flags.brazier1 === true && s.flags.brazier2 === true, { lit: s.litPillars, flags: s.flags });
check('dialog susulan selesai & kembali ke dunia', !(await dialogVisible()) && (await c.eval(`BF.__dev.mode()`)) === 'world');
await tp('temple', 416, 290, 0);
await sleep(350);
await c.screenshot('tests/screens/f2-10-temple-both-lit.png');
check('gerbang kabut kini terbuka (tanpa tabrakan)', await c.eval(`(() => { const s = BF.__dev.state(); s.px = 416; s.py = 240; return BF.isBarrierOpen('temple', s); })()`));

console.log('=== D. RAJA BAYANG ===');
await tp('temple', 416, 222, 1);
await c.hold('ArrowUp', 520);
inBattle = await c.waitFor(`BF.__dev.mode() === 'battle'`, 3500);
check('memasuki ruang terdalam memicu Raja Bayang', inBattle && (await c.eval(`document.getElementById('enemy-name').textContent`)) === 'Raja Bayang', await c.eval(`BF.__dev.mode()`));
await sleep(400);
await c.screenshot('tests/screens/f2-11-raja-start.png');
await sleep(1200);
b = await c.eval(`(() => { const b = BF.__dev.battle(); return {maxHp: b.enemy.maxHp, atk: b.enemy.atk, busy: b.busy, bg: b.def.bg}; })()`);
check('statistik Raja Bayang benar', b.maxHp === 210 && b.atk === 19 && b.bg === 'boss', b);
await c.press('Digit6');
await sleep(300);
b = await c.eval(`(() => { const b = BF.__dev.battle(); return b ? {alive: true, log: document.getElementById('battle-log-text').textContent} : null; })()`);
check('Raja Bayang tidak dapat dikabur', b && b.alive && b.log.includes('Tidak ada jalan mundur'), b);
await c.press('Digit2');
// biarkan pertempuran berjalan sebentar lalu potret suasana fase
let shotMid = false;
const t0 = Date.now();
while (Date.now() - t0 < 120000) {
  const snap = await c.eval(`(() => { const bb = BF.__dev.battle(); if (!bb) return null; const ss = BF.__dev.state(); return {busy: bb.busy, over: bb.over, res: bb.resultShown, hp: ss.player.hp, mp: ss.player.mp, maxHp: ss.player.maxHp, pot: ss.inventory.potion || 0, eh: bb.enemy.hp, emax: bb.enemy.maxHp, phase2: bb.enemy.phase2, enraged: bb.enemy.enraged, turns: bb.enemy.turns, name: bb.def.name}; })()`);
  if (!snap) break;
  if (snap.res) { console.log('  Raja dikalahkan dengan HP tersisa', snap.hp, 'MP', snap.mp, 'phase2=', snap.phase2); break; }
  if (!snap.busy && !snap.over) {
    if (!shotMid && snap.phase2) { await c.screenshot('tests/screens/f2-12-raja-phase2.png'); shotMid = true; }
    let key;
    if (snap.pot > 0 && snap.hp <= Math.min(36, snap.maxHp * 0.34)) key = 'Digit3';
    else if (snap.mp >= 7) key = (snap.hp < snap.maxHp * 0.45) ? 'Digit4' : 'Digit2';
    else if (snap.hp >= snap.maxHp * 0.32) key = 'Digit5';
    else key = 'Digit1';
    await c.press(key, 55);
  }
  await sleep(170);
  if (Date.now() - t0 > 119000) throw new Error('Raja Bayang tidak selesai');
}
const shownEnd = await c.waitFor(`BF.__dev.battle() && BF.__dev.battle().resultShown`, 8000);
check('kartu hasil akhir tampil', shownEnd);
await sleep(350);
await c.screenshot('tests/screens/f2-13-raja-result.png');
rtxt = await c.eval(`({ title: document.getElementById('result-title').textContent, eyebrow: document.getElementById('result-eyebrow').textContent, loot: (document.querySelector('.result-loot') || {}).textContent || '' })`);
console.log('  hasil Raja:', JSON.stringify(rtxt));
check('kartu kemenangan akhir benar', rtxt.title === 'Cahaya Menang!' && rtxt.eyebrow === 'KEMENANGAN TERAKHIR');
s = await st();
check('Raja tercatat kalah, cerita tamat, tersimpan', s.defeated.raja === true && s.mainQuest === 4 && s.completed === true && (await c.save()).completed === true, { d: s.defeated, q: s.mainQuest, c: s.completed });
await c.click('#result-continue');
await sleep(900);
check('layar penutup muncul', await c.eval(`!document.getElementById('ending-overlay').classList.contains('hidden')`) && (await c.eval(`BF.__dev.mode()`)) === 'ending');
check('statistik penutup terisi 4 kotak', (await c.eval(`document.querySelectorAll('#ending-stats .ending-stat').length`)) === 4);
await sleep(700);
await c.screenshot('tests/screens/f2-14-ending.png');

console.log('=== E. SETELAH TAMAT ===');
await c.click('#ending-explore');
await sleep(600);
check('tombol jelajahi menutup layar penutup', (await c.eval(`BF.__dev.mode()`)) === 'world' && (await c.eval(`document.getElementById('ending-overlay').classList.contains('hidden')`)));
await tp('temple', 416, 165, 1);
await sleep(500);
check('Raja Bayang tidak muncul lagi setelah dikalahkan', (await c.eval(`BF.__dev.mode()`)) === 'world');
await tp('village', 352, 300, 3);
await c.press('KeyE');
await sleep(300);
await advanceDialogue();
check('Penatua Arsa punya dialog setelah tamat', !(await dialogVisible()) && (await c.eval(`BF.__dev.mode()`)) === 'world');
await c.press('Tab');
await sleep(350);
await c.screenshot('tests/screens/f2-15-journal-postgame.png');
await c.click('.menu-tab[data-tab="save"]');
await sleep(300);
await c.click('[data-save-action="title"]');
await sleep(320);
check('konfirmasi kembali ke judul tampil', await c.eval(`!document.getElementById('confirm-overlay').classList.contains('hidden')`) && (await c.eval(`document.getElementById('confirm-title').textContent`)).includes('Kembali ke judul'));
await c.click('#confirm-ok');
await sleep(800);
check('kembali ke layar judul', (await c.eval(`BF.__dev.mode()`)) === 'title' && await c.eval(`!document.getElementById('title-screen').classList.contains('hidden')`) && await c.eval(`document.getElementById('world-screen').classList.contains('hidden')`));
check('simpanan tamat tersedia di judul', !(await c.eval(`document.getElementById('btn-continue').classList.contains('hidden')`)) && (await c.eval(`document.getElementById('continue-meta').textContent`)).includes('Lv. 5'));
await sleep(600);
await c.screenshot('tests/screens/f2-16-title-completed.png');
await c.click('#btn-continue');
await sleep(800);
s = await st();
check('melanjutkan simpanan tamat berhasil', (await c.eval(`BF.__dev.mode()`)) === 'world' && s.completed === true && s.map === 'village' && s.mainQuest === 4, { map: s.map, q: s.mainQuest });
await c.screenshot('tests/screens/f2-17-continue-postgame.png');

console.log('=== F. KALAH & BANGKIT DI RUMAH ===');
await dev(`s.player.lvl = 1; s.player.xp = 0; s.player.maxHp = 40; s.player.hp = 4; s.player.maxMp = 10; s.player.mp = 2; s.player.atk = 2; s.player.def = 0; s.player.gold = 100; s.inventory = { potion: 0 }; s.equipment = { weapon: null, armor: null }; return true;`);
await tp('forest', 300, 362, 3);
let found = false;
for (let i = 0; i < 80 && !found; i++) {
  await c.hold(i % 2 ? 'ArrowLeft' : 'ArrowRight', 420);
  found = await c.eval(`BF.__dev.mode() === 'battle'`);
}
check('pertemuan acak terpicu untuk uji kekalahan', found);
if (found) {
  await sleep(1300);
  // serang terus tanpa bertahan sampai tumbang
  const t1 = Date.now();
  while (Date.now() - t1 < 20000) {
    const snap = await c.eval(`(() => { const bb = BF.__dev.battle(); if (!bb) return null; return {busy: bb.busy, over: bb.over, res: bb.resultShown, outcome: bb.outcome}; })()`);
    if (!snap || snap.res) break;
    if (!snap.busy && !snap.over) await c.press('Digit1', 50);
    await sleep(160);
  }
  const defeatShown = await c.waitFor(`BF.__dev.battle() && BF.__dev.battle().resultShown`, 6000);
  check('kartu kekalahan tampil', defeatShown);
  await sleep(300);
  await c.screenshot('tests/screens/f2-18-defeat.png');
  const dtxt = await c.eval(`({ title: document.getElementById('result-title').textContent, btn: document.getElementById('result-continue').textContent.trim() })`);
  check('judul & tombol kekalahan benar', dtxt.title === 'Nara Tumbang...' && dtxt.btn.includes('Bangun di Rumah'), dtxt);
  await c.click('#result-continue');
  await sleep(1200);
  s = await st();
  check('bangkit di depan rumah dengan tenaga penuh & koin berkurang 10%', s.map === 'village' && Math.abs(s.px - 176) < 2 && Math.abs(s.py - 191.4) < 2 && s.player.hp === s.player.maxHp && s.player.mp === s.player.maxMp && s.player.gold === 90, { map: s.map, px: s.px, py: s.py, hp: s.player.hp, g: s.player.gold });
  check('mode kembali world & bisa bergerak', (await c.eval(`BF.__dev.mode()`)) === 'world');
  await c.screenshot('tests/screens/f2-19-respawn.png');
}

console.log('=== HASIL AKHIR FLOW 2 ===');
check('tidak ada error JavaScript baru', c.errors.length === errStart, c.errors.slice(errStart));
if (failures.length) console.log('GAGAL:', failures);
else console.log('SEMUA PEMERIKSAAN FLOW 2 LULUS');
await c.close();
process.exit(failures.length ? 1 : 0);
