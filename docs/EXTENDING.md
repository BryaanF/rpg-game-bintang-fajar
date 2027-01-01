# Panduan Menambah Konten dan Fitur

Gunakan dokumen ini bersama [ARCHITECTURE.md](ARCHITECTURE.md). Prinsipnya: **tambahkan data dan aturan kecil di modul yang tepat, jangan menambah cabang ID di `js/game.js`.** Setelah perubahan, jalankan `node tests/run-all.mjs`.

## Aturan umum

- Pertahankan nol dependency runtime, tanpa build, dan kompatibilitas `file://`.
- Teks UI/dialog memakai bahasa Indonesia.
- Data runtime memakai sintaks ES5 (IIFE, `var`, `function`); test memakai ESM modern.
- Jangan membaca/menulis save langsung dari modul baru; gunakan `BF.State`.
- Jangan menaruh audio, DOM, timer, atau `Math.random()` di modul aturan murni; injeksikan RNG/event.
- Setiap konten baru harus lolos `BF.Validation.validate()` dan minimal satu unit test.
- Setelah menambah file data/system murni, daftarkan juga di `tests/unit/pure-runtime.mjs` dan urutan `index.html`.

## 1. Menambah item

Di `js/data/items.js`:

```js
ramuanEmbun: {
  name: 'Ramuan Embun', kind: 'Konsumsi', category: 'consumable', icon: '#i-potion',
  desc: 'Memulihkan 20 HP.', price: 10,
  use: {
    contexts: ['menu', 'battle'],
    battleLog: 'Nara memakai {name}. Tenaganya pulih {hp} HP!', // opsional
    effects: [{ type: 'restore', hp: 20 }]
  }
}
```

- `contexts`: `'menu'` dan/atau `'battle'`; hanya item pertama berkonteks `battle` yang menjadi tombol cepat Ramuan di tempur.
- Efek bawaan: `restore` (`hp`/`mp`, angka atau `'full'`). Untuk efek baru, daftarkan handler di `js/systems/inventory.js` lewat `BF.Inventory.registerUseEffect(type, fn)`, lalu tambahkan unit test.
- Tambahkan item ke toko terkait di `BF.SHOPS[...].items` bila dijual.
- Untuk perlengkapan: `category: 'equipment'`, `slot` harus ada di `BF.EQUIPMENT_SLOTS`, dan `modifiers` berisi angka (mis. `{ atk: 4 }`). Slot baru = tambah definisi di `BF.EQUIPMENT_SLOTS`; normalizer dan UI akan mengikuti.
- Ikon harus berupa `<symbol id="...">` yang ada di `index.html`.
- Tes: `tests/unit/core.test.mjs` (inventaris) atau test baru; cek validasi dan perilaku di menu/tempur.

## 2. Menambah musuh

Di `js/data/enemies.js`, tambahkan definisi di `BF.ENEMIES`:

```js
kelek: {
  name: 'Kelelawar Kabut', tag: 'PENGHUNI GUA', lvl: 3, sprite: 'kelek', bg: 'forest',
  maxHp: 42, atk: 11, def: 3, xp: 26, gold: 12, battleScale: 4.2,
  intro: 'Kelelawar Kabut menukik dari celah batu!',
  special: { name: 'Pekik', every: 3, power: 1.1, line: 'Kelelawar Kabut memekik nyaring!' },
  loot: [{ id: 'potion', chance: 0.25 }]
}
```

- `sprite` harus memiliki registry gambar (`BF.Render.registerEnemy`/`BF.Art.ENEMY_METRICS`). Lihat bagian 6.
- `bg` harus ada di `BF.BATTLE_BG`; `battleScale` menggantikan peta skala lama di `game.js`.
- `loot`: `{ id, chance }`, `chance` 0..1; label hasil memakai nama item.
- `onDefeat`: efek `BF.Effects` (mis. `defeat.mark`, `quest.set`, `key.add`). Jangan menambah cabang `if (def.sprite === ...)` di `game.js`.
- `victory` opsional: `{ title, eyebrow, subtitle, continueLabel, ending }` untuk kartu hasil. `afterContinue` opsional: efek toast/sfx setelah keluar dari hasil.
- Daftarkan musuh ke `map.encounters` dan/atau `map.bossTrigger` di `js/data/world.js`. `bossTrigger.when` adalah kondisi kapan trigger aktif.
- Tes: unit tempur (`tests/unit/battle.test.mjs`) dan validasi konten.

## 3. Menambah atau mengubah cerita, quest, dan dialog

### Tahap quest

Di `js/data/story.js`:

- `BF.QUESTS[id].stages[]`: tambah objek `{ id, title, summary, place, tip }`.
- `BF.QUESTS[id].steps[]`: tambah `{ text, done }`; `done` adalah kondisi `BF.Rules`. `text` boleh fungsi `(state) => string` untuk teks dinamis.
- Tahap aktif disimpan otomatis di `state.quests[id]`; normalizer memakai panjang `stages`.
- Kemajuan diatur efek `{ type: 'quest.set', quest: id, stage: n }`; penutupan cerita memakai `{ type: 'quest.complete' }`.
- HUD, jurnal, badge, dan panduan membaca `BF.Story.questView()`; jangan menulis ulang teks langkah di `game.js`.

