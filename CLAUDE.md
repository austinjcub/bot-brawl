# Bot Brawl — project notes

Austin's hobby browser game, inspired by the Bot Arena Flash series (1–3). You build robots from a chassis, armor and a weapon, give them logic orders, and they auto-battle in career tournaments. It was built in a Claude chat as one self-contained web page and has now moved here.

Austin prefers short, direct answers and plays mostly on an Android tablet (landscape, about 1210×650 CSS px usable), sometimes on a phone.

## Goals right now
1. **Multiplayer within about a week.** Austin wants to play against his brothers. Plan below.
2. **A roguelite game mode.** First version built: see Survival mode below.
3. **Later:** a real art pass (see Art direction), plus splitting the single file into modules.

## Files
- `index.html` — the whole game: HTML, CSS and JS (~1,250 lines, ~150 KB). No build step and no dependencies apart from Google Fonts (Russo One, Inter). Open it in a browser to play.
- `tools/counters.js` — rebuilds the rivals' counter table (`CTAB`) in index.html from simulated fights.
- `tools/rival-test.js` — measures how often rivals beat a player who keeps repeating one strategy (`node tools/sim.js tools/rival-test.js`).
- `tools/survival-test.js` — how long hands-off survival runs last, per starting build.
- `tools/sim.js` — headless balance simulator. It runs real battles in Node using the game's own code: `node tools/sim.js` runs the examples, and `node tools/sim.js mytest.js` runs your own test. Use it before and after any balance change, and report win rates.

## Code map (index.html)
The game script is a single `{ ... }` block, so nothing leaks to `window`. In browser tests, seed state through `localStorage` (key `botbrawl1`) instead of reaching into globals.

**Data (top of script)**
- `CH` chassis (`hp`, `cap` = carry capacity, `sp` = speed, `r`).
- `AR` armor (`hp`, `w` = weight, `red` = % damage cut, `slow`).
- `WP` base weapons (`d`, `cd` ms, `rg` range, `ps` projectile speed, `acc`, `mn` min range, `sp` splash radius, `n2` pellets, `sup` = 'heal' | 'shield').
- `CLS` is the upgrade tree, ~182 nodes:
  - Each weapon has a binary Mk II → III → IV tree. A node points to its parent with `p` and overrides stats via `s:{...}`. Flags include `b` (barrels), `home`, `pierce`, `kb`, and the melee ones `m`, `blades`, `bleed`, `ls`, `cloak`, `dash`, `clone`, `stun`, `refl`, `thorns`, `hpMul`, `speed`.
  - Upgrade costs `UPC={2:150,3:250,4:400}`. Mk tiers unlock at tournaments `UPT={2:3,3:6,4:10}`.
- `UNLOCK` maps a part id to the tournament number that unlocks it.
- `TOURN` has 15 stops: `[name, value limit, entry fee, prize, …]`.
  - Stops 1–5 are the Small arena (3 bots), 6–10 Medium (4 bots), 11–15 Large (5 bots). `riv` = number of rival bots.
- `ARENA` sizes: S 400×300, M 520×390, L 640×480.
- Orders: `COND` (conditions); `MOVE`/`AIM` for attackers; `SMOVE`/`SAIM` for support bots; `PRESETS` are rival order sets.
- `LAYOUTS` + `makeObs(t)`: pillar layouts, mirrored left/right, a fixed one per tournament (stop 1 has none).

**State**
- `S` is saved to localStorage `botbrawl1`:
  - `cash`, `best` (highest unlocked stop), `sel`, `wins`, `champ`.
  - `team[]` holds the bots. Each bot has `c`, `a`, `w`, `up` (upgrade node id or null), `move`/`aim`/`smove`/`saim` rule lists, `on` (in lineup), `dmg` (0–1 carried damage), `broken`, `wasOn`.
  - `inv` holds parts in storage, as `{c:{},a:{},w:{}}` counts. Weapon keys are base ids or upgrade node ids, so every upgraded weapon is its own item.
  - `run` is the current tournament run: `{t, round, next: scouted rival team, intel}`.
  - `prof` is the player-style profile used by adaptive rivals.
- `fixBot()` migrates old saves. Keep migrations when changing the save shape.

**Screens**
- Bottom tab bar: Career, Hangar, Workshop, Parts, Fight. `show(id)` switches sections: `career`, `hangar`, `editor` (= the Workshop), `parts`, `battle`.
- `renderGarage()` redraws the Hangar and calls `renderCareer()` and `renderParts()`. `renderEd()` redraws the Workshop.
- The Workshop edits a `draft` copy of a bot. `draft.src` tracks where its weapon came from: `orig` (fitted already), an inventory key, `buy` or `none`.

