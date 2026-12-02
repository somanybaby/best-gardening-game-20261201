# Verdant Vale — a gardening game

[![make.fun](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/somanybaby/best-gardening-game-20261201/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/somanybaby/best-gardening-game-20261201/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)

Entry for the [make.fun bounty "Make the best gardening game"](https://make.fun/bounty/best-gardening-game-20261201-2200): a complete, original gardening game that plays offline in a desktop browser from static files.

## The game

Tend a little garden through four turning seasons. Till the beds, sow
your seeds, keep the soil watered, harvest at the right moment and sell
at the market stall — then do it better next season.

- **Beds and growth stages** — 18 soil beds to start (a fourth row opens
  once you have earned 200 coins). Every crop grows through visible
  stages: seed, sprout, growing plant, mature harvest, with a growth bar
  on each bed and a sparkle when it is ripe.
- **Watering** — the gardener carries a watering can (six charges).
  Watered crops grow at full speed; dry crops slow down, wilt after two
  dry days and wither after four. Refill the can at the well.
- **Seasons** — a season calendar is always on screen: Spring, Summer,
  Autumn and Winter, seven days each, with a sun arc for the day. Each
  crop has a favourite season (faster) and a hard season (slower), and
  the seed panel shows live grow times so you can plan.
- **Economy** — buy seeds, harvest produce into your basket, sell it all
  at the market stall. Six crops: carrot, wheat, sunflower, tomato,
  berry and pumpkin, from quick spring carrots to slow autumn pumpkins.
- **Complete** — title screen, help overlay, pause, milestone banners,
  a garden log, floating feedback, synthesized WebAudio sounds (no audio
  files), and a gardener who walks to every bed you click.

## Controls

| Input | Action |
| --- | --- |
| Click a bed | Walk there and use the selected tool |
| WASD / arrows | Walk |
| Space | Use the tool on the nearest bed |
| 1 / 2 / 3 / 4 | Hoe / Seeds / Watering Can / Basket |
| Q / E | Cycle the selected seed |
| Click a seed row | Select that seed |
| Coin button / right-click seed | Buy a seed |
| B or market stall | Sell all produce |
| Click the well | Refill the watering can |
| H | Help |
| P / Esc | Pause |
| M | Mute |

## Play it

```sh
node serve.ts
# open http://localhost:8080/
```

No build step, no network requests: `game/` is plain static files.

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` into the output directory and writes `dossier.json` there
with `buildDossier` from `vendor/makefun-game.ts`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see [LICENSE](LICENSE).
