import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Intent → color mapping for badges and panels
export const INTENT_COLORS: Record<string, string> = {
  // Navigation — cyan
  GOTO: "cyan",
  FOLLOW_PLAYER: "cyan",
  IDLE: "cyan",
  // Resource gathering — amber
  MINE_TASK: "amber",
  FISH_TASK: "cyan",
  // Crafting & processing — purple
  CRAFT_TASK: "purple",
  SMELT_TASK: "orange",
  ENCHANT_TASK: "pink",
  // Building — emerald
  PLACE_TASK: "emerald",
  BUILD_TASK: "emerald",
  // Combat — rose
  ATTACK_TASK: "rose",
  SURVIVE: "rose",
  // Inventory — zinc
  EQUIP_TASK: "zinc",
  DROP_TASK: "zinc",
  DEPOSIT_TASK: "zinc",
  WITHDRAW_TASK: "zinc",
};

export const SKILL_COLORS: Record<string, string> = {
  mining: "amber",
  crafting: "purple",
  building: "emerald",
  combat: "rose",
  farming: "lime",
  fishing: "cyan",
  enchanting: "pink",
  smelting: "orange",
  exploration: "sky",
  social: "violet",
};

// Map a tailwind color name to actual classes for badges
export function badgeColorClass(color: string): string {
  const map: Record<string, string> = {
    cyan: "bg-cyan-500/10 text-cyan-400 border-cyan-500/30",
    amber: "bg-amber-500/10 text-amber-400 border-amber-500/30",
    purple: "bg-purple-500/10 text-purple-400 border-purple-500/30",
    orange: "bg-orange-500/10 text-orange-400 border-orange-500/30",
    pink: "bg-pink-500/10 text-pink-400 border-pink-500/30",
    emerald: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30",
    rose: "bg-rose-500/10 text-rose-400 border-rose-500/30",
    zinc: "bg-zinc-500/10 text-zinc-400 border-zinc-500/30",
    lime: "bg-lime-500/10 text-lime-400 border-lime-500/30",
    sky: "bg-sky-500/10 text-sky-400 border-sky-500/30",
    violet: "bg-violet-500/10 text-violet-400 border-violet-500/30",
  };
  return map[color] || map.zinc;
}

export function dotColorClass(color: string): string {
  const map: Record<string, string> = {
    cyan: "bg-cyan-400",
    amber: "bg-amber-400",
    purple: "bg-purple-400",
    orange: "bg-orange-400",
    pink: "bg-pink-400",
    emerald: "bg-emerald-400",
    rose: "bg-rose-400",
    zinc: "bg-zinc-400",
    lime: "bg-lime-400",
    sky: "bg-sky-400",
    violet: "bg-violet-400",
  };
  return map[color] || "bg-zinc-400";
}

// Abbreviate an item name for display in tight inventory slots
export function abbreviate(name: string): string {
  const cleaned = name.replace("minecraft:", "").replace(/_/g, " ");
  const words = cleaned.split(" ");
  if (words.length === 1) return words[0].slice(0, 4).toUpperCase();
  return words.map((w) => w[0]).join("").slice(0, 4).toUpperCase();
}

// Format elapsed milliseconds into a human string
export function formatElapsed(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  return `${(ms / 60000).toFixed(1)}m`;
}

// Format a timestamp for the chat panel
export function formatTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString("en-US", { hour12: false });
  } catch {
    return "--:--:--";
  }
}
