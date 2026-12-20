// Route furniture in the world: aurora beacon gates, the ice camp, the
// supply crate under its parachute and the lit ice runway.

import { project } from './render-sky.js';
import { ROUTE, fjordCentre } from './world.js';
import { clamp } from './rng.js';

export function drawGates(ctx, s, view) {
  const gates = [...s.route.gates].sort((a, b) => b.dist - a.dist);
  for (const gate of gates) {
    const dz = gate.dist - s.dist;
    if (dz < -40 || dz > 2600) continue;
    const p = project(view, gate.dist, gate.x, gate.y);
    const r = gate.radius * p.scale;
    if (r < 3) continue;
    const isNext = gate.state === 'pending'
      && !s.route.gates.some((g) => g.state === 'pending' && g.dist < gate.dist);
    const pulse = 1 + Math.sin(s.time * 3.4 + gate.index) * 0.035;

    ctx.save();
    if (gate.state === 'hit') ctx.globalAlpha = 0.25;
    if (gate.state === 'missed') ctx.globalAlpha = 0.16;

    // Halo and double ring.
    const halo = ctx.createRadialGradient(p.x, p.y, r * 0.55, p.x, p.y, r * 1.45);
    halo.addColorStop(0, 'rgba(92,255,192,0)');
    halo.addColorStop(0.72, isNext ? 'rgba(92,255,192,0.30)' : 'rgba(92,255,192,0.13)');
    halo.addColorStop(1, 'rgba(92,255,192,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 1.45 * pulse, 0, Math.PI * 2); ctx.fill();

    ctx.lineWidth = Math.max(2, r * 0.075);
    ctx.strokeStyle = gate.state === 'missed' ? '#ff8a7a' : isNext ? '#7dffd4' : '#3fd9b6';
    ctx.shadowColor = '#39ffb0';
    ctx.shadowBlur = isNext ? 26 : 10;
    ctx.beginPath(); ctx.arc(p.x, p.y, r * pulse, 0, Math.PI * 2); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.lineWidth = Math.max(1, r * 0.028);
    ctx.strokeStyle = 'rgba(235,255,248,0.9)';
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.86 * pulse, 0, Math.PI * 2); ctx.stroke();

    // Beacon studs around the ring, rotating slowly.
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + s.time * 0.5;
      const sx = p.x + Math.cos(a) * r * pulse;
      const sy = p.y + Math.sin(a) * r * pulse;
      ctx.fillStyle = i % 3 === 0 ? '#ffe9a3' : '#baffec';
      ctx.beginPath(); ctx.arc(sx, sy, Math.max(1.6, r * 0.045), 0, Math.PI * 2); ctx.fill();
    }
    // Light pillar so the gate reads from far away.
    const pillar = ctx.createLinearGradient(0, p.y - r * 2.6, 0, p.y + r);
    pillar.addColorStop(0, 'rgba(92,255,192,0)');
    pillar.addColorStop(1, isNext ? 'rgba(92,255,192,0.20)' : 'rgba(92,255,192,0.07)');
    ctx.fillStyle = pillar;
    ctx.fillRect(p.x - r * 0.07, p.y - r * 2.6, r * 0.14, r * 3.6);

    if (isNext && r > 26) {
      ctx.fillStyle = 'rgba(4,26,24,0.72)';
      const label = `GATE ${gate.index + 1} · ${Math.max(0, Math.round(dz))} m`;
      ctx.font = '700 15px "Segoe UI", sans-serif';
      const tw = ctx.measureText(label).width + 22;
      roundRect(ctx, p.x - tw / 2, p.y - r - 40, tw, 26, 13);
      ctx.fill();
      ctx.fillStyle = '#baffec';
      ctx.textAlign = 'center';
      ctx.fillText(label, p.x, p.y - r - 22);
    }
    ctx.restore();
  }
}

