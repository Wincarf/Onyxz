"use client";

import { Sparkles, Star } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { SKILL_COLORS } from "@/lib/utils";
import type { Skill } from "@/lib/types";

interface SkillsPanelProps {
  skills: Skill[];
}

export function SkillsPanel({ skills }: SkillsPanelProps) {
  const sorted = [...skills].sort((a, b) => b.success_count - a.success_count);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Sparkles className="h-3.5 w-3.5 text-purple-400" />
          Skills Learned
        </CardTitle>
        <span className="text-[10px] font-mono text-zinc-500">
          {skills.length} skill{skills.length === 1 ? "" : "s"}
        </span>
      </CardHeader>
      <CardContent>
        {skills.length === 0 ? (
          <div className="py-6 text-center">
            <Sparkles className="mx-auto mb-2 h-6 w-6 text-zinc-700" />
            <p className="text-xs text-zinc-500">
              No skills learned yet
            </p>
            <p className="mt-1 text-[10px] text-zinc-600">
              Agent will discover them as it plays
            </p>
          </div>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {sorted.map((skill) => {
              const color = SKILL_COLORS[skill.category] ?? "zinc";
              return (
                <div
                  key={skill.id}
                  className="group relative flex items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-950/50 px-2 py-1 transition-colors hover:border-zinc-700"
                  title={`${skill.name} — ${skill.success_count} success${skill.success_count === 1 ? "" : "es"}`}
                >
                  {skill.discovered && (
                    <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                  )}
                  <span className="text-[11px] text-zinc-300">{skill.name}</span>
                  {skill.success_count > 0 && (
                    <Badge color={color} className="h-4 px-1 text-[9px]">
                      ×{skill.success_count}
                    </Badge>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
