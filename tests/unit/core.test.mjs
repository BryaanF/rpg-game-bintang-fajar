import test from 'node:test';
import assert from 'node:assert/strict';
import { loadRuntime, createStorage } from './loader.mjs';

const CORE = [
  'js/config.js',
  'js/core/util.js',
  'js/core/rules.js',
  'js/data/items.js',
  'js/data/enemies.js',
  'js/data/world.js',
  'js/systems/quests.js',
  'js/systems/inventory.js',
  'js/core/state.js'
];

function boot(storage = null) {
  return loadRuntime(CORE, { storage });
}

// Objek dari sandbox vm berasal dari realm lain; samakan dulu sebelum deepEqual.
function plain(value) {
  return JSON.parse(JSON.stringify(value));
}

test('config memuat konstanta mesin dan nilai awal yang konsisten', () => {
  const BF = boot();
  assert.equal(BF.Config.TILE, 32);
  assert.equal(BF.Config.VIEW_W, 640);
  assert.equal(BF.Config.SAVE_VERSION, 2);
  assert.equal(BF.SAVE_KEY, 'bintangFajar_save_v1');
  assert.equal(BF.xpToNext(1), 30);
  assert.equal(BF.FORMULA.prayerHeal, 0.22);
  assert.equal(BF.PROGRESS.quests.main, 0);
  assert.equal(BF.PROGRESS.inventory.potion, 3);
});

test('Rules mengevaluasi kondisi, operator, kombinasi, dan teks', () => {
  const BF = boot();
  const state = {
    quests: { main: 2, side: 1 },
    flags: { brazier1: true, moonflowerPicked: false },
    player: { lvl: 4 }
  };

  assert.equal(BF.Rules.test(undefined, state), true);
  assert.equal(BF.Rules.test({ 'quests.main': 2 }, state), true);
  assert.equal(BF.Rules.test({ 'quests.main': { gte: 3 } }, state), false);
  assert.equal(BF.Rules.test({ 'quests.main': { in: [1, 2] } }, state), true);
  assert.equal(BF.Rules.test({ 'quests.main': { nin: [1, 2] } }, state), false);
  assert.equal(BF.Rules.test({ 'flags.brazier1': true, 'quests.side': { lt: 2 } }, state), true);
  assert.equal(BF.Rules.test({ all: [{ 'flags.brazier1': true }, { 'flags.moonflowerPicked': true }] }, state), false);
  assert.equal(BF.Rules.test({ any: [{ 'flags.moonflowerPicked': true }, { 'flags.brazier1': true }] }, state), true);
  assert.equal(BF.Rules.test({ not: { 'quests.main': 2 } }, state), false);
  assert.equal(BF.Rules.test({ 'flags.moonflowerPicked': false }, state), true);

  const picked = BF.Rules.select(
    [{ id: 'two', when: { 'quests.main': 2 } }, { id: 'fallback' }],
    state
  );
  assert.equal(picked.id, 'two');
  assert.equal(BF.Rules.select([{ id: 'fallback' }], state).id, 'fallback');
  assert.equal(BF.Rules.resolveText('Langkah {quests.main}', state), 'Langkah 2');
  assert.equal(BF.Rules.resolveText((s) => 'Lv ' + s.player.lvl, state), 'Lv 4');
});

test('Effects menerapkan perubahan state, kondisional, dan event presentasi', () => {
  const BF = boot();
  const state = BF.State.create();
  const events = BF.Effects.apply(state, [
    { type: 'item.add', id: 'potion', qty: 2 },
    { type: 'item.remove', id: 'tea', qty: 1 },
    { type: 'key.add', id: 'lamp' },
    { type: 'gold.add', amount: 40 },
    { type: 'restore', hp: 10, mp: 'full' },
    { type: 'flag.set', flag: 'brazier1', value: true },
    {
      when: { 'flags.brazier1': true },
      then: [{ type: 'flag.set', flag: 'brazier2', value: true }],
      else: [{ type: 'gold.add', amount: 999 }]
    },
    { type: 'toast', text: 'Selesai.', tone: 'good', delay: 1300 },
    { type: 'sfx', name: 'item' },
    { type: 'dialogue', id: 'brazier.both' }
  ]);

  assert.equal(state.inventory.potion, 5);
  assert.equal(state.inventory.tea, undefined);
  assert.deepEqual(plain(state.keyItems), ['lamp']);
  assert.equal(state.player.gold, 65);
  assert.equal(state.player.hp, 64);
  assert.equal(state.player.mp, 26);
  assert.equal(state.flags.brazier1, true);
  assert.equal(state.flags.brazier2, true);
  assert.deepEqual(plain(events), [
    { type: 'toast', text: 'Selesai.', tone: 'good', delay: 1300 },
    { type: 'sfx', name: 'item' },
    { type: 'dialogue', id: 'brazier.both' }
  ]);
});

