// Ember Vale simulation tests: node tests/openworld.test.mjs
// Drives the pure sim — walking, swimming, the cart, shards, beacons
// and the full quest chain from first talk to the festival.
import assert from 'node:assert/strict';
import { LANDMARKS, QUESTS, WORLD, landmarkById } from '../game/src/config.js';
import { createGame, currentQuest, daylight, interact, nearCart,
         objectivePoint, phaseName, stepGame, toggleRide } from '../game/src/sim.js';
import { biomeAt, isWater, roadDist } from '../game/src/world.js';

const idle = { up: false, down: false, left: false, right: false, run: false };
const run = (g, input, seconds) => {
  for (let i = 0; i < seconds * 60; i++) stepGame(g, input, 1 / 60);
};
let passed = 0;
const check = (name, fn) => { fn(); passed += 1; console.log(`ok - ${name}`); };

check('world is big, named and road-connected', () => {
  assert.ok(WORLD.w >= 4800 && WORLD.h >= 3400);
  assert.equal(LANDMARKS.length, 12);
  for (const lm of LANDMARKS) {
    assert.ok(roadDist(lm.x, lm.y) < 420, `${lm.id} should sit near a road`);
    assert.ok(lm.en && lm.zh, `${lm.id} needs both names`);
  }
});

check('biomes vary across the vale', () => {
  const seen = new Set();
  for (let x = 200; x < WORLD.w; x += 260) {
    for (let y = 200; y < WORLD.h; y += 260) seen.add(biomeAt(x, y));
  }
  assert.ok(seen.size >= 6, `only saw ${[...seen]}`);
  assert.ok(isWater(1750, 1900), 'Mirror Lake is water');
});

check('walking moves the player and respects the border', () => {
  const g = createGame();
  const x0 = g.player.x;
  run(g, { ...idle, right: true }, 2);
  assert.ok(g.player.x > x0 + 250, `moved to ${g.player.x}`);
  g.player.x = 60;
  run(g, { ...idle, left: true }, 3);
  assert.ok(g.player.x >= 40, 'border holds');
});

check('running beats walking, swimming is slowest', () => {
  const walk = createGame(); run(walk, { ...idle, left: true }, 2);
  const fast = createGame(); run(fast, { ...idle, left: true, run: true }, 2);
  assert.ok(fast.player.x < walk.player.x - 120);
  const swim = createGame();
  swim.player.x = 1920; swim.player.y = 1780; // in Mirror Lake, off bridge
  run(swim, { ...idle, down: true }, 0.5);
  assert.ok(swim.player.swimming);
  assert.ok(swim.player.speed < 160);
});

check('the cart is faster than feet and can be left', () => {
  const g = createGame();
  g.player.x = g.cart.x + 30; g.player.y = g.cart.y;
  assert.ok(nearCart(g));
  assert.equal(toggleRide(g), 'ride');
  const x0 = g.cart.x, y0 = g.cart.y;
  run(g, { ...idle, up: true }, 4);
  const driven = Math.hypot(g.cart.x - x0, g.cart.y - y0);
  assert.ok(driven > 900, `cart only went ${Math.round(driven)}`);
  assert.equal(toggleRide(g), 'leave');
  assert.equal(g.riding, false);
});

check('villagers wander and talk', () => {
  const g = createGame();
  const mei = g.villagers.find((v) => v.id === 'mei');
  const x0 = mei.x, y0 = mei.y;
  run(g, idle, 12);
  assert.ok(Math.hypot(mei.x - x0, mei.y - y0) > 5, 'Mei should wander');
  g.player.x = mei.x + 40; g.player.y = mei.y;
  assert.equal(interact(g), 'quest'); // first quest: talk to Mei
  assert.ok(g.dialogue, 'dialogue shows');
  assert.equal(currentQuest(g).id, 'shards');
});

check('shards collect and complete the gather quest', () => {
  const g = createGame();
  g.questIndex = 1;
  for (const shard of g.world.shards.slice(0, 6)) {
    g.player.x = shard.x; g.player.y = shard.y;
    run(g, idle, 0.1);
  }
  assert.equal(g.shardsGot, 6);
  assert.equal(currentQuest(g).id, 'lighthouse');
  assert.ok(g.carryingOil, 'oil handed over for the delivery leg');
});

check('objective arrow always points somewhere real', () => {
  const g = createGame();
  for (let i = 0; i < QUESTS.length; i++) {
    g.questIndex = i;
    const p = objectivePoint(g);
    assert.ok(p && p.x >= 0 && p.x <= WORLD.w && p.y >= 0 && p.y <= WORLD.h,
      `quest ${QUESTS[i].id} objective`);
  }
});

check('full quest chain reaches the festival', () => {
  const g = createGame();
  const mei = g.villagers.find((v) => v.id === 'mei');
  const goTalk = () => {
    g.player.x = mei.x + 30; g.player.y = mei.y;
    mei.wait = 99;
    return interact(g);
  };
  const goDo = (id) => {
    const lm = landmarkById(id);
    g.player.x = lm.x + 30; g.player.y = lm.y + 30;
    return interact(g);
  };
  assert.equal(goTalk(), 'quest');                    // talk-mei
  for (const shard of g.world.shards.slice(0, 6)) {   // shards
    g.player.x = shard.x; g.player.y = shard.y;
    run(g, idle, 0.1);
  }
  assert.equal(goDo('lighthouse'), 'beacon');
  assert.ok(g.beacons.lighthouse);
  assert.equal(goDo('market'), 'quest');              // deliver oil
  assert.equal(g.carryingOil, false);
  assert.equal(goDo('windmill'), 'beacon');
  assert.equal(goDo('shrine'), 'quest');              // wish
  assert.equal(goDo('observatory'), 'beacon');
  assert.equal(goDo('peak'), 'beacon');
  assert.equal(goTalk(), 'quest');                    // return
  assert.ok(g.finished, 'festival reached');
  assert.equal(currentQuest(g), null);
  assert.equal(Object.keys(g.beacons).length, 4);
});

check('day cycle turns through all phases', () => {
  const phases = new Set();
  for (let t = 0; t < 1; t += 0.02) phases.add(phaseName(t));
  assert.deepEqual([...phases].sort(), ['dawn', 'day', 'dusk', 'night']);
  assert.ok(daylight(0.5) > daylight(0.95));
  const g = createGame();
  const t0 = g.dayT;
  run(g, idle, 30);
  assert.notEqual(g.dayT, t0);
});

check('places are discovered by visiting', () => {
  const g = createGame();
  assert.ok(g.visited.village);
  const falls = landmarkById('falls');
  g.player.x = falls.x; g.player.y = falls.y + 60;
  run(g, idle, 0.2);
  assert.ok(g.visited.falls);
});

console.log(`\n${passed} tests passed`);
