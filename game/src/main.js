// Aurora Skiff entry point: game loop, camera, particles, autopilot and the
// staged scenes used for screenshots (?shot=cover|cockpit|drop|landing).

import { newSortie, startSortie, stepFlight, dropCrate, currentObjective } from './flight-model.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { makeView, drawSky, drawTerrain } from './render-sky.js';
import { drawGates, drawCamp, drawRunway, drawCrate } from './render-scene.js';
import { drawChasePlane, drawCockpitFrame } from './render-aircraft.js';
import { drawHud, drawBriefing, drawDebrief, setBestScore } from './render-hud.js';
import { clamp } from './rng.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
document.getElementById('fallback')?.remove();

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 20261220;
let difficulty = clamp(Number(params.get('difficulty')) || 2, 1, 3) - 1;
let sortie = newSortie(seed, difficulty);
const ui = { paused: false, help: false, camera: 'chase', now: 0, muted: false };
const audio = createAudio();
let particles = [];
let best = Number(localStorage.getItem('aurora-skiff-best') || 0);
setBestScore(best);

function reset() {
  sortie = newSortie(seed, difficulty);
  particles = [];
  ui.paused = false;
}

function burst(x, y, colour, count = 46) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = 40 + Math.random() * 190;
    particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30,
      life: 0.9 + Math.random() * 0.7, age: 0, colour,
      size: 2 + Math.random() * 3.4,
    });
  }
}

function drainEvents() {
  for (const ev of sortie.events.splice(0)) {
    if (ev.type === 'gate') {
      audio.event('gate', { combo: sortie.combo });
      burst(canvas.width / 2, canvas.height * 0.42, '#7dffd4');
      if (ev.centre > 0.72) burst(canvas.width / 2, canvas.height * 0.42, '#ffe9a3', 30);
    } else if (ev.type === 'scrape') {
      audio.event('scrape');
      burst(canvas.width / 2, canvas.height * 0.78, '#eaf7ff', 16);
    } else if (ev.type !== 'stall') {
      audio.event(ev.type, ev);
    }
    if ((ev.type === 'landed' || ev.type === 'crashed' || ev.type === 'ditched') && sortie.score > best) {
      best = sortie.score;
      setBestScore(best);
      try { localStorage.setItem('aurora-skiff-best', String(best)); } catch { /* private mode */ }
    }
  }
}

const input = createInput(canvas, {
  onKey(key) {
    audio.unlock();
    if (sortie.phase === 'briefing') {
      if (key === '1' || key === '2' || key === '3') {
        difficulty = Number(key) - 1;
        reset();
      } else if (key === 'enter' || key === ' ') startSortie(sortie);
      return;
    }
    if (sortie.phase !== 'flying') {
      if (key === 'r' || key === 'enter') { reset(); startSortie(sortie); }
      return;
    }
    if (key === ' ') dropCrate(sortie);
    else if (key === 'c') ui.camera = ui.camera === 'chase' ? 'cockpit' : 'chase';
    else if (key === 'p' || key === 'escape') ui.paused = !ui.paused;
    else if (key === 'h') ui.help = !ui.help;
    else if (key === 'm') ui.muted = audio.toggleMute();
    else if (key === 'r') { reset(); startSortie(sortie); }
  },
  onPointer() {
    audio.unlock();
    if (sortie.phase === 'briefing') startSortie(sortie);
    else if (sortie.phase !== 'flying') { reset(); startSortie(sortie); }
  },
});

// --- autopilot: flies the whole route for self-tests and shot staging -----
export function autopilotInput(s) {
  const obj = currentObjective(s);
  let targetX = obj.x;
  let targetY = obj.y;
  let throttleSet = 0.72;
  if (obj.kind === 'drop') {
    targetY = 190;
    if (s.crate.state === 'loaded' && s.dist > obj.dist - 430 && Math.abs(s.x - obj.x) < 190) dropCrate(s);
  } else if (obj.kind === 'land') {
    const toTouch = Math.max(0, s.route.runway.start + 260 - s.dist);
    targetX = s.route.runway.x;
    targetY = clamp(toTouch * 0.085, 4, 240);
    throttleSet = toTouch < 900 ? 0.34 : 0.55;
    if (s.y < 26) throttleSet = 0.22;
  }
  const roll = clamp((targetX - s.x) / 150 - s.vx / 130, -1, 1);
  const pitch = clamp((targetY - s.y) / 130 - s.vy / 90, -1, 1);
  return { roll, pitch, throttleSet };
}