Untuk quest baru `misal: { stages: [...], steps: [...] }`:

1. Tambahkan ke `BF.QUESTS`.
2. Tambahkan efek `quest.set` pada dialog/objek/musuh yang memajukannya.
3. Tambahkan `BF.GUIDANCE` bila quest memerlukan penanda/panduan.
4. Tambahkan nilai awal di `BF.PROGRESS.quests` bila perlu tahap awal bukan 0.
5. Tambahkan unit test `questView`/guidance dan (bila perlu) fixture save.

### Dialog NPC

`BF.DIALOGUES[npcId]` adalah array entri `{ id?, when?, lines, effects? }`. Entri pertama yang `when`-nya cocok dipakai; sediakan fallback di akhir atau pastikan kondisi mencakup semua state sah.

```js
arsa: [
  { when: { 'quests.main': 0 }, lines: [D('arsa', 'Halo, Nara.')], effects: [
    { type: 'quest.set', quest: 'main', stage: 1 },
    { type: 'toast', text: 'Tugas baru!', tone: 'good' }
  ] },
  { lines: [D('arsa', 'Tetap semangat.')] }
]
```

- `who`: `'narrator'`, `'nara'`, ID NPC di `BF.NPCS`, atau ID musuh di `BF.ENEMIES`.
- Dialog lanjutan: efek `{ type: 'dialogue', id: 'kunci.dialog' }`, dengan `BF.DIALOGUES['kunci.dialog']` berisi array entri.
- Cabang baru cukup menambah entri + kondisi; tidak perlu fungsi `talkX()` baru.
- Efek setelah dialog berjalan lewat `BF.Effects`; HUD/autosave diurus controller setelahnya.

### Interaksi objek

Tambahkan definisi di `BF.INTERACTIONS` dengan key = `obj.interaction || obj.id || obj.type`:

```js
villageSign: {
  prompt: 'Baca papan nama',
  dialogue: [{ lines: [D('narrator', 'Teks papan.')] }]
},
spring: {
  prompt: 'Beristirahat di Mata Air',
  action: 'rest',
  range: 70,
  effects: [{ type: 'restore', hp: 'full', mp: 'full' }, { type: 'toast', text: 'Pulih.', tone: 'good' }]
}
```

- Prompt boleh string, fungsi, atau array `{ when?, text }`.
- `visibleWhen` menyembunyikan interaksi (mis. bunga yang sudah dipetik); objek juga bisa punya logika render sendiri.
- `action: 'rest'` memakai fade di controller; `action` lain memerlukan dukungan controller jika ingin perilaku khusus.
- Kunci yang tidak dipakai objek mana pun atau objek interaktif tanpa definisi akan dilaporkan validator.

### Panduan NPC dan target

`BF.GUIDANCE.npcMarks`: `{ when, npc, mark: 'quest'|'talk' }`. `BF.GUIDANCE.guides`: `{ when, target }` dengan target:

- `{ type: 'npc', id, offsetY }`
- `{ type: 'point', map, x, y }` (piksel)
- `{ type: 'object', map, id, offsetY }`

Urutan array = prioritas; panduan pertama yang cocok dipakai. Target NPC otomatis menghapus penanda NPC tersebut dari peta.

## 4. Menambah peta atau area

Di `js/data/world.js`:

1. Tambahkan builder peta (`buildX`) dan daftarkan di `BF.buildMaps()`. Setiap peta butuh `id, name, theme, music, w, h, grid, objects, exits, ...`.
2. Tambahkan exit dari/ke peta lain; `spawn` dalam satuan tile. Pastikan koordinat spawn tidak menabrak solid.
3. Objek yang bisa ditabrak beri `solid: { x, y, w, h }` relatif terhadap tile anchor (contoh crate/barrel).
4. Barrier: isi `barriers: [{ x, y, w, h, kind, openWhen }]`, dan pastikan tile `'x'` ada di area itu. `openWhen` adalah kondisi `BF.Rules`.
5. Boss/trigger: `bossTrigger: { type, x, y, w, h, when }`.
6. Encounter: `encounters: [[enemyId, bobot], ...]`, `encounterRate`.
7. Tema render (`village`/`forest`/`temple`, atau tambah di `js/scenes.js` + `BF.THEMES`), objek visual, musik di `js/audio.js`.
8. Dialog/objek/panduan di `js/data/story.js`; validator akan memeriksa referensi.

Jangan lupa menambah test peta/barrier/exit dan memperbarui screenshot bila dokumentasi berubah.

## 5. Menambah efek cerita atau kondisi baru

