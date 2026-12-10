// world.js — builds the seeded mountain pass: nine connected regions,
// one danger per region, the quest, its true clue, the gear caches,
// and the avalanche that changes the pass on the way back.

import {
  MAP_W, MAP_H, REGION_W, REGION_H, TILE, QUESTS, DANGERS, GEAR,
} from './config.js';
import { makeRng, int, pick, shuffled } from './random.js';

// Region rect (0-based) -> {x, y, w, h}.
export function regionRect(i) {
  return {
    x: (i % 3) * REGION_W,
    y: Math.floor(i / 3) * REGION_H,
    w: REGION_W,
    h: REGION_H,
  };
}

export function regionAt(x, y) {
  return Math.floor(y / REGION_H) * 3 + Math.floor(x / REGION_W) + 1;
}

export function regionCenter(i) {
  const r = regionRect(i);
  return { x: r.x + Math.floor(r.w / 2), y: r.y + Math.floor(r.h / 2) };
}

function emptyGrid() {
  return Array.from({ length: MAP_H }, () => new Array(MAP_W).fill(TILE.floor));
}

// A random open tile inside a region (not wall, not already special).
function openTile(rng, grid, region, avoid) {
  const r = regionRect(region);
  for (let tries = 0; tries < 200; tries++) {
    const x = r.x + 2 + int(rng, r.w - 4);
    const y = r.y + 2 + int(rng, r.h - 4);
    if (grid[y][x] !== TILE.floor) continue;
    if (avoid && avoid.some((p) => p.x === x && p.y === y)) continue;
    return { x, y };
  }
  return { x: r.x + 2, y: r.y + 2 };
}

// Carve ridge walls between regions, leaving one gate per shared edge,
// so every region stays reachable from its neighbours. Returns the gap
// positions, so the avalanche can collapse one later.
function carveRidges(rng, grid) {
  const gaps = [];
  // Vertical borders between region columns: one gate per region row.
  for (const bx of [REGION_W, REGION_W * 2]) {
    for (let row = 0; row < 3; row++) {
      const y0 = row * REGION_H;
      const gy = y0 + 2 + int(rng, REGION_H - 4);
      for (let y = y0 + 1; y < y0 + REGION_H; y++) {
        if (y === gy) continue;
        grid[y][bx] = TILE.wall;
      }
      grid[gy][bx] = TILE.floor;
      gaps.push({ x: bx, y: gy, axis: 'v' });
    }
  }
  // Horizontal borders between region rows: one gate per region column.
  for (const by of [REGION_H, REGION_H * 2]) {
    for (let col = 0; col < 3; col++) {
      const x0 = col * REGION_W;
      const gx = x0 + 2 + int(rng, REGION_W - 4);
      for (let x = x0 + 1; x < x0 + REGION_W; x++) {
        if (x === gx) continue;
        grid[by][x] = TILE.wall;
      }
      grid[by][gx] = TILE.floor;
      gaps.push({ x: gx, y: by, axis: 'h' });
    }
  }
  // Outer border.
  for (let x = 0; x < MAP_W; x++) { grid[0][x] = TILE.wall; grid[MAP_H - 1][x] = TILE.wall; }
  for (let y = 0; y < MAP_H; y++) { grid[y][0] = TILE.wall; grid[y][MAP_W - 1] = TILE.wall; }
  return gaps;
}

function scatter(rng, grid, glyph, count, regions) {
  for (let i = 0; i < count; i++) {
    const region = pick(rng, regions);
    const r = regionRect(region);
    const x = r.x + 1 + int(rng, r.w - 2);
    const y = r.y + 1 + int(rng, r.h - 2);
    if (grid[y][x] === TILE.floor) grid[y][x] = glyph;
  }
}

