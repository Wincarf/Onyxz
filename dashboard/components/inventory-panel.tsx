"use client";

import { Package } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { abbreviate, cn } from "@/lib/utils";
import type { ItemStack } from "@/lib/types";

interface InventoryPanelProps {
  inventory: ItemStack[];
  equippedItem: string;
}

const SLOT_COUNT = 40; // 5 rows x 8 cols

export function InventoryPanel({ inventory, equippedItem }: InventoryPanelProps) {
  const slots: (ItemStack | null)[] = Array.from({ length: SLOT_COUNT }, (_, i) =>
    inventory[i] ?? null,
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Package className="h-3.5 w-3.5 text-amber-400" />
          Inventory
        </CardTitle>
        <span className="text-[10px] font-mono text-zinc-500">
          {inventory.length} / {SLOT_COUNT}
        </span>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-8 gap-1.5">
          {slots.map((slot, i) => {
            const equipped = slot?.name === equippedItem;
            return (
              <div
                key={i}
                className={cn(
                  "relative flex aspect-square flex-col items-center justify-center rounded border text-center transition-all",
                  slot
                    ? "border-zinc-700 bg-zinc-800/50"
                    : "border-zinc-800 bg-zinc-950/50",
                  equipped && "border-cyan-500/50 bg-cyan-500/10 neon-glow-cyan",
                )}
                title={slot?.displayName ?? slot?.name ?? "empty"}
              >
                {slot && (
                  <>
                    <span className="text-[10px] font-mono font-bold leading-none text-zinc-200">
                      {abbreviate(slot.name)}
                    </span>
                    {slot.count > 1 && (
                      <span className="absolute bottom-0.5 right-1 text-[9px] font-mono text-zinc-400">
                        {slot.count}
                      </span>
                    )}
                    {equipped && (
                      <span className="absolute left-0.5 top-0.5 h-1 w-1 rounded-full bg-cyan-400" />
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
