import { describe, it, expect } from "vitest";
import {
  IntentEnum,
  GoalSchema,
  PlannerResponseSchema,
  GoalResultSchema,
  INTENT_LIST,
  INTENT_DESCRIPTIONS,
  type Goal,
} from "../src/schemas/intents.js";

describe("IntentEnum", () => {
  it("includes all 16 intents (13 original + 3 new: BUILD_TASK, FISH_TASK, ENCHANT_TASK)", () => {
    expect(IntentEnum.options).toHaveLength(16);
  });

  it("includes the original 13 intents", () => {
    const original = [
      "GOTO", "MINE_TASK", "CRAFT_TASK", "PLACE_TASK",
      "FOLLOW_PLAYER", "SURVIVE", "EQUIP_TASK", "SMELT_TASK",
      "DROP_TASK", "ATTACK_TASK", "DEPOSIT_TASK", "WITHDRAW_TASK", "IDLE",
    ];
    for (const intent of original) {
      expect(IntentEnum.options).toContain(intent);
    }
  });

  it("includes the 3 new intents added in v0.2", () => {
    expect(IntentEnum.options).toContain("BUILD_TASK");
    expect(IntentEnum.options).toContain("FISH_TASK");
    expect(IntentEnum.options).toContain("ENCHANT_TASK");
  });
});

describe("INTENT_LIST", () => {
  it("matches IntentEnum options", () => {
    expect(INTENT_LIST).toEqual(IntentEnum.options);
  });
});

describe("INTENT_DESCRIPTIONS", () => {
  it("has a description for every intent", () => {
    for (const intent of INTENT_LIST) {
      expect(INTENT_DESCRIPTIONS[intent]).toBeTruthy();
      expect(INTENT_DESCRIPTIONS[intent].length).toBeGreaterThan(10);
    }
  });

  it("describes BUILD_TASK with structure-building semantics", () => {
    expect(INTENT_DESCRIPTIONS.BUILD_TASK).toMatch(/build|structure|construct/i);
  });

  it("describes FISH_TASK with fishing semantics", () => {
    expect(INTENT_DESCRIPTIONS.FISH_TASK).toMatch(/fish|fishing|rod|water/i);
  });

  it("describes ENCHANT_TASK with enchantment semantics", () => {
    expect(INTENT_DESCRIPTIONS.ENCHANT_TASK).toMatch(/enchant|enchant/i);
  });
});

describe("GoalSchema", () => {
  it("accepts a minimal goal with just intent", () => {
    const goal = GoalSchema.parse({ intent: "GOTO" });
    expect(goal.intent).toBe("GOTO");
    expect(goal.priority).toBe("normal");
    expect(goal.reason).toBe("");
  });

  it("accepts a complete goal with all fields", () => {
    const input = {
      intent: "MINE_TASK" as const,
      target: "minecraft:oak_log",
      count: 8,
      position: { x: 100, y: 64, z: -200 },
      priority: "high" as const,
      reason: "Need wood for crafting planks",
      chat: "Time to get some wood!",
    };
    const goal = GoalSchema.parse(input);
    expect(goal).toEqual(input);
  });

  it("rejects an invalid intent", () => {
    expect(() => GoalSchema.parse({ intent: "INVALID_INTENT" })).toThrow();
  });

  it("rejects count below 1", () => {
    expect(() =>
      GoalSchema.parse({ intent: "MINE_TASK", count: 0 }),
    ).toThrow();
  });

  it("rejects count above 10000", () => {
    expect(() =>
      GoalSchema.parse({ intent: "MINE_TASK", count: 10001 }),
    ).toThrow();
  });

  it("rejects reason longer than 300 chars", () => {
    expect(() =>
      GoalSchema.parse({
        intent: "IDLE",
        reason: "x".repeat(301),
      }),
    ).toThrow();
  });

  it("accepts the new BUILD_TASK intent", () => {
    const goal = GoalSchema.parse({
      intent: "BUILD_TASK",
      target: "house_small",
      position: { x: 0, y: 64, z: 0 },
    });
    expect(goal.intent).toBe("BUILD_TASK");
  });

  it("accepts the new FISH_TASK intent", () => {
    const goal = GoalSchema.parse({ intent: "FISH_TASK", count: 5 });
    expect(goal.intent).toBe("FISH_TASK");
  });

  it("accepts the new ENCHANT_TASK intent", () => {
    const goal = GoalSchema.parse({
      intent: "ENCHANT_TASK",
      target: "minecraft:diamond_sword",
    });
    expect(goal.intent).toBe("ENCHANT_TASK");
  });

  it("defaults priority to 'normal' when not specified", () => {
    const goal = GoalSchema.parse({ intent: "IDLE" });
    expect(goal.priority).toBe("normal");
  });

  it("defaults reason to empty string", () => {
    const goal = GoalSchema.parse({ intent: "IDLE" });
    expect(goal.reason).toBe("");
  });
});

