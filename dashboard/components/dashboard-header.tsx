"use client";

import { Activity, Pause, Play, Wifi, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { ConnectionState } from "@/lib/types";

interface DashboardHeaderProps {
  agentName: string;
  isActive: boolean;
  connectionState: ConnectionState;
  isMock: boolean;
  onStart: () => void;
  onStop: () => void;
}

export function DashboardHeader({
  agentName,
  isActive,
  connectionState,
  isMock,
  onStart,
  onStop,
}: DashboardHeaderProps) {
  const isConnected = connectionState === "connected";
  const isDisconnected =
    connectionState === "disconnected" || connectionState === "connecting";

  return (
    <header className="flex items-center justify-between border-b border-zinc-800 bg-zinc-950/80 px-6 py-3 backdrop-blur-md">
      {/* Logo + name */}
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          {/* Geometric logo */}
          <svg width="28" height="28" viewBox="0 0 28 28" fill="none" className="text-cyan-400">
            <path
              d="M14 2 L26 9 L26 19 L14 26 L2 19 L2 9 Z"
              stroke="currentColor"
              strokeWidth="1.5"
              fill="none"
            />
            <path
              d="M14 8 L20 11.5 L20 16.5 L14 20 L8 16.5 L8 11.5 Z"
              fill="currentColor"
              fillOpacity="0.3"
              stroke="currentColor"
              strokeWidth="1"
            />
            <circle cx="14" cy="14" r="2" fill="currentColor" />
          </svg>
          <div className="flex flex-col">
            <span className="text-base font-bold tracking-tight text-zinc-100">Onyxz</span>
            <span className="text-[10px] uppercase tracking-widest text-zinc-500">
              Embodied Agent
            </span>
          </div>
        </div>

        <div className="h-8 w-px bg-zinc-800" />

        {/* Agent name + status */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-sm font-mono text-cyan-400">{agentName}</span>
            <span
              className={cn(
                "h-2 w-2 rounded-full",
                isActive ? "bg-emerald-400 animate-pulse" : "bg-zinc-600",
              )}
            />
            <span className="text-xs text-zinc-500">
              {isActive ? "active" : "idle"}
            </span>
          </div>
        </div>
      </div>

      {/* Right side: connection + controls */}
      <div className="flex items-center gap-3">
        {isMock && (
          <Badge color="amber" className="animate-pulse">
            DEMO MODE
          </Badge>
        )}

        <div className="flex items-center gap-1.5 text-xs">
          {isConnected ? (
            <>
              <Wifi className="h-3.5 w-3.5 text-emerald-400" />
              <span className="text-emerald-400">connected</span>
            </>
          ) : isDisconnected ? (
            <>
              <WifiOff className="h-3.5 w-3.5 text-zinc-500" />
              <span className="text-zinc-500">{connectionState}</span>
            </>
          ) : (
            <>
              <Activity className="h-3.5 w-3.5 text-amber-400 animate-pulse" />
              <span className="text-amber-400">{connectionState}</span>
            </>
          )}
        </div>

        <div className="flex gap-2">
          <Button
            variant="emerald"
            size="sm"
            onClick={onStart}
            disabled={isActive}
          >
            <Play className="h-3.5 w-3.5" />
            Start
          </Button>
          <Button
            variant="rose"
            size="sm"
            onClick={onStop}
            disabled={!isActive}
          >
            <Pause className="h-3.5 w-3.5" />
            Stop
          </Button>
        </div>
      </div>
    </header>
  );
}
