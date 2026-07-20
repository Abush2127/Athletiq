import { cn } from "@/lib/utils";

export function Logo({ variant = "light", className }: { variant?: "light" | "dark"; className?: string }) {
  const textColor = variant === "dark" ? "text-sidebar-foreground" : "text-foreground";
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div className="flex size-8 items-center justify-center rounded-lg lime-gradient shadow-[0_0_16px_-4px_var(--glow-lime)]">
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none">
          <path d="M3 17L9.5 7.5L13.5 13L21 4" stroke="#0B1A04" strokeWidth="3.25" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      <span className={cn("font-display text-lg font-extrabold tracking-tighter", textColor)}>Forma</span>
    </div>
  );
}