// Paint a danger's terrain into its region. Returns extra state (e.g. bridge gap).
function paintDanger(rng, grid, region, kind) {
  const r = regionRect(region);
  const midY = r.y + Math.floor(r.h / 2);
  if (kind === 'ice') {
    // A frozen lake across the middle of the region.
    for (let x = r.x + 3; x < r.x + r.w - 3; x++) {
      for (let y = midY - 1; y <= midY + 1; y++) {
        if (grid[y][x] === TILE.floor) grid[y][x] = TILE.ice;
      }
    }
  } else if (kind === 'chasm') {
    // A chasm band with one broken bridge: the gap tile is the crossing.
    const gapX = r.x + 4 + int(rng, r.w - 9);
    for (let x = r.x + 1; x < r.x + r.w - 1; x++) {
      if (grid[midY][x] === TILE.floor) grid[midY][x] = TILE.chasm;
    }
    for (let y = midY - 1; y <= midY + 1; y++) {
      if (grid[y][gapX] === TILE.chasm || grid[y][gapX] === TILE.floor) grid[y][gapX] = TILE.bridge;
    }
    grid[midY][gapX] = TILE.chasm; // the broken link: rope bridges it.
    return { bridge: { x: gapX, y: midY } };
  } else if (kind === 'bramble') {
    // A bramble hedge across the region: one tile must be burned with a
    // torch to pass. Without it the region is a dead end — go around.
    const hx = r.x + Math.floor(r.w / 2);
    for (let y = r.y + 1; y < r.y + r.h - 1; y++) {
      if (grid[y][hx] === TILE.floor) grid[y][hx] = TILE.bramble;
    }
  } else if (kind === 'cliff') {
    // A cliff face across the region with a climbable seam: pitons let you
    // step onto it; without them the region is a dead end — go around.
    const cx = r.x + Math.floor(r.w / 2);
    for (let y = r.y + 1; y < r.y + r.h - 1; y++) {
      if (grid[y][cx] === TILE.floor) grid[y][cx] = TILE.cliff;
    }
  }
  return {};
}

// Build the whole pass for a seed. Returns the world state.
export function buildWorld(seed) {
  const rng = makeRng(seed);
  const grid = emptyGrid();

  // Scatter first: the ridges carve over it afterwards, so no pine, pool
  // or drift can ever land on a gate.
  scatter(rng, grid, TILE.pine, 42, [0, 1, 2, 3, 4, 5, 6, 7, 8]);
  scatter(rng, grid, TILE.peak, 26, [6, 7, 8]);
  scatter(rng, grid, TILE.scree, 60, [0, 1, 2, 3, 4, 5, 6, 7, 8]);
  scatter(rng, grid, TILE.water, 8, [0, 1, 3, 4]);
  scatter(rng, grid, TILE.drift, 10, [1, 2, 4, 5]);

  const gaps = carveRidges(rng, grid);

  // One danger per region, regions 3-8 (indices 2..7), seeded order.
  const dangerKinds = shuffled(rng, Object.keys(DANGERS));
  const dangers = {};
  const dangerState = {};
  for (let i = 0; i < 6; i++) {
    const region = 2 + i;
    const kind = dangerKinds[i];
    dangers[region] = kind;
    dangerState[region] = paintDanger(rng, grid, region, kind);
  }

  // The quest: one of three, set by the seed.
  const questKey = pick(rng, Object.keys(QUESTS));
  const quest = QUESTS[questKey];

  // Shrine (region 1) and clue stone (region 2).
  const shrine = { x: 3, y: 3 };
  grid[shrine.y][shrine.x] = TILE.shrine;
  const cluePos = openTile(rng, grid, 1, [shrine]);
  grid[cluePos.y][cluePos.x] = TILE.clue;

  // Gear caches: one per danger gear, in regions 1-6, always reachable
  // before the region that needs it.
  const gearSpots = {};
  const gearOrder = shuffled(rng, Object.keys(GEAR));
  const cacheRegions = shuffled(rng, [0, 1, 2, 3, 4, 5]);
  gearOrder.forEach((gear, i) => {
    const pos = openTile(rng, grid, cacheRegions[i], [shrine, cluePos]);
    grid[pos.y][pos.x] = TILE.cache;
    gearSpots[gear] = { ...pos, region: cacheRegions[i] + 1 };
  });

  // Quest objective in region 9 (index 8), plus a decoy in region 5.
  const placed = [shrine, cluePos, ...Object.values(gearSpots)];
  const lair = openTile(rng, grid, 8, placed);
  const decoy = openTile(rng, grid, 4, placed);
  grid[decoy.y][decoy.x] = TILE.decoy;
  let objective = null;
  if (questKey === 'relic') {
    grid[lair.y][lair.x] = TILE.relic;
    objective = { kind: 'relic', ...lair, region: 9 };
  } else if (questKey === 'curse') {
    grid[lair.y][lair.x] = TILE.shard;
    objective = { kind: 'shard', spots: [lair], region: 9 };
    // Two more shards in regions 4 and 6 (indices 3, 5).
    for (const region of [3, 5]) {
      const spot = openTile(rng, grid, region, placed);
      grid[spot.y][spot.x] = TILE.shard;
      objective.spots.push({ ...spot, region: region + 1 });
    }
  } else {
    grid[lair.y][lair.x] = TILE.lair;
    objective = { kind: 'beast', ...lair, region: 9 };
  }

  // Start: the trailhead in region 1, beside the shrine.
  const start = { x: 5, y: 6 };

  return {
    seed, rng, grid, gaps, dangers, dangerState, questKey, quest,
    shrine, cluePos, gearSpots, objective, decoy, start,
    changed: false, avalancheLog: [],
  };
}

