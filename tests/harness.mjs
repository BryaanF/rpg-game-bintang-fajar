// tests/harness.mjs — helper E2E bersama untuk Bintang Fajar.
// Tanpa dependensi npm: hanya Node stdlib dan klien CDP di ./cdp.mjs.
//
// Suite lama (flow1/flow2/ui/extra) sengaja belum diubah dan tidak memakai modul
// ini. Suite baru sebaiknya memakai helper di sini agar tidak menyalin kode yang
// sama berulang kali.
//
// Contoh pemakaian:
//
//   import { connect, createSuite, state, tp, advanceDialogue } from './harness.mjs';
//
//   const c = await connect();
//   const s = createSuite({ name: 'Suite Baru' });
//   await tp(c, 'village', 352, 300, 3);
//   s.check('pemain berada di desa', (await state(c)).map === 'village');
//   process.exit(s.finish());
//
// `finish()` mencetak ringkasan dan mengembalikan kode keluar (0 lulus / 1 gagal).
// Bila menginginkan exception saat ada kegagalan, panggil
// `finish({ throwOnFailure: true })`.

import { connect, sleep } from './cdp.mjs';

export { connect, sleep };

export const BASE = 'http://127.0.0.1:8123';

/** Ubah nilai diagnostik menjadi teks singkat yang aman dicetak. */
function formatExtra(extra) {
  if (extra === undefined) return '';
  if (typeof extra === 'string') return extra;
  if (extra instanceof Error) return extra.stack || extra.message;
  try {
    const json = JSON.stringify(extra);
    return json === undefined ? String(extra) : json;
  } catch (err) {
    return String(extra);
  }
}

/** Kolektor pemeriksaan untuk satu suite. */
export function createSuite({ name = 'Suite', log = console.log } = {}) {
  if (typeof name !== 'string' || !name.trim()) throw new TypeError('createSuite: name harus string tidak kosong');
  if (typeof log !== 'function') throw new TypeError('createSuite: log harus berupa fungsi');

  const failures = [];
  let passed = 0;
  let total = 0;
  const startedAt = Date.now();

  log(`=== ${name} ===`);

  return {
    name,
    /** Catat satu pemeriksaan. `cond` harus boolean (await dulu bila berupa Promise). */
    check(label, cond, extra) {
      total += 1;
      if (cond) {
        passed += 1;
        log(`  PASS  ${label}`);
        return true;
      }
      failures.push({ name: label, extra });
      log(`  FAIL  ${label}${extra === undefined ? '' : `  → ${formatExtra(extra)}`}`);
      return false;
    },
    /**
     * Cetak ringkasan suite dan kembalikan kode keluar (0/1).
     * Opsi `throwOnFailure: true` melempar Error bila ada pemeriksaan gagal.
     */
    finish({ throwOnFailure = false } = {}) {
      const seconds = ((Date.now() - startedAt) / 1000).toFixed(1);
      log(`── Ringkasan ${name}: ${passed}/${total} lulus, ${failures.length} gagal (${seconds} dtk) ──`);
      if (failures.length) {
        log('GAGAL:');
        for (const failure of failures) {
          log(`  - ${failure.name}${failure.extra === undefined ? '' : `  → ${formatExtra(failure.extra)}`}`);
        }
        if (throwOnFailure) {
          throw new Error(`Suite "${name}" gagal: ${failures.length} dari ${total} pemeriksaan gagal (${failures.map((f) => f.name).join('; ')})`);
        }
        return 1;
      }
      log('SEMUA PEMERIKSAAN LULUS');
      return 0;
    },
    get passed() { return passed; },
    get total() { return total; },
    get failures() { return failures; },
  };
}

/* =========================================================
   STATE
   ========================================================= */

/** Salinan state pemain dari BF.__dev.state() (aman dari mutasi setelahnya). */
export async function state(c) {
  return c.eval(`JSON.parse(JSON.stringify(BF.__dev.state()))`);
}

/**
 * Jalankan potongan kode dengan `s` = state pemain, lalu kembalikan nilai `return`.
 * Contoh: `await dev(c, 's.player.hp = 20; return s.player.hp;')`.
 * Panggil hanya untuk menyiapkan kondisi uji, bukan untuk menguji logika.
 */