export function drawCamp(ctx, s, view) {
  const camp = s.route.camp;
  const dz = camp.dist - s.dist;
  if (dz < -500 || dz > 2800) return;
  const p = project(view, camp.dist, camp.x, 10);
  const u = p.scale;
  if (u < 0.02) return;

  // Cleared snow pad with a glowing target ring.
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(1, 0.34);
  const pad = ctx.createRadialGradient(0, 0, 10 * u, 0, 0, 150 * u);
  pad.addColorStop(0, 'rgba(255,214,140,0.5)');
  pad.addColorStop(0.55, 'rgba(240,248,255,0.28)');
  pad.addColorStop(1, 'rgba(240,248,255,0)');
  ctx.fillStyle = pad;
  ctx.beginPath(); ctx.arc(0, 0, 150 * u, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = Math.max(1.6, 5 * u);
  ctx.setLineDash([18 * u, 12 * u]);
  ctx.lineDashOffset = -s.time * 30 * u;
  ctx.beginPath(); ctx.arc(0, 0, 92 * u, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(255,209,102,0.85)';
  ctx.beginPath(); ctx.arc(0, 0, 34 * u, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();

  // Tents, crates and a string of camp lights.
  const tent = (dx, size, colour) => {
    const bx = p.x + dx * u;
    const by = p.y + 8 * u;
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(bx - size * u, by);
    ctx.lineTo(bx, by - size * 0.78 * u);
    ctx.lineTo(bx + size * u, by);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,205,110,0.95)';
    ctx.beginPath();
    ctx.moveTo(bx - size * 0.2 * u, by);
    ctx.lineTo(bx, by - size * 0.44 * u);
    ctx.lineTo(bx + size * 0.2 * u, by);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(235,248,255,0.85)';
    ctx.beginPath();
    ctx.moveTo(bx - size * 0.34 * u, by - size * 0.52 * u);
    ctx.lineTo(bx, by - size * 0.78 * u);
    ctx.lineTo(bx + size * 0.34 * u, by - size * 0.52 * u);
    ctx.closePath(); ctx.fill();
  };
  tent(-118, 34, '#b6502f');
  tent(108, 30, '#2e6f6a');
  tent(-68, 24, '#8c5a2b');
  tent(64, 22, '#7a3b4f');

  // Light mast with a sweeping beacon.
  ctx.strokeStyle = '#d9ecf5';
  ctx.lineWidth = Math.max(1.4, 3.4 * u);
  ctx.beginPath();
  ctx.moveTo(p.x + 178 * u, p.y + 6 * u);
  ctx.lineTo(p.x + 178 * u, p.y - 118 * u);
  ctx.stroke();
  const sweep = Math.sin(s.time * 1.6) * 0.9;
  const beam = ctx.createLinearGradient(p.x + 178 * u, p.y - 118 * u, p.x + (178 + Math.sin(sweep) * 340) * u, p.y - 40 * u);
  beam.addColorStop(0, 'rgba(255,230,160,0.4)');
  beam.addColorStop(1, 'rgba(255,230,160,0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(p.x + 178 * u, p.y - 118 * u);
  ctx.lineTo(p.x + (178 + Math.sin(sweep) * 360) * u, p.y - 78 * u);
  ctx.lineTo(p.x + (178 + Math.sin(sweep) * 360) * u, p.y + 6 * u);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.arc(p.x + 178 * u, p.y - 118 * u, Math.max(2, 7 * u), 0, Math.PI * 2); ctx.fill();

  if (dz > 0 && dz < 1500) {
    ctx.font = '700 15px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(4,26,24,0.72)';
    const label = `ICE CAMP · ${Math.round(dz)} m`;
    const tw = ctx.measureText(label).width + 22;
    roundRect(ctx, p.x - tw / 2, p.y - 168 * u - 30, tw, 26, 13);
    ctx.fill();
    ctx.fillStyle = '#ffe9a3';
    ctx.fillText(label, p.x, p.y - 168 * u - 12);
  }
}

export function drawRunway(ctx, s, view) {
  const rw = s.route.runway;
  if (rw.end - s.dist < -300 || rw.start - s.dist > 3000) return;
  const nearD = Math.max(rw.start, s.dist + 30);
  const corners = [
    project(view, nearD, rw.x - 46, 3),
    project(view, nearD, rw.x + 46, 3),
    project(view, rw.end, rw.x + 46, 3),
    project(view, rw.end, rw.x - 46, 3),
  ];
  // Ice strip.
  const grad = ctx.createLinearGradient(0, corners[2].y, 0, corners[0].y);
  grad.addColorStop(0, '#5d87a0');
  grad.addColorStop(1, '#a8c8d8');
  ctx.fillStyle = grad;
  ctx.beginPath();
  corners.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(240,252,255,0.9)';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Threshold bars and centreline dashes.
  for (let d = rw.start + 30; d < rw.end - 20; d += 95) {
    if (d < s.dist + 24) continue;
    const a = project(view, d, rw.x, 3.4);
    const b = project(view, d + 44, rw.x, 3.4);
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = Math.max(1.4, a.scale * 3.2);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    const a = project(view, rw.start + 26, rw.x + i * 11, 3.4);
    const b = project(view, rw.start + 96, rw.x + i * 11, 3.4);
    if (a.dz < 20) continue;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1.4, a.scale * 4.4);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  // Edge lights, green threshold, red far end, PAPI beside the touchdown.
  for (let d = rw.start; d <= rw.end; d += 105) {
    if (d < s.dist + 20) continue;
    for (const side of [-1, 1]) {
      const p = project(view, d, rw.x + side * 52, 5);
      const colour = d === rw.start ? 'rgba(90,255,150,0.95)' : 'rgba(255,220,140,0.95)';
      const glow = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, Math.max(6, p.scale * 22));
      glow.addColorStop(0, colour);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      const rr = Math.max(6, p.scale * 22);
      ctx.fillRect(p.x - rr, p.y - rr, rr * 2, rr * 2);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.6, p.scale * 2.6), 0, Math.PI * 2); ctx.fill();
    }
  }
  const papiBase = project(view, rw.start + 210, rw.x - 66, 6);
  if (papiBase.dz > 30) {
    const glide = clamp((s.y - 8) / Math.max(60, rw.start + 210 - s.dist), 0, 0.6);
    const whites = glide > 0.16 ? 4 : glide > 0.1 ? 3 : glide > 0.055 ? 2 : glide > 0.03 ? 1 : 0;
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i < whites ? '#ffffff' : '#ff5040';
      ctx.shadowColor = ctx.fillStyle;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(papiBase.x + i * Math.max(7, papiBase.scale * 13), papiBase.y, Math.max(2.4, papiBase.scale * 4.6), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
  }
  // Approach light gantry short of the threshold.
  for (let d = rw.start - 420; d < rw.start; d += 84) {
    if (d < s.dist + 24) continue;
    const p = project(view, d, fjordCentre(d) * 0.2 + rw.x * 0.8, 7);
    ctx.fillStyle = Math.sin(s.time * 6 - d * 0.02) > 0 ? '#ffffff' : '#ffd166';
    ctx.shadowColor = '#ffd166';
    ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.8, p.scale * 3.4), 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
  }
}

