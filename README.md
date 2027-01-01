# Crypt of Shadows

An isometric dungeon ARPG built with **HTML5 + CSS + modern JavaScript (ES modules) + Canvas 2D**, with no frameworks, no dependencies and no external assets: every graphic, animation, effect and sound is generated in code in the browser itself.

Descend through six procedurally generated floors of the crypt of Valdros — The Catacombs, The Drowned Galleries, The Fungal Warrens, The Ember Forges, The Frozen Reliquary and The Throne of Bones — fight goblins, orcs, skeletons and armored Chaos Warriors, collect loot, choose blessings as you level up and defeat **Morgrath, the Orc Necromancer King** in the final floor.

## Running it

You only need a static server (ES modules do not work when opening the file via `file://`):

```bash
cd test_game
python3 -m http.server 8000
```

Open `http://localhost:8000` in a modern browser (Chrome, Firefox or Edge). Click **Descend into the crypt** to start; audio is unlocked by that first interaction.

### Playing on a phone or tablet

The game also works on touch devices: open it from the phone's browser and touch the screen once; the interface switches automatically to touch mode (touch controls, compact HUD and touch instructions). **Landscape orientation is recommended**, although portrait works too.

The phone has to reach the computer running the server, so bind the server to all interfaces and open the computer's LAN IP on the phone (same Wi-Fi network):

```bash
cd test_game
python3 -m http.server 8000 --bind 0.0.0.0
```

Then open `http://<your-computer-ip>:8000` on the phone (make sure the phone and the computer are on the same Wi-Fi network and the firewall allows the port). The game only needs Canvas 2D and WebAudio, so it works over plain LAN HTTP without installing anything.

## Controls

### Keyboard and mouse (desktop)

| Action | Key / mouse |
| --- | --- |
| Move | `W` `A` `S` `D` or arrow keys |
| Aim | Mouse |
| Attack (arc slash) | Left click (hold to attack again as soon as it is ready) |
| Dash (invulnerable) | `Space` |
| Drink potion | `Q` |
| Interact / open chest / use altar / descend | `E` |
| Pause | `Esc` or `P` |
| Mute / unmute audio | `M` or the speaker button |

On the upgrade screens you can also pick with the `1`, `2` and `3` keys.

### Touch (mobile)

| Action | Touch control |
| --- | --- |
| Move | Left virtual stick (appears where your thumb touches the left half of the screen) |
| Aim | Right virtual stick (drag in the direction you want to aim) |
| Attack (arc slash) | Hold the right stick: aims and attacks continuously. A quick tap on the right side auto-aims at the nearest aware enemy |
| Dash (invulnerable) | **Dash** button |
| Drink potion | **Potion** button (shows remaining charges) |
| Interact / open chest / use altar / descend | **Use** button (pulses when something can be interacted with) |
| Pause | Pause button in the top-right corner |
| Pick a blessing | Tap the card |

The virtual sticks are dynamic: each appears under your thumb when you touch its half of the screen, so both thumbs can move and aim/attack at the same time.

## Features

- **Seed-based procedural dungeon**: 6 floors growing from 48×48 to 72×72 — The Catacombs, The Drowned Galleries, The Fungal Warrens, The Ember Forges, The Frozen Reliquary and The Throne of Bones — with rooms, corridors, pillars, torches, chests and enemies placed deterministically. Chests, altars, enemy counts and mixes, rewards and dressing are configured per floor. The same seed always generates the same crypt; type another one or press **Random** on the title screen to change dungeon.
- **Room archetypes on every floor**: **grand halls** with a symmetrical colonnade, intact pillars and a central runner; **treasure vaults** with several closely guarded chests and scattered gold piles; **ambush rooms** that look empty until you step in, when hidden enemies spring out around you; and **altar chambers** with at least one shrine, statues and a sanctuary rug. The mix is configured per floor (`roomMix`), and the minimap tints each archetype.
- **Dungeon dressing in every room**: bookshelves full of books, tables with integrated chairs, stone statues (intact, knight or broken), weapon racks, altars, patterned rugs, scattered bones/skulls and cobwebs on the walls. Solid furniture blocks movement and line of sight; rugs, bones and cobwebs are decorative floor/wall layers.
- **Interactive altars**: walk up and press `E` / **Use**. Each altar is a one-use gamble determined by the seed: about 60 % bless the hero (restoring 35 % of max health) and about 40 % are traps (dark burst, camera shake and 18 % max-health damage, reduced by armor). Used altars change their appearance (blessed glow or cracked and blackened).
- **2:1 isometric camera** with depth sorting (y-sorting), torch lights, line-of-sight fog of war (walls block vision and the hero only discovers what they can actually see; explored terrain stays as a dim memory on screen and on the minimap), minimap and room-based exploration: the enemies in a room wake up when you enter it.
- **Hero**: 8-direction screen-relative movement, arc attack with crits, knockback and lifesteal, dash with invulnerability and afterimage trail, potions and healing.
- **Enemies with state-machine AI** (`idle`, `alert`, `chase`, `attack`, `recover`, `hurt`, `dead`), a flow field (BFS) to path around walls and separation between units:
  - **Swift goblins**: melee, flank and strike in an arc.
  - **Brutal orcs**: area seismic slam with a ground warning.
  - **Arcane skeletons**: keep their distance and fire bones.
  - **Chaos Warriors**: slow, heavily armored elite melee fighters that appear on the deeper floors and telegraph a wide, heavy axe cleave.
  - **Morgrath** (final boss): projectile fan, seismic slash, skeleton summoning and an **enrage** phase below 35% health.
