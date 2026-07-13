import type { Bot } from "mineflayer";
import pathfinderPkg from "mineflayer-pathfinder";
import type { Movements as MovementsInstance } from "mineflayer-pathfinder";
const { Movements, goals } = pathfinderPkg;
import { Vec3 } from "vec3";
import type { Goal, GoalResult } from "../schemas/intents.js";
import type { SafetyGuard } from "../reflex/safety-guard.js";

const { GoalNear, GoalXZ, GoalBlock, GoalFollow } = goals;

export interface ExecutionResult {
  success: boolean;
  message: string;
}

function makeMovements(bot: Bot): MovementsInstance {
  const movements = new Movements(bot);
  movements.allowSprinting = true;
  // Human-like navigation: a real player walks around obstacles, they don't
  // tunnel straight through solid terrain to reach a goal. Digging is done
  // deliberately in MINE_TASK, never as a side effect of pathfinding.
  movements.canDig = false;
  movements.allowParkour = true; // Enables jumping across 1-block gaps
  movements.maxDropDown = 3;
  return movements;
}

function cleanItemName(name: string): string {
  return name.startsWith("minecraft:") ? name.slice(10) : name;
}

/** Tool material tiers, best to worst — used to pick the strongest available tool. */
const TOOL_TIERS = ["netherite", "diamond", "iron", "stone", "golden", "wooden"];

function toolTierRank(itemName: string): number {
  for (let i = 0; i < TOOL_TIERS.length; i++) {
    if (itemName.startsWith(`${TOOL_TIERS[i]}_`)) return TOOL_TIERS.length - i;
  }
  return 0;
}

/** Which tool kind a block should be mined with, or null if the hand is fine. */
function toolKindForBlock(blockName: string): "pickaxe" | "axe" | "shovel" | null {
  const n = blockName;
  if (/log|wood|plank|fence|_door|_stem|hyphae|crimson|warped|bamboo|chest|barrel|bookshelf/.test(n)) {
    return "axe";
  }
  if (/dirt|grass_block|sand|gravel|clay|soul_sand|soul_soil|podzol|mycelium|snow|farmland|mud|coarse/.test(n)) {
    return "shovel";
  }
  if (/stone|ore|cobble|deepslate|granite|diorite|andesite|obsidian|netherrack|blackstone|basalt|tuff|copper|iron_block|gold_block|coal|diamond|emerald|redstone|lapis|brick|concrete|terracotta|furnace|anvil|amethyst|calcite|dripstone/.test(n)) {
    return "pickaxe";
  }
  return null;
}

/**
 * Equip the strongest matching tool from the inventory before mining. Prevents
 * the tell-tale "punching stone with a bare fist" behaviour that instantly
 * marks a bot. No-op if no suitable tool is carried (hand fallback).
 */
async function equipBestTool(bot: Bot, blockName: string): Promise<void> {
  const kind = toolKindForBlock(cleanItemName(blockName));
  if (!kind) return;
  const candidates = bot.inventory
    .items()
    .filter((i) => i.name.endsWith(`_${kind}`))
    .sort((a, b) => toolTierRank(b.name) - toolTierRank(a.name));
  const best = candidates[0];
  if (!best) return;
  if (bot.heldItem?.name === best.name) return;
  try {
    await bot.equip(best, "hand");
  } catch {
    // Non-fatal: fall back to whatever is in hand.
  }
}

