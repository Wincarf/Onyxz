import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import {
  SkillSchema,
  SkillRegistrySchema,
  type Skill,
  type SkillRegistry,
} from "../schemas/skills.js";

/**
 * SkillRegistry — manages the agent's learned capabilities.
 *
 * Skills are loaded from a JSON file on disk. The agent starts with a set of
 * hardcoded "innate" skills (basic mining, crafting) and can discover new
 * skills at runtime (e.g., after successfully crafting an item it didn't know
 * before, that craft becomes a discovered skill).
 *
 * The registry is also exposed to the dashboard via WebSocket so you can
 * watch the agent learn new things in real time.
 */
export class SkillRegistryManager {
  private registry: SkillRegistry = { version: "1.0.0", skills: [] };
  private readonly filePath: string;
  private listeners: Array<(skills: Skill[]) => void> = [];

  constructor(filePath: string = "data/skills/skills.json") {
    this.filePath = resolve(filePath);
  }

  /** Load skills from disk, or initialize with innate skills if no file exists. */
  load(): Skill[] {
    if (existsSync(this.filePath)) {
      try {
        const raw = readFileSync(this.filePath, "utf-8");
        const parsed = JSON.parse(raw);
        this.registry = SkillRegistrySchema.parse(parsed);
        return this.registry.skills;
      } catch (err) {
        console.error(`[Skills] Failed to load ${this.filePath}: ${err}`);
        this.registry = { version: "1.0.0", skills: [] };
      }
    }
    // First boot — seed with innate skills
    this.registry = { version: "1.0.0", skills: INNATE_SKILLS };
    this.save();
    return this.registry.skills;
  }

  /** Persist the registry to disk. */
  save(): void {
    const dir = dirname(this.filePath);
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    writeFileSync(this.filePath, JSON.stringify(this.registry, null, 2), "utf-8");
  }

  /** Get all known skills. */
  list(): Skill[] {
    return [...this.registry.skills];
  }

  /** Get skills in a specific category. */
  byCategory(category: Skill["category"]): Skill[] {
    return this.registry.skills.filter((s) => s.category === category);
  }

  /** Check if a skill with the given id is known. */
  knows(skillId: string): boolean {
    return this.registry.skills.some((s) => s.id === skillId);
  }

  /** Find a skill by id. */
  get(skillId: string): Skill | undefined {
    return this.registry.skills.find((s) => s.id === skillId);
  }

  /**
   * Discover a new skill. If the skill already exists, this is a no-op.
   * Returns true if a new skill was actually added.
   */
  discover(skill: Omit<Skill, "discovered" | "learned_at" | "success_count">): boolean {
    if (this.knows(skill.id)) return false;

    const newSkill: Skill = SkillSchema.parse({
      ...skill,
      discovered: true,
      learned_at: new Date().toISOString(),
      success_count: 0,
    });

    this.registry.skills.push(newSkill);
    this.save();
    this.notifyListeners();
    console.error(`[Skills] Discovered new skill: ${newSkill.id} (${newSkill.name})`);
    return true;
  }

  /** Mark a skill as successfully used (increments counter, updates timestamp). */
  recordSuccess(skillId: string): boolean {
    const skill = this.get(skillId);
    if (!skill) return false;
    skill.success_count += 1;
    skill.last_used_at = new Date().toISOString();
    this.save();
    this.notifyListeners();
    return true;
  }

