/* =========================================================
   BINTANG FAJAR — lapisan render bersama
   Mengatur resolusi backing store (skala), registry handler
   tile/objek/efek/musuh, dan peringatan sekali-jalan.
   Tidak menggambar apa pun; seni tetap di art.js & scenes.js.

   URUTAN MUAT yang disarankan: config.js (opsional) -> data game
   -> audio.js -> render.js -> art.js -> scenes.js -> game.js.
   render.js wajib dimuat sebelum art.js & scenes.js; config.js
   harus sudah ada sebelum BF.Render.init() dipanggil.

   API UNTUK config.js / game.js
   -----------------------------
   BF.Config (opsional, dibaca ulang setiap kali):
     VIEW_W = 640, VIEW_H = 360, TILE = 32     (ukuran logika dunia)
     TITLE_W = 1280, TITLE_H = 720             (ukuran logika judul)
     RENDER_SCALE = 1   -> backing dunia/tempur 640x360; 2 -> 1280x720
     TITLE_SCALE  = 1   -> backing judul 1280x720; 2 -> 2560x1440
     PORTRAIT_SCALE = 1 -> #dialogue-portrait 160x160; 2 -> 320x320
   Semua skala dibulatkan ke rentang 1..4; pecahan tidak disarankan
   (gunakan bilangan bulat agar piksel tetap tajam). Nilai tidak valid
   jatuh ke 1. Tata letak CSS TIDAK diubah: hanya atribut width/height
   canvas (backing store) yang diubah, CSS tetap menskalakan tampilannya.

   BF.Render.init()   Panggil SEKALI dari init() game.js (atau segera
                      setelah config.js dimuat). Aman dipanggil sebelum
                      DOM siap: bila document masih "loading", pemanggilan
                      diulang otomatis pada DOMContentLoaded. Idempoten;
                      memanggil ulang setelah mengubah Config akan
                      menyesuaikan canvas dan membersihkan cache peta.
                      Mengatur #world-canvas, #battle-canvas,
                      #title-canvas, dan #dialogue-portrait.
                      Mengembalikan true bila minimal satu canvas ada.
   BF.Render.ensure(canvas, kind)
                      Menyesuaikan backing satu canvas sesuai Config.
                      kind: 'world' | 'battle' (640x360), 'title'
                      (1280x720), 'portrait' (ukuran dasar = ukuran
                      canvas saat pertama kali di-ensure). Dipanggil
                      otomatis oleh drawWorld/drawBattle/drawTitle/
                      drawPortrait, jadi game.js tidak wajib memanggil
                      init() agar default 1 tetap bekerja; init()
                      diperlukan agar PORTRAIT_SCALE dan ukuran awal
                      semua canvas serempak. Mengembalikan skala aktual.
   BF.Render.getWorldScale() / getTitleScale() / getPortraitScale()
                      Skala efektif saat ini (1..4).

   REGISTRY (untuk menambah konten tanpa mengubah mesin render)
   -------------------------------------------------------------
   BF.Render.registerTile(ch, fn)
     fn(ctx, map, x, y, th) menggambar satu tile pada cache peta.
   BF.Render.registerObject(type, { draw: fn, effect: namaAtauFn, active: fn })
     draw(ctx, objek, map, th)  -> dibakar sekali ke cache peta.
     effect(ctx, objek, env)    -> digambar tiap frame (diurutkan menurut
                                   kedalaman y; env lihat scenes.js).
     active(objek, env)         -> opsional; bila mengembalikan false,
                                   efek objek dilewati pada bingkai itu
                                   (dipakai bunga bulan yang sudah dipetik).
     Cukup salah satu; objek tanpa keduanya dianggap dekorasi no-op.
   BF.Render.registerEffect(name, fn)
     Efek dunia: fn(ctx, env). Efek objek: fn(ctx, objek, env).
     Nama bawaan: 'world.water', 'world.barrier', 'world.fireflies',
     'world.guide', 'world.fog', 'world.tint', 'object.lamp',
     'object.brazier', 'object.moonflower', 'object.spring'.
   BF.Render.registerEnemy(sprite, fn)
     fn(ctx, time, opts) dalam koordinat sprite (lihat ENEMY_DRAW di
     art.js). Tambahkan juga metrik di BF.Art.ENEMY_METRICS dan data
     musuh (js/data/enemies.js dan js/data/*.js).
   Mendaftarkan tile/objek/efek otomatis memanggil BF.Scenes.clearCache()
   bila scenes.js sudah dimuat, sehingga cache dan daftar aktor dibangun
   ulang pada bingkai berikutnya. Tipe tile/objek/efek/musuh yang tidak
   terdaftar tidak melempar error: digambar dilewati/diganti dan
   console.warn dipanggil sekali per kunci.
   ========================================================= */
