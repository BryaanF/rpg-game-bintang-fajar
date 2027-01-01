/* =========================================================
   BINTANG FAJAR — kondisi deklaratif & eksekusi efek cerita
   Konten (data/story.js, data/enemies.js) hanya mendeklarasikan
   kondisi dan efek; modul ini yang mengeksekusinya terhadap state.
   ========================================================= */
(function () {
  'use strict';

  var BF = (window.BF = window.BF || {});
  var U = BF.Util;
  var hasOwn = Object.prototype.hasOwnProperty;
  var OPS = ['eq', 'ne', 'lt', 'lte', 'gt', 'gte', 'in', 'nin'];

  function getPath(source, path) {
    if (!source || typeof path !== 'string') return undefined;
    var parts = path.split('.');
    var cur = source;
    for (var i = 0; i < parts.length; i++) {
      if (cur === null || typeof cur !== 'object' || !U.isSafeKey(parts[i])) return undefined;
      cur = cur[parts[i]];
    }
    return cur;
  }

  function hasOperators(spec) {
    if (!U.isObject(spec)) return false;
    var keys = Object.keys(spec);
    if (!keys.length) return false;
    for (var i = 0; i < keys.length; i++) {
      if (OPS.indexOf(keys[i]) === -1) return false;
    }
    return true;
  }

  function compareOp(op, actual, expected) {
    switch (op) {
      case 'eq': return actual === expected;
      case 'ne': return actual !== expected;
      case 'lt': return actual < expected;
      case 'lte': return actual <= expected;
      case 'gt': return actual > expected;
      case 'gte': return actual >= expected;
      case 'in': return Array.isArray(expected) && expected.indexOf(actual) !== -1;
      case 'nin': return Array.isArray(expected) && expected.indexOf(actual) === -1;
      default: return false;
    }
  }

  function compare(actual, expected) {
    if (hasOperators(expected)) {
      return Object.keys(expected).every(function (op) {
        return compareOp(op, actual, expected[op]);
      });
    }
    return actual === expected;
  }

  function test(condition, state) {
    if (condition === undefined || condition === null) return true;
    if (typeof condition === 'boolean') return condition;
    if (typeof condition === 'function') return !!condition(state);
    if (Array.isArray(condition)) {
      return condition.every(function (c) { return test(c, state); });
    }
    if (!U.isObject(condition)) return false;

    var ok = true;
    if (hasOwn.call(condition, 'all')) {
      var all = Array.isArray(condition.all) ? condition.all : [condition.all];
      ok = ok && all.every(function (c) { return test(c, state); });
    }
    if (hasOwn.call(condition, 'any')) {
      var any = Array.isArray(condition.any) ? condition.any : [condition.any];
      ok = ok && any.some(function (c) { return test(c, state); });
    }
    if (hasOwn.call(condition, 'not')) {
      ok = ok && !test(condition.not, state);
    }
    Object.keys(condition).forEach(function (key) {
      if (key === 'all' || key === 'any' || key === 'not') return;
      if (!compare(getPath(state, key), condition[key])) ok = false;
    });
    return ok;
  }

  function select(entries, state) {
    if (!Array.isArray(entries)) return null;
    for (var i = 0; i < entries.length; i++) {
      var entry = entries[i];
      if (entry && test(entry.when, state)) return entry;
    }
    return null;
  }

  function format(text, state) {
    if (typeof text !== 'string') return text;
    return text.replace(/\{([A-Za-z0-9_.]+)\}/g, function (token, path) {
      var value = getPath(state, path);
      return value === undefined ? token : String(value);
    });
  }

  function resolveText(spec, state) {
    if (typeof spec === 'function') return String(spec(state));
    if (typeof spec === 'string') return format(spec, state);
    return spec === undefined || spec === null ? '' : String(spec);
  }

  var Rules = {
    getPath: getPath,
    compare: compare,
    test: test,
    select: select,
    format: format,
    resolveText: resolveText
  };
  BF.Rules = Rules;

  /* ---------- Efek ---------- */
  function restoreValue(current, maximum, delta) {
    if (delta === 'full') return maximum;
    var amount = Number(delta) || 0;
    return U.clamp(current + amount, 0, maximum);
  }

  var HANDLERS = {
    'item.add': function (state, e) {
      if (BF.Inventory) BF.Inventory.add(state, e.id, e.qty === undefined ? 1 : e.qty);
    },
    'item.remove': function (state, e) {
      if (BF.Inventory) BF.Inventory.remove(state, e.id, e.qty === undefined ? 1 : e.qty);
    },
    'key.add': function (state, e) {
      if (BF.Inventory) BF.Inventory.addKey(state, e.id);
    },
    'key.remove': function (state, e) {
      if (BF.Inventory) BF.Inventory.removeKey(state, e.id);
    },
    'gold.add': function (state, e) {
      state.player.gold = Math.max(0, (state.player.gold || 0) + (Number(e.amount) || 0));
    },
    'flag.set': function (state, e) {
      if (!U.isSafeKey(e.flag)) return;
      if (!state.flags) state.flags = {};
      state.flags[e.flag] = e.value === undefined ? true : !!e.value;
    },
    'quest.set': function (state, e) {
      if (BF.Quests && BF.Quests.setStage) {
        BF.Quests.setStage(state, e.quest, e.stage);
      } else if (state.quests && U.isSafeKey(e.quest)) {
        state.quests[e.quest] = Math.max(0, Math.floor(Number(e.stage) || 0));
      }
    },
    'quest.complete': function (state) {
      state.completed = true;
    },
    'defeat.mark': function (state, e) {
      if (!U.isSafeKey(e.enemy)) return;
      if (!state.defeated) state.defeated = {};
      state.defeated[e.enemy] = true;
    },
    'restore': function (state, e) {
      var p = state.player;
      if (e.hp !== undefined) p.hp = restoreValue(p.hp, p.maxHp, e.hp);
      if (e.mp !== undefined) p.mp = restoreValue(p.mp, p.maxMp, e.mp);
    },
    'toast': function (state, e) {
      return { type: 'toast', text: resolveText(e.text, state), tone: e.tone || 'good', delay: Number(e.delay) || 0 };
    },
    'sfx': function (state, e) {
      return { type: 'sfx', name: e.name };
    },
    'dialogue': function (state, e) {
      return { type: 'dialogue', id: e.id };
    }
  };

  function run(state, spec, events) {
    if (!spec) return;
    if (Array.isArray(spec)) {
      spec.forEach(function (item) { run(state, item, events); });
      return;
    }
    if (typeof spec !== 'object') return;
    if (!spec.type) {
      run(state, test(spec.when, state) ? spec.then : spec.else, events);
      return;
    }
    var handler = HANDLERS[spec.type];
    if (!handler) {
      if (window.console && console.warn) console.warn('[Bintang Fajar] Efek tidak dikenal:', spec.type);
      return;
    }
    var out = handler(state, spec);
    if (Array.isArray(out)) events.push.apply(events, out);
    else if (out) events.push(out);
  }

  /** Terapkan daftar efek; kembalikan event presentasi (toast/sfx/dialogue). */
  function apply(state, effects) {
    var events = [];
    run(state, effects, events);
    return events;
  }

  BF.Effects = { apply: apply, handlers: HANDLERS };
})();
