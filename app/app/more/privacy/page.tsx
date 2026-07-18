"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

const ROWS = [
  { label: "Marketing emails", desc: "Occasional product updates and tips.", defaultOn: false },
  { label: "Wearable data sharing", desc: "Let your coach see steps, heart rate, and sleep from connected devices.", defaultOn: true },
  { label: "Progress photo visibility", desc: "Your coach can view your private progress photos.", defaultOn: true },
];

export default function ClientPrivacyPage() {
  return (
    <div className="space-y-4 px-4 pt-5">
      <h1 className="font-display text-xl font-bold">Privacy & data</h1>
      <Card>
        <CardContent className="divide-y divide-border p-0">
          {ROWS.map((r) => (
            <div key={r.label} className="flex items-center justify-between gap-3 p-4">
              <div>
                <p className="text-sm font-medium">{r.label}</p>
                <p className="text-xs text-muted-foreground">{r.desc}</p>
              </div>
              <Switch defaultChecked={r.defaultOn} />
            </div>
          ))}
        </CardContent>
      </Card>
      <Card>
        <CardContent className="space-y-3 p-4">
          <Button variant="outline" className="w-full" onClick={() => toast.success("Export requested", { description: "We'll email a download link within 24 hours." })}>Request a data export</Button>
          <Button variant="outline" className="w-full text-destructive hover:text-destructive" onClick={() => toast("Account deletion requested", { description: "Your coach has been notified. This takes effect in 30 days." })}>Delete my account</Button>
        </CardContent>
      </Card>
    </div>
  );
}
