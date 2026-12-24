# Ember Vale · 余烬谷

![make.fun competition](https://make.fun/badge/best-open-world-game-20261224-0000.svg)
![rank](https://make.fun/badge/best-open-world-game-20261224-0000/scientist-qy7777/ember-vale/rank.svg)
![reward](https://make.fun/badge/best-open-world-game-20261224-0000/scientist-qy7777/ember-vale/reward.svg)

A complete, original open-world game that runs offline in a desktop
browser from its own static files. One continuous vale — 5,200 × 3,800 —
with twelve named places, a road and trail network, a river, a lake,
eight villagers, eighteen star shards and four beacons to light before
the festival. Walk it, swim it, or ride the lantern cart.

Built for the make.fun bounty **"Make the best open world game"**
([best-open-world-game-20261224-0000](https://make.fun/bounty/best-open-world-game-20261224-0000)).
No libraries, no network requests, no build step: every pixel is
hand-drawn canvas, every sound is procedural WebAudio.

## Play

Open `game/index.html` in desktop Chrome (or serve the folder:
`node serve.ts`, then visit the printed local address).

- **WASD / arrows** walk · **SHIFT** run · water slows you to a swim
- **F** ride / leave the lantern cart — roads are fast, grass is not
- **E** talk, light a beacon, hand over the lantern oil, hang a wish
- **M** full map · **P** pause · **H** help · **L** English / 中文
- **N** mute · touch: left half steers, right side acts
- Follow the golden arrow to the current quest objective

## The vale

- **Twelve landmarks**: Ember Village, Gullspire Lighthouse, Barley
  Windmill, Shrine of First Rain, Starfall Observatory, Moth Falls,
  Riverbend Market, the Lantern Grove, Amber Quarry, Mirror Lake,
  Ember Peak and Pumpkin Farm — each painted, named and discoverable.
- **A nine-step quest chain** that crosses the whole map: meet Mei,
  gather star shards, light the lighthouse, deliver lantern oil, light
  the windmill, hang a shrine wish, light the observatory, climb Ember
  Peak for the great beacon, and return for the festival.
- **Eight villagers** wander their home places and talk in both
  languages; the quest tracker, minimap and full map always agree.
- **A living day cycle** — dawn, day, dusk and night over seven
  minutes; lantern posts and lit beacons glow as the light fades,
  birdsong gives way to crickets.
- **Biomes**: pine forest, lantern grove, wheat terraces, pumpkin
  fields, snowline, quarry rock, river sand and meadow, all generated
  deterministically from a seed.

## Layout

- `game/` — the playable game (`index.html` + ES modules in `game/src/`,
  one job each: `config`, `world`, `sim`, `render`, `audio`, `main`)
- `screenshots/` — 4 real renders of the game's own code
  (`?shot=village|ride|title|peak` scenes, see `tools/render-shots.mjs`)
- `main.ts` + `vendor/makefun-game.ts` — hands the entry in, writes `dossier.json`
- `tests/openworld.test.mjs` — simulation tests (`node tests/openworld.test.mjs`)

## License

MIT — see `LICENSE`.
