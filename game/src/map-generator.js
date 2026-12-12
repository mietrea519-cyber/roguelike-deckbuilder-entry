// map-generator.js — the branching tower the keeper climbs.
// 12 floors of rooms (combat, elite, rest, shop, event) that braid upward
// into one boss room: the map that ends the run, one way or the other.

'use strict';

const MAP_FLOORS = 12;
const ROOM_TYPES = {
  combat: { label: 'Fight', glyph: '⚔', hue: 14 },
  elite: { label: 'Elite', glyph: '♛', hue: 320 },
  rest: { label: 'Rest', glyph: '☾', hue: 150 },
  shop: { label: 'Shop', glyph: '◎', hue: 46 },
  event: { label: 'Event', glyph: '?', hue: 265 },
  boss: { label: 'BOSS', glyph: '♚', hue: 190 },
};

function roomTypeForFloor(rng, floor) {
  if (floor === 1) return 'combat';
  if (floor === MAP_FLOORS - 1) return 'rest'; // a breath before the king
  const roll = rng.next();
  if (floor >= 4 && roll < 0.16) return 'elite';
  if (roll < 0.30) return 'rest';
  if (roll < 0.42) return 'shop';
  if (roll < 0.58) return 'event';
  return 'combat';
}

// Nodes carry grid coordinates (floor, lane) plus jitter for a hand-drawn feel;
// edges connect each node to 1-2 nodes on the floor above.
function generateTowerMap(rng) {
  const floors = [];
  for (let floor = 1; floor <= MAP_FLOORS; floor++) {
    const lanes = floor === MAP_FLOORS ? 1 : 3 + rng.int(2); // 3-4 rooms, then the boss
    const nodes = [];
    for (let lane = 0; lane < lanes; lane++) {
      nodes.push({
        id: 'f' + floor + 'n' + lane,
        floor: floor,
        lane: lane,
        lanes: lanes,
        type: floor === MAP_FLOORS ? 'boss' : roomTypeForFloor(rng, floor),
        jitterX: (rng.next() - 0.5) * 0.16,
        jitterY: (rng.next() - 0.5) * 0.2,
        next: [],
        visited: false,
      });
    }
    floors.push(nodes);
  }
  for (let f = 0; f < floors.length - 1; f++) {
    const here = floors[f];
    const above = floors[f + 1];
    for (const node of here) {
      const targets = new Set();
      const nearest = Math.round((node.lane / Math.max(1, here.length - 1)) * (above.length - 1));
      targets.add(above[Math.max(0, Math.min(above.length - 1, nearest))].id);
      if (rng.next() < 0.55) {
        const drift = nearest + (rng.next() < 0.5 ? -1 : 1);
        if (drift >= 0 && drift < above.length) targets.add(above[drift].id);
      }
      node.next = Array.from(targets);
    }
    // No orphan rooms: every node above must be reachable from below.
    for (const up of above) {
      if (!here.some((n) => n.next.indexOf(up.id) !== -1)) {
        const nearest = Math.round((up.lane / Math.max(1, above.length - 1)) * (here.length - 1));
        here[Math.max(0, Math.min(here.length - 1, nearest))].next.push(up.id);
      }
    }
  }
  return floors;
}

function findMapNode(floors, nodeId) {
  for (const row of floors) {
    for (const node of row) if (node.id === nodeId) return node;
  }
  return null;
}

// Rooms the keeper may step into next: floor 1 at the start, then the
// current node's upward edges.
function reachableNodes(run) {
  if (!run.currentNodeId) return run.map[0].slice();
  const current = findMapNode(run.map, run.currentNodeId);
  if (!current) return [];
  return current.next.map((id) => findMapNode(run.map, id)).filter(Boolean);
}
