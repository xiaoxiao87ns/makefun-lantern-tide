# Lantern Tide — hold the green, the ledger pays: 65 species · 8 spots · 12 rods · 24 lures · 12 quests

65 SPECIES - 8 SPOTS - 12 RODS - 24 LURES - 12 QUESTS - 16 BADGES. A night-harbour fishing game where every catch is stamped into a physical Tide Ledger book docked at the right edge of the water. Cast from a lantern-lit pier, read the bobber (a nibble is a lie; the real dunk is your cue), then fight the fish in five readable stages on a big horizontal segmented tension gauge (SLACK / GREEN / SINGING / RED, with a GREEN HELD clock): steer the rod against its left/right pull, ease off when the surge telegraph flashes, tap to bow as it leaps, and tap the landing sweep in the green — perfects pay a style bonus printed in the arithmetic. The worth arithmetic is printed big on every fight — `9.4 lb × $22 ×1.24 lure ×1.25 weather = $321 + $90 EPIC = $411` — and lands in the ledger with a thunk. Coins buy 12 rods and 24 lures that change how far you cast, how wide the green zone is, and which species bite. Eight spots (Pier, Tide Pools, Mangrove, Kelp Forest, Lantern Reef, Shipwreck, Deep Drop, Abyss Gate) fish different tables at 1–28 m under different water, weather and tides. Every species has a habit, depth band, feeding time and favourite lure category, all printed in the Tide Almanac (G). Earn the day's quota by dusk or the day ends; settlement grades the day S/A/B/C/D.

