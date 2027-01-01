# 🌟 Bintang Fajar — Petualangan di Lembah Cahaya

**Bintang Fajar** adalah RPG petualangan mini orisinal yang bisa dimainkan langsung di peramban. Ikuti Nara, penjaga lentera muda, menembus Hutan Kunang, menyalakan kembali dua Percikan Fajar di Kuil Embun, dan menghadapi Raja Bayang agar Bintang Fajar bersinar lagi di atas Lembah Fajar.

Rasanya seperti RPG petualangan klasik (semangat *Divine Kids*): menjelajah peta 2D dari atas, berbicara dengan warga, membantu tugas sampingan, mengumpulkan ramuan, dan bertarung bergiliran. Namun **seluruh cerita, tokoh, peta, monster, musik, dan seni piksel dibuat khusus untuk proyek ini** — bukan turunan resmi dan tidak memakai aset game lain.

- **Tanpa dependensi, tanpa build step, tanpa internet.** Cukup HTML, CSS, dan JavaScript.
- **Semua grafis dilukis secara prosedural** di Canvas (piksel), termasuk potret tokoh dan ilustrasi judul.
- **Musik & efek suara disintesis** dengan Web Audio API — tidak ada satu pun berkas gambar atau audio eksternal.

![Layar judul Bintang Fajar](docs/screenshots/judul.png)

## Cara Menjalankan

1. **Paling mudah:** buka [`index.html`](index.html) dua kali klik di Chrome, Edge, atau Firefox modern. Game berjalan langsung dari `file://`.
2. **Lewat server lokal** (opsional):

   ```powershell
   python -m http.server 8000
   ```

   lalu buka <http://localhost:8000>.

Musik mulai berbunyi setelah klik/ketukan pertama (aturan autoplay peramban). Tidak perlu memasang paket apa pun.

## Kontrol

| Aksi | Keyboard | Layar sentuh |
| --- | --- | --- |
| Bergerak | `W` `A` `S` `D` atau tombol panah | D-pad di kiri bawah |
| Berbicara / memeriksa / menyalakan | `E`, `Spasi`, atau `Enter` | Tombol **A** di kanan bawah |
| Membuka Tas | `B` atau ikon tas | Ikon tas di HUD / tombol tas |
| Membuka Jurnal (tab Tugas) | `Tab` atau tombol **Jurnal** | Tombol **Jurnal** di HUD |
| Menutup jendela | `Esc` atau tombol ✕ | Tombol ✕ |
| Aksi tempur | `1`–`6` atau tombol aksi | Ketuk tombol aksi |
| Melanjutkan percakapan | `Spasi` / `Enter` / `E`, atau klik kotak dialog | Ketuk kotak dialog |

Tombol angka di pertarungan: **1** Serang, **2** Sinar (7 MP), **3** Ramuan, **4** Doa (7 MP), **5** Bertahan, **6** Kabur.

## Isi Petualangan

**Tiga wilayah yang bisa dijelajahi**

| Desa Lembah Fajar | Hutan Kunang | Kuil Embun |
| --- | --- | --- |
| ![Desa](docs/screenshots/desa.png) | ![Hutan](docs/screenshots/hutan.png) | ![Kuil](docs/screenshots/kuil.png) |

- **Desa Lembah Fajar** — rumah Nara, alun-alun, sumur, Toko Ratna, Balai Warga, dan warga yang punya cerita masing-masing.
- **Hutan Kunang** — jalan berliku, sungai dengan jembatan tua, Mata Air Kunang untuk memulihkan tenaga, Bunga Kunang di barat daya, serta arena Serigala Bayang.
- **Kuil Embun** — lorong berpilar, dua Percikan Fajar, gerbang kabut, dan ruang terdalam singgasana Raja Bayang.

**Cerita & misi**

