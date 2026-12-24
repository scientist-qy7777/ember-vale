// Ember Vale entry point: canvas sizing, keyboard + touch input, the
// game loop, camera, and the ?shot= scenes used for screenshots.
// The simulation and painter live in sim.js / render.js and are shared
// verbatim with the tests and the screenshot tool.

import { VIEW, WORLD } from './config.js';
import { createGame, interact, phaseName, stepGame, toggleRide } from './sim.js';
import { drawScene } from './render.js';
import { ValeAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 7;

const game = createGame({ seed });
const ui = {
  screen: 'title', lang: params.get('lang') === 'zh' ? 'zh' : 'en',
  paused: false, mapOpen: false, helpOpen: false,
  cam: { x: game.player.x, y: game.player.y },
};
const audio = new ValeAudio();
const keys = {};
let lastShardCount = 0;
let lastBeaconCount = 0;
let stepAcc = 0;

function fitCanvas() {
  const scale = Math.min(innerWidth / VIEW.w, innerHeight / VIEW.h);
  canvas.style.width = `${Math.floor(VIEW.w * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.h * scale)}px`;
}
addEventListener('resize', fitCanvas);
fitCanvas();

function inputFromKeys() {
  return {
    up: !!(keys.ArrowUp || keys.KeyW),
    down: !!(keys.ArrowDown || keys.KeyS),
    left: !!(keys.ArrowLeft || keys.KeyA),
    right: !!(keys.ArrowRight || keys.KeyD),
    run: !!(keys.ShiftLeft || keys.ShiftRight),
  };
}

function beginPlay() {
  if (ui.screen === 'title') {
    ui.screen = 'play';
    audio.start();
  } else if (ui.screen === 'festival') {
    ui.screen = 'play'; // keep exploring after the festival
  }
}

addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
    e.preventDefault();
  }
  if (e.repeat) { keys[e.code] = true; return; }
  keys[e.code] = true;
  audio.start();
  if (e.code === 'Enter' || e.code === 'Space') {
    if (ui.helpOpen) ui.helpOpen = false;
    else beginPlay();
  }
  if (ui.screen !== 'play') return;
  if (e.code === 'KeyL') ui.lang = ui.lang === 'en' ? 'zh' : 'en';
  if (e.code === 'KeyM') ui.mapOpen = !ui.mapOpen;
  if (e.code === 'KeyH') ui.helpOpen = !ui.helpOpen;
  if (e.code === 'KeyP' || e.code === 'Escape') ui.paused = !ui.paused;
  if (e.code === 'KeyN') audio.toggleMute();
  if (ui.paused || ui.mapOpen || ui.helpOpen) return;
  if (e.code === 'KeyE') {
    const ev = interact(game);
    if (ev) audio.event(ev);
    if (game.finished && ui.screen === 'play') {
      ui.screen = 'festival';
      audio.event('festival');
    }
  }
  if (e.code === 'KeyF') {
    const ev = toggleRide(game);
    if (ev) audio.event(ev);
  }
});
addEventListener('keyup', (e) => { keys[e.code] = false; });

// Touch: left half is a virtual stick, right side taps act / ride.
let touchStick = null;
canvas.addEventListener('pointerdown', (e) => {
  audio.start();
  if (ui.screen !== 'play') { beginPlay(); return; }
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) / rect.width;
  const y = (e.clientY - rect.top) / rect.height;
  if (x < 0.5) touchStick = { id: e.pointerId, x, y };
  else if (y > 0.72) {
    const ev = toggleRide(game);
    if (ev) audio.event(ev);
  } else {
    const ev = interact(game);
    if (ev) audio.event(ev);
    if (game.finished) { ui.screen = 'festival'; audio.event('festival'); }
  }
});
canvas.addEventListener('pointermove', (e) => {
  if (!touchStick || e.pointerId !== touchStick.id) return;
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) / rect.width;
  const y = (e.clientY - rect.top) / rect.height;
  keys.KeyA = x < touchStick.x - 0.03;
  keys.KeyD = x > touchStick.x + 0.03;
  keys.KeyW = y < touchStick.y - 0.03;
  keys.KeyS = y > touchStick.y + 0.03;
  keys.ShiftLeft = Math.hypot(x - touchStick.x, y - touchStick.y) > 0.16;
});
const endTouch = (e) => {
  if (touchStick && e.pointerId === touchStick.id) {
    touchStick = null;
    keys.KeyA = keys.KeyD = keys.KeyW = keys.KeyS = keys.ShiftLeft = false;
  }
};
canvas.addEventListener('pointerup', endTouch);
canvas.addEventListener('pointercancel', endTouch);

