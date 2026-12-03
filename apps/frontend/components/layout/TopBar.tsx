"use client";

import Link from "next/link";
import { Menu, ShieldCheck } from "lucide-react";

interface TopBarProps {
  onMenuOpen: () => void;
}

export default function TopBar({ onMenuOpen }: TopBarProps) {
  return (
    <header className="lg:hidden sticky top-0 z-10 flex items-center justify-between h-14 px-4 bg-surface-raised border-b border-border">
      <button
        onClick={onMenuOpen}
        aria-label="Open navigation menu"
        className="flex items-center justify-center w-9 h-9 rounded-lg text-text-secondary hover:text-text hover:bg-surface-sunken transition-colors cursor-pointer"
      >
        <Menu size={20} aria-hidden="true" />
      </button>

      <Link href="/" className="flex items-center gap-2 group">
        <div className="w-7 h-7 rounded-lg bg-accent flex items-center justify-center">
          <ShieldCheck size={14} className="text-white" aria-hidden="true" />
        </div>
        <span className="font-semibold text-sm text-text">PersonasCreator</span>
      </Link>

      {/* Spacer to keep logo centred */}
      <div className="w-9" />
    </header>
  );
}
