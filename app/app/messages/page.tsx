"use client";

import { useSession } from "@/lib/session";
import * as repo from "@/lib/data/repo";
import { MessageThread } from "@/components/shared/message-thread";

export default function ClientMessagesPage() {
  const { clientId, user } = useSession();
  const client = repo.getClient(clientId!)!;
  const trainer = repo.getTrainer(client.trainerId);
  const conversation = repo.getConversationForClient(clientId!);

  if (!client.trainerId) {
    return <div className="p-6 text-center text-sm text-muted-foreground">You&apos;re training solo — no coach to message here.</div>;
  }
  if (!conversation || !trainer) {
    return <div className="p-6 text-center text-sm text-muted-foreground">No conversation yet.</div>;
  }

  return (
    <div className="flex h-[calc(100dvh-3.5rem-5.5rem)] flex-col">
      <div className="border-b border-border px-4 py-3">
        <p className="text-sm font-semibold">{trainer.user.fullName}</p>
        <p className="text-xs text-muted-foreground">Your coach · usually replies within {trainer.profile.responseTimeMinutesAvg} min</p>
      </div>
      <div className="flex-1 overflow-hidden">
        <MessageThread conversation={conversation} currentUserId={user.id} currentUserRole="client" otherPartyName={trainer.user.fullName} />
      </div>
    </div>
  );
}
