# Arsitektur Bintang Fajar

Dokumen ini menjelaskan bentuk kode setelah refactor v2, batas antarmodul, dan alasan di belakangnya. Tujuannya agar penambahan cerita, item, mekanik, peta, atau grafis tidak lagi menyentuh satu file raksasa secara acak.

## Prinsip

1. **Nol dependency runtime dan tanpa build.** Browser memuat skrip klasik berurutan. Game harus tetap jalan dari `file://` dan tanpa internet.
2. **Data dulu, cabang belakangan.** Quest, dialog, item, musuh, toko, dan interaksi objek dideklarasikan sebagai data. `js/game.js` adalah controller dan lapisan DOM, bukan tempat aturan konten.
3. **Logika murni dipisahkan dari presentasi.** Aturan tempur, item, quest, dan efek cerita tidak menyentuh DOM, audio, atau timer. Unit test memuat modul-modul ini di sandbox Node `vm`.
4. **Satu pintu untuk save dan satu sumber angka.** `core/state.js` memiliki format save; `config.js` memiliki konstanta mesin, formula, dan nilai awal.
5. **Perubahan skema harus dimigrasikan.** Save pemain tidak boleh hilang hanya karena cerita/item bertambah.

## Peta modul dan urutan muat

Urutan di `index.html`:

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

| Lapisan | File | Tanggung jawab |
| --- | --- | --- |
| Konfigurasi | `js/config.js` | Konstanta mesin, formula (`BF.FORMULA`), biaya skill, tabel EXP, nilai awal (`BF.PROGRESS`), skala render. |
| Core | `js/core/util.js`, `rules.js`, `state.js`, `validate.js` | Utilitas murni; kondisi deklaratif + eksekutor efek; state/save/migrasi; validasi referensi konten. |
| Data | `js/data/items.js`, `enemies.js`, `world.js`, `story.js` | Isi permainan: item/toko, musuh/aksi tempur, peta/NPC/barrier, quest/dialog/interaksi/panduan. |
| Systems | `js/systems/quests.js`, `inventory.js`, `story.js`, `battle.js` | Aturan quest, inventaris/equipment, resolver cerita, aturan tempur. Semuanya tanpa DOM. |
| Render | `js/render.js`, `art.js`, `scenes.js` | Skala/backing store + registry, seni prosedural, render dunia/tempur dan cache. |
| Presentasi | `js/game.js` | DOM, input, timer animasi, audio, layar/overlay, jembatan antara state dan modul aturan. |
| Audio | `js/audio.js` | Musik/SFX prosedural Web Audio, malas dibuat setelah gestur pengguna. |

Modul berbagi namespace global `window.BF` (pola IIFE `'use strict'`). Ini disengaja agar tetap kompatibel dengan `file://` tanpa bundler. File baru harus ditambahkan ke urutan muat, divalidasi, dan (bila murni) ke daftar unit test.

## Alur data

### State dan save

State v2 (`BF.State`) berbentuk:

```text
version, player, inventory, equipment, keyItems,
quests: { main, side, ... }, flags: { ... }, defeated: { ... },
completed, map, px, py, dir, playTime, stats, savedAt
```

- `quests` dipetakan ke `BF.QUESTS`: setiap quest yang terdaftar mendapat tahap 0..`stages.length - 1`. Quest baru cukup ditambahkan ke data; normalisasi akan membuat entry-nya.
- `flags` menyimpan boolean cerita; `defeated` menyimpan boolean musuh. Boolean baru dipertahankan oleh normalizer sehingga flag cerita baru tidak membutuhkan perubahan schema.
- `equipment` mengikuti `BF.EQUIPMENT_SLOTS`; slot/item divalidasi terhadap data.
- Kunci `localStorage` tetap `bintangFajar_save_v1` untuk menjaga kompatibilitas pemain. Versi format internal sekarang `2` (`BF.Config.SAVE_VERSION`).
- `BF.State.migrate()` menjalankan rantai `MIGRATIONS[versi]`; `normalize()` melakukan clamp, whitelist referensi, fallback peta, dan derivasi `completed`.
- Kode lain tidak boleh membaca/menulis `localStorage` langsung untuk save; gunakan `BF.State.read/write/remove`. (Kunci mute audio adalah pengecualian kecil yang berdiri sendiri.)

