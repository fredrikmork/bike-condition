import type { BikeVisualKind } from "@/lib/bikes/visual";

/**
 * Side-view geometry for each bike kind, in the illustration's 560×340
 * viewBox. Drive side faces the viewer, front wheel on the right. Proportions
 * follow real frames closely enough that each kind reads at a glance: a road
 * bike's long low stem and drop bar, an MTB's slack sloping frame and big
 * knobbly tyres, a TT bike's steep seat tube, deep rims and aero bars.
 */

export interface Pt {
  x: number;
  y: number;
}

export type Cockpit = "drop" | "flare" | "aero" | "flat";

export interface BikeGeometry {
  /** Rear and front axle, bottom bracket */
  ra: Pt;
  fa: Pt;
  bb: Pt;
  /** Top of the seat tube — where top tube and seat stays meet */
  seatTop: Pt;
  headTop: Pt;
  headBottom: Pt;
  /** Saddle centre */
  saddle: Pt;
  /** Bar clamp at the end of the stem */
  stemEnd: Pt;
  /** Outer tyre radius, tyre casing width and rim depth */
  wheelR: number;
  tyreW: number;
  rimDepth: number;
  frameW: number;
  cockpit: Cockpit;
  suspension: boolean;
  /** Big outer ring, and a small inner ring for doubles (0 for 1×) */
  ringR: number;
  innerRingR: number;
  rotorR: number;
  knobby: boolean;
  rearDisc: boolean;
  fenders: boolean;
  battery: boolean;
  dropper: boolean;
}

const ROAD: BikeGeometry = {
  ra: { x: 150, y: 230 },
  fa: { x: 392, y: 230 },
  bb: { x: 258, y: 246 },
  seatTop: { x: 224, y: 128 },
  headTop: { x: 352, y: 114 },
  headBottom: { x: 362, y: 148 },
  saddle: { x: 210, y: 81 },
  stemEnd: { x: 378, y: 108 },
  wheelR: 80,
  tyreW: 5,
  rimDepth: 10,
  frameW: 7,
  cockpit: "drop",
  suspension: false,
  ringR: 25,
  innerRingR: 18,
  rotorR: 17,
  knobby: false,
  rearDisc: false,
  fenders: false,
  battery: false,
  dropper: false,
};

const GEOMETRY: Record<BikeVisualKind, BikeGeometry> = {
  road: ROAD,
  gravel: {
    ...ROAD,
    ra: { x: 146, y: 230 },
    fa: { x: 396, y: 230 },
    bb: { x: 258, y: 248 },
    seatTop: { x: 226, y: 132 },
    headTop: { x: 350, y: 110 },
    headBottom: { x: 361, y: 148 },
    saddle: { x: 212, y: 84 },
    stemEnd: { x: 374, y: 104 },
    wheelR: 81,
    tyreW: 9,
    rimDepth: 8,
    cockpit: "flare",
    ringR: 23,
    innerRingR: 0,
    rotorR: 18,
    knobby: true,
  },
  tt: {
    ...ROAD,
    ra: { x: 152, y: 232 },
    fa: { x: 392, y: 232 },
    bb: { x: 262, y: 248 },
    seatTop: { x: 238, y: 134 },
    headTop: { x: 350, y: 132 },
    headBottom: { x: 357, y: 156 },
    saddle: { x: 226, y: 86 },
    stemEnd: { x: 364, y: 128 },
    wheelR: 78,
    rimDepth: 20,
    frameW: 9,
    cockpit: "aero",
    ringR: 27,
    innerRingR: 0,
    rearDisc: true,
  },
  mtb: {
    ...ROAD,
    ra: { x: 142, y: 226 },
    fa: { x: 410, y: 226 },
    bb: { x: 262, y: 240 },
    seatTop: { x: 232, y: 150 },
    headTop: { x: 350, y: 110 },
    headBottom: { x: 362, y: 146 },
    saddle: { x: 207, y: 84 },
    stemEnd: { x: 364, y: 100 },
    wheelR: 84,
    tyreW: 12,
    rimDepth: 7,
    frameW: 9,
    cockpit: "flat",
    suspension: true,
    ringR: 19,
    innerRingR: 0,
    rotorR: 21,
    knobby: true,
    dropper: true,
  },
  hybrid: {
    ...ROAD,
    ra: { x: 148, y: 230 },
    fa: { x: 398, y: 230 },
    bb: { x: 258, y: 246 },
    seatTop: { x: 228, y: 134 },
    headTop: { x: 354, y: 104 },
    headBottom: { x: 364, y: 144 },
    saddle: { x: 214, y: 86 },
    stemEnd: { x: 366, y: 88 },
    tyreW: 8,
    rimDepth: 8,
    cockpit: "flat",
    innerRingR: 0,
    ringR: 22,
    fenders: true,
  },
  ebike: {
    ...ROAD,
    ra: { x: 148, y: 230 },
    fa: { x: 398, y: 230 },
    bb: { x: 258, y: 246 },
    seatTop: { x: 228, y: 134 },
    headTop: { x: 354, y: 104 },
    headBottom: { x: 364, y: 144 },
    saddle: { x: 214, y: 86 },
    stemEnd: { x: 366, y: 88 },
    tyreW: 9,
    rimDepth: 8,
    frameW: 10,
    cockpit: "flat",
    innerRingR: 0,
    ringR: 17,
    fenders: true,
    battery: true,
  },
};

export function getGeometry(kind: BikeVisualKind): BikeGeometry {
  return GEOMETRY[kind];
}

