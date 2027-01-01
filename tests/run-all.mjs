#!/usr/bin/env node
// tests/run-all.mjs — quality gate lokal/CI untuk Bintang Fajar, tanpa dependensi npm.
//
// Default: unit test (`node --test tests/unit`) lalu suite E2E yang tersedia
// secara berurutan (flow1 -> flow2 -> ui -> extra). final-shots.mjs tidak pernah
// dijalankan di sini karena menimpa docs/screenshots; tests/screens/ hanya tempat
// tangkapan layar diagnostik suite dan tidak pernah diperiksa sebagai error.
//
// Untuk E2E runner memakai server statis 127.0.0.1:8123 dan Chrome CDP 127.0.0.1:9223:
// - Bila server/CDP yang cocok sudah berjalan (mis. milik pengguna), runner memakai
//   ulang tanpa mematikan proses tersebut.
// - Bila belum ada, runner menyalakan server Python dan Chrome headless dengan
//   profil sementara di os.tmpdir(), lalu hanya membersihkan proses yang dibuatnya.
// - Bila port dipakai proses asing yang tidak cocok, runner gagal dengan pesan
//   jelas dan tidak membunuh proses asing.
//
// Opsi CLI: --unit-only, --e2e-only, --skip-unit, --help.

import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sleep } from './cdp.mjs';

const HOST = '127.0.0.1';
export const HTTP_PORT = 8123;
export const CDP_PORT = 9223;
export const BASE_URL = `http://${HOST}:${HTTP_PORT}`;
export const E2E_SUITES = ['flow1.mjs', 'flow2.mjs', 'ui.mjs', 'extra.mjs'];
export const UNIT_REL = 'tests/unit';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(HERE, '..');
const UNIT_DIR = path.join(ROOT, 'tests', 'unit');
const CHROME_PROFILE_PREFIX = 'bintang-fajar-test-';
const DEFAULT_SUITE_TIMEOUT_MS = 10 * 60 * 1000;

// Semua proses yang pernah dinyalakan runner (bukan proses reuse) dilacak di sini
// agar pembersihan saat error/sinyal tidak meninggalkan proses yatim.
const managedChildren = new Set();
const managedProfiles = new Set();
const detachedChildren = new WeakSet();
let aborting = false;

/* =========================================================
   UTILITAS DASAR
   ========================================================= */

function suiteTimeoutMs() {
  const raw = Number(process.env.BF_SUITE_TIMEOUT_MS);
  return Number.isFinite(raw) && raw > 0 ? raw : DEFAULT_SUITE_TIMEOUT_MS;
}

function describeError(err) {
  if (!err) return 'tanpa keterangan';
  const cause = err.cause || {};
  return [err.name, err.message, cause.code || cause.message].filter(Boolean).join(' / ');
}

function envValue(env, name) {
  if (!env) return '';
  if (env[name] !== undefined) return String(env[name]);
  const target = name.toLowerCase();
  for (const key of Object.keys(env)) {
    if (key.toLowerCase() === target && env[key] !== undefined) return String(env[key]);
  }
  return '';
}

function defaultIsFile(candidate) {
  try {
    return fs.statSync(candidate).isFile();
  } catch (err) {
    return false;
  }
}

function hasExited(child) {
  return !child || child.exitCode !== null || child.signalCode !== null;
}

function waitForExit(child, timeoutMs) {
  if (hasExited(child)) return Promise.resolve(true);
  return new Promise((resolve) => {
    let done = false;
    const timer = setTimeout(() => {
      if (done) return;
      done = true;
      child.removeListener('exit', onExit);
      resolve(false);
    }, timeoutMs);
    function onExit() {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve(true);
    }
    child.once('exit', onExit);
  });
}

function waitForSpawn(child) {
  if (hasExited(child)) return Promise.resolve({ ok: true });
  return new Promise((resolve) => {
    let done = false;
    const ok = () => {
      if (done) return;
      done = true;
      resolve({ ok: true });
    };
    const fail = (err) => {
      if (done) return;
      done = true;
      resolve({ ok: false, error: err });
    };
    child.once('spawn', ok);
    child.once('error', fail);
  });
}

function captureStderr(child) {
  let text = '';
  if (child && child.stderr) {
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', (chunk) => {
      text = (text + chunk).slice(-4000);
    });
  }
  return {
    get text() {
      return text.trim();
    },
  };
}

/* =========================================================
   DETEKSI & KONFIGURASI CHROME
   ========================================================= */

/**
 * Cari executable Chrome/Chromium/Edge. Urutan: env CHROME_PATH, lokasi umum
 * Windows/macOS/Linux, lalu nama umum di PATH. Melempar Error dengan pesan jelas
 * bila tidak ditemukan. `isFile` dapat diganti untuk pengujian tanpa filesystem.
 */
