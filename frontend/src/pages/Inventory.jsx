import React, { useEffect, useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { Plus, Search, Filter, ImageOff, ArrowUp, ArrowDown } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import StatusBadge from "@/components/StatusBadge";
import ConfirmDialog from "@/components/ConfirmDialog";
import { listMinifigures, fileUrl, deleteMinifigure } from "@/lib/api";
import { fmt } from "@/components/StatCard";
import { t } from "@/lib/i18n";
import { toast } from "sonner";

export default function Inventory() {
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [theme, setTheme] = useState("all");
  const [deleteTarget, setDeleteTarget] = useState(null);

  const fetchAll = () => {
    const params = {};
    if (status !== "all") params.status = status;
    if (theme !== "all") params.theme = theme;
    if (search.trim()) params.search = search.trim();
    listMinifigures(params).then(setItems).catch(() => {});
  };

  useEffect(() => {
    const tid = setTimeout(fetchAll, 200);
    return () => clearTimeout(tid);
    // eslint-disable-next-line
  }, [search, status, theme]);

  const themes = useMemo(() => Array.from(new Set(items.map((i) => i.theme).filter(Boolean))).sort(), [items]);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMinifigure(deleteTarget.id);
      toast.success(`${deleteTarget.name} ${t.common.deleted.toLowerCase()}`);
      setDeleteTarget(null);
      fetchAll();
    } catch {
      toast.error(t.common.deleteFailed);
    }
  };

  return (
    <div data-testid="inventory-page">
      <PageHeader
        overline={t.inventory.overline}
        title={t.inventory.title}
        subtitle={t.inventory.subtitle}
        right={
          <Link
            to="/inventory/new"
            data-testid="inventory-add-button"
            className="bg-zinc-950 text-white px-5 py-2.5 text-xs font-bold uppercase tracking-wider hover:bg-zinc-800 transition-colors flex items-center gap-2"
          >
            <Plus className="w-3.5 h-3.5" /> {t.inventory.addBtn}
          </Link>
        }
      />

      <div className="px-4 sm:px-6 md:px-10 py-6 sm:py-8 space-y-6">
        {/* Filters */}
        <div className="border border-zinc-200 bg-white p-4 flex flex-wrap items-center gap-3" data-testid="inventory-filters">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" strokeWidth={1.75} />
            <input
              data-testid="inventory-search-input"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.common.search}
              className="w-full pl-10 pr-3 py-2 border border-zinc-200 bg-zinc-50 text-sm focus:outline-none focus:border-zinc-950 focus:ring-0"
            />
          </div>
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-zinc-400" strokeWidth={1.75} />
            <Pill testid="filter-all" active={status === "all"} onClick={() => setStatus("all")}>{t.common.all}</Pill>
            <Pill testid="filter-in-stock" active={status === "in_stock"} onClick={() => setStatus("in_stock")}>{t.common.inStock}</Pill>
            <Pill testid="filter-sold" active={status === "sold"} onClick={() => setStatus("sold")}>{t.common.sold}</Pill>
          </div>
          {themes.length > 0 && (
            <select
              value={theme}
              onChange={(e) => setTheme(e.target.value)}
              data-testid="filter-theme"
              className="border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm focus:outline-none focus:border-zinc-950"
            >
              <option value="all">{t.common.all} {t.detail.theme}</option>
              {themes.map((th) => <option key={th} value={th}>{th}</option>)}
            </select>
          )}
          <div className="font-mono-data text-[10px] text-zinc-500 uppercase tracking-wider ml-auto">
            {items.length} {items.length === 1 ? t.common.item : t.common.items}
          </div>
        </div>

        {/* Grid */}
        {items.length === 0 ? (
          <div className="border border-dashed border-zinc-300 p-16 text-center bg-white">
            <ImageOff className="w-10 h-10 text-zinc-300 mx-auto mb-3" strokeWidth={1.25} />
            <div className="font-display text-xl uppercase">{t.inventory.noMatches}</div>
            <p className="text-sm text-zinc-500 mt-2">{t.inventory.adjustFilters}</p>
            <Link to="/inventory/new" className="inline-block mt-5 bg-zinc-950 text-white px-5 py-2.5 text-xs font-bold uppercase tracking-wider hover:bg-zinc-800">
              {t.inventory.addBtn}
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3" data-testid="inventory-grid">
            {items.map((m) => <FigureCard key={m.id} m={m} onDelete={() => setDeleteTarget(m)} />)}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Figur löschen?"
        description={deleteTarget ? `"${deleteTarget.name}" (${deleteTarget.sku}) wird unwiderruflich entfernt.` : ""}
        confirmLabel="Endgültig löschen"
        onConfirm={confirmDelete}
        testid="inventory-delete-dialog"
      />
    </div>
  );
}