- Kondisi baru: perluas `BF.Rules` (`js/core/rules.js`) dan dokumentasikan operator/path. Path sebaiknya mengikuti state yang ada (`quests.*`, `flags.*`, `defeated.*`, `player.*`, `inventory.*`).
- Efek state baru: tambahkan handler di `BF.Effects.handlers` dengan validasi field di `js/core/validate.js`.
- Jika efek membutuhkan presentasi (toast/sfx/dialog), kembalikan event, jangan memanggil DOM/audio dari handler.
- Tambah unit test di `tests/unit/`; jalankan validasi konten.

## 6. Menambah tile, objek visual, atau monster baru

Render memakai registry di `js/render.js`:

```js
BF.Render.registerTile('?', function (ctx, map, x, y, th) { /* gambar tile */ });
BF.Render.registerObject('sign', { draw: fn, effect: fn, active: fn });
BF.Render.registerEffect('world.rain', function (ctx, env) { /* efek tiap frame */ });
BF.Render.registerEnemy('kelek', function (ctx, time, opts) { /* gambar sprite */ });
```

- `draw` objek dipakai untuk membakar objek statis ke cache peta; `effect` untuk animasi tiap frame; `active` opsional untuk menyembunyikan efek.
- Registrasi otomatis membatalkan cache peta (`BF.Scenes.clearCache()`).
- Monster baru membutuhkan fungsi gambar di `js/art.js` (daftar `ENEMY_DRAW`/`BF.Render.registerEnemy`) **dan** metrik di `BF.Art.ENEMY_METRICS` (`w`, `h`, `scale`). Data musuh memakai `sprite` yang sama.
- Tipe tile/objek/efek/sprite yang tidak dikenal akan `console.warn` sekali dan memakai fallback; periksa log browser saat menambah konten.
- Untuk HD: naikkan `BF.Config.RENDER_SCALE`/`TITLE_SCALE`/`PORTRAIT_SCALE` di `js/config.js` hanya setelah mengukur performa; skala 2 membutuhkan redraw/detail agar terlihat lebih HD. Lihat `docs/QUALITY.md`.

## 7. Menambah aksi atau mekanik tempur

1. Tambahkan definisi aksi di `BF.BATTLE_ACTIONS` (`js/data/enemies.js`) dengan `id`, `label`, `hint`, `icon`, `className`, `key`/`numpad`; cost skill di `BF.SKILL_COST`; angka di `BF.FORMULA`.
2. Tambahkan logika di `BF.Battle.canAct()` dan `playerAction()` (`js/systems/battle.js`), kembalikan `{ log, sfx, popups, next }`.
3. Tombol dan hotkey di `game.js` dibuat dari data; tidak perlu menambah handler klik per aksi. Aksi dengan alur UI khusus (target, submenu) membutuhkan perubahan presentasi.
4. Jika mekanik berupa status buff/debuff, simpan di objek battle dan terapkan di `enemyAttack`/`playerAction`; jangan membaca DOM.
5. Tambahkan unit test deterministik dengan RNG palsu dan cek validasi.

## 8. Mengubah schema save

1. Naikkan `SAVE_VERSION` di `js/config.js`.
2. Tambahkan `vNToVN1` di `js/core/state.js` dan daftarkan di `MIGRATIONS`.
3. Perbarui `normalize()`/normalizer bagian agar field baru tervalidasi; jangan menghapus field lama tanpa migrasi.
4. Tambah test migrasi (save lama → state baru) dan test normalisasi nilai rusak.
5. Perbarui catatan versi di `docs/ARCHITECTURE.md` dan `docs/QUALITY.md`; jangan mengganti kunci `bintangFajar_save_v1` tanpa rencana kompatibilitas.

## 9. UI dan controller

- ID elemen dan kelas `.hidden` adalah kontrak E2E; pertahankan atau perbarui test bila mengubah markup.
- Render layar baru di `game.js` dengan menerima data dari modul aturan; jangan menduplikasi perhitungan di template.
- Tambahkan `data-*` handler yang jelas dan event delegation; hindari listener per baris yang dirender ulang tanpa perlu.
- Untuk mengurangi biaya, jangan menulis HUD/DOM di loop frame; panggil `updateHUD()` setelah perubahan state.

## Definition of Done

- [ ] Data/aturan berada di modul yang benar; tidak ada ID hardcode baru di `game.js` kecuali kontrak presentasi.
- [ ] `BF.Validation.validate()` kosong dan boot tidak menghasilkan warning baru.
- [ ] Unit test untuk aturan baru (jika ada logika) dan E2E untuk alur pemain yang berubah.
- [ ] `node tests/run-all.mjs` lulus (atau laporkan suite yang belum dijalankan beserta alasannya).
- [ ] Tidak ada dependency/build baru; `file://` tetap berfungsi.
- [ ] Bila schema/format berubah, migrasi + fixture test tersedia.
- [ ] Dokumen (ARCHITECTURE/EXTENDING/QUALITY/AGENTS/README) diperbarui bila perilaku atau kontrak berubah.