export function findChrome({ env = process.env, platform = process.platform, isFile = defaultIsFile } = {}) {
  const fromEnv = envValue(env, 'CHROME_PATH').trim().replace(/^"|"$/g, '');
  if (fromEnv) {
    if (isFile(fromEnv)) return fromEnv;
    throw new Error(`CHROME_PATH="${fromEnv}" tidak ditemukan atau bukan berkas. Perbaiki nilainya atau hapus variabel tersebut agar deteksi otomatis dipakai.`);
  }

  const candidates = [];
  const add = (candidate) => {
    if (candidate) candidates.push(candidate);
  };
  const pathDirs = envValue(env, 'PATH').split(platform === 'win32' ? ';' : ':').filter(Boolean);
  const addFromPath = (names) => {
    for (const name of names) {
      for (const dir of pathDirs) {
        const candidate = path.join(dir, name);
        if (isFile(candidate)) add(candidate);
      }
    }
  };

  if (platform === 'win32') {
    const roots = [
      envValue(env, 'PROGRAMFILES'),
      envValue(env, 'PROGRAMFILES(X86)'),
      envValue(env, 'PROGRAMW6432'),
      envValue(env, 'LOCALAPPDATA'),
    ].filter(Boolean);
    const relative = [
      ['Google', 'Chrome', 'Application', 'chrome.exe'],
      ['Google', 'Chrome Beta', 'Application', 'chrome.exe'],
      ['Google', 'Chrome SxS', 'Application', 'chrome.exe'],
      ['Chromium', 'Application', 'chrome.exe'],
      ['Microsoft', 'Edge', 'Application', 'msedge.exe'],
      ['BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'],
    ];
    for (const root of roots) {
      for (const parts of relative) add(path.join(root, ...parts));
    }
    addFromPath(['chrome.exe', 'msedge.exe', 'chromium.exe', 'brave.exe']);
  } else if (platform === 'darwin') {
    const home = envValue(env, 'HOME');
    const appRoots = ['/Applications', home ? path.join(home, 'Applications') : null].filter(Boolean);
    const apps = [
      'Google Chrome.app/Contents/MacOS/Google Chrome',
      'Google Chrome Canary.app/Contents/MacOS/Google Chrome Canary',
      'Chromium.app/Contents/MacOS/Chromium',
      'Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
      'Brave Browser.app/Contents/MacOS/Brave Browser',
    ];
    for (const base of appRoots) {
      for (const app of apps) add(path.join(base, app));
    }
    addFromPath(['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'chrome']);
  } else {
    addFromPath(['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'chrome', 'microsoft-edge', 'microsoft-edge-stable', 'brave-browser']);
    for (const absolute of [
      '/usr/bin/google-chrome',
      '/usr/bin/google-chrome-stable',
      '/usr/bin/chromium',
      '/usr/bin/chromium-browser',
      '/snap/bin/chromium',
      '/opt/google/chrome/chrome',
    ]) {
      add(absolute);
    }
  }

  for (const candidate of candidates) {
    if (isFile(candidate)) return candidate;
  }

  throw new Error(
    'Chrome/Chromium/Edge tidak ditemukan. Pasang Chrome, atau setel env CHROME_PATH ke path executable-nya ' +
      '(contoh Windows: C:/Program Files/Google/Chrome/Application/chrome.exe).'
  );
}

/** Susun argumen Chrome headless untuk pengujian (port CDP + profil sementara). */
export function buildChromeArgs({ port = CDP_PORT, profileDir, noSandbox = false } = {}) {
  if (!profileDir) throw new TypeError('buildChromeArgs: profileDir wajib diisi');
  const args = [];
  if (noSandbox) args.push('--no-sandbox');
  args.push(
    '--headless=new',
    `--remote-debugging-port=${port}`,
    `--remote-debugging-address=${HOST}`,
    `--user-data-dir=${profileDir}`,
    '--autoplay-policy=no-user-gesture-required',
    '--window-size=1440,900',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--disable-sync',
    'about:blank'
  );
  return args;
}

/* =========================================================
   PROBE HTTP / CDP
   ========================================================= */

/** Apakah ada sesuatu yang menerima koneksi TCP di 127.0.0.1:port? */
export function isPortOpen(port, timeoutMs = 600) {
  return new Promise((resolve) => {
    let selesai = false;
    const socket = net.connect({ host: HOST, port: Number(port) });
    const beres = (open) => {
      if (selesai) return;
      selesai = true;
      socket.destroy();
      resolve(open);
    };
    socket.setTimeout(timeoutMs);
    socket.once('connect', () => beres(true));
    // Port yang tidak menjawab dianggap terpakai agar runner tidak menabraknya.
    socket.once('timeout', () => beres(true));
    socket.once('error', () => beres(false));
  });
}

/**
 * Periksa apakah port HTTP menjalankan server statis game yang cocok.
 * Hasil: { state: 'free' | 'ready' | 'foreign', detail? }.
 * `fetchImpl`/`portOpen` dapat diganti untuk pengujian tanpa jaringan.
 */
export async function probeHttp(port = HTTP_PORT, { timeoutMs = 2500, fetchImpl = fetch, portOpen = isPortOpen } = {}) {
  const open = await portOpen(port, 600);
  if (!open) return { state: 'free' };

  try {
    const res = await fetchImpl(`http://${HOST}:${port}/index.html`, { signal: AbortSignal.timeout(timeoutMs) });
    const text = await res.text();
    const cocok = res.ok && text.includes('Bintang Fajar') && text.includes('id="title-screen"');
    if (cocok) return { state: 'ready', detail: `http://${HOST}:${port}/` };
    return { state: 'foreign', detail: `port ${port} menjawab HTTP ${res.status}, tetapi halaman itu bukan Bintang Fajar` };
  } catch (err) {
    const masihTerbuka = await portOpen(port, 400);
    if (!masihTerbuka) return { state: 'free' };
    return { state: 'foreign', detail: `port ${port} terbuka, tetapi bukan server HTTP game (${describeError(err)})` };
  }
}

/**
 * Periksa apakah port CDP menjalankan Chrome dengan target halaman.
 * Hasil: { state: 'free' | 'ready' | 'foreign', detail?, reason?, browser?, pages? }.
 * `reason: 'not-cdp' | 'no-page'` pada state foreign memberi petunjuk penyebab.
 */
export async function probeCdp(port = CDP_PORT, { timeoutMs = 2500, fetchImpl = fetch, portOpen = isPortOpen } = {}) {
  const open = await portOpen(port, 600);
  if (!open) return { state: 'free' };

  try {
    const versionRes = await fetchImpl(`http://${HOST}:${port}/json/version`, { signal: AbortSignal.timeout(timeoutMs) });
    if (!versionRes.ok) {
      return { state: 'foreign', reason: 'not-cdp', detail: `port ${port} terbuka, tetapi /json/version menjawab HTTP ${versionRes.status}` };
    }
    const version = await versionRes.json();
    if (!version || typeof version.webSocketDebuggerUrl !== 'string') {
      return { state: 'foreign', reason: 'not-cdp', detail: `port ${port} terbuka, tetapi bukan endpoint Chrome DevTools` };
    }
    const listRes = await fetchImpl(`http://${HOST}:${port}/json/list`, { signal: AbortSignal.timeout(timeoutMs) });
    if (!listRes.ok) {
      return { state: 'foreign', reason: 'not-cdp', detail: `port ${port} terbuka, tetapi /json/list menjawab HTTP ${listRes.status}` };
    }
    const list = await listRes.json();
    if (!Array.isArray(list)) {
      return { state: 'foreign', reason: 'not-cdp', detail: `port ${port} terbuka, tetapi /json/list bukan daftar target CDP` };
    }
    const pages = list.filter((target) => target && target.type === 'page' && typeof target.webSocketDebuggerUrl === 'string');
    if (pages.length === 0) {
      return { state: 'foreign', reason: 'no-page', detail: `CDP di port ${port} aktif, tetapi tidak ada target halaman (page). Buka about:blank di Chrome tersebut.` };
    }
    return { state: 'ready', browser: version.Browser || '', pages: pages.length, detail: `CDP ${HOST}:${port}` };
  } catch (err) {
    const masihTerbuka = await portOpen(port, 400);
    if (!masihTerbuka) return { state: 'free' };
    return { state: 'foreign', reason: 'not-cdp', detail: `port ${port} terbuka, tetapi bukan endpoint CDP yang bisa dibaca (${describeError(err)})` };
  }
}

/* =========================================================
   MANAJEMEN PROSES
   ========================================================= */

function spawnManaged(command, args, options = {}) {
  if (aborting) throw new Error('Runner sedang dihentikan; tidak menyalakan proses baru.');
  const detached = process.platform !== 'win32';
  const child = spawn(command, args, { ...options, detached, windowsHide: true });
  if (detached) detachedChildren.add(child);
  managedChildren.add(child);
  child.once('close', () => managedChildren.delete(child));
  child.once('error', () => {
    if (child.pid === undefined) managedChildren.delete(child);
  });
  return child;
}

/**
 * Hentikan proses yang dibuat runner beserta pohon prosesnya.
 * Windows: taskkill /T /F. POSIX: SIGTERM lalu SIGKILL ke grup proses (detached).
 * Proses yang sudah keluar tidak disentuh. Mengembalikan true bila sudah berhenti.
 */
export async function terminateChild(child, { label = 'proses', graceMs = 4000 } = {}) {
  if (!child || child.pid === undefined || hasExited(child)) return true;
  const pid = child.pid;
  const detached = detachedChildren.has(child);

  const kirim = (signal) => {
    if (process.platform === 'win32') {
      try {
        spawnSync('taskkill', ['/pid', String(pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true, timeout: 10000 });
      } catch (err) {
        // taskkill tidak tersedia: pakai fallback child.kill di bawah.
      }
      try {
        child.kill('SIGKILL');
      } catch (err) {
        // Abaikan; proses mungkin sudah berhenti.
      }
      return;
    }
    if (detached) {
      try {
        process.kill(-pid, signal);
        return;
      } catch (err) {
        if (err.code === 'ESRCH') return;
      }
    }
    try {
      child.kill(signal);
    } catch (err) {
      // Abaikan; proses mungkin sudah berhenti.
    }
  };

  if (process.platform === 'win32') {
    kirim('SIGKILL');
    if (await waitForExit(child, graceMs)) return true;
  } else {
    kirim('SIGTERM');
    if (await waitForExit(child, graceMs)) return true;
    kirim('SIGKILL');
    if (await waitForExit(child, 2000)) return true;
  }

  console.warn(`[e2e] Peringatan: ${label} (pid ${pid}) belum berhenti setelah dihentikan paksa.`);
  try {
    child.unref();
  } catch (err) {
    // Abaikan.
  }
  return false;
}

async function terminateManagedChildren({ graceMs = 3000, label = 'proses runner' } = {}) {
  const children = [...managedChildren];
  if (!children.length) return 0;
  await Promise.allSettled(children.map((child) => terminateChild(child, { label, graceMs })));
  return children.length;
}

async function removeDir(dir, { attempts = 12, delayMs = 250 } = {}) {
  if (!dir) return true;
  let lastError = null;
  for (let i = 0; i < attempts; i += 1) {
    try {
      fs.rmSync(dir, { recursive: true, force: true, maxRetries: 2, retryDelay: 100 });
      managedProfiles.delete(dir);
      return true;
    } catch (err) {
      lastError = err;
      await sleep(delayMs);
    }
  }
  console.warn(`[e2e] Peringatan: gagal menghapus profil sementara ${dir}: ${lastError ? lastError.message : 'alasan tidak diketahui'}`);
  return false;
}

/**
 * Fallback Windows bila PID launcher Chrome sudah keluar tetapi proses browser
 * sebenarnya masih memegang profil sementara. Target hanya proses chrome.exe
 * yang command line-nya memuat profil milik runner ini, lalu matikan pohonnya.
 */
function terminateWindowsChromeByProfile(profileDir) {
  if (process.platform !== 'win32' || !profileDir) return false;
  const escaped = String(profileDir).replace(/'/g, "''");
  const script = [
    "$ErrorActionPreference = 'SilentlyContinue'",
    `$profile = '${escaped}'`,
    "$procs = Get-CimInstance Win32_Process -Filter \"Name='chrome.exe'\" | Where-Object { $_.CommandLine -and $_.CommandLine.Contains($profile) -and $_.CommandLine -notmatch '--type=' }",
    'foreach ($p in $procs) { & taskkill.exe /PID $p.ProcessId /T /F | Out-Null }'
  ].join('; ');
  try {
    const res = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
      stdio: 'ignore',
      windowsHide: true,
      timeout: 20000
    });
    return res.status === 0;
  } catch (err) {
    return false;
  }
}

async function waitForHttpReady(child, port, timeoutMs, stderr) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const probe = await probeHttp(port);
    if (probe.state === 'ready') return hasExited(child) ? { state: 'reused' } : { state: 'ready' };
    if (probe.state === 'foreign') return { state: 'foreign', detail: probe.detail };
    if (hasExited(child)) {
      return {
        state: 'exited',
        detail: `server keluar lebih awal (kode ${child.exitCode ?? child.signalCode})${stderr.text ? `; stderr: ${stderr.text}` : ''}`,
      };
    }
    await sleep(200);
  }
  return {
    state: 'timeout',
    detail: `server tidak siap dalam ${timeoutMs} ms${stderr.text ? `; stderr: ${stderr.text}` : ''}`,
  };
}

async function waitForCdpReady(child, port, timeoutMs, stderr) {
  const deadline = Date.now() + timeoutMs;
  let lastDetail = '';
  while (Date.now() < deadline) {
    const probe = await probeCdp(port, { timeoutMs: 3000 });
    if (probe.state === 'ready') return hasExited(child) ? { state: 'reused' } : { state: 'ready' };
    if (probe.state === 'foreign') lastDetail = probe.detail;
    if (hasExited(child)) {
      const again = await probeCdp(port, { timeoutMs: 2000 });
      if (again.state === 'ready') return { state: 'reused' };
      return {
        state: 'exited',
        detail: `Chrome keluar lebih awal (kode ${child.exitCode ?? child.signalCode})${stderr.text ? `; stderr: ${stderr.text}` : ''}`,
      };
    }
    await sleep(200);
  }
  const extra = [lastDetail, stderr.text].filter(Boolean).join('; ');
  return {
    state: 'timeout',
    detail: `CDP tidak siap dalam ${timeoutMs} ms${extra ? ` (${extra})` : ''}`,
  };
}

/* =========================================================
   PENYIAPAN SERVER & CHROME UNTUK E2E
   ========================================================= */

function pythonCandidates(port) {
  const args = ['-m', 'http.server', String(port), '--bind', HOST];
  return [
    ['python', args],
    ['python3', args],
    ['py', ['-3', ...args]],
  ];
}

/**
 * Pastikan server statis game tersedia di port 8123.
 * - Server yang cocok sudah ada -> pakai ulang (owned: false).
 * - Port bebas -> coba nyalakan `python -m http.server ...` (lalu python3/py).
 * - Port dipakai proses asing -> melempar Error tanpa membunuh proses tersebut.
 */
export async function ensureStaticServer({ port = HTTP_PORT, root = ROOT, timeoutMs = 10000, log = console.log } = {}) {
  const existing = await probeHttp(port);
  if (existing.state === 'ready') {
    log(`[e2e] Server statis game sudah berjalan di ${HOST}:${port}; mode reuse (tidak dimatikan).`);
    return { owned: false, reused: true, port, child: null };
  }
  if (existing.state === 'foreign') {
    throw new Error(
      `Port ${port} sudah dipakai, tetapi bukan server Bintang Fajar yang cocok: ${existing.detail}. ` +
        'Hentikan proses itu atau jalankan server statis dari akar repo di port tersebut. Runner tidak akan mematikan proses asing.'
    );
  }

  const failures = [];
  for (const [command, args] of pythonCandidates(port)) {
    let child;
    try {
      child = spawnManaged(command, args, { cwd: root, stdio: ['ignore', 'ignore', 'pipe'] });
    } catch (err) {
      failures.push(`${command}: ${err.message}`);
      continue;
    }
    const stderr = captureStderr(child);
    const started = await waitForSpawn(child);
    if (!started.ok) {
      failures.push(`${command}: ${started.error.code === 'ENOENT' ? 'tidak ditemukan di PATH' : started.error.message}`);
      continue;
    }
    log(`[e2e] Menyalakan server statis: ${command} ${args.join(' ')} (pid ${child.pid}).`);
    const ready = await waitForHttpReady(child, port, timeoutMs, stderr);
    if (ready.state === 'ready') {
      return { owned: true, reused: false, port, child, command: `${command} ${args.join(' ')}` };
    }
    if (ready.state === 'reused') {
      log(`[e2e] Server statis di ${HOST}:${port} ternyata sudah tersedia; mode reuse.`);
      return { owned: false, reused: true, port, child: null };
    }
    await terminateChild(child, { label: 'server statis' });
    if (ready.state === 'foreign') {
      throw new Error(
        `Port ${port} direbut proses lain saat runner menyalakan server: ${ready.detail}. Runner tidak akan mematikan proses asing.`
      );
    }
    failures.push(`${command}: ${ready.detail || ready.state}`);
  }

  throw new Error(
    `Tidak dapat menyalakan server statis di ${HOST}:${port}. ` +
      `Pastikan Python tersedia (python/python3) atau jalankan sendiri "python -m http.server ${port} --bind ${HOST}" dari akar repo. ` +
      `Detail: ${failures.join(' | ')}`
  );
}

/**
 * Pastikan Chrome CDP tersedia di port 9223.
 * - CDP yang cocok (punya target halaman) sudah ada -> pakai ulang (owned: false),
 *   proses dan profil milik pengguna tidak disentuh.
 * - Port bebas -> nyalakan Chrome headless dengan profil sementara milik runner.
 * - Port dipakai proses non-CDP atau CDP tanpa target halaman -> Error jelas.
 * Mengembalikan { owned, reused, port, child, profileDir }.
 */
export async function ensureChrome({ port = CDP_PORT, chromePath = null, profileParent = os.tmpdir(), timeoutMs = 30000, log = console.log } = {}) {
  const existing = await probeCdp(port);
  if (existing.state === 'ready') {
    log(
      `[e2e] Chrome CDP sudah berjalan di ${HOST}:${port} (${existing.browser || 'Chrome/Chromium'}); mode reuse. ` +
        'Suite akan menavigasi target halaman pertama di Chrome tersebut; proses dan profilnya tidak disentuh.'
    );
    return { owned: false, reused: true, port, child: null, profileDir: null };
  }
  if (existing.state === 'foreign') {
    throw new Error(`Port CDP ${port} tidak dapat dipakai: ${existing.detail}. Runner tidak akan mematikan proses asing.`);
  }

  const executable = chromePath || findChrome();
  fs.mkdirSync(profileParent, { recursive: true });
  const profileDir = fs.mkdtempSync(path.join(profileParent, CHROME_PROFILE_PREFIX));
  managedProfiles.add(profileDir);
  const noSandbox = process.platform === 'linux' && typeof process.getuid === 'function' && process.getuid() === 0;
  const args = buildChromeArgs({ port, profileDir, noSandbox });

  let child;
  try {
    child = spawnManaged(executable, args, { stdio: ['ignore', 'ignore', 'pipe'] });
  } catch (err) {
    await removeDir(profileDir);
    throw new Error(`Gagal menjalankan Chrome (${executable}): ${err.message}`);
  }
  const stderr = captureStderr(child);
  const started = await waitForSpawn(child);
  if (!started.ok) {
    await removeDir(profileDir);
    throw new Error(`Gagal menjalankan Chrome (${executable}): ${started.error.message}. Periksa CHROME_PATH atau pemasangan Chrome.`);
  }
  log(`[e2e] Menyalakan Chrome headless: ${executable} (pid ${child.pid}); profil sementara ${profileDir}.`);
  if (noSandbox) log('[e2e] Berjalan sebagai root di Linux; menambahkan --no-sandbox untuk Chrome uji.');

  const ready = await waitForCdpReady(child, port, timeoutMs, stderr);
  if (ready.state === 'ready') {
    return { owned: true, reused: false, port, child, profileDir, executable };
  }
  await terminateChild(child, { label: 'Chrome' });
  await removeDir(profileDir);
  if (ready.state === 'reused') {
    log(`[e2e] CDP di ${HOST}:${port} ternyata sudah tersedia; mode reuse.`);
    return { owned: false, reused: true, port, child: null, profileDir: null };
  }
  throw new Error(`Chrome headless tidak siap di port CDP ${port}: ${ready.detail || ready.state}. Pastikan Chrome dapat dijalankan dan port tidak bermasalah.`);
}

/**
 * Bersihkan hanya sumber daya yang dimiliki runner:
 * - suite E2E yang masih berjalan (bila ada),
 * - Chrome beserta profil sementara (hanya bila chrome.owned),
 * - server statis (hanya bila server.owned).
 * Server/Chrome mode reuse tidak pernah dihentikan atau dihapus.
 */
export async function cleanupE2EResources({ suite = null, server = null, chrome = null } = {}) {
  if (suite) await terminateChild(suite, { label: 'suite E2E' });
  if (chrome && chrome.owned) {
    const stopped = await terminateChild(chrome.child, { label: 'Chrome' });
    if (!stopped) {
      // Di Windows, launcher Chrome bisa keluar lebih dulu sementara proses
      // browser sebenarnya masih hidup dan mengunci profil sementara.
      terminateWindowsChromeByProfile(chrome.profileDir);
      await sleep(250);
    }
    if (chrome.profileDir) {
      const removed = await removeDir(chrome.profileDir);
      if (!removed) {
        // Profil masih terkunci: cari proses Chrome yang memakai profil ini.
        terminateWindowsChromeByProfile(chrome.profileDir);
        await sleep(300);
        await removeDir(chrome.profileDir, { attempts: 8, delayMs: 300 });
      }
    }
  }
  if (server && server.owned) await terminateChild(server.child, { label: 'server statis' });
}

/* =========================================================
   MENJALANKAN PROSES ANAK & SUITE
   ========================================================= */

function runNodeProcess(args, { cwd = ROOT, timeoutMs = 0, onSpawn = null } = {}) {
  return new Promise((resolve) => {
    let child;
    try {
      child = spawnManaged(process.execPath, args, { cwd, stdio: 'inherit' });
    } catch (err) {
      resolve({ code: null, signal: null, error: err, timedOut: false, child: null });
      return;
    }
    if (onSpawn) onSpawn(child);

    let settled = false;
    let timer = null;
    let timedOut = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      resolve({ ...result, timedOut, child });
    };
    child.once('error', (err) => finish({ code: null, signal: null, error: err }));
    child.once('exit', (code, signal) => finish({ code, signal, error: null }));

    if (timeoutMs > 0) {
      timer = setTimeout(async () => {
        if (settled) return;
        timedOut = true;
        await terminateChild(child, { label: path.basename(args[0] || 'proses') });
        if (!settled) finish({ code: child.exitCode, signal: child.signalCode, error: null });
      }, timeoutMs);
      // Proses anak yang menahan event loop; timer boleh tidak menahannya.
      if (typeof timer.unref === 'function') timer.unref();
    }
  });
}

/** Jalankan unit test (bila tests/unit ada) lewat `node --test`. */
export async function runUnitTests({ log = console.log } = {}) {
  if (!fs.existsSync(UNIT_DIR) || !fs.statSync(UNIT_DIR).isDirectory()) {
    log(`[unit] Direktori ${UNIT_REL} tidak ada; unit test dilewati.`);
    return { name: 'unit', status: 'dilewati' };
  }
  log(`\n[unit] Menjalankan: node --test ${UNIT_REL}`);
  const startedAt = Date.now();
  const result = await runNodeProcess(['--test', UNIT_REL], { cwd: ROOT, timeoutMs: suiteTimeoutMs() });
  const seconds = (Date.now() - startedAt) / 1000;
  if (result.error) {
    log(`[unit] GAGAL dijalankan: ${result.error.message}`);
    return { name: 'unit', status: 'gagal', seconds, detail: result.error.message };
  }
  if (result.timedOut) {
    log(`[unit] GAGAL: melewati batas waktu ${Math.round(suiteTimeoutMs() / 1000)} dtk.`);
    return { name: 'unit', status: 'gagal', seconds, detail: 'timeout' };
  }
  if (result.code === 0) {
    log(`[unit] LULUS (${seconds.toFixed(1)} dtk).`);
    return { name: 'unit', status: 'lulus', seconds };
  }
  const how = result.signal ? `sinyal ${result.signal}` : `kode keluar ${result.code}`;
  log(`[unit] GAGAL (${how}, ${seconds.toFixed(1)} dtk).`);
  return { name: 'unit', status: 'gagal', seconds, detail: how };
}

/**
 * Jalankan seluruh E2E: siapkan server + Chrome (reuse atau mulai sendiri),
 * lalu jalankan flow1 -> flow2 -> ui -> extra berurutan sebagai proses terpisah.
 * Melempar Error bila persiapan gagal; pembersihan selalu dilakukan di finally.
 */
export async function runE2E({ log = console.log } = {}) {
  if (typeof fetch !== 'function' || typeof WebSocket !== 'function') {
    throw new Error('Node 22+ diperlukan untuk E2E (global fetch dan WebSocket).');
  }

  const resources = { server: null, chrome: null, suite: null, aborted: false, cleanupPromise: null };
  const cleanup = () => {
    if (!resources.cleanupPromise) resources.cleanupPromise = cleanupE2EResources(resources);
    return resources.cleanupPromise;
  };

  const onSignal = (signal) => {
    if (resources.aborted) return;
    resources.aborted = true;
    aborting = true;
    console.error(`\n[e2e] Menerima ${signal}; menghentikan proses yang dibuat runner...`);
    (async () => {
      try {
        await terminateManagedChildren({ graceMs: 1500, label: 'proses saat sinyal' });
        await cleanup();
        await Promise.allSettled([...managedProfiles].map((dir) => removeDir(dir)));
      } catch (err) {
        console.error(`[e2e] Peringatan saat pembersihan: ${err.message}`);
      } finally {
        process.exit(signal === 'SIGINT' ? 130 : 143);
      }
    })();
  };
  process.once('SIGINT', onSignal);
  process.once('SIGTERM', onSignal);

  const results = [];
  try {
    resources.server = await ensureStaticServer({ log });
    resources.chrome = await ensureChrome({ log });
    log(`[e2e] Menjalankan suite berurutan: ${E2E_SUITES.join(' -> ')}.`);
    log('[e2e] final-shots.mjs tidak dijalankan; tangkapan layar di tests/screens/ diabaikan dan bukan error.');

    for (const suite of E2E_SUITES) {
      if (resources.aborted) break;
      const suitePath = path.join(HERE, suite);
      if (!fs.existsSync(suitePath)) {
        log(`[e2e] ${suite}: berkas tidak ditemukan, dilewati.`);
        results.push({ name: suite, status: 'dilewati' });
        continue;
      }
      log(`\n[e2e] >>> ${suite}`);
      const startedAt = Date.now();
      const result = await runNodeProcess([suitePath], {
        cwd: ROOT,
        timeoutMs: suiteTimeoutMs(),
        onSpawn: (child) => {
          resources.suite = child;
        },
      });
      resources.suite = null;
      const seconds = (Date.now() - startedAt) / 1000;

      if (result.error) {
        log(`[e2e] ${suite}: GAGAL dijalankan (${result.error.message}).`);
        results.push({ name: suite, status: 'gagal', seconds, detail: result.error.message });
      } else if (result.timedOut) {
        log(`[e2e] ${suite}: GAGAL, melewati batas waktu ${Math.round(suiteTimeoutMs() / 1000)} dtk.`);
        results.push({ name: suite, status: 'gagal', seconds, detail: 'timeout' });
      } else if (result.code === 0) {
        log(`[e2e] ${suite}: LULUS (${seconds.toFixed(1)} dtk).`);
        results.push({ name: suite, status: 'lulus', seconds });
      } else {
        const how = result.signal ? `sinyal ${result.signal}` : `kode keluar ${result.code}`;
        log(`[e2e] ${suite}: GAGAL (${how}, ${seconds.toFixed(1)} dtk).`);
        results.push({ name: suite, status: 'gagal', seconds, detail: how });
      }
      if (resources.aborted) break;
    }
  } finally {
    process.removeListener('SIGINT', onSignal);
    process.removeListener('SIGTERM', onSignal);
    await cleanup();
    if (!resources.aborted) await terminateManagedChildren({ graceMs: 2000, label: 'proses sisa runner' });
  }
  return results;
}

/* =========================================================
   CLI
   ========================================================= */

/** Urai argumen CLI. Melempar Error untuk opsi tidak dikenal/kombinasi bentrok. */
export function parseArgs(argv = []) {
  const opts = { unit: true, e2e: true, help: false };
  let unitOnly = false;
  let e2eOnly = false;
  let skipUnit = false;
  for (const arg of argv) {
    if (arg === '--unit-only') unitOnly = true;
    else if (arg === '--e2e-only') e2eOnly = true;
    else if (arg === '--skip-unit') skipUnit = true;
    else if (arg === '--help' || arg === '-h') opts.help = true;
    else throw new Error(`Opsi tidak dikenal: ${arg}`);
  }
  if (unitOnly && (e2eOnly || skipUnit)) {
    throw new Error('--unit-only tidak dapat digabung dengan --e2e-only atau --skip-unit');
  }
  if (unitOnly) {
    opts.unit = true;
    opts.e2e = false;
  } else if (e2eOnly || skipUnit) {
    opts.unit = false;
    opts.e2e = true;
  }
  return opts;
}

function printHelp() {
  console.log(`Penggunaan: node tests/run-all.mjs [opsi]

Quality gate lokal/CI tanpa dependensi npm. Default menjalankan unit test
(node --test tests/unit) lalu suite E2E yang tersedia secara berurutan:
flow1.mjs -> flow2.mjs -> ui.mjs -> extra.mjs.

Opsi:
  --unit-only   hanya unit test (tidak menyentuh server/Chrome/port)
  --e2e-only    hanya E2E (tanpa unit test)
  --skip-unit   alias --e2e-only
  -h, --help    tampilkan bantuan ini

Prasyarat E2E: Node 22+, Python (python/python3), dan Chrome/Chromium/Edge.
  Server statis : ${BASE_URL} (python -m http.server ${HTTP_PORT} --bind ${HOST})
  Chrome CDP    : http://${HOST}:${CDP_PORT}

Perilaku E2E:
  - Bila server/CDP yang cocok sudah berjalan, runner memakai ulang (reuse) dan
    TIDAK mematikannya. Suite menavigasi target halaman pertama Chrome tersebut.
  - Bila belum ada, runner menyalakan server Python dan Chrome headless dengan
    profil sementara di direktori temp OS, lalu hanya mematikan proses yang dibuat
    runner sendiri dan menghapus profil sementara itu.
  - Bila port 8123/9223 dipakai proses asing yang tidak cocok, runner gagal dengan
    pesan jelas tanpa mematikan proses asing tersebut.
  - Chrome dicari lewat env CHROME_PATH lalu lokasi umum Windows/macOS/Linux.
  - final-shots.mjs tidak dijalankan (tidak menimpa docs/screenshots). Tangkapan
    layar diagnostik di tests/screens/ tidak diperiksa dan bukan error.

Lingkungan:
  CHROME_PATH            path executable Chrome/Chromium/Edge (opsional)
  BF_SUITE_TIMEOUT_MS    batas waktu per unit/suite dalam ms (default 600000)

Kode keluar: 0 semua lulus/dilewati; 1 ada langkah gagal; 2 argumen salah.`);
}

function printSummary(results, elapsedMs) {
  const total = results.length;
  const failed = results.filter((r) => r.status === 'gagal').length;
  const passed = results.filter((r) => r.status === 'lulus').length;
  const skipped = results.filter((r) => r.status === 'dilewati').length;

  console.log('\n===== RINGKASAN QUALITY GATE =====');
  if (!total) console.log('  (tidak ada langkah yang dijalankan)');
  for (const r of results) {
    const label = r.status === 'lulus' ? 'LULUS   ' : r.status === 'gagal' ? 'GAGAL   ' : 'DILEWATI';
    const duration = typeof r.seconds === 'number' ? ` (${r.seconds.toFixed(1)} dtk)` : '';
    const detail = r.detail ? ` — ${r.detail}` : '';
    console.log(`  ${label} ${r.name}${duration}${detail}`);
  }
  console.log(`  ${passed} lulus, ${failed} gagal, ${skipped} dilewati; total ${(elapsedMs / 1000).toFixed(1)} dtk`);
  console.log(failed ? 'QUALITY GATE: GAGAL' : 'QUALITY GATE: LULUS');
}

/** Titik masuk program. Mengembalikan kode keluar proses. */
export async function main(argv = process.argv.slice(2)) {
  let opts;
  try {
    opts = parseArgs(argv);
  } catch (err) {
    console.error(`KESALAHAN: ${err.message}`);
    console.error('Jalankan "node tests/run-all.mjs --help" untuk melihat opsi.');
    return 2;
  }
  if (opts.help) {
    printHelp();
    return 0;
  }

  const startedAt = Date.now();
  const results = [];

  if (opts.unit) {
    try {
      results.push(await runUnitTests());
    } catch (err) {
      console.error(`[unit] GAGAL: ${err.message}`);
      results.push({ name: 'unit', status: 'gagal', detail: err.message });
    }
  }

  if (opts.e2e) {
    try {
      results.push(...(await runE2E()));
    } catch (err) {
      console.error(`\n[e2e] GAGAL: ${err.message}`);
      results.push({ name: 'E2E', status: 'gagal', detail: err.message });
    }
  }

  printSummary(results, Date.now() - startedAt);
  return results.some((r) => r.status === 'gagal') ? 1 : 0;
}

function isEntrypoint() {
  if (!process.argv[1]) return false;
  try {
    const invoked = fs.realpathSync(path.resolve(process.argv[1]));
    const self = fs.realpathSync(fileURLToPath(import.meta.url));
    return process.platform === 'win32' ? invoked.toLowerCase() === self.toLowerCase() : invoked === self;
  } catch (err) {
    return false;
  }
}

if (isEntrypoint()) {
  main()
    .then((code) => {
      process.exitCode = code;
    })
    .catch((err) => {
      console.error(`\nKESALAHAN TAK TERDUGA: ${err && err.stack ? err.stack : err}`);
      process.exitCode = 1;
    });
}
