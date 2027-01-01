import test from 'node:test';
import assert from 'node:assert/strict';
import { bootPure } from './pure-runtime.mjs';

function plain(value) {
  return JSON.parse(JSON.stringify(value));
}

function objectOf(map, id) {
  return map.objects.find((o) => o.id === id);
}

test('Validasi konten tidak menemukan referensi putus', () => {
  const BF = bootPure();
  assert.deepEqual(plain(BF.Validation.validate()), []);
});

test('questView menghasilkan tahap, langkah, badge, dan progres yang benar', () => {
  const BF = bootPure();
  let state = BF.State.create();
  let main = BF.Story.questView('main', state);
  let side = BF.Story.questView('side', state);

  assert.equal(main.title, 'Panggilan di Alun-Alun');
  assert.equal(main.stageIndex, 0);
  assert.equal(main.stageCount, 5);
  assert.equal(main.badge, 'LANGKAH 1 / 4');
  assert.equal(main.progressLabel, '1 / 4');
  assert.equal(main.steps.length, 4);
  assert.equal(main.steps[2].text, 'Nyalakan dua Percikan Fajar di Kuil Embun. (0 / 2)');
  assert.equal(side.title, 'Bunga untuk Laras');
  assert.equal(side.badge, 'OPSIONAL');
  assert.equal(side.steps.length, 3);
  assert.match(side.note, /Membantu warga tidak wajib/);

  state.flags.brazier1 = true;
  state.flags.brazier2 = true;
  state.quests.main = 3;
  main = BF.Story.questView('main', state);
  assert.equal(main.title, 'Singgasana Bayang');
  assert.equal(main.badge, 'LANGKAH 4 / 4');
  assert.equal(main.progressLabel, '4 / 4');
  assert.deepEqual(plain(main.steps.map((s) => s.done)), [true, true, true, false]);
  assert.equal(main.steps[2].text, 'Nyalakan dua Percikan Fajar di Kuil Embun. (2 / 2)');

  state.quests.main = 4;
  state.quests.side = 3;
  main = BF.Story.questView('main', state);
  side = BF.Story.questView('side', state);
  assert.equal(main.badge, 'SELESAI');
  assert.equal(main.title, 'Cahaya Kembali');
  assert.equal(side.badge, 'SELESAI');
  assert.equal(side.title, 'Selesai');
  assert.ok(main.steps.every((s) => s.done));
});

test('getGuidance mengikuti tahap utama, side quest, dan penanda NPC', () => {
  const BF = bootPure();
  const state = BF.State.create();
  const T = BF.TILE;
  let g = BF.Story.getGuidance(state);

  assert.equal(g.guide.map, 'village');
  assert.equal(g.guide.targetNpc, 'arsa');
  assert.equal(g.marks.laras, 'quest');
  assert.equal('arsa' in g.marks, false);

  state.quests.main = 1;
  g = BF.Story.getGuidance(state);
  assert.equal(g.guide.map, 'forest');
  assert.equal(g.guide.x, 21.8 * T);
  assert.equal(g.guide.y, 10.4 * T);
  assert.equal(g.marks.jaya, 'talk');
  assert.equal(g.marks.laras, 'quest');

  state.quests.main = 2;
  g = BF.Story.getGuidance(state);
  assert.equal(g.guide.map, 'temple');
  assert.equal(g.guide.x, 6.5 * T);
  assert.equal(g.guide.y, 9.64 * T - 52);
  state.flags.brazier1 = true;
  g = BF.Story.getGuidance(state);
  assert.equal(g.guide.x, 19.5 * T);
  assert.equal(g.guide.y, 9.64 * T - 52);

  state.quests.main = 3;
  g = BF.Story.getGuidance(state);
  assert.equal(g.guide.map, 'temple');
  assert.equal(g.guide.x, 13 * T);
  assert.equal(g.guide.y, 4.55 * T);
  assert.equal('jaya' in g.marks, false);

  state.quests.main = 4;
  state.quests.side = 0;
  g = BF.Story.getGuidance(state);
  assert.equal(g.guide.targetNpc, 'laras');
  assert.equal('laras' in g.marks, false);

  state.quests.side = 1;
  g = BF.Story.getGuidance(state);
  assert.equal(g.guide.map, 'forest');
  assert.equal(g.guide.x, 5.5 * T);
  assert.equal(g.guide.y, 17.32 * T - 38);
  assert.equal(g.marks.laras, 'talk');

  state.quests.side = 2;
  g = BF.Story.getGuidance(state);
  assert.equal(g.guide.targetNpc, 'laras');
  assert.equal('laras' in g.marks, false);
});

test('resolveNpc: toko Ratna dan dialog Arsa mengubah state lewat efek', () => {
  const BF = bootPure();
  const state = BF.State.create();

  const ratna = BF.Story.resolveNpc('ratna', state);
  assert.equal(ratna.kind, 'shop');
  assert.equal(ratna.shopId, 'ratna');
  assert.equal(ratna.prompt, 'Bicara dengan Ratna');

  const arsa = BF.Story.resolveNpc('arsa', state);
  assert.equal(arsa.kind, 'dialogue');
  assert.equal(arsa.lines.length, 7);
  assert.equal(arsa.lines[0].who, 'arsa');
  const events = BF.Effects.apply(state, arsa.effects);
  assert.equal(state.quests.main, 1);
  assert.deepEqual(plain(state.keyItems), ['lamp']);
  assert.equal(state.inventory.potion, 4);
  assert.equal(state.inventory.tea, 2);
  assert.ok(plain(events).some((e) => e.type === 'toast' && /Hutan Kunang/.test(e.text)));
  assert.ok(plain(events).some((e) => e.type === 'sfx' && e.name === 'item'));

  const arsa2 = BF.Story.resolveNpc('arsa', state);
  assert.match(arsa2.lines[0].text, /Hutan Kunang berada di ujung timur desa/);

  state.quests.main = 3;
  const arsa3 = BF.Story.resolveNpc('arsa', state);
  assert.match(arsa3.lines[0].text, /Aku bisa merasakan cahaya Percikan Fajar/);
  state.quests.main = 4;
  const arsa4 = BF.Story.resolveNpc('arsa', state);
  assert.match(arsa4.lines[0].text, /Bintang Fajar kembali bersinar terang/);
});

