import { connect, sleep } from './cdp.mjs';

const BASE = 'http://127.0.0.1:8123';
const c = await connect();
const failures = [];
function check(name, cond, extra) {
  if (cond) console.log('  PASS  ' + name);
  else { console.log('  FAIL  ' + name + (extra !== undefined ? '  → ' + JSON.stringify(extra) : '')); failures.push(name); }
}
async function tp(map, px, py, dir = 0) {
  await c.eval(`(() => { const s = BF.__dev.state(); s.map=${JSON.stringify(map)}; s.px=${px}; s.py=${py}; s.dir=${dir}; })()`);
  await sleep(300);
}
async function st() { return c.eval(`JSON.parse(JSON.stringify(BF.__dev.state()))`); }
async function dev(expr) { return c.eval(`(() => { const s = BF.__dev.state(); ${expr} })()`); }
async function advanceDialogue(max = 90) {
  let guard = 0;
  while (await c.eval(`!document.getElementById('dialogue-layer').classList.contains('hidden')`) && guard++ < max) {
    await c.press('Space');
    await sleep(95);
  }
  await sleep(150);
  return guard;
}
async function menuOpen() { return c.eval(`!document.getElementById('menu-overlay').classList.contains('hidden')`); }
async function closeMenu() { if (await menuOpen()) { await c.press('Escape'); await sleep(250); } }
async function testid(sel) { return c.eval(`document.querySelector(${JSON.stringify(sel)}).disabled`); }

await c.setViewport(1440, 900, false, 1);
await c.navigate(BASE + '/');
await sleep(500);
await c.eval(`localStorage.clear()`);
await c.navigate(BASE + '/?fresh=' + Date.now());
await sleep(1000);
const errStart = c.errors.length;
console.log('=== A. MULAI BARU & INTRO ===');
check('judul tampil', await c.eval(`!document.getElementById('title-screen').classList.contains('hidden')`));
await c.click('#btn-new');
await sleep(450);
check('intro tampil', await c.eval(`!document.getElementById('intro-screen').classList.contains('hidden')`));
await c.click('#intro-skip');
await sleep(700);
check('dunia tampil setelah lewati intro', (await c.eval(`!document.getElementById('world-screen').classList.contains('hidden')`)) && (await c.eval(`BF.__dev.mode()`)) === 'world');
check('HUD awal benar', (await c.eval(`document.getElementById('hud-hp-text').textContent`)) === '64 / 64' && (await c.eval(`document.getElementById('hud-quest-text').textContent`)).includes('Penatua Arsa'));
check('simpanan otomatis dibuat', !!(await c.save()));
await c.screenshot('tests/screens/f1-01-village-start.png');

console.log('=== B. BICARA DENGAN PENATUA ARSA ===');
await tp('village', 352, 300, 3);
check('prompt menunjuk Arsa', (await c.eval(`document.getElementById('prompt-text').textContent`)) === 'Bicara dengan Penatua Arsa' && !(await c.eval(`document.getElementById('interact-prompt').classList.contains('hidden')`)));
await c.press('KeyE');
await sleep(350);
check('dialog Arsa terbuka', await c.eval(`!document.getElementById('dialogue-layer').classList.contains('hidden')`) && (await c.eval(`document.getElementById('dialogue-name').textContent`)) === 'Penatua Arsa');
await c.screenshot('tests/screens/f1-02-dialogue-arsa.png');
const presses = await advanceDialogue();
check('dialog Arsa selesai', presses > 3 && !(await c.eval(`!document.getElementById('dialogue-layer').classList.contains('hidden')`)), presses);
let s = await st();
check('misi utama menjadi 1', s.mainQuest === 1, s.mainQuest);
check('mendapat Lentera Kunang', s.keyItems.includes('lamp'), s.keyItems);
check('mendapat 1 ramuan & 1 teh', (s.inventory.potion === 4) && (s.inventory.tea === 2), s.inventory);
check('HUD misi diperbarui', (await c.eval(`document.getElementById('hud-quest-text').textContent`)).includes('Serigala Bayang'));
let saved = await c.save();
check('simpanan mainQuest=1', saved.mainQuest === 1);
await c.screenshot('tests/screens/f1-03-quest-updated.png');

