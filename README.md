# SALT & CINDER — a deckbuilder of the drowned light

![bounty](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)
![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/mietrea519-cyber/roguelike-deckbuilder-entry/rank.svg)
![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/mietrea519-cyber/roguelike-deckbuilder-entry/reward.svg)

A complete roguelike deckbuilder built for the make.fun bounty
[Make the best roguelike deckbuilder game](https://make.fun/c/best-roguelike-deckbuilder-game-20261212-1600).

The sea took the lighthouse. You are Wren, its keeper, climbing twelve flooded
floors with a deck of lantern-tricks to relight the lamp — past drowned gulls,
rust crabs, and the Undertow King who wears the wrecks as a crown.

## How it plays

- **Read the intent.** Every enemy telegraphs its next move — attack, block,
  buff, debuff, rot, summon — a full turn ahead, so every hit you take is a
  hit you chose not to prevent.
- **Spend 3 Energy** a turn from a hand of 5, drawn from a deck you build:
  draft 1 of 3 cards after every fight, from a library of 33 cards across
  starter / common / uncommon / rare.
- **Combine the deck.** Kindle (strength) scales multi-hit attacks, Exposed
  multiplies damage, Brine Rot ticks through Block, Block itself becomes a
  weapon with the Floodgate Slam, and powers like the Rot Lantern and Storm
  Lantern reshape every turn.
- **Choose your road** up a branching 12-floor map of fights, elites (relic
  rewards), rests (heal or upgrade a card), the Gull Market shop (cards,
  relics, broth, card removal), and story events — ending at the boss, the
  Undertow King, who summons the drowned mid-fight.
- 10 relics bend the rules; runs are seeded and reproducible; damage numbers,
  screen shake, card hover/play animation, and synthesised WebAudio effects
  carry the feel. Mouse, or keys 1–9 to play a card and E / Space to end turn.

## Layout

- `game/index.html` — the page; everything under `game/` plays offline in
  desktop Chrome with no network requests and no external assets.
- `game/src/cards.js` — the 33-card library and draft rolls.
- `game/src/enemies.js` — 11 enemy types, move patterns, intent descriptions.
- `game/src/relics.js` — 10 passive relics.
- `game/src/map-generator.js` — the branching tower of rooms.
- `game/src/run-state.js` — seeded RNG, run state, shop stock, events.
- `game/src/combat.js` — turns, energy, statuses, damage, spoils.
- `game/src/renderer.js` — every screen as legible DOM, floating combat text.
- `game/src/input.js` — mouse/keyboard routing and room-to-room flow.
- `game/src/audio.js` — synthesised sound effects, no audio files.
- `main.ts` — hands the entry in: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` via `vendor/makefun-game.ts`.

Run locally by opening `game/index.html`, or hand in with
`mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.
