/* =========================================================
   BINTANG FAJAR — peta, NPC, dan geometri dunia
   Label prompt/interaksi tinggal di data/story.js.
   ========================================================= */
(function () {
  'use strict';

  var BF = (window.BF = window.BF || {});
  var TILE = BF.Config.TILE;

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
      { type: 'sign', x: 10.35, y: 12.72, id: 'villageSign' },
      { type: 'crate', x: 24.0, y: 5.35, solid: { x: -10, y: -18, w: 20, h: 19 } },
      { type: 'crate', x: 24.75, y: 5.7, solid: { x: -10, y: -18, w: 20, h: 19 } },
      { type: 'barrel', x: 24.95, y: 6.35, solid: { x: -10, y: -18, w: 20, h: 19 } }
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
      { type: 'sign', x: 2.45, y: 9.58, id: 'forestSign' },
      { type: 'spring', x: 16.5, y: 17.72, id: 'spring' },
      { type: 'moonflower', x: 5.5, y: 17.32, id: 'moonflower' },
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
      bossTrigger: {
        type: 'serigala', x: 19.0 * TILE, y: 8.6 * TILE, w: 5.75 * TILE, h: 4.2 * TILE, map: 'forest',
        when: { 'quests.main': 1 }
      },
      barriers: [{ x: 25, y: 9, w: 1, h: 4, kind: 'roots', openWhen: { 'quests.main': { gte: 2 } } }]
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
    objects.push({ type: 'brazier', x: 6.5, y: 9.64, id: 'brazier1' });
    objects.push({ type: 'brazier', x: 19.5, y: 9.64, id: 'brazier2' });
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
      bossTrigger: {
        type: 'raja', x: 10.0 * TILE, y: 1.9 * TILE, w: 6.0 * TILE, h: 3.95 * TILE, map: 'temple',
        when: { 'quests.main': 3 }
      },
      barriers: [{ x: 11, y: 6, w: 4, h: 1, kind: 'mist', openWhen: { 'flags.brazier1': true, 'flags.brazier2': true } }]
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

  /**
   * Apakah barrier peta terbuka?
   * - Tanpa tx/ty: true hanya bila semua barrier peta terbuka (kompatibel lama).
   * - Dengan tx/ty: barrier yang menutup tile itu harus terbuka; area lain bebas.
   */
  BF.isBarrierOpen = function (mapId, state, tx, ty) {
    var maps = BF.maps || (BF.World && BF.World.prepare());
    var map = maps && maps[mapId];
    if (!map || !map.barriers || !map.barriers.length) return true;
    function isOpen(barrier) { return !barrier.openWhen || BF.Rules.test(barrier.openWhen, state); }
    if (tx === undefined || ty === undefined) return map.barriers.every(isOpen);
    var covering = map.barriers.filter(function (b) {
      return tx >= b.x && tx < b.x + b.w && ty >= b.y && ty < b.y + b.h;
    });
    return covering.every(isOpen);
  };

  // Pasang cache solid tambahan dan bangun peta sekali saja.
  BF.World = {
    prepare: function (force) {
      if (BF.maps && !force) return BF.maps;
      var maps = BF.buildMaps();
      Object.keys(maps).forEach(function (id) {
        var m = maps[id];
        m._solidExtra = new Set(m.extraSolid || []);
      });
      BF.maps = maps;
      return maps;
    },
    get: function (id) {
      return BF.World.prepare()[id] || null;
    }
  };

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
      name: 'Ratna', role: 'Pemilik Toko Kelontong', map: 'village', shop: 'ratna',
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

  BF.World.TILE = TILE;
})();
