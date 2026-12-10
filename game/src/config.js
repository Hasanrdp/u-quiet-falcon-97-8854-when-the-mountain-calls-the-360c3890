// config.js — the numbers and words the whole game shares.
// One place for sizes, colours, tuning and text so the other files stay small.

export const MAP_W = 72;
export const MAP_H = 30;
export const REGION_W = 24;
export const REGION_H = 10;
export const REGIONS = 9;

// Canvas layout (1280 x 800 screenshots).
export const CELL_W = 13;
export const CELL_H = 20;
export const MAP_X = 8;
export const MAP_Y = 44;
export const PANEL_X = 960;
export const PANEL_W = 312;

export const PLAYER_HP = 12;
export const PLAYER_DMG = 3;

export const COLORS = {
  bg: '#0c1220',
  panel: '#111a2c',
  line: '#2a3a55',
  text: '#dbe7f5',
  dim: '#7d8ea8',
  snow: '#eef4fb',
  pine: '#5fae6a',
  rock: '#8b98ab',
  ridge: '#aeb9cc',
  water: '#4fa8c9',
  ice: '#9fd8ef',
  chasm: '#05070c',
  bridge: '#c9a35f',
  gold: '#f2c14e',
  amber: '#f5a623',
  red: '#e5484d',
  green: '#46a758',
  quest: '#f2c14e',
  shrine: '#e8b4f0',
  clue: '#8fd3ff',
};

// Tile glyphs. Every tile is one ASCII character: the whole game is drawn text.
export const TILE = {
  wall: '#',
  floor: '.',
  scree: ',',
  pine: 'T',
  peak: '^',
  water: '~',
  ice: ':',
  chasm: ' ',
  bridge: '=',
  drift: '*',
  bramble: '%',
  cliff: '|',
  stairsDown: '>',
  stairsUp: '<',
  shrine: '!',
  clue: '?',
  cache: '$',
  relic: 'R',
  shard: 'S',
  decoy: '&',
  lair: 'H',
};

// What blocks walking, per tile, before gear is considered.
export const SOLID = new Set(['#', 'T', '^', '~', '*', '%', '|', ' ']);

// Gear: one piece each, found in caches. Each opens one danger.
export const GEAR = {
  pitons:   { name: 'Pitons',    glyph: 'p', blurb: 'Climb cliffs; pin a foe for 3 turns.' },
  lantern:  { name: 'Lantern',   glyph: 'l', blurb: 'See in the dark cave; foes lose first strike.' },
  rope:     { name: 'Rope',      glyph: 'r', blurb: 'Cross the broken bridge over the chasm.' },
  crampons: { name: 'Crampons',  glyph: 'c', blurb: 'Stand on ice; no more sliding.' },
  cloak:    { name: 'Warm Cloak',glyph: 'w', blurb: 'Walk the blizzard without freezing.' },
  torch:    { name: 'Torch',     glyph: 't', blurb: 'Burn brambles; the great beast fears fire.' },
};

// Dangers, one per region (regions 3-8, seeded order). Each names its gear.
export const DANGERS = {
  ice:      { gear: 'crampons', name: 'Glare ice',   warn: 'ICE: you slide without crampons.' },
  dark:     { gear: 'lantern',  name: 'Dark cave',   warn: 'DARK: only 3 tiles of sight without a lantern.' },
  chasm:    { gear: 'rope',     name: 'Broken bridge', warn: 'CHASM: the bridge is broken without a rope.' },
  blizzard: { gear: 'cloak',    name: 'Blizzard',    warn: 'BLIZZARD: 1 HP a turn without a warm cloak.' },
  bramble:  { gear: 'torch',    name: 'Bramble',     warn: 'BRAMBLE: burn a path with a torch.' },
  cliff:    { gear: 'pitons',   name: 'Cliff face',  warn: 'CLIFF: climb only with pitons.' },
};

export const QUESTS = {
  relic: {
    name: 'Recover the Sun Relic',
    short: 'RELIC',
    goal: 'Carry the Sun Relic back to the shrine in region 1.',
    clue: 'The true relic sleeps beneath the white pine in region 9. The gold idol in region 5 is a mimic’s lure — leave it.',
  },
  curse: {
    name: 'Break the Frost Curse',
    short: 'CURSE',
    goal: 'Gather 3 frost shards (regions 4, 6, 8), then break them at the shrine in region 1.',
    clue: 'Three shards, cold as regret, wait in regions 4, 6 and 8. One shard in region 5 is glass and spite — it shatters and bites.',
  },
  beast: {
    name: 'Drive Out the Great Beast',
    short: 'BEAST',
    goal: 'Slay the Great Hookjaw in its lair, region 9, then return to the shrine in region 1.',
    clue: 'The Great Hookjaw dens in region 9. It fears fire: a torch doubles your strike and lets you drive it back.',
  },
};

export const FOE_DEFS = {
  crow:    { glyph: 'c', name: 'Crow',       hp: 2, dmg: 1, intent: 'aim',    blurb: 'Takes aim from 2 tiles.' },
  hookjaw: { glyph: 'h', name: 'Hookjaw',    hp: 6, dmg: 2, intent: 'lunge',  blurb: 'Lunges at anything adjacent.' },
  wisp:    { glyph: 'w', name: 'Frost Wisp', hp: 3, dmg: 2, intent: 'gather', blurb: 'Gathers cold; freezes you a turn.' },
  goat:    { glyph: 'g', name: 'Stone Goat', hp: 6, dmg: 2, intent: 'charge', blurb: 'Charges 2 tiles in a straight line.' },
  great:   { glyph: 'H', name: 'Great Hookjaw', hp: 12, dmg: 4, intent: 'lunge', blurb: 'The beast of the pass. Fears fire.' },
};

export const INTENT_TEXT = {
  lunge:  'LUNGES next turn — strikes for {dmg} HP if you stay adjacent.',
  aim:    'TAKES AIM — shoots for {dmg} HP from 2 tiles away.',
  gather: 'GATHERS COLD — freezes you for a turn unless you move.',
  charge: 'CHARGES — rushes 2 tiles in a straight line at you.',
  circle: 'CIRCLES — slips to your flank, then strikes.',
};
