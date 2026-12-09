"use client";

import { createContext, type ReactNode, useContext, useId, useMemo } from "react";
import { type BikePartKey, type BikeVisual, partKeysForType } from "@/lib/bikes/visual";
import { isContainerType } from "@/lib/components/containers";
import { useBikeStore } from "@/lib/stores/bike-store";
import type { Component } from "@/lib/supabase/types";
import { cn } from "@/lib/utils";
import { calculateComponentWear, type WearStatus } from "@/lib/wear/calculator";
import { type CableRoute, routeCables } from "./cables";
import {
  add,
  angleOf,
  arcPath,
  type BikeGeometry,
  drivetrainPoints,
  getGeometry,
  lerp,
  mul,
  type Pt,
  polar,
  spokesPath,
  sub,
  unit,
  xy,
} from "./geometry";

// ── Part registry ───────────────────────────────────────────────────────────

interface PartInfo {
  components: Component[];
  /** Worst wear among the components drawn here; null for containers */
  status: WearStatus | null;
}

interface PartsContextValue {
  parts: Map<string, PartInfo>;
  hovered: readonly string[];
  enter: (key: BikePartKey) => void;
  leave: () => void;
  select: (key: BikePartKey) => void;
}

const PartsContext = createContext<PartsContextValue | null>(null);

function usePartsContext() {
  const ctx = useContext(PartsContext);
  if (!ctx) throw new Error("Part must be rendered inside BikeIllustration");
  return ctx;
}

const STATUS_RANK: Record<WearStatus, number> = { healthy: 0, warning: 1, critical: 2 };

/** The drawing key a component itself is painted on (containers paint their rim). */
function ownKeys(type: string): string[] {
  return isContainerType(type) ? [type] : partKeysForType(type);
}

function buildParts(components: Component[]): Map<string, PartInfo> {
  const parts = new Map<string, PartInfo>();
  for (const c of components) {
    const status = isContainerType(c.type) ? null : calculateComponentWear(c).status;
    for (const key of ownKeys(c.type)) {
      const info = parts.get(key) ?? { components: [], status: null };
      info.components.push(c);
      if (status && (!info.status || STATUS_RANK[status] > STATUS_RANK[info.status])) {
        info.status = status;
      }
      parts.set(key, info);
    }
  }
  return parts;
}

function partColor(info: PartInfo | undefined, active: boolean): string {
  if (!info) return "var(--bike-structure)";
  if (info.status === "critical") return "var(--status-critical)";
  if (info.status === "warning") return "var(--status-warning)";
  if (active) return info.status ? "var(--status-healthy)" : "var(--bike-highlight)";
  // Rims and hubs carry no wear — keep them dark so the wearing parts stand out
  return info.status ? "var(--bike-part)" : "var(--bike-structure)";
}

interface PartProps {
  k: BikePartKey;
  label: string;
  children: ReactNode;
  /** Generous invisible target for thin parts — strokes are hard to hover */
  hit?: ReactNode;
}

/**
 * One highlightable piece of the bike. Untracked parts are drawn as plain
 * structure; tracked ones take their wear colour, react to the pointer and
 * light up when their row in the component list is hovered.
 */
function Part({ k, label, children, hit }: PartProps) {
  const { parts, hovered, enter, leave, select } = usePartsContext();
  const info = parts.get(k);
  const active = hovered.includes(k);

  if (!info) {
    return (
      <g className="bike-dim bike-static" style={{ color: partColor(undefined, false) }}>
        {children}
      </g>
    );
  }

  return (
    // biome-ignore lint/a11y/useSemanticElements: an SVG group cannot be a <button>
    <g
      className="bike-dim bike-part"
      data-active={active}
      data-status={info.status ?? "none"}
      style={{ color: partColor(info, active) }}
      role="button"
      tabIndex={0}
      aria-label={label}
      onPointerEnter={() => enter(k)}
      onPointerLeave={leave}
      onFocus={() => enter(k)}
      onBlur={leave}
      onClick={() => select(k)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          select(k);
        }
      }}
    >
      {children}
      {hit && <g className="bike-hit">{hit}</g>}
    </g>
  );
}

/** Decorative layer: frame, saddle, bars. Never intercepts the pointer. */
function Static({ children, className }: { children: ReactNode; className?: string }) {
  return <g className={cn("bike-dim bike-static", className)}>{children}</g>;
}

// ── Sub-drawings ────────────────────────────────────────────────────────────

