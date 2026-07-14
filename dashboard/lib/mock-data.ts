import type {
  AgentStatus,
  ChatMessage,
  Skill,
} from "./types";

// Mock agent state — used when the backend WebSocket is not available.
// Lets the dashboard be demoed standalone.

const MOCK_SKILLS: Skill[] = [
  {
    id: "mine.oak_log",
    name: "Mine Oak Log",
    category: "mining",
    requires_items: [],
    produces_items: ["minecraft:oak_log"],
    required_intent: "MINE_TASK",
    target: "minecraft:oak_log",
    discovered: false,
    learned_at: "2026-07-13T10:00:00Z",
    last_used_at: "2026-07-13T10:05:00Z",
    success_count: 12,
  },
  {
    id: "craft.oak_planks",
    name: "Craft Oak Planks",
    category: "crafting",
    requires_items: ["minecraft:oak_log"],
    produces_items: ["minecraft:oak_planks"],
    required_intent: "CRAFT_TASK",
    target: "minecraft:oak_planks",
    discovered: false,
    learned_at: "2026-07-13T10:01:00Z",
    success_count: 8,
  },
  {
    id: "craft.crafting_table",
    name: "Craft Crafting Table",
    category: "crafting",
    requires_items: ["minecraft:oak_planks"],
    produces_items: ["minecraft:crafting_table"],
    required_intent: "CRAFT_TASK",
    target: "minecraft:crafting_table",
    discovered: true,
    learned_at: "2026-07-13T10:02:00Z",
    success_count: 1,
  },
  {
    id: "craft.wooden_pickaxe",
    name: "Craft Wooden Pickaxe",
    category: "crafting",
    requires_items: ["minecraft:oak_planks", "minecraft:stick"],
    produces_items: ["minecraft:wooden_pickaxe"],
    required_intent: "CRAFT_TASK",
    target: "minecraft:wooden_pickaxe",
    discovered: true,
    learned_at: "2026-07-13T10:03:00Z",
    success_count: 1,
  },
  {
    id: "mine.stone",
    name: "Mine Stone",
    category: "mining",
    requires_items: ["minecraft:wooden_pickaxe"],
    produces_items: ["minecraft:cobblestone"],
    required_intent: "MINE_TASK",
    target: "minecraft:stone",
    discovered: true,
    learned_at: "2026-07-13T10:04:00Z",
    success_count: 5,
  },
  {
    id: "build.house_small",
    name: "Build Small House",
    category: "building",
    requires_items: ["minecraft:oak_planks"],
    produces_items: [],
    required_intent: "BUILD_TASK",
    target: "house_small",
    discovered: true,
    learned_at: "2026-07-13T10:06:00Z",
    success_count: 1,
  },
];

const MOCK_INTENTS = [
  { intent: "MINE_TASK" as const, target: "minecraft:oak_log", reason: "Need wood for crafting" },
  { intent: "CRAFT_TASK" as const, target: "minecraft:oak_planks", reason: "Convert logs to planks" },
  { intent: "GOTO" as const, reason: "Exploring the area for resources" },
  { intent: "MINE_TASK" as const, target: "minecraft:stone", reason: "Need cobblestone for tools" },
  { intent: "BUILD_TASK" as const, target: "house_small", reason: "Shelter before nightfall" },
  { intent: "FISH_TASK" as const, count: 3, reason: "Looking for food" },
];

const MOCK_CHAT_USERNAMES = ["Fongen", "Steve", "Alex"];
const MOCK_CHAT_MESSAGES = [
  "anyone seen diamonds around here?",
  "brb, building a house",
  "got 4 oak logs, nice",
  "watch out, creeper nearby",
  "time to fish!",
  "found coal, finally",
  "this pickaxe is about to break",
  "where's the nearest village?",
];

let mockPosition = { x: 0, y: 64, z: 0 };

