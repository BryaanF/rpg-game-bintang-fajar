/* =========================================================
   BINTANG FAJAR — validasi konten saat boot & unit test
   Menangkap referensi putus (item, ikon, dialog, efek, peta)
   sebelum bug kecil menjadi crash saat bermain.
   ========================================================= */
(function () {
  'use strict';

  var BF = (window.BF = window.BF || {});
  var hasOwn = Object.prototype.hasOwnProperty;
  var CONDITION_OPS = ['eq', 'ne', 'lt', 'lte', 'gt', 'gte', 'in', 'nin'];

  function flag(issues, message) {
    issues.push(message);
  }

  function isNonEmptyString(value) {
    return typeof value === 'string' && value.trim().length > 0;
  }

  function isNum(value) {
    return typeof value === 'number' && isFinite(value);
  }

  function isObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
  }

  function checkIcon(issues, ref, where) {
    if (!isNonEmptyString(ref) || ref.charAt(0) !== '#') {
      flag(issues, where + ': ikon tidak valid (' + ref + ')');
      return;
    }
    if (typeof document !== 'undefined' && !document.getElementById(ref.slice(1))) {
      flag(issues, where + ': simbol ikon ' + ref + ' tidak ada di index.html');
    }
  }

  function checkCondition(condition, where, issues) {
    if (condition === undefined || condition === null || typeof condition === 'boolean' || typeof condition === 'function') return;
    if (Array.isArray(condition)) {
      condition.forEach(function (c, i) { checkCondition(c, where + '[' + i + ']', issues); });
      return;
    }
    if (!isObject(condition)) {
      flag(issues, where + ': kondisi harus object, boolean, atau function');
      return;
    }
    if (hasOwn.call(condition, 'all')) checkCondition(condition.all, where + '.all', issues);
    if (hasOwn.call(condition, 'any')) checkCondition(condition.any, where + '.any', issues);
    if (hasOwn.call(condition, 'not')) checkCondition(condition.not, where + '.not', issues);
    Object.keys(condition).forEach(function (key) {
      if (key === 'all' || key === 'any' || key === 'not') return;
      var spec = condition[key];
      if (isObject(spec)) {
        Object.keys(spec).forEach(function (op) {
          if (CONDITION_OPS.indexOf(op) === -1) {
            flag(issues, where + ': operator kondisi tidak dikenal "' + op + '" pada ' + key);
          }
        });
      }
    });
  }

  function checkEffects(effects, where, issues, depth) {
    if (effects === undefined || effects === null) return;
    if (!Array.isArray(effects)) {
      flag(issues, where + ': effects harus array');
      return;
    }
    if ((depth || 0) > 8) {
      flag(issues, where + ': efek bersarang terlalu dalam');
      return;
    }
    effects.forEach(function (e, index) {
      var at = where + '[' + index + ']';
      if (!isObject(e)) { flag(issues, at + ': efek harus object'); return; }
      if (!e.type) {
        if (!hasOwn.call(e, 'then') && !hasOwn.call(e, 'else')) {
          flag(issues, at + ': efek kondisional tanpa then/else');
          return;
        }
        if (hasOwn.call(e, 'when')) checkCondition(e.when, at + '.when', issues);
        checkEffects(e.then, at + '.then', issues, (depth || 0) + 1);
        checkEffects(e.else, at + '.else', issues, (depth || 0) + 1);
        return;
      }
      if (!BF.Effects || !hasOwn.call(BF.Effects.handlers, e.type)) {
        flag(issues, at + ': tipe efek tidak dikenal "' + e.type + '"');
        return;
      }
      switch (e.type) {
        case 'item.add':
        case 'item.remove':
          if (!BF.ITEMS || !hasOwn.call(BF.ITEMS, e.id)) flag(issues, at + ': item tidak dikenal "' + e.id + '"');
          if (e.qty !== undefined && (!isNum(e.qty) || e.qty <= 0)) flag(issues, at + ': qty harus angka positif');
          break;
        case 'key.add':
        case 'key.remove':
          if (!BF.KEY_ITEMS || !hasOwn.call(BF.KEY_ITEMS, e.id)) flag(issues, at + ': key item tidak dikenal "' + e.id + '"');
          break;
        case 'gold.add':
          if (!isNum(e.amount)) flag(issues, at + ': amount harus angka');
          break;
        case 'flag.set':
          if (!isNonEmptyString(e.flag)) flag(issues, at + ': flag wajib diisi');
          if (e.value !== undefined && typeof e.value !== 'boolean') flag(issues, at + ': value flag harus boolean');
          break;
        case 'quest.set':
          if (!BF.QUESTS || !hasOwn.call(BF.QUESTS, e.quest)) flag(issues, at + ': quest tidak dikenal "' + e.quest + '"');
          else if (!isNum(e.stage) || e.stage < 0 || e.stage >= BF.QUESTS[e.quest].stages.length) {
            flag(issues, at + ': stage quest di luar jangkauan');
          }
          break;
        case 'defeat.mark':
          if (!BF.ENEMIES || !hasOwn.call(BF.ENEMIES, e.enemy)) flag(issues, at + ': musuh tidak dikenal "' + e.enemy + '"');
          break;
        case 'restore':
          if (e.hp === undefined && e.mp === undefined) flag(issues, at + ': restore butuh hp atau mp');
          break;
        case 'toast':
          if (!isNonEmptyString(e.text) && typeof e.text !== 'function') flag(issues, at + ': teks toast kosong');
          break;
        case 'sfx':
          if (!isNonEmptyString(e.name)) flag(issues, at + ': nama sfx kosong');
          break;
        case 'dialogue':
          if (!BF.DIALOGUES || !hasOwn.call(BF.DIALOGUES, e.id)) flag(issues, at + ': dialog tidak dikenal "' + e.id + '"');
          break;
        default:
          break;
      }
    });
  }

  function checkLines(lines, where, issues) {
    if (!Array.isArray(lines) || !lines.length) {
      flag(issues, where + ': lines harus array tidak kosong');
      return;
    }
    lines.forEach(function (line, i) {
      var at = where + '[' + i + ']';
      if (!isObject(line)) { flag(issues, at + ': baris dialog harus object'); return; }
      var who = line.who;
      if (!isNonEmptyString(line.text)) flag(issues, at + ': teks dialog kosong');
      var known = who === 'narrator' || who === 'nara' ||
        (BF.NPCS && hasOwn.call(BF.NPCS, who)) ||
        (BF.ENEMIES && hasOwn.call(BF.ENEMIES, who));
      if (!known) flag(issues, at + ': pembicara tidak dikenal "' + who + '"');
    });
  }

  function checkDialogueScript(entries, where, issues) {
    var list = Array.isArray(entries) ? entries : [entries];
    list.forEach(function (entry, i) {
      var at = where + '[' + i + ']';
      if (!isObject(entry)) { flag(issues, at + ': entri dialog harus object'); return; }
      if (hasOwn.call(entry, 'when')) checkCondition(entry.when, at + '.when', issues);
      checkLines(entry.lines, at + '.lines', issues);
      checkEffects(entry.effects, at + '.effects', issues, 0);
    });
  }

  function validateItems(issues) {
    if (!BF.ITEMS || !isObject(BF.ITEMS)) { flag(issues, 'BF.ITEMS tidak tersedia'); return; }
    var slots = BF.EQUIPMENT_SLOTS || {};
    Object.keys(BF.ITEMS).forEach(function (id) {
      var it = BF.ITEMS[id];
      var at = 'item.' + id;
      if (!isNonEmptyString(it.name)) flag(issues, at + ': nama kosong');
      if (!isNonEmptyString(it.kind)) flag(issues, at + ': kind kosong');
      if (!isNonEmptyString(it.desc)) flag(issues, at + ': deskripsi kosong');
      if (!isNum(it.price) || it.price < 0) flag(issues, at + ': harga tidak valid');
      checkIcon(issues, it.icon, at);
      if (it.category === 'equipment') {
        if (!it.slot || !hasOwn.call(slots, it.slot)) flag(issues, at + ': slot perlengkapan tidak dikenal');
        if (!isObject(it.modifiers) || !Object.keys(it.modifiers).length) flag(issues, at + ': modifiers kosong');
      } else if (it.category === 'consumable') {
        if (!isObject(it.use) || !Array.isArray(it.use.effects) || !it.use.effects.length) {
          flag(issues, at + ': use.effects konsumsi kosong');
        } else {
          if (!Array.isArray(it.use.contexts) || !it.use.contexts.length) flag(issues, at + ': use.contexts kosong');
          var known = BF.Inventory ? BF.Inventory.useEffectTypes() : [];
          it.use.effects.forEach(function (e) {
            if (!e || known.indexOf(e.type) === -1) flag(issues, at + ': efek item tidak dikenal "' + (e && e.type) + '"');
          });
        }
      } else {
        flag(issues, at + ': category harus consumable atau equipment');
      }
    });
    Object.keys(slots).forEach(function (slot) {
      var def = slots[slot];
      if (!isNonEmptyString(def.label) || !isNonEmptyString(def.emptyName)) flag(issues, 'slot.' + slot + ': label/emptyName kosong');
      checkIcon(issues, def.icon, 'slot.' + slot);
    });
    Object.keys(BF.SHOPS || {}).forEach(function (shopId) {
      var shop = BF.SHOPS[shopId];
      if (!isNonEmptyString(shop.name)) flag(issues, 'shop.' + shopId + ': nama kosong');
      if (!Array.isArray(shop.items) || !shop.items.length) flag(issues, 'shop.' + shopId + ': daftar item kosong');
      (shop.items || []).forEach(function (id) {
        if (!hasOwn.call(BF.ITEMS, id)) flag(issues, 'shop.' + shopId + ': item tidak dikenal "' + id + '"');
      });
    });
    Object.keys(BF.KEY_ITEMS || {}).forEach(function (id) {
      var it = BF.KEY_ITEMS[id];
      if (!isNonEmptyString(it.name) || !isNonEmptyString(it.desc)) flag(issues, 'keyItem.' + id + ': nama/desc kosong');
      checkIcon(issues, it.icon, 'keyItem.' + id);
    });
  }

  function validateEnemies(issues) {
    if (!BF.ENEMIES || !isObject(BF.ENEMIES)) { flag(issues, 'BF.ENEMIES tidak tersedia'); return; }
    var metrics = BF.Art && BF.Art.ENEMY_METRICS;
    Object.keys(BF.ENEMIES).forEach(function (id) {
      var e = BF.ENEMIES[id];
      var at = 'enemy.' + id;
      if (!isNonEmptyString(e.name) || !isNonEmptyString(e.tag)) flag(issues, at + ': nama/tag kosong');
      if (!isNonEmptyString(e.sprite)) flag(issues, at + ': sprite kosong');
      else if (metrics && !hasOwn.call(metrics, e.sprite)) flag(issues, at + ': sprite "' + e.sprite + '" tidak punya metrik di art.js');
      if (!e.bg || !BF.BATTLE_BG || !hasOwn.call(BF.BATTLE_BG, e.bg)) flag(issues, at + ': latar tempur tidak dikenal');
      if (!isNum(e.maxHp) || e.maxHp <= 0 || !isNum(e.atk) || !isNum(e.def)) flag(issues, at + ': stat tempur tidak valid');
      if (!isNum(e.battleScale) || e.battleScale <= 0) flag(issues, at + ': battleScale tidak valid');
      (e.loot || []).forEach(function (loot, i) {
        if (!loot || !hasOwn.call(BF.ITEMS, loot.id)) flag(issues, at + '.loot[' + i + ']: item tidak dikenal');
        if (!loot || !isNum(loot.chance) || loot.chance < 0 || loot.chance > 1) flag(issues, at + '.loot[' + i + ']: chance harus 0..1');
      });
      checkEffects(e.onDefeat, at + '.onDefeat', issues, 0);
      checkEffects(e.afterContinue, at + '.afterContinue', issues, 0);
    });
    (BF.BATTLE_ACTIONS || []).forEach(function (a, i) {
      var at = 'battleAction[' + i + ']';
      if (!isNonEmptyString(a.id) || !isNonEmptyString(a.label)) flag(issues, at + ': id/label kosong');
      if (!isNonEmptyString(a.hint)) flag(issues, at + ': hint kosong');
      checkIcon(issues, a.icon, at);
      if (a.cost && (!BF.SKILL_COST || !isNum(BF.SKILL_COST[a.cost]))) flag(issues, at + ': cost tidak dikenal');
    });
  }

  function validateStory(issues) {
    if (!BF.QUESTS) { flag(issues, 'BF.QUESTS tidak tersedia'); return; }
    Object.keys(BF.QUESTS).forEach(function (id) {
      var q = BF.QUESTS[id];
      var at = 'quest.' + id;
      if (!Array.isArray(q.stages) || !q.stages.length) flag(issues, at + ': stages kosong');
      if (!Array.isArray(q.steps) || !q.steps.length) flag(issues, at + ': steps kosong');
      (q.stages || []).forEach(function (stage, i) {
        if (!stage || !isNonEmptyString(stage.title) || !isNonEmptyString(stage.summary)) {
          flag(issues, at + '.stages[' + i + ']: title/summary kosong');
        }
      });
      (q.steps || []).forEach(function (step, i) {
        var sat = at + '.steps[' + i + ']';
        if (!step || (typeof step.text !== 'string' && typeof step.text !== 'function')) flag(issues, sat + ': teks tidak valid');
        if (!step || step.done === undefined) flag(issues, sat + ': done wajib ada');
        else checkCondition(step.done, sat + '.done', issues);
      });
    });
    if (!Array.isArray(BF.INTRO_SLIDES) || !BF.INTRO_SLIDES.length) flag(issues, 'BF.INTRO_SLIDES kosong');

    Object.keys(BF.DIALOGUES || {}).forEach(function (key) {
      checkDialogueScript(BF.DIALOGUES[key], 'dialogue.' + key, issues);
    });

    var mapIds = BF.maps || (BF.World && BF.World.prepare());
    var interactableTypes = ['sign', 'spring', 'moonflower', 'brazier', 'throne'];
    var objectKeys = {};
    var requiredKeys = {};
    var objectsByType = {};
    Object.keys(mapIds || {}).forEach(function (mapId) {
      (mapIds[mapId].objects || []).forEach(function (o) {
        var key = o.interaction || o.id || o.type;
        objectKeys[key] = true;
        if (o.interaction || interactableTypes.indexOf(o.type) !== -1) requiredKeys[key] = true;
        objectsByType[o.type] = (objectsByType[o.type] || 0) + 1;
      });
    });
    Object.keys(BF.INTERACTIONS || {}).forEach(function (key) {
      var def = BF.INTERACTIONS[key];
      var at = 'interaction.' + key;
      if (!isNonEmptyString(def.prompt) && !Array.isArray(def.prompt)) flag(issues, at + ': prompt kosong');
      if (def.when) checkCondition(def.when, at + '.when', issues);
      if (def.visibleWhen) checkCondition(def.visibleWhen, at + '.visibleWhen', issues);
      if (def.range !== undefined && (!isNum(def.range) || def.range <= 0)) flag(issues, at + ': range tidak valid');
      if (def.action === 'rest') {
        checkEffects(def.effects, at + '.effects', issues, 0);
      } else if (def.action && def.action !== 'dialogue') {
        flag(issues, at + ': action tidak dikenal "' + def.action + '"');
      } else if (Array.isArray(def.dialogue)) {
        def.dialogue.forEach(function (entry, i) {
          var dat = at + '.dialogue[' + i + ']';
          if (entry.when) checkCondition(entry.when, dat + '.when', issues);
          checkLines(entry.lines, dat + '.lines', issues);
          checkEffects(entry.effects, dat + '.effects', issues, 0);
        });
      } else {
        flag(issues, at + ': dialogue tidak valid');
      }
    });
    Object.keys(requiredKeys).forEach(function (key) {
      if (!BF.INTERACTIONS || !hasOwn.call(BF.INTERACTIONS, key)) {
        flag(issues, 'interaction: objek "' + key + '" tidak punya definisi interaksi');
      }
    });
    Object.keys(BF.INTERACTIONS || {}).forEach(function (key) {
      if (!objectKeys[key]) flag(issues, 'interaction.' + key + ': tidak dipakai objek mana pun di peta');
    });
    // Pastikan tipe interactable yang dipakai memang terdaftar.
    interactableTypes.forEach(function (type) {
      if (objectsByType[type]) {
        // Sudah dicek lewat objectKeys; blok ini menjaga daftar tipe tetap terlihat saat diperluas.
      }
    });

    var guidance = BF.GUIDANCE || {};
    (guidance.npcMarks || []).forEach(function (rule, i) {
      var at = 'guidance.npcMarks[' + i + ']';
      if (rule.when) checkCondition(rule.when, at + '.when', issues);
      if (!BF.NPCS || !hasOwn.call(BF.NPCS, rule.npc)) flag(issues, at + ': NPC tidak dikenal "' + rule.npc + '"');
      if (['quest', 'talk'].indexOf(rule.mark) === -1) flag(issues, at + ': mark tidak dikenal "' + rule.mark + '"');
    });
    (guidance.guides || []).forEach(function (rule, i) {
      var at = 'guidance.guides[' + i + ']';
      if (rule.when) checkCondition(rule.when, at + '.when', issues);
      var target = rule.target;
      if (!isObject(target)) { flag(issues, at + ': target tidak valid'); return; }
      if (target.type === 'npc') {
        if (!BF.NPCS || !hasOwn.call(BF.NPCS, target.id)) flag(issues, at + ': NPC tidak dikenal "' + target.id + '"');
      } else if (target.type === 'point') {
        if (!target.map || !isNum(target.x) || !isNum(target.y)) flag(issues, at + ': target point tidak lengkap');
      } else if (target.type === 'object') {
        var map = target.map && mapIds && mapIds[target.map];
        var found = map && (map.objects || []).some(function (o) { return o.id === target.id || (!o.id && o.type === target.id); });
        if (!found) flag(issues, at + ': target objek tidak ditemukan');
      } else {
        flag(issues, at + ': tipe target tidak dikenal "' + target.type + '"');
      }
    });
  }

  function validateMaps(issues) {
    var maps = BF.maps || (BF.World && BF.World.prepare());
    if (!maps) { flag(issues, 'Peta belum bisa dibangun'); return; }
    var mapIds = Object.keys(maps);
    Object.keys(BF.NPCS || {}).forEach(function (id) {
      var npc = BF.NPCS[id];
      if (!hasOwn.call(maps, npc.map)) flag(issues, 'npc.' + id + ': peta tidak dikenal "' + npc.map + '"');
      if (npc.shop && (!BF.SHOPS || !hasOwn.call(BF.SHOPS, npc.shop))) flag(issues, 'npc.' + id + ': toko tidak dikenal "' + npc.shop + '"');
    });
    mapIds.forEach(function (id) {
      var map = maps[id];
      if (!isNum(map.w) || !isNum(map.h)) flag(issues, 'map.' + id + ': ukuran tidak valid');
      (map.exits || []).forEach(function (ex, i) {
        if (!hasOwn.call(maps, ex.to)) flag(issues, 'map.' + id + '.exits[' + i + ']: peta tujuan tidak dikenal "' + ex.to + '"');
        if (!ex.spawn || !isNum(ex.spawn.tx) || !isNum(ex.spawn.ty)) flag(issues, 'map.' + id + '.exits[' + i + ']: spawn tidak valid');
      });
      (map.encounters || []).forEach(function (entry, i) {
        if (!Array.isArray(entry) || !BF.ENEMIES || !hasOwn.call(BF.ENEMIES, entry[0])) flag(issues, 'map.' + id + '.encounters[' + i + ']: musuh tidak dikenal');
      });
      if (map.bossTrigger) {
        if (!BF.ENEMIES || !hasOwn.call(BF.ENEMIES, map.bossTrigger.type)) flag(issues, 'map.' + id + '.bossTrigger: musuh tidak dikenal');
        if (map.bossTrigger.when) checkCondition(map.bossTrigger.when, 'map.' + id + '.bossTrigger.when', issues);
      }
      (map.barriers || []).forEach(function (barrier, i) {
        if (barrier.openWhen) checkCondition(barrier.openWhen, 'map.' + id + '.barriers[' + i + '].openWhen', issues);
      });
      (map.objects || []).forEach(function (obj, i) {
        if (obj.solid) {
          if (!isNum(obj.solid.x) || !isNum(obj.solid.y) || !isNum(obj.solid.w) || !isNum(obj.solid.h)) {
            flag(issues, 'map.' + id + '.objects[' + i + ']: solid tidak valid');
          }
        }
      });
    });
  }

  function validate() {
    var issues = [];
    validateItems(issues);
    validateEnemies(issues);
    validateStory(issues);
    validateMaps(issues);
    if (BF.State && BF.State.create) {
      try {
        var initial = BF.State.create();
        var views = BF.Story ? ['main', 'side'].map(function (id) { return BF.Story.questView(id, initial); }) : [];
        if (views.some(function (v) { return !v; })) flag(issues, 'questView gagal untuk state awal');
      } catch (err) {
        flag(issues, 'State.create()/questView() gagal: ' + err.message);
      }
    }
    return issues;
  }

  function run() {
    var issues = validate();
    if (window.console && console.warn) {
      issues.forEach(function (msg) { console.warn('[Bintang Fajar] Validasi konten: ' + msg); });
    }
    return issues;
  }

  BF.Validation = { validate: validate, run: run };
})();
