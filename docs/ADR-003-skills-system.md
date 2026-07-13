# ADR-003: Skills System with Discovery

> **Status**: Accepted
> **Date**: 2026-07-13

---

## Context

In UMAS v0.1, the planner was told a fixed list of intents and chose among
them based on the current observation. There was no concept of "what the
agent has learned to do" — every cycle, the LLM was free to plan any
intent, even if the agent had never successfully executed it before.

This caused two problems:

1. **No progression narrative.** A demo always looked the same — the agent
   could mine and craft on the first cycle and on the hundredth. There was
   no visible "learning" arc for the dashboard to display.

2. **Wasted planner calls.** The LLM often planned CRAFT_TASK for items the
   agent had no recipe for (e.g., trying to craft an iron_pickaxe before
   having iron ingots). These calls always failed at the executor, wasting
   a planning cycle.

## Decision

Introduce a **SkillRegistry** — a persistent JSON store of skills the agent
has learned. Each skill declares:

- A unique id (e.g., `craft.iron_pickaxe`)
- Required items (what must be in inventory)
- Produced items (what the skill creates)
- Required UMAS intent (MINE_TASK, CRAFT_TASK, BUILD_TASK, etc.)
- Whether it was discovered at runtime or hardcoded as "innate"
- A success counter and last-used timestamp

### Two classes of skills

**Innate skills** (`discovered: false`) — seeded on first boot. These
represent basic survival and gathering that a fresh Minecraft player can
do without learning anything: mine oak logs, craft planks, craft sticks,
craft a crafting table, craft a wooden pickaxe, mine stone.

**Discoverable skills** (`discovered: true` after discovery) — defined in
a static catalog (`DISCOVERABLE_SKILLS` in `src/skills/registry.ts`). The
agent discovers one when:

1. The skill's required items are all in the agent's inventory, AND
2. The agent successfully executes the skill's required intent with the
   matching target.

When both conditions are met, `SkillRegistryManager.discover()` is called,
which persists the skill and notifies subscribers (including the WebSocket
broadcast that updates the dashboard in real time).

### Planner integration

The planner is given the list of known skills in its system prompt. This
has two effects:

- It doesn't plan CRAFT_TASK for items it hasn't learned to craft yet.
- It can use `suggestNextSkills(inventory)` to discover the next skill in
  a crafting chain (e.g., "you have cobblestone and sticks — discover
  craft.stone_pickaxe").

### Dashboard integration

The SkillRegistry exposes a `subscribe(listener)` method. The WebSocket
server (Frente A) registers a listener that broadcasts the full skill list
to all connected dashboard clients whenever a skill is discovered or
succeeds. The dashboard renders this as a "Skills learned" panel with
icons per category.

## Consequences

### Positive

- **Visible learning arc.** The dashboard's Skills panel fills up as the
  agent plays. This is the single most demoable artifact in the project.
- **Fewer wasted planning cycles.** The LLM no longer plans crafts it
  can't execute.
- **Persistent across sessions.** Skills are saved to `data/skills/
  skills.json` and reloaded on restart. The agent resumes where it left
  off.
- **Testable.** The SkillRegistry is a pure TypeScript class with no
  Mineflayer dependency — fully unit-tested in `tests/skills.test.ts`.

### Negative

- **One more JSON file to manage.** The skills file is auto-generated on
  first boot but if the user wants to seed custom skills they need to
  know the schema.
- **Discovery is currently rule-based, not learned.** The agent doesn't
  "learn" a skill from scratch — it just unlocks one from a predefined
  catalog when requirements are met. True skill discovery (where the
  agent figures out a new recipe by experimentation) is left for v0.3.
- **Schema coupling.** Each skill references a UMAS intent by string. If
  we rename an intent, skills referencing the old name silently break.
  Mitigated by the `required_intent` field being a free string (we don't
  validate against IntentEnum at the schema level), but this is a smell.

## Alternatives considered

### Skills as Mineflayer plugins

Rejected — too coupled to the body layer. Skills are a planning concept,
not an execution concept. Keeping them in a separate registry means the
planner can reason about them without a live Minecraft connection.

### Skills in the LLM prompt only (no persistence)

Rejected — defeats the purpose. The whole point is that the agent
remembers what it learned across sessions. A stateless approach would
re-discover everything on every restart.

### SQLite instead of JSON

Deferred — JSON is fine for <1000 skills (which is way more than any
agent will ever learn in a session). SQLite would add a native dependency
and complicate the Docker image. If the registry ever grows past 10K
skills, we'll revisit.

## Implementation notes

- Registry lives in `src/skills/registry.ts` (singleton `skillRegistry`).
- Schema in `src/schemas/skills.ts` (Zod).
- File path configurable via `SKILLS_FILE` env var (default
  `data/skills/skills.json`).
- Dashboard subscribes via the WebSocket server (see Frente A docs).
- Tests in `tests/skills.test.ts` cover load, discover, recordSuccess,
  suggestNextSkills, and subscribe (16 test cases).

## Related

- [ADR-002](ADR-002-expanded-umas.md) — Expanded UMAS (BUILD/FISH/ENCHANT)
- [README.md](../README.md) — Skills system mentioned in Roadmap