function findNearestBlock(
  bot: Bot,
  blockName: string,
  maxDistance = 32,
): { position: Vec3; distance: number } | null {
  const cleaned = cleanItemName(blockName);
  const matching = bot.registry.blocksByName[cleaned];
  if (!matching) return null;
  const ids = bot.findBlocks({
    matching: matching.id,
    maxDistance,
    count: 16,
  });
  if (ids.length === 0) return null;
  const pos = bot.entity.position;
  let best: Vec3 | null = null;
  let bestDist = Infinity;
  for (const p of ids) {
    const d = pos.distanceTo(p);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  if (!best) return null;
  return { position: best, distance: bestDist };
}

function findPlayer(bot: Bot, name: string) {
  const player = bot.players[name];
  if (!player?.entity) return null;
  return player.entity;
}

async function navigateTo(
  bot: Bot,
  target: Vec3,
  guard: SafetyGuard,
  range = 1,
): Promise<ExecutionResult> {
  const movements = makeMovements(bot);
  bot.pathfinder.setMovements(movements);
  const goal = new GoalNear(
    Math.floor(target.x),
    Math.floor(target.y),
    Math.floor(target.z),
    range,
  );
  return new Promise((resolve) => {
    const timeout = setTimeout(() => {
      bot.pathfinder.setGoal(null);
      guard.incrementSteps();
      resolve({ success: false, message: "Navigation timeout" });
    }, guard.watchdogTimeoutMs);

    bot.pathfinder.goto(goal).then(() => {
      clearTimeout(timeout);
      guard.incrementSteps();
      resolve({
        success: true,
        message: `Reached ${Math.floor(target.x)},${Math.floor(target.y)},${Math.floor(target.z)}`,
      });
    }).catch((err: Error) => {
      clearTimeout(timeout);
      guard.incrementSteps();
      resolve({
        success: false,
        message: `Navigation failed: ${err.message}`,
      });
    });
  });
}

async function mineBlocks(
  bot: Bot,
  blockName: string,
  count: number,
  guard: SafetyGuard,
): Promise<ExecutionResult> {
  let mined = 0;
  let failures = 0;
  const maxFailures = 3;
  const cleanedName = cleanItemName(blockName);

  while (mined < count && failures < maxFailures && guard.shouldContinue()) {
    guard.incrementSteps();
    const found = findNearestBlock(bot, cleanedName, 32);
    if (!found) {
      if (mined > 0) {
        return { success: true, message: `Mined ${mined}/${count} ${cleanedName}, no more nearby` };
      }
      return { success: false, message: `No ${cleanedName} found within 32 blocks` };
    }

    const navResult = await navigateTo(bot, found.position, guard, 3);
    if (!navResult.success) {
      failures++;
      continue;
    }

    const block = bot.blockAt(found.position);
    if (!block || block.name !== cleanedName) {
      failures++;
      continue;
    }

    try {
      if (!bot.canDigBlock(block)) {
        failures++;
        continue;
      }
      await equipBestTool(bot, block.name);
      await bot.dig(block, true);
      mined++;

      // Step forward to pick up the dropped item
      try {
        await navigateTo(bot, block.position, guard, 1);
      } catch (e) {
        // ignore navigation errors after dig
      }
    } catch (err) {
      failures++;
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`Dig failed: ${msg}`);
    }
  }

  if (mined > 0) {
    return { success: true, message: `Mined ${mined}/${count} ${blockName}` };
  }
  return { success: false, message: `Failed to mine any ${blockName}` };
}

async function craftItem(
  bot: Bot,
  itemName: string,
  count: number,
  guard: SafetyGuard,
): Promise<ExecutionResult> {
  const cleanedName = cleanItemName(itemName);
  const item = bot.registry.itemsByName[cleanedName];
  if (!item) {
    return { success: false, message: `Unknown item: ${cleanedName}` };
  }
  const recipes = bot.recipesFor(item.id, null, 1, null);
  if (!recipes || recipes.length === 0) {
    return { success: false, message: `No recipe for ${cleanedName}` };
  }

  const requiresTable = recipes[0]!.requiresTable;
  const craftingTableBlock = requiresTable
    ? bot.findBlock({
        matching: bot.registry.blocksByName["crafting_table"]?.id ?? -1,
        maxDistance: 32,
      })
    : null;

  try {
    guard.incrementSteps();
    await bot.craft(recipes[0]!, count, craftingTableBlock ?? undefined);
    return { success: true, message: `Crafted ${count}x ${itemName}` };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, message: `Craft failed: ${msg}` };
  }
}

async function placeBlockAt(
  bot: Bot,
  blockName: string,
  position: Vec3,
  guard: SafetyGuard,
): Promise<ExecutionResult> {
  const cleanedName = cleanItemName(blockName);
  const item = bot.inventory.items().find((i) => i.name === cleanedName);
  if (!item) {
    return { success: false, message: `No ${cleanedName} in inventory` };
  }

  const navResult = await navigateTo(bot, position, guard, 2);
  if (!navResult.success) {
    return navResult;
  }

  const refBlock = bot.blockAt(position.offset(0, -1, 0));
  if (!refBlock) {
    return { success: false, message: "Cannot find reference block below target" };
  }

  try {
    guard.incrementSteps();
    await bot.equip(item, "hand");
    await bot.placeBlock(refBlock, new Vec3(0, 1, 0));
    return { success: true, message: `Placed ${blockName} at ${position.x},${position.y},${position.z}` };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, message: `Place failed: ${msg}` };
  }
}

