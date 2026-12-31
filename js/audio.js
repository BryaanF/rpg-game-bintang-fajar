/* =========================================================
   BINTANG FAJAR — musik & efek suara (Web Audio API)
   Semua nada dibuat langsung di peramban; tanpa berkas audio.
   ========================================================= */
(function () {
  'use strict';

  var BF = (window.BF = window.BF || {});

  var TRACKS = {
    title: {
      bpm: 72, lead: 'triangle', leadVol: 0.16, bassVol: 0.12, bassType: 'sine', padVol: 0.075,
      melody: [
        76, 0, 79, 0, 84, 0, 79, 0, 76, 0, 74, 0, 76, 0, 0, 0,
        72, 0, 76, 0, 79, 0, 83, 0, 79, 0, 76, 0, 74, 0, 0, 0
      ],
      bass: [48, 55, 52, 55, 45, 52, 48, 55, 41, 48, 45, 52, 43, 50, 48, 55],
      chords: [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]]
    },
    village: {
      bpm: 108, lead: 'triangle', leadVol: 0.15, bassVol: 0.115, bassType: 'sine', padVol: 0.06,
      melody: [
        67, 71, 74, 0, 79, 0, 74, 71, 69, 72, 76, 0, 74, 0, 72, 0,
        67, 71, 74, 0, 79, 0, 83, 79, 76, 74, 72, 0, 71, 0, 0, 0
      ],
      bass: [43, 48, 50, 43, 45, 50, 41, 48, 43, 48, 50, 55, 52, 48, 50, 43],
      chords: [[55, 59, 62], [52, 55, 59], [57, 60, 64], [55, 59, 62]]
    },
    forest: {
      bpm: 82, lead: 'triangle', leadVol: 0.15, bassVol: 0.105, bassType: 'sine', padVol: 0.08,
      melody: [
        62, 0, 65, 0, 69, 0, 67, 0, 65, 0, 64, 0, 62, 0, 0, 0,
        60, 0, 62, 0, 65, 0, 69, 0, 72, 0, 69, 0, 67, 0, 65, 0
      ],
      bass: [38, 45, 41, 48, 38, 45, 43, 50, 41, 48, 38, 45, 36, 43, 38, 45],
      chords: [[50, 53, 57], [48, 52, 55], [50, 53, 57], [48, 52, 55]]
    },
    temple: {
      bpm: 72, lead: 'sine', leadVol: 0.17, bassVol: 0.11, bassType: 'sine', padVol: 0.09,
      melody: [
        69, 0, 0, 72, 0, 74, 0, 0, 76, 0, 74, 0, 72, 0, 69, 0,
        67, 0, 0, 71, 0, 74, 0, 0, 72, 0, 71, 0, 69, 0, 0, 0
      ],
      bass: [38, 50, 36, 48, 41, 53, 38, 45, 43, 55, 45, 57, 36, 48, 38, 45],
      chords: [[50, 53, 57], [48, 52, 55], [52, 55, 59], [50, 53, 57]]
    },
    battle: {
      bpm: 138, lead: 'square', leadVol: 0.075, bassVol: 0.12, bassType: 'sawtooth', padVol: 0.035, drums: 'battle',
      melody: [
        69, 0, 72, 69, 76, 0, 72, 0, 74, 0, 71, 0, 67, 0, 71, 0,
        69, 0, 72, 69, 76, 0, 79, 0, 77, 0, 76, 0, 74, 0, 71, 0
      ],
      bass: [45, 45, 52, 45, 41, 41, 48, 41, 43, 43, 50, 43, 40, 40, 47, 40],
      chords: [[57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 55, 59]]
    },
    boss: {
      bpm: 152, lead: 'square', leadVol: 0.075, bassVol: 0.125, bassType: 'sawtooth', padVol: 0.04, drums: 'boss',
      melody: [
        62, 0, 65, 0, 68, 0, 65, 0, 62, 0, 68, 0, 71, 0, 68, 0,
        64, 0, 67, 0, 72, 0, 67, 0, 65, 0, 69, 0, 74, 0, 69, 0
      ],
      bass: [38, 38, 45, 38, 34, 34, 41, 34, 36, 36, 43, 36, 33, 33, 40, 33],
      chords: [[50, 53, 57], [46, 50, 53], [48, 52, 55], [45, 49, 52]]
    },
    ending: {
      bpm: 84, lead: 'triangle', leadVol: 0.16, bassVol: 0.11, bassType: 'sine', padVol: 0.085,
      melody: [
        72, 0, 76, 0, 79, 0, 84, 0, 83, 0, 79, 0, 76, 0, 74, 0,
        72, 0, 76, 0, 79, 0, 83, 0, 81, 0, 79, 0, 76, 0, 0, 0
      ],
      bass: [48, 55, 52, 55, 45, 52, 41, 48, 48, 55, 52, 55, 41, 48, 48, 52],
      chords: [[60, 64, 67], [57, 60, 64], [53, 57, 60], [48, 52, 55]]
    }
  };

  var engine = {
    ctx: null,
    master: null,
    musicBus: null,
    sfxBus: null,
    noiseBuffer: null,
    muted: false,
    currentTrack: null,
    timer: null,
    step: 0,
    nextNoteTime: 0,
    failed: false,

    init: function () {
      if (this.ctx || this.failed) return this.ctx;
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) { this.failed = true; return null; }
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.72;
        this.master.connect(this.ctx.destination);

        this.musicBus = this.ctx.createGain();
        this.musicBus.gain.value = 0.85;
        this.musicBus.connect(this.master);

        this.sfxBus = this.ctx.createGain();
        this.sfxBus.gain.value = 0.8;
        this.sfxBus.connect(this.master);

        // Buffer derau sederhana untuk efek pukulan dan drum
        var len = Math.floor(this.ctx.sampleRate * 0.6);
        var buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        var data = buf.getChannelData(0);
        for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        this.noiseBuffer = buf;
        this.startScheduler();
        if (this.currentTrack) this.restartTrack();
      } catch (err) {
        this.failed = true;
        this.ctx = null;
      }
      return this.ctx;
    },

    unlock: function () {
      var ctx = this.init();
      if (ctx && ctx.state === 'suspended') {
        try { ctx.resume(); } catch (err) { /* abaikan */ }
      }
    },

    setMuted: function (muted) {
      this.muted = !!muted;
      try { localStorage.setItem(BF.MUTE_KEY, this.muted ? '1' : '0'); } catch (err) { /* abaikan */ }
      if (this.master && this.ctx) {
        var t = this.ctx.currentTime;
        this.master.gain.cancelScheduledValues(t);
        this.master.gain.setTargetAtTime(this.muted ? 0 : 0.72, t, 0.03);
      }
    },

    toggleMuted: function () {
      this.setMuted(!this.muted);
      if (!this.muted) this.unlock();
      return this.muted;
    },

    playTrack: function (name) {
      if (!TRACKS[name]) return;
      this.currentTrack = name;
      if (!this.ctx) return;
      this.restartTrack();
    },

    restartTrack: function () {
      if (!this.ctx || !TRACKS[this.currentTrack]) return;
      this.track = TRACKS[this.currentTrack];
      this.step = 0;
      this.nextNoteTime = this.ctx.currentTime + 0.08;
    },

    startScheduler: function () {
      var self = this;
      if (this.timer) return;
      this.timer = setInterval(function () { self.tick(); }, 55);
    },

    midi: function (n) {
      return 440 * Math.pow(2, (n - 69) / 12);
    },

    tick: function () {
      if (!this.ctx || !this.track || this.ctx.state !== 'running') {
        if (this.ctx && this.ctx.state === 'running' && !this.track) return;
        return;
      }
      var track = this.track;
      if (!track) return;
      var stepDur = 60 / track.bpm / 2;
      var now = this.ctx.currentTime;
      if (this.nextNoteTime < now - 0.5) this.nextNoteTime = now + 0.06;

      while (this.nextNoteTime < now + 0.16) {
        if (!this.muted) this.scheduleStep(track, this.step, this.nextNoteTime, stepDur);
        this.step++;
        this.nextNoteTime += stepDur;
      }
    },

    scheduleStep: function (track, step, time, stepDur) {
      var ctx = this.ctx;
      var melody = track.melody;
      var bass = track.bass;
      var len = melody.length;
      var idx = step % len;

      // Melodi utama
      var note = melody[idx];
      if (note) {
        var leadType = track.lead || 'triangle';
        this.tone(this.midi(note), time, stepDur * 1.7, track.leadVol || 0.14, leadType, this.musicBus, 0.012);
        // sedikit oktaf di bawah untuk lead square agar terdengar hangat
        if (leadType === 'square') {
          this.tone(this.midi(note) / 2, time, stepDur * 1.3, (track.leadVol || 0.08) * 0.35, 'triangle', this.musicBus, 0.015);
        }
      }

      // Bass setiap dua langkah
      if (step % 2 === 0) {
        var b = bass[(step / 2) % bass.length];
        if (b) this.tone(this.midi(b), time, stepDur * 1.75, track.bassVol || 0.1, track.bassType || 'sine', this.musicBus, 0.02);
      }

      // Pad akor setiap 8 langkah
      if (step % 8 === 0 && track.chords) {
        var chord = track.chords[Math.floor(step / 8) % track.chords.length];
        var dur = stepDur * 8 * 0.96;
        for (var c = 0; c < chord.length; c++) {
          this.tone(this.midi(chord[c]), time, dur, track.padVol || 0.055, 'sine', this.musicBus, 0.5);
        }
      }

      // Drum ringan untuk pertarungan
      if (track.drums) {
        var boss = track.drums === 'boss';
        if (step % 4 === 0) this.noise(time, 0.12, boss ? 0.16 : 0.13, 95, this.musicBus);
        if (step % 4 === 2) this.noise(time, 0.055, boss ? 0.08 : 0.065, 2400, this.musicBus);
        if (step % 2 === 1) this.noise(time, 0.03, 0.032, 5200, this.musicBus);
      }
    },

    tone: function (freq, when, dur, vol, type, bus, attack, freqEnd) {
      if (!this.ctx) return;
      try {
        var ctx = this.ctx;
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();
        osc.type = type || 'sine';
        osc.frequency.setValueAtTime(Math.max(20, freq), when);
        if (freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), when + dur);
        var a = Math.min(attack || 0.015, dur * 0.4);
        gain.gain.setValueAtTime(0.0001, when);
        gain.gain.linearRampToValueAtTime(Math.max(0.0002, vol), when + a);
        gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);
        osc.connect(gain);
        gain.connect(bus || this.sfxBus || this.master || ctx.destination);
        osc.start(when);
        osc.stop(when + dur + 0.04);
      } catch (err) { /* abaikan kegagalan audio minor */ }
    },

    noise: function (when, dur, vol, filterFreq, bus) {
      if (!this.ctx || !this.noiseBuffer) return;
      try {
        var ctx = this.ctx;
        var src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        var filter = ctx.createBiquadFilter();
        filter.type = filterFreq > 800 ? 'highpass' : 'lowpass';
        filter.frequency.value = filterFreq;
        var gain = ctx.createGain();
        gain.gain.setValueAtTime(Math.max(0.0002, vol), when);
        gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(bus || this.sfxBus || this.master || ctx.destination);
        src.start(when);
        src.stop(when + dur + 0.02);
      } catch (err) { /* abaikan */ }
    },

    sfx: function (name) {
      var ctx = this.init();
      if (!ctx || this.muted) return;
      this.unlock();
      var t = ctx.currentTime + 0.005;
      var self = this;
      var bus = this.sfxBus;
      function tone(freq, delay, dur, vol, type, endFreq) {
        self.tone(freq, t + delay, dur, vol, type || 'sine', bus, 0.008, endFreq);
      }
      function noise(delay, dur, vol, freq) {
        self.noise(t + delay, dur, vol, freq, bus);
      }

      switch (name) {
        case 'click':
          tone(680, 0, 0.055, 0.08, 'sine', 820); break;
        case 'open':
          tone(440, 0, 0.07, 0.08, 'triangle', 620); tone(660, 0.05, 0.08, 0.06, 'sine'); break;
        case 'close':
          tone(520, 0, 0.07, 0.07, 'triangle', 360); break;
        case 'talk':
          tone(520, 0, 0.045, 0.055, 'triangle', 610); break;
        case 'confirm':
          tone(523.25, 0, 0.09, 0.1, 'triangle'); tone(783.99, 0.07, 0.16, 0.1, 'triangle'); break;
        case 'save':
          tone(659.25, 0, 0.1, 0.08, 'triangle'); tone(987.77, 0.08, 0.18, 0.075, 'sine'); break;
        case 'coin':
          tone(1318.5, 0, 0.06, 0.075, 'square'); tone(1760, 0.055, 0.14, 0.07, 'square'); break;
        case 'item':
          tone(783.99, 0, 0.08, 0.085, 'triangle'); tone(1046.5, 0.07, 0.12, 0.08, 'triangle'); tone(1318.5, 0.15, 0.16, 0.06, 'sine'); break;
        case 'heal':
          tone(523.25, 0, 0.3, 0.075, 'sine'); tone(659.25, 0.08, 0.32, 0.065, 'sine'); tone(783.99, 0.16, 0.36, 0.06, 'sine'); break;
        case 'hit':
          noise(0, 0.09, 0.17, 900); tone(180, 0, 0.12, 0.15, 'square', 70); break;
        case 'crit':
          noise(0, 0.12, 0.2, 1300); tone(260, 0, 0.14, 0.16, 'square', 95); tone(1046.5, 0.03, 0.12, 0.06, 'triangle'); break;
        case 'enemyHit':
          noise(0, 0.12, 0.15, 420); tone(110, 0, 0.16, 0.13, 'sine', 55); break;
        case 'magic':
          tone(523.25, 0, 0.14, 0.075, 'sine', 1046.5); tone(783.99, 0.07, 0.18, 0.07, 'triangle', 1568); tone(1568, 0.15, 0.22, 0.05, 'sine'); noise(0.02, 0.3, 0.03, 6000); break;
        case 'guard':
          tone(392, 0, 0.16, 0.085, 'triangle'); tone(523.25, 0.09, 0.22, 0.075, 'sine'); break;
        case 'miss':
          noise(0, 0.16, 0.08, 2000); tone(400, 0, 0.12, 0.05, 'sine', 220); break;
        case 'encounter':
          noise(0, 0.22, 0.08, 1600); tone(220, 0, 0.18, 0.11, 'square', 330); tone(330, 0.14, 0.22, 0.11, 'square', 440); break;
        case 'victory':
          [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) { tone(f, i * 0.105, 0.3, 0.09, 'triangle'); });
          tone(1318.5, 0.43, 0.42, 0.06, 'sine'); break;
        case 'levelup':
          [392, 523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) { tone(f, i * 0.09, 0.28, 0.085, 'triangle'); });
          break;
        case 'defeat':
          [392, 329.63, 261.63, 196].forEach(function (f, i) { tone(f, i * 0.16, 0.4, 0.09, 'triangle'); }); break;
        case 'error':
          tone(160, 0, 0.12, 0.09, 'square', 130); break;
        case 'door':
          noise(0, 0.1, 0.06, 500); tone(196, 0, 0.12, 0.06, 'triangle', 140); break;
        default:
          tone(600, 0, 0.06, 0.05, 'sine');
      }
    }
  };

  BF.Audio = engine;
})();
