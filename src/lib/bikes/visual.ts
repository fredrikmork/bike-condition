/**
 * How a bike is drawn on the dashboard, and which piece of the drawing each
 * component type lives on. Kept free of React so it can be unit tested and
 * shared by the illustration and the component rows.
 */

export type BikeVisualKind = "road" | "gravel" | "tt" | "mtb" | "hybrid" | "ebike";

export interface BikeVisual {
  kind: BikeVisualKind;
  /** Ridden indoors: drawn clamped into a wheel-on trainer */
  onTrainer: boolean;
}

export const BIKE_VISUAL_LABELS: Record<BikeVisualKind, string> = {
  road: "Road",
  gravel: "Gravel",
  tt: "Time trial",
  mtb: "Mountain",
  hybrid: "Hybrid",
  ebike: "E-bike",
};

interface VisualInput {
  bike_type: string | null;
  frame_type: number | null | undefined;
  default_sport_type: string | null;
  total_distance: number | null;
}

/**
 * The user's own bike type wins, then Strava's sport type (it knows gravel
 * and MTB rides), then Strava's frame type. A bike that mostly rides virtual
 * is drawn on a trainer whatever its frame.
 */
export function resolveBikeVisual(bike: VisualInput, virtualMeters = 0): BikeVisual {
  const sport = bike.default_sport_type ?? "";
  const total = bike.total_distance ?? 0;
  const onTrainer = sport === "VirtualRide" || (total > 0 && virtualMeters / total >= 0.8);

  return { kind: resolveKind(bike, sport), onTrainer };
}

function resolveKind(bike: VisualInput, sport: string): BikeVisualKind {
  switch (bike.bike_type) {
    case "road":
      return sport === "GravelRide" ? "gravel" : "road";
    case "mtb":
      return "mtb";
    case "tt":
      return "tt";
    case "hybrid":
      return "hybrid";
    case "ebike":
      return "ebike";
  }
  if (sport === "GravelRide") return "gravel";
  if (sport === "MountainBikeRide") return "mtb";
  if (sport === "EBikeRide" || sport === "EMountainBikeRide") return "ebike";
  switch (bike.frame_type) {
    case 1:
      return "mtb";
    case 2:
      return "gravel";
    case 4:
      return "tt";
  }
  return "road";
}

/** Every highlightable piece of the drawing. */
export type BikePartKey =
  | "chain"
  | "cassette"
  | "chainrings"
  | "bottom_bracket"
  | "pulley_wheels"
  | "tire_front"
  | "tire_rear"
  | "inner_tube_front"
  | "inner_tube_rear"
  | "wheel_front"
  | "wheel_rear"
  | "brake_rotor_front"
  | "brake_rotor_rear"
  | "brake_pads_front"
  | "brake_pads_rear"
  | "shifter_cables"
  | "brake_cables"
  | "bar_tape";

const LEGACY_PARTS: Record<string, BikePartKey[]> = {
  brake_rotors: ["brake_rotor_front", "brake_rotor_rear"],
  cables: ["shifter_cables", "brake_cables"],
};

const CONTAINER_PARTS: Record<string, BikePartKey[]> = {
  wheel_front: ["wheel_front", "tire_front", "inner_tube_front", "brake_rotor_front"],
  wheel_rear: ["wheel_rear", "tire_rear", "inner_tube_rear", "brake_rotor_rear"],
  drivetrain: ["chain", "cassette", "chainrings", "bottom_bracket", "pulley_wheels"],
};

const PART_KEYS = new Set<string>([
  "chain",
  "cassette",
  "chainrings",
  "bottom_bracket",
  "pulley_wheels",
  "tire_front",
  "tire_rear",
  "inner_tube_front",
  "inner_tube_rear",
  "brake_rotor_front",
  "brake_rotor_rear",
  "brake_pads_front",
  "brake_pads_rear",
  "shifter_cables",
  "brake_cables",
  "bar_tape",
]);

/**
 * The drawing parts a component type lights up. Containers light up everything
 * they hold; custom parts have no place on the drawing.
 */
export function partKeysForType(type: string): BikePartKey[] {
  if (CONTAINER_PARTS[type]) return CONTAINER_PARTS[type];
  if (LEGACY_PARTS[type]) return LEGACY_PARTS[type];
  return PART_KEYS.has(type) ? [type as BikePartKey] : [];
}

/** Whether any of a component type's parts is among the hovered ones. */
export function isTypeHovered(type: string, hovered: readonly string[]): boolean {
  if (hovered.length === 0) return false;
  return partKeysForType(type).some((k) => hovered.includes(k));
}
