// run-state.js — one climb of the tower, from first step to final light.
// Holds the seeded RNG, the keeper's persistent state (hp, gold, deck,
// relics), shop stock, and the little story events between fights.

'use strict';

// Mulberry32: tiny, fast, and every run is reproducible from its seed.
function makeRng(seed) {
  let state = seed >>> 0;
  return {
    next() {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    int(max) {
      return Math.floor(this.next() * max);
    },
    range(min, max) {
      return min + this.int(max - min + 1);
    },
    shuffle(list) {
      for (let i = list.length - 1; i > 0; i--) {
        const j = this.int(i + 1);
        const tmp = list[i];
        list[i] = list[j];
        list[j] = tmp;
      }
      return list;
    },
    pick(list) {
      return list[this.int(list.length)];
    },
  };
}

function seedFromText(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

// A fresh run: Wren the keeper, 72 HP, a lantern, and twelve floors of sea.
function newRun(seed) {
  const rng = makeRng(seed);
  return {
    seed: seed,
    rng: rng,
    screen: 'title', // title | map | combat | reward | shop | rest | event | victory | defeat
    hp: 76,
    maxHp: 76,
    gold: 99,
    deck: starterDeck(),
    relics: [],
    map: generateTowerMap(rng),
    currentNodeId: null,
    floor: 0,
    fightsWon: 0,
    cardsPlayed: 0,
    combat: null,
    reward: null,
    shop: null,
    event: null,
    log: [],
  };
}

function healKeeper(run, amount) {
  run.hp = Math.min(run.maxHp, run.hp + amount);
}

function damageKeeper(run, amount) {
  run.hp = Math.max(0, run.hp - amount);
}

// ---- shop -----------------------------------------------------------------
function cardPrice(run, instance) {
  const def = cardDef(instance.id);
  let price = def.rarity === 'rare' ? 150 : def.rarity === 'uncommon' ? 75 : 45;
  if (hasRelic(run, 'salt-crusted-key')) price = Math.round(price * 0.8);
  return price;
}

function rollShopStock(run) {
  const rng = run.rng;
  const cards = [];
  let guard = 0;
  while (cards.length < 5 && guard++ < 80) {
    const card = randomCardOfRarity(rng, rollRewardRarity(rng, 0.04));
    if (!cards.some((c) => c.instance.id === card.id)) {
      const instance = makeCardInstance(card.id);
      cards.push({ instance: instance, price: cardPrice(run, instance), sold: false });
    }
  }
  const relic = rollRelic(rng, run);
  return {
    cards: cards,
    relic: relic ? { id: relic.id, price: hasRelic(run, 'salt-crusted-key') ? 128 : 160, sold: false } : null,
    healPrice: 40,
    removePrice: 75,
  };
}

// ---- events ---------------------------------------------------------------
const TOWER_EVENTS = [
  {
    id: 'weeping-statue',
    title: 'The Weeping Statue',
    glyph: '♟', hue: 210,
    body: 'A keeper carved in salt, weeping brine into a copper bowl. The bowl is full of old coins — and something in the statue is still listening.',
    choices: [
      { label: 'Take the coins (+60 gold)', apply(run) { run.gold += 60; return 'The weeping stops. That is worse, somehow.'; } },
      { label: 'Drink the brine (heal 12)', apply(run) { healKeeper(run, 12); return 'It tastes of every storm you ever survived.'; } },
      { label: 'Leave an offering (-30 gold, gain a relic)', apply(run) {
          if (run.gold < 30) return 'You have nothing to give. The statue understands.';
          run.gold -= 30;
          const relic = rollRelic(run.rng, run);
          if (relic) { grantRelic(run, relic.id); return 'The bowl empties. In its place: ' + relic.name + '.'; }
          return 'The bowl empties. Nothing comes. The tower keeps its secrets.';
        } },
    ],
  },
  {
    id: 'drowned-library',
    title: 'The Drowned Library',
    glyph: '▦', hue: 265,
    body: 'Logbooks float spine-up like drowned birds. One is still dry inside its oilskin wrap: a previous keeper\'s notes on the light.',
    choices: [
      { label: 'Study the notes (upgrade a random card)', apply(run) {
          const plain = run.deck.filter((c) => !c.upgraded);
          if (plain.length === 0) return 'You already know everything she knew.';
          const card = run.rng.pick(plain);
          card.upgraded = true;
          return 'Her handwriting steadies yours: ' + displayNameOf(card) + '.';
        } },
      { label: 'Burn a logbook for warmth (heal 8, remove a card)', apply(run) {
          healKeeper(run, 8);
          const idx = run.deck.findIndex((c) => c.id === 'lantern-swing' || c.id === 'salt-ward');
          if (idx !== -1) run.deck.splice(idx, 1);
          return 'The fire is brief and honest. Your pack is lighter.';
        } },
    ],
  },
  {
    id: 'gull-market',
    title: 'The Gull Market',
    glyph: '⌒', hue: 46,
    body: 'A dozen gulls have arranged shiny things on a ledge in a suspiciously commercial grid. The largest gull looks at you like a shopkeeper.',
    choices: [
      { label: 'Trade a trinket (-40 gold, gain a rare card)', apply(run) {
          if (run.gold < 40) return 'The gull is unimpressed by your poverty.';
          run.gold -= 40;
          const card = randomCardOfRarity(run.rng, 'rare');
          run.deck.push(makeCardInstance(card.id));
          return 'It drops something wonderful at your feet: ' + card.name + '.';
        } },
      { label: 'Shoo them off (gain 25 gold in dropped coins)', apply(run) {
          run.gold += 25;
          return 'They leave in an offended spiral, dropping coins.';
        } },
    ],
  },
];

function rollEvent(run) {
  return run.rng.pick(TOWER_EVENTS);
}
