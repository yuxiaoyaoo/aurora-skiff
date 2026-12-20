// Heads-up display and screens: speed and altitude tapes, compass ribbon,
// objective banner, route progress, briefing and debrief.

import { ROUTE } from './world.js';
import { DIFFICULTIES, sortieGrade, currentObjective } from './flight-model.js';
import { roundRect } from './render-scene.js';
import { clamp } from './rng.js';

const INK = '#eaf7ff';
const DIM = 'rgba(190,228,248,0.78)';
const ACCENT = '#7dffd4';
const AMBER = '#ffd166';
const RED = '#ff7a6b';

function panel(ctx, x, y, w, h, alpha = 0.58) {
  ctx.fillStyle = `rgba(5,20,32,${alpha})`;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,220,255,0.35)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

export function drawHud(ctx, s, view, ui) {
  const { w, h } = view;
  drawCompass(ctx, s, w);
  drawTape(ctx, 26, h * 0.30, 92, h * 0.40, s.speed, 20, 'KT', 'SPEED', s.stall ? RED : INK);
  drawTape(ctx, w - 118, h * 0.30, 92, h * 0.40, Math.round(s.y * 3.28), 200, 'FT', 'ALT', INK);
  drawObjectiveBanner(ctx, s, w);
  drawScoreBlock(ctx, s, w);
  if (ui.camera !== 'cockpit') { drawSystems(ctx, s, view); drawRouteStrip(ctx, s, view); }
  if (s.phase === 'flying' && s.stall) {
    ctx.fillStyle = Math.sin(s.time * 9) > 0 ? RED : 'rgba(255,122,107,0.35)';
    ctx.font = '800 30px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('STALL — NOSE DOWN, POWER UP', w / 2, h * 0.245);
  }
  if (s.message && s.time < s.messageUntil && s.phase === 'flying') {
    ctx.font = '800 27px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    const tw = ctx.measureText(s.message).width + 44;
    panel(ctx, w / 2 - tw / 2, 132, tw, 44, 0.66);
    ctx.fillStyle = ACCENT;
    ctx.fillText(s.message, w / 2, 163);
  }
  if (ui.paused) drawCentreCard(ctx, view, 'PAUSED', ['P or Esc to resume · R to restart the route']);
  if (ui.help) drawHelp(ctx, view);
}

function drawCompass(ctx, s, w) {
  const cw = 430;
  const x = w / 2 - cw / 2;
  panel(ctx, x, 16, cw, 52);
  const hdg = ((s.heading % 360) + 360) % 360;
  ctx.save();
  ctx.beginPath(); ctx.rect(x + 8, 16, cw - 16, 52); ctx.clip();
  ctx.font = '700 16px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  for (let d = -70; d <= 70; d += 5) {
    const heading = Math.round((hdg + d) / 5) * 5;
    const px = w / 2 + (heading - hdg) * 3.1;
    const norm = ((heading % 360) + 360) % 360;
    ctx.strokeStyle = DIM;
    ctx.lineWidth = norm % 30 === 0 ? 2.2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(px, 52); ctx.lineTo(px, norm % 30 === 0 ? 38 : 45);
    ctx.stroke();
    if (norm % 30 === 0) {
      const label = norm === 0 ? 'N' : norm === 90 ? 'E' : norm === 180 ? 'S' : norm === 270 ? 'W' : String(norm / 10).padStart(2, '0');
      ctx.fillStyle = norm === 0 ? AMBER : INK;
      ctx.fillText(label, px, 34);
    }
  }
  ctx.restore();
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 8, 16); ctx.lineTo(w / 2 + 8, 16); ctx.lineTo(w / 2, 28);
  ctx.closePath(); ctx.fill();
  ctx.font = '800 17px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${String(Math.round(hdg)).padStart(3, '0')}°`, w / 2, 64);
}