describe("PlannerResponseSchema", () => {
  it("accepts a valid response", () => {
    const input = {
      goal: { intent: "GOTO" },
      thought: "I should explore the area",
      confidence: 0.8,
    };
    const response = PlannerResponseSchema.parse(input);
    expect(response.thought).toBe("I should explore the area");
    expect(response.confidence).toBe(0.8);
  });

  it("defaults confidence to 0.5", () => {
    const response = PlannerResponseSchema.parse({
      goal: { intent: "IDLE" },
      thought: "Nothing to do",
    });
    expect(response.confidence).toBe(0.5);
  });

  it("rejects confidence above 1.0", () => {
    expect(() =>
      PlannerResponseSchema.parse({
        goal: { intent: "IDLE" },
        thought: "test",
        confidence: 1.5,
      }),
    ).toThrow();
  });

  it("rejects confidence below 0", () => {
    expect(() =>
      PlannerResponseSchema.parse({
        goal: { intent: "IDLE" },
        thought: "test",
        confidence: -0.1,
      }),
    ).toThrow();
  });

  it("rejects thought longer than 500 chars", () => {
    expect(() =>
      PlannerResponseSchema.parse({
        goal: { intent: "IDLE" },
        thought: "x".repeat(501),
      }),
    ).toThrow();
  });
});

describe("GoalResultSchema", () => {
  it("accepts a successful result", () => {
    const result = GoalResultSchema.parse({
      goal_id: "goal_123",
      success: true,
      message: "Mined 4 oak logs",
      steps_taken: 12,
      elapsed_ms: 4500,
    });
    expect(result.success).toBe(true);
    expect(result.steps_taken).toBe(12);
  });

  it("accepts a failed result", () => {
    const result = GoalResultSchema.parse({
      goal_id: "goal_456",
      success: false,
      message: "Could not find oak_log nearby",
      steps_taken: 3,
      elapsed_ms: 1200,
    });
    expect(result.success).toBe(false);
  });

  it("rejects negative steps_taken", () => {
    expect(() =>
      GoalResultSchema.parse({
        goal_id: "x",
        success: true,
        message: "x",
        steps_taken: -1,
        elapsed_ms: 0,
      }),
    ).toThrow();
  });

  it("rejects negative elapsed_ms", () => {
    expect(() =>
      GoalResultSchema.parse({
        goal_id: "x",
        success: true,
        message: "x",
        steps_taken: 0,
        elapsed_ms: -1,
      }),
    ).toThrow();
  });
});

describe("Type inference", () => {
  it("Goal type can be used as a typed object", () => {
    const goal: Goal = {
      intent: "BUILD_TASK",
      target: "house_small",
      position: { x: 0, y: 64, z: 0 },
      priority: "normal",
      reason: "",
    };
    expect(goal.intent).toBe("BUILD_TASK");
  });
});
