/* =========================================================
   BINTANG FAJAR — state, normalisasi, migrasi, dan penyimpanan
   Satu-satunya modul yang tahu format save.
   ========================================================= */
(function () {
  'use strict';

  var BF = (window.BF = window.BF || {});
  var U = BF.Util;
  var Config = BF.Config;
  var P = BF.PROGRESS;

  function getStorage(storage) {
    if (storage) return storage;
    try { return window.localStorage; } catch (e) { return null; }
  }

  function questIds() {
    if (BF.QUESTS) return Object.keys(BF.QUESTS);
    return Object.keys(P.quests || {});
  }

  function maxStage(questId) {
    var q = BF.QUESTS && BF.QUESTS[questId];
    // Modul state tetap bisa diuji/dipakai sebelum data cerita dimuat.
    return q && q.stages && q.stages.length ? q.stages.length - 1 : Infinity;
  }

  /* ---------- Migrasi format save ---------- */
  function v1ToV2(raw) {
    var s = U.clone(raw || {});
    var flags = U.isObject(s.flags) ? U.clone(s.flags) : {};
    var lit = U.isFiniteNum(s.litPillars) ? s.litPillars : 0;
    if (lit >= 2) {
      flags.brazier1 = true;
      flags.brazier2 = true;
    } else if (lit === 1 && flags.brazier1 !== true && flags.brazier2 !== true) {
      flags.brazier1 = true;
    }
    s.flags = flags;

    var quests = U.isObject(s.quests) ? U.clone(s.quests) : {};
    if (!U.isFiniteNum(quests.main)) {
      quests.main = U.isFiniteNum(s.mainQuest) ? s.mainQuest : 0;
    }
    if (!U.isFiniteNum(quests.side)) {
      quests.side = U.isFiniteNum(s.sideQuest) ? s.sideQuest : 0;
    }
    if (flags.brazier1 === true && flags.brazier2 === true && quests.main === 2) quests.main = 3;
    if (s.defeated && s.defeated.serigala && quests.main < 2) quests.main = 2;
    if ((s.defeated && s.defeated.raja) || s.completed) quests.main = 4;
    if (quests.main >= 4) s.completed = true;
    s.quests = quests;

    delete s.mainQuest;
    delete s.sideQuest;
    delete s.litPillars;
    s.version = 2;
    return s;
  }

  var MIGRATIONS = { 1: v1ToV2 };

  function versionOf(raw) {
    if (U.isFiniteNum(raw.version)) return raw.version;
    return U.isObject(raw.quests) ? 2 : 1;
  }

  function migrate(raw) {
    var s = U.isObject(raw) ? U.clone(raw) : {};
    var version = versionOf(s);
    while (version < Config.SAVE_VERSION) {
      var fn = MIGRATIONS[version];
      if (!fn) break;
      s = fn(s) || s;
      version = U.isFiniteNum(s.version) ? s.version : version + 1;
    }
    s.version = Config.SAVE_VERSION;
    return s;
  }

  /* ---------- Normalisasi ---------- */
  function normalizePlayer(raw) {
    var src = U.isObject(raw) ? raw : {};
    var base = P.player;
    var maxLevel = BF.LEVEL_UP.maxLevel;
    var p = {
      lvl: U.clamp(Math.floor(U.isFiniteNum(src.lvl) ? src.lvl : base.lvl), 1, maxLevel),
      xp: Math.max(0, Math.floor(U.isFiniteNum(src.xp) ? src.xp : base.xp)),
      maxHp: Math.max(1, Math.floor(U.isFiniteNum(src.maxHp) ? src.maxHp : base.maxHp)),
      maxMp: Math.max(0, Math.floor(U.isFiniteNum(src.maxMp) ? src.maxMp : base.maxMp)),
      atk: Math.max(1, Math.floor(U.isFiniteNum(src.atk) ? src.atk : base.atk)),
      def: Math.max(0, Math.floor(U.isFiniteNum(src.def) ? src.def : base.def)),
      gold: Math.max(0, Math.floor(U.isFiniteNum(src.gold) ? src.gold : base.gold))
    };
    p.hp = U.clamp(Math.floor(U.isFiniteNum(src.hp) ? src.hp : base.hp), 0, p.maxHp);
    p.mp = U.clamp(Math.floor(U.isFiniteNum(src.mp) ? src.mp : base.mp), 0, p.maxMp);
    return p;
  }

  function normalizeInventory(raw) {
    var inv = {};
    var items = BF.ITEMS || {};
    if (U.isObject(raw)) {
      Object.keys(raw).forEach(function (id) {
        var n = raw[id];
        if (U.isSafeKey(id) && items[id] && U.isFiniteNum(n) && n > 0) {
          inv[id] = Math.min(99, Math.floor(n));
        }
      });
      return inv;
    }
    Object.keys(P.inventory).forEach(function (id) {
      if (items[id] !== undefined) inv[id] = P.inventory[id];
    });
    return inv;
  }

  function normalizeEquipment(raw) {
    var src = U.isObject(raw) ? raw : {};
    var slots = Object.keys(BF.EQUIPMENT_SLOTS || P.equipment);
    var eq = {};
    slots.forEach(function (slot) {
      var id = src[slot];
      eq[slot] = (typeof id === 'string' && BF.ITEMS && BF.ITEMS[id] && BF.ITEMS[id].slot === slot) ? id : null;
    });
    return eq;
  }

  function normalizeKeyItems(raw) {
    var out = [];
    var src = Array.isArray(raw) ? raw : P.keyItems;
    src.forEach(function (id) {
      if (BF.KEY_ITEMS && BF.KEY_ITEMS[id] && out.indexOf(id) === -1) out.push(id);
    });
    return out;
  }

  function normalizeQuests(raw) {
    var src = U.isObject(raw) ? raw : {};
    var out = {};
    questIds().forEach(function (id) {
      var value = U.isFiniteNum(src[id]) ? Math.floor(src[id]) : ((P.quests && P.quests[id]) || 0);
      out[id] = U.clamp(value, 0, maxStage(id));
    });
    return out;
  }

  function normalizeBoolMap(defaults, raw) {
    var out = {};
    Object.keys(defaults || {}).forEach(function (k) { out[k] = !!defaults[k]; });
    if (U.isObject(raw)) {
      Object.keys(raw).forEach(function (k) {
        if (U.isSafeKey(k) && typeof raw[k] === 'boolean') out[k] = raw[k];
      });
    }
    return out;
  }

  function normalizeStats(raw) {
    var src = U.isObject(raw) ? raw : {};
    var base = P.stats;
    return {
      battles: Math.max(0, Math.floor(U.isFiniteNum(src.battles) ? src.battles : base.battles)),
      wins: Math.max(0, Math.floor(U.isFiniteNum(src.wins) ? src.wins : base.wins)),
      coinsEarned: Math.max(0, Math.floor(U.isFiniteNum(src.coinsEarned) ? src.coinsEarned : base.coinsEarned)),
      steps: Math.max(0, U.isFiniteNum(src.steps) ? src.steps : base.steps)
    };
  }

  function normalize(raw) {
    var s = migrate(raw);
    var T = Config.TILE;
    var maps = BF.World && BF.World.prepare ? BF.World.prepare() : (BF.maps || null);

    var quests = normalizeQuests(s.quests);
    var mainMax = maxStage('main');
    var hasMainQuest = !!(BF.QUESTS && BF.QUESTS.main && BF.QUESTS.main.stages && BF.QUESTS.main.stages.length);
    var completed = !!s.completed || (hasMainQuest && quests.main >= mainMax);

    var mapId = typeof s.map === 'string' ? s.map : P.map;
    var map = maps && maps[mapId];
    if (!map) {
      mapId = P.map;
      map = maps && maps[mapId];
    }
    var px = U.isFiniteNum(s.px) ? s.px : P.spawn.px;
    var py = U.isFiniteNum(s.py) ? s.py : P.spawn.py;
    if (map) {
      px = U.clamp(px, 20, Math.max(20, map.w * T - 20));
      py = U.clamp(py, 20, Math.max(20, map.h * T - 20));
    }

    return {
      version: Config.SAVE_VERSION,
      player: normalizePlayer(s.player),
      inventory: normalizeInventory(s.inventory),
      equipment: normalizeEquipment(s.equipment),
      keyItems: normalizeKeyItems(s.keyItems),
      quests: quests,
      flags: normalizeBoolMap(P.flags, s.flags),
      defeated: normalizeBoolMap(P.defeated, s.defeated),
      completed: completed,
      map: mapId,
      px: px,
      py: py,
      dir: [0, 1, 2, 3].indexOf(s.dir) !== -1 ? s.dir : P.spawn.dir,
      playTime: U.isFiniteNum(s.playTime) && s.playTime >= 0 ? s.playTime : 0,
      stats: normalizeStats(s.stats),
      savedAt: U.isFiniteNum(s.savedAt) ? s.savedAt : null
    };
  }

  function create() {
    var raw = U.clone(P);
    raw.version = Config.SAVE_VERSION;
    return normalize(raw);
  }

  function read(storage) {
    var ls = getStorage(storage);
    if (!ls) return null;
    try {
      var raw = ls.getItem(Config.SAVE_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!U.isObject(parsed) || !U.isObject(parsed.player)) return null;
      return normalize(parsed);
    } catch (e) {
      return null;
    }
  }

  function write(state, storage) {
    var ls = getStorage(storage);
    if (!ls || !state) return false;
    try {
      state.savedAt = Date.now();
      ls.setItem(Config.SAVE_KEY, JSON.stringify(state));
      return true;
    } catch (e) {
      return false;
    }
  }

  function remove(storage) {
    var ls = getStorage(storage);
    if (!ls) return false;
    try {
      ls.removeItem(Config.SAVE_KEY);
      return true;
    } catch (e) {
      return false;
    }
  }

  function countBraziers(state) {
    var ids = P.braziers || [];
    var n = 0;
    ids.forEach(function (id) {
      if (state && state.flags && state.flags[id]) n++;
    });
    return n;
  }

  BF.State = {
    VERSION: Config.SAVE_VERSION,
    create: create,
    normalize: normalize,
    migrate: migrate,
    read: read,
    write: write,
    remove: remove,
    countBraziers: countBraziers
  };
  BF.INITIAL_STATE = create;
})();