- Pembuka tiga bab, empat tahap misi utama, dan layar penutup dengan statistik perjalanan.
- Satu tugas sampingan: mencari **Bunga Kunang** untuk Laras (hadiah koin dan ramuan).
- Dialog bercabang sesuai kemajuan cerita, termasuk percakapan setelah tamat.
- Penanda tujuan berbentuk bintang keemasan, papan petunjuk, dan jurnal yang menjelaskan langkah berikutnya.

**Pertarungan giliran**

- **Serang** — ayunan tongkat, punya peluang serangan kritis.
- **Sinar** (7 MP) — serangan cahaya besar.
- **Ramuan** — memulihkan 35 HP; **Ramuan Besar** (75 HP) dan **Teh Hangat** (14 MP) dipakai dari Jurnal.
- **Doa** (7 MP) — memulihkan sebagian HP dan meredam 60% serangan berikutnya.
- **Bertahan** — meredam 42% serangan berikutnya dan memulihkan 6 MP.
- **Kabur** — peluang 70%, tetapi bos tidak bisa dikaburi.

![Pertarungan di hutan](docs/screenshots/pertarungan-hutan.png)

Lima jenis lawan: Semak Cemberut, Kunang Kelabu, Penjaga Embun, **Serigala Bayang** (bos jembatan yang mengamuk di ambang HP tertentu), dan **Raja Bayang** (bos akhir dengan fase kedua). Kemenangan memberi EXP, koin, dan kadang jarahan. Naik level menambah Max HP (+10), Max MP (+5), ATK (+2), dan DEF (+1), serta memulihkan tenaga.

![Raja Bayang fase kedua](docs/screenshots/pertarungan-raja.png)

**Toko, jurnal, dan penyimpanan**

- Toko Ratna menjual Ramuan Fajar, Teh Hangat, Ramuan Besar, **Tongkat Bintang** (ATK +4), dan **Jubah Fajar** (DEF +3). Perlengkapan dipasang lewat Jurnal › Tas.
- Jurnal berisi empat tab: **Tas** (statistik, perlengkapan, item, benda penting), **Tugas** (langkah utama & sampingan), **Panduan**, dan **Simpan**.
- **Simpan otomatis** terjadi saat berpindah peta, menang bertarung, menuntaskan tugas, memakai mata air, membeli barang, atau meninggalkan halaman. **Simpan manual**, muat, hapus, dan kembali ke judul tersedia di tab Simpan.
- Satu slot simpanan disimpan di `localStorage` peramban (`bintangFajar_save_v1`). Data akan hilang bila data situs/peramban dibersihkan. Tidak ada akun maupun server.

| Jurnal | Toko | Penutup |
| --- | --- | --- |
| ![Jurnal](docs/screenshots/jurnal.png) | ![Toko](docs/screenshots/toko.png) | ![Penutup](docs/screenshots/penutup.png) |

**Suasana & antarmuka**

- Tujuh trek musik (judul, desa, hutan, kuil, tempur, bos, penutup) dan puluhan efek suara yang disintesis langsung di peramban; tombol suara ada di HUD.
- Dunia 2D berpiksel dengan pohon rindang, rumah beratap sirap, lampu jalan yang berkedip, kunang-kunang, kabut bergerak, air mengalir, nyala brazier, dan bunga yang bersinar.
- Responsif: tata letak menyesuaikan potret (390×844), lanskap (844×390), layar kecil (320×640), hingga desktop 1440×900. Ada kontrol sentuh, dukungan `prefers-reduced-motion`, dan fokus keyboard pada tombol.

| Ponsel — menjelajah | Ponsel — bertarung |
| --- | --- |
| ![Ponsel potret](docs/screenshots/ponsel-jelajah.png) | ![Tempur ponsel](docs/screenshots/ponsel-pertarungan.png) |

## Alur Permainan (panduan singkat, mengandung sedikit bocoran)

