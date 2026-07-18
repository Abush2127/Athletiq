import type { Automation, Lead, Package, Payment, Subscription } from "@/lib/types/domain";
import { dateDaysFromNow, isoDaysAgo, isoDaysFromNow } from "@/lib/data/rng";

export const PACKAGES: Package[] = [
  { id: "pkg_online_monthly", trainerId: "trainer_jordan", name: "Online Coaching — Monthly", kind: "subscription", priceCents: 24900, currency: "usd", billingInterval: "month", trialDays: 7, setupFeeCents: 0, active: true },
  { id: "pkg_hybrid_monthly", trainerId: "trainer_jordan", name: "Hybrid Coaching — Monthly", kind: "subscription", priceCents: 34900, currency: "usd", billingInterval: "month", trialDays: 0, setupFeeCents: 9900, active: true },
  { id: "pkg_session_pack_10", trainerId: "trainer_jordan", name: "10-Session Pack", kind: "session_pack", priceCents: 89900, currency: "usd", sessionCount: 10, trialDays: 0, setupFeeCents: 0, active: true },
  { id: "pkg_program_digital", trainerId: "trainer_jordan", name: "Self-Guided Program (Digital)", kind: "digital_product", priceCents: 4900, currency: "usd", trialDays: 0, setupFeeCents: 0, active: true },
  { id: "pkg_maya_inperson", trainerId: "trainer_maya", name: "In-Person Coaching — Monthly", kind: "subscription", priceCents: 39900, currency: "usd", billingInterval: "month", trialDays: 0, setupFeeCents: 0, active: true },
  { id: "pkg_maya_online", trainerId: "trainer_maya", name: "Online Coaching — Monthly", kind: "subscription", priceCents: 22900, currency: "usd", billingInterval: "month", trialDays: 7, setupFeeCents: 0, active: true },
  { id: "pkg_devon_monthly", trainerId: "trainer_devon", name: "Habit Coaching — Monthly", kind: "subscription", priceCents: 19900, currency: "usd", billingInterval: "month", trialDays: 14, setupFeeCents: 0, active: true },
];

export const DISCOUNT_CODES = [
  { id: "disc_1", trainerId: "trainer_jordan", code: "WELCOME10", percentOff: 10, redeemedCount: 14, expiresAt: dateDaysFromNow(60) },
  { id: "disc_2", trainerId: "trainer_jordan", code: "REFER25", amountOffCents: 2500, redeemedCount: 6, expiresAt: undefined },
];

interface SubSeed {
  id: string;
  clientId: string;
  packageId: string;
  packageName: string;
  status: Subscription["status"];
  periodStartDaysAgo: number;
  cancelAtPeriodEnd?: boolean;
}

const SUB_SEEDS: SubSeed[] = [
  { id: "sub_sarah", clientId: "client_sarah", packageId: "pkg_online_monthly", packageName: "Online Coaching — Monthly", status: "active", periodStartDaysAgo: 8 },
  { id: "sub_marcus", clientId: "client_marcus", packageId: "pkg_hybrid_monthly", packageName: "Hybrid Coaching — Monthly", status: "active", periodStartDaysAgo: 12 },
  { id: "sub_priya", clientId: "client_priya", packageId: "pkg_online_monthly", packageName: "Online Coaching — Monthly", status: "active", periodStartDaysAgo: 3 },
  { id: "sub_tom", clientId: "client_tom", packageId: "pkg_online_monthly", packageName: "Online Coaching — Monthly", status: "trialing", periodStartDaysAgo: 2 },
  { id: "sub_elena", clientId: "client_elena", packageId: "pkg_hybrid_monthly", packageName: "Hybrid Coaching — Monthly", status: "active", periodStartDaysAgo: 20 },
  { id: "sub_james", clientId: "client_james", packageId: "pkg_maya_inperson", packageName: "In-Person Coaching — Monthly", status: "paused", periodStartDaysAgo: 25 },
  { id: "sub_nina", clientId: "client_nina", packageId: "pkg_maya_inperson", packageName: "In-Person Coaching — Monthly", status: "active", periodStartDaysAgo: 5 },
  { id: "sub_david", clientId: "client_david", packageId: "pkg_maya_online", packageName: "Online Coaching — Monthly", status: "past_due", periodStartDaysAgo: 18 },
  { id: "sub_rachel", clientId: "client_rachel", packageId: "pkg_maya_inperson", packageName: "In-Person Coaching — Monthly", status: "active", periodStartDaysAgo: 15 },
  { id: "sub_chris", clientId: "client_chris", packageId: "pkg_devon_monthly", packageName: "Habit Coaching — Monthly", status: "active", periodStartDaysAgo: 10 },
  { id: "sub_amara", clientId: "client_amara", packageId: "pkg_devon_monthly", packageName: "Habit Coaching — Monthly", status: "active", periodStartDaysAgo: 9 },
  { id: "sub_liam", clientId: "client_liam", packageId: "pkg_devon_monthly", packageName: "Habit Coaching — Monthly", status: "trialing", periodStartDaysAgo: 2 },
];

