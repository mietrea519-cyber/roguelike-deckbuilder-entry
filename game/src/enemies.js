// enemies.js — the drowned things that haunt the tower.
// Each enemy has a move pattern; combat.js walks it and telegraphs the next
// move as an intent (attack / block / buff / debuff) before it lands.

'use strict';

// Move kinds: attack (dmg, hits), block, buff (strength), debuff (weak/vuln on player),
// summon (boss only), poison (brine rot on the player, ticks like poison).
const ENEMY_LIBRARY = {
  'drowned-gull': {
    name: 'Drowned Gull', glyph: '⌒', hue: 200, hp: [16, 20],
    moves: [
      { kind: 'attack', dmg: 6, label: 'Peck' },
      { kind: 'attack', dmg: 4, hits: 2, label: 'Flurry' },
      { kind: 'debuff', weak: 1, label: 'Screech' },
    ],
  },
  'bilge-rat': {
    name: 'Bilge Rat', glyph: '♟', hue: 90, hp: [14, 18],
    moves: [
      { kind: 'attack', dmg: 5, label: 'Gnaw' },
      { kind: 'buff', strength: 2, label: 'Fatten' },
      { kind: 'attack', dmg: 7, label: 'Lunge' },
    ],
  },
  'barnacle-husk': {
    name: 'Barnacle Husk', glyph: '⬢', hue: 170, hp: [26, 32],
    moves: [
      { kind: 'block', block: 8, label: 'Calcify' },
      { kind: 'attack', dmg: 9, label: 'Slam' },
      { kind: 'attack', dmg: 6, label: 'Scrape' },
    ],
  },
  'lantern-eel': {
    name: 'Lantern Eel', glyph: 'ϟ', hue: 265, hp: [20, 25],
    moves: [
      { kind: 'attack', dmg: 3, hits: 3, label: 'Arc Bites' },
      { kind: 'debuff', vuln: 1, label: 'Blinding Glow' },
      { kind: 'attack', dmg: 10, label: 'Coil Strike' },
    ],
  },
  'tide-wraith': {
    name: 'Tide Wraith', glyph: '☾', hue: 230, hp: [24, 30],
    moves: [
      { kind: 'debuff', weak: 2, label: 'Cold Hands' },
      { kind: 'attack', dmg: 11, label: 'Drowning Grasp' },
      { kind: 'block', block: 10, label: 'Mist Veil' },
    ],
  },
  'rust-crab': {
    name: 'Rust Crab', glyph: '♋', hue: 14, hp: [30, 38],
    moves: [
      { kind: 'attack', dmg: 8, label: 'Claw' },
      { kind: 'block', block: 12, label: 'Shell Up' },
      { kind: 'attack', dmg: 13, label: 'Crush' },
    ],
  },
  'choir-of-wrecks': {
    name: 'Choir of Wrecks', glyph: '♩', hue: 285, hp: [34, 42],
    moves: [
      { kind: 'poison', poison: 3, label: 'Dirge of Rot' },
      { kind: 'attack', dmg: 9, label: 'Hull Shriek' },
      { kind: 'buff', strength: 2, label: 'Swell' },
    ],
  },
  'bell-diver': {
    name: 'Bell Diver', glyph: '♜', hue: 45, hp: [40, 48],
    moves: [
      { kind: 'block', block: 14, label: 'Seal the Bell' },
      { kind: 'attack', dmg: 12, label: 'Iron Fist' },
      { kind: 'attack', dmg: 6, hits: 2, label: 'Twin Hooks' },
    ],
  },
  // ---- elites -------------------------------------------------------------
  'the-harbourmaster': {
    name: 'The Harbourmaster', glyph: '⚓', hue: 210, hp: [78, 86], elite: true,
    moves: [
      { kind: 'attack', dmg: 12, label: 'Manifest Stamp' },
      { kind: 'buff', strength: 3, label: 'Raise the Tariff' },
      { kind: 'attack', dmg: 7, hits: 2, label: 'Chain Gang' },
      { kind: 'debuff', vuln: 2, label: 'Red Ink' },
    ],
  },
  'mother-of-pearl': {
    name: 'Mother of Pearl', glyph: '◍', hue: 320, hp: [70, 80], elite: true,
    moves: [
      { kind: 'block', block: 16, label: 'Close the Shell' },
      { kind: 'poison', poison: 4, label: 'Bitter Pearl' },
      { kind: 'attack', dmg: 15, label: 'Snap Shut' },
      { kind: 'attack', dmg: 5, hits: 3, label: 'Pearl Volley' },
    ],
  },
  // ---- boss ---------------------------------------------------------------
  'the-undertow-king': {
    name: 'The Undertow King', glyph: '♚', hue: 190, hp: [136, 136], boss: true,
    moves: [
      { kind: 'attack', dmg: 13, label: 'Sceptre of Wrecks' },
      { kind: 'summon', label: 'Call the Drowned' },
      { kind: 'attack', dmg: 7, hits: 3, label: 'Three Waves' },
      { kind: 'buff', strength: 3, label: 'The Tide Rises' },
      { kind: 'attack', dmg: 18, label: 'Keelbreaker' },
      { kind: 'debuff', weak: 2, vuln: 1, label: 'Lightless Decree' },
    ],
  },
};

