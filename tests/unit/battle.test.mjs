import test from 'node:test';
import assert from 'node:assert/strict';
import { bootPure } from './pure-runtime.mjs';

function plain(value) {
  return JSON.parse(JSON.stringify(value));
}

function rolls(...values) {
  let i = 0;
  return () => (i < values.length ? values[i++] : 0.5);
}

test('Battle.create menyiapkan pertarungan dari data musuh', () => {
  const BF = bootPure();
  const state = BF.State.create();
  const b = BF.Battle.create(state, 'serigala', { boss: true });

  assert.equal(b.enemyId, 'serigala');
  assert.equal(b.def.name, 'Serigala Bayang');
  assert.equal(b.enemy.hp, 98);
  assert.equal(b.enemy.maxHp, 98);
  assert.equal(b.playerAtk, 12);
  assert.equal(b.playerDef, 5);
  assert.equal(b.enemyScale, 4.1);
  assert.equal(b.busy, true);
  assert.equal(b.over, false);
  assert.equal(state.stats.battles, 1);
  assert.equal(b.opts.boss, true);
  assert.equal(BF.Battle.create(state, 'tidak-ada'), null);
  assert.equal(state.stats.battles, 1);
});

test('canAct membatasi aksi berdasarkan giliran, MP, dan item', () => {
  const BF = bootPure();
  const state = BF.State.create();
  const b = BF.Battle.create(state, 'semak');
  assert.equal(BF.Battle.canAct(state, b, 'attack').reason, 'busy');
  b.busy = false;
  assert.equal(BF.Battle.canAct(state, b, 'attack').ok, true);
  assert.equal(BF.Battle.canAct(state, b, 'flee').ok, true);
  state.player.mp = 3;
  assert.equal(BF.Battle.canAct(state, b, 'sinar').reason, 'mp');
  assert.equal(BF.Battle.canAct(state, b, 'doa').reason, 'mp');
  state.player.hp = 20;
  assert.equal(BF.Battle.canAct(state, b, 'item').ok, true);
  state.inventory.potion = 0;
  assert.equal(BF.Battle.canAct(state, b, 'item').reason, 'item');
  b.over = true;
  assert.equal(BF.Battle.canAct(state, b, 'attack').reason, 'over');
});

test('serangan biasa dan kritis menghitung damage, fase, dan event dengan benar', () => {
  const BF = bootPure();
  const state = BF.State.create();
  let b = BF.Battle.create(state, 'semak');
  b.busy = false;
  let res = BF.Battle.playerAction(state, b, 'attack', rolls(0.5, 0));
  assert.equal(res.ok, true);
  assert.equal(b.enemy.hp, 16);
  assert.equal(b.busy, true);
  assert.equal(res.log, 'Nara mengayunkan tongkatnya!');
  assert.deepEqual(plain(res.sfx), ['hit']);
  assert.equal(res.popups[0].text, '-10');
  assert.deepEqual(plain(res.next), { type: 'enemy', delay: 760 });
  assert.equal(b.fx.enemyFlash, 1);
  assert.equal(b.fx.enemyShake, 1);

  const critState = BF.State.create();
  b = BF.Battle.create(critState, 'semak');
  b.busy = false;
  res = BF.Battle.playerAction(critState, b, 'attack', rolls(0, 0));
  assert.equal(b.enemy.hp, 11);
  assert.match(res.log, /serangan kritis/);
  assert.deepEqual(plain(res.sfx), ['crit']);
  assert.equal(res.popups[0].text, 'Kritis! -15');

  const wolfState = BF.State.create();
  b = BF.Battle.create(wolfState, 'serigala');
  b.busy = false;
  b.enemy.hp = 40;
  res = BF.Battle.playerAction(wolfState, b, 'attack', rolls(0.5, 0.5));
  assert.equal(b.enemy.enraged, true);
  assert.equal(b.enemy.atk, 16);
  assert.match(b.pendingLine, /semakin buas/);
  assert.deepEqual(plain(res.popups).map((p) => p.text), ['-9', 'MENGAMUK!']);
  assert.deepEqual(plain(res.sfx), ['hit', 'guard']);
  assert.match(BF.Battle.prepareEnemyTurn(b), /semakin buas/);
  assert.equal(b.pendingLine, null);
  assert.equal(BF.Battle.prepareEnemyTurn(b), null);
});

test('Sinar, Doa, Bertahan, dan Ramuan menerapkan efek dan jadwal giliran', () => {
  const BF = bootPure();
  let state = BF.State.create();
  let b = BF.Battle.create(state, 'semak');
  b.busy = false;
  state.player.mp = 10;
  let res = BF.Battle.playerAction(state, b, 'sinar', rolls(0));
  assert.equal(res.ok, true);
  assert.equal(state.player.mp, 3);
  assert.equal(b.enemy.hp, 8);
  assert.deepEqual(plain(res.next), { type: 'enemy', delay: 760 });
  assert.match(res.log, /Sinar Fajar menyambar musuh/);

  state.player.mp = 2;
  b.busy = false;
  res = BF.Battle.playerAction(state, b, 'sinar', rolls(0));
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'mp');
  assert.match(res.log, /MP tidak cukup untuk melepaskan Sinar/);
  assert.equal(b.busy, false);
  assert.equal(b.enemy.hp, 8);

  state = BF.State.create();
  b = BF.Battle.create(state, 'semak');
  b.busy = false;
  state.player.hp = 40;
  state.player.mp = 10;
  res = BF.Battle.playerAction(state, b, 'doa', rolls());
  assert.equal(state.player.hp, 54);
  assert.equal(state.player.mp, 3);
  assert.equal(b.prayer, true);
  assert.equal(res.popups[0].text, '+14');
  assert.deepEqual(plain(res.next), { type: 'enemy', delay: 840 });

  state.player.mp = 0;
  b.busy = false;
  res = BF.Battle.playerAction(state, b, 'guard', rolls());
  assert.equal(state.player.mp, 6);
  assert.equal(b.guard, true);
  assert.equal(res.popups[0].text, '+6 MP');
  assert.deepEqual(plain(res.next), { type: 'enemy', delay: 720 });

  state = BF.State.create();
  b = BF.Battle.create(state, 'semak');
  b.busy = false;
  state.player.hp = 20;
  state.inventory.potion = 2;
  res = BF.Battle.playerAction(state, b, 'item', rolls());
  assert.equal(res.ok, true);
  assert.equal(state.player.hp, 55);
  assert.equal(state.inventory.potion, 1);
  assert.match(res.log, /Nara menenggak Ramuan Fajar/);
  assert.equal(res.popups[0].text, '+35');
  assert.deepEqual(plain(res.next), { type: 'enemy', delay: 840 });

  state.player.hp = state.player.maxHp;
  b.busy = false;
  res = BF.Battle.playerAction(state, b, 'item', rolls());
  assert.equal(res.ok, false);
  assert.match(res.log, /HP Nara masih penuh/);
  assert.equal(state.inventory.potion, 1);
});