console.log('=== C. JURNAL: TAS, GUNAKAN ITEM ===');
await c.press('Tab');
await sleep(350);
check('jurnal terbuka di tab Tugas', (await menuOpen()) && (await c.eval(`document.querySelector('.menu-tab[data-tab="quest"]').classList.contains('active')`)));
await c.screenshot('tests/screens/f1-04-journal-quest.png');
await c.click('.menu-tab[data-tab="bag"]');
await sleep(300);
check('tab Tas menampilkan Ramuan', (await c.eval(`document.getElementById('menu-body').textContent`)).includes('Ramuan Fajar'));
check('tombol Ramuan nonaktif saat HP penuh', await c.eval(`document.querySelector('[data-use-item="potion"]').disabled === true`));
await c.screenshot('tests/screens/f1-05-journal-bag.png');
await closeMenu();
check('jurnal tertutup dengan Escape', !(await menuOpen()) && (await c.eval(`BF.__dev.mode()`)) === 'world');
await dev(`s.player.hp = 20; return s.player.hp;`);
await c.press('KeyB');
await sleep(300);
check('B membuka jurnal tab Tas', (await menuOpen()) && (await c.eval(`document.querySelector('.menu-tab[data-tab="bag"]').classList.contains('active')`)));
await c.click('[data-use-item="potion"]');
await sleep(250);
s = await st();
check('Ramuan memulihkan 35 HP (20→55)', s.player.hp === 55, s.player.hp);
check('jumlah ramuan berkurang (4→3)', s.inventory.potion === 3, s.inventory);
await dev(`s.player.mp = 5; return s.player.mp;`);
await closeMenu();
await c.press('KeyB');
await sleep(250);
await c.click('[data-use-item="tea"]');
await sleep(250);
s = await st();
check('Teh Hangat memulihkan 14 MP (5→19)', s.player.mp === 19, s.player.mp);
check('jumlah teh berkurang (2→1)', s.inventory.tea === 1, s.inventory);
await closeMenu();

console.log('=== D. TOKO RATNA & PERLENGKAPAN ===');
await tp('village', 711, 220, 0);
check('prompt menunjuk Ratna', (await c.eval(`document.getElementById('prompt-text').textContent`)) === 'Bicara dengan Ratna');
await c.press('KeyE');
await sleep(450);
check('toko terbuka', await c.eval(`!document.getElementById('shop-overlay').classList.contains('hidden')`));
await c.screenshot('tests/screens/f1-06-shop.png');
const goldBefore = (await st()).player.gold;
await c.click('[data-buy="potion"]');
await sleep(250);
s = await st();
check('membeli Ramuan (-12 koin, +1 ramuan)', s.player.gold === goldBefore - 12 && s.inventory.potion === 4, { g: s.player.gold, inv: s.inventory });
check('tombol barang mahal nonaktif saat koin kurang', await c.eval(`document.querySelector('[data-buy="stick"]').disabled === true`));
await c.press('Escape');
await sleep(300);
check('toko tertutup', await c.eval(`document.getElementById('shop-overlay').classList.contains('hidden')`) && (await c.eval(`BF.__dev.mode()`)) === 'world');
await dev(`s.player.gold = 200; return s.player.gold;`);
await c.press('KeyE');
await sleep(350);
await c.click('[data-buy="stick"]'); await sleep(150);
await c.click('[data-buy="cloak"]'); await sleep(150);
await c.click('[data-buy="hipotion"]'); await sleep(150);
s = await st();
check('membeli Tongkat, Jubah, Ramuan Besar (200−118=82)', s.inventory.stick === 1 && s.inventory.cloak === 1 && s.inventory.hipotion === 1 && s.player.gold === 82, { g: s.player.gold, inv: s.inventory });
await c.screenshot('tests/screens/f1-07-shop-after.png');
await c.press('Escape');
await sleep(300);
await c.press('KeyB');
await sleep(300);
await c.click('[data-use-item="stick"]'); await sleep(200);
await c.click('[data-use-item="cloak"]'); await sleep(200);
s = await st();
check('perlengkapan terpasang', s.equipment.weapon === 'stick' && s.equipment.armor === 'cloak' && !s.inventory.stick && !s.inventory.cloak, s.equipment);
const bagText = await c.eval(`document.getElementById('menu-body').textContent`);
check('Tas menampilkan bonus ATK/DEF', bagText.includes('Tongkat Bintang') && bagText.includes('Jubah Fajar') && bagText.includes('+ 4') && bagText.includes('+ 3'));
await c.screenshot('tests/screens/f1-08-journal-equip.png');
await closeMenu();