function Pill({ active, onClick, children, testid }) {
  return (
    <button
      onClick={onClick}
      data-testid={testid}
      className={`px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider border transition-colors ${
        active ? "bg-zinc-950 text-white border-zinc-950" : "bg-white text-zinc-700 border-zinc-200 hover:border-zinc-950"
      }`}
    >
      {children}
    </button>
  );
}

function FigureCard({ m, onDelete }) {
  const img = m.images && m.images.length > 0 ? fileUrl(m.images[0]) : null;
  const profit = m.profit;
  return (
    <div className="border border-zinc-200 bg-white hover:border-zinc-950 transition-all duration-150 group flex flex-col" data-testid={`figure-card-${m.id}`}>
      <Link to={`/inventory/${m.id}`} className="block">
        <div className="aspect-square bg-zinc-100 border-b border-zinc-200 relative overflow-hidden">
          {img ? (
            <img src={img} alt={m.name} className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300" />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-zinc-50 to-zinc-100">
              <ImageOff className="w-10 h-10 text-zinc-300" strokeWidth={1.25} />
            </div>
          )}
          <div className="absolute top-2 left-2"><StatusBadge status={m.status} /></div>
          {m.condition && (
            <div className="absolute bottom-2 right-2 bg-white border border-zinc-200 px-2 py-0.5 font-mono-data text-[9px] uppercase tracking-wider text-zinc-700">
              {m.condition}
            </div>
          )}
        </div>
      </Link>
      <div className="p-4 flex flex-col gap-2 flex-1">
        <div className="min-w-0">
          <div className="font-mono-data text-[10px] text-zinc-500 uppercase tracking-wider truncate">{m.sku}</div>
          <Link to={`/inventory/${m.id}`} className="font-bold text-sm text-zinc-950 hover:text-[#E3000B] block truncate">
            {m.name}
          </Link>
        </div>
        {m.theme && (
          <span className="inline-flex items-center self-start px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider border border-[#0055BF] text-[#0055BF] bg-blue-50">
            {m.theme}
          </span>
        )}
        <div className="grid grid-cols-2 gap-2 mt-auto pt-3 border-t border-zinc-100">
          <div>
            <div className="font-mono-data text-[9px] uppercase tracking-wider text-zinc-400">{t.inventory.cost}</div>
            <div className="font-mono-data text-sm font-bold text-zinc-950">{fmt(m.total_cost)}</div>
          </div>
          <div className="text-right">
            <div className="font-mono-data text-[9px] uppercase tracking-wider text-zinc-400">
              {m.status === "sold" ? t.common.profit : t.inventory.saleQ}
            </div>
            {profit !== null && profit !== undefined ? (
              <div className={`font-mono-data text-sm font-bold inline-flex items-center gap-0.5 ${profit >= 0 ? "text-[#00963E]" : "text-[#E3000B]"}`}>
                {profit >= 0 ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />}
                {fmt(Math.abs(profit))}
              </div>
            ) : (
              <div className="font-mono-data text-sm text-zinc-400">—</div>
            )}
          </div>
        </div>
        <div className="flex gap-1 pt-2">
          <Link to={`/inventory/${m.id}/edit`} data-testid={`edit-${m.id}`} className="flex-1 border border-zinc-200 text-zinc-900 text-[10px] font-bold uppercase tracking-wider py-1.5 text-center hover:border-zinc-950 transition-colors">
            {t.common.edit}
          </Link>
          <button onClick={() => onDelete(m.id)} data-testid={`delete-${m.id}`} className="border border-zinc-200 text-[#E3000B] text-[10px] font-bold uppercase tracking-wider py-1.5 px-3 hover:border-[#E3000B] hover:bg-red-50 transition-colors">
            {t.common.delete}
          </button>
        </div>
      </div>
    </div>
  );
}
