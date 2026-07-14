import { describe, it, expect } from "vitest";
import { ActionEnum, ActionSchema, ACTION_LIST } from "../src/schemas/actions.js";

describe("ActionEnum", () => {
  it("has 17 actions", () => {
    expect(ActionEnum.options).toHaveLength(17);
  });

  it("includes movement actions", () => {
    expect(ActionEnum.options).toContain("MOVE_FORWARD");
    expect(ActionEnum.options).toContain("MOVE_BACK");
    expect(ActionEnum.options).toContain("TURN_LEFT");
    expect(ActionEnum.options).toContain("TURN_RIGHT");
  });

  it("includes interaction actions", () => {
    expect(ActionEnum.options).toContain("MINE_TARGET");
    expect(ActionEnum.options).toContain("PLACE_BLOCK");
    expect(ActionEnum.options).toContain("ATTACK");
    expect(ActionEnum.options).toContain("USE_ITEM");
  });

  it("includes control actions", () => {
    expect(ActionEnum.options).toContain("STOP");
    expect(ActionEnum.options).toContain("WAIT");
    expect(ActionEnum.options).toContain("REQUEST_PLAN");
  });
});

describe("ACTION_LIST", () => {
  it("matches ActionEnum options", () => {
    expect(ACTION_LIST).toEqual(ActionEnum.options);
  });
});

describe("ActionSchema", () => {
  it("accepts a minimal action with defaults", () => {
    const action = ActionSchema.parse({ action: "WAIT" });
    expect(action.action).toBe("WAIT");
    expect(action.duration_ticks).toBe(10);
    expect(action.reason).toBe("");
  });

  it("accepts a full action", () => {
    const action = ActionSchema.parse({
      action: "MOVE_FORWARD",
      duration_ticks: 20,
      reason: "Moving toward the village",
    });
    expect(action.duration_ticks).toBe(20);
  });

  it("rejects an invalid action name", () => {
    expect(() => ActionSchema.parse({ action: "FLY" })).toThrow();
  });

  it("rejects duration_ticks below 1", () => {
    expect(() =>
      ActionSchema.parse({ action: "WAIT", duration_ticks: 0 }),
    ).toThrow();
  });

  it("rejects duration_ticks above 200", () => {
    expect(() =>
      ActionSchema.parse({ action: "WAIT", duration_ticks: 201 }),
    ).toThrow();
  });

  it("rejects reason longer than 200 chars", () => {
    expect(() =>
      ActionSchema.parse({
        action: "WAIT",
        reason: "x".repeat(201),
      }),
    ).toThrow();
  });
});