  /** Subscribe to skill registry changes (for WebSocket broadcast). */
  subscribe(listener: (skills: Skill[]) => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notifyListeners(): void {
    const snapshot = this.list();
    for (const listener of this.listeners) {
      try {
        listener(snapshot);
      } catch (err) {
        console.error(`[Skills] Listener threw: ${err}`);
      }
    }
  }

  /**
   * Suggest next skills to learn based on current inventory and known skills.
   * Used by the planner to discover crafting chains.
   */
  suggestNextSkills(inventory: string[]): Skill[] {
    const knownIds = new Set(this.registry.skills.map((s) => s.id));
    const suggestions: Skill[] = [];

    for (const candidate of DISCOVERABLE_SKILLS) {
      if (knownIds.has(candidate.id)) continue;
      // Suggest if the agent has the required items
      const hasRequirements = candidate.requires_items.every((item) =>
        inventory.includes(item),
      );
      if (hasRequirements) {
        suggestions.push({
          ...candidate,
          discovered: false,
          learned_at: new Date().toISOString(),
          success_count: 0,
        });
      }
    }
    return suggestions;
  }
}

/**
 * Innate skills the agent starts with — basic survival and gathering.
 * These represent what a fresh player in Minecraft can do without
 * discovering anything.
 */
export const INNATE_SKILLS: Skill[] = [
  {
    id: "mine.oak_log",
    name: "Mine Oak Log",
    category: "mining",
    requires_items: [],
    produces_items: ["minecraft:oak_log"],
    required_intent: "MINE_TASK",
    target: "minecraft:oak_log",
    discovered: false,
    learned_at: new Date().toISOString(),
    success_count: 0,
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
    learned_at: new Date().toISOString(),
    success_count: 0,
  },
  {
    id: "craft.stick",
    name: "Craft Sticks",
    category: "crafting",
    requires_items: ["minecraft:oak_planks"],
    produces_items: ["minecraft:stick"],
    required_intent: "CRAFT_TASK",
    target: "minecraft:stick",
    discovered: false,
    learned_at: new Date().toISOString(),
    success_count: 0,
  },
  {
    id: "craft.crafting_table",
    name: "Craft Crafting Table",
    category: "crafting",
    requires_items: ["minecraft:oak_planks"],
    produces_items: ["minecraft:crafting_table"],
    required_intent: "CRAFT_TASK",
    target: "minecraft:crafting_table",
    discovered: false,
    learned_at: new Date().toISOString(),
    success_count: 0,
  },
  {
    id: "craft.wooden_pickaxe",
    name: "Craft Wooden Pickaxe",
    category: "crafting",
    requires_items: ["minecraft:oak_planks", "minecraft:stick"],
    produces_items: ["minecraft:wooden_pickaxe"],
    required_intent: "CRAFT_TASK",
    target: "minecraft:wooden_pickaxe",
    discovered: false,
    learned_at: new Date().toISOString(),
    success_count: 0,
  },
  {
    id: "mine.stone",
    name: "Mine Stone",
    category: "mining",
    requires_items: ["minecraft:wooden_pickaxe"],
    produces_items: ["minecraft:cobblestone"],
    required_intent: "MINE_TASK",
    target: "minecraft:stone",
    discovered: false,
    learned_at: new Date().toISOString(),
    success_count: 0,
  },
];

/**
 * Skills that can be discovered at runtime. The agent's planner checks
 * this list against current inventory to suggest new skills to learn.
 */
export const DISCOVERABLE_SKILLS: Array<
  Omit<Skill, "discovered" | "learned_at" | "success_count">
> = [
  {
    id: "craft.stone_pickaxe",
    name: "Craft Stone Pickaxe",
    category: "crafting",
    requires_items: ["minecraft:cobblestone", "minecraft:stick"],
    produces_items: ["minecraft:stone_pickaxe"],
    required_intent: "CRAFT_TASK",
    target: "minecraft:stone_pickaxe",
  },
  {
    id: "craft.iron_pickaxe",
    name: "Craft Iron Pickaxe",
    category: "crafting",
    requires_items: ["minecraft:iron_ingot", "minecraft:stick"],
    produces_items: ["minecraft:iron_pickaxe"],
    required_intent: "CRAFT_TASK",
    target: "minecraft:iron_pickaxe",
  },
  {
    id: "craft.torch",
    name: "Craft Torches",
    category: "crafting",
    requires_items: ["minecraft:coal", "minecraft:stick"],
    produces_items: ["minecraft:torch"],
    required_intent: "CRAFT_TASK",
    target: "minecraft:torch",
  },
  {
    id: "craft.furnace",
    name: "Craft Furnace",
    category: "crafting",
    requires_items: ["minecraft:cobblestone"],
    produces_items: ["minecraft:furnace"],
    required_intent: "CRAFT_TASK",
    target: "minecraft:furnace",
  },
  {
    id: "smelt.iron_ingot",
    name: "Smelt Iron Ingot",
    category: "smelting",
    requires_items: ["minecraft:raw_iron", "minecraft:coal"],
    produces_items: ["minecraft:iron_ingot"],
    required_intent: "SMELT_TASK",
    target: "minecraft:iron_ingot",
  },
  {
    id: "build.house_small",
    name: "Build Small House",
    category: "building",
    requires_items: ["minecraft:oak_planks"],
    produces_items: [],
    required_intent: "BUILD_TASK",
    target: "house_small",
  },
  {
    id: "build.torch_perimeter",
    name: "Light Area with Torches",
    category: "building",
    requires_items: ["minecraft:torch"],
    produces_items: [],
    required_intent: "BUILD_TASK",
    target: "torch_perimeter",
  },
  {
    id: "fish.cod",
    name: "Fish for Cod",
    category: "fishing",
    requires_items: ["minecraft:fishing_rod"],
    produces_items: ["minecraft:cod"],
    required_intent: "FISH_TASK",
    target: "minecraft:cod",
  },
  {
    id: "enchant.sword",
    name: "Enchant Sword",
    category: "enchanting",
    requires_items: ["minecraft:diamond_sword", "minecraft:lapis_lazuli"],
    produces_items: ["minecraft:enchanted_sword"],
    required_intent: "ENCHANT_TASK",
    target: "minecraft:diamond_sword",
  },
];

/** Singleton instance used across the agent. */
export const skillRegistry = new SkillRegistryManager(
  process.env.SKILLS_FILE || "data/skills/skills.json",
);
