# Panduan Agent — Bintang Fajar

## Ringkasan proyek

- **Bintang Fajar** adalah RPG petualangan mini berbahasa Indonesia untuk peramban: jelajahi desa, hutan, dan kuil; bicara dengan warga; bertarung bergiliran; selesaikan cerita utama dan satu tugas sampingan.
- Proyek murni HTML, CSS, dan JavaScript. **Tidak ada dependency, package manager, lockfile, build step, linter, typechecker, formatter, atau framework.** CI memakai Node 22 dan aksi standar GitHub.
- Semua grafis dilukis prosedural di Canvas; musik/SFX disintesis dengan Web Audio. Tanpa aset eksternal atau panggilan jaringan.
- **Batasan utama:** game harus tetap jalan tanpa internet dan langsung dari `file://`. Jangan menambah dependency, bundler, CDN, aset eksternal, atau kewajiban server/build.

Arsitektur lengkap, alasan keputusan, dan resep menambah konten ada di:
[ARCHITECTURE.md](docs/ARCHITECTURE.md) · [EXTENDING.md](docs/EXTENDING.md) · [QUALITY.md](docs/QUALITY.md).

## Menjalankan game

Tidak ada langkah instalasi.

1. Buka `index.html` langsung di Chrome, Edge, atau Firefox modern.
2. Alternatif: `python -m http.server 8000` dari root, lalu buka `http://localhost:8000`.

Audio baru mulai setelah klik/ketukan pertama (aturan autoplay peramban).

## Quality gate

Prasyarat E2E: Node 22+ (butuh `WebSocket` & `fetch` global), Python, dan Chrome/Chromium/Edge. Tidak perlu `npm install`.

```powershell
node tests/run-all.mjs              # unit test lalu E2E: flow1 -> flow2 -> ui -> extra
node tests/run-all.mjs --unit-only  # hanya unit test (tanpa port/browser)
node tests/run-all.mjs --e2e-only   # hanya E2E
node --test tests/unit              # unit test langsung
node tests/run-all.mjs --help       # opsi & lingkungan
```

- Runner memakai ulang server `127.0.0.1:8123` dan Chrome CDP `127.0.0.1:9223` yang cocok jika sudah jalan; jika belum, ia menyalakan sendiri dengan profil sementara dan membersihkan proses miliknya. Port asing yang tidak cocok = gagal aman (tidak membunuh proses asing).
- `tests/final-shots.mjs` **tidak** dijalankan runner karena menimpa `docs/screenshots/` yang terlacak. Jalankan manual hanya bila memang memperbarui screenshot dokumentasi; butuh server uji + Chrome seperti pesan runner.
- Suite E2E berbagi satu halaman dan `localStorage`. Jangan jalankan bersamaan dengan sesi pengujian lain atau browser pribadi. `tests/cdp.mjs` menonaktifkan cache HTTP agar script lokal yang baru termuat.
- `tests/unit/` memakai `node:test` dan sandbox `vm` tanpa DOM; lihat `tests/unit/loader.mjs` dan `tests/unit/pure-runtime.mjs`. Jika menambah modul runtime murni, daftarkan di `PURE_FILES` dan urutan `index.html`.
- Helper E2E bersama ada di `tests/harness.mjs`; jangan menyalin helper ke suite baru. `tests/run-all.mjs` menjalankan `E2E_SUITES`.
- CI ada di `.github/workflows/ci.yml`: unit test lalu E2E di Ubuntu dengan Node 22.

## Struktur dan urutan muat

```text
js/config.js
js/core/util.js
js/core/rules.js
js/data/items.js
js/data/enemies.js
js/data/world.js
js/data/story.js
js/core/state.js
js/systems/quests.js
js/systems/inventory.js
js/systems/story.js
js/systems/battle.js
js/audio.js
js/render.js
js/art.js
js/scenes.js
js/core/validate.js
js/game.js
```

Urutan ini wajib dipertahankan di `index.html`; semua modul memasang API pada namespace global `window.BF` (IIFE, `'use strict'`). Tidak ada ES module/bundler.

| Lapisan | Peran |
| --- | --- |
| `js/config.js` | Konstanta mesin, `BF.FORMULA`, biaya skill, tabel EXP, `BF.PROGRESS` (nilai awal), skala render (`RENDER_SCALE`, `TITLE_SCALE`, `PORTRAIT_SCALE`). |
| `js/core/` | Utilitas; `BF.Rules`/`BF.Effects` (kondisi & efek deklaratif); `BF.State` (save/migrasi); `BF.Validation` (validasi konten). |
| `js/data/` | Item/toko, musuh/aksi tempur, peta/NPC, quest/dialog/interaksi/panduan. |
| `js/systems/` | Aturan murni: quest, inventaris/equipment, resolver cerita, tempur. |
| `js/render.js`, `art.js`, `scenes.js` | Skala & registry, seni prosedural, render dunia/tempur + cache. |
| `js/game.js` | Controller/DOM: input, timer, audio, layar, presentasi. |

## Kontrak yang harus dijaga

