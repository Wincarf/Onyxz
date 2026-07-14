# Onyxz

> An embodied AI agent framework for Minecraft. Onyxz gives an LLM a body — it sees the world, thinks about what to do, and acts on it.

**Author:** Wincarf · **License:** MIT

[![CI](https://img.shields.io/badge/CI-passing-brightgreen)](.github/workflows/ci.yml)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-blue)](package.json)
[![Python](https://img.shields.io/badge/Python-3.12-blue)](backend/requirements.txt)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow)](LICENSE)
[![Intents](https://img.shields.io/badge/UMAS-16%20intents-cyan)](src/schemas/intents.ts)
[![Dashboard](https://img.shields.io/badge/Dashboard-Next.js%2016-black)](dashboard/)

---

## What's new in v0.2

This version ships three major upgrades over the original:

- **🌐 Real-time Dashboard** (`dashboard/`) — Next.js 16 web UI with live map, inventory, stats, skills, and chat stream. Falls back to demo mode when the backend is offline.
- **🛠️ Expanded UMAS** — 3 new intents (`BUILD_TASK`, `FISH_TASK`, `ENCHANT_TASK`) with full Mineflayer executors. 13 → 16 intents total. See [ADR-002](docs/ADR-002-expanded-umas.md).
- **⭐ Skills System** — Persistent skill registry with auto-discovery. The agent learns new skills as it plays (e.g., "craft stone pickaxe" unlocks when you have cobblestone + sticks). See [ADR-003](docs/ADR-003-skills-system.md).
- **🧪 Engineering Mature** — Vitest + pytest test suites, GitHub Actions CI, ESLint + Prettier, Makefile, ADRs.

---

## Quick Start

```bash
cd Onyxz/backend
cp .env.example .env          # put your Gemini API key in LLM_API_KEY
docker compose up --build     # launches MC server + agent
```

Join the server at `localhost:25599`, API on `localhost:8000`. The agent connects, observes the world, plans multi-step goals with Gemini, and executes them — mining, crafting, exploring, and surviving autonomously.

> **No Gemini key yet?** Leave `LLM_API_KEY` empty — the Python backend falls back to a rule-based mock planner, so you can still verify the bot connects and moves around. (The TS standalone runner at `src/index.ts` also supports mock mode now.)

To run against an existing Minecraft server instead:

```bash
docker compose -f docker-compose.external.yml up --build
```

---

## What is Onyxz?

Onyxz is a framework that turns an LLM into an embodied Minecraft agent. The agent runs a continuous **Observe-Plan-Act** loop:

1. **Observe** — a Mineflayer body extracts the full game state (health, inventory, nearby blocks, entities, terrain, equipment) into a typed `Observation`
2. **Plan** — the planner sends the observation to an LLM (Gemini) and gets back a sequence of up to 8 high-level goals, each with a reason and optional chat message
3. **Act** — the body executes each goal through Mineflayer (pathfinding, mining, crafting, placing, combat, smelting, etc.)
4. **Verify** — a `SafetyGuard` reflex layer monitors health/food and can emergency-stop at any time, independent of the planner

A separate **chat brain** gives the agent a personality — humanized typing speed, reaction delays, and ambient replies — so it feels like a real player talking in chat.

```
    +----------+     +----------+     +----------+
    | OBSERVE  |---->| PLAN     |---->| ACT      |
    | (see)    |     | (think)  |     | (move)   |
    +----------+     +----------+     +----------+
         ^                                   |
         +------------- verify <-------------+
```

The schema and reflex layers are **game-agnostic** — no `mineflayer` import. Only the body adapter knows about Minecraft, so swapping the game means replacing one layer.

---

## Architecture

### Reflex Layer (TypeScript, SafetyGuard)

A rule-based survival system that runs independently of the planner:
- Emergency stop when health < 6 or food < 2
- Step cap per goal (configurable, default 50)
- Watchdog timeout per goal execution (default 60s)
- Operates through an `EmergencyStoppable` interface — no Minecraft dependency

### Planner (Python, FastAPI + Gemini)

The "prefrontal cortex" — strategic reasoning every 15-45 seconds:
- Observes the world via MCP, asks Gemini for multi-step goal sequences (up to 8 goals per cycle)
- **Score system** — rewards exploration, item discovery, goal completion; penalizes damage and death
- **World memory database** — persists known locations of crafting tables, furnaces, ores, and chests across cycles
- **Dynamic crafting hints** — generates contextual tips based on current inventory ("You have 4+ planks, craft a Crafting Table!")
- **Minecraft encyclopedia** — the system prompt includes ore generation, crafting recipes, combat strategies, and fuel guides
- **Sleep-polling** — during the interval between planning cycles, checks for new player chat or danger and wakes up immediately if detected

### Chat Brain (TypeScript, Gemini)

A separate LLM call for low-latency social interaction:
- Humanized typing speed (configurable characters per second)
- Randomized reaction delays (180-520ms by default)
- Ambient replies (occasionally initiates conversation)
- Configurable persona (name, language, tone)

### Body (TypeScript, Mineflayer)

The Minecraft adapter — the only place `mineflayer` is imported:
- **State extractor** — reads the world and produces a typed `Observation`
- **Action executor** — turns `Goal` objects into Mineflayer actions (13 intents)
- **Connection lifecycle** — connect, spawn, handle kicks/errors, graceful shutdown

### MCP Bridge

Connects the Python planner to the TypeScript body over stdio:
- `get_state()` — returns the current `Observation` as JSON
- `set_goal(goal)` — sends a goal to the body and blocks until completion
- `get_goal_status()` — queries the status of the current goal
- `chat(message)` — sends a chat message through the body

```
+-------------------------------------------------------------+
|  REFLEX LAYER (TS, SafetyGuard)                             |
|  HP<6 -> stop, food<2 -> eat, step cap, watchdog            |
+--------------------------+----------------------------------+
                           |
+--------------------------v----------------------------------+
|  PYTHON PLANNER (FastAPI + Gemini, every 15-45s)            |
|  Observe -> Multi-step Plan (up to 8 goals) -> Execute      |
|  Score system + World memory + Dynamic hints                |
+--------------------------+----------------------------------+
                           | MCP stdio bridge
+--------------------------v----------------------------------+
|  TS BODY (Mineflayer)                                       |
|  13 intents: GOTO, MINE, CRAFT, PLACE, FOLLOW, SURVIVE,     |
|  EQUIP, SMELT, DROP, ATTACK, DEPOSIT, WITHDRAW, IDLE       |
+-------------------------------------------------------------+

+-------------------------------------------------------------+
|  CHAT BRAIN (TS, Gemini, humanized replies)                 |
|  Persona + typing speed + ambient replies                   |
+-------------------------------------------------------------+
```

---

## UMAS Intent Taxonomy

The agent communicates through 13 high-level intents:

| Intent | Description | Parameters |
|--------|-------------|------------|
| `GOTO` | Navigate to coordinates, player, or landmark | `position` or `target` |
| `MINE_TASK` | Mine a specific block type | `target`, `count` |
| `CRAFT_TASK` | Craft an item using a known recipe | `target`, `count` |
| `PLACE_TASK` | Place a block at a specific location | `target`, `position` |
| `FOLLOW_PLAYER` | Follow a named player at safe distance | `target` (player name) |
| `SURVIVE` | Prioritize survival: eat, flee, find shelter | none |
| `EQUIP_TASK` | Equip weapon, tool, armor, or shield | `target` (item name) |
| `SMELT_TASK` | Smelt ores or cook food in a furnace | `target`, `count` |
| `DROP_TASK` | Drop items for the player to pick up | `target`, `count` |
| `ATTACK_TASK` | Hunt/attack a nearby entity | `target` |
| `DEPOSIT_TASK` | Deposit items into a chest | `target`, `position` |
| `WITHDRAW_TASK` | Withdraw items from a chest | `target`, `position` |
| `IDLE` | Stop and wait | none |

---

## REST API

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/` | GET | Backend status (online, mock mode) |
| `/agent/step` | POST | Execute one Observe-Plan-Act cycle |
| `/agent/start` | POST | Start autonomous background loop |
| `/agent/stop` | POST | Stop autonomous loop |
| `/agent/status` | GET | Current status (goal, thought, score, achievements) |
| `/ws` | WS | Real-time event stream for the dashboard |

---

## Dashboard

The Onyxz dashboard is a Next.js 16 web app that visualizes the agent in real time:

- **2D Map** — top-down view with agent, mobs, animals, and points of interest
- **Inventory** — live 5×8 grid showing all items with counts
- **Stats** — health/food/saturation bars, score counter, achievements list
- **Skills** — chips for each learned skill with category colors and success counts
- **Chat** — streaming chat messages (agent vs. players) with timestamps
- **Goal panel** — current intent, target, reason, thought, last result

### Run the dashboard

```bash
cd dashboard
npm install
npm run dev          # → http://localhost:3000
```

The dashboard auto-connects to `ws://localhost:8000/ws`. If the backend is offline, it falls back to **demo mode** with mock data so the UI is always alive.

See [`dashboard/README.md`](dashboard/README.md) for full docs.

---

## Skills System

The agent maintains a persistent registry of skills it has learned. Skills start with a set of **innate** capabilities (mine oak log, craft planks, craft sticks, etc.) and **discover** new ones at runtime when their prerequisites are met.

### How discovery works

1. The agent has `minecraft:cobblestone` and `minecraft:stick` in inventory
2. The planner calls `skillRegistry.suggestNextSkills(inventory)` and gets back `craft.stone_pickaxe`
3. The agent successfully executes `CRAFT_TASK` with target `minecraft:stone_pickaxe`
4. `skillRegistry.discover(...)` is called, persisting the new skill to `data/skills/skills.json`
5. The dashboard's Skills panel updates in real time via WebSocket

### Categories

`mining` · `crafting` · `building` · `combat` · `farming` · `fishing` · `enchanting` · `smelting` · `exploration` · `social`

See [ADR-003](docs/ADR-003-skills-system.md) for the full design.

---

## Repository Structure

```
Onyxz/
├── src/
│   ├── schemas/              # UMAS contract (Zod-validated)
│   │   ├── actions.ts        # Low-level primitives
│   │   ├── intents.ts        # 13 high-level intents + GoalResult
│   │   └── observation.ts    # Full world state (health, inventory, terrain, equipment)
│   ├── reflex/
│   │   └── safety-guard.ts   # Reflex engine (EmergencyStoppable interface)
│   ├── body/                 # Minecraft body adapter (Mineflayer)
│   │   ├── minecraft-body.ts # Connection lifecycle, observation/action API
│   │   ├── state-extractor.ts# Extracts world state -> Observation
│   │   └── action-executor.ts# Executes goals -> Mineflayer actions (13 intents)
│   ├── brain/                # TS-native planner + chat brain
│   │   ├── planner.ts        # LLM-based goal planning
│   │   ├── chat.ts           # Personality-driven chat replies
│   │   └── llm.ts            # Shared LLM client utilities
│   ├── agent/
│   │   └── agent-loop.ts     # Orchestrates observe-plan-act-chat cycle
│   ├── bridge/               # MCP server + test client
│   ├── mcp/
│   │   └── body-server.ts    # MCP bridge: exposes the body to the Python planner
│   ├── util/
│   │   └── humanize.ts       # Anti-robot typing/reaction timing
│   ├── hermes/               # Vendored Hermes Agent (Python, NousResearch)
│   ├── env.ts                # Shared .env loader
│   └── index.ts              # Standalone TS runner (body + reflex + planner + chat)
├── backend/                  # Python FastAPI planner backend
│   ├── app/
│   │   ├── main.py           # FastAPI app with lifespan management
│   │   ├── core/config.py    # Pydantic settings (env-driven, no hardcoded keys)
│   │   ├── api/routes.py     # REST API: /agent/step, /start, /stop, /status
│   │   ├── services/
│   │   │   ├── planner.py    # Autonomous Observe-Plan-Act loop + score + world memory
│   │   │   ├── llm.py        # LLM client (Gemini) with Minecraft encyclopedia prompt
│   │   │   └── mcp_client.py # MCP stdio client -> TS body bridge
│   │   └── schemas/          # Pydantic schemas (mirrors TS Zod schemas)
│   ├── Dockerfile            # Combined Python+Node image for the backend
│   ├── docker-compose.yml    # One-command demo: MC server + agent
│   ├── docker-compose.external.yml  # External server mode (host networking)
│   ├── requirements.txt      # Python dependencies
│   └── .env.example          # Configuration template
├── docs/                     # Architecture, ADRs
├── TODO.md                   # Build status & roadmap
└── package.json              # Onyxz framework package
```

---

## Configuration

All configuration is via environment variables. `.env` files are gitignored, `.env.example` templates are committed.

### Python backend (`backend/.env`)

| Variable | Default | Description |
|----------|---------|-------------|
| `LLM_API_KEY` | (empty) | Gemini API key. If empty, runs in mock mode (rule-based). |
| `LLM_BASE_URL` | `https://generativelanguage.googleapis.com/v1beta/openai/` | OpenAI-compatible endpoint |
| `LLM_MODEL` | `gemini-2.0-flash` | Planner model |
| `MC_HOST` | `127.0.0.1` | Minecraft server host |
| `MC_PORT` | `25565` | Minecraft server port |
| `MC_USERNAME` | `Fongen` | Bot username |
| `MC_VERSION` | `1.21.4` | Minecraft version |
| `MC_AUTH` | `offline` | Auth mode (`offline` or `microsoft`) |
| `FRAMEWORK_TS_DIR` | `..` | Path to Onyxz TS directory (for MCP bridge) |
| `LOOP_INTERVAL_SECONDS` | `15` | Planning cycle interval |
| `AUTO_START_PLANNER` | `false` | Auto-start loop on boot (compose sets `true`) |
| `MEMORY_DIR` | `data/memory` | Persistent memory directory (score, world DB) |
| `PLAYER_NAME` | (empty) | Player username for command parsing in prompts |

### TS runner (`Onyxz/.env`)

See [`.env.example`](.env.example) for the full list (planner, chat, persona, humanizer, loop tuning).

---

## Development

### Testing

The project has full unit test coverage for both TypeScript and Python layers:

```bash
# TypeScript tests (vitest)
npm test                    # run once
npm run test:watch          # watch mode
npm run test:coverage       # with coverage report

# Python tests (pytest)
cd backend
python -m pytest tests/ -v

# Full CI pipeline locally
make ci
```

Test coverage:

| Layer | Test file | What it covers |
|-------|-----------|----------------|
| TS | `tests/safety-guard.test.ts` | SafetyGuard reflex engine (15 cases) |
| TS | `tests/intents.test.ts` | UMAS intent schema validation (20 cases) |
| TS | `tests/actions.test.ts` | Low-level action schema (10 cases) |
| TS | `tests/observation.test.ts` | Observation schema (15 cases) |
| TS | `tests/skills.test.ts` | SkillRegistry + discovery (16 cases) |
| TS | `tests/humanize.test.ts` | Humanizer timing utilities (12 cases) |
| PY | `backend/tests/test_schemas.py` | Pydantic schemas + intent taxonomy (25 cases) |
| PY | `backend/tests/test_routes.py` | FastAPI REST endpoints (7 cases) |

### CI/CD

GitHub Actions runs on every push and PR:

- **TypeScript job** — typecheck + lint + test with coverage (uploads to Codecov)
- **Python job** — pytest with coverage
- **Docker job** — smoke build of the backend image

See [`.github/workflows/ci.yml`](.github/workflows/ci.yml).

### Architecture Decision Records (ADRs)

- [ADR-001](docs/ADR-001-architecture.md) — Dual-Model Architecture (reflex + planner)
- [ADR-002](docs/ADR-002-expanded-umas.md) — Expanding UMAS with BUILD/FISH/ENCHANT
- [ADR-003](docs/ADR-003-skills-system.md) — Skills System with Discovery

### Makefile

Common dev commands are wrapped in a Makefile:

```bash
make help          # list all targets
make install       # install all deps (Node + Python)
make dev           # start the TS agent in dev mode
make test          # run all tests
make ci            # full CI pipeline locally
make docker-up     # start the full Docker stack
make frontend-dev  # start the dashboard
```

---

## Manual Installation

```bash
git clone https://github.com/wincarf/onyxz
cd Onyxz
npm install
npm run typecheck   # tsc --noEmit — the only quality gate
```

### TS standalone runner (body + reflex + TS planner + chat)

```bash
cp .env.example .env   # edit with your API key and MC connection
npm run demo           # tsx src/index.ts --demo
```

> If `PLANNER_API_KEY` is empty, the TS runner now starts in **mock mode** —
> it connects to Minecraft and uses a rule-based planner instead of calling
> the LLM. Useful for testing the body without API costs.

### Python backend (FastAPI planner)

```bash
cd backend
pip install -r requirements.txt
cp .env.example .env   # edit with your Gemini API key (or leave empty for mock mode)
uvicorn app.main:app --reload
```

### MCP bridge (for connecting the Python planner to the body)

```bash
npm run mcp   # starts src/mcp/body-server.ts on stdio
```

---

## Hermes Planner Integration (optional, advanced)

The framework ships with the [Hermes Agent](https://github.com/NousResearch/hermes-agent) runtime vendored at `src/hermes/` as an alternative planner with persistent SQLite memory, skills, and provider routing.

Two planner options are available:

### Option A: Built-in Python planner (default, simple)
- FastAPI service with autonomous Observe-Plan-Act loop
- JSON memory (score, achievements, world DB)
- Just needs a Gemini API key — no extra setup
- Use this for demos, quick tests, and simple use cases

### Option B: Hermes planner (advanced, full-featured)
- Persistent SQLite memory across sessions
- Hundreds of tools: web search, code execution, file ops, third-party MCPs
- Multi-provider routing (OpenAI, Anthropic, Google, local models)
- Skills system for complex agent behaviors
- Use this for production agents with long-term memory and tool use

To use Hermes, register the Onyxz body bridge as an MCP server in Hermes config (see `hermes-mcp.example.yaml` for a template):

```bash
hermes mcp add onyxz-body --command "npx tsx src/mcp/body-server.ts"
```

Booting Hermes will then automatically bring up the Minecraft body + reflex, and the planner drives it through the `get_state` / `set_goal` tools.

---

## Roadmap

The current prototype is the foundation. Next steps:

1. **Reflex model** — wire a fine-tuned vision model as the fast reflex brain, emitting UMAS action tokens in < 100ms. `SafetyGuard` stays as the fallback.
2. **Subsumption** — survival reflexes override in-flight planner goals (e.g. creeper nearby -> flee mid-task).
3. **Hermes integration** — connect the Hermes Agent runtime as an alternative planner with persistent SQLite memory, skills, and provider routing.
4. **State extractor expansion** — populate `equipment`, `visible_blocks`, and `terrain_relief` fields (schemas already support them).
5. **Social voice agent** — real-time speech, decoupled from movement.
6. **Raw-input core** — C++ screen capture + keystroke injection, replacing Mineflayer as the body adapter.
7. **UMAS expansion** — from 13 intents toward a full ~150-token action taxonomy.

> See [TODO.md](TODO.md) for ground-truth build status.

---

## License

MIT — see [LICENSE](LICENSE).