export function drawCrate(ctx, s, view) {
  const crate = s.crate;
  if (crate.state !== 'falling' && crate.state !== 'landed') return;
  const p = project(view, Math.max(crate.dist, s.dist + 24), crate.x, crate.y);
  const u = clamp(p.scale, 0.04, 1.15);
  // Parachute canopy.
  if (crate.state === 'falling') {
    const sway = Math.sin(s.time * 2.1) * 8 * u;
    ctx.strokeStyle = 'rgba(240,248,255,0.85)';
    ctx.lineWidth = Math.max(1, 1.6 * u);
    for (const side of [-1, -0.4, 0.4, 1]) {
      ctx.beginPath();
      ctx.moveTo(p.x + sway + side * 34 * u, p.y - 46 * u);
      ctx.lineTo(p.x, p.y - 8 * u);
      ctx.stroke();
    }
    const canopy = ctx.createLinearGradient(p.x - 40 * u, 0, p.x + 40 * u, 0);
    canopy.addColorStop(0, '#c33d2e');
    canopy.addColorStop(0.5, '#f6ecd4');
    canopy.addColorStop(1, '#c33d2e');
    ctx.fillStyle = canopy;
    ctx.beginPath();
    ctx.moveTo(p.x + sway - 42 * u, p.y - 42 * u);
    ctx.quadraticCurveTo(p.x + sway, p.y - 86 * u, p.x + sway + 42 * u, p.y - 42 * u);
    ctx.quadraticCurveTo(p.x + sway, p.y - 30 * u, p.x + sway - 42 * u, p.y - 42 * u);
    ctx.closePath(); ctx.fill();
  }
  // The crate itself, stencilled.
  ctx.fillStyle = '#8c5a2b';
  ctx.fillRect(p.x - 15 * u, p.y - 10 * u, 30 * u, 24 * u);
  ctx.strokeStyle = '#5d3a17';
  ctx.lineWidth = Math.max(1, 2 * u);
  ctx.strokeRect(p.x - 15 * u, p.y - 10 * u, 30 * u, 24 * u);
  ctx.beginPath();
  ctx.moveTo(p.x - 15 * u, p.y - 10 * u); ctx.lineTo(p.x + 15 * u, p.y + 14 * u);
  ctx.moveTo(p.x + 15 * u, p.y - 10 * u); ctx.lineTo(p.x - 15 * u, p.y + 14 * u);
  ctx.stroke();
  if (u > 0.35) {
    ctx.fillStyle = '#ffe9a3';
    ctx.font = `700 ${Math.round(11 * u)}px "Segoe UI", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('MAIL', p.x, p.y + 26 * u);
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