test('Kabur: musuh biasa bisa dilewati, bos tidak bisa dikabur', () => {
  const BF = bootPure();
  const state = BF.State.create();
  let b = BF.Battle.create(state, 'semak');
  b.busy = false;
  let res = BF.Battle.playerAction(state, b, 'flee', rolls(0.1));
  assert.equal(res.ok, true);
  assert.deepEqual(plain(res.next), { type: 'flee', delay: 760 });
  assert.equal(b.busy, true);

  b = BF.Battle.create(state, 'serigala', { boss: true });
  b.busy = false;
  res = BF.Battle.playerAction(state, b, 'flee', rolls(0.1));
  assert.equal(res.ok, false);
  assert.match(res.log, /Tidak ada jalan mundur/);
  assert.equal(b.busy, false);
});

test('serangan musuh menghormati guard/prayer, special, drain MP, dan defeat', () => {
  const BF = bootPure();
  const state = BF.State.create();
  let b = BF.Battle.create(state, 'serigala');
  b.guard = true;
  b.prayer = true;
  b.enemy.turns = 2;
  state.player.mp = 20;
  let res = BF.Battle.enemyAttack(state, b, rolls(0.5));
  assert.equal(res.playerDefeated, false);
  assert.equal(state.player.hp, 60);
  assert.equal(state.player.mp, 20);
  assert.equal(b.guard, false);
  assert.equal(b.prayer, false);
  assert.match(res.log, /menerjang dengan taring gelapnya/);
  assert.match(res.log, /Serangan berhasil diredam/);
  assert.equal(res.popups[0].text, '-4');
  assert.deepEqual(plain(res.sfx), ['enemyHit']);

  b = BF.Battle.create(state, 'kunang');
  state.player.hp = 5;
  state.player.mp = 6;
  b.enemy.turns = 2;
  res = BF.Battle.enemyAttack(state, b, rolls(0.5));
  assert.equal(res.playerDefeated, true);
  assert.equal(state.player.hp, 0);
  assert.equal(state.player.mp, 2, 'spesial Kunang Kelabu menyedot 4 MP');
  assert.match(res.log, /MP -4/);
  assert.equal(BF.Battle.endEnemyTurn(b), 'Giliranmu. Apa yang akan Nara lakukan?');
  assert.equal(b.busy, false);
  assert.equal(b.enemyActing, false);
});

test('grantVictory memberi hadiah, naik level, loot, dan efek onDefeat', () => {
  const BF = bootPure();
  const state = BF.State.create();
  state.player.xp = 29;
  const b = BF.Battle.create(state, 'serigala', { boss: true });
  const out = BF.Battle.grantVictory(state, b, rolls(0));
  const info = out.info;
  assert.equal(info.xp, 78);
  assert.equal(info.gold, 35);
  assert.equal(info.final, false);
  assert.equal(info.boss, true);
  assert.deepEqual(plain(info.levelups), [{ lvl: 2 }, { lvl: 3 }]);
  assert.equal(state.player.lvl, 3);
  assert.equal(state.player.xp, 107);
  assert.equal(state.player.maxHp, 84);
  assert.equal(state.player.maxMp, 36);
  assert.equal(state.player.atk, 16);
  assert.equal(state.player.def, 7);
  assert.equal(state.player.hp, 84);
  assert.equal(state.player.gold, 60);
  assert.equal(state.stats.wins, 1);
  assert.equal(state.stats.coinsEarned, 35);
  assert.equal(state.defeated.serigala, true);
  assert.equal(state.quests.main, 2);
  assert.equal(state.keyItems.includes('embun'), true);
  assert.equal(state.inventory.potion, 4);
  assert.deepEqual(plain(info.loot), ['Ramuan Fajar ×1']);
  assert.match(info.resultNote, /Akar-akar di jembatan/);
  assert.equal(b.rewardInfo, info);
  assert.ok(Array.isArray(out.events));

  const finState = BF.State.create();
  finState.quests.main = 3;
  const boss = BF.Battle.create(finState, 'raja', { boss: true });
  const fin = BF.Battle.grantVictory(finState, boss, rolls());
  assert.equal(fin.info.final, true);
  assert.equal(finState.defeated.raja, true);
  assert.equal(finState.quests.main, 4);
  assert.equal(finState.completed, true);
  assert.match(fin.info.resultNote, /Bintang Fajar kembali bersinar/);
});
