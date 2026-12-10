[![make.fun](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/Hasanrdp/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/Hasanrdp/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

# When the Mountain Calls — an ASCII roguelike

One adventurer, shown as `@`, crosses a seeded mountain pass of nine
connected regions, one keyboard turn at a time. Each seed sets a single
quest — recover the Sun Relic, break the Frost Curse, or drive out the
Great Hookjaw. A true clue points the way, the gear you find gets you
past the danger, and the pass is changed when you turn back through it.
Death ends the run, and the run reports its outcome.

## The choice that matters

Every foe telegraphs its next move: a Hookjaw **lunges**, a Crow **takes
aim**, a Frost Wisp **gathers cold**, a Stone Goat **charges**. When one
stands beside you, the panel offers five priced answers:

1. **Strike** — damage now, take its counterattack if it lives.
2. **Shove** — push it back; into a chasm or meltwater, it dies outright.
3. **Pin with piton** — spend a piton, hold it 3 turns, step back.
4. **Step back** — its telegraphed attack hits empty air.
5. **Throw a stone** — it chases the noise away from you.

An ordinary encounter is a trade-off with a receipt, not a dice roll.

## Gear gates danger

Six pieces of gear, six dangers, one per region: crampons for glare
ice (or you slide), a lantern for the dark cave, a rope for the broken
bridge, a warm cloak for the blizzard, a torch for the bramble — and
for the beast, which fears fire. Pitons climb cliffs and pin foes.
Caches (`$`) hold the gear; the clue stone (`?`, region 2) tells you
which gold is a mimic's lure.

## The changed pass

Finish the objective and the mountain answers: an avalanche seals the
east gate of region 4, snowdrifts block the old trail, and a frozen
bridge spans the chasm. The way back is not the way here.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

Move with arrows / WASD / HJKL, or click a neighbouring tile. `E`
reads a clue stone, `B` burns bramble with a torch, `Q` eats trail
bread (+3 HP), `1–5` answer an encounter. `R` starts a new run after
the end. `?seed=N` fixes the mountain; `?shot=start|play|play2|end`
opens one of the four screenshot scenes.

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` with
the vendored make.fun library:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Files

| File | Job |
| --- | --- |
| `game/src/config.js` | Sizes, colours, gear, foes, quests |
| `game/src/random.js` | Seeded RNG — same seed, same mountain |
| `game/src/world.js` | Nine regions, dangers, quest, avalanche |
| `game/src/gear.js` | What the player carries, what each piece opens |
| `game/src/foes.js` | Spawning, intents, telegraphs |
| `game/src/combat.js` | Priced encounter answers, foe turns |
| `game/src/render.js` | Canvas drawing: map, panel, screens |
| `game/src/input.js` | Keyboard and mouse, one key one turn |
| `game/src/shots.js` | The four deterministic screenshot scenes |
| `game/src/main.js` | State, turns, pickups, the end |

All art is drawn in code — no external assets. An original roguelike;
no fork, no port.
