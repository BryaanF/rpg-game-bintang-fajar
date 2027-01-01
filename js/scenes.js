/* =========================================================
   BINTANG FAJAR — mesin gambar dunia & pertarungan
   Dunia dirender bertahap (cached) lalu ditempeli objek animasi.
   Koordinat logika tetap 640x360 (VIEW_W/VIEW_H) dan TILE 32.
   Backing store mengikuti BF.Config.RENDER_SCALE lewat BF.Render:
   semua gambar tetap ditulis dalam koordinat logika, transform
   canvas yang menskalakan ke piksel fisik (tanpa smoothing).
   Peta dibakar ke cache pada skala canvas tujuan; objek dinamis
   dan NPC disusun sekali per peta lalu digambar ulang tiap bingkai
   menurut kedalaman y tanpa membuat closure/array baru.
   Handler tile/objek/efek ada di registry BF.Render; lihat
   BF.Render.registerTile/registerObject/registerEffect dan blok
   "REGISTRASI HANDLER BAWAAN" di bagian bawah berkas. Tipe yang
   tidak dikenal tidak melempar error: dilewati/diganti dan
   console.warn dipanggil sekali.
   ========================================================= */
(function () {
  'use strict';

  var BF = (window.BF = window.BF || {});
  var U = BF.Art._util;
  var R = U.R, glow = U.glow, poly = U.poly, hash = U.hash, shade = U.shade;
  var CFG = BF.Config || {};
  var T = BF.TILE || CFG.TILE || 32;
  var VW = BF.VIEW_W || CFG.VIEW_W || 640;
  var VH = BF.VIEW_H || CFG.VIEW_H || 360;
  var TAU = Math.PI * 2;
  var MAX_SCALE = 4;

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* ---------- Registry handler & peringatan ---------- */
  var tileLocal = Object.create(null);
  var objectLocal = Object.create(null);
  var effectLocal = Object.create(null);
  var sceneWarned = Object.create(null);

  function renderer() { return BF.Render || null; }

  function warnOnce(key, message) {
    var r = renderer();
    if (r && r.warnOnce) { r.warnOnce('scenes:' + key, message); return; }
    if (sceneWarned[key]) return;
    sceneWarned[key] = true;
    if (typeof console !== 'undefined' && console.warn) console.warn('[Bintang Fajar] ' + message);
  }

  /* Definisi lokal selalu diisi; bila BF.Render ada, handler juga
     didaftarkan ke registry sehingga bisa ditimpa/diperluas dari luar. */
  function defineTile(ch, fn) {
    tileLocal[ch] = fn;
    var r = renderer();
    if (r && r.registerTile) r.registerTile(ch, fn);
  }
  function tileFn(ch) {
    var r = renderer();
    if (r && r.getTile) {
      var fn = r.getTile(ch);
      if (fn) return fn;
    }
    return tileLocal[ch] || null;
  }
  function defineObject(type, spec) {
    objectLocal[type] = spec;
    var r = renderer();
    if (r && r.registerObject) r.registerObject(type, spec);
  }
  function objectFn(type) {
    var r = renderer();
    if (r && r.getObject) {
      var spec = r.getObject(type);
      if (spec) return spec;
    }
    return objectLocal[type] || null;
  }
  function defineEffect(name, fn) {
    effectLocal[name] = fn;
    var r = renderer();
    if (r && r.registerEffect) r.registerEffect(name, fn);
  }
  function effectFn(name) {
    var r = renderer();
    if (r && r.getEffect) {
      var fn = r.getEffect(name);
      if (fn) return fn;
    }
    return effectLocal[name] || null;
  }

  function normalizeScale(value) {
    var n = (typeof value === 'number') ? value : parseFloat(value);
    if (!isFinite(n) || n < 1) return 1;
    return Math.min(MAX_SCALE, n);
  }
  function scaleKey(s) { return String(Math.round(s * 1000) / 1000); }

  var THEMES = {
    village: {
      grass: ['#4f8a58', '#56925f', '#4a8353', '#5a9862'], grassDark: '#3d7249', grassLight: '#79b774',
      path: ['#d3b382', '#c9a875', '#dabf91'], pathDark: '#b39262', pathLight: '#e8d2a8',
      plaza: ['#d8c7a4', '#cfbd98', '#c7b38d'], plazaAlt: '#c2ad86', plazaLine: '#ab976f',
      water: ['#2f8ba1', '#3c9db2', '#77c9d3'], waterDeep: '#1f6d86',
      trunk: '#7a5438', trunkDark: '#5b3c27', trunkLight: '#a1754e',
      leafDark: '#2c6446', leafMid: '#3d7f53', leafLight: '#559b60', leafHi: '#86bd78',
      flowers: ['#ffd66b', '#ff9c85', '#fff3d9', '#f6b0c8'],
      fog: 'rgba(255, 222, 160, 0.05)', ambient: 'pollen', showFireflies: true
    },
    forest: {
      grass: ['#2d6652', '#29604c', '#316d57', '#2b634e'], grassDark: '#1f4d40', grassLight: '#4a8a6a',
      path: ['#8d7a57', '#7f6d4d', '#97845f'], pathDark: '#6a5a40', pathLight: '#b09d75',
      plaza: ['#77785d', '#6c6f56', '#82836a'], plazaAlt: '#666a53', plazaLine: '#555a46',
      water: ['#25798c', '#2f8fa1', '#63bcc4'], waterDeep: '#1a5d73',
      trunk: '#4d4b3b', trunkDark: '#31312a', trunkLight: '#6e6a52',
      leafDark: '#123c35', leafMid: '#1d5044', leafLight: '#2c6956', leafHi: '#478c6d',
      flowers: ['#ffe08a', '#a6d8e8', '#ffb27a', '#e7f2d0'],
      fog: 'rgba(170, 225, 210, 0.06)', ambient: 'fireflies', showFireflies: true
    },
    temple: {
      grass: ['#384a63', '#3d506b', '#33455d', '#425672'], grassDark: '#2a3a52', grassLight: '#586e8d',
      path: ['#42566f', '#3c4f67', '#4a5f79'], pathDark: '#2c3d55', pathLight: '#607792',
      plaza: ['#3b4d66', '#40536d', '#37485f'], plazaAlt: '#334158', plazaLine: '#2a374c',
      water: ['#2f7d92', '#3a93a7', '#7ccbd4'], waterDeep: '#1e5e75',
      trunk: '#3b4256', trunkDark: '#242a3a', trunkLight: '#5a6480',
      leafDark: '#172c3c', leafMid: '#223e52', leafLight: '#32576d', leafHi: '#4a7a8d',
      flowers: ['#9fe6ea', '#c9b8ff', '#e8f6ff'],
      fog: 'rgba(150, 225, 235, 0.065)', ambient: 'motes', showFireflies: false
    }
  };
  BF.THEMES = THEMES;

  /* ---------- Bentuk piksel ---------- */
  function pixDisc(ctx, cx, cy, r, color, step) {
    step = step || 3;
    ctx.fillStyle = color;
    for (var y = -r; y <= r; y += step) {
      var w = Math.sqrt(Math.max(0, r * r - y * y));
      var hw = Math.round(w / 2) * 2;
      if (hw > 0) ctx.fillRect(Math.round(cx - hw), Math.round(cy + y), hw * 2, step);
    }
  }
  function ellipseShadow(ctx, cx, cy, rx, ry, alpha) {
    ctx.save();
    ctx.fillStyle = 'rgba(5, 18, 16,' + alpha + ')';
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  function starShape(ctx, cx, cy, R0, color, inner) {
    var pts = [], rot = -Math.PI / 2;
    for (var i = 0; i < 10; i++) {
      var rr = i % 2 === 0 ? R0 : R0 * (inner || 0.46);
      var a = rot + i * Math.PI / 5;
      pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
    }
    poly(ctx, color, pts);
  }
  BF.Scenes = BF.Scenes || {};
  var S = BF.Scenes;

  /* ---------- Cache peta & daftar aktor ----------
     cache       : 'mapId@skala' -> canvas peta yang sudah dibakar
     mapInfoCache: mapId -> { objek statis terurut, aktor dinamis, air, kunang }
     Keduanya dibuang oleh clearCache(); game.js memanggilnya saat
     peta dibangun ulang dan BF.Render saat handler baru didaftarkan. */
  var cache = {};
  var mapInfoCache = {};
  S.clearCache = function () { cache = {}; mapInfoCache = {}; };

  /* =========================================================
     TILE DASAR
     ========================================================= */
  function drawGrass(ctx, px, py, x, y, th, tile) {
    var h = hash(x * 3.17 + 11.3, y * 5.31 + 2.7);
    R(ctx, th.grass[Math.floor(h * th.grass.length)], px, py, T, T);
    // sapuan warna
    var h2 = hash(x * 1.7 + y * 2.3, y * 3.1 + 5);
    R(ctx, h2 > 0.5 ? th.grassLight : th.grassDark, px + Math.floor(hash(x, y + 3) * 24), py + Math.floor(hash(x + 7, y) * 24), 5, 2);
    // helaian rumput
    for (var k = 0; k < 5; k++) {
      var a = hash(x * 2 + k * 7.1, y * 3 + k * 1.9);
      if (a > 0.52) {
        var gx = px + Math.floor(hash(x + k * 3.3, y + 1.7) * 28);
        var gy = py + Math.floor(hash(x + 2.1, y + k * 4.4) * 26) + 3;
        R(ctx, a > 0.82 ? th.grassLight : th.grassDark, gx, gy, 1, 3);
        R(ctx, th.grassDark, gx + 2, gy + 1, 1, 2);
      }
    }
    // batu kecil
    if (hash(x * 9.7, y * 4.3) > 0.9) {
      R(ctx, th.grassDark, px + 18, py + 21, 4, 3);
      R(ctx, th.grassLight, px + 18, py + 21, 3, 1);
    }
    if (tile === '*') {
      var n = 4 + Math.floor(hash(x + 9, y + 4) * 3);
      for (var f = 0; f < n; f++) {
        var fx = px + 4 + Math.floor(hash(x * 3 + f * 2.7, y * 5 + f) * 24);
        var fy = py + 4 + Math.floor(hash(x * 5 + f, y * 3 + f * 3.1) * 24);
        var col = th.flowers[Math.floor(hash(x + f * 1.3, y * 2 + f * 0.7) * th.flowers.length)];
        R(ctx, col, fx, fy, 2, 2);
        R(ctx, col, fx - 1, fy + 1, 1, 1);
        R(ctx, col, fx + 2, fy + 1, 1, 1);
        R(ctx, '#ffe9a8', fx, fy, 1, 1);
        R(ctx, th.grassDark, fx, fy + 3, 1, 2);
      }
    }
  }

  function drawPath(ctx, px, py, x, y, th, grid) {
    var h = hash(x * 2.3 + 5, y * 3.7 + 1);
    R(ctx, th.path[Math.floor(h * th.path.length)], px, py, T, T);
    // bintik kerikil
    for (var k = 0; k < 7; k++) {
      var sx = px + Math.floor(hash(x + k * 1.9, y * 2 + k * 0.7) * 30);
      var sy = py + Math.floor(hash(x * 3 + k * 0.3, y + k * 2.1) * 30);
      R(ctx, hash(x + k, y + 9) > 0.5 ? th.pathDark : th.pathLight, sx, sy, 2, 1);
    }
    if (h > 0.72) {
      R(ctx, th.pathDark, px + 8, py + 18, 5, 2);
      R(ctx, th.pathLight, px + 9, py + 18, 3, 1);
    }
    // tepian rumput jika bersebelahan
    var above = grid[y - 1] && grid[y - 1][x];
    var below = grid[y + 1] && grid[y + 1][x];
    var left = grid[y][x - 1];
    var right = grid[y][x + 1];
    if (above === ',' || above === '*') {
      R(ctx, th.pathDark, px, py, T, 2);
      for (var i = 0; i < 3; i++) R(ctx, th.grassDark, px + 3 + i * 11, py, 4, 1);
    }
    if (below === ',' || below === '*') {
      R(ctx, th.pathDark, px, py + T - 2, T, 2);
      for (var j = 0; j < 3; j++) R(ctx, th.grassDark, px + 1 + j * 11, py + T - 3, 4, 1);
    }
    if (left === ',' || left === '*') {
      R(ctx, th.pathDark, px, py, 2, T);
      R(ctx, th.grassDark, px, py + 4, 1, 6);
    }
    if (right === ',' || right === '*') {
      R(ctx, th.pathDark, px + T - 2, py, 2, T);
      R(ctx, th.grassDark, px + T - 1, py + 16, 1, 6);
    }
  }

  function drawPlaza(ctx, px, py, x, y, th) {
    var alt = (x + y) % 2 === 0;
    R(ctx, alt ? th.plaza[0] : th.plaza[1], px, py, T, T);
    R(ctx, th.plazaLine, px, py, T, 1);
    R(ctx, th.plazaLine, px, py, 1, T);
    var h = hash(x * 4.1, y * 6.3);
    for (var k = 0; k < 3; k++) {
      R(ctx, h > 0.5 ? th.grassLight : th.grassDark, px + 4 + Math.floor(hash(x + k, y * 2 + k) * 22), py + 5 + Math.floor(hash(x * 2 + k, y + k * 3) * 22), 3, 1);
    }
    // sudut batu
    R(ctx, th.plaza[2], px + 1, py + 1, 6, 1);
    R(ctx, th.plaza[2], px + 1, py + 1, 1, 6);
    if (h > 0.82) {
      R(ctx, th.plazaLine, px + 12, py + 14, 1, 6);
      R(ctx, th.plazaLine, px + 16, py + 16, 4, 1);
    }
  }

  function drawWater(ctx, px, py, x, y, th) {
    R(ctx, th.waterDeep, px, py, T, T);
    var h = hash(x * 2.7, y * 3.1);
    for (var k = 0; k < 4; k++) {
      var wy = py + 4 + k * 8;
      R(ctx, th.water[0], px + (k % 2) * 6, wy, 20 + Math.floor(hash(x + k, y + 3) * 6), 2);
      R(ctx, th.water[1], px + 3 + k * 2, wy, 10, 2);
      if (h > 0.4) R(ctx, th.water[2], px + 8 + Math.floor(hash(x + k * 1.1, y) * 12), wy, 6, 1);
    }
  }

  function drawBridge(ctx, px, py, x, y, th) {
    R(ctx, '#22160f', px, py, T, T);
    var bridgeTh = { plank: '#9b744a', plankLight: '#b78d5d', plankDark: '#6c4d2f', rail: '#7b5938' };
    for (var ry = py; ry < py + T; ry += 8) {
      R(ctx, bridgeTh.plank, px + 3, ry, T - 6, 7);
      R(ctx, bridgeTh.plankLight, px + 3, ry, T - 6, 1);
      R(ctx, bridgeTh.plankDark, px + 3, ry + 6, T - 6, 1);
      R(ctx, bridgeTh.plankDark, px + 10 + Math.floor(hash(x + ry, y) * 12), ry + 2, 2, 2);
    }
    R(ctx, bridgeTh.rail, px, py, 4, T);
    R(ctx, bridgeTh.rail, px + T - 4, py, 4, T);
    R(ctx, '#c09a68', px, py, 2, T);
    R(ctx, '#4c3522', px + T - 2, py, 2, T);
    // tiang
    R(ctx, '#5b3f27', px, py - 2, 5, 6);
    R(ctx, '#5b3f27', px + T - 5, py - 2, 5, 6);
    R(ctx, '#a98255', px + 1, py - 2, 2, 3);
    R(ctx, '#a98255', px + T - 4, py - 2, 2, 3);
  }

  function drawWall(ctx, px, py, x, y, th) {
    R(ctx, '#152133', px, py, T, T);
    // bata batu
    for (var row = 0; row < 4; row++) {
      var by = py + row * 8;
      R(ctx, row % 2 === 0 ? '#22344c' : '#1d2d43', px, by, T, 7);
      R(ctx, '#31496a', px, by, T, 1);
      var off = row % 2 === 0 ? 0 : 8;
      for (var bx = off; bx < T; bx += 16) {
        R(ctx, '#0f1a29', px + bx, by, 1, 7);
      }
    }
    R(ctx, '#425d80', px, py, T, 2);
    R(ctx, '#0c1522', px, py + T - 2, T, 2);
    if (hash(x * 2.1, y * 3.3) > 0.7) {
      R(ctx, '#2d6a70', px + 6, py + 10, 2, 6);
      R(ctx, '#68b5b8', px + 6, py + 12, 1, 3);
    }
  }

  function drawCarpet(ctx, px, py, x, y, th) {
    R(ctx, '#5a314a', px, py, T, T);
    R(ctx, '#7f4463', px + 2, py, T - 4, T);
    R(ctx, '#964f70', px + 5, py, T - 10, T);
    R(ctx, '#d8b46a', px + 2, py, 2, T);
    R(ctx, '#d8b46a', px + T - 4, py, 2, T);
    R(ctx, '#b3894d', px + 5, py, 1, T);
    R(ctx, '#b3894d', px + T - 6, py, 1, T);
    // motif belah ketupat
    var cyc = Math.abs((y * T + 16) % 64);
    var midY = px + 0; // no-op untuk kejelasan
    if (((y + 0) % 2) === 0) {
      var cx = px + 16;
      poly(ctx, '#c8a05d', [[cx, py + 8], [cx + 5, py + 16], [cx, py + 24], [cx - 5, py + 16]]);
      poly(ctx, '#7b3f5e', [[cx, py + 12], [cx + 3, py + 16], [cx, py + 20], [cx - 3, py + 16]]);
      R(ctx, '#e6c98a', cx, py + 15, 1, 3);
    }
    void cyc; void midY;
  }

  function drawTile(ctx, map, x, y, th) {
    var ch = map.grid[y][x];
    var fn = tileFn(ch);
    if (!fn) {
      warnOnce('tile:' + ch, 'Tile "' + ch + '" tidak dikenal di peta "' + map.id + '" (x=' + x + ', y=' + y + '); memakai rumput. Daftarkan lewat BF.Render.registerTile(karakter, fungsi).');
      fn = tileFn(',');
    }
    if (fn) fn(ctx, map, x, y, th);
    else drawGrass(ctx, x * T, y * T, x, y, th, ',');
  }

  /* =========================================================
     POHON & OBJEK STATIS
     ========================================================= */
  function drawTree(ctx, cx, by, th, x, y) {
    var seed = x * 13.7 + y * 7.1;
    // bayangan
    ctx.save();
    ctx.fillStyle = 'rgba(4, 16, 15, 0.3)';
    ctx.beginPath();
    ctx.ellipse(cx, by, 15, 5, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    // akar & batang
    R(ctx, th.trunkDark, cx - 8, by - 4, 5, 4);
    R(ctx, th.trunkDark, cx + 3, by - 4, 5, 4);
    R(ctx, th.trunkDark, cx - 5, by - 26, 10, 23);
    R(ctx, th.trunk, cx - 3, by - 26, 6, 22);
    R(ctx, th.trunkLight, cx - 2, by - 22, 2, 14);
    R(ctx, th.trunkDark, cx + 1, by - 18, 1, 5);
    // dahan
    R(ctx, th.trunkDark, cx - 12, by - 24, 8, 3);
    R(ctx, th.trunkDark, cx + 4, by - 27, 8, 3);
    // dedaunan
    var d = th.leafDark, m = th.leafMid, l = th.leafLight, hi = th.leafHi;
    pixDisc(ctx, cx, by - 38, 21, d, 4);
    pixDisc(ctx, cx - 14, by - 29, 14, d, 4);
    pixDisc(ctx, cx + 14, by - 29, 14, d, 4);
    pixDisc(ctx, cx - 2, by - 41, 17, m, 4);
    pixDisc(ctx, cx - 15, by - 31, 10, m, 4);
    pixDisc(ctx, cx + 12, by - 32, 11, m, 4);
    pixDisc(ctx, cx - 6, by - 44, 10, l, 3);
    pixDisc(ctx, cx + 8, by - 34, 7, l, 3);
    // kilau daun
    var h = hash(seed, 3.1);
    R(ctx, hi, cx - 9 + Math.floor(h * 5), by - 49, 4, 2);
    R(ctx, hi, cx + 5, by - 37, 3, 2);
    R(ctx, hi, cx - 17, by - 31, 2, 2);
    if (h > 0.45) R(ctx, hi, cx + 12, by - 45, 2, 2);
    if (h > 0.7) R(ctx, th.leafDark, cx + 3, by - 25, 3, 2);
    // buah / bunga kecil untuk hutan
    if (th === THEMES.village && h > 0.74) {
      R(ctx, '#f5c05a', cx - 6, by - 34, 2, 2);
      R(ctx, '#f5c05a', cx + 9, by - 42, 2, 2);
    }
  }

  function drawHouse(ctx, o, th) {
    var x = o.x * T, y = o.y * T, w = o.w * T, h = o.h * T;
    var bottom = y + h;
    var cx = x + w / 2;
    var pal;
    if (o.style === 'home') pal = { roof: '#3b7b72', roofDark: '#2a5b56', roofLight: '#67a89a', wall: '#ead6b0', wallShade: '#cdb58b', trim: '#76543a', door: '#84522f', doorDark: '#5c3720', sign: '#f3cd76' };
    else if (o.style === 'shop') pal = { roof: '#b65f45', roofDark: '#8b4432', roofLight: '#dd8c67', wall: '#f0dfbc', wallShade: '#d2bc93', trim: '#7c4a33', door: '#7a4b2e', doorDark: '#54311d', sign: '#ffd780' };
    else pal = { roof: '#3f6495', roofDark: '#2b476c', roofLight: '#658cbd', wall: '#e9dfc8', wallShade: '#cdc1a6', trim: '#6d5a45', door: '#6f4b31', doorDark: '#4f3320', sign: '#f5cf75' };

    // bayangan rumah
    ctx.save();
    ctx.fillStyle = 'rgba(5, 18, 16, 0.3)';
    ctx.beginPath();
    ctx.ellipse(cx, bottom + 5, w * 0.54, 8, 0, 0, TAU);
    ctx.fill();
    ctx.restore();

    // dinding
    R(ctx, pal.trim, x - 3, y + 24, w + 6, bottom - y - 22);
    R(ctx, pal.wall, x + 2, y + 26, w - 4, bottom - y - 26);
    R(ctx, pal.wall, x + 2, y + 26, w - 4, 3);
    R(ctx, pal.wallShade, x + 2, bottom - 8, w - 4, 6);
    R(ctx, pal.wallShade, x + 2, y + 29, 3, bottom - y - 37);
    R(ctx, pal.wallShade, x + w - 5, y + 29, 3, bottom - y - 37);
    // setengah kayu vertikal
    for (var b = x + 9; b < x + w - 6; b += 26) {
      R(ctx, pal.wallShade, b, y + 30, 2, bottom - y - 38);
    }
    // batu pondasi
    for (var f = x - 2; f < x + w + 2; f += 14) {
      R(ctx, '#9a9384', f, bottom - 5, 12, 5);
      R(ctx, '#7a7365', f + 11, bottom - 5, 1, 5);
      R(ctx, '#b5ae9d', f, bottom - 5, 10, 1);
    }

    // atap segitiga berundak
    var roofTop = y - 26, roofBottom = y + 28, rh = roofBottom - roofTop;
    for (var i = 0; i < rh; i += 2) {
      var f2 = (i + 2) / rh;
      var half = Math.round((12 + f2 * (w / 2 + 9)) / 2) * 2;
      var col = i < 4 ? pal.roofLight : (i > rh - 7 ? pal.roofDark : pal.roof);
      R(ctx, col, cx - half, roofTop + i, half * 2, 2);
      // garis sirap
      if (i % 6 === 2 && i > 2) {
        for (var sx = cx - half + 4 + ((i / 2) % 2) * 6; sx < cx + half - 4; sx += 14) {
          R(ctx, pal.roofDark, sx, roofTop + i, 1, 3);
        }
        for (var sx2 = cx - half + 11; sx2 < cx + half - 6; sx2 += 22) {
          R(ctx, pal.roofLight, sx2, roofTop + i, 4, 1);
        }
      }
    }
    // garis atap
    R(ctx, pal.roofDark, cx - (w / 2 + 11), roofBottom - 4, w + 22, 4);
    R(ctx, pal.roofLight, cx - (w / 2 + 9), roofBottom - 6, w + 18, 2);
    R(ctx, pal.roofLight, cx - 5, roofTop + 2, 10, 2);
    // cerobong asap
    R(ctx, pal.roofDark, cx + w * 0.26, roofTop + 8, 12, 18);
    R(ctx, pal.wallShade, cx + w * 0.26, roofTop + 8, 8, 2);
    R(ctx, '#5a4a3d', cx + w * 0.26 + 1, roofTop + 6, 12, 3);

    // jendela
    function windowBox(wx, wy, big) {
      var ww = big ? 24 : 18, wh = big ? 24 : 18;
      R(ctx, pal.trim, wx - 2, wy - 2, ww + 4, wh + 4);
      var grd = ctx.createLinearGradient(wx, wy, wx, wy + wh);
      grd.addColorStop(0, '#ffeab0');
      grd.addColorStop(0.5, '#f8c35c');
      grd.addColorStop(1, '#e18f3e');
      ctx.fillStyle = grd;
      ctx.fillRect(wx, wy, ww, wh);
      R(ctx, pal.trim, wx + ww / 2 - 1, wy, 2, wh);
      R(ctx, pal.trim, wx, wy + wh / 2 - 1, ww, 2);
      R(ctx, '#fff5d2', wx + 2, wy + 2, 5, 3);
      R(ctx, '#8b6a46', wx - 3, wy + wh + 2, ww + 6, 3);
      R(ctx, '#a9835a', wx - 3, wy + wh + 2, ww + 6, 1);
      // pot bunga
      if (big) {
        R(ctx, '#b5674b', wx + 4, wy + wh + 5, 8, 5);
        R(ctx, '#6e9a58', wx + 5, wy + wh + 2, 2, 4);
        R(ctx, '#f1c25f', wx + 8, wy + wh + 2, 2, 2);
      }
    }
    windowBox(x + 12, y + 40, false);
    windowBox(x + w - 32, y + 40, false);

    // pintu
    var dCx = (o.door + 0.5) * T;
    var dw = o.style === 'hall' ? 28 : 22, dh = 30;
    R(ctx, pal.trim, dCx - dw / 2 - 3, bottom - dh - 3, dw + 6, dh + 1);
    R(ctx, pal.door, dCx - dw / 2, bottom - dh, dw, dh);
    R(ctx, pal.doorDark, dCx - dw / 2, bottom - dh, dw, 3);
    R(ctx, pal.doorDark, dCx - 1, bottom - dh + 3, 2, dh - 4);
    R(ctx, shade(pal.door, 0.16), dCx - dw / 2 + 2, bottom - dh + 5, 4, dh - 9);
    R(ctx, pal.doorDark, dCx + dw / 2 - 7, bottom - dh + 13, 2, 3);
    R(ctx, pal.doorDark, dCx - dw / 2 + 5, bottom - dh + 13, 2, 3);
    // lengkungan pintu
    R(ctx, pal.trim, dCx - dw / 2 - 5, bottom - dh - 6, 6, 5);
    R(ctx, pal.trim, dCx + dw / 2 - 1, bottom - dh - 6, 6, 5);
    R(ctx, pal.trim, dCx - dw / 2 - 1, bottom - dh - 8, dw + 2, 4);
    // undakan
    R(ctx, '#b7b09e', dCx - dw / 2 - 6, bottom, dw + 12, 4);
    R(ctx, '#8d8776', dCx - dw / 2 - 6, bottom + 3, dw + 12, 2);
    // lampu di atas pintu
    R(ctx, pal.trim, dCx - 7, bottom - dh - 18, 14, 3);
    R(ctx, '#ffd780', dCx - 4, bottom - dh - 15, 8, 6);
    R(ctx, '#fff3c4', dCx - 2, bottom - dh - 14, 3, 3);
    R(ctx, '#c3934a', dCx - 4, bottom - dh - 9, 8, 1);

    // papan nama / lambang
    if (o.style === 'shop') {
      // tenda belang di atas jendela
      for (var a = x + 6; a < x + w - 6; a += 12) {
        var isAlt = Math.floor((a - x) / 12) % 2 === 0;
        R(ctx, isAlt ? '#f6d589' : '#c85f45', a, y + 27, 12, 6);
        R(ctx, isAlt ? '#ffe7a8' : '#dc7c5f', a, y + 27, 12, 2);
        R(ctx, '#7c4a33', a, y + 33, 12, 1);
      }
      // papan gantung
      R(ctx, pal.trim, cx - 23, y + 54, 46, 18);
      R(ctx, '#2c4c43', cx - 20, y + 56, 40, 14);
      R(ctx, '#f6d27a', cx - 20, y + 56, 40, 1);
      R(ctx, '#ffd47e', cx - 2, y + 58, 4, 10);
      R(ctx, '#ffd47e', cx - 5, y + 60, 10, 3);
    } else if (o.style === 'hall') {
      // lambang bintang
      starShape(ctx, cx, y + 44, 11, '#f3cd76');
      starShape(ctx, cx, y + 44, 5, '#fff0bf');
      R(ctx, pal.trim, cx - 20, y + 56, 40, 2);
    } else {
      // pot bunga di bawah jendela kanan
      R(ctx, '#a95f45', x + w - 36, y + 63, 10, 6);
      R(ctx, '#7fb069', x + w - 35, y + 59, 2, 5);
      R(ctx, '#ffd27d', x + w - 31, y + 60, 2, 2);
      R(ctx, '#ff9c85', x + w - 29, y + 62, 2, 2);
    }
  }

  function drawWell(ctx, o) {
    var cx = (o.x + o.w / 2) * T, cy = (o.y + o.h) * T - 26;
    ellipseShadow(ctx, cx, cy + 20, 31, 9, 0.3);
    pixDisc(ctx, cx, cy + 10, 28, '#7d786f', 4);
    pixDisc(ctx, cx, cy + 9, 27, '#9a9488', 4);
    pixDisc(ctx, cx, cy + 8, 23, '#5e5a54', 4);
    pixDisc(ctx, cx, cy + 8, 20, '#807a70', 4);
    pixDisc(ctx, cx, cy + 8, 15, '#102528', 4);
    pixDisc(ctx, cx, cy + 10, 11, '#16404a', 4);
    R(ctx, '#2f6975', cx - 8, cy + 6, 8, 2);
    R(ctx, '#4f95a0', cx + 2, cy + 11, 6, 1);
    // batu bata tegap
    for (var a = 0; a < 12; a++) {
      var ang = a / 12 * TAU;
      R(ctx, a % 2 ? '#8e887d' : '#ada698', Math.round(cx + Math.cos(ang) * 24) - 2, Math.round(cy + 8 + Math.sin(ang) * 8) - 2, 5, 4);
    }
    // tiang atap
    R(ctx, '#6b4c33', cx - 23, cy - 28, 4, 36);
    R(ctx, '#6b4c33', cx + 19, cy - 28, 4, 36);
    R(ctx, '#94704a', cx - 22, cy - 28, 1, 32);
    // atap
    for (var i = 0; i < 14; i += 2) {
      var half = Math.round((22 + i * 1.6) / 2) * 2;
      R(ctx, i < 4 ? '#c06c4d' : (i > 9 ? '#7e4130' : '#9b523b'), cx - half, cy - 40 + i, half * 2, 2);
    }
    R(ctx, '#673528', cx - 27, cy - 27, 54, 3);
    R(ctx, '#d68a64', cx - 4, cy - 39, 8, 2);
    // tali & ember
    R(ctx, '#c8b282', cx, cy - 24, 2, 16);
    R(ctx, '#5f4934', cx - 6, cy - 10, 12, 8);
    R(ctx, '#8d6c48', cx - 5, cy - 10, 10, 2);
    R(ctx, '#c9a76f', cx - 6, cy - 4, 12, 1);
    R(ctx, '#40586a', cx - 4, cy - 8, 8, 2);
  }

  function drawSign(ctx, o) {
    var px = Math.round(o.x * T), py = Math.round(o.y * T);
    ellipseShadow(ctx, px, py, 10, 3, 0.3);
    R(ctx, '#6d4c32', px - 2, py - 18, 4, 19);
    R(ctx, '#9a724a', px - 1, py - 18, 1, 16);
    R(ctx, '#5a3d28', px - 15, py - 31, 30, 16);
    R(ctx, '#c69a64', px - 13, py - 29, 26, 12);
    R(ctx, '#e2bd88', px - 11, py - 27, 22, 1);
    R(ctx, '#7c5636', px - 8, py - 25, 16, 2);
    R(ctx, '#7c5636', px - 8, py - 21, 11, 2);
    R(ctx, '#7c5636', px + 6, py - 21, 3, 2);
  }

  function drawCrate(ctx, o) {
    var px = Math.round(o.x * T), py = Math.round(o.y * T);
    ellipseShadow(ctx, px, py - 1, 12, 4, 0.28);
    R(ctx, '#6b4a2c', px - 10, py - 20, 20, 19);
    R(ctx, '#a67743', px - 9, py - 19, 18, 17);
    R(ctx, '#c39258', px - 9, py - 19, 18, 2);
    R(ctx, '#7d5731', px - 9, py - 11, 18, 2);
    R(ctx, '#7d5731', px - 2, py - 19, 3, 17);
    R(ctx, '#6b4a2c', px - 10, py - 20, 2, 19);
    R(ctx, '#6b4a2c', px + 8, py - 20, 2, 19);
  }

  function drawBarrel(ctx, o) {
    var px = Math.round(o.x * T), py = Math.round(o.y * T);
    ellipseShadow(ctx, px, py - 1, 10, 4, 0.28);
    pixDisc(ctx, px, py - 10, 10, '#513922', 3);
    ctx.fillStyle = '#513922';
    ctx.fillRect(px - 10, py - 18, 20, 17);
    ctx.fillStyle = '#8b6337';
    ctx.fillRect(px - 8, py - 18, 16, 17);
    R(ctx, '#b0814c', px - 5, py - 17, 3, 14);
    R(ctx, '#3f3f42', px - 9, py - 15, 18, 2);
    R(ctx, '#3f3f42', px - 9, py - 6, 18, 2);
    R(ctx, '#6b4c2d', px - 7, py - 19, 14, 2);
    R(ctx, '#c79a63', px - 4, py - 19, 8, 1);
  }

  function drawPillar(ctx, o) {
    var px = Math.round(o.x * T), by = Math.round(o.y * T);
    ellipseShadow(ctx, px, by - 1, 22, 7, 0.36);
    // alas
    R(ctx, '#26364c', px - 18, by - 10, 36, 10);
    R(ctx, '#506783', px - 16, by - 13, 32, 5);
    R(ctx, '#7e98b4', px - 14, by - 13, 28, 2);
    R(ctx, '#31455f', px - 20, by - 4, 40, 5);
    // batang
    R(ctx, '#3a4e69', px - 12, by - 62, 24, 50);
    R(ctx, '#5f7896', px - 9, by - 62, 8, 48);
    R(ctx, '#8ea9c4', px - 7, by - 62, 3, 46);
    R(ctx, '#415877', px + 3, by - 62, 3, 48);
    R(ctx, '#2e4059', px + 8, by - 62, 4, 48);
    // pita emas & ukiran
    R(ctx, '#c7a257', px - 13, by - 21, 26, 5);
    R(ctx, '#f1d38b', px - 13, by - 21, 26, 1);
    R(ctx, '#8c6d36', px - 13, by - 17, 26, 1);
    R(ctx, '#d9b96c', px - 4, by - 46, 8, 2);
    R(ctx, '#9a7a44', px - 4, by - 44, 8, 1);
    // retakan
    R(ctx, '#2c3d54', px + 1, by - 38, 1, 5);
    R(ctx, '#2c3d54', px + 2, by - 33, 2, 3);
    // kepala tiang
    R(ctx, '#2b3c54', px - 17, by - 70, 34, 9);
    R(ctx, '#6883a2', px - 15, by - 72, 30, 5);
    R(ctx, '#9bb6d1', px - 12, by - 72, 24, 2);
    R(ctx, '#3a4e69', px - 19, by - 65, 38, 4);
    R(ctx, '#d9b96c', px - 5, by - 70, 10, 2);
    // pakis di kaki
    R(ctx, '#2f6d55', px - 20, by - 8, 5, 4);
    R(ctx, '#46876a', px - 18, by - 10, 2, 4);
  }

  function drawStatue(ctx, o) {
    var px = Math.round(o.x * T), by = Math.round(o.y * T);
    ellipseShadow(ctx, px, by - 1, 20, 6, 0.34);
    R(ctx, '#25364d', px - 17, by - 10, 34, 10);
    R(ctx, '#4f6783', px - 15, by - 13, 30, 5);
    R(ctx, '#7d97b2', px - 13, by - 13, 26, 2);
    // jubah batu
    poly(ctx, '#3e5571', [[px - 10, by - 14], [px - 13, by - 36], [px - 7, by - 50], [px + 7, by - 50], [px + 13, by - 36], [px + 10, by - 14]]);
    poly(ctx, '#5f7b99', [[px - 9, by - 15], [px - 10, by - 35], [px - 5, by - 48], [px, by - 48], [px - 2, by - 15]]);
    R(ctx, '#8ba6bf', px - 6, by - 44, 2, 22);
    R(ctx, '#314762', px - 2, by - 39, 2, 20);
    // kepala & tudung
    pixDisc(ctx, px, by - 55, 9, '#3e5571', 3);
    pixDisc(ctx, px - 1, by - 53, 6, '#c6d4dd', 3);
    R(ctx, '#768fa8', px - 5, by - 57, 4, 2);
    R(ctx, '#2e4259', px - 2, by - 52, 1, 2);
    R(ctx, '#2e4259', px + 2, by - 52, 1, 2);
    // sayap batu
    poly(ctx, '#3b516d', [[px - 8, by - 44], [px - 22, by - 56], [px - 19, by - 42], [px - 14, by - 32], [px - 9, by - 30]]);
    poly(ctx, '#3b516d', [[px + 8, by - 44], [px + 22, by - 56], [px + 19, by - 42], [px + 14, by - 32], [px + 9, by - 30]]);
    R(ctx, '#5f7b99', px - 19, by - 52, 4, 8);
    R(ctx, '#5f7b99', px + 15, by - 52, 4, 8);
    // bola di atas tangan
    R(ctx, '#8ba6bf', px - 12, by - 36, 7, 3);
    R(ctx, '#8ba6bf', px + 5, by - 36, 7, 3);
    pixDisc(ctx, px, by - 38, 5, '#79d4da', 3);
    R(ctx, '#d5f8f8', px - 2, by - 40, 2, 2);
  }

  function drawThrone(ctx, o) {
    var px = Math.round(o.x * T), by = Math.round(o.y * T) + 12;
    ellipseShadow(ctx, px, by, 34, 9, 0.36);
    // dasar
    R(ctx, '#1a152c', px - 30, by - 10, 60, 10);
    R(ctx, '#3a3058', px - 28, by - 14, 56, 6);
    R(ctx, '#6e5c9b', px - 24, by - 14, 48, 2);
    // sandaran tinggi
    poly(ctx, '#1a152c', [[px - 26, by - 14], [px - 30, by - 64], [px - 14, by - 78], [px, by - 70], [px + 14, by - 78], [px + 30, by - 64], [px + 26, by - 14]]);
    poly(ctx, '#332a54', [[px - 22, by - 16], [px - 25, by - 62], [px - 12, by - 72], [px, by - 64], [px + 12, by - 72], [px + 25, by - 62], [px + 22, by - 16]]);
    R(ctx, '#4d3f7c', px - 8, by - 60, 16, 38);
    R(ctx, '#c29a54', px - 25, by - 62, 50, 3);
    R(ctx, '#f0cd7c', px - 25, by - 62, 50, 1);
    // dudukan & bantal
    R(ctx, '#100d1d', px - 24, by - 26, 48, 12);
    R(ctx, '#7a3351', px - 20, by - 30, 40, 8);
    R(ctx, '#a34b6e', px - 18, by - 30, 36, 3);
    R(ctx, '#d7b168', px - 22, by - 22, 44, 2);
    // sandaran tangan
    R(ctx, '#241d3c', px - 36, by - 38, 12, 24);
    R(ctx, '#3f3463', px - 34, by - 40, 9, 22);
    R(ctx, '#d7b168', px - 36, by - 40, 12, 2);
    R(ctx, '#d7b168', px - 36, by - 28, 12, 2);
    R(ctx, '#241d3c', px + 24, by - 38, 12, 24);
    R(ctx, '#3f3463', px + 25, by - 40, 9, 22);
    R(ctx, '#d7b168', px + 24, by - 40, 12, 2);
    R(ctx, '#d7b168', px + 24, by - 28, 12, 2);
    // ukiran bintang di sandaran
    starShape(ctx, px, by - 54, 9, '#d7b168');
    starShape(ctx, px, by - 54, 4, '#3a3058');
    // ukiran samping
    R(ctx, '#6e5c9b', px - 19, by - 40, 2, 14);
    R(ctx, '#6e5c9b', px + 17, by - 40, 2, 14);
    R(ctx, '#140f26', px - 38, by - 14, 76, 4);
  }

  function drawBrazierBase(ctx, o) {
    var px = Math.round(o.x * T), by = Math.round(o.y * T);
    ellipseShadow(ctx, px, by - 1, 17, 6, 0.34);
    R(ctx, '#293950', px - 12, by - 7, 24, 7);
    R(ctx, '#597492', px - 10, by - 10, 20, 5);
    R(ctx, '#8ca9c4', px - 8, by - 10, 14, 2);
    R(ctx, '#2f3f56', px - 7, by - 22, 14, 13);
    R(ctx, '#6886a3', px - 5, by - 22, 5, 12);
    R(ctx, '#33465e', px + 2, by - 22, 4, 12);
    R(ctx, '#c8a55c', px - 8, by - 24, 16, 3);
    // mangkuk
    poly(ctx, '#303f54', [[px - 17, by - 32], [px + 17, by - 32], [px + 12, by - 24], [px - 12, by - 24]]);
    poly(ctx, '#546e8b', [[px - 15, by - 32], [px + 8, by - 32], [px + 6, by - 26], [px - 10, by - 26]]);
    R(ctx, '#d7b76b', px - 17, by - 33, 34, 3);
    R(ctx, '#f1dc9f', px - 15, by - 33, 28, 1);
  }

  function drawSpringBase(ctx, o) {
    var px = Math.round(o.x * T), py = Math.round(o.y * T);
    var rocks = [[-28, -4], [-18, 8], [26, -2], [16, 10], [-4, 12]];
    rocks.forEach(function (r) {
      pixDisc(ctx, px + r[0], py + r[1], 7, '#3b5d62', 3);
      pixDisc(ctx, px + r[0] - 1, py + r[1] - 1, 4, '#6b9899', 3);
      R(ctx, '#a0cfca', px + r[0] - 3, py + r[1] - 5, 3, 2);
    });
    // daun teratai
    pixDisc(ctx, px - 4, py + 2, 5, '#2f7d62', 2);
    R(ctx, '#2f7d62', px - 2, py + 1, 4, 2);
    R(ctx, '#57a67d', px - 2, py, 2, 2);
  }

  function themeFor(map) {
    var th = THEMES[map.theme];
    if (!th) {
      warnOnce('theme:' + map.theme, 'Tema peta "' + map.theme + '" (peta "' + map.id + '") tidak dikenal; memakai tema village.');
      th = THEMES.village;
    }
    return th;
  }

  function unknownObject(map, o) {
    warnOnce('object:' + map.id + ':' + o.type, 'Objek tak dikenal: tipe "' + o.type + '" di peta "' + map.id + '". Objek dilewati; daftarkan lewat BF.Render.registerObject(tipe, { draw: fn, effect: namaEfek }).');
  }

  /* =========================================================
     DATA PETA & CACHE
     Disusun sekali per peta lalu dipakai ulang tiap bingkai:
     - staticObjects: objek ber-handler draw, terurut y (stabil
       menurut urutan data) untuk dibakar ke cache.
     - actors: efek objek + NPC, terurut y; hero disisipkan saat
       menggambar (lihat drawWorld).
     - water: tile air untuk animasi; flies: parameter kunang/debu
       (hash dihitung sekali, bukan tiap bingkai).
     ========================================================= */
  function getMapInfo(mapId) {
    var map = BF.maps && BF.maps[mapId];
    if (!map) return null;
    var npcs = BF.NPCS || {};
    var cached = mapInfoCache[mapId];
    if (cached && cached.map === map && cached.npcs === npcs) return cached;

    var th = themeFor(map);
    var info = {
      mapId: mapId, map: map, npcs: npcs, th: th,
      staticObjects: [], actors: [], water: [], flies: []
    };
    var objs = map.objects || [];
    var seq = 0;
    for (var i = 0; i < objs.length; i++) {
      var o = objs[i];
      var spec = objectFn(o.type);
      if (!spec) { unknownObject(map, o); continue; }
      if (typeof spec.draw === 'function') info.staticObjects.push({ o: o, order: i });
      if (spec.effect) {
        var effectName = spec.effect;
        var fn = (typeof effectName === 'function') ? effectName : effectFn(effectName);
        if (fn) {
          info.actors.push({
            kind: 'object', o: o, y: o.y * T, fn: fn, order: seq++,
            active: (typeof spec.active === 'function') ? spec.active : null
          });
        } else if (typeof effectName === 'string') {
          warnOnce('effect:' + effectName, 'Efek "' + effectName + '" untuk objek "' + o.type + '" tidak terdaftar; objek digambar tanpa efek. Daftarkan lewat BF.Render.registerEffect(nama, fungsi).');
        }
      }
    }
    info.staticObjects.sort(function (a, b) { return (a.o.y - b.o.y) || (a.order - b.order); });

    var ids = Object.keys(npcs);
    for (var n = 0; n < ids.length; n++) {
      var npc = npcs[ids[n]];
      if (!npc || npc.map !== mapId) continue;
      info.actors.push({ kind: 'npc', id: ids[n], n: npc, y: npc.y, order: seq++ });
    }
    info.actors.sort(function (a, b) { return (a.y - b.y) || (a.order - b.order); });

    var grid = map.grid || [];
    for (var gy = 0; gy < map.h; gy++) {
      var row = grid[gy];
      if (!row) continue;
      for (var gx = 0; gx < map.w; gx++) {
        if (row[gx] === 'w') info.water.push({ tx: gx, ty: gy, px: gx * T, py: gy * T });
      }
    }

    if (th.showFireflies || th.ambient === 'motes') {
      var count = th.ambient === 'fireflies' ? 22 : 12;
      for (var fi = 0; fi < count; fi++) {
        info.flies.push({
          i: fi,
          bx: 30 + hash(fi * 3.1, 7.7) * (map.w * T - 60),
          by: 40 + hash(fi * 5.3, 2.1) * (map.h * T - 80),
          spX: 0.32 + hash(fi, 1) * 0.3,
          spY: 0.26 + hash(fi, 4) * 0.25,
          aSpeed: 1.1 + hash(fi, 9) * 1.6,
          r: 6 + hash(fi, 3) * 4
        });
      }
    }
    mapInfoCache[mapId] = info;
    return info;
  }

  /* Cache peta dibuat pada skala canvas tujuan (bukan hanya skala
     Config) agar drawImage 1:1 piksel dan bebas smoothing. Kunci cache
     menyertakan skala; clearCache() membuang semuanya. */
  S.getMapCanvas = function (mapId, scale) {
    var r = renderer();
    var s = (scale === undefined || scale === null)
      ? ((r && r.getWorldScale) ? r.getWorldScale() : ((BF.Config && BF.Config.RENDER_SCALE) || BF.RENDER_SCALE || 1))
      : scale;
    s = normalizeScale(s);
    var key = mapId + '@' + scaleKey(s);
    if (cache[key]) return cache[key];
    var map = BF.maps && BF.maps[mapId];
    if (!map) return null;
    var info = getMapInfo(mapId);
    if (!info) return null;
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(map.w * T * s));
    c.height = Math.max(1, Math.round(map.h * T * s));
    var ctx = c.getContext('2d');
    if (!ctx) {
      warnOnce('canvas2d', 'Canvas 2D tidak tersedia untuk cache peta "' + mapId + '".');
      return null;
    }
    ctx.imageSmoothingEnabled = false;
    ctx.setTransform(s, 0, 0, s, 0, 0);
    var th = info.th;
    for (var y = 0; y < map.h; y++) {
      for (var x = 0; x < map.w; x++) drawTile(ctx, map, x, y, th);
    }
    // objek statis sudah terurut menurut kaki (stabil) di getMapInfo
    var objs = info.staticObjects;
    for (var i = 0; i < objs.length; i++) {
      var o = objs[i].o;
      var spec = objectFn(o.type);
      if (!spec) { unknownObject(map, o); continue; }
      if (typeof spec.draw === 'function') spec.draw(ctx, o, map, th);
    }
    cache[key] = c;
    return c;
  };

  /* =========================================================
     ELEMEN DINAMIS DUNIA
     ========================================================= */
  function drawLamp(ctx, o, time) {
    var px = Math.round(o.x * T), py = Math.round(o.y * T);
    var flick = 0.82 + 0.18 * Math.sin(time * 5.3 + px * 0.07);
    glow(ctx, px, py - 32, 74 * flick, 'rgba(255, 196, 96, 0.5)', 0.9);
    ellipseShadow(ctx, px, py, 8, 3, 0.3);
    R(ctx, '#2c3a3d', px - 2, py - 32, 4, 32);
    R(ctx, '#567070', px - 1, py - 31, 1, 29);
    R(ctx, '#2c3a3d', px - 5, py - 4, 10, 4);
    R(ctx, '#1e2a2d', px - 6, py - 41, 12, 3);
    poly(ctx, '#1e2a2d', [[px - 5, py - 41], [px, py - 46], [px + 5, py - 41]]);
    R(ctx, '#f8c968', px - 4, py - 40, 8, 8);
    R(ctx, '#fff3bd', px - 2, py - 39, 4, 5);
    R(ctx, '#d59039', px - 4, py - 32, 8, 2);
    R(ctx, '#2c3a3d', px - 5, py - 40, 1, 8);
    R(ctx, '#2c3a3d', px + 4, py - 40, 1, 8);
    R(ctx, '#f8c968', px - 4, py - 34, 8, 1);
    // kupu-kupu / kunang yang tertarik cahaya
    var fx = px + Math.sin(time * 0.8 + px) * 26, fy = py - 30 + Math.cos(time * 1.2 + px) * 14;
    glow(ctx, fx, fy, 5, 'rgba(255, 220, 130, 0.8)', 0.5 + 0.5 * Math.sin(time * 3 + px));
  }

  function drawBrazierFire(ctx, o, lit, time) {
    var px = Math.round(o.x * T), by = Math.round(o.y * T);
    // bara di mangkuk
    if (!lit) {
      glow(ctx, px, by - 32, 26, 'rgba(90, 150, 175, 0.24)', 0.7);
      R(ctx, '#1a2a34', px - 8, by - 36, 16, 3);
      R(ctx, '#3e6a7a', px - 5, by - 37, 8, 1);
      return;
    }
    var flick = 0.86 + 0.14 * Math.sin(time * 7 + px);
    glow(ctx, px, by - 48, 120 * flick, 'rgba(255, 178, 70, 0.55)', 0.95);
    glow(ctx, px, by - 44, 44 * flick, 'rgba(255, 232, 160, 0.85)', 1);
    // lidah api berlapis
    var h1 = 30 + Math.sin(time * 9 + px) * 4;
    poly(ctx, '#e2622f', [[px - 12, by - 33], [px - 9, by - 42], [px - 3, by - 40 - h1 * 0.55], [px + 2, by - 44 - h1 * 0.2], [px + 7, by - 40], [px + 12, by - 33]]);
    poly(ctx, '#f89a33', [[px - 8, by - 33], [px - 5, by - 44], [px, by - 42 - h1 * 0.6], [px + 4, by - 42], [px + 8, by - 33]]);
    poly(ctx, '#ffd873', [[px - 5, by - 33], [px - 2, by - 45], [px + 1, by - 40 - h1 * 0.45], [px + 4, by - 36], [px + 5, by - 33]]);
    poly(ctx, '#fff6d8', [[px - 2, by - 34], [px, by - 42], [px + 2, by - 34]]);
    // percikan
    for (var k = 0; k < 5; k++) {
      var ph = (time * (0.6 + k * 0.12) + k * 0.37) % 1;
      var sx = px + Math.sin(k * 2.1 + time * 1.4) * (8 + ph * 12);
      var sy = by - 44 - ph * 44;
      R(ctx, 'rgba(255, 216, 128,' + (1 - ph).toFixed(2) + ')', Math.round(sx), Math.round(sy), 2, 2);
    }
    // pantulan cahaya di lantai
    glow(ctx, px, by - 6, 60, 'rgba(255, 186, 92, 0.28)', 1);
  }

  function drawMoonflower(ctx, o, time) {
    var px = Math.round(o.x * T), py = Math.round(o.y * T);
    var pulse = 0.8 + 0.2 * Math.sin(time * 2.4);
    glow(ctx, px, py - 12, 44 * pulse, 'rgba(255, 250, 200, 0.55)', 0.9);
    ellipseShadow(ctx, px, py + 1, 10, 3, 0.28);
    R(ctx, '#3f7d55', px - 1, py - 11, 2, 12);
    R(ctx, '#4f9a68', px - 6, py - 6, 5, 2);
    R(ctx, '#3f7d55', px + 1, py - 8, 5, 2);
    // kelopak
    var cols = ['#fffbe2', '#fff1ae', '#ffe58a'];
    for (var i = 0; i < 6; i++) {
      var a = i / 6 * TAU + Math.sin(time * 0.6) * 0.08;
      var ex = px + Math.cos(a) * 7, ey = py - 16 + Math.sin(a) * 5;
      R(ctx, cols[i % 3], Math.round(ex) - 2, Math.round(ey) - 2, 4, 4);
    }
    R(ctx, '#ffd76c', px - 2, py - 18, 4, 4);
    R(ctx, '#fff8d6', px - 1, py - 17, 2, 2);
    // serbuk cahaya
    for (var k = 0; k < 4; k++) {
      var ph = (time * 0.35 + k * 0.25) % 1;
      var sx = px + Math.sin(k * 1.9 + time) * 14;
      var sy = py - 14 - ph * 26;
      R(ctx, 'rgba(255, 246, 190,' + (1 - ph).toFixed(2) + ')', Math.round(sx), Math.round(sy), 1, 1);
    }
  }

  function drawSpringFx(ctx, o, time) {
    var px = Math.round(o.x * T), py = Math.round(o.y * T);
    glow(ctx, px, py - 4, 46, 'rgba(130, 226, 236, 0.32)', 0.6 + 0.4 * Math.sin(time * 1.8));
    for (var k = 0; k < 5; k++) {
      var ph = (time * 0.28 + k * 0.2) % 1;
      R(ctx, 'rgba(200, 248, 250,' + (1 - ph).toFixed(2) + ')', Math.round(px - 14 + k * 7), Math.round(py - 2 - ph * 16), 2, 2);
    }
    // teratai bercahaya
    pixDisc(ctx, px + 18, py - 14, 5, '#3a8b72', 2);
    R(ctx, '#ffd88a', px + 16, py - 18, 4, 3);
    R(ctx, '#fff5d2', px + 17, py - 19, 2, 2);
  }

  function drawBarrier(ctx, env) {
    var map = env.map;
    var camX = env.camX, camY = env.camY, time = env.time;
    var b = map.barriers && map.barriers[0];
    if (!b || env.barrierOpen) return;
    ctx.save();
    ctx.translate(-(camX || 0), -(camY || 0));
    var x = b.x * T, y = b.y * T, w = b.w * T, h = b.h * T;
    if (b.kind === 'roots') {
      // akar-akar raksasa melintang jalan
      for (var i = 0; i < 8; i++) {
        var by = y + 6 + i * (h / 8);
        R(ctx, '#231e17', x + 2, by, w - 4, 12);
        R(ctx, '#4b3a28', x + 4, by + 1, w - 8, 7);
        R(ctx, '#6f5638', x + 8 + (i % 2) * 6, by + 1, w - 26, 2);
        R(ctx, '#2d4a37', x + (i % 3) * 5, by - 1, 10, 4);
        R(ctx, '#3f6a4c', x + 6 + ((i * 7) % 12), by - 2, 5, 2);
      }
      // sulur berpendar
      for (var k = 0; k < 6; k++) {
        var ph = (time * 0.35 + k * 0.17) % 1;
        R(ctx, 'rgba(160, 222, 178,' + (0.65 * (1 - ph)).toFixed(2) + ')', x + 6 + ((k * 5) % 20), y + 10 + ((k * 23 + Math.sin(time + k) * 8) % (h - 20)), 2, 2);
      }
      glow(ctx, x + w / 2, y + h / 2, 70, 'rgba(140, 200, 150, 0.18)', 0.7);
    } else {
      // dinding kabut suci
      var pulse = 0.7 + 0.3 * Math.sin(time * 2.2);
      glow(ctx, x + w / 2, y + h / 2, 110, 'rgba(120, 220, 232, 0.3)', pulse);
      for (var j = 0; j < 5; j++) {
        var yy = y + 3 + j * (h / 5);
        ctx.fillStyle = 'rgba(150, 232, 240,' + (0.16 + 0.08 * Math.sin(time * 2 + j)) + ')';
        ctx.fillRect(x + Math.sin(time * 1.3 + j) * 5, yy, w, 6);
        ctx.fillStyle = 'rgba(220, 250, 252,' + (0.13 + 0.07 * Math.sin(time * 1.7 + j * 2)) + ')';
        ctx.fillRect(x + 8 + Math.cos(time * 1.1 + j) * 8, yy + 2, w - 24, 2);
      }
      // relik bercahaya
      for (var r = 0; r < 4; r++) {
        var rx = x + 16 + r * (w - 32) / 3;
        var ry = y + h / 2 + Math.sin(time * 2.4 + r * 1.4) * 4;
        R(ctx, '#bff3f6', Math.round(rx), Math.round(ry), 3, 3);
      }
      // simbol bintang di tengah
      starShape(ctx, x + w / 2, y + h / 2, 6 + Math.sin(time * 2) * 1.2, 'rgba(210, 250, 252, 0.8)');
    }
    ctx.restore();
  }

  function drawGuideStar(ctx, gx, gy, time, color) {
    color = color || '#ffd875';
    var bob = Math.sin(time * 3) * 3;
    glow(ctx, gx, gy - 4 + bob, 26, 'rgba(255, 205, 105, 0.5)', 0.8);
    starShape(ctx, gx, gy - 4 + bob, 7, color);
    starShape(ctx, gx, gy - 4 + bob, 3, '#fff8dc');
    poly(ctx, color, [[gx - 4, gy + 8 + bob], [gx + 4, gy + 8 + bob], [gx, gy + 13 + bob]]);
  }

  /* Animasi riak air: hanya tile air yang terlihat. Daftar tile air
     sudah dihitung sekali di getMapInfo (urutan baris-mayor sama
     seperti pemindaian kotak tampilan sebelumnya). */
  function drawWaterFx(ctx, env) {
    var map = env.map;
    var tiles = env.mapInfo.water;
    var camX = env.camX, camY = env.camY, time = env.time;
    var tx0 = Math.max(0, Math.floor(camX / T)), tx1 = Math.min(map.w - 1, Math.floor((camX + VW) / T));
    var ty0 = Math.max(0, Math.floor(camY / T)), ty1 = Math.min(map.h - 1, Math.floor((camY + VH) / T));
    for (var i = 0; i < tiles.length; i++) {
      var tile = tiles[i];
      var tx = tile.tx, ty = tile.ty;
      if (tx < tx0 || tx > tx1 || ty < ty0 || ty > ty1) continue;
      var px = tile.px - camX, py = tile.py - camY;
      var wave = Math.sin(time * 2.2 + tx * 0.9 + ty * 0.7);
      var ox = Math.round(((time * 9 + tx * 13 + ty * 7) % 24));
      ctx.fillStyle = 'rgba(210, 248, 250, 0.34)';
      ctx.fillRect(px + ox, py + 6 + ((tx + ty) % 2) * 4, 7, 1);
      ctx.fillStyle = 'rgba(230, 252, 252, 0.22)';
      ctx.fillRect(px + 24 - ox, py + 17 + (ty % 2) * 3, 5, 1);
      if (wave > 0.7) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
        ctx.fillRect(px + 10 + (tx * 5) % 10, py + 26, 2, 2);
      }
    }
  }

  function drawWorldFireflies(ctx, env) {
    var th = env.th;
    var flies = env.mapInfo.flies;
    if (!flies.length) return;
    var camX = env.camX, camY = env.camY, time = env.time;
    for (var i = 0; i < flies.length; i++) {
      var f = flies[i];
      var x = f.bx + Math.sin(time * f.spX + f.i) * 26;
      var y = f.by + Math.cos(time * f.spY + f.i * 1.7) * 16;
      if (x < camX - 12 || x > camX + VW + 12 || y < camY - 12 || y > camY + VH + 12) continue;
      var a = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(time * f.aSpeed + f.i * 2.3));
      var sx = x - camX, sy = y - camY;
      if (th.ambient === 'motes') {
        R(ctx, 'rgba(160, 232, 240,' + (a * 0.5).toFixed(2) + ')', Math.round(sx), Math.round(sy), 1, 1);
      } else {
        glow(ctx, sx, sy, f.r, 'rgba(255, 218, 110, 0.8)', a * 0.75);
        R(ctx, 'rgba(255, 248, 190,' + a.toFixed(2) + ')', Math.round(sx), Math.round(sy), 1, 1);
      }
    }
  }

  function drawFog(ctx, env) {
    var map = env.map;
    var th = env.th;
    var time = env.time;
    ctx.save();
    // lapisan kabut rendah
    ctx.fillStyle = th.fog;
    ctx.globalAlpha = 1;
    // pita kabut bergerak
    var strips = map.theme === 'village' ? 3 : 5;
    for (var i = 0; i < strips; i++) {
      var w = 180 + i * 46;
      var x = ((time * (8 + i * 3) + i * 230) % (VW + w * 2)) - w;
      var y = 210 + i * 26 + Math.sin(time * 0.4 + i) * 6;
      var grd = ctx.createLinearGradient(x, 0, x + w, 0);
      var a = (map.theme === 'village' ? 0.035 : 0.055) + i * 0.006;
      grd.addColorStop(0, 'rgba(190, 235, 225, 0)');
      grd.addColorStop(0.5, 'rgba(190, 235, 225,' + a + ')');
      grd.addColorStop(1, 'rgba(190, 235, 225, 0)');
      ctx.fillStyle = grd;
      ctx.fillRect(x, y, w, 22 + i * 4);
    }
    if (map.theme === 'temple') {
      ctx.fillStyle = 'rgba(130, 210, 225, 0.06)';
      ctx.fillRect(0, 250, VW, 110);
    }
    ctx.restore();
  }

  function drawGuideEffect(ctx, env) {
    var guide = env.info.guide;
    if (!guide || guide.map !== env.state.map) return;
    var gsx = guide.x - env.camX, gsy = guide.y - env.camY;
    if (gsx > -30 && gsx < VW + 30 && gsy > -40 && gsy < VH + 40) {
      drawGuideStar(ctx, Math.round(gsx), Math.round(gsy), env.time, guide.color || '#ffd875');
    }
  }

  function drawWorldTint(ctx, env) {
    if (env.theme === 'village') {
      var camX = env.camX, camY = env.camY;
      var vg = ctx.createRadialGradient(camX + VW * 0.78, camY + 40, 20, camX + VW * 0.78, camY + 40, 320);
      vg.addColorStop(0, 'rgba(255, 205, 130, 0.13)');
      vg.addColorStop(1, 'rgba(255, 205, 130, 0)');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, VW, VH);
    } else if (env.theme === 'temple') {
      ctx.fillStyle = 'rgba(40, 60, 130, 0.1)';
      ctx.fillRect(0, 0, VW, VH);
    }
  }

  function drawBubble(ctx, x, y, symbol, time, color) {
    var bob = Math.sin(time * 3.2 + x) * 2;
    var yy = y + bob;
    // gelembung bulat kecil
    ctx.fillStyle = 'rgba(8, 28, 27, 0.85)';
    ctx.fillRect(Math.round(x) - 8, Math.round(yy) - 8, 16, 16);
    ctx.fillRect(Math.round(x) - 6, Math.round(yy) - 10, 12, 20);
    ctx.fillRect(Math.round(x) - 10, Math.round(yy) - 6, 20, 12);
    ctx.fillStyle = color || '#ffd36c';
    ctx.fillRect(Math.round(x) - 1, Math.round(yy) - 5, 3, 7);
    ctx.fillRect(Math.round(x) - 1, Math.round(yy) + 4, 3, 2);
    // ekor gelembung
    poly(ctx, 'rgba(8, 28, 27, 0.85)', [[x - 3, yy + 9], [x + 3, yy + 9], [x, yy + 13]]);
    void symbol; void time;
  }
  S.drawBubble = drawBubble;

  /* =========================================================
     GAMBAR DUNIA
     ========================================================= */
  var cameraScratch = { x: 0, y: 0 };
  var envScratch = {
    map: null, mapId: '', mapInfo: null, th: null, theme: '',
    state: null, info: null, time: 0, camX: 0, camY: 0,
    barrierOpen: false, scale: 1
  };

  function readCamera(state, out) {
    var map = BF.maps[state.map];
    var camX = clamp(state.px - VW / 2, 0, map.w * T - VW);
    var camY = clamp(state.py - 196, 0, map.h * T - VH);
    out.x = Math.round(camX);
    out.y = Math.round(camY);
    return out;
  }

  S.getCamera = function (state) {
    return readCamera(state, { x: 0, y: 0 });
  };

  S.worldToScreen = function (state, wx, wy) {
    var cam = S.getCamera(state);
    return { x: wx - cam.x, y: wy - cam.y };
  };

  function runWorldEffect(name, ctx, env) {
    var fn = effectFn(name);
    if (!fn) {
      warnOnce('world-effect:' + name, 'Efek dunia "' + name + '" tidak terdaftar; dilewati. Daftarkan lewat BF.Render.registerEffect(nama, fungsi).');
      return;
    }
    fn(ctx, env);
  }

  function drawNpcActor(ctx, actor, env) {
    var n = actor.n;
    var camX = env.camX, camY = env.camY;
    // bayangan & sprite
    ctx.save();
    ctx.fillStyle = 'rgba(4, 16, 15, 0.32)';
    ctx.beginPath();
    ctx.ellipse(n.x - camX, n.y - camY - 1, 12, 4.5, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    BF.Art.drawPerson(ctx, n.x - camX, n.y - camY, n.look, n.dir, 0, 2);
    var marks = env.info.npcMarks;
    if (marks && marks[actor.id]) {
      var mark = marks[actor.id];
      if (mark === 'quest') drawGuideStar(ctx, Math.round(n.x - camX), Math.round(n.y - camY - 68), env.time);
      else if (mark === 'talk') drawBubble(ctx, Math.round(n.x - camX), Math.round(n.y - camY - 70), '!', env.time, '#ffd36c');
    }
  }

  function drawWorldHero(ctx, state, env, hx, hy) {
    ctx.save();
    ctx.fillStyle = 'rgba(4, 16, 15, 0.34)';
    ctx.beginPath();
    ctx.ellipse(hx, hy - 1, 12, 4.5, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    var info = env.info;
    // cahaya lentera kecil dari tas
    if (info.lamp) {
      var lgf = 0.75 + 0.25 * Math.sin(env.time * 3.3);
      glow(ctx, hx + 1, hy - 22, 30 * lgf, 'rgba(255, 200, 100, 0.34)', 0.8);
    }
    var walking = !!info.walking;
    var frame = walking ? (Math.floor(info.animTime * 9) % 4) : 0;
    BF.Art.drawHero(ctx, hx, hy, state.dir, frame, 2);
  }

  S.drawWorld = function (ctx, state, time, info) {
    var map = BF.maps[state.map];
    if (!map) return;
    info = info || {};
    var mapInfo = getMapInfo(state.map);
    if (!mapInfo) return;
    var th = mapInfo.th;
    var cam = readCamera(state, cameraScratch);
    var camX = cam.x, camY = cam.y;

    // Backing store mengikuti RENDER_SCALE; seluruh gambar di bawah
    // memakai koordinat logika 640x360 lewat transform ini.
    var render = renderer();
    if (render && render.ensure) render.ensure(ctx.canvas, 'world');
    var scale = (ctx.canvas && ctx.canvas.width > 0) ? ctx.canvas.width / VW : 1;
    if (!(scale > 0)) scale = 1;

    ctx.save();
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, VW, VH);

    var mapCanvas = S.getMapCanvas(state.map, scale);
    if (mapCanvas) ctx.drawImage(mapCanvas, camX * scale, camY * scale, VW * scale, VH * scale, 0, 0, VW, VH);

    // env dipakai ulang tiap bingkai; handler tidak boleh menyimpannya.
    var env = envScratch;
    env.map = map;
    env.mapId = state.map;
    env.mapInfo = mapInfo;
    env.th = th;
    env.theme = map.theme;
    env.state = state;
    env.info = info;
    env.time = time;
    env.camX = camX;
    env.camY = camY;
    env.barrierOpen = BF.isBarrierOpen(state.map, state);
    env.scale = scale;

    // urutan efek dunia sama dengan sebelumnya
    runWorldEffect('world.water', ctx, env);
    runWorldEffect('world.barrier', ctx, env);

    // aktor (efek objek + NPC) sudah terurut kedalaman; hero disisipkan
    // pada posisi y yang sama seperti saat masih di-sort tiap bingkai.
    var actors = mapInfo.actors;
    var heroX = state.px - camX, heroY = state.py - camY;
    var heroDepth = state.py + 0.1;
    var heroDrawn = false;
    for (var i = 0; i < actors.length; i++) {
      var actor = actors[i];
      if (!heroDrawn && actor.y > heroDepth) {
        drawWorldHero(ctx, state, env, heroX, heroY);
        heroDrawn = true;
      }
      if (actor.kind === 'npc') {
        var sx = actor.n.x - camX, sy = actor.n.y - camY;
        if (sx < -60 || sx > VW + 60 || sy < -90 || sy > VH + 60) continue;
        drawNpcActor(ctx, actor, env);
      } else {
        // efek objek digambar dalam koordinat dunia
        var active = actor.active;
        if (active && !active(actor.o, env)) continue;
        var drawEffect = actor.fn;
        ctx.save();
        ctx.translate(-camX, -camY);
        drawEffect(ctx, actor.o, env);
        ctx.restore();
      }
    }
    if (!heroDrawn) drawWorldHero(ctx, state, env, heroX, heroY);

    // kunang-kunang, spidol pemandu, kabut, semburat warna
    runWorldEffect('world.fireflies', ctx, env);
    runWorldEffect('world.guide', ctx, env);
    runWorldEffect('world.fog', ctx, env);
    runWorldEffect('world.tint', ctx, env);

    ctx.restore();
  };

  /* =========================================================
     LATAR PERTARUNGAN
     ========================================================= */
  function drawBattleBg(ctx, bgKey, time, fx) {
    var banks = BF.BATTLE_BG || {};
    var bg = banks[bgKey];
    if (!bg) {
      bg = banks.forest;
      if (bg) warnOnce('battle-bg:' + bgKey, 'Latar pertarungan "' + bgKey + '" tidak dikenal; memakai "forest". Tambahkan di BF.BATTLE_BG (data game).');
    }
    if (!bg) {
      warnOnce('battle-bg:missing', 'Data latar pertarungan (BF.BATTLE_BG) tidak tersedia; latar dilewati.');
      return;
    }
    var horizon = 196;
    ctx.save();
    // langit
    var sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, bg.top);
    sky.addColorStop(0.6, bg.mid);
    sky.addColorStop(1, bg.horizon);
    ctx.fillStyle = sky;
    ctx.fillRect(-10, -10, VW + 20, horizon + 10);
    // bintang halus
    for (var i = 0; i < 26; i++) {
      var sx = Math.floor(hash(i * 2.7, 1.3) * VW), sy = Math.floor(hash(i * 1.9, 4.1) * 110);
      var tw = 0.3 + 0.6 * (0.5 + 0.5 * Math.sin(time * (0.7 + hash(i, 9)) + i));
      ctx.fillStyle = 'rgba(255, 244, 214,' + tw.toFixed(2) + ')';
      ctx.fillRect(sx, sy, hash(i, 3) > 0.82 ? 2 : 1, hash(i, 3) > 0.82 ? 2 : 1);
    }
    // bulan / surya
    var sunX = bgKey === 'boss' ? 336 : 350, sunY = bgKey === 'boss' ? 118 : 128;
    glow(ctx, sunX, sunY, bgKey === 'boss' ? 120 : 96, bg.accent, 0.45);
    if (bgKey === 'boss') {
      // gerhana gelap
      ctx.fillStyle = bg.accent;
      ctx.beginPath(); ctx.arc(sunX, sunY, 30, 0, TAU); ctx.fill();
      ctx.fillStyle = '#191026';
      ctx.beginPath(); ctx.arc(sunX + 5, sunY - 4, 28, 0, TAU); ctx.fill();
    } else {
      pixDisc(ctx, sunX, sunY, bgKey === 'temple' ? 24 : 28, bgKey === 'temple' ? 'rgba(196, 240, 244, 0.75)' : 'rgba(255, 224, 154, 0.8)', 4);
    }
    // awan / kabut langit
    for (var c = 0; c < 5; c++) {
      var cx = ((time * (4 + c) + c * 130) % (VW + 180)) - 90;
      var cy = 92 + c * 18;
      ctx.fillStyle = 'rgba(255, 240, 215, ' + (bgKey === 'boss' ? 0.06 : 0.09) + ')';
      ctx.fillRect(cx, cy, 120 - c * 10, 4);
      ctx.fillRect(cx + 18, cy + 5, 88 - c * 10, 3);
      ctx.fillRect(cx - 24, cy + 3, 46, 3);
    }
    // gunung / atap jauh
    poly(ctx, bgKey === 'temple' ? '#122c3c' : bgKey === 'boss' ? '#0d0a1c' : '#0d3038', [[0, horizon], [0, 150], [40, 138], [72, 156], [108, 132], [146, 158], [190, 142], [228, 160], [270, 148], [300, 158], [350, 140], [392, 160], [430, 150], [470, 162], [520, 144], [560, 158], [600, 146], [640, 156], [640, horizon]]);
    poly(ctx, bgKey === 'temple' ? '#0a1d2b' : bgKey === 'boss' ? '#080612' : '#082428', [[0, horizon], [0, 174], [48, 166], [96, 178], [152, 168], [204, 180], [260, 172], [330, 182], [408, 170], [470, 180], [530, 172], [590, 182], [640, 174], [640, horizon]]);

    // siluet khas
    if (bgKey === 'forest') {
      for (var f = 0; f < 12; f++) {
        var tx = 20 + f * 56 + (f % 2) * 12;
        var tht = 62 + (f % 3) * 20;
        R(ctx, '#0b2a2c', tx, horizon - tht * 0.45, 5, tht * 0.45 + 12);
        for (var l = 0; l < 4; l++) {
          var lw = 34 - l * 6, ly = horizon - tht + l * 14;
          poly(ctx, f % 2 ? '#0d3333' : '#0f3b38', [[tx + 2, ly], [tx + 2 - lw / 2, ly + 22], [tx + 2 + lw / 2, ly + 22]]);
        }
      }
      // tiang cahaya
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      var lg = ctx.createLinearGradient(300, 0, 470, horizon);
      lg.addColorStop(0, 'rgba(255, 216, 140, 0.14)');
      lg.addColorStop(1, 'rgba(255, 216, 140, 0)');
      ctx.fillStyle = lg;
      poly(ctx, 'rgba(255, 216, 140, 0.08)', [[350, 30], [420, 30], [520, horizon + 20], [250, horizon + 20]]);
      ctx.restore();
    } else if (bgKey === 'temple') {
      for (var c2 = 0; c2 < 6; c2++) {
        var px2 = 34 + c2 * 110;
        R(ctx, '#0b1f2e', px2, 78, 24, horizon - 70);
        R(ctx, '#143447', px2 + 4, 78, 6, horizon - 80);
        R(ctx, '#0b1f2e', px2 - 6, 70, 36, 9);
        R(ctx, '#1d465c', px2 - 3, 70, 30, 3);
        R(ctx, '#183b50', px2 + 24, 74, 4, horizon - 68);
        R(ctx, '#0a1b28', px2 - 8, horizon - 8, 40, 10);
        R(ctx, '#2a5c72', px2 + 2, 22, 20, 5);
        R(ctx, '#0b1f2e', px2 + 8, 26, 8, 48);
      }
      // lengkungan
      for (var ar = 0; ar < 3; ar++) {
        var ax = 136 + ar * 190;
        ctx.strokeStyle = 'rgba(22, 58, 78, 0.9)';
        ctx.lineWidth = 12;
        ctx.beginPath();
        ctx.arc(ax, 106, 82, Math.PI, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(62, 130, 152, 0.5)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(ax, 106, 76, Math.PI, Math.PI * 2);
        ctx.stroke();
      }
    } else if (bgKey === 'boss') {
      // menara & pilar ungu
      for (var p = 0; p < 4; p++) {
        var bxp = 40 + p * 172;
        R(ctx, '#0d0a1c', bxp, 54, 34, horizon - 48);
        poly(ctx, '#0d0a1c', [[bxp - 10, 58], [bxp + 17, 26], [bxp + 44, 58]]);
        R(ctx, '#1b1435', bxp + 6, 80, 6, horizon - 80);
        R(ctx, '#ffb95c', bxp + 14, 124, 4, 7);
        R(ctx, '#241b47', bxp + 22, 104, 4, 12);
      }
      // rantai samar
      ctx.strokeStyle = 'rgba(60, 46, 100, 0.75)';
      ctx.lineWidth = 2;
      for (var ch = 0; ch < 3; ch++) {
        ctx.beginPath();
        ctx.moveTo(80 + ch * 40, 150);
        ctx.quadraticCurveTo(240 + ch * 30, 120 + ch * 8, 400 + ch * 20, 160);
        ctx.stroke();
      }
    }

    // tanah
    var grd = ctx.createLinearGradient(0, horizon, 0, VH);
    grd.addColorStop(0, bg.horizon);
    grd.addColorStop(0.1, bg.ground);
    grd.addColorStop(1, bg.ground2);
    ctx.fillStyle = grd;
    ctx.fillRect(-10, horizon, VW + 20, VH - horizon + 10);
    R(ctx, bg.ground, -10, horizon - 2, VW + 20, 4);
    R(ctx, 'rgba(255, 236, 196, 0.18)', -10, horizon - 3, VW + 20, 1);

    // lintasan tanah
    for (var k = 0; k < 14; k++) {
      var gx = 40 + k * 44 + (k % 2) * 14;
      var gy = horizon + 16 + (k % 4) * 20;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.13)';
      ctx.fillRect(gx, gy, 30 + (k % 3) * 12, 2);
    }
    // rumput / kerikil
    for (var q = 0; q < 40; q++) {
      var qx = Math.floor(hash(q * 2.3, 7.7) * VW), qy = horizon + 8 + Math.floor(hash(q * 4.1, 1.9) * 120);
      ctx.fillStyle = q % 3 === 0 ? 'rgba(255, 240, 200, 0.16)' : 'rgba(0, 0, 0, 0.2)';
      ctx.fillRect(qx, qy, 2, 2);
      if (q % 4 === 0) {
        ctx.fillStyle = bg.ground2;
        ctx.fillRect(qx, qy - 5, 1, 5);
        ctx.fillRect(qx + 2, qy - 4, 1, 4);
      }
    }
    // lingkaran bawah musuh
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.beginPath();
    ctx.ellipse(330, 291, 104, 17, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 224, 164, 0.08)';
    ctx.beginPath();
    ctx.ellipse(330, 291, 80, 11, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    // partikel
    for (var pt = 0; pt < 18; pt++) {
      var pxp = (hash(pt * 2.9, 3.3) * VW + time * (6 + (pt % 5) * 3)) % VW;
      var pyp = horizon - 40 + hash(pt * 3.7, 9.1) * 140 + Math.sin(time * 0.9 + pt) * 8;
      var pa = 0.25 + 0.5 * (0.5 + 0.5 * Math.sin(time * 1.3 + pt * 1.7));
      ctx.fillStyle = (bgKey === 'temple' ? 'rgba(168, 235, 245,' : 'rgba(255, 226, 150,') + pa.toFixed(2) + ')';
      var ps = pt % 5 === 0 ? 2 : 1;
      ctx.fillRect(Math.round(pxp), Math.round(pyp), ps, ps);
    }
    ctx.restore();
    void fx;
  }

  S.drawBattle = function (ctx, b, time) {
    if (!b) return;
    var def = b.def, e = b.enemy;
    var fx = b.fx;
    // Backing store mengikuti RENDER_SCALE; arena tetap logika 640x360.
    var render = renderer();
    if (render && render.ensure) render.ensure(ctx.canvas, 'world');
    var viewScale = (ctx.canvas && ctx.canvas.width > 0) ? ctx.canvas.width / VW : 1;
    if (!(viewScale > 0)) viewScale = 1;
    ctx.save();
    ctx.setTransform(viewScale, 0, 0, viewScale, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, VW, VH);
    ctx.save();
    var sh = fx.shake || 0;
    if (sh > 0) ctx.translate((Math.random() - 0.5) * sh * 10, (Math.random() - 0.5) * sh * 6);
    drawBattleBg(ctx, def.bg, time, fx);

    // musuh
    var deadProgress = e.hp <= 0 && b.deadAt ? clamp((performance.now() - b.deadAt) / 900, 0, 1) : 0;
    var alpha = 1 - deadProgress;
    var rise = deadProgress * 46;
    if (alpha > 0.01) {
      var meta = BF.Art.ENEMY_METRICS[def.sprite] || { w: 40, h: 40 };
      var scale = b.enemyScale || 4.2;
      var baseY = 289;
      ctx.save();
      ctx.globalAlpha = alpha;
      var ex = 330 + Math.sin(time * 0.9 + 1) * 3;
      var ey = baseY - rise;
      // bayangan di tanah ikut memudar
      ctx.save();
      ctx.globalAlpha = alpha * 0.36;
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.ellipse(ex, 291, Math.max(36, meta.w * scale * 0.32), 12, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
      var shakeX = 0;
      if (fx.enemyShake > 0) shakeX = (Math.random() - 0.5) * fx.enemyShake * 16;
      var isEnraged = !!(e.phase2 || e.enraged);
      BF.Art.drawEnemy(ctx, def.sprite, ex + shakeX, ey, scale, time, {
        flash: fx.enemyFlash, phase2: isEnraged, bob: deadProgress > 0 ? false : true
      });
      ctx.restore();
    }
    // musuh tambahan di lantai untuk bos (partikel)
    if (def.boss && alpha > 0.01) {
      var col = def.finalBoss ? (e.phase2 ? 'rgba(255, 150, 96,' : 'rgba(140, 110, 235,') : 'rgba(150, 210, 220,';
      for (var i = 0; i < 10; i++) {
        var ph = (time * 0.5 + i * 0.1) % 1;
        var ang = i * 2.4 + time * 0.3;
        var rr = 70 + ph * 58;
        glow(ctx, 330 + Math.cos(ang) * rr, 290 - ph * 26, 11, col + (0.5 * (1 - ph)).toFixed(2) + ')', 1);
      }
    }
    ctx.restore();

    // sosok Nara di kiri bawah
    if (!(b.noHero)) {
      ctx.save();
      ctx.globalAlpha = 0.96;
      var heroShake = fx.playerFlash > 0 ? (Math.random() - 0.5) * fx.playerFlash * 8 : 0;
      BF.Art.drawHero(ctx, 112 + heroShake, 299, 3, 0, 4.2);
      ctx.restore();
      // bayangan di bawah (ditutup UI bawah)
    }
    // kilatan saat pemain terkena
    if (fx.playerFlash > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(255, 90, 70,' + (fx.playerFlash * 0.16).toFixed(3) + ')';
      ctx.fillRect(0, 0, VW, VH);
      ctx.restore();
    }
    if (fx.enemyFlash > 0.2) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(255, 240, 200,' + ((fx.enemyFlash - 0.2) * 0.22).toFixed(3) + ')';
      ctx.fillRect(0, 0, VW, VH);
      ctx.restore();
    }

    // angka mengambang
    if (b.popups && b.popups.length) {
      var now = performance.now();
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (var p = 0; p < b.popups.length; p++) {
        var pop = b.popups[p];
        var prog = (now - pop.born) / pop.life;
        if (prog >= 1) continue;
        var ease = 1 - Math.pow(1 - prog, 3);
        var px = pop.x + Math.sin(prog * 6 + p) * 5;
        var py = pop.y - ease * 38;
        var scalePop = prog < 0.14 ? 1.4 - prog * 2.8 : 1;
        var alphaPop = prog > 0.72 ? 1 - (prog - 0.72) / 0.28 : 1;
        ctx.globalAlpha = alphaPop;
        ctx.font = '900 ' + Math.round((pop.size || 22) * scalePop) + 'px "Segoe UI", Verdana, sans-serif';
        ctx.lineWidth = 5;
        ctx.strokeStyle = 'rgba(6, 18, 20, 0.92)';
        ctx.strokeText(pop.text, px, py);
        ctx.fillStyle = pop.color || '#ffe07e';
        ctx.fillText(pop.text, px, py);
      }
      ctx.restore();
    }

    // kilau atas
    ctx.save();
    ctx.fillStyle = 'rgba(4, 14, 18, 0.18)';
    ctx.fillRect(0, 0, VW, 2);
    ctx.restore();

    // buang popup tua
    if (b.popups && b.popups.length > 10) {
      var now2 = performance.now();
      b.popups = b.popups.filter(function (pp) { return now2 - pp.born < pp.life; });
    }
    ctx.restore();
  };

  S.addPopup = function (b, text, x, y, color, size, life) {
    if (!b.popups) b.popups = [];
    b.popups.push({ text: text, x: x, y: y, color: color || '#ffe07e', size: size || 22, born: performance.now(), life: life || 900 });
  };

  /* =========================================================
     REGISTRASI HANDLER BAWAAN
     Handler di bawah menggantikan percabangan tipe lama. Untuk
     menambah konten:
       - Tile baru: BF.Render.registerTile(karakter, fn). Handler:
         fn(ctx, map, x, y, th); panggil BF.Scenes.clearCache()
         bila mendaftar langsung tanpa lewat BF.Render.
       - Objek baru: BF.Render.registerObject('tipe', { draw, effect, active }).
         draw(ctx, objek, map, th) dibakar sekali ke cache peta.
         effect(ctx, objek, env) digambar tiap bingkai dalam koordinat
         dunia. active(objek, env) opsional; bila false, efek dilewati
         bingkai itu (contoh: bunga bulan yang sudah dipetik).
         env = { map, mapId, mapInfo, th, theme, state, info, time,
         camX, camY, barrierOpen, scale }; jangan menyimpan env.
       - Efek baru: BF.Render.registerEffect('nama', fn). Efek dunia
         dipanggil fn(ctx, env); efek objek fn(ctx, objek, env).
     Peta baru cukup ditambahkan di data peta (js/data/world.js atau modul
     js/data/*.js; BF.buildMaps) dengan theme yang terdaftar di
     BF.THEMES. Tema tak dikenal -> village. Tipe tak dikenal ->
     dilewati + console.warn sekali.
     ========================================================= */

  // --- tile ---
  defineTile('T', function (ctx, map, x, y, th) {
    var px = x * T, py = y * T;
    drawGrass(ctx, px, py, x, y, th, ',');
    drawTree(ctx, px + 16, py + 29, th, x, y);
  });
  defineTile(',', function (ctx, map, x, y, th) { drawGrass(ctx, x * T, y * T, x, y, th, ','); });
  defineTile('*', function (ctx, map, x, y, th) { drawGrass(ctx, x * T, y * T, x, y, th, '*'); });
  defineTile('p', function (ctx, map, x, y, th) { drawPath(ctx, x * T, y * T, x, y, th, map.grid); });
  defineTile('s', function (ctx, map, x, y, th) { drawPlaza(ctx, x * T, y * T, x, y, th); });
  defineTile('w', function (ctx, map, x, y, th) { drawWater(ctx, x * T, y * T, x, y, th); });
  defineTile('b', function (ctx, map, x, y, th) { drawBridge(ctx, x * T, y * T, x, y, th); });
  defineTile('#', function (ctx, map, x, y, th) { drawWall(ctx, x * T, y * T, x, y, th); });
  defineTile('c', function (ctx, map, x, y, th) { drawCarpet(ctx, x * T, y * T, x, y, th); });
  defineTile('x', function (ctx, map, x, y, th) {
    var px = x * T, py = y * T;
    if (map.theme === 'temple') drawPlaza(ctx, px, py, x, y, th);
    else drawGrass(ctx, px, py, x, y, th, ',');
  });

  // --- objek (draw = dibakar ke cache; effect = overlay tiap bingkai) ---
  defineObject('house', { draw: function (ctx, o, map, th) { drawHouse(ctx, o, th); } });
  defineObject('well', { draw: function (ctx, o) { drawWell(ctx, o); } });
  defineObject('sign', { draw: function (ctx, o) { drawSign(ctx, o); } });
  defineObject('crate', { draw: function (ctx, o) { drawCrate(ctx, o); } });
  defineObject('barrel', { draw: function (ctx, o) { drawBarrel(ctx, o); } });
  defineObject('pillar', { draw: function (ctx, o) { drawPillar(ctx, o); } });
  defineObject('statue', { draw: function (ctx, o) { drawStatue(ctx, o); } });
  defineObject('throne', { draw: function (ctx, o) { drawThrone(ctx, o); } });
  defineObject('brazier', { draw: function (ctx, o) { drawBrazierBase(ctx, o); }, effect: 'object.brazier' });
  defineObject('spring', { draw: function (ctx, o) { drawSpringBase(ctx, o); }, effect: 'object.spring' });
  defineObject('lamp', { effect: 'object.lamp' });
  defineObject('moonflower', {
    effect: 'object.moonflower',
    // Bunga yang sudah dipetik tidak digambar (dan tidak diberi translate),
    // sama seperti perilaku lama yang tidak memasukkannya ke daftar gambar.
    active: function (o, env) { return !env.info.hasFlower; }
  });
  // Dekorasi yang sejak awal tidak punya gambar khusus: didaftarkan
  // sebagai no-op agar data lama tidak memicu peringatan.
  defineObject('fireflies', {});
  defineObject('stump', {});

  // --- efek objek ---
  defineEffect('object.lamp', function (ctx, o, env) { drawLamp(ctx, o, env.time); });
  defineEffect('object.brazier', function (ctx, o, env) {
    var flags = env.info.flags;
    var lit = o.id === 'brazier1' ? !!(flags && flags.brazier1) : !!(flags && flags.brazier2);
    drawBrazierFire(ctx, o, lit, env.time);
  });
  defineEffect('object.moonflower', function (ctx, o, env) {
    if (!env.info.hasFlower) drawMoonflower(ctx, o, env.time);
  });
  defineEffect('object.spring', function (ctx, o, env) { drawSpringFx(ctx, o, env.time); });

  // --- efek dunia (urutan pemanggilan ada di drawWorld) ---
  defineEffect('world.water', drawWaterFx);
  defineEffect('world.barrier', drawBarrier);
  defineEffect('world.fireflies', drawWorldFireflies);
  defineEffect('world.guide', drawGuideEffect);
  defineEffect('world.fog', drawFog);
  defineEffect('world.tint', drawWorldTint);
})();
