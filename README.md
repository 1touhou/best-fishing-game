[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200) [![rank](https://make.fun/badge/best-fishing-game-20261213-1200/1touhou/best-fishing-game/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200) [![reward](https://make.fun/badge/best-fishing-game-20261213-1200/1touhou/best-fishing-game/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

# Lanternmere — a dawn-to-dusk fishing day

One day on a lantern pier: 24 casts from first light to lantern dark.
Aim with the mouse, hold to charge the cast and release into the glowing
feeding ring, watch the bobber through the nibbles, strike on the plunge,
then read the fish — reel while it rests, give line while it runs, leaps,
dives or spins, or the line sings and snaps. Every catch is counted in
today's creel log with its weight and worth, and the tackle shop turns a
good day into better gear for tomorrow.

## How to play

- **Mouse** aims; **hold mouse / Space** charges the cast, release to cast.
- **Click / Space** hooks when the bobber plunges (nibbles are a tease —
  striking early scares the fish, waiting too long loses it).
- **Hold mouse / Space** reels during the fight; release on runs and leaps
  to keep tension out of the red.
- **A / D** move between The Reeds (shallow, quick), Lantern Deep (slow,
  heavy) and Split Rocks (trout water).
- **1–4** tie on a lure: Worm, Spinner, Dusk Fly, Glow Moth.
- **Tab** opens the creel log & tackle shop. **H** help, **P** pause, **M** mute.

## Features

- Eight original species (Ember Minnow to the Old Lanternking), each painted
  as itself and each fighting with its own pattern: dashers, jumpers,
  deep divers and spinners.
- Spots, lures, cast power, weather (calm / breeze / rain worth +20%) and
  the hour all tilt what bites; dusk and dawn wake the rare fish.
- A full day arc: dawn mist, noon glitter, golden hour, lantern dark with
  fireflies — the sky, water, hills and pier lanterns all follow the clock.
- Creel log counting every catch (species, kg, spot, time, coins), combo
  bonuses for consecutive landings, day-end summary, best-day record.
- Tackle shop: Willow Rod, Braided Line, Brass Reel, Storm Lantern and
  Woven Creel, bought with coins and kept between days (localStorage).
- Synthesized WebAudio only — lake bed, cast whoosh, bite plip, reel clicks,
  line creaks and a catch chime. No audio files, no images, no libraries,
  no network: open `game/index.html` from any static server and play offline.
- `?seed=` replays a day deterministically; `?scene=cover|wait|caught|shop`
  stages a real moment of the game for screenshots.

## Source layout

- `game/index.html` + `game/style.css` — page shell; the canvas is the game.
- `game/src/main.js` — day flow, casting, hook timing, the tension fight,
  HUD, creel panel, shop/log/help overlays, input and scene staging.
- `game/src/world.js` — dawn-to-dusk palette, sky, hills, water, pier,
  lanterns, reeds and the angler with a bending rod.
- `game/src/fish.js` — species, lures, spots, gear, the bite table and the
  per-species vector fish painter.
- `game/src/audio.js` — synthesized sound effects and lake ambience.
- `game/src/rng.js` — seeded randomness and colour helpers.
- `main.ts` — hand-in: copies `game/` and `screenshots/` to the output and
  writes `dossier.json` via the kit's `vendor/makefun-game.ts`.
- `screenshots/` — four real renders of the game in a browser.

Serve locally with any static server, e.g. `python3 -m http.server -d game`,
then open the page in desktop Chrome.
