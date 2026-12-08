# Bot Brawl — project notes

Austin's hobby browser game, inspired by the Bot Arena Flash series (1–3). You build robots from a chassis, armor and a weapon, give them logic orders, and they auto-battle in career tournaments. It was built in a Claude chat as one self-contained web page and has now moved here.

Austin prefers short, direct answers and plays mostly on an Android tablet (landscape, about 1210×650 CSS px usable), sometimes on a phone.

## Goals right now
1. **Multiplayer within about a week.** Austin wants to play against his brothers. Plan below.
2. **A roguelite game mode.** Not designed yet; see the ideas below.
3. **Later:** a real art pass (see Art direction), plus splitting the single file into modules.

## Files
- `index.html` — the whole game: HTML, CSS and JS (~1,240 lines, ~135 KB). No build step and no dependencies apart from Google Fonts (Russo One, Inter). Open it in a browser to play.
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
- Adaptive counters:
  - `learn(team)` updates `S.prof` after every real fight.
  - `counterPlan()` picks a counter: 'rush' = armored mid-range bots that surround, vs kiters and campers; 'kite' = armored ranged kiters, vs melee chargers; 'sup' = focus support bots first.
  - The `intel` text tells the player, on the scouting panel and the VS screen.

## Design decisions (keep these unless Austin says otherwise)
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
1. **Share a team code** — DONE (Dec 2026). "Friend fight" panel in the Hangar, under the lineup.
   - `teamCode()` packs the lineup (name, parts, upgrade, all four order lists, player name `S.fname`) as JSON, deflate-raw, base64url, prefixed `BB1z` (or `BB1j` uncompressed if CompressionStream is missing). `readCode()` validates part ids, order ids and carry weight.
   - Both devices must agree without talking, so sides, seed and arena all come from the two codes sorted: the lower code is blue (side 0), seed = FNV hash of both, arena size from the bigger team (3=S, 4=M, 5=L), pillar layout picked by seed.
   - `startBattle('friend')` uses `FRIEND`; `LAST.fr` marks friend fights and replays. Friend fights change no cash, damage, `S.prof` or run state.
   - The result screen shows a 4-character "fight check" (hash of every bot's final HP and the time) so players can confirm they saw the same fight.
   - Bump `FR_V` if the code format or anything that changes fight results breaks compatibility; players need the same game version.
2. **Online lobbies** — built on branch `multiplayer-lobby` (Dec 2026). "Online" tab.
   - Backend: Firebase Realtime Database (Austin's free project). Paste the web config into `FB_CONFIG`; paste `firebase-rules.json` into the console's Rules tab. The SDK is vendored in `vendor/firebase/` (v13.4.0, import path rewritten to local), loaded only when opening Online.
   - `?net=local` swaps in `localNet()` (localStorage + Web Locks) so tabs in one browser can play each other; add `&p=Name` per tab for separate sign-in and garage. Cross-tab localStorage can still drop a concurrent write now and then, so stat counts in this mode are approximate.
   - Accounts: `users/{id}` = {name, pin (SHA-256 of id+PIN), stats, teams, seen}. Deliberately not secure (Austin asked for "nothing too secure").
   - Online garage: entering Online swaps `S` to a second save (`botbrawl1_online`) with every part unlocked and huge cash (`swapSave`); Career swaps back. Austin chose free build to a host-set value limit.
   - Rooms: `rooms/{CODE}` = {v: MPV, host, rules{mode ffa|tour, limit, bots}, players{id:{name,join,ready,code,val,n}}, online{id}, match{id,kind,seed,players[{id,name,code}]}, results}. Effective host = host if online, else earliest online player.
   - Matches: every device decodes codes and runs `simMatch()` headless (HEADLESS flag stops `finish()` UI) to get results/stats instantly, then shows the fight via `startBattle('mp')` + `setupFight()`. Tournament = single elimination, seeded by the match seed, byes for top seeds (`runBracket`).
   - Free-for-all: `NSIDES` 3–6, spawns on a circle (`ffaSpawn`; an ellipse gave spawn bias), pillars near spawns removed (`ffaObs`), placings by `ffaRank()`. Arena: 1v1 by bots per team, FFA by total bots (M/L/X; X = 760×570).
   - Bump `MPV` with any change that alters fight results.
   - Peer-to-peer via WebRTC using PeerJS or similar, or a tiny relay server (e.g. a Cloudflare Worker or PartyKit).
   - The host picks rules (value limit, arena size). Both players build, lock in, exchange teams, agree a seed, and watch the same fight.
   - This also covers brothers on the same Wi-Fi.
3. **True offline LAN hosting** needs a native or desktop wrapper (browsers can't listen on ports). Defer it.

Things to verify before multiplayer:
- **Determinism across devices.** Built-in `Math.sin/cos/atan2/hypot` can differ by a last bit between browser engines, so the top of the script shadows `Math` with versions built only from + - * / and sqrt (exact in every engine). Keep simulation code off `Math.exp/log/pow/tan` and `**` unless you add deterministic versions too. Tested: fight results don't change when those built-ins are perturbed.
- Older note: As of the handoff, a quick check found `Math.random` only in rival generation, salvage, seed picking and drawing — not in the simulation. Re-check after changes. Then test the same fight on two browsers and compare the final HP values.
- **Hosting:** GitHub Pages from the public repo `austinjcub/bot-brawl`, branch `main`, root folder. Live at https://austinjcub.github.io/bot-brawl/ . Pushing to `main` updates the site in about a minute.

## Roguelite mode (ideas only, not decided)
Austin wants a second mode. Ideas we discussed for adding depth:
- Bosses at stops 5, 10 and 15.
- Star ratings per stop.
- Bot veterancy perks.
- Side challenges.
- Salvage-based progression.

A roguelite run could use salvage-only parts, random events between fights, and permadeath bots. Design it with Austin before building.

## Art direction (open question)
- Austin wants a detailed, hand-drawn, flat 2D sci-fi style, like Lucas Stevens' weapon and vehicle sketch sheets: outlined, dense detail, yellow accent, cyan glow.
- He rejected art drawn in code as looking "made in Microsoft Paint."
- The plan is a sprite pipeline: image slots per chassis, armor and weapon. The art itself would be made by him, an artist, an asset pack or an AI image tool.
- Still undecided: camera (angled 3/4 or straight top-down) and whether the style covers the whole game or just the bots.

## Testing tips
- **Balance:** use `tools/sim.js`. Compare before and after over 20+ fights, alternating pillars on and off.
- **UI:** use Playwright with Chrome at about 1210×650 (tablet) and 400×800 (phone).
