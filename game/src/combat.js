// combat.js — the fight itself: turns, energy, intents that land.
// Cards combine here: Kindle scales multi-hit attacks, Exposed multiplies,
// Brine Rot ticks through Block, and Block becomes a weapon with the
// Floodgate Slam. Enemy intents are telegraphed a full turn ahead, so
// every hit you take is a hit you chose not to prevent.

'use strict';

const HAND_LIMIT = 10;
const BASE_ENERGY = 3;
const BASE_DRAW = 5;

function startCombat(run, kind) {
  const enemyIds = pickEncounter(run.rng, run.floor, kind);
  const combat = {
    kind: kind, // combat | elite | boss
    enemies: enemyIds.map((id) => spawnEnemy(run.rng, id, run.floor)),
    drawPile: run.rng.shuffle(run.deck.map((c) => makeCardInstance(c.id, c.upgraded))),
    hand: [],
    discardPile: [],
    exhaustPile: [],
    energy: BASE_ENERGY,
    block: hasRelic(run, 'iron-rib') ? 6 : 0,
    strength: hasRelic(run, 'storm-glass') ? 1 : 0,
    poison: 0, weak: 0, vuln: 0,
    powers: [], // { id, amount }
    turn: 0,
    selectedTarget: 0,
    firstAttackFree: hasRelic(run, 'gull-feather'),
    over: false,
    won: false,
    fxEvents: [],
    message: kind === 'boss' ? 'The Undertow King rises from the flooded stair.'
      : kind === 'elite' ? 'Something old and territorial blocks the stair.'
      : 'The drowned things have found you.',
  };
  run.combat = combat;
  beginPlayerTurn(run, true);
  return combat;
}

function livingEnemies(combat) {
  return combat.enemies.filter((e) => e.hp > 0);
}

function pushFx(combat, event) {
  combat.fxEvents.push(event);
}

function drawCards(run, count) {
  const combat = run.combat;
  for (let i = 0; i < count; i++) {
    if (combat.hand.length >= HAND_LIMIT) return;
    if (combat.drawPile.length === 0) {
      if (combat.discardPile.length === 0) return;
      combat.drawPile = run.rng.shuffle(combat.discardPile);
      combat.discardPile = [];
      combat.message = 'The discard pile is shuffled back into the deck.';
    }
    combat.hand.push(combat.drawPile.pop());
    SoundKit.drawCard();
  }
}

function powerAmount(combat, powerId) {
  const power = combat.powers.find((p) => p.id === powerId);
  return power ? power.amount : 0;
}

function beginPlayerTurn(run, firstTurn) {
  const combat = run.combat;
  combat.turn += 1;
  if (!firstTurn) combat.block = 0;
  combat.energy = BASE_ENERGY;
  if (hasRelic(run, 'second-wick') && combat.turn % 3 === 0) combat.energy += 1;
  combat.firstAttackFree = hasRelic(run, 'gull-feather');

  // Brine Rot on the keeper ticks through Block, then fades by one.
  if (combat.poison > 0) {
    damageKeeper(run, combat.poison);
    pushFx(combat, { anchor: 'player', text: '-' + combat.poison, kind: 'poison' });
    SoundKit.poisonTick();
    combat.poison -= 1;
  }
  // Powers fire at the start of the turn.
  const rot = powerAmount(combat, 'rotLantern');
  if (rot > 0) for (const enemy of livingEnemies(combat)) enemy.poison += rot;
  const oath = powerAmount(combat, 'keepersOath');
  if (oath > 0) combat.block += oath;
  const storm = powerAmount(combat, 'stormLantern');
  if (storm > 0 && livingEnemies(combat).length > 0) {
    const target = run.rng.pick(livingEnemies(combat));
    dealDamageToEnemy(run, target, storm, true);
  }

  let draw = BASE_DRAW;
  if (firstTurn && hasRelic(run, 'brass-compass')) draw += 1;
  drawCards(run, draw);
  checkCombatEnd(run);
}

// Damage to an enemy, after Exposed; Block absorbs first. Returns hp lost.
function dealDamageToEnemy(run, enemy, rawAmount, ignoreStatuses) {
  const combat = run.combat;
  let amount = rawAmount;
  if (!ignoreStatuses && enemy.vuln > 0) amount = Math.floor(amount * 1.5);
  const blocked = Math.min(enemy.block, amount);
  enemy.block -= blocked;
  const hpLost = amount - blocked;
  enemy.hp = Math.max(0, enemy.hp - hpLost);
  enemy.flash = 1;
  pushFx(combat, {
    anchor: 'enemy-' + combat.enemies.indexOf(enemy),
    text: hpLost > 0 ? '-' + hpLost : 'BLOCKED',
    kind: hpLost >= 14 ? 'big-damage' : 'damage',
  });
  if (hpLost >= 14) pushFx(combat, { anchor: 'stage', text: '', kind: 'shake' });
  SoundKit.hit();
  return hpLost;
}