export async function dev(c, expr) {
  if (typeof expr !== 'string' || !expr.trim()) {
    throw new TypeError('dev: expr harus string berisi pernyataan dan `return`, mis. "s.player.hp = 20; return s.player.hp;"');
  }
  return c.eval(`(() => { const s = BF.__dev.state(); ${expr} })()`);
}

/**
 * Pindahkan pemain ke peta/koordinat tertentu, tunggu state benar-benar berubah,
 * lalu tunggu beberapa frame agar dunia digambar ulang.
 * Melempar Error bila state tidak sesuai (mis. peta tidak dikenal atau terpicu transisi).
 */
export async function tp(c, map, px, py, dir = 0, { timeout = 4000, settleFrames = 2, poll = 50 } = {}) {
  if (typeof map !== 'string' || !map) throw new TypeError('tp: map harus string tidak kosong');
  const x = Number(px);
  const y = Number(py);
  const d = Number(dir);
  if (![x, y, d].every(Number.isFinite)) throw new TypeError('tp: px, py, dan dir harus angka');

  await c.eval(`(() => { const s = BF.__dev.state(); s.map=${JSON.stringify(map)}; s.px=${x}; s.py=${y}; s.dir=${d}; })()`);
  const applied = await c.waitFor(
    `(() => { const s = BF.__dev.state(); return s.map === ${JSON.stringify(map)} && Math.abs(s.px - (${x})) < 0.01 && Math.abs(s.py - (${y})) < 0.01 && s.dir === ${d}; })()`,
    timeout,
    poll
  );
  if (!applied) {
    const snap = await state(c).catch(() => null);
    throw new Error(`tp: state tidak menjadi map=${map} px=${x} py=${y} dir=${d}; state terakhir: ${formatExtra(snap)}`);
  }
  await nextFrames(c, settleFrames);
  return true;
}

/** Tunggu beberapa animation frame (dengan batas waktu) agar render selesai. */
export async function nextFrames(c, frames = 2, fallbackMs = 600) {
  const n = Math.max(1, Math.floor(Number(frames) || 0));
  await c.eval(`new Promise((resolve) => {
    let selesai = false;
    const beres = () => { if (!selesai) { selesai = true; resolve(true); } };
    let sisa = ${n};
    const langkah = () => { sisa -= 1; if (sisa <= 0) beres(); else requestAnimationFrame(langkah); };
    requestAnimationFrame(langkah);
    setTimeout(beres, ${Math.max(0, Number(fallbackMs) || 0)});
  })`).catch(() => {});
  return true;
}

/* =========================================================
   DIALOG, MENU, DAN LAYAR
   ========================================================= */

const DIALOG_VISIBLE = `(() => {
  const el = document.getElementById('dialogue-layer');
  return !!el && !el.classList.contains('hidden');
})()`;

// Baris dialog dianggap selesai bila panah petunjuk terlihat. Bila elemen panah
// tidak ada, anggap selesai agar helper tetap maju dengan aman.
const DIALOGUE_SETTLED = `(() => {
  const layer = document.getElementById('dialogue-layer');
  if (!layer || layer.classList.contains('hidden')) return true;
  const arrow = document.getElementById('dialogue-arrow');
  if (!arrow) return true;
  return getComputedStyle(arrow).visibility === 'visible';
})()`;

const MENU_OPEN = `(() => {
  const el = document.getElementById('menu-overlay');
  return !!el && !el.classList.contains('hidden');
})()`;

const MENU_CLOSED = `(() => {
  const el = document.getElementById('menu-overlay');
  return !el || el.classList.contains('hidden');
})()`;

/** Apakah dialog sedang terbuka? */
export async function dialogVisible(c) {
  return !!(await c.eval(DIALOG_VISIBLE));
}

/** Apakah overlay jurnal/menu sedang terbuka? */
export async function menuOpen(c) {
  return !!(await c.eval(MENU_OPEN));
}

/**
 * Selesaikan dialog yang sedang terbuka.
 *
 * Bergantian menunggu baris selesai diketik lalu menekan tombol sampai dialog
 * tertutup. Tidak memakai sleep panjang; setiap langkah memakai polling `waitFor`.
 *
 * Opsi:
 *   max         batas jumlah tekanan/klik (default 100)
 *   key         kode tombol CDP (default 'Space')
 *   click       selector elemen yang diklik alih-alih menekan tombol (mis. '#dialogue-box')
 *   hold        lama tombol ditahan (default 70 ms)
 *   lineTimeout waktu tunggu baris selesai diketik sebelum dianggap masih mengetik (default 250 ms)
 *   timeout     batas total (default 60000 ms)
 *   poll        interval polling (default 40 ms)
 *
 * Mengembalikan jumlah tekanan/klik. Melempar Error bila dialog belum tertutup
 * setelah `max` tekanan atau `timeout`.
 */
