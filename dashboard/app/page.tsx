"use client";

import { DashboardHeader } from "@/components/dashboard-header";
import { MapPanel } from "@/components/map-panel";
import { GoalPanel } from "@/components/goal-panel";
import { InventoryPanel } from "@/components/inventory-panel";
import { StatsPanel } from "@/components/stats-panel";
import { SkillsPanel } from "@/components/skills-panel";
import { ChatPanel } from "@/components/chat-panel";
import { useAgentWebSocket } from "@/lib/use-agent-websocket";

export default function DashboardPage() {
  const {
    status,
    skills,
    chat,
    connectionState,
    isMock,
    start,
    stop,
  } = useAgentWebSocket();

  const state = status?.last_state ?? null;
  const inventory = state?.inventory_summary ?? [];
  const equipped = state?.equipped_item ?? "empty";
  const health = state?.health ?? 0;
  const food = state?.food ?? 0;
  const saturation = state?.saturation ?? 0;
  const score = status?.score ?? 0;
  const achievements = status?.achievements ?? [];

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-zinc-950">
      <DashboardHeader
        agentName="Fongen"
        isActive={status?.is_active ?? false}
        connectionState={connectionState}
        isMock={isMock}
        onStart={start}
        onStop={stop}
      />

      <main className="flex flex-1 gap-3 overflow-hidden p-3">
        {/* Left column (60%) */}
        <div className="flex w-3/5 flex-col gap-3 overflow-y-auto scrollbar-thin">
          <MapPanel state={state} />
          <GoalPanel status={status} />
          <ChatPanel messages={chat} />
        </div>

        {/* Right column (40%) */}
        <div className="flex w-2/5 flex-col gap-3 overflow-y-auto scrollbar-thin">
          <InventoryPanel inventory={inventory} equippedItem={equipped} />
          <StatsPanel
            health={health}
            food={food}
            saturation={saturation}
            score={score}
            achievements={achievements}
          />
          <SkillsPanel skills={skills} />
        </div>
      </main>

      <footer className="border-t border-zinc-800 bg-zinc-950/80 px-6 py-1.5 text-[10px] text-zinc-600">
        <div className="flex items-center justify-between">
          <span>Onyxz v0.2 — Embodied VLA Agent Framework</span>
          <span className="font-mono">
            {connectionState === "connected"
              ? "ws://localhost:8000/ws"
              : connectionState === "mock"
                ? "mock mode (no backend)"
                : "connecting..."}
          </span>
        </div>
      </footer>
    </div>
  );
}
