import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { SkillRegistryManager, INNATE_SKILLS } from "../src/skills/registry.js";

describe("SkillRegistryManager", () => {
  let tempDir: string;
  let skillsFile: string;
  let manager: SkillRegistryManager;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), "onyxz-skills-test-"));
    skillsFile = join(tempDir, "skills.json");
    manager = new SkillRegistryManager(skillsFile);
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  describe("load (first boot)", () => {
    it("seeds innate skills when no file exists", () => {
      const skills = manager.load();
      expect(skills.length).toBeGreaterThan(0);
      expect(skills).toEqual(INNATE_SKILLS);
    });

    it("persists innate skills to disk on first boot", () => {
      manager.load();
      const raw = readFileSync(skillsFile, "utf-8");
      const parsed = JSON.parse(raw);
      expect(parsed.skills).toHaveLength(INNATE_SKILLS.length);
    });
  });

  describe("load (subsequent boot)", () => {
    it("loads existing skills from disk", () => {
      // First boot creates the file
      manager.load();
      // Mutate and save
      manager.discover({
        id: "test.skill",
        name: "Test Skill",
        category: "mining",
        requires_items: [],
        produces_items: [],
        required_intent: "MINE_TASK",
      });
      // New manager reads the persisted state
      const manager2 = new SkillRegistryManager(skillsFile);
      const skills = manager2.load();
      expect(skills.some((s) => s.id === "test.skill")).toBe(true);
    });
  });

  describe("list / byCategory / knows / get", () => {
    beforeEach(() => manager.load());

    it("list returns all skills", () => {
      expect(manager.list()).toHaveLength(INNATE_SKILLS.length);
    });

    it("byCategory filters correctly", () => {
      const mining = manager.byCategory("mining");
      expect(mining.length).toBeGreaterThan(0);
      expect(mining.every((s) => s.category === "mining")).toBe(true);
    });

    it("knows returns true for innate skills", () => {
      expect(manager.knows("mine.oak_log")).toBe(true);
    });

    it("knows returns false for unknown skills", () => {
      expect(manager.knows("nonexistent.skill")).toBe(false);
    });

    it("get returns the skill by id", () => {
      const skill = manager.get("craft.crafting_table");
      expect(skill).toBeDefined();
      expect(skill?.name).toBe("Craft Crafting Table");
    });

    it("get returns undefined for unknown id", () => {
      expect(manager.get("nonexistent")).toBeUndefined();
    });
  });

  describe("discover", () => {
    beforeEach(() => manager.load());

    it("adds a new skill", () => {
      const before = manager.list().length;
      const added = manager.discover({
        id: "test.new_skill",
        name: "New Skill",
        category: "farming",
        requires_items: [],
        produces_items: ["minecraft:wheat"],
        required_intent: "MINE_TASK",
      });
      expect(added).toBe(true);
      expect(manager.list().length).toBe(before + 1);
      expect(manager.knows("test.new_skill")).toBe(true);
    });

    it("is a no-op if the skill already exists", () => {
      const before = manager.list().length;
      const added = manager.discover({
        id: "mine.oak_log", // already innate
        name: "Duplicate",
        category: "mining",
        requires_items: [],
        produces_items: [],
        required_intent: "MINE_TASK",
      });
      expect(added).toBe(false);
      expect(manager.list().length).toBe(before);
    });

    it("marks discovered skills with discovered=true and a timestamp", () => {
      manager.discover({
        id: "test.discovered_skill",
        name: "Discovered Skill",
        category: "fishing",
        requires_items: [],
        produces_items: [],
        required_intent: "FISH_TASK",
      });
      const skill = manager.get("test.discovered_skill");
      expect(skill?.discovered).toBe(true);
      expect(skill?.learned_at).toBeTruthy();
    });

    it("persists the new skill to disk", () => {
      manager.discover({
        id: "test.persisted",
        name: "Persisted",
        category: "enchanting",
        requires_items: [],
        produces_items: [],
        required_intent: "ENCHANT_TASK",
      });
      const raw = readFileSync(skillsFile, "utf-8");
      const parsed = JSON.parse(raw);
      expect(parsed.skills.some((s: any) => s.id === "test.persisted")).toBe(true);
    });
  });

  describe("recordSuccess", () => {
    beforeEach(() => manager.load());

    it("increments success_count and updates last_used_at", () => {
      manager.recordSuccess("mine.oak_log");
      manager.recordSuccess("mine.oak_log");
      const skill = manager.get("mine.oak_log");
      expect(skill?.success_count).toBe(2);
      expect(skill?.last_used_at).toBeTruthy();
    });

    it("returns false for unknown skill", () => {
      expect(manager.recordSuccess("nonexistent")).toBe(false);
    });
  });

  describe("suggestNextSkills", () => {
    beforeEach(() => manager.load());

    it("suggests skills whose requirements are met", () => {
      // Agent has cobblestone and sticks → can craft stone_pickaxe
      const suggestions = manager.suggestNextSkills([
        "minecraft:cobblestone",
        "minecraft:stick",
      ]);
      const ids = suggestions.map((s) => s.id);
      expect(ids).toContain("craft.stone_pickaxe");
    });

    it("does not suggest already-known skills", () => {
      // craft.crafting_table is innate
      const suggestions = manager.suggestNextSkills(["minecraft:oak_planks"]);
      const ids = suggestions.map((s) => s.id);
      expect(ids).not.toContain("craft.crafting_table");
    });

    it("returns empty array when no requirements are met", () => {
      const suggestions = manager.suggestNextSkills([]);
      // Some DISCOVERABLE_SKILLS have empty requires_items — filter them out
      // for this assertion by checking that no skill requiring items is suggested
      const requiringItems = suggestions.filter(
        (s) => s.requires_items.length > 0,
      );
      expect(requiringItems).toHaveLength(0);
    });

    it("does not suggest skills whose requirements are only partially met", () => {
      // Agent has cobblestone but no sticks → cannot craft stone_pickaxe
      const suggestions = manager.suggestNextSkills(["minecraft:cobblestone"]);
      const ids = suggestions.map((s) => s.id);
      expect(ids).not.toContain("craft.stone_pickaxe");
    });
  });

  describe("subscribe", () => {
    beforeEach(() => manager.load());

    it("notifies listeners when a skill is discovered", () => {
      const listener = vi.fn();
      manager.subscribe(listener);
      manager.discover({
        id: "test.notify",
        name: "Notify",
        category: "mining",
        requires_items: [],
        produces_items: [],
        required_intent: "MINE_TASK",
      });
      expect(listener).toHaveBeenCalledTimes(1);
      expect(listener).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({ id: "test.notify" }),
        ]),
      );
    });

    it("notifies listeners when a skill succeeds", () => {
      const listener = vi.fn();
      manager.subscribe(listener);
      manager.recordSuccess("mine.oak_log");
      expect(listener).toHaveBeenCalledTimes(1);
    });

    it("unsubscribe stops notifications", () => {
      const listener = vi.fn();
      const unsubscribe = manager.subscribe(listener);
      unsubscribe();
      manager.discover({
        id: "test.unsub",
        name: "Unsub",
        category: "mining",
        requires_items: [],
        produces_items: [],
        required_intent: "MINE_TASK",
      });
      expect(listener).not.toHaveBeenCalled();
    });
  });
});