export const SUBSCRIPTIONS: Subscription[] = SUB_SEEDS.map((s) => ({
  id: s.id,
  clientId: s.clientId,
  packageId: s.packageId,
  packageName: s.packageName,
  status: s.status,
  currentPeriodStart: isoDaysAgo(s.periodStartDaysAgo),
  currentPeriodEnd: isoDaysFromNow(30 - s.periodStartDaysAgo),
  cancelAtPeriodEnd: s.cancelAtPeriodEnd ?? false,
}));

function pkgPrice(packageId: string): number {
  return PACKAGES.find((p) => p.id === packageId)?.priceCents ?? 0;
}

export const PAYMENTS: Payment[] = [
  { id: "pay_1", clientId: "client_sarah", clientName: "Sarah Whitfield", amountCents: pkgPrice("pkg_online_monthly"), currency: "usd", status: "succeeded", invoiceUrl: "#", paidAt: isoDaysAgo(8), createdAt: isoDaysAgo(8) },
  { id: "pay_2", clientId: "client_marcus", clientName: "Marcus Johnson", amountCents: pkgPrice("pkg_hybrid_monthly"), currency: "usd", status: "succeeded", invoiceUrl: "#", paidAt: isoDaysAgo(12), createdAt: isoDaysAgo(12) },
  { id: "pay_3", clientId: "client_elena", clientName: "Elena Vasquez", amountCents: pkgPrice("pkg_hybrid_monthly"), currency: "usd", status: "succeeded", invoiceUrl: "#", paidAt: isoDaysAgo(20), createdAt: isoDaysAgo(20) },
  { id: "pay_4", clientId: "client_nina", clientName: "Nina Kowalski", amountCents: pkgPrice("pkg_maya_inperson"), currency: "usd", status: "succeeded", invoiceUrl: "#", paidAt: isoDaysAgo(5), createdAt: isoDaysAgo(5) },
  { id: "pay_5", clientId: "client_rachel", clientName: "Rachel Adams", amountCents: pkgPrice("pkg_maya_inperson"), currency: "usd", status: "succeeded", invoiceUrl: "#", paidAt: isoDaysAgo(15), createdAt: isoDaysAgo(15) },
  { id: "pay_6", clientId: "client_chris", clientName: "Chris Bennett", amountCents: pkgPrice("pkg_devon_monthly"), currency: "usd", status: "succeeded", invoiceUrl: "#", paidAt: isoDaysAgo(10), createdAt: isoDaysAgo(10) },
  { id: "pay_7", clientId: "client_amara", clientName: "Amara Okafor", amountCents: pkgPrice("pkg_devon_monthly"), currency: "usd", status: "succeeded", invoiceUrl: "#", paidAt: isoDaysAgo(9), createdAt: isoDaysAgo(9) },
  { id: "pay_8", clientId: "client_david", clientName: "David Kim", amountCents: pkgPrice("pkg_maya_online"), currency: "usd", status: "failed", failureReason: "Card declined — insufficient funds", createdAt: isoDaysAgo(3) },
  { id: "pay_9", clientId: "client_priya", clientName: "Priya Patel", amountCents: pkgPrice("pkg_online_monthly"), currency: "usd", status: "succeeded", invoiceUrl: "#", paidAt: isoDaysAgo(3), createdAt: isoDaysAgo(3) },
  { id: "pay_10", clientId: "client_james", clientName: "James O'Connor", amountCents: pkgPrice("pkg_maya_inperson"), currency: "usd", status: "refunded", invoiceUrl: "#", paidAt: isoDaysAgo(25), createdAt: isoDaysAgo(25) },
  // Upcoming (pending) charges for MRR / "upcoming payments" widget
  { id: "pay_upcoming_1", clientId: "client_sarah", clientName: "Sarah Whitfield", amountCents: pkgPrice("pkg_online_monthly"), currency: "usd", status: "pending", createdAt: isoDaysFromNow(22) },
  { id: "pay_upcoming_2", clientId: "client_marcus", clientName: "Marcus Johnson", amountCents: pkgPrice("pkg_hybrid_monthly"), currency: "usd", status: "pending", createdAt: isoDaysFromNow(18) },
  { id: "pay_upcoming_3", clientId: "client_elena", clientName: "Elena Vasquez", amountCents: pkgPrice("pkg_hybrid_monthly"), currency: "usd", status: "pending", createdAt: isoDaysFromNow(10) },
];

