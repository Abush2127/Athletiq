"use client";

import * as React from "react";
import { ShieldCheck, Smartphone, Download, Trash2, KeyRound, Bell, Watch } from "lucide-react";
import { useSession } from "@/lib/session";
import * as repo from "@/lib/data/repo";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { toast } from "sonner";

export default function SettingsPage() {
  const { user, trainerId } = useSession();
  const trainer = trainerId ? repo.getTrainer(trainerId) : undefined;
  const [mfaEnabled, setMfaEnabled] = React.useState(user.mfaEnabled);
  const [mfaDialogOpen, setMfaDialogOpen] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">Manage your profile, business, and account security.</p>
      </div>

      <Tabs defaultValue="profile">
        <TabsList className="w-full justify-start overflow-x-auto sm:w-fit">
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="business">Business</TabsTrigger>
          <TabsTrigger value="security">Security</TabsTrigger>
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
          <TabsTrigger value="privacy">Data & privacy</TabsTrigger>
        </TabsList>

        <TabsContent value="profile">
          <Card>
            <CardHeader><CardTitle>Professional profile</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5"><Label>Full name</Label><Input defaultValue={user.fullName} /></div>
                <div className="space-y-1.5"><Label>Email</Label><Input defaultValue={user.email} /></div>
              </div>
              <div className="space-y-1.5"><Label>Headline</Label><Input defaultValue={trainer?.profile.headline} /></div>
              <div className="space-y-1.5"><Label>Bio</Label><Textarea rows={4} defaultValue={trainer?.profile.bio} /></div>
              <Button onClick={() => toast.success("Profile saved")}>Save changes</Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="business">
          <Card>
            <CardHeader><CardTitle>Business information</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5"><Label>Business name</Label><Input defaultValue={trainer?.profile.businessName} /></div>
              <div className="space-y-1.5">
                <Label>Specialties</Label>
                <div className="flex flex-wrap gap-1.5">{trainer?.profile.specialties.map((s) => <Badge key={s} variant="secondary">{s}</Badge>)}</div>
              </div>
              <div className="space-y-1.5">
                <Label>Subscription plan</Label>
                <p className="text-sm text-muted-foreground capitalize">{trainer?.profile.subscriptionPlan} plan</p>
              </div>
              <Button onClick={() => toast.success("Business info saved")}>Save changes</Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="security" className="space-y-4">
          <Card>
            <CardContent className="flex items-center justify-between p-5">
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl bg-secondary"><Smartphone className="size-5" /></span>
                <div>
                  <p className="text-sm font-semibold">Multi-factor authentication</p>
                  <p className="text-xs text-muted-foreground">{mfaEnabled ? "Enabled — required at every sign-in" : "Add an extra layer of security to your account"}</p>
                </div>
              </div>
              <Switch checked={mfaEnabled} onCheckedChange={(v) => (v ? setMfaDialogOpen(true) : setMfaEnabled(false))} />
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex items-center justify-between p-5">
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl bg-secondary"><KeyRound className="size-5" /></span>
                <div><p className="text-sm font-semibold">Password</p><p className="text-xs text-muted-foreground">Last changed 3 months ago</p></div>
              </div>
              <Button variant="outline" size="sm">Change password</Button>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex items-center justify-between p-5">
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl bg-secondary"><ShieldCheck className="size-5" /></span>
                <div><p className="text-sm font-semibold">Active sessions</p><p className="text-xs text-muted-foreground">2 devices signed in</p></div>
              </div>
              <Button variant="outline" size="sm" onClick={() => toast.success("Signed out of all other sessions")}>Sign out others</Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notifications">
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Bell className="size-4" /> Notification preferences</CardTitle></CardHeader>
            <CardContent className="divide-y divide-border p-0">
              {[
                { label: "New check-in submitted", desc: "Get notified when a client submits a check-in" },
                { label: "Missed workouts", desc: "Alert when a client misses two or more sessions" },
                { label: "Payment failures", desc: "Immediate alert on failed payments" },
                { label: "New messages", desc: "Push notification for unread client messages" },
              ].map((n) => (
                <div key={n.label} className="flex items-center justify-between p-4">
                  <div><p className="text-sm font-medium">{n.label}</p><p className="text-xs text-muted-foreground">{n.desc}</p></div>
                  <Switch defaultChecked />
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="privacy" className="space-y-4">
          <Card>
            <CardContent className="flex items-center justify-between p-5">
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl bg-secondary"><Watch className="size-5" /></span>
                <div><p className="text-sm font-semibold">Wearable data permissions</p><p className="text-xs text-muted-foreground">Control whether client wearable data (steps, HR, sleep) is visible to you</p></div>
              </div>
              <Switch defaultChecked />
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex items-center justify-between p-5">
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl bg-secondary"><Download className="size-5" /></span>
                <div><p className="text-sm font-semibold">Export your data</p><p className="text-xs text-muted-foreground">Download all your account and business data</p></div>
              </div>
              <Button variant="outline" size="sm" onClick={() => toast.success("Export requested", { description: "We'll email a download link within 24 hours." })}>Request export</Button>
            </CardContent>
          </Card>
          <Card className="border-destructive/30">
            <CardContent className="flex items-center justify-between p-5">
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl bg-destructive/10"><Trash2 className="size-5 text-destructive" /></span>
                <div><p className="text-sm font-semibold">Delete account</p><p className="text-xs text-muted-foreground">Permanently delete your account and all data</p></div>
              </div>
              <Button variant="destructive" size="sm" onClick={() => setDeleteOpen(true)}>Delete account</Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={mfaDialogOpen} onOpenChange={setMfaDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Set up multi-factor authentication</DialogTitle>
            <DialogDescription>Scan the QR code with your authenticator app, then enter the 6-digit code.</DialogDescription>
          </DialogHeader>
          <div className="flex justify-center py-4">
            <div className="flex size-40 items-center justify-center rounded-xl bg-secondary text-xs text-muted-foreground">QR code</div>
          </div>
          <Input placeholder="6-digit code" maxLength={6} />
          <DialogFooter>
            <Button className="w-full sm:w-auto" onClick={() => { setMfaEnabled(true); setMfaDialogOpen(false); toast.success("MFA enabled"); }}>Verify & enable</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete your account?</DialogTitle>
            <DialogDescription>This permanently removes your profile, clients&apos; access to you, and all associated data after a 30-day grace period. This cannot be undone.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteOpen(false)}>Cancel</Button>
            <Button variant="destructive" onClick={() => { setDeleteOpen(false); toast("Account deletion scheduled", { description: "Your account will be deleted in 30 days. You can cancel anytime before then." }); }}>Confirm deletion</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
