/* =========================================================
   BINTANG FAJAR — cerita, dialog, quest, interaksi, panduan
   Semua teks naratif dan aturan alur tinggal di sini. Logika
   di js/systems/story.js dan game.js hanya membaca data ini.
   ========================================================= */
(function () {
  'use strict';

  var BF = (window.BF = window.BF || {});
  var TILE = BF.TILE || (BF.Config && BF.Config.TILE) || 32;

  function D(who, text) { return { who: who, text: text }; }

  /* =========================================================
     INTRO
     ========================================================= */
  BF.INTRO_SLIDES = [
    {
      kicker: 'LEMBAH FAJAR', title: 'Bintang yang Menjaga Malam', emblem: '#i-star',
      text: 'Di ujung timur Lembah Fajar, sebuah bintang menjaga cahaya desa. Setiap malam ia berbinar di atas Kuil Embun, mengiringi lentera warga pulang dan menuntun langkah mereka yang lelah.'
    },
    {
      kicker: 'MALAM YANG RETAK', title: 'Kabut Kelabu Turun', emblem: '#i-wind',
      text: 'Namun malam ini, kabut kelabu merayap turun dari kuil. Bintang Fajar meredup, dan perlahan kabut mulai menelan kebun, jalan setapak, serta tawa anak-anak di desa.'
    },
    {
      kicker: 'PANGGILAN CAHAYA', title: 'Lentera Kecil Itu Bernama Harapan', emblem: '#i-heart',
      text: 'Nara, penjaga lentera muda, dipanggil Penatua Arsa. Berbekal lentera warisan ibunya, ia melangkah ke Hutan Kunang untuk menemukan sumber kabut—dan menyalakan kembali Bintang Fajar.'
    }
  ];

  /* =========================================================
     QUEST
     Satu sumber untuk tahap, langkah jurnal, dan teks HUD.
     ========================================================= */
  var MAIN_QUESTS = [
    { id: 'call', title: 'Panggilan di Alun-Alun', summary: 'Temui Penatua Arsa di alun-alun desa.', place: 'Desa Lembah Fajar', tip: 'Penatua Arsa berdiri di dekat sumur alun-alun. Sapa dia untuk memulai petualangan.' },
    { id: 'forest', title: 'Rimba yang Bisu', summary: 'Telusuri Hutan Kunang dan kalahkan Serigala Bayang.', place: 'Hutan Kunang', tip: 'Mata Air Kunang di selatan hutan dapat memulihkan HP dan MP. Istirahatlah sebelum melangkah ke lapangan di depan jembatan.' },
    { id: 'braziers', title: 'Dua Percikan Fajar', summary: 'Masuk ke Kuil Embun dan nyalakan dua Percikan Fajar.', place: 'Kuil Embun', tip: 'Dua Percikan Fajar berada di kiri dan kanan ruang utama kuil. Sentuh setiap brazier untuk menyalakannya.' },
    { id: 'throne', title: 'Singgasana Bayang', summary: 'Hadapi Raja Bayang di ruang terdalam kuil.', place: 'Kuil Embun — Ruang Terdalam', tip: 'Raja Bayang akan berubah semakin ganas saat HP-nya tersisa setengah. Simpan MP untuk Doa Perlindungan dan Ramuan Besar!' },
    { id: 'light', title: 'Cahaya Kembali', summary: 'Bintang Fajar telah bersinar kembali. Lembah Fajar aman!', place: 'Lembah Fajar', tip: 'Lembah Fajar sudah aman. Masih ada tugas kecil Laras dan monster yang bisa ditantang untuk melatih Nara.' }
  ];

  var SIDE_QUESTS = [
    { id: 'request', title: 'Bunga untuk Laras', summary: 'Temui Laras di dekat sumur alun-alun bila ingin membantu.', place: 'Desa Lembah Fajar' },
    { id: 'search', title: 'Mencari Bunga Kunang', summary: 'Cari Bunga Kunang di bagian selatan Hutan Kunang.', place: 'Hutan Kunang — barat daya' },
    { id: 'return', title: 'Kembalikan kepada Laras', summary: 'Kembalikan Bunga Kunang kepada Laras di desa.', place: 'Desa Lembah Fajar' },
    { id: 'done', title: 'Selesai', summary: 'Bunga Kunang sudah kembali ke jendela Laras.', place: 'Desa Lembah Fajar' }
  ];

  /* Jumlah brazier yang sudah menyala, untuk teks langkah 3 yang dinamis. */
  function brazierCount(state) {
    var ids = BF.PROGRESS && BF.PROGRESS.braziers;
    if (!Array.isArray(ids)) ids = ['brazier1', 'brazier2'];
    var flags = state && state.flags ? state.flags : {};
    var n = 0;
    for (var i = 0; i < ids.length; i++) {
      if (flags[ids[i]]) n++;
    }
    return n;
  }

  BF.QUESTS = {
    main: {
      title: 'Petualangan Utama',
      stages: MAIN_QUESTS,
      steps: [
        {
          text: 'Temui Penatua Arsa di alun-alun desa.',
          done: { 'quests.main': { gte: 1 } }
        },
        {
          text: 'Kalahkan Serigala Bayang di Hutan Kunang.',
          done: { 'quests.main': { gte: 2 } }
        },
        {
          text: function (state) {
            return 'Nyalakan dua Percikan Fajar di Kuil Embun. (' + brazierCount(state) + ' / 2)';
          },
          done: {
            any: [
              { 'quests.main': { gte: 3 } },
              { all: [{ 'flags.brazier1': true }, { 'flags.brazier2': true }] }
            ]
          }
        },
        {
          text: 'Hadapi Raja Bayang di ruang terdalam kuil.',
          done: { 'quests.main': { gte: 4 } }
        }
      ]
    },
    side: {
      title: 'Bunga untuk Laras',
      stages: SIDE_QUESTS,
      steps: [
        {
          text: 'Bicara dengan Laras di dekat sumur alun-alun.',
          done: { 'quests.side': { gte: 1 } }
        },
        {
          text: 'Cari Bunga Kunang di barat daya Hutan Kunang.',
          done: { 'quests.side': { gte: 2 } }
        },
        {
          text: 'Kembalikan Bunga Kunang kepada Laras.',
          done: { 'quests.side': { gte: 3 } }
        }
      ],
      note: 'Membantu warga tidak wajib untuk menyelesaikan cerita, tetapi hadiahnya sangat berguna untuk perjalananmu.'
    }
  };

  /* =========================================================
     PANDUAN & PENANDA
     npcMarks: { when, npc, mark } — entri pertama yang cocok per NPC.
     guides: { id, when, target } — urutan prioritas, target dalam piksel.
     ========================================================= */
  BF.GUIDANCE = {
    npcMarks: [
      { when: { 'quests.side': { in: [0, 2] } }, npc: 'laras', mark: 'quest' },
      { when: { 'quests.side': 1 }, npc: 'laras', mark: 'talk' },
      { when: { 'quests.main': 1 }, npc: 'jaya', mark: 'talk' }
    ],
    guides: [
      {
        id: 'main.call',
        when: { 'quests.main': 0 },
        target: { type: 'npc', id: 'arsa', offsetY: -50 }
      },
      {
        id: 'main.forest',
        when: { 'quests.main': 1 },
        target: { type: 'point', map: 'forest', x: 21.8 * TILE, y: 10.4 * TILE }
      },
      {
        id: 'main.brazier1',
        when: { 'quests.main': 2, 'flags.brazier1': false },
        target: { type: 'object', map: 'temple', id: 'brazier1', offsetY: -52 }
      },
      {
        id: 'main.brazier2',
        when: { 'quests.main': 2, 'flags.brazier1': true },
        target: { type: 'object', map: 'temple', id: 'brazier2', offsetY: -52 }
      },
      {
        id: 'main.throne',
        when: { 'quests.main': 3 },
        target: { type: 'point', map: 'temple', x: 13 * TILE, y: 4.55 * TILE }
      },
      {
        id: 'side.flower',
        when: { 'quests.side': 1 },
        target: { type: 'object', map: 'forest', id: 'moonflower', offsetY: -38 }
      },
      {
        id: 'side.laras',
        when: { 'quests.side': 2 },
        target: { type: 'npc', id: 'laras', offsetY: -50 }
      },
      {
        id: 'side.larasPostgame',
        when: { 'quests.side': 0, 'quests.main': { gte: 4 } },
        target: { type: 'npc', id: 'laras', offsetY: -50 }
      }
    ]
  };

  /* =========================================================
     DIALOG NPC
     Array entri: { id, when?, lines:[{who,text}], effects? }.
     Entri pertama yang `when`-nya cocok dipilih; entri terakhir
     tanpa `when` menjadi fallback.
     ========================================================= */
  BF.DIALOGUES = {
    arsa: [
      {
        id: 'arsa.main0',
        when: { 'quests.main': 0 },
        lines: [
          D('arsa', 'Nara! Syukurlah kau datang. Lihat ke utara — Bintang Fajar meredup, dan kabut kelabu mulai turun ke lembah.'),
          D('arsa', 'Sumbernya di Kuil Embun. Kabut itu tumbuh dari luka lama di hati gunung, dan kini menjelma menjadi Raja Bayang.'),
          D('nara', 'Aku sudah membawa lentera ibuku. Apa yang bisa kulakukan?'),
          D('arsa', 'Ambillah Lentera Kunang ini. Cahayanya akan menuntunmu. Pergilah ke Hutan Kunang di sebelah timur desa.'),
          D('arsa', 'Serigala Bayang menjaga jembatan menuju kuil. Kalahkan dia, lalu nyalakan dua Percikan Fajar di ruang utama kuil.'),
          D('arsa', 'Setelah keduanya menyala, gerbang ruang terdalam akan terbuka. Di sanalah Raja Bayang menunggu. Ingat, cahaya kecilmu cukup untuk memulai.'),
          D('nara', 'Aku akan berusaha, Penatua. Lembah Fajar harus bersinar lagi.')
        ],
        effects: [
          { type: 'quest.set', quest: 'main', stage: 1 },
          { type: 'key.add', id: 'lamp' },
          { type: 'item.add', id: 'potion', qty: 1 },
          { type: 'item.add', id: 'tea', qty: 1 },
          { type: 'sfx', name: 'item' },
          { type: 'toast', text: 'Tugas utama diperbarui: Telusuri Hutan Kunang di sebelah timur desa.', tone: 'good' }
        ]
      },
      {
        id: 'arsa.main1',
        when: { 'quests.main': 1 },
        lines: [
          D('arsa', 'Hutan Kunang berada di ujung timur desa. Serigala Bayang berkeliaran di lapangan dekat jembatan tua.'),
          D('arsa', 'Latih dulu keberanianmu melawan penghuni hutan. Kalau tenagamu menipis, beristirahatlah di Mata Air Kunang di selatan hutan.'),
          D('arsa', 'Dan ingat, Nara: bertahan bukan berarti menyerah. Kadang justru di situlah kekuatanmu kembali.')
        ]
      },
      {
        id: 'arsa.main2',
        when: {
          'quests.main': 2,
          // Minimal satu brazier belum menyala.
          any: [
            { not: { 'flags.brazier1': true } },
            { not: { 'flags.brazier2': true } }
          ]
        },
        lines: [
          D('arsa', 'Kau sudah melewati jembatan? Bagus sekali. Dua Percikan Fajar ada di ruang utama Kuil Embun, di kiri dan kanan.'),
          D('arsa', 'Sentuh setiap brazier untuk menyalakannya. Setelah keduanya menyala, kabut di gerbang utara akan tersibak.'),
          D('arsa', 'Kalau kau merasa belum cukup kuat, jangan sungkan melatih diri di hutan. Aku menunggu kabar baikmu.')
        ]
      },
      {
        id: 'arsa.braziersLit',
        when: {
          any: [
            { 'quests.main': 3 },
            {
              all: [
                { 'quests.main': 2 },
                { 'flags.brazier1': true },
                { 'flags.brazier2': true }
              ]
            }
          ]
        },
        lines: [
          D('arsa', 'Aku bisa merasakan cahaya Percikan Fajar sampai ke desa. Bagus, Nara!'),
          D('arsa', 'Gerbang ruang terdalam sudah terbuka. Raja Bayang tidak akan menyerah begitu saja — jaga tenagamu dan jangan lupa bertahan.'),
          D('arsa', 'Percayalah pada lentera itu. Percayalah pada dirimu.')
        ]
      },
      {
        id: 'arsa.postgame',
        lines: [
          D('arsa', 'Lihatlah langit malam, Nara. Bintang Fajar kembali bersinar terang!'),
          D('arsa', 'Seluruh Lembah Fajar berutang budi padamu. Beristirahatlah — dan kalau kau ingin berpetualang lagi, hutan dan kuil masih menyimpan banyak rahasia.'),
          D('nara', 'Terima kasih, Penatua. Aku hanya melakukan apa yang bisa kulakukan.')
        ]
      }
    ],

    laras: [
      {
        id: 'laras.side2',
        when: { 'quests.side': 2 },
        lines: [
          D('laras', 'Nara! Itu... Bunga Kunang?! Kau benar-benar menemukannya!'),
          D('nara', 'Aku menemukannya di barat daya Hutan Kunang, dekat tunggul tua. Bersinar seperti bintang kecil.'),
          D('laras', 'Terima kasih! Aku akan menaruhnya di jendela supaya Ayah bisa melihatnya saat pulang nanti.'),
          D('laras', 'Ini untukmu — tabunganku. Pakai untuk membeli perlengkapan di toko Ratna, ya!')
        ],
        effects: [
          { type: 'key.remove', id: 'moonflower' },
          { type: 'quest.set', quest: 'side', stage: 3 },
          { type: 'gold.add', amount: 40 },
          { type: 'item.add', id: 'potion', qty: 1 },
          { type: 'sfx', name: 'coin' },
          { type: 'toast', text: 'Tugas sampingan selesai! Hadiah: 40 koin & 1 Ramuan Fajar.', tone: 'good' }
        ]
      },
      {
        id: 'laras.side3',
        when: { 'quests.side': 3 },
        lines: [
          D('laras', 'Bunga itu bersinar sampai ke ujung jalan! Penatua bilang itu pertanda baik. Makasih ya, Nara!')
        ]
      },
      {
        id: 'laras.side0',
        when: { 'quests.side': 0 },
        lines: [
          D('laras', 'Nara! Kau mau ke Hutan Kunang, kan? Aku dengar di bagian barat daya hutan ada bunga yang bersinar di malam hari — namanya Bunga Kunang.'),
          D('laras', 'Kalau kau melihatnya, boleh tidak kau ambilkan satu untukku? Ayah sedang sakit, dan katanya cahaya bunga itu bisa menghangatkan hati.'),
          D('nara', 'Tentu. Kalau aku menemukannya, akan kubawa pulang untukmu.')
        ],
        effects: [
          { type: 'quest.set', quest: 'side', stage: 1 },
          { type: 'toast', text: 'Tugas sampingan baru: cari Bunga Kunang di barat daya Hutan Kunang.', tone: 'good' }
        ]
      },
      {
        id: 'laras.side1',
        lines: [
          D('laras', 'Bunga Kunang katanya tumbuh di dekat tunggul tua, di bagian barat daya hutan. Hati-hati, ya, banyak kabut di sana!'),
          D('laras', 'Oh iya, Penatua Arsa sedang mencarimu di alun-alun.')
        ]
      }
    ],

    damar: [
      {
        id: 'damar.main0',
        when: { 'quests.main': 0 },
        lines: [
          D('damar', 'Hutan Kunang itu bukan tempat main-main, Nak. Kabut di dalamnya bisa membuat siapa pun tersesat.'),
          D('damar', 'Kalau kau belum bicara dengan Penatua Arsa, sebaiknya ke sana dulu. Dia menunggumu di alun-alun.')
        ]
      },
      {
        id: 'damar.main1',
        when: { 'quests.main': 1 },
        lines: [
          D('damar', 'Aku mendengar auman dari arah jembatan tua tadi malam. Itu pasti Serigala Bayang.'),
          D('damar', 'Jangan biarkan dia menyerang terus. Kalau nyalimu belum cukup, kembali dan berlatihlah dulu.')
        ]
      },
      {
        id: 'damar.postgame',
        when: { 'quests.main': { gte: 4 } },
        lines: [
          D('damar', 'Gapura ini kembali ramai oleh kabar baik. Terima kasih, Nara. Kau membuat penjagaan ini terasa sia-sia... dalam arti yang baik!'),
          D('damar', 'Hah! Maksudku, aku jadi tak perlu khawatir lagi.')
        ]
      },
      {
        id: 'damar.midgame',
        lines: [
          D('damar', 'Raja Bayang... Aku berharap tak pernah melihatnya bangkit. Tapi kalau kau berani, aku percaya padamu.'),
          D('damar', 'Gapura ini akan selalu terbuka untukmu, Nara.')
        ]
      }
    ],

    wira: [
      {
        id: 'wira.postgame',
        when: { 'quests.main': { gte: 4 } },
        lines: [
          D('wira', 'Wortel-wortelku tumbuh subur lagi! Ambil saja... eh, tapi aku belum sempat memetiknya. Lain kali, ya!')
        ]
      },
      {
        id: 'wira.midgame',
        when: { 'quests.main': { gte: 2 } },
        lines: [
          D('wira', 'Wah, kabut mulai berkurang di ujung timur! Kau yang melakukan itu, Nak Nara?'),
          D('wira', 'Kalau kau ke kuil nanti, titip salam untuk Bintang Fajar, ya. Dia sudah lama menjaga kita.')
        ]
      },
      {
        id: 'wira.default',
        lines: [
          D('wira', 'Kabut malam membuat wortel-wortelku kedinginan. Untung ada lentera Ratna yang selalu menyala.'),
          D('wira', 'Kalau kau ke kuil nanti, titip salam untuk Bintang Fajar, ya.')
        ]
      }
    ],

    jaya: [
      {
        id: 'jaya.main0',
        when: { 'quests.main': 0 },
        lines: [
          D('jaya', 'Kau masih sangat muda untuk masuk sejauh ini. Temui Penatua Arsa di desa dulu, ya. Dia pasti tahu apa yang harus dilakukan.')
        ]
      },
      {
        id: 'jaya.postgame',
        when: { 'quests.main': { gte: 4 } },
        lines: [
          D('jaya', 'Kabut sudah pergi. Aku akhirnya bisa melihat bintang-bintang lagi dari sini. Terima kasih, penjaga lentera.')
        ]
      },
      {
        id: 'jaya.main1',
        when: { 'quests.main': 1 },
        lines: [
          D('jaya', 'Ssst... pelan-pelan. Nama saya Jaya. Saya pengelana yang memilih berhenti di hutan ini.'),
          D('jaya', 'Serigala Bayang menjaga jembatan di sebelah timur. Dia kuat, tapi bukan tak terkalahkan.'),
          D('jaya', 'Dengarkan ini: saat dia menerjang, pakai “Bertahan” untuk meredam serangan dan memulihkan MP. Lalu balas dengan “Sinar”.'),
          D('jaya', 'Kalau tenagamu menipis, beristirahatlah di Mata Air Kunang di selatan. Airnya menghapus lelah dan kabut yang menempel.')
        ]
      },
      {
        id: 'jaya.default',
        lines: [
          D('jaya', 'Jembatan di timur sekarang terbuka. Kuil Embun sudah menunggumu... tapi hati-hati, kabutnya lebih pekat dari yang di sini.'),
          D('jaya', 'Jangan lupa menyalakan kedua Percikan Fajar sebelum menantang Raja Bayang.')
        ]
      }
    ],

    // Dialog susulan setelah kedua Percikan Fajar menyala.
    'brazier.both': [
      {
        id: 'brazier.both',
        lines: [
          D('narrator', 'Dua Percikan Fajar menyala terang. Kabut di gerbang utara kuil tersibak perlahan, membuka jalan menuju ruang terdalam.'),
          D('nara', 'Raja Bayang... Aku datang untuk mengembalikan cahaya Lembah Fajar.')
        ]
      }
    ]
  };

  /* =========================================================
     INTERAKSI OBJEK
     `prompt` boleh string/function atau array {when?,text}.
     `dialogue` berisi entri {when?, lines, effects?}; `effects`
     di level definisi dipakai aksi non-dialog (mis. rest).
     ========================================================= */
  function moonflowerEffects() {
    return [
      { type: 'flag.set', flag: 'moonflowerPicked', value: true },
      { type: 'key.add', id: 'moonflower' },
      {
        when: { 'quests.side': { lt: 2 } },
        then: [{ type: 'quest.set', quest: 'side', stage: 2 }]
      },
      { type: 'sfx', name: 'item' },
      { type: 'toast', text: 'Bunga Kunang didapatkan! Kembalikan kepada Laras di desa.', tone: 'good' }
    ];
  }

  /* Efek menyalakan brazier; `other` adalah brazier yang harus menyala lebih dulu. */
  function brazierEffects(id, other) {
    var otherLit = {};
    otherLit['flags.' + other] = true;
    return [
      { type: 'flag.set', flag: id, value: true },
      { type: 'sfx', name: 'magic' },
      {
        when: otherLit,
        then: [
          { type: 'quest.set', quest: 'main', stage: 3 },
          { type: 'toast', text: 'Kedua Percikan Fajar menyala! Gerbang kabut di utara tersibak.', tone: 'good' },
          { type: 'dialogue', id: 'brazier.both' }
        ],
        else: [
          { type: 'toast', text: 'Percikan Fajar menyala! Satu lagi tersisa.', tone: 'good' }
        ]
      }
    ];
  }

  function brazierPrompt(flag) {
    var lit = {};
    lit['flags.' + flag] = true;
    return [
      { when: lit, text: 'Periksa Percikan Fajar' },
      { text: 'Nyalakan Percikan Fajar' }
    ];
  }

  BF.INTERACTIONS = {
    villageSign: {
      prompt: 'Baca papan nama',
      dialogue: [
        {
          lines: [
            D('narrator', 'Papan nama itu bertuliskan: “DESA LEMBAH FAJAR — Selamat datang, para penjelajah. Semoga lenteramu tetap menyala.”')
          ]
        }
      ]
    },

    forestSign: {
      prompt: 'Baca papan nama',
      dialogue: [
        {
          lines: [
            D('narrator', 'Papan tua yang lapuk bertuliskan: “HUTAN KUNANG — Ikuti cahaya kunang. Jangan menyimpang dari jalan setelah senja.”')
          ]
        }
      ]
    },

    spring: {
      prompt: 'Beristirahat di Mata Air Kunang',
      action: 'rest',
      range: 70,
      effects: [
        { type: 'restore', hp: 'full', mp: 'full' },
        { type: 'sfx', name: 'heal' },
        { type: 'toast', text: 'Tenaga Nara pulih sepenuhnya di Mata Air Kunang.', tone: 'good' }
      ]
    },

    moonflower: {
      prompt: 'Ambil Bunga Kunang',
      visibleWhen: { 'flags.moonflowerPicked': false },
      dialogue: [
        {
          when: { 'quests.side': 1 },
          lines: [
            D('narrator', 'Nara memetik Bunga Kunang yang bersinar lembut. Kelopaknya terasa hangat di ujung jari.'),
            D('nara', 'Ini pasti yang dicari Laras. Semoga bunga ini menghangatkan hati ayahnya.')
          ],
          effects: moonflowerEffects()
        },
        {
          lines: [
            D('narrator', 'Nara memetik Bunga Kunang yang bersinar lembut. Kelopaknya terasa hangat di ujung jari.'),
            D('nara', 'Bunga seindah ini... Mungkin Laras di desa tahu apa kegunaannya.')
          ],
          effects: moonflowerEffects()
        }
      ]
    },

    brazier1: {
      prompt: brazierPrompt('brazier1'),
      dialogue: [
        {
          when: { 'flags.brazier1': true },
          lines: [
            D('narrator', 'Percikan Fajar menyala hangat. Kabut di sekitarnya tidak berani mendekat.')
          ]
        },
        {
          lines: [
            D('narrator', 'Percikan Fajar di sisi kiri masih redup. Nara meletakkan tangannya di atas brazier, dan lentera di tasnya bergetar.'),
            D('nara', 'Menyala, ya... untuk Lembah Fajar!')
          ],
          effects: brazierEffects('brazier1', 'brazier2')
        }
      ]
    },

    brazier2: {
      prompt: brazierPrompt('brazier2'),
      dialogue: [
        {
          when: { 'flags.brazier2': true },
          lines: [
            D('narrator', 'Percikan Fajar menyala hangat. Kabut di sekitarnya tidak berani mendekat.')
          ]
        },
        {
          lines: [
            D('narrator', 'Percikan Fajar di sisi kanan masih redup. Nara meletakkan tangannya di atas brazier, dan lentera di tasnya bergetar.'),
            D('nara', 'Menyala, ya... untuk Lembah Fajar!')
          ],
          effects: brazierEffects('brazier2', 'brazier1')
        }
      ]
    },

    throne: {
      prompt: 'Periksa singgasana',
      dialogue: [
        {
          when: { 'defeated.raja': true },
          lines: [
            D('narrator', 'Singgasana itu kini sunyi. Kabut yang dulu berpusar di sekelilingnya telah lenyap, digantikan udara pagi yang segar.')
          ]
        },
        {
          lines: [
            D('narrator', 'Sebuah singgasana batu berdiri di ujung ruangan. Sisa-sisa kabut tipis masih menempel di sandarannya.')
          ]
        }
      ]
    }
  };

})();