// Damage to the keeper, after Dimmed/Exposed; Block absorbs first.
function dealDamageToKeeper(run, rawAmount, sourceEnemy) {
  const combat = run.combat;
  let amount = rawAmount;
  if (sourceEnemy && sourceEnemy.weak > 0) amount = Math.floor(amount * 0.75);
  if (combat.vuln > 0) amount = Math.floor(amount * 1.5);
  const blocked = Math.min(combat.block, amount);
  combat.block -= blocked;
  const hpLost = amount - blocked;
  if (hpLost > 0) {
    damageKeeper(run, hpLost);
    pushFx(combat, { anchor: 'player', text: '-' + hpLost, kind: hpLost >= 14 ? 'big-damage' : 'damage' });
    if (hpLost >= 14) pushFx(combat, { anchor: 'stage', text: '', kind: 'shake' });
    SoundKit.hurt();
  } else {
    pushFx(combat, { anchor: 'player', text: 'BLOCKED', kind: 'block' });
    SoundKit.blocked();
  }
  return hpLost;
}

function cardCostFor(run, instance) {
  const combat = run.combat;
  const def = cardDef(instance.id);
  if (def.type === 'attack' && combat && combat.firstAttackFree) return 0;
  return def.cost;
}

function canPlayCard(run, handIndex) {
  const combat = run.combat;
  if (!combat || combat.over) return false;
  const instance = combat.hand[handIndex];
  if (!instance) return false;
  return cardCostFor(run, instance) <= combat.energy;
}

// Play the card at handIndex against the selected (or first living) enemy.
function playCard(run, handIndex) {
  const combat = run.combat;
  if (!canPlayCard(run, handIndex)) return false;
  const instance = combat.hand[handIndex];
  const def = cardDef(instance.id);
  const fx = fxOf(instance);
  combat.energy -= cardCostFor(run, instance);
  if (def.type === 'attack') combat.firstAttackFree = false;
  combat.hand.splice(handIndex, 1);
  run.cardsPlayed += 1;
  SoundKit.playCard();

  const living = livingEnemies(combat);
  let target = combat.enemies[combat.selectedTarget];
  if (!target || target.hp <= 0) target = living[0];
  const targets = fx.aoe ? living : (target ? [target] : []);

  if (fx.block) combat.block += fx.block;
  if (fx.heal) {
    healKeeper(run, fx.heal);
    pushFx(combat, { anchor: 'player', text: '+' + fx.heal + ' HP', kind: 'heal' });
  }
  if (fx.strength) combat.strength += fx.strength;
  if (fx.energy) combat.energy += fx.energy;
  if (fx.power) {
    const existing = combat.powers.find((p) => p.id === fx.power);
    const amount = fx.powerAmount || (fx.power === 'rotLantern' ? 2 : fx.power === 'keepersOath' ? 4 : fx.power === 'ironKeel' ? 2 : 6);
    if (existing) existing.amount += amount;
    else combat.powers.push({ id: fx.power, amount: amount });
  }
  for (const enemy of targets) {
    if (fx.poison) enemy.poison += fx.poison;
    if (fx.vuln) enemy.vuln += fx.vuln;
    if (fx.weak) enemy.weak += fx.weak;
  }
  if (fx.special === 'blockToDamage' && target) {
    dealDamageToEnemy(run, target, combat.block, false);
  } else if (fx.special === 'poisonToDamage' && target) {
    dealDamageToEnemy(run, target, target.poison * (fx.multiplier || 2), false);
  } else if (fx.dmg) {
    const hits = fx.hits || 1;
    for (const enemy of targets) {
      for (let h = 0; h < hits; h++) {
        if (enemy.hp <= 0) break;
        let dmg = fx.dmg + combat.strength;
        if (combat.weak > 0) dmg = Math.floor(dmg * 0.75);
        dealDamageToEnemy(run, enemy, dmg, false);
      }
    }
  }
  if (def.type === 'skill') {
    const keel = powerAmount(combat, 'ironKeel');
    if (keel > 0) combat.block += keel;
  }
  if (fx.draw) drawCards(run, fx.draw);

  if (fx.exhaust || def.type === 'power') combat.exhaustPile.push(instance);
  else combat.discardPile.push(instance);

  combat.message = 'Played ' + displayNameOf(instance) + '.';
  // Keep the target marker on a living enemy.
  if (!combat.enemies[combat.selectedTarget] || combat.enemies[combat.selectedTarget].hp <= 0) {
    const first = combat.enemies.findIndex((e) => e.hp > 0);
    if (first !== -1) combat.selectedTarget = first;
  }
  checkCombatEnd(run);
  return true;
}