function drawTape(ctx, x, y, w, h, value, step, unit, label, colour) {
  panel(ctx, x, y, w, h);
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y + 6, w, h - 12); ctx.clip();
  ctx.font = '700 15px "Segoe UI", sans-serif';
  const pxPer = h / (step * 4.4);
  const base = Math.round(value / step) * step;
  for (let v = base - step * 3; v <= base + step * 3; v += step) {
    if (v < 0) continue;
    const py = y + h / 2 - (v - value) * pxPer;
    ctx.strokeStyle = DIM;
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(x + w - 26, py); ctx.lineTo(x + w - 10, py); ctx.stroke();
    ctx.fillStyle = DIM;
    ctx.textAlign = 'right';
    ctx.fillText(String(v), x + w - 32, py + 5);
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(10,44,58,0.92)';
  roundRect(ctx, x + 7, y + h / 2 - 21, w - 14, 42, 8);
  ctx.fill();
  ctx.strokeStyle = ACCENT;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.fillStyle = colour;
  ctx.font = '800 24px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.round(value)), x + w / 2, y + h / 2 + 8);
  ctx.fillStyle = DIM;
  ctx.font = '700 12px "Segoe UI", sans-serif';
  ctx.fillText(`${label} ${unit}`, x + w / 2, y - 8);
}

