// Types for the Onyxz dashboard — mirror the backend's Pydantic schemas.

export interface Position {
  x: number;
  y: number;
  z: number;
}

export interface ItemStack {
  name: string;
  count: number;
  displayName?: string;
}

export interface NearbyBlock {
  name: string;
  count: number;
  closest_distance: number;
  direction: "north" | "south" | "east" | "west" | "up" | "down" | "nearby";
}

export interface NearbyEntity {
  name: string;
  type: "mob" | "player" | "animal" | "item";
  position: Position;
  distance: number;
  is_hostile: boolean;
}

export interface Observation {
  timestamp: number;
  health: number;
  food: number;
  saturation: number;
  oxygen?: number;
  position: Position;
  biome: string;
  time_of_day: "day" | "night" | "dusk" | "dawn";
  is_in_danger: boolean;
  equipped_item: string;
  inventory_summary: ItemStack[];
  nearby_blocks: NearbyBlock[];
  nearby_entities: NearbyEntity[];
  recent_events: string[];
}

export type Intent =
  | "GOTO"
  | "MINE_TASK"
  | "CRAFT_TASK"
  | "PLACE_TASK"
  | "FOLLOW_PLAYER"
  | "SURVIVE"
  | "EQUIP_TASK"
  | "SMELT_TASK"
  | "DROP_TASK"
  | "ATTACK_TASK"
  | "DEPOSIT_TASK"
  | "WITHDRAW_TASK"
  | "IDLE"
  | "BUILD_TASK"
  | "FISH_TASK"
  | "ENCHANT_TASK";

export type Priority = "low" | "normal" | "high" | "critical";

export interface Goal {
  intent: Intent;
  target?: string;
  count?: number;
  position?: Position;
  priority: Priority;
  reason: string;
  chat?: string;
}

export interface GoalResult {
  goal_id: string;
  success: boolean;
  message: string;
  steps_taken: number;
  elapsed_ms: number;
}

export interface AgentStatus {
  is_active: boolean;
  current_goal: Goal | null;
  last_thought: string;
  last_result: GoalResult | null;
  last_state: Observation | null;
  score: number;
  achievements: string[];
}

export type SkillCategory =
  | "mining"
  | "crafting"
  | "building"
  | "combat"
  | "farming"
  | "fishing"
  | "enchanting"
  | "smelting"
  | "exploration"
  | "social";

export interface Skill {
  id: string;
  name: string;
  category: SkillCategory;
  requires_items: string[];
  produces_items: string[];
  required_intent: string;
  target?: string;
  discovered: boolean;
  learned_at: string;
  last_used_at?: string;
  success_count: number;
}

// WebSocket event types
export type WSEvent =
  | { type: "snapshot"; timestamp: string; data: AgentStatus }
  | { type: "state"; timestamp: string; data: AgentStatus }
  | { type: "chat"; timestamp: string; data: { username: string; message: string } }
  | {
      type: "goal";
      timestamp: string;
      data: { event: "started" | "succeeded" | "failed"; goal?: Goal; result?: GoalResult };
    }
  | { type: "skills"; timestamp: string; data: { skills: Skill[] } }
  | { type: "log"; timestamp: string; data: { level: string; module: string; message: string } }
  | { type: "command_ack"; data: { command: string; status: string } }
  | { type: "pong" };

export type ConnectionState = "connecting" | "connected" | "disconnected" | "mock";

export interface ChatMessage {
  id: string;
  username: string;
  message: string;
  timestamp: string;
  isAgent: boolean;
}
