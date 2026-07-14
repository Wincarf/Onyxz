import { describe, it, expect } from "vitest";
import {
  ObservationSchema,
  PositionSchema,
  ItemStackSchema,
  NearbyBlockSchema,
  NearbyEntitySchema,
  EquipmentSchema,
} from "../src/schemas/observation.js";

describe("PositionSchema", () => {
  it("accepts a valid 3D position", () => {
    const pos = PositionSchema.parse({ x: 1.5, y: 64, z: -100.25 });
    expect(pos).toEqual({ x: 1.5, y: 64, z: -100.25 });
  });

  it("accepts zero coordinates", () => {
    expect(() => PositionSchema.parse({ x: 0, y: 0, z: 0 })).not.toThrow();
  });

  it("accepts negative coordinates", () => {
    expect(() => PositionSchema.parse({ x: -64, y: -32, z: -100 })).not.toThrow();
  });

  it("rejects missing field", () => {
    expect(() => PositionSchema.parse({ x: 1, y: 2 })).toThrow();
  });
});

describe("ItemStackSchema", () => {
  it("accepts a valid item stack", () => {
    const item = ItemStackSchema.parse({
      name: "oak_log",
      count: 32,
      displayName: "Oak Log",
    });
    expect(item.displayName).toBe("Oak Log");
  });

  it("accepts without optional displayName", () => {
    const item = ItemStackSchema.parse({ name: "stick", count: 4 });
    expect(item.displayName).toBeUndefined();
  });

  it("rejects count of 0", () => {
    expect(() => ItemStackSchema.parse({ name: "x", count: 0 })).toThrow();
  });

  it("rejects count above 10000", () => {
    expect(() => ItemStackSchema.parse({ name: "x", count: 10001 })).toThrow();
  });
});

describe("NearbyBlockSchema", () => {
  it("accepts a valid nearby block", () => {
    const block = NearbyBlockSchema.parse({
      name: "oak_log",
      count: 5,
      closest_distance: 3.2,
      direction: "north",
    });
    expect(block.direction).toBe("north");
  });

  it("rejects invalid direction", () => {
    expect(() =>
      NearbyBlockSchema.parse({
        name: "x",
        count: 1,
        closest_distance: 1,
        direction: "northwest",
      }),
    ).toThrow();
  });

  it("accepts all valid directions", () => {
    const directions = ["north", "south", "east", "west", "up", "down", "nearby"];
    for (const direction of directions) {
      expect(() =>
        NearbyBlockSchema.parse({
          name: "x",
          count: 1,
          closest_distance: 1,
          direction,
        }),
      ).not.toThrow();
    }
  });
});

describe("NearbyEntitySchema", () => {
  it("accepts a hostile mob", () => {
    const entity = NearbyEntitySchema.parse({
      name: "zombie",
      type: "mob",
      position: { x: 5, y: 64, z: 3 },
      distance: 5.83,
      is_hostile: true,
    });
    expect(entity.is_hostile).toBe(true);
  });

  it("accepts a passive animal", () => {
    const entity = NearbyEntitySchema.parse({
      name: "cow",
      type: "animal",
      position: { x: 0, y: 64, z: 0 },
      distance: 0,
      is_hostile: false,
    });
    expect(entity.type).toBe("animal");
  });

  it("accepts a player entity", () => {
    const entity = NearbyEntitySchema.parse({
      name: "Steve",
      type: "player",
      position: { x: 10, y: 64, z: 10 },
      distance: 14.1,
      is_hostile: false,
    });
    expect(entity.type).toBe("player");
  });
});

describe("EquipmentSchema", () => {
  it("accepts full equipment", () => {
    const eq = EquipmentSchema.parse({
      head: "minecraft:diamond_helmet",
      chest: "minecraft:diamond_chestplate",
      legs: "minecraft:diamond_leggings",
      feet: "minecraft:diamond_boots",
      mainhand: "minecraft:diamond_sword",
      offhand: "minecraft:shield",
    });
    expect(eq.head).toBe("minecraft:diamond_helmet");
  });

  it("accepts empty equipment (all null)", () => {
    const eq = EquipmentSchema.parse({
      head: null,
      chest: null,
      legs: null,
      feet: null,
      mainhand: null,
      offhand: null,
    });
    expect(eq.head).toBeNull();
  });

  it("accepts partial equipment", () => {
    const eq = EquipmentSchema.parse({
      mainhand: "minecraft:stone_pickaxe",
    });
    expect(eq.head).toBeUndefined();
    expect(eq.mainhand).toBe("minecraft:stone_pickaxe");
  });
});

describe("ObservationSchema", () => {
  const validObservation = {
    timestamp: 1700000000,
    health: 20,
    food: 20,
    saturation: 5,
    position: { x: 0, y: 64, z: 0 },
    biome: "plains",
    time_of_day: "day",
    is_in_danger: false,
    equipped_item: "empty",
    inventory_summary: [],
    nearby_blocks: [],
    nearby_entities: [],
    recent_events: [],
  };

  it("accepts a minimal valid observation", () => {
    const obs = ObservationSchema.parse(validObservation);
    expect(obs.health).toBe(20);
    expect(obs.recent_events).toEqual([]);
  });

  it("rejects health above 1000", () => {
    expect(() =>
      ObservationSchema.parse({ ...validObservation, health: 1001 }),
    ).toThrow();
  });

  it("rejects invalid time_of_day", () => {
    expect(() =>
      ObservationSchema.parse({ ...validObservation, time_of_day: "morning" }),
    ).toThrow();
  });

  it("accepts optional equipment field", () => {
    const obs = ObservationSchema.parse({
      ...validObservation,
      equipment: {
        mainhand: "minecraft:iron_pickaxe",
      },
    });
    expect(obs.equipment?.mainhand).toBe("minecraft:iron_pickaxe");
  });

  it("accepts optional oxygen field", () => {
    const obs = ObservationSchema.parse({
      ...validObservation,
      oxygen: 10,
    });
    expect(obs.oxygen).toBe(10);
  });

  it("accepts negative oxygen (drowning)", () => {
    const obs = ObservationSchema.parse({
      ...validObservation,
      oxygen: -5,
    });
    expect(obs.oxygen).toBe(-5);
  });

  it("accepts optional terrain_relief", () => {
    const obs = ObservationSchema.parse({
      ...validObservation,
      terrain_relief: {
        center: 0,
        north: 1,
        south: -1,
        east: 0,
        west: 2,
      },
    });
    expect(obs.terrain_relief?.center).toBe(0);
  });

  it("defaults recent_events to empty array", () => {
    const obs = ObservationSchema.parse({
      ...validObservation,
      recent_events: undefined,
    });
    expect(obs.recent_events).toEqual([]);
  });
});
