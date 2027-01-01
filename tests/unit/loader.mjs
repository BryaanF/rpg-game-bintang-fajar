// tests/unit/loader.mjs — pemuat ringan modul klasik js/... ke sandbox Node `vm`.
//
// Tujuan: unit test dapat menguji modul murni (data, rumus, helper) tanpa browser.
// Tidak ada daftar berkas runtime yang di-hardcode: pemanggil menentukan sendiri
// berkas yang akan dimuat, sehingga loader tetap berguna saat arsitektur runtime
// direfaktor atau dipecah menjadi berkas baru.
//
// Contoh:
//
//   import { loadRuntime } from './loader.mjs';
//
//   const BF = loadRuntime(['js/config.js']);
//   // ... atau daftar modul murni lain, mis. lihat tests/unit/pure-runtime.mjs.
//
// Catatan:
// - Berkas dijalankan berurutan dalam satu konteks, sama seperti <script> klasik.
// - Hanya `window` (dengan `self`), `localStorage`, timer, `queueMicrotask`,
//   `performance`, dan `console` yang disediakan. `document` tidak distub karena
//   modul yang membutuhkannya (mis. game.js) memang bukan modul murni untuk unit test.
// - `loadRuntime` mengembalikan `window.BF`; bila setelah semua berkas dimuat tidak
//   ada `window.BF`, ia melempar Error agar kesalahan muat cepat ketahuan.

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

/** Akar repo (dua tingkat di atas tests/unit/). */
export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/**
 * Stub localStorage berbasis Map dengan perilaku dasar Web Storage.
 * Setiap pemanggilan mengembalikan penyimpanan baru yang terisolasi.
 */
export function createStorage(initial = {}) {
  if (initial === null || typeof initial !== 'object') throw new TypeError('createStorage: initial harus objek');
  const data = new Map();
  for (const [key, value] of Object.entries(initial)) data.set(String(key), String(value));

  return {
    getItem(key) {
      const k = String(key);
      return data.has(k) ? data.get(k) : null;
    },
    setItem(key, value) {
      data.set(String(key), String(value));
    },
    removeItem(key) {
      data.delete(String(key));
    },
    clear() {
      data.clear();
    },
    key(index) {
      if (!Number.isInteger(index) || index < 0 || index >= data.size) return null;
      return Array.from(data.keys())[index];
    },
    get length() {
      return data.size;
    },
  };
}

/**
 * Buat konteks vm dengan `window === self === globalThis` dan stub dasar.
 * `globals` dapat dipakai untuk menambah global lain (mis. stub `document` khusus
 * test tertentu); properti `window`/`self` selalu diarahkan ke sandbox.
 */
export function createRuntimeSandbox({ globals = {}, storage = null } = {}) {
  if (globals === null || typeof globals !== 'object') throw new TypeError('createRuntimeSandbox: globals harus objek');
  if (storage !== null && (typeof storage !== 'object' || typeof storage.getItem !== 'function')) {
    throw new TypeError('createRuntimeSandbox: storage harus menyerupai localStorage atau null');
  }

  const sandbox = {};
  Object.assign(
    sandbox,
    {
      console,
      localStorage: storage || createStorage(),
      setTimeout,
      clearTimeout,
      setInterval,
      clearInterval,
      queueMicrotask,
      performance,
    },
    globals
  );
  sandbox.window = sandbox;
  sandbox.self = sandbox;

  return vm.createContext(sandbox, { name: 'bintang-fajar-unit' });
}

/**
 * Muat daftar berkas skrip klasik ke sandbox lalu kembalikan `window.BF`.
 *
 * @param {string|string[]} files - path relatif terhadap `root` (atau path absolut),
 *   mis. `['js/config.js']` atau daftar modul murni lain. Wajib diisi; urutan
 *   dihormati persis seperti urutan <script> di halaman.
 * @param {object} [options]
 * @param {string} [options.root=REPO_ROOT] - basis resolusi untuk path relatif.
 * @param {object} [options.globals] - global tambahan yang disuntikkan ke sandbox.
 * @param {object} [options.storage] - stub localStorage alternatif (mis. hasil createStorage).
 * @param {number} [options.timeout=5000] - batas waktu eksekusi tiap berkas (ms).
 * @returns {object} `window.BF` dari sandbox.
 */
export function loadRuntime(files, { root = REPO_ROOT, globals = {}, storage = null, timeout = 5000 } = {}) {
  const list = typeof files === 'string' ? [files] : files;
  if (!Array.isArray(list) || list.length === 0) {
    throw new TypeError("loadRuntime: files wajib berupa array path yang tidak kosong, mis. ['js/config.js']");
  }
  if (!Number.isFinite(timeout) || timeout <= 0) throw new TypeError('loadRuntime: timeout harus angka positif (ms)');

  const context = createRuntimeSandbox({ globals, storage });
  const loaded = [];

  for (const entry of list) {
    if (typeof entry !== 'string' || !entry.trim()) {
      throw new TypeError('loadRuntime: setiap item files harus berupa path string yang tidak kosong');
    }
    const fullPath = path.isAbsolute(entry) ? entry : path.resolve(root, entry);
    let source;
    try {
      source = fs.readFileSync(fullPath, 'utf8');
    } catch (err) {
      throw new Error(`loadRuntime: gagal membaca berkas ${fullPath}: ${err.message}`, { cause: err });
    }

    // Buang BOM bila ada agar vm.Script tidak terganggu.
    if (source.charCodeAt(0) === 0xfeff) source = source.slice(1);

    try {
      const script = new vm.Script(source, { filename: fullPath });
      script.runInContext(context, { timeout, displayErrors: true });
    } catch (err) {
      err.message = `loadRuntime: gagal memuat ${entry}: ${err.message}`;
      throw err;
    }
    loaded.push(entry);
  }

  const BF = context.BF !== undefined ? context.BF : (context.window ? context.window.BF : undefined);
  if (BF === undefined || BF === null) {
    throw new Error(`loadRuntime: tidak ada window.BF setelah memuat: ${loaded.join(', ')}`);
  }
  return BF;
}

export default loadRuntime;
