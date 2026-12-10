// shots.js — the four screenshot scenes. Each one drives the real game
// into a state worth showing, then the normal renderer draws it: a fresh
// climb, an ordinary encounter with its priced answers, the pass changed
// on the way back, and a run's end. No pixels are faked anywhere.

import { TILE } from './config.js';
import { regionAt, triggerAvalanche } from './world.js';
import { walkableFor } from './combat.js';
import { foeAt } from './foes.js';

function nearFoe(game, kind) {
  const foe = game.foes.find((f) => f.kind === kind && f.hp > 0);
  if (!foe) return null;
  const spots = [
    { x: foe.x + 1, y: foe.y }, { x: foe.x - 1, y: foe.y },
    { x: foe.x, y: foe.y + 1 }, { x: foe.x, y: foe.y - 1 },
  ];
  for (const spot of spots) {
    if (walkableFor(game, spot.x, spot.y, 'player') && !foeAt(game.foes, spot.x, spot.y)) {
      return { foe, spot };
    }
  }
  return null;
}

function setLog(game, lines) {
  game.log = lines;
}

// Scene 1 — the climb begins: trailhead, shrine, quest and clue ahead.
function shotStart(game) {
  setLog(game, [
    `Seed ${game.seed}: ${game.world.quest.name}.`,
    'The trailhead waits. Find the clue stone (?) in region 2.',
    'Caches ($) hold the gear the pass demands.',
  ]);
}

// Scene 2 — an ordinary encounter: a Hookjaw beside the player, lunging
// next turn, with four priced answers on the panel.
function shotPlay(game) {
  const found = nearFoe(game, 'hookjaw');
  if (!found) return;
  const { foe, spot } = found;
  game.player.x = spot.x;
  game.player.y = spot.y;
  game.player.hp = 6;
  game.turns = 68;
  game.kills = 3;
  foe.intent = 'lunge';
  game.clueRead = true;
  game.gear.pitons = 3;
  game.gear.lantern = true;
  game.gear.rope = true;
  game.gear.stones = 2;
  const region = regionAt(game.player.x, game.player.y);
  setLog(game, [
    `Turn 68 — region ${region}. The Hookjaw has you in its sights.`,
    'It lunges next turn. Four answers, four prices.',
    'The clue was true: the relic sleeps in region 9.',
    'Pitons: 3. Lantern lit. Rope coiled.',
  ]);
}

// Scene 3 — the way back: the objective is done, the avalanche has
// changed the pass, and the player walks home through it.
function shotPlay2(game) {
  game.hasRelic = true;
  game.objectiveDone = true;
  game.clueRead = true;
  // The objective is taken, so its tile is gone from the map: the relic
  // no longer shows in region 9, the shards are gathered, the beast lies dead.
  const obj = game.world.objective;
  if (obj.kind === 'relic') game.world.grid[obj.y][obj.x] = TILE.floor;
  else if (obj.kind === 'shard') {
    for (const spot of obj.spots) game.world.grid[spot.y][spot.x] = TILE.floor;
  } else {
    const great = game.foes.find((f) => f.kind === 'great');
    if (great) great.hp = 0;
  }
  const lines = triggerAvalanche(game.world);
  game.player.hp = 5;
  game.turns = 112;
  game.kills = 5;
  game.gear.pitons = 1;
  game.gear.lantern = true;
  game.gear.rope = true;
  game.gear.crampons = true;
  game.gear.torch = true;
  // Stand in region 5, on open ground by the sealed east gate of region 4.
  outer: for (let y = 11; y < 19; y++) {
    for (let x = 25; x < 34; x++) {
      if (game.world.grid[y][x] === TILE.floor && !foeAt(game.foes, x, y)) {
        game.player.x = x;
        game.player.y = y;
        break outer;
      }
    }
  }
  const doneLine = game.world.questKey === 'relic'
    ? 'The Sun Relic is yours. Now walk home — the way back is not the way here.'
    : game.world.questKey === 'curse'
      ? 'The shards are broken at last. Now walk home — the way back is not the way here.'
      : 'The beast is driven out. Now walk home — the way back is not the way here.';
  setLog(game, [
    ...lines,
    doneLine,
    `Turn 112 — region ${regionAt(game.player.x, game.player.y)}. HP 5. The mountain is awake.`,
  ]);
}

// Scene 4 — the run's end: death in region 6, outcome reported in full.
function shotEnd(game) {
  const found = nearFoe(game, 'hookjaw');
  if (found) {
    game.player.x = found.spot.x;
    game.player.y = found.spot.y;
  }
  game.player.hp = 0;
  game.turns = 121;
  game.kills = 4;
  game.gear.lantern = true;
  game.gear.pitons = 1;
  game.clueRead = true;
  game.state = 'dead';
  game.deathLine = `Slain by the Hookjaw — the run ends in region ${regionAt(game.player.x, game.player.y)}, turn 121.`;
  setLog(game, [
    'The Hookjaw lunges. There is no step back left.',
    `Turn 121 — region ${regionAt(game.player.x, game.player.y)}. The mountain keeps you.`,
  ]);
}

export function setupShot(game, shot) {
  if (shot === 'start') shotStart(game);
  else if (shot === 'play') shotPlay(game);
  else if (shot === 'play2') shotPlay2(game);
  else if (shot === 'end') shotEnd(game);
  game.state = game.state === 'dead' ? 'dead' : 'play';
}