// Screenshot scenes: pose the real simulation, then paint one frame.
// ?shot=title|village|ride|peak|map — the same scenes tools/ renders.
function poseShot(name) {
  const idle = { up: false, down: false, left: false, right: false, run: false };
  const settle = (seconds) => {
    for (let i = 0; i < seconds * 60; i++) stepGame(game, idle, 1 / 60);
  };
  if (name === 'title') {
    game.player.x = 2380; game.player.y = 2140;
    game.dayT = 0.66; // dusk over the village and lake road
    settle(6);
    ui.screen = 'title';
  } else if (name === 'village') {
    ui.screen = 'play';
    game.dayT = 0.4;
    game.player.x = 2430; game.player.y = 2190;
    game.questIndex = 1; game.shardsGot = 3;
    settle(4);
    const mei = game.villagers.find((v) => v.id === 'mei');
    mei.x = game.player.x + 78; mei.y = game.player.y - 30; mei.wait = 99;
    game.dialogue = { villager: 'mei', line: 0, until: game.time + 99 };
  } else if (name === 'ride') {
    ui.screen = 'play';
    game.dayT = 0.58;
    game.cart.x = 3050; game.cart.y = 2520; game.cart.angle = 0.5;
    game.player.x = game.cart.x; game.player.y = game.cart.y;
    game.riding = true;
    game.questIndex = 3; game.shardsGot = 6; game.carryingOil = true;
    game.beacons.lighthouse = true;
    for (let i = 0; i < 60 * 1.4; i++) {
      stepGame(game, { ...idle, up: true }, 1 / 60);
    }
    game.cart.speed = 420; game.shardsGot = 6; game.banner = null;
  } else if (name === 'peak') {
    ui.screen = 'play';
    game.dayT = 0.8; // night: beacons and lantern posts carry the frame
    game.player.x = 4820; game.player.y = 3310;
    game.cart.x = 4760; game.cart.y = 3380; game.cart.angle = -0.6;
    game.questIndex = 7; game.shardsGot = 11;
    game.beacons = { lighthouse: true, windmill: true, observatory: true };
    settle(3);
  } else if (name === 'map') {
    ui.screen = 'play';
    ui.mapOpen = true;
    game.dayT = 0.45;
    game.player.x = 3350; game.player.y = 2650;
    game.questIndex = 4; game.shardsGot = 7;
    game.beacons = { lighthouse: true };
    game.visited = { village: true, lake: true, market: true, grove: true,
      lighthouse: true, falls: true };
    settle(2);
  }
  ui.cam.x = game.player.x;
  ui.cam.y = game.player.y;
}

const shot = params.get('shot');
if (shot) poseShot(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot && ui.screen !== 'title' && !ui.paused && !ui.mapOpen && !ui.helpOpen) {
    stepGame(game, inputFromKeys(), dt);
    if (game.shardsGot > lastShardCount) {
      lastShardCount = game.shardsGot;
      audio.event('shard');
    }
    const beacons = Object.keys(game.beacons).length;
    if (beacons > lastBeaconCount) lastBeaconCount = beacons;
    if (game.player.moving && !game.riding) {
      stepAcc += dt;
      if (stepAcc > (keys.ShiftLeft ? 0.27 : 0.36)) {
        stepAcc = 0;
        audio.stepSound(!!keys.ShiftLeft);
      }
    }
    if (Math.random() < dt * 2.2) audio.ambience(phaseName(game.dayT));
  }
  if (ui.screen === 'title' && !shot) {
    // slow pan across the vale behind the title
    const t = now / 1000;
    ui.cam.x = 2600 + Math.sin(t * 0.05) * 900;
    ui.cam.y = 2050 + Math.cos(t * 0.037) * 520;
    game.dayT = 0.64 + Math.sin(t * 0.02) * 0.05;
    stepGame(game, { up: false, down: false, left: false, right: false, run: false },
      Math.min(dt, 0.033));
  } else {
    // camera eases after the player and clamps to the world
    const lead = game.riding ? 90 : 34;
    const tx = game.player.x + Math.cos(game.player.angle) * lead;
    const ty = game.player.y + Math.sin(game.player.angle) * lead;
    ui.cam.x += (tx - ui.cam.x) * Math.min(1, dt * 5);
    ui.cam.y += (ty - ui.cam.y) * Math.min(1, dt * 5);
    ui.cam.x = Math.max(VIEW.w / 2 - 120, Math.min(WORLD.w - VIEW.w / 2 + 120, ui.cam.x));
    ui.cam.y = Math.max(VIEW.h / 2 - 120, Math.min(WORLD.h - VIEW.h / 2 + 120, ui.cam.y));
    if (shot) { ui.cam.x = game.player.x; ui.cam.y = game.player.y; }
  }
  drawScene(ctx, game, ui, shot ? game.time + 2.4 : now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
