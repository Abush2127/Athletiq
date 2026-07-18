import Link from "next/link";
import type { Client } from "@/lib/types/domain";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { initials } from "@/lib/utils";
import { engagementCategoryLabel } from "@/lib/data/engagement";

const CATEGORY_VARIANT: Record<Client["engagementCategory"], "success" | "warning" | "destructive" | "info" | "lime"> = {
  on_track: "success",
  improving: "info",
  ready_for_progression: "lime",
  needs_attention: "warning",
  at_risk: "destructive",
};

const STATUS_VARIANT: Record<Client["status"], "success" | "warning" | "destructive" | "secondary" | "outline" | "info"> = {
  active: "success",
  trial: "info",
  paused: "secondary",
  at_risk: "destructive",
  churned: "outline",
};

export function ClientEngagementTable({ clients }: { clients: Client[] }) {
  const sorted = [...clients].sort((a, b) => a.engagementScore - b.engagementScore);
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle>Client engagement</CardTitle>
        <Link href="/dashboard/clients" className="text-xs font-medium text-lime-foreground hover:underline dark:text-lime">View all clients →</Link>
      </CardHeader>
      <CardContent className="pt-2">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Client</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Engagement</TableHead>
              <TableHead>Category</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sorted.map((c) => (
              <TableRow key={c.id}>
                <TableCell>
                  <Link href={`/dashboard/clients/${c.id}`} className="flex items-center gap-2.5">
                    <Avatar className="size-8"><AvatarFallback className="text-xs">{initials(c.name)}</AvatarFallback></Avatar>
                    <span className="font-medium">{c.name}</span>
                  </Link>
                </TableCell>
                <TableCell><Badge variant={STATUS_VARIANT[c.status]} className="capitalize">{c.status.replace("_", " ")}</Badge></TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <Progress value={c.engagementScore} className="h-1.5 w-20" indicatorClassName={c.engagementScore < 45 ? "bg-destructive" : c.engagementScore < 70 ? "bg-warning" : "bg-lime"} />
                    <span className="tabular text-xs text-muted-foreground">{c.engagementScore}</span>
                  </div>
                </TableCell>
                <TableCell><Badge variant={CATEGORY_VARIANT[c.engagementCategory]}>{engagementCategoryLabel(c.engagementCategory)}</Badge></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
