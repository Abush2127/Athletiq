import { TrainerShell } from "@/components/shared/trainer-shell";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return <TrainerShell>{children}</TrainerShell>;
}
