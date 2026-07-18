"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, Menu, Plus, Search } from "lucide-react";
import { useSession } from "@/lib/session";
import { TRAINER_NAV } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { UserSwitcher } from "@/components/shared/user-switcher";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import * as repo from "@/lib/data/repo";
import { relativeTime } from "@/lib/utils";
import { Logo } from "@/components/shared/logo";

function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { role } = useSession();

  return (
    <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-3 py-2">
      {TRAINER_NAV.filter((item) => !item.roles || item.roles.includes(role as "trainer" | "gym_admin" | "assistant_coach")).map((item) => {
        const active = item.href === "/dashboard" ? pathname === item.href : pathname.startsWith(item.href);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
              active ? "bg-lime text-lime-foreground shadow-sm" : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground"
            )}
          >
            <Icon className="size-4.5 shrink-0" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function QuickCreateMenu() {
  const router = useRouter();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="lime" size="sm" className="gap-1.5 px-2.5 sm:px-3">
          <Plus className="size-4" /> <span className="hidden sm:inline">Quick create</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>Create new</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => router.push("/dashboard/clients?invite=1")}>Invite client</DropdownMenuItem>
        <DropdownMenuItem onClick={() => router.push("/dashboard/programs/builder")}>Program / workout</DropdownMenuItem>
        <DropdownMenuItem onClick={() => router.push("/dashboard/checkins?create=1")}>Check-in form</DropdownMenuItem>
        <DropdownMenuItem onClick={() => router.push("/dashboard/schedule?create=1")}>Appointment</DropdownMenuItem>
        <DropdownMenuItem onClick={() => router.push("/dashboard/leads?create=1")}>Lead</DropdownMenuItem>
        <DropdownMenuItem onClick={() => router.push("/dashboard/automations?create=1")}>Automation</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function NotificationsMenu() {
  const { user } = useSession();
  const notifications = repo.getNotifications(user.id);
  const unread = notifications.filter((n) => !n.readAt).length;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative">
          <Bell />
          {unread > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex size-4 items-center justify-center rounded-full bg-destructive text-[10px] font-semibold text-white">
              {unread}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuLabel>Notifications</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {notifications.length === 0 && <p className="px-2 py-4 text-center text-sm text-muted-foreground">You&apos;re all caught up.</p>}
        {notifications.slice(0, 8).map((n) => (
          <DropdownMenuItem key={n.id} className="flex flex-col items-start gap-0.5 whitespace-normal">
            <div className="flex w-full items-center gap-1.5">
              {!n.readAt && <span className="size-1.5 shrink-0 rounded-full bg-lime" />}
              <span className="text-sm font-medium">{n.title}</span>
            </div>
            <span className="text-xs text-muted-foreground">{relativeTime(n.createdAt)}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function TrainerShell({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = React.useState(false);

  return (
    <div className="flex min-h-dvh bg-background">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar md:flex">
        <div className="flex items-center gap-2 px-5 py-5">
          <Logo variant="dark" />
        </div>
        <SidebarNav />
        <div className="border-t border-sidebar-border p-3">
          <UserSwitcher />
        </div>
      </aside>

      <div className="flex min-h-dvh min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-background/80 px-4 backdrop-blur md:px-6">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="md:hidden">
                <Menu />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72 bg-sidebar p-0 text-sidebar-foreground">
              <div className="flex items-center gap-2 px-5 py-5">
                <Logo variant="dark" />
              </div>
              <SidebarNav onNavigate={() => setMobileOpen(false)} />
              <div className="border-t border-sidebar-border p-3">
                <UserSwitcher />
              </div>
            </SheetContent>
          </Sheet>

          <div className="relative hidden max-w-sm flex-1 sm:block">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input placeholder="Search clients, programs, messages…" className="pl-9" />
          </div>

          <div className="ml-auto flex items-center gap-1.5">
            <QuickCreateMenu />
            <NotificationsMenu />
            <ThemeToggle />
            <div className="md:hidden">
              <UserSwitcher compact />
            </div>
          </div>
        </header>

        <main className="min-w-0 flex-1 px-4 py-6 md:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