(function () {
  'use strict';

  var BF = (window.BF = window.BF || {});
  var R = (BF.Render = BF.Render || {});
  var MAX_SCALE = 4;
  var deferred = false;

  function cfg() { return BF.Config || {}; }
  function byId(id) { return typeof document !== 'undefined' ? document.getElementById(id) : null; }
  function num(value, fallback) {
    var n = Number(value);
    return (isFinite(n) && n > 0) ? n : fallback;
  }
  function clampScale(value) {
    var n = (typeof value === 'number') ? value : parseFloat(value);
    if (!isFinite(n) || n < 1) return 1;
    return Math.min(MAX_SCALE, n);
  }
  function scaleOf(kind) {
    var c = cfg();
    var v;
    if (kind === 'title') v = c.TITLE_SCALE !== undefined ? c.TITLE_SCALE : BF.TITLE_SCALE;
    else if (kind === 'portrait') v = c.PORTRAIT_SCALE !== undefined ? c.PORTRAIT_SCALE : BF.PORTRAIT_SCALE;
    else v = c.RENDER_SCALE !== undefined ? c.RENDER_SCALE : BF.RENDER_SCALE;
    return clampScale(v);
  }

  /* ---------- Skala & backing store ---------- */
  R.getScale = function (kind) { return scaleOf(kind); };
  R.getWorldScale = function () { return scaleOf('world'); };
  R.getTitleScale = function () { return scaleOf('title'); };
  R.getPortraitScale = function () { return scaleOf('portrait'); };

  R.ensure = function (canvas, kind) {
    if (!canvas || typeof canvas.getContext !== 'function') return 0;
    kind = kind || 'world';
    var c = cfg();
    var bw, bh, s;
    if (kind === 'title') {
      bw = num(c.TITLE_W || BF.TITLE_W, 1280);
      bh = num(c.TITLE_H || BF.TITLE_H, 720);
      s = scaleOf('title');
    } else if (kind === 'portrait') {
      // Ukuran dasar disimpan dari canvas asli; dipakai untuk semua skala.
      if (!canvas.__bfBase) {
        canvas.__bfBase = { w: canvas.width || 160, h: canvas.height || 160 };
      }
      bw = canvas.__bfBase.w;
      bh = canvas.__bfBase.h;
      s = scaleOf('portrait');
    } else {
      bw = num(c.VIEW_W || BF.VIEW_W, 640);
      bh = num(c.VIEW_H || BF.VIEW_H, 360);
      s = scaleOf('world');
    }
    var w = Math.max(1, Math.round(bw * s));
    var h = Math.max(1, Math.round(bh * s));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      var ctx = canvas.getContext('2d');
      if (ctx) ctx.imageSmoothingEnabled = false;
    }
    return canvas.width / bw;
  };

  R.init = function () {
    if (typeof document === 'undefined') return false;
    if (document.readyState === 'loading' && !deferred) {
      deferred = true;
      document.addEventListener('DOMContentLoaded', function () {
        deferred = false;
        R.init();
      });
    }
    var changed = false;
    function fit(canvas, kind) {
      if (!canvas) return;
      var w = canvas.width, h = canvas.height;
      R.ensure(canvas, kind);
      if (canvas.width !== w || canvas.height !== h) changed = true;
    }
    var world = byId('world-canvas');
    var battle = byId('battle-canvas');
    var title = byId('title-canvas');
    var portrait = byId('dialogue-portrait');
    fit(world, 'world');
    fit(battle, 'world');
    fit(title, 'title');
    fit(portrait, 'portrait');
    R.scales = {
      world: scaleOf('world'),
      title: scaleOf('title'),
      portrait: scaleOf('portrait')
    };
    R.ready = !!(world || battle || title || portrait);
    if (changed && BF.Scenes && typeof BF.Scenes.clearCache === 'function') BF.Scenes.clearCache();
    return R.ready;
  };

  /* ---------- Peringatan ---------- */
  var warned = Object.create(null);
  R.warn = function (message) {
    if (typeof console !== 'undefined' && console.warn) console.warn('[Bintang Fajar] ' + message);
  };
  R.warnOnce = function (key, message) {
    key = String(key);
    if (warned[key]) return;
    warned[key] = true;
    R.warn(message);
  };

  /* ---------- Registry handler ---------- */
  var reg = {
    tile: Object.create(null),
    object: Object.create(null),
    effect: Object.create(null),
    enemy: Object.create(null)
  };

  function invalidate() {
    if (BF.Scenes && typeof BF.Scenes.clearCache === 'function') BF.Scenes.clearCache();
  }

  function store(kind, key, value) {
    if (key === undefined || key === null || key === '') return false;
    key = String(key);
    if (kind === 'object') {
      if (!value || typeof value !== 'object') return false;
    } else if (typeof value !== 'function') {
      return false;
    }
    reg[kind][key] = value;
    if (kind === 'tile' || kind === 'object' || kind === 'effect') invalidate();
    return true;
  }

  R.registerTile = function (key, fn) { return store('tile', key, fn); };
  R.getTile = function (key) { return reg.tile[String(key)] || null; };
  R.registerObject = function (type, spec) { return store('object', type, spec); };
  R.getObject = function (type) { return reg.object[String(type)] || null; };
  R.registerEffect = function (name, fn) { return store('effect', name, fn); };
  R.getEffect = function (name) { return reg.effect[String(name)] || null; };
  R.registerEnemy = function (sprite, fn) { return store('enemy', sprite, fn); };
  R.getEnemy = function (sprite) { return reg.enemy[String(sprite)] || null; };
})();
