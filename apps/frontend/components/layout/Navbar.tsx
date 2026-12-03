"use client";

import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import ThemeToggle from "@/components/ui/ThemeToggle";

/**
 * Public marketing navbar — used only on the landing page and other
 * unauthenticated routes. Authenticated pages use DashboardShell + Sidebar.
 */
export default function Navbar() {
  return (
    <header className="sticky top-0 z-40 bg-[hsl(var(--sidebar-bg))] border-b border-[hsl(var(--sidebar-border))]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="w-8 h-8 rounded-lg bg-accent flex items-center justify-center">
              <ShieldCheck size={16} className="text-white" aria-hidden="true" />
            </div>
            <span className="font-semibold text-sm text-white">PersonasCreator</span>
          </Link>

          {/* Auth actions */}
          <div className="flex items-center gap-3">
            <ThemeToggle className="hidden sm:flex" />
            <Link
              href="/login"
              className="text-sm font-medium transition-colors"
              style={{ color: "hsl(var(--sidebar-text))" }}
            >
              Log in
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center px-4 py-1.5 rounded-lg bg-accent text-white text-sm font-medium hover:bg-accent-hover transition-colors shadow-sm"
            >
              Get started
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}
