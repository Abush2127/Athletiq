"use client";

import { useSession } from "@/lib/session";
import * as repo from "@/lib/data/repo";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export default function ClientProfilePage() {
  const { clientId, user } = useSession();
  const client = repo.getClient(clientId!)!;

  return (
    <div className="space-y-4 px-4 pt-5">
      <h1 className="font-display text-xl font-bold">Profile & goals</h1>
      <Card>
        <CardContent className="space-y-4 p-4">
          <div className="space-y-1.5"><Label>Name</Label><Input defaultValue={user.fullName} /></div>
          <div className="space-y-1.5"><Label>Email</Label><Input defaultValue={user.email} /></div>
          <div className="space-y-1.5">
            <Label>Goals</Label>
            <div className="flex flex-wrap gap-1.5">{client.goals.map((g) => <Badge key={g} variant="secondary">{g}</Badge>)}</div>
          </div>
          <div className="space-y-1.5"><Label>Equipment access</Label><p className="text-sm text-muted-foreground">{client.equipmentAccess.join(", ")}</p></div>
          <Button className="w-full" onClick={() => toast.success("Profile updated")}>Save changes</Button>
        </CardContent>
      </Card>
    </div>
  );
}
