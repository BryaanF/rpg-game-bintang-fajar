/* =========================================================
   BINTANG FAJAR — logika permainan
   ========================================================= */
(function () {
  'use strict';

  var BF = window.BF;
  if (!BF) return;
  var T = BF.TILE;
  var F = BF.FORMULA;

  function $(id) { return document.getElementById(id); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function isFiniteNum(v) { return typeof v === 'number' && isFinite(v); }
  function D(who, text) { return { who: who, text: text }; }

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
  var ramuanCount = $('ramuan-count'), sinarCost = $('sinar-cost'), doaCost = $('doa-cost');
  var btnSound = $('btn-sound'), soundIconUse = $('sound-icon-use');

  // Menu / shop / ending
  var menuBody = $('menu-body'), menuTabs = document.querySelectorAll('.menu-tab');
  var shopList = $('shop-list'), shopGold = $('shop-gold');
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

  var SPEED = 106;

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
     PERSIAPAN PETA
     ========================================================= */
  function prepareMaps() {
    BF.maps = BF.buildMaps();
    Object.keys(BF.maps).forEach(function (id) {
      var m = BF.maps[id];
      m._solidExtra = new Set(m.extraSolid || []);
    });
    if (BF.Scenes && BF.Scenes.clearCache) BF.Scenes.clearCache();
  }

  function findObject(mapId, type) {
    var m = BF.maps[mapId];
    if (!m) return null;
    for (var i = 0; i < (m.objects || []).length; i++) {
      if (m.objects[i].type === type) return m.objects[i];
    }
    return null;
  }

  /* =========================================================
     STATE: NORMALISASI, SIMPAN, MUAT
     ========================================================= */
  function normalizeState(raw) {
    var base = BF.INITIAL_STATE();
    var s = raw && typeof raw === 'object' ? raw : base;
    var p = s.player && typeof s.player === 'object' ? s.player : {};
    ['lvl', 'xp', 'hp', 'maxHp', 'mp', 'maxMp', 'atk', 'def', 'gold'].forEach(function (k) {
      if (!isFiniteNum(p[k])) p[k] = base.player[k];
    });
    p.lvl = clamp(Math.floor(p.lvl), 1, 10);
    p.maxHp = Math.max(1, Math.floor(p.maxHp));
    p.maxMp = Math.max(0, Math.floor(p.maxMp));
    p.hp = clamp(Math.floor(p.hp), 0, p.maxHp);
    p.mp = clamp(Math.floor(p.mp), 0, p.maxMp);
    p.atk = Math.max(1, Math.floor(p.atk));
    p.def = Math.max(0, Math.floor(p.def));
    p.gold = Math.max(0, Math.floor(p.gold));
    p.xp = Math.max(0, Math.floor(p.xp));
    s.player = p;

    var inv = {};
    if (s.inventory && typeof s.inventory === 'object') {
      Object.keys(s.inventory).forEach(function (id) {
        var v = s.inventory[id];
        if (BF.ITEMS[id] && isFiniteNum(v) && v > 0) inv[id] = Math.min(99, Math.floor(v));
      });
    } else {
      Object.keys(base.inventory).forEach(function (id) { inv[id] = base.inventory[id]; });
    }
    s.inventory = inv;

    var eq = s.equipment && typeof s.equipment === 'object' ? s.equipment : {};
    var weapon = (typeof eq.weapon === 'string' && BF.ITEMS[eq.weapon] && BF.ITEMS[eq.weapon].slot === 'weapon') ? eq.weapon : null;
    var armor = (typeof eq.armor === 'string' && BF.ITEMS[eq.armor] && BF.ITEMS[eq.armor].slot === 'armor') ? eq.armor : null;
    s.equipment = { weapon: weapon, armor: armor };

    s.keyItems = Array.isArray(s.keyItems) ? s.keyItems.filter(function (k, i, arr) { return BF.KEY_ITEMS[k] && arr.indexOf(k) === i; }) : [];
    var flags = s.flags && typeof s.flags === 'object' ? s.flags : {};
    s.flags = {
      moonflowerPicked: !!flags.moonflowerPicked || s.keyItems.indexOf('moonflower') !== -1,
      brazier1: !!flags.brazier1,
      brazier2: !!flags.brazier2
    };
    var def = s.defeated && typeof s.defeated === 'object' ? s.defeated : {};
    s.defeated = { serigala: !!def.serigala, raja: !!def.raja };
    var st = s.stats && typeof s.stats === 'object' ? s.stats : {};
    s.stats = {
      battles: Math.max(0, Math.floor(isFiniteNum(st.battles) ? st.battles : 0)),
      wins: Math.max(0, Math.floor(isFiniteNum(st.wins) ? st.wins : 0)),
      coinsEarned: Math.max(0, Math.floor(isFiniteNum(st.coinsEarned) ? st.coinsEarned : 0)),
      steps: Math.max(0, isFiniteNum(st.steps) ? st.steps : 0)
    };
    s.mainQuest = clamp(Math.floor(isFiniteNum(s.mainQuest) ? s.mainQuest : 0), 0, 4);
    s.sideQuest = clamp(Math.floor(isFiniteNum(s.sideQuest) ? s.sideQuest : 0), 0, 3);
    s.litPillars = clamp(Math.floor(isFiniteNum(s.litPillars) ? s.litPillars : 0), 0, 2);
    s.completed = !!s.completed;
    s.version = 1;

    // konsistensi status cerita
    if (s.defeated.serigala && s.mainQuest < 2) s.mainQuest = 2;
    if (s.defeated.raja) { s.completed = true; s.mainQuest = 4; }
    if (s.mainQuest >= 4) s.completed = true;
    if (s.litPillars >= 2) { s.flags.brazier1 = true; s.flags.brazier2 = true; }
    if (s.sideQuest >= 3 && s.keyItems.indexOf('moonflower') !== -1) {
      s.keyItems = s.keyItems.filter(function (k) { return k !== 'moonflower'; });
    }

    if (!BF.maps[s.map]) s.map = 'village';
    s.px = isFiniteNum(s.px) ? clamp(s.px, 20, BF.maps[s.map].w * T - 20) : base.px;
    s.py = isFiniteNum(s.py) ? clamp(s.py, 20, BF.maps[s.map].h * T - 20) : base.py;
    s.dir = [0, 1, 2, 3].indexOf(s.dir) !== -1 ? s.dir : 0;
    s.playTime = isFiniteNum(s.playTime) && s.playTime >= 0 ? s.playTime : 0;
    s.savedAt = isFiniteNum(s.savedAt) ? s.savedAt : null;
    return s;
  }

  function readSave() {
    try {
      var raw = localStorage.getItem(BF.SAVE_KEY);
      if (!raw) return null;
      var s = JSON.parse(raw);
      if (!s || !s.player || !s.map || !BF.maps[s.map]) return null;
      return normalizeState(s);
    } catch (e) { return null; }
  }

  function getBonuses() {
    var b = { atk: 0, def: 0 };
    if (!state) return b;
    ['weapon', 'armor'].forEach(function (slot) {
      var id = state.equipment[slot];
      if (id && BF.ITEMS[id]) {
        b.atk += BF.ITEMS[id].atk || 0;
        b.def += BF.ITEMS[id].def || 0;
      }
    });
    return b;
  }

  function saveGame(silent) {
    if (!state) return false;
    state.savedAt = Date.now();
    try {
      localStorage.setItem(BF.SAVE_KEY, JSON.stringify(state));
      refreshTitle();
      if (!silent) showToast('Perjalanan tersimpan.', 'good');
      return true;
    } catch (e) {
      showToast('Gagal menyimpan di peramban ini.', 'warn');
      return false;
    }
  }
  function autosave() { saveGame(true); }

  function refreshTitle() {
    var s = readSave();
    var btn = $('btn-continue'), meta = $('continue-meta');
    if (btn) btn.classList.toggle('hidden', !s);
    if (s && meta) meta.textContent = 'Lv. ' + s.player.lvl + ' • ' + (BF.maps[s.map] ? BF.maps[s.map].name : 'Lembah Fajar') + ' • ' + fmtTime(s.playTime);
  }

  function hasKey(id) { return !!state && state.keyItems.indexOf(id) !== -1; }
  function giveKey(id) {
    if (!state || !BF.KEY_ITEMS[id]) return;
    if (!hasKey(id)) state.keyItems.push(id);
  }
  function removeKey(id) {
    if (!state) return;
    state.keyItems = state.keyItems.filter(function (k) { return k !== id; });
  }
  function addItem(id, n) {
    if (!state || !BF.ITEMS[id]) return;
    state.inventory[id] = Math.min(99, (state.inventory[id] || 0) + (n || 1));
  }
  function findObj(mapId, prop, value) {
    var m = BF.maps[mapId];
    if (!m) return null;
    for (var i = 0; i < m.objects.length; i++) {
      if (m.objects[i][prop] === value) return m.objects[i];
    }
    return null;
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

  function updateHUD() {
    if (!state) return;
    var p = state.player;
    $('hud-lv').textContent = 'Lv. ' + p.lvl;
    $('hud-hp-fill').style.width = clamp(p.hp / p.maxHp * 100, 0, 100) + '%';
    $('hud-hp-text').textContent = p.hp + ' / ' + p.maxHp;
    $('hud-mp-fill').style.width = clamp(p.maxMp ? p.mp / p.maxMp * 100 : 0, 0, 100) + '%';
    $('hud-mp-text').textContent = p.mp + ' / ' + p.maxMp;
    $('hud-gold').textContent = p.gold;
    var q = BF.MAIN_QUEST[state.mainQuest] || BF.MAIN_QUEST[0];
    $('hud-quest-text').textContent = q.short;
    $('hud-quest-step').textContent = Math.min(state.mainQuest + 1, 4) + ' / 4';
    var loc = currentLocationName();
    if (loc !== locationCache) {
      locationCache = loc;
      $('hud-location-text').textContent = loc;
    }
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
    state = normalizeState(BF.INITIAL_STATE());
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
    dialogue = null; battleObj = null;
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
    dialogue = null; battleObj = null;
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
    var sp = BF.DIALOGUE_HELPERS.speaker(line.who);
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
    if (state) updateHUD();
  }

  /* =========================================================
     INTERAKSI DUNIA
     ========================================================= */
  function getNearestInteraction() {
    if (!state || mode !== 'world' || transitioning) return null;
    var map = BF.maps[state.map];
    var best = null, bestD = 1e9;
    var npcs = BF.NPCS;
    Object.keys(npcs).forEach(function (id) {
      var n = npcs[id];
      if (n.map !== state.map) return;
      var d = Math.hypot(n.x - state.px, n.y - state.py);
      if (d < 48 && d < bestD) {
        bestD = d;
        best = { kind: 'npc', id: id, label: 'Bicara dengan ' + n.name };
      }
    });
    (map.objects || []).forEach(function (o) {
      var wx = o.x * T, wy = o.y * T;
      var label = null;
      if (o.type === 'sign') label = 'Baca papan nama';
      else if (o.type === 'spring') label = 'Beristirahat di Mata Air Kunang';
      else if (o.type === 'moonflower') {
        if (!state.flags.moonflowerPicked) label = 'Ambil Bunga Kunang';
      } else if (o.type === 'brazier' && o.id) {
        label = state.flags[o.id] ? 'Periksa Percikan Fajar' : 'Nyalakan Percikan Fajar';
      } else if (o.type === 'throne') label = 'Periksa singgasana';
      if (!label) return;
      var thresh = o.type === 'spring' ? 70 : 54;
      var d = Math.hypot(wx - state.px, wy - state.py);
      if (d < thresh && d < bestD) {
        bestD = d;
        best = { kind: 'object', obj: o, id: o.id || o.type, label: label };
      }
    });
    return best;
  }

  function interact() {
    if (!state || mode !== 'world' || transitioning) return;
    var target = nearestTarget || getNearestInteraction();
    if (!target) return;
    if (target.kind === 'npc') { talkTo(target.id); return; }
    useObject(target.obj);
  }

  function useObject(o) {
    if (!o) return;
    if (o.type === 'sign') {
      if (o.id === 'villageSign') {
        startDialogue([
          D('narrator', 'Papan nama itu bertuliskan: “DESA LEMBAH FAJAR — Selamat datang, para penjelajah. Semoga lenteramu tetap menyala.”')
        ]);
      } else {
        startDialogue([
          D('narrator', 'Papan tua yang lapuk bertuliskan: “HUTAN KUNANG — Ikuti cahaya kunang. Jangan menyimpang dari jalan setelah senja.”')
        ]);
      }
      BF.Audio.sfx('talk');
    } else if (o.type === 'moonflower') {
      pickMoonflower();
    } else if (o.type === 'spring') {
      restAtSpring();
    } else if (o.type === 'brazier') {
      touchBrazier(o);
    } else if (o.type === 'throne') {
      if (state.defeated.raja) {
        startDialogue([D('narrator', 'Singgasana itu kini sunyi. Kabut yang dulu berpusar di sekelilingnya telah lenyap, digantikan udara pagi yang segar.')]);
      } else {
        startDialogue([D('narrator', 'Sebuah singgasana batu berdiri di ujung ruangan. Sisa-sisa kabut tipis masih menempel di sandarannya.')]);
      }
    }
  }

  function pickMoonflower() {
    if (state.flags.moonflowerPicked) return;
    var lines;
    if (state.sideQuest === 1) {
      lines = [
        D('narrator', 'Nara memetik Bunga Kunang yang bersinar lembut. Kelopaknya terasa hangat di ujung jari.'),
        D('nara', 'Ini pasti yang dicari Laras. Semoga bunga ini menghangatkan hati ayahnya.')
      ];
    } else {
      lines = [
        D('narrator', 'Nara memetik Bunga Kunang yang bersinar lembut. Kelopaknya terasa hangat di ujung jari.'),
        D('nara', 'Bunga seindah ini... Mungkin Laras di desa tahu apa kegunaannya.')
      ];
    }
    startDialogue(lines, function () {
      state.flags.moonflowerPicked = true;
      giveKey('moonflower');
      if (state.sideQuest < 2) state.sideQuest = 2;
      BF.Audio.sfx('item');
      showToast('Bunga Kunang didapatkan! Kembalikan kepada Laras di desa.', 'good');
      updateHUD();
      autosave();
    });
  }

  function restAtSpring() {
    if (transitioning) return;
    transitioning = true;
    hideInteractPrompt();
    screenFade.classList.add('active');
    var token = ++transitionToken;
    setTimeout(function () {
      if (!state || token !== transitionToken) return;
      var p = state.player;
      p.hp = p.maxHp;
      p.mp = p.maxMp;
      updateHUD();
      autosave();
      BF.Audio.sfx('heal');
      showToast('Tenaga Nara pulih sepenuhnya di Mata Air Kunang.', 'good');
      screenFade.classList.remove('active');
      setTimeout(function () {
        if (token !== transitionToken) return;
        transitioning = false;
      }, 240);
    }, 260);
  }

  function touchBrazier(o) {
    if (state.flags[o.id]) {
      startDialogue([D('narrator', 'Percikan Fajar menyala hangat. Kabut di sekitarnya tidak berani mendekat.')]);
      return;
    }
    var isFirst = o.id === 'brazier1';
    var lines = [
      D('narrator', (isFirst ? 'Percikan Fajar di sisi kiri' : 'Percikan Fajar di sisi kanan') + ' masih redup. Nara meletakkan tangannya di atas brazier, dan lentera di tasnya bergetar.'),
      D('nara', 'Menyala, ya... untuk Lembah Fajar!')
    ];
    startDialogue(lines, function () {
      if (!state.flags[o.id]) {
        state.flags[o.id] = true;
        state.litPillars = clamp(state.litPillars + 1, 0, 2);
      }
      BF.Audio.sfx('magic');
      updateHUD();
      if (state.litPillars >= 2) {
        showToast('Kedua Percikan Fajar menyala! Gerbang kabut di utara tersibak.', 'good');
        autosave();
        startDialogue([
          D('narrator', 'Dua Percikan Fajar menyala terang. Kabut di gerbang utara kuil tersibak perlahan, membuka jalan menuju ruang terdalam.'),
          D('nara', 'Raja Bayang... Aku datang untuk mengembalikan cahaya Lembah Fajar.')
        ]);
      } else {
        showToast('Percikan Fajar menyala! Satu lagi tersisa.', 'good');
        autosave();
      }
    });
  }

  /* =========================================================
     PERCAKAPAN NPC
     ========================================================= */
  function talkTo(id) {
    if (id === 'ratna') { openShop(); return; }
    if (id === 'arsa') { talkArsa(); return; }
    if (id === 'laras') { talkLaras(); return; }
    if (id === 'damar') { talkDamar(); return; }
    if (id === 'wira') { talkWira(); return; }
    if (id === 'jaya') { talkJaya(); return; }
  }

  function talkArsa() {
    if (state.mainQuest === 0) {
      startDialogue([
        D('arsa', 'Nara! Syukurlah kau datang. Lihat ke utara — Bintang Fajar meredup, dan kabut kelabu mulai turun ke lembah.'),
        D('arsa', 'Sumbernya di Kuil Embun. Kabut itu tumbuh dari luka lama di hati gunung, dan kini menjelma menjadi Raja Bayang.'),
        D('nara', 'Aku sudah membawa lentera ibuku. Apa yang bisa kulakukan?'),
        D('arsa', 'Ambillah Lentera Kunang ini. Cahayanya akan menuntunmu. Pergilah ke Hutan Kunang di sebelah timur desa.'),
        D('arsa', 'Serigala Bayang menjaga jembatan menuju kuil. Kalahkan dia, lalu nyalakan dua Percikan Fajar di ruang utama kuil.'),
        D('arsa', 'Setelah keduanya menyala, gerbang ruang terdalam akan terbuka. Di sanalah Raja Bayang menunggu. Ingat, cahaya kecilmu cukup untuk memulai.'),
        D('nara', 'Aku akan berusaha, Penatua. Lembah Fajar harus bersinar lagi.')
      ], function () {
        state.mainQuest = 1;
        giveKey('lamp');
        addItem('potion', 1);
        addItem('tea', 1);
        BF.Audio.sfx('item');
        showToast('Tugas utama diperbarui: Telusuri Hutan Kunang di sebelah timur desa.', 'good');
        updateHUD();
        autosave();
      });
      return;
    }
    if (state.mainQuest === 1) {
      startDialogue([
        D('arsa', 'Hutan Kunang berada di ujung timur desa. Serigala Bayang berkeliaran di lapangan dekat jembatan tua.'),
        D('arsa', 'Latih dulu keberanianmu melawan penghuni hutan. Kalau tenagamu menipis, beristirahatlah di Mata Air Kunang di selatan hutan.'),
        D('arsa', 'Dan ingat, Nara: bertahan bukan berarti menyerah. Kadang justru di situlah kekuatanmu kembali.')
      ]);
      return;
    }
    if (state.mainQuest === 2 && state.litPillars < 2) {
      startDialogue([
        D('arsa', 'Kau sudah melewati jembatan? Bagus sekali. Dua Percikan Fajar ada di ruang utama Kuil Embun, di kiri dan kanan.'),
        D('arsa', 'Sentuh setiap brazier untuk menyalakannya. Setelah keduanya menyala, kabut di gerbang utara akan tersibak.'),
        D('arsa', 'Kalau kau merasa belum cukup kuat, jangan sungkan melatih diri di hutan. Aku menunggu kabar baikmu.')
      ]);
      return;
    }
    if (state.mainQuest === 2) {
      startDialogue([
        D('arsa', 'Aku bisa merasakan cahaya Percikan Fajar sampai ke desa. Bagus, Nara!'),
        D('arsa', 'Gerbang ruang terdalam sudah terbuka. Raja Bayang tidak akan menyerah begitu saja — jaga tenagamu dan jangan lupa bertahan.'),
        D('arsa', 'Percayalah pada lentera itu. Percayalah pada dirimu.')
      ]);
      return;
    }
    startDialogue([
      D('arsa', 'Lihatlah langit malam, Nara. Bintang Fajar kembali bersinar terang!'),
      D('arsa', 'Seluruh Lembah Fajar berutang budi padamu. Beristirahatlah — dan kalau kau ingin berpetualang lagi, hutan dan kuil masih menyimpan banyak rahasia.'),
      D('nara', 'Terima kasih, Penatua. Aku hanya melakukan apa yang bisa kulakukan.')
    ]);
  }

  function talkLaras() {
    if (state.sideQuest === 2) {
      startDialogue([
        D('laras', 'Nara! Itu... Bunga Kunang?! Kau benar-benar menemukannya!'),
        D('nara', 'Aku menemukannya di barat daya Hutan Kunang, dekat tunggul tua. Bersinar seperti bintang kecil.'),
        D('laras', 'Terima kasih! Aku akan menaruhnya di jendela supaya Ayah bisa melihatnya saat pulang nanti.'),
        D('laras', 'Ini untukmu — tabunganku. Pakai untuk membeli perlengkapan di toko Ratna, ya!')
      ], function () {
        removeKey('moonflower');
        state.sideQuest = 3;
        state.player.gold += 40;
        addItem('potion', 1);
        BF.Audio.sfx('coin');
        showToast('Tugas sampingan selesai! Hadiah: 40 koin & 1 Ramuan Fajar.', 'good');
        updateHUD();
        autosave();
      });
      return;
    }
    if (state.sideQuest === 3) {
      startDialogue([
        D('laras', 'Bunga itu bersinar sampai ke ujung jalan! Penatua bilang itu pertanda baik. Makasih ya, Nara!')
      ]);
      return;
    }
    if (state.sideQuest === 0) {
      startDialogue([
        D('laras', 'Nara! Kau mau ke Hutan Kunang, kan? Aku dengar di bagian barat daya hutan ada bunga yang bersinar di malam hari — namanya Bunga Kunang.'),
        D('laras', 'Kalau kau melihatnya, boleh tidak kau ambilkan satu untukku? Ayah sedang sakit, dan katanya cahaya bunga itu bisa menghangatkan hati.'),
        D('nara', 'Tentu. Kalau aku menemukannya, akan kubawa pulang untukmu.')
      ], function () {
        if (state.sideQuest === 0) state.sideQuest = 1;
        showToast('Tugas sampingan baru: cari Bunga Kunang di barat daya Hutan Kunang.', 'good');
        updateHUD();
        autosave();
      });
      return;
    }
    startDialogue([
      D('laras', 'Bunga Kunang katanya tumbuh di dekat tunggul tua, di bagian barat daya hutan. Hati-hati, ya, banyak kabut di sana!'),
      D('laras', 'Oh iya, Penatua Arsa sedang mencarimu di alun-alun.')
    ]);
  }

  function talkDamar() {
    if (state.mainQuest === 0) {
      startDialogue([
        D('damar', 'Hutan Kunang itu bukan tempat main-main, Nak. Kabut di dalamnya bisa membuat siapa pun tersesat.'),
        D('damar', 'Kalau kau belum bicara dengan Penatua Arsa, sebaiknya ke sana dulu. Dia menunggumu di alun-alun.')
      ]);
    } else if (state.mainQuest === 1) {
      startDialogue([
        D('damar', 'Aku mendengar auman dari arah jembatan tua tadi malam. Itu pasti Serigala Bayang.'),
        D('damar', 'Jangan biarkan dia menyerang terus. Kalau nyalimu belum cukup, kembali dan berlatihlah dulu.')
      ]);
    } else if (state.mainQuest >= 4) {
      startDialogue([
        D('damar', 'Gapura ini kembali ramai oleh kabar baik. Terima kasih, Nara. Kau membuat penjagaan ini terasa sia-sia... dalam arti yang baik!'),
        D('damar', 'Hah! Maksudku, aku jadi tak perlu khawatir lagi.')
      ]);
    } else {
      startDialogue([
        D('damar', 'Raja Bayang... Aku berharap tak pernah melihatnya bangkit. Tapi kalau kau berani, aku percaya padamu.'),
        D('damar', 'Gapura ini akan selalu terbuka untukmu, Nara.')
      ]);
    }
  }

  function talkWira() {
    if (state.mainQuest >= 4) {
      startDialogue([
        D('wira', 'Wortel-wortelku tumbuh subur lagi! Ambil saja... eh, tapi aku belum sempat memetiknya. Lain kali, ya!')
      ]);
    } else if (state.mainQuest >= 2) {
      startDialogue([
        D('wira', 'Wah, kabut mulai berkurang di ujung timur! Kau yang melakukan itu, Nak Nara?'),
        D('wira', 'Kalau kau ke kuil nanti, titip salam untuk Bintang Fajar, ya. Dia sudah lama menjaga kita.')
      ]);
    } else {
      startDialogue([
        D('wira', 'Kabut malam membuat wortel-wortelku kedinginan. Untung ada lentera Ratna yang selalu menyala.'),
        D('wira', 'Kalau kau ke kuil nanti, titip salam untuk Bintang Fajar, ya.')
      ]);
    }
  }

  function talkJaya() {
    if (state.mainQuest === 0) {
      startDialogue([
        D('jaya', 'Kau masih sangat muda untuk masuk sejauh ini. Temui Penatua Arsa di desa dulu, ya. Dia pasti tahu apa yang harus dilakukan.')
      ]);
    } else if (state.mainQuest >= 4) {
      startDialogue([
        D('jaya', 'Kabut sudah pergi. Aku akhirnya bisa melihat bintang-bintang lagi dari sini. Terima kasih, penjaga lentera.')
      ]);
    } else if (state.mainQuest === 1) {
      startDialogue([
        D('jaya', 'Ssst... pelan-pelan. Nama saya Jaya. Saya pengelana yang memilih berhenti di hutan ini.'),
        D('jaya', 'Serigala Bayang menjaga jembatan di sebelah timur. Dia kuat, tapi bukan tak terkalahkan.'),
        D('jaya', 'Dengarkan ini: saat dia menerjang, pakai “Bertahan” untuk meredam serangan dan memulihkan MP. Lalu balas dengan “Sinar”.'),
        D('jaya', 'Kalau tenagamu menipis, beristirahatlah di Mata Air Kunang di selatan. Airnya menghapus lelah dan kabut yang menempel.')
      ]);
    } else {
      startDialogue([
        D('jaya', 'Jembatan di timur sekarang terbuka. Kuil Embun sudah menunggumu... tapi hati-hati, kabutnya lebih pekat dari yang di sini.'),
        D('jaya', 'Jangan lupa menyalakan kedua Percikan Fajar sebelum menantang Raja Bayang.')
      ]);
    }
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

  function renderBagTab() {
    var p = state.player;
    var bonus = getBonuses();
    var next = p.lvl >= 10 ? null : BF.xpToNext(p.lvl);
    var weapon = state.equipment.weapon ? BF.ITEMS[state.equipment.weapon] : null;
    var armor = state.equipment.armor ? BF.ITEMS[state.equipment.armor] : null;
    var itemIds = [];
    BF.CONSUMABLE_ORDER.concat(['stick', 'cloak']).forEach(function (id) {
      if ((state.inventory[id] || 0) > 0) itemIds.push(id);
    });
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
        var disabled = false;
        if (it.equipment) disabled = false;
        else if (it.heal && p.hp >= p.maxHp) disabled = true;
        else if (it.mp && p.mp >= p.maxMp) disabled = true;
        return '<div class="item-row">' +
          '<span class="item-icon">' + iconSvg(it.icon) + '</span>' +
          '<div class="item-info"><div class="item-name">' + it.name + '</div><div class="item-desc">' + it.desc + '</div></div>' +
          '<span class="item-count">×' + count + '</span>' +
          '<button class="btn-tiny" type="button" data-use-item="' + id + '"' + (disabled ? ' disabled' : '') + '>' + (it.equipment ? 'Pakai' : 'Gunakan') + '</button>' +
          '</div>';
      }).join('') + '</div>';
    }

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
          '<div class="equip-list">' +
            '<div class="equip-row">' + iconSvg('#i-stick') + '<div><small>Senjata</small><b>' + (weapon ? weapon.name + ' (ATK +' + weapon.atk + ')' : 'Tongkat Kayu Sederhana') + '</b></div></div>' +
            '<div class="equip-row">' + iconSvg('#i-armor') + '<div><small>Zirah</small><b>' + (armor ? armor.name + ' (DEF +' + armor.def + ')' : 'Jubah Penjaga Lama') + '</b></div></div>' +
          '</div>' +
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
    var it = BF.ITEMS[id];
    if (!it || !(state.inventory[id] > 0)) return;
    var p = state.player;
    if (it.equipment) {
      var slot = it.slot;
      var old = state.equipment[slot];
      state.equipment[slot] = id;
      state.inventory[id]--;
      if (state.inventory[id] <= 0) delete state.inventory[id];
      if (old) addItem(old, 1);
      BF.Audio.sfx('confirm');
      showToast(it.name + ' dipakai.', 'good');
    } else {
      if (it.heal && p.hp >= p.maxHp) { showToast('HP Nara sudah penuh.', 'warn'); BF.Audio.sfx('error'); return; }
      if (it.mp && p.mp >= p.maxMp) { showToast('MP Nara sudah penuh.', 'warn'); BF.Audio.sfx('error'); return; }
      state.inventory[id]--;
      if (state.inventory[id] <= 0) delete state.inventory[id];
      if (it.heal) p.hp = Math.min(p.maxHp, p.hp + it.heal);
      if (it.mp) p.mp = Math.min(p.maxMp, p.mp + it.mp);
      BF.Audio.sfx(it.heal ? 'heal' : 'item');
      showToast(it.name + ' digunakan.', 'good');
    }
    updateHUD();
    renderMenu();
    autosave();
  }

  function renderQuestTab() {
    var steps = [
      { text: 'Temui Penatua Arsa di alun-alun desa.', done: state.mainQuest >= 1 },
      { text: 'Kalahkan Serigala Bayang di Hutan Kunang.', done: state.mainQuest >= 2 },
      { text: 'Nyalakan dua Percikan Fajar di Kuil Embun. (' + state.litPillars + ' / 2)', done: state.litPillars >= 2 },
      { text: 'Hadapi Raja Bayang di ruang terdalam kuil.', done: state.mainQuest >= 4 }
    ];
    var activeIdx = -1;
    steps.forEach(function (s, i) { if (!s.done && activeIdx === -1) activeIdx = i; });
    var mainHtml = steps.map(function (s, i) {
      var cls = s.done ? 'done' : (i === activeIdx ? 'active' : '');
      var dot = s.done ? '✓' : (i + 1);
      return '<div class="q-step ' + cls + '"><span class="q-dot">' + dot + '</span><span>' + s.text + '</span></div>';
    }).join('');
    var mainBadge = activeIdx === -1 ? '<span class="quest-badge done">SELESAI</span>' : '<span class="quest-badge">LANGKAH ' + (activeIdx + 1) + ' / 4</span>';

    var s2 = state.sideQuest;
    var sSteps = [
      { text: 'Bicara dengan Laras di dekat sumur alun-alun.', done: s2 >= 1 },
      { text: 'Cari Bunga Kunang di barat daya Hutan Kunang.', done: s2 >= 2 },
      { text: 'Kembalikan Bunga Kunang kepada Laras.', done: s2 >= 3 }
    ];
    var sideTitle = s2 === 0 ? 'Bunga untuk Laras' : BF.SIDE_QUEST[s2].title;
    var sActive = -1;
    sSteps.forEach(function (s, i) { if (!s.done && sActive === -1) sActive = i; });
    var sideBadge = sActive === -1 ? '<span class="quest-badge done">SELESAI</span>' : '<span class="quest-badge">OPSIONAL</span>';
    var sideHtml = sSteps.map(function (s, i) {
      var cls = s.done ? 'done' : (i === sActive ? 'active' : '');
      var dot = s.done ? '✓' : (i + 1);
      return '<div class="q-step ' + cls + '"><span class="q-dot">' + dot + '</span><span>' + s.text + '</span></div>';
    }).join('');

    var tipIdx = state.mainQuest >= 4 ? 4 : clamp(state.mainQuest, 0, 4);
    menuBody.innerHTML =
      '<div class="quest-panel">' +
        '<div class="quest-block">' +
          '<div class="quest-block-head"><div><span class="panel-title">TUGAS UTAMA</span><h3>' + BF.MAIN_QUEST[state.mainQuest].title + '</h3></div>' + mainBadge + '</div>' +
          mainHtml +
          '<p class="quest-tip"><b>Petunjuk:</b> ' + BF.QUEST_TIPS[tipIdx] + '</p>' +
        '</div>' +
        '<div class="quest-block side">' +
          '<div class="quest-block-head"><div><span class="panel-title">TUGAS SAMPINGAN · OPSIONAL</span><h3>' + sideTitle + '</h3></div>' + sideBadge + '</div>' +
          sideHtml +
          '<p class="quest-tip">Membantu warga tidak wajib untuk menyelesaikan cerita, tetapi hadiahnya sangat berguna untuk perjalananmu.</p>' +
        '</div>' +
      '</div>';
  }

  function renderGuideTab() {
    menuBody.innerHTML =
      '<div class="guide-grid">' +
        '<div class="guide-card"><h3>' + iconSvg('#i-wind') + 'Bergerak & Berinteraksi</h3><p>Gunakan <b>W A S D</b> atau tombol panah untuk berjalan. Tekan <b>E</b>, <b>Spasi</b>, atau <b>Enter</b> untuk berbicara, memeriksa, dan menyalakan Percikan Fajar. Di layar sentuh, gunakan tombol arah dan tombol <b>A</b>.</p></div>' +
        '<div class="guide-card"><h3>' + iconSvg('#i-sword') + 'Pertarungan Giliran</h3><p><b>1 Serang</b> memakai tongkat. <b>2 Sinar</b> (7 MP) memberi damage besar. <b>3 Ramuan</b> memulihkan 35 HP. <b>4 Doa</b> (7 MP) memulihkan HP dan meredam serangan berikutnya. <b>5 Bertahan</b> meredam serangan & menambah 6 MP. <b>6 Kabur</b> (70%, tidak berlaku untuk bos).</p></div>' +
        '<div class="guide-card"><h3>' + iconSvg('#i-star') + 'Tumbuh & Berkembang</h3><p>Setiap kemenangan memberi EXP dan koin. Naik level menambah max HP, MP, ATK, dan DEF. Beli perlengkapan di Toko Ratna, lalu pasang lewat <b>Jurnal › Tas</b>. Kemajuanmu tersimpan otomatis setelah peristiwa penting.</p></div>' +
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
            try { localStorage.removeItem(BF.SAVE_KEY); } catch (e) { /* abaikan */ }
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
  function openShop() {
    if (mode !== 'world') return;
    clearKeys();
    playerWalking = false;
    hideInteractPrompt();
    mode = 'shop';
    shopOverlay.classList.remove('hidden');
    renderShop();
    BF.Audio.sfx('open');
  }

  function closeShop() {
    if (mode !== 'shop') return;
    shopOverlay.classList.add('hidden');
    mode = 'world';
    clearKeys();
    BF.Audio.sfx('close');
    updateHUD();
    autosave();
  }

  function renderShop() {
    var p = state.player;
    shopGold.textContent = p.gold;
    shopList.innerHTML = BF.SHOP_ORDER.map(function (id) {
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
    if (!state || mode !== 'shop') return;
    var it = BF.ITEMS[id];
    if (!it || !it.price) return;
    var p = state.player;
    if (p.gold < it.price) { showToast('Koinmu belum cukup.', 'warn'); BF.Audio.sfx('error'); return; }
    p.gold -= it.price;
    addItem(id, 1);
    BF.Audio.sfx('coin');
    showToast(it.name + ' dibeli!' + (it.equipment ? ' Pasang lewat Jurnal › Tas.' : ''), 'good');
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
     PERTARUNGAN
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

  var ENEMY_SCALE = { semak: 4.9, kunang: 4.4, serigala: 4.1, penjaga: 4.4, raja: 3.7 };

  function startBattle(enemyId, opts) {
    if (!state || battleObj) return;
    var def = BF.ENEMIES[enemyId];
    if (!def) return;
    clearKeys();
    playerWalking = false;
    hideInteractPrompt();
    mode = 'battle';
    var bonus = getBonuses();
    battleObj = {
      enemyId: enemyId,
      def: def,
      enemy: { hp: def.maxHp, maxHp: def.maxHp, atk: def.atk, def: def.def, turns: 0, phase2: false, enraged: false },
      playerAtk: state.player.atk + bonus.atk,
      playerDef: state.player.def + bonus.def,
      enemyScale: ENEMY_SCALE[def.sprite] || 4.4,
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
    state.stats.battles++;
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
    ramuanCount.textContent = '×' + (state.inventory.potion || 0);
    sinarCost.textContent = BF.SKILL_COST.sinar;
    doaCost.textContent = BF.SKILL_COST.doa;
    var locked = !!(b.busy || b.over);
    battleCommand.classList.toggle('locked', locked);
    battleCommand.querySelectorAll('.command-btn').forEach(function (btn) {
      var act = btn.dataset.action;
      var dis = locked;
      if (act === 'sinar' && p.mp < BF.SKILL_COST.sinar) dis = true;
      if (act === 'doa' && p.mp < BF.SKILL_COST.doa) dis = true;
      if (act === 'item' && !(state.inventory.potion > 0)) dis = true;
      btn.disabled = dis;
    });
    turnBadge.classList.toggle('enemy', !!b.enemyActing);
    if (b.over) {
      turnText.textContent = e.hp <= 0 ? 'Kemenangan!' : (b.outcome === 'defeat' ? 'Nara Tumbang' : 'Selesai');
    } else {
      turnText.textContent = b.enemyActing ? 'Giliran Musuh' : (b.busy ? 'Bersiap...' : 'Giliranmu');
    }
  }

  var LOOT_TABLE = {
    semak: [{ id: 'potion', chance: 0.3, label: 'Ramuan Fajar' }],
    kunang: [{ id: 'tea', chance: 0.34, label: 'Teh Hangat' }],
    penjaga: [{ id: 'hipotion', chance: 0.24, label: 'Ramuan Besar' }, { id: 'tea', chance: 0.24, label: 'Teh Hangat' }],
    serigala: [{ id: 'potion', chance: 0.7, label: 'Ramuan Fajar' }]
  };

  function addPopupAt(b, text, x, y, color, size, life) {
    BF.Scenes.addPopup(b, text, x, y, color, size, life);
  }

  function playerAttackCalc(b, mult, flat, variance) {
    var e = b.enemy;
    var raw = b.playerAtk * (mult || 1) + (flat || 0) - e.def * 0.62;
    return Math.max(1, Math.round(raw * (variance || 1)));
  }

  function checkEnemyPhase(b) {
    var e = b.enemy, def = b.def;
    if (e.hp <= 0) return;
    var ratio = e.hp / e.maxHp;
    if (def.enrageAt && !e.enraged && ratio <= def.enrageAt) {
      e.enraged = true;
      e.atk += def.enrageBonus || 2;
      b.pendingLine = def.enrageLine || (def.name + ' mengamuk!');
      BF.Audio.sfx('guard');
      addPopupAt(b, 'MENGAMUK!', 330, 96, '#ffb38a', 24, 1200);
    }
    if (def.phase2At && !e.phase2 && ratio <= def.phase2At) {
      e.phase2 = true;
      e.atk += def.phase2Bonus || 3;
      b.pendingLine = def.phase2Line || (def.name + ' berubah menjadi wujud yang lebih menakutkan!');
      b.fx.enemyFlash = 1;
      b.fx.shake = 0.6;
      BF.Audio.sfx('guard');
      addPopupAt(b, 'FASE KEDUA', 330, 92, '#ffc27a', 26, 1300);
    }
  }

  function battleAction(action) {
    var b = battleObj;
    if (!b || b.over || b.busy || mode !== 'battle') return;
    var p = state.player, e = b.enemy, def = b.def;
    if (action === 'attack') {
      b.busy = true;
      b.enemyActing = false;
      updateBattleUI();
      var crit = Math.random() < 0.12;
      var dmg = playerAttackCalc(b, 1, 0, (0.92 + Math.random() * 0.16) * (crit ? 1.5 : 1));
      b.fx.enemyFlash = 1;
      b.fx.enemyShake = 1;
      b.fx.shake = crit ? 0.7 : 0.35;
      BF.Audio.sfx(crit ? 'crit' : 'hit');
      setBattleLog(crit ? 'Tepat sasaran! Ayunan tongkat Nara menghasilkan serangan kritis!' : 'Nara mengayunkan tongkatnya!');
      addPopupAt(b, (crit ? 'Kritis! ' : '') + '-' + dmg, 330, 150, crit ? '#ffd05a' : '#fff0c0', crit ? 28 : 24, 950);
      e.hp = Math.max(0, e.hp - dmg);
      checkEnemyPhase(b);
      updateBattleUI();
      if (e.hp <= 0) {
        setTimeout(function () { if (battleObj === b) winBattle(b); }, 560);
      } else {
        setTimeout(function () { if (battleObj === b) enemyTurn(b); }, 760);
      }
    } else if (action === 'sinar') {
      var cost = BF.SKILL_COST.sinar;
      if (p.mp < cost) { setBattleLog('MP tidak cukup untuk melepaskan Sinar.'); BF.Audio.sfx('error'); return; }
      b.busy = true; b.enemyActing = false; p.mp -= cost;
      updateBattleUI();
      var ds = playerAttackCalc(b, F.sinarPower, F.sinarFlat, 0.95 + Math.random() * 0.1);
      b.fx.enemyFlash = 1; b.fx.shake = 0.55;
      BF.Audio.sfx('magic');
      setBattleLog('Nara mengangkat lentera. Sinar Fajar menyambar musuh!');
      addPopupAt(b, '-' + ds, 330, 146, '#ffe27e', 30, 1050);
      e.hp = Math.max(0, e.hp - ds);
      checkEnemyPhase(b);
      updateBattleUI();
      if (e.hp <= 0) {
        setTimeout(function () { if (battleObj === b) winBattle(b); }, 560);
      } else {
        setTimeout(function () { if (battleObj === b) enemyTurn(b); }, 760);
      }
    } else if (action === 'item') {
      if (!(state.inventory.potion > 0)) { setBattleLog('Ramuan Fajar sudah habis!'); BF.Audio.sfx('error'); return; }
      if (p.hp >= p.maxHp) { setBattleLog('HP Nara masih penuh. Simpan ramuannya untuk nanti.'); BF.Audio.sfx('error'); return; }
      b.busy = true; b.enemyActing = false;
      state.inventory.potion--;
      if (state.inventory.potion <= 0) delete state.inventory.potion;
      var heal = Math.min(BF.ITEMS.potion.heal, p.maxHp - p.hp);
      p.hp += heal;
      BF.Audio.sfx('heal');
      addPopupAt(b, '+' + heal, 112, 250, '#9ff0c8', 24, 950);
      setBattleLog('Nara menenggak Ramuan Fajar. Tenaganya pulih ' + heal + ' HP!');
      updateBattleUI();
      setTimeout(function () { if (battleObj === b) enemyTurn(b); }, 840);
    } else if (action === 'doa') {
      var dc = BF.SKILL_COST.doa;
      if (p.mp < dc) { setBattleLog('MP tidak cukup untuk berdoa.'); BF.Audio.sfx('error'); return; }
      b.busy = true; b.enemyActing = false;
      p.mp -= dc;
      var healD = Math.min(Math.round(p.maxHp * 0.22), p.maxHp - p.hp);
      p.hp += healD;
      b.prayer = true;
      BF.Audio.sfx('heal');
      addPopupAt(b, healD > 0 ? '+' + healD : 'REDAM', 112, 250, '#bfe8ff', 24, 950);
      setBattleLog('Nara berdoa dalam hati. ' + (healD > 0 ? 'Cahaya lentera memulihkan ' + healD + ' HP, ' : '') + 'dan akan meredam serangan berikutnya!');
      updateBattleUI();
      setTimeout(function () { if (battleObj === b) enemyTurn(b); }, 840);
    } else if (action === 'guard') {
      b.busy = true; b.enemyActing = false;
      var beforeMp = p.mp;
      p.mp = Math.min(p.maxMp, p.mp + F.guardMp);
      var gained = p.mp - beforeMp;
      b.guard = true;
      BF.Audio.sfx('guard');
      addPopupAt(b, gained > 0 ? '+' + gained + ' MP' : 'REDAM', 112, 236, '#9fe2f0', 22, 950);
      setBattleLog('Nara bertahan dan mengatur napas. Serangan berikutnya akan diredam' + (gained > 0 ? ', MP +' + gained : '') + '!');
      updateBattleUI();
      setTimeout(function () { if (battleObj === b) enemyTurn(b); }, 720);
    } else if (action === 'flee') {
      if (def.boss) {
        setBattleLog('Tidak ada jalan mundur dari pertarungan ini! Nara harus menghadapinya.');
        BF.Audio.sfx('error');
        return;
      }
      b.busy = true; b.enemyActing = false;
      updateBattleUI();
      if (Math.random() < F.fleeChance) {
        setBattleLog('Nara memutar badan dan berlari menjauh dari pertarungan!');
        BF.Audio.sfx('miss');
        setTimeout(function () { if (battleObj === b) fleeBattle(b); }, 760);
      } else {
        setBattleLog('Nara gagal kabur! Musuh menghadang jalan.');
        BF.Audio.sfx('error');
        setTimeout(function () { if (battleObj === b) enemyTurn(b); }, 700);
      }
    }
  }

  function enemyTurn(b) {
    if (battleObj !== b || b.over) return;
    b.enemyActing = true;
    b.busy = true;
    updateBattleUI();
    if (b.pendingLine) {
      var line = b.pendingLine;
      b.pendingLine = null;
      setBattleLog(line);
      updateBattleUI();
      setTimeout(function () { if (battleObj === b && !b.over) doEnemyAttack(b); }, 1000);
      return;
    }
    doEnemyAttack(b);
  }

  function doEnemyAttack(b) {
    if (battleObj !== b || b.over) return;
    var p = state.player, e = b.enemy, def = b.def;
    b.enemyActing = true;
    updateBattleUI();
    e.turns++;
    var isSpecial = !!(def.special && e.turns % def.special.every === 0);
    var power = isSpecial ? def.special.power : 1;
    var line = isSpecial ? def.special.line : (def.name + ' menyerang!');
    var raw = Math.max(1, Math.round(e.atk * power * (0.9 + Math.random() * 0.2) - b.playerDef * 0.55));
    var reduced = false;
    if (b.guard) { raw = Math.max(1, Math.round(raw * (1 - F.guardReduce))); reduced = true; }
    if (b.prayer) { raw = Math.max(1, Math.round(raw * (1 - F.prayerReduce))); reduced = true; }
    b.guard = false;
    b.prayer = false;
    p.hp = Math.max(0, p.hp - raw);
    var drain = 0;
    if (isSpecial && def.special.mpDrain) {
      drain = Math.min(p.mp, def.special.mpDrain);
      p.mp -= drain;
    }
    b.fx.playerFlash = 0.7;
    b.fx.shake = 0.5;
    b.fx.enemyShake = 0;
    BF.Audio.sfx('enemyHit');
    addPopupAt(b, '-' + raw, 112, 246, '#ff9a84', 26, 950);
    if (drain > 0) addPopupAt(b, '-' + drain + ' MP', 180, 268, '#8fd8ee', 18, 900);
    setBattleLog(line + (drain > 0 ? ' MP -' + drain + '.' : '') + (reduced ? ' Serangan berhasil diredam!' : ''));
    updateBattleUI();
    updateHUD();
    if (p.hp <= 0) {
      setTimeout(function () { if (battleObj === b) loseBattle(b); }, 820);
      return;
    }
    setTimeout(function () {
      if (battleObj !== b || b.over) return;
      b.enemyActing = false;
      b.busy = false;
      setBattleLog('Giliranmu. Apa yang akan Nara lakukan?');
      updateBattleUI();
    }, 900);
  }

  function processLevelUps(p, list) {
    while (p.lvl < 10 && p.xp >= BF.xpToNext(p.lvl)) {
      p.lvl++;
      p.maxHp += 10;
      p.maxMp += 5;
      p.atk += 2;
      p.def += 1;
      p.hp = p.maxHp;
      p.mp = p.maxMp;
      list.push({ lvl: p.lvl });
    }
  }

  function winBattle(b) {
    if (battleObj !== b || b.over) return;
    var def = b.def, p = state.player;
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

    var info = { xp: def.xp || 0, gold: def.gold || 0, loot: [], levelups: [], final: !!def.finalBoss, boss: !!def.boss, questNote: '' };
    state.stats.wins++;
    if (info.gold > 0) { p.gold += info.gold; state.stats.coinsEarned += info.gold; }
    if (info.xp > 0) { p.xp += info.xp; processLevelUps(p, info.levelups); }
    var loots = LOOT_TABLE[def.sprite] || [];
    for (var i = 0; i < loots.length; i++) {
      if (Math.random() < loots[i].chance) {
        addItem(loots[i].id, 1);
        info.loot.push(loots[i].label + ' ×1');
      }
    }
    if (info.final) {
      state.defeated.raja = true;
      state.mainQuest = 4;
      state.completed = true;
      info.questNote = 'Bintang Fajar kembali bersinar di atas Lembah Fajar.';
    } else if (def.sprite === 'serigala') {
      state.defeated.serigala = true;
      if (state.mainQuest < 2) state.mainQuest = 2;
      giveKey('embun');
      info.questNote = 'Akar-akar di jembatan perlahan membuka jalan menuju Kuil Embun.';
    }
    if (info.levelups.length) setTimeout(function () { if (battleObj === b) BF.Audio.sfx('levelup'); }, 600);
    b.rewardInfo = info;
    updateHUD();
    updateBattleUI();
    saveGame(true);
    setTimeout(function () { if (battleObj === b) showBattleResult(b); }, 1050);
  }

  function loseBattle(b) {
    if (battleObj !== b || b.over) return;
    b.over = true;
    b.busy = true;
    b.enemyActing = false;
    b.outcome = 'defeat';
    b.fx.shake = 0;
    setBattleLog('Nara kehabisan tenaga... Kabut mulai menutupi pandangan.');
    BF.Audio.sfx('defeat');
    updateBattleUI();
    updateHUD();
    setTimeout(function () { if (battleObj === b) showBattleResult(b); }, 950);
  }

  function fleeBattle(b) {
    if (battleObj !== b) return;
    closeBattle();
    mode = 'world';
    clearKeys();
    showToast('Nara berhasil kabur dari pertarungan.', 'good');
    updateHUD();
  }

  function showBattleResult(b) {
    if (battleObj !== b) return;
    b.resultShown = true;
    b.busy = true;
    var info = b.rewardInfo || { xp: 0, gold: 0, loot: [], levelups: [], final: false, boss: false, questNote: '' };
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
      var title = info.final ? 'Cahaya Menang!' : 'Kemenangan!';
      resultEyebrow.textContent = info.final ? 'KEMENANGAN TERAKHIR' : (info.boss ? 'PENJAGA TERKALAHKAN' : 'PERTARUNGAN SELESAI');
      resultTitle.textContent = title;
      if (info.final) resultSubtitle.textContent = 'Kabut kelabu tersibak oleh cahaya keemasan. Raja Bayang larut bersama malam, dan Bintang Fajar kembali berbinar di atas Lembah Fajar.';
      else if (b.def.sprite === 'serigala') resultSubtitle.textContent = 'Serigala Bayang melarut bersama kabutnya. Jalan menuju Kuil Embun kini terbuka.';
      else resultSubtitle.textContent = 'Kabut tersibak sedikit demi sedikit. Langkahmu menuju Bintang Fajar semakin dekat.';
      var html = '';
      if (info.xp > 0) html += '<div class="reward-item"><svg class="icon"><use href="#i-star"/></svg><span><small>EXP</small><br>+' + info.xp + '</span></div>';
      if (info.gold > 0) html += '<div class="reward-item"><svg class="icon"><use href="#i-coin"/></svg><span><small>Koin</small><br>+' + info.gold + '</span></div>';
      resultRewards.innerHTML = html;
      resultLevelups.innerHTML = info.levelups.map(function (lu) {
        return '<div class="levelup-card"><b>Naik ke Level ' + lu.lvl + '!</b> Max HP +10 · Max MP +5 · ATK +2 · DEF +1 · Tenaga dipulihkan penuh.</div>';
      }).join('');
      var lootText = [];
      if (info.loot.length) lootText.push('Jarahan: ' + info.loot.join(', ') + '.');
      if (info.questNote) lootText.push(info.questNote);
      updateResultLoot(lootText.join(' '));
      resultContinue.innerHTML = '<span>' + (info.final ? 'Lihat Akhir Cerita' : 'Lanjutkan') + '</span><svg class="icon"><use href="#i-arrow"/></svg>';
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
    closeBattle();
    mode = 'world';
    clearKeys();
    if (info.final) {
      showEnding();
    } else {
      BF.Audio.playTrack(BF.maps[state.map].music);
      updateHUD();
      if (info.loot && info.loot.length) showToast('Jarahan: ' + info.loot.join(', ') + '.', 'good');
      if (b.def && b.def.sprite === 'serigala') {
        showToast('Jalan menuju Kuil Embun kini terbuka!', 'good');
        setTimeout(function () { if (state && mode === 'world') showToast('Tugas utama diperbarui: masuk ke Kuil Embun dan nyalakan dua Percikan Fajar.', 'good'); }, 1300);
      }
    }
  }

  function respawnPlayer(b) {
    var p = state.player;
    var lost = Math.floor(p.gold * 0.1);
    p.gold -= lost;
    p.hp = p.maxHp;
    p.mp = p.maxMp;
    closeBattle();
    mode = 'world';
    clearKeys();
    state.map = 'village';
    state.px = 5.5 * T;
    state.py = 5.98 * T;
    state.dir = 0;
    screenFade.classList.add('active');
    transitioning = true;
    clearKeys();
    BF.Audio.playTrack(BF.maps.village.music);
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
    if (ch === 'x') return !BF.isBarrierOpen(map.id, state);
    if (map._solidExtra && map._solidExtra.has(tx + ',' + ty)) return true;
    return false;
  }

  function rectsOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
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
      if (rectsOverlap(bx, by, bw, bh, hs.x * T + 3, hs.y * T + 5, hs.w * T - 6, hs.h * T + 4)) return false;
    }
    var npcs = BF.NPCS;
    var ids = Object.keys(npcs);
    for (var n = 0; n < ids.length; n++) {
      var npc = npcs[ids[n]];
      if (npc.map !== state.map) continue;
      if (rectsOverlap(bx, by, bw, bh, npc.x - 15, npc.y - 8, 30, 14)) return false;
    }
    var objs = map.objects || [];
    for (var o = 0; o < objs.length; o++) {
      var ob = objs[o];
      if (ob.type === 'crate' || ob.type === 'barrel') {
        if (rectsOverlap(bx, by, bw, bh, ob.x * T - 10, ob.y * T - 18, 20, 19)) return false;
      }
    }
    return true;
  }

  function inRect(px, py, r) { return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h; }

  function canEncounterHere(map) {
    var px = state.px, py = state.py;
    for (var i = 0; i < map.exits.length; i++) {
      var ex = map.exits[i];
      var cx = ex.x + ex.w / 2, cy = ex.y + ex.h / 2;
      if (Math.hypot(px - cx, py - cy) < 130) return false;
    }
    if (map.bossTrigger) {
      var bt = map.bossTrigger;
      if (state.mainQuest === 0) return false;
      var bossAlive = (bt.type === 'serigala' && !state.defeated.serigala) || (bt.type === 'raja' && !state.defeated.raja);
      if (bossAlive && inRect(px, py, { x: bt.x - 24, y: bt.y - 24, w: bt.w + 48, h: bt.h + 48 })) return false;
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
    if (state.mainQuest === 0) return false;
    if (bt.type === 'serigala') {
      if (state.defeated.serigala || state.mainQuest !== 1) return false;
      if (!inRect(state.px, state.py, bt)) return false;
      startBattle('serigala', { boss: true });
      return true;
    }
    if (bt.type === 'raja') {
      if (state.defeated.raja || state.mainQuest < 2 || state.litPillars < 2) return false;
      if (!inRect(state.px, state.py, bt)) return false;
      startBattle('raja', { boss: true });
      return true;
    }
    return false;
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
    if (moved > 0 && map.encounters && state.mainQuest >= 1 && !transitioning && encounterGrace <= 0) {
      encounterMeter += moved;
      while (encounterMeter >= 26) {
        encounterMeter -= 26;
        distanceSinceBattle += 26;
        if (distanceSinceBattle >= 150 && Math.random() < map.encounterRate * 0.72 && canEncounterHere(map)) {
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
    updateHUD();
  }

  function buildWorldInfo() {
    var marks = {};
    var guide = null;
    var guideTarget = null;
    var npcs = BF.NPCS;
    if (state.mainQuest === 0) {
      guideTarget = 'arsa';
      guide = { map: 'village', x: npcs.arsa.x, y: npcs.arsa.y - 50 };
    } else if (state.mainQuest === 1) {
      guide = { map: 'forest', x: 21.8 * T, y: 10.4 * T };
    } else if (state.mainQuest === 2) {
      if (state.litPillars < 2) {
        var target = !state.flags.brazier1 ? findObj('temple', 'id', 'brazier1') : findObj('temple', 'id', 'brazier2');
        if (target) guide = { map: 'temple', x: target.x * T, y: target.y * T - 52 };
      } else {
        guide = { map: 'temple', x: 13 * T, y: 4.55 * T };
      }
    }
    if (state.sideQuest === 0 || state.sideQuest === 2) marks.laras = 'quest';
    else if (state.sideQuest === 1) marks.laras = 'talk';
    if (state.mainQuest === 1) marks.jaya = 'talk';

    if (!guide) {
      if (state.sideQuest === 1) {
        var fl = findObj('forest', 'type', 'moonflower');
        if (fl) guide = { map: 'forest', x: fl.x * T, y: fl.y * T - 38 };
      } else if (state.sideQuest === 2) {
        guideTarget = 'laras';
        guide = { map: 'village', x: npcs.laras.x, y: npcs.laras.y - 50 };
      } else if (state.sideQuest === 0 && state.mainQuest >= 4) {
        guideTarget = 'laras';
        guide = { map: 'village', x: npcs.laras.x, y: npcs.laras.y - 50 };
      }
    }
    if (guideTarget) delete marks[guideTarget];
    return {
      flags: state.flags,
      hasFlower: !!state.flags.moonflowerPicked,
      guide: guide,
      npcMarks: marks,
      walking: playerWalking,
      animTime: walkTime,
      lamp: hasKey('lamp')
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
      var map = { Digit1: 'attack', Digit2: 'sinar', Digit3: 'item', Digit4: 'doa', Digit5: 'guard', Digit6: 'flee', Numpad1: 'attack', Numpad2: 'sinar', Numpad3: 'item', Numpad4: 'doa', Numpad5: 'guard', Numpad6: 'flee' };
      if (map[code]) {
        e.preventDefault();
        if (!e.repeat) battleAction(map[code]);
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
      if (!worldScreen.classList.contains('hidden')) {
        BF.Scenes.drawWorld(worldCtx, state, now / 1000, buildWorldInfo());
      }
    }
    if (battleObj) {
      updateBattleFx(dt);
      if (!battleOverlay.classList.contains('hidden')) BF.Scenes.drawBattle(battleCtx, battleObj, now / 1000);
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
        try { state.savedAt = Date.now(); localStorage.setItem(BF.SAVE_KEY, JSON.stringify(state)); } catch (err) { /* abaikan */ }
      }
    });
  }

  /* =========================================================
     INISIALISASI
     ========================================================= */
  function init() {
    prepareMaps();
    try { BF.Audio.muted = localStorage.getItem(BF.MUTE_KEY) === '1'; } catch (e) { BF.Audio.muted = false; }
    updateSoundIcon();
    BF.Audio.playTrack('title');
    refreshTitle();
    bindInput();
    bindUI();
    // gambar HUD sekali agar siap
    drawHudPortrait();
    // kait diagnostik untuk pengujian otomatis (tidak dipakai gameplay)
    BF.__dev = {
      state: function () { return state; },
      mode: function () { return mode; },
      target: function () { return nearestTarget; },
      battle: function () { return battleObj; }
    };
    requestAnimationFrame(frame);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