function Wheel({ g, c, side }: { g: BikeGeometry; c: Pt; side: "front" | "rear" }) {
  const R = g.wheelR;
  const rimOuter = R - g.tyreW;
  const rimMid = rimOuter - g.rimDepth / 2;
  const rimInner = rimOuter - g.rimDepth;
  const solidDisc = side === "rear" && g.rearDisc;
  const tyreKey = side === "front" ? "tire_front" : "tire_rear";
  const tubeKey = side === "front" ? "inner_tube_front" : "inner_tube_rear";
  const wheelKey = side === "front" ? "wheel_front" : "wheel_rear";
  const sideLabel = side === "front" ? "Front" : "Rear";

  return (
    <>
      <Part
        k={wheelKey}
        label={`${sideLabel} wheel`}
        hit={<circle cx={c.x} cy={c.y} r={rimOuter} className="bike-hit-fill" />}
      >
        {solidDisc ? (
          <circle cx={c.x} cy={c.y} r={rimOuter} fill="url(#bike-disc)" stroke="none" />
        ) : (
          <>
            <path
              d={spokesPath(c, 5, rimInner, g.rimDepth > 14 ? 20 : 28)}
              stroke="currentColor"
              strokeWidth={0.7}
              opacity={0.55}
            />
            <circle
              cx={c.x}
              cy={c.y}
              r={rimMid}
              fill="none"
              stroke="currentColor"
              strokeWidth={g.rimDepth}
              opacity={0.9}
            />
            <circle
              cx={c.x}
              cy={c.y}
              r={rimInner + 0.6}
              fill="none"
              stroke="var(--bike-bg)"
              strokeWidth={0.8}
              opacity={0.5}
            />
          </>
        )}
        <circle cx={c.x} cy={c.y} r={5.5} fill="currentColor" />
        <circle cx={c.x} cy={c.y} r={2} fill="var(--bike-bg)" />
      </Part>

      <Part
        k={tyreKey}
        label={`${sideLabel} tyre`}
        hit={
          <circle
            cx={c.x}
            cy={c.y}
            r={R - g.tyreW / 2}
            strokeWidth={g.tyreW + 6}
            className="bike-hit-stroke"
          />
        }
      >
        <circle
          cx={c.x}
          cy={c.y}
          r={R - g.tyreW / 2}
          fill="none"
          stroke="currentColor"
          strokeWidth={g.tyreW}
        />
        {g.knobby ? (
          <circle
            cx={c.x}
            cy={c.y}
            r={R + 0.6}
            fill="none"
            stroke="currentColor"
            strokeWidth={2.6}
            strokeDasharray="2.4 2.6"
          />
        ) : (
          <circle
            cx={c.x}
            cy={c.y}
            r={R - g.tyreW / 2}
            fill="none"
            stroke="var(--bike-bg)"
            strokeWidth={0.6}
            opacity={0.35}
          />
        )}
      </Part>

      <Part
        k={tubeKey}
        label={`${sideLabel} inner tube`}
        hit={
          <circle cx={c.x} cy={c.y} r={rimOuter - 1} strokeWidth={5} className="bike-hit-stroke" />
        }
      >
        <circle
          cx={c.x}
          cy={c.y}
          r={rimOuter - 1}
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          strokeDasharray="5 3.5"
        />
      </Part>
    </>
  );
}

function Rotor({ c, r, k, label }: { c: Pt; r: number; k: BikePartKey; label: string }) {
  const arms = Array.from({ length: 6 }, (_, i) => i * 60);
  return (
    <Part
      k={k}
      label={label}
      hit={<circle cx={c.x} cy={c.y} r={r + 2} className="bike-hit-fill" />}
    >
      <circle cx={c.x} cy={c.y} r={r} fill="none" stroke="currentColor" strokeWidth={2.8} />
      <circle
        cx={c.x}
        cy={c.y}
        r={r - 3.4}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.4}
        strokeDasharray="1.2 2.2"
      />
      <path
        d={arms
          .map((a) => `M ${xy(polar(c, 4.5, a))} L ${xy(polar(c, r - 4.5, a + 18))}`)
          .join(" ")}
        stroke="currentColor"
        strokeWidth={1.6}
      />
    </Part>
  );
}

/** A disc caliper hugging the rotor, rotated tangent to it. */
function DiscCaliper({
  c,
  r,
  deg,
  k,
  label,
}: {
  c: Pt;
  r: number;
  deg: number;
  k: BikePartKey;
  label: string;
}) {
  const p = polar(c, r - 1, deg);
  return (
    <Part k={k} label={label} hit={<circle cx={p.x} cy={p.y} r={10} className="bike-hit-fill" />}>
      <g transform={`rotate(${deg + 90} ${p.x} ${p.y})`}>
        <rect
          x={p.x - 8}
          y={p.y - 5}
          width={16}
          height={10}
          rx={3.5}
          fill="currentColor"
          stroke="var(--bike-bg)"
          strokeWidth={0.8}
        />
        <rect x={p.x - 5} y={p.y - 1.2} width={10} height={2.4} rx={1} fill="var(--bike-bg)" />
      </g>
    </Part>
  );
}