function drawObjectiveBanner(ctx, s, w) {
  const obj = currentObjective(s);
  const remaining = Math.max(0, Math.round(obj.dist - s.dist));
  const label = `${obj.label} · ${remaining} m`;
  ctx.font = '800 19px "Segoe UI", sans-serif';
  const tw = ctx.measureText(label).width + 58;
  panel(ctx, w / 2 - tw / 2, 80, tw, 40, 0.62);
  ctx.fillStyle = obj.kind === 'land' ? AMBER : ACCENT;
  ctx.textAlign = 'center';
  ctx.fillText(label, w / 2 + 14, 107);
  // Direction chevron toward the objective.
  const dx = clamp((obj.x - s.x) / 260, -1, 1);
  ctx.save();
  ctx.translate(w / 2 - tw / 2 + 24, 100);
  ctx.rotate(dx * 0.9);
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.moveTo(0, -9); ctx.lineTo(7, 7); ctx.lineTo(-7, 7);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawScoreBlock(ctx, s, w) {
  panel(ctx, w - 252, 16, 226, 96);
  ctx.textAlign = 'right';
  ctx.fillStyle = DIM;
  ctx.font = '700 13px "Segoe UI", sans-serif';
  ctx.fillText('SCORE', w - 44, 42);
  ctx.fillStyle = INK;
  ctx.font = '800 34px "Segoe UI", sans-serif';
  ctx.fillText(String(s.score), w - 44, 78);
  ctx.font = '700 15px "Segoe UI", sans-serif';
  ctx.fillStyle = s.combo > 1 ? AMBER : DIM;
  ctx.fillText(`GATES ${s.gatesHit}/${ROUTE.gateCount} · COMBO ×${Math.max(1, s.combo)}`, w - 44, 100);
  panel(ctx, 26, 16, 218, 96);
  ctx.textAlign = 'left';
  ctx.fillStyle = DIM;
  ctx.font = '700 13px "Segoe UI", sans-serif';
  ctx.fillText('AURORA SKIFF', 44, 42);
  ctx.fillStyle = INK;
  ctx.font = '800 24px "Segoe UI", sans-serif';
  ctx.fillText(DIFFICULTIES[s.difficulty].name, 44, 72);
  ctx.font = '700 15px "Segoe UI", sans-serif';
  ctx.fillStyle = DIM;
  const mins = Math.floor(s.time / 60);
  const secs = Math.floor(s.time % 60);
  ctx.fillText(`TIME ${mins}:${String(secs).padStart(2, '0')} · BEST ${ui_best()}`, 44, 98);
}
let bestScore = 0;
export function setBestScore(v) { bestScore = v; }
function ui_best() { return bestScore; }

function drawSystems(ctx, s, view) {
  const { h } = view;
  const x = 26;
  const y = h - 132;
  panel(ctx, x, y, 252, 106);
  const bar = (label, value, max, colour, row) => {
    const by = y + 24 + row * 30;
    ctx.fillStyle = DIM;
    ctx.font = '700 13px "Segoe UI", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 16, by + 5);
    ctx.fillStyle = 'rgba(120,180,210,0.22)';
    roundRect(ctx, x + 92, by - 8, 104, 14, 7);
    ctx.fill();
    ctx.fillStyle = colour;
    roundRect(ctx, x + 92, by - 8, 104 * clamp(value / max, 0, 1), 14, 7);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.textAlign = 'right';
    ctx.fillText(String(Math.round(value)), x + 236, by + 5);
  };
  bar('THR', s.throttle * 100, 100, AMBER, 0);
  bar('FUEL', s.fuel, 120, s.fuel < 22 ? RED : '#a7f3a0', 1);
  bar('HULL', s.hull, 100, s.hull < 35 ? RED : ACCENT, 2);
}

function drawRouteStrip(ctx, s, view) {
  const { w, h } = view;
  const x0 = w * 0.30;
  const x1 = w * 0.70;
  const y = h - 46;
  panel(ctx, x0 - 18, y - 26, x1 - x0 + 36, 56, 0.5);
  ctx.strokeStyle = 'rgba(160,220,248,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
  const at = (d) => x0 + clamp(d / ROUTE.length, 0, 1) * (x1 - x0);
  for (const gate of s.route.gates) {
    ctx.fillStyle = gate.state === 'hit' ? ACCENT : gate.state === 'missed' ? RED : 'rgba(220,245,255,0.8)';
    ctx.beginPath(); ctx.arc(at(gate.dist), y, 5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = AMBER;
  ctx.fillRect(at(ROUTE.campAt) - 5, y - 9, 10, 18);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(at(ROUTE.runwayStart), y - 4, at(ROUTE.runwayEnd) - at(ROUTE.runwayStart), 8);
  // The skiff marker.
  const px = at(s.dist);
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(px + 11, y); ctx.lineTo(px - 8, y - 8); ctx.lineTo(px - 8, y + 8);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = DIM;
  ctx.font = '700 11px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('GATES', at(ROUTE.firstGate + ROUTE.gateSpacing * 4), y - 14);
  ctx.fillText('CAMP', at(ROUTE.campAt), y - 14);
  ctx.fillText('ICE STRIP', (at(ROUTE.runwayStart) + at(ROUTE.runwayEnd)) / 2, y - 14);
}

export function drawBriefing(ctx, s, view, ui) {
  const { w, h } = view;
  ctx.fillStyle = 'rgba(3,10,20,0.42)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = ACCENT;
  ctx.font = '700 21px "Segoe UI", sans-serif';
  ctx.fillText('P O L A R   N I G H T   M A I L   R U N', w / 2, h * 0.155);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 92px "Segoe UI", sans-serif';
  ctx.shadowColor = 'rgba(92,255,192,0.65)';
  ctx.shadowBlur = 34;
  ctx.fillText('AURORA SKIFF', w / 2, h * 0.27);
  ctx.shadowBlur = 0;
  ctx.fillStyle = INK;
  ctx.font = '600 23px "Segoe UI", sans-serif';
  ctx.fillText('Thread nine beacon gates down the ice fjord, drop supplies to the camp,', w / 2, h * 0.335);
  ctx.fillText('then put her down on the frozen strip before the fuel runs dry.', w / 2, h * 0.375);

  const cardW = 760;
  panel(ctx, w / 2 - cardW / 2, h * 0.425, cardW, 196, 0.72);
  ctx.font = '600 20px "Segoe UI", sans-serif';
  ctx.fillStyle = INK;
  const lines = [
    '← → / A D  bank and turn        ↑ ↓ / W S  climb and descend',
    'Shift / Ctrl  throttle            Space  drop supplies',
    'Hold mouse or drag  steer         C  cockpit camera · P pause · M mute',
  ];
  lines.forEach((line, i) => ctx.fillText(line, w / 2, h * 0.425 + 46 + i * 36));
  ctx.fillStyle = AMBER;
  ctx.font = '800 18px "Segoe UI", sans-serif';
  ctx.fillText(`DIFFICULTY  1 CALM DAWN · 2 POLAR NIGHT · 3 AURORA STORM   —   ${DIFFICULTIES[s.difficulty].name}`, w / 2, h * 0.425 + 168);

  const pulse = 0.72 + Math.sin(ui.now * 3.2) * 0.28;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 34px "Segoe UI", sans-serif';
  ctx.fillText('PRESS ENTER OR TAP TO FLY', w / 2, h * 0.775);
  ctx.globalAlpha = 1;
  ctx.fillStyle = DIM;
  ctx.font = '600 16px "Segoe UI", sans-serif';
  ctx.fillText('Watch the speed tape: below 74 kt she stalls. Gates sip aurora charge back into the tank.', w / 2, h * 0.825);
}

export function drawDebrief(ctx, s, view) {
  const { w, h } = view;
  ctx.fillStyle = s.phase === 'landed' ? 'rgba(3,16,18,0.46)' : 'rgba(20,6,8,0.5)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = s.phase === 'landed' ? ACCENT : RED;
  ctx.font = '900 64px "Segoe UI", sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 18;
  ctx.fillText(s.phase === 'landed' ? 'HOME ON THE ICE' : s.phase === 'ditched' ? 'DITCHED' : 'DOWN IN THE SNOW', w / 2, h * 0.24);
  ctx.shadowBlur = 0;
  ctx.fillStyle = INK;
  ctx.font = '600 24px "Segoe UI", sans-serif';
  ctx.fillText(s.message, w / 2, h * 0.305);

  const cardW = 640;
  panel(ctx, w / 2 - cardW / 2, h * 0.36, cardW, 300, 0.78);
  const rows = [
    ['Beacon gates lit', `${s.gatesHit} / ${ROUTE.gateCount}`],
    ['Best combo', `×${Math.max(1, s.bestCombo)}`],
    ['Supplies', s.crate.state === 'landed' ? `+${s.crate.score}` : s.crate.state === 'kept' ? 'never dropped' : 'lost'],
    ['Landing', s.landing ? `${s.landing.grade} +${s.landing.points}` : '—'],
    ['Hull / fuel left', `${Math.round(s.hull)}% / ${Math.round(s.fuel)}`],
    ['Sortie time', `${Math.floor(s.time / 60)}:${String(Math.floor(s.time % 60)).padStart(2, '0')}`],
  ];
  ctx.font = '600 22px "Segoe UI", sans-serif';
  rows.forEach(([label, value], i) => {
    const y = h * 0.36 + 48 + i * 40;
    ctx.fillStyle = DIM;
    ctx.textAlign = 'left';
    ctx.fillText(label, w / 2 - cardW / 2 + 44, y);
    ctx.fillStyle = INK;
    ctx.textAlign = 'right';
    ctx.fillText(value, w / 2 + cardW / 2 - 44, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = AMBER;
  ctx.font = '900 40px "Segoe UI", sans-serif';
  ctx.fillText(`SCORE ${s.score}   GRADE ${sortieGrade(s)}`, w / 2, h * 0.36 + 292 - 14);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 27px "Segoe UI", sans-serif';
  ctx.fillText('PRESS R OR ENTER TO FLY AGAIN', w / 2, h * 0.845);
}

function drawCentreCard(ctx, view, title, lines) {
  const { w, h } = view;
  ctx.fillStyle = 'rgba(3,10,20,0.55)';
  ctx.fillRect(0, 0, w, h);
  panel(ctx, w / 2 - 330, h * 0.36, 660, 150, 0.85);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 46px "Segoe UI", sans-serif';
  ctx.fillText(title, w / 2, h * 0.36 + 66);
  ctx.fillStyle = DIM;
  ctx.font = '600 20px "Segoe UI", sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, w / 2, h * 0.36 + 108 + i * 30));
}

function drawHelp(ctx, view) {
  drawCentreCard(ctx, view, 'HOW TO FLY', [
    'Bank with ← →, climb with ↑ ↓, throttle with Shift / Ctrl.',
    'Space drops the crate over the camp. C swaps the camera.',
    'Gates refill a little fuel; the ice walls do not forgive.',
  ]);
}
