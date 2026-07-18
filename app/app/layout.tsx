"use client";

import Link from "next/link";
import { useSession } from "@/lib/session";
import { ClientShell } from "@/components/shared/client-shell";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/shared/logo";

export default function ClientAppLayout({ children }: { children: React.ReactNode }) {
  const { role, clientId } = useSession();

  if (role !== "client" || !clientId) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
        <Logo />
        <p className="max-w-sm text-sm text-muted-foreground">You&apos;re viewing the trainer account. Switch to a client from the demo login screen to see the mobile workout experience.</p>
        <Button asChild><Link href="/login">Choose a client account</Link></Button>
      </div>
    );
  }

  return <ClientShell>{children}</ClientShell>;
}
