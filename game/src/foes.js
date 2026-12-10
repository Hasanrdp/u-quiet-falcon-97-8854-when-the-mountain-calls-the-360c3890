// foes.js — the mountain's inhabitants. Every foe telegraphs its next
// move, so an ordinary encounter is a choice with a price, not a surprise.
// Intents: lunge (strike adjacent), aim (shoot from 2 tiles), gather
// (freeze), charge (rush 2 tiles straight), circle (slip to a flank).

import { FOE_DEFS, INTENT_TEXT } from './config.js';
import { int, pick } from './random.js';

// Spawn the foes for a seed: crows low, hookjaws mid, wisps high,
// goats near the top, and the Great Hookjaw in its lair (beast quest).
export function spawnFoes(world) {
  const rng = world.rng;
  const foes = [];
  const taken = new Set();
  const key = (x, y) => `${x},${y}`;
  taken.add(key(world.start.x, world.start.y));
  taken.add(key(world.shrine.x, world.shrine.y));
  taken.add(key(world.cluePos.x, world.cluePos.y));
  for (const spot of Object.values(world.gearSpots)) taken.add(key(spot.x, spot.y));

  function place(kind, region, n) {
    for (let i = 0; i < n; i++) {
      for (let tries = 0; tries < 60; tries++) {
        const r = { x: (region % 3) * 24, y: Math.floor(region / 3) * 10, w: 24, h: 10 };
        const x = r.x + 2 + int(rng, r.w - 4);
        const y = r.y + 2 + int(rng, r.h - 4);
        const tile = world.grid[y][x];
        if (tile !== '.' && tile !== ',') continue;
        if (taken.has(key(x, y))) continue;
        taken.add(key(x, y));
        const def = FOE_DEFS[kind];
        foes.push({
          kind, glyph: def.glyph, name: def.name,
          hp: def.hp, maxHp: def.hp, dmg: def.dmg,
          x, y, sx: x, sy: y, intent: def.intent, pinned: 0, staggered: false, acted: false,
        });
        break;
      }
    }
  }

  place('crow', 1, 2);
  place('crow', 2, 2);
  place('hookjaw', 2, 2);
  place('hookjaw', 3, 2);
  place('hookjaw', 4, 1);
  place('wisp', 4, 2);
  place('wisp', 5, 1);
  place('goat', 5, 2);
  place('goat', 6, 1);
  place('goat', 7, 1);
  place('crow', 6, 1);
  place('hookjaw', 7, 1);
  if (world.questKey === 'beast') {
    const lair = world.objective;
    foes.push({
      kind: 'great', glyph: 'H', name: 'Great Hookjaw',
      hp: 12, maxHp: 12, dmg: 4, x: lair.x, y: lair.y, sx: lair.x, sy: lair.y,
      intent: 'lunge', pinned: 0, staggered: false, acted: false,
    });
  }
  return foes;
}

export function foeAt(foes, x, y) {
  return foes.find((f) => f.hp > 0 && f.x === x && f.y === y) || null;
}

export function adjacentFoe(foes, x, y) {
  return foes.find((f) => f.hp > 0 && Math.abs(f.x - x) + Math.abs(f.y - y) === 1) || null;
}

export function intentLine(foe) {
  const text = INTENT_TEXT[foe.intent] || INTENT_TEXT.lunge;
  return text.replace('{dmg}', String(foe.dmg));
}

// After acting, a foe picks its next intent. A circling foe sometimes
// switches to a lunge when it reaches a flank.
export function nextIntent(rng, foe, player) {
  if (foe.kind === 'crow') {
    const d = Math.abs(foe.x - player.x) + Math.abs(foe.y - player.y);
    foe.intent = d <= 3 ? 'aim' : 'circle';
  } else if (foe.kind === 'wisp') {
    foe.intent = pick(rng, ['gather', 'gather', 'circle']);
  } else if (foe.kind === 'goat') {
    foe.intent = 'charge';
  } else {
    foe.intent = pick(rng, ['lunge', 'lunge', 'circle']);
  }
}