- **Progression**: experience and level-ups that offer 3 passive blessings out of 11 stackable upgrades (damage, health, crit, speed, lifesteal, range, dash, potions, loot magnet…).
- **Loot**: coins, potions and items with rarities (common, magic and rare) that are equipped automatically if they beat the slot's current item or are melted into coins. Chests grant guaranteed gear.
- **Full HUD**: health, experience, level, stats, floor and objective, boss bar, minimap with fog of war, coins, potions, cooldown slots, notifications and room banner.
- **Mobile support**: automatic touch mode with twin virtual sticks (move + aim/attack with auto-aim tap), touch action buttons with cooldown and charge indicators, compact HUD, safe-area support and landscape/portrait layouts, without changing desktop keyboard/mouse behaviour.
- **Screens**: title with an animated scene, pause with stats, level-up, defeat and victory with loot summary.
- **Procedural WebAudio**: music and ambience per scene (menu, exploration, boss), combat, loot and UI effects, etc. It starts after the user's first gesture and all audio errors are silenced so they can never break the game.

## Project structure

```
index.html          HUD and screen markup
css/style.css       Interface styles
js/main.js          Bootstrap, main loop (requestAnimationFrame) and UI wiring
js/game.js          Core: construction, title scene, main loop, camera and world
js/run.js           Run lifecycle: start, floors, objective, pause, victory/defeat, level-ups
js/combat.js        Hero combat, damage, enemy death, potions and projectiles
js/loot.js          Pickups (coins, potions, relics) and chests
js/rooms.js         Interaction, floor descent, rooms, boss and transitions
js/ai.js            Enemy and boss AI, flow field and separation
js/dungeon.js       Procedural generation, rooms, collisions and fog of war
js/entities.js      Hero, enemy, projectile and pickup factories
js/progression.js   Upgrades, stats, items and rarities
js/input.js         Keyboard, mouse and touch input state
js/touch.js         Virtual sticks and touch action buttons
js/audio.js         Procedural audio engine
js/render.js        World rendering, particles, lights and minimap
js/draw-*.js        Procedural sprites (hero, enemies, props, telegraphs…)
js/ui.js            HUD, notifications, banners and modal screens
js/utils.js         Constants, isometric projection and utilities
tools/tests/        Test harness (Python + headless Chrome over CDP)
```

## Tests

There is no `node` or `npm`: the tests run with **Python 3** and **Chrome/Chromium** using the DevTools protocol (CDP). Requirements: `python3`, the `websockets` package (system package `python3-websockets` or `pip install websockets`) and `google-chrome`/`chromium` on the `PATH` (or `CHROME=/path/to/browser`).

```bash
python3 tools/tests/smoke.py     # full smoke test (~42 s)
python3 tools/tests/stress.py    # procedural generation + AI simulation (~6 s)
python3 tools/tests/mobile.py    # touch phone emulation with real touch events (~12 s)
```

All three scripts start **their own static server and their own headless Chrome**, so nothing needs to be running beforehand; they exit with code 0 if everything passes.

