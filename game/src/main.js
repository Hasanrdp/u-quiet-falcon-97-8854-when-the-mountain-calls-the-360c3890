// main.js — the game itself: state, turns, pickups, the quest, and the end.
// One player move is one turn; every foe then spends its turn. Death ends
// the run, and the run reports its outcome.

import { TILE, PLAYER_HP, PLAYER_DMG } from './config.js';
import { buildWorld, regionAt, triggerAvalanche } from './world.js';
import { spawnFoes, foeAt } from './foes.js';
import { newGear, cacheGear, addGear, hasGear } from './gear.js';
import { walkableFor, encounterOptions, applyOption, foeTurn } from './combat.js';
import { render } from './render.js';
import { bindInput } from './input.js';
import { freshSeed } from './random.js';
import { setupShot } from './shots.js';

export function newGame(seed) {
  const world = buildWorld(seed);
  const game = {
    world,
    seed,
    state: 'title',
    player: { x: world.start.x, y: world.start.y, hp: PLAYER_HP, maxHp: PLAYER_HP, frozen: 0 },
    foes: spawnFoes(world),
    gear: newGear(),
    turns: 0,
    kills: 0,
    log: [
      `Seed ${seed}: ${world.quest.name}.`,
      'The trailhead waits. Find the clue stone (?) in region 2.',
    ],
    clueRead: false,
    objectiveDone: false,
    shards: 0,
    hasRelic: false,
    beastSlain: false,
    deathLine: '',
    winLine: '',
  };
  return game;
}

function pushLog(game, lines) {
  for (const line of lines) game.log.push(line);
  if (game.log.length > 40) game.log.splice(0, game.log.length - 40);
}

// What the player steps onto: caches, clue, shrine, quest things, decoy.
function stepOnto(game) {
  const { world, player } = game;
  const tile = world.grid[player.y][player.x];
  const lines = [];
  if (tile === TILE.cache) {
    const found = cacheGear(world, player.x, player.y);
    if (found) {
      addGear(game.gear, found.name);
      game.gear.bread++;
      world.grid[player.y][player.x] = TILE.floor;
      lines.push(`Cache: ${found.gained}. Trail bread +1.`);
      if (found.name === 'pitons') lines.push('Pitons climb cliffs — and pin a foe for 3 turns.');
    }
  } else if (tile === TILE.clue && !game.clueRead) {
    game.clueRead = true;
    world.grid[player.y][player.x] = TILE.floor;
    lines.push('TRUE CLUE — ' + world.quest.clue);
  } else if (tile === TILE.relic) {
    game.hasRelic = true;
    world.grid[player.y][player.x] = TILE.floor;
    lines.push('The Sun Relic is yours — warm as a held coal. Carry it to the shrine.');
    finishObjective(game);
  } else if (tile === TILE.shard) {
    game.shards++;
    world.grid[player.y][player.x] = TILE.floor;
    lines.push(`Frost shard ${game.shards} of 3 — cold as regret.`);
    if (game.shards >= 3) finishObjective(game);
  } else if (tile === TILE.decoy) {
    world.grid[player.y][player.x] = TILE.floor;
    player.hp = Math.max(1, player.hp - 2);
    lines.push('A mimic’s lure! The gold idol bites — 2 HP. The clue warned you.');
  } else if (tile === TILE.lair && world.questKey === 'beast') {
    lines.push('The lair stinks of old snow and bone. The Great Hookjaw is here.');
  } else if (tile === TILE.shrine) {
    if (game.objectiveDone) return winGame(game);
    if (player.hp < player.maxHp) {
      player.hp = Math.min(player.maxHp, player.hp + 2);
      lines.push('The shrine warms you. +2 HP.');
    }
  }
  return lines;
}

// The objective is complete: the mountain answers by changing the pass.
function finishObjective(game) {
  game.objectiveDone = true;
  const lines = triggerAvalanche(game.world);
  pushLog(game, lines);
  pushLog(game, ['Return to the shrine (!) in region 1 — the way back is not the way here.']);
}

function winGame(game) {
  game.state = 'win';
  game.winLine = `You set the ${game.world.questKey === 'relic' ? 'Sun Relic' : game.world.questKey === 'curse' ? 'broken shards' : 'beast’s pelt'} on the shrine. ${game.world.quest.name} — done.`;
  return [`${game.world.quest.name} — done. The mountain lets you go.`];
}

function die(game, cause) {
  game.state = 'dead';
  game.deathLine = `${cause} — the run ends in region ${regionAt(game.player.x, game.player.y)}, turn ${game.turns}.`;
}

// One full turn: the player's action, then the mountain's.
function endTurn(game) {
  game.turns++;
  // Blizzard: a turn in the storm without a cloak costs 1 HP.
  const region = regionAt(game.player.x, game.player.y) - 1;
  if (game.world.dangers[region] === 'blizzard' && !hasGear(game.gear, 'cloak')) {
    game.player.hp -= 1;
    pushLog(game, ['The blizzard bites — 1 HP.']);
  }
  for (const foe of game.foes) {
    pushLog(game, foeTurn(game, foe));
    if (game.player.hp <= 0) {
      die(game, `Slain by the ${foe.name}`);
      return;
    }
  }
  if (game.player.hp <= 0) die(game, 'The cold and the climb took you');
}