**Battle**
- `startBattle(mode)` takes 'normal' or 'replay'. It builds units with `mk()` (which wraps `mk0()`), then shows the VS overlay.
- `loop(id)` drives `step()` (fixed 16 ms ticks) and `draw()`. Only the newest `loopId` may run, which fixes a double-speed bug.
- `decide(u)` is the order AI: the first rule whose condition is true wins, separately per column.
- Movement helpers: `escape()` (open-space spot), `wallSteer()` (slide along walls, sticky direction to avoid jitter), `peekPt()` (find line of sight around pillars), `blocked()` (pillar line-of-sight check).
- If no damage happens for 5 s, `LASTD` triggers "hunting" to break stalemates.
- After 50 s a red zone closes in; at 90 s the fight ends on % HP remaining.
- `DMGK = 0.6` is a global damage multiplier. Healing and lifesteal are scaled the same way.
- Bot travel speed = chassis `sp` × load/armor factors × `0.66` (in `mk0()`); raised from 0.6 (+10%) in Dec 2026 at Austin's request. The Workshop shows the unscaled number.
- **Battles are deterministic:** the seeded RNG `rnd()`/`rs` plus the same teams give the exact same fight. This powers replays, and it is the key to multiplayer (below). Drawing code uses `Math.random`; simulation code must only use `rnd()`.
- `finish()` handles:
  - Bracket rounds: 1 round at stop 1, 2 rounds at stops 2–4, 3 after that.
  - Carried damage and destruction.
  - Salvage drops (35% per round won, 60% for a tournament win).
  - Unlocks, consolation money, and the results screen with a cash count-up, unlock cards and Repair all.

**Rivals**
- `enemyTeam(T, roundIndex)`:
  - Rivals spend 80%/90%/100% of the value limit by round.
  - They may use parts unlocked **one tournament ahead**. This is intentional and Austin likes it.
  - They prefer armor.
- Adaptive counters (rewritten Dec 2026):
  - `learn(team)` records your lineup "style" after every real fight: each bot's base weapon + its fallback move order (`surround`, `charge`, `kite`, `hold`, `auto`). `S.prof.mix` is a rolling mix, `S.prof.rep` measures how much you repeat yourself.
  - `CTAB` is a counter table built by `node tools/counters.js` with the simulator: per arena size, the win rate of every rival weapon + order set vs every player weapon + order style. **Re-run it after any balance change** (about 5 min).
  - `scoutCounter()` tests ~8 candidate builds against your last lineup (`S.prof.last`) with `quickFight()`, a real headless fight that saves and restores the battle globals (`SIMQ` stops `step()` from calling `finish()`). Candidates: your own most-used build bought with the rivals' bigger per-bot budget, plus the table's top 2 weapons on each chassis with the best armor and upgrades that fit. Time-boxed to ~400 ms (about 0.6 s on a 4x-slowed CPU).
  - `enemyTeam()` makes each rival the scouted counter with chance `counterW()` (grows with repetition and tournament level); the rest are normal picks.
  - `rivalResult()` (called in `finish()`) remembers counters that lost (`S.prof.fail`) so rivals try something else next time.
  - The `intel` text names your studied style and what the rivals brought.
- Sim findings (Mk I, Dec 2026): base Fireworks beat almost everything at Medium and Large; nothing in the table beats a Fireworks swarm or Sniper kiters at Large. Melee loses to mid-range swarms. Worth a balance pass.

## Design decisions (keep these unless Austin says otherwise)
- **Body-blocked melee hits the blocker** (Austin, Dec 2026): if a melee bot's target is out of reach, it strikes the nearest enemy in reach within ±0.9 rad of its facing. Small effect in the sim (fights a second or so shorter).
- **No stun-lock** (Austin, Dec 2026): a running stun can't be refreshed, and after it ends the bot ignores stuns for 1.2 s (`stun()`, `STUN_IMM`). Before: Blackout could hold a bot for 20–30 s; now max 1.4 s, enemies stunned ~35% of the time instead of ~80%.
- **Ranged bots get no automatic defensive behavior.** Austin wants players to set kite or retreat orders themselves.
- **Economy:**
  - Start with $750 cash. Repairs cost ~30% of bot value × damage, or 35% if the bot is destroyed. Selling a damaged bot deducts its repair cost, and a damaged bot must be repaired before it can be dismantled.
  - Free emergency repair when every bot is destroyed and you're broke.
  - The Workshop warns, and asks for a second tap, if saving would leave you unable to pay the next entry fee.
- **Value limits** were set so the budget per bot always rises, including across arena-size jumps. Prizes went up about 25% to cover repairs.
- **Recent balance changes:**
  - Damage cut to 60% overall (fights now last ~25 s).
  - Rocket Mk IV toned down, and splash now falls off to 40% at the edge.
  - The Machine gun line (Streamliner, Gunner, Rail stream, Booster) slowed.
  - Saw and Jackhammer −15% damage.
  - Heavy alloy is 10% slower.
  - Armor was buffed earlier (light 50/0%, composite 100/15%, heavy 170/25%).
