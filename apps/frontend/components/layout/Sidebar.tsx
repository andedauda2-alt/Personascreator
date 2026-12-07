"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Megaphone,
  Users,
  BarChart2,
  Settings,
  ShieldCheck,
  X,
  LogOut,
} from "lucide-react";
import ThemeToggle from "@/components/ui/ThemeToggle";
import { apiFetch } from "@/lib/api";
import type { SafeUser } from "@/lib/api";

interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
}

const brandNav: NavItem[] = [
  { href: "/dashboard", label: "Overview", icon: <LayoutDashboard size={18} aria-hidden="true" /> },
  { href: "/campaigns", label: "Campaigns", icon: <Megaphone size={18} aria-hidden="true" /> },
  { href: "/creators", label: "Creators", icon: <Users size={18} aria-hidden="true" /> },
  { href: "/analytics", label: "Analytics", icon: <BarChart2 size={18} aria-hidden="true" /> },
  { href: "/settings", label: "Settings", icon: <Settings size={18} aria-hidden="true" /> },
];

const influencerNav: NavItem[] = [
  { href: "/influencer", label: "Overview", icon: <LayoutDashboard size={18} aria-hidden="true" /> },
  { href: "/settings", label: "Settings", icon: <Settings size={18} aria-hidden="true" /> },
];

interface SidebarProps {
  role: "brand" | "influencer";
  mobileOpen?: boolean;
  onMobileClose?: () => void;
  user?: SafeUser;
}

export default function Sidebar({ role, mobileOpen = false, onMobileClose, user }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const nav = role === "brand" ? brandNav : influencerNav;

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(href + "/");

  async function handleLogout() {
    try {
      await apiFetch("/auth/logout", { method: "POST" });
    } catch {}
    router.push("/login");
    router.refresh();
  }

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/50 lg:hidden"
          onClick={onMobileClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={[
          "fixed inset-y-0 left-0 z-30 flex flex-col w-60 transition-transform duration-200",
          "lg:translate-x-0 lg:static lg:z-auto",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
        ].join(" ")}
        style={{ backgroundColor: "hsl(var(--sidebar-bg))" }}
        aria-label="Primary navigation"
      >
        {/* Logo */}
        <div
          className="flex items-center justify-between h-16 px-4 shrink-0"
          style={{ borderBottom: "1px solid hsl(var(--sidebar-border))" }}
        >
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="w-8 h-8 rounded-lg bg-accent flex items-center justify-center shrink-0">
              <ShieldCheck size={16} className="text-white" aria-hidden="true" />
            </div>
            <span className="font-semibold text-sm text-white">PersonasCreator</span>
          </Link>
          <button
            onClick={onMobileClose}
            className="lg:hidden text-[hsl(var(--sidebar-text))] hover:text-white transition-colors cursor-pointer"
            aria-label="Close navigation"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {/* Nav items */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
          {nav.map((item) => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onMobileClose}
                className={[
                  "sidebar-item-base",
                  active ? "sidebar-item-active" : "",
                ].join(" ")}
                aria-current={active ? "page" : undefined}
              >
                {item.icon}
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Footer */}
        <div
          className="shrink-0 px-3 py-4 space-y-1"
          style={{ borderTop: "1px solid hsl(var(--sidebar-border))" }}
        >
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-medium" style={{ color: "hsl(var(--sidebar-text))" }}>
              Theme
            </span>
            <ThemeToggle />
          </div>

          {/* User info + logout */}
          <div className="px-1 mt-2 flex flex-col gap-1.5">
            {user && (
              <div className="truncate">
                <p className="text-xs font-medium text-white truncate">{user.name}</p>
                <p className="text-2xs truncate" style={{ color: "hsl(var(--sidebar-text))", fontSize: "0.65rem" }}>
                  {user.email}
                </p>
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-white/10 text-white">
                {role === "brand" ? "Brand" : "Influencer"}
              </span>
              <button
                onClick={handleLogout}
                className="flex items-center gap-1 text-xs cursor-pointer transition-colors"
                style={{ color: "hsl(var(--sidebar-text))" }}
                onMouseOver={(e) => (e.currentTarget.style.color = "white")}
                onMouseOut={(e) => (e.currentTarget.style.color = "hsl(var(--sidebar-text))")}
                type="button"
                aria-label="Log out"
              >
                <LogOut size={12} aria-hidden="true" />
                Log out
              </button>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
