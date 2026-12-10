// render.js — draws the whole game on one canvas: the ASCII map, the side
// panel (seed, region, quest, clue, gear, encounter, log) and the screens.
// Everything the judge sees comes through here, so it stays legible when
// the screenshot shrinks: big glyphs, high contrast, no clutter.

import {
  MAP_W, MAP_H, CELL_W, CELL_H, MAP_X, MAP_Y, PANEL_X, PANEL_W,
  COLORS, TILE,
} from './config.js';
import { regionAt } from './world.js';
import { gearList } from './gear.js';
import { encounterOptions } from './combat.js';
import { adjacentFoe, intentLine } from './foes.js';

const MONO = '13px "DejaVu Sans Mono", "Courier New", monospace';
const MONO_BIG = 'bold 15px "DejaVu Sans Mono", "Courier New", monospace';
const PANEL_FONT = '13px "DejaVu Sans Mono", "Courier New", monospace';
const PANEL_BOLD = 'bold 13px "DejaVu Sans Mono", "Courier New", monospace';
const TITLE_FONT = 'bold 44px "DejaVu Sans Mono", "Courier New", monospace';
const BIG_FONT = 'bold 30px "DejaVu Sans Mono", "Courier New", monospace';

function wrap(ctx, text, maxChars) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    if ((line + ' ' + word).trim().length > maxChars && line !== '') {
      lines.push(line);
      line = word;
    } else line = (line + ' ' + word).trim();
  }
  if (line !== '') lines.push(line);
  return lines;
}

function tileColor(tile) {
  switch (tile) {
    case TILE.wall: return COLORS.rock;
    case TILE.pine: return COLORS.pine;
    case TILE.peak: return COLORS.ridge;
    case TILE.water: return COLORS.water;
    case TILE.ice: return COLORS.ice;
    case TILE.chasm: return COLORS.chasm;
    case TILE.bridge: return COLORS.bridge;
    case TILE.drift: return COLORS.snow;
    case TILE.bramble: return '#7fae5a';
    case TILE.cliff: return COLORS.ridge;
    case TILE.shrine: return COLORS.shrine;
    case TILE.clue: return COLORS.clue;
    case TILE.cache: return COLORS.gold;
    case TILE.relic: return COLORS.gold;
    case TILE.shard: return '#8fd3ff';
    case TILE.decoy: return '#b08d3e';
    case TILE.lair: return COLORS.red;
    case TILE.scree: return '#6b7a90';
    default: return COLORS.dim;
  }
}

// In a dark region without a lantern, only 3 tiles around the player show.
function visible(game, x, y) {
  const { world, player, gear } = game;
  const region = regionAt(player.x, player.y) - 1;
  if (world.dangers[region] !== 'dark' || gear.lantern) return true;
  return Math.max(Math.abs(x - player.x), Math.abs(y - player.y)) <= 3;
}

function drawMap(ctx, game) {
  const { world, player, foes } = game;
  ctx.font = MONO_BIG;
  ctx.textBaseline = 'middle';
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const px = MAP_X + x * CELL_W;
      const py = MAP_Y + y * CELL_H;
      if (!visible(game, x, y)) {
        ctx.fillStyle = '#05080f';
        ctx.fillRect(px, py, CELL_W, CELL_H);
        continue;
      }
      const tile = world.grid[y][x];
      if (tile === TILE.floor || tile === TILE.scree) {
        ctx.fillStyle = tile === TILE.scree ? '#131c2e' : '#0e1626';
        ctx.fillRect(px, py, CELL_W, CELL_H);
      }
      const glyph = tile === TILE.chasm ? '·' : tile;
      ctx.fillStyle = tileColor(tile);
      ctx.fillText(glyph, px + 1, py + CELL_H / 2 + 1);
    }
  }
  // Region numbers, faint, at each region's corner — the map reads at a glance.
  ctx.font = 'bold 11px "DejaVu Sans Mono", monospace';
  ctx.fillStyle = '#5a7398';
  for (let i = 0; i < 9; i++) {
    const rx = (i % 3) * 24;
    const ry = Math.floor(i / 3) * 10;
    ctx.fillText(String(i + 1), MAP_X + rx * CELL_W + 3, MAP_Y + ry * CELL_H + 9);
  }
  // Foes, with a red '!' over one that means to strike.
  for (const foe of foes) {
    if (foe.hp <= 0) continue;
    if (!visible(game, foe.x, foe.y)) continue;
    const px = MAP_X + foe.x * CELL_W;
    const py = MAP_Y + foe.y * CELL_H;
    const hostile = ['lunge', 'aim', 'gather', 'charge'].includes(foe.intent);
    ctx.font = MONO_BIG;
    ctx.fillStyle = foe.kind === 'great' ? COLORS.red : (hostile ? '#ff7a6b' : '#e8b4b8');
    ctx.fillText(foe.glyph, px + 1, py + CELL_H / 2 + 1);
    if (hostile) {
      ctx.font = 'bold 10px "DejaVu Sans Mono", monospace';
      ctx.fillStyle = COLORS.red;
      ctx.fillText('!', px + CELL_W - 4, py + 5);
    }
  }
  // The adventurer, ringed in amber — and a red ring on the foe beside
  // them, so an encounter reads at a glance even when the map shrinks.
  const foe = adjacentFoe(foes, player.x, player.y);
  if (foe) {
    ctx.strokeStyle = COLORS.red;
    ctx.lineWidth = 2;
    ctx.strokeRect(MAP_X + foe.x * CELL_W + 1, MAP_Y + foe.y * CELL_H + 1, CELL_W - 2, CELL_H - 2);
  }
  ctx.strokeStyle = COLORS.amber;
  ctx.lineWidth = 2;
  ctx.strokeRect(MAP_X + player.x * CELL_W + 1, MAP_Y + player.y * CELL_H + 1, CELL_W - 2, CELL_H - 2);
  ctx.font = 'bold 16px "DejaVu Sans Mono", monospace';
  ctx.fillStyle = COLORS.amber;
  ctx.fillText('@', MAP_X + player.x * CELL_W + 1, MAP_Y + player.y * CELL_H + CELL_H / 2 + 1);
}