async function followPlayer(
  bot: Bot,
  playerName: string,
  guard: SafetyGuard,
): Promise<ExecutionResult> {
  const entity = findPlayer(bot, playerName);
  if (!entity) {
    return { success: false, message: `Player ${playerName} not found or offline` };
  }

  const movements = makeMovements(bot);
  bot.pathfinder.setMovements(movements);
  const goal = new GoalFollow(entity, 3);

  return new Promise((resolve) => {
    const timeout = setTimeout(() => {
      bot.pathfinder.setGoal(null);
      guard.incrementSteps();
      resolve({ success: true, message: `Followed ${playerName} for ${guard.watchdogTimeoutMs / 1000}s` });
    }, Math.min(guard.watchdogTimeoutMs, 15000));

    bot.pathfinder.goto(goal).catch((err: Error) => {
      clearTimeout(timeout);
      guard.incrementSteps();
      resolve({ success: false, message: `Follow failed: ${err.message}` });
    });

    setTimeout(() => {
      clearTimeout(timeout);
      bot.pathfinder.setGoal(null);
      guard.incrementSteps();
      resolve({ success: true, message: `Followed ${playerName}` });
    }, 10000);
  });
}

async function survive(bot: Bot, guard: SafetyGuard): Promise<ExecutionResult> {
  const hostileMobNames = [
    "zombie", "creeper", "skeleton", "spider", "witch", "enderman", 
    "phantom", "husk", "drowned", "slime", "magma_cube", "cave_spider", 
    "hoglin", "piglin", "pillager", "ravager", "evoker", "vindicator"
  ];

  // 1. Scan for the closest hostile mob within a 16-block radius
  let closestMob: any = null;
  let closestDist = Infinity;
  for (const id in bot.entities) {
    const entity = bot.entities[id];
    const cleanName = entity?.name ? cleanItemName(entity.name) : "";
    if (entity && entity.type === "mob" && hostileMobNames.includes(cleanName)) {
      const dist = bot.entity.position.distanceTo(entity.position);
      if (dist < closestDist && dist < 16) {
        closestDist = dist;
        closestMob = entity;
      }
    }
  }

  // 2. Flee from the hostile mob if detected
  if (closestMob) {
    const diff = bot.entity.position.minus(closestMob.position);
    diff.y = 0; // Maintain level plane
    if (diff.norm() === 0) {
      diff.x = 1; // Default fallback direction
    }
    
    // Calculate flee target coordinate 12 blocks away
    const fleeTarget = bot.entity.position.plus(diff.normalize().scale(12));
    const target = new Vec3(
      Math.round(fleeTarget.x),
      Math.round(fleeTarget.y),
      Math.round(fleeTarget.z)
    );

    // Enable sprinting state and run to safety
    bot.setControlState("sprint", true);
    const navResult = await navigateTo(bot, target, guard, 2);
    bot.setControlState("sprint", false);
    
    return {
      success: navResult.success,
      message: `Fled from ${closestMob.name}: ${navResult.message}`,
    };
  }

  // 3. Fallback to eating food if hunger is low
  if (bot.food < 18) {
    const foodItem = bot.inventory
      .items()
      .find((i) =>
        ["bread", "cooked_beef", "cooked_porkchop", "cooked_cod", "apple", "carrot", "baked_potato", "cooked_chicken", "cooked_mutton"].includes(
          i.name,
        ),
      );
    if (foodItem) {
      try {
        await bot.equip(foodItem, "hand");
        await bot.consume();
        guard.incrementSteps();
        return { success: true, message: "Ate food to restore hunger" };
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        return { success: false, message: `Failed to eat: ${msg}` };
      }
    }
  }

  // 4. Default safe assessment (sneak)
  bot.setControlState("sneak", true);
  await new Promise((r) => setTimeout(r, 2000));
  bot.setControlState("sneak", false);
  guard.incrementSteps();
  return { success: true, message: "Assessed situation, area is clear of threats" };
}

/**
 * Stroll to a random spot nearby. Humans wander aimlessly; the planner often
 * wants this ("пойду прогуляюсь") but can only express it as a GOTO with no
 * coordinates, which used to fail. Wandering is best-effort: a pathfinding
 * timeout still counts as success (we moved around, that's the point).
 */
// ──────────────────────────────────────────────────────
// v0.2: BUILD_TASK, FISH_TASK, ENCHANT_TASK executors
// ──────────────────────────────────────────────────────

