// Ember Vale world generation: deterministic terrain, biomes, roads,
// river, trees, rocks, houses and star shards. Pure functions of the
// seed — the same vale every run, no assets, no network.

import { LANDMARKS, RIVER, ROADS, TRAILS, TUNING, WORLD } from './config.js';

// Small seeded PRNG so tests and screenshots are reproducible.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

// Value noise over a coarse grid, smoothly interpolated. Used for
// biome patches and grass shading; deterministic in x/y alone.
function hash2(ix, iy) {
  let h = (ix * 374761393 + iy * 668265263) | 0;
  h = (h ^ (h >> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

export function noise2(x, y, scale = 900) {
  const gx = x / scale, gy = y / scale;
  const ix = Math.floor(gx), iy = Math.floor(gy);
  const fx = gx - ix, fy = gy - iy;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy), b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1), d = hash2(ix + 1, iy + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);

// Distance from a point to a segment, and to a whole polyline.
export function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((px - ax) * dx + (py - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}

export function lineDist(px, py, line) {
  let best = Infinity;
  for (let i = 0; i < line.length - 1; i++) {
    const d = segDist(px, py, line[i][0], line[i][1], line[i + 1][0], line[i + 1][1]);
    if (d < best) best = d;
  }
  return best;
}

export const roadDist = (x, y) =>
  Math.min(...ROADS.map((r) => lineDist(x, y, r)));
export const trailDist = (x, y) =>
  Math.min(...TRAILS.map((r) => lineDist(x, y, r)));
export const riverDist = (x, y) => lineDist(x, y, RIVER);

// Mirror Lake is a wide still disc on the river; the falls pool too.
export function isWater(x, y) {
  if (dist(x, y, 1750, 1900) < 235) return true;      // Mirror Lake
  if (dist(x, y, 1050, 1450) < 95) return true;       // falls pool
  return riverDist(x, y) < 52;
}

// Bridges carry the roads over water: near a road crossing you stay dry.
export function onBridge(x, y) {
  return isWater(x, y) && roadDist(x, y) < 58;
}

// Biome at a point: snow near the observatory/peak, wheat near the
// windmill, sand by the river and lake, pine forest in the north-west,
// meadow elsewhere, with noise so borders wander.
export function biomeAt(x, y) {
  const n = noise2(x, y, 700);
  if (dist(x, y, 4550, 300) < 620 + n * 220) return 'snow';
  if (dist(x, y, 4900, 3400) < 520 + n * 200) return 'rock';
  if (dist(x, y, 4050, 980) < 700 + n * 240) return 'wheat';
  if (dist(x, y, 900, 3350) < 560 + n * 200) return 'farm';
  if (x < 1900 && y < 1500 && n > 0.32) return 'pine';
  if (dist(x, y, 2300, 900) < 520) return 'grove';
  if (isWater(x, y)) return 'water';
  if (riverDist(x, y) < 84 || dist(x, y, 1750, 1900) < 282) return 'sand';
  return n > 0.62 ? 'meadow2' : 'meadow';
}

// Build every placed thing once: trees, rocks, houses, stalls, lantern
// posts along roads, fences, flowers and the star shards to gather.
export function buildWorld(seed = 7) {
  const rng = makeRng(seed);
  const trees = [], rocks = [], houses = [], posts = [], flowers = [];
  const clearOf = (x, y, pad) =>
    roadDist(x, y) > pad && trailDist(x, y) > pad * 0.7 &&
    !isWater(x, y) &&
    LANDMARKS.every((l) => dist(x, y, l.x, l.y) > Math.min(l.r, 150));

  for (let i = 0; i < 2600 && trees.length < 1150; i++) {
    const x = 90 + rng() * (WORLD.w - 180);
    const y = 90 + rng() * (WORLD.h - 180);
    const biome = biomeAt(x, y);
    const density = { pine: 0.92, grove: 0.85, meadow: 0.34, meadow2: 0.42,
      snow: 0.3, wheat: 0.06, farm: 0.1, rock: 0.08, sand: 0.05 }[biome] ?? 0.2;
    if (rng() > density || !clearOf(x, y, 95)) continue;
    trees.push({ x, y, r: 26 + rng() * 30, pine: biome === 'pine' || biome === 'snow',
      hue: rng(), sway: rng() * Math.PI * 2 });
  }
  for (let i = 0; i < 700 && rocks.length < 260; i++) {
    const x = 80 + rng() * (WORLD.w - 160);
    const y = 80 + rng() * (WORLD.h - 160);
    if (!clearOf(x, y, 80)) continue;
    rocks.push({ x, y, r: 14 + rng() * 30, rot: rng() * Math.PI });
  }
  // Village and market houses ring their squares.
  const ring = (cx, cy, count, radius, palette) => {
    for (let i = 0; i < count; i++) {
      // Houses ring the square but never sit on a road through it.
      let x = cx, y = cy, tries = 0;
      do {
        const a = (i / count) * Math.PI * 2 + rng() * 0.55;
        x = cx + Math.cos(a) * radius * (0.85 + rng() * 0.45);
        y = cy + Math.sin(a) * radius * (0.8 + rng() * 0.4);
        tries += 1;
      } while ((roadDist(x, y) < 165 || isWater(x, y)) && tries < 24);
      if (roadDist(x, y) < 120) continue;
      houses.push({ x, y, w: 92 + rng() * 46, h: 74 + rng() * 34,
        roof: palette[i % palette.length], rot: (rng() - 0.5) * 0.24 });
    }
  };
  ring(2600, 2300, 11, 265, ['#c8553d', '#e07a5f', '#9d4edd', '#2e6f8e']);
  ring(3350, 2650, 8, 215, ['#e9c46a', '#f4a261', '#2a9d8f', '#e76f51']);
  ring(900, 3350, 3, 230, ['#bc6c25', '#606c38', '#c8553d']);
  // Lantern posts line every road so night routes stay readable.
  for (const road of ROADS) {
    for (let i = 0; i < road.length - 1; i++) {
      const [ax, ay] = road[i], [bx, by] = road[i + 1];
      const len = dist(ax, ay, bx, by);
      const steps = Math.floor(len / 340);
      for (let s = 1; s <= steps; s++) {
        const t = s / (steps + 1);
        const side = (s % 2 ? 1 : -1) * 62;
        const nx = -(by - ay) / len, ny = (bx - ax) / len;
        posts.push({ x: ax + (bx - ax) * t + nx * side,
                     y: ay + (by - ay) * t + ny * side });
      }
    }
  }
  for (let i = 0; i < 900; i++) {
    const x = 60 + rng() * (WORLD.w - 120);
    const y = 60 + rng() * (WORLD.h - 120);
    if (isWater(x, y) || roadDist(x, y) < 55) continue;
    flowers.push({ x, y, hue: rng() });
  }
  // Star shards: hand-placed near beauty spots plus scattered ones, so
  // the collect quest rewards exploring rather than grinding one field.
  const shardSpots = [
    [2300, 760], [1050, 1300], [1750, 1620], [620, 760], [4050, 1150],
    [1500, 2880], [4550, 520], [3350, 2430], [4300, 1900], [900, 3120],
    [4900, 3180], [2600, 2050], [2900, 820], [800, 1000], [3900, 2950],
    [2100, 2700], [3500, 900], [1200, 420],
  ];
  const shards = shardSpots.slice(0, TUNING.shardCount)
    .map(([x, y], i) => ({ id: i, x, y, taken: false, bob: rng() * 6.28 }));

  // Solid circles the player and cart cannot pass through.
  const solids = [
    ...trees.map((t) => ({ x: t.x, y: t.y, r: t.r * 0.42 })),
    ...rocks.map((t) => ({ x: t.x, y: t.y, r: t.r * 0.8 })),
    ...houses.map((h) => ({ x: h.x, y: h.y, r: Math.max(h.w, h.h) * 0.52 })),
    ...posts.map((p) => ({ x: p.x, y: p.y, r: 9 })),
  ];
  return { trees, rocks, houses, posts, flowers, shards, solids };
}

// Push a circle out of every solid and inside the world border.
export function collide(world, body, radius) {
  body.x = Math.max(radius + 24, Math.min(WORLD.w - radius - 24, body.x));
  body.y = Math.max(radius + 24, Math.min(WORLD.h - radius - 24, body.y));
  for (const s of world.solids) {
    const dx = body.x - s.x, dy = body.y - s.y;
    const rr = radius + s.r;
    if (Math.abs(dx) > rr || Math.abs(dy) > rr) continue;
    const d = Math.hypot(dx, dy);
    if (d > 0.001 && d < rr) {
      body.x = s.x + (dx / d) * rr;
      body.y = s.y + (dy / d) * rr;
    }
  }
}
