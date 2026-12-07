import DashboardShell from "@/components/layout/DashboardShell";
import PageHeader from "@/components/ui/PageHeader";
import { requireAuth } from "@/lib/auth";
import SettingsTabs from "./SettingsTabs";

export default async function SettingsPage() {
  const { user } = await requireAuth();
  const role = user.role === "BRAND" ? "brand" : "influencer";

  return (
    <DashboardShell role={role} user={user}>
      <PageHeader title="Settings" subtitle="Manage your account preferences" />
      <SettingsTabs user={user} />
    </DashboardShell>
  );
}
