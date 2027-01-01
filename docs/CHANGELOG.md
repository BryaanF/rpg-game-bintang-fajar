# Catatan Perubahan Arsitektur

## v2 — Fondasi pengembangan jangka panjang

### Ringkasan

Refactor ini mengubah fondasi MVP menjadi arsitektur berlapis tanpa mengubah dependency, build, maupun dukungan `file://`. Gameplay, cerita, item, toko, dan aturan tempur lama dipertahankan; yang berubah adalah tempat aturan disimpan dan cara konten diperluas.

### Yang ditambahkan

- **Pemisahan modul:** `js/config.js`, `js/core/*`, `js/data/*`, `js/systems/*`, `js/render.js`; `js/game.js` kini controller/presentasi.
- **Konten data-driven:** quest, langkah jurnal, dialog bercabang, interaksi objek, prompt, panduan, loot, hadiah, aksi tempur, item effect, dan toko.
- **Kondisi/efek deklaratif:** `BF.Rules` dan `BF.Effects`, termasuk efek kondisional dan antrean dialog susulan.
- **Save v2:** `state.quests` menggantikan `mainQuest`/`sideQuest`; `litPillars` diturunkan dari flag brazier. Save v1 tetap dimuat lewat `BF.State.migrate()`.
- **State/rule layer tanpa DOM:** `BF.Battle` deterministik dengan RNG injectable, `BF.Inventory`, `BF.Story`, `BF.Quests`, `BF.Validation`.
- **Render pipeline:** `BF.Render` untuk backing store/skala, cache peta per skala, registry tile/objek/efek/musuh, peringatan tipe tak dikenal; perhitungan aktor/kedalaman diprakomputasi; rendering dijeda saat overlay modal/tempur/ending di atas dunia.
- **Performa loop:** `updateWorld` tidak lagi menulis seluruh HUD tiap frame; hanya lokasi yang diperbarui dengan dirty check.
- **Quality gate:** unit test `node:test` (sandbox `vm`), harness E2E bersama, runner `tests/run-all.mjs`, screenshot diagnostik tetap opsional.
- **Dokumentasi:** `docs/ARCHITECTURE.md`, `docs/EXTENDING.md`, `docs/QUALITY.md`, pembaruan `README.md` dan `AGENTS.md`.
- **CI:** `.github/workflows/ci.yml` menjalankan unit test dan E2E di Ubuntu.

### Perubahan perilaku yang disengaja

- Setelah kedua Percikan Fajar menyala, tahap utama resmi menjadi **3 (Singgasana Bayang)** dan HUD/jurnal menampilkan tahap tersebut; sebelumnya tahap 3 tidak pernah dipakai dan tahap 2 bertahan sampai bos akhir. Ini membuat judul tahap, badge langkah, panah panduan, dan kondisi bos konsisten.
- Pemain lama dengan save v1 `mainQuest: 2` dan kedua brazier menyala otomatis mendapat tahap 3 saat save dimuat.
- Tombol aksi tempur sekarang dirender dari `BF.BATTLE_ACTIONS`; kosmetik ID lama untuk teks biaya/jumlah item (`#sinar-cost`, `#doa-cost`, `#ramuan-count`) tidak dipakai lagi. Test harus memakai `[data-action-hint]` atau teks tombol.
- Tombol Ramuan di tempur mengikuti `BF.Inventory.canUse`, sehingga nonaktif ketika HP penuh (sebelumnya tetap bisa ditekan dan menampilkan pesan). Logika dan hotkey tetap memberi pesan yang sama bila dipaksa.
- Item cepat tempur ditentukan item pertama berkonteks `battle` di `BF.ITEMS`; item baru bisa menggantikan Ramuan tanpa mengubah kode UI.

### Yang dihapus/dipindahkan

- `js/data.js` dipecah ke `js/data/items.js`, `enemies.js`, `world.js`, `story.js`.
- Array statis `BF.MAIN_QUEST`, `BF.SIDE_QUEST`, `BF.QUEST_TIPS`, `BF.SHOP_ORDER`, `BF.CONSUMABLE_ORDER`, tabel `LOOT_TABLE`, dan `ENEMY_SCALE` dihapus; gunakan `BF.QUESTS`, `BF.SHOPS`, `loot`/`battleScale` pada musuh.
- `normalizeState`, `saveGame`, `useItemFromMenu`, `battleAction` di `game.js` menjadi API di modul `core/` atau `systems/`.

### Kompatibilitas save

- Kunci penyimpanan tetap `bintangFajar_save_v1`; versi internal menjadi `2`.
- Save v1 dimigrasikan; data rusak/tidak lengkap dinormalisasi dan tidak menghentikan game.
- Cadangkan save sebelum perubahan schema berikutnya; ikuti checklist di `docs/EXTENDING.md` dan `docs/QUALITY.md`.

### Belum tercakup

- Detail seni HD masih perlu redraw/detail tambahan; `RENDER_SCALE=2` hanya menyiapkan resolusi, belum diukur di perangkat nyata.
- Belum ada linter/typechecker/formatter atau visual regression otomatis (screenshot tetap manual/dokumentatif).
- Belum ada dukungan multi-tab untuk satu slot save.
