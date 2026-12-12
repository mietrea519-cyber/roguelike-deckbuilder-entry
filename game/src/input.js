// input.js — mouse, keyboard, and the flow between rooms.
// One delegated click handler routes every [data-action]; keys 1-9 play
// cards and E / Space ends the turn, so the whole climb is playable
// without touching the mouse.

'use strict';

const Game = {
  run: null,
  overlayMode: null, // null | view | upgrade | remove
  transitionTimer: null,
};

function refresh() {
  renderGame(Game.run, Game.overlayMode);
}

function goToScreen(screen) {
  Game.run.screen = screen;
  Game.overlayMode = null;
  refresh();
}

// Step into a map room and set up whatever waits inside.
function enterNode(nodeId) {
  const run = Game.run;
  const node = findMapNode(run.map, nodeId);
  if (!node) return;
  node.visited = true;
  run.currentNodeId = node.id;
  run.floor = node.floor;
  SoundKit.ensureContext();
  if (node.type === 'combat' || node.type === 'elite' || node.type === 'boss') {
    startCombat(run, node.type);
    goToScreen('combat');
  } else if (node.type === 'shop') {
    run.shop = rollShopStock(run);
    goToScreen('shop');
  } else if (node.type === 'rest') {
    goToScreen('rest');
  } else if (node.type === 'event') {
    const event = rollEvent(run);
    run.event = { title: event.title, glyph: event.glyph, hue: event.hue, body: event.body, choices: event.choices, result: null };
    goToScreen('event');
  }
}

// After a fight: spoils and a card draft, the lamp, or the sea.
function settleFinishedCombat() {
  const run = Game.run;
  const combat = run.combat;
  if (!combat || !combat.over) return;
  if (!combat.won) {
    goToScreen('defeat');
    return;
  }
  if (combat.kind === 'boss') {
    SoundKit.victory();
    goToScreen('victory');
    return;
  }
  const spoils = combatSpoils(run);
  run.gold += spoils.gold;
  if (spoils.relic) grantRelic(run, spoils.relic.id);
  run.reward = { gold: spoils.gold, relic: spoils.relic, cards: rollCardRewards(run.rng, spoils.cardBonus) };
  SoundKit.coin();
  goToScreen('reward');
}

function afterCombatAction() {
  refresh();
  const combat = Game.run.combat;
  if (combat && combat.over) {
    clearTimeout(Game.transitionTimer);
    Game.transitionTimer = setTimeout(settleFinishedCombat, 1500);
  }
}

const ACTIONS = {
  'start-run': function () {
    SoundKit.bell();
    goToScreen('map');
  },
  'new-run': function () {
    Game.run = newRun((Math.random() * 1e9) >>> 0);
    goToScreen('map');
  },
  'enter-node': function (index) {
    enterNode(index);
  },
  'play-card': function (index) {
    if (playCard(Game.run, Number(index))) afterCombatAction();
  },
  'select-target': function (index) {
    const combat = Game.run.combat;
    if (combat && combat.enemies[Number(index)] && combat.enemies[Number(index)].hp > 0) {
      combat.selectedTarget = Number(index);
      refresh();
    }
  },
  'end-turn': function () {
    endPlayerTurn(Game.run);
    afterCombatAction();
  },
  'take-reward': function (index) {
    const run = Game.run;
    const picked = run.reward.cards[Number(index)];
    if (picked) run.deck.push(picked);
    run.reward = null;
    goToScreen('map');
  },
  'skip-reward': function () {
    Game.run.reward = null;
    goToScreen('map');
  },
  'buy-card': function (index) {
    const run = Game.run;
    const entry = run.shop.cards[Number(index)];
    if (entry && !entry.sold && run.gold >= entry.price) {
      run.gold -= entry.price;
      entry.sold = true;
      run.deck.push(entry.instance);
      SoundKit.coin();
      refresh();
    }
  },
  'buy-relic': function () {
    const run = Game.run;
    const entry = run.shop.relic;
    if (entry && !entry.sold && run.gold >= entry.price) {
      run.gold -= entry.price;
      entry.sold = true;
      grantRelic(run, entry.id);
      SoundKit.bell();
      refresh();
    }
  },
  'buy-heal': function () {
    const run = Game.run;
    if (run.gold >= run.shop.healPrice && run.hp < run.maxHp) {
      run.gold -= run.shop.healPrice;
      healKeeper(run, 15);
      refresh();
    }
  },
  'buy-remove': function () {
    if (Game.run.gold >= Game.run.shop.removePrice) {
      Game.overlayMode = 'remove';
      refresh();
    }
  },
  'rest-heal': function () {
    healKeeper(Game.run, Math.floor(Game.run.maxHp * 0.3));
    goToScreen('map');
  },
  'rest-upgrade': function () {
    Game.overlayMode = 'upgrade';
    refresh();
  },
  'event-choice': function (index) {
    const run = Game.run;
    const choice = run.event.choices[Number(index)];
    if (choice) {
      run.event.result = choice.apply(run);
      refresh();
    }
  },
  'leave-room': function () {
    goToScreen('map');
  },
  'view-deck': function () {
    Game.overlayMode = 'view';
    refresh();
  },
  'close-overlay': function () {
    Game.overlayMode = null;
    refresh();
  },
  'deck-pick': function (index) {
    const run = Game.run;
    const deckIndex = Number(index);
    if (Game.overlayMode === 'upgrade' && run.deck[deckIndex] && !run.deck[deckIndex].upgraded) {
      run.deck[deckIndex].upgraded = true;
      SoundKit.bell();
      goToScreen('map');
    } else if (Game.overlayMode === 'remove' && run.deck[deckIndex]) {
      run.gold -= run.shop.removePrice;
      run.deck.splice(deckIndex, 1);
      Game.overlayMode = null;
      refresh();
    }
  },
};

