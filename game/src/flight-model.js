// Flight model and sortie rules. Pure simulation: no canvas, no DOM, so the
// autopilot self-test can fly a whole route headlessly in Node.

import { ROUTE, buildRoute, terrainHeight, objectiveAt } from './world.js';
import { clamp, damp, smoothNoise } from './rng.js';

export const DIFFICULTIES = [
  { name: 'CALM DAWN', wind: 0.35, fuel: 118, gateBonus: 1 },
  { name: 'POLAR NIGHT', wind: 0.7, fuel: 100, gateBonus: 1.25 },
  { name: 'AURORA STORM', wind: 1.15, fuel: 88, gateBonus: 1.6 },
];

export function newSortie(seed = 20261220, difficulty = 1) {
  const route = buildRoute(seed, difficulty);
  return {
    phase: 'briefing', // briefing | flying | landed | crashed | ditched
    route,
    difficulty,
    time: 0,
    dist: 0,
    x: 0,
    y: 265,
    vx: 0,
    vy: 0,
    speed: 118,        // knots
    throttle: 0.62,
    bank: 0,           // radians, + right
    pitch: 0,          // radians, + nose up
    heading: 42,
    hull: 100,
    fuel: DIFFICULTIES[difficulty].fuel,
    score: 0,
    combo: 0,
    bestCombo: 0,
    gatesHit: 0,
    crate: { state: 'loaded', x: 0, y: 0, dist: 0, vy: 0, score: 0 },
    landing: null,
    shake: 0,
    stall: false,
    message: '',
    messageUntil: 0,
    events: [],
  };
}

function say(s, text, seconds = 2.6) {
  s.message = text;
  s.messageUntil = s.time + seconds;
}

export function startSortie(s) {
  if (s.phase === 'briefing') {
    s.phase = 'flying';
    say(s, 'AURORA SKIFF AWAY — FOLLOW THE BEACON GATES', 3.4);
    s.events.push({ type: 'start' });
  }
}

export function dropCrate(s) {
  if (s.phase !== 'flying' || s.crate.state !== 'loaded') return false;
  s.crate = { state: 'falling', x: s.x, y: s.y, dist: s.dist, vy: s.vy, score: 0 };
  s.events.push({ type: 'drop' });
  say(s, 'SUPPLIES AWAY — PARACHUTE OPEN', 2.2);
  return true;
}