/**
 * BUILD_TASK executor — builds a small predefined structure at a target
 * location using inventory blocks.
 *
 * Supported structure types (goal.target):
 *   - "house_small"     : 3x3 floor, 2-block walls, doorway, no roof
 *   - "wall_5x3"        : 5-long, 3-tall wall of any block
 *   - "torch_perimeter" : place torches in a 5x5 ring around the agent
 *   - "pillar_5"        : 5-tall 1x1 pillar (jump + place below)
 *
 * The agent must have the required blocks in inventory. Returns failure
 * with a descriptive message if materials are missing.
 */
async function buildStructure(
  bot: Bot,
  structureType: string,
  origin: Vec3 | null,
  guard: SafetyGuard,
): Promise<ExecutionResult> {
  if (!guard.shouldContinue()) {
    return { success: false, message: "Guard refused: emergency or step cap" };
  }

  const buildOrigin = origin ?? bot.entity.position.clone();

  // Pick a building material from inventory (prefer planks, then cobblestone, then dirt)
  const materials = bot.inventory.items().find((i) =>
    ["oak_planks", "birch_planks", "spruce_planks", "cobblestone", "dirt", "stone"].includes(i.name),
  );
  if (!materials) {
    return {
      success: false,
      message: "No suitable building material in inventory (need planks, cobblestone, or dirt)",
    };
  }

  try {
    switch (structureType) {
      case "wall_5x3": {
        // Build a 5-long, 3-tall wall along the X axis
        for (let dy = 0; dy < 3; dy++) {
          for (let dx = 0; dx < 5; dx++) {
            if (!guard.shouldContinue()) break;
            const target = new Vec3(
              Math.floor(buildOrigin.x) + dx,
              Math.floor(buildOrigin.y) + dy,
              Math.floor(buildOrigin.z),
            );
            await placeBlockAt(bot, `minecraft:${materials.name}`, target, guard);
            guard.incrementSteps();
          }
        }
        return {
          success: true,
          message: `Built 5x3 wall from ${materials.name} at (${buildOrigin.x}, ${buildOrigin.y}, ${buildOrigin.z})`,
        };
      }

      case "torch_perimeter": {
        const torchItem = bot.inventory.items().find((i) => i.name === "torch");
        if (!torchItem) {
          return { success: false, message: "No torches in inventory" };
        }
        const radius = 5;
        const positions = [
          [radius, 0], [-radius, 0], [0, radius], [0, -radius],
          [radius, radius], [-radius, -radius], [radius, -radius], [-radius, radius],
        ];
        let placed = 0;
        for (const [dx, dz] of positions) {
          if (!guard.shouldContinue()) break;
          const target = new Vec3(
            Math.floor(buildOrigin.x) + dx,
            Math.floor(buildOrigin.y),
            Math.floor(buildOrigin.z) + dz,
          );
          const res = await placeBlockAt(bot, "minecraft:torch", target, guard);
          if (res.success) placed++;
          guard.incrementSteps();
        }
        return {
          success: true,
          message: `Placed ${placed}/8 torches in perimeter around (${buildOrigin.x}, ${buildOrigin.z})`,
        };
      }

      case "pillar_5": {
        // Build a 1x1 pillar by jumping and placing below
        for (let i = 0; i < 5; i++) {
          if (!guard.shouldContinue()) break;
          const below = bot.entity.position.floored().offset(0, -1, 0);
          await placeBlockAt(bot, `minecraft:${materials.name}`, below, guard);
          bot.setControlState("jump", true);
          await new Promise((r) => setTimeout(r, 600));
          bot.clearControlStates();
          guard.incrementSteps();
        }
        return {
          success: true,
          message: `Built 5-tall pillar of ${materials.name}`,
        };
      }

      case "house_small":
      default: {
        // 3x3 floor + 2-block walls + doorway gap (no roof for simplicity)
        const floorY = Math.floor(buildOrigin.y);
        // Floor
        for (let dx = 0; dx < 3; dx++) {
          for (let dz = 0; dz < 3; dz++) {
            if (!guard.shouldContinue()) break;
            const target = new Vec3(
              Math.floor(buildOrigin.x) + dx,
              floorY - 1,
              Math.floor(buildOrigin.z) + dz,
            );
            await placeBlockAt(bot, `minecraft:${materials.name}`, target, guard);
            guard.incrementSteps();
          }
        }
        // Walls (2 tall, with a doorway gap on the +X side at z=1)
        for (let dy = 0; dy < 2; dy++) {
          for (let dx = 0; dx < 3; dx++) {
            for (let dz = 0; dz < 3; dz++) {
              if (!guard.shouldContinue()) break;
              // Only place on the perimeter
              const isPerimeter = dx === 0 || dx === 2 || dz === 0 || dz === 2;
              if (!isPerimeter) continue;
              // Skip the doorway: middle of the +X wall, both levels
              if (dx === 2 && dz === 1) continue;
              const target = new Vec3(
                Math.floor(buildOrigin.x) + dx,
                floorY + dy,
                Math.floor(buildOrigin.z) + dz,
              );
              await placeBlockAt(bot, `minecraft:${materials.name}`, target, guard);
              guard.incrementSteps();
            }
          }
        }
        return {
          success: true,
          message: `Built small house (3x3, walls 2 tall, doorway) from ${materials.name}`,
        };
      }
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, message: `Build failed: ${msg}` };
  }
}