export async function advanceDialogue(c, { max = 100, key = 'Space', click = null, hold = 70, lineTimeout = 250, timeout = 60000, poll = 40 } = {}) {
  if (!Number.isFinite(max) || max <= 0) throw new TypeError('advanceDialogue: max harus angka positif');
  if (click !== null && typeof click !== 'string') throw new TypeError('advanceDialogue: click harus selector string atau null');
  const startedAt = Date.now();
  let presses = 0;

  while (await dialogVisible(c)) {
    if (presses >= max) {
      throw new Error(`advanceDialogue: batas ${max} tekanan/klik tercapai, dialog masih terbuka`);
    }
    if (Date.now() - startedAt > timeout) {
      throw new Error(`advanceDialogue: timeout ${timeout} ms, dialog masih terbuka setelah ${presses} tekanan/klik`);
    }

    // Tunggu baris saat ini selesai diketik (atau dialog sudah tertutup).
    // Bila belum selesai, tekanan berikutnya melengkapi baris; bila sudah, tekanan
    // berikutnya memajukan ke baris berikutnya.
    await c.waitFor(DIALOGUE_SETTLED, lineTimeout, poll);
    if (!(await dialogVisible(c))) break;

    if (click) await c.click(click);
    else await c.press(key, hold);
    presses += 1;
  }

  return presses;
}

/**
 * Buka jurnal/menu. Default menekan Tab (tab Tugas); gunakan `{ key: 'KeyB' }`
 * untuk membuka tab Tas. Melempar Error bila menu tidak terbuka dalam `timeout`.
 */
export async function openMenu(c, { key = 'Tab', timeout = 3000, poll = 50 } = {}) {
  if (await menuOpen(c)) return true;
  await c.press(key);
  const opened = await c.waitFor(MENU_OPEN, timeout, poll);
  if (!opened) throw new Error(`openMenu: menu jurnal tidak terbuka setelah menekan ${key}`);
  await nextFrames(c, 2);
  return true;
}

/**
 * Tutup jurnal/menu dengan Escape. Melempar Error bila menu tidak tertutup
 * dalam `timeout`. Aman dipanggil saat menu sudah tertutup.
 */
export async function closeMenu(c, { key = 'Escape', timeout = 3000, poll = 50 } = {}) {
  if (!(await menuOpen(c))) return true;
  await c.press(key);
  const closed = await c.waitFor(MENU_CLOSED, timeout, poll);
  if (!closed) throw new Error(`closeMenu: menu jurnal tidak tertutup setelah menekan ${key}`);
  await nextFrames(c, 2);
  return true;
}

/**
 * Informasi posisi/visibilitas elemen di viewport, mengikuti helper ui.mjs.
 * Mengembalikan `{ missing: true }` bila elemen tidak ada.
 */
export async function inView(c, sel) {
  return c.eval(`(() => {
    const el = document.querySelector(${JSON.stringify(sel)});
    if (!el) return { missing: true };
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return {
      x: Math.round(r.x),
      y: Math.round(r.y),
      w: Math.round(r.width),
      h: Math.round(r.height),
      right: Math.round(r.right),
      bottom: Math.round(r.bottom),
      display: cs.display,
      visibility: cs.visibility,
      visible: r.width > 0 && r.height > 0,
      inView: r.top >= -1 && r.bottom <= innerHeight + 1 && r.left >= -1 && r.right <= innerWidth + 1
    };
  })()`);
}

/** Ukuran viewport dan dokumen, seperti helper ui.mjs. */
export async function viewportInfo(c) {
  return c.eval(`({
    iw: innerWidth,
    ih: innerHeight,
    sw: document.documentElement.scrollWidth,
    sh: document.documentElement.scrollHeight,
    cq: getComputedStyle(document.getElementById('game-shell')).containerType
  })`);
}

/* =========================================================
   TEMPUR
   ========================================================= */

const BATTLE_READY = `(() => {
  const b = BF.__dev.battle();
  return !b || !!b.resultShown || (!b.busy && !b.over);
})()`;

