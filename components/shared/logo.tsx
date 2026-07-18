import { cn } from "@/lib/utils";

export function Logo({ variant = "light", className }: { variant?: "light" | "dark"; className?: string }) {
  const textColor = variant === "dark" ? "text-sidebar-foreground" : "text-foreground";
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div className="flex size-8 items-center justify-center rounded-lg bg-lime">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
          <path d="M4 17L10 8L14 13L20 5" stroke="#10230A" strokeWidth="2.75" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      <span className={cn("font-display text-lg font-bold tracking-tight", textColor)}>Forma</span>
    </div>
  );
}