**Kebijakan perubahan schema:** naikkan `SAVE_VERSION`, tambahkan fungsi migrasi dari versi sebelumnya, perbarui normalizer, tambahkan fixture unit test untuk save lama dan baru, lalu catat di changelog/dokumen. Jangan mengganti nama kunci save tanpa rencana migrasi.

### Kondisi dan efek

`BF.Rules` mengevaluasi kondisi deklaratif:

```js
{ 'quests.main': 2, 'flags.brazier1': false }
{ 'quests.main': { gte: 3 } }
{ any: [{ 'flags.brazier1': true }, { 'flags.brazier2': true }] }
{ not: { 'defeated.raja': true } }
```

Operator: `eq`, `ne`, `lt`, `lte`, `gt`, `gte`, `in`, `nin`; kombinasi `all`, `any`, `not`. Semua key dalam satu object berarti AND. Path memakai titik, misalnya `quests.side` atau `flags.moonflowerPicked`.

`BF.Effects.apply(state, effects)` mengeksekusi efek berurutan dan mengembalikan event presentasi (`toast`, `sfx`, `dialogue`). Effect state murni: `item.add/remove`, `key.add/remove`, `gold.add`, `flag.set`, `quest.set`, `quest.complete`, `defeat.mark`, `restore`. Efek kondisional memakai `{ when, then, else }`. Presentasi (`showToast`, pemutaran SFX, antrean dialog) ditangani `game.js`; HUD dan autosave dipicu controller setelah efek berhasil.

Efek **tidak** boleh berisi logika UI baru secara langsung. Jika sebuah mekanik baru membutuhkan perubahan state yang belum ada, tambahkan handler di `BF.Effects.handlers` dan dokumentasikan.

### Cerita dan quest

- `BF.QUESTS[id].stages[]` menyimpan judul, ringkasan, tempat, dan tips. `steps[]` menyimpan langkah jurnal beserta kondisi `done`.
- Tahap utama saat ini: `0` panggilan Arsa, `1` Serigala Bayang, `2` dua Percikan Fajar, `3` Singgasana Bayang, `4` selesai. Kedua brazier menyala → `quest.set main 3`; Raja Bayang menang → `quest.set main 4` + `quest.complete`.
- `BF.DIALOGUES[npcId]` berupa array entri `{ when?, lines, effects? }`; entri pertama yang cocok dipilih. Dialog susulan (mis. `brazier.both`) memakai kunci yang sama dan dipicu efek `{ type: 'dialogue', id }`.
- `BF.INTERACTIONS[key]` menjelaskan prompt, jarak, `visibleWhen`, serta dialog/aksi objek. Key dicocokkan dari `obj.interaction || obj.id || obj.type`.
- `BF.GUIDANCE` berisi aturan penanda NPC dan target panduan berurutan (NPC, titik, atau objek). `BF.Story.getGuidance(state)` menghasilkan `guide` dan `marks`; `BF.Story.questView()` menghasilkan data HUD/jurnal.

Hasilnya, menambah bab cerita berarti menambah data tahap, dialog, efek, dan aturan panduan — bukan menulis `if (state.quests.main === ...)` baru di controller.

### Item, toko, dan inventaris

`BF.ITEMS` mendefinisikan metadata dan perilaku:

- Konsumsi: `category: 'consumable'`, `use.contexts` (`menu`/`battle`), `use.effects` (mis. `{ type: 'restore', hp: 35 }`).
- Perlengkapan: `category: 'equipment'`, `slot`, `modifiers` (mis. `{ atk: 4 }`). Slot berasal dari `BF.EQUIPMENT_SLOTS`.
- Toko: `BF.SHOPS[id].items`; NPC membuka toko lewat properti `shop`.

