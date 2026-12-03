"use client";

import { useState } from "react";
import { User, Lock, Bell, Shield, Moon, Sun, Monitor } from "lucide-react";
import DashboardShell from "@/components/layout/DashboardShell";
import PageHeader from "@/components/ui/PageHeader";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useTheme } from "@/components/providers/ThemeProvider";

type SettingsTab = "profile" | "security" | "notifications" | "appearance";

const TABS: { id: SettingsTab; label: string; icon: React.ReactNode }[] = [
  { id: "profile", label: "Profile", icon: <User size={16} aria-hidden="true" /> },
  { id: "security", label: "Security", icon: <Lock size={16} aria-hidden="true" /> },
  { id: "notifications", label: "Notifications", icon: <Bell size={16} aria-hidden="true" /> },
  { id: "appearance", label: "Appearance", icon: <Shield size={16} aria-hidden="true" /> },
];

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<SettingsTab>("profile");
  const { theme, setTheme } = useTheme();

  return (
    <DashboardShell role="brand">
      <PageHeader
        title="Settings"
        subtitle="Manage your account preferences"
      />

      <div className="flex flex-col sm:flex-row gap-6">
        {/* Tab nav */}
        <nav className="sm:w-48 shrink-0" aria-label="Settings sections">
          <ul className="flex sm:flex-col gap-1">
            {TABS.map((tab) => (
              <li key={tab.id}>
                <button
                  onClick={() => setActiveTab(tab.id)}
                  className={[
                    "flex items-center gap-2.5 w-full px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer",
                    activeTab === tab.id
                      ? "bg-accent-light dark:bg-accent/15 text-accent"
                      : "text-text-secondary hover:text-text hover:bg-surface-sunken",
                  ].join(" ")}
                  aria-current={activeTab === tab.id ? "page" : undefined}
                >
                  {tab.icon}
                  <span className="hidden sm:inline">{tab.label}</span>
                </button>
              </li>
            ))}
          </ul>
        </nav>

        {/* Tab content */}
        <div className="flex-1 min-w-0">
          {activeTab === "profile" && (
            <Card>
              <h2 className="text-base font-semibold text-text mb-5">Profile</h2>
              <div className="flex flex-col gap-4 max-w-md">
                <Input
                  label="Full name"
                  type="text"
                  defaultValue="Demo Brand User"
                  hint="This name appears in campaign reports."
                />
                <Input
                  label="Email address"
                  type="email"
                  defaultValue="demo@personascreator.ng"
                  hint="Used for login and notifications."
                />
                <Input
                  label="Organisation"
                  type="text"
                  placeholder="Your company or agency name"
                />
                <div className="pt-2">
                  <Button isLoading={false}>
                    Save changes
                  </Button>
                  <p className="text-xs text-text-tertiary mt-2">
                    Profile updates will be live once backend authentication is connected.
                  </p>
                </div>
              </div>
            </Card>
          )}

          {activeTab === "security" && (
            <Card>
              <h2 className="text-base font-semibold text-text mb-5">Security</h2>
              <div className="flex flex-col gap-4 max-w-md">
                <Input label="Current password" type="password" placeholder="••••••••" />
                <Input label="New password" type="password" placeholder="At least 8 characters" hint="Minimum 8 characters." />
                <Input label="Confirm new password" type="password" placeholder="••••••••" />
                <div className="pt-2">
                  <Button>Update password</Button>
                  <p className="text-xs text-text-tertiary mt-2">
                    Password changes require backend API integration.
                  </p>
                </div>
              </div>
            </Card>
          )}

          {activeTab === "notifications" && (
            <Card>
              <h2 className="text-base font-semibold text-text mb-5">Notifications</h2>
              <div className="flex flex-col gap-4 max-w-md">
                {[
                  { label: "Campaign status updates", hint: "When a campaign moves to Active, Under Review or Finalized." },
                  { label: "New submissions", hint: "When an influencer submits evidence for one of your campaigns." },
                  { label: "Blockchain confirmation", hint: "When your report hash is confirmed on Ethereum Sepolia." },
                  { label: "Invitation accepted", hint: "When an influencer accepts your campaign invitation." },
                ].map((n) => (
                  <div key={n.label} className="flex items-start justify-between gap-4 py-2 border-b border-border last:border-0">
                    <div>
                      <p className="text-sm font-medium text-text">{n.label}</p>
                      <p className="text-xs text-text-tertiary mt-0.5">{n.hint}</p>
                    </div>
                    <input
                      type="checkbox"
                      defaultChecked
                      className="mt-1 w-4 h-4 accent-accent cursor-pointer"
                      aria-label={n.label}
                    />
                  </div>
                ))}
                <p className="text-xs text-text-tertiary pt-1">
                  Email delivery requires backend notification module to be connected.
                </p>
              </div>
            </Card>
          )}

          {activeTab === "appearance" && (
            <Card>
              <h2 className="text-base font-semibold text-text mb-5">Appearance</h2>
              <div className="max-w-md">
                <p className="text-sm font-medium text-text mb-3">Theme</p>
                <div className="grid grid-cols-3 gap-3">
                  {(["light", "dark", "system"] as const).map((t) => {
                    const icons = { light: <Sun size={18} />, dark: <Moon size={18} />, system: <Monitor size={18} /> };
                    const labels = { light: "Light", dark: "Dark", system: "System" };
                    return (
                      <button
                        key={t}
                        onClick={() => setTheme(t)}
                        className={[
                          "flex flex-col items-center gap-2 p-4 rounded-lg border-2 text-sm font-medium transition-all cursor-pointer",
                          theme === t
                            ? "border-accent bg-accent-light dark:bg-accent/15 text-accent"
                            : "border-border text-text-secondary hover:border-accent/40 hover:bg-surface-sunken",
                        ].join(" ")}
                        aria-pressed={theme === t}
                      >
                        <span aria-hidden="true">{icons[t]}</span>
                        {labels[t]}
                      </button>
                    );
                  })}
                </div>
                <p className="text-xs text-text-tertiary mt-3">
                  Your theme preference is saved locally and applied immediately.
                </p>
              </div>
            </Card>
          )}
        </div>
      </div>
    </DashboardShell>
  );
}
