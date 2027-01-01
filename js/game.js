/* =========================================================
   BINTANG FAJAR — controller permainan & lapisan DOM
   Aturan state, item, cerita, dan tempur ada di modul systems/.
   ========================================================= */
(function () {
  'use strict';

  var BF = window.BF;
  if (!BF) return;
  var Config = BF.Config;
  var T = Config.TILE;
  var U = BF.Util;

  function $(id) { return document.getElementById(id); }
  var clamp = U.clamp;

  /* =========================================================
     DOM
     ========================================================= */
  var titleScreen = $('title-screen'), titleCanvas = $('title-canvas');
  var introScreen = $('intro-screen'), worldScreen = $('world-screen');
  var menuOverlay = $('menu-overlay'), shopOverlay = $('shop-overlay');
  var helpOverlay = $('help-overlay'), confirmOverlay = $('confirm-overlay');
  var endingOverlay = $('ending-overlay'), battleOverlay = $('battle-overlay');
  var worldCanvas = $('world-canvas'), worldCtx = worldCanvas.getContext('2d');
  var battleCanvas = $('battle-canvas'), battleCtx = battleCanvas.getContext('2d');
  var titleCtx = titleCanvas.getContext('2d');

  var hudPortrait = $('hud-portrait');
  var dialogLayer = $('dialogue-layer'), dialogBox = $('dialogue-box');
  var dialogName = $('dialogue-name'), dialogRole = $('dialogue-role');
  var dialogText = $('dialogue-text'), dialogArrow = $('dialogue-arrow');
  var dialogPortrait = $('dialogue-portrait'), dialogPortraitWrap = $('dialogue-portrait-wrap');
  var introChapter = $('intro-chapter'), introNumeral = $('intro-numeral');
  var introEmblemUse = $('intro-emblem-use'), introKicker = $('intro-kicker');
  var introTitle = $('intro-title'), introText = $('intro-text');
  var introDots = $('intro-dots'), introNextLabel = $('intro-next-label');
  var introCopy = introScreen.querySelector('.intro-copy');
  var toastStack = $('toast-stack'), screenFade = $('screen-fade');

  var promptEl = $('interact-prompt'), promptText = $('prompt-text');

  // Battle DOM
  var battleResult = $('battle-result'), resultCard = battleResult.querySelector('.result-card');
  var resultEyebrow = $('result-eyebrow'), resultTitle = $('result-title'), resultSubtitle = $('result-subtitle');
  var resultRewards = $('result-rewards'), resultLevelups = $('result-levelups');
  var resultContinue = $('result-continue');
  var enemyName = $('enemy-name'), enemyTag = $('enemy-tag'), enemyLv = $('enemy-lv');
  var enemyHpFill = $('enemy-hp-fill'), enemyHpText = $('enemy-hp-text'), enemyPhase = $('enemy-phase');
  var enemyPlate = $('enemy-plate'), battleCommand = $('battle-command');
  var battleHeroLv = $('battle-hero-lv'), battleHpFill = $('battle-hp-fill'), battleHpText = $('battle-hp-text');
  var battleMpFill = $('battle-mp-fill'), battleMpText = $('battle-mp-text');
  var battleLogText = $('battle-log-text'), battleLog = $('battle-log');
  var turnBadge = $('turn-badge'), turnText = $('turn-text');
  var battleButtons = Object.create(null);
  var battleHints = Object.create(null);
  var battleKeyActions = Object.create(null);
  var btnSound = $('btn-sound'), soundIconUse = $('sound-icon-use');

  // Menu / shop / ending
  var menuBody = $('menu-body'), menuTabs = document.querySelectorAll('.menu-tab');
  var shopList = $('shop-list'), shopGold = $('shop-gold');
  var shopTitle = $('shop-title');
  var activeShop = null;
  var endingStats = $('ending-stats');
  var confirmTitle = $('confirm-title'), confirmText = $('confirm-text'), confirmOk = $('confirm-ok'), confirmCancel = $('confirm-cancel');

  /* =========================================================
     RUNTIME
     ========================================================= */
  var mode = 'title';
  var state = null;
  var keys = Object.create(null);
  var touchDirs = new Set();
  var introIndex = 0;
  var activeTab = 'bag';
  var nearestTarget = null;
  var dialogue = null;
  var dialogueQueue = [];
  var battleObj = null;
  var transitioning = false;
  var transitionToken = 0;
  var exitCooldown = 0;
  var encounterMeter = 0;
  var distanceSinceBattle = 0;
  var encounterGrace = 0;
  var playerWalking = false;
  var walkTime = 0;
  var confirmAction = null;
  var confirmPrev = 'world';
  var helpPrev = 'title';
  var lastFrame = performance.now();
  var locationCache = '';

  var SPEED = Config.PLAYER_SPEED;

  /* =========================================================
     UTIL
     ========================================================= */
  function showToast(text, type) {
    var el = document.createElement('div');
    el.className = 'toast' + (type ? ' ' + type : '');
    var icon = document.createElement('svg');
    icon.setAttribute('class', 'icon icon-xs');
    var use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', type === 'warn' ? '#i-wind' : type === 'good' ? '#i-star' : '#i-star');
    icon.appendChild(use);
    var span = document.createElement('span');
    span.textContent = text;
    el.appendChild(icon);
    el.appendChild(span);
    toastStack.appendChild(el);
    while (toastStack.children.length > 3) toastStack.removeChild(toastStack.firstChild);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 3600);
  }

  function clearKeys() {
    keys = Object.create(null);
    touchDirs.forEach(function (d) { /* biarkan set dibersihkan di bawah */ });
    touchDirs.clear();
    document.querySelectorAll('.dpad-btn.pressed').forEach(function (b) { b.classList.remove('pressed'); });
  }

  function fmtTime(sec) {
    sec = Math.max(0, Math.floor(sec || 0));
    var m = Math.floor(sec / 60), s = sec % 60;
    if (m >= 60) { var h = Math.floor(m / 60); return h + ' jam ' + (m % 60) + ' mnt'; }
    return m + ' mnt ' + (s < 10 ? '0' : '') + s + ' dtk';
  }
  function fmtDate(ts) {
    if (!ts) return 'belum ada';
    try {
      return new Date(ts).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    } catch (e) { return '-'; }
  }
  function hideInteractPrompt() {
    promptEl.classList.add('hidden');
    nearestTarget = null;
  }

  /* =========================================================
     STATE, SIMPAN, MUAT
     ========================================================= */
  function readSave() { return BF.State.read(); }

  function saveGame(silent) {
    if (!state) return false;
    var ok = BF.State.write(state);
    if (!ok) {
      showToast('Gagal menyimpan di peramban ini.', 'warn');
      return false;
    }
    refreshTitle();
    if (!silent) showToast('Perjalanan tersimpan.', 'good');
    return true;
  }

  function autosave() { saveGame(true); }

  function refreshTitle() {
    var s = readSave();
    var btn = $('btn-continue'), meta = $('continue-meta');
    if (btn) btn.classList.toggle('hidden', !s);
    if (s && meta) meta.textContent = 'Lv. ' + s.player.lvl + ' • ' + (BF.maps[s.map] ? BF.maps[s.map].name : 'Lembah Fajar') + ' • ' + fmtTime(s.playTime);
  }

  /* =========================================================
     HUD
     ========================================================= */
  function drawHudPortrait() {
    if (!hudPortrait) return;
    var c = hudPortrait.getContext('2d');
    var W = hudPortrait.width, H = hudPortrait.height;
    c.clearRect(0, 0, W, H);
    c.imageSmoothingEnabled = false;
    var g = c.createRadialGradient(W / 2, H * 0.34, 3, W / 2, H * 0.5, W * 0.7);
    g.addColorStop(0, '#417565');
    g.addColorStop(0.6, '#1c4640');
    g.addColorStop(1, '#0a2224');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    BF.Art.glow(c, W / 2, H * 0.4, W * 0.52, 'rgba(255, 204, 108, 0.33)', 1);
    BF.Art.drawHero(c, W / 2, H - 4, 0, 0, 2.5);
  }

  function currentLocationName() {
    if (!state) return '';
    var name = BF.maps[state.map].name;
    if (state.map === 'temple' && state.py < 6.35 * T) name = 'Kuil Embun — Ruang Terdalam';
    if (state.map === 'forest' && state.px > 26.5 * T) name = 'Hutan Kunang — Jembatan Tua';
    return name;
  }

  function updateHudLocation() {
    if (!state) return;
    var loc = currentLocationName();
    if (loc !== locationCache) {
      locationCache = loc;
      $('hud-location-text').textContent = loc;
    }
  }

  function updateHUD() {
    if (!state) return;
    var p = state.player;
    $('hud-lv').textContent = 'Lv. ' + p.lvl;
    $('hud-hp-fill').style.width = clamp(p.hp / p.maxHp * 100, 0, 100) + '%';
    $('hud-hp-text').textContent = p.hp + ' / ' + p.maxHp;
    $('hud-mp-fill').style.width = clamp(p.maxMp ? p.mp / p.maxMp * 100 : 0, 0, 100) + '%';
    $('hud-mp-text').textContent = p.mp + ' / ' + p.maxMp;
    $('hud-gold').textContent = p.gold;
    var q = BF.Story.questView('main', state);
    if (q) {
      $('hud-quest-text').textContent = q.stage.summary;
      $('hud-quest-step').textContent = q.progressLabel;
    }
    updateHudLocation();
  }

  function updateSoundIcon() {
    if (!btnSound || !soundIconUse) return;
    var muted = BF.Audio.muted;
    soundIconUse.setAttribute('href', muted ? '#i-mute' : '#i-volume');
    btnSound.setAttribute('aria-label', muted ? 'Nyalakan musik' : 'Matikan musik');
    btnSound.setAttribute('title', muted ? 'Nyalakan musik' : 'Matikan musik');
  }

  /* =========================================================
     JUDUL & INTRO
     ========================================================= */
  function showTitle() {
    if (titleScreen.classList.contains('hidden')) titleScreen.classList.remove('hidden');
    if (introScreen && !introScreen.classList.contains('hidden')) introScreen.classList.add('hidden');
    if (worldScreen && !worldScreen.classList.contains('hidden')) worldScreen.classList.add('hidden');
  }

  function beginNewGame() {
    BF.Audio.unlock();
    state = BF.State.create();
    dialogueQueue = [];
    introIndex = 0;
    mode = 'intro';
    clearKeys();
    titleScreen.classList.add('hidden');
    endingOverlay.classList.add('hidden');
    if (menuOverlay) menuOverlay.classList.add('hidden');
    if (shopOverlay) shopOverlay.classList.add('hidden');
    introScreen.classList.remove('hidden');
    BF.Audio.playTrack('title');
    renderIntro();
  }

  function renderIntro() {
    var slides = BF.INTRO_SLIDES;
    var s = slides[introIndex];
    introChapter.textContent = 'BAB ' + (introIndex + 1) + ' DARI ' + slides.length;
    introNumeral.textContent = '0' + (introIndex + 1);
    introEmblemUse.setAttribute('href', s.emblem);
    introKicker.textContent = s.kicker;
    introTitle.textContent = s.title;
    introText.textContent = s.text;
    introNextLabel.textContent = introIndex === slides.length - 1 ? 'Mulai Petualangan' : 'Lanjut';
    introDots.innerHTML = slides.map(function (_, i) { return '<i' + (i === introIndex ? ' class="active"' : '') + '></i>'; }).join('');
    // mainkan ulang animasi teks
    introCopy.classList.remove('is-switching');
    void introCopy.offsetWidth;
    introCopy.classList.add('is-switching');
  }

  function advanceIntro() {
    if (mode !== 'intro') return;
    BF.Audio.sfx('click');
    if (introIndex < BF.INTRO_SLIDES.length - 1) {
      introIndex++;
      renderIntro();
    } else {
      finishIntro();
    }
  }

  function finishIntro() {
    if (!state) return;
    introScreen.classList.add('hidden');
    worldScreen.classList.remove('hidden');
    mode = 'world';
    clearKeys();
    encounterMeter = 0; distanceSinceBattle = 0; encounterGrace = 0.8; exitCooldown = 0.2;
    transitioning = false;
    playerWalking = false;
    locationCache = '';
    BF.Scenes.getMapCanvas(state.map);
    updateHUD();
    drawHudPortrait();
    BF.Audio.playTrack(BF.maps[state.map].music);
    BF.Audio.sfx('confirm');
    saveGame(true);
  }

  function loadGameFromSave() {
    var s = readSave();
    if (!s) { showToast('Tidak ada simpanan yang bisa dimuat.', 'warn'); return; }
    state = s;
    closeAllModals();
    titleScreen.classList.add('hidden');
    introScreen.classList.add('hidden');
    endingOverlay.classList.add('hidden');
    dialogLayer.classList.add('hidden');
    battleOverlay.classList.add('hidden');
    battleResult.classList.add('hidden');
    dialogue = null; dialogueQueue = []; battleObj = null;
    transitioning = false;
    encounterMeter = 0; distanceSinceBattle = 0; encounterGrace = 1.0; exitCooldown = 0.3;
    playerWalking = false; locationCache = '';
    worldScreen.classList.remove('hidden');
    mode = 'world';
    clearKeys();
    BF.Scenes.getMapCanvas(state.map);
    drawHudPortrait();
    updateHUD();
    BF.Audio.unlock();
    BF.Audio.playTrack(BF.maps[state.map].music);
    BF.Audio.sfx('confirm');
    hideInteractPrompt();
  }

  function returnToTitle() {
    closeAllModals();
    clearKeys();
    state = null;
    dialogue = null; dialogueQueue = []; battleObj = null;
    transitioning = false;
    playerWalking = false; locationCache = '';
    endingOverlay.classList.add('hidden');
    dialogLayer.classList.add('hidden');
    battleOverlay.classList.add('hidden');
    battleResult.classList.add('hidden');
    introScreen.classList.add('hidden');
    worldScreen.classList.add('hidden');
    screenFade.classList.remove('active');
    titleScreen.classList.remove('hidden');
    mode = 'title';
    refreshTitle();
    BF.Audio.playTrack('title');
    BF.Audio.sfx('close');
  }

  /* =========================================================
     DIALOG
     ========================================================= */
  function startDialogue(lines, onEnd) {
    if (!lines || !lines.length) { if (onEnd) onEnd(); return; }
    clearKeys();
    playerWalking = false;
    hideInteractPrompt();
    dialogue = { lines: lines, i: 0, onEnd: onEnd || null, full: '', shown: 0, done: false, talkTick: 0 };
    mode = 'dialogue';
    dialogLayer.classList.remove('hidden');
    removeTypingState();
    showDialogueLine();
  }

  function removeTypingState() {
    if (dialogText._typing) { clearInterval(dialogText._typing); dialogText._typing = null; }
  }

  function showDialogueLine() {
    if (!dialogue) return;
    var line = dialogue.lines[dialogue.i];
    if (!line) { finishDialogue(); return; }
    var sp = BF.Story.speaker(line.who);
    dialogName.textContent = sp.name;
    dialogRole.textContent = sp.role || '';
    dialogRole.style.display = sp.role ? '' : 'none';
    BF.Art.drawPortrait(dialogPortrait, line.who);
    if (line.who === 'narrator') {
      dialogPortraitWrap.style.visibility = 'visible';
    } else {
      dialogPortraitWrap.style.visibility = 'visible';
    }
    dialogue.full = line.text;
    dialogue.shown = 0;
    dialogue.done = false;
    dialogue.talkTick = 0;
    dialogText.textContent = '';
    dialogArrow.style.visibility = 'hidden';
    // fokuskan kotak dialog agar pembaca layar mengikuti
    if (dialogBox) { try { dialogBox.focus({ preventScroll: true }); } catch (e) { /* abaikan */ } }
  }

  function updateDialogueTyping(dt) {
    if (!dialogue || dialogue.done || mode !== 'dialogue') return;
    dialogue.shown += dt * 62;
    dialogue.talkTick += dt;
    if (dialogue.talkTick > 0.09) {
      dialogue.talkTick = 0;
      BF.Audio.sfx('talk');
    }
    if (dialogue.shown >= dialogue.full.length) {
      dialogue.shown = dialogue.full.length;
      dialogue.done = true;
      dialogText.textContent = dialogue.full;
      dialogArrow.style.visibility = 'visible';
    } else {
      dialogText.textContent = dialogue.full.slice(0, Math.floor(dialogue.shown));
    }
  }

  function advanceDialogue() {
    if (mode !== 'dialogue' || !dialogue) return;
    if (!dialogue.done) {
      dialogue.shown = dialogue.full.length;
      dialogue.done = true;
      dialogText.textContent = dialogue.full;
      dialogArrow.style.visibility = 'visible';
      BF.Audio.sfx('click');
      return;
    }
    BF.Audio.sfx('click');
    dialogue.i++;
    if (dialogue.i >= dialogue.lines.length) {
      finishDialogue();
    } else {
      showDialogueLine();
    }
  }

  function finishDialogue() {
    if (!dialogue) return;
    var cb = dialogue.onEnd;
    dialogue = null;
    dialogLayer.classList.add('hidden');
    removeTypingState();
    if (mode === 'dialogue') mode = 'world';
    if (cb) {
      try { cb(); } catch (err) { if (window.console) console.error(err); }
    }
    startNextQueuedDialogue();
    if (state) updateHUD();
  }

  function playDialogueKey(key) {
    var res = BF.Story.resolveKey(key, state);
    if (!res) return false;
    startDialogue(res.lines, function () { runStoryEffects(res.effects); });
    return true;
  }

  function startNextQueuedDialogue() {
    if (dialogue || !dialogueQueue.length) return;
    var key = dialogueQueue.shift();
    playDialogueKey(key);
  }

  /**
   * Tampilkan event presentasi hasil BF.Effects (toast/sfx) dan antre dialog
   * lanjutan. Efek state sudah diterapkan oleh BF.Effects.
   */
  function showStoryEvents(events) {
    var followUps = [];
    (events || []).forEach(function (ev) {
      if (!ev) return;
      if (ev.type === 'toast') {
        if (ev.delay > 0) setTimeout(function () { showToast(ev.text, ev.tone); }, ev.delay);
        else showToast(ev.text, ev.tone);
      } else if (ev.type === 'sfx') {
        BF.Audio.sfx(ev.name);
      } else if (ev.type === 'dialogue') {
        followUps.push(ev.id);
      }
    });
    return followUps;
  }

  /** Jalankan efek cerita lalu perbarui HUD/autosave dan antre dialog lanjutan. */
  function runStoryEffects(effects) {
    if (!effects || !effects.length) return;
    var events = BF.Effects.apply(state, effects);
    var followUps = showStoryEvents(events);
    if (state) updateHUD();
    saveGame(true);
    if (followUps.length) {
      dialogueQueue = dialogueQueue.concat(followUps);
      startNextQueuedDialogue();
    }
  }

  /* =========================================================
     INTERAKSI DUNIA
     ========================================================= */
  function getNearestInteraction() {
    if (!state || mode !== 'world' || transitioning) return null;
    var map = BF.maps[state.map];
    var best = null, bestD = 1e9;
    var npcs = BF.NPCS || {};
    Object.keys(npcs).forEach(function (id) {
      var n = npcs[id];
      if (n.map !== state.map) return;
      var d = Math.hypot(n.x - state.px, n.y - state.py);
      if (d < 48 && d < bestD) {
        bestD = d;
        best = { kind: 'npc', id: id, label: n.prompt || ('Bicara dengan ' + n.name) };
      }
    });
    (map.objects || []).forEach(function (o) {
      var res = BF.Story.resolveObject(o, state);
      if (!res || !res.prompt) return;
      var d = Math.hypot(o.x * T - state.px, o.y * T - state.py);
      if (d < (res.range || 54) && d < bestD) {
        bestD = d;
        best = { kind: 'object', obj: o, id: o.id || o.type, label: res.prompt };
      }
    });
    return best;
  }

  function interact() {
    if (!state || mode !== 'world' || transitioning) return;
    var target = nearestTarget || getNearestInteraction();
    if (!target) return;
    if (target.kind === 'npc') { talkTo(target.id); return; }
    performObjectInteraction(target.obj);
  }

  function talkTo(id) {
    var res = BF.Story.resolveNpc(id, state);
    if (!res) return;
    if (res.kind === 'shop') { openShop(res.shopId); return; }
    startDialogue(res.lines, function () { runStoryEffects(res.effects); });
  }

  function performObjectInteraction(obj) {
    var res = BF.Story.resolveObject(obj, state);
    if (!res) return;
    if (res.kind === 'rest') { restAtSpring(res.effects); return; }
    startDialogue(res.lines, function () { runStoryEffects(res.effects); });
  }

  function restAtSpring(effects) {
    if (transitioning) return;
    transitioning = true;
    hideInteractPrompt();
    screenFade.classList.add('active');
    var token = ++transitionToken;
    setTimeout(function () {
      if (!state || token !== transitionToken) return;
      runStoryEffects(effects);
      screenFade.classList.remove('active');
      setTimeout(function () {
        if (token !== transitionToken) return;
        transitioning = false;
      }, 240);
    }, 260);
  }

  /* =========================================================
     JURNAL (TAS, TUGAS, PANDUAN, SIMPAN)
     ========================================================= */
  function openMenu(tab) {
    if (mode !== 'world' || transitioning) return;
    clearKeys();
    playerWalking = false;
    hideInteractPrompt();
    mode = 'menu';
    activeTab = tab || 'bag';
    menuOverlay.classList.remove('hidden');
    renderMenu();
    BF.Audio.sfx('open');
  }

  function closeMenu() {
    if (mode !== 'menu') return;
    menuOverlay.classList.add('hidden');
    mode = 'world';
    clearKeys();
    BF.Audio.sfx('close');
    updateHUD();
  }

  function iconSvg(href) {
    return '<svg class="icon"><use href="' + href + '"/></svg>';
  }

  function renderMenu() {
    menuTabs.forEach(function (t) {
      var on = t.dataset.tab === activeTab;
      t.classList.toggle('active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    if (activeTab === 'bag') renderBagTab();
    else if (activeTab === 'quest') renderQuestTab();
    else if (activeTab === 'guide') renderGuideTab();
    else if (activeTab === 'save') renderSaveTab();
  }

  function equipmentText(item, fallbackName) {
    if (!item) return fallbackName;
    var bits = [];
    if (U.isObject(item.modifiers)) {
      Object.keys(item.modifiers).forEach(function (key) {
        if (U.isFiniteNum(item.modifiers[key])) {
          bits.push(key.toUpperCase() + ' ' + (item.modifiers[key] >= 0 ? '+' : '') + item.modifiers[key]);
        }
      });
    }
    return item.name + (bits.length ? ' (' + bits.join(', ') + ')' : '');
  }

  function renderBagTab() {
    var p = state.player;
    var bonus = BF.Inventory.bonuses(state);
    var next = p.lvl >= BF.LEVEL_UP.maxLevel ? null : BF.xpToNext(p.lvl);
    var itemIds = BF.Inventory.bagItemIds(state);
    var keyHtml = '';
    if (state.keyItems.length) {
      keyHtml = '<div class="key-items">' + state.keyItems.map(function (id) {
        var k = BF.KEY_ITEMS[id];
        return '<span class="key-chip" title="' + k.desc + '">' + iconSvg(k.icon) + k.name + '</span>';
      }).join('') + '</div>';
    }
    var itemsHtml = '';
    if (!itemIds.length) {
      itemsHtml = '<div class="bag-empty">Tasmu kosong. Belanja di Toko Ratna atau kumpulkan ramuan dari pertarungan.</div>';
    } else {
      itemsHtml = '<div class="bag-stack">' + itemIds.map(function (id) {
        var it = BF.ITEMS[id];
        var count = state.inventory[id] || 0;
        var disabled = !BF.Inventory.canUse(state, id, 'menu').ok;
        return '<div class="item-row">' +
          '<span class="item-icon">' + iconSvg(it.icon) + '</span>' +
          '<div class="item-info"><div class="item-name">' + it.name + '</div><div class="item-desc">' + it.desc + '</div></div>' +
          '<span class="item-count">×' + count + '</span>' +
          '<button class="btn-tiny" type="button" data-use-item="' + id + '"' + (disabled ? ' disabled' : '') + '>' + (it.category === 'equipment' ? 'Pakai' : 'Gunakan') + '</button>' +
          '</div>';
      }).join('') + '</div>';
    }
    var equipmentHtml = Object.keys(BF.EQUIPMENT_SLOTS).map(function (slot) {
      var slotDef = BF.EQUIPMENT_SLOTS[slot];
      var item = state.equipment[slot] ? BF.ITEMS[state.equipment[slot]] : null;
      return '<div class="equip-row">' + iconSvg(slotDef.icon) + '<div><small>' + slotDef.label + '</small><b>' + equipmentText(item, slotDef.emptyName) + '</b></div></div>';
    }).join('');

    menuBody.innerHTML =
      '<div class="bag-layout">' +
        '<div class="profile-card">' +
          '<div class="profile-head">' +
            '<div class="profile-avatar"><canvas id="profile-avatar-canvas" width="96" height="96"></canvas></div>' +
            '<div><h3>Nara</h3><p>Penjaga Lentera Muda • Lv. ' + p.lvl + '</p></div>' +
          '</div>' +
          '<div class="profile-bars">' +
            '<div class="profile-bar hp"><i style="width:' + clamp(p.hp / p.maxHp * 100, 0, 100) + '%"></i><span>HP</span><b>' + p.hp + ' / ' + p.maxHp + '</b></div>' +
            '<div class="profile-bar mp"><i style="width:' + clamp(p.maxMp ? p.mp / p.maxMp * 100 : 0, 0, 100) + '%"></i><span>MP</span><b>' + p.mp + ' / ' + p.maxMp + '</b></div>' +
          '</div>' +
          '<div class="stat-grid">' +
            '<div class="stat-box"><small>ATK</small><b>' + p.atk + (bonus.atk ? ' + ' + bonus.atk : '') + '</b></div>' +
            '<div class="stat-box"><small>DEF</small><b>' + p.def + (bonus.def ? ' + ' + bonus.def : '') + '</b></div>' +
            '<div class="stat-box"><small>EXP</small><b>' + (next === null ? 'MAX' : p.xp + ' / ' + next) + '</b></div>' +
          '</div>' +
          '<div class="equip-list">' + equipmentHtml + '</div>' +
          (keyHtml ? '<div class="panel-title" style="margin-top:0.9em">Benda Penting</div>' + keyHtml : '') +
        '</div>' +
        '<div>' +
          '<div class="panel-title">Ramuan & Perlengkapan</div>' + itemsHtml +
        '</div>' +
      '</div>';

    var avatar = $('profile-avatar-canvas');
    if (avatar) drawAvatarInto(avatar);

    menuBody.querySelectorAll('[data-use-item]').forEach(function (btn) {
      btn.addEventListener('click', function () { useItemFromMenu(btn.dataset.useItem); });
    });
  }

  function drawAvatarInto(canvas) {
    var c = canvas.getContext('2d');
    var W = canvas.width, H = canvas.height;
    c.imageSmoothingEnabled = false;
    c.clearRect(0, 0, W, H);
    var g = c.createRadialGradient(W / 2, H * 0.35, 4, W / 2, H * 0.5, W * 0.72);
    g.addColorStop(0, '#4a7f6c');
    g.addColorStop(0.65, '#1e4b43');
    g.addColorStop(1, '#0b2527');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    BF.Art.glow(c, W / 2, H * 0.4, W * 0.5, 'rgba(255, 204, 108, 0.33)', 1);
    BF.Art.drawHero(c, W / 2, H - 5, 0, 0, 3.2);
  }

  function useItemFromMenu(id) {
    if (!state || mode !== 'menu') return;
    var res = BF.Inventory.use(state, id, 'menu');
    if (!res.ok) {
      if (res.reason === 'hp-full') { showToast('HP Nara sudah penuh.', 'warn'); BF.Audio.sfx('error'); }
      else if (res.reason === 'mp-full') { showToast('MP Nara sudah penuh.', 'warn'); BF.Audio.sfx('error'); }
      return;
    }
    if (res.kind === 'equipment') {
      BF.Audio.sfx('confirm');
      showToast(res.item.name + ' dipakai.', 'good');
    } else {
      BF.Audio.sfx(res.hp > 0 ? 'heal' : 'item');
      showToast(res.item.name + ' digunakan.', 'good');
    }
    updateHUD();
    renderMenu();
    autosave();
  }

  function questStepsHtml(view) {
    return view.steps.map(function (step, i) {
      var cls = step.done ? 'done' : (i === view.activeStepIndex ? 'active' : '');
      var dot = step.done ? '✓' : (i + 1);
      return '<div class="q-step ' + cls + '"><span class="q-dot">' + dot + '</span><span>' + step.text + '</span></div>';
    }).join('');
  }

  function questBadgeHtml(view) {
    return '<span class="quest-badge' + (view.activeStepIndex === -1 ? ' done' : '') + '">' + view.badge + '</span>';
  }

  function renderQuestTab() {
    var main = BF.Story.questView('main', state);
    var side = BF.Story.questView('side', state);
    if (!main || !side) return;
    menuBody.innerHTML =
      '<div class="quest-panel">' +
        '<div class="quest-block">' +
          '<div class="quest-block-head"><div><span class="panel-title">TUGAS UTAMA</span><h3>' + main.title + '</h3></div>' + questBadgeHtml(main) + '</div>' +
          questStepsHtml(main) +
          '<p class="quest-tip"><b>Petunjuk:</b> ' + main.tip + '</p>' +
        '</div>' +
        '<div class="quest-block side">' +
          '<div class="quest-block-head"><div><span class="panel-title">TUGAS SAMPINGAN · OPSIONAL</span><h3>' + side.title + '</h3></div>' + questBadgeHtml(side) + '</div>' +
          questStepsHtml(side) +
          '<p class="quest-tip">' + side.note + '</p>' +
        '</div>' +
      '</div>';
  }

  function renderGuideTab() {
    var quickId = BF.Inventory.quickBattleItem();
    var quick = quickId ? BF.ITEMS[quickId] : null;
    var quickHeal = 0;
    if (quick && quick.use) {
      quick.use.effects.forEach(function (effect) {
        if (effect.type === 'restore' && U.isFiniteNum(effect.hp)) quickHeal = effect.hp;
      });
    }
    var fleeChance = Math.round((BF.FORMULA.fleeChance || 0) * 100);
    menuBody.innerHTML =
      '<div class="guide-grid">' +
        '<div class="guide-card"><h3>' + iconSvg('#i-wind') + 'Bergerak & Berinteraksi</h3><p>Gunakan <b>W A S D</b> atau tombol panah untuk berjalan. Tekan <b>E</b>, <b>Spasi</b>, atau <b>Enter</b> untuk berbicara, memeriksa, dan menyalakan Percikan Fajar. Di layar sentuh, gunakan tombol arah dan tombol <b>A</b>.</p></div>' +
        '<div class="guide-card"><h3>' + iconSvg('#i-sword') + 'Pertarungan Giliran</h3><p><b>1 Serang</b> memakai tongkat. <b>2 Sinar</b> (' + BF.SKILL_COST.sinar + ' MP) memberi damage besar. <b>3 ' + (quick ? quick.name : 'Ramuan') + '</b> memulihkan ' + quickHeal + ' HP. <b>4 Doa</b> (' + BF.SKILL_COST.doa + ' MP) memulihkan HP dan meredam serangan berikutnya. <b>5 Bertahan</b> meredam serangan & menambah ' + BF.FORMULA.guardMp + ' MP. <b>6 Kabur</b> (' + fleeChance + '%, tidak berlaku untuk bos).</p></div>' +
        '<div class="guide-card"><h3>' + iconSvg('#i-star') + 'Tumbuh & Berkembang</h3><p>Setiap kemenangan memberi EXP dan koin. Naik level menambah ' + BF.LEVEL_UP.maxHp + ' Max HP, ' + BF.LEVEL_UP.maxMp + ' Max MP, ' + BF.LEVEL_UP.atk + ' ATK, dan ' + BF.LEVEL_UP.def + ' DEF. Beli perlengkapan di Toko Ratna, lalu pasang lewat <b>Jurnal › Tas</b>. Kemajuanmu tersimpan otomatis setelah peristiwa penting.</p></div>' +
        '<div class="guide-card"><h3>' + iconSvg('#i-key') + 'Rahasia Lembah</h3><p><b>Mata Air Kunang</b> di selatan hutan memulihkan HP & MP penuh. <b>Bunga Kunang</b> tumbuh di barat daya hutan, dekat tunggul tua. Monster di Hutan Kunang dan Kuil Embun cocok untuk menambah level sebelum menghadapi bos.</p></div>' +
      '</div>';
  }

  function renderSaveTab() {
    var saved = readSave();
    var p = state.player;
    menuBody.innerHTML =
      '<div class="save-panel">' +
        '<div class="save-hero"><h3>Simpan Perjalanan</h3>' +
          '<p>Kemajuanmu tersimpan di peramban ini (localStorage). Game juga menyimpan otomatis setiap kali kau berpindah tempat, menyelesaikan tugas, atau menang bertarung. Simpan manual berguna sebelum menghadapi bos.</p>' +
          '<div class="save-meta"><span>Lv. ' + p.lvl + '</span><span>' + BF.maps[state.map].name + '</span><span>Waktu bermain: ' + fmtTime(state.playTime) + '</span><span>Simpanan terakhir: ' + fmtDate(saved && saved.savedAt) + '</span></div>' +
        '</div>' +
        '<div class="save-actions">' +
          '<button class="btn btn-primary" type="button" data-save-action="save">' + iconSvg('#i-save') + 'Simpan Sekarang</button>' +
          '<button class="btn btn-glass" type="button" data-save-action="load"' + (saved ? '' : ' disabled') + '>' + iconSvg('#i-scroll') + 'Muat Simpanan</button>' +
          '<button class="btn btn-glass danger" type="button" data-save-action="delete"' + (saved ? '' : ' disabled') + '>' + iconSvg('#i-trash') + 'Hapus Simpanan</button>' +
          '<button class="btn btn-glass" type="button" data-save-action="title">' + iconSvg('#i-home') + 'Kembali ke Judul</button>' +
        '</div>' +
      '</div>';
    menuBody.querySelectorAll('[data-save-action]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var act = btn.dataset.saveAction;
        if (act === 'save') {
          BF.Audio.sfx('save');
          if (saveGame(false)) renderMenu();
        } else if (act === 'load') {
          if (!readSave()) { showToast('Belum ada simpanan.', 'warn'); return; }
          openConfirm('Muat simpanan?', 'Kemajuan yang belum disimpan akan hilang dan digantikan oleh simpanan terakhir.', 'Muat', function () {
            loadGameFromSave();
          });
        } else if (act === 'delete') {
          if (!readSave()) return;
          openConfirm('Hapus simpanan?', 'Simpanan di peramban ini akan dihapus permanen. Perjalanan yang sedang berjalan tetap bisa kau lanjutkan sampai ditutup.', 'Hapus', function () {
            BF.State.remove();
            BF.Audio.sfx('close');
            showToast('Simpanan dihapus.', 'warn');
            refreshTitle();
            if (mode === 'menu') renderMenu();
          });
        } else if (act === 'title') {
          openConfirm('Kembali ke judul?', 'Perjalananmu akan disimpan otomatis sebelum kembali ke layar judul.', 'Kembali', function () {
            saveGame(true);
            returnToTitle();
          });
        }
      });
    });
  }

  /* =========================================================
     TOKO
     ========================================================= */
  function openShop(shopId) {
    if (mode !== 'world') return;
    var shop = BF.Inventory.shop(shopId);
    if (!shop) return;
    activeShop = shopId;
    clearKeys();
    playerWalking = false;
    hideInteractPrompt();
    mode = 'shop';
    if (shopTitle) shopTitle.textContent = shop.name || 'Toko';
    shopOverlay.classList.remove('hidden');
    renderShop();
    BF.Audio.sfx('open');
  }

  function closeShop() {
    if (mode !== 'shop') return;
    shopOverlay.classList.add('hidden');
    activeShop = null;
    mode = 'world';
    clearKeys();
    BF.Audio.sfx('close');
    updateHUD();
    autosave();
  }

  function renderShop() {
    var p = state.player;
    var shop = BF.Inventory.shop(activeShop);
    if (!shop) return;
    if (shopTitle) shopTitle.textContent = shop.name || 'Toko';
    shopGold.textContent = p.gold;
    shopList.innerHTML = BF.Inventory.shopItemIds(activeShop).map(function (id) {
      var it = BF.ITEMS[id];
      var owned = state.inventory[id] || 0;
      var afford = p.gold >= it.price;
      return '<article class="shop-card">' +
        '<span class="item-icon">' + iconSvg(it.icon) + '</span>' +
        '<div class="shop-card-main">' +
          '<div class="shop-card-top"><span class="shop-item-name">' + it.name + '</span><span class="shop-item-kind">' + it.kind + '</span></div>' +
          '<p class="shop-desc">' + it.desc + '</p>' +
          '<div class="shop-buy-row">' +
            '<span class="price">' + iconSvg('#i-coin') + it.price + '</span>' +
            '<span class="shop-buy-actions">' + (owned > 0 ? '<span class="owned-tag">Dimiliki ×' + owned + '</span> ' : '') +
            '<button class="btn-buy" type="button" data-buy="' + id + '"' + (afford ? '' : ' disabled') + '>Beli</button></span>' +
          '</div>' +
        '</div>' +
      '</article>';
    }).join('');
  }

  function buyItem(id) {
    if (!state || mode !== 'shop' || !activeShop) return;
    var res = BF.Inventory.buy(state, activeShop, id);
    if (!res.ok) {
      if (res.reason === 'gold') { showToast('Koinmu belum cukup.', 'warn'); BF.Audio.sfx('error'); }
      return;
    }
    var it = res.item;
    BF.Audio.sfx('coin');
    showToast(it.name + ' dibeli!' + (it.category === 'equipment' ? ' Pasang lewat Jurnal › Tas.' : ''), 'good');
    renderShop();
    updateHUD();
    autosave();
  }

  /* =========================================================
     KONFIRMASI & PANDUAN
     ========================================================= */
  function openConfirm(title, text, okLabel, onOk) {
    if (mode === 'confirm') return;
    confirmPrev = mode;
    confirmAction = onOk || null;
    confirmTitle.textContent = title;
    confirmText.textContent = text;
    confirmOk.textContent = okLabel || 'Ya, lanjutkan';
    mode = 'confirm';
    confirmOverlay.classList.remove('hidden');
    BF.Audio.sfx('open');
  }

  function closeConfirm(ok) {
    if (mode !== 'confirm') return;
    confirmOverlay.classList.add('hidden');
    var action = confirmAction;
    confirmAction = null;
    mode = confirmPrev === 'confirm' ? 'world' : confirmPrev;
    BF.Audio.sfx(ok ? 'confirm' : 'close');
    if (ok && action) {
      try { action(); } catch (err) { if (window.console) console.error(err); }
    }
  }

  function openHelp(fromTitle) {
    if (mode === 'confirm') return;
    helpPrev = fromTitle ? 'title' : mode;
    mode = 'help';
    helpOverlay.classList.remove('hidden');
    BF.Audio.sfx('open');
  }

  function closeHelp() {
    if (mode !== 'help') return;
    helpOverlay.classList.add('hidden');
    mode = helpPrev || 'title';
    BF.Audio.sfx('close');
    if (mode === 'world') { clearKeys(); updateHUD(); }
  }

  function closeAllModals() {
    [menuOverlay, shopOverlay, helpOverlay, confirmOverlay].forEach(function (el) {
      if (el) el.classList.add('hidden');
    });
    confirmAction = null;
  }

  /* =========================================================
     PERTARUNGAN (presentasi; aturan ada di BF.Battle)
     ========================================================= */
  function setBattleLog(text) {
    if (!battleLogText) return;
    battleLogText.textContent = text;
    if (battleLog) {
      battleLog.classList.remove('flash');
      void battleLog.offsetWidth;
      battleLog.classList.add('flash');
    }
  }

  function battleHintText(action) {
    var values = {
      cost: action.cost ? (BF.SKILL_COST[action.cost] || 0) : 0,
      qty: 0,
      fleeChance: Math.round((BF.FORMULA.fleeChance || 0) * 100)
    };
    if (action.quickItem) {
      var quickId = BF.Inventory.quickBattleItem();
      values.qty = quickId ? BF.Inventory.count(state, quickId) : 0;
    }
    return String(action.hint || '').replace(/\{(\w+)\}/g, function (token, key) {
      return values[key] === undefined ? token : String(values[key]);
    });
  }

  function renderBattleCommands() {
    battleCommand.innerHTML = '';
    battleButtons = Object.create(null);
    battleHints = Object.create(null);
    BF.BATTLE_ACTIONS.forEach(function (action) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'command-btn' + (action.className ? ' ' + action.className : '');
      btn.dataset.action = action.id;
      btn.innerHTML = '<span class="cmd-icon">' + iconSvg(action.icon) + '</span>' +
        '<span class="cmd-copy"><strong>' + action.label + '</strong><small data-action-hint></small></span>';
      battleCommand.appendChild(btn);
      battleButtons[action.id] = btn;
      battleHints[action.id] = btn.querySelector('[data-action-hint]');
    });
  }

  function buildBattleKeyMap() {
    battleKeyActions = Object.create(null);
    BF.BATTLE_ACTIONS.forEach(function (action) {
      if (action.key) battleKeyActions[action.key] = action.id;
      if (action.numpad) battleKeyActions[action.numpad] = action.id;
    });
  }

  function startBattle(enemyId, opts) {
    if (!state || battleObj) return;
    var def = BF.ENEMIES[enemyId];
    if (!def) return;
    clearKeys();
    playerWalking = false;
    hideInteractPrompt();
    battleObj = BF.Battle.create(state, enemyId, opts);
    if (!battleObj) return;
    mode = 'battle';
    battleOverlay.classList.remove('hidden');
    battleResult.classList.add('hidden');
    enemyName.textContent = def.name;
    enemyTag.textContent = def.tag;
    enemyLv.textContent = 'Lv. ' + def.lvl;
    enemyPlate.classList.remove('boss-phase');
    setBattleLog(def.intro);
    updateBattleUI();
    BF.Audio.sfx('encounter');
    BF.Audio.playTrack(def.finalBoss ? 'boss' : 'battle');
    var b = battleObj;
    setTimeout(function () {
      if (battleObj !== b || b.over) return;
      b.busy = false;
      b.enemyActing = false;
      setBattleLog('Apa yang akan Nara lakukan? Pilih aksi dengan tombol atau angka 1–6.');
      updateBattleUI();
    }, 1050);
  }

  function updateBattleUI() {
    var b = battleObj;
    if (!b || !state) return;
    var p = state.player, e = b.enemy, def = b.def;
    enemyHpFill.style.width = clamp(e.hp / e.maxHp * 100, 0, 100) + '%';
    enemyHpText.textContent = Math.max(0, e.hp) + ' / ' + e.maxHp + ' HP';
    enemyPhase.textContent = e.phase2 ? 'Fase Kedua · Amukan Kabut' : (e.enraged ? 'Mengamuk!' : (def.boss ? 'Bos' : ''));
    enemyPlate.classList.toggle('boss-phase', !!(e.phase2 || e.enraged));
    battleHeroLv.textContent = 'Lv. ' + p.lvl;
    battleHpFill.style.width = clamp(p.hp / p.maxHp * 100, 0, 100) + '%';
    battleHpText.textContent = Math.max(0, p.hp) + ' / ' + p.maxHp;
    battleMpFill.style.width = clamp(p.maxMp ? p.mp / p.maxMp * 100 : 0, 0, 100) + '%';
    battleMpText.textContent = Math.max(0, p.mp) + ' / ' + p.maxMp;

    BF.BATTLE_ACTIONS.forEach(function (action) {
      var hint = battleHints[action.id];
      if (hint) hint.textContent = battleHintText(action);
      var btn = battleButtons[action.id];
      if (btn) btn.disabled = !BF.Battle.canAct(state, b, action.id).ok;
    });
    battleCommand.classList.toggle('locked', !!(b.busy || b.over));
    turnBadge.classList.toggle('enemy', !!b.enemyActing);
    if (b.over) {
      turnText.textContent = e.hp <= 0 ? 'Kemenangan!' : (b.outcome === 'defeat' ? 'Nara Tumbang' : 'Selesai');
    } else {
      turnText.textContent = b.enemyActing ? 'Giliran Musuh' : (b.busy ? 'Bersiap...' : 'Giliranmu');
    }
  }

  function applyBattlePresentation(result) {
    if (!result) return;
    if (result.log) setBattleLog(result.log);
    (result.sfx || []).forEach(function (name) { BF.Audio.sfx(name); });
    (result.popups || []).forEach(function (p) {
      BF.Scenes.addPopup(battleObj, p.text, p.x, p.y, p.color, p.size, p.life);
    });
  }

  function scheduleBattleNext(b, next) {
    if (!next) return;
    if (next.type === 'enemy') {
      setTimeout(function () {
        if (battleObj === b && !b.over) enemyTurn();
      }, next.delay || 700);
    } else if (next.type === 'victory') {
      setTimeout(function () {
        if (battleObj === b && !b.over) winBattle(b);
      }, next.delay || 560);
    } else if (next.type === 'flee') {
      setTimeout(function () {
        if (battleObj === b) fleeBattle(b);
      }, next.delay || 760);
    }
  }

  function battleAction(actionId) {
    var b = battleObj;
    if (!b) return;
    var res = BF.Battle.playerAction(state, b, actionId, Math.random);
    if (!res || res.silent) return;
    applyBattlePresentation(res);
    if (!res.ok) return;
    updateBattleUI();
    scheduleBattleNext(b, res.next);
  }

  function enemyTurn() {
    var b = battleObj;
    if (!b || b.over) return;
    var line = BF.Battle.prepareEnemyTurn(b);
    updateBattleUI();
    if (line) {
      setBattleLog(line);
      setTimeout(function () {
        if (battleObj === b && !b.over) doEnemyAttack(b);
      }, 1000);
      return;
    }
    doEnemyAttack(b);
  }

  function doEnemyAttack(b) {
    if (battleObj !== b || !b || b.over) return;
    var res = BF.Battle.enemyAttack(state, b, Math.random);
    applyBattlePresentation(res);
    updateBattleUI();
    updateHUD();
    if (res.playerDefeated) {
      setTimeout(function () {
        if (battleObj === b) loseBattle(b);
      }, 820);
      return;
    }
    setTimeout(function () {
      if (battleObj !== b || b.over) return;
      var prompt = BF.Battle.endEnemyTurn(b);
      setBattleLog(prompt);
      updateBattleUI();
    }, 900);
  }

  function winBattle(b) {
    if (battleObj !== b || !b || b.over) return;
    var def = b.def;
    b.over = true;
    b.busy = true;
    b.enemyActing = false;
    b.outcome = 'win';
    b.deadAt = performance.now();
    b.fx.enemyFlash = 0;
    b.fx.enemyShake = 0;
    b.pendingLine = null;
    setBattleLog(def.name + ' dikalahkan!');
    BF.Audio.sfx('victory');
    updateBattleUI();

    var outcome = BF.Battle.grantVictory(state, b, Math.random);
    var info = (outcome && outcome.info) || { xp: 0, gold: 0, loot: [], levelups: [], final: false, boss: false, resultNote: '' };
    if (outcome && outcome.events) {
      outcome.events.forEach(function (ev) {
        if (!ev) return;
        if (ev.type === 'toast') showToast(ev.text, ev.tone);
        else if (ev.type === 'sfx') BF.Audio.sfx(ev.name);
      });
    }
    if (info.levelups.length) {
      setTimeout(function () {
        if (battleObj === b) BF.Audio.sfx('levelup');
      }, 600);
    }
    updateHUD();
    updateBattleUI();
    saveGame(true);
    setTimeout(function () {
      if (battleObj === b) showBattleResult(b);
    }, 1050);
  }

  function loseBattle(b) {
    if (battleObj !== b || !b || b.over) return;
    b.over = true;
    b.busy = true;
    b.enemyActing = false;
    b.outcome = 'defeat';
    b.fx.shake = 0;
    setBattleLog('Nara kehabisan tenaga... Kabut mulai menutupi pandangan.');
    BF.Audio.sfx('defeat');
    updateBattleUI();
    updateHUD();
    setTimeout(function () {
      if (battleObj === b) showBattleResult(b);
    }, 950);
  }

  function fleeBattle(b) {
    if (battleObj !== b) return;
    closeBattle();
    mode = 'world';
    clearKeys();
    showToast('Nara berhasil kabur dari pertarungan.', 'good');
    BF.Audio.playTrack(BF.maps[state.map].music);
    updateHUD();
  }

  function showBattleResult(b) {
    if (battleObj !== b) return;
    b.resultShown = true;
    b.busy = true;
    var info = b.rewardInfo || { xp: 0, gold: 0, loot: [], levelups: [], final: false, boss: false, resultNote: '' };
    var defeat = b.outcome === 'defeat';
    resultCard.classList.toggle('defeat', defeat);
    if (defeat) {
      resultEyebrow.textContent = 'PETUALANGAN BELUM BERAKHIR';
      resultTitle.textContent = 'Nara Tumbang...';
      resultSubtitle.textContent = 'Kabut menutupi pandanganmu, tetapi lentera masih menyala. Nara akan terbangun kembali di rumah dengan tenaga penuh — sepuluh persen koinnya hilang dalam kabut.';
      resultRewards.innerHTML = '';
      resultLevelups.innerHTML = '';
      updateResultLoot('');
      resultContinue.innerHTML = '<span>Bangun di Rumah</span><svg class="icon"><use href="#i-home"/></svg>';
      BF.Audio.sfx('defeat');
    } else {
      var victory = b.def.victory || {};
      var lu = BF.LEVEL_UP;
      resultEyebrow.textContent = victory.eyebrow || (info.boss ? 'PENJAGA TERKALAHKAN' : 'PERTARUNGAN SELESAI');
      resultTitle.textContent = victory.title || 'Kemenangan!';
      resultSubtitle.textContent = victory.subtitle || 'Kabut tersibak sedikit demi sedikit. Langkahmu menuju Bintang Fajar semakin dekat.';
      var html = '';
      if (info.xp > 0) html += '<div class="reward-item"><svg class="icon"><use href="#i-star"/></svg><span><small>EXP</small><br>+' + info.xp + '</span></div>';
      if (info.gold > 0) html += '<div class="reward-item"><svg class="icon"><use href="#i-coin"/></svg><span><small>Koin</small><br>+' + info.gold + '</span></div>';
      resultRewards.innerHTML = html;
      resultLevelups.innerHTML = info.levelups.map(function (entry) {
        return '<div class="levelup-card"><b>Naik ke Level ' + entry.lvl + '!</b> Max HP +' + lu.maxHp +
          ' · Max MP +' + lu.maxMp + ' · ATK +' + lu.atk + ' · DEF +' + lu.def + ' · Tenaga dipulihkan penuh.</div>';
      }).join('');
      var lootText = [];
      if (info.loot.length) lootText.push('Jarahan: ' + info.loot.join(', ') + '.');
      if (info.resultNote) lootText.push(info.resultNote);
      updateResultLoot(lootText.join(' '));
      resultContinue.innerHTML = '<span>' + (victory.continueLabel || 'Lanjutkan') + '</span><svg class="icon"><use href="#i-arrow"/></svg>';
    }
    battleResult.classList.remove('hidden');
  }

  function updateResultLoot(text) {
    if (!resultRewards) return;
    var el = resultCard.querySelector('.result-loot');
    if (!el) {
      el = document.createElement('p');
      el.className = 'result-loot';
      resultRewards.insertAdjacentElement('afterend', el);
    }
    el.textContent = text || '';
    el.style.display = text ? '' : 'none';
  }

  function closeBattle() {
    battleOverlay.classList.add('hidden');
    battleResult.classList.add('hidden');
    battleObj = null;
    encounterMeter = 0;
    distanceSinceBattle = 0;
    encounterGrace = 1.1;
    clearKeys();
    hideInteractPrompt();
  }

  function onResultContinue() {
    var b = battleObj;
    if (!b || !b.resultShown) return;
    if (b.outcome === 'defeat') {
      respawnPlayer(b);
      return;
    }
    var info = b.rewardInfo || {};
    var def = b.def;
    var victory = def.victory || {};
    var afterContinue = def.afterContinue || [];
    var isEnding = !!victory.ending || !!info.final;
    closeBattle();
    mode = 'world';
    clearKeys();
    if (isEnding) {
      showEnding();
      return;
    }
    BF.Audio.playTrack(BF.maps[state.map].music);
    updateHUD();
    if (info.loot && info.loot.length) showToast('Jarahan: ' + info.loot.join(', ') + '.', 'good');
    if (afterContinue.length) {
      var events = BF.Effects.apply(state, afterContinue);
      var followUps = showStoryEvents(events);
      if (followUps.length) {
        dialogueQueue = dialogueQueue.concat(followUps);
        startNextQueuedDialogue();
      }
      updateHUD();
      saveGame(true);
    }
  }

  function respawnPlayer(b) {
    var p = state.player;
    var lost = Math.floor(p.gold * Config.RESPAWN.goldLossRatio);
    p.gold -= lost;
    p.hp = p.maxHp;
    p.mp = p.maxMp;
    closeBattle();
    mode = 'world';
    clearKeys();
    state.map = BF.PROGRESS.map;
    state.px = BF.PROGRESS.spawn.px;
    state.py = BF.PROGRESS.spawn.py;
    state.dir = BF.PROGRESS.spawn.dir;
    screenFade.classList.add('active');
    transitioning = true;
    BF.Audio.playTrack(BF.maps[state.map].music);
    updateHUD();
    saveGame(true);
    setTimeout(function () {
      screenFade.classList.remove('active');
      setTimeout(function () { transitioning = false; }, 240);
      showToast('Nara terbangun di depan rumahnya dengan tenaga penuh.' + (lost > 0 ? ' Koin hilang: ' + lost + '.' : ''), 'warn');
    }, 280);
  }

  function updateBattleFx(dt) {
    var b = battleObj;
    if (!b) return;
    var fx = b.fx;
    if (fx.enemyFlash > 0) fx.enemyFlash = Math.max(0, fx.enemyFlash - dt * 4.2);
    if (fx.enemyShake > 0) fx.enemyShake = Math.max(0, fx.enemyShake - dt * 4.5);
    if (fx.playerFlash > 0) fx.playerFlash = Math.max(0, fx.playerFlash - dt * 2.6);
    if (fx.shake > 0) fx.shake = Math.max(0, fx.shake - dt * 3.2);
  }

  /* =========================================================
     PENUTUP CERITA
     ========================================================= */
  function showEnding() {
    closeBattle();
    mode = 'ending';
    clearKeys();
    hideInteractPrompt();
    var p = state.player;
    endingStats.innerHTML = [
      { label: 'Waktu Bermain', value: fmtTime(state.playTime) },
      { label: 'Level Nara', value: 'Lv. ' + p.lvl },
      { label: 'Pertarungan', value: state.stats.wins + ' menang' },
      { label: 'Koin Terkumpul', value: state.stats.coinsEarned }
    ].map(function (s) {
      return '<div class="ending-stat"><small>' + s.label + '</small><b>' + s.value + '</b></div>';
    }).join('');
    endingOverlay.classList.remove('hidden');
    BF.Audio.playTrack('ending');
    BF.Audio.sfx('levelup');
    saveGame(true);
  }

  /* =========================================================
     GERAKAN & DUNIA
     ========================================================= */
  function solidTile(map, tx, ty) {
    if (tx < 0 || ty < 0 || tx >= map.w || ty >= map.h) return true;
    var ch = map.grid[ty][tx];
    if (ch === 'T' || ch === 'w' || ch === '#') return true;
    if (ch === 'x') return !BF.isBarrierOpen(map.id, state, tx, ty);
    if (map._solidExtra && map._solidExtra.has(tx + ',' + ty)) return true;
    return false;
  }

  function canStand(x, y) {
    var map = BF.maps[state.map];
    var bx = x - 6, by = y - 8, bw = 12, bh = 10;
    var tx0 = Math.floor(bx / T), tx1 = Math.floor((bx + bw - 0.001) / T);
    var ty0 = Math.floor(by / T), ty1 = Math.floor((by + bh - 0.001) / T);
    for (var ty = ty0; ty <= ty1; ty++) {
      for (var tx = tx0; tx <= tx1; tx++) {
        if (solidTile(map, tx, ty)) return false;
      }
    }
    var houses = map.houses || [];
    for (var h = 0; h < houses.length; h++) {
      var hs = houses[h];
      if (U.rectsOverlap(bx, by, bw, bh, hs.x * T + 3, hs.y * T + 5, hs.w * T - 6, hs.h * T + 4)) return false;
    }
    var npcs = BF.NPCS;
    var ids = Object.keys(npcs);
    for (var n = 0; n < ids.length; n++) {
      var npc = npcs[ids[n]];
      if (npc.map !== state.map) continue;
      if (U.rectsOverlap(bx, by, bw, bh, npc.x - 15, npc.y - 8, 30, 14)) return false;
    }
    var objs = map.objects || [];
    for (var o = 0; o < objs.length; o++) {
      var ob = objs[o];
      if (ob.solid) {
        if (U.rectsOverlap(bx, by, bw, bh, ob.x * T + ob.solid.x, ob.y * T + ob.solid.y, ob.solid.w, ob.solid.h)) return false;
      }
    }
    return true;
  }

  function inRect(px, py, r) { return U.inRect(px, py, r); }

  function canEncounterHere(map) {
    var px = state.px, py = state.py;
    var safeRadius = Config.ENCOUNTER.exitSafeRadius;
    for (var i = 0; i < map.exits.length; i++) {
      var ex = map.exits[i];
      var cx = ex.x + ex.w / 2, cy = ex.y + ex.h / 2;
      if (Math.hypot(px - cx, py - cy) < safeRadius) return false;
    }
    if (map.bossTrigger) {
      var bt = map.bossTrigger;
      if (BF.Rules.test(bt.when, state) &&
          inRect(px, py, { x: bt.x - 24, y: bt.y - 24, w: bt.w + 48, h: bt.h + 48 })) return false;
    }
    return true;
  }

  function startRandomBattle(map) {
    var list = map.encounters;
    if (!list || !list.length) return;
    var roll = Math.random(), acc = 0, pickId = list[0][0];
    for (var i = 0; i < list.length; i++) {
      acc += list[i][1];
      if (roll <= acc) { pickId = list[i][0]; break; }
    }
    startBattle(pickId, { random: true });
  }

  function checkBossTriggers() {
    var map = BF.maps[state.map];
    var bt = map.bossTrigger;
    if (!bt) return false;
    if (!BF.Rules.test(bt.when, state)) return false;
    if (!inRect(state.px, state.py, bt)) return false;
    startBattle(bt.type, { boss: true });
    return true;
  }

  function changeMap(to, spawn) {
    if (transitioning) return;
    transitioning = true;
    exitCooldown = 0.5;
    hideInteractPrompt();
    screenFade.classList.add('active');
    var token = ++transitionToken;
    BF.Audio.sfx('door');
    setTimeout(function () {
      if (!state || token !== transitionToken) return;
      state.map = to;
      state.px = spawn.tx * T;
      state.py = spawn.ty * T;
      state.dir = spawn.dir || 0;
      BF.Scenes.getMapCanvas(to);
      encounterMeter = 0;
      distanceSinceBattle = 0;
      encounterGrace = 1.1;
      locationCache = '';
      updateHUD();
      BF.Audio.playTrack(BF.maps[to].music);
      autosave();
      screenFade.classList.remove('active');
      showToast('Memasuki ' + BF.maps[to].name + '.', 'good');
      setTimeout(function () {
        if (token !== transitionToken) return;
        transitioning = false;
      }, 260);
    }, 230);
  }

  function updateWorld(dt) {
    if (!state || mode !== 'world') return;
    var map = BF.maps[state.map];
    state.playTime += dt;
    if (exitCooldown > 0) exitCooldown -= dt;
    if (encounterGrace > 0) encounterGrace -= dt;

    var moved = 0;
    if (!transitioning) {
      var dx = 0, dy = 0;
      if (keys['KeyW'] || keys['ArrowUp'] || touchDirs.has('up')) dy -= 1;
      if (keys['KeyS'] || keys['ArrowDown'] || touchDirs.has('down')) dy += 1;
      if (keys['KeyA'] || keys['ArrowLeft'] || touchDirs.has('left')) dx -= 1;
      if (keys['KeyD'] || keys['ArrowRight'] || touchDirs.has('right')) dx += 1;
      if (dx !== 0 || dy !== 0) {
        var len = Math.hypot(dx, dy);
        dx /= len; dy /= len;
        // arah hadap: sumbu dominan
        if (Math.abs(dx) > Math.abs(dy)) state.dir = dx < 0 ? 2 : 3;
        else state.dir = dy < 0 ? 1 : 0;
        var ox = state.px, oy = state.py;
        var nx = state.px + dx * SPEED * dt;
        if (canStand(nx, state.py)) state.px = nx;
        var ny = state.py + dy * SPEED * dt;
        if (canStand(state.px, ny)) state.py = ny;
        moved = Math.hypot(state.px - ox, state.py - oy);
        state.stats.steps += moved;
        walkTime += dt;
        playerWalking = moved > 0.01;
      } else {
        playerWalking = false;
      }
    } else {
      playerWalking = false;
    }

    // pemicu pertarungan & pintu keluar
    if (!transitioning) {
      if (exitCooldown <= 0) {
        for (var i = 0; i < map.exits.length; i++) {
          var ex = map.exits[i];
          if (state.px >= ex.x && state.px <= ex.x + ex.w && state.py >= ex.y && state.py <= ex.y + ex.h) {
            changeMap(ex.to, ex.spawn);
            return;
          }
        }
      }
      if (checkBossTriggers()) return;
    }

    // pertemuan acak
    var enc = Config.ENCOUNTER;
    if (moved > 0 && map.encounters && BF.Quests.getStage(state, 'main') >= 1 && !transitioning && encounterGrace <= 0) {
      encounterMeter += moved;
      while (encounterMeter >= enc.step) {
        encounterMeter -= enc.step;
        distanceSinceBattle += enc.step;
        if (distanceSinceBattle >= enc.minDistance && Math.random() < map.encounterRate * enc.chanceMultiplier && canEncounterHere(map)) {
          startRandomBattle(map);
          return;
        }
      }
    }

    // prompt & target interaksi
    var target = getNearestInteraction();
    if (target) {
      if (target !== nearestTarget || promptEl.classList.contains('hidden')) {
        promptEl.classList.remove('hidden');
      }
      if (target.kind !== (nearestTarget && nearestTarget.kind) || target.id !== (nearestTarget && nearestTarget.id)) {
        promptText.textContent = target.label;
      }
      nearestTarget = target;
    } else {
      nearestTarget = null;
      if (!promptEl.classList.contains('hidden')) promptEl.classList.add('hidden');
    }
    updateHudLocation();
  }

  function buildWorldInfo() {
    var guidance = BF.Story.getGuidance(state);
    return {
      flags: state.flags,
      hasFlower: !!state.flags.moonflowerPicked,
      guide: guidance.guide,
      npcMarks: guidance.marks,
      walking: playerWalking,
      animTime: walkTime,
      lamp: BF.Inventory.hasKey(state, 'lamp')
    };
  }

  /* =========================================================
     INPUT
     ========================================================= */
  function onKeyDown(e) {
    var code = e.code;
    BF.Audio.unlock();

    if (mode === 'world') {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab', 'KeyE', 'KeyB', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Enter', 'Escape'].indexOf(code) !== -1) e.preventDefault();
      if (code === 'Tab' || code === 'KeyB') {
        if (e.repeat) return;
        openMenu(code === 'Tab' ? 'quest' : 'bag');
        return;
      }
      if (code === 'Escape') {
        if (e.repeat) return;
        openMenu('bag');
        return;
      }
      if (code === 'KeyE' || code === 'Space' || code === 'Enter') {
        if (e.repeat) return;
        interact();
        return;
      }
      keys[code] = true;
      return;
    }
    if (mode === 'dialogue') {
      if (code === 'Space' || code === 'Enter' || code === 'KeyE') {
        e.preventDefault();
        if (!e.repeat) advanceDialogue();
      }
      return;
    }
    if (mode === 'intro') {
      if (code === 'Space' || code === 'Enter') {
        if (e.target && (e.target.tagName === 'BUTTON')) return;
        e.preventDefault();
        if (!e.repeat) advanceIntro();
      } else if (code === 'Escape') {
        e.preventDefault();
        if (!e.repeat) { finishIntro(); }
      }
      return;
    }
    if (mode === 'battle') {
      var b = battleObj;
      if (!b) return;
      if (b.resultShown) {
        if (code === 'Enter' || code === 'Space') {
          e.preventDefault();
          if (!e.repeat) onResultContinue();
        }
        return;
      }
      if (code === 'Space' || code === 'Enter') { e.preventDefault(); return; }
      if (battleKeyActions[code]) {
        e.preventDefault();
        if (!e.repeat) battleAction(battleKeyActions[code]);
      }
      return;
    }
    if (mode === 'confirm') {
      if (code === 'Escape') { e.preventDefault(); if (!e.repeat) closeConfirm(false); }
      return;
    }
    if (mode === 'menu' || mode === 'shop' || mode === 'help') {
      if (code === 'Escape') {
        e.preventDefault();
        if (e.repeat) return;
        if (mode === 'menu') closeMenu();
        else if (mode === 'shop') closeShop();
        else if (mode === 'help') closeHelp();
      }
      return;
    }
    // title & ending: biarkan tombol bekerja secara alami
  }

  function onKeyUp(e) {
    delete keys[e.code];
  }

  function bindInput() {
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', function () {
      keys = Object.create(null);
      touchDirs.clear();
      document.querySelectorAll('.dpad-btn.pressed').forEach(function (b) { b.classList.remove('pressed'); });
    });

    // D-pad sentuh
    document.querySelectorAll('.dpad-btn').forEach(function (btn) {
      var dir = btn.dataset.dir;
      function press(ev) {
        ev.preventDefault();
        BF.Audio.unlock();
        if (mode !== 'world') return;
        touchDirs.add(dir);
        btn.classList.add('pressed');
        try { btn.setPointerCapture(ev.pointerId); } catch (err) { /* abaikan */ }
      }
      function release(ev) {
        touchDirs.delete(dir);
        btn.classList.remove('pressed');
      }
      btn.addEventListener('pointerdown', press);
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('pointerleave', release);
      btn.addEventListener('lostpointercapture', release);
      btn.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });
    });

    var touchInteract = $('touch-interact');
    if (touchInteract) {
      touchInteract.addEventListener('pointerdown', function (ev) {
        ev.preventDefault();
        BF.Audio.unlock();
        if (mode === 'world') interact();
      });
      touchInteract.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });
    }
    var touchBag = $('touch-bag');
    if (touchBag) touchBag.addEventListener('click', function () { BF.Audio.unlock(); openMenu('bag'); });
  }

  /* =========================================================
     LOOP UTAMA
     ========================================================= */
  function frame(now) {
    requestAnimationFrame(frame);
    var dt = Math.min(0.05, Math.max(0, (now - lastFrame) / 1000));
    lastFrame = now;

    if (!titleScreen.classList.contains('hidden')) {
      BF.Art.drawTitle(titleCanvas, now / 1000);
    }
    if (state) {
      if (mode === 'world') updateWorld(dt);
      if (mode === 'dialogue') updateDialogueTyping(dt);
      if (!worldScreen.classList.contains('hidden') && (mode === 'world' || mode === 'dialogue')) {
        BF.Scenes.drawWorld(worldCtx, state, now / 1000, buildWorldInfo());
      }
    }
    if (battleObj) {
      updateBattleFx(dt);
      if (!battleOverlay.classList.contains('hidden') && !battleObj.resultShown) {
        BF.Scenes.drawBattle(battleCtx, battleObj, now / 1000);
      }
    }
  }

  /* =========================================================
     PENGIKATAN TOMBOL
     ========================================================= */
  function bindUI() {
    $('btn-new').addEventListener('click', function () {
      BF.Audio.unlock();
      BF.Audio.sfx('click');
      if (readSave()) {
        openConfirm('Mulai petualangan baru?', 'Simpanan perjalanan sebelumnya akan tertimpa saat perjalanan baru disimpan.', 'Mulai Baru', beginNewGame);
      } else {
        beginNewGame();
      }
    });
    $('btn-continue').addEventListener('click', function () { BF.Audio.unlock(); loadGameFromSave(); });
    $('btn-help-title').addEventListener('click', function () { openHelp(true); });

    $('intro-next').addEventListener('click', function () { advanceIntro(); });
    $('intro-skip').addEventListener('click', function () {
      BF.Audio.unlock();
      BF.Audio.sfx('click');
      finishIntro();
    });

    dialogBox.addEventListener('click', function () { advanceDialogue(); });

    $('btn-bag').addEventListener('click', function () { openMenu('bag'); });
    $('btn-menu').addEventListener('click', function () { openMenu('quest'); });
    btnSound.addEventListener('click', function () {
      var muted = BF.Audio.toggleMuted();
      updateSoundIcon();
      showToast(muted ? 'Suara dimatikan.' : 'Suara dinyalakan.', muted ? 'warn' : 'good');
    });

    menuTabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        if (mode !== 'menu') return;
        activeTab = tab.dataset.tab;
        BF.Audio.sfx('click');
        renderMenu();
      });
    });

    document.addEventListener('click', function (e) {
      var closer = e.target.closest ? e.target.closest('[data-close]') : null;
      if (closer) {
        var id = closer.dataset.close;
        if (id === 'menu-overlay') closeMenu();
        else if (id === 'shop-overlay') closeShop();
        else if (id === 'help-overlay') closeHelp();
        return;
      }
      var buyBtn = e.target.closest ? e.target.closest('[data-buy]') : null;
      if (buyBtn) {
        buyItem(buyBtn.dataset.buy);
      }
    });

    battleCommand.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('[data-action]') : null;
      if (!btn || btn.disabled) return;
      battleAction(btn.dataset.action);
    });
    resultContinue.addEventListener('click', function () { onResultContinue(); });

    confirmOk.addEventListener('click', function () { closeConfirm(true); });
    confirmCancel.addEventListener('click', function () { closeConfirm(false); });
    confirmOverlay.addEventListener('click', function (e) { if (e.target === confirmOverlay) closeConfirm(false); });

    $('ending-explore').addEventListener('click', function () {
      if (!state) return;
      endingOverlay.classList.add('hidden');
      mode = 'world';
      clearKeys();
      encounterMeter = 0; distanceSinceBattle = 0; encounterGrace = 1.0;
      BF.Audio.playTrack(BF.maps[state.map].music);
      updateHUD();
      BF.Audio.sfx('confirm');
      showToast('Kau bebas menjelajahi Lembah Fajar. Terima kasih sudah bermain!', 'good');
    });
    $('ending-title').addEventListener('click', function () {
      returnToTitle();
    });

    // buka kunci audio pada interaksi pertama
    window.addEventListener('pointerdown', function () { BF.Audio.unlock(); }, { passive: true });
    window.addEventListener('touchstart', function () { BF.Audio.unlock(); }, { passive: true });

    // tutup modal bila mengeklik latar gelap
    [menuOverlay, shopOverlay, helpOverlay].forEach(function (ov) {
      ov.addEventListener('click', function (e) {
        if (e.target !== ov) return;
        if (ov === menuOverlay) closeMenu();
        else if (ov === shopOverlay) closeShop();
        else if (ov === helpOverlay) closeHelp();
      });
    });

    // simpan saat halaman ditutup
    window.addEventListener('pagehide', function () {
      if (state && mode !== 'intro' && mode !== 'title') {
        BF.State.write(state);
      }
    });
  }

  /* =========================================================
     INISIALISASI
     ========================================================= */
  function init() {
    BF.World.prepare();
    if (BF.Scenes && BF.Scenes.clearCache) BF.Scenes.clearCache();
    if (BF.Render && BF.Render.init) BF.Render.init();
    try { BF.Audio.muted = localStorage.getItem(BF.MUTE_KEY) === '1'; } catch (e) { BF.Audio.muted = false; }
    updateSoundIcon();
    BF.Audio.playTrack('title');
    refreshTitle();
    renderBattleCommands();
    buildBattleKeyMap();
    if (BF.Validation) BF.Validation.run();
    bindInput();
    bindUI();
    // gambar HUD sekali agar siap
    drawHudPortrait();
    // kait diagnostik untuk pengujian otomatis (tidak dipakai gameplay)
    BF.__dev = {
      state: function () { return state; },
      mode: function () { return mode; },
      target: function () { return nearestTarget; },
      battle: function () { return battleObj; },
      refreshHud: function () { updateHUD(); }
    };
    requestAnimationFrame(frame);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
