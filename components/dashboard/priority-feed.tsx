import Link from "next/link";
import { AlertTriangle, CheckCircle2, MessageCircleWarning, PartyPopper, XCircle, Info } from "lucide-react";
import type { PriorityFeedItem } from "@/lib/types/domain";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { initials, relativeTime, cn } from "@/lib/utils";

const ICONS: Record<PriorityFeedItem["type"], typeof Info> = {
  missed_workout: MessageCircleWarning,
  check_in_submitted: CheckCircle2,
  personal_record: PartyPopper,
  payment_failed: XCircle,
  inactive: AlertTriangle,
  goal_achieved: PartyPopper,
};

const SEVERITY_STYLE: Record<PriorityFeedItem["severity"], string> = {
  info: "bg-info/15 text-info",
  warning: "bg-warning/15 text-warning",
  danger: "bg-destructive/15 text-destructive",
  success: "bg-success/15 text-success",
};

export function PriorityFeed({ items }: { items: PriorityFeedItem[] }) {
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle>Priority activity feed</CardTitle>
        <span className="text-xs text-muted-foreground">{items.length} items need attention</span>
      </CardHeader>
      <CardContent className="pt-4">
        {items.length === 0 && (
          <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
            <CheckCircle2 className="size-8 text-success" />
            <p className="text-sm font-medium">All caught up</p>
            <p className="text-xs text-muted-foreground">No urgent client activity right now.</p>
          </div>
        )}
        <ul className="divide-y divide-border">
          {items.map((item) => {
            const Icon = ICONS[item.type];
            return (
              <li key={item.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                <span className={cn("mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full", SEVERITY_STYLE[item.severity])}>
                  <Icon className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium leading-snug">{item.title}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{item.description}</p>
                  <div className="mt-1.5 flex items-center gap-2">
                    <span className="text-[11px] text-muted-foreground">{relativeTime(item.createdAt)}</span>
                    {item.actionLabel && item.actionHref && (
                      <Link href={item.actionHref} className="text-[11px] font-medium text-lime-foreground underline-offset-2 hover:underline dark:text-lime">
                        {item.actionLabel} →
                      </Link>
                    )}
                  </div>
                </div>
                <Avatar className="size-7 shrink-0">
                  <AvatarFallback className="text-[10px]">{initials(item.clientName)}</AvatarFallback>
                </Avatar>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
