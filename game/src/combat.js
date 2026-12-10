// combat.js — the encounter: what a foe telegraphs, what each answer costs,
// and how foes spend their turn. Every option names its price up front,
// because the choice — not the damage roll — is the game.

import { TILE, SOLID, PLAYER_DMG } from './config.js';
import { hasGear } from './gear.js';
import { foeAt, nextIntent } from './foes.js';

export const DEADLY = new Set([TILE.chasm, TILE.water]);

// Can `who` ('player' | 'foe') step onto (x, y)?
export function walkableFor(game, x, y, who) {
  const { world, gear } = game;
  if (x < 0 || y < 0 || x >= world.grid[0].length || y >= world.grid.length) return false;
  const tile = world.grid[y][x];
  if (who === 'foe') {
    return tile === TILE.floor || tile === TILE.scree || tile === TILE.ice || tile === TILE.bridge;
  }
  if (tile === TILE.cliff) return hasGear(gear, 'pitons');
  if (tile === TILE.chasm) {
    // The broken link of the chasm bridge: crossable only with a rope.
    const bridge = bridgeGap(world, x, y);
    return bridge && hasGear(gear, 'rope');
  }
  if (SOLID.has(tile)) return false;
  return true;
}

// The broken link of a chasm region's bridge, if (x, y) is it.
export function bridgeGap(world, x, y) {
  for (const [region, kind] of Object.entries(world.dangers)) {
    if (kind !== 'chasm') continue;
    const b = world.dangerState[region] && world.dangerState[region].bridge;
    if (b && b.x === x && b.y === y) return true;
  }
  return false;
}

// The encounter panel: five priced answers to the foe beside the player.
// Each entry: { key, label, price, ok, why } — why names the blocker.
export function encounterOptions(game, foe) {
  const { gear, player } = game;
  const dx = Math.sign(player.x - foe.x);
  const dy = Math.sign(player.y - foe.y);
  const behindX = player.x + dx;
  const behindY = player.y + dy;
  const stepOk = walkableFor(game, behindX, behindY, 'player') && !foeAt(game.foes, behindX, behindY);
  const shoveX = foe.x - dx;
  const shoveY = foe.y - dy;
  const shoveTile = game.world.grid[shoveY] ? game.world.grid[shoveY][shoveX] : TILE.wall;
  const shoveDeadly = DEADLY.has(shoveTile);
  const shoveOk = walkableFor(game, shoveX, shoveY, 'foe') || shoveDeadly;
  const strikeDmg = foe.kind === 'great' && hasGear(gear, 'torch') ? PLAYER_DMG * 2 : PLAYER_DMG;
  const hitsToKill = Math.ceil(foe.hp / strikeDmg);

  return [
    {
      key: '1', label: 'STRIKE',
      price: `${strikeDmg} damage — kills in ${hitsToKill} hit${hitsToKill > 1 ? 's' : ''}; it strikes back for ${foe.dmg} if it lives.`,
      ok: true,
    },
    {
      key: '2', label: 'SHOVE',
      price: shoveDeadly
        ? 'Push it into the ' + (shoveTile === TILE.chasm ? 'chasm' : 'water') + ' — it dies. No damage to you, but you lose its loot.'
        : 'Push it back a tile; it staggers and loses its next turn. No damage either way.',
      ok: shoveOk,
      why: shoveOk ? '' : 'No room behind it — a wall is at its back.',
    },
    {
      key: '3', label: 'PIN WITH PITON',
      price: 'Spend 1 piton: pinned 3 turns, and you step back. It cannot act at all.',
      ok: gear.pitons > 0,
      why: gear.pitons > 0 ? '' : 'You carry no pitons.',
    },
    {
      key: '4', label: 'STEP BACK',
      price: 'Slip away; its telegraphed attack hits empty air. It keeps its ground.',
      ok: stepOk,
      why: stepOk ? '' : 'No room behind you to step into.',
    },
    {
      key: '5', label: 'THROW A STONE',
      price: 'Spend 1 stone: it chases the noise 2 tiles away from you.',
      ok: gear.stones > 0,
      why: gear.stones > 0 ? '' : 'You carry no stones.',
    },
  ];
}

