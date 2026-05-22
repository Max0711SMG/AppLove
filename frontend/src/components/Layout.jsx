import React from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { LayoutDashboard, Boxes, BarChart3, Tag, PlusCircle, Blocks } from "lucide-react";

const nav = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true, testid: "nav-dashboard" },
  { to: "/inventory", label: "Inventory", icon: Boxes, testid: "nav-inventory" },
  { to: "/sales", label: "Sales", icon: Tag, testid: "nav-sales" },
  { to: "/analytics", label: "Analytics", icon: BarChart3, testid: "nav-analytics" },
];

export default function Layout() {
  const location = useLocation();
  return (
    <div className="min-h-screen bg-[#FAFAFA] text-zinc-950 flex">
      {/* Sidebar */}
      <aside className="w-60 shrink-0 border-r border-zinc-200 bg-white flex flex-col sticky top-0 h-screen">
        <div className="px-5 py-6 border-b border-zinc-200">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-zinc-950 flex items-center justify-center">
              <Blocks className="w-4 h-4 text-[#FFD500]" strokeWidth={2} />
            </div>
            <div>
              <div className="font-display text-sm leading-none uppercase tracking-tight">Studsale</div>
              <div className="font-mono-data text-[10px] text-zinc-500 mt-1 tracking-widest">v1.0 / TRACKER</div>
            </div>
          </div>
        </div>

        <nav className="flex-1 py-4">
          <div className="px-5 mb-2 font-mono-data text-[10px] uppercase tracking-[0.2em] text-zinc-400">Operate</div>
          {nav.map((n) => {
            const Icon = n.icon;
            return (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.end}
                data-testid={n.testid}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-5 py-2.5 text-sm border-l-2 transition-colors ${
                    isActive
                      ? "border-[#E3000B] bg-zinc-50 text-zinc-950 font-bold"
                      : "border-transparent text-zinc-600 hover:text-zinc-950 hover:bg-zinc-50"
                  }`
                }
              >
                <Icon className="w-4 h-4" strokeWidth={1.75} />
                <span className="uppercase tracking-wide">{n.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-zinc-200">
          <NavLink
            to="/inventory/new"
            data-testid="sidebar-add-figure-btn"
            className="flex items-center justify-center gap-2 bg-zinc-950 text-white py-2.5 px-3 hover:bg-zinc-800 transition-colors font-bold text-xs uppercase tracking-wider"
          >
            <PlusCircle className="w-4 h-4" strokeWidth={2} />
            New Minifig
          </NavLink>
          <div className="font-mono-data text-[10px] text-zinc-400 text-center mt-3 tracking-wider">
            STK • {new Date().getFullYear()}
          </div>
        </div>
      </aside>

      {/* Main */}
      <main key={location.pathname} className="flex-1 min-w-0">
        <Outlet />
      </main>
    </div>
  );
}
