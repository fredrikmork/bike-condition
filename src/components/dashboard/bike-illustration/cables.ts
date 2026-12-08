import { add, type BikeGeometry, lerp, mul, type Pt, polar, sub, unit, xy } from "./geometry";

/**
 * Cable and hose routing, modelled on how a modern bike is actually built:
 *
 * - Housings leave the cockpit from under the bar tape (or the flat-bar lever)
 *   just ahead of the stem and sweep forward in a smooth loop in front of the
 *   head tube before ducking into ports on the frame.
 * - Shifting runs inside the down tube, under the bottom bracket and through
 *   the chainstay, leaves near the rear dropout and swings round behind the
 *   axle into the back of the rear derailleur. A front derailleur gets its
 *   cable from a port at the base of the seat tube.
 * - Rim brakes: the front housing makes a short loop down to the caliper on
 *   the fork crown; the rear runs inside the top tube, through the seat
 *   cluster and down the seatstay, popping out just above the bridge caliper.
 * - Every port sits on a tube's surface and every exposed run is kept short,
 *   so nothing floats beside the frame.
 *
 * Only wearing cables are routed. Electronic shifting and hydraulic disc
 * brakes have nothing to replace on a distance interval, so the illustration
 * draws no cables for them.
 *
 * Each route is split into what you can see (`exposed`) and the run hidden
 * inside the frame (`internal`), which the illustration only reveals — as an
 * x-ray dashed line — while the cable is highlighted.
 */

export interface CableRoute {
  exposed: string;
  internal: string;
  /** Holes in the frame the cable passes through */
  ports: Pt[];
  /** Where a wear pin sits */
  anchor: Pt;
}

export interface CableRoutes {
  shifter: CableRoute;
  rimBrake: CableRoute;
  /** Rear derailleur barrel adjuster, where the shift housing ends */
  rdBarrel: Pt;
  /** Front derailleur cage, when the bike runs a double */
  frontDerailleur: Pt | null;
}

interface RouteInput {
  frontRimMount: Pt;
  rearRimMount: Pt;
}

const M = (p: Pt) => `M ${xy(p)}`;
const L = (p: Pt) => `L ${xy(p)}`;
const C = (a: Pt, b: Pt, p: Pt) => `C ${xy(a)} ${xy(b)} ${xy(p)}`;
const Q = (a: Pt, p: Pt) => `Q ${xy(a)} ${xy(p)}`;

