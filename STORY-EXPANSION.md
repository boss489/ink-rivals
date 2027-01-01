# INK RIVALS campaign

Acts I–III retain their twelve opponents, reward values and save indexes. Acts IV–X follow a ferryman's empty boat, a missing name and a city held together by a seal. There are ten bosses among 68 named opponents. The seven new settings use original moving scenery on the three existing arena foundations and keep the breakaway arenas. Story, choreography, drawing and UI are local to this game. The genre references informed differences in range, motivation, tempo and equipment.

## Structure

Each new act contains eight opponents. Win the opening, fight a second fighting school in the opponent's memory, then face the opponent's revised plan under another field rule. This gives 12 + 56 × 3 = 180 required victories. Round wins save immediately. Defeats grant 30 extra HP for the current round up to 90. There is no purchase, seal, medal, mission, timer between bouts or resource grind required for access. A rematch goes directly to the decisive round.

- Nine selectable fighters, including four free additions. Crane uses foot-led strings, Lock closes to throw on the ground, Staff controls distance and sweeps, Blade combines crossing cuts with a launcher. The original directional inputs, equipment, purchased techniques, guard heights and high pursuit still apply.
- New boss powers at half HP include increased knockback, meter from guarding, armored heavy startup, air-hit meter drain, throw healing, increased guard pressure and a heavy-to-low follow-up. The story screen previews the power and the fight HUD signals dangerous moves.
- Each new rival has one optional seal, worth 35 coins once. Each new act has a letter unlocked by completing the act and earning any seal in it. There are 204 medal goals, 612 fighter/opponent records, 48 optional missions and two gauntlets. An additional fighter's first clear earns 15 coins once. Rematching a defeated opponent pays the existing repeat prize of 40 coins. Gauntlet prizes depend on improving a personal best.

## Reproducible timing

Run `npm run verify:duration` to write per-fight logs under `.cache/evidence/playthrough-<seed>.json`. The controller in `tests/campaign-play.ts` starts with a fresh profile, uses Ink's normal attacks, guards, escapes and meter, and never buys gear, equips upgrades or searches for a winning seed. It approaches within 110 units, tries an attack every 12–20 frames when free and reacts to windups after 8–13 frames depending on the attempt. It uses the same combat step, round judge, retry assistance and saved progression as the game. Every attempt counts. The save is decoded between fights.

| Seed | Wins | Losses | Most attempts for one round | Won fights only (min) | All fights (min) | With transitions (min) |
|---|---:|---:|---:|---:|---:|---:|
| 71 | 180 | 52 | 4 | 56.45 | 74.19 | 83.79 |
| 314 | 180 | 53 | 4 | 57.64 | 74.72 | 84.36 |
| 2027 | 180 | 54 | 5 | 55.76 | 73.76 | 83.45 |

Fight duration counts simulation frames at 60 Hz including hit stops. Excluding hit stops leaves 65.21–66.15 minutes across all attempts. No bout reached the time limit. The last column estimates 66 ready and 83 finish frames per bout. Menus, reading, player deliberation, optional content and device slowdown are excluded. These are simulated timings. Player speed, character choice, purchases and retry frequency can materially change a human run. Skilled players can finish in under an hour.

## Verification

- `npm test` covers migration, claims, retries, event-based seal goals, free progression, hitboxes, opponent behavior, boss phases, drawing, missions, routes, practice and gauntlets.
- `node --import tsx scripts/story-record.mjs` searches input cadences separately for each fighter and round. All 1,620 combinations have winning inputs without purchased techniques, gear or retry assistance. This search measures feasibility only.
- Build and preview as described in README. `npm run verify:campaign` starts fresh through Act I. `npm run verify:chronicle` uses disposable saves at 12 and 67 clears to test the v2 transition, all three fights at encounters 13 and 68, seven boss previews and fights, reloads, roster switching, technique purchase and equip, and the ending through mobile browser touches. The browser clock and combat seed are controlled. The full route is tested in the engine.
