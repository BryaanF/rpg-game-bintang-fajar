/* =========================================================
   BINTANG FAJAR — konfigurasi mesin, keseimbangan, nilai awal
   Dimuat pertama; jangan bergantung pada berkas lain.
   ========================================================= */
(function () {
  'use strict';

  var BF = (window.BF = window.BF || {});

  var Config = {
    // Nama kunci lama dipertahankan agar simpanan pemain tidak hilang.
    // Versi format save dikelola terpisah lewat SAVE_VERSION.
    SAVE_KEY: 'bintangFajar_save_v1',
    SAVE_VERSION: 2,
    MUTE_KEY: 'bintangFajar_muted',

    TILE: 32,
    VIEW_W: 640,
    VIEW_H: 360,
    TITLE_W: 1280,
    TITLE_H: 720,
    // 1 = resolusi logika saat ini. Naikkan ke 2 untuk render 1280×720.
    RENDER_SCALE: 1,
    TITLE_SCALE: 1,
    PORTRAIT_SCALE: 1,

    PLAYER_SPEED: 106,
    ENCOUNTER: {
      step: 26,
      minDistance: 150,
      chanceMultiplier: 0.72,
      exitSafeRadius: 130
    },
    RESPAWN: { goldLossRatio: 0.1 }
  };

  BF.Config = Config;
  BF.TILE = Config.TILE;
  BF.VIEW_W = Config.VIEW_W;
  BF.VIEW_H = Config.VIEW_H;
  BF.SAVE_KEY = Config.SAVE_KEY;
  BF.MUTE_KEY = Config.MUTE_KEY;

  // Semua angka keseimbangan tempur ada di sini agar mudah diuji dan diatur.
  BF.FORMULA = {
    sinarPower: 1.55,
    sinarFlat: 2.0,
    prayerHeal: 0.22,
    guardMp: 6,
    guardReduce: 0.42,
    prayerReduce: 0.6,
    fleeChance: 0.7,

    critChance: 0.12,
    critMultiplier: 1.5,
    attackDefenseScale: 0.62,
    attackVarianceMin: 0.92,
    attackVarianceRange: 0.16,
    sinarVarianceMin: 0.95,
    sinarVarianceRange: 0.10,
    enemyDefenseScale: 0.55,
    enemyVarianceMin: 0.9,
    enemyVarianceRange: 0.2
  };

  BF.SKILL_COST = { sinar: 7, doa: 7 };
  BF.XP_TABLE = [0, 30, 70, 120, 180, 250, 330, 420, 520, 640];
  BF.LEVEL_UP = { maxLevel: 10, maxHp: 10, maxMp: 5, atk: 2, def: 1 };
  BF.xpToNext = function (lvl) {
    return BF.XP_TABLE[Math.min(lvl, BF.XP_TABLE.length - 1)] || 0;
  };

  // Nilai awal permainan (state v2). Dipakai BF.State untuk membuat save baru.
  BF.PROGRESS = {
    player: {
      lvl: 1, xp: 0, hp: 64, maxHp: 64, mp: 26, maxMp: 26,
      atk: 12, def: 5, gold: 25
    },
    inventory: { potion: 3, tea: 1, hipotion: 0 },
    equipment: { weapon: null, armor: null },
    keyItems: [],
    quests: { main: 0, side: 0 },
    flags: { moonflowerPicked: false, brazier1: false, brazier2: false },
    defeated: { serigala: false, raja: false },
    braziers: ['brazier1', 'brazier2'],
    stats: { battles: 0, wins: 0, coinsEarned: 0, steps: 0 },
    map: 'village',
    spawn: { px: 5.5 * Config.TILE, py: 5.98 * Config.TILE, dir: 0 }
  };
})();
