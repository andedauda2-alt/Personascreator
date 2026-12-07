"use client";

import { useState } from "react";
import { User, Lock, Bell, Moon, Sun, Monitor } from "lucide-react";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useTheme } from "@/components/providers/ThemeProvider";
import { apiFetch, type SafeUser } from "@/lib/api";

type Tab = "profile" | "security" | "notifications" | "appearance";

const TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
  { id: "profile", label: "Profile", icon: <User size={16} aria-hidden="true" /> },
  { id: "security", label: "Security", icon: <Lock size={16} aria-hidden="true" /> },
  { id: "notifications", label: "Notifications", icon: <Bell size={16} aria-hidden="true" /> },
  { id: "appearance", label: "Appearance", icon: <Moon size={16} aria-hidden="true" /> },
];

export default function SettingsTabs({ user }: { user: SafeUser }) {
  const [tab, setTab] = useState<Tab>("profile");
  const { theme, setTheme } = useTheme();

  // Profile
  const [name, setName] = useState(user.name);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState("");

  // Password
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMsg, setPwMsg] = useState("");

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileMsg("");
    setProfileSaving(true);
    try {
      await apiFetch("/users/me", { method: "PATCH", body: { name: name.trim() } });
      setProfileMsg("Profile updated.");
    } catch (err) {
      setProfileMsg(err instanceof Error ? err.message : "Update failed");
    } finally {
      setProfileSaving(false);
    }
  }

  async function savePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwMsg("");
    if (newPw !== confirmPw) { setPwMsg("Passwords do not match"); return; }
    if (newPw.length < 8) { setPwMsg("New password must be at least 8 characters"); return; }
    setPwSaving(true);
    try {
      await apiFetch("/users/me/password", { method: "POST", body: { currentPassword: currentPw, newPassword: newPw } });
      setPwMsg("Password updated.");
      setCurrentPw(""); setNewPw(""); setConfirmPw("");
    } catch (err) {
      setPwMsg(err instanceof Error ? err.message : "Password update failed");
    } finally {
      setPwSaving(false);
    }
  }

  return (
    <div className="flex flex-col sm:flex-row gap-6">
      <nav className="sm:w-48 shrink-0" aria-label="Settings sections">
        <ul className="flex sm:flex-col gap-1">
          {TABS.map((t) => (
            <li key={t.id}>
              <button
                onClick={() => setTab(t.id)}
                className={[
                  "flex items-center gap-2.5 w-full px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer",
                  tab === t.id
                    ? "bg-accent-light dark:bg-accent/15 text-accent"
                    : "text-text-secondary hover:text-text hover:bg-surface-sunken",
                ].join(" ")}
                aria-current={tab === t.id ? "page" : undefined}
              >
                {t.icon}
                <span className="hidden sm:inline">{t.label}</span>
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <div className="flex-1 min-w-0">
        {tab === "profile" && (
          <Card>
            <h2 className="text-base font-semibold text-text mb-5">Profile</h2>
            <form onSubmit={saveProfile} className="flex flex-col gap-4 max-w-md">
              <Input label="Full name" type="text" value={name} onChange={(e) => setName(e.target.value)} hint="This name appears in campaign reports." required />
              <Input label="Email address" type="email" value={user.email} readOnly hint="Email cannot be changed." />
              <Input label="Role" type="text" value={user.role === "BRAND" ? "Brand / Agency" : "Influencer"} readOnly />
              <div className="pt-1">
                <Button type="submit" isLoading={profileSaving}>Save changes</Button>
                {profileMsg && <p className={`text-xs mt-2 ${profileMsg.includes("updated") ? "text-status-success" : "text-status-danger"}`}>{profileMsg}</p>}
              </div>
            </form>
          </Card>
        )}

        {tab === "security" && (
          <Card>
            <h2 className="text-base font-semibold text-text mb-5">Security</h2>
            <form onSubmit={savePassword} className="flex flex-col gap-4 max-w-md">
              <Input label="Current password" type="password" placeholder="••••••••" value={currentPw} onChange={(e) => setCurrentPw(e.target.value)} required />
              <Input label="New password" type="password" placeholder="At least 8 characters" value={newPw} onChange={(e) => setNewPw(e.target.value)} required hint="Minimum 8 characters." />
              <Input label="Confirm new password" type="password" placeholder="••••••••" value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} required />
              <div className="pt-1">
                <Button type="submit" isLoading={pwSaving}>Update password</Button>
                {pwMsg && <p className={`text-xs mt-2 ${pwMsg.includes("updated") ? "text-status-success" : "text-status-danger"}`}>{pwMsg}</p>}
              </div>
            </form>
          </Card>
        )}

        {tab === "notifications" && (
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
                  <input type="checkbox" defaultChecked className="mt-1 w-4 h-4 accent-accent cursor-pointer" aria-label={n.label} />
                </div>
              ))}
              <p className="text-xs text-text-tertiary pt-1">Email notifications require SMTP configuration.</p>
            </div>
          </Card>
        )}

        {tab === "appearance" && (
          <Card>
            <h2 className="text-base font-semibold text-text mb-5">Appearance</h2>
            <div className="max-w-md">
              <p className="text-sm font-medium text-text mb-3">Theme</p>
              <div className="grid grid-cols-3 gap-3">
                {(["light", "dark", "system"] as const).map((t) => {
                  const icons = { light: <Sun size={18} />, dark: <Moon size={18} />, system: <Monitor size={18} /> };
                  const labels = { light: "Light", dark: "Dark", system: "System" };
                  return (
                    <button key={t} onClick={() => setTheme(t)}
                      className={["flex flex-col items-center gap-2 p-4 rounded-lg border-2 text-sm font-medium transition-all cursor-pointer",
                        theme === t ? "border-accent bg-accent-light dark:bg-accent/15 text-accent" : "border-border text-text-secondary hover:border-accent/40 hover:bg-surface-sunken",
                      ].join(" ")} aria-pressed={theme === t}>
                      <span aria-hidden="true">{icons[t]}</span>{labels[t]}
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-text-tertiary mt-3">Your theme preference is saved locally.</p>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
