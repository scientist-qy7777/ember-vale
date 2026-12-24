// Screenshot renderer for Ember Vale.
//
// Poses the real simulation in four scenes — village dialogue, riding
// the lantern cart to market, the dusk title, and Ember Peak at night —
// and paints each with the game's own renderer, mirroring the browser
// scenes at ?shot=village|ride|title|peak.
//
// Needs a Node Canvas2D:  npm install --no-save @napi-rs/canvas
// Usage:                  node tools/render-shots.mjs

import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { VIEW } from '../game/src/config.js';
import { createGame, stepGame } from '../game/src/sim.js';
import { drawScene } from '../game/src/render.js';

const { createCanvas } = await import('@napi-rs/canvas');
const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'screenshots');
const IDLE = { up: false, down: false, left: false, right: false, run: false };

function freshUi(game, screen = 'play') {
  return {
    screen, lang: 'en', paused: false, mapOpen: false, helpOpen: false,
    cam: { x: game.player.x, y: game.player.y },
  };
}

function settle(game, seconds, input = IDLE) {
  const ticks = Math.round(seconds * 60);
  for (let i = 0; i < ticks; i++) stepGame(game, input, 1 / 60);
}

const SCENES = {
  village(game) {
    game.dayT = 0.4;
    game.player.x = 2430;
    game.player.y = 2190;
    game.questIndex = 1;
    game.shardsGot = 3;
    settle(game, 4);
    const mei = game.villagers.find((v) => v.id === 'mei');
    mei.x = game.player.x + 78;
    mei.y = game.player.y - 30;
    mei.wait = 99;
    game.dialogue = { villager: 'mei', line: 0, until: game.time + 99 };
    return freshUi(game);
  },
  ride(game) {
    game.dayT = 0.58;
    game.cart.x = 3050;
    game.cart.y = 2520;
    game.cart.angle = 0.5;
    game.player.x = game.cart.x;
    game.player.y = game.cart.y;
    game.riding = true;
    game.questIndex = 3;
    game.shardsGot = 6;
    game.carryingOil = true;
    game.beacons.lighthouse = true;
    settle(game, 1.4, { ...IDLE, up: true });
    game.cart.speed = 420;
    game.shardsGot = 6;
    game.banner = null;
    return freshUi(game);
  },
  title(game) {
    game.player.x = 2380;
    game.player.y = 2140;
    game.dayT = 0.66;
    settle(game, 6);
    return freshUi(game, 'title');
  },
  peak(game) {
    game.dayT = 0.8;
    game.player.x = 4820;
    game.player.y = 3310;
    game.cart.x = 4760;
    game.cart.y = 3380;
    game.cart.angle = -0.6;
    game.questIndex = 7;
    game.shardsGot = 11;
    game.beacons = { lighthouse: true, windmill: true, observatory: true };
    settle(game, 3);
    const ui = freshUi(game);
    ui.cam.x = Math.min(game.player.x, 5200 - 560);
    ui.cam.y = Math.min(game.player.y, 3800 - 300);
    return ui;
  },
};

const FILES = [
  ['1-village.jpg', 'village'],
  ['2-ride.jpg', 'ride'],
  ['3-title.jpg', 'title'],
  ['4-peak.jpg', 'peak'],
];

for (const [file, scene] of FILES) {
  const game = createGame({ seed: 7 });
  const ui = SCENES[scene](game);
  const canvas = createCanvas(VIEW.w, VIEW.h);
  drawScene(canvas.getContext('2d'), game, ui, game.time + 2.4);
  const jpeg = await canvas.encode('jpeg', 88);
  writeFileSync(join(outDir, file), jpeg);
  console.log(`${file}: ${jpeg.length} bytes`);
}