- **`smoke.py`** (63 checks): plays through a run with real keyboard and mouse input. It verifies error-free loading with no failed resources, the title screen, starting with a click, WASD and arrow-key movement, the dash with invulnerability, combat with a real click and loot, the potion (`Q`), the chest (`E`), altar interaction with `E` (both blessing and trap outcomes, one-use lockout, prompts and damage/heal), pause (`Esc`), mute (`M`), descent with `E` through all six floors (including a level-up resolved with the `1` key and the `x/6` floor labels), the boss alert on the last floor, its attack patterns, the final enrage, victory, defeat and every button on the modal screens. Screenshots are saved to `tools/tests/shots/` (ignored by git).
- **`stress.py`** (16 checks): generates 90 dungeons (15 seeds × 6 floors) and checks by BFS that the spawn point, stairs (or the boss/portal on the final floor) and every chest are reachable and that no enemy spawns in a blocked area; it also checks that every floor has its configured number of rooms, that only the last floor has a boss, and that line-of-sight fog of war never lights or marks as explored any tile behind a wall. It validates the room archetypes (exact `roomMix` counts, hall colonnades intact and clutter-free, vaults holding their chests, gold piles and guards, altar chambers with a shrine, and ambush rooms starting empty and springing their hidden enemies exactly once when discovered) and the dressing: every prop sits on floor tiles of its own room, solid props block navigation, altars have a valid blessing/trap outcome and are both kinds represented, and a passable BFS (respecting solid furniture) keeps rooms, stairs/boss, chests and altars reachable; carpets, bones, cobwebs and all furniture types must appear. Then it simulates 10,080 game steps (4 seeds × 6 floors × 7 s at 60 Hz) with all enemies alerted and the hero fighting automatically, looking for exceptions, invalid positions or impossible states.
- **`mobile.py`** (23 checks): emulates a touch phone (844×390 landscape, 390×844 and 360×640 portrait) and drives the game with real CDP touch events. It checks automatic touch mode and the touch instructions on the title screen, starting with a tap, the landscape and portrait HUD layout (no overlaps, controls on screen), both virtual sticks at once (move + aim/attack), quick-tap auto-aim, the dash/potion/use buttons, pause/resume, choosing a blessing by tapping a card, loading the 72×72 final floor within cache/load budgets, and no console errors.

Common options (see `--help`):

```bash
# against a server and a Chrome instance you already have open
python3 tools/tests/smoke.py --url http://127.0.0.1:8000/index.html --cdp-port 9222 --no-shots

# a different screenshot directory
python3 tools/tests/smoke.py --shots /tmp/my-screenshots
```

To launch the test Chrome by hand (for example, to reuse it across runs):

```bash
google-chrome --headless=new --no-sandbox --disable-gpu --remote-debugging-port=9222 \
  --user-data-dir=/tmp/crypt-cdp-profile --window-size=1440,900 about:blank &
```

`tools/tests/cdp.py` is the reusable client (`CDP`, `start_server`, `launch_chrome`, `stop_chrome`) if you want to write new tests; see `tools/tests/README.md` for a short guide.

### Debugging from the browser console

The game instance is exposed as `window.__game`:

```js
__game.state            // 'menu' | 'playing' | 'paused' | 'levelup' | 'dead' | 'victory' | 'transition'
__game.seed, __game.floorIdx, __game.time
__game.hero             // position, health, XP, equipped loot, upgrades…
__game.enemies, __game.boss, __game.dungeon, __game.audio
__game.loadFloor(5)     // jump straight to the final boss floor (0 to 5)
__game.hitEnemy(enemy, 1, 0)   // apply a real hit (XP, loot, death…)
__game.damageHero(50, x, y)    // damage the hero (respects invulnerability)
```

The tests use `__game` to place the hero or an enemy and keep runs deterministic, but clicks, keys and mouse movement are real events sent over CDP.

## Technical notes

- Rendered on a single 2D `<canvas>` with a pre-rendered floor cache, a clamped delta time to avoid physics jumps after a stall, and additive light shading.
- No images, fonts, sounds or network requests: everything is local.
- Run progress lives in memory; only the mute setting and the win counter are stored in `localStorage` (when the browser allows it).
- While paused or on modal screens the world stops redrawing to save compositing work. If you add a new modal state, include it in `STILL_STATES` in `js/main.js`.
- Avoid `ctx.filter` and blurred shadows over the animated canvas: under software rasterization (no GPU) they tank the FPS. For flashes, use overlays with `globalCompositeOperation = 'lighter'`.
- Modals do not use `backdrop-filter: blur()`: when one opens, `ui.js` shrinks the last canvas frame into a blurred 64 px-wide thumbnail that CSS stretches as the backdrop (`--modal-bg`). With `backdrop-filter`, the spinning rays of the level-up modal forced the whole canvas to be re-blurred every frame (~37 ms/frame in software; now ~17 ms).
- `Game` is split across `game.js` (core), `run.js`, `combat.js`, `loot.js` and `rooms.js`: the last four export an object of methods that `game.js` installs on `Game.prototype`. To add a new method, put it in the module it belongs to and call it the same way (`this.myMethod()`), with no imports between modules.
- Victory takes priority over pending level-ups: when the boss dies a 2.6 s countdown starts (`victoryT`) and the victory screen is shown afterwards.
