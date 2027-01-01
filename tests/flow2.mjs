import {
  BASE, advanceDialogue, connect, createSuite, dev, dialogVisible, finishBattle, sleep, state, tp,
} from './harness.mjs';

const c = await connect();
const suite = createSuite({ name: 'Flow 2' });
const check = (name, cond, extra) => suite.check(name, cond, extra);

await c.setViewport(1440, 900, false, 1);
await c.navigate(BASE + '/?flow2=' + Date.now());
await sleep(900);
const errStart = c.errors.length;

console.log('=== MENYIAPKAN SIMPANAN DEKAT JEMBATAN ===');
let base = await c.save();
if (!base) base = { version: 2, inventory: {}, equipment: {}, keyItems: [], quests: {}, flags: {}, defeated: {}, stats: {} };
base.version = 2;
base.player = { lvl: 4, xp: 125, maxHp: 94, hp: 94, maxMp: 41, mp: 41, atk: 18, def: 8, gold: 150 };
base.equipment = { weapon: 'stick', armor: 'cloak' };
base.inventory = { potion: 6, tea: 3, hipotion: 2 };
base.keyItems = ['lamp'];
base.quests = { main: 1, side: 3 };
base.flags = { moonflowerPicked: true, brazier1: false, brazier2: false };
base.defeated = { serigala: false, raja: false };
base.completed = false;
base.map = 'forest'; base.px = 585; base.py = 348; base.dir = 3;
base.playTime = 640; base.stats = { battles: 12, wins: 10, coinsEarned: 130, steps: 3000 };
base.savedAt = Date.now() - 5000;
delete base.mainQuest; delete base.sideQuest; delete base.litPillars;
await c.setSave(base);
await c.navigate(BASE + '/?flow2b=' + Date.now());
await sleep(900);
check('tombol Lanjutkan tampil dengan simpanan', !(await c.eval(`document.getElementById('btn-continue').classList.contains('hidden')`)));
await c.click('#btn-continue');
await sleep(700);
check('simpanan dimuat ke Hutan Kunang', (await c.eval(`BF.__dev.mode()`)) === 'world' && (await state(c)).map === 'forest');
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

// Uji enrage: turunkan HP Serigala sedikit agar melewati ambang amarah, lalu selesaikan
await c.eval(`(() => { const b = BF.__dev.battle(); b.enemy.hp = 36; return b.enemy.hp; })()`);
await sleep(200);
let res = await finishBattle(c, { finalBoss: false, timeout: 120000 });
check('pertarungan Serigala selesai', res && res.resultShown === true, res);
await c.screenshot('tests/screens/f2-03-wolf-result.png');
let rtxt = await c.eval(`({ title: document.getElementById('result-title').textContent, rewards: document.getElementById('result-rewards').textContent, levelups: document.getElementById('result-levelups').textContent, loot: (document.querySelector('.result-loot') || {}).textContent || '' })`);
console.log('  hasil Serigala:', JSON.stringify(rtxt));
check('kartu kemenangan Serigala tampil', rtxt.title === 'Kemenangan!' && rtxt.rewards.includes('EXP') && rtxt.rewards.includes('+78'), rtxt);
check('naik level setelah Serigala', rtxt.levelups.includes('Level 5'), rtxt.levelups);
await c.click('#result-continue');
await sleep(900);
let s = await state(c);
check('Serigala tercatat kalah & misi maju ke Kuil', s.defeated.serigala === true && s.quests.main === 2, { d: s.defeated, q: s.quests.main });
check('mendapat Embun Fajar', s.keyItems.includes('embun'), s.keyItems);
check('naik ke level 5 dengan stat bertambah', s.player.lvl === 5 && s.player.maxHp === 104 && s.player.maxMp === 46 && s.player.atk === 20 && s.player.def === 9, { lvl: s.player.lvl, hp: s.player.maxHp, mp: s.player.maxMp, atk: s.player.atk, def: s.player.def });
check('HUD menampilkan Lv. 5 & tugas baru', (await c.eval(`document.getElementById('hud-lv').textContent`)) === 'Lv. 5' && (await c.eval(`document.getElementById('hud-quest-text').textContent`)).includes('Percikan Fajar'));
const savedAfterWolf = await c.save();
check('simpanan otomatis setelah bos', savedAfterWolf.version === 2 && savedAfterWolf.quests.main === 2 && savedAfterWolf.defeated.serigala === true, { version: savedAfterWolf.version, quests: savedAfterWolf.quests, defeated: savedAfterWolf.defeated });
await c.screenshot('tests/screens/f2-04-after-wolf.png');