[![Best Fishing Game](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![Rank](https://make.fun/badge/best-fishing-game-20261213-1200/xiaoxiao87ns/makefun-lantern-tide/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![Reward](https://make.fun/badge/best-fishing-game-20261213-1200/xiaoxiao87ns/makefun-lantern-tide/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)

Entered in the make.fun bounty [Make the best fishing game](https://make.fun/bounty/best-fishing-game-20261213-1200) by [@xiaoxiao87ns](https://make.fun).

You fish from a pier under a hanging lantern. Fish shadows drift under the water while you wait. Small dips are nibbles — press on one and you spook the fish. The real bite dunks the bobber hard with a `!` and a shrinking ring: press inside the window to set the hook. Then the fight: tension climbs when you reel, falls when you ease. In the green zone the fish tires; in the red the line snaps; on a slack line the fish runs out your line and escapes. Big fish leap clear of the surface in an arc with a crown of spray. Land it and the catch is stamped into the Tide Ledger — species, weight, worth, spot, day — while the arithmetic floats up in gold.

## How to play

- **Cast** — Space or click while idle. Rod cast stat decides how far out the bobber lands.
- **Read the bite** — wait for the hard dunk (`!` + ring). Press inside the ring window to set the hook. Pressing on a nibble (`?`) spooks the fish; pressing while just waiting reels in empty.
- **Fight (five stages)** — hook timing grades the set (perfect hook starts softer); the fish pulls left or right and you steer against it with ←/→, A/D, or holding the mouse/touch to a side — counter-steering recentres the balance bar and tires it faster, wrong-way steering strains the line; surges are telegraphed 0.55 s ahead, releasing inside the warning is a PERFECT EASE; tap Space at the leap apex to BOW and dump tension; at the pier a landing sweep oscillates and you tap in the green to land it (whiff and it surges back out). Hold Space/mouse to reel, release to ease, keep tension in the green zone (better rods widen it). Each perfect pays +$5 STYLE (cap $25) in the printed arithmetic.
- **Tide Ledger** — the book on the right is the log. Every catch is stamped in with species, lb, worth and spot; totals live at its foot.
- **Shop (B)** — 12 rods ($0–$2,600) and 24 lures ($0–$12,000) in six categories (bait/spoon/fly/glow/meat/royal). Rods change cast distance, bite window, green-zone width and reel power; lures change bite speed, value multiplier, rare-fish pull, and pull their favourite species harder.
- **Spots (Tab, or 1–8)** — eight waters from 1 m Tide Pools to the 28 m Abyss Gate, each with its own table, palette and depth bar.
- **Day cycle** — dawn to dusk clock with a quota that rises each day. At dusk the settlement grades the day (S/A/B/C/D) with the day's worth, best catch and stamps. Endless days continue past quota; the daily-seed mode patterns each date's water (`?seed=` overrides).
- **Almanac (G)** — all 65 species painted or silhouetted, with rarity, depth, feeding time and lure preference.
- **Weather & tides** — 6 weathers (rain, mist, storm, glass calm, ember dusk…) and 4 tides change bite speed, prices and rare pull; the arithmetic shows the weather multiplier.
- **Quests & badges** — 12 quests pay coins (pinned note, bottom-left) and 16 achievement badges stamp into the ledger.
- **Pause** Esc/P · **Mute** M · **Fullscreen** F

## Contents

- **65 species** — Common to Legendary, from Harbor Minnow to the Void Angler, each with its own HD-painted illustration in a unified storybook style (magenta-keyed sprite atlas, `game/assets/fish.webp`), plus habit, depth band, feeding time, lure preference, size range, $/lb price, rarity bonus and fight strength. The fisherman is illustrated too, in four poses (idle, casting, fighting, celebrating) that follow the phase.
- **8 spots** — different tables (13–19 species each), depths, palettes and rare fish.
- **12 rods · 24 lures · 12 quests · 16 badges · 6 weathers · 4 tides** — gear, goals and sky that change the cast, the fight and the table.
- **1 tide ledger** — the log is a physical book on screen; catches stamp in with a thunk.
- Synthesized Web Audio sound and ambient harbour music (chord pads + water wash) — no audio files. Juice: trauma-based screen shake, hit-stop on hook-set and catch, splash particles, ripples, floating `+$` text, rod flex and line sag under tension.

## Layout

- `main.ts` — the hand-in program (copies `game/` + `screenshots/` out, writes `dossier.json` via the vendored kit library).
- `vendor/makefun-game.ts` — the kit's dossier builder, unchanged.
- `game/index.html` — the page; classic scripts (no modules) so it also runs from `file://`.
- `game/src/data.js` — 65 species, 8 spots, 12 rods, 24 lures, quests, badges, weather, tides and the catch-worth arithmetic.
- `game/src/world.js` — DOM-free simulation: cast/bite/fight phases, day clock, ledger, shop, settlement. The headless test drives this exact code.
- `game/src/art.js` — illustrated atlases: 65 species + 4 fisher poses, silhouette cache for unseen fish.
- `game/src/render.js` — canvas painting: water, pier, illustrated fisherman and fish (procedural fallback), ledger book, HUD, fight coach (pull arrow, balance bar, landing sweep), shop/spots/settlement overlays.
- `game/assets/` — `fish.webp` (65 species, 13×5 atlas) and `fisher.webp` (4 poses), generated and keyed for this game.
- `game/src/audio.js` — synthesized sound effects.
- `game/src/input.js` — keyboard/mouse into the world's hold/press contract.
- `game/src/shots.js` — the `?shot=` scenes behind the screenshots.
- `game/src/main.js` — boot, fixed-step loop, `render_game_to_text` / `advanceTime` test hooks.
- `test-drive.mjs` — headless proof: autopilot plays full days (cast → bite → fight → math, never NaN), every species is rolled at its spot and caught in a fight, snap/escape/spook/shop/settlement paths all exercised.
- `screenshots/` — one day, one fish, one set of numbers: 1-cover (Reef Emperor leaping, tension held in the green, formula card), 2-spots (8 waters atlas, depth and species per card), 3-catch (NEW RECORD catch card, $421), 4-settlement (S-grade day-end ledger, $907).

Run locally with `node serve.ts`, then open http://localhost:8080. No build step, no network: the game is static files under `game/` and also plays straight from `file://`.