const BATTLE_ACTED = `(() => {
  const b = BF.__dev.battle();
  return !b || !!b.resultShown || !!b.busy || !!b.over;
})()`;

/**
 * Potret state tempur saat ini, atau null bila tidak ada pertarungan.
 * Field: busy, over, resultShown, outcome, name, finalBoss, phase2, hp, mp,
 * maxHp, maxMp, potion, enemyHp, enemyMaxHp, sinarCost, doaCost.
 */
export async function battleSnapshot(c) {
  return c.eval(`(() => {
    const b = BF.__dev.battle();
    if (!b) return null;
    const s = BF.__dev.state();
    const e = b.enemy || {};
    const def = b.def || {};
    const cost = BF.SKILL_COST || {};
    return {
      busy: !!b.busy,
      over: !!b.over,
      resultShown: !!b.resultShown,
      outcome: b.outcome === undefined ? null : b.outcome,
      name: def.name || '',
      finalBoss: !!def.finalBoss,
      phase2: !!(e.phase2 || b.phase2),
      hp: s.player.hp,
      mp: s.player.mp,
      maxHp: s.player.maxHp,
      maxMp: s.player.maxMp,
      potion: (s.inventory && typeof s.inventory.potion === 'number') ? s.inventory.potion : 0,
      enemyHp: typeof e.hp === 'number' ? e.hp : null,
      enemyMaxHp: typeof e.maxHp === 'number' ? e.maxHp : null,
      sinarCost: typeof cost.sinar === 'number' ? cost.sinar : 7,
      doaCost: typeof cost.doa === 'number' ? cost.doa : 7
    };
  })()`);
}

/**
 * Strategi tombol angka untuk mode keyboard ('Digit1'..'Digit6').
 * - Musuh biasa/Serigala: euristik finishBattle lama (Sinar saat MP cukup,
 *   Ramuan saat HP rendah, Serangan saat MP habis).
 * - Bos akhir: euristik loop Raja Bayang lama (Doa saat HP < 45%, Bertahan saat
 *   HP >= 32% untuk memulihkan MP). Ambang 66%/40% tidak dipakai lagi karena
 *   Doa di balance baru hanya memulihkan 22% max HP sehingga bisa membuat
 *   pertarungan berputar tanpa kemajuan.
 * `finalBoss` default mengikuti snapshot.
 */
export function battleKeyFor(snap, { finalBoss = !!snap.finalBoss } = {}) {
  const maxHp = snap.maxHp || 1;
  const hp = snap.hp;
  const mp = snap.mp || 0;
  const potion = snap.potion || 0;
  const sinarCost = typeof snap.sinarCost === 'number' ? snap.sinarCost : 7;
  const doaCost = typeof snap.doaCost === 'number' ? snap.doaCost : 7;

  if (potion > 0 && hp <= Math.min(36, maxHp * 0.34)) return 'Digit3'; // Ramuan
  if (mp >= sinarCost) {
    return finalBoss && hp < maxHp * 0.45 && mp >= doaCost ? 'Digit4' : 'Digit2'; // Doa / Sinar
  }
  if (finalBoss && hp >= maxHp * 0.32) return 'Digit5'; // Bertahan
  if (snap.name === 'Serigala Bayang' && mp < sinarCost && hp < maxHp * 0.45 && potion > 0) return 'Digit3';
  return 'Digit1'; // Serang
}

/**
 * Strategi tombol aksi DOM untuk mode klik ('attack', 'sinar', 'item', 'doa',
 * 'guard', 'flee'), mengikuti euristik finishBattleDom di ui.mjs.
 */
export function battleActionFor(snap, { finalBoss = !!snap.finalBoss } = {}) {
  const maxHp = snap.maxHp || 1;
  const hp = snap.hp;
  const mp = snap.mp || 0;
  const potion = snap.potion || 0;
  const sinarCost = typeof snap.sinarCost === 'number' ? snap.sinarCost : 7;
  const doaCost = typeof snap.doaCost === 'number' ? snap.doaCost : 7;

  if (potion > 0 && hp <= Math.min(36, maxHp * 0.34)) return 'item';
  if (mp >= sinarCost) return finalBoss && hp < maxHp * 0.45 && mp >= doaCost ? 'doa' : 'sinar';
  if (hp >= maxHp * 0.32) return 'guard';
  return 'attack';
}

