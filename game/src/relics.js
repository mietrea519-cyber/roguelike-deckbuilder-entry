// relics.js — passive treasures salvaged from the tower.
// Each relic is a small permanent rule change; combat.js and run-state.js
// check for them by id at the moment they matter.

'use strict';

const RELIC_LIBRARY = [
  { id: 'brass-compass', name: 'Brass Compass', glyph: '✜', hue: 42,
    text: 'Draw 1 extra card on the first turn of each fight.' },
  { id: 'whalebone-charm', name: 'Whalebone Charm', glyph: '♡', hue: 200,
    text: 'Gain 8 Max HP. Heal 8.' },
  { id: 'everfull-flask', name: 'Everfull Flask', glyph: '⚗', hue: 150,
    text: 'Heal 3 HP after every fight.' },
  { id: 'storm-glass', name: 'Storm Glass', glyph: 'Ϟ', hue: 265,
    text: 'Start each fight with 1 Kindle.' },
  { id: 'iron-rib', name: 'Iron Rib', glyph: '⬣', hue: 220,
    text: 'Start each fight with 6 Block.' },
  { id: 'gull-feather', name: 'Gull Feather', glyph: '⌒', hue: 55,
    text: 'The first Attack each turn costs 0.' },
  { id: 'drowned-coin', name: 'Drowned Coin', glyph: '◎', hue: 48,
    text: 'Gain 25% more gold from fights.' },
  { id: 'salt-crusted-key', name: 'Salt-Crusted Key', glyph: '⚷', hue: 170,
    text: 'Shop prices are 20% lower.' },
  { id: 'ember-in-a-jar', name: 'Ember in a Jar', glyph: '✺', hue: 20,
    text: 'At the end of your turn, deal 3 damage to ALL enemies.' },
  { id: 'second-wick', name: 'Second Wick', glyph: '✦', hue: 44,
    text: 'Gain 1 extra Energy every third turn.' },
];

const RELIC_BY_ID = {};
for (const relic of RELIC_LIBRARY) RELIC_BY_ID[relic.id] = relic;

function relicDef(relicId) {
  return RELIC_BY_ID[relicId];
}

function hasRelic(run, relicId) {
  return run.relics.indexOf(relicId) !== -1;
}

// Offer a relic the keeper does not already own; null when the tower is bare.
function rollRelic(rng, run) {
  const pool = RELIC_LIBRARY.filter((r) => !hasRelic(run, r.id));
  if (pool.length === 0) return null;
  return pool[rng.int(pool.length)];
}

// Apply the one-time part of gaining a relic (the rest is checked live).
function grantRelic(run, relicId) {
  if (hasRelic(run, relicId)) return;
  run.relics.push(relicId);
  if (relicId === 'whalebone-charm') {
    run.maxHp += 8;
    run.hp = Math.min(run.maxHp, run.hp + 8);
  }
}
