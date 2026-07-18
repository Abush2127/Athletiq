import Link from "next/link";
import { Video, MapPin, Clock } from "lucide-react";
import type { Appointment } from "@/lib/types/domain";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
function formatTime(iso: string) {
  const d = new Date(iso);
  const time = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(d);
  const [num, meridiem] = time.split(" ");
  return { num: num ?? time, meridiem: meridiem ?? "" };
}

export function TodaysSchedule({ appointments }: { appointments: Appointment[] }) {
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle>Today&apos;s schedule</CardTitle>
        <Link href="/dashboard/schedule" className="text-xs font-medium text-lime-foreground hover:underline dark:text-lime">Full calendar →</Link>
      </CardHeader>
      <CardContent className="pt-2">
        {appointments.length === 0 && (
          <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
            <Clock className="size-7 text-muted-foreground" />
            <p className="text-sm font-medium">No sessions today</p>
            <p className="text-xs text-muted-foreground">Enjoy the open calendar, or add a session.</p>
          </div>
        )}
        <ul className="space-y-2.5">
          {appointments.map((a) => {
            const time = formatTime(a.startsAt);
            return (
            <li key={a.id} className="flex items-center gap-3 rounded-xl border border-border p-3">
              <div className="flex w-16 shrink-0 flex-col items-center rounded-lg bg-secondary py-1.5 text-center">
                <span className="tabular text-sm font-bold">{time.num}</span>
                <span className="text-[10px] font-medium uppercase text-muted-foreground">{time.meridiem}</span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{a.title}</p>
                <p className="truncate text-xs text-muted-foreground">{a.clientName ?? "Prospective client"}</p>
              </div>
              <Badge variant={a.locationType === "online" ? "info" : "secondary"} className="shrink-0 gap-1">
                {a.locationType === "online" ? <Video className="size-3" /> : <MapPin className="size-3" />}
                {a.locationType === "online" ? "Online" : "In person"}
              </Badge>
            </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
