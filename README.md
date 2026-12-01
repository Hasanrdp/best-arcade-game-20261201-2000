[![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/Hasanrdp/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/Hasanrdp/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

# Nova Harvest

An original arcade game for the [make.fun best arcade game bounty](https://make.fun/bounty/best-arcade-game-20261201-2000). You are a little comet in a neon nebula: collect the falling star shards, dash *through* the wraiths to shatter them, and do not let one touch you while you are not dashing. Every wave brings faster, meaner wraiths — darts that telegraph and lunge, splitters that burst into fast motes — and every few pickups a nova shard worth 50 spawns exactly where it is dangerous to go.

## How to play

- **Move** — WASD, arrow keys, or hold the mouse (the comet chases the pointer).
- **Dash** — Space or click. A dash shatters any wraith it touches and makes you untouchable for a blink. It needs a short cooldown.
- **Chain pickups** — collecting and shattering in quick succession builds a combo that multiplies every point, up to x5.
- **Clear the wave** — shatter the wave's quota of wraiths for a bonus and the next, harder wave.
- **3 lives.** A touch from a wraith costs one and tells you exactly what caught you.
- **P** pause, **M** mute, **R** restart after game over, **Enter** start.

Score sits at the top, lives as hearts in the top-left corner, the wave and its shatter quota in the top-right, and the game-over screen shows the final score, the wave reached, and the best score.

## Play it

```sh
node serve.ts
```

then open http://localhost:8080 in a desktop browser. No build step, no network: the game is plain static files under `game/` and all sounds are synthesised with WebAudio.

## Layout

- `main.ts` — the entry program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored make.fun library.
- `game/index.html` — the page, one canvas.
- `game/src/config.js` — every tuning number.
- `game/src/random.js` — the seeded generator behind the whole game.
- `game/src/input.js` — keyboard and mouse.
- `game/src/audio.js` — synthesised sound effects and the music loop.
- `game/src/entities.js` — the comet, wraiths, shards, particles, popups.
- `game/src/world.js` — waves, spawning, collisions, scoring, combo, lives.
- `game/src/render.js` — background, sprites, HUD, title / pause / game-over.
- `game/src/main.js` — the loop, the state machine, and the `?shot=` staging used for the screenshots.
- `vendor/makefun-game.ts` — the kit's library, unchanged.
- `screenshots/` — four real renders of the game's own code.

## License

MIT — see [LICENSE](LICENSE).
