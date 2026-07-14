import { z } from "zod";

/**
 * Skill schema — a learned capability the agent has discovered or been taught.
 *
 * Skills are persisted to JSON and reloaded on startup. The agent's planner
 * can be told which skills it knows, so it doesn't try to, e.g., craft
 * a cake when it hasn't discovered the recipe yet.
 */
export const SkillSchema = z.object({
  /** Stable unique id, e.g. "craft.oak_planks" or "mine.iron_ore" */
  id: z.string().min(1),
  /** Human-readable name, e.g. "Craft Oak Planks" */
  name: z.string().min(1),
  /** Category — used for grouping in the dashboard */
  category: z.enum([
    "mining",
    "crafting",
    "building",
    "combat",
    "farming",
    "fishing",
    "enchanting",
    "smelting",
    "exploration",
    "social",
  ]),
  /** Required items in inventory for this skill to be applicable */
  requires_items: z.array(z.string()).default([]),
  /** Items this skill produces (for planning chain discovery) */
  produces_items: z.array(z.string()).default([]),
  /** Required UMAS intent (must be in IntentEnum) */
  required_intent: z.string(),
  /** Optional target item/block (for craft/mine/enchant skills) */
  target: z.string().optional(),
  /** Whether this skill was auto-discovered (true) or hardcoded (false) */
  discovered: z.boolean().default(false),
  /** ISO timestamp of when the skill was first learned */
  learned_at: z.string(),
  /** ISO timestamp of the last time the skill was successfully used */
  last_used_at: z.string().optional(),
  /** Number of times the skill has been successfully executed */
  success_count: z.number().int().min(0).default(0),
});

export type Skill = z.infer<typeof SkillSchema>;

export const SkillRegistrySchema = z.object({
  version: z.string().default("1.0.0"),
  skills: z.array(SkillSchema).default([]),
});

export type SkillRegistry = z.infer<typeof SkillRegistrySchema>;
