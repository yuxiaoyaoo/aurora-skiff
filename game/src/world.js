// The polar-night route: one ice fjord, nine aurora beacon gates, an ice
// camp waiting for supplies, and a frozen runway lit at the far end.
// Distances are metres along the route; lateral x and altitude y are metres
// from the fjord centreline and from the ice surface.

import { makeRng, rngRange, smoothNoise, clamp } from './rng.js';

export const ROUTE = {
  length: 9600,          // total route, metres
  gateCount: 9,
  firstGate: 900,
  gateSpacing: 560,
  campAt: 6400,          // supply-drop target centre
  dropWindow: 520,       // metres either side where a drop can score
  runwayStart: 8300,
  runwayEnd: 9350,
  ceiling: 620,          // soft altitude cap, metres
  wallX: 460,            // fjord walls close in beyond this lateral offset
};

export function fjordCentre(dist) {
  // The water channel wanders; the safe line wanders with it.
  return Math.sin(dist * 0.00042) * 150 + Math.sin(dist * 0.00113 + 1.7) * 62;
}

export function terrainHeight(dist, x) {
  // Ice shelf near the channel, rising to steep snow walls on both sides.
  const off = Math.abs(x - fjordCentre(dist));
  const shelf = 6 + smoothNoise(dist * 0.004) * 10;
  const wall = Math.pow(clamp((off - 210) / 330, 0, 1), 1.7) * 430;
  const ridge = smoothNoise(dist * 0.0016 + Math.sign(x - fjordCentre(dist)) * 40) * 90;
  return shelf + wall + (off > 210 ? ridge * clamp((off - 210) / 200, 0, 1) : 0);
}

export function buildRoute(seed, difficulty) {
  const rng = makeRng(seed);
  const gates = [];
  let gx = 0;
  let gy = 240;
  for (let i = 0; i < ROUTE.gateCount; i++) {
    const dist = ROUTE.firstGate + i * ROUTE.gateSpacing;
    // Each gate stays reachable from the previous one: bounded steps only.
    gx = clamp(gx + rngRange(rng, -190, 190), -250, 250);
    gy = clamp(gy + rngRange(rng, -120, 120), 120, 430);
    gates.push({
      index: i,
      dist,
      x: fjordCentre(dist) + gx,
      y: gy,
      radius: Math.max(52, 92 - i * 4 - difficulty * 7),
      state: 'pending', // pending | hit | missed
    });
  }
  return {
    seed,
    gates,
    camp: { dist: ROUTE.campAt, x: fjordCentre(ROUTE.campAt) - 40, y: 14 },
    runway: {
      start: ROUTE.runwayStart,
      end: ROUTE.runwayEnd,
      x: fjordCentre((ROUTE.runwayStart + ROUTE.runwayEnd) / 2),
      heading: 42,
    },
  };
}

export function objectiveAt(route, dist) {
  // What the pilot should be doing right now, for the HUD banner.
  const nextGate = route.gates.find((g) => g.state === 'pending');
  if (nextGate && dist < ROUTE.campAt - ROUTE.dropWindow) {
    return { kind: 'gate', label: `BEACON GATE ${nextGate.index + 1} OF ${ROUTE.gateCount}`, dist: nextGate.dist, x: nextGate.x, y: nextGate.y };
  }
  if (dist < ROUTE.campAt + ROUTE.dropWindow) {
    return { kind: 'drop', label: 'DROP SUPPLIES ON THE ICE CAMP', dist: route.camp.dist, x: route.camp.x, y: route.camp.y };
  }
  return { kind: 'land', label: 'LAND ON THE ICE RUNWAY', dist: route.runway.start + 260, x: route.runway.x, y: 0 };
}