// The avalanche: the mountain answers a finished objective by changing
// the pass the player must walk back through.
export function triggerAvalanche(world) {
  if (world.changed) return [];
  world.changed = true;
  const { grid, gaps } = world;
  const lines = ['THE MOUNTAIN ANSWERS — THE PASS HAS CHANGED.'];
  // 1. The gate between regions 4 and 5 collapses (first vertical gap found
  //    on the border x=24 between rows 10-19).
  const gate = gaps.find((g) => g.axis === 'v' && g.x === REGION_W && g.y >= REGION_H && g.y < REGION_H * 2);
  if (gate) {
    grid[gate.y][gate.x] = TILE.wall;
    grid[gate.y][gate.x - 1] = TILE.drift;
    lines.push('An avalanche seals the east gate of region 4 — snow blocks the old way.');
  }
  // 2. A snowdrift blocks the old stairs in region 2; a new gap opens in
  //    the ridge between regions 2 and 3 (top row border y=10).
  const oldStair = { x: 30, y: 12 };
  if (grid[oldStair.y][oldStair.x] === TILE.floor) grid[oldStair.y][oldStair.x] = TILE.drift;
  for (let x = 50; x < 70; x++) {
    if (grid[REGION_H][x] === TILE.wall) {
      grid[REGION_H][x] = TILE.floor;
      lines.push('A fresh gap opens in the ridge below region 3 — a new way down.');
      break;
    }
  }
  // 3. A new ice bridge spans the chasm in the chasm region.
  for (const [region, kind] of Object.entries(world.dangers)) {
    if (kind !== 'chasm') continue;
    const r = regionRect(Number(region));
    const midY = r.y + Math.floor(r.h / 2);
    const bx = r.x + 6;
    for (let y = midY - 1; y <= midY + 1; y++) {
      if (grid[y][bx] === TILE.chasm) grid[y][bx] = TILE.bridge;
    }
    lines.push(`A frozen bridge spans the chasm in region ${Number(region) + 1}.`);
  }
  // 4. Snowdrifts pile up on the trail home.
  let drifts = 0;
  for (let i = 0; i < 6 && drifts < 4; i++) {
    const x = 4 + Math.floor(world.rng() * 20);
    const y = 12 + Math.floor(world.rng() * 6);
    if (grid[y][x] === TILE.floor) { grid[y][x] = TILE.drift; drifts++; }
  }
  if (drifts > 0) lines.push('Snowdrifts pile across the trail home.');
  world.avalancheLog = lines;
  return lines;
}