console.log('=== B. JEMBATAN TERBUKA & PINDAH KE KUIL ===');
await tp(c, 'forest', 770, 348, 3);
await sleep(250);
await c.screenshot('tests/screens/f2-05-bridge-open.png');
// 750 ms memberi margin aman melewati ambang lama (px > 838) pada kecepatan 106 px/dtk.
await c.hold('ArrowRight', 750);
s = await state(c);
check('akar penghalang tidak lagi menahan langkah', s.px > 838, Math.round(s.px));
await c.screenshot('tests/screens/f2-06-bridge-crossed.png');
await tp(c, 'forest', 1034, 348, 3);
await c.hold('ArrowRight', 420);
await sleep(1300);
s = await state(c);
check('pintu timur hutan membawa ke Kuil Embun', s.map === 'temple' && Math.abs(s.px - 64) < 3 && Math.abs(s.py - 368) < 3, { map: s.map, px: s.px, py: s.py });
check('HUD lokasi menjadi Kuil Embun', (await c.eval(`document.getElementById('hud-location-text').textContent`)) === 'Kuil Embun');
await c.screenshot('tests/screens/f2-07-temple-arrival.png');

console.log('=== C. DUA PERCIKAN FAJAR ===');
await tp(c, 'temple', 416, 240, 1);
await c.hold('ArrowUp', 450);
s = await state(c);
check('gerbang kabut menahan sebelum dua percikan menyala', s.py >= 232, Math.round(s.py));
await c.screenshot('tests/screens/f2-08-temple-mist-closed.png');
await tp(c, 'temple', 208, 332, 1);
check('prompt brazier kiri', (await c.eval(`document.getElementById('prompt-text').textContent`)) === 'Nyalakan Percikan Fajar', await c.eval(`document.getElementById('prompt-text').textContent`));
await c.press('KeyE');
await sleep(350);
check('dialog menyalakan percikan terbuka', await dialogVisible(c));
await c.screenshot('tests/screens/f2-09-brazier-dialog.png');
await advanceDialogue(c);
s = await state(c);
let lit = await c.eval(`BF.State.countBraziers(BF.__dev.state())`);
check('percikan kiri menyala (1/2)', lit === 1 && s.flags.brazier1 === true && s.flags.brazier2 === false && s.quests.main === 2, { lit, flags: s.flags, q: s.quests.main });
await tp(c, 'temple', 416, 240, 1);
await c.hold('ArrowUp', 450);
s = await state(c);
check('gerbang masih tertutup dengan satu percikan', s.py >= 232, Math.round(s.py));
await tp(c, 'temple', 624, 332, 1);
check('prompt brazier kanan', (await c.eval(`document.getElementById('prompt-text').textContent`)) === 'Nyalakan Percikan Fajar', await c.eval(`document.getElementById('prompt-text').textContent`));
await c.press('KeyE');
await sleep(300);
// advanceDialogue menuntaskan dialog brazier lalu dialog susulan yang antre.
const brazierPresses = await advanceDialogue(c);
await sleep(300);
s = await state(c);
lit = await c.eval(`BF.State.countBraziers(BF.__dev.state())`);
check('kedua percikan menyala (2/2)', lit === 2 && s.flags.brazier1 === true && s.flags.brazier2 === true && s.quests.main === 3, { lit, flags: s.flags, q: s.quests.main, presses: brazierPresses });
check('dialog susulan selesai & kembali ke dunia', !(await dialogVisible(c)) && (await c.eval(`BF.__dev.mode()`)) === 'world');
await tp(c, 'temple', 416, 290, 0);
await sleep(350);
await c.screenshot('tests/screens/f2-10-temple-both-lit.png');
check('gerbang kabut kini terbuka (tanpa tabrakan)', await c.eval(`(() => { const s = BF.__dev.state(); s.px = 416; s.py = 240; return BF.isBarrierOpen('temple', s); })()`));