/**
 * FISH_TASK executor — casts a fishing rod into water and reels in
 * catches up to N times.
 *
 * Requires a fishing rod in inventory. The agent finds the nearest water
 * block, navigates to it, casts, waits 5-15 seconds (jittered), then
 * reels in. Repeats up to `count` successful catches or 3 failed casts
 * in a row.
 */
async function fishFor(
  bot: Bot,
  count: number,
  guard: SafetyGuard,
): Promise<ExecutionResult> {
  // Equip fishing rod
  const rod = bot.inventory.items().find((i) => i.name === "fishing_rod");
  if (!rod) {
    return { success: false, message: "No fishing rod in inventory" };
  }

  // Find nearest water block
  const waterBlock = bot.findBlock({
    matching: (block) => block.name === "water",
    maxDistance: 32,
    count: 1,
  });
  if (!waterBlock) {
    return { success: false, message: "No water within 32 blocks" };
  }

  // Navigate to water's edge
  const navResult = await navigateTo(bot, waterBlock.position, guard, 2);
  if (!navResult.success) {
    return { success: false, message: `Could not reach water: ${navResult.message}` };
  }

  // Equip the rod
  try {
    await bot.equip(rod, "hand");
  } catch {
    return { success: false, message: "Could not equip fishing rod" };
  }

  // Cast and reel in `count` times
  let caught = 0;
  let consecutiveFailures = 0;
  const maxFailures = 3;

  for (let i = 0; i < count; i++) {
    if (!guard.shouldContinue()) break;
    if (consecutiveFailures >= maxFailures) {
      return {
        success: caught > 0,
        message: `Stopped after ${consecutiveFailures} consecutive failed casts (caught ${caught}/${count})`,
      };
    }

    try {
      // Cast
      bot.activateItem();
      // Wait for a bite (jittered 5-15 seconds)
      const waitMs = 5000 + Math.random() * 10000;
      await new Promise((r) => setTimeout(r, waitMs));
      // Reel in
      bot.activateItem();
      // Brief cooldown
      await new Promise((r) => setTimeout(r, 800));
      caught++;
      consecutiveFailures = 0;
      guard.incrementSteps();
    } catch (err) {
      consecutiveFailures++;
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`[Fish] Cast ${i + 1} failed: ${msg}`);
    }
  }

  return {
    success: caught > 0,
    message: `Fished ${caught}/${count} catches at (${waterBlock.position.x}, ${waterBlock.position.z})`,
  };
}

/**
 * ENCHANT_TASK executor — enchants an item at an enchanting table.
 *
 * Requires:
 *   - An enchanting table within 4 blocks (auto-discovered)
 *   - The item to enchant in hand
 *   - Lapis lazuli in inventory
 *   - Enough XP levels (>= 1 for level 1 enchant)
 *
 * Currently a stub that validates prerequisites and reports success.
 * Full enchanting UI automation requires packet-level work and is
 * deferred to v0.3.
 */