- **Known strong builds still worth watching:**
  - Armored melee is strong against ranged bots left on default orders. Kiting lasers and Fireworks counter it.
  - Some Mk IV sniper rifle, cannon and laser upgrades (Storm, Cyclone, Predator, Strobe) tested very strong earlier.

## Multiplayer plan (agreed direction)
Because fights are deterministic, players never need to stream a battle. They swap **team data plus a seed**, and each device simulates the identical fight locally.
1. **Team codes** — `teamCode()` packs a lineup (name, parts, upgrade, all four order lists) as JSON, deflate-raw, base64url, prefixed `BB1z` (or `BB1j` uncompressed). `readCode()` validates part ids, order ids and carry weight. Online lobbies send these. (The original Hangar "Friend fight" panel was removed in Dec 2026 at Austin's request; lobbies replace it.) `fightCheck()` hashes final HPs into the 4-character check shown on online results. Bump `FR_V` if the code format changes.
2. **Online lobbies** — live on `main` since 14 Dec 2026 (Austin: "push all updates and test versions to the main page"). "Online" tab.
   - Backend: Firebase Realtime Database (Austin's free project). Paste the web config into `FB_CONFIG`; paste `firebase-rules.json` into the console's Rules tab. The SDK is vendored in `vendor/firebase/` (v13.4.0, import path rewritten to local), loaded only when opening Online.
   - `?net=local` swaps in `localNet()` (localStorage + Web Locks) so tabs in one browser can play each other; add `&p=Name` per tab for separate sign-in and garage. Cross-tab localStorage can still drop a concurrent write now and then, so stat counts in this mode are approximate.
   - Accounts: `users/{id}` = {name, pin (SHA-256 of id+PIN), stats, teams, seen}. Deliberately not secure (Austin asked for "nothing too secure").
   - Online garage: entering Online swaps `S` to a second save (`botbrawl1_online`) with every part unlocked and huge cash (`swapSave`); Career swaps back. Austin chose free build to a host-set value limit.
   - Rooms: `rooms/{CODE}` = {v: MPV, host, rules{mode ffa|tour, limit, bots}, players{id:{name,join,ready,code,val,n}}, online{id}, match{id,kind,seed,players[{id,name,code}]}, results}. Effective host = host if online, else earliest online player.
   - Matches: every device decodes codes and runs `simMatch()` headless (HEADLESS flag stops `finish()` UI) to get results/stats instantly, then shows the fight via `startBattle('mp')` + `setupFight()`. Tournament = single elimination, seeded by the match seed, byes for top seeds (`runBracket`).
   - Free-for-all: `NSIDES` 3–6, spawns on a circle (`ffaSpawn`; an ellipse gave spawn bias), pillars near spawns removed (`ffaObs`), placings by `ffaRank()`. Arena: 1v1 by bots per team, FFA by total bots (M/L/X; X = 760×570).
   - Bump `MPV` with any change that alters fight results.
   - Firebase rules are published (Dec 2026); the config is in `FB_CONFIG`.
   - Career and Online are separate modes: header badge + switch button (`#modeBtn`), blue theme online, Online tab bar = Lobby/Hangar/Workshop/Parts. Mode is remembered (`bb_mode`).
   - Online Parts tab = the lobby's parts list: host bans chassis/armor/weapons (`rules.ban`) and caps upgrade marks (`rules.mk`); banned parts are locked in the Workshop (`mpBan`, `mpBanUp`) and blocked at Ready (`banProblems`).
   - Team colours: players pick from `TEAMC` (10); `players/{id}/col`. Fights use `SCOL` (per-side colours). Lobby shows each player's bots from their ready code or live preview (`pv`).
   - Online hangar: unlimited bots, lineup max = lobby bots per team, header shows lobby value limit + meter (`renderMpLimit`).
   - Persistent online hangar: `users/{id}/hangar` = {at, data: JSON string of {team, inv}}. `save()` calls `onSave` → `pushHangar()` (debounced 0.8 s, sets `S.hAt`, `S.hOwner`). `pullHangar()` runs at sign-in and on entering Online; the newer copy wins. Sign-out clears the online hangar on that device. Saves that aren't edits (mode swaps) run with `hQuiet` so they don't bump `hAt`.
   - `/beta/` is an old frozen test copy (career key `botbrawl1beta`), no longer updated. Work on main (or a branch + PR) now.
3. **True offline LAN hosting** needs a native or desktop wrapper (browsers can't listen on ports). Defer it.

Things to verify before multiplayer:
- **Determinism across devices.** Built-in `Math.sin/cos/atan2/hypot` can differ by a last bit between browser engines, so the top of the script shadows `Math` with versions built only from + - * / and sqrt (exact in every engine). Keep simulation code off `Math.exp/log/pow/tan` and `**` unless you add deterministic versions too. Tested: fight results don't change when those built-ins are perturbed.
- Older note: As of the handoff, a quick check found `Math.random` only in rival generation, salvage, seed picking and drawing — not in the simulation. Re-check after changes. Then test the same fight on two browsers and compare the final HP values.
- **Hosting:** GitHub Pages from the public repo `austinjcub/bot-brawl`, branch `main`, root folder. Live at https://austinjcub.github.io/bot-brawl/ . Pushing to `main` updates the site in about a minute.

## Survival mode (the roguelite, Austin, 28 Dec 2026)
Austin's brief: like diep.io. Start with a small amount of cash and one bot in a very large arena with CPU bots and obstacles; kills pay cash that adds bots or upgrades. Controls are optional: bots run on their orders, and dragging on the arena (or WASD/arrows) steers one until you let go.
- Third save, `botbrawl1_survival` (`SVKEY`, `inSV`), swapped in by `swapSave(false,true)`. `S.svRun` = run in progress (`time`, `kills`, `earned`), `S.recs` = best results. A reload resumes the run in a fresh arena; bot health is kept in `svHp`.
- All of it is in the "Survival" block near the end of index.html. `SV` is the live arena or null, and every hook in `step()`, `decide()`, `dmg()`, `zone()` and `draw()` is behind `if(SV)`. **Career and online results must stay identical**, so no `MPV` bump was needed.
- 2400×1800 arena, random pillars, scrap crates ($10, or $25 for blue ones), about 16 rivals in squads that also fight each other. `svBudget(min)` sets rival strength over time, `svCore` makes the middle richer, `svBounty` sets pay. An assist (30%+ of the damage) pays half.
- `HU` = the bot dealing damage right now, used only for bounties.
- Every part is open from the start, gated by price. Destroyed bots are gone for the run. The Workshop doubles as the shop while the arena is paused.
- `svLead(side)` is the bot a squad follows and the camera tracks; tap a name in the HUD to steer a different bot.
- Balance: `node tools/sim.js tools/survival-test.js` runs hands-off games with a simple shopper. Target: hands-off runs with a $240 Scout MG end between about 2 and 12 minutes (median about 8.5); a bare saw Scout lasts 1–3.
- **Later: online survival** (Austin, "eventually"). The survival sim only uses `rnd()`, so it replays exactly from a seed plus inputs, but steering and shop purchases are inputs that every device would need tick-stamped, and the code assumes one player (side 0).
- Not built, ideas: bosses, perks to choose from, permanent unlocks between runs, random events.

## Art direction (open question)
- Austin wants a detailed, hand-drawn, flat 2D sci-fi style, like Lucas Stevens' weapon and vehicle sketch sheets: outlined, dense detail, yellow accent, cyan glow.
- He rejected art drawn in code as looking "made in Microsoft Paint."
- The plan is a sprite pipeline: image slots per chassis, armor and weapon. The art itself would be made by him, an artist, an asset pack or an AI image tool.
- Camera: straight top-down (Austin, Dec 2026). Still undecided: whether the style covers the whole game or just the bots.
- **Sprite pipeline built** (`art/`): `artBody()`/`artWeapon()`/`artWreck()` in index.html draw layered PNGs listed in `art/manifest.js` (or tried in `art/lab.html`, stored in localStorage `botbrawl-art`), falling back per slot to the code shapes. Slot names, sizes and the fixed AI style prompt are in `art/README.md`. Drawing only; fight checks verified identical with and without art. Current art: sliced from Austin's labeled AI sprite sheet (slicer kept outside the repo); his separate per-part PNGs will replace it.

## Small features
- Hangar Duplicate button (`dupBot`): copies parts, upgrade and orders onto the bench. Career charges the bot's value and needs a free slot (8 max); online is free.
- FPS counter in the battle bar (`#fps`, updated in `loop()` every 0.5 s).
- Fight playback is time-based at `PLAY = 0.75` of real time (Austin, Dec 2026: fights 25% slower). Only `loop()` changes; the sim still uses fixed 16 ms steps, so balance and determinism are untouched.

## Testing tips
- **Replays from Austin:** the results screen has "Copy replay code" (`BBR1…`, `replayCode()`): teams incl. carried damage, seed, arena, layout. Run `node tools/replay.js <code>` (or `--file`, `--every 1`, `--unit Name`) to re-run it and print a timeline, damage and the fight check. Codes only replay exactly on the same game version (`v` in the code = MPV).
- **Balance:** use `tools/sim.js`. Compare before and after over 20+ fights, alternating pillars on and off.
- **UI:** use Playwright with Chrome at about 1210×650 (tablet) and 400×800 (phone).