// End the keeper's turn: hand is discarded, then every intent lands.
function endPlayerTurn(run) {
  const combat = run.combat;
  if (!combat || combat.over) return;
  combat.discardPile.push.apply(combat.discardPile, combat.hand);
  combat.hand = [];

  if (hasRelic(run, 'ember-in-a-jar')) {
    for (const enemy of livingEnemies(combat)) dealDamageToEnemy(run, enemy, 3, true);
    if (checkCombatEnd(run)) return;
  }

  for (const enemy of combat.enemies) {
    if (enemy.hp <= 0) continue;
    // Brine Rot ticks before the enemy acts, through its Block.
    if (enemy.poison > 0) {
      enemy.hp = Math.max(0, enemy.hp - enemy.poison);
      pushFx(combat, { anchor: 'enemy-' + combat.enemies.indexOf(enemy), text: '-' + enemy.poison, kind: 'poison' });
      SoundKit.poisonTick();
      enemy.poison -= 1;
      if (enemy.hp <= 0) continue;
    }
    enemy.block = 0;
    const move = nextMoveOf(enemy);
    enemy.moveIndex += 1;
    combat.message = enemy.name + ' uses ' + move.label + '.';
    if (move.kind === 'attack') {
      const hits = move.hits || 1;
      for (let h = 0; h < hits; h++) dealDamageToKeeper(run, move.dmg + enemy.strength, enemy);
    } else if (move.kind === 'block') {
      enemy.block += move.block;
      pushFx(combat, { anchor: 'enemy-' + combat.enemies.indexOf(enemy), text: '+' + move.block + ' BLOCK', kind: 'block' });
    } else if (move.kind === 'buff') {
      enemy.strength += move.strength;
      pushFx(combat, { anchor: 'enemy-' + combat.enemies.indexOf(enemy), text: '+' + move.strength + ' STR', kind: 'buff' });
    } else if (move.kind === 'debuff') {
      if (move.weak) combat.weak += move.weak;
      if (move.vuln) combat.vuln += move.vuln;
      pushFx(combat, { anchor: 'player', text: 'DEBUFFED', kind: 'debuff' });
    } else if (move.kind === 'poison') {
      combat.poison += move.poison;
      pushFx(combat, { anchor: 'player', text: '+' + move.poison + ' ROT', kind: 'poison' });
    } else if (move.kind === 'summon') {
      if (livingEnemies(combat).length < 3) {
        const minion = spawnEnemy(run.rng, run.rng.pick(['drowned-gull', 'bilge-rat']), run.floor);
        combat.enemies.push(minion);
        pushFx(combat, { anchor: 'enemy-' + (combat.enemies.length - 1), text: 'SUMMONED', kind: 'buff' });
      }
    }
    if (run.hp <= 0) break;
  }

  // Statuses fade at the end of the round.
  if (combat.weak > 0) combat.weak -= 1;
  if (combat.vuln > 0) combat.vuln -= 1;
  for (const enemy of combat.enemies) {
    if (enemy.weak > 0) enemy.weak -= 1;
    if (enemy.vuln > 0) enemy.vuln -= 1;
  }

  if (checkCombatEnd(run)) return;
  beginPlayerTurn(run, false);
}

// Returns true when the fight is over (won or lost) and state is settled.
function checkCombatEnd(run) {
  const combat = run.combat;
  if (!combat || combat.over) return combat ? combat.over : false;
  if (run.hp <= 0) {
    combat.over = true;
    combat.won = false;
    SoundKit.defeat();
    return true;
  }
  if (livingEnemies(combat).length === 0) {
    combat.over = true;
    combat.won = true;
    run.fightsWon += 1;
    if (hasRelic(run, 'everfull-flask')) healKeeper(run, 3);
    SoundKit.bell();
    return true;
  }
  return false;
}

// Gold and card-reward quality for a finished fight.
function combatSpoils(run) {
  const combat = run.combat;
  let gold = combat.kind === 'boss' ? 120 : combat.kind === 'elite' ? run.rng.range(45, 65) : run.rng.range(18, 32);
  if (hasRelic(run, 'drowned-coin')) gold = Math.round(gold * 1.25);
  return {
    gold: gold,
    cardBonus: combat.kind === 'boss' ? 0.25 : combat.kind === 'elite' ? 0.12 : 0,
    relic: combat.kind === 'elite' || combat.kind === 'boss' ? rollRelic(run.rng, run) : null,
  };
}
