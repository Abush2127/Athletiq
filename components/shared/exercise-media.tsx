import { Activity, Dumbbell, Flame, Footprints, PersonStanding, RotateCw, Waves, Weight } from "lucide-react";
import { cn } from "@/lib/utils";

const PATTERN_STYLE: Record<string, { icon: React.ComponentType<{ className?: string }>; from: string; to: string }> = {
  squat: { icon: PersonStanding, from: "from-lime/40", to: "to-emerald-500/30" },
  hinge: { icon: Weight, from: "from-blue-500/35", to: "to-indigo-500/25" },
  push: { icon: Dumbbell, from: "from-orange-400/35", to: "to-red-400/25" },
  pull: { icon: Activity, from: "from-violet-500/30", to: "to-blue-500/25" },
  lunge: { icon: Footprints, from: "from-teal-400/35", to: "to-lime/25" },
  carry: { icon: Flame, from: "from-red-400/30", to: "to-orange-400/25" },
  rotation: { icon: RotateCw, from: "from-fuchsia-400/30", to: "to-violet-400/25" },
  isolation: { icon: Waves, from: "from-sky-400/30", to: "to-blue-400/25" },
};

export function ExerciseThumb({ movementPattern, className, iconClassName }: { movementPattern: string; className?: string; iconClassName?: string }) {
  const style = PATTERN_STYLE[movementPattern] ?? PATTERN_STYLE.isolation!;
  const Icon = style.icon;
  return (
    <div
      className={cn(
        "relative flex items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br",
        style.from,
        style.to,
        "bg-secondary",
        className
      )}
    >
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.35),transparent_55%)]" />
      <Icon className={cn("relative size-8 text-foreground/70", iconClassName)} />
    </div>
  );
}

export function ExerciseVideoPlaceholder({ movementPattern, name, className }: { movementPattern: string; name: string; className?: string }) {
  const style = PATTERN_STYLE[movementPattern] ?? PATTERN_STYLE.isolation!;
  const Icon = style.icon;
  return (
    <div className={cn("relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br", style.from, style.to, "bg-secondary", className)}>
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_30%,rgba(255,255,255,0.3),transparent_60%)]" />
      <Icon className="absolute -right-4 -bottom-4 size-32 text-foreground/10" />
      <div className="relative flex flex-col items-center gap-3 text-center">
        <div className="flex size-14 items-center justify-center rounded-full bg-white/90 shadow-lg backdrop-blur transition-transform hover:scale-105">
          <div className="ml-1 size-0 border-y-8 border-l-[14px] border-y-transparent border-l-charcoal" />
        </div>
        <p className="max-w-[220px] text-sm font-medium text-foreground/80">{name} — demo video</p>
      </div>
    </div>
  );
}
