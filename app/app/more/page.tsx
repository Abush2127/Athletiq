"use client";

import Link from "next/link";
import { CalendarClock, ClipboardCheck, Activity, User, CreditCard, LogOut, ChevronRight, Shield, Clapperboard } from "lucide-react";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/session";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { initials } from "@/lib/utils";

const COACHED_ITEMS = [
  { href: "/app/learn", label: "Kids learning videos", icon: Clapperboard },
  { href: "/app/more/schedule", label: "My schedule", icon: CalendarClock },
  { href: "/app/more/checkins", label: "Check-ins", icon: ClipboardCheck },
  { href: "/app/more/habits", label: "Habits", icon: Activity },
  { href: "/app/more/profile", label: "Profile & goals", icon: User },
  { href: "/app/more/billing", label: "Billing", icon: CreditCard },
  { href: "/app/more/privacy", label: "Privacy & data", icon: Shield },
];

// Solo users have no coach-scheduled sessions or subscription to bill —
// self check-ins are still useful for personal reflection, so that stays.
const INDIVIDUAL_ITEMS = [
  { href: "/app/learn", label: "Kids learning videos", icon: Clapperboard },
  { href: "/app/more/checkins", label: "Check-ins", icon: ClipboardCheck },
  { href: "/app/more/habits", label: "Habits", icon: Activity },
  { href: "/app/more/profile", label: "Profile & goals", icon: User },
  { href: "/app/more/privacy", label: "Privacy & data", icon: Shield },
];

export default function ClientMorePage() {
  const { user, switchUser, isIndividual } = useSession();
  const router = useRouter();
  const items = isIndividual ? INDIVIDUAL_ITEMS : COACHED_ITEMS;

  return (
    <div className="space-y-5 px-4 pt-5">
      <Card>
        <CardContent className="flex items-center gap-3 p-4">
          <Avatar className="size-12"><AvatarFallback className="bg-lime/20 text-lime-foreground dark:text-lime">{initials(user.fullName)}</AvatarFallback></Avatar>
          <div>
            <p className="font-semibold">{user.fullName}</p>
            <p className="text-xs text-muted-foreground">{user.email}</p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="divide-y divide-border p-0">
          {items.map((item) => (
            <Link key={item.href} href={item.href} className="flex items-center gap-3 p-4">
              <item.icon className="size-4.5 text-muted-foreground" />
              <span className="flex-1 text-sm font-medium">{item.label}</span>
              <ChevronRight className="size-4 text-muted-foreground" />
            </Link>
          ))}
        </CardContent>
      </Card>

      <button
        onClick={() => { switchUser("user_trainer_jordan"); router.push("/login"); }}
        className="flex w-full items-center justify-center gap-2 rounded-xl border border-border py-3 text-sm font-medium text-destructive"
      >
        <LogOut className="size-4" /> Sign out
      </button>
    </div>
  );
}
