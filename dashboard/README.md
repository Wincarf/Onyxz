# Onyxz Dashboard

Real-time web dashboard for the Onyxz embodied Minecraft AI agent framework.

## Quick Start

```bash
# From the Onyxz root
cd dashboard
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Modes

### Live mode (with backend)

Start the Onyxz backend first:

```bash
cd ../backend
uvicorn app.main:app --reload --port 8000
```

The dashboard auto-connects to `ws://localhost:8000/ws` and streams live agent state.

### Demo mode (standalone)

If the backend is unreachable, the dashboard falls back to **demo mode** after 2 failed connection attempts. It generates fake events every 3 seconds so the UI is always alive — useful for screenshots, presentations, and development without a running Minecraft server.

A yellow "DEMO MODE" badge appears in the header when in demo mode.

## Layout

```
┌───────────────────────────────────────────────────────────────┐
│ HEADER — Onyxz logo | Fongen | status | Start/Stop            │
├──────────────────────────────┬────────────────────────────────┤
│ LEFT (60%)                   │ RIGHT (40%)                    │
│                              │                                │
│ MapPanel (2D top-down)       │ InventoryPanel (5x8 grid)      │
│   - agent (cyan)             │   - item abbreviations         │
│   - mobs (red, pulsing)      │   - equipped item highlighted  │
│   - animals (green)          │   - count badges               │
│   - ores/blocks (amber)      │                                │
│                              │ StatsPanel                     │
│ GoalPanel                    │   - health / food / saturation │
│   - intent badge             │   - score (big mono number)    │
│   - target / reason          │   - achievements list          │
│   - thought                  │                                │
│   - last result              │ SkillsPanel                    │
│                              │   - chips by category          │
│ ChatPanel                    │   - discovered (star) vs innate│
│   - agent vs player messages │   - success count badges       │
│   - timestamps               │                                │
└──────────────────────────────┴────────────────────────────────┘
```

## WebSocket Protocol

The dashboard connects to `ws://localhost:8000/ws` and handles these event types:

| Event | Description |
|-------|-------------|
| `snapshot` | Full agent state, sent on connect |
| `state` | Updated agent state, after each planning cycle |
| `chat` | A chat message `{username, message}` |
| `goal` | Goal lifecycle `{event: started\|succeeded\|failed, goal, result}` |
| `skills` | Full skill registry |
| `log` | A log line `{level, module, message}` |

The dashboard can also send commands: `{command: "start" | "stop" | "ping"}`.

## Tech Stack

- **Next.js 16** (App Router)
- **TypeScript** strict mode
- **Tailwind CSS 3.4** with custom neon theme
- **lucide-react** for icons
- **Native WebSocket** API (no socket.io)

## Visual Style — "Gaming/Neon"

- Background: zinc-950 (`#09090b`)
- Borders: zinc-800
- Accents:
  - emerald-400 — ok / active
  - cyan-400 — info / agent
  - rose-400 — danger / hostile
  - amber-400 — warning / score
  - purple-400 — crafting skills
- Monospace: JetBrains Mono (stats, coords, logs)
- Sans: Inter (headings, body)

## Files

```
dashboard/
├── app/
│   ├── layout.tsx          # Root layout (dark theme, fonts)
│   ├── page.tsx            # Main dashboard page
│   └── globals.css         # Tailwind + neon styles
├── components/
│   ├── ui/
│   │   ├── card.tsx        # Card primitive
│   │   ├── badge.tsx       # Colored badge
│   │   └── button.tsx      # Button with variants
│   ├── dashboard-header.tsx
│   ├── map-panel.tsx
│   ├── goal-panel.tsx
│   ├── inventory-panel.tsx
│   ├── stats-panel.tsx
│   ├── skills-panel.tsx
│   └── chat-panel.tsx
├── lib/
│   ├── types.ts            # TypeScript types (mirror backend schemas)
│   ├── utils.ts            # cn(), color maps, formatters
│   ├── mock-data.ts        # Fake data for demo mode
│   └── use-agent-websocket.ts  # WebSocket hook with reconnect + mock fallback
├── package.json
├── tsconfig.json
├── next.config.ts
├── tailwind.config.ts
├── postcss.config.mjs
└── README.md               # this file
```

## Development

```bash
npm run dev          # start dev server (port 3000)
npm run build        # production build
npm run typecheck    # tsc --noEmit
npm run lint         # eslint
```
