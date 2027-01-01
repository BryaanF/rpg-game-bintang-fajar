/* =========================================================
   BINTANG FAJAR — seni piksel prosedural
   Tokoh, monster, potret, dan ilustrasi layar judul.
   Tidak ada aset eksternal: semuanya digambar dengan Canvas.
   ========================================================= */
(function () {
  'use strict';

  var BF = (window.BF = window.BF || {});
  var TAU = Math.PI * 2;

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function hash(x, y) {
    var n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
    return n - Math.floor(n);
  }
  function shade(hex, amt) {
    if (!hex || hex[0] !== '#') return hex;
    var n = parseInt(hex.slice(1), 16);
    var r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    function f(c) { return amt >= 0 ? Math.round(c + (255 - c) * amt) : Math.round(c * (1 + amt)); }
    return 'rgb(' + f(r) + ',' + f(g) + ',' + f(b) + ')';
  }
  function R(ctx, color, x, y, w, h) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  function blob(ctx, cx, top, widths, rowH, color) {
    ctx.fillStyle = color;
    for (var i = 0; i < widths.length; i++) {
      var w = widths[i];
      ctx.fillRect(cx - w / 2, top + i * rowH, w, rowH + 0.06);
    }
  }
  function poly(ctx, color, pts) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    ctx.fill();
  }
  function glow(ctx, x, y, r, color, alpha) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = alpha === undefined ? 1 : alpha;
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.restore();
  }
  function shadow(ctx, x, y, rx, ry, alpha) {
    ctx.save();
    ctx.fillStyle = 'rgba(0, 8, 10,' + (alpha === undefined ? 0.32 : alpha) + ')';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  /* =========================================================
     PALET & MATRIKS HERO
     ========================================================= */
  var HERO_PALETTE = {
    'H': '#33241f', 'h': '#573a2c', 'G': '#2c6a50', 'g': '#3d8660', 'l': '#6bb079',
    'S': '#f2c69d', 's': '#d89d7a', 'E': '#2a211d',
    'T': '#2f817b', 't': '#1f5e5c', 'L': '#56ac9e',
    'R': '#d95643', 'r': '#a6382f', 'B': '#7a4b2a', 'Y': '#f4c553',
    'P': '#374a59', 'p': '#263442', 'O': '#5b3929',
    'A': '#e1a43f', 'a': '#b77a2a'
  };

  var HERO_DOWN = [
    '......HHHH......',
    '....HHGGGGHH....',
    '...HGGGllGGGH...',
    '..HGGllgggggGH..',
    '..HGGgggggggGH..',
    '..HHHHHHHHHHHH..',
    '...HhhhhhhhhH...',
    '...HSSSSSSSSH...',
    '...HSESSSSESH...',
    '...HSSSSSSSSH...',
    '....HSssssSH....',
    '.....RRRRRR.....',
    '..RrTTLTTTTtrR..',
    '.RrrTTLTTTTTtrR.',
    '..TTTTLTTTTtTT..',
    '..TTTTLTTTTtTT..',
    '..TTTBYYYYBTTT..',
    '..AATTTTTTTTAA..',
    '...TTTTTTTTTT...',
    '...TTTTTTTTTT...',
    '....PPPPPppP....',
    '....PPPp.PPp....',
    '....OOO...OOO...',
    '....OOO...OOO...'
  ];
  var HERO_UP = HERO_DOWN.slice(0, 6).concat([
    '...HhhhhhhhhH...',
    '...HhhhhhhhhH...',
    '...HhhhhhhhhH...',
    '...HhhhhhhhhH...',
    '....HhhhhhhH....'
  ]).concat(HERO_DOWN.slice(11));
  var HERO_SIDE = HERO_DOWN.slice(0, 6).concat([
    '...HhhhhhhhhH...',
    '...HSSSSShhhH...',
    '...HSESSSShhH...',
    '...HSSSSSShhH...',
    '....HSSsssHH....'
  ]).concat(HERO_DOWN.slice(11));

  function drawMatrix(ctx, rows, palette, left, top, scale, flipX) {
    var cols = 0;
    for (var ri = 0; ri < rows.length; ri++) {
      if (rows[ri].length > cols) cols = rows[ri].length;
    }
    for (var r = 0; r < rows.length; r++) {
      var row = rows[r];
      for (var c = 0; c < row.length; c++) {
        var ch = row.charAt(c);
        if (ch === '.') continue;
        var col = palette[ch];
        if (!col) continue;
        var x = flipX ? (left + (cols - 1 - c) * scale) : (left + c * scale);
        ctx.fillStyle = col;
        ctx.fillRect(x, top + r * scale, scale + 0.25, scale + 0.25);
      }
    }
  }

  var Art = {};

  Art.drawHero = function (ctx, feetX, feetY, dir, frame, scale) {
    var rows = HERO_DOWN, flip = false;
    if (dir === 1) rows = HERO_UP;
    else if (dir === 2) rows = HERO_SIDE;
    else if (dir === 3) { rows = HERO_SIDE; flip = true; }
    var bob = (frame === 1 || frame === 3) ? -scale : 0;
    var left = feetX - 8 * scale;
    var top = feetY - 24 * scale + bob;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    drawMatrix(ctx, rows, HERO_PALETTE, Math.round(left), Math.round(top), scale, flip);
    ctx.restore();
  };

  /* =========================================================
     TOKOH NPC (prosedural, palet dari look)
     ========================================================= */
  Art.drawPerson = function (ctx, feetX, feetY, look, dir, frame, scale) {
    var skin = look.skin || '#f0c39a';
    var hair = look.headscarf || look.hair || '#4a2d29';
    var shirt = look.shirt || '#3d7f70';
    var accent = look.accent || '#f1c064';
    var pants = look.pants || '#3a4655';
    var hat = look.hat || '#7d8b93';
    var hairDark = shade(look.hair || '#4a2d29', -0.22);
    var lf = frame === 1 ? -1 : 0;
    var rf = frame === 3 ? -1 : 0;

    function B(color, x, y, w, h) { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); }

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(Math.round(feetX), Math.round(feetY));
    if (dir === 3) ctx.scale(-1, 1);
    ctx.scale(scale, scale);

    // kaki dan sepatu
    B(hairDark || pants, -4, -8, 3, 5);
    B(hairDark || pants, 1, -8, 3, 5);
    B(pants, -3, -7, 2, 4);
    B(pants, 1, -7, 2, 4);
    B(shade(look.pants || '#3a4655', -0.4), -4, -3, 3, 3);
    B(shade(look.pants || '#3a4655', -0.4), 1, -3, 3, 3);
    B('#6d472f', -4, -2 + lf, 3, 2);
    B('#6d472f', 1, -2 + rf, 3, 2);

    // lengan
    B(shade(shirt, -0.14), -6, -14, 2, 6);
    B(shade(shirt, -0.14), 4, -14, 2, 6);
    B(skin, -6, -9, 2, 2);
    B(skin, 4, -9, 2, 2);

    // torso
    B(shade(shirt, -0.28), -4, -15, 8, 9);
    B(shirt, -4, -15, 7, 8);
    B(shade(shirt, 0.12), -3, -14, 2, 5);
    B(shade(shirt, -0.12), 1, -14, 3, 6);
    B(accent, -4, -8, 8, 1);
    B('#fff2cf', -1, -15, 2, 2);
    if (look.accessory === 'basket') {
      B('#b17b42', -8, -11, 4, 4);
      B('#7d542f', -8, -8, 4, 1);
      B('#d6a25d', -7, -13, 2, 2);
      B('#fff0b8', -7, -10, 1, 1);
    }

    // kepala
    B(skin, -4, -21, 8, 6);
    B(shade(skin, -0.12), -4, -17, 8, 1);
    B(shade(skin, -0.1), 3, -20, 1, 5);
    B(skin, -5, -19, 1, 2);
    B(skin, 4, -19, 1, 2);

    if (dir === 1) {
      B(hair, -5, -23, 10, 6);
      B(hairDark, -5, -18, 10, 1);
    } else {
      // rambut / penutup kepala
      B(hair, -5, -23, 10, 3);
      B(hair, -5, -21, 1, 4);
      B(hair, 4, -21, 1, 4);
      if (look.hairStyle === 'buns') {
        B(hair, -7, -22, 2, 2);
        B(hair, 5, -22, 2, 2);
        B(accent, -7, -21, 1, 1);
        B(accent, 6, -21, 1, 1);
        B(hair, -5, -22, 1, 3);
        B(hair, 4, -22, 1, 3);
      }
      if (look.hairStyle === 'bun') {
        B(hair, -2, -25, 4, 2);
        B(accent, -2, -24, 4, 1);
      }
      if (look.hairStyle === 'elder') {
        B(hair, -5, -23, 10, 4);
        B(hair, -4, -21, 1, 4);
        B(hair, 3, -21, 1, 4);
      }
      if (dir === 0) {
        B('#2c211c', -2, -19, 1, 2);
        B('#2c211c', 1, -19, 1, 2);
        B(shade(skin, -0.28), -1, -17, 2, 1);
      } else {
        B('#2c211c', -2, -19, 1, 2);
        B(shade(skin, -0.2), 3, -19, 1, 2);
      }
      if (look.beard) {
        B(hair, -3, -16, 6, 2);
        B(hair, -2, -14, 4, 2);
        B(hair, -1, -17, 3, 1);
      }
      if (look.headscarf) {
        B(look.headscarf, 2, -21, 2, 5);
        B(look.headscarf, 3, -17, 1, 2);
        B(accent, 2, -13, 2, 1);
      }
    }

    // penutup kepala khusus
    if (look.hatStyle === 'cap') {
      B(hat, -4, -25, 8, 2);
      B(hat, -5, -23, 10, 2);
      B(shade(hat, 0.32), -3, -24, 5, 1);
      B(shade(hat, -0.25), -5, -22, 10, 1);
      if (dir === 0) B(shade(hat, -0.25), -5, -21, 2, 1);
    } else if (look.hatStyle === 'straw') {
      B(hat, -8, -22, 16, 1);
      B(hat, -4, -26, 8, 4);
      B(accent, -4, -23, 8, 1);
      B(shade(hat, -0.2), -4, -25, 8, 1);
    } else if (look.hatStyle === 'hood') {
      B(hat, -5, -25, 10, 6);
      B(hat, -6, -22, 1, 5);
      B(hat, 5, -22, 1, 5);
      B(skin, -3, -21, 6, 5);
      B(hair, -3, -22, 6, 1);
      if (dir === 0) {
        B('#2c211c', -2, -19, 1, 2);
        B('#2c211c', 1, -19, 1, 2);
      } else if (dir !== 1) {
        B('#2c211c', -2, -19, 1, 2);
      }
    }
    if (look.hairStyle === 'buns' && look.ribbon) {
      B(look.ribbon, -6, -23, 1, 1);
      B(look.ribbon, 5, -23, 1, 1);
    }

    // aksesori yang dipegang
    if (look.accessory === 'staff') {
      B('#8a603c', 6, -27, 1, 27);
      B('#6a462b', 7, -27, 1, 27);
      B(accent, 5, -29, 3, 3);
      B('#fff1b5', 6, -28, 1, 1);
    } else if (look.accessory === 'spear') {
      B('#8a603c', 6, -23, 1, 23);
      B('#d4dce0', 5, -27, 3, 4);
      B('#f7fbfc', 6, -29, 1, 3);
    } else if (look.accessory === 'hoe') {
      B('#8a603c', 6, -21, 1, 17);
      B('#c9d2d5', 4, -23, 4, 2);
      B('#77858b', 4, -21, 2, 1);
    }
    ctx.restore();
  };

  /* =========================================================
     MONSTER
     ========================================================= */
  var ENEMY_METRICS = {
    semak: { w: 36, h: 37, scale: 3.1 },
    kunang: { w: 38, h: 38, scale: 2.85 },
    serigala: { w: 52, h: 44, scale: 2.95 },
    penjaga: { w: 46, h: 45, scale: 3.25 },
    raja: { w: 66, h: 59, scale: 2.85 }
  };
  Art.ENEMY_METRICS = ENEMY_METRICS;

  function drawSemak(ctx, t, opts) {
    // kaki
    R(ctx, '#4b3226', -9, -4, 6, 4);
    R(ctx, '#4b3226', 3, -4, 6, 4);
    R(ctx, '#2c1e17', -9, -1, 6, 1);
    R(ctx, '#2c1e17', 3, -1, 6, 1);
    // duri di belakang
    R(ctx, '#d6aa52', -2, -34, 2, 4);
    R(ctx, '#f0cd78', -2, -35, 1, 2);
    R(ctx, '#d6aa52', 7, -32, 2, 3);
    R(ctx, '#f0cd78', 7, -33, 1, 1);
    R(ctx, '#d6aa52', -14, -24, 2, 2);
    R(ctx, '#d6aa52', 12, -24, 2, 2);
    // badan
    blob(ctx, 0, -30, [10, 16, 20, 24, 28, 30, 32, 32, 30, 28, 26, 22, 18, 12], 2, '#1b4634');
    blob(ctx, 0, -28, [10, 14, 18, 22, 26, 28, 28, 26, 24, 20, 16, 10], 2, '#3b7e50');
    blob(ctx, -3, -26, [8, 12, 14, 14, 12, 10, 8], 2, '#62a65d');
    R(ctx, '#a1d384', -6, -25, 3, 1);
    R(ctx, '#a1d384', -8, -22, 2, 1);
    R(ctx, '#8cc578', 3, -27, 2, 1);
    R(ctx, '#8cc578', 6, -19, 2, 1);
    R(ctx, '#2f6d47', 8, -16, 3, 1);
    R(ctx, '#2f6d47', -10, -16, 2, 1);
    // alis marah
    R(ctx, '#143c2c', -12, -24, 6, 2);
    R(ctx, '#143c2c', -9, -22, 5, 2);
    R(ctx, '#143c2c', 6, -24, 6, 2);
    R(ctx, '#143c2c', 4, -22, 5, 2);
    // mata
    R(ctx, '#10241c', -10, -21, 7, 8);
    R(ctx, '#10241c', 3, -21, 7, 8);
    R(ctx, '#f8efcf', -9, -19, 4, 3);
    R(ctx, '#f8efcf', 5, -19, 4, 3);
    R(ctx, '#1b2620', -8, -19, 2, 3);
    R(ctx, '#1b2620', 5, -19, 2, 3);
    R(ctx, '#d7b17b', -9, -15, 3, 1);
    R(ctx, '#d7b17b', 5, -15, 3, 1);
    // mulut cemberut
    R(ctx, '#123126', -6, -10, 12, 3);
    R(ctx, '#123126', -8, -9, 2, 2);
    R(ctx, '#123126', 6, -9, 2, 2);
    R(ctx, '#fff4d8', -4, -10, 2, 2);
    R(ctx, '#fff4d8', 1, -10, 2, 2);
    R(ctx, '#2a5b40', -2, -6, 4, 1);
    // daun kecil
    R(ctx, '#2f6d47', -17, -17, 3, 2);
    R(ctx, '#3b7e50', -19, -19, 2, 3);
    R(ctx, '#2f6d47', 14, -17, 3, 2);
    R(ctx, '#3b7e50', 17, -19, 2, 3);
  }

  function drawKunang(ctx, t, opts) {
    var flap = Math.sin(t * 16) * 0.22;
    // sayap
    ctx.save();
    ctx.translate(0, -19);
    ctx.rotate(-flap);
    poly(ctx, 'rgba(174, 222, 233, 0.78)', [[-3, 0], [-19, -15], [-22, -6], [-13, 2], [-5, 5]]);
    poly(ctx, 'rgba(218, 246, 248, 0.55)', [[-4, 1], [-17, -4], [-18, 4], [-9, 7]]);
    ctx.restore();
    ctx.save();
    ctx.translate(0, -19);
    ctx.rotate(flap);
    poly(ctx, 'rgba(174, 222, 233, 0.78)', [[3, 0], [19, -15], [22, -6], [13, 2], [5, 5]]);
    poly(ctx, 'rgba(218, 246, 248, 0.55)', [[4, 1], [17, -4], [18, 4], [9, 7]]);
    ctx.restore();
    ctx.strokeStyle = 'rgba(232, 250, 250, 0.7)';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(-5, -22);
    ctx.lineTo(-16, -31);
    ctx.moveTo(5, -22);
    ctx.lineTo(16, -31);
    ctx.stroke();

    // antena
    R(ctx, '#4d6678', -5, -29, 1, 5);
    R(ctx, '#4d6678', 4, -29, 1, 5);
    R(ctx, '#6d8798', -8, -33, 3, 2);
    R(ctx, '#6d8798', 5, -33, 3, 2);
    R(ctx, '#ffe07e', -10, -35, 3, 3);
    R(ctx, '#ffe07e', 7, -35, 3, 3);
    R(ctx, '#fff6c8', -9, -34, 1, 1);
    R(ctx, '#fff6c8', 8, -34, 1, 1);

    // ekor bercahaya
    R(ctx, '#b68438', -6, -5, 12, 6);
    R(ctx, '#ffd468', -5, -4, 10, 4);
    R(ctx, '#fff4b8', -2, -4, 5, 2);
    R(ctx, '#fff4b8', -4, -1, 5, 2);

    // badan
    blob(ctx, 0, -23, [6, 8, 10, 12, 12, 10, 9], 2, '#233545');
    blob(ctx, 0, -22, [4, 6, 8, 8, 8, 6, 5], 2, '#496478');
    R(ctx, '#7e9bad', -3, -18, 2, 4);
    R(ctx, '#33495b', -4, -13, 8, 1);
    R(ctx, '#33495b', -3, -10, 6, 1);
    // kepala
    blob(ctx, 0, -28, [6, 8, 10, 10, 8], 1.6, '#1e3040');
    blob(ctx, 0, -27, [4, 6, 8, 8, 6], 1.6, '#3b5569');
    R(ctx, '#edf8f8', -5, -26, 4, 4);
    R(ctx, '#edf8f8', 1, -26, 4, 4);
    R(ctx, '#1b2c36', -4, -25, 2, 3);
    R(ctx, '#1b2c36', 1, -25, 2, 3);
    R(ctx, '#ffffff', -5, -26, 1, 1);
    R(ctx, '#ffffff', 1, -26, 1, 1);
    R(ctx, '#273d4a', -2, -21, 4, 1);
  }

  function drawSerigala(ctx, t, opts) {
    // ekor
    poly(ctx, '#111426', [[8, -20], [14, -22], [19, -28], [22, -35], [25, -34], [24, -24], [18, -16], [10, -13]]);
    poly(ctx, '#343a62', [[10, -20], [15, -22], [19, -28], [21, -33], [22, -25], [17, -18], [11, -15]]);
    R(ctx, '#4c4378', 16, -28, 4, 3);
    R(ctx, '#4c4378', 13, -23, 4, 2);
    R(ctx, '#6a5d9e', 20, -31, 2, 3);

    // kaki belakang
    R(ctx, '#111426', 9, -11, 7, 11);
    R(ctx, '#111426', 16, -11, 6, 11);
    R(ctx, '#272c4c', 10, -10, 5, 9);
    R(ctx, '#272c4c', 17, -10, 4, 9);
    R(ctx, '#3b3d63', 9, -2, 8, 2);
    R(ctx, '#3b3d63', 16, -2, 7, 2);

    // tumpuan belakang
    poly(ctx, '#111426', [[10, -26], [17, -35], [20, -31], [15, -23]]);
    poly(ctx, '#343a62', [[13, -27], [17, -32], [18, -29], [15, -24]]);

    // badan
    blob(ctx, 5, -25, [10, 16, 20, 22, 24, 24, 22, 20, 18, 16, 12], 2, '#111426');
    blob(ctx, 5, -23, [8, 12, 16, 18, 20, 20, 18, 16, 14, 12, 8], 2, '#2e3358');
    R(ctx, '#4b4d76', 6, -19, 10, 2);
    R(ctx, '#3d426a', 13, -15, 5, 2);

    // bulu dada
    blob(ctx, -4, -26, [6, 10, 12, 14, 12, 10, 8, 6, 4], 2, '#131528');
    blob(ctx, -4, -24, [4, 8, 10, 10, 8, 6, 4], 2, '#4b4176');
    R(ctx, '#655897', -7, -23, 3, 4);
    R(ctx, '#655897', -4, -18, 3, 4);
    R(ctx, '#4b4176', 0, -14, 2, 3);

    // kaki depan
    R(ctx, '#111426', -9, -12, 7, 12);
    R(ctx, '#111426', -1, -12, 6, 11);
    R(ctx, '#2a2f52', -8, -11, 5, 10);
    R(ctx, '#2a2f52', 0, -11, 4, 9);
    R(ctx, '#131528', -10, -3, 9, 3);
    R(ctx, '#131528', -2, -3, 7, 3);
    R(ctx, '#4b4d76', -9, -3, 2, 2);
    R(ctx, '#4b4d76', -5, -3, 2, 2);
    R(ctx, '#4b4d76', -1, -3, 2, 2);

    // telinga
    poly(ctx, '#111426', [[-17, -31], [-19, -42], [-11, -36]]);
    poly(ctx, '#4b4176', [[-16, -33], [-17, -38], [-13, -36]]);
    poly(ctx, '#111426', [[-8, -34], [-5, -44], [-1, -34]]);
    poly(ctx, '#4b4176', [[-6, -35], [-5, -40], [-3, -35]]);

    // kepala
    blob(ctx, -11, -34, [8, 12, 14, 16, 16, 14, 12, 10], 2, '#111426');
    blob(ctx, -11, -32, [8, 10, 12, 12, 10, 8, 6], 2, '#333960');
    // moncong
    R(ctx, '#111426', -24, -25, 8, 7);
    blob(ctx, -21, -25, [6, 8, 8, 6], 2, '#3a4168');
    R(ctx, '#0a0c17', -27, -24, 4, 3);
    R(ctx, '#7d83ab', -26, -25, 2, 1);
    R(ctx, '#111426', -22, -19, 12, 3);
    R(ctx, '#f8f0dd', -20, -19, 2, 4);
    R(ctx, '#f8f0dd', -15, -19, 2, 3);
    R(ctx, '#111426', -12, -17, 3, 2);
    // mata
    R(ctx, '#0d1020', -20, -31, 7, 4);
    R(ctx, '#0d1020', -11, -31, 6, 4);
    R(ctx, '#ffd267', -19, -30, 4, 2);
    R(ctx, '#ffd267', -10, -30, 3, 2);
    R(ctx, '#fff6c4', -18, -30, 1, 1);
    R(ctx, '#fff6c4', -9, -30, 1, 1);
    R(ctx, '#b67b30', -17, -28, 2, 1);
    R(ctx, '#b67b30', -9, -28, 2, 1);
    // alis
    R(ctx, '#181a31', -22, -33, 8, 2);
    R(ctx, '#181a31', -10, -33, 5, 2);
    // garis bulu
    R(ctx, '#6f62a0', -2, -30, 3, 6);
    R(ctx, '#6f62a0', 2, -27, 2, 5);
    R(ctx, '#8778ba', -6, -9, 2, 4);

    // kabut di kaki
    ctx.fillStyle = 'rgba(124, 112, 179, 0.3)';
    ctx.fillRect(-23, -5, 14, 2);
    ctx.fillRect(-18, -2, 24, 2);
    ctx.fillRect(8, -6, 16, 2);
    ctx.fillRect(-8, 2, 16, 2);
  }

  function drawPenjaga(ctx, t, opts) {
    // kabut bawah
    ctx.fillStyle = 'rgba(143, 223, 228, 0.22)';
    ctx.fillRect(-18, -3, 16, 2);
    ctx.fillRect(-8, 0, 22, 3);
    ctx.fillRect(6, -5, 16, 2);
    ctx.fillRect(-13, 3, 18, 2);

    // lengan terangkat
    poly(ctx, '#0c2130', [[-12, -23], [-21, -17], [-23, -8], [-17, -6], [-11, -15]]);
    poly(ctx, '#245365', [[-13, -22], [-19, -17], [-20, -10], [-17, -10], [-12, -16]]);
    poly(ctx, '#0c2130', [[12, -23], [21, -17], [23, -8], [17, -6], [11, -15]]);
    poly(ctx, '#245365', [[13, -22], [19, -17], [20, -10], [17, -10], [12, -16]]);
    R(ctx, '#a9e3e4', -22, -9, 4, 3);
    R(ctx, '#a9e3e4', 18, -9, 4, 3);
    R(ctx, '#5ab3be', -20, -10, 2, 1);
    R(ctx, '#5ab3be', 18, -10, 2, 1);

    // jubah
    var widths = [16, 22, 26, 28, 30, 30, 28, 26, 24, 22, 20, 18, 16, 14];
    blob(ctx, 0, -26, widths, 2, '#0b2130');
    var inner = [];
    for (var i = 1; i < widths.length - 1; i++) inner.push(widths[i] - 4);
    blob(ctx, 0, -24, inner, 2, '#235163');
    blob(ctx, -4, -22, [8, 12, 14, 12, 10, 8, 6], 2, '#347485');
    R(ctx, '#4e94a1', -16, -21, 2, 7);
    R(ctx, '#1a4355', -6, -14, 2, 9);
    R(ctx, '#1a4355', 4, -13, 2, 8);
    // kain compang-camping
    R(ctx, '#0b2130', -15, -1, 5, 5);
    R(ctx, '#0b2130', -6, -1, 6, 7);
    R(ctx, '#0b2130', 3, -1, 5, 6);
    R(ctx, '#0b2130', 11, -1, 4, 4);
    R(ctx, '#235163', -14, -1, 3, 4);
    R(ctx, '#235163', -5, -1, 4, 5);
    R(ctx, '#235163', 4, -1, 3, 4);
    // ikat pinggang dan rune
    R(ctx, '#c99f54', -9, -13, 18, 1);
    R(ctx, '#8b6d3d', -2, -13, 4, 2);
    R(ctx, '#94e7e9', -1, -21, 2, 5);
    R(ctx, '#94e7e9', -4, -19, 2, 2);
    R(ctx, '#94e7e9', 2, -19, 2, 2);
    R(ctx, '#d5fafa', 0, -19, 1, 2);

    // kerudung
    blob(ctx, 0, -40, [8, 12, 16, 18, 18, 16, 14, 12], 2, '#0b2130');
    blob(ctx, 0, -38, [8, 12, 14, 14, 12, 10, 8], 2, '#245365');
    R(ctx, '#347485', -8, -36, 2, 5);
    R(ctx, '#0b2130', -7, -34, 14, 12);
    // topeng
    blob(ctx, 0, -33, [6, 8, 8, 6], 2, '#c6dcd6');
    R(ctx, '#e7f2eb', -3, -32, 3, 3);
    R(ctx, '#8da9a7', 1, -30, 2, 3);
    R(ctx, '#9ff4f1', -4, -29, 3, 2);
    R(ctx, '#9ff4f1', 2, -29, 3, 2);
    R(ctx, '#e4ffff', -3, -29, 1, 1);
    R(ctx, '#e4ffff', 3, -29, 1, 1);
    R(ctx, '#3d5a60', -1, -26, 2, 1);
    R(ctx, '#0b2130', -6, -24, 12, 1);
  }

  function drawRaja(ctx, t, opts) {
    var enraged = opts && opts.phase2;
    // jubah belakang
    poly(ctx, '#080713', [[-8, -38], [-26, -45], [-31, -27], [-26, -29], [-30, -12], [-21, -17], [-24, -1], [-11, -8], [0, -3], [11, -8], [24, -1], [21, -17], [30, -12], [26, -29], [31, -27], [26, -45], [8, -38]]);
    poly(ctx, '#1a1730', [[-8, -37], [-23, -42], [-27, -29], [-23, -30], [-26, -17], [-18, -20], [-20, -8], [-10, -12], [0, -8], [10, -12], [20, -8], [18, -20], [26, -17], [23, -30], [27, -29], [23, -42], [8, -37]]);
    R(ctx, '#443666', -25, -39, 3, 6);
    R(ctx, '#443666', 22, -39, 3, 6);

    // asap bawah
    ctx.fillStyle = 'rgba(89, 65, 138, 0.32)';
    ctx.fillRect(-22, -4, 18, 3);
    ctx.fillRect(-9, 0, 24, 3);
    ctx.fillRect(9, -4, 18, 3);
    ctx.fillRect(-28, 2, 17, 3);
    ctx.fillRect(13, 3, 16, 2);

    // tubuh
    var widths = [16, 22, 26, 30, 32, 34, 34, 32, 30, 30, 28, 26, 24, 22, 20, 18, 14];
    blob(ctx, 0, -38, widths, 2, '#0a0917');
    var inner = [16, 20, 24, 26, 28, 28, 26, 24, 24, 22, 20, 18, 16, 14, 12];
    blob(ctx, 0, -36, inner, 2, '#261f42');
    blob(ctx, -5, -34, [8, 12, 14, 14, 12, 10, 8, 6], 2, '#3a2f60');
    R(ctx, '#4e3f7c', -15, -31, 2, 7);
    R(ctx, '#4e3f7c', -10, -23, 2, 8);
    R(ctx, '#1b1630', 8, -25, 3, 10);
    R(ctx, '#1b1630', 3, -21, 2, 8);
    // pinggang
    R(ctx, '#b4873e', -12, -17, 24, 2);
    R(ctx, '#f0c873', -4, -18, 8, 3);
    R(ctx, '#8b642d', -4, -16, 8, 1);
    // ujung jubah compang
    R(ctx, '#0a0917', -15, -7, 6, 8);
    R(ctx, '#0a0917', -6, -7, 8, 10);
    R(ctx, '#0a0917', 4, -7, 6, 8);
    R(ctx, '#0a0917', 12, -7, 5, 7);
    R(ctx, '#261f42', -14, -7, 4, 5);
    R(ctx, '#261f42', -5, -7, 6, 7);
    R(ctx, '#261f42', 5, -7, 4, 5);

    // lubang hitam di dada
    blob(ctx, 0, -31, [4, 8, 10, 10, 8, 4], 1.6, '#0a0817');
    R(ctx, '#ffbd5c', -2, -29, 4, 4);
    R(ctx, '#ffe5a2', -1, -29, 2, 2);
    if (enraged) {
      R(ctx, '#ff8a5c', -5, -27, 2, 2);
      R(ctx, '#ff8a5c', 3, -27, 2, 2);
    }

    // pundak berlapis
    poly(ctx, '#0a0917', [[-12, -36], [-25, -39], [-29, -32], [-25, -27], [-13, -28]]);
    poly(ctx, '#332a57', [[-13, -35], [-23, -37], [-26, -32], [-23, -29], [-14, -30]]);
    R(ctx, '#564685', -25, -36, 3, 4);
    R(ctx, '#b4873e', -23, -29, 8, 2);
    poly(ctx, '#0a0917', [[12, -36], [25, -39], [29, -32], [25, -27], [13, -28]]);
    poly(ctx, '#332a57', [[13, -35], [23, -37], [26, -32], [23, -29], [14, -30]]);
    R(ctx, '#564685', 22, -36, 3, 4);
    R(ctx, '#b4873e', 15, -29, 8, 2);
    // duri pundak
    poly(ctx, '#0a0917', [[-22, -38], [-25, -45], [-18, -39]]);
    poly(ctx, '#0a0917', [[22, -38], [25, -45], [18, -39]]);
    poly(ctx, '#e3b25b', [[-23, -40], [-25, -44], [-21, -40]]);
    poly(ctx, '#e3b25b', [[23, -40], [25, -44], [21, -40]]);

    // tongkat di tangan kiri
    R(ctx, '#0a0917', -29, -53, 4, 52);
    R(ctx, '#8b642d', -28, -51, 2, 48);
    R(ctx, '#d7a955', -28, -48, 1, 13);
    blob(ctx, -27, -55, [4, 6, 8, 10, 10, 8, 6, 4], 1.1, '#0a0917');
    R(ctx, '#b4545e', -29, -53, 4, 4);
    R(ctx, '#ffb179', -28, -52, 2, 2);
    R(ctx, '#3b2a62', -27, -44, 2, 9);
    // tangan kiri
    R(ctx, '#0a0917', -24, -29, 4, 7);
    R(ctx, '#3b315f', -23, -28, 2, 5);
    // tangan kanan terangkat
    poly(ctx, '#0a0917', [[18, -28], [25, -24], [27, -17], [22, -15], [17, -21]]);
    poly(ctx, '#302850', [[19, -27], [24, -23], [24, -19], [21, -20], [18, -23]]);
    R(ctx, '#b9a7e0', 24, -19, 2, 2);
    R(ctx, '#7c6aad', 26, -16, 1, 2);

    // kepala / helm
    blob(ctx, 0, -48, [8, 14, 18, 20, 20, 18, 16, 14], 2, '#0a0917');
    blob(ctx, 0, -46, [6, 10, 14, 16, 16, 14, 12, 10], 2, '#2a2348');
    R(ctx, '#43376d', -6, -45, 2, 5);
    // wajah gelap
    R(ctx, '#070812', -8, -42, 16, 10);
    R(ctx, '#111026', -6, -41, 12, 7);
    // mata menyala
    R(ctx, '#ffb74a', -6, -39, 4, 2);
    R(ctx, '#ffb74a', 2, -39, 4, 2);
    R(ctx, '#fff2b0', -5, -39, 2, 1);
    R(ctx, '#fff2b0', 3, -39, 2, 1);
    R(ctx, '#a45b2e', -6, -36, 4, 1);
    R(ctx, '#a45b2e', 2, -36, 4, 1);
    if (enraged) {
      R(ctx, '#ff8b5c', -8, -39, 1, 2);
      R(ctx, '#ff8b5c', 7, -39, 1, 2);
    }
    // tanduk helm
    poly(ctx, '#0a0917', [[-11, -45], [-17, -52], [-10, -49]]);
    poly(ctx, '#b4873e', [[-11, -46], [-15, -50], [-11, -48]]);
    poly(ctx, '#0a0917', [[11, -45], [17, -52], [10, -49]]);
    poly(ctx, '#b4873e', [[11, -46], [15, -50], [11, -48]]);

    // mahkota
    function spire(x, top, w, h, c1, c2) {
      poly(ctx, c1, [[x, -45], [x + w / 2, top], [x + w, -45]]);
      poly(ctx, c2, [[x + w * 0.28, -46], [x + w / 2, top + h * 0.36], [x + w * 0.72, -46]]);
    }
    R(ctx, '#7d5a2b', -9, -48, 18, 4);
    R(ctx, '#d9a94f', -9, -48, 18, 2);
    spire(-10, -55, 5, 5, '#b4873e', '#ffe19a');
    spire(-4, -57, 5, 6, '#c9994a', '#ffe19a');
    spire(1, -58, 5, 7, '#c9994a', '#fff0be');
    spire(6, -56, 5, 5, '#b4873e', '#ffe19a');
    R(ctx, '#e3735f', -2, -51, 3, 3);
    R(ctx, '#ffd1a3', -1, -51, 1, 1);
    R(ctx, '#3b315f', -9, -45, 18, 1);
  }

  /* ---------------------------------------------------------
     REGISTRY MUSUH
     Menambah monster:
       1. Tambahkan data musuh di data game (BF.ENEMIES dan, bila
          perlu, BF.BATTLE_BG untuk latar arena; lihat js/data/enemies.js
          atau modul js/data/*.js).
       2. Tulis fungsi gambar(ctx, time, opts) dalam koordinat
          sprite (contoh: drawSemak di atas), lalu daftarkan di
          ENEMY_DRAW di bawah ATAU dari berkas lain dengan
          BF.Render.registerEnemy('nama', fungsi).
       3. Tambahkan { w, h, scale } di BF.Art.ENEMY_METRICS agar
          potret dan bayangan arena proporsional.
     Sprite tanpa handler tidak melempar error: gambar dilewati dan
     console.warn dipanggil sekali per sprite.
     --------------------------------------------------------- */
  var ENEMY_DRAW = { semak: drawSemak, kunang: drawKunang, serigala: drawSerigala, penjaga: drawPenjaga, raja: drawRaja };
  (function registerEnemies() {
    var r = BF.Render;
    if (!r || !r.registerEnemy) return;
    Object.keys(ENEMY_DRAW).forEach(function (sprite) {
      r.registerEnemy(sprite, ENEMY_DRAW[sprite]);
    });
  })();

  var artWarned = Object.create(null);
  function enemyDrawFn(sprite) {
    var r = BF.Render;
    if (r && r.getEnemy) {
      var registered = r.getEnemy(sprite);
      if (registered) return registered;
    }
    return ENEMY_DRAW[sprite] || null;
  }
  function warnSpriteOnce(sprite) {
    var message = 'Sprite musuh "' + sprite + '" tidak dikenal; gambar dilewati. Tambahkan ke ENEMY_DRAW di js/art.js atau daftarkan lewat BF.Render.registerEnemy(nama, fungsi).';
    var r = BF.Render;
    if (r && r.warnOnce) {
      r.warnOnce('art:enemy:' + sprite, message);
      return;
    }
    if (artWarned[sprite]) return;
    artWarned[sprite] = true;
    if (typeof console !== 'undefined' && console.warn) console.warn('[Bintang Fajar] ' + message);
  }

  Art.drawEnemy = function (ctx, sprite, cx, baseY, scale, time, opts) {
    var fn = enemyDrawFn(sprite);
    if (!fn) {
      warnSpriteOnce(sprite);
      return;
    }
    opts = opts || {};
    var bob = opts.bob === false ? 0 : Math.sin(time * 2.2 + (sprite.length * 1.7)) * 1.1;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(cx, baseY + bob * scale);
    ctx.scale(scale, scale);
    fn(ctx, time, opts);
    // kilatan saat terkena serangan
    var flash = opts.flash || 0;
    if (flash > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(flash, 0, 1) * 0.85;
      ctx.fillStyle = '#fff6da';
      ctx.beginPath();
      ctx.arc(0, -18, 16 + (1 - flash) * 8, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  };

  Art.drawShadow = shadow;
  Art.glow = glow;
  Art.hash = hash;

  /* =========================================================
     BINGKAI & GLOW UNTUK PORTRET
     ========================================================= */
  function portraitBackdrop(ctx, W, H, warm) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    var g = ctx.createLinearGradient(0, 0, W, H);
    if (warm) {
      g.addColorStop(0, '#3a5b49'); g.addColorStop(0.55, '#193d3a'); g.addColorStop(1, '#082124');
    } else {
      g.addColorStop(0, '#2c4c5c'); g.addColorStop(0.55, '#16313a'); g.addColorStop(1, '#07191f');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    var rg = ctx.createRadialGradient(W * 0.5, H * 0.4, 2, W * 0.5, H * 0.5, W * 0.65);
    rg.addColorStop(0, 'rgba(255, 214, 130, 0.32)');
    rg.addColorStop(0.55, 'rgba(255, 214, 130, 0.06)');
    rg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, W, H);
    // bingkai lingkaran samar
    ctx.strokeStyle = 'rgba(255, 229, 169, 0.14)';
    ctx.lineWidth = Math.max(1, W * 0.012);
    ctx.beginPath();
    ctx.arc(W * 0.5, H * 0.52, W * 0.37, 0, TAU);
    ctx.stroke();
    // bintang-bintang kecil
    for (var i = 0; i < 9; i++) {
      var px = hash(i, 11) * W, py = hash(i, 23) * H * 0.7, s = Math.max(1, Math.round(W * 0.012));
      ctx.fillStyle = 'rgba(255, 235, 190,' + (0.22 + hash(i, 5) * 0.35) + ')';
      ctx.fillRect(Math.round(px), Math.round(py), s, s);
    }
    ctx.restore();
  }

  function drawBigStar(ctx, cx, cy, R) {
    // Bintang lima sudut bergaya piksel: uji titik dalam poligon untuk setiap blok piksel
    var px = R >= 10 ? 2 : 1;
    var pts = [];
    for (var i = 0; i < 10; i++) {
      var rr = i % 2 === 0 ? R : R * 0.46;
      var a = -Math.PI / 2 + i * Math.PI / 5;
      pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
    }
    function inside(px0, py0) {
      var hit = false;
      for (var ii = 0, jj = 9; ii < 10; jj = ii++) {
        var xi = pts[ii][0], yi = pts[ii][1], xj = pts[jj][0], yj = pts[jj][1];
        if (((yi > py0) !== (yj > py0)) && (px0 < (xj - xi) * (py0 - yi) / (yj - yi) + xi)) hit = !hit;
      }
      return hit;
    }
    for (var y = -R; y <= R; y += px) {
      for (var x = -R; x <= R; x += px) {
        if (!inside(x + px / 2, y + px / 2)) continue;
        var d = Math.hypot(x + px / 2, y + px / 2);
        // cahaya dari kiri atas
        var lit = -(x + y) / (R * 2.2);
        ctx.fillStyle = d < R * 0.28 ? '#fffbe9' : (lit > 0.16 ? '#ffe596' : (lit > -0.18 ? '#ffd06a' : '#eda843'));
        ctx.fillRect(cx + x, cy + y, px, px);
      }
    }
    // kilau kecil di inti
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - px, cy - px * 2, px, px * 2);
    ctx.fillRect(cx - px * 2, cy - px, px * 2, px);
  }

  Art.drawPortrait = function (canvas, key) {
    if (!canvas) return;
    // Portrait dialog boleh memakai backing lebih tinggi (PORTRAIT_SCALE);
    // ukuran tampilan tetap diatur CSS. Portrait lain (HUD/avatar) tidak
    // diubah karena komposisinya diatur game.js dengan skala tetap.
    var render = BF.Render;
    if (render && render.ensure && canvas.id === 'dialogue-portrait') render.ensure(canvas, 'portrait');
    var ctx = canvas.getContext('2d');
    var W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.imageSmoothingEnabled = false;
    portraitBackdrop(ctx, W, H, key === 'nara' || key === 'laras' || key === 'ratna' || key === 'arsa');
    if (key === 'narrator') {
      glow(ctx, W / 2, H * 0.5, W * 0.45, 'rgba(255, 204, 96, 0.35)', 1);
      drawBigStar(ctx, W / 2, H * 0.5, W * 0.3);
      return;
    }
    if (key === 'nara') {
      var sh = shadow; // bayangan hanya dekoratif di bawah
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.ellipse(W * 0.5, H * 0.91, W * 0.22, H * 0.05, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
      var s = (H * 0.8) / 24;
      Art.drawHero(ctx, W / 2, H * 0.91, 0, 0, s);
      return;
    }
    if (BF.NPCS && BF.NPCS[key]) {
      var npc = BF.NPCS[key];
      var ps = (H * 0.78) / 24;
      Art.drawPerson(ctx, W / 2, H * 0.92, npc.look, 0, 0, ps);
      return;
    }
    var enemyKey = null;
    if (BF.ENEMIES) {
      Object.keys(BF.ENEMIES).forEach(function (id) {
        if (BF.ENEMIES[id].sprite === key) enemyKey = id;
      });
    }
    if (enemyKey) {
      var sprite = key;
      var m = ENEMY_METRICS[sprite] || { w: 34, h: 34 };
      var es = Math.min((W * 0.76) / m.w, (H * 0.72) / m.h);
      Art.drawEnemy(ctx, sprite, W / 2, H * 0.9, es, 0, { bob: false });
      return;
    }
    // fallback: bintang
    glow(ctx, W / 2, H * 0.5, W * 0.45, 'rgba(255, 204, 96, 0.3)', 1);
    drawBigStar(ctx, W / 2, H * 0.5, W * 0.28);
  };

  /* =========================================================
     ILUSTRASI LAYAR JUDUL (320 x 180 logika, diperbesar 4x)
     Backing default 1280x720. Bila BF.Config.TITLE_SCALE = 2,
     BF.Render mengubah backing menjadi 2560x1440 dan fungsi ini
     menggambar ulang seluruh adegan 320x180 pada skala 8x; tata
     letak CSS (object-fit: cover) tidak berubah.
     ========================================================= */
  var TITLE_STARS = [];
  for (var si = 0; si < 84; si++) {
    TITLE_STARS.push({
      x: Math.floor(hash(si, 3) * 320), y: Math.floor(hash(si, 7) * 122),
      s: hash(si, 13) > 0.85 ? 2 : 1, p: hash(si, 17) * TAU, sp: 0.4 + hash(si, 21) * 1.1
    });
  }
  var TITLE_FLIES = [];
  for (var fi = 0; fi < 16; fi++) {
    TITLE_FLIES.push({
      x: 172 + hash(fi, 31) * 135, y: 124 + hash(fi, 37) * 48,
      p: hash(fi, 41) * TAU, sp: 0.3 + hash(fi, 43) * 0.5, r: 3 + hash(fi, 47) * 5
    });
  }

  function drawTitleTree(ctx, time) {
    // pohon besar di tepi kanan sebagai bingkai
    R(ctx, '#041314', 298, 86, 12, 96);
    R(ctx, '#071b1b', 295, 112, 7, 70);
    R(ctx, '#071b1b', 311, 120, 5, 62);
    poly(ctx, '#041314', [[301, 122], [282, 100], [284, 96], [304, 110]]);
    poly(ctx, '#041314', [[306, 108], [320, 82], [324, 86], [309, 118]]);
    R(ctx, '#0d2b28', 296, 126, 2, 36);
    R(ctx, '#0d2b28', 300, 150, 1, 22);
    R(ctx, '#061717', 292, 172, 24, 5);

    var canopyDark = [16, 26, 36, 44, 52, 58, 62, 66, 68, 68, 66, 62, 56, 48, 38, 26, 14];
    blob(ctx, 306, 8, canopyDark, 6, '#051718');
    blob(ctx, 303, 14, [12, 22, 32, 40, 46, 52, 56, 58, 56, 50, 42, 32, 20], 6, '#0a2324');
    R(ctx, '#12322e', 282, 56, 6, 4);
    R(ctx, '#12322e', 288, 44, 5, 3);
    R(ctx, '#173a33', 296, 36, 5, 3);
    R(ctx, '#12322e', 314, 66, 6, 4);
    R(ctx, '#183d31', 277, 72, 5, 3);
    R(ctx, '#0d2726', 320, 98, 4, 8);
    R(ctx, '#0d2726', 276, 90, 5, 9);
    // daun berguguran
    for (var i = 0; i < 4; i++) {
      var ph = (time * (0.06 + i * 0.01) + i * 0.27) % 1;
      var lx = 284 - ph * 28 + Math.sin(time + i) * 4;
      var ly = 88 + ph * 64;
      ctx.fillStyle = i % 2 ? '#d49a45' : '#7aa55f';
      ctx.fillRect(Math.round(lx), Math.round(ly), 2, 1);
    }
  }

  function drawTitleVillage(ctx, time) {
    // bukit jauh
    poly(ctx, '#0c2a31', [[0, 130], [0, 118], [28, 112], [58, 121], [92, 114], [126, 122], [158, 112], [190, 119], [230, 113], [270, 122], [320, 116], [320, 132]]);
    // kuil di bukit jauh
    R(ctx, '#0a232b', 165, 99, 22, 21);
    R(ctx, '#0a232b', 171, 92, 10, 8);
    poly(ctx, '#0a232b', [[160, 100], [176, 88], [192, 100]]);
    R(ctx, '#0a232b', 173, 80, 3, 10);
    poly(ctx, '#0a232b', [[171, 83], [174.5, 75], [178, 83]]);
    R(ctx, '#f6c868', 172, 104, 2, 4);
    R(ctx, '#f6c868', 180, 104, 2, 4);
    glow(ctx, 177, 105, 13, 'rgba(255, 205, 110, 0.35)', 1);

    // bukit tengah
    poly(ctx, '#0a2226', [[0, 144], [0, 134], [36, 131], [78, 135], [118, 129], [160, 134], [198, 128], [238, 134], [280, 130], [320, 135], [320, 160], [0, 160]]);
    // desa di bukit
    function house(x, y, w, h, roofH, chimney) {
      R(ctx, '#0b2325', x, y, w, h);
      poly(ctx, '#071a1c', [[x - 3, y + 1], [x + w / 2, y - roofH], [x + w + 3, y + 1]]);
      R(ctx, '#ffd27d', x + 4, y + 5, 3, 4);
      R(ctx, '#f3b554', x + w - 9, y + 5, 3, 4);
      R(ctx, '#1b362f', x + w / 2 - 2, y + h - 7, 4, 7);
      if (chimney) { R(ctx, '#071a1c', x + w - 8, y - roofH + 3, 4, roofH - 3); }
      glow(ctx, x + 5, y + 7, 10, 'rgba(255, 196, 96, 0.25)', 1);
    }
    house(184, 137, 17, 12, 9, true);
    house(207, 133, 22, 15, 12, true);
    house(238, 138, 15, 11, 8, false);
    house(260, 133, 20, 14, 11, true);
    house(285, 140, 13, 10, 7, false);
    // menara kecil / gapura
    R(ctx, '#0a2226', 230, 124, 4, 20);
    poly(ctx, '#071a1c', [[227, 125], [232, 117], [237, 125]]);
    R(ctx, '#ffd27d', 231, 131, 2, 3);
    glow(ctx, 232, 132, 10, 'rgba(255, 205, 110, 0.25)', 1);
    // pohon-pohon desa
    for (var i = 0; i < 9; i++) {
      var tx = 174 + i * 16 + hash(i, 4) * 6;
      var ty = 143 - (i % 2) * 3;
      R(ctx, '#07191b', tx, ty - 9, 2, 9);
      R(ctx, '#0a2425', tx - 4, ty - 15, 10, 7);
      R(ctx, '#0d2c2b', tx - 2, ty - 18, 6, 4);
    }
  }

  function drawTitle(ctx, time) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    var W = ctx.canvas.width, H = ctx.canvas.height;
    var sx = W / 320, sy = H / 180;
    ctx.setTransform(sx, 0, 0, sy, 0, 0);
    ctx.clearRect(0, 0, 320, 180);

    // langit
    var sky = ctx.createLinearGradient(0, 0, 0, 140);
    sky.addColorStop(0, '#03111f');
    sky.addColorStop(0.35, '#08263a');
    sky.addColorStop(0.68, '#174752');
    sky.addColorStop(0.9, '#4a7670');
    sky.addColorStop(1, '#9a8a6c');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 320, 180);

    // bintang
    for (var i = 0; i < TITLE_STARS.length; i++) {
      var st = TITLE_STARS[i];
      var a = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(time * st.sp + st.p));
      ctx.fillStyle = 'rgba(255, 239, 203,' + a.toFixed(3) + ')';
      ctx.fillRect(st.x, st.y, st.s, st.s);
      if (st.s > 1) {
        ctx.fillStyle = 'rgba(255, 239, 203,' + (a * 0.35).toFixed(3) + ')';
        ctx.fillRect(st.x - 1, st.y, 4, 1);
        ctx.fillRect(st.x, st.y - 1, 1, 4);
      }
    }

    // pita awan tipis
    for (var c = 0; c < 5; c++) {
      var cx = ((c * 86 + time * (1.2 + c * 0.2)) % 380) - 40;
      var cy = 88 + c * 7;
      ctx.fillStyle = 'rgba(210, 180, 140,' + (0.05 + c * 0.012) + ')';
      ctx.fillRect(Math.round(cx), cy, 72 + c * 8, 2);
      ctx.fillRect(Math.round(cx) + 14, cy + 2, 42, 1);
    }

    // bintang fajar
    var pulse = 1 + Math.sin(time * 1.25) * 0.055;
    glow(ctx, 236, 36, 62 + Math.sin(time * 1.25) * 4, 'rgba(255, 205, 108, 0.62)', 1);
    glow(ctx, 236, 36, 25, 'rgba(255, 243, 205, 0.9)', 1);
    ctx.save();
    ctx.translate(236, 36);
    ctx.scale(pulse, pulse);
    drawBigStar(ctx, 0, 0, 15);
    ctx.restore();
    // kilau kecil di sekitar bintang
    for (var k = 0; k < 5; k++) {
      var ang = time * (0.25 + k * 0.04) + k * 1.3;
      var rr = 20 + k * 3.5;
      var kx = 236 + Math.cos(ang) * rr, ky = 36 + Math.sin(ang) * rr * 0.72;
      var ka = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(time * 2 + k * 2.1));
      ctx.fillStyle = 'rgba(255, 234, 179,' + ka.toFixed(3) + ')';
      ctx.fillRect(Math.round(kx), Math.round(ky), 2, 2);
      ctx.fillStyle = 'rgba(255, 234, 179,' + (ka * 0.35).toFixed(3) + ')';
      ctx.fillRect(Math.round(kx) - 2, Math.round(ky), 6, 1);
      ctx.fillRect(Math.round(kx), Math.round(ky) - 2, 1, 6);
    }

    drawTitleVillage(ctx, time);

    // bukit depan
    poly(ctx, '#071c1e', [[0, 156], [0, 145], [38, 142], [78, 147], [118, 143], [158, 148], [198, 140], [238, 144], [272, 149], [320, 146], [320, 180], [0, 180]]);
    poly(ctx, '#051517', [[0, 167], [0, 160], [44, 157], [90, 162], [136, 158], [176, 166], [220, 161], [262, 166], [320, 160], [320, 180], [0, 180]]);

    // jalan setapak yang memantulkan cahaya
    poly(ctx, '#14342f', [[224, 180], [242, 151], [249, 151], [246, 180]]);
    poly(ctx, '#1d4037', [[232, 180], [243, 152], [246, 152], [241, 180]]);
    glow(ctx, 243, 150, 22, 'rgba(255, 200, 100, 0.26)', 1);

    // semak & rumput
    for (var g = 0; g < 26; g++) {
      var gx = 150 + hash(g, 53) * 160, gy = 152 + hash(g, 59) * 26;
      if (gx > 210 && gx < 250 && gy > 150) continue;
      ctx.fillStyle = g % 3 === 0 ? '#0f2e28' : '#0b2523';
      ctx.fillRect(Math.round(gx), Math.round(gy), 1, 2);
      ctx.fillRect(Math.round(gx) + 2, Math.round(gy) + 1, 1, 2);
    }
    // bunga kecil
    for (var f = 0; f < 12; f++) {
      var fx = 176 + hash(f, 61) * 110, fy = 156 + hash(f, 67) * 20;
      if (fx > 222 && fx < 247) continue;
      ctx.fillStyle = f % 2 ? '#f3c56a' : '#e99184';
      ctx.fillRect(Math.round(fx), Math.round(fy), 1, 1);
    }

    drawTitleTree(ctx, time);

    // Nara dan lentera
    glow(ctx, 247, 160, 28, 'rgba(255, 195, 94, 0.35)', 1);
    shadow(ctx, 244, 169, 13, 3.4, 0.45);
    Art.drawHero(ctx, 244, 169, 2, 0, 2);
    // lentera di tangan
    var lx = 268, ly = 150 + Math.sin(time * 1.6) * 1.2;
    glow(ctx, lx + 2, ly + 3, 24, 'rgba(255, 200, 106, 0.75)', 1);
    glow(ctx, lx + 2, ly + 3, 9, 'rgba(255, 245, 210, 0.95)', 1);
    R(ctx, '#8a603c', 264, 138, 1, 9);
    R(ctx, '#f1b84e', 263, ly - 2, 7, 2);
    R(ctx, '#ffe4a1', 264, ly, 5, 6);
    R(ctx, '#fff8dc', 265, ly + 1, 3, 4);
    R(ctx, '#b97c2d', 264, ly + 6, 5, 1);
    R(ctx, '#b97c2d', 263, ly, 1, 6);
    R(ctx, '#b97c2d', 269, ly, 1, 6);
    R(ctx, '#d9a24a', 264, ly + 2, 1, 3);
    R(ctx, '#d9a24a', 268, ly + 2, 1, 3);

    // kunang-kunang
    for (var fl = 0; fl < TITLE_FLIES.length; fl++) {
      var fli = TITLE_FLIES[fl];
      var fx2 = fli.x + Math.sin(time * fli.sp + fli.p) * fli.r;
      var fy2 = fli.y + Math.cos(time * fli.sp * 0.7 + fli.p) * fli.r * 0.5;
      var fa = 0.35 + 0.6 * (0.5 + 0.5 * Math.sin(time * (1.2 + fli.sp) + fli.p));
      glow(ctx, fx2, fy2, 4.5, 'rgba(255, 219, 117, 0.85)', fa);
      ctx.fillStyle = 'rgba(255, 246, 190,' + fa.toFixed(3) + ')';
      ctx.fillRect(Math.round(fx2), Math.round(fy2), 1, 1);
    }
    // kabut hangat di lembah
    ctx.fillStyle = 'rgba(35, 73, 65, 0.32)';
    ctx.fillRect(170, 148, 110, 3);
    ctx.fillStyle = 'rgba(35, 73, 65, 0.2)';
    ctx.fillRect(152, 151, 140, 3);

    ctx.restore();
  }

  Art.drawTitle = function (canvas, time) {
    if (!canvas) return;
    var render = BF.Render;
    if (render && render.ensure) render.ensure(canvas, 'title');
    var ctx = canvas.getContext('2d');
    drawTitle(ctx, time);
  };

  // util untuk scenes.js
  Art._util = { R: R, blob: blob, poly: poly, glow: glow, shadow: shadow, hash: hash, shade: shade, HERO_PALETTE: HERO_PALETTE, HERO_DOWN: HERO_DOWN };

  BF.Art = Art;
})();
