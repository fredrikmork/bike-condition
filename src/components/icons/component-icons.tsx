import type { SVGProps } from "react";

/**
 * Bicycle-part icons. Lucide has no cassettes, rotors or jockey wheels, so
 * these are drawn to sit beside it: 24×24, round caps, currentColor. They are
 * duotone — a solid outline over a soft tint of the same colour — so each part
 * keeps a recognisable silhouette at 16–20px and still picks up the wear
 * colour of the tile it sits in.
 */

export type ComponentIconType = (props: SVGProps<SVGSVGElement>) => React.JSX.Element;

function Svg(props: SVGProps<SVGSVGElement> & { children: React.ReactNode }) {
  const { children, ...rest } = props;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  );
}

/** Soft tint for the body of a part */
const TINT = { fill: "currentColor", fillOpacity: 0.2 } as const;
/** Solid detail with no outline */
const SOLID = { fill: "currentColor", stroke: "none" } as const;

/** Point on a circle around (cx, cy), as an "x y" string for paths. */
const pt = (r: number, deg: number, cx = 12, cy = 12) => {
  const a = (deg * Math.PI) / 180;
  return `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
};
const xyOf = (r: number, deg: number) => {
  const [x, y] = pt(r, deg).split(" ");
  return { cx: x, cy: y };
};

/** A waisted "dog-bone" chain plate between two roller centres on y = 12. */
function plate(x1: number, x2: number, r: number, waist: number) {
  const mid = (x1 + x2) / 2;
  return `M ${x1} ${12 - r} Q ${mid} ${12 - waist} ${x2} ${12 - r} A ${r} ${r} 0 0 1 ${x2} ${12 + r} Q ${mid} ${12 + waist} ${x1} ${12 + r} A ${r} ${r} 0 0 1 ${x1} ${12 - r} Z`;
}

/** Chain: an inner and an outer link, the figure-of-eight plates riding on rollers. */
export function ChainIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Svg {...props}>
      <g transform="rotate(-28 12 12)">
        <path d={plate(12, 20.5, 2.9, 1.9)} />
        <path d={plate(3.5, 12, 3.5, 2.3)} {...TINT} />
        <circle cx="3.5" cy="12" r="1.5" {...SOLID} />
        <circle cx="12" cy="12" r="1.5" {...SOLID} />
        <circle cx="20.5" cy="12" r="1.5" {...SOLID} />
      </g>
    </Svg>
  );
}

/** Cassette: a stack of toothed cogs stepping down in size, seen at an angle. */
export function CassetteIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Svg {...props}>
      <circle cx="9.3" cy="12" r="8.4" strokeWidth="2.2" strokeDasharray="1.45 1.15" />
      <circle cx="9.3" cy="12" r="7.2" {...TINT} strokeWidth="0.9" />
      <circle cx="12.3" cy="12" r="5.6" strokeWidth="1.9" strokeDasharray="1.25 1" {...TINT} />
      <circle cx="14.7" cy="12" r="3.3" strokeWidth="1.6" strokeDasharray="1 0.9" {...TINT} />
      <circle cx="16.2" cy="12" r="1.3" {...SOLID} />
    </Svg>
  );
}

/** Chainring: a toothed ring on a five-arm spider with its chainring bolts. */
export function ChainringIcon(props: SVGProps<SVGSVGElement>) {
  const arms = [0, 72, 144, 216, 288].map((a) => a - 90);
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="9.6" strokeWidth="2.3" strokeDasharray="1.5 1.2" />
      <circle cx="12" cy="12" r="8" strokeWidth="1" />
      <path
        d={`${arms.map((a, i) => `${i === 0 ? "M" : "L"} ${pt(6.3, a)} L ${pt(2.6, a + 36)}`).join(" ")} Z`}
        {...TINT}
        strokeWidth="1.2"
      />
      {arms.map((a) => (
        <circle key={a} {...xyOf(6.3, a)} r="0.95" {...SOLID} />
      ))}
      <circle cx="12" cy="12" r="1.9" {...SOLID} />
    </Svg>
  );
}

/** Bottom bracket: a sealed cartridge bearing — races, balls and splined spindle bore. */
export function BottomBracketIcon(props: SVGProps<SVGSVGElement>) {
  const balls = Array.from({ length: 9 }, (_, i) => i * 40);
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="12" r="8.6" strokeWidth="0.8" />
      <circle cx="12" cy="12" r="7" {...TINT} stroke="none" />
      {balls.map((a) => (
        <circle key={a} {...xyOf(7, a)} r="1.35" {...SOLID} />
      ))}
      <circle cx="12" cy="12" r="5" strokeWidth="1.2" />
      <circle cx="12" cy="12" r="2.4" strokeWidth="1.4" strokeDasharray="0.7 0.6" />
    </Svg>
  );
}

/** Pulley wheels: the rear-derailleur cage carrying its two toothed jockey wheels. */
export function PulleyWheelsIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Svg {...props}>
      <g transform="rotate(-32 12 12.5)">
        <rect x="7.6" y="2" width="8.8" height="21" rx="4.4" {...TINT} />
        <circle cx="12" cy="6.4" r="3.1" strokeWidth="1.9" strokeDasharray="1.15 0.9" />
        <circle cx="12" cy="18.6" r="3.1" strokeWidth="1.9" strokeDasharray="1.15 0.9" />
        <circle cx="12" cy="6.4" r="1" {...SOLID} />
        <circle cx="12" cy="18.6" r="1" {...SOLID} />
      </g>
    </Svg>
  );
}

/** Tyre: the casing with tread blocks round its crown, the rim inside. */
export function TireIcon(props: SVGProps<SVGSVGElement>) {
  const tread = Array.from({ length: 16 }, (_, i) => i * 22.5);
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="8.4" strokeWidth="4.2" strokeOpacity="0.25" />
      <circle cx="12" cy="12" r="10.5" />
      <circle cx="12" cy="12" r="6.3" />
      <path
        d={tread.map((a) => `M ${pt(8.2, a)} L ${pt(10.5, a + 8)}`).join(" ")}
        strokeWidth="1.3"
      />
      <circle cx="12" cy="12" r="3.6" strokeWidth="1" />
      <circle cx="12" cy="8.4" r="0.8" {...SOLID} />
    </Svg>
  );
}

/** Inner tube: a plump butyl ring with its Presta valve and lock nut. */
export function InnerTubeIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="13.6" r="7.6" strokeWidth="3.6" strokeOpacity="0.25" />
      <circle cx="12" cy="13.6" r="9.4" />
      <circle cx="12" cy="13.6" r="5.8" />
      <path d="M12 4.2V1.4" strokeWidth="1.8" />
      <path d="M10.3 3.4h3.4" strokeWidth="1.6" />
      <circle cx="12" cy="1.2" r="0.7" {...SOLID} />
    </Svg>
  );
}

/** One disc-brake pad: steel backing plate with its retaining tab, compound on the face. */
function Pad({ x }: { x: number }) {
  return (
    <>
      <path
        d={`M ${x} 8.5a2 2 0 0 1 2-2h3.2a2 2 0 0 1 2 2V20a2 2 0 0 1-2 2H${x + 2}a2 2 0 0 1-2-2Z`}
      />
      <path d={`M ${x + 1.9} 6.5V3.6a1.7 1.7 0 0 1 3.4 0v2.9`} />
      <circle cx={x + 3.6} cy="3.7" r="0.6" {...SOLID} />
      <rect x={x + 1.5} y="9.4" width="4.2" height="10" rx="1" {...SOLID} fillOpacity="0.45" />
    </>
  );
}

/** Brake pads: a matched pair, held apart by their spreader spring. */
export function BrakePadsIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Svg {...props}>
      <Pad x={2} />
      <Pad x={14.8} />
      <path d="M9.2 9.5 10.8 12.5 12.6 9.5 14.2 12.5" strokeWidth="1.1" />
    </Svg>
  );
}

/** Brake rotor: vented braking track, curved spider arms, centre-lock splines. */
export function BrakeRotorIcon(props: SVGProps<SVGSVGElement>) {
  const arms = Array.from({ length: 6 }, (_, i) => i * 60);
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="8.75" strokeWidth="2.7" strokeOpacity="0.25" />
      <circle cx="12" cy="12" r="10.2" />
      <circle cx="12" cy="12" r="7.3" />
      <circle cx="12" cy="12" r="8.75" strokeWidth="1.3" strokeDasharray="0.1 2.6" />
      <path
        d={arms.map((a) => `M ${pt(3.1, a)} Q ${pt(5.6, a + 8)} ${pt(7.3, a + 34)}`).join(" ")}
        strokeWidth="1.3"
      />
      <circle cx="12" cy="12" r="3.1" {...TINT} />
      <circle cx="12" cy="12" r="1.6" strokeWidth="1" strokeDasharray="0.6 0.5" />
    </Svg>
  );
}

/** Cable: a loop of outer housing, ferrule, inner wire and crimped end cap. */
export function CableIcon(props: SVGProps<SVGSVGElement>) {
  const housing = "M2.5 21c3.8 0 4.3-3.2 4.3-6.2 0-3.4 1.8-5.8 5.2-6.3";
  return (
    <Svg {...props}>
      <path d={housing} strokeWidth="4" strokeOpacity="0.25" />
      <path d={housing} />
      <rect x="12" y="6.3" width="3.6" height="4.4" rx="0.9" {...TINT} />
      <path d="M15.6 8.5H20" strokeWidth="1.1" />
      <rect x="19.6" y="7.1" width="2.4" height="2.8" rx="0.6" {...SOLID} />
    </Svg>
  );
}

/** Bar tape: a drop bar with the wrap spiralling down the hook, bar-end plug in place. */
export function BarTapeIcon(props: SVGProps<SVGSVGElement>) {
  const bar = "M2.5 5h9.5a7.3 7.3 0 0 1 7.3 7.3v.4a6.8 6.8 0 0 1-6.8 6.8h-1.5";
  return (
    <Svg {...props}>
      <path d={bar} strokeWidth="5.2" strokeOpacity="0.22" />
      <path d={bar} strokeWidth="5.2" strokeDasharray="1.05 1.6" strokeLinecap="butt" />
      <path d="M2.5 5h3" strokeWidth="2.6" />
      <circle cx="10.5" cy="19.5" r="1.3" {...SOLID} />
    </Svg>
  );
}

/** Spoked wheel — the icon for the front/rear wheel groups. */
export function SpokedWheelIcon(props: SVGProps<SVGSVGElement>) {
  const spokes = Array.from({ length: 12 }, (_, i) => i * 30);
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="9.6" strokeWidth="2.6" strokeOpacity="0.3" />
      <circle cx="12" cy="12" r="10.8" />
      <circle cx="12" cy="12" r="8.3" />
      <path
        d={spokes.map((a) => `M ${pt(1.8, a + (a % 60 ? 50 : -50))} L ${pt(8.3, a)}`).join(" ")}
        strokeWidth="0.75"
      />
      <circle cx="12" cy="12" r="1.9" {...SOLID} />
    </Svg>
  );
}

/** Chainring and cog with the chain run between them — the drivetrain group. */
export function DrivetrainIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Svg {...props}>
      <path d="M7.5 5.2 19 9.6M7.5 18.8 19 16.4" strokeWidth="1.5" strokeDasharray="1.4 0.9" />
      <circle cx="7.5" cy="12" r="6.8" strokeWidth="2.1" strokeDasharray="1.4 1.1" />
      <circle cx="7.5" cy="12" r="5.4" {...TINT} strokeWidth="0.8" />
      <circle cx="19" cy="13" r="3.4" strokeWidth="1.8" strokeDasharray="1.1 0.9" />
      <circle cx="7.5" cy="12" r="1.6" {...SOLID} />
      <circle cx="19" cy="13" r="1" {...SOLID} />
    </Svg>
  );
}

/** The main triangle with seat post and fork — the frame & cockpit group. */
export function FrameIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Svg {...props}>
      <path d="M4 17.5 8.6 8h9.2l-5.3 9.5Z" {...TINT} />
      <path d="M4 17.5h8.5" />
      <path d="M8.6 8 7.7 4.6M5.4 4.4h4.6" strokeWidth="1.7" />
      <path d="M17.8 8 20.6 17.5M17.4 5.6h3.4" strokeWidth="1.7" />
      <circle cx="12.5" cy="17.5" r="1.7" {...SOLID} />
      <circle cx="4" cy="17.5" r="1.1" {...SOLID} />
      <circle cx="20.6" cy="17.5" r="1.1" {...SOLID} />
    </Svg>
  );
}
