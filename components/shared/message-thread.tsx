"use client";

import * as React from "react";
import { Send, Paperclip, Mic, Check, CheckCheck } from "lucide-react";
import type { Conversation, Message, UserRole } from "@/lib/types/domain";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { initials, cn } from "@/lib/utils";

export function MessageThread({
  conversation,
  currentUserId,
  currentUserRole,
  otherPartyName,
  savedReplies,
}: {
  conversation: Conversation;
  currentUserId: string;
  currentUserRole: UserRole;
  otherPartyName: string;
  savedReplies?: { id: string; title: string; body: string }[];
}) {
  const [messages, setMessages] = React.useState<Message[]>(conversation.messages);
  const [draft, setDraft] = React.useState("");
  const endRef = React.useRef<HTMLDivElement>(null);
  const localIdCounter = React.useRef(0);

  React.useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  function send(body: string) {
    if (!body.trim()) return;
    localIdCounter.current += 1;
    const msg: Message = {
      id: `local_${localIdCounter.current}`,
      conversationId: conversation.id,
      senderId: currentUserId,
      senderName: "You",
      senderRole: currentUserRole,
      kind: "text",
      body,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, msg]);
    setDraft("");
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.map((m) => {
          const mine = m.senderId === currentUserId;
          return (
            <div key={m.id} className={cn("flex items-end gap-2", mine && "flex-row-reverse")}>
              {!mine && <Avatar className="size-7 shrink-0"><AvatarFallback className="text-[10px]">{initials(otherPartyName)}</AvatarFallback></Avatar>}
              <div className={cn("max-w-[75%] rounded-2xl px-3.5 py-2 text-sm", mine ? "bg-primary text-primary-foreground" : "bg-secondary")}>
                {m.kind === "voice_note" ? (
                  <span className="flex items-center gap-2"><Mic className="size-3.5" /> Voice note · {m.attachmentDurationSeconds}s</span>
                ) : m.kind === "image" || m.kind === "video" ? (
                  <span className="flex items-center gap-2"><Paperclip className="size-3.5" /> {m.kind === "image" ? "Photo" : "Video"} attachment</span>
                ) : (
                  m.body
                )}
                <div className={cn("mt-1 flex items-center gap-1 text-[10px] opacity-70", mine && "justify-end")}>
                  {new Date(m.createdAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}
                  {mine && (m.readAt ? <CheckCheck className="size-3" /> : <Check className="size-3" />)}
                </div>
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      {savedReplies && savedReplies.length > 0 && (
        <div className="flex gap-1.5 overflow-x-auto border-t border-border px-3 py-2 scrollbar-none">
          {savedReplies.map((r) => (
            <button key={r.id} onClick={() => send(r.body)} className="shrink-0 rounded-full border border-border px-3 py-1 text-xs font-medium hover:border-lime">
              {r.title}
            </button>
          ))}
        </div>
      )}

      <div className="flex items-center gap-2 border-t border-border p-3">
        <Button variant="ghost" size="icon-sm" type="button"><Paperclip className="size-4" /></Button>
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") send(draft); }}
          placeholder="Write a message…"
          className="flex-1"
        />
        <Button variant="ghost" size="icon-sm" type="button"><Mic className="size-4" /></Button>
        <Button size="icon" onClick={() => send(draft)}><Send className="size-4" /></Button>
      </div>
    </div>
  );
}
