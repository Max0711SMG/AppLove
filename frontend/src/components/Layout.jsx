import React from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { LayoutDashboard, Boxes, BarChart3, Tag, PlusCircle, Blocks } from "lucide-react";
import { t } from "@/lib/i18n";

const nav = [
  { to: "/", label: t.nav.dashboard, icon: LayoutDashboard, end: true, testid: "nav-dashboard" },
  { to: "/inventory", label: t.nav.inventory, icon: Boxes, testid: "nav-inventory" },
  { to: "/sales", label: t.nav.sales, icon: Tag, testid: "nav-sales" },
  { to: "/analytics", label: t.nav.analytics, icon: BarChart3, testid: "nav-analytics" },
];

export default function Layout() {
  const location = useLocation();
  return (
    <div className="min-h-screen bg-[#FAFAFA] text-zinc-950 flex">
      <aside className="w-60 shrink-0 border-r border-zinc-200 bg-white flex flex-col sticky top-0 h-screen">
        {/* Brand */}
        <div className="px-5 py-6 border-b border-zinc-200 relative">
          <div className="absolute top-0 left-0 right-0 h-1 bg-[#E3000B]"></div>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 bg-zinc-950 flex items-center justify-center relative">
              <Blocks className="w-4 h-4 text-[#FFD500]" strokeWidth={2} />
              <span className="absolute -bottom-1 -right-1 w-2 h-2 bg-[#E3000B]"></span>
            </div>
            <div>
              <div className="font-display text-base leading-none uppercase tracking-tight">{t.brand}</div>
              <div className="font-mono-data text-[9px] text-zinc-500 mt-1 tracking-[0.2em]">{t.brandSub}</div>
            </div>
          </div>
        </div>

        <nav className="flex-1 py-5">
          <div className="px-5 mb-3 font-mono-data text-[9px] uppercase tracking-[0.25em] text-zinc-400">{t.nav.operate}</div>
          {nav.map((n) => {
            const Icon = n.icon;
            return (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.end}
                data-testid={n.testid}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-5 py-2.5 text-sm border-l-2 transition-all duration-150 ${
                    isActive
                      ? "border-[#E3000B] bg-zinc-50 text-zinc-950 font-bold"
                      : "border-transparent text-zinc-600 hover:text-zinc-950 hover:bg-zinc-50 hover:border-zinc-300"
                  }`
                }
              >
                <Icon className="w-4 h-4" strokeWidth={1.75} />
                <span className="uppercase tracking-wider text-xs">{n.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-zinc-200">
          <NavLink
            to="/inventory/new"
            data-testid="sidebar-add-figure-btn"
            className="flex items-center justify-center gap-2 bg-zinc-950 text-white py-2.5 px-3 hover:bg-zinc-800 transition-colors font-bold text-[11px] uppercase tracking-wider"
          >
            <PlusCircle className="w-3.5 h-3.5" strokeWidth={2} />
            {t.nav.newFig}
          </NavLink>
          <div className="font-mono-data text-[9px] text-zinc-400 text-center mt-3 tracking-[0.2em]">
            STK · {new Date().getFullYear()}
          </div>
        </div>
      </aside>

      <main key={location.pathname} className="flex-1 min-w-0">
        <Outlet />
      </main>
    </div>
  );
}
