// renderer.js — every screen of SALT & CINDER as DOM.
// Cards are real DOM so their names, costs and text stay legible at a glance;
// the arena, map and shop are built from the same small helpers.

'use strict';

function esc(text) {
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function statusPills(entity, isPlayer) {
  const pills = [];
  if (entity.block > 0) pills.push('<span class="pill pill-block">⛨ Block ' + entity.block + '</span>');
  if (entity.strength > 0) pills.push('<span class="pill pill-buff">▲ ' + (isPlayer ? 'Kindle' : 'Strength') + ' ' + entity.strength + '</span>');
  if (entity.poison > 0) pills.push('<span class="pill pill-poison">☣ Brine Rot ' + entity.poison + '</span>');
  if (entity.vuln > 0) pills.push('<span class="pill pill-debuff">◎ Exposed ' + entity.vuln + '</span>');
  if (entity.weak > 0) pills.push('<span class="pill pill-debuff">▼ Dimmed ' + entity.weak + '</span>');
  return pills.join('');
}

function hpBarHtml(hp, maxHp, extraClass) {
  const pct = Math.max(0, Math.round((hp / maxHp) * 100));
  return '<div class="hpbar ' + (extraClass || '') + '"><div class="hpfill" style="width:' + pct + '%"></div>' +
    '<span class="hptext">♥ ' + hp + ' / ' + maxHp + '</span></div>';
}

// One legible card. `opts`: { action, index, playable, costOverride, price, sold, small }
function cardHtml(instance, opts) {
  opts = opts || {};
  const def = cardDef(instance.id);
  const cost = opts.costOverride !== undefined ? opts.costOverride : def.cost;
  const classes = ['card', 'card-' + def.type, 'rarity-' + def.rarity];
  if (opts.playable === false) classes.push('card-unplayable');
  if (opts.playable === true) classes.push('card-playable');
  if (opts.small) classes.push('card-small');
  if (opts.sold) classes.push('card-sold');
  const attrs = opts.action ? ' data-action="' + opts.action + '" data-index="' + (opts.index || 0) + '"' : '';
  const priceTag = opts.price !== undefined
    ? '<div class="price-tag">' + (opts.sold ? 'SOLD' : '◎ ' + opts.price + ' gold') + '</div>' : '';
  return '<div class="' + classes.join(' ') + '"' + attrs + ' style="--hue:' + def.hue + '">' +
    '<div class="card-cost">' + cost + '</div>' +
    '<div class="card-name">' + esc(displayNameOf(instance)) + '</div>' +
    '<div class="card-art"><span class="card-glyph">' + def.glyph + '</span></div>' +
    '<div class="card-type">' + CARD_TYPES[def.type] + ' · ' + def.rarity + '</div>' +
    '<div class="card-text">' + esc(textOf(instance)) + '</div>' +
    priceTag +
    '</div>';
}

function renderTopbar(run) {
  const relics = run.relics.map((id) => {
    const relic = relicDef(id);
    return '<span class="relic-chip" title="' + esc(relic.name + ' — ' + relic.text) + '" style="--hue:' + relic.hue + '">' + relic.glyph + '</span>';
  }).join('');
  document.getElementById('topbar').innerHTML =
    '<div class="brand">SALT <span>&amp;</span> CINDER</div>' +
    '<div class="top-stat keeper-name">♜ Wren, the Keeper</div>' +
    '<div class="top-hp">' + hpBarHtml(run.hp, run.maxHp) + '</div>' +
    '<div class="top-stat gold">◎ ' + run.gold + ' gold</div>' +
    '<div class="top-stat">Floor ' + Math.max(1, run.floor) + ' / ' + MAP_FLOORS + '</div>' +
    '<button class="top-stat deck-button" data-action="view-deck">▦ Deck ' + run.deck.length + '</button>' +
    '<div class="relic-row">' + (relics || '<span class="relic-none">no relics yet</span>') + '</div>';
}

// ---- title ----------------------------------------------------------------
function titleScreenHtml(run) {
  const showcase = ['sunken-bell-toll', 'kindled-heart', 'maelstrom', 'anchor-drop']
    .map((id, i) => '<div class="showcase-card" style="--tilt:' + ((i - 1.5) * 5) + 'deg">' +
      cardHtml(makeCardInstance(id), {}) + '</div>').join('');
  return '<section class="title-screen">' +
    '<div class="title-left">' +
    '<div class="title-kicker">A ROGUELIKE DECKBUILDER OF THE DROWNED LIGHT</div>' +
    '<h1 class="game-title">SALT<br><span>&amp;</span> CINDER</h1>' +
    '<p class="title-blurb">The sea took the lighthouse. You are Wren, its keeper, climbing ' +
    'twelve flooded floors with a deck of lantern-tricks to relight the lamp — ' +
    'past drowned gulls, rust crabs, and the Undertow King who wears the wrecks as a crown.</p>' +
    '<div class="title-rules">' +
    '<div>⚔ <b>Read the intent.</b> Every enemy shows its next move — attack, block, buff, debuff — a full turn ahead.</div>' +
    '<div>✦ <b>Spend 3 Energy</b> a turn from a hand of 5. Draft 1 of 3 cards after every fight.</div>' +
    '<div>☣ <b>Combine the deck:</b> Kindle scales multi-hits, Exposed multiplies, Brine Rot ticks through Block.</div>' +
    '<div>♚ <b>Choose your road</b> up the branching map — elites pay relics, rests mend or upgrade, the boss ends the run.</div>' +
    '</div>' +
    '<button class="big-button" data-action="start-run">▶ &nbsp;Begin the climb</button>' +
    '<div class="title-hint">Mouse, or keys 1–9 to play a card · E / Space to end turn · seed ' + run.seed + '</div>' +
    '</div>' +
    '<div class="title-right"><div class="showcase-fan">' + showcase + '</div></div>' +
    '</section>';
}

// ---- map ------------------------------------------------------------------
function mapScreenHtml(run) {
  const reachable = reachableNodes(run).map((n) => n.id);
  const width = 860;
  const height = 684;
  const pos = {};
  for (const row of run.map) {
    for (const node of row) {
      const x = ((node.lane + 0.5) / node.lanes + node.jitterX) * width;
      const y = 48 + (1 - (node.floor - 0.5) / MAP_FLOORS) * (height - 86) + node.jitterY * 16;
      pos[node.id] = { x: x, y: y };
    }
  }
  let edges = '';
  for (const row of run.map) {
    for (const node of row) {
      for (const nextId of node.next) {
        const a = pos[node.id];
        const b = pos[nextId];
        const active = node.id === run.currentNodeId && reachable.indexOf(nextId) !== -1;
        edges += '<line x1="' + a.x + '" y1="' + a.y + '" x2="' + b.x + '" y2="' + b.y + '" class="map-edge' + (active ? ' map-edge-active' : '') + '"/>';
      }
    }
  }
  let nodes = '';
  for (const row of run.map) {
    for (const node of row) {
      const room = ROOM_TYPES[node.type];
      const isReachable = reachable.indexOf(node.id) !== -1;
      const isCurrent = node.id === run.currentNodeId;
      const classes = ['map-node', 'room-' + node.type];
      if (isReachable) classes.push('map-node-reachable');
      if (node.visited) classes.push('map-node-visited');
      if (isCurrent) classes.push('map-node-current');
      nodes += '<button class="' + classes.join(' ') + '" style="left:' + pos[node.id].x + 'px;top:' + pos[node.id].y + 'px;--hue:' + room.hue + '"' +
        (isReachable ? ' data-action="enter-node" data-index="' + node.id + '"' : ' disabled') +
        ' title="Floor ' + node.floor + ' — ' + room.label + '">' +
        '<span class="map-node-glyph">' + room.glyph + '</span>' +
        '<span class="map-node-label">' + room.label + '</span></button>';
    }
  }
  const legend = Object.keys(ROOM_TYPES).map((key) => {
    const room = ROOM_TYPES[key];
    return '<div class="legend-row"><span class="legend-glyph" style="--hue:' + room.hue + '">' + room.glyph + '</span> ' + room.label + '</div>';
  }).join('');
  return '<section class="map-screen">' +
    '<div class="map-board" style="width:' + width + 'px;height:' + height + 'px">' +
    '<svg class="map-edges" width="' + width + '" height="' + height + '">' + edges + '</svg>' + nodes +
    '<div class="map-sea-label">▲ THE LAMP ROOM — floor ' + MAP_FLOORS + '</div>' +
    '<div class="map-sea-label map-sea-bottom">▼ THE FLOODED DOOR — floor 1</div>' +
    '</div>' +
    '<aside class="map-side">' +
    '<h2>The Drowned Tower</h2>' +
    '<p>Twelve floors between you and the lamp. Glowing rooms are open to you — pick the road your deck can survive.</p>' +
    '<div class="legend">' + legend + '</div>' +
    '<div class="map-stats">' +
    '<div>♥ HP <b>' + run.hp + ' / ' + run.maxHp + '</b></div>' +
    '<div>◎ Gold <b>' + run.gold + '</b></div>' +
    '<div>▦ Deck <b>' + run.deck.length + ' cards</b></div>' +
    '<div>⚔ Fights won <b>' + run.fightsWon + '</b></div>' +
    '</div>' +
    '<p class="map-tip">Elites guard relics. Rests heal or upgrade a card. The Undertow King waits at the top — the run ends there, lit or drowned.</p>' +
    '</aside></section>';
}

// ---- combat ---------------------------------------------------------------
function enemyHtml(run, enemy, index) {
  const combat = run.combat;
  const intent = describeIntent(enemy);
  const dead = enemy.hp <= 0;
  const selected = combat.selectedTarget === index && !dead;
  return '<div class="enemy' + (dead ? ' enemy-dead' : '') + (selected ? ' enemy-selected' : '') +
    (enemy.boss ? ' enemy-boss' : '') + (enemy.elite ? ' enemy-elite' : '') + '"' +
    ' data-anchor="enemy-' + index + '" data-action="select-target" data-index="' + index + '" style="--hue:' + enemy.hue + '">' +
    (dead ? '<div class="intent intent-dead">DROWNED</div>'
      : '<div class="intent intent-' + intent.kind + '" title="' + esc(enemy.name + ' will use ' + intent.detail) + '">' +
        intent.icon + ' ' + intent.label + '<span class="intent-detail">' + esc(intent.detail) + '</span></div>') +
    '<div class="enemy-art"><span class="enemy-glyph">' + enemy.glyph + '</span>' +
    (enemy.elite ? '<span class="enemy-tag">ELITE</span>' : '') +
    (enemy.boss ? '<span class="enemy-tag">BOSS</span>' : '') + '</div>' +
    '<div class="enemy-name">' + esc(enemy.name) + '</div>' +
    hpBarHtml(enemy.hp, enemy.maxHp, 'hpbar-enemy') +
    '<div class="pill-row">' + statusPills(enemy, false) + '</div>' +
    (selected ? '<div class="target-marker">▼ TARGET</div>' : '') +
    '</div>';
}

function combatScreenHtml(run) {
  const combat = run.combat;
  const enemies = combat.enemies.map((enemy, i) => enemyHtml(run, enemy, i)).join('');
  const hand = combat.hand.map((instance, i) => {
    const playable = canPlayCard(run, i);
    const tilt = (i - (combat.hand.length - 1) / 2) * 2.2;
    return '<div class="hand-slot" style="--tilt:' + tilt + 'deg;z-index:' + (10 + i) + '">' +
      cardHtml(instance, { action: 'play-card', index: i, playable: playable, costOverride: cardCostFor(run, instance) }) +
      '<div class="hand-key">' + (i + 1) + '</div></div>';
  }).join('');
  const powers = combat.powers.map((power) => {
    const names = { rotLantern: '☣ Rot Lantern', keepersOath: "♱ Keeper's Oath", ironKeel: '⬣ Iron Keel', stormLantern: 'Ϟ Storm Lantern' };
    return '<span class="pill pill-power">' + (names[power.id] || power.id) + ' ' + power.amount + '</span>';
  }).join('');
  const banner = combat.over
    ? '<div class="combat-banner">' + (combat.won ? '✦ THE WAY IS CLEAR ✦' : '☾ THE SEA TAKES THE LIGHT ☾') + '</div>'
    : '';
  return '<section class="combat-screen">' +
    '<div class="arena">' +
    '<div class="keeper" data-anchor="player">' +
    '<div class="keeper-art"><span class="keeper-glyph">♜</span><span class="keeper-lantern">✦</span></div>' +
    '<div class="enemy-name">Wren, the Keeper</div>' +
    hpBarHtml(run.hp, run.maxHp) +
    '<div class="pill-row">' + statusPills(combat, true) + powers + '</div>' +
    '</div>' +
    '<div class="arena-vs">⚔</div>' +
    '<div class="enemy-row">' + enemies + '</div>' +
    banner +
    '</div>' +
    '<div class="combat-message">' + esc(combat.message) + '</div>' +
    '<div class="hand-bar">' +
    '<div class="pile pile-draw" title="Draw pile"><div class="pile-count">' + combat.drawPile.length + '</div><div class="pile-label">DRAW<br>PILE</div></div>' +
    '<div class="energy-orb" title="Energy"><span class="energy-now">' + combat.energy + '</span><span class="energy-max">/ ' + BASE_ENERGY + '</span><div class="energy-label">ENERGY</div></div>' +
    '<div class="hand">' + (hand || '<div class="hand-empty">No cards in hand — end the turn.</div>') + '</div>' +
    '<div class="pile pile-discard" title="Discard pile"><div class="pile-count">' + combat.discardPile.length + '</div><div class="pile-label">DISCARD</div></div>' +
    '<button class="end-turn-button" data-action="end-turn"' + (combat.over ? ' disabled' : '') + '>END<br>TURN ▶</button>' +
    '</div>' +
    '<div class="combat-hint">Click a card to play it · click an enemy to target · keys 1–9 play · E ends turn · Turn ' + combat.turn + '</div>' +
    '</section>';
}

// ---- reward / shop / rest / event -----------------------------------------
function rewardScreenHtml(run) {
  const reward = run.reward;
  const choices = reward.cards.map((instance, i) =>
    '<div class="reward-choice">' + cardHtml(instance, { action: 'take-reward', index: i }) + '</div>').join('');
  const relicLine = reward.relic
    ? '<div class="reward-relic">✦ Relic claimed: <b>' + esc(reward.relic.name) + '</b> — ' + esc(reward.relic.text) + '</div>' : '';
  return '<section class="panel-screen">' +
    '<h2 class="panel-title">✦ Spoils of Floor ' + run.floor + '</h2>' +
    '<p class="panel-sub">You salvage <b class="gold">◎ ' + reward.gold + ' gold</b> from the wreckage. ' +
    'Choose <b>one card</b> to add to your deck — every draft bends the run.</p>' +
    relicLine +
    '<div class="reward-row">' + choices + '</div>' +
    '<button class="ghost-button" data-action="skip-reward">Skip — keep the deck lean</button>' +
    '</section>';
}

function shopScreenHtml(run) {
  const shop = run.shop;
  const cards = shop.cards.map((entry, i) =>
    '<div class="shop-slot">' + cardHtml(entry.instance, {
      action: entry.sold ? null : 'buy-card', index: i, price: entry.price, sold: entry.sold,
      playable: !entry.sold && run.gold >= entry.price,
    }) + '</div>').join('');
  const relicSlot = shop.relic
    ? '<div class="shop-service' + (shop.relic.sold ? ' service-sold' : '') + '">' +
      '<div class="service-glyph" style="--hue:' + relicDef(shop.relic.id).hue + '">' + relicDef(shop.relic.id).glyph + '</div>' +
      '<div class="service-name">' + esc(relicDef(shop.relic.id).name) + '</div>' +
      '<div class="service-text">' + esc(relicDef(shop.relic.id).text) + '</div>' +
      '<button class="service-button" data-action="buy-relic"' + (shop.relic.sold || run.gold < shop.relic.price ? ' disabled' : '') + '>' +
      (shop.relic.sold ? 'SOLD' : 'Buy · ◎ ' + shop.relic.price) + '</button></div>'
    : '<div class="shop-service"><div class="service-name">Relic shelf bare</div><div class="service-text">You own every treasure the tower had.</div></div>';
  return '<section class="panel-screen shop-screen">' +
    '<h2 class="panel-title">◎ The Gull Market</h2>' +
    '<p class="panel-sub">Shiny things, honestly priced. You carry <b class="gold">◎ ' + run.gold + ' gold</b>.</p>' +
    '<div class="shop-cards">' + cards + '</div>' +
    '<div class="shop-services">' + relicSlot +
    '<div class="shop-service"><div class="service-glyph" style="--hue:150">✚</div>' +
    '<div class="service-name">Hot Broth</div><div class="service-text">Heal 15 HP.</div>' +
    '<button class="service-button" data-action="buy-heal"' + (run.gold < shop.healPrice || run.hp >= run.maxHp ? ' disabled' : '') + '>Buy · ◎ ' + shop.healPrice + '</button></div>' +
    '<div class="shop-service"><div class="service-glyph" style="--hue:14">✂</div>' +
    '<div class="service-name">Card Removal</div><div class="service-text">Remove one card from your deck, forever.</div>' +
    '<button class="service-button" data-action="buy-remove"' + (run.gold < shop.removePrice ? ' disabled' : '') + '>Buy · ◎ ' + shop.removePrice + '</button></div>' +
    '</div>' +
    '<button class="big-button" data-action="leave-room">Leave the market ▶</button>' +
    '</section>';
}

function restScreenHtml(run) {
  const healAmount = Math.floor(run.maxHp * 0.3);
  return '<section class="panel-screen">' +
    '<h2 class="panel-title">☾ A Dry Landing</h2>' +
    '<p class="panel-sub">A ledge above the waterline, a hook for the lantern, a moment that is yours. ' +
    'HP <b>' + run.hp + ' / ' + run.maxHp + '</b> — choose one.</p>' +
    '<div class="choice-row">' +
    '<button class="choice-card" data-action="rest-heal"><span class="choice-glyph" style="--hue:150">✚</span>' +
    '<span class="choice-name">Rest</span><span class="choice-text">Heal ' + healAmount + ' HP (30% of max).</span></button>' +
    '<button class="choice-card" data-action="rest-upgrade"><span class="choice-glyph" style="--hue:42">✦</span>' +
    '<span class="choice-name">Trim the Wick</span><span class="choice-text">Upgrade one card in your deck, permanently.</span></button>' +
    '</div></section>';
}

function eventScreenHtml(run) {
  const event = run.event;
  if (event.result) {
    return '<section class="panel-screen">' +
      '<h2 class="panel-title"><span style="color:hsl(' + event.hue + ',80%,72%)">' + event.glyph + '</span> ' + esc(event.title) + '</h2>' +
      '<p class="event-result">' + esc(event.result) + '</p>' +
      '<button class="big-button" data-action="leave-room">Climb on ▶</button></section>';
  }
  const choices = event.choices.map((choice, i) =>
    '<button class="event-choice" data-action="event-choice" data-index="' + i + '">' + esc(choice.label) + '</button>').join('');
  return '<section class="panel-screen">' +
    '<h2 class="panel-title"><span style="color:hsl(' + event.hue + ',80%,72%)">' + event.glyph + '</span> ' + esc(event.title) + '</h2>' +
    '<p class="event-body">' + esc(event.body) + '</p>' +
    '<div class="event-choices">' + choices + '</div></section>';
}

// ---- endings ---------------------------------------------------------------
function endingScreenHtml(run, won) {
  const stats =
    '<div class="ending-stats">' +
    '<div>Floor reached<b>' + run.floor + ' / ' + MAP_FLOORS + '</b></div>' +
    '<div>Fights won<b>' + run.fightsWon + '</b></div>' +
    '<div>Cards played<b>' + run.cardsPlayed + '</b></div>' +
    '<div>Deck size<b>' + run.deck.length + '</b></div>' +
    '<div>Relics<b>' + run.relics.length + '</b></div>' +
    '<div>Seed<b>' + run.seed + '</b></div></div>';
  if (won) {
    return '<section class="panel-screen ending ending-won">' +
      '<div class="ending-glyph">☀</div>' +
      '<h2 class="panel-title">THE LAMP IS LIT</h2>' +
      '<p class="panel-sub">The Undertow King sinks with his crown of wrecks, and Wren trims the great wick. ' +
      'Light rolls out over the water like a held breath released. Ships you will never see turn, safe, toward home.</p>' +
      stats + '<button class="big-button" data-action="new-run">▶ &nbsp;Climb again (new seed)</button></section>';
  }
  return '<section class="panel-screen ending ending-lost">' +
    '<div class="ending-glyph">☾</div>' +
    '<h2 class="panel-title">THE LIGHT GOES OUT</h2>' +
    '<p class="panel-sub">The tower keeps another keeper. But the deck remembers, the seed reshuffles, ' +
    'and somewhere below a lantern is being lit again.</p>' +
    stats + '<button class="big-button" data-action="new-run">▶ &nbsp;Try the climb again</button></section>';
}

// ---- deck overlay ----------------------------------------------------------
function deckOverlayHtml(run, mode) {
  // mode: view | upgrade | remove
  const sorted = run.deck.map((instance, i) => ({ instance: instance, index: i }))
    .sort((a, b) => RARITY_ORDER[cardDef(b.instance.id).rarity] - RARITY_ORDER[cardDef(a.instance.id).rarity]);
  const cards = sorted.map((entry) => {
    const actionable = mode === 'remove' || (mode === 'upgrade' && !entry.instance.upgraded);
    return cardHtml(entry.instance, {
      small: true,
      action: actionable ? 'deck-pick' : null,
      index: entry.index,
      playable: actionable ? true : undefined,
    });
  }).join('');
  const titles = { view: '▦ Your Deck (' + run.deck.length + ' cards)', upgrade: '✦ Choose a card to upgrade', remove: '✂ Choose a card to remove' };
  return '<div class="overlay"><div class="overlay-panel">' +
    '<div class="overlay-head"><h3>' + titles[mode] + '</h3>' +
    '<button class="ghost-button" data-action="close-overlay">✕ Close</button></div>' +
    '<div class="deck-grid">' + cards + '</div></div></div>';
}

// ---- master render + floating combat text ---------------------------------
function renderGame(run, overlayMode) {
  renderTopbar(run);
  let html = '';
  switch (run.screen) {
    case 'title': html = titleScreenHtml(run); break;
    case 'map': html = mapScreenHtml(run); break;
    case 'combat': html = combatScreenHtml(run); break;
    case 'reward': html = rewardScreenHtml(run); break;
    case 'shop': html = shopScreenHtml(run); break;
    case 'rest': html = restScreenHtml(run); break;
    case 'event': html = eventScreenHtml(run); break;
    case 'victory': html = endingScreenHtml(run, true); break;
    case 'defeat': html = endingScreenHtml(run, false); break;
    default: html = titleScreenHtml(run);
  }
  if (overlayMode) html += deckOverlayHtml(run, overlayMode);
  document.getElementById('screen').innerHTML = html;
  flushFxEvents(run);
}

// Floating damage numbers and screen shake, spawned over the fresh DOM.
function flushFxEvents(run) {
  const combat = run.combat;
  if (!combat || combat.fxEvents.length === 0) return;
  const layer = document.getElementById('fx-layer');
  const stage = document.getElementById('stage');
  const stageRect = stage.getBoundingClientRect();
  const events = combat.fxEvents.splice(0, combat.fxEvents.length);
  events.forEach((event, i) => {
    if (event.kind === 'shake') {
      stage.classList.remove('stage-shake');
      void stage.offsetWidth;
      stage.classList.add('stage-shake');
      return;
    }
    const anchor = document.querySelector('[data-anchor="' + event.anchor + '"]');
    if (!anchor) return;
    const rect = anchor.getBoundingClientRect();
    const floater = document.createElement('div');
    floater.className = 'floater floater-' + event.kind;
    floater.textContent = event.text;
    floater.style.left = (rect.left - stageRect.left + rect.width / 2 + (i % 3 - 1) * 26) + 'px';
    floater.style.top = (rect.top - stageRect.top + 96 + (i % 2) * 30) + 'px';
    floater.style.animationDelay = (i * 110 - 260) + 'ms';
    layer.appendChild(floater);
    setTimeout(() => floater.remove(), 1500 + i * 90);
  });
}