/**
 * Selesaikan pertarungan yang sedang berjalan sampai kartu hasil tampil.
 *
 * Berbeda dengan helper lama yang sleep tetap, fungsi ini memakai `waitFor`:
 * menunggu giliran aksi siap -> memilih aksi -> memastikan aksi mulai diproses ->
 * menunggu hasil. Total waktu dibatasi `timeout`.
 *
 * Opsi:
 *   mode      'keys' (default, tekan Digit1..6) atau 'click' (klik tombol DOM)
 *   finalBoss null = deteksi dari snapshot, atau paksa true/false
 *   timeout   batas total ms (default 120000)
 *   step      interval polling waitFor (default 100 ms)
 *   pressHold lama tombol ditahan pada mode keys (default 55 ms)
 *   choose    fungsi opsional `(snap, { finalBoss }) => kodeTombol | namaAksi`
 *   onSnapshot fungsi opsional `(snap) => void|Promise` yang dipanggil setiap
 *              giliran pemain siap, sebelum aksi dipilih (mis. untuk screenshot
 *              fase kedua); snapshot yang sudah resultShown tidak memanggilnya.
 *
 * Nilai kembali:
 *   - snapshot tempur (berisi resultShown: true, outcome, dll.) bila hasil tampil;
 *   - `{ gone: true, lastChoice, elapsedMs }` bila pertarungan sudah tidak ada
 *     sebelum kartu hasil sempat tampil.
 * Melempar Error bila melewati `timeout` atau pilihan aksi tidak valid.
 */
export async function finishBattle(c, { mode = 'keys', finalBoss = null, timeout = 120000, step = 100, pressHold = 55, choose = null, onSnapshot = null } = {}) {
  if (mode !== 'keys' && mode !== 'click') throw new TypeError("finishBattle: mode harus 'keys' atau 'click'");
  if (choose !== null && typeof choose !== 'function') throw new TypeError('finishBattle: choose harus fungsi');
  if (onSnapshot !== null && typeof onSnapshot !== 'function') throw new TypeError('finishBattle: onSnapshot harus fungsi');
  if (!Number.isFinite(timeout) || timeout <= 0) throw new TypeError('finishBattle: timeout harus angka positif');

  const startedAt = Date.now();
  const deadline = startedAt + timeout;
  let lastChoice = null;
  let lastSnap = null;

  while (Date.now() < deadline) {
    const remaining = deadline - Date.now();
    const ready = await c.waitFor(BATTLE_READY, remaining, step);
    if (!ready) break;

    const snap = await battleSnapshot(c);
    if (!snap) return { gone: true, lastChoice, elapsedMs: Date.now() - startedAt };
    if (snap.resultShown) return { ...snap, lastChoice, elapsedMs: Date.now() - startedAt };
    if (snap.busy || snap.over) continue; // state berubah di antara polling; tunggu lagi

    lastSnap = snap;
    if (onSnapshot) await onSnapshot(snap);
    const isFinal = finalBoss === null || finalBoss === undefined ? !!snap.finalBoss : !!finalBoss;
    const choice = choose
      ? await choose(snap, { finalBoss: isFinal })
      : (mode === 'keys' ? battleKeyFor(snap, { finalBoss: isFinal }) : battleActionFor(snap, { finalBoss: isFinal }));
    if (typeof choice !== 'string' || !choice) {
      throw new TypeError(`finishBattle: pilihan aksi tidak valid (${formatExtra(choice)}); kembalikan kode tombol atau nama aksi`);
    }
    lastChoice = choice;

    if (mode === 'keys') {
      await c.press(choice, pressHold);
    } else {
      const clicked = await c.click(`#battle-command .command-btn[data-action="${choice}"]`);
      if (clicked === 'MISSING') throw new Error(`finishBattle: tombol aksi "${choice}" tidak ditemukan di #battle-command`);
    }

    // Pastikan aksi mulai diproses agar tidak menekan dua kali di frame yang sama.
    const left = deadline - Date.now();
    if (left <= 0) break;
    await c.waitFor(BATTLE_ACTED, Math.min(1200, left), 40);
  }

  throw new Error(`finishBattle: timeout ${timeout} ms (mode ${mode}); aksi terakhir ${formatExtra(lastChoice)}; state terakhir ${formatExtra(lastSnap)}`);
}
