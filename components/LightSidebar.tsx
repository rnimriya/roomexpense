"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Receipt, Plus, Users, BarChart3, Settings } from "lucide-react";

/**
 * Desktop sidebar for the FinFlow light theme (owner-passed mockup 2026-12-04).
 * Rendered always but CSS-hidden except html[data-theme="light"] + lg screens,
 * so the dark theme layout is completely untouched.
 */
export function LightSidebar() {
  const pathname = usePathname();

  const items = [
    { href: "/dashboard", label: "Home", icon: Home },
    { href: "/activity", label: "Activity", icon: Receipt },
    { href: "/expense/new", label: "Add Expense", icon: Plus },
    { href: "/roommates", label: "Roommates", icon: Users },
    { href: "/reports", label: "Monthly Report", icon: BarChart3 },
    { href: "/profile", label: "Settings", icon: Settings },
  ];

  return (
    <aside className="light-sidebar">
      <div className="ls-brand">
        <div className="ls-logo-pill">
          {/* logo-on-forest: keep the original white-"ify" logo on the forest pill */}
          <img src="/logo.webp" alt="Rentify" className="logo-on-forest" />
        </div>
      </div>
      <nav className="ls-nav">
        {items.map((item) => {
          const active =
            pathname === item.href ||
            (item.href !== "/dashboard" && pathname.startsWith(item.href + "/"));
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`ls-nav-item${active ? " ls-active" : ""}`}
            >
              <Icon className="ls-nav-icon" />
              {item.label}
              <span className="ls-dot" />
            </Link>
          );
        })}
      </nav>
      <div className="ls-foot">
        <div className="ls-upgrade">
          <h4>Rentify Household</h4>
          <p>One flat price for the whole home — $4.99/month, everyone included.</p>
          <Link href="/profile" className="ls-upgrade-btn">
            Upgrade
          </Link>
        </div>
      </div>
    </aside>
  );
}
