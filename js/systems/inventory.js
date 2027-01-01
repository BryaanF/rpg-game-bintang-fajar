/* =========================================================
   BINTANG FAJAR — inventaris, perlengkapan, item, dan toko
   Aturan item dijelaskan data; modul ini mengeksekusinya.
   ========================================================= */
(function () {
  'use strict';

  var BF = (window.BF = window.BF || {});
  var U = BF.Util;
  var MAX_STACK = 99;

  function itemDef(id) {
    return BF.ITEMS ? BF.ITEMS[id] : null;
  }

  function add(state, id, qty) {
    if (!state || !itemDef(id)) return 0;
    var n = qty === undefined ? 1 : Math.floor(Number(qty));
    if (!(n > 0)) return 0;
    if (!state.inventory) state.inventory = {};
    var before = state.inventory[id] || 0;
    state.inventory[id] = Math.min(MAX_STACK, before + n);
    return state.inventory[id] - before;
  }

  function remove(state, id, qty) {
    if (!state || !state.inventory) return 0;
    var have = state.inventory[id] || 0;
    var n = qty === undefined ? 1 : Math.floor(Number(qty));
    if (!(n > 0) || have <= 0) return 0;
    var taken = Math.min(have, n);
    if (have - taken > 0) state.inventory[id] = have - taken;
    else delete state.inventory[id];
    return taken;
  }

  function count(state, id) {
    return state && state.inventory ? (state.inventory[id] || 0) : 0;
  }

  function addKey(state, id) {
    if (!state || !BF.KEY_ITEMS || !BF.KEY_ITEMS[id]) return false;
    if (!Array.isArray(state.keyItems)) state.keyItems = [];
    if (state.keyItems.indexOf(id) !== -1) return false;
    state.keyItems.push(id);
    return true;
  }

  function removeKey(state, id) {
    if (!state || !Array.isArray(state.keyItems)) return false;
    var before = state.keyItems.length;
    state.keyItems = state.keyItems.filter(function (k) { return k !== id; });
    return state.keyItems.length !== before;
  }

  function hasKey(state, id) {
    return !!(state && Array.isArray(state.keyItems) && state.keyItems.indexOf(id) !== -1);
  }

  function bonuses(state) {
    var total = {};
    if (!state || !state.equipment) return total;
    Object.keys(state.equipment).forEach(function (slot) {
      var id = state.equipment[slot];
      var it = id && itemDef(id);
      if (!it || !U.isObject(it.modifiers)) return;
      Object.keys(it.modifiers).forEach(function (key) {
        if (!U.isSafeKey(key) || !U.isFiniteNum(it.modifiers[key])) return;
        total[key] = (total[key] || 0) + it.modifiers[key];
      });
    });
    return total;
  }

  function equip(state, id) {
    var it = itemDef(id);
    if (!state || !it || it.category !== 'equipment' || !it.slot) {
      return { ok: false, reason: 'not-equipment' };
    }
    if (!state.equipment) state.equipment = {};
    if (!count(state, id)) return { ok: false, reason: 'empty', item: it };
    var old = state.equipment[it.slot] || null;
    remove(state, id, 1);
    state.equipment[it.slot] = id;
    if (old) add(state, old, 1);
    return { ok: true, kind: 'equipment', item: it, old: old };
  }

  /* Handler efek item. Tambah tipe baru lewat registerUseEffect(). */
  var USE_EFFECTS = {
    restore: function (state, effect) {
      var p = state.player;
      var out = { hp: 0, mp: 0 };
      if (effect.hp !== undefined) {
        var beforeHp = p.hp;
        p.hp = effect.hp === 'full' ? p.maxHp : U.clamp(p.hp + (Number(effect.hp) || 0), 0, p.maxHp);
        out.hp = p.hp - beforeHp;
      }
      if (effect.mp !== undefined) {
        var beforeMp = p.mp;
        p.mp = effect.mp === 'full' ? p.maxMp : U.clamp(p.mp + (Number(effect.mp) || 0), 0, p.maxMp);
        out.mp = p.mp - beforeMp;
      }
      return out;
    }
  };

  function registerUseEffect(type, handler) {
    if (typeof type === 'string' && typeof handler === 'function') USE_EFFECTS[type] = handler;
  }

  function contextsOf(item) {
    return item && item.use && Array.isArray(item.use.contexts) ? item.use.contexts : [];
  }

  /**
   * Cek apakah item bisa dipakai sekarang. `context`: 'menu' atau 'battle'.
   * Mengembalikan {ok, kind, reason, item}.
   */
  function canUse(state, id, context) {
    var it = itemDef(id);
    if (!state || !it) return { ok: false, reason: 'not-found', item: it || null };
    if (it.category === 'equipment') {
      return context === 'menu'
        ? { ok: true, kind: 'equipment', item: it }
        : { ok: false, reason: 'context', item: it };
    }
    var effects = it.use && Array.isArray(it.use.effects) ? it.use.effects : [];
    if (!effects.length) return { ok: false, reason: 'unusable', item: it };
    if (contextsOf(it).indexOf(context) === -1) return { ok: false, reason: 'context', item: it };
    if (!count(state, id)) return { ok: false, reason: 'empty', item: it };

    var allRestore = effects.every(function (e) { return e && e.type === 'restore'; });
    if (allRestore) {
      var p = state.player;
      var hasHp = effects.some(function (e) { return e.hp !== undefined; });
      var hasMp = effects.some(function (e) { return e.mp !== undefined; });
      var canHp = hasHp && p.hp < p.maxHp;
      var canMp = hasMp && p.mp < p.maxMp;
      if ((hasHp || hasMp) && !canHp && !canMp) {
        return { ok: false, reason: hasHp ? 'hp-full' : 'mp-full', item: it };
      }
    }
    return { ok: true, kind: 'consumable', item: it };
  }

  /**
   * Pakai satu item. Untuk equipment hanya valid di menu.
   * Mengembalikan {ok, kind:'equipment'|'consumable', item, hp, mp, old, reason}.
   * Efek state diterapkan di sini; notifikasi/UI tetap tugas game.js.
   */
  function use(state, id, context) {
    var check = canUse(state, id, context);
    if (!check.ok) return { ok: false, reason: check.reason, item: check.item };
    if (check.kind === 'equipment') return equip(state, id);

    var it = check.item;
    remove(state, id, 1);
    var gains = { hp: 0, mp: 0 };
    it.use.effects.forEach(function (effect) {
      var fn = USE_EFFECTS[effect.type];
      if (!fn) {
        if (window.console && console.warn) console.warn('[Bintang Fajar] Efek item tidak dikenal:', effect.type);
        return;
      }
      var out = fn(state, effect) || {};
      gains.hp += out.hp || 0;
      gains.mp += out.mp || 0;
    });
    return { ok: true, kind: 'consumable', item: it, hp: gains.hp, mp: gains.mp };
  }

  function shopDef(shopId) {
    return BF.SHOPS ? BF.SHOPS[shopId] : null;
  }

  function shopItemIds(shopId) {
    var shop = shopDef(shopId);
    return shop && Array.isArray(shop.items) ? shop.items.filter(function (id) { return !!itemDef(id); }) : [];
  }

  function buy(state, shopId, itemId) {
    var shop = shopDef(shopId);
    var it = itemDef(itemId);
    if (!state || !shop || !it) return { ok: false, reason: 'not-found', item: it || null };
    if (shop.items.indexOf(itemId) === -1) return { ok: false, reason: 'not-sold', item: it };
    if (!U.isFiniteNum(it.price) || it.price < 0) return { ok: false, reason: 'no-price', item: it };
    if (state.player.gold < it.price) return { ok: false, reason: 'gold', item: it };
    state.player.gold -= it.price;
    add(state, itemId, 1);
    return { ok: true, item: it, paid: it.price };
  }

  /** Daftar item tas sesuai urutan definisi BF.ITEMS. */
  function bagItemIds(state) {
    if (!state || !state.inventory || !BF.ITEMS) return [];
    return Object.keys(BF.ITEMS).filter(function (id) { return (state.inventory[id] || 0) > 0; });
  }

  function itemIdsWithContext(context) {
    if (!BF.ITEMS) return [];
    return Object.keys(BF.ITEMS).filter(function (id) {
      var it = BF.ITEMS[id];
      return it.category !== 'equipment' && contextsOf(it).indexOf(context) !== -1;
    });
  }

  /** Item cepat untuk tombol "Ramuan" di tempur (item pertama berkonteks battle). */
  function quickBattleItem() {
    return itemIdsWithContext('battle')[0] || null;
  }

  BF.Inventory = {
    MAX_STACK: MAX_STACK,
    add: add,
    remove: remove,
    count: count,
    addKey: addKey,
    removeKey: removeKey,
    hasKey: hasKey,
    bonuses: bonuses,
    equip: equip,
    canUse: canUse,
    use: use,
    registerUseEffect: registerUseEffect,
    useEffectTypes: function () { return Object.keys(USE_EFFECTS); },
    shopItemIds: shopItemIds,
    shop: shopDef,
    buy: buy,
    bagItemIds: bagItemIds,
    quickBattleItem: quickBattleItem
  };
})();
