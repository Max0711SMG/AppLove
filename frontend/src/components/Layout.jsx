import React, { useState, useEffect } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import {
  LayoutDashboard, Boxes, BarChart3, Tag, PlusCircle, Blocks, Menu, X,
  Image as ImageIcon, FolderKanban, Receipt, FileDown, FileText,
} from "lucide-react";
import { t } from "@/lib/i18n";

const nav = [
  { to: "/", label: t.nav.dashboard, icon: LayoutDashboard, end: true, testid: "nav-dashboard" },
  { to: "/inventory", label: t.nav.inventory, icon: Boxes, testid: "nav-inventory" },
  { to: "/collections", label: t.nav.collections, icon: FolderKanban, testid: "nav-collections" },
  { to: "/gallery", label: t.nav.gallery, icon: ImageIcon, testid: "nav-gallery" },
  { to: "/sales", label: t.nav.sales, icon: Tag, testid: "nav-sales" },
  { to: "/expenses", label: t.nav.expenses, icon: Receipt, testid: "nav-expenses" },
  { to: "/analytics", label: t.nav.analytics, icon: BarChart3, testid: "nav-analytics" },
  { to: "/reports", label: t.nav.reports, icon: FileDown, testid: "nav-reports" },
  { to: "/drafts", label: t.nav.drafts, icon: FileText, testid: "nav-drafts" },
];

function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <div className="w-9 h-9 bg-zinc-950 flex items-center justify-center relative shrink-0">
        <Blocks className="w-4 h-4 text-[#FFD500]" strokeWidth={2} />
        <span className="absolute -bottom-1 -right-1 w-2 h-2 bg-[#E3000B]"></span>
      </div>
      <div className="min-w-0">
        <div className="font-display text-base leading-none uppercase tracking-tight">{t.brand}</div>
        <div className="font-mono-data text-[9px] text-zinc-500 mt-1 tracking-[0.2em] truncate">{t.brandSub}</div>
      </div>
    </div>
  );
}

function NavLinks({ onNavigate }) {
  return (
    <>
      <div className="px-5 mb-2 font-mono-data text-[9px] uppercase tracking-[0.25em] text-zinc-400">{t.nav.operate}</div>
      {nav.map((n) => {
        const Icon = n.icon;
        return (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.end}
            data-testid={n.testid}
            onClick={onNavigate}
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
    </>
  );
}

export default function Layout() {
  const location = useLocation();
  const [open, setOpen] = useState(false);

  useEffect(() => { setOpen(false); }, [location.pathname]);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-zinc-950 lg:flex">
      {/* Mobile top bar */}
      <header className="lg:hidden sticky top-0 z-30 bg-white border-b border-zinc-200 flex items-center justify-between px-4 h-14 relative">
        <div className="absolute top-0 left-0 right-0 h-1 bg-[#E3000B]"></div>
        <Brand />
        <button
          onClick={() => setOpen(true)}
          data-testid="mobile-menu-btn"
          aria-label="Menü öffnen"
          className="w-10 h-10 flex items-center justify-center border border-zinc-200 hover:border-zinc-950 transition-colors"
        >
          <Menu className="w-5 h-5" strokeWidth={1.75} />
        </button>
      </header>

      {open && (
        <div className="lg:hidden fixed inset-0 z-50" data-testid="mobile-drawer">
          <div className="absolute inset-0 bg-black/50 animate-in fade-in duration-200" onClick={() => setOpen(false)} />
          <aside className="absolute left-0 top-0 bottom-0 w-72 max-w-[85vw] bg-white border-r border-zinc-200 flex flex-col animate-in slide-in-from-left duration-200">
            <div className="px-5 py-5 border-b border-zinc-200 flex items-center justify-between relative">
              <div className="absolute top-0 left-0 right-0 h-1 bg-[#E3000B]"></div>
              <Brand />
              <button
                onClick={() => setOpen(false)}
                data-testid="mobile-menu-close"
                className="w-9 h-9 flex items-center justify-center border border-zinc-200 hover:border-zinc-950 transition-colors"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>
            <nav className="flex-1 py-4 overflow-y-auto">
              <NavLinks onNavigate={() => setOpen(false)} />
            </nav>
            <div className="p-4 border-t border-zinc-200">
              <NavLink to="/inventory/new" data-testid="drawer-add-figure-btn" className="flex items-center justify-center gap-2 bg-zinc-950 text-white py-3 px-3 hover:bg-zinc-800 transition-colors font-bold text-[11px] uppercase tracking-wider">
                <PlusCircle className="w-3.5 h-3.5" strokeWidth={2} />
                {t.nav.newFig}
              </NavLink>
            </div>
          </aside>
        </div>
      )}

      {/* Desktop sidebar */}
      <aside className="hidden lg:flex w-60 shrink-0 border-r border-zinc-200 bg-white flex-col sticky top-0 h-screen">
        <div className="px-5 py-5 border-b border-zinc-200 relative">
          <div className="absolute top-0 left-0 right-0 h-1 bg-[#E3000B]"></div>
          <Brand />
        </div>
        <nav className="flex-1 py-4 overflow-y-auto">
          <NavLinks />
        </nav>
        <div className="p-4 border-t border-zinc-200">
          <NavLink to="/inventory/new" data-testid="sidebar-add-figure-btn" className="flex items-center justify-center gap-2 bg-zinc-950 text-white py-2.5 px-3 hover:bg-zinc-800 transition-colors font-bold text-[11px] uppercase tracking-wider">
            <PlusCircle className="w-3.5 h-3.5" strokeWidth={2} />
            {t.nav.newFig}
          </NavLink>
          <div className="font-mono-data text-[9px] text-zinc-400 text-center mt-3 tracking-[0.2em]">
            STK · {new Date().getFullYear()}
          </div>
        </div>
      </aside>

      <main key={location.pathname} className="flex-1 min-w-0 pb-20 lg:pb-12">
        <Outlet />
      </main>
    </div>
  );
}
