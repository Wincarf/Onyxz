import * as React from "react";
import { cn } from "@/lib/utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  color?: string;
}

const Badge = React.forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, color = "zinc", ...props }, ref) => {
    const colorClasses: Record<string, string> = {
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
    return (
      <span
        ref={ref}
        className={cn(
          "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-mono font-medium",
          colorClasses[color] || colorClasses.zinc,
          className,
        )}
        {...props}
      />
    );
  },
);
Badge.displayName = "Badge";

export { Badge };