/** A rim-brake caliper: arm from its mount down to a pad on the rim. */
function RimCaliper({
  mount,
  wheel,
  rimR,
  k,
  label,
}: {
  mount: Pt;
  wheel: Pt;
  rimR: number;
  k: BikePartKey;
  label: string;
}) {
  const dir = unit(sub(mount, wheel));
  const pad = add(wheel, mul(dir, rimR - 2));
  const deg = angleOf(dir);
  return (
    <Part
      k={k}
      label={label}
      hit={<circle cx={pad.x} cy={pad.y} r={10} className="bike-hit-fill" />}
    >
      <path
        d={`M ${xy(mount)} Q ${xy(add(lerp(mount, pad, 0.5), mul({ x: dir.y, y: -dir.x }, 7)))} ${xy(pad)}`}
        fill="none"
        stroke="currentColor"
        strokeWidth={3}
      />
      <g transform={`rotate(${deg + 90} ${pad.x} ${pad.y})`}>
        <rect x={pad.x - 6} y={pad.y - 2.2} width={12} height={4.4} rx={1.6} fill="currentColor" />
      </g>
    </Part>
  );
}

function Cockpit({ g }: { g: BikeGeometry }) {
  const s = g.stemEnd;
  const at = (dx: number, dy: number) => xy({ x: s.x + dx, y: s.y + dy });

  if (g.cockpit === "aero") {
    const ext = `M ${at(-2, -7)} L ${at(34, -7)} Q ${at(39, -7)} ${at(39, -12)}`;
    return (
      <>
        <Static>
          <path
            d={`M ${at(0, 0)} L ${at(10, 0)} C ${at(19, 0)} ${at(21, 6)} ${at(21, 13)}`}
            fill="none"
            stroke="currentColor"
            strokeWidth={5}
          />
          <path d={ext} fill="none" stroke="currentColor" strokeWidth={3.4} />
          <path d={`M ${at(-6, -10)} L ${at(9, -10)}`} stroke="currentColor" strokeWidth={4} />
        </Static>
        <Part
          k="bar_tape"
          label="Bar tape"
          hit={<path d={ext} strokeWidth={12} className="bike-hit-stroke" />}
        >
          <path
            d={`M ${at(20, -7)} L ${at(34, -7)} Q ${at(39, -7)} ${at(39, -12)}`}
            fill="none"
            stroke="currentColor"
            strokeWidth={5}
            strokeDasharray="2.2 0.8"
          />
        </Part>
      </>
    );
  }

  if (g.cockpit === "flat") {
    const grip = `M ${at(2, -2)} L ${at(14, -6)}`;
    return (
      <>
        <Static>
          <path d={`M ${at(-6, 3)} L ${at(14, -6)}`} stroke="currentColor" strokeWidth={4} />
          <path
            d={`M ${at(5, -3)} Q ${at(14, -1)} ${at(20, 5)}`}
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
          />
          {g.battery && (
            <rect
              x={s.x - 9}
              y={s.y - 14}
              width={11}
              height={7}
              rx={1.5}
              fill="currentColor"
              transform={`rotate(-20 ${s.x - 4} ${s.y - 10})`}
            />
          )}
        </Static>
        <Part
          k="bar_tape"
          label="Grips"
          hit={<path d={grip} strokeWidth={14} className="bike-hit-stroke" />}
        >
          <path d={grip} stroke="currentColor" strokeWidth={6.5} />
        </Part>
      </>
    );
  }

  // Drop bar — flared a little further for gravel
  const drop = g.cockpit === "flare" ? 36 : 32;
  const bar = `M ${at(0, 0)} L ${at(12, 0)} C ${at(25, 0)} ${at(29, 10)} ${at(27, 20)} C ${at(25, drop - 2)} ${at(15, drop + 2)} ${at(6, drop)}`;
  const tape = `M ${at(5, 0)} L ${at(12, 0)} C ${at(25, 0)} ${at(29, 10)} ${at(27, 20)} C ${at(25, drop - 2)} ${at(15, drop + 2)} ${at(6, drop)}`;
  return (
    <>
      <Static>
        <path d={bar} fill="none" stroke="currentColor" strokeWidth={4} />
      </Static>
      <Part
        k="bar_tape"
        label="Bar tape"
        hit={<path d={tape} strokeWidth={12} className="bike-hit-stroke" />}
      >
        <path d={tape} fill="none" stroke="currentColor" strokeWidth={5.5} />
        <path
          d={tape}
          fill="none"
          stroke="var(--bike-bg)"
          strokeWidth={5.5}
          strokeDasharray="0.7 2.6"
          opacity={0.45}
        />
      </Part>
      <Static>
        {/* hood and lever */}
        <path
          d={`M ${at(13, 0)} Q ${at(17, -9)} ${at(24, -4)} Q ${at(27, 0)} ${at(25, 2)}`}
          fill="currentColor"
          stroke="currentColor"
          strokeWidth={2}
        />
        <path
          d={`M ${at(24, -2)} Q ${at(30, 10)} ${at(24, 24)}`}
          fill="none"
          stroke="currentColor"
          strokeWidth={2.2}
        />
      </Static>
    </>
  );
}