1. Temui **Penatua Arsa** di alun-alun desa. Ia memberikan **Lentera Kunang** dan menugaskanmu ke Hutan Kunang.
2. Telusuri Hutan Kunang di timur desa. Latih Nara melawan penghuni hutan, lalu kalahkan **Serigala Bayang** di arena dekat jembatan. Akarnya akan membuka jalan ke Kuil Embun.
3. Di Kuil Embun, nyalakan **dua Percikan Fajar** (brazier kiri dan kanan ruang utama). Gerbang kabut di utara akan tersibak.
4. Masuk ke ruang terdalam dan kalahkan **Raja Bayang**. Nikmati layar penutup, lalu bebas menjelajah lagi.
5. **Opsional:** ajak bicara **Laras** di dekat sumur, cari **Bunga Kunang** di barat daya Hutan Kunang, dan kembalikan padanya.

Tips: Mata Air Kunang di selatan hutan memulihkan HP & MP penuh. Jangan segan memakai Bertahan untuk memulihkan MP saat melawan bos. Simpan manual sebelum menantang bos kalau ingin mencoba strategi lain.

## Struktur Proyek

```text
.
├─ index.html            # kerangka layar, sprite ikon, urutan muat skrip
├─ css/style.css         # tema visual, animasi, tata letak responsif & sentuh
├─ js/
│  ├─ config.js          # konstanta mesin, keseimbangan, nilai awal permainan
│  ├─ core/              # util, kondisi & efek, state/migrasi save, validasi konten
│  ├─ data/              # item & toko, musuh, peta/NPC, quest/dialog/panduan
│  ├─ systems/           # inventaris, quest, cerita, tempur (logika tanpa DOM)
│  ├─ audio.js           # mesin musik & SFX Web Audio prosedural
│  ├─ render.js          # skala resolusi & registry render
│  ├─ art.js             # seni piksel: tokoh, potret, monster, ilustrasi judul
│  ├─ scenes.js          # render dunia/tempur, cache peta, efek lingkungan
│  └─ game.js            # controller: DOM, input, presentasi, alur layar
├─ docs/                 # arsitektur, panduan ekstensi, kualitas, screenshot
└─ tests/                # unit test, harness E2E, runner, screenshot diagnostik
```

Urutan muat skrip bersifat penting: `config.js → core/util.js → core/rules.js → data/* → core/state.js → systems/* → audio.js → render.js → art.js → scenes.js → core/validate.js → game.js`. Tidak ada modul eksternal, framework, atau langkah build; game tetap bisa dijalankan dari `file://`.

