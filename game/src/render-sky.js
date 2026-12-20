// Sky and terrain: polar-night gradient, stars, aurora ribbons, layered
// snow ridges and the winding ice fjord rushing underneath.

import { fjordCentre, terrainHeight } from './world.js';
import { hashNoise, smoothNoise, clamp, lerp } from './rng.js';

export function makeView(s, w, h) {
  return {
    w, h,
    cx: w / 2,
    horizonY: h * 0.44 + s.pitch * h * 0.55 + clamp((s.y - 260) / 900, -0.06, 0.1) * h,
    camX: s.x,
    camY: s.y,
    dist: s.dist,
    bank: s.bank,
    time: s.time,
  };
}

export function project(view, dist, x, y) {
  const dz = Math.max(1, dist - view.dist);
  const scale = 920 / (dz + 130);
  return {
    x: view.cx + (x - view.camX) * scale,
    y: view.horizonY - (y - view.camY) * scale + dz * 0.012,
    scale,
    dz,
  };
}

export function drawSky(ctx, s, view) {
  const { w, h, horizonY } = view;
  const sky = ctx.createLinearGradient(0, 0, 0, horizonY * 1.25);
  sky.addColorStop(0, '#02040d');
  sky.addColorStop(0.45, '#071630');
  sky.addColorStop(0.78, '#123a5e');
  sky.addColorStop(1, '#2a6b7d');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Stars, thinning toward the horizon glow.
  for (let i = 0; i < 220; i++) {
    const sx = hashNoise(i * 3 + 11) * w;
    const sy = Math.pow(hashNoise(i * 3 + 12), 1.6) * horizonY * 0.96;
    const tw = 0.45 + 0.55 * Math.sin(view.time * (1 + hashNoise(i) * 2) + i);
    ctx.globalAlpha = (0.25 + hashNoise(i * 3 + 13) * 0.75) * tw * (1 - sy / (horizonY * 1.15));
    ctx.fillStyle = '#dff4ff';
    const r = hashNoise(i * 7) > 0.92 ? 1.9 : 1.1;
    ctx.fillRect(sx, sy, r, r);
  }
  ctx.globalAlpha = 1;

  // Moon with a cold halo, fixed over the far ridge.
  const mx = w * 0.685 - s.x * 0.02;
  const my = h * 0.13;
  const halo = ctx.createRadialGradient(mx, my, 8, mx, my, 150);
  halo.addColorStop(0, 'rgba(220,240,255,0.5)');
  halo.addColorStop(0.25, 'rgba(170,215,255,0.16)');
  halo.addColorStop(1, 'rgba(170,215,255,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(mx - 160, my - 160, 320, 320);
  ctx.fillStyle = '#eef7ff';
  ctx.beginPath(); ctx.arc(mx, my, 27, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(160,190,215,0.55)';
  ctx.beginPath(); ctx.arc(mx - 9, my - 5, 6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(mx + 8, my + 10, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(mx + 12, my - 11, 3.4, 0, Math.PI * 2); ctx.fill();

  drawAurora(ctx, view);
  drawRidge(ctx, view, 0.16, horizonY - h * 0.205, h * 0.17, '#16324f', '#9fd8e8', 7);
  drawRidge(ctx, view, 0.34, horizonY - h * 0.115, h * 0.145, '#0d2438', '#cfeef7', 31);
}

function drawAurora(ctx, view) {
  const { w, h, time } = view;
  const bands = [
    { base: 0.10, amp: 0.055, hue: 'rgba(64,255,170,', width: 0.16, speed: 0.21, phase: 0 },
    { base: 0.17, amp: 0.045, hue: 'rgba(70,220,255,', width: 0.11, speed: 0.16, phase: 2.1 },
    { base: 0.05, amp: 0.04, hue: 'rgba(170,120,255,', width: 0.09, speed: 0.13, phase: 4.4 },
  ];
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const band of bands) {
    const points = [];
    for (let i = 0; i <= 40; i++) {
      const u = i / 40;
      const x = u * w * 1.15 - w * 0.07;
      const y = h * (band.base + Math.sin(u * 5.2 + time * band.speed + band.phase) * band.amp
        + Math.sin(u * 11.7 - time * band.speed * 0.7 + band.phase) * band.amp * 0.35);
      points.push([x, y]);
    }
    // Soft body of the ribbon.
    const grad = ctx.createLinearGradient(0, h * (band.base - 0.04), 0, h * (band.base + band.width + 0.08));
    grad.addColorStop(0, band.hue + '0)');
    grad.addColorStop(0.35, band.hue + '0.27)');
    grad.addColorStop(0.75, band.hue + '0.07)');
    grad.addColorStop(1, band.hue + '0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (const [x, y] of points) ctx.lineTo(x, y);
    for (let i = points.length - 1; i >= 0; i--) {
      ctx.lineTo(points[i][0], points[i][1] + h * band.width * (0.75 + 0.45 * Math.sin(i * 0.7 + time * 0.4)));
    }
    ctx.closePath();
    ctx.fill();
    // Vertical rays shimmering inside the band.
    for (let i = 0; i < points.length; i += 2) {
      const [x, y] = points[i];
      const rayLen = h * band.width * (0.8 + 0.6 * hashNoise(i * 13 + Math.floor(time * 2)));
      const ray = ctx.createLinearGradient(0, y, 0, y + rayLen);
      ray.addColorStop(0, band.hue + '0.09)');
      ray.addColorStop(1, band.hue + '0)');
      ctx.fillStyle = ray;
      ctx.fillRect(x - 5, y, 10, rayLen);
    }
  }
  ctx.restore();
}

function drawRidge(ctx, view, parallax, baseY, height, rock, snow, seedOff) {
  const { w } = view;
  const shift = view.dist * parallax * 0.05 + view.camX * parallax * 0.35;
  ctx.beginPath();
  ctx.moveTo(-40, baseY + height);
  const peaks = [];
  for (let x = -40; x <= w + 40; x += 26) {
    const n = smoothNoise((x + shift) * 0.0045 + seedOff);
    const n2 = smoothNoise((x + shift) * 0.016 + seedOff * 3);
    const y = baseY + height - (n * 0.78 + n2 * 0.3) * height;
    peaks.push([x, y]);
    ctx.lineTo(x, y);
  }
  ctx.lineTo(w + 40, baseY + height);
  ctx.closePath();
  const grad = ctx.createLinearGradient(0, baseY - height * 0.2, 0, baseY + height);
  grad.addColorStop(0, snow);
  grad.addColorStop(0.28, rock);
  grad.addColorStop(1, '#081a2a');
  ctx.fillStyle = grad;
  ctx.globalAlpha = 0.92;
  ctx.fill();
  ctx.globalAlpha = 1;
  // Lit snowline along the crest.
  ctx.strokeStyle = 'rgba(215,245,255,0.28)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  peaks.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.stroke();
}

export function drawTerrain(ctx, s, view) {
  const { w, h } = view;
  // Ground base below the horizon.
  const ground = ctx.createLinearGradient(0, view.horizonY, 0, h);
  ground.addColorStop(0, '#274b5e');
  ground.addColorStop(0.35, '#17384c');
  ground.addColorStop(1, '#0a2233');
  ctx.fillStyle = ground;
  ctx.fillRect(0, view.horizonY, w, h - view.horizonY);

  // Perspective strips of fjord, far to near: ice channel, shores, walls.
  const segments = 46;
  for (let i = segments; i >= 0; i--) {
    const t0 = i / segments;
    const t1 = (i + 1) / segments;
    const dz0 = Math.pow(t0, 2.1) * 2600 + 6;
    const dz1 = Math.pow(t1, 2.1) * 2600 + 6;
    const d0 = view.dist + dz0;
    const d1 = view.dist + dz1;
    const shade = 0.55 + t0 * 0.45;
    const band = Math.floor(d0 / 130) % 2 === 0;

    const strip = (x0a, x0b, x1a, x1b, y0, y1, fill) => {
      const p = (d, x, y) => project(view, d, x, y);
      const a = p(d0, x0a, y0); const b = p(d0, x0b, y0);
      const c = p(d1, x1b, y1); const e = p(d1, x1a, y1);
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(e.x, e.y);
      ctx.closePath(); ctx.fill();
    };

    const c0 = fjordCentre(d0);
    const c1 = fjordCentre(d1);
    const ice = band ? `rgb(${Math.round(88 * shade)},${Math.round(150 * shade)},${Math.round(172 * shade)})`
      : `rgb(${Math.round(74 * shade)},${Math.round(132 * shade)},${Math.round(158 * shade)})`;
    const shore = `rgb(${Math.round(196 * shade)},${Math.round(222 * shade)},${Math.round(235 * shade)})`;
    const wallL = `rgb(${Math.round(52 * shade)},${Math.round(86 * shade)},${Math.round(112 * shade)})`;
    const wallR = `rgb(${Math.round(66 * shade)},${Math.round(104 * shade)},${Math.round(130 * shade)})`;

    strip(c0 - 1500, c0 - 235, c1 - 1500, c1 - 235, 150, 150, wallL);
    strip(c0 + 235, c0 + 1500, c1 + 235, c1 + 1500, 150, 150, wallR);
    strip(c0 - 235, c0 - 128, c1 - 235, c1 - 128, 16, 16, shore);
    strip(c0 + 128, c0 + 235, c1 + 128, c1 + 235, 16, 16, shore);
    strip(c0 - 128, c0 + 128, c1 - 128, c1 + 128, 2, 2, ice);

    // Aurora reflection shimmering on the ice channel.
    if (i % 3 === 0) {
      const p = project(view, d0, c0 + Math.sin(d0 * 0.01 + view.time) * 40, 3);
      ctx.globalAlpha = 0.10 + 0.08 * Math.sin(view.time * 1.7 + d0 * 0.02);
      ctx.fillStyle = '#5cffc0';
      ctx.fillRect(p.x - 60 * p.scale, p.y - 1.5, 120 * p.scale, 3);
      ctx.globalAlpha = 1;
    }
    // Crack lines across the ice.
    if (Math.floor(d0 / 210) !== Math.floor(d1 / 210)) {
      const a = project(view, d0, c0 - 120, 3);
      const b = project(view, d0, c0 + 120, 3);
      ctx.strokeStyle = 'rgba(230,250,255,0.35)';
      ctx.lineWidth = Math.max(1, a.scale * 0.8);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }

  drawPinesAndLights(ctx, s, view);
  drawSnowfall(ctx, view);
}

function drawPinesAndLights(ctx, s, view) {
  // Spruce silhouettes and village lamps sliding past on both shores.
  const step = 95;
  const first = Math.floor(view.dist / step) * step;
  for (let d = first + 2400; d > view.dist + 30; d -= step) {
    for (const side of [-1, 1]) {
      const seed = Math.floor(d / step) * 2 + (side > 0 ? 1 : 0);
      const off = 165 + hashNoise(seed * 17) * 130;
      const x = fjordCentre(d) + side * off;
      const base = project(view, d, x, terrainHeight(d, x) * 0.35);
      if (base.x < -80 || base.x > view.w + 80) continue;
      const treeH = clamp(base.scale * (26 + hashNoise(seed * 19) * 20), 2, 150);
      ctx.fillStyle = 'rgba(8,34,38,0.92)';
      for (let tier = 0; tier < 3; tier++) {
        const tw = treeH * (0.42 - tier * 0.1);
        const ty = base.y - treeH * (0.32 + tier * 0.26);
        ctx.beginPath();
        ctx.moveTo(base.x - tw, ty);
        ctx.lineTo(base.x + tw, ty);
        ctx.lineTo(base.x, ty - treeH * 0.42);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = 'rgba(220,242,255,0.75)';
      ctx.beginPath();
      ctx.moveTo(base.x - treeH * 0.09, base.y - treeH * 0.86);
      ctx.lineTo(base.x + treeH * 0.09, base.y - treeH * 0.86);
      ctx.lineTo(base.x, base.y - treeH * 1.02);
      ctx.closePath(); ctx.fill();
      if (hashNoise(seed * 23) > 0.78) {
        // A cabin lamp on the shore.
        const lx = base.x + side * treeH * 0.5;
        const glow = ctx.createRadialGradient(lx, base.y - 4, 1, lx, base.y - 4, treeH * 0.55);
        glow.addColorStop(0, 'rgba(255,196,96,0.85)');
        glow.addColorStop(1, 'rgba(255,196,96,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(lx - treeH * 0.55, base.y - 4 - treeH * 0.55, treeH * 1.1, treeH * 1.1);
        ctx.fillStyle = '#ffd98c';
        ctx.fillRect(lx - 2, base.y - 6, 4, 4);
      }
    }
  }
}

export function drawSnowfall(ctx, view) {
  // Wind-blown snow streaking past the camera: speed you can feel.
  ctx.strokeStyle = 'rgba(235,248,255,0.5)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i < 90; i++) {
    const speed = 0.25 + hashNoise(i * 31) * 0.6;
    const u = (hashNoise(i * 37) + view.time * speed * 0.14) % 1;
    const x = hashNoise(i * 41) * view.w + Math.sin(view.time * 2 + i) * 14 - u * 90;
    const y = u * view.h;
    const len = 5 + u * 16;
    ctx.moveTo(x, y);
    ctx.lineTo(x - len * 0.35, y + len);
  }
  ctx.stroke();
}