- **Data dulu.** Item, musuh, quest, dialog, interaksi, toko, dan panduan ada di `js/data/`. Jangan menambah cabang ID/cerita di `js/game.js`; tambahkan data, efek bernama, atau handler di modul domain. Angka keseimbangan ke `js/config.js`.
- **State v2.** Bentuk utama: `player`, `inventory`, `equipment`, `keyItems`, `quests`, `flags`, `defeated`, `completed`, `map`, `px`, `py`, `dir`, `playTime`, `stats`, `savedAt`. **Tidak ada** `mainQuest`, `sideQuest`, atau `litPillars`. Tahap utama: 0 Arsa, 1 Serigala, 2 dua Percikan, **3 Singgasana Bayang setelah kedua brazier menyala**, 4 selesai.
- **Save hanya lewat `BF.State`.** Kunci `localStorage` tetap `bintangFajar_save_v1`, versi internal `2`. Jangan ubah schema tanpa menaikkan `SAVE_VERSION`, menambah migrasi di `js/core/state.js`, memperbarui normalizer, dan menambah unit test save lama/rusak. Jangan mengganti nama kunci save tanpa rencana kompatibilitas.
- **Konten memakai `BF.Rules`/`BF.Effects`.** Kondisi (`when`) mendukung `eq/ne/lt/lte/gt/gte/in/nin`, `all/any/not`, dan path seperti `'quests.main'`/`'flags.brazier1'`. Efek berurutan: item/key/gold/flag/quest/defeat/restore/toast/sfx/dialogue; kondisional `{when,then,else}`. Efek baru perlu handler di `js/core/rules.js` dan validasi di `js/core/validate.js`.
- **Cerita.** `BF.QUESTS` memegang tahap + langkah + tips; `BF.DIALOGUES` memegang dialog NPC/dialog susulan; `BF.INTERACTIONS` memegang prompt/aksi objek; `BF.GUIDANCE` memegang penanda + target panduan. HUD/jurnal/panduan membaca `BF.Story.questView()`/`getGuidance()`; jangan menulis ulang teks langkah di `game.js`.
- **Item/toko.** Perilaku item dideklarasikan di `BF.ITEMS` (`use.effects`, `modifiers`, `slot`, `shop`/`BF.SHOPS`); `BF.Inventory` satu-satunya tempat aturan pemakaian/equipment/pembelian. Slot dari `BF.EQUIPMENT_SLOTS`. Jangan hardcode daftar item/equipment di UI. Efek item baru didaftarkan lewat `BF.Inventory.registerUseEffect`.
- **Tempur.** `BF.Battle` memiliki aturan, damage, fase, loot, hadiah, dan `onDefeat`; RNG di-inject. `game.js` hanya memutar log/sfx/popup, mengatur timer, HUD, dan audio. Jangan menempatkan `setTimeout`, DOM, atau `Math.random` di modul aturan tempur. Jangan mengenali bos lewat `sprite`; pakai `onDefeat`, `loot`, `victory`, `afterContinue`, `battleScale` di data musuh.
- **Render/performa.** Koordinat logika dunia/tempur 640×360; jangan mengubah ke backing store langsung tanpa `BF.Render`. Renderer baru memakai registry `BF.Render.registerTile/Object/Effect/Enemy`; tambahkan `BF.Art.ENEMY_METRICS` untuk sprite baru. Cache peta, daftar aktor, dan urutan kedalaman sudah dioptimalkan—hindari array/closure besar per frame, penulisan HUD tiap frame, dan render dunia saat overlay modal/tempur/ending menutupi. Skala 2 belum diukur di perangkat nyata; jangan menaikkan default tanpa pengukuran.
- **Validasi.** Jalankan `BF.Validation.validate()`/boot; hasilnya harus kosong. Validator memeriksa referensi item/ikon/toko, musuh/sprite/loot, quest/dialog/pembicara, interaksi, guidance, peta/exit/encounter/barrier, dan aksi tempur. Peringatan render untuk tipe/sprite tak dikenal tidak boleh diabaikan.
- **Kontrak pengujian.** `BF.__dev` menyediakan `state()`, `mode()`, `battle()`, `target()`, dan `refreshHud()` (untuk fixture tes/screenshot setelah mutasi dev); ID layar/overlay, `.hidden`, `.command-btn[data-action]`, `.cmd-attack`, dan `data-use-item` dipakai E2E. Tombol tempur dirender dari `BF.BATTLE_ACTIONS`; hint di `[data-action-hint]`. Jangan mengubah kontrak tanpa memperbarui tes.
- **Gaya & bahasa.** Kode runtime ES5: IIFE, `'use strict'`, `var`, `function`, kutip tunggal, titik koma, indentasi 2 spasi. Test memakai ESM modern (`node:test`, top-level `await`). UI, dialog, komentar, dan dokumentasi berbahasa Indonesia.
- **Dokumentasi hidup.** Setelah mengubah arsitektur, schema/save, konten, perintah, atau kontrak tes, perbarui `README.md`, dokumen terkait di `docs/`, dan `AGENTS.md` dalam perubahan yang sama.

## Alur kerja yang disarankan

1. Baca `docs/ARCHITECTURE.md` dan bagian relevan `docs/EXTENDING.md`.
2. Ubah data/aturan di modul domain; jangan memperbesar `game.js` dengan logika konten.
3. Tambah/ubah unit test untuk aturan dan E2E untuk alur pemain yang berubah.
4. Jalankan `node tests/run-all.mjs`; untuk perubahan visual, cek manual di beberapa viewport dan pertimbangkan `node tests/final-shots.mjs` hanya bila screenshot dokumentasi perlu diperbarui.
5. Perbarui dokumentasi dan catat keputusan/kompromi bila ada.
