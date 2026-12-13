# Lantern Tide: 18 species · 4 spots · 6 rods · 12 lures · 1 tide ledger

18 SPECIES - 4 SPOTS - 6 RODS - 12 LURES. A night-harbour fishing game where every catch is stamped into a physical Tide Ledger book docked at the right edge of the water. Cast from a lantern-lit pier, read the bobber (a nibble is a lie; the real dunk is your cue), then fight the fish on a big printed tension gauge: hold to reel, release to ease, keep the needle in the green while the fish surges and leaps. The worth arithmetic is printed big on every fight — `9.4 lb × $22 ×1.2 = $248 + $90 RARE = $338` — and lands in the ledger with a thunk. Coins buy 6 rods and 12 lures that change how far you cast, how wide the green zone is, and which species bite. Four spots (Pier, Mangrove, Deep Drop, Lantern Reef) fish different tables at different depths under different water. Earn the day's quota by dusk or the day ends; settlement grades the day S/A/B/C/D.

[![Best Fishing Game](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![Rank](https://make.fun/badge/best-fishing-game-20261213-1200/xiaoxiao87ns/makefun-lantern-tide/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![Reward](https://make.fun/badge/best-fishing-game-20261213-1200/xiaoxiao87ns/makefun-lantern-tide/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)

Entered in the make.fun bounty [Make the best fishing game](https://make.fun/bounty/best-fishing-game-20261213-1200) by [@xiaoxiao87ns](https://make.fun).

You fish from a pier under a hanging lantern. Fish shadows drift under the water while you wait. Small dips are nibbles — press on one and you spook the fish. The real bite dunks the bobber hard with a `!` and a shrinking ring: press inside the window to set the hook. Then the fight: tension climbs when you reel, falls when you ease. In the green zone the fish tires; in the red the line snaps; on a slack line the fish runs out your line and escapes. Big fish leap clear of the surface in an arc with a crown of spray. Land it and the catch is stamped into the Tide Ledger — species, weight, worth, spot, day — while the arithmetic floats up in gold.

## How to play

- **Cast** — Space or click while idle. Rod cast stat decides how far out the bobber lands.
- **Read the bite** — wait for the hard dunk (`!` + ring). Press inside the ring window to set the hook. Pressing on a nibble (`?`) spooks the fish; pressing while just waiting reels in empty.
- **Fight** — hold Space/mouse to reel, release to ease. Keep tension in the green zone (printed on the gauge; better rods widen it). Red zone too long snaps the line; slack line lets the fish run out.
- **Tide Ledger** — the book on the right is the log. Every catch is stamped in with species, lb, worth and spot; totals live at its foot.
- **Shop (B)** — 6 rods ($0–$1,200) and 12 lures ($0–$2,200) bought with coins. Rods change cast distance, bite window, green-zone width and reel power; lures change bite speed, value multiplier and rare-fish pull.
- **Spots (Tab, or 1–4)** — Pier (2 m), Mangrove (5 m), Lantern Reef (9 m), Deep Drop (18 m), each with its own species table, water colour and depth meter.
- **Day cycle** — dawn to dusk clock with a quota that rises each day. At dusk the settlement grades the day (S/A/B/C/D) with the day's worth, best catch and stamps. Endless days continue past quota; the daily-seed mode patterns each date's water (`?seed=` overrides).
- **Pause** Esc/P · **Mute** M · **Fullscreen** F

## Contents

- **18 species** — from Harbor Minnow to the Tide Leviathan, each with its own painted silhouette (round/tall/long/deep/flat/eel bodies), pattern (stripes, bands, spots), colours, size range, $/lb price, rarity bonus and fight strength. Six glow in the dark.
- **4 spots** — different tables, depths, palettes and rare fish.
- **6 rods · 12 lures** — gear that changes the cast, the fight and the table.
- **1 tide ledger** — the log is a physical book on screen; catches stamp in with a thunk.
- Synthesized Web Audio sound (splash, reel clicks, bite chirps, stamp thunk, coin ding) — no audio files. Juice: trauma-based screen shake, hit-stop on hook-set and catch, splash particles, ripples, floating `+$` text, rod flex and line sag under tension.

## Layout

- `main.ts` — the hand-in program (copies `game/` + `screenshots/` out, writes `dossier.json` via the vendored kit library).
- `vendor/makefun-game.ts` — the kit's dossier builder, unchanged.
- `game/index.html` — the page; classic scripts (no modules) so it also runs from `file://`.
- `game/src/data.js` — 18 species, 4 spots, 6 rods, 12 lures and the catch-worth arithmetic.
- `game/src/world.js` — DOM-free simulation: cast/bite/fight phases, day clock, ledger, shop, settlement. The headless test drives this exact code.
- `game/src/render.js` — canvas painting: water, pier, fisherman, painted fish, ledger book, HUD, shop/spots/settlement overlays.
- `game/src/audio.js` — synthesized sound effects.
- `game/src/input.js` — keyboard/mouse into the world's hold/press contract.
- `game/src/shots.js` — the `?shot=` scenes behind the screenshots.
- `game/src/main.js` — boot, fixed-step loop, `render_game_to_text` / `advanceTime` test hooks.
- `test-drive.mjs` — headless proof: autopilot plays full days (cast → bite → fight → math, never NaN), every species is rolled at its spot and caught in a fight, snap/escape/spook/shop/settlement paths all exercised.
- `screenshots/` — 1-cover (mid-fight leap, tension in the red, arithmetic printed, ledger stamped), 2-spots (spot select with depth meter), 3-shop (6 rods + 12 lures), 4-settlement (S-grade day with stamps).

Run locally with `node serve.ts`, then open http://localhost:8080. No build step, no network: the game is static files under `game/` and also plays straight from `file://`.
