"use client";

import Link from "next/link";
import { useSession } from "@/lib/session";
import { TrainerShell } from "@/components/shared/trainer-shell";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/shared/logo";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { role } = useSession();

  if (role === "client") {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
        <Logo />
        <p className="max-w-sm text-sm text-muted-foreground">You&apos;re signed in on a client account. Switch to a trainer, gym admin, or coach account from the demo login screen to see the business dashboard.</p>
        <Button asChild><Link href="/login">Choose a trainer account</Link></Button>
      </div>
    );
  }

  return <TrainerShell>{children}</TrainerShell>;
}
