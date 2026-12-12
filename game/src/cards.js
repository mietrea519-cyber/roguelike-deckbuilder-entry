// cards.js — the card library of SALT & CINDER.
// Every card the keeper can draft: starters, commons, uncommons and rares.
// Effects are data; combat.js interprets them. `up` overrides fields when a
// card is upgraded at a rest site or by an event.

'use strict';

const CARD_TYPES = { attack: 'Attack', skill: 'Skill', power: 'Power' };
const RARITY_ORDER = { starter: 0, common: 1, uncommon: 2, rare: 3 };

const CARD_LIBRARY = [
  // ---- starter deck -------------------------------------------------------
  { id: 'lantern-swing', name: 'Lantern Swing', cost: 1, type: 'attack', rarity: 'starter',
    glyph: '✦', hue: 42, text: 'Deal 6 damage.', fx: { dmg: 6 },
    upText: 'Deal 9 damage.', up: { dmg: 9 } },
  { id: 'salt-ward', name: 'Salt Ward', cost: 1, type: 'skill', rarity: 'starter',
    glyph: '❖', hue: 190, text: 'Gain 5 Block.', fx: { block: 5 },
    upText: 'Gain 8 Block.', up: { block: 8 } },
  { id: 'flare-toss', name: 'Flare Toss', cost: 1, type: 'attack', rarity: 'starter',
    glyph: '☀', hue: 24, text: 'Deal 4 damage. Apply 1 Exposed.', fx: { dmg: 4, vuln: 1 },
    upText: 'Deal 6 damage. Apply 2 Exposed.', up: { dmg: 6, vuln: 2 } },

  // ---- commons ------------------------------------------------------------
  { id: 'harpoon-jab', name: 'Harpoon Jab', cost: 1, type: 'attack', rarity: 'common',
    glyph: '♆', hue: 200, text: 'Deal 7 damage.', fx: { dmg: 7 },
    upText: 'Deal 10 damage.', up: { dmg: 10 } },
  { id: 'ember-jab', name: 'Ember Jab', cost: 0, type: 'attack', rarity: 'common',
    glyph: '✧', hue: 18, text: 'Deal 3 damage.', fx: { dmg: 3 },
    upText: 'Deal 5 damage.', up: { dmg: 5 } },
  { id: 'brine-splash', name: 'Brine Splash', cost: 1, type: 'skill', rarity: 'common',
    glyph: '☾', hue: 150, text: 'Apply 3 Brine Rot.', fx: { poison: 3 },
    upText: 'Apply 5 Brine Rot.', up: { poison: 5 } },
  { id: 'oilskin-coat', name: 'Oilskin Coat', cost: 1, type: 'skill', rarity: 'common',
    glyph: '♜', hue: 210, text: 'Gain 7 Block.', fx: { block: 7 },
    upText: 'Gain 10 Block.', up: { block: 10 } },
  { id: 'cinder-kick', name: 'Cinder Kick', cost: 1, type: 'attack', rarity: 'common',
    glyph: '♞', hue: 12, text: 'Deal 5 damage. Apply 1 Dimmed.', fx: { dmg: 5, weak: 1 },
    upText: 'Deal 8 damage. Apply 2 Dimmed.', up: { dmg: 8, weak: 2 } },
  { id: 'rope-trick', name: 'Rope Trick', cost: 1, type: 'skill', rarity: 'common',
    glyph: '∞', hue: 95, text: 'Gain 4 Block. Draw 1 card.', fx: { block: 4, draw: 1 },
    upText: 'Gain 6 Block. Draw 1 card.', up: { block: 6, draw: 1 } },
  { id: 'tide-pull', name: 'Tide Pull', cost: 1, type: 'attack', rarity: 'common',
    glyph: '≈', hue: 185, text: 'Deal 4 damage. Draw 1 card.', fx: { dmg: 4, draw: 1 },
    upText: 'Deal 7 damage. Draw 1 card.', up: { dmg: 7, draw: 1 } },
  { id: 'gull-screech', name: 'Gull Screech', cost: 1, type: 'skill', rarity: 'common',
    glyph: '⌒', hue: 55, text: 'Apply 1 Dimmed to ALL enemies.', fx: { weak: 1, aoe: true },
    upText: 'Apply 2 Dimmed to ALL enemies.', up: { weak: 2, aoe: true } },
  { id: 'patch-the-hull', name: 'Patch the Hull', cost: 2, type: 'skill', rarity: 'common',
    glyph: '✚', hue: 160, text: 'Gain 12 Block.', fx: { block: 12 },
    upText: 'Gain 16 Block.', up: { block: 16 } },
  { id: 'salt-in-the-wound', name: 'Salt in the Wound', cost: 1, type: 'attack', rarity: 'common',
    glyph: '✜', hue: 130, text: 'Deal 3 damage. Apply 2 Brine Rot.', fx: { dmg: 3, poison: 2 },
    upText: 'Deal 5 damage. Apply 3 Brine Rot.', up: { dmg: 5, poison: 3 } },
  { id: 'quick-wick', name: 'Quick Wick', cost: 1, type: 'skill', rarity: 'common',
    glyph: '»', hue: 48, text: 'Draw 2 cards.', fx: { draw: 2 },
    upText: 'Draw 3 cards.', up: { draw: 3 } },
  { id: 'barnacle-plate', name: 'Barnacle Plate', cost: 2, type: 'skill', rarity: 'common',
    glyph: '⬢', hue: 175, text: 'Gain 9 Block. Heal 3.', fx: { block: 9, heal: 3 },
    upText: 'Gain 12 Block. Heal 5.', up: { block: 12, heal: 5 } },

  // ---- uncommons ----------------------------------------------------------
  { id: 'kindled-heart', name: 'Kindled Heart', cost: 1, type: 'power', rarity: 'uncommon',
    glyph: '♥', hue: 8, text: 'Gain 2 Kindle. (Attacks deal +2.)', fx: { strength: 2 },
    upText: 'Gain 3 Kindle. (Attacks deal +3.)', up: { strength: 3 } },
  { id: 'shiver-of-eels', name: 'Shiver of Eels', cost: 1, type: 'attack', rarity: 'uncommon',
    glyph: 'ϟ', hue: 265, text: 'Deal 3 damage 3 times.', fx: { dmg: 3, hits: 3 },
    upText: 'Deal 4 damage 3 times.', up: { dmg: 4, hits: 3 } },
  { id: 'anchor-drop', name: 'Anchor Drop', cost: 2, type: 'attack', rarity: 'uncommon',
    glyph: '⚓', hue: 220, text: 'Deal 14 damage.', fx: { dmg: 14 },
    upText: 'Deal 19 damage.', up: { dmg: 19 } },
  { id: 'floodgate-slam', name: 'Floodgate Slam', cost: 2, type: 'attack', rarity: 'uncommon',
    glyph: '▦', hue: 195, text: 'Deal damage equal to your Block.', fx: { special: 'blockToDamage' },
    upText: 'Deal damage equal to your Block. Gain 5 Block first.', up: { special: 'blockToDamage', block: 5 } },
  { id: 'double-wick', name: 'Double Wick', cost: 0, type: 'skill', rarity: 'uncommon',
    glyph: '✦✦', hue: 44, text: 'Gain 1 Energy. Draw 1 card. Exhaust.', fx: { energy: 1, draw: 1, exhaust: true },
    upText: 'Gain 2 Energy. Draw 1 card. Exhaust.', up: { energy: 2, draw: 1, exhaust: true } },
  { id: 'expose-the-reef', name: 'Expose the Reef', cost: 1, type: 'skill', rarity: 'uncommon',
    glyph: '◎', hue: 28, text: 'Apply 2 Exposed.', fx: { vuln: 2 },
    upText: 'Apply 3 Exposed.', up: { vuln: 3 } },
  { id: 'dousing-wave', name: 'Dousing Wave', cost: 2, type: 'attack', rarity: 'uncommon',
    glyph: '∿', hue: 205, text: 'Deal 8 damage to ALL enemies. Apply 1 Dimmed to ALL.', fx: { dmg: 8, weak: 1, aoe: true },
    upText: 'Deal 11 damage to ALL enemies. Apply 1 Dimmed to ALL.', up: { dmg: 11, weak: 1, aoe: true } },
  { id: 'rot-lantern', name: 'Rot Lantern', cost: 1, type: 'power', rarity: 'uncommon',
    glyph: '☣', hue: 120, text: 'At the start of your turn, apply 2 Brine Rot to ALL enemies.', fx: { power: 'rotLantern' },
    upText: 'At the start of your turn, apply 3 Brine Rot to ALL enemies.', up: { power: 'rotLantern', powerAmount: 3 } },
  { id: 'keepers-oath', name: "Keeper's Oath", cost: 2, type: 'power', rarity: 'uncommon',
    glyph: '♱', hue: 230, text: 'At the start of your turn, gain 4 Block.', fx: { power: 'keepersOath' },
    upText: 'At the start of your turn, gain 6 Block.', up: { power: 'keepersOath', powerAmount: 6 } },
  { id: 'glass-buoy', name: 'Glass Buoy', cost: 1, type: 'skill', rarity: 'uncommon',
    glyph: '◍', hue: 170, text: 'Gain 8 Block. Draw 1 card. Exhaust.', fx: { block: 8, draw: 1, exhaust: true },
    upText: 'Gain 11 Block. Draw 1 card. Exhaust.', up: { block: 11, draw: 1, exhaust: true } },
  { id: 'deep-breath', name: 'Deep Breath', cost: 1, type: 'skill', rarity: 'uncommon',
    glyph: '○', hue: 155, text: 'Heal 6. Draw 1 card. Exhaust.', fx: { heal: 6, draw: 1, exhaust: true },
    upText: 'Heal 9. Draw 1 card. Exhaust.', up: { heal: 9, draw: 1, exhaust: true } },
  { id: 'iron-keel', name: 'Iron Keel', cost: 2, type: 'power', rarity: 'uncommon',
    glyph: '⬣', hue: 240, text: 'Whenever you play a Skill, gain 2 Block.', fx: { power: 'ironKeel' },
    upText: 'Whenever you play a Skill, gain 3 Block.', up: { power: 'ironKeel', powerAmount: 3 } },

  // ---- rares --------------------------------------------------------------
  { id: 'sunken-bell-toll', name: 'Sunken Bell Toll', cost: 3, type: 'attack', rarity: 'rare',
    glyph: '♩', hue: 36, text: 'Deal 18 damage to ALL enemies.', fx: { dmg: 18, aoe: true },
    upText: 'Deal 24 damage to ALL enemies.', up: { dmg: 24, aoe: true } },
  { id: 'maelstrom', name: 'Maelstrom', cost: 2, type: 'skill', rarity: 'rare',
    glyph: '◉', hue: 140, text: 'Apply 6 Brine Rot to ALL enemies.', fx: { poison: 6, aoe: true },
    upText: 'Apply 9 Brine Rot to ALL enemies.', up: { poison: 9, aoe: true } },
  { id: 'perfect-trim', name: 'Perfect Trim', cost: 0, type: 'skill', rarity: 'rare',
    glyph: '✂', hue: 52, text: 'Draw 3 cards. Exhaust.', fx: { draw: 3, exhaust: true },
    upText: 'Draw 4 cards. Exhaust.', up: { draw: 4, exhaust: true } },
  { id: 'final-flare', name: 'Final Flare', cost: 2, type: 'attack', rarity: 'rare',
    glyph: '✺', hue: 16, text: "Deal damage equal to twice the target's Brine Rot.", fx: { special: 'poisonToDamage' },
    upText: "Deal damage equal to three times the target's Brine Rot.", up: { special: 'poisonToDamage', multiplier: 3 } },
  { id: 'relight-the-world', name: 'Relight the World', cost: 3, type: 'power', rarity: 'rare',
    glyph: '☀', hue: 46, text: 'Gain 3 Kindle. Heal 10. Exhaust.', fx: { strength: 3, heal: 10, exhaust: true },
    upText: 'Gain 4 Kindle. Heal 14. Exhaust.', up: { strength: 4, heal: 14, exhaust: true } },
  { id: 'storm-lantern', name: 'Storm Lantern', cost: 2, type: 'power', rarity: 'rare',
    glyph: 'Ϟ', hue: 275, text: 'At the start of your turn, deal 6 damage to a random enemy.', fx: { power: 'stormLantern' },
    upText: 'At the start of your turn, deal 9 damage to a random enemy.', up: { power: 'stormLantern', powerAmount: 9 } },
  { id: 'the-long-watch', name: 'The Long Watch', cost: 2, type: 'skill', rarity: 'rare',
    glyph: '◐', hue: 215, text: 'Gain 14 Block. Draw 2 cards. Exhaust.', fx: { block: 14, draw: 2, exhaust: true },
    upText: 'Gain 18 Block. Draw 2 cards. Exhaust.', up: { block: 18, draw: 2, exhaust: true } },
];

