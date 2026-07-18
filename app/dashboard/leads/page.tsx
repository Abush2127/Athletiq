"use client";

import dynamic from "next/dynamic";
import { useSession } from "@/lib/session";
import * as repo from "@/lib/data/repo";

const LeadsBoard = dynamic(() => import("@/components/leads/leads-board").then((m) => m.LeadsBoard), {
  ssr: false,
  loading: () => <div className="py-24 text-center text-sm text-muted-foreground">Loading pipeline…</div>,
});

export default function LeadsPage() {
  const { trainerId } = useSession();
  const tid = trainerId ?? "trainer_jordan";
  const leads = repo.getLeads(tid);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">Leads</h1>
        <p className="mt-1 text-sm text-muted-foreground">Track prospective clients from first contact to signed package.</p>
      </div>
      <LeadsBoard trainerId={tid} initialLeads={leads} />
    </div>
  );
}
