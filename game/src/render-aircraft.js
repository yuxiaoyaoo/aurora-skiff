// The little floatplane itself: chase view with bank, prop blur, nav lights
// and snow spray, plus a lit cockpit for the instrument view.

import { clamp } from './rng.js';

export function drawChasePlane(ctx, s, view) {
  const { w, h } = view;
  const bob = Math.sin(s.time * 2.3) * 3 + s.shake * Math.sin(s.time * 47) * 5;
  const px = w / 2 + clamp(s.vx * 0.55, -46, 46);
  const py = h * 0.665 + bob - s.pitch * 34;

  // Shadow racing over the ice below.
  const shadowScale = clamp(1 - (s.y - 20) / 700, 0.25, 1);
  ctx.save();
  ctx.globalAlpha = 0.30 * shadowScale;
  ctx.fillStyle = '#04121f';
  ctx.beginPath();
  ctx.ellipse(px + 26, h * 0.93, 150 * shadowScale, 17 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(s.bank * 0.66);
  ctx.scale(0.94, 0.88);
  const u = 1.0; // plane unit

  // Wing, high-mounted, with aurora-green tips and lit leading edge.
  const wingGrad = ctx.createLinearGradient(-235, 0, 235, 0);
  wingGrad.addColorStop(0, '#0e5f56');
  wingGrad.addColorStop(0.5, '#f2e7cf');
  wingGrad.addColorStop(1, '#0e5f56');
  ctx.fillStyle = wingGrad;
  ctx.beginPath();
  ctx.moveTo(-238 * u, -34 * u);
  ctx.quadraticCurveTo(-120 * u, -52 * u, 0, -50 * u);
  ctx.quadraticCurveTo(120 * u, -52 * u, 238 * u, -34 * u);
  ctx.lineTo(226 * u, -14 * u);
  ctx.quadraticCurveTo(0, -30 * u, -226 * u, -14 * u);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(20,40,50,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Aileron lines.
  ctx.strokeStyle = 'rgba(20,50,55,0.4)';
  ctx.beginPath();
  ctx.moveTo(-226, -22); ctx.lineTo(-120, -34);
  ctx.moveTo(226, -22); ctx.lineTo(120, -34);
  ctx.stroke();

  // Tailplane and fin behind the fuselage.
  ctx.fillStyle = '#e8dcc0';
  ctx.beginPath();
  ctx.moveTo(-86, 66); ctx.quadraticCurveTo(0, 52, 86, 66);
  ctx.lineTo(78, 80); ctx.quadraticCurveTo(0, 68, -78, 80);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c33d2e';
  ctx.beginPath();
  ctx.moveTo(-7, 78); ctx.lineTo(-4, 6); ctx.quadraticCurveTo(2, -16, 12, 4);
  ctx.lineTo(14, 78); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f6ecd4';
  ctx.font = '700 17px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('✦', 4, 44);

  // Fuselage: cream over deep teal, tapering to the tail.
  const body = ctx.createLinearGradient(0, -58, 0, 92);
  body.addColorStop(0, '#fdf6e0');
  body.addColorStop(0.45, '#efe0bd');
  body.addColorStop(0.72, '#14665c');
  body.addColorStop(1, '#0a423c');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -64);
  ctx.bezierCurveTo(44, -58, 52, -6, 40, 44);
  ctx.bezierCurveTo(32, 76, 16, 92, 0, 94);
  ctx.bezierCurveTo(-16, 92, -32, 76, -40, 44);
  ctx.bezierCurveTo(-52, -6, -44, -58, 0, -64);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(18,42,48,0.6)';
  ctx.stroke();

  // Cabin glass with instrument glow inside.
  const glass = ctx.createLinearGradient(0, -56, 0, -6);
  glass.addColorStop(0, '#bfe9ff');
  glass.addColorStop(0.55, '#2d6d8f');
  glass.addColorStop(1, '#123c55');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(-34, -44);
  ctx.quadraticCurveTo(0, -60, 34, -44);
  ctx.lineTo(30, -12);
  ctx.quadraticCurveTo(0, -4, -30, -12);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,214,120,0.85)';
  ctx.beginPath(); ctx.arc(-13, -18, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(12, -18, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.moveTo(-28, -46); ctx.lineTo(-6, -52); ctx.lineTo(-18, -14); ctx.lineTo(-29, -16);
  ctx.closePath(); ctx.fill();

  // Red cheatline and registration.
  ctx.fillStyle = '#c33d2e';
  ctx.fillRect(-41, 16, 82, 7);
  ctx.fillStyle = 'rgba(246,236,212,0.92)';
  ctx.font = '700 13px "Segoe UI", sans-serif';
  ctx.fillText('LN-AUR', 0, 58);

  // Struts and twin floats with snow spray at low altitude.
  ctx.strokeStyle = '#274b52';
  ctx.lineWidth = 5;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 26, 34); ctx.lineTo(side * 62, 96);
    ctx.moveTo(side * 34, 66); ctx.lineTo(side * 62, 96);
    ctx.stroke();
    const floatGrad = ctx.createLinearGradient(0, 92, 0, 122);
    floatGrad.addColorStop(0, '#f2e7cf');
    floatGrad.addColorStop(1, '#8a6f4d');
    ctx.fillStyle = floatGrad;
    ctx.beginPath();
    ctx.moveTo(side * 62 - 34, 104);
    ctx.quadraticCurveTo(side * 62, 90, side * 62 + 36, 102);
    ctx.quadraticCurveTo(side * 62 + 30, 120, side * 62, 121);
    ctx.quadraticCurveTo(side * 62 - 30, 120, side * 62 - 34, 104);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(30,40,40,0.5)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  if (s.y < 70) {
    ctx.fillStyle = 'rgba(240,250,255,0.75)';
    for (let i = 0; i < 26; i++) {
      const side = i % 2 ? 1 : -1;
      const t = ((s.time * 3 + i * 0.37) % 1);
      ctx.globalAlpha = 0.7 * (1 - t);
      ctx.beginPath();
      ctx.arc(side * (62 + t * 70), 116 + t * 26, 2.5 + t * 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Propeller blur disc ahead of the nose and exhaust puffs.
  ctx.save();
  ctx.translate(0, -66);
  ctx.scale(1, 0.34);
  const prop = ctx.createRadialGradient(0, 0, 6, 0, 0, 88);
  prop.addColorStop(0, 'rgba(230,240,245,0.05)');
  prop.addColorStop(0.8, 'rgba(230,240,245,0.13)');
  prop.addColorStop(0.97, 'rgba(250,230,170,0.35)');
  prop.addColorStop(1, 'rgba(250,230,170,0)');
  ctx.fillStyle = prop;
  ctx.beginPath(); ctx.arc(0, 0, 88, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 5; i++) {
    const t = (s.time * 2.2 + i * 0.2) % 1;
    ctx.globalAlpha = 0.34 * (1 - t);
    ctx.beginPath();
    ctx.arc(38 + t * 44, 6 + t * 30, 3 + t * 9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Navigation lights: red left, green right, white strobe.
  const blink = Math.sin(s.time * 5.2) > 0.55;
  const navLight = (x, y, colour, on) => {
    if (!on) return;
    const g = ctx.createRadialGradient(x, y, 1, x, y, 26);
    g.addColorStop(0, colour);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 26, y - 26, 52, 52);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill();
  };
  navLight(-238, -30, 'rgba(255,70,60,0.9)', true);
  navLight(238, -30, 'rgba(70,255,150,0.9)', true);
  navLight(0, 92, 'rgba(255,255,255,0.95)', blink);

  ctx.restore();
}

export function drawCockpitFrame(ctx, s, view) {
  const { w, h } = view;
  // Windshield pillars and glareshield.
  ctx.fillStyle = '#0b141c';
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(w * 0.16, 0); ctx.lineTo(w * 0.055, h * 0.72); ctx.lineTo(0, h);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w, 0); ctx.lineTo(w * 0.84, 0); ctx.lineTo(w * 0.945, h * 0.72); ctx.lineTo(w, h);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(0, 0, w, h * 0.045);
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, h * 0.70);
  ctx.quadraticCurveTo(w * 0.5, h * 0.60, w, h * 0.70);
  ctx.lineTo(w, h);
  ctx.closePath();
  const panel = ctx.createLinearGradient(0, h * 0.62, 0, h);
  panel.addColorStop(0, '#1a2a36');
  panel.addColorStop(0.25, '#101e29');
  panel.addColorStop(1, '#060d14');
  ctx.fillStyle = panel;
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,220,255,0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.70);
  ctx.quadraticCurveTo(w * 0.5, h * 0.60, w, h * 0.70);
  ctx.stroke();

  // Nose cowling hint between the pillars.
  ctx.fillStyle = '#0e5f56';
  ctx.beginPath();
  ctx.moveTo(w * 0.40, h * 0.655);
  ctx.quadraticCurveTo(w * 0.5, h * 0.60, w * 0.60, h * 0.655);
  ctx.quadraticCurveTo(w * 0.5, h * 0.685, w * 0.40, h * 0.655);
  ctx.closePath(); ctx.fill();

  drawGaugeCluster(ctx, s, view);
  drawYoke(ctx, s, view);
}

function gaugeFace(ctx, x, y, r, label) {
  const g = ctx.createRadialGradient(x, y - r * 0.3, r * 0.2, x, y, r);
  g.addColorStop(0, '#22384a');
  g.addColorStop(1, '#08131d');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(170,225,255,0.75)';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.fillStyle = 'rgba(210,240,255,0.9)';
  ctx.font = `700 ${Math.max(10, r * 0.24)}px "Segoe UI", sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(label, x, y + r * 0.62);
}

function needle(ctx, x, y, r, angle, colour = '#ffd166') {
  ctx.strokeStyle = colour;
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - Math.cos(angle) * r * 0.18, y - Math.sin(angle) * r * 0.18);
  ctx.lineTo(x + Math.cos(angle) * r * 0.8, y + Math.sin(angle) * r * 0.8);
  ctx.stroke();
  ctx.fillStyle = '#e8f6ff';
  ctx.beginPath(); ctx.arc(x, y, 4.4, 0, Math.PI * 2); ctx.fill();
}

function ticks(ctx, x, y, r, count, start, sweep) {
  ctx.strokeStyle = 'rgba(220,245,255,0.85)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= count; i++) {
    const a = start + (i / count) * sweep;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 0.82, y + Math.sin(a) * r * 0.82);
    ctx.lineTo(x + Math.cos(a) * r * 0.94, y + Math.sin(a) * r * 0.94);
    ctx.stroke();
  }
}

function drawGaugeCluster(ctx, s, view) {
  const { w, h } = view;
  const cy = h * 0.845;
  const r = h * 0.088;
  const xs = [w * 0.205, w * 0.335, w * 0.5, w * 0.665, w * 0.795];
  const start = Math.PI * 0.78;
  const sweep = Math.PI * 1.44;

  gaugeFace(ctx, xs[0], cy, r, 'KNOTS');
  ticks(ctx, xs[0], cy, r, 10, start, sweep);
  needle(ctx, xs[0], cy, r, start + clamp(s.speed / 200, 0, 1) * sweep);

  gaugeFace(ctx, xs[1], cy, r, 'ALT FT');
  ticks(ctx, xs[1], cy, r, 10, start, sweep);
  needle(ctx, xs[1], cy, r, start + clamp((s.y * 3.28) / 2400, 0, 1) * sweep, '#7dfcd4');

  // Artificial horizon in the middle, rolling with the aircraft.
  gaugeFace(ctx, xs[2], cy, r * 1.12, 'HORIZON');
  ctx.save();
  ctx.beginPath(); ctx.arc(xs[2], cy, r * 0.92, 0, Math.PI * 2); ctx.clip();
  ctx.translate(xs[2], cy + s.pitch * r * 1.5);
  ctx.rotate(-s.bank);
  ctx.fillStyle = '#2d7fb8';
  ctx.fillRect(-r * 1.4, -r * 1.4, r * 2.8, r * 1.4);
  ctx.fillStyle = '#7a5a36';
  ctx.fillRect(-r * 1.4, 0, r * 2.8, r * 1.4);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-r * 1.4, 0); ctx.lineTo(r * 1.4, 0); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3.6;
  ctx.beginPath();
  ctx.moveTo(xs[2] - r * 0.55, cy); ctx.lineTo(xs[2] - r * 0.16, cy);
  ctx.lineTo(xs[2], cy + r * 0.12); ctx.lineTo(xs[2] + r * 0.16, cy);
  ctx.lineTo(xs[2] + r * 0.55, cy);
  ctx.stroke();

  gaugeFace(ctx, xs[3], cy, r, 'HEADING');
  ticks(ctx, xs[3], cy, r, 12, 0, Math.PI * 2);
  const hdg = ((s.heading % 360) + 360) % 360;
  needle(ctx, xs[3], cy, r, -Math.PI / 2 + (hdg / 360) * Math.PI * 2, '#ff9d7a');
  ctx.fillStyle = '#e8f6ff';
  ctx.font = `700 ${r * 0.3}px "Segoe UI", sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('N', xs[3], cy - r * 0.66);

  gaugeFace(ctx, xs[4], cy, r, 'FUEL');
  ticks(ctx, xs[4], cy, r, 8, start, sweep);
  needle(ctx, xs[4], cy, r, start + clamp(s.fuel / 120, 0, 1) * sweep, s.fuel < 22 ? '#ff6b5e' : '#a7f3a0');
}

function drawYoke(ctx, s, view) {
  const { w, h } = view;
  const x = w * 0.5;
  const y = h * 0.985;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(s.bank * 0.75);
  ctx.strokeStyle = '#05090f';
  ctx.lineWidth = 17;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-86, -52); ctx.quadraticCurveTo(0, -18, 86, -52);
  ctx.stroke();
  ctx.strokeStyle = '#22384a';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(-86, -52); ctx.quadraticCurveTo(0, -18, 86, -52);
  ctx.stroke();
  ctx.fillStyle = '#0d1a26';
  ctx.beginPath(); ctx.ellipse(0, -26, 30, 19, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.font = '700 13px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('AUR', 0, -21);
  ctx.restore();
}
