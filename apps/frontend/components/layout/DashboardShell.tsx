"use client";

import { useState } from "react";
import Sidebar from "./Sidebar";
import TopBar from "./TopBar";
import type { SafeUser } from "@/lib/api";

interface DashboardShellProps {
  role: "brand" | "influencer";
  children: React.ReactNode;
  user?: SafeUser;
}

export default function DashboardShell({ role, children, user }: DashboardShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen flex bg-surface">
      <Sidebar
        role={role}
        mobileOpen={mobileOpen}
        onMobileClose={() => setMobileOpen(false)}
        user={user}
      />
      <div className="flex-1 flex flex-col min-w-0 lg:ml-0">
        <TopBar onMenuOpen={() => setMobileOpen(true)} />
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