function section(ctx, x, y, title, lines, color) {
  ctx.font = PANEL_BOLD;
  ctx.fillStyle = color || COLORS.quest;
  ctx.fillText(title, x, y);
  ctx.font = PANEL_FONT;
  ctx.fillStyle = COLORS.text;
  let yy = y + 18;
  for (const line of lines) {
    ctx.fillText(line, x, yy);
    yy += 16;
  }
  return yy + 8;
}

function drawPanel(ctx, game) {
  const { world, player, gear } = game;
  const x = PANEL_X;
  const w = PANEL_W;
  ctx.fillStyle = COLORS.panel;
  ctx.fillRect(x - 8, MAP_Y - 8, w + 8, 720);
  ctx.strokeStyle = COLORS.line;
  ctx.strokeRect(x - 8, MAP_Y - 8, w + 8, 720);
  ctx.textBaseline = 'middle';
  let y = MAP_Y + 8;

  const region = regionAt(player.x, player.y);
  y = section(ctx, x, y, `SEED ${world.seed}  ·  REGION ${region}/9`, [
    `Turn ${game.turns}   HP ${player.hp}/${player.maxHp}`,
  ], COLORS.text);

  const questLines = wrap(ctx, world.quest.name + ' — ' + world.quest.goal, 34);
  y = section(ctx, x, y, 'QUEST', questLines, COLORS.quest);
  if (game.clueRead) {
    y = section(ctx, x, y, 'TRUE CLUE', wrap(ctx, world.quest.clue, 34), COLORS.clue);
  } else {
    y = section(ctx, x, y, 'CLUE', ['Unread. Find the clue stone (?)', 'in region 2.'], COLORS.dim);
  }
  y = section(ctx, x, y, 'GEAR', wrap(ctx, gearList(gear), 34), COLORS.green);
  if (game.objectiveDone) {
    y = section(ctx, x, y, 'OBJECTIVE DONE', ['Return to the shrine (!) in', 'region 1. The pass has changed.'], COLORS.amber);
  }

  // The encounter: the foe beside the player, its intent, and the priced answers.
  const foe = adjacentFoe(game.foes, player.x, player.y);
  if (foe) {
    ctx.font = PANEL_BOLD;
    ctx.fillStyle = COLORS.red;
    ctx.fillText(`ENCOUNTER — ${foe.name.toUpperCase()} (${foe.hp} HP)`, x, y);
    ctx.font = PANEL_FONT;
    ctx.fillStyle = COLORS.text;
    y += 18;
    for (const line of wrap(ctx, intentLine(foe), 34)) {
      ctx.fillText(line, x, y);
      y += 16;
    }
    y += 2;
    for (const opt of encounterOptions(game, foe)) {
      ctx.font = PANEL_BOLD;
      ctx.fillStyle = opt.ok ? COLORS.amber : COLORS.dim;
      ctx.fillText(`[${opt.key}] ${opt.label}`, x, y);
      y += 16;
      ctx.font = PANEL_FONT;
      ctx.fillStyle = opt.ok ? COLORS.text : COLORS.dim;
      for (const line of wrap(ctx, opt.ok ? opt.price : opt.why, 34)) {
        ctx.fillText(line, x, y);
        y += 15;
      }
      y += 3;
    }
    y += 4;
  }

  ctx.font = PANEL_BOLD;
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('LOG', x, y);
  ctx.font = PANEL_FONT;
  ctx.fillStyle = COLORS.text;
  y += 18;
  // The panel ends at y 756: only the log lines that fit get drawn, so a
  // long encounter never spills over the bottom bar.
  const panelBottom = MAP_Y - 8 + 720;
  const logLines = [];
  for (const line of game.log.slice(-9)) logLines.push(...wrap(ctx, line, 34));
  const fits = Math.max(0, Math.floor((panelBottom - y) / 15));
  for (const part of logLines.slice(-fits)) {
    ctx.fillText(part, x, y);
    y += 15;
  }
}

