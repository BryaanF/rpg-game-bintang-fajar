/* =========================================================
   BINTANG FAJAR — item, perlengkapan, toko, dan benda penting
   Tambah item di BF.ITEMS; perilaku item dijelaskan lewat `use`
   dan `modifiers`, bukan lewat cabang ID di game.js.
   ========================================================= */
(function () {
  'use strict';

  var BF = (window.BF = window.BF || {});

  BF.EQUIPMENT_SLOTS = {
    weapon: { label: 'Senjata', icon: '#i-stick', emptyName: 'Tongkat Kayu Sederhana' },
    armor: { label: 'Zirah', icon: '#i-armor', emptyName: 'Jubah Penjaga Lama' }
  };

  BF.ITEMS = {
    potion: {
      name: 'Ramuan Fajar', kind: 'Konsumsi', category: 'consumable', icon: '#i-potion',
      desc: 'Racikan herbal hangat berkilau keemasan. Memulihkan 35 HP.',
      price: 12,
      use: {
        contexts: ['menu', 'battle'],
        battleLog: 'Nara menenggak {name}. Tenaganya pulih {hp} HP!',
        effects: [{ type: 'restore', hp: 35 }]
      }
    },
    tea: {
      name: 'Teh Hangat', kind: 'Konsumsi', category: 'consumable', icon: '#i-tea',
      desc: 'Seduhan daun kunang yang menenangkan. Memulihkan 14 MP.',
      price: 15,
      use: {
        contexts: ['menu'],
        effects: [{ type: 'restore', mp: 14 }]
      }
    },
    hipotion: {
      name: 'Ramuan Besar', kind: 'Konsumsi', category: 'consumable', icon: '#i-potion',
      desc: 'Ramuan pekat untuk luka berat. Memulihkan 75 HP.',
      price: 28,
      use: {
        contexts: ['menu'],
        effects: [{ type: 'restore', hp: 75 }]
      }
    },
    stick: {
      name: 'Tongkat Bintang', kind: 'Senjata', category: 'equipment', icon: '#i-stick',
      desc: 'Tongkat kayu berukir bintang. ATK +4 selama diperlengkapi.',
      price: 48, slot: 'weapon', modifiers: { atk: 4 }
    },
    cloak: {
      name: 'Jubah Fajar', kind: 'Zirah', category: 'equipment', icon: '#i-armor',
      desc: 'Jubah tenun tebal berjahit emas. DEF +3 selama diperlengkapi.',
      price: 42, slot: 'armor', modifiers: { def: 3 }
    }
  };

  // Toko adalah data: menambah toko/barang tidak perlu mengubah logika UI.
  BF.SHOPS = {
    ratna: {
      name: 'Toko Ratna',
      items: ['potion', 'tea', 'hipotion', 'stick', 'cloak']
    }
  };

  BF.KEY_ITEMS = {
    lamp: {
      name: 'Lentera Kunang', icon: '#i-key',
      desc: 'Lentera pemberian Penatua Arsa. Cahayanya hangat dan tidak mudah padam oleh kabut.'
    },
    embun: {
      name: 'Embun Fajar', icon: '#i-star',
      desc: 'Tetesan cahaya yang tertinggal saat Serigala Bayang melarut bersama kabutnya.'
    },
    moonflower: {
      name: 'Bunga Kunang', icon: '#i-flower',
      desc: 'Bunga kecil yang bersinar lembut di kegelapan hutan. Laras menunggu bunga ini.'
    }
  };
})();