Arsitektur, batas modul, dan alasan keputusannya dicatat di [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Cara menambah item, musuh, cerita, peta, mekanik, atau save baru ada di [docs/EXTENDING.md](docs/EXTENDING.md). Ringkasan refactor v2 dan perubahan yang disengaja ada di [docs/CHANGELOG.md](docs/CHANGELOG.md).

## Pengujian

Proyek ini diuji dengan unit test Node (tanpa dependency) dan E2E pada Chrome headless melalui Chrome DevTools Protocol. Cakupannya:

- **`tests/unit/`** — aturan kondisi/efek, state & migrasi save, inventaris, kontrak data cerita/quest, aturan tempur deterministik, dan validasi konten.
- **`tests/flow1.mjs`** — mulai baru, intro, dialog Arsa, jurnal tas, penggunaan ramuan & teh, toko & perlengkapan, simpan/muat, tugas sampingan Bunga Kunang, mata air, pertarungan acak (Bertahan, Doa, Sinar, Ramuan, kemenangan), tombol suara.
- **`tests/flow2.mjs`** — Serigala Bayang (termasuk mengamuk & larangan kabur), level up, akar jembatan terbuka, perpindahan peta, gerbang kabut, dua Percikan Fajar, Raja Bayang (termasuk fase kedua), layar penutup, jelajah setelah tamat, kembali ke judul, lanjutkan simpanan tamat, kalah & bangkit di rumah.
- **`tests/ui.mjs`** — tata letak ponsel potret 390×844, lanskap 844×390, layar 320×640, D-pad & tombol A sentuh, dialog, jurnal, toko, pertarungan, hasil, serta tombol tidak tertutup.
- **`tests/extra.mjs`** — audio berbunyi setelah gestur, konfirmasi "Mulai Baru" saat ada simpanan, hapus simpanan, navigasi slide intro dengan Enter.
- **`tests/final-shots.mjs`** — menghasilkan ulang tangkapan layar di `docs/screenshots/`.

Prasyarat E2E: Node 22+ (memakai `WebSocket` & `fetch` global), Python, dan Chrome. Dari akar proyek cukup jalankan satu perintah:

```powershell
node tests/run-all.mjs
```

Runner menjalankan unit test lalu E2E berurutan. Jika server `127.0.0.1:8123`/Chrome CDP `9223` yang cocok belum ada, runner menyalakannya sendiri dengan profil sementara dan membersihkannya setelah selesai; jika sudah ada, runner memakai ulang tanpa mematikannya. Opsi: `--unit-only`, `--e2e-only`, `--skip-unit`, `--help`. Untuk unit test saja: `node --test tests/unit`. `final-shots.mjs` tidak dijalankan runner karena menimpa screenshot dokumentasi; jalankan manual hanya jika memang ingin memperbarui gambar.

Uji berinteraksi melalui DOM, event keyboard/pointer asli, serta memeriksa state. Untuk diagnostik, `BF.__dev` menyediakan `state()`, `mode()`, `battle()`, `target()`, dan `refreshHud()`. Tangkapan layar hasil uji ditulis ke `tests/screens/` (diabaikan Git). Detail quality gate dan cara menambah tes ada di [docs/QUALITY.md](docs/QUALITY.md).

## Catatan Teknis

- Resolusi logika: dunia & tempur **640×360** piksel (diperbesar dengan `image-rendering: pixelated`), judul **1280×720**; bingkai game mengikuti rasio 16:9 di desktop dan memenuhi layar di ponsel potret.
- Peta dirender sekali ke canvas cache; daftar aktor/urutan kedalaman diprakomputasi per peta, dan HUD hanya di-update saat ada perubahan state penting. Saat menu/overlay modal, tempur, atau layar penutup tampil, render dunia dihentikan sementara (dialog tetap menggambar dunia di belakangnya).
- `js/render.js` memisahkan ukuran logika dari backing store. Default `RENDER_SCALE=1` (640×360); nilai `2` merender dunia/tempur pada 1280×720. `TITLE_SCALE` dan `PORTRAIT_SCALE` tersedia terpisah; detail dan hasil pengukuran ada di [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
- Formasi tempur: `damage ≈ ATK × pengali + bonus − DEF × 0,62` dengan variasi acak; bos mendapat bonus serangan saat marah/fase kedua.
- Konstanta mesin, rumus, tabel EXP, dan nilai awal ada di `js/config.js`; data permainan (item, toko, musuh, peta, cerita) ada di `js/data/`. Aturan tempur deterministik ada di `js/systems/battle.js`.
- Simpanan memakai `localStorage` dengan kunci `bintangFajar_save_v1` dan format internal versi 2. Save versi 1 tetap bisa dimuat lewat migrasi di `js/core/state.js`; nilai rusak dinormalisasi agar game tidak berhenti.
- Multi-tab tidak didukung: satu slot simpanan dipakai bersama oleh semua tab peramban. Hindari membuka game di dua tab saat bermain.

## Kredit & Orisinalitas

Dibuat sebagai proyek orisinal bertema RPG petualangan. Terinspirasi oleh nuansa RPG petualangan klasik seperti *Divine Kids*, tetapi **bukan produk resmi, bukan turunan, dan tidak memuat aset, karakter, cerita, musik, maupun merek dari game tersebut**. Seluruh kode, desain, cerita, tokoh, peta, monster, ilustrasi, dan suara di sini dibuat untuk proyek ini.

Selamat berpetualang — semoga lenteramu tetap menyala. 🌟
