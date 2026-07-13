"use client";

import { useMemo } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import type { Observation, Position } from "@/lib/types";

interface MapPanelProps {
  state: Observation | null;
}

const MAP_RANGE = 24; // blocks from center to edge
const MAP_SIZE = 320; // px

export function MapPanel({ state }: MapPanelProps) {
  const agent = state?.position ?? { x: 0, y: 64, z: 0 };
  const entities = state?.nearby_entities ?? [];
  const blocks = state?.nearby_blocks ?? [];

  // Convert world coords to map px (centered on agent)
  const toMap = useMemo(() => {
    return (pos: Position) => {
      const dx = pos.x - agent.x;
      const dz = pos.z - agent.z;
      const px = MAP_SIZE / 2 + (dx / MAP_RANGE) * (MAP_SIZE / 2);
      const py = MAP_SIZE / 2 + (dz / MAP_RANGE) * (MAP_SIZE / 2);
      return { x: px, y: py };
    };
  }, [agent.x, agent.z]);

  return (
    <Card className="flex-1">
      <CardHeader>
        <CardTitle>Map</CardTitle>
        <div className="flex items-center gap-3 text-[10px] font-mono text-zinc-500">
          <span>
            {agent.x.toFixed(1)}, {agent.y.toFixed(0)}, {agent.z.toFixed(1)}
          </span>
          <span className="text-zinc-700">|</span>
          <span className="capitalize text-emerald-400">
            {state?.biome ?? "unknown"}
          </span>
          <span className="text-zinc-700">|</span>
          <span className="capitalize text-amber-400">
            {state?.time_of_day ?? "—"}
          </span>
        </div>
      </CardHeader>
      <CardContent className="flex justify-center">
        <div
          className="relative overflow-hidden rounded-md border border-zinc-800 bg-zinc-950"
          style={{ width: MAP_SIZE, height: MAP_SIZE }}
        >
          {/* Grid lines */}
          <svg
            width={MAP_SIZE}
            height={MAP_SIZE}
            className="absolute inset-0"
          >
            <defs>
              <pattern
                id="grid"
                width={MAP_SIZE / 8}
                height={MAP_SIZE / 8}
                patternUnits="userSpaceOnUse"
              >
                <path
                  d={`M ${MAP_SIZE / 8} 0 L 0 0 0 ${MAP_SIZE / 8}`}
                  fill="none"
                  stroke="#27272a"
                  strokeWidth="0.5"
                />
              </pattern>
            </defs>
            <rect width={MAP_SIZE} height={MAP_SIZE} fill="url(#grid)" />

            {/* Center crosshair */}
            <line
              x1={MAP_SIZE / 2}
              y1={0}
              x2={MAP_SIZE / 2}
              y2={MAP_SIZE}
              stroke="#3f3f46"
              strokeWidth="0.5"
              strokeDasharray="2 4"
            />
            <line
              x1={0}
              y1={MAP_SIZE / 2}
              x2={MAP_SIZE}
              y2={MAP_SIZE / 2}
              stroke="#3f3f46"
              strokeWidth="0.5"
              strokeDasharray="2 4"
            />

            {/* Points of interest (blocks) */}
            {blocks.map((block, i) => {
              // Approximate a position in the given direction
              const dirOffsets: Record<string, [number, number]> = {
                north: [0, -1],
                south: [0, 1],
                east: [1, 0],
                west: [-1, 0],
                up: [0, 0],
                down: [0, 0],
                nearby: [0.5, 0.5],
              };
              const [ox, oz] = dirOffsets[block.direction] ?? [0, 0];
              const dist = Math.min(block.closest_distance, MAP_RANGE);
              const pos: Position = {
                x: agent.x + ox * dist,
                y: agent.y,
                z: agent.z + oz * dist,
              };
              const p = toMap(pos);
              const isOre = /ore/.test(block.name);
              return (
                <g key={`blk-${i}`}>
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={3}
                    className={isOre ? "fill-amber-400" : "fill-zinc-600"}
                    opacity={0.7}
                  />
                </g>
              );
            })}

            {/* Entities */}
            {entities.map((entity, i) => {
              const p = toMap(entity.position);
              const color = entity.is_hostile
                ? "fill-rose-400"
                : entity.type === "player"
                  ? "fill-zinc-100"
                  : "fill-emerald-400";
              return (
                <g key={`ent-${i}`}>
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={entity.is_hostile ? 5 : 4}
                    className={color}
                  />
                  {entity.is_hostile && (
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r={8}
                      className="fill-none stroke-rose-400"
                      strokeWidth="1"
                      opacity={0.4}
                    >
                      <animate
                        attributeName="r"
                        values="6;10;6"
                        dur="1.5s"
                        repeatCount="indefinite"
                      />
                      <animate
                        attributeName="opacity"
                        values="0.6;0.1;0.6"
                        dur="1.5s"
                        repeatCount="indefinite"
                      />
                    </circle>
                  )}
                  <text
                    x={p.x + 7}
                    y={p.y + 3}
                    className="fill-zinc-500 font-mono"
                    style={{ fontSize: "9px" }}
                  >
                    {entity.name}
                  </text>
                </g>
              );
            })}

            {/* Agent (center) */}
            <g>
              <circle
                cx={MAP_SIZE / 2}
                cy={MAP_SIZE / 2}
                r={6}
                className="fill-cyan-400"
              />
              <circle
                cx={MAP_SIZE / 2}
                cy={MAP_SIZE / 2}
                r={10}
                className="fill-none stroke-cyan-400"
                strokeWidth="1"
                opacity={0.4}
              >
                <animate
                  attributeName="r"
                  values="8;14;8"
                  dur="2s"
                  repeatCount="indefinite"
                />
                <animate
                  attributeName="opacity"
                  values="0.5;0.1;0.5"
                  dur="2s"
                  repeatCount="indefinite"
                />
              </circle>
            </g>
          </svg>

          {/* Compass */}
          <div className="absolute right-2 top-2 flex flex-col items-center text-[9px] font-mono text-zinc-600">
            <span>N</span>
            <span>↑</span>
          </div>

          {/* Scale */}
          <div className="absolute bottom-2 left-2 text-[9px] font-mono text-zinc-600">
            ±{MAP_RANGE} blocks
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