test('resolveNpc: dialog Laras memberi hadiah sekali dan side quest maju', () => {
  const BF = bootPure();
  const state = BF.State.create();
  let res = BF.Story.resolveNpc('laras', state);
  assert.match(res.lines[0].text, /Kau mau ke Hutan Kunang/);
  BF.Effects.apply(state, res.effects);
  assert.equal(state.quests.side, 1);

  state.quests.side = 2;
  BF.Inventory.addKey(state, 'moonflower');
  state.player.gold = 25;
  res = BF.Story.resolveNpc('laras', state);
  const events = BF.Effects.apply(state, res.effects);
  assert.equal(state.quests.side, 3);
  assert.equal(state.keyItems.includes('moonflower'), false);
  assert.equal(state.player.gold, 65);
  assert.equal(state.inventory.potion, 4);
  assert.ok(plain(events).some((e) => e.type === 'sfx' && e.name === 'coin'));
  assert.ok(plain(events).some((e) => e.type === 'toast' && /Hadiah: 40 koin/.test(e.text)));
});

test('objek papan, mata air, bunga, brazier, dan singgasana bekerja dari data', () => {
  const BF = bootPure();
  const state = BF.State.create();
  const maps = BF.World.prepare();
  const village = maps.village;
  const forest = maps.forest;
  const temple = maps.temple;

  const sign = BF.Story.resolveObject(objectOf(village, 'villageSign'), state);
  assert.equal(sign.kind, 'dialogue');
  assert.equal(sign.prompt, 'Baca papan nama');
  assert.equal(sign.lines[0].who, 'narrator');
  assert.match(sign.lines[0].text, /DESA LEMBAH FAJAR/);

  const springObj = objectOf(forest, 'spring');
  const spring = BF.Story.resolveObject(springObj, state);
  assert.equal(spring.kind, 'rest');
  assert.equal(spring.prompt, 'Beristirahat di Mata Air Kunang');
  assert.equal(spring.range, 70);
  state.player.hp = 10;
  state.player.mp = 1;
  BF.Effects.apply(state, spring.effects);
  assert.equal(state.player.hp, state.player.maxHp);
  assert.equal(state.player.mp, state.player.maxMp);

  state.quests.side = 1;
  state.player.gold = 0;
  const flowerObj = objectOf(forest, 'moonflower');
  let flower = BF.Story.resolveObject(flowerObj, state);
  assert.equal(flower.prompt, 'Ambil Bunga Kunang');
  assert.match(flower.lines[1].text, /Ini pasti yang dicari Laras/);
  let events = BF.Effects.apply(state, flower.effects);
  assert.equal(state.flags.moonflowerPicked, true);
  assert.equal(state.keyItems.includes('moonflower'), true);
  assert.equal(state.quests.side, 2);
  assert.ok(plain(events).some((e) => e.type === 'sfx' && e.name === 'item'));
  assert.equal(BF.Story.resolveObject(flowerObj, state), null);

  state.quests.main = 2;
  state.flags.brazier1 = false;
  state.flags.brazier2 = false;
  const left = objectOf(temple, 'brazier1');
  const right = objectOf(temple, 'brazier2');
  let b = BF.Story.resolveObject(left, state);
  assert.equal(b.prompt, 'Nyalakan Percikan Fajar');
  assert.match(b.lines[0].text, /sisi kiri masih redup/);
  events = BF.Effects.apply(state, b.effects);
  assert.equal(state.flags.brazier1, true);
  assert.equal(state.quests.main, 2);
  assert.deepEqual(plain(events).map((e) => e.type), ['sfx', 'toast']);
  assert.equal(BF.Story.resolveObject(left, state).prompt, 'Periksa Percikan Fajar');
  assert.match(BF.Story.resolveObject(left, state).lines[0].text, /menyala hangat/);

  b = BF.Story.resolveObject(right, state);
  assert.match(b.lines[0].text, /sisi kanan masih redup/);
  events = BF.Effects.apply(state, b.effects);
  assert.equal(state.flags.brazier2, true);
  assert.equal(state.quests.main, 3);
  assert.deepEqual(plain(events).map((e) => e.type), ['sfx', 'toast', 'dialogue']);
  assert.equal(events[2].id, 'brazier.both');
  const follow = BF.Story.resolveKey('brazier.both', state);
  assert.equal(follow.lines.length, 2);
  assert.match(follow.lines[0].text, /Dua Percikan Fajar menyala terang/);

  const throneObj = temple.objects.find((o) => o.type === 'throne');
  state.defeated.raja = true;
  const emptyThrone = BF.Story.resolveObject(throneObj, state);
  assert.match(emptyThrone.lines[0].text, /Singgasana itu kini sunyi/);
  state.defeated.raja = false;
  assert.match(BF.Story.resolveObject(throneObj, state).lines[0].text, /Sebuah singgasana batu/);
});