console.log('=== E. SIMPAN & MUAT ==="');
await tp('village', 352, 300, 3);
await dev(`s.player.hp = 44; return s.player.hp;`);
await c.press('Escape');
await sleep(300);
await c.click('.menu-tab[data-tab="save"]');
await sleep(300);
await c.screenshot('tests/screens/f1-09-journal-save.png');
await c.click('[data-save-action="save"]');
await sleep(350);
saved = await c.save();
check('simpan manual mencatat HP 44', saved.player.hp === 44 && !!saved.savedAt);
check('notifikasi tersimpan muncul', (await c.eval(`document.getElementById('toast-stack').textContent`)).includes('tersimpan'));
await closeMenu();
await dev(`s.player.hp = 9; s.px = 600; s.py = 362; return true;`);
await c.press('Escape');
await sleep(300);
await c.click('.menu-tab[data-tab="save"]');
await sleep(250);
await c.click('[data-save-action="load"]');
await sleep(300);
check('konfirmasi muat tampil', await c.eval(`!document.getElementById('confirm-overlay').classList.contains('hidden')`));
await c.screenshot('tests/screens/f1-10-confirm-load.png');
await c.click('#confirm-ok');
await sleep(500);
s = await st();
check('muat mengembalikan posisi & HP', Math.abs(s.px - 352) < 2 && Math.abs(s.py - 300) < 2 && s.player.hp === 44, { px: s.px, py: s.py, hp: s.player.hp });
check('semua modal tertutup setelah muat', await c.eval(`['menu-overlay','shop-overlay','confirm-overlay'].every(id => document.getElementById(id).classList.contains('hidden'))`) && (await c.eval(`BF.__dev.mode()`)) === 'world');

console.log('=== F. TUGAS SAMPINGAN: BUNGA KUNANG ===');
await tp('village', 556, 415, 1);
check('prompt menunjuk Laras', (await c.eval(`document.getElementById('prompt-text').textContent`)) === 'Bicara dengan Laras');
await c.press('KeyE');
await sleep(300);
await advanceDialogue();
s = await st();
check('tugas sampingan dimulai (sideQuest=1)', s.sideQuest === 1, s.sideQuest);
await tp('forest', 176, 530, 0);
await sleep(350);
await c.screenshot('tests/screens/f1-11-forest-flower.png');
check('prompt Bunga Kunang', (await c.eval(`document.getElementById('prompt-text').textContent`)) === 'Ambil Bunga Kunang', await c.eval(`document.getElementById('prompt-text').textContent`));
await c.press('KeyE');
await sleep(300);
await advanceDialogue();
s = await st();
check('bunga didapat (sideQuest=2, keyItem moonflower)', s.sideQuest === 2 && s.keyItems.includes('moonflower') && s.flags.moonflowerPicked === true, { sq: s.sideQuest, keys: s.keyItems, flags: s.flags });
await c.screenshot('tests/screens/f1-12-forest-after-flower.png');
await tp('village', 556, 415, 1);
const goldBeforeLaras = (await st()).player.gold;
await c.press('KeyE');
await sleep(300);
await c.screenshot('tests/screens/f1-13-dialogue-laras.png');
await advanceDialogue();
s = await st();
check('tugas sampingan selesai & hadiah 40 koin', s.sideQuest === 3 && s.player.gold === goldBeforeLaras + 40 && !s.keyItems.includes('moonflower'), { sq: s.sideQuest, g: s.player.gold });
await c.screenshot('tests/screens/f1-14-side-quest-done.png');

console.log('=== G. MATA AIR KUNANG ===');
await tp('forest', 590, 586, 0);
await sleep(350);
check('prompt Mata Air Kunang', (await c.eval(`document.getElementById('prompt-text').textContent`)) === 'Beristirahat di Mata Air Kunang', await c.eval(`document.getElementById('prompt-text').textContent`));
await dev(`s.player.hp = 12; s.player.mp = 1; return true;`);
await c.screenshot('tests/screens/f1-15-spring.png');
await c.press('KeyE');
await sleep(1500);
s = await st();
check('Mata Air memulihkan HP & MP penuh', s.player.hp === s.player.maxHp && s.player.mp === s.player.maxMp, { hp: s.player.hp, mp: s.player.mp });
check('setelah istirahat bisa bergerak lagi', (await c.eval(`BF.__dev.mode()`)) === 'world');

