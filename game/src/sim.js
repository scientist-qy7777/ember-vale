// Ember Vale simulation: walking, running, swimming, the lantern cart,
// villagers, star shards, beacons, the quest chain and the day cycle.
// Pure state + step function — no DOM — so tests drive it directly and
// screenshots pose it exactly like live play.

import { LANDMARKS, QUESTS, TUNING, VILLAGERS, landmarkById } from './config.js';
import { buildWorld, collide, dist, isWater, makeRng, onBridge,
         roadDist, trailDist } from './world.js';

export function createGame({ seed = 7 } = {}) {
  const world = buildWorld(seed);
  const rng = makeRng(seed * 31 + 5);
  const villagers = VILLAGERS.map((v, i) => {
    const home = landmarkById(v.home);
    return { ...v, x: home.x + (rng() - 0.5) * 220, y: home.y + 60 + rng() * 120,
      angle: rng() * Math.PI * 2, speed: 42 + rng() * 30,
      tx: home.x, ty: home.y, wait: rng() * 3, line: i % 3, walkPhase: rng() * 6 };
  });
  return {
    world, villagers, seed,
    time: 0, dayT: 0.32, // 0 dawn, 0.5 noon-ish, 0.75 dusk, 1 night wrap
    player: { x: 2540, y: 2385, angle: -Math.PI / 2, speed: 0,
      walkPhase: 0, swimming: false, moving: false },
    cart: { x: 2830, y: 2386, angle: 0.36, speed: 0 },
    riding: false,
    questIndex: 0, shardsGot: 0, beacons: {}, visited: { village: true },
    carryingOil: false, finished: false, festivalAt: null,
    banner: null, bannerUntil: 0, dialogue: null,
    stats: { walked: 0, driven: 0, talks: 0 },
    rngState: seed,
  };
}

export const currentQuest = (g) => QUESTS[g.questIndex] ?? null;

export function objectivePoint(g) {
  const q = currentQuest(g);
  if (!q) return null;
  if (q.action === 'collect') {
    let best = null, bestD = Infinity;
    for (const s of g.world.shards) {
      if (s.taken) continue;
      const d = dist(g.player.x, g.player.y, s.x, s.y);
      if (d < bestD) { bestD = d; best = s; }
    }
    return best ? { x: best.x, y: best.y } : null;
  }
  const lm = landmarkById(q.target);
  return lm ? { x: lm.x, y: lm.y } : null;
}

function banner(g, key, arg = null) {
  g.banner = { key, arg };
  g.bannerUntil = g.time + 3.4;
}

function advanceQuest(g) {
  g.questIndex += 1;
  const q = currentQuest(g);
  if (!q) {
    g.finished = true;
    g.festivalAt = g.time;
    banner(g, 'festival');
  } else {
    banner(g, 'questDone');
  }
}

// What pressing E would do right now, for the HUD hint and the action.
// Returns {kind, villager?, landmark?} or null.
export function interactTarget(g) {
  const p = g.player;
  const q = currentQuest(g);
  // A quest action at its landmark outranks chatting with whoever is
  // standing nearby, so E at the market hands over the oil first.
  if (q && q.target && q.action !== 'talk') {
    const lm = landmarkById(q.target);
    if (lm && dist(p.x, p.y, lm.x, lm.y) < TUNING.interactRange + 40) {
      return { kind: q.action, landmark: lm };
    }
  }
  for (const v of g.villagers) {
    if (dist(p.x, p.y, v.x, v.y) < TUNING.talkRange) {
      return { kind: 'talk', villager: v };
    }
  }
  if (q && q.target) {
    const lm = landmarkById(q.target);
    if (lm && dist(p.x, p.y, lm.x, lm.y) < TUNING.interactRange + 40) {
      if (q.action === 'light') return { kind: 'light', landmark: lm };
      if (q.action === 'deliver') return { kind: 'deliver', landmark: lm };
      if (q.action === 'wish') return { kind: 'wish', landmark: lm };
      if (q.action === 'talk' && q.target === 'village') {
        const mei = g.villagers.find((v) => v.id === 'mei');
        if (mei && dist(p.x, p.y, mei.x, mei.y) < TUNING.talkRange + 60) {
          return { kind: 'talk', villager: mei };
        }
      }
    }
  }
  return null;
}

