// Menghasilkan tangkapan layar bersih untuk dokumentasi (butuh server :8123 & Chrome :9223).
import { connect, sleep } from './cdp.mjs';
import fs from 'node:fs';

const BASE = 'http://127.0.0.1:8123';
const OUT = 'docs/screenshots';
fs.mkdirSync(OUT, { recursive: true });
const c = await connect();

async function fresh() { await c.navigate(BASE + '/?shot=' + Date.now()); await sleep(1100); }
async function adv() { let n = 0; while (await c.eval(`!document.getElementById('dialogue-layer').classList.contains('hidden')`) && n++ < 30) { await c.click('#dialogue-box'); await sleep(80); } await sleep(200); }
async function tp(map, px, py, dir = 0) { await c.eval(`(() => { const s = BF.__dev.state(); s.map=${JSON.stringify(map)}; s.px=${px}; s.py=${py}; s.dir=${dir}; })()`); await sleep(400); }

// 1. Judul desktop bersih
await c.setViewport(1440, 900, false, 1);
await fresh();
await c.eval(`localStorage.clear()`);
await fresh();
await sleep(400);
await c.screenshot(OUT + '/judul.png');
console.log('judul.png');

// 2. Desa + dialog
await c.click('#btn-new'); await sleep(450);
await c.click('#intro-skip'); await sleep(800);
await sleep(600);
await c.screenshot(OUT + '/desa.png');
await tp('village', 352, 300, 3);
await c.press('KeyE'); await sleep(300);
await sleep(1100);
await c.screenshot(OUT + '/dialog.png');
await adv();

// 3. Simpanan buatan: Hutan Kunang dekat jembatan yang sudah terbuka.
// Pindah dulu ke judul agar penangan pagehide menyimpan keadaan lama, bukan menimpa simpanan buatan.
await fresh();
const base = await c.save();
base.player = { lvl: 5, xp: 203, maxHp: 104, hp: 88, maxMp: 46, mp: 34, atk: 20, def: 9, gold: 118 };
base.equipment = { weapon: 'stick', armor: 'cloak' };
base.inventory = { potion: 5, tea: 2, hipotion: 1 };
base.keyItems = ['lamp', 'embun'];
base.flags = { moonflowerPicked: true, brazier1: false, brazier2: false };
base.defeated = { serigala: true, raja: false };
base.mainQuest = 2; base.sideQuest = 3; base.litPillars = 0; base.completed = false;
base.map = 'forest'; base.px = 770; base.py = 348; base.dir = 3;
base.playTime = 947; base.stats = { battles: 14, wins: 13, coinsEarned: 168, steps: 4080 };
base.savedAt = Date.now();
await c.setSave(base);
await fresh();
await c.click('#btn-continue'); await sleep(800);
await sleep(500);
await c.screenshot(OUT + '/hutan.png');
console.log('hutan.png');

// 4. Kuil Embun dengan kedua Percikan Fajar menyala
await c.eval(`(() => { const s = BF.__dev.state(); s.map = 'temple'; s.px = 416; s.py = 298; s.dir = 0; s.litPillars = 2; s.flags.brazier1 = true; s.flags.brazier2 = true; })()`);
await sleep(900);
await c.screenshot(OUT + '/kuil.png');
console.log('kuil.png');

// 5. Fase kedua Raja Bayang
await tp('temple', 416, 220, 1);
await c.hold('ArrowUp', 520);
await c.waitFor(`BF.__dev.mode() === 'battle'`, 3500);
await sleep(1500);
let hp = await c.eval(`BF.__dev.battle().enemy.hp`);
// turunkan HP Bos sedikit agar satu Sinar memicu fase kedua
await c.eval(`BF.__dev.battle().enemy.hp = 112;`);
await c.press('Digit2'); await sleep(300);
let phase = await c.eval(`BF.__dev.battle().enemy.phase2`);
console.log('phase2:', phase);
await sleep(1900);
await c.press('Digit4'); await sleep(400);
await sleep(1700);
await c.screenshot(OUT + '/pertarungan-raja.png');

// 6. Judul ponsel potret (bersih)
await c.setViewport(390, 844, true, 1);
await fresh();
await c.eval(`localStorage.removeItem('bintangFajar_save_v1')`);
await fresh();
await sleep(500);
await c.screenshot(OUT + '/judul-ponsel.png');
console.log('judul-ponsel.png');

// 7. Status audio (tidak wajib berhasil di headless)
await c.setViewport(1440, 900, false, 1);
await fresh();
const audio = await c.eval(`({ state: BF.Audio.ctx ? BF.Audio.ctx.state : 'no-ctx', track: BF.Audio.currentTrack, muted: BF.Audio.muted, failed: BF.Audio.failed })`);
console.log('audio:', JSON.stringify(audio));
console.log('errors:', c.errors.slice(-5));
await c.close();
