"use client";

import { useSession } from "@/lib/session";
import * as repo from "@/lib/data/repo";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatCurrency, formatDate } from "@/lib/utils";
import { CreditCard } from "lucide-react";

export default function ClientBillingPage() {
  const { clientId } = useSession();
  const subscription = repo.getSubscriptionForClient(clientId!);
  const payments = repo.getPaymentsForClient(clientId!);

  return (
    <div className="space-y-4 px-4 pt-5">
      <h1 className="font-display text-xl font-bold">Billing</h1>
      {subscription && (
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <span className="flex size-10 items-center justify-center rounded-xl bg-secondary"><CreditCard className="size-5" /></span>
            <div className="flex-1">
              <p className="text-sm font-semibold">{subscription.packageName}</p>
              <p className="text-xs text-muted-foreground">Renews {formatDate(subscription.currentPeriodEnd, { month: "long", day: "numeric" })}</p>
            </div>
            <Badge variant={subscription.status === "active" ? "success" : subscription.status === "past_due" ? "destructive" : "secondary"} className="capitalize">{subscription.status.replace("_", " ")}</Badge>
          </CardContent>
        </Card>
      )}
      <div className="space-y-2">
        {payments.map((p) => (
          <Card key={p.id}>
            <CardContent className="flex items-center justify-between p-3.5">
              <div>
                <p className="text-sm font-medium">{formatDate(p.createdAt, { month: "short", day: "numeric", year: "numeric" })}</p>
                <p className="text-xs text-muted-foreground capitalize">{p.status}</p>
              </div>
              <p className="tabular text-sm font-semibold">{formatCurrency(p.amountCents)}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
