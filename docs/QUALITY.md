# Quality Gate dan Pemeliharaan

Dokumen ini adalah pegangan untuk menjaga kualitas setelah refactor. Arsitektur ada di [ARCHITECTURE.md](ARCHITECTURE.md), resep fitur di [EXTENDING.md](EXTENDING.md).

## Perintah utama

```powershell
node tests/run-all.mjs            # unit + E2E (flow1 -> flow2 -> ui -> extra)
node tests/run-all.mjs --unit-only
node tests/run-all.mjs --e2e-only
node --test tests/unit            # unit saja, tanpa browser/port
node tests/run-all.mjs --help
```

- Prasyarat E2E: Node 22+, Python, dan Chrome/Chromium/Edge. `CHROME_PATH` dapat diarahkan ke executable tertentu.
- Port tetap: server `127.0.0.1:8123`, Chrome CDP `127.0.0.1:9223`.
- `run-all.mjs` memakai ulang server/CDP yang cocok bila sudah berjalan; jika tidak, ia menyalakan proses sendiri dengan profil sementara lalu membersihkannya. Port asing yang tidak cocok menggagalkan runner tanpa membunuh proses asing.
- `tests/final-shots.mjs` tidak dijalankan runner karena menimpa `docs/screenshots/`. Jalankan manual hanya saat memperbarui screenshot dokumentasi.
- CI: [.github/workflows/ci.yml](../.github/workflows/ci.yml) menjalankan unit test dan E2E yang sama di Ubuntu dengan Node 22.

## Piramida pengujian

1. **Unit test murni (`tests/unit/`)** — Node built-in `node:test`, nol dependency. Loader `tests/unit/loader.mjs` memuat skrip klasik ke sandbox `vm` dengan `window`, `localStorage`, dan timer stub. Cocok untuk formula, aturan efek, state/migrasi, item, quest/dialog, tempur deterministik, dan validasi konten. Cepat dan tidak membutuhkan browser.
2. **E2E (`tests/flow1/flow2/ui/extra.mjs`)** — Chrome headless via `tests/cdp.mjs`, event keyboard/pointer nyata, DOM, dan state. Menjaga alur pemain, tata letak responsif, audio setelah gestur, dan regresi integrasi. Jalankan berurutan; semua suite berbagi satu target halaman dan `localStorage`.
3. **Manual/visual** — screenshot, keterbacaan teks, fokus keyboard, `prefers-reduced-motion`, dan performa nyata. Tidak ada pixel-diff otomatis.

Helper E2E bersama ada di `tests/harness.mjs` (`createSuite`, `state`, `tp`, `advanceDialogue`, `finishBattle`, helper layar, dsb.). Suite baru sebaiknya memakai harness, bukan menyalin helper. Suite lama dipertahankan cakupannya dan sudah dimigrasikan ke helper bersama.

### Menambah tes

- Unit test baru: buat `tests/unit/*.test.mjs`, impor `bootPure()` dari `pure-runtime.mjs` (atau `loadRuntime` untuk subset modul). Jika menambah file runtime murni, daftarkan di `PURE_FILES`.
- E2E baru: tambahkan skrip dan daftarkan di `E2E_SUITES` pada `tests/run-all.mjs`; gunakan `BASE` dan `connect` dari `tests/harness.mjs`.
- Jangan menguji detail implementasi yang tidak penting; utamakan kontrak state/efek dan perilaku pemain.
- Untuk bug fix, tambahkan tes yang gagal sebelum perbaikan.
- Klien CDP menonaktifkan cache HTTP (`Network.setCacheDisabled`) agar perubahan file lokal tidak tertutup cache Chrome saat pengembangan.

## Validasi konten

- `BF.Validation.validate()` (`js/core/validate.js`) memeriksa referensi item/ikon/toko, musuh/sprite/loot/efek, quest/steps, dialog/pembicara, interaksi objek, guidance, peta/exit/encounter/barrier, dan aksi tempur.
- Boot memanggil `BF.Validation.run()` dan mencetak `console.warn` untuk setiap temuan. Unit `tests/unit/story.test.mjs` mewajibkan daftar temuan kosong.
- Tipe tile/objek/efek/musuh yang tidak dikenal juga diperingatkan sekali oleh `render.js`.
- Jangan mengabaikan warning validasi; perbaiki data atau perbarui validator hanya jika aturannya memang berubah.

## Kebijakan save dan migrasi

