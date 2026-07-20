"use client";

import Link from "next/link";
import { ChevronRight, Flame, MessageCircle, CalendarClock, Dumbbell, CheckCircle2, TrendingUp } from "lucide-react";
import { useSession } from "@/lib/session";
import * as repo from "@/lib/data/repo";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { formatDate } from "@/lib/utils";
import { dateDaysAgo } from "@/lib/data/rng";

export default function ClientTodayPage() {
  const { clientId, user, isIndividual } = useSession();
  const client = repo.getClient(clientId!)!;
  const workout = repo.getTodayWorkoutForClient(clientId!);
  const habits = repo.getHabitsForClient(clientId!);
  const today = dateDaysAgo(0);
  const conversation = repo.getConversationForClient(clientId!);
  const appointments = repo.getAppointmentsForClient(clientId!).filter((a) => new Date(a.startsAt) > new Date());
  const nextAppointment = appointments[0];

  const habitsToday = habits.map((h) => ({ habit: h, done: h.logs.find((l) => l.date === today)?.completed ?? false }));
  const completedCount = habitsToday.filter((h) => h.done).length;

  return (
    <div className="space-y-5 px-4 pt-5">
      <div>
        <p className="text-sm text-muted-foreground">{new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" }).format(new Date())}</p>
        <h1 className="font-display text-2xl font-bold">Hey {user.fullName.split(" ")[0]} 👋</h1>
      </div>

      {workout ? (
        <Link href={`/app/workout/${workout.id}`}>
          <Card className="overflow-hidden border-none bg-primary text-primary-foreground shadow-lg">
            <CardContent className="p-5">
              <Badge variant="lime" className="mb-3">Today&apos;s workout</Badge>
              <h2 className="font-display text-xl font-bold">{workout.name}</h2>
              <p className="mt-1 text-sm opacity-80">{workout.exercises.length} exercises · Week {workout.weekNumber}, Day {workout.dayNumber}</p>
              <Button variant="lime" className="mt-4 w-full" size="lg">Start workout <ChevronRight /></Button>
            </CardContent>
          </Card>
        </Link>
      ) : (
        <Card><CardContent className="flex flex-col items-center gap-2 p-8 text-center">
          <Dumbbell className="size-7 text-muted-foreground" />
          <p className="text-sm font-medium">No workout scheduled today</p>
          <p className="text-xs text-muted-foreground">Enjoy your rest day, or check your program for what&apos;s next.</p>
        </CardContent></Card>
      )}

      <Card>
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold">Today&apos;s habits</p>
            <span className="text-xs text-muted-foreground">{completedCount}/{habitsToday.length} done</span>
          </div>
          <div className="mt-3 space-y-2.5">
            {habitsToday.map(({ habit, done }) => (
              <label key={habit.id} className="flex items-center gap-3">
                <Checkbox checked={done} />
                <span className={done ? "text-sm text-muted-foreground line-through" : "text-sm"}>{habit.name}</span>
              </label>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-3">
        {isIndividual ? (
          <>
            <Link href="/app/programs">
              <Card className="hover-lift h-full">
                <CardContent className="flex flex-col gap-2 p-4">
                  <Dumbbell className="size-5 text-info" />
                  <div>
                    <p className="text-sm font-semibold">Programs</p>
                    <p className="text-xs text-muted-foreground">{client.program}</p>
                  </div>
                </CardContent>
              </Card>
            </Link>
            <Link href="/app/progress">
              <Card className="hover-lift h-full">
                <CardContent className="flex flex-col gap-2 p-4">
                  <TrendingUp className="size-5 text-warning" />
                  <div>
                    <p className="text-sm font-semibold">Progress</p>
                    <p className="text-xs text-muted-foreground">See your trend</p>
                  </div>
                </CardContent>
              </Card>
            </Link>
          </>
        ) : (
          <>
            <Link href="/app/messages">
              <Card className="hover-lift h-full">
                <CardContent className="flex flex-col gap-2 p-4">
                  <MessageCircle className="size-5 text-info" />
                  <div>
                    <p className="text-sm font-semibold">Messages</p>
                    <p className="text-xs text-muted-foreground">{conversation?.unreadCount ? `${conversation.unreadCount} new` : "All caught up"}</p>
                  </div>
                </CardContent>
              </Card>
            </Link>
            <Link href="/app/more/schedule">
              <Card className="hover-lift h-full">
                <CardContent className="flex flex-col gap-2 p-4">
                  <CalendarClock className="size-5 text-warning" />
                  <div>
                    <p className="text-sm font-semibold">Next session</p>
                    <p className="text-xs text-muted-foreground">{nextAppointment ? formatDate(nextAppointment.startsAt, { weekday: "short", hour: "numeric", minute: "2-digit" }) : "None booked"}</p>
                  </div>
                </CardContent>
              </Card>
            </Link>
          </>
        )}
      </div>

      {client.engagementCategory === "ready_for_progression" && (
        <Card className="border-lime/40 bg-lime/10">
          <CardContent className="flex items-center gap-3 p-4">
            <Flame className="size-5 shrink-0 text-lime-foreground dark:text-lime" />
            <p className="text-sm">{isIndividual ? "You’ve been crushing it lately — time to bump up the weight yourself. Keep it up!" : "You’ve been crushing it lately — your coach may bump up your weights soon. Keep it up!"}</p>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-4">
          <p className="text-sm font-semibold">This week</p>
          <div className="mt-3 grid grid-cols-3 gap-3 text-center">
            <div>
              <p className="font-display text-2xl font-bold tabular">{repo.getWorkoutLogsForClient(clientId!).filter((l) => l.status === "completed").length}</p>
              <p className="text-xs text-muted-foreground">Workouts</p>
            </div>
            <div>
              <p className="font-display text-2xl font-bold tabular">{habitsToday.length ? Math.round((completedCount / habitsToday.length) * 100) : 0}%</p>
              <p className="text-xs text-muted-foreground">Habits today</p>
            </div>
            <div>
              <p className="flex items-center justify-center gap-1 font-display text-2xl font-bold tabular"><CheckCircle2 className="size-4 text-success" />{repo.getCheckInsForClient(clientId!).filter((c) => c.submittedAt).length}</p>
              <p className="text-xs text-muted-foreground">Check-ins</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
