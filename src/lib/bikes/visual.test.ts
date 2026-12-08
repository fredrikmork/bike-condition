import { describe, expect, it } from "vitest";
import { isTypeHovered, partKeysForType, resolveBikeVisual } from "./visual";

const base = {
  bike_type: null,
  frame_type: null,
  default_sport_type: "Ride",
  total_distance: 1000,
};

describe("resolveBikeVisual", () => {
  it("prefers the user's bike type", () => {
    expect(resolveBikeVisual({ ...base, bike_type: "mtb", frame_type: 3 }).kind).toBe("mtb");
  });

  it("reads gravel and MTB from the Strava sport type", () => {
    expect(resolveBikeVisual({ ...base, default_sport_type: "GravelRide" }).kind).toBe("gravel");
    expect(resolveBikeVisual({ ...base, default_sport_type: "MountainBikeRide" }).kind).toBe("mtb");
  });

  it("falls back to the Strava frame type, then road", () => {
    expect(resolveBikeVisual({ ...base, frame_type: 4 }).kind).toBe("tt");
    expect(resolveBikeVisual(base).kind).toBe("road");
  });

  it("puts virtual bikes on the trainer", () => {
    expect(resolveBikeVisual({ ...base, default_sport_type: "VirtualRide" }).onTrainer).toBe(true);
    expect(resolveBikeVisual(base, 900).onTrainer).toBe(true);
    expect(resolveBikeVisual(base, 100).onTrainer).toBe(false);
  });
});

describe("part keys", () => {
  it("maps containers to everything they hold", () => {
    expect(partKeysForType("wheel_front")).toContain("tire_front");
    expect(partKeysForType("drivetrain")).toContain("chain");
  });

  it("maps legacy types onto both halves", () => {
    expect(partKeysForType("brake_rotors")).toEqual(["brake_rotor_front", "brake_rotor_rear"]);
  });

  it("gives custom parts no place on the drawing", () => {
    expect(partKeysForType("custom")).toEqual([]);
    expect(isTypeHovered("custom", ["chain"])).toBe(false);
  });

  it("matches a hovered part to its row", () => {
    expect(isTypeHovered("chain", ["chain"])).toBe(true);
    expect(isTypeHovered("tire_front", partKeysForType("wheel_front"))).toBe(true);
  });
});
