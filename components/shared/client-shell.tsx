"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell } from "lucide-react";
import { CLIENT_NAV } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { useSession } from "@/lib/session";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { initials } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { Logo } from "@/components/shared/logo";

export function ClientShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, isIndividual } = useSession();
  // Solo users have no coach to message, so the tab (and its dead-end page)
  // just doesn't apply — drop it rather than showing an empty inbox.
  const navItems = isIndividual ? CLIENT_NAV.filter((item) => item.href !== "/app/messages") : CLIENT_NAV;

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col bg-background md:max-w-2xl">
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-background/80 px-4 backdrop-blur">
        <Logo className="scale-90" />
        <div className="flex items-center gap-1">
          <ThemeToggle />
          <Button variant="ghost" size="icon"><Bell /></Button>
          <Avatar className="size-8">
            <AvatarFallback className="bg-lime text-lime-foreground text-xs">{initials(user.fullName)}</AvatarFallback>
          </Avatar>
        </div>
      </header>

      <main className="flex-1 pb-24">{children}</main>

      <nav className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-lg border-t border-border bg-card/95 backdrop-blur safe-bottom md:max-w-2xl">
        <div className={cn("grid", navItems.length === 5 ? "grid-cols-5" : "grid-cols-4")}>
          {navItems.map((item) => {
            const active = item.href === "/app" ? pathname === item.href : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition-colors",
                  active ? "text-lime-foreground dark:text-lime" : "text-muted-foreground"
                )}
              >
                <span className={cn("flex size-9 items-center justify-center rounded-xl", active && "bg-lime/20")}>
                  <Icon className="size-5" strokeWidth={active ? 2.4 : 2} />
                </span>
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