export function nearCart(g) {
  return dist(g.player.x, g.player.y, g.cart.x, g.cart.y) < TUNING.rideRange;
}

// Perform the E interaction. Returns an event key for sound, or null.
export function interact(g) {
  const t = interactTarget(g);
  if (!t) return null;
  const q = currentQuest(g);
  if (t.kind === 'talk') {
    const v = t.villager;
    g.stats.talks += 1;
    g.dialogue = { villager: v.id, line: v.line, until: g.time + 5.5 };
    v.line = (v.line + 1) % v.linesEn.length;
    v.wait = Math.max(v.wait, 2.5);
    if (q && q.action === 'talk' && v.id === 'mei' &&
        (q.id === 'talk-mei' || q.id === 'return')) {
      if (q.id === 'talk-mei') g.carryingOil = false;
      advanceQuest(g);
      return 'quest';
    }
    return 'talk';
  }
  if (t.kind === 'light' && q?.action === 'light') {
    g.beacons[t.landmark.id] = true;
    banner(g, 'beaconLit', t.landmark.id);
    advanceQuest(g);
    if (g.banner?.key === 'questDone') banner(g, 'beaconLit', t.landmark.id);
    return 'beacon';
  }
  if (t.kind === 'deliver' && q?.action === 'deliver') {
    g.carryingOil = false;
    advanceQuest(g);
    return 'quest';
  }
  if (t.kind === 'wish' && q?.action === 'wish') {
    advanceQuest(g);
    return 'quest';
  }
  return null;
}

// F toggles riding when close to the cart (or already on it).
export function toggleRide(g) {
  if (g.riding) {
    g.riding = false;
    g.player.x = g.cart.x + Math.cos(g.cart.angle + Math.PI / 2) * 46;
    g.player.y = g.cart.y + Math.sin(g.cart.angle + Math.PI / 2) * 46;
    g.cart.speed = 0;
    return 'leave';
  }
  if (nearCart(g)) {
    g.riding = true;
    g.dialogue = null;
    return 'ride';
  }
  return null;
}

function surfaceFactor(x, y) {
  if (roadDist(x, y) < 56) return TUNING.roadBonus;
  if (trailDist(x, y) < 34) return TUNING.trailBonus;
  return TUNING.grassFactor;
}

function stepPlayer(g, input, dt) {
  const p = g.player;
  let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const len = Math.hypot(mx, my);
  p.moving = len > 0;
  p.swimming = isWater(p.x, p.y) && !onBridge(p.x, p.y);
  if (!p.moving) { p.speed = 0; return; }
  mx /= len; my /= len;
  p.angle = Math.atan2(my, mx);
  const base = p.swimming ? TUNING.swimSpeed
    : input.run ? TUNING.runSpeed : TUNING.walkSpeed;
  p.speed = base * (p.swimming ? 1 : surfaceFactor(p.x, p.y));
  p.x += mx * p.speed * dt;
  p.y += my * p.speed * dt;
  p.walkPhase += dt * (input.run ? 13 : 9.5);
  g.stats.walked += p.speed * dt;
  collide(g.world, p, 17);
}