- Format aktif: versi `2`, kunci `bintangFajar_save_v1`. Save v1 dimigrasikan otomatis.
- Setiap perubahan schema: naikkan `SAVE_VERSION`, tambahkan fungsi di `MIGRATIONS`, perbarui normalizer, tambah fixture unit test (v1 → terbaru dan data rusak), lalu perbarui dokumentasi.
- Normalizer harus toleran: clamp angka, abaikan item/flag/quest tak dikenal, fallback peta, jangan melempar untuk JSON rusak.
- Uji E2E yang menyiapkan save buatan harus menulis `version` dan bentuk terbaru (atau sengaja versi lama untuk menguji migrasi).
- Jangan menambah akses `localStorage` save langsung di UI/controller; gunakan `BF.State`.

## Checklist performa dan render

- [ ] Tidak ada penulisan DOM di loop frame; `updateHUD()` hanya saat state berubah, lokasi memakai dirty check.
- [ ] Render dunia berhenti saat menu/overlay modal, tempur, atau layar penutup tampil (dialog tetap menggambar dunia); render tempur berhenti setelah kartu hasil.
- [ ] Data render baru memakai registry/`BF.Render` dan cache peta; hindari closure/array besar per frame.
- [ ] Jangan naikkan `RENDER_SCALE`/`TITLE_SCALE`/`PORTRAIT_SCALE` secara default tanpa mengukur; skala 2 membutuhkan redraw/detail dan ~4× piksel cache peta.
- [ ] Periksa dampak memori/perf di ponsel potret (390×844) dan layar kecil (320×640), bukan hanya desktop 1440×900.
- [ ] Untuk perubahan visual, ambil screenshot pembanding dan uji `file://`; screenshot 2×/HD belum diukur otomatis.

Catatan performa saat refactor: loop HUD tidak lagi menulis DOM setiap frame; daftar aktor/urutan kedalaman diprakomputasi per peta; cache peta dikunci skala; render dijeda saat tertutup overlay. Angka FPS/memori perangkat nyata belum diukur — lakukan bila mengubah pipeline render atau menaikkan skala.

## Checklist rilis perubahan

- [ ] `node tests/run-all.mjs` lulus (unit + E2E).
- [ ] `BF.Validation.validate()` kosong; tidak ada error/warning baru di console.
- [ ] Bila menyentuh aturan/save: fixture migrasi dan batas nilai diuji.
- [ ] Bila menyentuh UI: viewport 320×640, 390×844, 844×390, 1440×900 tetap baik; keyboard/fokus dan pengurangan gerak diperhatikan.
- [ ] Bila menambah konten: aksesnya dapat dicapai di permainan, hadiah/quest konsisten, teks Indonesia, dan tidak ada ID hardcode baru di controller.
- [ ] Dokumentasi (README, AGENTS, ARCHITECTURE, EXTENDING, QUALITY, changelog bila ada) diperbarui.
- [ ] Tidak menambah dependency/build; `index.html` bisa dibuka dari `file://`.

## Batasan yang diketahui

- Tidak ada linter, typechecker, formatter, atau bundler. Konsistensi ES5 dan disiplin review diandalkan; `node --check` dapat dijalankan cepat untuk file yang diubah. Jangan menambah tool berat tanpa keputusan sadar karena akan mengubah karakter nol-build/`file://`.
- Tidak ada visual regression otomatis; screenshot dihasilkan `final-shots.mjs` dan diperiksa manual.
- E2E memakai waktu/timer animasi; beberapa polling memiliki batas waktu. Jika suite flaky, perbaiki penantian berbasis kondisi di harness, bukan menambah `sleep` panjang.
- Jam `AudioContext` di Chrome headless kadang tertahan sesaat. `tests/extra.mjs` menunggu perubahan langkah secara nyata lalu memakai tick deterministik sebagai fallback agar pemeriksaan penjadwal audio tetap stabil.
- Perilaku multi-tab tidak didukung karena satu slot `localStorage`.
- Klaim performa/HD 2× belum diverifikasi di perangkat nyata. 

## Pemeliharaan rutin

1. Sebelum commit: jalankan `node tests/run-all.mjs`.
2. Setelah menambah konten: jalankan validasi dan perbarui test konten.
3. Setelah mengubah arsitektur/kontrak: perbarui `AGENTS.md` dan dokumen ini dalam perubahan yang sama.
4. Tinjau warning validasi dan log browser secara berkala; jangan biarkan menumpuk.
5. Bila `game.js` kembali membesar karena aturan domain, ekstrak ke `systems/` dan tambahkan unit test sebelum menambah fitur berikutnya.