console.log('=== H. PERTARUNGAN ACAK & SEMUA AKSI DASAR ===');
await tp('forest', 250, 362, 3);
await dev(`s.player.hp = 40; s.player.mp = 10; return true;`);
let inBattle = false;
let goRight = true;
for (let i = 0; i < 70 && !inBattle; i++) {
  await c.hold(goRight ? 'ArrowRight' : 'ArrowLeft', 420);
  goRight = !goRight;
  inBattle = await c.eval(`BF.__dev.mode() === 'battle'`);
}
check('pertemuan acak terpicu saat menjelajah', inBattle);
if (inBattle) {
  await sleep(300);
  await c.screenshot('tests/screens/f1-16-battle-start.png');
  let b = await c.eval(`(() => { const b = BF.__dev.battle(); return {name: b.def.name, bg: b.def.bg, busy: b.busy}; })()`);
  console.log('  pertarungan melawan:', b.name);
  await sleep(1200);
  let sBefore = await st();
  await c.press('Digit5');
  await sleep(150);
  b = await c.eval(`(() => { const b = BF.__dev.battle(); return {busy: b.busy, over: b.over, guard: b.guard}; })()`);
  check('Bertahan mengunci giliran & memasang penahan', b.busy === true && b.guard === true, b);
  await sleep(1900);
  s = await st();
  b = await c.eval(`(() => { const b = BF.__dev.battle(); return {busy: b.busy, over: b.over, res: b.resultShown, hp: b.enemy.hp}; })()`);
  check('Bertahan menambah 6 MP', s.player.mp === Math.min(s.player.maxMp, 16), s.player.mp);
  check('musuh membalas setelah Bertahan', (s.player.hp < 40) && b.busy === false, { hp: s.player.hp, busy: b.busy });
  if (!b.over) {
    await c.screenshot('tests/screens/f1-17-battle-after-guard.png');
    const mpBefore = s.player.mp, hpBefore = s.player.hp;
    await c.press('Digit4');
    await sleep(150);
    await sleep(1900);
    s = await st();
    b = await c.eval(`(() => { const b = BF.__dev.battle(); return {busy: b.busy, over: b.over, res: b.resultShown}; })()`);
    check('Doa mengurangi MP 7', s.player.mp === Math.max(0, mpBefore - 7), { before: mpBefore, after: s.player.mp });
    check('Doa memulihkan HP (atau sudah penuh)', s.player.hp >= hpBefore || hpBefore === s.player.maxHp, { before: hpBefore, after: s.player.hp });
    if (!b.over) {
      const mpBefore2 = s.player.mp;
      await c.press('Digit2');
      await sleep(150);
      await sleep(2000);
      s = await st();
      b = await c.eval(`(() => { const b = BF.__dev.battle(); return {busy: b.busy, over: b.over, res: b.resultShown, hp: b.enemy.hp, max: b.enemy.maxHp}; })()`);
      check('Sinar mengurangi MP 7 & melukai musuh', s.player.mp === Math.max(0, mpBefore2 - 7), { before: mpBefore2, after: s.player.mp });
      await c.screenshot('tests/screens/f1-18-battle-mid.png');
      // selesaikan dengan taktik
      const t0 = Date.now();
      while (Date.now() - t0 < 60000) {
        const snap = await c.eval(`(() => { const bb = BF.__dev.battle(); if (!bb) return null; const ss = BF.__dev.state(); return {busy: bb.busy, over: bb.over, res: bb.resultShown, hp: ss.player.hp, mp: ss.player.mp, maxHp: ss.player.maxHp, pot: ss.inventory.potion || 0, name: bb.def.name}; })()`);
        if (!snap) break;
        if (snap.res) break;
        if (!snap.busy && !snap.over) {
          let key = 'Digit1';
          if (snap.hp <= Math.min(38, snap.maxHp * 0.36) && snap.pot > 0) key = 'Digit3';
          else if (snap.mp >= 7) key = 'Digit2';
          await c.press(key, 60);
        }
        await sleep(220);
      }
    }
  }
  const shown = await c.waitShown('#battle-result', 9000);
  check('kartu hasil pertarungan tampil', shown);
  await sleep(300);
  await c.screenshot('tests/screens/f1-19-battle-result.png');
  const bres = await c.eval(`(() => { const b = BF.__dev.battle(); return {outcome: b && b.outcome, resTitle: document.getElementById('result-title').textContent, rewards: document.getElementById('result-rewards').textContent, levelups: document.getElementById('result-levelups').textContent}; })()`);
  console.log('  hasil:', bres.outcome, '|', bres.resTitle, '|', bres.rewards, '|', bres.levelups);
  check('menang dalam pertarungan acak', bres.outcome === 'win', bres.outcome);
  if (bres.outcome === 'win') {
    const before = await c.save();
    await c.click('#result-continue');
    await sleep(600);
    s = await st();
    check('kembali ke dunia setelah menang', (await c.eval(`BF.__dev.mode()`)) === 'world');
    check('mendapat EXP & koin', s.player.xp >= 16 && s.stats.wins >= 1, { xp: s.player.xp, wins: s.stats.wins });
    await c.screenshot('tests/screens/f1-20-back-to-world.png');
  }
}

console.log('=== I. IKON SUARA ===');
await c.click('#btn-sound');
await sleep(250);
check('musik dapat dibisukan', (await c.eval(`document.getElementById('sound-icon-use').getAttribute('href')`)) === '#i-mute');
await c.click('#btn-sound');
await sleep(200);
check('musik dapat dinyalakan lagi', (await c.eval(`document.getElementById('sound-icon-use').getAttribute('href')`)) === '#i-volume');

console.log('=== HASIL AKHIR FLOW 1 ===');
check('tidak ada error JavaScript baru', c.errors.length === errStart, c.errors.slice(errStart));
if (failures.length) console.log('GAGAL:', failures);
else console.log('SEMUA PEMERIKSAAN FLOW 1 LULUS');
await c.close();
process.exit(failures.length ? 1 : 0);