function stepCart(g, input, dt) {
  const c = g.cart, p = g.player;
  const wet = isWater(c.x, c.y) && !onBridge(c.x, c.y);
  const maxF = TUNING.cartSpeed * surfaceFactor(c.x, c.y) * (wet ? 0.32 : 1);
  if (input.up) c.speed += 620 * dt;
  else if (input.down) c.speed -= (c.speed > 8 ? 900 : 420) * dt;
  else c.speed -= c.speed * 1.15 * dt; // coast to a stop
  c.speed = Math.max(-TUNING.cartReverse, Math.min(maxF, c.speed));
  const steer = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (steer && Math.abs(c.speed) > 4) {
    const grip = Math.min(1, Math.abs(c.speed) / 220);
    c.angle += steer * TUNING.cartTurn * grip * dt * Math.sign(c.speed);
  }
  c.x += Math.cos(c.angle) * c.speed * dt;
  c.y += Math.sin(c.angle) * c.speed * dt;
  collide(g.world, c, 26);
  g.stats.driven += Math.abs(c.speed) * dt;
  p.x = c.x; p.y = c.y; p.angle = c.angle;
  p.speed = Math.abs(c.speed); p.moving = Math.abs(c.speed) > 6;
  p.swimming = false;
}

function stepVillagers(g, dt) {
  const rng = makeRng((g.seed * 7919 + Math.floor(g.time * 10)) >>> 0);
  for (const v of g.villagers) {
    if (g.dialogue?.villager === v.id && g.time < g.dialogue.until) {
      v.angle = Math.atan2(g.player.y - v.y, g.player.x - v.x);
      continue;
    }
    if (v.wait > 0) { v.wait -= dt; continue; }
    const d = dist(v.x, v.y, v.tx, v.ty);
    if (d < 26) {
      const home = landmarkById(v.home);
      const a = rng() * Math.PI * 2, r = 60 + rng() * 190;
      v.tx = home.x + Math.cos(a) * r;
      v.ty = home.y + 40 + Math.sin(a) * r * 0.7;
      v.wait = 1.5 + rng() * 4;
      continue;
    }
    v.angle = Math.atan2(v.ty - v.y, v.tx - v.x);
    v.x += Math.cos(v.angle) * v.speed * dt;
    v.y += Math.sin(v.angle) * v.speed * dt;
    v.walkPhase += dt * 8;
    collide(g.world, v, 15);
  }
}

function stepPickupsAndPlaces(g) {
  const p = g.player;
  for (const s of g.world.shards) {
    if (!s.taken && dist(p.x, p.y, s.x, s.y) < 46) {
      s.taken = true;
      g.shardsGot += 1;
      banner(g, 'shardGot');
      const q = currentQuest(g);
      if (q?.action === 'collect' && g.shardsGot >= q.need) {
        g.carryingOil = true; // Mei hands over the oil for the next leg
        advanceQuest(g);
      }
    }
  }
  for (const lm of LANDMARKS) {
    if (!g.visited[lm.id] && dist(p.x, p.y, lm.x, lm.y) < lm.r) {
      g.visited[lm.id] = true;
      if (!g.banner || g.time > g.bannerUntil) banner(g, 'discovered', lm.id);
    }
  }
  if (g.dialogue && g.time > g.dialogue.until) g.dialogue = null;
  if (g.banner && g.time > g.bannerUntil) g.banner = null;
}

// One simulation tick. input: {up,down,left,right,run}. Edge-triggered
// actions (interact, ride) are separate calls from the input layer.
export function stepGame(g, input, dt) {
  const step = Math.min(dt, 0.05);
  g.time += step;
  g.dayT = (g.dayT + step / TUNING.dayLength) % 1;
  if (g.riding) stepCart(g, input, step);
  else stepPlayer(g, input, step);
  stepVillagers(g, step);
  stepPickupsAndPlaces(g);
  return g;
}

// 0 at dawn, 1 at noon, back to 0 at dusk, negative at night.
export function daylight(dayT) {
  return Math.sin(dayT * Math.PI * 2 - Math.PI / 2) * 0.5 + 0.5;
}

export function phaseName(dayT) {
  if (dayT < 0.14 || dayT > 0.93) return 'dawn';
  if (dayT < 0.62) return 'day';
  if (dayT < 0.78) return 'dusk';
  return 'night';
}