export function routeCables(g: BikeGeometry, input: RouteInput): CableRoutes {
  const { ra, bb, seatTop, headTop, headBottom: hb, stemEnd: s } = g;
  // Ports sit on the tube's surface, not floating beside it
  const skin = g.frameW / 2;

  // Where housings leave the bars: under the tape just ahead of the stem clamp
  const exit = add(
    s,
    g.cockpit === "flat" ? { x: 5, y: 3 } : g.cockpit === "aero" ? { x: 5, y: 4 } : { x: 6, y: 4 }
  );

  /** A point on a tube, `off` out from its centreline on the side `normal` faces */
  const onTube = (from: Pt, to: Pt, t: number, off: number, side: "up" | "down") => {
    const d = unit(sub(to, from));
    const n0 = { x: -d.y, y: d.x };
    const n = (side === "down") === n0.y > 0 ? n0 : mul(n0, -1);
    return add(lerp(from, to, t), mul(n, off));
  };
  const onDownTube = (t: number, off = skin) => onTube(hb, bb, t, off, "down");
  const onTopTube = (t: number, off = skin) => onTube(headTop, seatTop, t, off, "up");
  const onChainstay = (t: number, off = skin) => onTube(bb, ra, t, off, "up");
  const onSeatstay = (t: number, off = skin) => onTube(seatTop, ra, t, off, "up");

  // Front face of the head tube, where modern frames put their cable ports
  const ht = unit(sub(hb, headTop));
  const htFwd = ht.y > 0 ? { x: ht.y, y: -ht.x } : { x: -ht.y, y: ht.x };
  const onHeadTube = (t: number) => add(lerp(headTop, hb, t), mul(htFwd, skin));

  /**
   * A housing that drops off the bar and swings into `port` from the front.
   * It bulges `bulge` ahead of the port, so it stays in front of the head tube
   * instead of cutting across it, and lower ports bulge further so the
   * housings nest instead of crossing.
   */
  const housing = (from: Pt, port: Pt, bulge: number) =>
    `${M(from)} ${C(add(from, { x: bulge * 0.45, y: bulge * 0.55 }), add(port, mul(htFwd, bulge)), port)}`;

  // ── Shifting ──────────────────────────────────────────────────────────────
  // Into the head tube low on its front face and down inside the down tube,
  // under the bottom bracket, out of the chainstay's underside just ahead of
  // the dropout.
  const htShiftPort = onHeadTube(0.72);
  const csPort = onTube(bb, ra, 0.84, skin, "down");
  const rdBarrel = add(ra, { x: -13, y: 12 });
  const hasFront = g.innerRingR > 0;
  const frontDerailleur = hasFront ? polar(bb, g.ringR + 5, -104) : null;
  const stPort = add(lerp(bb, seatTop, 0.14), { x: skin, y: 0 });

  const shifterExposed = [
    housing(exit, htShiftPort, 15),
    // Out of the stay and down in a short sweep into the barrel adjuster
    `${M(csPort)} ${C(add(csPort, { x: -4, y: 6 }), add(rdBarrel, { x: 7, y: -1 }), rdBarrel)}`,
    frontDerailleur
      ? `${M(stPort)} ${Q(add(stPort, { x: 1, y: -6 }), add(frontDerailleur, { x: -2, y: 3 }))}`
      : "",
  ].join(" ");
  const shifterInternal = `${M(htShiftPort)} ${Q(hb, onDownTube(0.1, 0))} ${L(onDownTube(0.94, 0))} ${Q(bb, onChainstay(0.12, 0))} ${L(csPort)}${
    frontDerailleur ? ` ${M(onDownTube(0.94, 0))} ${Q(add(bb, { x: -4, y: -2 }), stPort)}` : ""
  }`;

  // ── Rim brakes ─────────────────────────────────────────────────────────────
  // Rear: into the head tube high on its front face, back through the top
  // tube and seat cluster, down inside the seatstay and out right above the
  // bridge caliper. Front: a short loop down to the caliper on the fork crown.
  const htBrakePort = onHeadTube(0.3);
  const mount = input.rearRimMount;
  const mountT =
    Math.hypot(mount.x - seatTop.x, mount.y - seatTop.y) /
    Math.hypot(ra.x - seatTop.x, ra.y - seatTop.y);
  const ssPort = onTube(seatTop, ra, Math.max(0.06, mountT - 0.04), skin * 0.5, "down");
  const frontCaliperTop = add(input.frontRimMount, { x: 3, y: -2 });
  const rimExposed = [
    housing(add(exit, { x: 1, y: 1 }), frontCaliperTop, 19),
    housing(add(exit, { x: -1, y: 0 }), htBrakePort, 10),
    `${M(ssPort)} ${L(mount)}`,
  ].join(" ");
  const rimInternal = `${M(htBrakePort)} ${Q(headTop, onTopTube(0.08, 0))} ${L(onTopTube(0.97, 0))} ${Q(seatTop, onSeatstay(0.08, 0))} ${L(ssPort)}`;

  return {
    shifter: {
      exposed: shifterExposed,
      internal: shifterInternal,
      ports: [htShiftPort, csPort, ...(frontDerailleur ? [stPort] : [])],
      anchor: csPort,
    },
    rimBrake: {
      exposed: rimExposed,
      internal: rimInternal,
      ports: [htBrakePort, ssPort],
      anchor: ssPort,
    },
    rdBarrel,
    frontDerailleur,
  };
}
