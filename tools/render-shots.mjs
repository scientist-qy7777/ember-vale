// Renders screenshots/ from the game's own simulation and painter, the
// same scenes as ?shot=title|village|ride|peak in a browser. Needs a
// Canvas2D implementation for Node:  npm install --no-save @napi-rs/canvas
// then:  node tools/render-shots.mjs
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { VIEW } from '../game/src/config.js';
import { createGame, stepGame } from '../game/src/sim.js';
import { drawScene } from '../game/src/render.js';

const { createCanvas } = await import('@napi-rs/canvas');
const here = dirname(fileURLToPath(import.meta.url));
const idle = { up: false, down: false, left: false, right: false, run: false };

function pose(name) {
  const g = createGame({ seed: 7 });
  const ui = { screen: 'play', lang: 'en', paused: false, mapOpen: false,
    helpOpen: false, cam: { x: g.player.x, y: g.player.y } };
  const settle = (seconds) => {
    for (let i = 0; i < seconds * 60; i++) stepGame(g, idle, 1 / 60);
  };
  if (name === 'title') {
    g.player.x = 2380; g.player.y = 2140;
    g.dayT = 0.66;
    settle(6);
    ui.screen = 'title';
  } else if (name === 'village') {
    g.dayT = 0.4;
    g.player.x = 2430; g.player.y = 2190;
    g.questIndex = 1; g.shardsGot = 3;
    settle(4);
    const mei = g.villagers.find((v) => v.id === 'mei');
    mei.x = g.player.x + 78; mei.y = g.player.y - 30; mei.wait = 99;
    g.dialogue = { villager: 'mei', line: 0, until: g.time + 99 };
  } else if (name === 'ride') {
    g.dayT = 0.58;
    g.cart.x = 3050; g.cart.y = 2520; g.cart.angle = 0.5;
    g.player.x = g.cart.x; g.player.y = g.cart.y;
    g.riding = true;
    g.questIndex = 3; g.shardsGot = 6; g.carryingOil = true;
    g.beacons.lighthouse = true;
    for (let i = 0; i < 60 * 1.4; i++) stepGame(g, { ...idle, up: true }, 1 / 60);
    g.cart.speed = 420; g.shardsGot = 6; g.banner = null;
  } else if (name === 'peak') {
    g.dayT = 0.8;
    g.player.x = 4820; g.player.y = 3310;
    g.cart.x = 4760; g.cart.y = 3380; g.cart.angle = -0.6;
    g.questIndex = 7; g.shardsGot = 11;
    g.beacons = { lighthouse: true, windmill: true, observatory: true };
    settle(3);
  }
  ui.cam.x = Math.min(g.player.x, 5200 - 560);
  ui.cam.y = Math.min(g.player.y, 3800 - 300);
  return { g, ui };
}

const shots = [
  ['1-village.jpg', 'village'],
  ['2-ride.jpg', 'ride'],
  ['3-title.jpg', 'title'],
  ['4-peak.jpg', 'peak'],
];
for (const [file, scene] of shots) {
  const { g, ui } = pose(scene);
  const canvas = createCanvas(VIEW.w, VIEW.h);
  const ctx = canvas.getContext('2d');
  drawScene(ctx, g, ui, g.time + 2.4);
  const jpeg = await canvas.encode('jpeg', 88);
  writeFileSync(join(here, '..', 'screenshots', file), jpeg);
  console.log(file, jpeg.length, 'bytes');
}
