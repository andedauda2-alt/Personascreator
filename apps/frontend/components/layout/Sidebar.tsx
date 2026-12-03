"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Megaphone,
  Users,
  BarChart2,
  Settings,
  ShieldCheck,
  X,
} from "lucide-react";
import ThemeToggle from "@/components/ui/ThemeToggle";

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
}

export default function Sidebar({ role, mobileOpen = false, onMobileClose }: SidebarProps) {
  const pathname = usePathname();
  const nav = role === "brand" ? brandNav : influencerNav;

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(href + "/");

  return (
    <>
      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/50 lg:hidden"
          onClick={onMobileClose}
          aria-hidden="true"
        />
      )}

      {/* Sidebar panel */}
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

          {/* Mobile close button */}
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
          {/* Theme toggle */}
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-medium" style={{ color: "hsl(var(--sidebar-text))" }}>
              Theme
            </span>
            <ThemeToggle />
          </div>

          {/* Role badge + logout */}
          <div className="flex items-center justify-between px-1 mt-2">
            <span
              className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-white/10 text-white"
            >
              {role === "brand" ? "Brand" : "Influencer"}
            </span>
            {/* Logout placeholder — wired to API in backend integration */}
            <button
              className="text-xs cursor-pointer transition-colors"
              style={{ color: "hsl(var(--sidebar-text))" }}
              onMouseOver={(e) => (e.currentTarget.style.color = "white")}
              onMouseOut={(e) => (e.currentTarget.style.color = "hsl(var(--sidebar-text))")}
              type="button"
            >
              Log out
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