test('State.create menghasilkan save v2 default tanpa field lama', () => {
  const BF = boot();
  const state = BF.State.create();
  assert.equal(state.version, 2);
  assert.equal(state.player.hp, 64);
  assert.equal(state.player.gold, 25);
  assert.deepEqual(plain(state.quests), { main: 0, side: 0 });
  assert.deepEqual(plain(state.inventory), { potion: 3, tea: 1 });
  assert.deepEqual(plain(state.equipment), { weapon: null, armor: null });
  assert.equal(state.map, 'village');
  assert.equal(state.completed, false);
  assert.equal('mainQuest' in state, false);
  assert.equal('sideQuest' in state, false);
  assert.equal('litPillars' in state, false);
});

test('State memigrasikan save v1 ke skema quest baru dan menghitung brazier', () => {
  const BF = boot();
  const v1 = {
    version: 1,
    player: { lvl: 5, xp: 203, maxHp: 104, hp: 88, maxMp: 46, mp: 34, atk: 20, def: 9, gold: 118 },
    inventory: { potion: 5, tea: 2, hipotion: 1 },
    equipment: { weapon: 'stick', armor: 'cloak' },
    keyItems: ['lamp', 'embun'],
    mainQuest: 2,
    sideQuest: 1,
    litPillars: 2,
    flags: { moonflowerPicked: false, brazier1: true, brazier2: true },
    defeated: { serigala: true, raja: false },
    completed: false,
    map: 'temple',
    px: 416,
    py: 298,
    dir: 0,
    playTime: 640,
    stats: { battles: 12, wins: 10, coinsEarned: 130, steps: 3000 },
    savedAt: 123
  };
  const state = BF.State.normalize(v1);
  assert.equal(state.version, 2);
  assert.equal('mainQuest' in state, false);
  assert.equal('sideQuest' in state, false);
  assert.equal('litPillars' in state, false);
  assert.equal(state.quests.main, 3, 'dua brazier menyala memajukan tahap ke Singgasana Bayang');
  assert.equal(state.quests.side, 1);
  assert.equal(state.keyItems.includes('embun'), true);
  assert.equal(state.map, 'temple');
  assert.equal(state.player.lvl, 5);
  assert.equal(state.completed, false);

  const finished = BF.State.normalize({
    ...v1, mainQuest: 4, completed: false, defeated: { serigala: true, raja: true }
  });
  assert.equal(finished.quests.main, 4);
  assert.equal(finished.completed, true);
});

test('State menormalkan field rusak dan tetap memuat save yang map-nya tak dikenal', () => {
  const BF = boot();
  const state = BF.State.normalize({
    version: 2,
    player: { lvl: 99, xp: -5, hp: 999, maxHp: 50, mp: -2, maxMp: 20, atk: 0, def: -3, gold: -8 },
    inventory: { potion: 1000, tea: -1, bogus: 2 },
    equipment: { weapon: 'cloak', armor: 'stick' },
    keyItems: ['lamp', 'lamp', 'bogus'],
    quests: { main: 2, side: -3, extra: 7 },
    flags: { brazier1: 'yes', customFlag: true },
    defeated: { raja: true, customBoss: true },
    map: 'nowhere',
    px: 99999,
    py: -10,
    dir: 9,
    playTime: -1,
    stats: { battles: -1, wins: 2.8, coinsEarned: 'x', steps: -4 },
    savedAt: 'x'
  });

  assert.equal(state.player.lvl, 10);
  assert.equal(state.player.xp, 0);
  assert.equal(state.player.maxHp, 50);
  assert.equal(state.player.hp, 50);
  assert.equal(state.player.mp, 0);
  assert.equal(state.player.atk, 1);
  assert.equal(state.player.def, 0);
  assert.equal(state.player.gold, 0);
  assert.deepEqual(plain(state.inventory), { potion: 99 });
  assert.deepEqual(plain(state.equipment), { weapon: null, armor: null });
  assert.deepEqual(plain(state.keyItems), ['lamp']);
  assert.equal(state.quests.main, 2);
  assert.equal(state.quests.side, 0);
  assert.equal('extra' in state.quests, false);
  assert.equal(state.flags.brazier1, false);
  assert.equal(state.flags.customFlag, true);
  assert.equal(state.defeated.raja, true);
  assert.equal(state.defeated.customBoss, true);
  assert.equal(state.map, 'village');
  assert.equal(state.px, 30 * 32 - 20);
  assert.equal(state.py, 20);
  assert.equal(state.dir, 0);
  assert.equal(state.playTime, 0);
  assert.deepEqual(plain(state.stats), { battles: 0, wins: 2, coinsEarned: 0, steps: 0 });
  assert.equal(state.savedAt, null);
});