console.log('=== D. RAJA BAYANG ===');
await tp(c, 'temple', 416, 222, 1);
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
// Potret suasana fase kedua saat giliran pemain siap, lalu selesaikan pertarungan.
let shotMid = false;
const rajaResult = await finishBattle(c, {
  finalBoss: true,
  timeout: 180000,
  onSnapshot: async (snap) => {
    if (!shotMid && snap.phase2) {
      shotMid = true;
      await c.screenshot('tests/screens/f2-12-raja-phase2.png');
    }
  },
});
console.log('  Raja dikalahkan dengan HP tersisa', rajaResult.hp, 'MP', rajaResult.mp, 'phase2=', rajaResult.phase2);
check('kartu hasil akhir tampil', rajaResult && rajaResult.resultShown === true, rajaResult);
await sleep(350);
await c.screenshot('tests/screens/f2-13-raja-result.png');
rtxt = await c.eval(`({ title: document.getElementById('result-title').textContent, eyebrow: document.getElementById('result-eyebrow').textContent, loot: (document.querySelector('.result-loot') || {}).textContent || '' })`);
console.log('  hasil Raja:', JSON.stringify(rtxt));
check('kartu kemenangan akhir benar', rtxt.title === 'Cahaya Menang!' && rtxt.eyebrow === 'KEMENANGAN TERAKHIR');
s = await state(c);
const savedEnd = await c.save();
check('Raja tercatat kalah, cerita tamat, tersimpan', s.defeated.raja === true && s.quests.main === 4 && s.completed === true && savedEnd.version === 2 && savedEnd.quests.main === 4 && savedEnd.completed === true, { d: s.defeated, q: s.quests.main, c: s.completed, saved: { version: savedEnd.version, quests: savedEnd.quests, completed: savedEnd.completed } });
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
await tp(c, 'temple', 416, 165, 1);
await sleep(500);
check('Raja Bayang tidak muncul lagi setelah dikalahkan', (await c.eval(`BF.__dev.mode()`)) === 'world');
await tp(c, 'village', 352, 300, 3);
await c.press('KeyE');
await sleep(300);
await advanceDialogue(c);
check('Penatua Arsa punya dialog setelah tamat', !(await dialogVisible(c)) && (await c.eval(`BF.__dev.mode()`)) === 'world');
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
s = await state(c);
check('melanjutkan simpanan tamat berhasil', (await c.eval(`BF.__dev.mode()`)) === 'world' && s.completed === true && s.map === 'village' && s.quests.main === 4, { map: s.map, q: s.quests.main });
await c.screenshot('tests/screens/f2-17-continue-postgame.png');

console.log('=== F. KALAH & BANGKIT DI RUMAH ===');
await dev(c, `s.player.lvl = 1; s.player.xp = 0; s.player.maxHp = 40; s.player.hp = 4; s.player.maxMp = 10; s.player.mp = 2; s.player.atk = 2; s.player.def = 0; s.player.gold = 100; s.inventory = { potion: 0 }; s.equipment = { weapon: null, armor: null }; return true;`);
await tp(c, 'forest', 300, 362, 3);
let found = false;
for (let i = 0; i < 80 && !found; i++) {
  await c.hold(i % 2 ? 'ArrowLeft' : 'ArrowRight', 420);
  found = await c.eval(`BF.__dev.mode() === 'battle'`);
}
check('pertemuan acak terpicu untuk uji kekalahan', found);
if (found) {
  // Serang terus tanpa bertahan sampai tumbang.
  const defeatResult = await finishBattle(c, { timeout: 30000, choose: () => 'Digit1' });
  check('kartu kekalahan tampil', defeatResult && defeatResult.resultShown === true && defeatResult.outcome === 'defeat', defeatResult);
  await sleep(300);
  await c.screenshot('tests/screens/f2-18-defeat.png');
  const dtxt = await c.eval(`({ title: document.getElementById('result-title').textContent, btn: document.getElementById('result-continue').textContent.trim() })`);
  check('judul & tombol kekalahan benar', dtxt.title === 'Nara Tumbang...' && dtxt.btn.includes('Bangun di Rumah'), dtxt);
  await c.click('#result-continue');
  await sleep(1200);
  s = await state(c);
  check('bangkit di depan rumah dengan tenaga penuh & koin berkurang 10%', s.map === 'village' && Math.abs(s.px - 176) < 2 && Math.abs(s.py - 191.4) < 2 && s.player.hp === s.player.maxHp && s.player.mp === s.player.maxMp && s.player.gold === 90, { map: s.map, px: s.px, py: s.py, hp: s.player.hp, g: s.player.gold });
  check('mode kembali world & bisa bergerak', (await c.eval(`BF.__dev.mode()`)) === 'world');
  await c.screenshot('tests/screens/f2-19-respawn.png');
}

console.log('=== HASIL AKHIR FLOW 2 ===');
check('tidak ada error JavaScript baru', c.errors.length === errStart, c.errors.slice(errStart));
const code = suite.finish();
await c.close();
process.exit(code);
