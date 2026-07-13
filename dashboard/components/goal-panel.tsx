"use client";

import { Brain, Crosshair, Flag, Package, Target } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { INTENT_COLORS, formatElapsed } from "@/lib/utils";
import type { AgentStatus, Goal, GoalResult } from "@/lib/types";

interface GoalPanelProps {
  status: AgentStatus | null;
}

export function GoalPanel({ status }: GoalPanelProps) {
  const goal: Goal | null = status?.current_goal ?? null;
  const thought: string = status?.last_thought ?? "No planning cycle has run yet.";
  const result: GoalResult | null = status?.last_result ?? null;
  const isActive = status?.is_active ?? false;

  const intentColor = goal ? INTENT_COLORS[goal.intent] ?? "zinc" : "zinc";

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Crosshair className="h-3.5 w-3.5 text-cyan-400" />
          Current Goal
        </CardTitle>
        {goal && <Badge color={intentColor}>{goal.intent}</Badge>}
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Goal details */}
        {goal ? (
          <div className="grid grid-cols-2 gap-3 text-xs">
            {goal.target && (
              <div>
                <div className="flex items-center gap-1 text-zinc-500">
                  <Target className="h-3 w-3" />
                  Target
                </div>
                <div className="mt-0.5 font-mono text-zinc-200">
                  {goal.target}
                </div>
              </div>
            )}
            {goal.count && (
              <div>
                <div className="text-zinc-500">Count</div>
                <div className="mt-0.5 font-mono text-zinc-200">×{goal.count}</div>
              </div>
            )}
            <div>
              <div className="text-zinc-500">Priority</div>
              <div className="mt-0.5">
                <Badge
                  color={
                    goal.priority === "critical"
                      ? "rose"
                      : goal.priority === "high"
                        ? "amber"
                        : goal.priority === "normal"
                          ? "cyan"
                          : "zinc"
                  }
                >
                  {goal.priority}
                </Badge>
              </div>
            </div>
            {goal.position && (
              <div>
                <div className="text-zinc-500">Position</div>
                <div className="mt-0.5 font-mono text-zinc-200">
                  {goal.position.x.toFixed(0)}, {goal.position.y.toFixed(0)}, {goal.position.z.toFixed(0)}
                </div>
              </div>
            )}
            {goal.reason && (
              <div className="col-span-2">
                <div className="text-zinc-500">Reason</div>
                <div className="mt-0.5 text-zinc-300">{goal.reason}</div>
              </div>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-2 text-sm text-zinc-500">
            {isActive ? (
              <>
                <Brain className="h-4 w-4 animate-pulse text-cyan-400" />
                <span>Thinking...</span>
              </>
            ) : (
              <>
                <Flag className="h-4 w-4 text-zinc-600" />
                <span>Agent is idle</span>
              </>
            )}
          </div>
        )}

        {/* Thought */}
        <div className="rounded-md border border-zinc-800 bg-zinc-950/50 p-3">
          <div className="mb-1 flex items-center gap-1 text-[10px] uppercase tracking-wider text-zinc-500">
            <Brain className="h-3 w-3" />
            Thought
          </div>
          <p className="text-xs text-zinc-300">{thought}</p>
        </div>

        {/* Last result */}
        {result && (
          <div className="rounded-md border border-zinc-800 bg-zinc-950/50 p-3">
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-zinc-500">
                <Package className="h-3 w-3" />
                Last Result
              </div>
              <Badge color={result.success ? "emerald" : "rose"}>
                {result.success ? "success" : "failed"}
              </Badge>
            </div>
            <p className="text-xs text-zinc-300">{result.message}</p>
            <div className="mt-2 flex gap-4 text-[10px] font-mono text-zinc-500">
              <span>{result.steps_taken} steps</span>
              <span>{formatElapsed(result.elapsed_ms)}</span>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
