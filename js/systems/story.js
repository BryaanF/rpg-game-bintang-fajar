/* =========================================================
   BINTANG FAJAR — resolver cerita, dialog, interaksi, panduan
   Membaca BF.DIALOGUES/BF.INTERACTIONS/BF.QUESTS/BF.GUIDANCE/
   BF.NPCS dan menguji kondisi lewat BF.Rules. Modul ini murni:
   tidak menyentuh DOM, audio, maupun penyimpanan.
   ========================================================= */
(function () {
  'use strict';

  var BF = (window.BF = window.BF || {});
  var hasOwn = Object.prototype.hasOwnProperty;

  function test(cond, state) {
    return BF.Rules.test(cond, state);
  }

  function selectEntry(entries, state) {
    return BF.Rules.select(entries, state);
  }

  function isFiniteNum(v) {
    return typeof v === 'number' && isFinite(v);
  }

  /* Teks boleh string bertoken {path} atau function(state). */
  function textOf(spec, state) {
    if (typeof spec === 'function') return String(spec(state));
    if (typeof spec === 'string') {
      return BF.Rules.format ? BF.Rules.format(spec, state) : spec;
    }
    return spec === undefined || spec === null ? '' : String(spec);
  }

  /* ---------- Brazier ---------- */
  function brazierIds() {
    var ids = BF.PROGRESS && BF.PROGRESS.braziers;
    return Array.isArray(ids) ? ids : ['brazier1', 'brazier2'];
  }

  /** Hitung brazier yang flag-nya menyala. */
  function countBraziers(state) {
    var flags = state && state.flags ? state.flags : {};
    var ids = brazierIds();
    var n = 0;
    for (var i = 0; i < ids.length; i++) {
      if (flags[ids[i]]) n++;
    }
    return n;
  }

  /* ---------- Pembicara ---------- */
  /** Nama & peran untuk `who` di baris dialog (narrator, NPC, monster). */
  function speaker(who) {
    if (who === 'nara') return { name: 'Nara', role: 'Penjaga Lentera Muda' };
    if (who === 'narrator') return { name: 'Cerita', role: 'Lembah Fajar' };
    if (BF.NPCS && hasOwn.call(BF.NPCS, who)) {
      return { name: BF.NPCS[who].name, role: BF.NPCS[who].role };
    }
    if (BF.ENEMIES && hasOwn.call(BF.ENEMIES, who)) {
      return { name: BF.ENEMIES[who].name, role: BF.ENEMIES[who].tag };
    }
    return { name: 'Suara', role: '' };
  }

  /* ---------- Dialog ---------- */
  /**
   * Ambil dialog berdasarkan kunci: { key, lines, effects } atau null.
   * BF.DIALOGUES[key] boleh berupa array entri atau satu entri.
   */
  function resolveKey(key, state) {
    var defs = BF.DIALOGUES;
    if (!defs || !hasOwn.call(defs, key)) return null;
    var bag = defs[key];
    if (!bag) return null;
    var entries = Array.isArray(bag) ? bag : [bag];
    var entry = selectEntry(entries, state);
    if (!entry || typeof entry !== 'object') return null;
    return {
      key: key,
      lines: Array.isArray(entry.lines) ? entry.lines : [],
      effects: entry.effects || []
    };
  }

  /** Alias resolveKey untuk pemanggil yang hanya butuh baris dialog. */
  function selectLines(key, state) {
    return resolveKey(key, state);
  }

  /**
   * Resolve NPC: toko bila NPC punya `shop`, selain itu dialognya.
   * Mengembalikan { kind:'shop'|'dialogue', ... } atau null.
   */
  function resolveNpc(npcId, state, npcDef) {
    var base = BF.NPCS && BF.NPCS[npcId];
    var def = npcDef || base;
    if (!def) return null;
    var name = def.name || (base && base.name) || npcId;
    var shop = def.shop !== undefined ? def.shop : (base && base.shop);
    if (shop) {
      return { kind: 'shop', shopId: shop, prompt: 'Bicara dengan ' + name };
    }
    var res = resolveKey(npcId, state);
    if (!res) return null;
    return {
      kind: 'dialogue',
      key: npcId,
      prompt: 'Bicara dengan ' + name,
      lines: res.lines,
      effects: res.effects
    };
  }

  /* ---------- Interaksi objek ---------- */
  /**
   * Prompt boleh string/function, atau array entri { when?, text }.
   * Mengembalikan null bila tidak ada entri prompt yang cocok.
   */
  function promptForSpec(spec, state) {
    if (spec === undefined || spec === null) return '';
    if (Array.isArray(spec)) {
      var entry = selectEntry(spec, state);
      if (!entry) return null;
      if (typeof entry === 'string' || typeof entry === 'function') return textOf(entry, state);
      return textOf(entry.text, state);
    }
    return textOf(spec, state);
  }

  /**
   * Resolve objek dunia berdasarkan `obj.interaction || obj.id || obj.type`.
   * - aksi 'rest'  -> { kind:'rest', key, prompt, range, effects }
   * - aksi dialog  -> { kind:'dialogue', key, prompt, range, lines, effects }
   * Null bila tidak terdefinisi, tersembunyi, atau tak ada dialog cocok.
   */
  function resolveObject(obj, state) {
    if (!obj) return null;
    var key = typeof obj === 'string' ? obj : (obj.interaction || obj.id || obj.type);
    if (!key) return null;
    var defs = BF.INTERACTIONS;
    if (!defs || !hasOwn.call(defs, key)) return null;
    var def = defs[key];
    if (!def) return null;
    if (def.visibleWhen !== undefined && !test(def.visibleWhen, state)) return null;

    var prompt = promptForSpec(def.prompt, state);
    if (prompt === null) return null;
    var range = def.range || 54;
    var action = def.action || 'dialogue';

    if (action === 'rest') {
      return {
        kind: 'rest',
        key: key,
        prompt: prompt,
        range: range,
        effects: def.effects || []
      };
    }
    if (action !== 'dialogue') return null;

    var dialogue = def.dialogue;
    if (!dialogue) return null;
    var entries = Array.isArray(dialogue) ? dialogue : [dialogue];
    var entry = selectEntry(entries, state);
    if (!entry || typeof entry !== 'object') return null;
    return {
      kind: 'dialogue',
      key: key,
      prompt: prompt,
      range: range,
      lines: Array.isArray(entry.lines) ? entry.lines : [],
      effects: entry.effects || []
    };
  }

  /* ---------- Panduan dunia ---------- */
  function findMap(mapId) {
    if (!mapId) return null;
    if (BF.maps && BF.maps[mapId]) return BF.maps[mapId];
    if (BF.World && typeof BF.World.get === 'function') {
      try { return BF.World.get(mapId); } catch (e) { return null; }
    }
    return null;
  }

  function hasMapRegistry() {
    return !!(BF.maps || (BF.World && typeof BF.World.get === 'function'));
  }

  /** Ubah target panduan menjadi koordinat piksel { map, x, y, targetNpc? }. */
  function resolveGuideTarget(target) {
    if (!target || typeof target !== 'object') return null;

    if (target.type === 'npc') {
      var npc = BF.NPCS && BF.NPCS[target.id];
      if (!npc || !isFiniteNum(npc.x) || !isFiniteNum(npc.y)) return null;
      if (hasMapRegistry() && !findMap(npc.map)) return null;
      return {
        map: npc.map,
        x: npc.x,
        y: npc.y + (isFiniteNum(target.offsetY) ? target.offsetY : 0),
        targetNpc: target.id
      };
    }

    if (target.type === 'point') {
      if (!target.map || !isFiniteNum(target.x) || !isFiniteNum(target.y)) return null;
      if (hasMapRegistry() && !findMap(target.map)) return null;
      return { map: target.map, x: target.x, y: target.y };
    }

    if (target.type === 'object') {
      var map = findMap(target.map);
      if (!map) return null;
      var objects = map.objects || [];
      var obj = null;
      for (var i = 0; i < objects.length; i++) {
        var o = objects[i];
        if (!o) continue;
        if (o.id === target.id || (!o.id && o.type === target.id)) { obj = o; break; }
      }
      if (!obj || !isFiniteNum(obj.x) || !isFiniteNum(obj.y)) return null;
      var tile = BF.TILE || (BF.Config && BF.Config.TILE) || 32;
      return {
        map: target.map,
        x: obj.x * tile,
        y: obj.y * tile + (isFiniteNum(target.offsetY) ? target.offsetY : 0)
      };
    }

    return null;
  }

  /**
   * Hitung penanda NPC dan panduan tujuan sesuai BF.GUIDANCE.
   * guides diuji berurutan (prioritas); guide null bila target tak valid.
   * Penanda NPC yang menjadi target panduan dihapus (perilaku lama).
   */
  function getGuidance(state) {
    var s = state || {};
    var marks = {};
    var rules = BF.GUIDANCE || {};
    var markRules = rules.npcMarks || [];
    var i;

    for (i = 0; i < markRules.length; i++) {
      var mr = markRules[i];
      if (!mr || !mr.npc || !mr.mark) continue;
      if (hasOwn.call(marks, mr.npc)) continue;
      if (test(mr.when, s)) marks[mr.npc] = mr.mark;
    }

    var guide = null;
    var guideRules = rules.guides || [];
    for (i = 0; i < guideRules.length; i++) {
      var gr = guideRules[i];
      if (!gr || !test(gr.when, s)) continue;
      guide = resolveGuideTarget(gr.target);
      break;
    }

    if (guide && guide.targetNpc && hasOwn.call(marks, guide.targetNpc)) {
      delete marks[guide.targetNpc];
    }
    return { marks: marks, guide: guide };
  }

  /* ---------- Quest ---------- */
  /**
   * Tampilan jurnal/HUD untuk quest. Tahap di-clamp 0..stageCount-1.
   * Langkah ber-teks function di-resolve; `done` diuji lewat Rules.
   */
  function questView(questId, state) {
    var quest = BF.QUESTS && BF.QUESTS[questId];
    if (!quest || !Array.isArray(quest.stages) || !quest.stages.length) return null;
    var s = state || {};
    var stageCount = quest.stages.length;
    var raw = s.quests ? s.quests[questId] : 0;
    var stageIndex = isFiniteNum(raw) ? Math.floor(raw) : 0;
    if (stageIndex < 0) stageIndex = 0;
    if (stageIndex > stageCount - 1) stageIndex = stageCount - 1;

    var stage = quest.stages[stageIndex] || {};
    var steps = (quest.steps || []).map(function (step) {
      return {
        text: textOf(step.text, s),
        done: step.done !== undefined && !!test(step.done, s)
      };
    });

    var activeStepIndex = -1;
    for (var i = 0; i < steps.length; i++) {
      if (!steps[i].done) { activeStepIndex = i; break; }
    }

    var badge;
    if (questId === 'main') {
      badge = activeStepIndex === -1 ? 'SELESAI' : 'LANGKAH ' + (activeStepIndex + 1) + ' / ' + steps.length;
    } else {
      badge = activeStepIndex === -1 ? 'SELESAI' : 'OPSIONAL';
    }
    var progressLabel = Math.min(stageIndex + 1, steps.length) + ' / ' + steps.length;

    return {
      id: questId,
      title: stage.title || quest.title || '',
      stageIndex: stageIndex,
      stageCount: stageCount,
      stage: {
        id: stage.id || '',
        title: stage.title || '',
        summary: stage.summary || '',
        place: stage.place || '',
        tip: stage.tip || ''
      },
      steps: steps,
      activeStepIndex: activeStepIndex,
      badge: badge,
      progressLabel: progressLabel,
      tip: stage.tip || '',
      note: quest.note || ''
    };
  }

  BF.Story = {
    countBraziers: countBraziers,
    speaker: speaker,
    selectLines: selectLines,
    resolveKey: resolveKey,
    resolveNpc: resolveNpc,
    resolveObject: resolveObject,
    getGuidance: getGuidance,
    questView: questView,
    promptForSpec: promptForSpec
  };
})();