function movePlayer(game, dx, dy) {
  const { player } = game;
  if (player.frozen > 0) {
    player.frozen--;
    pushLog(game, ['Frozen stiff — the turn passes.']);
    endTurn(game);
    return;
  }
  const nx = player.x + dx;
  const ny = player.y + dy;
  const foe = foeAt(game.foes, nx, ny);
  if (foe) {
    // Bumping a foe is a strike: the cheapest answer, at full price.
    const lines = applyOption(game, foe, '1');
    pushLog(game, lines);
    endTurn(game);
    return;
  }
  if (!walkableFor(game, nx, ny, 'player')) {
    const tile = game.world.grid[ny] ? game.world.grid[ny][nx] : TILE.wall;
    const blocked = {
      [TILE.cliff]: 'A cliff face. Pitons would let you climb it.',
      [TILE.bramble]: 'Bramble, thick as a wall. A torch would burn a path (B).',
      [TILE.chasm]: 'A broken bridge. A rope would span the gap.',
      [TILE.drift]: 'A snowdrift, chest-high. No way through.',
    }[tile] || 'No way through.';
    pushLog(game, [blocked]);
    return;
  }
  player.x = nx;
  player.y = ny;
  // Glare ice, without crampons, slides you a tile further.
  const region = regionAt(nx, ny) - 1;
  if (game.world.grid[ny][nx] === TILE.ice && !hasGear(game.gear, 'crampons')) {
    const sx = nx + dx;
    const sy = ny + dy;
    if (walkableFor(game, sx, sy, 'player') && !foeAt(game.foes, sx, sy)) {
      player.x = sx;
      player.y = sy;
      pushLog(game, ['You slide across the glare ice.']);
    } else {
      pushLog(game, ['You skid on the ice and catch yourself.']);
    }
  }
  pushLog(game, stepOnto(game) || []);
  if (game.state === 'win') return;
  endTurn(game);
}

function actions(game, draw) {
  return {
    begin() {
      game.state = 'play';
      draw();
    },
    newSeed() {
      const next = newGame(freshSeed());
      Object.assign(game, next);
      draw();
    },
    restart() {
      const next = newGame(freshSeed());
      Object.assign(game, next);
      game.state = 'play';
      draw();
    },
    move(dx, dy) {
      if (game.state !== 'play') return;
      movePlayer(game, dx, dy);
      draw();
    },
    encounter(key, foe) {
      if (game.state !== 'play') return;
      const opts = encounterOptions(game, foe);
      const opt = opts.find((o) => o.key === key);
      if (!opt || !opt.ok) {
        pushLog(game, [opt ? opt.why : 'No such answer.']);
        draw();
        return;
      }
      pushLog(game, applyOption(game, foe, key));
      endTurn(game);
      draw();
    },
    readClue() {
      if (game.state !== 'play') return;
      const { world, player } = game;
      const near = Math.abs(world.cluePos.x - player.x) + Math.abs(world.cluePos.y - player.y) <= 1;
      if (near && !game.clueRead) {
        game.clueRead = true;
        world.grid[world.cluePos.y][world.cluePos.x] = TILE.floor;
        pushLog(game, ['TRUE CLUE — ' + world.quest.clue]);
      } else if (game.clueRead) {
        pushLog(game, ['The clue is already yours: ' + world.quest.clue]);
      } else {
        pushLog(game, ['No clue stone within reach. Find (?) in region 2.']);
      }
      draw();
    },
    burnBramble() {
      if (game.state !== 'play') return;
      if (!hasGear(game.gear, 'torch')) {
        pushLog(game, ['No torch — the bramble holds.']);
        draw();
        return;
      }
      const { world, player } = game;
      let burned = false;
      for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
        if (world.grid[player.y + dy][player.x + dx] === TILE.bramble) {
          world.grid[player.y + dy][player.x + dx] = TILE.floor;
          burned = true;
        }
      }
      pushLog(game, burned ? ['The torch eats the bramble. A path opens.'] : ['No bramble within reach.']);
      if (burned) endTurn(game);
      draw();
    },
    eatBread() {
      if (game.state !== 'play') return;
      if (game.gear.bread <= 0) {
        pushLog(game, ['No trail bread left.']);
      } else if (game.player.hp >= game.player.maxHp) {
        pushLog(game, ['Already hale — save the bread.']);
      } else {
        game.gear.bread--;
        game.player.hp = Math.min(game.player.maxHp, game.player.hp + 3);
        pushLog(game, ['Trail bread. +3 HP.']);
        endTurn(game);
      }
      draw();
    },
  };
}

// Boot: read the seed and the shot scene from the URL, build, bind, draw.
export function boot(canvas) {
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(window.location.search);
  const seed = Number(params.get('seed')) || freshSeed();
  const game = newGame(seed);
  const draw = () => render(ctx, game);
  const acts = actions(game, draw);
  bindInput(game, canvas, acts);
  const shot = params.get('shot');
  if (shot) {
    // A shot scene sets its own state (play, or dead for the end scene);
    // boot must not clobber it back to play.
    setupShot(game, shot);
  }
  draw();
  return game;
}

// Exposed for the shot scenes and for play-testing from the console.
export { movePlayer, stepOnto, endTurn, finishObjective };