// ── Trainer ─────────────────────────────────────────────────────────────────

/** Direct-drive trainer: the bike's rear dropouts sit on the trainer's own axle. */
function DirectDriveTrainer({ ra, floor }: { ra: Pt; floor: number }) {
  const body = add(ra, { x: -14, y: 36 });
  return (
    <Static>
      <g style={{ color: "var(--bike-trainer)" }}>
        <path
          d={`M ${ra.x - 62} ${floor - 3} L ${ra.x + 54} ${floor - 3}`}
          stroke="currentColor"
          strokeWidth={6}
        />
        <path
          d={`M ${ra.x - 50} ${floor - 3} L ${xy(add(body, { x: -12, y: 18 }))} M ${ra.x + 42} ${floor - 3} L ${xy(add(body, { x: 14, y: 16 }))}`}
          stroke="currentColor"
          strokeWidth={6}
        />
        <circle cx={body.x} cy={body.y} r={29} fill="currentColor" />
        <circle
          cx={body.x}
          cy={body.y}
          r={20}
          fill="none"
          stroke="var(--bike-bg)"
          strokeWidth={1.4}
          opacity={0.45}
        />
        <circle cx={body.x} cy={body.y} r={4} fill="var(--bike-bg)" opacity={0.5} />
        {/* Upright carrying the freehub the bike's cassette sits on */}
        <path d={`M ${xy(body)} L ${xy(ra)}`} stroke="currentColor" strokeWidth={11} />
      </g>
    </Static>
  );
}

/** Fork mount: the front dropouts clamp onto a riser, no wheel needed. */
function ForkMount({ fa, floor }: { fa: Pt; floor: number }) {
  return (
    <Static>
      <g style={{ color: "var(--bike-trainer)" }}>
        <path
          d={`M ${fa.x - 24} ${floor} L ${fa.x - 7} ${fa.y + 14} L ${fa.x + 7} ${fa.y + 14} L ${fa.x + 24} ${floor} Z`}
          fill="currentColor"
        />
        <rect x={fa.x - 9} y={fa.y - 6} width={18} height={20} rx={4} fill="currentColor" />
        <circle cx={fa.x} cy={fa.y} r={2.5} fill="var(--bike-bg)" opacity={0.6} />
      </g>
    </Static>
  );
}

// ── The illustration ───────────────────────────────────────────────────────

interface BikeIllustrationProps {
  visual: BikeVisual;
  /** Visible, unmuted components of the bike — containers included */
  components: Component[];
  brakeType: "disc" | "rim" | null;
  shiftingType: "mechanical" | "electronic" | null;
  className?: string;
}

/** Wheels taken off for the trainer stand beside the bike at this scale. */
const SIDE_SCALE = 0.6;

