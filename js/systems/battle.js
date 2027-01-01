/* =========================================================
   BINTANG FAJAR — aturan tempur murni (tanpa DOM/audio/timer)
   Modul ini memutasi state/battle dan mengembalikan deskripsi
   presentasi (log, sfx, popup, next) untuk ditampilkan game.js.
   Angka keseimbangan dibaca dari BF.FORMULA, BF.SKILL_COST,
   BF.LEVEL_UP, dan BF.xpToNext; data musuh dari BF.ENEMIES.
   ========================================================= */
(function () {
  'use strict';

  var BF = (window.BF = window.BF || {});

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function rollOf(rng) {
    return typeof rng === 'function' ? rng() : Math.random();
  }

  function popup(text, x, y, color, size, life) {
    return { text: text, x: x, y: y, color: color, size: size, life: life };
  }

  function warn(message) {
    if (window.console && window.console.warn) window.console.warn(message);
  }

  function ensureFx(battle) {
    if (!battle.fx || typeof battle.fx !== 'object') {
      battle.fx = { enemyFlash: 0, enemyShake: 0, playerFlash: 0, shake: 0 };
    }
    return battle.fx;
  }

  function ensureStats(state) {
    if (!state.stats || typeof state.stats !== 'object') state.stats = {};
    var stats = state.stats;
    if (typeof stats.battles !== 'number') stats.battles = 0;
    if (typeof stats.wins !== 'number') stats.wins = 0;
    if (typeof stats.coinsEarned !== 'number') stats.coinsEarned = 0;
    return stats;
  }

  function actionList() {
    return BF.BATTLE_ACTIONS || [];
  }

  function actionById(id) {
    var list = actionList();
    for (var i = 0; i < list.length; i++) {
      if (list[i] && list[i].id === id) return list[i];
    }
    return null;
  }

  function skillCost(name) {
    var costs = BF.SKILL_COST || {};
    return typeof costs[name] === 'number' ? costs[name] : 0;
  }

  /* Alasan battle tidak bisa menerima aksi: 'busy' | 'over' | null. */
  function blockedReason(battle) {
    if (!battle) return 'busy';
    if (battle.over || battle.resultShown) return 'over';
    if (battle.busy) return 'busy';
    return null;
  }

  /* Item cepat tempur beserta hasil Inventory.canUse. */
  function quickItemInfo(state) {
    var quickId = null;
    if (BF.Inventory && typeof BF.Inventory.quickBattleItem === 'function') {
      quickId = BF.Inventory.quickBattleItem();
    }
    if (!quickId) return { ok: false, reason: 'empty', id: null, item: null, check: null };

    var check = null;
    if (BF.Inventory && typeof BF.Inventory.canUse === 'function') {
      check = BF.Inventory.canUse(state, quickId, 'battle');
    } else {
      check = { ok: false, reason: 'not-found', item: BF.ITEMS ? BF.ITEMS[quickId] : null };
    }
    var item = (BF.ITEMS && BF.ITEMS[quickId]) || (check && check.item) || null;
    if (!check || !check.ok) {
      return { ok: false, reason: (check && check.reason) || 'empty', id: quickId, item: item, check: check || null };
    }
    return { ok: true, reason: null, id: quickId, item: item || check.item || null, check: check };
  }

  function itemFailureLog(info) {
    var name = info && info.item && info.item.name ? info.item.name : null;
    var reason = info && info.reason;
    if (reason === 'hp-full') return 'HP Nara masih penuh. Simpan ramuannya untuk nanti.';
    if (reason === 'mp-full') return 'MP Nara masih penuh. Simpan ramuannya untuk nanti.';
    if (!name) name = 'Ramuan Fajar';
    if (reason === 'empty') return name + ' sudah habis!';
    return name + ' tidak dapat digunakan saat ini.';
  }

  function itemBattleLog(item, name, hp, mp) {
    var use = item && item.use ? item.use : null;
    if (use && typeof use.battleLog === 'string' && use.battleLog) {
      return use.battleLog
        .replace(/\{name\}/g, name)
        .replace(/\{hp\}/g, String(hp))
        .replace(/\{mp\}/g, String(mp));
    }
    var text = 'Nara menggunakan ' + name + '.';
    if (hp > 0) text += ' Tenaganya pulih ' + hp + ' HP!';
    if (mp > 0) text += ' MP pulih ' + mp + '!';
    return text;
  }

  function beginPlayerAction(battle) {
    battle.busy = true;
    battle.enemyActing = false;
  }

  /* =========================================================
     KONTRAK UTAMA
     ========================================================= */

  /** Buat objek battle baru dari data musuh; menaikkan stats.battles. */
  function create(state, enemyId, opts) {
    if (!state || !state.player) return null;
    var defs = BF.ENEMIES || {};
    if (!Object.prototype.hasOwnProperty.call(defs, enemyId)) return null;
    var def = defs[enemyId];
    if (!def || typeof def !== 'object') return null;

    var bonus = BF.Inventory && typeof BF.Inventory.bonuses === 'function'
      ? BF.Inventory.bonuses(state)
      : {};
    var bonusAtk = bonus && typeof bonus.atk === 'number' ? bonus.atk : 0;
    var bonusDef = bonus && typeof bonus.def === 'number' ? bonus.def : 0;

    var battle = {
      enemyId: enemyId,
      def: def,
      enemy: {
        hp: def.maxHp, maxHp: def.maxHp, atk: def.atk, def: def.def,
        turns: 0, phase2: false, enraged: false
      },
      playerAtk: state.player.atk + bonusAtk,
      playerDef: state.player.def + bonusDef,
      enemyScale: def.battleScale || 4.4,
      busy: true,
      over: false,
      enemyActing: false,
      guard: false,
      prayer: false,
      pendingLine: null,
      popups: [],
      fx: { enemyFlash: 0, enemyShake: 0, playerFlash: 0, shake: 0 },
      deadAt: 0,
      outcome: null,
      rewardInfo: null,
      resultShown: false,
      opts: opts || {}
    };

    ensureStats(state).battles++;
    return battle;
  }

  /** Cek apakah aksi boleh ditekan sekarang. */
  function canAct(state, battle, actionId) {
    var blocked = blockedReason(battle);
    if (blocked) return { ok: false, reason: blocked };
    if (!actionById(actionId)) return { ok: false, reason: 'unknown' };

    if (actionId === 'sinar' || actionId === 'doa') {
      var cost = skillCost(actionId);
      if (!state || !state.player || state.player.mp < cost) return { ok: false, reason: 'mp' };
    } else if (actionId === 'item') {
      if (!quickItemInfo(state).ok) return { ok: false, reason: 'item' };
    }

    return { ok: true };
  }

  /* Hitung damage pemain: max(1, round((atk * mult + flat - def * scale) * variance)). */
  function playerAttackCalc(battle, mult, flat, variance) {
    var F = BF.FORMULA || {};
    var e = battle.enemy;
    var raw = battle.playerAtk * (mult || 1) + (flat || 0) - e.def * F.attackDefenseScale;
    return Math.max(1, Math.round(raw * (variance || 1)));
  }

  /**
   * Terapkan perubahan fase musuh (enrage/phase2). Mengembalikan event
   * presentasi tambahan: {sfx, popups}. pendingLine diisi untuk prepareEnemyTurn.
   */
  function applyEnemyPhase(battle, out) {
    if (!battle || !battle.enemy || !battle.def) return;
    var e = battle.enemy;
    var def = battle.def;
    if (e.hp <= 0) return;
    var ratio = e.hp / e.maxHp;

    if (def.enrageAt && !e.enraged && ratio <= def.enrageAt) {
      e.enraged = true;
      e.atk += def.enrageBonus || 2;
      battle.pendingLine = def.enrageLine || (def.name + ' mengamuk!');
      out.sfx.push('guard');
      out.popups.push(popup('MENGAMUK!', 330, 96, '#ffb38a', 24, 1200));
    }

    if (def.phase2At && !e.phase2 && ratio <= def.phase2At) {
      e.phase2 = true;
      e.atk += def.phase2Bonus || 3;
      battle.pendingLine = def.phase2Line || (def.name + ' berubah menjadi wujud yang lebih menakutkan!');
      var fx = ensureFx(battle);
      fx.enemyFlash = 1;
      fx.shake = 0.6;
      out.sfx.push('guard');
      out.popups.push(popup('FASE KEDUA', 330, 92, '#ffc27a', 26, 1300));
    }
  }

  /** Bungkus applyEnemyPhase untuk pengujian: {sfx, popups}. */
  function checkEnemyPhase(battle) {
    var out = { sfx: [], popups: [] };
    applyEnemyPhase(battle, out);
    return out;
  }

  /**
   * Jalankan satu aksi pemain. State/battle diperbarui di sini; game.js
   * menampilkan log/sfx/popups dan menjadwalkan `next` sesuai delay.
   */
  function playerAction(state, battle, actionId, rng) {
    var blocked = blockedReason(battle);
    if (blocked) return { ok: false, reason: blocked };
    if (!state || !state.player || !battle.enemy || !battle.def) {
      return { ok: false, reason: 'unknown' };
    }
    if (!actionById(actionId)) return { ok: false, reason: 'unknown' };

    var F = BF.FORMULA || {};
    var p = state.player;
    var e = battle.enemy;
    var def = battle.def;

    if (actionId === 'attack') {
      beginPlayerAction(battle);
      var fx = ensureFx(battle);
      var crit = rollOf(rng) < F.critChance;
      var variance = (F.attackVarianceMin + rollOf(rng) * F.attackVarianceRange) * (crit ? F.critMultiplier : 1);
      var dmg = playerAttackCalc(battle, 1, 0, variance);
      fx.enemyFlash = 1;
      fx.enemyShake = 1;
      fx.shake = crit ? 0.7 : 0.35;

      var out = { sfx: [crit ? 'crit' : 'hit'], popups: [] };
      out.popups.push(popup(
        (crit ? 'Kritis! ' : '') + '-' + dmg,
        330, 150, crit ? '#ffd05a' : '#fff0c0', crit ? 28 : 24, 950
      ));
      e.hp = Math.max(0, e.hp - dmg);
      applyEnemyPhase(battle, out);

      return {
        ok: true,
        log: crit
          ? 'Tepat sasaran! Ayunan tongkat Nara menghasilkan serangan kritis!'
          : 'Nara mengayunkan tongkatnya!',
        sfx: out.sfx,
        popups: out.popups,
        next: e.hp <= 0 ? { type: 'victory', delay: 560 } : { type: 'enemy', delay: 760 }
      };
    }

    if (actionId === 'sinar') {
      var costSinar = skillCost('sinar');
      if (p.mp < costSinar) {
        return { ok: false, reason: 'mp', log: 'MP tidak cukup untuk melepaskan Sinar.', sfx: ['error'] };
      }
      beginPlayerAction(battle);
      p.mp -= costSinar;
      var fxSinar = ensureFx(battle);
      var varianceSinar = F.sinarVarianceMin + rollOf(rng) * F.sinarVarianceRange;
      var dmgSinar = playerAttackCalc(battle, F.sinarPower, F.sinarFlat, varianceSinar);
      fxSinar.enemyFlash = 1;
      fxSinar.shake = 0.55;

      var outSinar = {
        sfx: ['magic'],
        popups: [popup('-' + dmgSinar, 330, 146, '#ffe27e', 30, 1050)]
      };
      e.hp = Math.max(0, e.hp - dmgSinar);
      applyEnemyPhase(battle, outSinar);

      return {
        ok: true,
        log: 'Nara mengangkat lentera. Sinar Fajar menyambar musuh!',
        sfx: outSinar.sfx,
        popups: outSinar.popups,
        next: e.hp <= 0 ? { type: 'victory', delay: 560 } : { type: 'enemy', delay: 760 }
      };
    }

    if (actionId === 'item') {
      var quick = quickItemInfo(state);
      if (!quick.ok) {
        return { ok: false, reason: 'item', log: itemFailureLog(quick), sfx: ['error'] };
      }
      var itemDef = quick.item || (BF.ITEMS ? BF.ITEMS[quick.id] : null);
      var itemName = itemDef && itemDef.name ? itemDef.name : quick.id;
      beginPlayerAction(battle);

      var used = null;
      if (BF.Inventory && typeof BF.Inventory.use === 'function') {
        used = BF.Inventory.use(state, quick.id, 'battle');
      }
      if (!used || !used.ok) {
        // canUse sudah lolos; jangan tinggalkan battle terkunci bila use gagal.
        battle.busy = false;
        battle.enemyActing = false;
        return {
          ok: false,
          reason: 'item',
          log: itemFailureLog({ reason: used && used.reason, item: itemDef }),
          sfx: ['error']
        };
      }

      var healHp = typeof used.hp === 'number' ? used.hp : 0;
      var healMp = typeof used.mp === 'number' ? used.mp : 0;
      var itemPopups = [];
      if (healHp > 0) itemPopups.push(popup('+' + healHp, 112, 250, '#9ff0c8', 24, 950));
      if (healMp > 0) itemPopups.push(popup('+' + healMp + ' MP', 112, 236, '#9fe2f0', 22, 950));

      return {
        ok: true,
        log: itemBattleLog(itemDef, itemName, healHp, healMp),
        sfx: ['heal'],
        popups: itemPopups,
        next: { type: 'enemy', delay: 840 }
      };
    }

    if (actionId === 'doa') {
      var costDoa = skillCost('doa');
      if (p.mp < costDoa) {
        return { ok: false, reason: 'mp', log: 'MP tidak cukup untuk berdoa.', sfx: ['error'] };
      }
      beginPlayerAction(battle);
      p.mp -= costDoa;
      var missing = Math.max(0, p.maxHp - p.hp);
      var healDoa = Math.min(Math.round(p.maxHp * F.prayerHeal), missing);
      p.hp = clamp(p.hp + healDoa, 0, p.maxHp);
      battle.prayer = true;

      return {
        ok: true,
        log: 'Nara berdoa dalam hati. ' +
          (healDoa > 0 ? 'Cahaya lentera memulihkan ' + healDoa + ' HP, ' : '') +
          'dan akan meredam serangan berikutnya!',
        sfx: ['heal'],
        popups: [popup(healDoa > 0 ? '+' + healDoa : 'REDAM', 112, 250, '#bfe8ff', 24, 950)],
        next: { type: 'enemy', delay: 840 }
      };
    }

    if (actionId === 'guard') {
      beginPlayerAction(battle);
      var beforeMp = p.mp;
      p.mp = Math.min(p.maxMp, p.mp + F.guardMp);
      var gained = p.mp - beforeMp;
      battle.guard = true;

      return {
        ok: true,
        log: 'Nara bertahan dan mengatur napas. Serangan berikutnya akan diredam' +
          (gained > 0 ? ', MP +' + gained : '') + '!',
        sfx: ['guard'],
        popups: [popup(gained > 0 ? '+' + gained + ' MP' : 'REDAM', 112, 236, '#9fe2f0', 22, 950)],
        next: { type: 'enemy', delay: 720 }
      };
    }

    if (actionId === 'flee') {
      if (def.boss) {
        return {
          ok: false,
          reason: 'boss',
          log: 'Tidak ada jalan mundur dari pertarungan ini! Nara harus menghadapinya.',
          sfx: ['error']
        };
      }
      beginPlayerAction(battle);
      if (rollOf(rng) < F.fleeChance) {
        return {
          ok: true,
          log: 'Nara memutar badan dan berlari menjauh dari pertarungan!',
          sfx: ['miss'],
          next: { type: 'flee', delay: 760 }
        };
      }
      return {
        ok: true,
        log: 'Nara gagal kabur! Musuh menghadang jalan.',
        sfx: ['error'],
        next: { type: 'enemy', delay: 700 }
      };
    }

    return { ok: false, reason: 'unknown' };
  }

  /** Siapkan giliran musuh; tampilkan pendingLine lebih dulu bila ada. */
  function prepareEnemyTurn(battle) {
    if (!battle) return null;
    battle.enemyActing = true;
    battle.busy = true;
    if (battle.pendingLine) {
      var line = battle.pendingLine;
      battle.pendingLine = null;
      return line;
    }
    return null;
  }

  /**
   * Terapkan serangan musuh. Tidak membuka kunci battle; game.js yang
   * menjadwalkan loseBattle (bila playerDefeated) atau endEnemyTurn.
   */
  function enemyAttack(state, battle, rng) {
    if (!state || !state.player || !battle || !battle.enemy || !battle.def) {
      return { log: '', sfx: ['enemyHit'], popups: [], playerDefeated: false };
    }
    var F = BF.FORMULA || {};
    var p = state.player;
    var e = battle.enemy;
    var def = battle.def;

    battle.enemyActing = true;
    e.turns = (typeof e.turns === 'number' ? e.turns : 0) + 1;

    var isSpecial = !!(def.special && e.turns % def.special.every === 0);
    var power = isSpecial ? def.special.power : 1;
    var line = isSpecial ? def.special.line : (def.name + ' menyerang!');
    var raw = Math.max(1, Math.round(
      e.atk * power * (F.enemyVarianceMin + rollOf(rng) * F.enemyVarianceRange) -
      battle.playerDef * F.enemyDefenseScale
    ));

    var reduced = false;
    if (battle.guard) {
      raw = Math.max(1, Math.round(raw * (1 - F.guardReduce)));
      reduced = true;
    }
    if (battle.prayer) {
      raw = Math.max(1, Math.round(raw * (1 - F.prayerReduce)));
      reduced = true;
    }
    battle.guard = false;
    battle.prayer = false;

    p.hp = Math.max(0, p.hp - raw);

    var drain = 0;
    if (isSpecial && def.special.mpDrain) {
      drain = Math.min(p.mp, def.special.mpDrain);
      p.mp -= drain;
    }

    var fx = ensureFx(battle);
    fx.playerFlash = 0.7;
    fx.shake = 0.5;
    fx.enemyShake = 0;

    var popups = [popup('-' + raw, 112, 246, '#ff9a84', 26, 950)];
    if (drain > 0) popups.push(popup('-' + drain + ' MP', 180, 268, '#8fd8ee', 18, 900));

    return {
      log: line + (drain > 0 ? ' MP -' + drain + '.' : '') + (reduced ? ' Serangan berhasil diredam!' : ''),
      sfx: ['enemyHit'],
      popups: popups,
      playerDefeated: p.hp <= 0
    };
  }

  /** Tutup giliran musuh dan kembalikan prompt giliran pemain. */
  function endEnemyTurn(battle) {
    if (battle) {
      battle.enemyActing = false;
      battle.busy = false;
    }
    return 'Giliranmu. Apa yang akan Nara lakukan?';
  }

  /**
   * Naikkan level selama XP cukup. Menerima (state, info) atau (player, list);
   * menambah info.levelups dan mengembalikan daftar level yang dicapai.
   */
  function processLevelUps(state, info) {
    var p = state && state.player ? state.player : state;
    if (!p) return [];
    var list;
    if (Array.isArray(info)) list = info;
    else {
      if (!info || typeof info !== 'object') info = {};
      if (!Array.isArray(info.levelups)) info.levelups = [];
      list = info.levelups;
    }
    var levelUp = BF.LEVEL_UP || {};
    var maxLevel = typeof levelUp.maxLevel === 'number' ? levelUp.maxLevel : 10;
    while (p.lvl < maxLevel && p.xp >= BF.xpToNext(p.lvl)) {
      p.lvl++;
      p.maxHp += levelUp.maxHp;
      p.maxMp += levelUp.maxMp;
      p.atk += levelUp.atk;
      p.def += levelUp.def;
      p.hp = p.maxHp;
      p.mp = p.maxMp;
      list.push({ lvl: p.lvl });
    }
    return list;
  }

  /**
   * Berikan hadiah kemenangan: XP, koin, level-up, loot, dan efek onDefeat.
   * Tidak menyentuh outcome/over/fx/resultShown (ditangani game.js).
   */
  function grantVictory(state, battle, rng) {
    if (!state || !state.player || !battle || !battle.def) return null;
    var def = battle.def;
    var p = state.player;
    var info = {
      xp: def.xp || 0,
      gold: def.gold || 0,
      loot: [],
      levelups: [],
      final: !!def.finalBoss,
      boss: !!def.boss,
      resultNote: def.resultNote || ''
    };

    var stats = ensureStats(state);
    stats.wins++;
    if (info.gold > 0) {
      p.gold = (p.gold || 0) + info.gold;
      stats.coinsEarned += info.gold;
    }
    if (info.xp > 0) {
      p.xp = (p.xp || 0) + info.xp;
      processLevelUps(state, info);
    }

    var lootDefs = Array.isArray(def.loot) ? def.loot : [];
    for (var i = 0; i < lootDefs.length; i++) {
      var entry = lootDefs[i];
      if (!entry) continue;
      if (rollOf(rng) < entry.chance) {
        var item = BF.ITEMS ? BF.ITEMS[entry.id] : null;
        if (BF.Inventory && typeof BF.Inventory.add === 'function') {
          BF.Inventory.add(state, entry.id, 1);
        } else {
          warn('[Bintang Fajar] Inventory tidak tersedia untuk loot: ' + entry.id);
        }
        if (item && item.name) info.loot.push(item.name + ' ×1');
        else warn('[Bintang Fajar] Item loot tidak dikenal: ' + entry.id);
      }
    }

    var events = [];
    if (def.onDefeat) {
      if (BF.Effects && typeof BF.Effects.apply === 'function') {
        events = BF.Effects.apply(state, def.onDefeat) || [];
      } else {
        warn('[Bintang Fajar] Effects tidak tersedia untuk onDefeat musuh: ' + battle.enemyId);
      }
    }

    battle.rewardInfo = info;
    return { info: info, events: events };
  }

  var Battle = {
    actions: actionList(),
    actionById: actionById,
    create: create,
    canAct: canAct,
    playerAttackCalc: playerAttackCalc,
    checkEnemyPhase: checkEnemyPhase,
    playerAction: playerAction,
    prepareEnemyTurn: prepareEnemyTurn,
    enemyAttack: enemyAttack,
    endEnemyTurn: endEnemyTurn,
    finishEnemyTurn: endEnemyTurn,
    processLevelUps: processLevelUps,
    grantVictory: grantVictory
  };

  BF.Battle = Battle;
})();
