/* =========================================================
   BINTANG FAJAR — musuh, hadiah, latar tempur, dan aksi tempur
   ========================================================= */
(function () {
  'use strict';

  var BF = (window.BF = window.BF || {});

  BF.ENEMIES = {
    semak: {
      name: 'Semak Cemberut', tag: 'PENGHUNI HUTAN', lvl: 1, sprite: 'semak', bg: 'forest',
      maxHp: 26, atk: 8, def: 2, xp: 16, gold: 7,
      battleScale: 4.9,
      intro: 'Semak Cemberut melompat dari balik akar!',
      special: { name: 'Duri Kesal', every: 4, power: 1.12, line: 'Semak Cemberut melempar duri kesal!' },
      loot: [{ id: 'potion', chance: 0.3 }]
    },
    kunang: {
      name: 'Kunang Kelabu', tag: 'SERANGGA KABUT', lvl: 2, sprite: 'kunang', bg: 'forest',
      maxHp: 34, atk: 10, def: 3, xp: 22, gold: 10,
      battleScale: 4.4,
      intro: 'Kunang Kelabu menari di udara dengan cahaya pucat.',
      special: { name: 'Kilau Menyesatkan', every: 3, power: 0.9, mpDrain: 4, line: 'Kilau Kunang Kelabu membuat pandanganmu kabur!' },
      loot: [{ id: 'tea', chance: 0.34 }]
    },
    serigala: {
      name: 'Serigala Bayang', tag: 'PENJAGA JEMBATAN', lvl: 4, sprite: 'serigala', bg: 'forest',
      maxHp: 98, atk: 14, def: 5, xp: 78, gold: 35, boss: true,
      battleScale: 4.1,
      intro: 'Auman panjang menggema. Serigala Bayang menatapmu tajam!',
      special: { name: 'Taring Bayang', every: 3, power: 1.35, line: 'Serigala Bayang menerjang dengan taring gelapnya!' },
      enrageAt: 0.34, enrageBonus: 2, enrageLine: 'Bulu Serigala Bayang berdiri. Ia semakin buas!',
      loot: [{ id: 'potion', chance: 0.7 }],
      onDefeat: [
        { type: 'defeat.mark', enemy: 'serigala' },
        { type: 'quest.set', quest: 'main', stage: 2 },
        { type: 'key.add', id: 'embun' }
      ],
      victory: {
        eyebrow: 'PENJAGA TERKALAHKAN',
        subtitle: 'Serigala Bayang melarut bersama kabutnya. Jalan menuju Kuil Embun kini terbuka.'
      },
      resultNote: 'Akar-akar di jembatan perlahan membuka jalan menuju Kuil Embun.',
      afterContinue: [
        { type: 'toast', text: 'Jalan menuju Kuil Embun kini terbuka!', tone: 'good' },
        { type: 'toast', text: 'Tugas utama diperbarui: masuk ke Kuil Embun dan nyalakan dua Percikan Fajar.', tone: 'good', delay: 1300 }
      ]
    },
    penjaga: {
      name: 'Penjaga Embun', tag: 'PENUNGGU KUIL', lvl: 4, sprite: 'penjaga', bg: 'temple',
      maxHp: 64, atk: 15, def: 5, xp: 40, gold: 15,
      battleScale: 4.4,
      intro: 'Penjaga Embun bangkit dari genangan kabut.',
      special: { name: 'Selimut Embun', every: 3, power: 0.92, mpDrain: 5, line: 'Selimut Embun menyedot kehangatan napasmu!' },
      loot: [{ id: 'hipotion', chance: 0.24 }, { id: 'tea', chance: 0.24 }]
    },
    raja: {
      name: 'Raja Bayang', tag: 'PENGUASA KABUT', lvl: 6, sprite: 'raja', bg: 'boss',
      maxHp: 210, atk: 19, def: 7, xp: 0, gold: 0, boss: true, finalBoss: true,
      battleScale: 3.7,
      intro: 'Kabut berputar membentuk mahkota. Raja Bayang menyeringai dari singgasana kelabu!',
      special: { name: 'Gelombang Kelabu', every: 3, power: 1.35, mpDrain: 3, line: 'Gelombang Kelabu menerjang dari ujung jubahnya!' },
      phase2At: 0.48, phase2Bonus: 3, phase2Line: 'Kabut di sekitar Raja Bayang membesar. Mahkotanya menyala kelam!',
      loot: [],
      onDefeat: [
        { type: 'defeat.mark', enemy: 'raja' },
        { type: 'quest.set', quest: 'main', stage: 4 },
        { type: 'quest.complete' }
      ],
      victory: {
        title: 'Cahaya Menang!',
        eyebrow: 'KEMENANGAN TERAKHIR',
        subtitle: 'Kabut kelabu tersibak oleh cahaya keemasan. Raja Bayang larut bersama malam, dan Bintang Fajar kembali berbinar di atas Lembah Fajar.',
        continueLabel: 'Lihat Akhir Cerita',
        ending: true
      },
      resultNote: 'Bintang Fajar kembali bersinar di atas Lembah Fajar.'
    }
  };

  BF.ENCOUNTER_TEXT = {
    forest: ['Kabut menebal di antara pepohonan...', 'Daun-daun berbisik, lalu sesuatu bergerak!', 'Sebuah bayangan melintas di sudut matamu!'],
    temple: ['Lorong kuil terasa semakin dingin...', 'Suara langkah kecil bergema di batu...', 'Kabut di lantai mulai berputar!']
  };

  BF.BATTLE_BG = {
    forest: { top: '#0b3340', mid: '#1d6262', horizon: '#e2aa62', ground: '#255a45', ground2: '#1a4536', accent: '#ffd078' },
    temple: { top: '#081f2c', mid: '#1d4856', horizon: '#67aab3', ground: '#333f52', ground2: '#222b3f', accent: '#92e2e6' },
    boss: { top: '#100e24', mid: '#332252', horizon: '#de7e67', ground: '#26213d', ground2: '#17152a', accent: '#ffc76b' }
  };

  // Definisi aksi tempur: dipakai untuk label, hotkey, ketersediaan, dan UI.
  BF.BATTLE_ACTIONS = [
    { id: 'attack', key: 'Digit1', numpad: 'Numpad1', label: 'Serang', hint: 'Pukulan tongkat', icon: '#i-sword', className: 'cmd-attack' },
    { id: 'sinar', key: 'Digit2', numpad: 'Numpad2', label: 'Sinar', hint: '{cost} MP', icon: '#i-spark', className: 'cmd-skill', cost: 'sinar' },
    { id: 'item', key: 'Digit3', numpad: 'Numpad3', label: 'Ramuan', hint: '×{qty}', icon: '#i-potion', className: 'cmd-item', quickItem: true },
    { id: 'doa', key: 'Digit4', numpad: 'Numpad4', label: 'Doa', hint: '{cost} MP', icon: '#i-heart', className: 'cmd-pray', cost: 'doa' },
    { id: 'guard', key: 'Digit5', numpad: 'Numpad5', label: 'Bertahan', hint: 'Redam + pulihkan MP', icon: '#i-shield', className: 'cmd-guard' },
    { id: 'flee', key: 'Digit6', numpad: 'Numpad6', label: 'Kabur', hint: 'Peluang {fleeChance}%', icon: '#i-wind', className: 'cmd-flee' }
  ];
})();