export const LEADS: Lead[] = [
  { id: "lead_1", trainerId: "trainer_jordan", fullName: "Bailey Munroe", email: "bailey.munroe@gmail.com", phone: "512-555-0142", source: "instagram", stage: "consultation_booked", goals: "Wants to lose weight before a wedding in June.", notes: "Very engaged on IG, responded within minutes to DM.", followUpTask: "Confirm consultation time", followUpDate: dateDaysFromNow(1), consultationDate: isoDaysFromNow(1, 13, 0), expectedValueCents: 89900, createdAt: isoDaysAgo(4) },
  { id: "lead_2", trainerId: "trainer_jordan", fullName: "Carlos Mendez", email: "carlos.mendez@gmail.com", source: "referral", stage: "proposal_sent", goals: "Referred by Marcus — wants to start powerlifting.", notes: "Sent hybrid coaching proposal, following up Thursday.", followUpTask: "Follow up on proposal", followUpDate: dateDaysFromNow(2), expectedValueCents: 34900, createdAt: isoDaysAgo(9) },
  { id: "lead_3", trainerId: "trainer_jordan", fullName: "Hannah Lee", source: "website", stage: "new_lead", goals: "Filled out contact form, goals unclear yet.", followUpTask: "Initial outreach call", followUpDate: dateDaysFromNow(0), expectedValueCents: 24900, createdAt: isoDaysAgo(1) },
  { id: "lead_4", trainerId: "trainer_jordan", fullName: "Marcus Feldman", source: "google", stage: "contacted", goals: "General fitness, flexible schedule.", notes: "Left a voicemail, waiting to hear back.", followUpTask: "Second outreach attempt", followUpDate: dateDaysFromNow(3), expectedValueCents: 24900, createdAt: isoDaysAgo(6) },
  { id: "lead_5", trainerId: "trainer_jordan", fullName: "Renee Dubois", source: "event", stage: "won", goals: "Met at a 5k expo booth, signed up for hybrid coaching.", expectedValueCents: 34900, createdAt: isoDaysAgo(30) },
  { id: "lead_6", trainerId: "trainer_jordan", fullName: "Kevin Ashford", source: "instagram", stage: "lost", goals: "Wanted in-person only, we don't cover his area.", notes: "Referred him to a local in-person trainer.", expectedValueCents: 24900, createdAt: isoDaysAgo(40) },
  { id: "lead_7", trainerId: "trainer_maya", fullName: "Olivia Park", source: "referral", stage: "consultation_booked", goals: "New powerlifter, referred by Nina.", followUpTask: "Prep consultation notes", followUpDate: dateDaysFromNow(2), consultationDate: isoDaysFromNow(4, 10, 0), expectedValueCents: 39900, createdAt: isoDaysAgo(3) },
  { id: "lead_8", trainerId: "trainer_devon", fullName: "Marcus Webb", source: "walk_in", stage: "new_lead", goals: "Stopped by the studio asking about pricing.", followUpTask: "Send pricing info", followUpDate: dateDaysFromNow(1), expectedValueCents: 19900, createdAt: isoDaysAgo(1) },
];

export const AUTOMATIONS: Automation[] = [
  {
    id: "auto_1", trainerId: "trainer_jordan", name: "Re-engage after 2 missed workouts", active: true,
    trigger: "workout_missed",
    conditions: [{ field: "consecutive_missed", operator: ">=", value: "2" }],
    actions: [{ type: "notify_trainer", params: { channel: "priority_feed" } }, { type: "send_message", params: { template: "sr_1" } }],
    lastRunAt: isoDaysAgo(2), runCount: 17,
  },
  {
    id: "auto_2", trainerId: "trainer_jordan", name: "Overdue check-in nudge", active: true,
    trigger: "check_in_overdue",
    conditions: [{ field: "days_overdue", operator: ">=", value: "1" }],
    actions: [{ type: "send_push", params: { message: "Your weekly check-in is ready whenever you are!" } }],
    lastRunAt: isoDaysAgo(1), runCount: 34,
  },
  {
    id: "auto_3", trainerId: "trainer_jordan", name: "Failed payment recovery", active: true,
    trigger: "payment_failed",
    conditions: [],
    actions: [{ type: "send_email", params: { template: "payment_failed" } }, { type: "notify_trainer", params: { channel: "priority_feed" } }, { type: "add_tag", params: { tag: "payment-issue" } }],
    lastRunAt: isoDaysAgo(3), runCount: 5,
  },
  {
    id: "auto_4", trainerId: "trainer_jordan", name: "Welcome new client", active: true,
    trigger: "client_added",
    conditions: [],
    actions: [{ type: "send_message", params: { template: "welcome" } }, { type: "assign_form", params: { formId: "form_weekly_standard" } }],
    lastRunAt: isoDaysAgo(2), runCount: 12,
  },
  {
    id: "auto_5", trainerId: "trainer_jordan", name: "Flag inactive clients", active: true,
    trigger: "client_inactive",
    conditions: [{ field: "days_inactive", operator: ">=", value: "7" }],
    actions: [{ type: "change_client_status", params: { status: "at_risk" } }, { type: "notify_trainer", params: { channel: "priority_feed" } }],
    lastRunAt: isoDaysAgo(0), runCount: 8,
  },
  {
    id: "auto_6", trainerId: "trainer_jordan", name: "Celebrate personal records", active: false,
    trigger: "goal_achieved",
    conditions: [],
    actions: [{ type: "send_push", params: { message: "🎉 New PR! Keep up the great work." } }],
    lastRunAt: isoDaysAgo(14), runCount: 22,
  },
];