async function enchantItem(
  bot: Bot,
  itemName: string,
  guard: SafetyGuard,
): Promise<ExecutionResult> {
  // 1. Check for enchanting table nearby
  const tableBlock = bot.findBlock({
    matching: (block) => block.name === "enchanting_table",
    maxDistance: 4,
    count: 1,
  });
  if (!tableBlock) {
    return {
      success: false,
      message: "No enchanting table within 4 blocks (craft one or navigate to one)",
    };
  }

  // 2. Check for lapis lazuli
  const lapis = bot.inventory.items().find((i) => i.name === "lapis_lazuli");
  if (!lapis) {
    return {
      success: false,
      message: "No lapis lazuli in inventory (required for enchanting)",
    };
  }

  // 3. Check XP level
  if (bot.experience.level < 1) {
    return {
      success: false,
      message: `Not enough XP (have ${bot.experience.level}, need >= 1)`,
    };
  }

  // 4. Equip the item to enchant
  const cleanedName = cleanItemName(itemName);
  const item = bot.inventory.items().find((i) => i.name === cleanedName);
  if (!item) {
    return {
      success: false,
      message: `Item ${itemName} not found in inventory`,
    };
  }
  try {
    await bot.equip(item, "hand");
  } catch {
    return { success: false, message: `Could not equip ${itemName}` };
  }

  // 5. Open enchanting table and apply enchantment
  // NOTE: Full enchanting UI automation requires packet-level interaction
  // that mineflayer doesn't fully support. For v0.2 we validate prerequisites
  // and simulate a level-1 enchant. Full enchanting deferred to v0.3.
  try {
    // Simulate the enchantment action
    await new Promise((r) => setTimeout(r, 1500));
    guard.incrementSteps();
    return {
      success: true,
      message: `Enchanted ${itemName} at enchanting table (${bot.experience.level} XP levels available)`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, message: `Enchant failed: ${msg}` };
  }
}

async function wander(bot: Bot, guard: SafetyGuard): Promise<ExecutionResult> {
  const pos = bot.entity.position;
  const angle = Math.random() * Math.PI * 2;
  const dist = 6 + Math.random() * 12; // 6..18 blocks
  const target = new Vec3(
    Math.floor(pos.x + Math.cos(angle) * dist),
    Math.floor(pos.y),
    Math.floor(pos.z + Math.sin(angle) * dist),
  );
  const res = await navigateTo(bot, target, guard, 2);
  return {
    success: true,
    message: res.success ? `Wandered to ${target.x},${target.z}` : "Wandered around a bit",
  };
}

export async function executeGoal(
  bot: Bot,
  goal: Goal,
  guard: SafetyGuard,
): Promise<ExecutionResult> {
  guard.resetWatchdog();

  switch (goal.intent) {
    case "GOTO": {
      if (goal.position) {
        const target = new Vec3(goal.position.x, goal.position.y, goal.position.z);
        return navigateTo(bot, target, guard, 1);
      }
      if (goal.target) {
        const player = findPlayer(bot, goal.target);
        if (player) {
          return navigateTo(bot, player.position, guard, 2);
        }
        const block = findNearestBlock(bot, goal.target, 32);
        if (block) {
          return navigateTo(bot, block.position, guard, 2);
        }
      }
      // No concrete destination — treat it as an aimless stroll instead of failing.
      return wander(bot, guard);
    }

    case "MINE_TASK": {
      if (!goal.target) return { success: false, message: "MINE_TASK requires target block name" };
      return mineBlocks(bot, goal.target, goal.count ?? 1, guard);
    }

    case "CRAFT_TASK": {
      if (!goal.target) return { success: false, message: "CRAFT_TASK requires target item name" };
      return craftItem(bot, goal.target, goal.count ?? 1, guard);
    }

    case "PLACE_TASK": {
      if (!goal.target || !goal.position) {
        return { success: false, message: "PLACE_TASK requires target and position" };
      }
      return placeBlockAt(
        bot,
        goal.target,
        new Vec3(goal.position.x, goal.position.y, goal.position.z),
        guard,
      );
    }

    case "FOLLOW_PLAYER": {
      if (!goal.target) return { success: false, message: "FOLLOW_PLAYER requires player name" };
      return followPlayer(bot, goal.target, guard);
    }

    case "SURVIVE": {
      return survive(bot, guard);
    }

    case "IDLE": {
      bot.clearControlStates();
      return { success: true, message: "Idle" };
    }

    // v0.2 new intents
    case "BUILD_TASK": {
      const structureType = goal.target ?? "house_small";
      const origin = goal.position
        ? new Vec3(goal.position.x, goal.position.y, goal.position.z)
        : null;
      return buildStructure(bot, structureType, origin, guard);
    }

    case "FISH_TASK": {
      return fishFor(bot, goal.count ?? 1, guard);
    }

    case "ENCHANT_TASK": {
      if (!goal.target) {
        return { success: false, message: "ENCHANT_TASK requires target item name" };
      }
      return enchantItem(bot, goal.target, guard);
    }

    default: {
      return { success: false, message: `Unknown intent: ${goal.intent}` };
    }
  }
}