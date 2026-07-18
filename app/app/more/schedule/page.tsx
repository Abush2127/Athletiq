"use client";

import { Video, MapPin } from "lucide-react";
import { useSession } from "@/lib/session";
import * as repo from "@/lib/data/repo";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";

export default function ClientSchedulePage() {
  const { clientId } = useSession();
  const appointments = repo.getAppointmentsForClient(clientId!);

  return (
    <div className="space-y-4 px-4 pt-5">
      <h1 className="font-display text-xl font-bold">My schedule</h1>
      <div className="space-y-2.5">
        {appointments.map((a) => (
          <Card key={a.id}>
            <CardContent className="flex items-center gap-3 p-3.5">
              <div className="flex w-16 shrink-0 flex-col items-center rounded-lg bg-secondary py-1.5 text-center">
                <span className="text-[10px] font-medium text-muted-foreground">{formatDate(a.startsAt, { month: "short" })}</span>
                <span className="tabular text-sm font-bold">{formatDate(a.startsAt, { day: "numeric" })}</span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{a.title}</p>
                <p className="text-xs text-muted-foreground">{formatDate(a.startsAt, { hour: "numeric", minute: "2-digit" })}</p>
              </div>
              <Badge variant={a.locationType === "online" ? "info" : "secondary"} className="gap-1">
                {a.locationType === "online" ? <Video className="size-3" /> : <MapPin className="size-3" />}
              </Badge>
            </CardContent>
          </Card>
        ))}
        {appointments.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">No sessions booked yet.</p>}
      </div>
    </div>
  );
}