// Encounter tables by depth: early floors are gentle, the top is not.
const EARLY_ENCOUNTERS = [
  ['drowned-gull', 'drowned-gull'],
  ['bilge-rat', 'bilge-rat'],
  ['barnacle-husk'],
  ['drowned-gull', 'bilge-rat'],
];
const MID_ENCOUNTERS = [
  ['lantern-eel', 'drowned-gull'],
  ['tide-wraith'],
  ['rust-crab'],
  ['bilge-rat', 'bilge-rat', 'bilge-rat'],
  ['lantern-eel', 'lantern-eel'],
];
const LATE_ENCOUNTERS = [
  ['choir-of-wrecks', 'drowned-gull'],
  ['bell-diver'],
  ['tide-wraith', 'lantern-eel'],
  ['rust-crab', 'barnacle-husk'],
  ['choir-of-wrecks'],
];
const ELITE_ENCOUNTERS = [['the-harbourmaster'], ['mother-of-pearl']];

function pickEncounter(rng, floor, kind) {
  if (kind === 'boss') return ['the-undertow-king'];
  if (kind === 'elite') return ELITE_ENCOUNTERS[rng.int(ELITE_ENCOUNTERS.length)].slice();
  const table = floor <= 4 ? EARLY_ENCOUNTERS : floor <= 9 ? MID_ENCOUNTERS : LATE_ENCOUNTERS;
  return table[rng.int(table.length)].slice();
}

// A live enemy in a fight, with its own hp, block, statuses and move cursor.
function spawnEnemy(rng, enemyId, floor) {
  const def = ENEMY_LIBRARY[enemyId];
  const scale = def.boss || def.elite ? 0 : Math.floor(floor / 5) * 2;
  const hp = def.hp[0] + rng.int(def.hp[1] - def.hp[0] + 1) + scale;
  return {
    id: enemyId, name: def.name, glyph: def.glyph, hue: def.hue,
    elite: !!def.elite, boss: !!def.boss,
    hp: hp, maxHp: hp, block: 0,
    poison: 0, weak: 0, vuln: 0, strength: 0,
    moveIndex: rng.int(def.moves.length),
    intent: null, flash: 0,
  };
}

function nextMoveOf(enemy) {
  const def = ENEMY_LIBRARY[enemy.id];
  return def.moves[enemy.moveIndex % def.moves.length];
}

// What the intent badge shows: a verb, a number, and a colour family.
function describeIntent(enemy) {
  const move = nextMoveOf(enemy);
  const dmg = (move.dmg || 0) + enemy.strength;
  switch (move.kind) {
    case 'attack':
      return { kind: 'attack', icon: '⚔', label: 'ATTACK ' + dmg + (move.hits > 1 ? '×' + move.hits : ''), detail: move.label };
    case 'block':
      return { kind: 'block', icon: '⛨', label: 'BLOCK ' + move.block, detail: move.label };
    case 'buff':
      return { kind: 'buff', icon: '▲', label: 'BUFF +' + move.strength, detail: move.label };
    case 'debuff':
      return { kind: 'debuff', icon: '▼', label: 'DEBUFF', detail: move.label };
    case 'poison':
      return { kind: 'poison', icon: '☣', label: 'ROT ' + move.poison, detail: move.label };
    case 'summon':
      return { kind: 'summon', icon: '✚', label: 'SUMMON', detail: move.label };
    default:
      return { kind: move.kind, icon: '?', label: move.kind.toUpperCase(), detail: move.label };
  }
}