export function stepFlight(s, input, dt) {
  if (s.phase !== 'flying') return s;
  const diff = DIFFICULTIES[s.difficulty];
  s.time += dt;

  // --- controls: bank to turn, pitch to climb, throttle for energy -------
  const rollIn = clamp(input.roll || 0, -1, 1);
  const pitchIn = clamp(input.pitch || 0, -1, 1);
  if (input.throttleDelta) s.throttle = clamp(s.throttle + input.throttleDelta * dt, 0, 1);
  if (input.throttleSet !== undefined) s.throttle = clamp(input.throttleSet, 0, 1);

  const authority = clamp(s.speed / 130, 0.45, 1.15); // controls bite with speed
  s.bank = damp(s.bank, rollIn * 0.92, 3.4 * authority, dt);
  s.pitch = damp(s.pitch, pitchIn * 0.42, 3.0 * authority, dt);

  // --- energy: throttle pushes, drag and climbing bleed speed ------------
  const targetSpeed = 52 + s.throttle * 128 - Math.sin(s.pitch) * 46;
  s.speed = damp(s.speed, targetSpeed, 0.55, dt);
  s.stall = s.speed < 74;
  if (s.stall) s.events.push({ type: 'stall' });

  const forward = s.speed * 0.514; // knots -> m/s along the route
  s.dist += forward * dt;

  // --- lateral and vertical motion with inertia and aurora-storm gusts ---
  const gust = (smoothNoise(s.time * 0.55) - 0.5) * 2 * diff.wind;
  const gustLift = (smoothNoise(s.time * 0.8 + 90) - 0.5) * 2 * diff.wind;
  s.vx = damp(s.vx, Math.sin(s.bank) * s.speed * 0.62 + gust * 16, 1.7, dt);
  const climb = Math.sin(s.pitch) * s.speed * 0.52 + gustLift * 7 - (s.stall ? 13 : 0);
  s.vy = damp(s.vy, climb, 1.9, dt);
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  s.heading = 42 + s.bank * 38 + Math.sin(s.dist * 0.00042) * 9;
  s.shake = Math.max(0, s.shake - dt * 2.2) + Math.abs(gust) * 0.012;

  if (s.y > ROUTE.ceiling) { s.y = ROUTE.ceiling; s.vy = Math.min(s.vy, 0); }
  s.x = clamp(s.x, -ROUTE.wallX - 130, ROUTE.wallX + 130);

  // --- fuel: full throttle drinks, gates sip aurora charge back ----------
  s.fuel -= dt * (0.32 + s.throttle * s.throttle * 0.95);
  if (s.fuel <= 0) {
    s.fuel = 0;
    s.throttle = Math.min(s.throttle, 0.18);
    if (s.speed < 70 && s.y < 60) return finish(s, 'ditched', 'OUT OF FUEL — DITCHED ON THE ICE');
  }

  // --- terrain: scraping snow costs hull, hard impact ends the sortie ----
  const ground = terrainHeight(s.dist, s.x);
  const onRunway = s.dist > ROUTE.runwayStart - 60 && s.dist < ROUTE.runwayEnd + 240
    && Math.abs(s.x - s.route.runway.x) < 58;
  if (s.y <= ground + 4 && !onRunway) {
    const impact = -s.vy;
    s.y = ground + 4;
    if (impact > 17 || s.speed > 168) return finish(s, 'crashed', 'HARD IMPACT WITH THE FJORD WALL');
    s.hull -= dt * (10 + Math.max(0, impact) * 1.6);
    s.vy = Math.abs(s.vy) * 0.35 + 5;
    s.shake = Math.min(1, s.shake + 0.5);
    s.events.push({ type: 'scrape' });
    if (s.hull <= 0) return finish(s, 'crashed', 'HULL GAVE UP AGAINST THE SNOW');
    say(s, 'SCRAPING THE SNOW — CLIMB!', 1.6);
  }

  // --- beacon gates -------------------------------------------------------
  for (const gate of s.route.gates) {
    if (gate.state !== 'pending') continue;
    if (s.dist >= gate.dist) {
      const off = Math.hypot(s.x - gate.x, s.y - gate.y);
      if (off <= gate.radius) {
        gate.state = 'hit';
        s.gatesHit++;
        s.combo++;
        s.bestCombo = Math.max(s.bestCombo, s.combo);
        const centre = 1 - off / gate.radius;
        const points = Math.round((120 + centre * 130) * (1 + (s.combo - 1) * 0.25) * diff.gateBonus);
        s.score += points;
        s.fuel = Math.min(DIFFICULTIES[s.difficulty].fuel + 18, s.fuel + 5);
        s.events.push({ type: 'gate', points, centre });
        say(s, centre > 0.72 ? `DEAD CENTRE +${points}` : `BEACON LIT +${points}`, 2.0);
      } else {
        gate.state = 'missed';
        s.combo = 0;
        s.events.push({ type: 'miss' });
        say(s, 'BEACON MISSED — COMBO LOST', 2.0);
      }
    }
    break; // gates are judged in route order
  }

  // --- supply crate under its parachute ----------------------------------
  const crate = s.crate;
  if (crate.state === 'falling') {
    crate.vy = damp(crate.vy, -11, 1.4, dt);
    crate.y += crate.vy * dt;
    crate.dist += forward * 0.32 * dt;
    crate.x += (s.route.camp.x - crate.x) * 0.02 * dt; // faint beacon homing
    if (crate.y <= terrainHeight(crate.dist, crate.x) + 2) {
      crate.state = 'landed';
      const off = Math.hypot(crate.x - s.route.camp.x, (crate.dist - s.route.camp.dist) * 0.8);
      crate.score = off < 60 ? 650 : off < 150 ? 420 : off < 300 ? 220 : off < 520 ? 90 : 0;
      s.score += crate.score;
      s.events.push({ type: 'crate', points: crate.score, off });
      say(s, crate.score >= 420 ? `SUPPLIES ON THE PAD +${crate.score}` : crate.score > 0 ? `SUPPLIES RECOVERED +${crate.score}` : 'SUPPLIES LOST IN THE SNOW', 3.0);
    }
  } else if (crate.state === 'loaded' && s.dist > ROUTE.campAt + ROUTE.dropWindow + 260) {
    crate.state = 'kept';
    say(s, 'THE CAMP GOT NOTHING TONIGHT', 2.6);
  }

  // --- landing on the ice runway ------------------------------------------
  if (onRunway && s.y <= 9) {
    const sink = -s.vy;
    const centreOff = Math.abs(s.x - s.route.runway.x);
    if (sink > 15 || s.speed > 158) return finish(s, 'crashed', 'TOO FAST, TOO STEEP — THROUGH THE ICE');
    const grade = sink < 4 && centreOff < 18 && s.speed < 118 ? 'GREASED IT'
      : sink < 8 && centreOff < 34 ? 'FIRM BUT FAIR' : 'BOUNCED IT IN';
    const points = grade === 'GREASED IT' ? 900 : grade === 'FIRM BUT FAIR' ? 620 : 360;
    s.landing = { grade, points, sink, centreOff };
    s.score += points;
    return finish(s, 'landed', `${grade} — HOME ON THE ICE`);
  }
  if (s.dist > ROUTE.length + 500) {
    return finish(s, s.y < 40 ? 'ditched' : 'crashed', 'PAST THE STRIP — NOWHERE LEFT TO LAND');
  }
  return s;
}

function finish(s, phase, text) {
  s.phase = phase;
  s.message = text;
  s.messageUntil = s.time + 99;
  if (phase === 'landed') {
    s.score += Math.round(s.hull * 4 + s.fuel * 3 + Math.max(0, 420 - s.time) * 2);
  }
  s.events.push({ type: phase });
  return s;
}

export function sortieGrade(s) {
  if (s.phase !== 'landed') return '—';
  if (s.score >= 5600) return 'S';
  if (s.score >= 4500) return 'A';
  if (s.score >= 3400) return 'B';
  if (s.score >= 2200) return 'C';
  return 'D';
}

export function currentObjective(s) {
  return objectiveAt(s.route, s.dist);
}
