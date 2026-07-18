"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, Plus, Video, MapPin, Clock } from "lucide-react";
import { useSession } from "@/lib/session";
import * as repo from "@/lib/data/repo";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

function startOfWeek(d: Date) {
  const date = new Date(d);
  const day = date.getDay();
  date.setDate(date.getDate() - day);
  date.setHours(0, 0, 0, 0);
  return date;
}

export default function SchedulePage() {
  return (
    <React.Suspense fallback={null}>
      <ScheduleContent />
    </React.Suspense>
  );
}

function ScheduleContent() {
  const searchParams = useSearchParams();
  const { trainerId } = useSession();
  const tid = trainerId ?? "trainer_jordan";
  const appointments = repo.getAppointments(tid);
  const clients = repo.getClients(tid);

  const [weekStart, setWeekStart] = React.useState(() => startOfWeek(new Date()));
  const [bookOpen, setBookOpen] = React.useState(searchParams.get("create") === "1" || !!searchParams.get("client"));

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + i);
    return d;
  });

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Schedule</h1>
          <p className="mt-1 text-sm text-muted-foreground">{appointments.length} sessions this range</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={() => setWeekStart((d) => { const nd = new Date(d); nd.setDate(nd.getDate() - 7); return nd; })}><ChevronLeft className="size-4" /></Button>
          <Button variant="outline" size="sm" onClick={() => setWeekStart(startOfWeek(new Date()))}>Today</Button>
          <Button variant="outline" size="icon" onClick={() => setWeekStart((d) => { const nd = new Date(d); nd.setDate(nd.getDate() + 7); return nd; })}><ChevronRight className="size-4" /></Button>
          <Button onClick={() => setBookOpen(true)}><Plus /> New session</Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        {days.map((day) => {
          const dayStr = day.toISOString().slice(0, 10);
          const dayAppts = appointments.filter((a) => a.startsAt.slice(0, 10) === dayStr).sort((a, b) => (a.startsAt < b.startsAt ? -1 : 1));
          const isToday = dayStr === new Date().toISOString().slice(0, 10);
          return (
            <Card key={dayStr} className={cn(isToday && "border-lime/50")}>
              <CardContent className="p-3">
                <p className={cn("text-xs font-semibold uppercase", isToday ? "text-lime-foreground dark:text-lime" : "text-muted-foreground")}>
                  {day.toLocaleDateString("en-US", { weekday: "short" })} {day.getDate()}
                </p>
                <div className="mt-2 space-y-1.5">
                  {dayAppts.map((a) => (
                    <div key={a.id} className="rounded-lg border border-border p-2">
                      <p className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground"><Clock className="size-3" />{new Date(a.startsAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</p>
                      <p className="mt-0.5 truncate text-xs font-semibold">{a.clientName ?? a.title}</p>
                      <Badge variant={a.locationType === "online" ? "info" : "secondary"} className="mt-1 gap-1 text-[10px]">
                        {a.locationType === "online" ? <Video className="size-2.5" /> : <MapPin className="size-2.5" />}
                        {a.locationType === "online" ? "Online" : "In person"}
                      </Badge>
                    </div>
                  ))}
                  {dayAppts.length === 0 && <p className="py-4 text-center text-[11px] text-muted-foreground">No sessions</p>}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Dialog open={bookOpen} onOpenChange={setBookOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Book a session</DialogTitle>
            <DialogDescription>Sends a confirmation and reminder to the client automatically.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Client</Label>
              <Select defaultValue={searchParams.get("client") ?? undefined}>
                <SelectTrigger className="w-full"><SelectValue placeholder="Select client" /></SelectTrigger>
                <SelectContent>{clients.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Date</Label><Input type="date" /></div>
              <div className="space-y-1.5"><Label>Time</Label><Input type="time" /></div>
            </div>
            <div className="space-y-1.5">
              <Label>Session type</Label>
              <Select defaultValue="one_on_one">
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="one_on_one">1:1 Coaching Session</SelectItem>
                  <SelectItem value="consultation">Consultation</SelectItem>
                  <SelectItem value="check_in_call">Check-in call</SelectItem>
                  <SelectItem value="group_session">Group session</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Location</Label>
              <Select defaultValue="online">
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="online">Online (auto meeting link)</SelectItem><SelectItem value="in_person">In person</SelectItem></SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button className="w-full sm:w-auto" onClick={() => { setBookOpen(false); toast.success("Session booked", { description: "A confirmation was sent to the client." }); }}>Book session</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
