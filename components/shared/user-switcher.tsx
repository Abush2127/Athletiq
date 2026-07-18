"use client";

import { useRouter } from "next/navigation";
import { ChevronsUpDown, UserCog } from "lucide-react";
import { useSession } from "@/lib/session";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { initials } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

const ROLE_LABEL: Record<string, string> = {
  trainer: "Trainer",
  gym_admin: "Gym Admin",
  assistant_coach: "Assistant Coach",
  client: "Client",
};

export function UserSwitcher({ compact = false }: { compact?: boolean }) {
  const { user, role, availableUsers, switchUser } = useSession();
  const router = useRouter();

  const trainers = availableUsers.filter((u) => u.role === "trainer" || u.role === "gym_admin");
  const clients = availableUsers.filter((u) => u.role === "client");

  function handleSwitch(id: string) {
    switchUser(id);
    const target = availableUsers.find((u) => u.id === id);
    if (target?.role === "client") router.push("/app");
    else router.push("/dashboard");
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="flex w-full items-center gap-2 rounded-xl p-1.5 text-left transition-colors hover:bg-sidebar-accent">
          <Avatar className="size-8">
            <AvatarFallback className="bg-lime text-lime-foreground">{initials(user.fullName)}</AvatarFallback>
          </Avatar>
          {!compact && (
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-sm font-medium text-sidebar-foreground">{user.fullName}</span>
              <span className="truncate text-xs text-sidebar-muted">{ROLE_LABEL[role]}</span>
            </div>
          )}
          {!compact && <ChevronsUpDown className="size-4 text-sidebar-muted" />}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
        <DropdownMenuLabel className="flex items-center gap-1.5"><UserCog className="size-3.5" /> Demo — view as</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>Trainer team</DropdownMenuLabel>
        {trainers.map((u) => (
          <DropdownMenuItem key={u.id} onClick={() => handleSwitch(u.id)} className="justify-between">
            <span>{u.fullName}</span>
            <Badge variant="outline" className="text-[10px]">{ROLE_LABEL[u.role]}</Badge>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuLabel>Clients</DropdownMenuLabel>
        {clients.slice(0, 6).map((u) => (
          <DropdownMenuItem key={u.id} onClick={() => handleSwitch(u.id)}>
            {u.fullName}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
