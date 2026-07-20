import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function StatCard({
  label,
  value,
  icon: Icon,
  href,
  trend,
  trendLabel,
  tone = "default",
  sublabel,
}: {
  label: string;
  value: React.ReactNode;
  icon: LucideIcon;
  href?: string;
  trend?: number;
  trendLabel?: string;
  tone?: "default" | "warning" | "danger" | "success";
  sublabel?: string;
}) {
  const toneClasses: Record<string, string> = {
    default: "bg-secondary text-foreground",
    warning: "bg-warning/15 text-warning",
    danger: "bg-destructive/15 text-destructive",
    success: "bg-success/15 text-success",
  };

  const content = (
    <Card className="hover-lift h-full border-2 hover:border-foreground/25">
      <CardContent className="flex h-full flex-col p-5">
        <div className="flex items-center justify-between">
          <span className={cn("flex size-9 items-center justify-center rounded-xl", toneClasses[tone])}>
            <Icon className="size-4.5" />
          </span>
          {trend !== undefined && (
            <span className={cn("flex items-center gap-0.5 text-xs font-bold", trend >= 0 ? "text-success" : "text-destructive")}>
              {trend >= 0 ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
              {Math.abs(trend)}%
            </span>
          )}
        </div>
        <p className="mt-3.5 text-display-black text-4xl tabular leading-none">{value}</p>
        <p className="mt-2 text-sm font-medium text-muted-foreground">{label}</p>
        {sublabel && <p className="mt-auto pt-2 text-xs text-muted-foreground">{sublabel}</p>}
        {trendLabel && <p className="mt-auto pt-2 text-xs text-muted-foreground">{trendLabel}</p>}
      </CardContent>
    </Card>
  );

  return href ? <Link href={href}>{content}</Link> : content;
}
