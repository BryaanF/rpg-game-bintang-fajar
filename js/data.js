/* =========================================================
   BINTANG FAJAR — data dunia, tokoh, item, dan monster
   ========================================================= */
(function () {
  'use strict';

  var BF = (window.BF = window.BF || {});

  var TILE = 32;
  var VIEW_W = 640;
  var VIEW_H = 360;
  var SAVE_KEY = 'bintangFajar_save_v1';
  var MUTE_KEY = 'bintangFajar_muted';

  BF.TILE = TILE;
  BF.VIEW_W = VIEW_W;
  BF.VIEW_H = VIEW_H;
  BF.SAVE_KEY = SAVE_KEY;
  BF.MUTE_KEY = MUTE_KEY;

  /* ---------- Utilitas peta ---------- */
  function makeGrid(w, h, fill) {
    var g = [];
    for (var y = 0; y < h; y++) {
      var row = [];
      for (var x = 0; x < w; x++) row.push(fill);
      g.push(row);
    }
    return g;
  }
  function border(grid, w, h, ch) {
    for (var x = 0; x < w; x++) { grid[0][x] = ch; grid[h - 1][x] = ch; }
    for (var y = 0; y < h; y++) { grid[y][0] = ch; grid[y][w - 1] = ch; }
  }
  function rect(grid, x, y, w, h, ch) {
    for (var j = y; j < y + h; j++) {
      for (var i = x; i < x + w; i++) {
        if (grid[j] && grid[j][i] !== undefined) grid[j][i] = ch;
      }
    }
  }
  function put(grid, x, y, ch) {
    if (grid[y] && grid[y][x] !== undefined) grid[y][x] = ch;
  }
  function putGrass(grid, x, y, ch) {
    if (grid[y] && grid[y][x] === ',') grid[y][x] = ch;
  }
  function rowString(grid) {
    return grid.map(function (r) { return r.join(''); });
  }

  /* =========================================================
     DESA LEMBAH FAJAR (30 x 20)
     ========================================================= */
  function buildVillage() {
    var w = 30, h = 20;
    var g = makeGrid(w, h, ',');
    border(g, w, h, 'T');

    // Gerbang timur menuju Hutan Kunang
    put(g, 29, 10, 'p'); put(g, 29, 11, 'p');

    // Jalan utama dan jalan penghubung
    rect(g, 1, 10, 28, 2, 'p');
    rect(g, 5, 5, 2, 5, 'p');
    rect(g, 21, 5, 2, 5, 'p');
    rect(g, 14, 4, 2, 6, 'p');
    rect(g, 11, 8, 9, 5, 's'); // alun-alun

    // Pepohonan di dalam desa
    [
      [2, 2], [2, 3], [3, 2], [8, 2], [9, 2], [9, 3], [10, 3], [10, 5],
      [17, 2], [18, 2], [18, 3], [24, 2], [25, 2], [25, 3], [26, 4], [27, 3], [27, 4],
      [24, 5], [25, 5], [26, 6], [27, 6], [17, 5], [19, 5], [10, 7], [2, 7], [3, 7], [8, 7],
      [2, 14], [2, 16], [3, 14], [3, 18], [4, 17], [7, 16], [8, 17], [9, 16], [10, 17],
      [12, 15], [13, 15], [13, 16], [16, 16], [17, 15], [18, 16], [22, 14], [23, 15],
      [24, 16], [24, 17], [26, 14], [27, 15], [27, 17], [25, 13], [21, 17], [20, 15],
      [6, 13], [5, 15], [11, 17], [14, 18], [16, 19 - 1], [19, 13]
    ].forEach(function (p) { put(g, p[0], p[1], 'T'); });

    // Rumpun bunga
    [
      [3, 6], [8, 6], [10, 4], [11, 5], [18, 6], [19, 6], [24, 6], [26, 5],
      [3, 9], [7, 9], [23, 9], [26, 9], [2, 13], [4, 13], [7, 14], [9, 14],
      [11, 14], [16, 14], [18, 13], [21, 13], [25, 12], [26, 13], [27, 16],
      [23, 18], [15, 18], [12, 18], [5, 14], [10, 14], [17, 18], [19, 18],
      [14, 15], [21, 16], [25, 18], [4, 15], [7, 18], [22, 18], [8, 13], [19, 15]
    ].forEach(function (p) { putGrass(g, p[0], p[1], '*'); });

    var houses = [
      { id: 'home', x: 4, y: 3, w: 4, h: 2, door: 5, style: 'home', name: 'Rumah Nara' },
      { id: 'shop', x: 20, y: 3, w: 4, h: 2, door: 21, style: 'shop', name: 'Toko Ratna' },
      { id: 'hall', x: 12, y: 2, w: 5, h: 2, door: 14, style: 'hall', name: 'Balai Warga' }
    ];

    // Pastikan pepohonan tidak menimpa jalan, bangunan, atau alun-alun.
    houses.forEach(function (hs) {
      for (var yy = hs.y; yy < hs.y + hs.h; yy++) {
        for (var xx = hs.x; xx < hs.x + hs.w; xx++) {
          if (g[yy][xx] === 'T' || g[yy][xx] === '*') g[yy][xx] = ',';
        }
      }
    });

    var objects = [
      { type: 'house', x: 4, y: 3, w: 4, h: 2, door: 5, style: 'home', name: 'Rumah Nara' },
      { type: 'house', x: 20, y: 3, w: 4, h: 2, door: 21, style: 'shop', name: 'Toko Ratna' },
      { type: 'house', x: 12, y: 2, w: 5, h: 2, door: 14, style: 'hall', name: 'Balai Warga' },
      { type: 'well', x: 14, y: 10, w: 2, h: 2 },
      { type: 'lamp', x: 9.35, y: 9.68, glow: '#ffd27a' },
      { type: 'lamp', x: 19.65, y: 9.68, glow: '#ffd27a' },
      { type: 'lamp', x: 7.25, y: 6.4, glow: '#ffd27a' },
      { type: 'sign', x: 10.35, y: 12.72, id: 'villageSign', label: 'Baca papan nama desa' },
      { type: 'crate', x: 24.0, y: 5.35 },
      { type: 'crate', x: 24.75, y: 5.7 },
      { type: 'barrel', x: 24.95, y: 6.35 }
    ];

    return {
      id: 'village', name: 'Desa Lembah Fajar', shortName: 'Desa Lembah Fajar', theme: 'village',
      music: 'village', ambient: 'pollen', fog: 0.02,
      w: w, h: h, grid: g, houses: houses, objects: objects,
      extraSolid: ['14,10', '15,10', '14,11', '15,11'],
      exits: [
        { x: 28.85 * TILE, y: 9.9 * TILE, w: 1.2 * TILE, h: 2.2 * TILE, to: 'forest', spawn: { tx: 1.62, ty: 10.68, dir: 3 } }
      ],
      encounters: null, encounterRate: 0,
      bossTrigger: null, barriers: []
    };
  }

  /* =========================================================
     HUTAN KUNANG (34 x 22)
     ========================================================= */
  function buildForest() {
    var w = 34, h = 22;
    var g = makeGrid(w, h, ',');
    border(g, w, h, 'T');

    // Mulut hutan di barat dan timur
    put(g, 0, 10, 'p'); put(g, 0, 11, 'p');
    put(g, 33, 10, 'p'); put(g, 33, 11, 'p');

    // Jalan berliku
    rect(g, 1, 10, 8, 2, 'p');     // barat: x1..8, y10..11
    rect(g, 7, 8, 2, 3, 'p');      // naik ke utara
    rect(g, 7, 8, 7, 2, 'p');      // x7..13, y8..9
    rect(g, 12, 8, 2, 7, 'p');     // turun ke selatan
    rect(g, 12, 13, 8, 2, 'p');    // x12..19, y13..14
    rect(g, 18, 10, 2, 5, 'p');    // naik lagi
    rect(g, 18, 10, 7, 2, 'p');    // lapangan: x18..24, y10..11
    rect(g, 26, 10, 2, 2, 'p');    // menuju jembatan
    rect(g, 30, 10, 3, 2, 'p');    // tepi timur
    rect(g, 18, 15, 2, 4, 'p');    // jalan setapak ke mata air

    // Sungai dan jembatan
    for (var sy = 1; sy <= 20; sy++) {
      put(g, 28, sy, 'w'); put(g, 29, sy, 'w');
    }
    put(g, 28, 10, 'b'); put(g, 29, 10, 'b');
    put(g, 28, 11, 'b'); put(g, 29, 11, 'b');

    // Dinding pepohonan yang memisahkan lapangan dari jembatan
    for (var ty = 1; ty <= 8; ty++) put(g, 25, ty, 'T');
    for (var ty2 = 13; ty2 <= 20; ty2++) put(g, 25, ty2, 'T');
    put(g, 25, 9, 'x'); put(g, 25, 10, 'x'); put(g, 25, 11, 'x'); put(g, 25, 12, 'x');

    // Kolam mata air
    rect(g, 15, 17, 3, 2, 'w');

    // Pepohonan hutan
    [
      // barat laut
      [2, 5], [3, 6], [4, 4], [5, 7], [2, 8], [5, 3], [6, 2], [8, 3], [9, 5], [10, 4],
      // utara tengah
      [12, 3], [13, 4], [15, 4], [17, 3], [19, 2], [20, 3], [22, 2], [23, 4], [24, 5],
      [22, 6], [20, 5], [19, 6], [16, 6], [15, 7], [11, 2],
      // barat daya (sekitar Bunga Kunang)
      [2, 15], [3, 15], [2, 17], [3, 18], [7, 16], [8, 17], [9, 17], [10, 16], [11, 15],
      [7, 19], [8, 20], [9, 20], [11, 19], [13, 19], [12, 16], [13, 16], [10, 19],
      // dekat mata air
      [15, 15], [16, 15], [21, 16], [22, 17], [23, 18], [20, 16], [21, 19], [23, 15],
      [24, 16], [22, 19], [16, 20], [14, 20], [21, 14],
      // tepi timur sungai
      [31, 2], [32, 4], [30, 5], [32, 6], [31, 7], [30, 8], [32, 8], [31, 14], [32, 16],
      [30, 16], [31, 18], [32, 19], [30, 19], [31, 12], [32, 13], [30, 14],
      // tengah selatan
      [5, 14], [8, 15], [6, 18], [4, 19]
    ].forEach(function (p) { put(g, p[0], p[1], 'T'); });

    // Bunga-bunga liar (hanya di rumput)
    [
      [3, 9], [6, 9], [5, 5], [10, 6], [14, 5], [18, 5], [21, 4], [23, 6], [14, 3],
      [19, 9], [24, 9], [19, 12], [24, 12], [21, 9], [22, 12], [20, 9], [23, 9],
      [4, 16], [6, 16], [8, 19], [11, 16], [12, 18], [9, 19], [3, 17], [5, 19],
      [14, 16], [15, 16], [17, 16], [20, 18], [23, 17], [22, 16], [24, 18], [26, 15],
      [30, 14], [31, 15], [32, 12], [30, 12], [31, 6], [32, 9], [30, 9], [4, 12], [10, 8]
    ].forEach(function (p) { putGrass(g, p[0], p[1], '*'); });

    var objects = [
      { type: 'sign', x: 2.45, y: 9.58, id: 'forestSign', label: 'Baca papan hutan' },
      { type: 'spring', x: 16.5, y: 17.72, id: 'spring', label: 'Beristirahat di Mata Air Kunang' },
      { type: 'moonflower', x: 5.5, y: 17.32, id: 'moonflower', label: 'Ambil Bunga Kunang' },
      { type: 'fireflies', x: 20.9, y: 10.6 },
      { type: 'stump', x: 22.7, y: 9.6 }
    ];

    return {
      id: 'forest', name: 'Hutan Kunang', shortName: 'Hutan Kunang', theme: 'forest',
      music: 'forest', ambient: 'fireflies', fog: 0.05,
      w: w, h: h, grid: g, houses: [], objects: objects,
      extraSolid: [],
      exits: [
        { x: -12, y: 9.9 * TILE, w: 1.58 * TILE + 12, h: 2.2 * TILE, to: 'village', spawn: { tx: 26.0, ty: 10.2, dir: 3 } },
        { x: 32.72 * TILE, y: 9.9 * TILE, w: 1.4 * TILE, h: 2.2 * TILE, to: 'temple', spawn: { tx: 2.0, ty: 11.5, dir: 3 } }
      ],
      encounters: [['semak', 0.65], ['kunang', 0.35]], encounterRate: 0.105,
      bossTrigger: { type: 'serigala', x: 19.0 * TILE, y: 8.6 * TILE, w: 5.75 * TILE, h: 4.2 * TILE, map: 'forest' },
      barriers: [{ x: 25, y: 9, w: 1, h: 4, kind: 'roots' }]
    };
  }

  /* =========================================================
     KUIL EMBUN (26 x 20)
     ========================================================= */
  function buildTemple() {
    var w = 26, h = 20;
    var g = makeGrid(w, h, 's');
    border(g, w, h, '#');

    // Pintu masuk barat
    put(g, 0, 11, 's'); put(g, 0, 12, 's');

    // Dinding pemisah ruang terdalam (baris 6), dengan gerbang kabut di tengah
    rect(g, 1, 6, 10, 1, '#');
    rect(g, 11, 6, 4, 1, 'x');
    rect(g, 15, 6, 10, 1, '#');

    // Karpet tengah dan karpet menuju dua percikan
    rect(g, 12, 7, 2, 12, 'c');
    rect(g, 6, 10, 6, 1, 'c');
    rect(g, 14, 10, 6, 1, 'c');
    rect(g, 12, 2, 2, 4, 'c');

    var pillars = [
      [5, 13], [8, 13], [5, 16], [8, 16],
      [17, 13], [20, 13], [17, 16], [20, 16]
    ];
    var objects = [];
    pillars.forEach(function (p) {
      objects.push({ type: 'pillar', x: p[0] + 0.5, y: p[1] + 0.76 });
    });
    objects.push({ type: 'brazier', x: 6.5, y: 9.64, id: 'brazier1', label: 'Nyalakan Percikan Fajar (kiri)' });
    objects.push({ type: 'brazier', x: 19.5, y: 9.64, id: 'brazier2', label: 'Nyalakan Percikan Fajar (kanan)' });
    objects.push({ type: 'throne', x: 13.0, y: 1.92 });
    objects.push({ type: 'statue', x: 9.55, y: 2.12 });
    objects.push({ type: 'statue', x: 16.45, y: 2.12 });

    var extraSolid = [];
    pillars.forEach(function (p) { extraSolid.push(p[0] + ',' + p[1]); });
    extraSolid.push('6,9', '19,9');
    for (var tx = 11; tx <= 14; tx++) extraSolid.push(tx + ',1');

    return {
      id: 'temple', name: 'Kuil Embun', shortName: 'Kuil Embun', theme: 'temple',
      music: 'temple', ambient: 'motes', fog: 0.07,
      w: w, h: h, grid: g, houses: [], objects: objects,
      extraSolid: extraSolid,
      exits: [
        { x: -12, y: 10.9 * TILE, w: 0.76 * TILE + 12, h: 2.2 * TILE, to: 'forest', spawn: { tx: 31.0, ty: 10.62, dir: 2 } }
      ],
      encounters: [['penjaga', 0.68], ['kunang', 0.32]], encounterRate: 0.115,
      bossTrigger: { type: 'raja', x: 10.0 * TILE, y: 1.9 * TILE, w: 6.0 * TILE, h: 3.95 * TILE, map: 'temple' },
      barriers: [{ x: 11, y: 6, w: 4, h: 1, kind: 'mist' }]
    };
  }

  BF.buildMaps = function () {
    var maps = { village: buildVillage(), forest: buildForest(), temple: buildTemple() };
    // Validasi ringan agar peta selalu konsisten
    Object.keys(maps).forEach(function (id) {
      var m = maps[id];
      if (m.grid.length !== m.h) console.warn('[Bintang Fajar] Tinggi peta tidak cocok:', id);
      m.grid.forEach(function (row, idx) {
        if (row.length !== m.w) console.warn('[Bintang Fajar] Lebar baris tidak cocok:', id, idx, row.length);
      });
    });
    return maps;
  };

  BF.isBarrierOpen = function (mapId, state) {
    if (mapId === 'forest') return state.mainQuest >= 2;
    if (mapId === 'temple') return state.litPillars >= 2;
    return true;
  };

  /* =========================================================
     CERITA
     ========================================================= */
  BF.INTRO_SLIDES = [
    {
      kicker: 'LEMBAH FAJAR', title: 'Bintang yang Menjaga Malam', emblem: '#i-star',
      text: 'Di ujung timur Lembah Fajar, sebuah bintang menjaga cahaya desa. Setiap malam ia berbinar di atas Kuil Embun, mengiringi lentera warga pulang dan menuntun langkah mereka yang lelah.'
    },
    {
      kicker: 'MALAM YANG RETAK', title: 'Kabut Kelabu Turun', emblem: '#i-wind',
      text: 'Namun malam ini, kabut kelabu merayap turun dari kuil. Bintang Fajar meredup, dan perlahan kabut mulai menelan kebun, jalan setapak, serta tawa anak-anak di desa.'
    },
    {
      kicker: 'PANGGILAN CAHAYA', title: 'Lentera Kecil Itu Bernama Harapan', emblem: '#i-heart',
      text: 'Nara, penjaga lentera muda, dipanggil Penatua Arsa. Berbekal lentera warisan ibunya, ia melangkah ke Hutan Kunang untuk menemukan sumber kabut—dan menyalakan kembali Bintang Fajar.'
    }
  ];

  BF.MAIN_QUEST = [
    { title: 'Panggilan di Alun-Alun', short: 'Temui Penatua Arsa di alun-alun desa.', place: 'Desa Lembah Fajar' },
    { title: 'Rimba yang Bisu', short: 'Telusuri Hutan Kunang dan kalahkan Serigala Bayang.', place: 'Hutan Kunang' },
    { title: 'Dua Percikan Fajar', short: 'Masuk ke Kuil Embun dan nyalakan dua Percikan Fajar.', place: 'Kuil Embun' },
    { title: 'Singgasana Bayang', short: 'Hadapi Raja Bayang di ruang terdalam kuil.', place: 'Kuil Embun — Ruang Terdalam' },
    { title: 'Cahaya Kembali', short: 'Bintang Fajar telah bersinar kembali. Lembah Fajar aman!', place: 'Lembah Fajar' }
  ];
  BF.QUEST_TIPS = [
    'Penatua Arsa berdiri di dekat sumur alun-alun. Sapa dia untuk memulai petualangan.',
    'Mata Air Kunang di selatan hutan dapat memulihkan HP dan MP. Istirahatlah sebelum melangkah ke lapangan di depan jembatan.',
    'Dua Percikan Fajar berada di kiri dan kanan ruang utama kuil. Sentuh setiap brazier untuk menyalakannya.',
    'Raja Bayang akan berubah semakin ganas saat HP-nya tersisa setengah. Simpan MP untuk Doa Perlindungan dan Ramuan Besar!',
    'Lembah Fajar sudah aman. Masih ada tugas kecil Laras dan monster yang bisa ditantang untuk melatih Nara.'
  ];

  BF.SIDE_QUEST = [
    { title: 'Belum dimulai', short: 'Temui Laras di dekat sumur alun-alun bila ingin membantu.', place: 'Desa Lembah Fajar' },
    { title: 'Mencari Bunga Kunang', short: 'Cari Bunga Kunang di bagian selatan Hutan Kunang.', place: 'Hutan Kunang — barat daya' },
    { title: 'Kembalikan kepada Laras', short: 'Kembalikan Bunga Kunang kepada Laras di desa.', place: 'Desa Lembah Fajar' },
    { title: 'Selesai', short: 'Bunga Kunang sudah kembali ke jendela Laras.', place: 'Desa Lembah Fajar' }
  ];

  /* =========================================================
     ITEM & PERLENGKAPAN
     ========================================================= */
  BF.ITEMS = {
    potion: {
      name: 'Ramuan Fajar', kind: 'Konsumsi', icon: '#i-potion',
      desc: 'Racikan herbal hangat berkilau keemasan. Memulihkan 35 HP.', price: 12, heal: 35, usable: true, shop: true
    },
    tea: {
      name: 'Teh Hangat', kind: 'Konsumsi', icon: '#i-tea',
      desc: 'Seduhan daun kunang yang menenangkan. Memulihkan 14 MP.', price: 15, mp: 14, usable: true, shop: true
    },
    hipotion: {
      name: 'Ramuan Besar', kind: 'Konsumsi', icon: '#i-potion',
      desc: 'Ramuan pekat untuk luka berat. Memulihkan 75 HP.', price: 28, heal: 75, usable: true, shop: true
    },
    stick: {
      name: 'Tongkat Bintang', kind: 'Senjata', icon: '#i-stick',
      desc: 'Tongkat kayu berukir bintang. ATK +4 selama diperlengkapi.', price: 48, slot: 'weapon', atk: 4, equipment: true, shop: true
    },
    cloak: {
      name: 'Jubah Fajar', kind: 'Zirah', icon: '#i-armor',
      desc: 'Jubah tenun tebal berjahit emas. DEF +3 selama diperlengkapi.', price: 42, slot: 'armor', def: 3, equipment: true, shop: true
    }
  };
  BF.SHOP_ORDER = ['potion', 'tea', 'hipotion', 'stick', 'cloak'];
  BF.CONSUMABLE_ORDER = ['potion', 'tea', 'hipotion'];

  BF.KEY_ITEMS = {
    lamp: { name: 'Lentera Kunang', icon: '#i-key', desc: 'Lentera pemberian Penatua Arsa. Cahayanya hangat dan tidak mudah padam oleh kabut.' },
    embun: { name: 'Embun Fajar', icon: '#i-star', desc: 'Tetesan cahaya yang tertinggal saat Serigala Bayang melarut bersama kabutnya.' },
    moonflower: { name: 'Bunga Kunang', icon: '#i-flower', desc: 'Bunga kecil yang bersinar lembut di kegelapan hutan. Laras menunggu bunga ini.' }
  };

  /* =========================================================
     TOKOH
     ========================================================= */
  BF.NPCS = {
    arsa: {
      name: 'Penatua Arsa', role: 'Penatua Lembah Fajar', map: 'village',
      x: 12.18 * TILE, y: 9.08 * TILE, dir: 0,
      look: { skin: '#e8b88e', hair: '#ede8db', hairStyle: 'elder', shirt: '#4d6e85', accent: '#f0d18a', pants: '#334252', accessory: 'staff', beard: true }
    },
    laras: {
      name: 'Laras', role: 'Sahabat Nara', map: 'village',
      x: 17.38 * TILE, y: 11.78 * TILE, dir: 2,
      look: { skin: '#f0c39a', hair: '#4a2d29', hairStyle: 'buns', shirt: '#e36f5c', accent: '#ffd46e', pants: '#7b4a46', accessory: null, ribbon: '#ffd46e' }
    },
    ratna: {
      name: 'Ratna', role: 'Pemilik Toko Kelontong', map: 'village',
      x: 22.22 * TILE, y: 5.86 * TILE, dir: 0,
      look: { skin: '#c99068', hair: '#3b2625', hairStyle: 'bun', shirt: '#d48a34', accent: '#f7d997', pants: '#5c3b2c', accessory: 'basket', headscarf: '#c6563d' }
    },
    damar: {
      name: 'Damar', role: 'Penjaga Gapura', map: 'village',
      x: 27.15 * TILE, y: 10.88 * TILE, dir: 2,
      look: { skin: '#d9a47c', hair: '#2e2521', hairStyle: 'short', shirt: '#3b6b8f', accent: '#c7d6dd', pants: '#2e3947', accessory: 'spear', hat: '#9daab2', hatStyle: 'cap' }
    },
    wira: {
      name: 'Pak Wira', role: 'Petani Desa', map: 'village',
      x: 8.0 * TILE, y: 13.72 * TILE, dir: 3,
      look: { skin: '#c99872', hair: '#3f2c23', hairStyle: 'short', shirt: '#8b6a45', accent: '#6c8e52', pants: '#46573d', accessory: 'hoe', hat: '#d9b268', hatStyle: 'straw' }
    },
    jaya: {
      name: 'Pengelana Jaya', role: 'Pengembara Hutan', map: 'forest',
      x: 3.82 * TILE, y: 10.85 * TILE, dir: 3,
      look: { skin: '#d3a27c', hair: '#3c2c2a', hairStyle: 'short', shirt: '#3d7f70', accent: '#f1c064', pants: '#374748', accessory: 'staff', hat: '#2b5b52', hatStyle: 'hood' }
    }
  };

  /* =========================================================
     MONSTER
     ========================================================= */
  BF.ENEMIES = {
    semak: {
      name: 'Semak Cemberut', tag: 'PENGHUNI HUTAN', lvl: 1, sprite: 'semak', bg: 'forest',
      maxHp: 26, atk: 8, def: 2, xp: 16, gold: 7,
      intro: 'Semak Cemberut melompat dari balik akar!',
      special: { name: 'Duri Kesal', every: 4, power: 1.12, line: 'Semak Cemberut melempar duri kesal!' }
    },
    kunang: {
      name: 'Kunang Kelabu', tag: 'SERANGGA KABUT', lvl: 2, sprite: 'kunang', bg: 'forest',
      maxHp: 34, atk: 10, def: 3, xp: 22, gold: 10,
      intro: 'Kunang Kelabu menari di udara dengan cahaya pucat.',
      special: { name: 'Kilau Menyesatkan', every: 3, power: 0.9, mpDrain: 4, line: 'Kilau Kunang Kelabu membuat pandanganmu kabur!' }
    },
    serigala: {
      name: 'Serigala Bayang', tag: 'PENJAGA JEMBATAN', lvl: 4, sprite: 'serigala', bg: 'forest',
      maxHp: 98, atk: 14, def: 5, xp: 78, gold: 35, boss: true,
      intro: 'Auman panjang menggema. Serigala Bayang menatapmu tajam!',
      special: { name: 'Taring Bayang', every: 3, power: 1.35, line: 'Serigala Bayang menerjang dengan taring gelapnya!' },
      enrageAt: 0.34, enrageBonus: 2, enrageLine: 'Bulu Serigala Bayang berdiri. Ia semakin buas!'
    },
    penjaga: {
      name: 'Penjaga Embun', tag: 'PENUNGGU KUIL', lvl: 4, sprite: 'penjaga', bg: 'temple',
      maxHp: 64, atk: 15, def: 5, xp: 40, gold: 15,
      intro: 'Penjaga Embun bangkit dari genangan kabut.',
      special: { name: 'Selimut Embun', every: 3, power: 0.92, mpDrain: 5, line: 'Selimut Embun menyedot kehangatan napasmu!' }
    },
    raja: {
      name: 'Raja Bayang', tag: 'PENGUASA KABUT', lvl: 6, sprite: 'raja', bg: 'boss',
      maxHp: 210, atk: 19, def: 7, xp: 0, gold: 0, boss: true, finalBoss: true,
      intro: 'Kabut berputar membentuk mahkota. Raja Bayang menyeringai dari singgasana kelabu!',
      special: { name: 'Gelombang Kelabu', every: 3, power: 1.35, mpDrain: 3, line: 'Gelombang Kelabu menerjang dari ujung jubahnya!' },
      phase2At: 0.48, phase2Bonus: 3, phase2Line: 'Kabut di sekitar Raja Bayang membesar. Mahkotanya menyala kelam!'
    }
  };

  BF.ENCOUNTER_TEXT = {
    forest: ['Kabut menebal di antara pepohonan...', 'Daun-daun berbisik, lalu sesuatu bergerak!', 'Sebuah bayangan melintas di sudut matamu!'],
    temple: ['Lorong kuil terasa semakin dingin...', 'Suara langkah kecil bergema di batu...', 'Kabut di lantai mulai berputar!']
  };

  BF.BATTLE_BG = {
    forest: { top: '#0b3340', mid: '#1d6262', horizon: '#e2aa62', ground: '#255a45', ground2: '#1a4536', accent: '#ffd078' },
    temple: { top: '#081f2c', mid: '#1d4856', horizon: '#67aab3', ground: '#333f52', ground2: '#222b3f', accent: '#92e2e6' },
    boss: { top: '#100e24', mid: '#332252', horizon: '#de7e67', ground: '#26213d', ground2: '#17152a', accent: '#ffc76b' }
  };

  /* =========================================================
     NILAI AWAL
     ========================================================= */
  BF.INITIAL_STATE = function () {
    return {
      version: 1,
      player: {
        lvl: 1, xp: 0, hp: 64, maxHp: 64, mp: 26, maxMp: 26, atk: 12, def: 5,
        gold: 25
      },
      inventory: { potion: 3, tea: 1, hipotion: 0 },
      equipment: { weapon: null, armor: null },
      keyItems: [],
      mainQuest: 0,
      sideQuest: 0,
      litPillars: 0,
      completed: false,
      map: 'village',
      px: 5.5 * TILE, py: 5.98 * TILE, dir: 0,
      playTime: 0,
      stats: { battles: 0, wins: 0, coinsEarned: 0, steps: 0 },
      savedAt: null
    };
  };

  BF.XP_TABLE = [0, 30, 70, 120, 180, 250, 330, 420, 520, 640];
  BF.xpToNext = function (lvl) {
    return BF.XP_TABLE[Math.min(lvl, BF.XP_TABLE.length - 1)] || 0;
  };
  BF.SKILL_COST = { sinar: 7, doa: 7 };
  BF.FORMULA = {
    sinarPower: 1.55,
    sinarFlat: 2.0,
    prayerHeal: 2.0,
    guardMp: 6,
    guardReduce: 0.42,
    prayerReduce: 0.6,
    fleeChance: 0.7
  };

  BF.DIALOGUE_HELPERS = {
    speaker: function (key) {
      if (key === 'nara') return { name: 'Nara', role: 'Penjaga Lentera Muda' };
      if (key === 'narrator') return { name: 'Cerita', role: 'Lembah Fajar' };
      if (BF.NPCS[key]) return { name: BF.NPCS[key].name, role: BF.NPCS[key].role };
      if (BF.ENEMIES[key]) return { name: BF.ENEMIES[key].name, role: BF.ENEMIES[key].tag };
      return { name: 'Suara', role: '' };
    }
  };

  // Ekspor bantu untuk pengujian
  BF._debug = { rowString: rowString };
})();