// ── Small vector helpers ────────────────────────────────────────────────────

export const add = (a: Pt, b: Pt): Pt => ({ x: a.x + b.x, y: a.y + b.y });
export const sub = (a: Pt, b: Pt): Pt => ({ x: a.x - b.x, y: a.y - b.y });
export const mul = (a: Pt, k: number): Pt => ({ x: a.x * k, y: a.y * k });
export const len = (a: Pt): number => Math.hypot(a.x, a.y);
export const unit = (a: Pt): Pt => mul(a, 1 / (len(a) || 1));
export const lerp = (a: Pt, b: Pt, t: number): Pt => add(a, mul(sub(b, a), t));
export const polar = (c: Pt, r: number, deg: number): Pt => ({
  x: c.x + r * Math.cos((deg * Math.PI) / 180),
  y: c.y + r * Math.sin((deg * Math.PI) / 180),
});
export const angleOf = (a: Pt): number => (Math.atan2(a.y, a.x) * 180) / Math.PI;

/** Round for compact path strings */
const r1 = (n: number) => Math.round(n * 10) / 10;
export const xy = (p: Pt) => `${r1(p.x)} ${r1(p.y)}`;

/** Arc path along a circle from one angle to another (degrees, clockwise). */
export function arcPath(c: Pt, r: number, fromDeg: number, toDeg: number): string {
  const a = polar(c, r, fromDeg);
  const b = polar(c, r, toDeg);
  const sweep = (((toDeg - fromDeg) % 360) + 360) % 360;
  return `M ${xy(a)} A ${r} ${r} 0 ${sweep > 180 ? 1 : 0} 1 ${xy(b)}`;
}

/** Tangent-laced spokes from hub flange to rim, as one path. */
export function spokesPath(c: Pt, hubR: number, rimR: number, count: number): string {
  const parts: string[] = [];
  for (let i = 0; i < count; i++) {
    const deg = (360 / count) * i;
    const lace = i % 2 === 0 ? 28 : -28;
    parts.push(`M ${xy(polar(c, hubR, deg + lace))} L ${xy(polar(c, rimR, deg))}`);
  }
  return parts.join(" ");
}

/** Points where the chain leaves the chainring and the cassette, plus the derailleur. */
export function drivetrainPoints(g: BikeGeometry) {
  const cogR = g.cockpit === "flat" ? 17 : 14;
  const upper = add(g.ra, { x: 3, y: 26 });
  const lower = add(g.ra, { x: 11, y: 46 });
  const pedal = polar(g.bb, 40, 62);
  return { cogR, upper, lower, pedal };
}

/**
 * A sprocket a belt or chain wraps. `dir` is the way the chain travels round
 * it on screen: 1 clockwise, -1 anticlockwise (y points down).
 */
export interface Sprocket {
  c: Pt;
  r: number;
  dir: 1 | -1;
}

/** Velocity direction of a point travelling round a sprocket. */
const travel = (s: Sprocket, p: Pt): Pt => mul({ x: -(p.y - s.c.y), y: p.x - s.c.x }, s.dir);

/**
 * The straight run of chain leaving sprocket `a` and landing on sprocket `b`:
 * of the four common tangents, the one whose ends move the way the chain does
 * round both sprockets.
 */
function chainRun(a: Sprocket, b: Sprocket): [Pt, Pt] {
  const d = sub(b.c, a.c);
  const L = len(d);
  const u = unit(d);
  const perp = { x: -u.y, y: u.x };
  for (const k of [1, -1]) {
    // k = 1: both ends on the same side (outer tangent); -1: crossing (inner)
    const c = (a.r - k * b.r) / L;
    if (Math.abs(c) > 1) continue;
    const s0 = Math.sqrt(1 - c * c);
    for (const s of [s0, -s0]) {
      const n = add(mul(u, c), mul(perp, s));
      const p1 = add(a.c, mul(n, a.r));
      const p2 = add(b.c, mul(n, k * b.r));
      const t = sub(p2, p1);
      const dot1 = t.x * travel(a, p1).x + t.y * travel(a, p1).y;
      const dot2 = t.x * travel(b, p2).x + t.y * travel(b, p2).y;
      if (dot1 > 0 && dot2 > 0) return [p1, p2];
    }
  }
  return [a.c, b.c];
}

/**
 * A closed chain loop round `sprockets` in order: straight runs tangent to
 * each sprocket, joined by arcs wrapping the side the chain really sits on.
 */
export function chainLoopPath(sprockets: Sprocket[]): string {
  const runs = sprockets.map((s, i) => chainRun(s, sprockets[(i + 1) % sprockets.length]));
  const parts = [`M ${xy(runs[0][0])}`];
  runs.forEach((run, i) => {
    const next = sprockets[(i + 1) % sprockets.length];
    const leave = runs[(i + 1) % runs.length][0];
    parts.push(`L ${xy(run[1])}`);
    // Angle swept from landing to leaving, in the direction of travel
    const a0 = Math.atan2(run[1].y - next.c.y, run[1].x - next.c.x);
    const a1 = Math.atan2(leave.y - next.c.y, leave.x - next.c.x);
    let sweep = (a1 - a0) * next.dir;
    while (sweep < 0) sweep += 2 * Math.PI;
    const large = sweep > Math.PI ? 1 : 0;
    parts.push(`A ${r1(next.r)} ${r1(next.r)} 0 ${large} ${next.dir === 1 ? 1 : 0} ${xy(leave)}`);
  });
  return `${parts.join(" ")} Z`;
}