export function BikeIllustration({
  visual,
  components,
  brakeType,
  shiftingType,
  className,
}: BikeIllustrationProps) {
  const { hoveredParts, setHoveredParts, setFocusedComponentId } = useBikeStore();
  const parts = useMemo(() => buildParts(components), [components]);
  const uid = useId().replace(/:/g, "");
  const g = getGeometry(visual.kind);
  const trainer = visual.onTrainer;

  const ctx: PartsContextValue = {
    parts,
    hovered: hoveredParts,
    enter: (key) => setHoveredParts(partKeysForType(key)),
    leave: () => setHoveredParts([]),
    select: (key) => {
      const target = parts.get(key)?.components.find((c) => !isContainerType(c.type));
      if (target) setFocusedComponentId(target.id);
    },
  };

  const { ra, fa, bb, seatTop, headTop, headBottom, saddle } = g;
  const { cogR, upper, lower, pedal } = drivetrainPoints(g);
  const floor = Math.max(ra.y, fa.y) + g.wheelR;

  // Rim brakes when configured so, or when the bike tracks no rotors at all
  const hasRotors = parts.has("brake_rotor_front") || parts.has("brake_rotor_rear");
  const rim =
    brakeType === "rim" || (brakeType === null && !hasRotors && parts.has("brake_cables"));
  const mechanical =
    shiftingType === "mechanical" || (shiftingType === null && parts.has("shifter_cables"));
  const rimR = g.wheelR - g.tyreW;
  const frontRimMount = add(headBottom, { x: 2, y: 6 });
  const rearRimMount = lerp(seatTop, ra, 0.3);
  const frontCaliperDeg = 228;
  const rearCaliperDeg = -38;
  const frontDisc = polar(fa, g.rotorR, frontCaliperDeg);
  const rearDisc = polar(ra, g.rotorR, rearCaliperDeg);
  const frontCaliper = rim ? frontRimMount : frontDisc;
  const rearCaliper = rim ? rearRimMount : rearDisc;

  const cables = routeCables(g, { frontRimMount, rearRimMount });
  const showFd = mechanical && cables.frontDerailleur !== null;

  // On the trainer the wheels come off and stand beside the bike
  const sideR = g.wheelR * SIDE_SCALE;
  const sideRear = { x: fa.x + 44 + sideR, y: floor - sideR };
  const sideFront = { x: sideRear.x + sideR * 0.95, y: floor - sideR };
  const wheelAt = (side: "front" | "rear") => {
    const c = side === "front" ? fa : ra;
    if (!trainer) return { transform: undefined, map: (p: Pt) => p };
    const t = side === "front" ? sideFront : sideRear;
    return {
      transform: `translate(${t.x - c.x * SIDE_SCALE} ${t.y - c.y * SIDE_SCALE}) scale(${SIDE_SCALE})`,
      map: (p: Pt) => add(t, mul(sub(p, c), SIDE_SCALE)),
    };
  };
  const rearWheel = wheelAt("rear");
  const frontWheel = wheelAt("front");

  // Chain: a closed loop — over the cassette, round its back, through both
  // jockey wheels, back to the ring and round the front of the ring's teeth
  const chainPath = [
    `M ${xy({ x: bb.x, y: bb.y - g.ringR })}`,
    `L ${xy({ x: ra.x, y: ra.y - cogR })}`,
    `A ${cogR} ${cogR} 0 0 0 ${xy(polar(ra, cogR, 110))}`,
    `L ${xy({ x: upper.x - 4.5, y: upper.y })}`,
    `A 4.5 4.5 0 0 0 ${xy({ x: upper.x + 4.5, y: upper.y })}`,
    `L ${xy({ x: lower.x - 4.5, y: lower.y })}`,
    `A 4.5 4.5 0 0 0 ${xy({ x: lower.x, y: lower.y + 4.5 })}`,
    `L ${xy({ x: bb.x, y: bb.y + g.ringR })}`,
    `A ${g.ringR} ${g.ringR} 0 0 0 ${xy(polar(bb, g.ringR, 0))}`,
    `A ${g.ringR} ${g.ringR} 0 0 0 ${xy({ x: bb.x, y: bb.y - g.ringR })}`,
    "Z",
  ].join(" ");

  // Frame tubes
  const fork = g.suspension
    ? null
    : `M ${xy(headBottom)} C ${xy(add(headBottom, { x: 5, y: 32 }))} ${xy(add(fa, { x: -9, y: -30 }))} ${xy(fa)}`;
  const frame = [
    `M ${xy(bb)} L ${xy(ra)}`,
    `M ${xy(add(seatTop, mul(unit(sub(ra, seatTop)), 6)))} L ${xy(ra)}`,
    `M ${xy(bb)} L ${xy(seatTop)}`,
    `M ${xy(seatTop)} L ${xy(add(headTop, { x: 0, y: 5 }))}`,
    `M ${xy(bb)} L ${xy(add(headBottom, { x: -1, y: -5 }))}`,
  ];
  const dtDir = unit(sub(bb, headBottom));

  // Frame the drawing tightly around whatever is in it
  const minX = trainer ? ra.x - 76 : ra.x - g.wheelR - 12;
  const maxX = trainer
    ? sideFront.x + sideR + 12
    : Math.max(fa.x + g.wheelR + 12, g.stemEnd.x + 48);
  const minY = Math.min(saddle.y, g.stemEnd.y) - 22;
  const maxY = floor + 12;

  // Wear pins sit on the worst-off parts
  const pinAnchors: Partial<Record<BikePartKey, Pt>> = {
    chain: lerp({ x: bb.x, y: bb.y - g.ringR }, { x: ra.x, y: ra.y - cogR }, 0.5),
    cassette: polar(ra, cogR, -60),
    chainrings: polar(bb, g.ringR, -50),
    bottom_bracket: bb,
    pulley_wheels: lower,
    tire_front: frontWheel.map(polar(fa, g.wheelR, -60)),
    tire_rear: rearWheel.map(polar(ra, g.wheelR, -120)),
    inner_tube_front: frontWheel.map(polar(fa, rimR - 1, 30)),
    inner_tube_rear: rearWheel.map(polar(ra, rimR - 1, 150)),
    brake_rotor_front: frontWheel.map(polar(fa, g.rotorR, 40)),
    brake_rotor_rear: rearWheel.map(polar(ra, g.rotorR, 140)),
    brake_pads_front: frontCaliper,
    brake_pads_rear: rearCaliper,
    shifter_cables: cables.shifter.anchor,
    brake_cables: cables.rimBrake.anchor,
    bar_tape: add(g.stemEnd, g.cockpit === "flat" ? { x: 10, y: -4 } : { x: 27, y: 18 }),
  };
  const pins = [...parts.entries()]
    .filter(([, info]) => info.status === "warning" || info.status === "critical")
    .map(([key, info]) => ({ key, status: info.status, at: pinAnchors[key as BikePartKey] }))
    .filter((p): p is { key: string; status: WearStatus; at: Pt } => !!p.at);

  const wheel = (side: "front" | "rear") => {
    const at = side === "front" ? frontWheel : rearWheel;
    const c = side === "front" ? fa : ra;
    return (
      <g transform={at.transform}>
        <Wheel g={g} c={c} side={side} />
        {!rim && (
          <Rotor
            c={c}
            r={g.rotorR}
            k={side === "front" ? "brake_rotor_front" : "brake_rotor_rear"}
            label={side === "front" ? "Front brake rotor" : "Rear brake rotor"}
          />
        )}
      </g>
    );
  };

  return (
    <PartsContext.Provider value={ctx}>
      <svg
        viewBox={`${minX} ${minY} ${maxX - minX} ${maxY - minY}`}
        className={cn("bike-illustration h-auto w-full select-none", className)}
        data-hovering={hoveredParts.length > 0}
        role="img"
        aria-label="Interactive bike illustration — select a part to see its wear"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <defs>
          <linearGradient
            id="bike-frame"
            gradientUnits="userSpaceOnUse"
            x1={ra.x}
            y1={headTop.y}
            x2={fa.x}
            y2={bb.y}
          >
            <stop offset="0" style={{ stopColor: "var(--bike-frame-from)" }} />
            <stop offset="1" style={{ stopColor: "var(--bike-frame-to)" }} />
          </linearGradient>
          <radialGradient id="bike-disc" cx="0.4" cy="0.35" r="0.75">
            <stop offset="0" style={{ stopColor: "var(--bike-structure)" }} />
            <stop offset="1" style={{ stopColor: "var(--bike-trainer)" }} />
          </radialGradient>
          <radialGradient id={`shadow-${uid}`} cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="black" stopOpacity="0.35" />
            <stop offset="1" stopColor="black" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Floor */}
        <ellipse
          cx={(minX + maxX) / 2}
          cy={floor + 2}
          rx={(maxX - minX) / 2 - 8}
          ry={8}
          fill={`url(#shadow-${uid})`}
          className="bike-dim"
        />
        {trainer && (
          <Static>
            <rect
              x={minX + 6}
              y={floor}
              width={maxX - minX - 12}
              height={6}
              rx={3}
              fill="var(--bike-ground)"
            />
          </Static>
        )}

        {trainer ? (
          <>
            {wheel("rear")}
            {wheel("front")}
            <DirectDriveTrainer ra={ra} floor={floor} />
            <ForkMount fa={fa} floor={floor} />
          </>
        ) : (
          <>
            {wheel("rear")}
            {wheel("front")}
          </>
        )}

        {g.fenders && !trainer && (
          <Static>
            <path
              d={`${arcPath(fa, g.wheelR + 5, 200, 335)} ${arcPath(ra, g.wheelR + 5, 160, 320)}`}
              fill="none"
              stroke="currentColor"
              strokeWidth={3}
            />
          </Static>
        )}

        {/* Frame */}
        <g className="bike-dim bike-static" stroke="url(#bike-frame)" fill="none">
          <path d={frame[0]} strokeWidth={g.frameW - 2} />
          <path d={frame[1]} strokeWidth={g.frameW - 3} />
          <path d={frame[2]} strokeWidth={g.frameW} />
          <path d={frame[3]} strokeWidth={g.frameW} />
          <path d={frame[4]} strokeWidth={g.frameW + 1} />
          <path d={`M ${xy(headTop)} L ${xy(headBottom)}`} strokeWidth={g.frameW + 3} />
          {fork && <path d={fork} strokeWidth={g.frameW - 2} />}
        </g>

        {g.suspension && (
          <Static>
            {/* Stanchions, then the lowers */}
            <path
              d={`M ${xy(headBottom)} L ${xy(lerp(headBottom, fa, 0.55))}`}
              stroke="var(--bike-part)"
              strokeWidth={6}
            />
            <path
              d={`M ${xy(lerp(headBottom, fa, 0.42))} L ${xy(fa)}`}
              stroke="currentColor"
              strokeWidth={9}
            />
            <path
              d={`M ${xy(add(headBottom, { x: -6, y: 2 }))} L ${xy(add(headBottom, { x: 8, y: 6 }))}`}
              stroke="currentColor"
              strokeWidth={6}
            />
          </Static>
        )}

        {g.battery && (
          <Static>
            {(() => {
              const mid = lerp(headBottom, bb, 0.5);
              const deg = angleOf(sub(bb, headBottom));
              const length = Math.hypot(bb.x - headBottom.x, bb.y - headBottom.y) * 0.56;
              const at = add(mid, mul({ x: dtDir.y, y: -dtDir.x }, dtDir.y > 0 ? 8 : -8));
              return (
                <g transform={`rotate(${deg} ${at.x} ${at.y})`}>
                  <rect
                    x={at.x - length / 2}
                    y={at.y - 6.5}
                    width={length}
                    height={13}
                    rx={6}
                    fill="currentColor"
                  />
                  <rect
                    x={at.x - length / 2 + 6}
                    y={at.y - 1.5}
                    width={length * 0.3}
                    height={3}
                    rx={1.5}
                    fill="var(--bike-frame-from)"
                  />
                </g>
              );
            })()}
            <circle cx={bb.x} cy={bb.y} r={17} fill="currentColor" />
          </Static>
        )}

        {/* Cable ports in the frame */}
        <Static>
          {[...(mechanical ? cables.shifter.ports : []), ...(rim ? cables.rimBrake.ports : [])].map(
            (p) => (
              <ellipse
                key={`${p.x}-${p.y}`}
                cx={p.x}
                cy={p.y}
                rx={2.4}
                ry={1.6}
                fill="var(--bike-bg)"
                opacity={0.7}
              />
            )
          )}
        </Static>

        {/* Rear derailleur body: hanger → parallelogram → cage pivot */}
        <Static>
          <path
            d={`M ${xy(add(ra, { x: -1, y: 4 }))} L ${xy(cables.rdBarrel)} L ${xy(upper)}`}
            fill="none"
            stroke="currentColor"
            strokeWidth={4.5}
          />
          <circle cx={cables.rdBarrel.x} cy={cables.rdBarrel.y} r={2.6} fill="currentColor" />
        </Static>

        <Part
          k="cassette"
          label="Cassette"
          hit={<circle cx={ra.x} cy={ra.y} r={cogR + 1} className="bike-hit-fill" />}
        >
          <circle
            cx={ra.x}
            cy={ra.y}
            r={cogR}
            fill="none"
            stroke="currentColor"
            strokeWidth={2.6}
            strokeDasharray="1.6 1.3"
          />
          {[3.2, 6.2, 9.2].map((d) => (
            <circle
              key={d}
              cx={ra.x}
              cy={ra.y}
              r={cogR - d}
              fill="none"
              stroke="currentColor"
              strokeWidth={1.5}
            />
          ))}
        </Part>

        <Part
          k="pulley_wheels"
          label="Pulley wheels"
          hit={
            <path
              d={`M ${xy(upper)} L ${xy(lower)}`}
              strokeWidth={16}
              className="bike-hit-stroke"
            />
          }
        >
          <path
            d={`M ${xy(upper)} L ${xy(lower)}`}
            stroke="currentColor"
            strokeWidth={10}
            opacity={0.3}
          />
          {[upper, lower].map((p) => (
            <circle
              key={p.y}
              cx={p.x}
              cy={p.y}
              r={4.5}
              fill="var(--bike-bg)"
              stroke="currentColor"
              strokeWidth={2.2}
              strokeDasharray="1.4 1"
            />
          ))}
        </Part>

        <Part
          k="chainrings"
          label="Chainrings"
          hit={<circle cx={bb.x} cy={bb.y} r={g.ringR + 2} className="bike-hit-fill" />}
        >
          <circle
            cx={bb.x}
            cy={bb.y}
            r={g.ringR}
            fill="none"
            stroke="currentColor"
            strokeWidth={3}
            strokeDasharray="1.8 1.4"
          />
          <circle
            cx={bb.x}
            cy={bb.y}
            r={g.ringR - 2.5}
            fill="none"
            stroke="currentColor"
            strokeWidth={1.4}
          />
          {g.innerRingR > 0 && (
            <circle
              cx={bb.x}
              cy={bb.y}
              r={g.innerRingR}
              fill="none"
              stroke="currentColor"
              strokeWidth={1.4}
            />
          )}
          <path
            d={[0, 90, 180, 270]
              .map((a) => `M ${xy(polar(bb, 6, a + 20))} L ${xy(polar(bb, g.ringR - 3, a + 20))}`)
              .join(" ")}
            stroke="currentColor"
            strokeWidth={3.6}
          />
        </Part>

        {/* The chain sits on the ring's teeth, so it's drawn over the rings */}
        <Part
          k="chain"
          label="Chain"
          hit={<path d={chainPath} strokeWidth={10} className="bike-hit-stroke" />}
        >
          <path d={chainPath} fill="none" stroke="currentColor" strokeWidth={3.4} opacity={0.45} />
          <path
            d={chainPath}
            fill="none"
            stroke="currentColor"
            strokeWidth={3.4}
            strokeDasharray="2.6 1.6"
            strokeLinecap="butt"
            className="bike-flow"
          />
        </Part>

        {showFd && cables.frontDerailleur && (
          <Static>
            {/* Front derailleur clamped to the seat tube, cage over the big ring */}
            <path
              d={`M ${xy(lerp(bb, seatTop, 0.3))} L ${xy(cables.frontDerailleur)}`}
              stroke="currentColor"
              strokeWidth={3}
            />
            <rect
              x={cables.frontDerailleur.x - 8}
              y={cables.frontDerailleur.y - 2.5}
              width={16}
              height={5}
              rx={2}
              fill="currentColor"
              transform={`rotate(-14 ${cables.frontDerailleur.x} ${cables.frontDerailleur.y})`}
            />
          </Static>
        )}

        <Part
          k="bottom_bracket"
          label="Bottom bracket"
          hit={<circle cx={bb.x} cy={bb.y} r={9} className="bike-hit-fill" />}
        >
          <circle
            cx={bb.x}
            cy={bb.y}
            r={8}
            fill="var(--bike-bg)"
            stroke="currentColor"
            strokeWidth={3}
          />
          <circle cx={bb.x} cy={bb.y} r={2.6} fill="currentColor" />
        </Part>

        {/* Crank arm and pedal */}
        <Static>
          <path d={`M ${xy(bb)} L ${xy(pedal)}`} stroke="currentColor" strokeWidth={6} />
          <circle cx={bb.x} cy={bb.y} r={3.5} fill="currentColor" />
          <rect x={pedal.x - 9} y={pedal.y - 2} width={18} height={5} rx={2} fill="currentColor" />
        </Static>

        {rim ? (
          <>
            <RimCaliper
              mount={rearRimMount}
              wheel={ra}
              rimR={rimR}
              k="brake_pads_rear"
              label="Rear brake pads"
            />
            <RimCaliper
              mount={frontRimMount}
              wheel={fa}
              rimR={rimR}
              k="brake_pads_front"
              label="Front brake pads"
            />
          </>
        ) : (
          <>
            <DiscCaliper
              c={ra}
              r={g.rotorR}
              deg={rearCaliperDeg}
              k="brake_pads_rear"
              label="Rear brake pads"
            />
            <DiscCaliper
              c={fa}
              r={g.rotorR}
              deg={frontCaliperDeg}
              k="brake_pads_front"
              label="Front brake pads"
            />
          </>
        )}

        {/* Saddle and post */}
        <Static>
          <path
            d={`M ${xy(seatTop)} L ${xy(add(saddle, { x: 2, y: 5 }))}`}
            stroke="currentColor"
            strokeWidth={4.5}
          />
          {g.dropper && (
            <path
              d={`M ${xy(lerp(seatTop, saddle, 0.3))} L ${xy(lerp(seatTop, saddle, 0.42))}`}
              stroke="var(--bike-part)"
              strokeWidth={6.5}
            />
          )}
          <path
            d={`M ${saddle.x - 25} ${saddle.y} C ${saddle.x - 12} ${saddle.y - 7} ${saddle.x + 8} ${saddle.y - 4} ${saddle.x + 23} ${saddle.y + 1} L ${saddle.x + 21} ${saddle.y + 4} C ${saddle.x + 6} ${saddle.y + 3} ${saddle.x - 12} ${saddle.y + 7} ${saddle.x - 25} ${saddle.y + 4} Z`}
            fill="currentColor"
            stroke="currentColor"
            strokeWidth={1.5}
          />
        </Static>

        {/* Only cables that wear are drawn: electronic shifting and hydraulic
            discs have no cable to replace, so those bikes show none. Housings
            sit behind the stem and bars they come out of. */}
        {rim && <Cable k="brake_cables" label="Brake cables" route={cables.rimBrake} />}
        {mechanical && <Cable k="shifter_cables" label="Shifter cables" route={cables.shifter} />}

        {/* Stem, then the cockpit over the housing exits */}
        <Static>
          <path d={`M ${xy(headTop)} L ${xy(g.stemEnd)}`} stroke="currentColor" strokeWidth={5.5} />
        </Static>
        <Cockpit g={g} />

        {/* Attention pins */}
        <g className="bike-pins" pointerEvents="none">
          {pins.map((p) => (
            <g
              key={p.key}
              style={{
                color: p.status === "critical" ? "var(--status-critical)" : "var(--status-warning)",
              }}
              className={cn("bike-pin", hoveredParts.length > 0 && "bike-pin-muted")}
            >
              <circle
                cx={p.at.x}
                cy={p.at.y}
                r={9}
                fill="currentColor"
                className="bike-pin-pulse"
              />
              <circle
                cx={p.at.x}
                cy={p.at.y}
                r={4}
                fill="currentColor"
                stroke="var(--bike-bg)"
                strokeWidth={1.5}
              />
            </g>
          ))}
        </g>
      </svg>
    </PartsContext.Provider>
  );
}

/**
 * A cable: the housing you can see, plus the run hidden inside the frame,
 * revealed as a dashed x-ray line only while the cable is highlighted.
 */
function Cable({ k, label, route }: { k: BikePartKey; label: string; route: CableRoute }) {
  return (
    <Part
      k={k}
      label={label}
      hit={<path d={route.exposed} strokeWidth={9} className="bike-hit-stroke" />}
    >
      <path
        d={route.internal}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.6}
        strokeDasharray="3 2.5"
        className="bike-internal"
      />
      <path d={route.exposed} fill="none" stroke="currentColor" strokeWidth={2.2} />
    </Part>
  );
}
