import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard, Users, Dumbbell, BookOpen, ClipboardCheck, MessageSquare,
  CalendarDays, CreditCard, Workflow, Sparkles, Target, BarChart3, Building2,
  Settings, Activity,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  roles?: Array<"trainer" | "assistant_coach" | "gym_admin">;
}

export const TRAINER_NAV: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Clients", href: "/dashboard/clients", icon: Users },
  { label: "Programs", href: "/dashboard/programs", icon: Dumbbell },
  { label: "Exercise Library", href: "/dashboard/exercises", icon: BookOpen },
  { label: "Check-Ins", href: "/dashboard/checkins", icon: ClipboardCheck },
  { label: "Habits", href: "/dashboard/habits", icon: Activity },
  { label: "Messages", href: "/dashboard/messages", icon: MessageSquare },
  { label: "Schedule", href: "/dashboard/schedule", icon: CalendarDays },
  { label: "Payments", href: "/dashboard/payments", icon: CreditCard, roles: ["trainer", "gym_admin"] },
  { label: "Automations", href: "/dashboard/automations", icon: Workflow },
  { label: "AI Assistant", href: "/dashboard/ai-assistant", icon: Sparkles },
  { label: "Leads (CRM)", href: "/dashboard/leads", icon: Target },
  { label: "Analytics", href: "/dashboard/analytics", icon: BarChart3, roles: ["trainer", "gym_admin"] },
  { label: "Team", href: "/dashboard/team", icon: Building2, roles: ["gym_admin"] },
  { label: "Settings", href: "/dashboard/settings", icon: Settings },
];

export const CLIENT_NAV = [
  { label: "Today", href: "/app", icon: LayoutDashboard },
  { label: "Programs", href: "/app/programs", icon: Dumbbell },
  { label: "Progress", href: "/app/progress", icon: BarChart3 },
  { label: "Messages", href: "/app/messages", icon: MessageSquare },
  { label: "More", href: "/app/more", icon: Settings },
];