function stageShot(name) {
  // Deterministic staged scenes, rendered by the game's own code.
  reset();
  startSortie(sortie);
  const flyTo = (dist, camera) => {
    ui.camera = camera;
    let guard = 0;
    while (sortie.dist < dist && sortie.phase === 'flying' && guard++ < 60 * 240) {
      stepFlight(sortie, autopilotInput(sortie), 1 / 60);
      sortie.events.length = 0;
    }
  };
  if (name === 'cover') {
    flyTo(sortie.route.gates[2].dist - 430, 'chase');
    sortie.bank = -0.26;
    sortie.score = 1450; sortie.combo = 3; sortie.gatesHit = 2;
    sortie.message = 'BEACON LIT +310';
    sortie.messageUntil = sortie.time + 99;
  } else if (name === 'cockpit') {
    flyTo(sortie.route.gates[4].dist - 520, 'cockpit');
    sortie.bank = 0.28;
    sortie.score = 2680; sortie.combo = 5; sortie.gatesHit = 4;
  } else if (name === 'drop') {
    flyTo(5660, 'chase');
    sortie.y = 215;
    sortie.vy = 0;
    sortie.speed = 126;
    if (sortie.crate.state === 'loaded') dropCrate(sortie);
    for (let i = 0; i < 42; i++) stepFlight(sortie, autopilotInput(sortie), 1 / 60);
    sortie.events.length = 0;
    sortie.bank = 0.16;
    sortie.score = 3310; sortie.gatesHit = 9;
  } else if (name === 'landing') {
    flyTo(7920, 'chase');
    sortie.score = 3980; sortie.gatesHit = 9;
    sortie.message = '';
  } else if (name === 'briefing') {
    reset();
    sortie.time = 4.2;
  }
  render(0);
}

function render(dt) {
  const w = canvas.width;
  const h = canvas.height;
  const view = makeView(sortie, w, h);
  ctx.save();
  // Camera roll: the world tilts against the bank, gently.
  ctx.translate(w / 2, h / 2);
  ctx.rotate(-sortie.bank * 0.16);
  ctx.scale(1.06, 1.06);
  ctx.translate(-w / 2, -h / 2);
  if (sortie.shake > 0.02) {
    ctx.translate(Math.sin(sortie.time * 61) * sortie.shake * 5, Math.cos(sortie.time * 53) * sortie.shake * 4);
  }
  drawSky(ctx, sortie, view);
  drawTerrain(ctx, sortie, view);
  drawRunway(ctx, sortie, view);
  drawCamp(ctx, sortie, view);
  drawGates(ctx, sortie, view);
  drawCrate(ctx, sortie, view);
  ctx.restore();

  if (ui.camera === 'chase') drawChasePlane(ctx, sortie, view);
  else drawCockpitFrame(ctx, sortie, view);

  // Particles live in screen space, over the world.
  for (const p of particles) {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 130 * dt;
    ctx.globalAlpha = clamp(1 - p.age / p.life, 0, 1);
    ctx.fillStyle = p.colour;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  particles = particles.filter((p) => p.age < p.life);

  // Vignette to seat the scene.
  const vig = ctx.createRadialGradient(w / 2, h / 2, h * 0.42, w / 2, h / 2, h * 0.95);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(2,6,14,0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  if (sortie.phase === 'briefing') drawBriefing(ctx, sortie, view, ui);
  else {
    drawHud(ctx, sortie, view, ui);
    if (sortie.phase !== 'flying') drawDebrief(ctx, sortie, view);
  }
}

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  ui.now = now / 1000;
  if (!ui.paused) {
    if (sortie.phase === 'briefing') sortie.time += dt; // aurora drifts behind the title
    else if (sortie.phase === 'flying') {
      const controls = params.has('auto') ? autopilotInput(sortie) : input.read();
      // Two half-steps keep collisions honest at low frame rates.
      stepFlight(sortie, controls, dt / 2);
      stepFlight(sortie, controls, dt / 2);
      drainEvents();
    }
  }
  audio.update(sortie, sortie.phase === 'flying' && !ui.paused);
  render(dt);
  requestAnimationFrame(frame);
}

const shot = params.get('shot');
if (shot) {
  stageShot(shot);
  document.title = `shot:${shot}:${sortie.phase}:${Math.round(sortie.dist)}`;
} else {
  if (params.has('auto')) startSortie(sortie);
  requestAnimationFrame(frame);
}

// Exposed for headless self-tests.
window.__auroraSkiff = { get sortie() { return sortie; }, autopilotInput, stageShot };
