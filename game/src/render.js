// Ember Vale painter: terrain, river, roads, landmarks, villagers,
// the player and cart, HUD, minimap, full map, title and festival.
// Everything is drawn with Canvas2D primitives — no image assets.

import { LANDMARKS, RIVER, ROADS, STRINGS, TRAILS, VIEW, WORLD,
         landmarkById } from './config.js';
import { currentQuest, interactTarget, nearCart, objectivePoint,
         daylight, phaseName } from './sim.js';
import { biomeAt, dist, noise2 } from './world.js';

const BIOME_COLORS = {
  meadow: '#7fb069', meadow2: '#6a994e', grove: '#588157', pine: '#386641',
  wheat: '#e9c46a', farm: '#a7c957', snow: '#edf2f4', rock: '#b3a284',
  sand: '#e6ccb2', water: '#4cc9f0',
};

const FONT = '"Noto Sans","PingFang SC","Microsoft YaHei",sans-serif';
const font = (size, weight = 600) => `${weight} ${size}px ${FONT}`;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function panel(ctx, x, y, w, h, alpha = 0.78) {
  ctx.fillStyle = `rgba(20,26,38,${alpha})`;
  rr(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,165,0.35)';
  ctx.lineWidth = 1.5; ctx.stroke();
}

function text(ctx, s, x, y, size, color = '#fff8ec', align = 'left', weight = 600) {
  ctx.font = font(size, weight);
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(10,14,22,0.55)';
  ctx.fillText(s, x + 1.5, y + 1.5);
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

// ---- terrain -----------------------------------------------------------

function drawTerrain(ctx, cam) {
  const tile = 65;
  const x0 = Math.max(0, Math.floor((cam.x - VIEW.w / 2) / tile) * tile);
  const y0 = Math.max(0, Math.floor((cam.y - VIEW.h / 2) / tile) * tile);
  const x1 = Math.min(WORLD.w, cam.x + VIEW.w / 2 + tile);
  const y1 = Math.min(WORLD.h, cam.y + VIEW.h / 2 + tile);
  for (let y = y0; y < y1; y += tile) {
    for (let x = x0; x < x1; x += tile) {
      const biome = biomeAt(x + tile / 2, y + tile / 2);
      ctx.fillStyle = BIOME_COLORS[biome];
      ctx.fillRect(x - cam.x + VIEW.w / 2, y - cam.y + VIEW.h / 2, tile + 1, tile + 1);
      // soft patchiness so fields do not read as a checkerboard
      const n = noise2(x, y, 260);
      if (n > 0.55) {
        ctx.fillStyle = `rgba(255,255,240,${(n - 0.55) * 0.16})`;
        ctx.fillRect(x - cam.x + VIEW.w / 2, y - cam.y + VIEW.h / 2, tile + 1, tile + 1);
      } else if (n < 0.4) {
        ctx.fillStyle = `rgba(20,50,30,${(0.4 - n) * 0.2})`;
        ctx.fillRect(x - cam.x + VIEW.w / 2, y - cam.y + VIEW.h / 2, tile + 1, tile + 1);
      }
    }
  }
}

function strokeLine(ctx, cam, line, width, color, dash = null) {
  ctx.beginPath();
  line.forEach(([x, y], i) => {
    const sx = x - cam.x + VIEW.w / 2, sy = y - cam.y + VIEW.h / 2;
    if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
  });
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.setLineDash(dash ?? []);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawWaterAndRoads(ctx, cam, time) {
  // river: deep bed, bright surface, moving sparkle dashes
  strokeLine(ctx, cam, RIVER, 118, '#2a9d8f');
  strokeLine(ctx, cam, RIVER, 96, '#4cc9f0');
  strokeLine(ctx, cam, RIVER, 60, '#90e0ef');
  ctx.save();
  ctx.globalAlpha = 0.5;
  strokeLine(ctx, cam, RIVER, 5, '#ffffff', [26, 70]);
  ctx.restore();
  // Mirror Lake + falls pool
  for (const [x, y, r] of [[1750, 1900, 238], [1050, 1450, 98]]) {
    const sx = x - cam.x + VIEW.w / 2, sy = y - cam.y + VIEW.h / 2;
    ctx.fillStyle = '#2a9d8f';
    ctx.beginPath(); ctx.arc(sx, sy, r + 12, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#4cc9f0';
    ctx.beginPath(); ctx.arc(sx, sy, r, 0, 6.29); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (let i = 0; i < 5; i++) {
      const a = time * 0.25 + i * 1.7;
      ctx.beginPath();
      ctx.ellipse(sx + Math.cos(a) * r * 0.45, sy + Math.sin(a * 1.3) * r * 0.3,
        r * 0.22, 7, 0.2, 0, 6.29);
      ctx.fill();
    }
  }
  // trails under roads
  for (const t of TRAILS) strokeLine(ctx, cam, t, 30, '#cdb892');
  for (const t of TRAILS) strokeLine(ctx, cam, t, 5, '#a98f66', [16, 22]);
  // roads: dark edge, warm dirt, pale centre dashes
  for (const r of ROADS) strokeLine(ctx, cam, r, 104, '#8a6d4b');
  for (const r of ROADS) strokeLine(ctx, cam, r, 88, '#d9b382');
  for (const r of ROADS) strokeLine(ctx, cam, r, 6, 'rgba(255,244,214,0.75)', [34, 40]);
  // bridges where roads cross the lake and river
  drawBridge(ctx, cam, 1750, 1900, Math.atan2(2150 - 1900, 2200 - 1750));
  drawBridge(ctx, cam, 3000, 2550, Math.atan2(2450 - 2300, 3000 - 2600));
}

function drawBridge(ctx, cam, x, y, angle) {
  const sx = x - cam.x + VIEW.w / 2, sy = y - cam.y + VIEW.h / 2;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(angle);
  ctx.fillStyle = '#7f5539';
  rr(ctx, -195, -52, 390, 104, 10); ctx.fill();
  ctx.fillStyle = '#9c6644';
  for (let i = -4; i <= 4; i++) ctx.fillRect(i * 42 - 18, -48, 36, 96);
  ctx.fillStyle = '#5e3f2a';
  ctx.fillRect(-195, -58, 390, 10);
  ctx.fillRect(-195, 48, 390, 10);
  // festival lanterns on the rails
  for (let i = -4; i <= 4; i++) {
    ctx.fillStyle = i % 2 ? '#ffd60a' : '#ff8fa3';
    ctx.beginPath(); ctx.arc(i * 48, -58, 8, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(i * 48, 58, 8, 0, 6.29); ctx.fill();
  }
  ctx.restore();
}

// ---- scenery -----------------------------------------------------------

function drawTree(ctx, sx, sy, t, time) {
  const sway = Math.sin(time * 1.1 + t.sway) * 2.2;
  ctx.fillStyle = 'rgba(20,40,25,0.28)';
  ctx.beginPath(); ctx.ellipse(sx + 8, sy + t.r * 0.72, t.r * 0.85, t.r * 0.34, 0, 0, 6.29); ctx.fill();
  if (t.pine) {
    ctx.fillStyle = '#5e3f2a';
    ctx.fillRect(sx - 4, sy + t.r * 0.3, 8, t.r * 0.55);
    for (let i = 0; i < 3; i++) {
      const w = t.r * (1.05 - i * 0.26), top = sy - t.r * (0.4 + i * 0.62);
      ctx.fillStyle = ['#2d6a4f', '#40916c', '#52b788'][i];
      ctx.beginPath();
      ctx.moveTo(sx + sway * (i + 1) * 0.4, top - t.r * 0.72);
      ctx.lineTo(sx - w, top + t.r * 0.34);
      ctx.lineTo(sx + w, top + t.r * 0.34);
      ctx.closePath(); ctx.fill();
    }
    return;
  }
  ctx.fillStyle = '#6f4a2f';
  ctx.fillRect(sx - 5, sy, 10, t.r * 0.8);
  const greens = ['#40916c', '#52b788', '#74c69d', '#95d5b2'];
  for (let i = 0; i < 4; i++) {
    const a = i * 1.72 + t.hue * 3;
    ctx.fillStyle = greens[(i + Math.floor(t.hue * 4)) % 4];
    ctx.beginPath();
    ctx.arc(sx + Math.cos(a) * t.r * 0.42 + sway, sy - t.r * 0.35 + Math.sin(a) * t.r * 0.3,
      t.r * 0.62, 0, 6.29);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,240,200,0.5)';
  ctx.beginPath(); ctx.arc(sx - t.r * 0.25 + sway, sy - t.r * 0.62, t.r * 0.2, 0, 6.29); ctx.fill();
}

function drawHouse(ctx, sx, sy, h) {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(h.rot);
  ctx.fillStyle = 'rgba(30,30,40,0.25)';
  rr(ctx, -h.w / 2 + 7, -h.h / 2 + 10, h.w, h.h, 8); ctx.fill();
  ctx.fillStyle = '#f4e9d8';
  rr(ctx, -h.w / 2, -h.h / 2, h.w, h.h, 8); ctx.fill();
  ctx.fillStyle = h.roof;
  ctx.beginPath();
  ctx.moveTo(-h.w / 2 - 8, -h.h * 0.08);
  ctx.lineTo(0, -h.h / 2 - 22);
  ctx.lineTo(h.w / 2 + 8, -h.h * 0.08);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  ctx.moveTo(0, -h.h / 2 - 22);
  ctx.lineTo(h.w / 2 + 8, -h.h * 0.08);
  ctx.lineTo(0, -h.h * 0.08);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6f4a2f';
  rr(ctx, -11, h.h * 0.12, 22, h.h * 0.38, 5); ctx.fill();
  ctx.fillStyle = '#ffd60a';
  ctx.fillRect(-h.w * 0.34, h.h * 0.08, 15, 15);
  ctx.fillRect(h.w * 0.2, h.h * 0.08, 15, 15);
  ctx.restore();
}

function drawRock(ctx, sx, sy, r) {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(r.rot);
  ctx.fillStyle = 'rgba(30,30,40,0.22)';
  ctx.beginPath(); ctx.ellipse(5, r.r * 0.5, r.r, r.r * 0.4, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#8d99ae';
  ctx.beginPath();
  ctx.moveTo(-r.r, r.r * 0.55);
  ctx.lineTo(-r.r * 0.45, -r.r * 0.75);
  ctx.lineTo(r.r * 0.4, -r.r * 0.95);
  ctx.lineTo(r.r, r.r * 0.35);
  ctx.lineTo(r.r * 0.5, r.r * 0.62);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.moveTo(-r.r * 0.45, -r.r * 0.75);
  ctx.lineTo(r.r * 0.4, -r.r * 0.95);
  ctx.lineTo(r.r * 0.15, -r.r * 0.1);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function beaconFlame(ctx, sx, sy, time, lit, scale = 1) {
  // stone bowl
  ctx.fillStyle = '#5a4a3a';
  ctx.beginPath();
  ctx.moveTo(sx - 26 * scale, sy);
  ctx.lineTo(sx + 26 * scale, sy);
  ctx.lineTo(sx + 15 * scale, sy + 22 * scale);
  ctx.lineTo(sx - 15 * scale, sy + 22 * scale);
  ctx.closePath(); ctx.fill();
  if (!lit) {
    ctx.fillStyle = '#3d3428';
    ctx.beginPath(); ctx.ellipse(sx, sy - 2, 20 * scale, 7 * scale, 0, 0, 6.29); ctx.fill();
    return;
  }
  const flick = 1 + Math.sin(time * 11 + sx) * 0.13;
  const glow = ctx.createRadialGradient(sx, sy - 26 * scale, 4, sx, sy - 26 * scale, 120 * scale);
  glow.addColorStop(0, 'rgba(255,183,3,0.5)');
  glow.addColorStop(1, 'rgba(255,183,3,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(sx, sy - 26 * scale, 120 * scale, 0, 6.29); ctx.fill();
  for (const [w, h, c] of [[30, 58, '#fb8500'], [20, 44, '#ffb703'], [11, 30, '#fff3b0']]) {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(sx - w * scale / 2, sy - 2);
    ctx.quadraticCurveTo(sx - w * scale / 2, sy - h * scale * flick, sx, sy - h * scale * flick - 8);
    ctx.quadraticCurveTo(sx + w * scale / 2, sy - h * scale * flick, sx + w * scale / 2, sy - 2);
    ctx.closePath(); ctx.fill();
  }
}

function drawLandmark(ctx, g, lm, cam, time, lang) {
  const sx = lm.x - cam.x + VIEW.w / 2, sy = lm.y - cam.y + VIEW.h / 2;
  if (sx < -420 || sy < -420 || sx > VIEW.w + 420 || sy > VIEW.h + 420) return;
  const lit = !!g.beacons[lm.id];
  ctx.save();
  ctx.translate(sx, sy);
  switch (lm.kind) {
    case 'lighthouse': {
      ctx.fillStyle = 'rgba(30,30,40,0.25)';
      ctx.beginPath(); ctx.ellipse(14, 66, 62, 18, 0, 0, 6.29); ctx.fill();
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = i % 2 ? '#e63946' : '#f1faee';
        const w = 58 - i * 6;
        ctx.fillRect(-w / 2, 58 - (i + 1) * 34, w, 34);
      }
      ctx.fillStyle = '#264653';
      rr(ctx, -26, -128, 52, 18, 6); ctx.fill();
      ctx.fillStyle = lit ? '#ffe66d' : '#8d99ae';
      ctx.beginPath(); ctx.arc(0, -96, 17, 0, 6.29); ctx.fill();
      if (lit) {
        const a = time * 0.55;
        ctx.fillStyle = 'rgba(255,230,109,0.22)';
        ctx.beginPath();
        ctx.moveTo(0, -96);
        ctx.lineTo(Math.cos(a - 0.16) * 430, -96 + Math.sin(a - 0.16) * 430);
        ctx.lineTo(Math.cos(a + 0.16) * 430, -96 + Math.sin(a + 0.16) * 430);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#6f4a2f';
      rr(ctx, -12, 26, 24, 34, 6); ctx.fill();
      break;
    }
    case 'windmill': {
      ctx.fillStyle = '#e9d8a6';
      ctx.beginPath();
      ctx.moveTo(-44, 66); ctx.lineTo(-28, -86); ctx.lineTo(28, -86); ctx.lineTo(44, 66);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#9b2226';
      ctx.beginPath();
      ctx.moveTo(-36, -84); ctx.lineTo(0, -124); ctx.lineTo(36, -84);
      ctx.closePath(); ctx.fill();
      ctx.save();
      ctx.translate(0, -78);
      ctx.rotate(time * 0.45);
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.fillStyle = '#f4e9d8';
        rr(ctx, 8, -13, 104, 26, 6); ctx.fill();
        ctx.strokeStyle = '#8a6d4b'; ctx.lineWidth = 3; ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = '#6f4a2f';
      rr(ctx, -13, 28, 26, 38, 6); ctx.fill();
      break;
    }
    case 'observatory': {
      ctx.fillStyle = '#d9d9d9';
      rr(ctx, -62, -18, 124, 84, 10); ctx.fill();
      ctx.fillStyle = '#b08968';
      ctx.beginPath(); ctx.arc(0, -18, 62, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#7f5539';
      rr(ctx, -10, -92, 20, 52, 8); ctx.fill();
      ctx.save();
      ctx.translate(24, -66); ctx.rotate(-0.7);
      ctx.fillStyle = '#264653';
      rr(ctx, 0, -11, 92, 22, 9); ctx.fill();
      ctx.fillStyle = '#ffd60a';
      ctx.beginPath(); ctx.arc(92, 0, 11, 0, 6.29); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#6f4a2f';
      rr(ctx, -13, 26, 26, 40, 6); ctx.fill();
      break;
    }
    case 'shrine': {
      ctx.fillStyle = '#c1121f';
      ctx.fillRect(-64, -66, 14, 128);
      ctx.fillRect(50, -66, 14, 128);
      rr(ctx, -86, -92, 172, 20, 8); ctx.fill();
      rr(ctx, -70, -52, 140, 14, 6); ctx.fill();
      for (let i = 0; i < 7; i++) {
        const x = -54 + i * 18, sway = Math.sin(time * 2 + i) * 3;
        ctx.strokeStyle = 'rgba(90,60,40,0.7)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(x, -38); ctx.lineTo(x + sway, -14); ctx.stroke();
        ctx.fillStyle = ['#fff3b0', '#ffc8dd', '#bde0fe'][i % 3];
        rr(ctx, x + sway - 6, -14, 12, 22, 3); ctx.fill();
      }
      break;
    }
    case 'falls': {
      ctx.fillStyle = '#6c757d';
      ctx.beginPath();
      ctx.moveTo(-130, 40); ctx.lineTo(-90, -150); ctx.lineTo(90, -150); ctx.lineTo(130, 40);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#adb5bd';
      ctx.beginPath();
      ctx.moveTo(-90, -150); ctx.lineTo(0, -110); ctx.lineTo(-30, 40); ctx.lineTo(-130, 40);
      ctx.closePath(); ctx.fill();
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = i % 2 ? 'rgba(144,224,239,0.9)' : 'rgba(255,255,255,0.92)';
        const off = ((time * 130 + i * 47) % 190);
        rr(ctx, -34 + i * 19, -148 + off * 0.2, 13, 150, 6); ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      for (let i = 0; i < 6; i++) {
        const a = time * 1.6 + i * 1.05;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 52, 34 + Math.sin(a * 1.4) * 9, 17 - i, 0, 6.29);
        ctx.fill();
      }
      break;
    }
    case 'peak': {
      ctx.fillStyle = '#7f6a58';
      ctx.beginPath();
      ctx.moveTo(-190, 90); ctx.lineTo(0, -190); ctx.lineTo(190, 90);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#9c8b7a';
      ctx.beginPath();
      ctx.moveTo(0, -190); ctx.lineTo(190, 90); ctx.lineTo(30, 90);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f8f9fa';
      ctx.beginPath();
      ctx.moveTo(-52, -118); ctx.lineTo(0, -190); ctx.lineTo(52, -118);
      ctx.lineTo(18, -132); ctx.lineTo(0, -112); ctx.lineTo(-20, -134);
      ctx.closePath(); ctx.fill();
      break;
    }
    case 'quarry': {
      ctx.strokeStyle = '#5e3f2a'; ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(-70, 60); ctx.lineTo(-70, -120); ctx.lineTo(96, -120);
      ctx.stroke();
      ctx.lineWidth = 3; ctx.strokeStyle = '#333';
      const swing = Math.sin(time * 0.7) * 26;
      ctx.beginPath(); ctx.moveTo(70, -120); ctx.lineTo(70 + swing, -28); ctx.stroke();
      ctx.fillStyle = '#ffb703';
      rr(ctx, 70 + swing - 20, -28, 40, 30, 5); ctx.fill();
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = ['#e9c46a', '#f4a261', '#e76f51'][i % 3];
        rr(ctx, -110 + i * 42, 34 - (i % 2) * 16, 38, 30, 5); ctx.fill();
      }
      break;
    }
    case 'grove': {
      for (let i = 0; i < 9; i++) {
        const a = i / 9 * Math.PI * 2;
        const x = Math.cos(a) * 120, y = Math.sin(a) * 78;
        ctx.strokeStyle = 'rgba(90,60,40,0.55)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, -86); ctx.lineTo(x, y - 40); ctx.stroke();
        ctx.fillStyle = ['#ffd60a', '#ff8fa3', '#90e0ef', '#ffb703'][i % 4];
        const bob = Math.sin(time * 2.2 + i * 1.3) * 3;
        ctx.beginPath(); ctx.ellipse(x, y - 30 + bob, 13, 16, 0, 0, 6.29); ctx.fill();
      }
      break;
    }
    case 'farm': {
      for (let row = 0; row < 4; row++) {
        for (let i = 0; i < 6; i++) {
          const x = -130 + i * 52, y = -50 + row * 44;
          ctx.fillStyle = '#606c38';
          ctx.beginPath(); ctx.ellipse(x, y + 8, 24, 9, 0, 0, 6.29); ctx.fill();
          ctx.fillStyle = '#fb8500';
          ctx.beginPath(); ctx.arc(x, y, 16, 0, 6.29); ctx.fill();
          ctx.strokeStyle = 'rgba(160,80,10,0.6)'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.ellipse(x, y, 8, 16, 0, 0, 6.29); ctx.stroke();
        }
      }
      ctx.strokeStyle = '#6f4a2f'; ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(120, 40); ctx.lineTo(120, -52);
      ctx.moveTo(84, -28); ctx.lineTo(156, -28);
      ctx.stroke();
      ctx.fillStyle = '#e9c46a';
      ctx.beginPath(); ctx.arc(120, -66, 17, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#bc6c25';
      rr(ctx, 96, -46, 48, 40, 6); ctx.fill();
      break;
    }
    case 'village':
    case 'market': {
      // central lantern tree / market stalls around a square
      ctx.fillStyle = 'rgba(217,179,130,0.85)';
      ctx.beginPath(); ctx.ellipse(0, 26, 150, 74, 0, 0, 6.29); ctx.fill();
      if (lm.kind === 'market') {
        for (let i = 0; i < 5; i++) {
          const a = -2.4 + i * 1.15;
          const x = Math.cos(a) * 118, y = 20 + Math.sin(a) * 58;
          ctx.fillStyle = '#8a6d4b';
          rr(ctx, x - 30, y - 6, 60, 30, 5); ctx.fill();
          ctx.fillStyle = ['#e63946', '#2a9d8f', '#e9c46a', '#9d4edd', '#f4a261'][i];
          ctx.beginPath();
          ctx.moveTo(x - 38, y - 8); ctx.lineTo(x, y - 40); ctx.lineTo(x + 38, y - 8);
          ctx.closePath(); ctx.fill();
        }
      }
      ctx.fillStyle = '#6f4a2f';
      ctx.fillRect(-6, -34, 12, 66);
      ctx.fillStyle = '#40916c';
      ctx.beginPath(); ctx.arc(0, -66, 54, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#52b788';
      ctx.beginPath(); ctx.arc(-30, -44, 36, 0, 6.29); ctx.fill();
      ctx.beginPath(); ctx.arc(32, -46, 34, 0, 6.29); ctx.fill();
      for (let i = 0; i < 8; i++) {
        const a = i * 0.85 + Math.sin(time * 1.8 + i) * 0.05;
        ctx.fillStyle = ['#ffd60a', '#ff8fa3', '#ffb703'][i % 3];
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * 46, -58 + Math.sin(a) * 30, 9, 12, 0, 0, 6.29);
        ctx.fill();
      }
      break;
    }
    case 'lake': break; // water + bridge already tell the story
    default: break;
  }
  ctx.restore();
  // beacon bowl at beacon landmarks, beside the doorstep
  if (['lighthouse', 'windmill', 'observatory', 'peak'].includes(lm.id)) {
    const by = lm.id === 'peak' ? sy - 96 : sy + 78;
    beaconFlame(ctx, sx + (lm.id === 'peak' ? 0 : 74), by, time, lit,
      lm.id === 'peak' ? 1.5 : 1);
  }
  // name plate when close enough to read
  const d = dist(g.player.x, g.player.y, lm.x, lm.y);
  if (d < 560) {
    const name = lang === 'zh' ? lm.zh : lm.en;
    ctx.font = font(19, 800);
    const w = ctx.measureText(name).width + 30;
    panel(ctx, sx - w / 2, sy - 168, w, 34, 0.62);
    text(ctx, name, sx, sy - 151, 19, '#ffe8c2', 'center', 800);
  }
}

// ---- people and cart ---------------------------------------------------

function drawPerson(ctx, sx, sy, opts) {
  const { color, hat, angle, walkPhase, moving, swimming, scale = 1 } = opts;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(20,30,30,0.3)';
  ctx.beginPath(); ctx.ellipse(3, 20, 17, 7, 0, 0, 6.29); ctx.fill();
  const bob = moving ? Math.abs(Math.sin(walkPhase)) * 3.4 : 0;
  const legSwing = moving ? Math.sin(walkPhase) * 9 : 0;
  if (!swimming) {
    ctx.strokeStyle = '#33415c'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 8 - bob); ctx.lineTo(legSwing * Math.cos(angle), 21);
    ctx.moveTo(0, 8 - bob); ctx.lineTo(-legSwing * Math.cos(angle), 21);
    ctx.stroke();
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, 12, 24 + Math.sin(walkPhase) * 3, 9, 0, 0, 6.29); ctx.stroke();
  }
  // body: a bright tunic so people read at map scale
  ctx.fillStyle = color;
  rr(ctx, -13, -14 - bob, 26, 27, 10); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  rr(ctx, -13, -14 - bob, 10, 27, 8); ctx.fill();
  // arms swing opposite the legs
  ctx.strokeStyle = color; ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.moveTo(-12, -8 - bob); ctx.lineTo(-17, 6 - bob - legSwing * 0.5);
  ctx.moveTo(12, -8 - bob); ctx.lineTo(17, 6 - bob + legSwing * 0.5);
  ctx.stroke();
  // head + hat
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath(); ctx.arc(0, -24 - bob, 11.5, 0, 6.29); ctx.fill();
  ctx.fillStyle = hat;
  ctx.beginPath(); ctx.ellipse(0, -30 - bob, 16, 6.5, 0, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(0, -31 - bob, 10, Math.PI, 0); ctx.fill();
  // facing tick
  ctx.fillStyle = 'rgba(40,30,20,0.85)';
  ctx.beginPath();
  ctx.arc(Math.cos(angle) * 8, -23 - bob + Math.sin(angle) * 5, 2.4, 0, 6.29);
  ctx.fill();
  ctx.restore();
}

function drawCart(ctx, g, cam, time) {
  const c = g.cart;
  const sx = c.x - cam.x + VIEW.w / 2, sy = c.y - cam.y + VIEW.h / 2;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.fillStyle = 'rgba(20,30,30,0.32)';
  ctx.beginPath(); ctx.ellipse(6, 16, 46, 17, c.angle, 0, 6.29); ctx.fill();
  ctx.rotate(c.angle);
  // wheels
  ctx.fillStyle = '#33302e';
  for (const [wx, wy] of [[24, -24], [24, 24], [-24, -24], [-24, 24]]) {
    ctx.beginPath(); ctx.arc(wx, wy, 11, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#cbb892';
    ctx.beginPath(); ctx.arc(wx, wy, 4.5, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#33302e';
  }
  // wooden bed + canopy
  ctx.fillStyle = '#9c6644';
  rr(ctx, -40, -25, 80, 50, 12); ctx.fill();
  ctx.fillStyle = '#bc6c25';
  rr(ctx, -34, -19, 68, 38, 10); ctx.fill();
  ctx.fillStyle = '#e4572e';
  ctx.beginPath();
  ctx.moveTo(-38, -24); ctx.quadraticCurveTo(0, -46, 38, -24);
  ctx.lineTo(38, -12); ctx.quadraticCurveTo(0, -30, -38, -12);
  ctx.closePath(); ctx.fill();
  // driver seat + lanterns front and back
  ctx.fillStyle = '#264653';
  rr(ctx, 16, -14, 18, 28, 6); ctx.fill();
  for (const [lx, ly, col] of [[44, -18, '#ffd60a'], [44, 18, '#ffd60a'], [-44, 0, '#ff8fa3']]) {
    const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 44);
    glow.addColorStop(0, 'rgba(255,214,10,0.55)');
    glow.addColorStop(1, 'rgba(255,214,10,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(lx, ly, 44, 0, 6.29); ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.ellipse(lx, ly, 7, 9.5, 0, 0, 6.29); ctx.fill();
  }
  ctx.restore();
  if (g.riding) {
    drawPerson(ctx, sx, sy - 16, { color: '#e4572e', hat: '#f2c14e',
      angle: c.angle, walkPhase: 0, moving: false, swimming: false, scale: 0.92 });
  }
  void time;
}

// ---- HUD ---------------------------------------------------------------

function drawMinimap(ctx, g, lang) {
  const s = STRINGS[lang];
  const w = 232, h = Math.round(w * WORLD.h / WORLD.w);
  const x = VIEW.w - w - 18, y = 18;
  panel(ctx, x - 8, y - 8, w + 16, h + 16, 0.72);
  ctx.save();
  rr(ctx, x, y, w, h, 9); ctx.clip();
  ctx.fillStyle = '#588157';
  ctx.fillRect(x, y, w, h);
  const px = (wx) => x + (wx / WORLD.w) * w;
  const py = (wy) => y + (wy / WORLD.h) * h;
  ctx.strokeStyle = '#4cc9f0'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath();
  RIVER.forEach(([rx, ry], i) => i ? ctx.lineTo(px(rx), py(ry)) : ctx.moveTo(px(rx), py(ry)));
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,240,210,0.85)'; ctx.lineWidth = 2;
  for (const road of ROADS) {
    ctx.beginPath();
    road.forEach(([rx, ry], i) => i ? ctx.lineTo(px(rx), py(ry)) : ctx.moveTo(px(rx), py(ry)));
    ctx.stroke();
  }
  for (const lm of LANDMARKS) {
    ctx.fillStyle = g.beacons[lm.id] ? '#ffd60a'
      : g.visited[lm.id] ? '#ffffff' : 'rgba(255,255,255,0.4)';
    ctx.beginPath(); ctx.arc(px(lm.x), py(lm.y), 3.4, 0, 6.29); ctx.fill();
  }
  const obj = objectivePoint(g);
  if (obj) {
    const pulse = 5 + Math.sin(g.time * 5) * 2;
    ctx.strokeStyle = '#ffd60a'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(px(obj.x), py(obj.y), pulse, 0, 6.29); ctx.stroke();
  }
  ctx.fillStyle = '#ff8fa3';
  ctx.beginPath(); ctx.arc(px(g.cart.x), py(g.cart.y), 3.6, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#e4572e';
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(px(g.player.x), py(g.player.y), 5, 0, 6.29);
  ctx.fill(); ctx.stroke();
  ctx.restore();
  text(ctx, `${s.youAreHere} ●  ${s.cartHere} ●  ${s.objective} ◎`,
    x + w / 2, y + h + 24, 13, '#ffe8c2', 'center');
}

function drawHud(ctx, g, ui, time) {
  const lang = ui.lang, s = STRINGS[lang];
  const q = currentQuest(g);
  // quest card, top-left
  panel(ctx, 18, 18, 452, q ? 132 : 92);
  text(ctx, `★ ${s.quest}`, 38, 44, 16, '#ffd60a', 'left', 800);
  if (q) {
    const label = lang === 'zh' ? q.zh : q.en;
    const progress = q.action === 'collect' ? `  (${Math.min(g.shardsGot, q.need)}/${q.need})` : '';
    wrapText(ctx, label + progress, 38, 76, 414, 21, '#fff8ec', 2);
    const obj = objectivePoint(g);
    if (obj) {
      const d = Math.round(dist(g.player.x, g.player.y, obj.x, obj.y) / 10);
      text(ctx, `➤ ${d} m`, 38, 130, 16, '#90e0ef');
    }
  } else {
    text(ctx, s.festivalSub, 38, 78, 19, '#fff8ec');
  }
  // counters + clock, under the quest card
  const lit = Object.keys(g.beacons).length;
  const found = Object.keys(g.visited).length;
  panel(ctx, 18, q ? 160 : 122, 452, 46, 0.66);
  text(ctx, `◆ ${s.shards} ${g.shardsGot}/18    🔥 ${s.beacons} ${lit}/4    ⌂ ${s.visited} ${found}/12`,
    38, (q ? 160 : 122) + 23, 16.5, '#ffe8c2');
  // day phase dial, top-centre
  const phase = phaseName(g.dayT);
  panel(ctx, VIEW.w / 2 - 86, 18, 172, 44, 0.66);
  const sunA = g.dayT * Math.PI * 2 - Math.PI / 2;
  ctx.fillStyle = phase === 'night' ? '#e0e7ff' : '#ffd60a';
  ctx.beginPath();
  ctx.arc(VIEW.w / 2 - 52 + Math.cos(sunA) * 16, 40 + Math.sin(sunA) * 9, 9, 0, 6.29);
  ctx.fill();
  text(ctx, s[phase], VIEW.w / 2 + 6, 41, 18, '#fff8ec', 'left', 800);
  // objective arrow at screen edge / above player
  const obj = objectivePoint(g);
  if (obj && ui.screen === 'play') {
    const dx = obj.x - g.player.x, dy = obj.y - g.player.y;
    const d = Math.hypot(dx, dy);
    if (d > 130) {
      const a = Math.atan2(dy, dx);
      const ax = VIEW.w / 2 + Math.cos(a) * 118;
      const ay = VIEW.h / 2 + Math.sin(a) * 118 + Math.sin(time * 4) * 4;
      ctx.save();
      ctx.translate(ax, ay); ctx.rotate(a);
      ctx.fillStyle = '#ffd60a';
      ctx.strokeStyle = 'rgba(90,50,0,0.8)'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(20, 0); ctx.lineTo(-12, -13); ctx.lineTo(-5, 0); ctx.lineTo(-12, 13);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  }
  // context hint, bottom-centre
  let hint = null;
  const target = interactTarget(g);
  if (target?.kind === 'talk') hint = s.talkHint;
  else if (target?.kind === 'light') hint = s.lightHint;
  else if (target?.kind === 'deliver') hint = s.deliverHint;
  else if (target?.kind === 'wish') hint = s.wishHint;
  else if (g.riding) hint = s.leaveHint;
  else if (nearCart(g)) hint = s.rideHint;
  if (hint) {
    ctx.font = font(19, 800);
    const w = ctx.measureText(hint).width + 44;
    panel(ctx, VIEW.w / 2 - w / 2, VIEW.h - 74, w, 44, 0.82);
    text(ctx, hint, VIEW.w / 2, VIEW.h - 51, 19, '#ffe8c2', 'center', 800);
  }
  // speed + mode, bottom-left
  const kmh = Math.round((g.riding ? Math.abs(g.cart.speed) : g.player.speed) * 0.14);
  panel(ctx, 18, VIEW.h - 66, 250, 48, 0.66);
  text(ctx, `${g.riding ? '🛺' : '🚶'} ${g.riding ? s.riding : s.onFoot} · ${kmh} ${s.speed}`,
    36, VIEW.h - 41, 16.5, '#fff8ec');
  drawMinimap(ctx, g, lang);
  // dialogue bubble
  if (g.dialogue) {
    const v = g.villagers.find((x) => x.id === g.dialogue.villager);
    if (v) {
      const line = (lang === 'zh' ? v.linesZh : v.linesEn)[g.dialogue.line];
      const name = lang === 'zh' ? v.zh : v.en;
      panel(ctx, VIEW.w / 2 - 330, VIEW.h - 196, 660, 96, 0.88);
      text(ctx, name, VIEW.w / 2 - 302, VIEW.h - 172, 17, '#ffd60a', 'left', 800);
      wrapText(ctx, line, VIEW.w / 2 - 302, VIEW.h - 140, 604, 20, '#fff8ec', 2);
    }
  }
  // banner
  if (g.banner && g.time < g.bannerUntil && ui.screen === 'play') {
    const b = g.banner;
    let msg = s[b.key] ?? b.key;
    if (b.arg) {
      const lm = landmarkById(b.arg);
      if (lm) msg = `${msg} ${lang === 'zh' ? lm.zh : lm.en}`;
    }
    ctx.font = font(30, 900);
    const w = ctx.measureText(msg).width + 64;
    panel(ctx, VIEW.w / 2 - w / 2, 84, w, 58, 0.85);
    text(ctx, msg, VIEW.w / 2, 114, 30, '#ffe66d', 'center', 900);
  }
}

function wrapText(ctx, str, x, y, maxW, size, color, maxLines) {
  ctx.font = font(size, 700);
  const words = str.includes(' ') ? str.split(' ') : [...str];
  const joiner = str.includes(' ') ? ' ' : '';
  const lines = [];
  let line = '';
  for (const w of words) {
    const trial = line ? line + joiner + w : w;
    if (ctx.measureText(trial).width > maxW && line) {
      lines.push(line);
      line = w;
      if (lines.length === maxLines) break;
    } else line = trial;
  }
  if (line && lines.length < maxLines) lines.push(line);
  lines.forEach((l, i) => text(ctx, l, x, y + i * (size + 7), size, color, 'left', 700));
}

// ---- overlays ----------------------------------------------------------

function drawTitle(ctx, g, ui, time) {
  const s = STRINGS[ui.lang];
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  grad.addColorStop(0, 'rgba(16,24,48,0.25)');
  grad.addColorStop(0.62, 'rgba(16,24,48,0.55)');
  grad.addColorStop(1, 'rgba(10,16,34,0.88)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // drifting festival lanterns
  for (let i = 0; i < 26; i++) {
    const x = ((i * 173 + time * (14 + i % 5 * 4)) % (VIEW.w + 80)) - 40;
    const y = 70 + (i * 89) % 420 + Math.sin(time * 1.4 + i) * 12;
    ctx.fillStyle = ['#ffd60a', '#ff8fa3', '#ffb703', '#90e0ef'][i % 4];
    ctx.globalAlpha = 0.85;
    ctx.beginPath(); ctx.ellipse(x, y, 11, 14, 0, 0, 6.29); ctx.fill();
    ctx.globalAlpha = 1;
  }
  text(ctx, s.title, VIEW.w / 2, 196, 96, '#ffe8c2', 'center', 900);
  text(ctx, s.subtitle, VIEW.w / 2, 268, 27, '#ffd60a', 'center', 700);
  panel(ctx, VIEW.w / 2 - 330, 322, 660, 176, 0.8);
  s.howto.forEach((line, i) =>
    text(ctx, line, VIEW.w / 2, 356 + i * 38, 20.5, '#fff8ec', 'center'));
  const pulse = 0.72 + Math.sin(time * 4) * 0.28;
  ctx.globalAlpha = pulse;
  text(ctx, s.pressStart, VIEW.w / 2, 562, 28, '#ffe66d', 'center', 900);
  ctx.globalAlpha = 1;
  text(ctx, s.credits, VIEW.w / 2, 668, 16, 'rgba(255,248,236,0.75)', 'center');
  void g;
}

function drawMap(ctx, g, ui) {
  const s = STRINGS[ui.lang];
  ctx.fillStyle = 'rgba(10,16,30,0.82)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const w = 980, h = Math.round(w * WORLD.h / WORLD.w);
  const x = (VIEW.w - w) / 2, y = 84;
  text(ctx, s.mapTitle, VIEW.w / 2, 44, 28, '#ffe8c2', 'center', 900);
  ctx.save();
  rr(ctx, x, y, w, h, 16); ctx.clip();
  // biome wash
  const tile = 46;
  for (let ty = 0; ty < h; ty += tile) {
    for (let tx = 0; tx < w; tx += tile) {
      const wx = (tx / w) * WORLD.w, wy = (ty / h) * WORLD.h;
      ctx.fillStyle = BIOME_COLORS[biomeAt(wx, wy)];
      ctx.fillRect(x + tx, y + ty, tile + 1, tile + 1);
    }
  }
  const px = (wx) => x + (wx / WORLD.w) * w;
  const py = (wy) => y + (wy / WORLD.h) * h;
  ctx.strokeStyle = '#4cc9f0'; ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath();
  RIVER.forEach(([rx, ry], i) => i ? ctx.lineTo(px(rx), py(ry)) : ctx.moveTo(px(rx), py(ry)));
  ctx.stroke();
  ctx.fillStyle = '#4cc9f0';
  ctx.beginPath(); ctx.arc(px(1750), py(1900), 44, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(255,240,210,0.95)'; ctx.lineWidth = 4;
  for (const road of ROADS) {
    ctx.beginPath();
    road.forEach(([rx, ry], i) => i ? ctx.lineTo(px(rx), py(ry)) : ctx.moveTo(px(rx), py(ry)));
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,240,210,0.55)'; ctx.lineWidth = 2.4;
  ctx.setLineDash([7, 7]);
  for (const trail of TRAILS) {
    ctx.beginPath();
    trail.forEach(([rx, ry], i) => i ? ctx.lineTo(px(rx), py(ry)) : ctx.moveTo(px(rx), py(ry)));
    ctx.stroke();
  }
  ctx.setLineDash([]);
  for (const shard of g.world.shards) {
    if (shard.taken) continue;
    ctx.fillStyle = '#ffe66d';
    ctx.beginPath(); ctx.arc(px(shard.x), py(shard.y), 4, 0, 6.29); ctx.fill();
  }
  for (const lm of LANDMARKS) {
    ctx.fillStyle = g.beacons[lm.id] ? '#ffd60a' : '#ffffff';
    ctx.strokeStyle = 'rgba(20,26,38,0.8)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(px(lm.x), py(lm.y), 7, 0, 6.29); ctx.fill(); ctx.stroke();
    text(ctx, ui.lang === 'zh' ? lm.zh : lm.en, px(lm.x), py(lm.y) - 20, 16,
      g.visited[lm.id] ? '#ffffff' : 'rgba(255,255,255,0.65)', 'center', 800);
  }
  const obj = objectivePoint(g);
  if (obj) {
    ctx.strokeStyle = '#ffd60a'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.arc(px(obj.x), py(obj.y), 15 + Math.sin(g.time * 5) * 3, 0, 6.29);
    ctx.stroke();
  }
  ctx.fillStyle = '#ff8fa3';
  ctx.beginPath(); ctx.arc(px(g.cart.x), py(g.cart.y), 6, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#e4572e';
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(px(g.player.x), py(g.player.y), 9, 0, 6.29);
  ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,214,165,0.5)'; ctx.lineWidth = 2;
  rr(ctx, x, y, w, h, 16); ctx.stroke();
}

function drawFestival(ctx, g, ui, time) {
  const s = STRINGS[ui.lang];
  ctx.fillStyle = 'rgba(12,16,38,0.45)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // fireworks over the village
  for (let i = 0; i < 6; i++) {
    const cx = 180 + i * 190, cy = 120 + (i % 3) * 70;
    const t = (time * 0.55 + i * 0.37) % 1;
    const colors = ['#ffd60a', '#ff8fa3', '#90e0ef', '#b9fbc0', '#ffc8dd', '#ffb703'];
    ctx.globalAlpha = 1 - t;
    ctx.strokeStyle = colors[i]; ctx.lineWidth = 3.4;
    for (let k = 0; k < 12; k++) {
      const a = k / 12 * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * t * 66, cy + Math.sin(a) * t * 66);
      ctx.lineTo(cx + Math.cos(a) * (t * 66 + 18), cy + Math.sin(a) * (t * 66 + 18));
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  text(ctx, s.festival, VIEW.w / 2, 330, 74, '#ffe66d', 'center', 900);
  text(ctx, s.festivalSub, VIEW.w / 2, 402, 27, '#fff8ec', 'center', 700);
  const mins = Math.floor(g.time / 60), secs = Math.floor(g.time % 60);
  text(ctx, `◆ ${g.shardsGot}/18   🔥 4/4   ⌂ ${Object.keys(g.visited).length}/12   ⏱ ${mins}:${String(secs).padStart(2, '0')}`,
    VIEW.w / 2, 462, 24, '#ffe8c2', 'center', 800);
  text(ctx, s.keepExploring, VIEW.w / 2, 540, 22, '#ffd60a', 'center', 800);
}

// ---- scene -------------------------------------------------------------

export function drawScene(ctx, g, ui, time = g.time) {
  const cam = ui.cam;
  ctx.fillStyle = '#386641';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  drawTerrain(ctx, cam);
  // flowers and grass sparkle
  for (const f of g.world.flowers) {
    const sx = f.x - cam.x + VIEW.w / 2, sy = f.y - cam.y + VIEW.h / 2;
    if (sx < -20 || sy < -20 || sx > VIEW.w + 20 || sy > VIEW.h + 20) continue;
    ctx.fillStyle = ['#ffffff', '#ffd60a', '#ff8fa3', '#c77dff'][Math.floor(f.hue * 4)];
    ctx.beginPath(); ctx.arc(sx, sy, 3.2, 0, 6.29); ctx.fill();
  }
  drawWaterAndRoads(ctx, cam, time);
  // lantern posts glow stronger as light fades
  const dark = 1 - daylight(g.dayT);
  for (const p of g.world.posts) {
    const sx = p.x - cam.x + VIEW.w / 2, sy = p.y - cam.y + VIEW.h / 2;
    if (sx < -90 || sy < -90 || sx > VIEW.w + 90 || sy > VIEW.h + 90) continue;
    ctx.fillStyle = '#5e3f2a';
    ctx.fillRect(sx - 3, sy - 34, 6, 36);
    if (dark > 0.25) {
      const glow = ctx.createRadialGradient(sx, sy - 42, 3, sx, sy - 42, 78);
      glow.addColorStop(0, `rgba(255,183,3,${0.42 * dark})`);
      glow.addColorStop(1, 'rgba(255,183,3,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(sx, sy - 42, 78, 0, 6.29); ctx.fill();
    }
    ctx.fillStyle = '#ffd60a';
    ctx.beginPath(); ctx.ellipse(sx, sy - 42, 8.5, 11, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath(); ctx.ellipse(sx, sy - 42, 4, 6, 0, 0, 6.29); ctx.fill();
  }
  // star shards spin and bob above the grass
  for (const shard of g.world.shards) {
    if (shard.taken) continue;
    const sx = shard.x - cam.x + VIEW.w / 2;
    const sy = shard.y - cam.y + VIEW.h / 2 + Math.sin(time * 2.6 + shard.bob) * 7;
    if (sx < -60 || sy < -60 || sx > VIEW.w + 60 || sy > VIEW.h + 60) continue;
    const glow = ctx.createRadialGradient(sx, sy - 16, 2, sx, sy - 16, 52);
    glow.addColorStop(0, 'rgba(255,230,109,0.65)');
    glow.addColorStop(1, 'rgba(255,230,109,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(sx, sy - 16, 52, 0, 6.29); ctx.fill();
    ctx.save();
    ctx.translate(sx, sy - 16);
    ctx.rotate(time * 1.8 + shard.bob);
    ctx.fillStyle = '#ffe66d';
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 ? 7 : 19, a = i / 8 * Math.PI * 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff8ec';
    ctx.beginPath(); ctx.arc(0, 0, 5, 0, 6.29); ctx.fill();
    ctx.restore();
  }
  // depth-sorted: houses, landmarks, trees, rocks, people, cart
  const drawables = [];
  for (const h of g.world.houses) drawables.push({ y: h.y + 30, fn: () =>
    drawHouse(ctx, h.x - cam.x + VIEW.w / 2, h.y - cam.y + VIEW.h / 2, h) });
  for (const lm of LANDMARKS) drawables.push({ y: lm.y + 60, fn: () =>
    drawLandmark(ctx, g, lm, cam, time, ui.lang) });
  for (const t of g.world.trees) {
    const sx = t.x - cam.x + VIEW.w / 2, sy = t.y - cam.y + VIEW.h / 2;
    if (sx < -120 || sy < -160 || sx > VIEW.w + 120 || sy > VIEW.h + 120) continue;
    drawables.push({ y: t.y + t.r * 0.6, fn: () => drawTree(ctx, sx, sy, t, time) });
  }
  for (const r of g.world.rocks) {
    const sx = r.x - cam.x + VIEW.w / 2, sy = r.y - cam.y + VIEW.h / 2;
    if (sx < -90 || sy < -90 || sx > VIEW.w + 90 || sy > VIEW.h + 90) continue;
    drawables.push({ y: r.y + r.r * 0.5, fn: () => drawRock(ctx, sx, sy, r) });
  }
  for (const v of g.villagers) {
    const sx = v.x - cam.x + VIEW.w / 2, sy = v.y - cam.y + VIEW.h / 2;
    if (sx < -80 || sy < -80 || sx > VIEW.w + 80 || sy > VIEW.h + 80) continue;
    drawables.push({ y: v.y + 18, fn: () => {
      drawPerson(ctx, sx, sy, { color: v.color, hat: v.hat, angle: v.angle,
        walkPhase: v.walkPhase, moving: v.wait <= 0, swimming: false });
      if (dist(g.player.x, g.player.y, v.x, v.y) < 330) {
        text(ctx, ui.lang === 'zh' ? v.zh : v.en, sx, sy - 56, 15,
          '#fff8ec', 'center', 800);
      }
    } });
  }
  drawables.push({ y: g.cart.y + 20, fn: () => drawCart(ctx, g, cam, time) });
  if (!g.riding) {
    const p = g.player;
    drawables.push({ y: p.y + 18, fn: () =>
      drawPerson(ctx, p.x - cam.x + VIEW.w / 2, p.y - cam.y + VIEW.h / 2,
        { color: '#e4572e', hat: '#f2c14e', angle: p.angle,
          walkPhase: p.walkPhase, moving: p.moving, swimming: p.swimming,
          scale: 1.08 }) });
  }
  drawables.sort((a, b) => a.y - b.y).forEach((d) => d.fn());

  // day/night wash + vignette; lanterns already glow through it
  const light = daylight(g.dayT);
  if (light < 0.72) {
    const night = (0.72 - light) / 0.72;
    const phase = phaseName(g.dayT);
    ctx.fillStyle = phase === 'dusk' || phase === 'dawn'
      ? `rgba(214,110,60,${night * 0.2})` : `rgba(16,22,54,${night * 0.42})`;
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  }
  const vg = ctx.createRadialGradient(VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.52,
    VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.98);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(8,12,24,0.3)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);

  if (ui.screen === 'title') { drawTitle(ctx, g, ui, time); return; }
  drawHud(ctx, g, ui, time);
  if (ui.mapOpen) drawMap(ctx, g, ui);
  if (ui.helpOpen) {
    const s = STRINGS[ui.lang];
    ctx.fillStyle = 'rgba(10,16,30,0.72)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    panel(ctx, VIEW.w / 2 - 360, 190, 720, 320, 0.92);
    text(ctx, s.helpTitle, VIEW.w / 2, 238, 32, '#ffe8c2', 'center', 900);
    s.howto.forEach((line, i) =>
      text(ctx, line, VIEW.w / 2, 302 + i * 42, 21, '#fff8ec', 'center'));
    text(ctx, s.closeHelp, VIEW.w / 2, 472, 18, '#ffd60a', 'center', 800);
  }
  if (ui.paused) {
    ctx.fillStyle = 'rgba(10,16,30,0.55)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    text(ctx, STRINGS[ui.lang].paused, VIEW.w / 2, VIEW.h / 2, 40,
      '#ffe8c2', 'center', 900);
  }
  if (ui.screen === 'festival') drawFestival(ctx, g, ui, time);
}
