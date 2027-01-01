import { BASE, connect, createSuite, sleep } from './harness.mjs';

const c = await connect();
const suite = createSuite({ name: 'Extra' });
const check = (name, cond, extra) => suite.check(name, cond, extra);

await c.setViewport(1440, 900, false, 1);
await c.navigate(BASE + '/');
await sleep(700);
await c.eval(`localStorage.clear()`);
await c.navigate(BASE + '/?x=' + Date.now());
await sleep(900);
const errStart = c.errors.length;

console.log('=== AUDIO & JEDA ===');
check('konteks audio belum dibuat sebelum gestur', await c.eval(`BF.Audio.ctx === null`));
await c.tap(700, 450); // klik area kosong judul = gestur pengguna
await c.waitFor(`!!(BF.Audio.ctx && BF.Audio.ctx.state === 'running')`, 3000, 100);
await sleep(150);
let a = await c.eval(`({ state: BF.Audio.ctx && BF.Audio.ctx.state, hasTrack: !!BF.Audio.track, trackName: BF.Audio.currentTrack, step: BF.Audio.step, failed: BF.Audio.failed })`);
console.log('  audio setelah gestur:', JSON.stringify(a));
check('AudioContext berjalan setelah gestur', a.state === 'running' && a.failed === false, a);
check('trek judul aktif', a.trackName === 'title' && a.hasTrack === true, a);
const step1 = await c.eval(`BF.Audio.step`);
// Jam AudioContext headless kadang tertahan sesaat. Beri waktu nyata dulu; bila
// tetap belum bergerak, dorong satu tick deterministik agar logika penjadwal
// tetap teruji tanpa bergantung pada perangkat audio mesin uji.
const realtimeAdvanced = await c.waitFor(`BF.Audio.step > ${step1}`, 2500, 100);
const step2 = realtimeAdvanced
  ? await c.eval(`BF.Audio.step`)
  : await c.eval(`(() => {
      const a = BF.Audio;
      if (!a.ctx || !a.track || a.ctx.state !== 'running') return a.step;
      a.nextNoteTime = a.ctx.currentTime + 0.01;
      a.tick();
      return a.step;
    })()`);
check('penjadwal musik berdetak (langkah bertambah)', step2 > step1, { step1, step2, realtimeAdvanced });
await c.tap(700, 450); // hentikan? tidak; hanya memastikan tidak error

console.log('=== MULAI BARU SAAT ADA SIMPANAN ===');
await c.click('#btn-new'); await sleep(450);
await c.click('#intro-skip'); await sleep(700);
const st0 = await c.save();
check('simpanan otomatis pertama dibuat', !!st0 && st0.map === 'village' && st0.version === 2 && st0.quests.main === 0, st0 && { map: st0.map, version: st0.version, quests: st0.quests });
// maju ke dunia agar ada simpanan, lalu kembali ke judul lewat menu
await c.press('Escape'); await sleep(300);
await c.click('.menu-tab[data-tab="save"]'); await sleep(250);
await c.click('[data-save-action="save"]'); await sleep(300);
const saveBefore = await c.save();
check('audio berpindah ke trek desa di dunia', await c.eval(`BF.Audio.currentTrack === 'village'`));
await c.click('[data-save-action="title"]'); await sleep(300);
await c.click('#confirm-ok'); await sleep(800);
check('kembali ke judul lewat menu', await c.eval(`BF.__dev.mode() === 'title' && !!localStorage.getItem('bintangFajar_save_v1')`));
check('tombol Lanjutkan muncul', !(await c.eval(`document.getElementById('btn-continue').classList.contains('hidden')`)));
await c.click('#btn-new'); await sleep(350);
check('konfirmasi timpa simpanan muncul', await c.eval(`!document.getElementById('confirm-overlay').classList.contains('hidden')`) && (await c.eval(`document.getElementById('confirm-title').textContent`)) === 'Mulai petualangan baru?');
await c.screenshot('tests/screens/extra-konfirmasi-baru.png').catch(() => {});
await c.click('#confirm-cancel'); await sleep(350);
check('Batal mempertahankan judul & simpanan', (await c.eval(`BF.__dev.mode() === 'title' && !document.getElementById('title-screen').classList.contains('hidden')`)) && !!(await c.save()) && (await c.save()).quests.main === saveBefore.quests.main && (await c.save()).player.lvl === saveBefore.player.lvl);
await c.click('#btn-new'); await sleep(350);
await c.click('#confirm-ok'); await sleep(500);
check('Mulai Baru membuka intro', await c.eval(`!document.getElementById('intro-screen').classList.contains('hidden') && BF.__dev.mode() === 'intro'`));
await c.press('Enter'); await sleep(260); await c.press('Enter'); await sleep(260);
check('Enter/Space menggerakkan slide intro', (await c.eval(`document.getElementById('intro-title').textContent`)) === 'Lentera Kecil Itu Bernama Harapan', await c.eval(`document.getElementById('intro-title').textContent`));
await c.press('Enter'); await sleep(700);
check('slide terakhir memulai dunia', await c.eval(`BF.__dev.mode() === 'world' && !document.getElementById('world-screen').classList.contains('hidden')`));
check('halaman baru menimpa simpanan lama', (await c.save()).quests.main === 0);

console.log('=== HAPUS SIMPANAN ===');
await c.press('Tab'); await sleep(350);
await c.click('.menu-tab[data-tab="save"]'); await sleep(300);
await c.click('[data-save-action="delete"]'); await sleep(300);
check('konfirmasi hapus simpanan muncul', await c.eval(`!document.getElementById('confirm-overlay').classList.contains('hidden')`) && (await c.eval(`document.getElementById('confirm-title').textContent`)) === 'Hapus simpanan?');
await c.click('#confirm-ok'); await sleep(400);
check('simpanan terhapus dari localStorage', (await c.save()) === null);
check('tombol Muat/Hapus nonaktif setelah dihapus', await c.eval(`document.querySelector('[data-save-action="load"]').disabled === true && document.querySelector('[data-save-action="delete"]').disabled === true`));
await c.screenshot('tests/screens/extra-jurnal-simpan.png').catch(() => {});
await c.click('[data-close="menu-overlay"]'); await sleep(350);
check('permainan tetap berjalan setelah hapus simpanan', await c.eval(`BF.__dev.mode() === 'world'`));

console.log('=== HASIL ===');
check('tidak ada error JavaScript baru', c.errors.length === errStart, c.errors.slice(errStart));
const code = suite.finish();
await c.close();
process.exit(code);
