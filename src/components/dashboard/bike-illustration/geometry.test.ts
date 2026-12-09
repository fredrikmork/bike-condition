import { describe, expect, it } from "vitest";
import { chainLoopPath, type Sprocket } from "./geometry";

const ring: Sprocket = { c: { x: 258, y: 246 }, r: 25, dir: -1 };
const cassette: Sprocket = { c: { x: 150, y: 230 }, r: 14, dir: -1 };
const upper: Sprocket = { c: { x: 153, y: 256 }, r: 5, dir: 1 };
const lower: Sprocket = { c: { x: 161, y: 276 }, r: 5, dir: -1 };

/** Every point the path moves or lines to, in order. */
function vertices(d: string) {
  return [...d.matchAll(/[MLA][^MLAZ]*/g)].map((m) => {
    const n = m[0].slice(1).trim().split(/\s+/).map(Number);
    return { cmd: m[0][0], x: n[n.length - 2], y: n[n.length - 1], flags: n.slice(3, 5) };
  });
}

describe("chainLoopPath", () => {
  const d = chainLoopPath([ring, cassette, upper, lower]);
  const v = vertices(d);

  it("is one closed loop wrapping every sprocket", () => {
    expect(d.endsWith("Z")).toBe(true);
    expect(v.filter((p) => p.cmd === "A")).toHaveLength(4);
  });

  it("lands each straight run on the sprocket it is heading for", () => {
    const onCircle = (p: { x: number; y: number }, s: Sprocket) =>
      Math.abs(Math.hypot(p.x - s.c.x, p.y - s.c.y) - s.r) < 0.2;
    const lines = v.filter((p) => p.cmd === "L");
    [cassette, upper, lower, ring].forEach((s, i) => {
      expect(onCircle(lines[i], s)).toBe(true);
    });
  });

  it("wraps the front of the ring and the front of the upper jockey wheel", () => {
    const arcs = v.filter((p) => p.cmd === "A");
    // The arc round the ring ends where it started: at the top run to the cassette
    expect(arcs[3].y).toBeLessThan(ring.c.y);
    // Upper jockey wheel is wrapped clockwise, so the chain sits on its front side
    expect(arcs[1].flags[1]).toBe(1);
    // Chain leaves the upper wheel on its front half
    expect(arcs[1].x).toBeGreaterThan(upper.c.x);
  });
});