function handleClick(event) {
  const target = event.target.closest('[data-action]');
  if (!target || target.disabled) return;
  const action = ACTIONS[target.getAttribute('data-action')];
  if (action) action(target.getAttribute('data-index'));
}

function handleKeydown(event) {
  const run = Game.run;
  if (event.key === 'Escape' && Game.overlayMode) {
    Game.overlayMode = null;
    refresh();
    return;
  }
  if (run.screen !== 'combat' || Game.overlayMode) return;
  if (event.key >= '1' && event.key <= '9') {
    const index = Number(event.key) - 1;
    if (playCard(run, index)) afterCombatAction();
  } else if (event.key === 'e' || event.key === 'E' || event.key === ' ') {
    event.preventDefault();
    endPlayerTurn(run);
    afterCombatAction();
  }
}

// ---- staged scenes for screenshots (?shot=cover|map|reward|boss) ----------
// Harmless debug states so the game's own screens can be photographed
// mid-run: a real fight, a real map, a real draft, the boss.
function stageScreenshotScene(run, shot) {
  run.floor = 6;
  run.gold = 187;
  run.hp = 54;
  run.fightsWon = 5;
  grantRelic(run, 'brass-compass');
  grantRelic(run, 'storm-glass');
  grantRelic(run, 'ember-in-a-jar');
  run.deck.push(makeCardInstance('kindled-heart'), makeCardInstance('shiver-of-eels', true),
    makeCardInstance('maelstrom'), makeCardInstance('floodgate-slam'), makeCardInstance('anchor-drop'));
  // Mark the road already climbed so the map tells the story.
  let node = run.map[0][1];
  for (let f = 0; f < 5 && node; f++) {
    node.visited = true;
    run.currentNodeId = node.id;
    node = findMapNode(run.map, node.next[0]);
  }
  if (shot === 'map') {
    run.screen = 'map';
    return;
  }
  if (shot === 'reward') {
    run.reward = {
      gold: 58,
      relic: relicDef('second-wick'),
      cards: [makeCardInstance('sunken-bell-toll'), makeCardInstance('rot-lantern'), makeCardInstance('perfect-trim')],
    };
    grantRelic(run, 'second-wick');
    run.screen = 'reward';
    return;
  }
  if (shot === 'shop') {
    run.shop = rollShopStock(run);
    run.screen = 'shop';
    return;
  }
  // cover and boss: live fights, mid-turn, intents showing.
  run.floor = shot === 'boss' ? 12 : 7;
  startCombat(run, shot === 'boss' ? 'boss' : 'combat');
  const combat = run.combat;
  if (shot === 'cover') {
    combat.enemies = [spawnEnemy(run.rng, 'lantern-eel', 7), spawnEnemy(run.rng, 'rust-crab', 7), spawnEnemy(run.rng, 'drowned-gull', 7)];
    combat.enemies[0].moveIndex = 2; // Coil Strike: ATTACK 10
    combat.enemies[1].moveIndex = 2; // Crush: ATTACK 13
    combat.enemies[1].hp = 24;
    combat.enemies[1].poison = 4;
    combat.enemies[1].vuln = 2;
    combat.enemies[2].moveIndex = 2; // Screech: DEBUFF
    combat.enemies[2].hp = 11;
    combat.message = 'Turn 3 — the Rust Crab is Exposed and rotting. Kindle is lit: Shiver of Eels hits for 5, three times.';
  } else {
    combat.enemies[0].hp = 96;
    combat.enemies[0].moveIndex = 4; // Keelbreaker: ATTACK 20
    combat.enemies[0].poison = 7;
    combat.enemies.push(spawnEnemy(run.rng, 'bilge-rat', 12));
    combat.enemies[1].moveIndex = 0;
    run.hp = 41;
    combat.message = 'The Undertow King raises the Keelbreaker — 18 damage incoming. Block, or finish him first.';
  }
  combat.turn = shot === 'boss' ? 5 : 3;
  combat.energy = 2;
  combat.block = 9;
  combat.strength = 2;
  combat.powers = [{ id: 'rotLantern', amount: 2 }];
  combat.hand = [
    makeCardInstance('shiver-of-eels', true),
    makeCardInstance('salt-ward', true),
    makeCardInstance('floodgate-slam'),
    makeCardInstance('brine-splash'),
    makeCardInstance('double-wick'),
  ];
  combat.selectedTarget = shot === 'boss' ? 0 : 1;
  pushFx(combat, { anchor: 'enemy-' + combat.selectedTarget, text: '-15', kind: 'big-damage' });
  pushFx(combat, { anchor: 'player', text: '+9 BLOCK', kind: 'block' });
  run.screen = 'combat';
}

function bootGame() {
  const params = new URLSearchParams(window.location.search);
  const seedParam = params.get('seed');
  const seed = seedParam ? seedFromText(seedParam) : (Date.now() % 1000000000) >>> 0;
  Game.run = newRun(seed);
  const shot = params.get('shot');
  if (shot) stageScreenshotScene(Game.run, shot);
  document.addEventListener('click', handleClick);
  document.addEventListener('keydown', handleKeydown);
  refresh();
}

document.addEventListener('DOMContentLoaded', bootGame);