test('State.read/write/remove memakai localStorage dengan aman', () => {
  const storage = createStorage();
  const BF = boot(storage);
  const state = BF.State.create();
  state.player.hp = 30;

  assert.equal(BF.State.read(), null);
  assert.equal(BF.State.write(state), true);
  const raw = JSON.parse(storage.getItem('bintangFajar_save_v1'));
  assert.equal(raw.version, 2);
  assert.deepEqual(raw.quests, { main: 0, side: 0 });
  const loaded = BF.State.read();
  assert.equal(loaded.player.hp, 30);

  storage.setItem('bintangFajar_save_v1', '{rusak');
  assert.equal(BF.State.read(), null);
  storage.setItem('bintangFajar_save_v1', JSON.stringify({ version: 1, player: state.player, mainQuest: 1 }));
  assert.equal(BF.State.read().quests.main, 1);

  assert.equal(BF.State.remove(), true);
  assert.equal(storage.getItem('bintangFajar_save_v1'), null);
});

test('Inventory menangani tumpukan, penggunaan, perlengkapan, dan toko', () => {
  const BF = boot();
  const state = BF.State.create();

  assert.equal(BF.Inventory.add(state, 'potion', 200), 96);
  assert.equal(state.inventory.potion, 99);
  assert.equal(BF.Inventory.remove(state, 'potion', 3), 3);
  assert.equal(state.inventory.potion, 96);

  assert.equal(BF.Inventory.canUse(state, 'potion', 'menu').ok, false);
  assert.equal(BF.Inventory.canUse(state, 'potion', 'menu').reason, 'hp-full');
  state.player.hp = 20;
  assert.equal(BF.Inventory.canUse(state, 'potion', 'menu').ok, true);
  const used = BF.Inventory.use(state, 'potion', 'menu');
  assert.equal(used.ok, true);
  assert.equal(used.hp, 35);
  assert.equal(state.player.hp, 55);
  assert.equal(state.inventory.potion, 95);

  state.player.mp = 5;
  const tea = BF.Inventory.use(state, 'tea', 'menu');
  assert.equal(tea.ok, true);
  assert.equal(tea.mp, 14);
  assert.equal(state.player.mp, 19);

  assert.equal(BF.Inventory.canUse(state, 'potion', 'battle').ok, true);
  assert.equal(BF.Inventory.quickBattleItem(), 'potion');

  state.inventory.stick = 1;
  state.inventory.cloak = 1;
  const eq = BF.Inventory.equip(state, 'stick');
  assert.equal(eq.ok, true);
  assert.equal(state.equipment.weapon, 'stick');
  assert.equal(state.inventory.stick, undefined);
  assert.equal(BF.Inventory.bonuses(state).atk, 4);
  BF.Inventory.equip(state, 'cloak');
  assert.deepEqual(plain(BF.Inventory.bonuses(state)), { atk: 4, def: 3 });
  state.inventory.stick = 1;
  const swap = BF.Inventory.equip(state, 'stick');
  assert.equal(swap.ok, true);
  assert.equal(swap.old, 'stick');
  assert.equal(state.inventory.stick, 1, 'perlengkapan lama kembali ke tas');

  const beforeGold = state.player.gold;
  const buy = BF.Inventory.buy(state, 'ratna', 'potion');
  assert.equal(buy.ok, true);
  assert.equal(state.player.gold, beforeGold - 12);
  assert.equal(BF.Inventory.buy(state, 'ratna', 'tidak-ada').ok, false);
  state.player.gold = 0;
  assert.equal(BF.Inventory.buy(state, 'ratna', 'stick').reason, 'gold');
  assert.deepEqual(plain(BF.Inventory.shopItemIds('ratna')), ['potion', 'tea', 'hipotion', 'stick', 'cloak']);
});
