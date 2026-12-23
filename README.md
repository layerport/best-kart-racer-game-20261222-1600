# Lantern Bay Kart Rally

[![make.fun](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/layerport/best-kart-racer-game-20261222-1600/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/layerport/best-kart-racer-game-20261222-1600/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

A complete, original top-down kart racer for the [make.fun](https://make.fun/bounty/best-kart-racer-game-20261222-1600) best kart racer game bounty.

Race 3 laps around the lantern-lit Lantern Bay circuit against three AI
drivers. Pick up item boxes for boosts, shells and oil slicks, drift through
the hairpin to charge a mini-boost, and cross the finish line first. Keyboard
and mouse, no network, no build step: `game/index.html` opens in desktop
Chrome and plays.

## How to play

- **Arrows / WASD** — drive (up accelerates, down brakes/reverses)
- **Shift** — drift; release with a full charge for a mini-boost
- **Space** — use the held item (boost / shell / oil)
- **M** — mute, **R** — race again after the finish

## The game

- A closed loop circuit with clear edges, a checkered start/finish line and
  glowing lanterns along the road
- 4 karts on the starting grid (you are Ruby, the red kart)
- Item boxes that respawn, a shell that spins whoever it hits exactly once,
  oil slicks that spin karts that touch them, and a boost
- Lap counter, live positions, race timer, speed bar and a minimap
- Synthesized WebAudio sounds: engine hum, pickup chimes, boost, fanfare

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

## Hand in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
into the output directory and writes `dossier.json` with the kit's
`buildDossier` from `vendor/makefun-game.ts`.

## License

MIT — see [LICENSE](LICENSE).
