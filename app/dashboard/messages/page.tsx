"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { Megaphone, Search } from "lucide-react";
import { useSession } from "@/lib/session";
import * as repo from "@/lib/data/repo";
import { Card } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { MessageThread } from "@/components/shared/message-thread";
import { initials, relativeTime, cn } from "@/lib/utils";
import { toast } from "sonner";

export default function MessagesPage() {
  return (
    <React.Suspense fallback={null}>
      <MessagesContent />
    </React.Suspense>
  );
}

function MessagesContent() {
  const searchParams = useSearchParams();
  const { trainerId, user } = useSession();
  const tid = trainerId ?? "trainer_jordan";
  const conversations = repo.getConversations(tid);
  const preselectClientId = searchParams.get("client");
  const preselected = conversations.find((c) => c.clientId === preselectClientId);

  const [activeId, setActiveId] = React.useState(preselected?.id ?? conversations[0]?.id);
  const [query, setQuery] = React.useState("");
  const [announceOpen, setAnnounceOpen] = React.useState(false);

  const active = conversations.find((c) => c.id === activeId);
  const savedReplies = repo.getSavedReplies(tid);
  const filtered = conversations.filter((c) => (c.clientName ?? "").toLowerCase().includes(query.toLowerCase()));

  return (
    <div className="mx-auto flex h-[calc(100dvh-6.5rem)] max-w-7xl gap-4">
      <Card className="hidden w-80 shrink-0 flex-col overflow-hidden sm:flex">
        <div className="space-y-2.5 border-b border-border p-3">
          <div className="flex items-center justify-between">
            <p className="px-1 text-sm font-semibold">Conversations</p>
            <Button size="icon-sm" variant="ghost" onClick={() => setAnnounceOpen(true)}><Megaphone className="size-4" /></Button>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search…" className="h-8 pl-8 text-sm" />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto">
          {filtered.map((c) => (
            <button
              key={c.id}
              onClick={() => setActiveId(c.id)}
              className={cn("flex w-full items-center gap-2.5 border-b border-border p-3 text-left hover:bg-accent/50", activeId === c.id && "bg-accent")}
            >
              <Avatar className="size-9 shrink-0"><AvatarFallback className="text-xs">{initials(c.clientName ?? "?")}</AvatarFallback></Avatar>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between">
                  <p className="truncate text-sm font-medium">{c.clientName}</p>
                  <span className="shrink-0 text-[10px] text-muted-foreground">{relativeTime(c.lastMessageAt)}</span>
                </div>
                <p className="truncate text-xs text-muted-foreground">{c.messages[c.messages.length - 1]?.body ?? "Attachment"}</p>
              </div>
              {c.unreadCount > 0 && <Badge variant="lime" className="size-5 shrink-0 justify-center rounded-full p-0">{c.unreadCount}</Badge>}
            </button>
          ))}
        </div>
      </Card>

      <Card className="flex flex-1 flex-col overflow-hidden">
        {active ? (
          <>
            <div className="border-b border-border px-4 py-3">
              <p className="text-sm font-semibold">{active.clientName}</p>
              <p className="text-xs text-muted-foreground">Client</p>
            </div>
            <div className="flex-1 overflow-hidden">
              <MessageThread key={active.id} conversation={active} currentUserId={user.id} currentUserRole="trainer" otherPartyName={active.clientName ?? "Client"} savedReplies={savedReplies} />
            </div>
          </>
        ) : (
          <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">Select a conversation</div>
        )}
      </Card>

      <Dialog open={announceOpen} onOpenChange={setAnnounceOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Send an announcement</DialogTitle>
            <DialogDescription>Broadcast a message to all active clients at once.</DialogDescription>
          </DialogHeader>
          <Textarea placeholder="e.g. Studio will be closed Monday for the holiday — sessions moved to Tuesday." rows={4} />
          <DialogFooter>
            <Button className="w-full sm:w-auto" onClick={() => { setAnnounceOpen(false); toast.success("Announcement sent to all active clients"); }}>Send to all clients</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