// Apply one encounter option. Returns log lines. Always ends the turn.
export function applyOption(game, foe, key) {
  const { gear, player } = game;
  const lines = [];
  const dx = Math.sign(player.x - foe.x);
  const dy = Math.sign(player.y - foe.y);
  if (key === '1') {
    const dmg = foe.kind === 'great' && hasGear(gear, 'torch') ? PLAYER_DMG * 2 : PLAYER_DMG;
    foe.hp -= dmg;
    lines.push(`You strike the ${foe.name} for ${dmg}.`);
    if (foe.hp <= 0) {
      lines.push(`The ${foe.name} falls.`);
      game.kills++;
      if (foe.kind === 'great') lines.push('The beast is driven out. The mountain exhales.');
    }
  } else if (key === '2') {
    const nx = foe.x - dx;
    const ny = foe.y - dy;
    const tile = game.world.grid[ny][nx];
    if (DEADLY.has(tile)) {
      foe.hp = 0;
      game.kills++;
      lines.push(`You shove the ${foe.name} into the ${tile === TILE.chasm ? 'chasm' : 'meltwater'} — it is gone.`);
    } else {
      foe.x = nx; foe.y = ny;
      foe.staggered = true;
      lines.push(`You shove the ${foe.name} back. It staggers, off balance.`);
    }
  } else if (key === '3') {
    gear.pitons--;
    foe.pinned = 3;
    const bx = player.x + dx;
    const by = player.y + dy;
    if (walkableFor(game, bx, by, 'player') && !foeAt(game.foes, bx, by)) {
      player.x = bx; player.y = by;
    }
    lines.push(`You pin the ${foe.name} with a piton and step back. It is held fast.`);
  } else if (key === '4') {
    player.x += dx; player.y += dy;
    lines.push('You step back. Its attack sweeps empty air.');
  } else if (key === '5') {
    gear.stones--;
    const nx = foe.x + Math.sign(foe.x - player.x) * 2;
    const ny = foe.y + Math.sign(foe.y - player.y) * 2;
    if (walkableFor(game, nx, ny, 'foe')) { foe.x = nx; foe.y = ny; }
    lines.push('The stone clatters away. The foe turns toward the noise.');
  }
  return lines;
}

// One foe spends its turn. Returns log lines (only the loud events).
export function foeTurn(game, foe) {
  const { player, world } = game;
  const lines = [];
  if (foe.hp <= 0) return lines;
  if (foe.pinned > 0) {
    foe.pinned--;
    return lines;
  }
  if (foe.staggered) {
    foe.staggered = false;
    return lines;
  }
  const dist = Math.abs(foe.x - player.x) + Math.abs(foe.y - player.y);
  // A leash: a foe only hunts within 7 tiles of the player, and never
  // strays far from where it spawned — so the trailhead stays quiet and
  // the mountain's dangers wait in their own regions.
  if (dist > 7) {
    if (world.rng() < 0.25) {
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      const [wx, wy] = dirs[Math.floor(world.rng() * dirs.length)];
      if (walkableFor(game, foe.x + wx, foe.y + wy, 'foe')
        && Math.abs(foe.x + wx - foe.sx) + Math.abs(foe.y + wy - foe.sy) <= 8
        && !foeAt(game.foes, foe.x + wx, foe.y + wy)) {
        foe.x += wx; foe.y += wy;
      }
    }
    return lines;
  }
  const stepToward = () => {
    const nx = foe.x + Math.sign(player.x - foe.x);
    const ny = foe.y + Math.sign(player.y - foe.y);
    const tryMove = (x, y) => {
      if (walkableFor(game, x, y, 'foe') && !foeAt(game.foes, x, y) && !(player.x === x && player.y === y)) {
        foe.x = x; foe.y = y;
        return true;
      }
      return false;
    };
    if (foe.x !== player.x && !tryMove(nx, foe.y)) tryMove(foe.x, ny);
    else if (foe.y !== player.y) tryMove(foe.x, ny);
  };

  if (foe.intent === 'lunge') {
    if (dist === 1) {
      player.hp -= foe.dmg;
      lines.push(`The ${foe.name} lunges — ${foe.dmg} damage.`);
    } else stepToward();
  } else if (foe.intent === 'aim') {
    if (dist >= 2 && dist <= 3) {
      player.hp -= foe.dmg;
      lines.push(`The ${foe.name} shoots — ${foe.dmg} damage.`);
      // A shot spent: it must circle to a new perch before aiming again.
      foe.intent = 'circle';
      return lines;
    } else stepToward();
  } else if (foe.intent === 'gather') {
    if (dist === 1) {
      player.frozen = 1;
      lines.push(`The ${foe.name} gathers cold — you are frozen for a turn.`);
      // Its cold is spent: it drifts off before gathering again.
      foe.intent = 'circle';
      return lines;
    } else stepToward();
  } else if (foe.intent === 'charge') {
    const inLine = (foe.x === player.x && Math.abs(foe.y - player.y) <= 2)
      || (foe.y === player.y && Math.abs(foe.x - player.x) <= 2);
    if (inLine && dist <= 2) {
      player.hp -= foe.dmg;
      lines.push(`The ${foe.name} charges — ${foe.dmg} damage.`);
      // Winded by the charge: it circles before it can charge again.
      foe.intent = 'circle';
      return lines;
    } else stepToward();
  } else {
    // circle: slip to a flank tile beside the player — only when close
    // enough for a flank to mean anything; otherwise close the distance.
    if (dist > 2) {
      stepToward();
      return lines;
    }
    const flanks = [
      { x: player.x + 1, y: player.y }, { x: player.x - 1, y: player.y },
      { x: player.x, y: player.y + 1 }, { x: player.x, y: player.y - 1 },
    ].filter((t) => walkableFor(game, t.x, t.y, 'foe') && !foeAt(game.foes, t.x, t.y));
    if (flanks.length > 0) {
      const spot = flanks[Math.floor(world.rng() * flanks.length)];
      foe.x = spot.x; foe.y = spot.y;
    } else stepToward();
  }
  nextIntent(world.rng, foe, player);
  return lines;
}
