// gear.js — the gear the player carries, and what each piece opens.
// Gear is the game's verbs: every danger in the pass answers to one piece.

import { GEAR } from './config.js';

export function newGear() {
  return {
    pitons: 0, // count: spent to pin foes, so more than one matters.
    lantern: false,
    rope: false,
    crampons: false,
    cloak: false,
    torch: false,
    stones: 3, // thrown to distract a foe.
    bread: 2, // trail bread: eat to heal 3 HP.
  };
}

// Pick up the cache at (x, y): returns the gear gained, or null.
export function cacheGear(world, x, y) {
  for (const [name, spot] of Object.entries(world.gearSpots)) {
    if (spot.x === x && spot.y === y) {
      if (name === 'pitons') return { name, gained: '+3 pitons' };
      return { name, gained: GEAR[name].name };
    }
  }
  return null;
}

export function addGear(gear, name) {
  if (name === 'pitons') gear.pitons += 3;
  else if (name in gear) gear[name] = true;
}

export function hasGear(gear, name) {
  if (name === 'pitons') return gear.pitons > 0;
  return gear[name] === true;
}

// One-line list for the side panel, e.g. "Lantern · Rope · Pitons x3".
export function gearList(gear) {
  const out = [];
  if (gear.lantern) out.push('Lantern');
  if (gear.rope) out.push('Rope');
  if (gear.crampons) out.push('Crampons');
  if (gear.cloak) out.push('Warm Cloak');
  if (gear.torch) out.push('Torch');
  if (gear.pitons > 0) out.push(`Pitons x${gear.pitons}`);
  if (gear.stones > 0) out.push(`Stones x${gear.stones}`);
  if (gear.bread > 0) out.push(`Bread x${gear.bread}`);
  return out.length > 0 ? out.join(' · ') : 'Nothing yet — search the caches ($).';
}