`BF.Inventory` menangani stack (maks. 99), equip/swap, bonus, pembelian, pemakaian item, dan daftar item tas berdasarkan urutan definisi. UI tidak boleh menulis daftar ID item/equipment secara manual. Efek item baru didaftarkan lewat `BF.Inventory.registerUseEffect()` agar bisa divalidasi dan diuji.

### Tempur

`BF.Battle` adalah modul aturan deterministik:

- `create(state, enemyId, opts)` menyiapkan objek battle dan menambah `stats.battles`.
- `canAct(state, battle, actionId)` menentukan ketersediaan aksi (giliran, MP, item).
- `playerAction(state, battle, actionId, rng)` memutasi state/battle dan mengembalikan `{ ok, log, sfx, popups, next }`. `next` berisi `type` (`enemy`, `victory`, `flee`) dan `delay`; timer dan animasi dijalankan `game.js`.
- `prepareEnemyTurn`, `enemyAttack`, `endEnemyTurn` memisahkan telegraf fase, perhitungan serangan, dan pembukaan giliran.
- `grantVictory` memberi XP/koin/loot/level-up serta menjalankan `def.onDefeat` (quest, key item, `defeated`) tanpa hardcode identitas bos. Loot, skala, teks kemenangan, dan toast pasca-tempur berasal dari `BF.ENEMIES`.

Konstanta kritis ada di `BF.FORMULA`/`BF.SKILL_COST`/`BF.LEVEL_UP`; RNG di-inject agar unit test deterministik. Perbedaan timing UI tetap di `game.js` dan tidak boleh memengaruhi hasil aturan.

### Render dan performa

- Ukuran logika dunia/tempur tetap 640×360. `BF.Render` mengatur backing store berdasarkan `BF.Config.RENDER_SCALE` (default 1; nilai 2 → 1280×720), `TITLE_SCALE`, dan `PORTRAIT_SCALE`. CSS layout tidak berubah.
- Cache peta dibakar pada skala aktif (`mapId@scale`) dan diinvalidasi lewat `BF.Render` saat handler didaftarkan.
- Daftar aktor dan urutan kedalaman diprakomputasi per peta; loop frame tidak lagi membuat array closure untuk setiap objek/NPC. `updateWorld` tidak menulis HUD setiap frame — hanya teks lokasi yang berubah. Render dunia dihentikan saat menu/overlay modal, tempur, atau layar penutup tampil (dialog tetap menggambar dunia di belakangnya), dan render tempur berhenti setelah kartu hasil tampil.
- Menambah tile, objek, efek, atau musuh memakai registry di `BF.Render` (lihat `docs/EXTENDING.md`). Tipe yang tidak dikenal menghasilkan `console.warn` sekali dan fallback, bukan error diam-diam.
- **HD bukan sekadar menaikkan skala.** `RENDER_SCALE=2` memberi kanvas lebih tajam untuk geometri yang digambar ulang/diperkaya, tetapi tetap memerlukan detail seni tambahan untuk terlihat lebih HD. Skala 2 diperkirakan ~4× biaya piksel cache; performa ponsel belum diukur. Pengukuran dan rencana peningkatan ada di `docs/QUALITY.md`.

## Batas yang disengaja

- Belum ada bundler/ES module/TypeScript. Keuntungan `file://` dan nol build lebih penting untuk ukuran proyek ini. Jika jumlah file dan kontributor tumbuh besar, keputusan ini bisa ditinjau ulang dengan ADR baru.
- `window.BF` adalah namespace bersama. Jangan menambah variabel global lain di luar `BF`; modul baru memasang API di `BF.<Domain>`.
- Presentasi UI masih dirakit dari string HTML di `game.js` untuk beberapa layar. Jika UI tumbuh besar, pecah per layar dengan pola yang sama (fungsi render menerima state + callback) sebelum menambah framework.
- Tidak ada dukungan multi-tab: satu slot `localStorage` dipakai bersama; hindari bermain di dua tab.

Dokumen terkait: [EXTENDING.md](EXTENDING.md) untuk resep perubahan, [QUALITY.md](QUALITY.md) untuk quality gate dan checklist.