const CARD_BY_ID = {};
for (const card of CARD_LIBRARY) CARD_BY_ID[card.id] = card;

function cardDef(cardId) {
  return CARD_BY_ID[cardId];
}

// A card instance in a deck: { id, upgraded }. fxOf merges upgrade overrides.
function fxOf(instance) {
  const def = cardDef(instance.id);
  if (!instance.upgraded || !def.up) return def.fx;
  return Object.assign({}, def.fx, def.up);
}

function textOf(instance) {
  const def = cardDef(instance.id);
  return instance.upgraded && def.upText ? def.upText : def.text;
}

function displayNameOf(instance) {
  const def = cardDef(instance.id);
  return instance.upgraded ? def.name + '+' : def.name;
}

function makeCardInstance(cardId, upgraded) {
  return { id: cardId, upgraded: !!upgraded };
}

// The 10-card deck every run begins with.
function starterDeck() {
  const deck = [];
  for (let i = 0; i < 5; i++) deck.push(makeCardInstance('lantern-swing'));
  for (let i = 0; i < 4; i++) deck.push(makeCardInstance('salt-ward'));
  deck.push(makeCardInstance('flare-toss'));
  return deck;
}

// Weighted rarity roll for rewards and shop stock. Elite/boss fights pay better.
function rollRewardRarity(rng, bonus) {
  const roll = rng.next() - (bonus || 0);
  if (roll < 0.06) return 'rare';
  if (roll < 0.38) return 'uncommon';
  return 'common';
}

function randomCardOfRarity(rng, rarity) {
  const pool = CARD_LIBRARY.filter((c) => c.rarity === rarity);
  return pool[rng.int(pool.length)];
}

// Three distinct reward choices, as a roguelike deckbuilder owes its player.
function rollCardRewards(rng, bonus) {
  const picks = [];
  let guard = 0;
  while (picks.length < 3 && guard++ < 60) {
    const card = randomCardOfRarity(rng, rollRewardRarity(rng, bonus));
    if (!picks.some((p) => p.id === card.id)) picks.push(makeCardInstance(card.id));
  }
  return picks;
}
