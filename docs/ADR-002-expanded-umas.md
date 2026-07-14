# ADR-002: Expanding UMAS with BUILD_TASK, FISH_TASK, ENCHANT_TASK

> **Status**: Accepted
> **Date**: 2026-07-13

---

## Context

UMAS v0.1 shipped with 13 high-level intents covering core Minecraft gameplay:
navigation (GOTO, FOLLOW_PLAYER, IDLE), resource gathering (MINE_TASK),
crafting (CRAFT_TASK, SMELT_TASK), building primitives (PLACE_TASK), combat
(ATTACK_TASK, SURVIVE), and inventory management (EQUIP_TASK, DROP_TASK,
DEPOSIT_TASK, WITHDRAW_TASK).

For a portfolio-grade demo, 13 intents is not enough. The agent could mine,
craft, and place blocks — but it couldn't demonstrate richer behaviors like
building a house, fishing, or enchanting items. Recruiters watching the demo
saw a bot that mostly mined and ran away. That's not memorable.

## Decision

Add three new intents in UMAS v0.2:

### BUILD_TASK

**What:** Build a small predefined structure (house, wall, torch perimeter)
at a target location using inventory blocks.

**Why:** Building is the single most visually impressive Minecraft behavior.
A bot that mines wood, crafts planks, then constructs a 3x3 house with a
door and torches demonstrates end-to-end planning across multiple subsystems.

**Schema:** `target` is a structure type (e.g., "house_small", "wall_5x3",
"torch_perimeter"). `position` is the build origin.

### FISH_TASK

**What:** Cast a fishing rod into water and reel in fish, treasure, or junk
up to N times.

**Why:** Fishing is a self-contained, repeatable activity that takes 10-30
seconds per cast. It's perfect for the dashboard: each cast is a discrete
"event" with a known outcome (fish caught, nothing, treasure). It also
exercises the inventory system (rod durability) and the time system
(fishing is faster at dusk/dawn).

**Schema:** `target` is the item being fished for (optional, defaults to
any). `count` is the number of successful catches desired.

### ENCHANT_TASK

**What:** Enchant an item at an enchanting table using XP levels and
lapis lazuli.

**Why:** Enchanting is an advanced mid-game activity that demonstrates the
agent understands multi-step prerequisites: it must have an enchanting
table (crafted with obsidian + diamond + book), lapis lazuli, and XP
levels. Showing this in a demo signals that the agent's planner thinks
several steps ahead.

**Schema:** `target` is the item to enchant. The enchanting table must be
within reach (auto-discovered via world memory or crafted on the fly).

## Consequences

### Positive

- **Demo wow factor:** Each new intent produces visibly different behavior.
  A 2-minute demo can show mining → crafting → building → fishing →
  enchanting — five distinct activities.
- **Skills system integration:** Each new intent is paired with discovered
  skills (e.g., "build.house_small", "fish.cod", "enchant.sword"). The
  dashboard's "Skills" panel visibly fills up as the agent learns.
- **No breaking changes:** Existing intents and their semantics are
  unchanged. The enum grows from 13 → 16, all additions are append-only.

### Negative

- **More executor surface area:** `action-executor.ts` grows by ~300 LOC
  to handle the three new intents. Each intent has its own Mineflayer
  orchestration logic.
- **Harder LLM prompt:** The planner's system prompt now describes 16
  intents instead of 13. We mitigate this by grouping them in the prompt
  by category (gathering, crafting, building, etc.).
- **Test burden:** Each new intent needs unit tests for the schema and
  integration tests for the executor. Coverage stays above 60% but the
  absolute number of tests grows.

## Alternatives considered

### Add more intents (BUILD_WALL, BUILD_TOWER, BUILD_BRIDGE, ...)

Rejected — too granular. A single `BUILD_TASK` with a `target` field
naming the structure type is more flexible and keeps the enum small.

### Skip BUILD_TASK, use PLACE_TASK repeatedly

Rejected — placing blocks one by one doesn't look like building. The
agent needs pathfinder-aware multi-block placement, which PLACE_TASK
doesn't support. BUILD_TASK is a meaningful abstraction level.

### Add TRADE_TASK, BREED_TASK, PLANT_TASK

Deferred to v0.3. These are valuable but require new Mineflayer APIs
(villager trading, animal breeding, crop planting) and would have
ballooned the scope. BUILD/FISH/ENCHANT give the best demo-per-LOC ratio.

## Implementation notes

- Schemas updated in `src/schemas/intents.ts` and
  `backend/app/schemas/agent.py` (mirrored).
- Each new intent has a description in `INTENT_DESCRIPTIONS` so the
  planner's system prompt can advertise it to the LLM.
- The `SkillRegistry` (see ADR-003) seeds a few `BUILD_*`, `FISH_*`,
  and `ENCHANT_*` skills as discoverable — the agent learns them when
  it has the required items in inventory.

## Related

- [ADR-001](ADR-001-architecture.md) — Dual-Model Architecture
- [ADR-003](ADR-003-skills-system.md) — Skills System with Discovery