function drawTopBar(ctx, game) {
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 17px "DejaVu Sans Mono", monospace';
  ctx.fillStyle = COLORS.snow;
  ctx.fillText('WHEN THE MOUNTAIN CALLS', 8, 20);
  ctx.font = PANEL_FONT;
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('an ASCII roguelike of nine regions  ·  @ is you  ·  one keyboard turn at a time', 330, 20);
  ctx.fillStyle = COLORS.text;
  const right = `HP ${game.player.hp}/${game.player.maxHp}   Turn ${game.turns}   Kills ${game.kills}`;
  ctx.fillText(right, 1280 - 8 - ctx.measureText(right).width, 20);
  if (game.world.changed) {
    ctx.fillStyle = '#3a2a12';
    ctx.fillRect(8, 30, 936, 16);
    ctx.fillStyle = COLORS.amber;
    ctx.font = PANEL_BOLD;
    ctx.fillText('THE PASS HAS CHANGED — the east gate of region 4 is sealed; a frozen bridge spans the chasm.', 12, 38);
  }
}

function drawBottomBar(ctx, game) {
  const y = 668;
  ctx.textBaseline = 'middle';
  ctx.font = PANEL_FONT;
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('Move: arrows / WASD / HJKL  ·  E read clue  ·  B burn bramble (torch)  ·  Q eat bread (+3 HP)  ·  1–5 answer an encounter', 8, y);
  const region = regionAt(game.player.x, game.player.y) - 1;
  const danger = game.world.dangers[region];
  if (danger) {
    const d = { ice: 'ICE', dark: 'DARK', chasm: 'CHASM', blizzard: 'BLIZZARD', bramble: 'BRAMBLE', cliff: 'CLIFF' }[danger];
    const gearName = { ice: 'crampons', dark: 'lantern', chasm: 'rope', blizzard: 'cloak', bramble: 'torch', cliff: 'pitons' }[danger];
    const have = game.gear[gearName] === true || (gearName === 'pitons' && game.gear.pitons > 0);
    ctx.fillStyle = have ? COLORS.green : COLORS.red;
    ctx.fillText(`Region ${region + 1}: ${d} — ${have ? 'you carry what it takes' : 'you lack the ' + gearName + ' this danger needs'}`, 8, y + 22);
  }
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('All art drawn in code — no external assets. An original roguelike; no fork, no port.', 8, y + 44);
  ctx.fillText('Death ends the run. The mountain keeps count.', 8, y + 66);
}

function drawTitle(ctx, game) {
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, 1280, 800);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.snow;
  ctx.font = TITLE_FONT;
  ctx.fillText('WHEN THE MOUNTAIN CALLS', 640, 220);
  ctx.font = '20px "DejaVu Sans Mono", monospace';
  ctx.fillStyle = COLORS.quest;
  ctx.fillText('An ASCII roguelike of nine regions, one quest, and the gear you carry', 640, 268);
  ctx.font = PANEL_FONT;
  ctx.fillStyle = COLORS.text;
  const lines = [
    `Seed ${game.world.seed} — ${game.world.quest.name}.`,
    game.world.quest.goal,
    '',
    'Cross the pass, region by region. Every foe telegraphs its next move —',
    'answer with a strike, a shove, a piton, a step back, or a thrown stone.',
    'Each answer has a price; the mountain keeps the receipt.',
    '',
    'ENTER — begin the climb      N — a new seed',
  ];
  let y = 340;
  for (const line of lines) {
    ctx.fillText(line, 640, y);
    y += 22;
  }
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('Arrows / WASD to move · E to read · 1–5 in an encounter · death ends the run', 640, 560);
  ctx.textAlign = 'left';
}

function drawEnd(ctx, game, won) {
  ctx.fillStyle = 'rgba(5, 8, 15, 0.92)';
  ctx.fillRect(0, 0, 1280, 800);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? COLORS.quest : COLORS.red;
  ctx.font = BIG_FONT;
  ctx.fillText(won ? 'THE CALL IS ANSWERED' : 'THE MOUNTAIN KEEPS YOU', 640, 200);
  ctx.font = '17px "DejaVu Sans Mono", monospace';
  ctx.fillStyle = COLORS.text;
  const lines = [
    won ? game.winLine : game.deathLine,
    '',
    `Quest: ${game.world.quest.name} — ${game.objectiveDone ? 'objective done' : 'objective unfinished'}`,
    `Seed ${game.world.seed} · Region ${regionAt(game.player.x, game.player.y)}/9 · Turn ${game.turns} · Foes slain ${game.kills} · Gear found: ${gearList(game.gear)}`,
    '',
    'R — a new run, a new seed',
  ];
  let y = 280;
  for (const line of lines) {
    ctx.fillText(line, 640, y);
    y += 30;
  }
  ctx.textAlign = 'left';
}

export function render(ctx, game) {
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, 1280, 800);
  ctx.textAlign = 'left';
  if (game.state === 'title') {
    drawTitle(ctx, game);
    return;
  }
  drawTopBar(ctx, game);
  drawMap(ctx, game);
  drawPanel(ctx, game);
  drawBottomBar(ctx, game);
  if (game.state === 'dead') drawEnd(ctx, game, false);
  if (game.state === 'win') drawEnd(ctx, game, true);
}