export function getMockStatus(): AgentStatus {
  return {
    is_active: true,
    current_goal: {
      intent: "MINE_TASK",
      target: "minecraft:oak_log",
      count: 4,
      priority: "normal",
      reason: "Need wood for crafting planks",
      chat: "Time to get some wood!",
    },
    last_thought: "I see oak logs 5 blocks north. I should collect wood for crafting.",
    last_result: {
      goal_id: "goal_001",
      success: true,
      message: "Mined 4 oak logs",
      steps_taken: 8,
      elapsed_ms: 3200,
    },
    last_state: {
      timestamp: Date.now() / 1000,
      health: 18,
      food: 16,
      saturation: 5,
      position: mockPosition,
      biome: "plains",
      time_of_day: "day",
      is_in_danger: false,
      equipped_item: "minecraft:wooden_axe",
      inventory_summary: [
        { name: "minecraft:oak_log", count: 8, displayName: "Oak Log" },
        { name: "minecraft:oak_planks", count: 32, displayName: "Oak Planks" },
        { name: "minecraft:stick", count: 16, displayName: "Stick" },
        { name: "minecraft:wooden_axe", count: 1, displayName: "Wooden Axe" },
        { name: "minecraft:wooden_pickaxe", count: 1, displayName: "Wooden Pickaxe" },
        { name: "minecraft:cobblestone", count: 14, displayName: "Cobblestone" },
        { name: "minecraft:coal", count: 3, displayName: "Coal" },
        { name: "minecraft:torch", count: 12, displayName: "Torch" },
        { name: "minecraft:crafting_table", count: 1, displayName: "Crafting Table" },
        { name: "minecraft:apple", count: 2, displayName: "Apple" },
      ],
      nearby_blocks: [
        { name: "oak_log", count: 4, closest_distance: 5, direction: "north" },
        { name: "stone", count: 50, closest_distance: 8, direction: "down" },
        { name: "dirt", count: 30, closest_distance: 2, direction: "down" },
        { name: "coal_ore", count: 3, closest_distance: 12, direction: "east" },
      ],
      nearby_entities: [
        {
          name: "cow",
          type: "animal",
          position: { x: 5, y: 64, z: -3 },
          distance: 5.83,
          is_hostile: false,
        },
        {
          name: "sheep",
          type: "animal",
          position: { x: -8, y: 64, z: 2 },
          distance: 8.25,
          is_hostile: false,
        },
        {
          name: "zombie",
          type: "mob",
          position: { x: 12, y: 64, z: 8 },
          distance: 14.42,
          is_hostile: true,
        },
      ],
      recent_events: ["Mined oak_log x4", "Picked up oak_log x4"],
    },
    score: 245,
    achievements: [
      "Discovered Oak Log (+20)",
      "Crafted Oak Planks (+20)",
      "Crafted Crafting Table (+50)",
      "Discovered Cobblestone (+20)",
      "Built Small House (+50)",
      "Explored new chunk (+5) x15",
    ],
  };
}

export function getMockSkills(): Skill[] {
  return MOCK_SKILLS;
}

// Advance the mock state by one tick — called every 3 seconds by the mock driver
export function tickMockStatus(status: AgentStatus): AgentStatus {
  // Move the agent a bit
  const dx = (Math.random() - 0.5) * 4;
  const dz = (Math.random() - 0.5) * 4;
  mockPosition = {
    x: Math.round((mockPosition.x + dx) * 10) / 10,
    y: 64,
    z: Math.round((mockPosition.z + dz) * 10) / 10,
  };

  // Occasionally pick a new goal
  if (Math.random() < 0.4) {
    const pick = MOCK_INTENTS[Math.floor(Math.random() * MOCK_INTENTS.length)];
    status.current_goal = {
      ...pick,
      priority: "normal",
      reason: pick.reason,
    } as any;
  }

  // Update inventory counts slightly
  if (status.last_state) {
    status.last_state.position = { ...mockPosition };
    status.last_state.timestamp = Date.now() / 1000;
    // Random health/food fluctuation
    status.last_state.health = Math.max(1, Math.min(20, status.last_state.health + (Math.random() - 0.5) * 2));
    status.last_state.food = Math.max(1, Math.min(20, status.last_state.food + (Math.random() - 0.5) * 2));
    // Move nearby entities
    status.last_state.nearby_entities = status.last_state.nearby_entities.map((e) => ({
      ...e,
      position: {
        x: e.position.x + (Math.random() - 0.5) * 2,
        y: e.position.y,
        z: e.position.z + (Math.random() - 0.5) * 2,
      },
    }));
  }

  // Occasionally bump the score
  if (Math.random() < 0.3) {
    status.score += Math.floor(Math.random() * 20) + 5;
  }

  return { ...status };
}

export function randomMockChat(): ChatMessage {
  const isAgent = Math.random() < 0.5;
  const username = isAgent ? "Fongen" : MOCK_CHAT_USERNAMES[Math.floor(Math.random() * MOCK_CHAT_USERNAMES.length)];
  const message = MOCK_CHAT_MESSAGES[Math.floor(Math.random() * MOCK_CHAT_MESSAGES.length)];
  return {
    id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    username,
    message,
    timestamp: new Date().toISOString(),
    isAgent,
  };
}
