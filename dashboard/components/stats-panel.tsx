"use client";

import { Heart, Trophy, Utensils, Zap } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface StatsPanelProps {
  health: number;
  food: number;
  saturation: number;
  score: number;
  achievements: string[];
}

function StatBar({
  value,
  max,
  color,
  icon: Icon,
  label,
}: {
  value: number;
  max: number;
  color: "rose" | "orange" | "yellow";
  icon: React.ElementType;
  label: string;
}) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  const colors = {
    rose: "from-rose-500 to-rose-400",
    orange: "from-orange-500 to-orange-400",
    yellow: "from-yellow-500 to-yellow-400",
  };
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-[10px] uppercase tracking-wider text-zinc-500">
        <span className="flex items-center gap-1">
          <Icon className="h-3 w-3" />
          {label}
        </span>
        <span className="font-mono text-zinc-400">
          {value.toFixed(0)} / {max}
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-zinc-800">
        <div
          className={cn("h-full rounded-full bg-gradient-to-r transition-all", colors[color])}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function StatsPanel({
  health,
  food,
  saturation,
  score,
  achievements,
}: StatsPanelProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Trophy className="h-3.5 w-3.5 text-amber-400" />
          Stats
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <StatBar value={health} max={20} color="rose" icon={Heart} label="Health" />
        <StatBar value={food} max={20} color="orange" icon={Utensils} label="Food" />
        <StatBar
          value={saturation}
          max={20}
          color="yellow"
          icon={Zap}
          label="Saturation"
        />

        {/* Score */}
        <div className="flex items-center justify-between border-t border-zinc-800 pt-3">
          <span className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-zinc-500">
            <Trophy className="h-3 w-3 text-amber-400" />
            Score
          </span>
          <span className="font-mono text-2xl font-bold text-amber-400 neon-text-cyan">
            {score}
          </span>
        </div>

        {/* Achievements */}
        {achievements.length > 0 && (
          <div className="border-t border-zinc-800 pt-3">
            <div className="mb-1.5 text-[10px] uppercase tracking-wider text-zinc-500">
              Recent Achievements
            </div>
            <div className="max-h-32 space-y-1 overflow-y-auto scrollbar-thin">
              {achievements.slice(-10).reverse().map((a, i) => (
                <div
                  key={i}
                  className="flex items-center gap-1.5 text-[11px] text-zinc-400"
                >
                  <span className="text-amber-400">★</span>
                  <span>{a}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
