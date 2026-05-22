import React, { useEffect, useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { Plus, Search, ImageOff, ArrowUp, LayoutGrid, List as ListIcon } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import StatusBadge from "@/components/StatusBadge";
import ConfirmDialog from "@/components/ConfirmDialog";
import { listMinifigures, listCollections, fileUrl, deleteMinifigure, getSummary } from "@/lib/api";
import { fmt } from "@/components/StatCard";
import { t } from "@/lib/i18n";
import { toast } from "sonner";

export default function Inventory() {
  const [items, setItems] = useState([]);
  const [collections, setCollections] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [theme, setTheme] = useState("all");
  const [collectionId, setCollectionId] = useState("all");
  const [priceFilter, setPriceFilter] = useState("all");
  const [view, setView] = useState(() => localStorage.getItem("inv-view") || "list");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [summary, setSummary] = useState(null);

  useEffect(() => { localStorage.setItem("inv-view", view); }, [view]);

  const fetchAll = () => {
    const params = { is_draft: false };
    if (status !== "all") params.status = status;
    if (theme !== "all") params.theme = theme;
    if (collectionId !== "all" && collectionId !== "none") params.collection_id = collectionId;
    if (search.trim()) params.search = search.trim();
    if (priceFilter !== "all") {
      params.min_price = parseFloat(priceFilter);
    }
    listMinifigures(params).then((res) => {
      if (collectionId === "none") res = res.filter((m) => !m.collection_id);
      setItems(res);
    }).catch(() => {});
    // Bestandswert-KPIs immer mit-aktualisieren
    refreshSummary();
  };

  useEffect(() => { listCollections().then(setCollections).catch(() => {}); }, []);

  const refreshSummary = () => getSummary({ key: "all", start: null, end: null }).then(setSummary).catch(() => {});
  useEffect(() => { refreshSummary(); }, []);

  useEffect(() => {
    const tid = setTimeout(fetchAll, 200);
    return () => clearTimeout(tid);
    // eslint-disable-next-line
  }, [search, status, theme, collectionId, priceFilter]);

  const themes = useMemo(() => Array.from(new Set(items.map((i) => i.theme).filter(Boolean))).sort(), [items]);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMinifigure(deleteTarget.id);
      toast.success(`${deleteTarget.name} gelöscht`);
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
          <Link to="/inventory/new" data-testid="inventory-add-button"
            className="bg-zinc-950 text-white px-5 py-2.5 text-xs font-bold uppercase tracking-wider hover:bg-zinc-800 transition-colors flex items-center gap-2">
            <Plus className="w-3.5 h-3.5" /> {t.inventory.addBtn}
          </Link>
        }
      />

      <div className="px-4 sm:px-6 md:px-10 py-6 sm:py-8 space-y-4">
        {/* Stock-Value KPI strip */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3" data-testid="inventory-kpis">
          <KpiMini testid="inv-kpi-in-stock" label="Im Bestand" value={`${summary?.in_stock_count ?? 0}`} accent="#00963E" />
          <KpiMini testid="inv-kpi-stock-value" label="Bestandswert" value={fmt(summary?.stock_value ?? 0)} accent="#E3000B" />
          <KpiMini testid="inv-kpi-sold" label="Verkauft" value={`${summary?.sold_count ?? 0}`} accent="#0055BF" />
          <KpiMini testid="inv-kpi-gallery" label="Galerie" value={`${summary?.gallery_count ?? 0}`} accent="#09090B" />
        </div>

        {/* Filter Bar */}
        <div className="border border-zinc-200 bg-white" data-testid="inventory-filters">
          <div className="p-3 flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" strokeWidth={1.75} />
              <input data-testid="inventory-search-input" value={search} onChange={(e) => setSearch(e.target.value)}
                placeholder={t.common.search}
                className="w-full pl-10 pr-3 py-2 border border-zinc-200 bg-zinc-50 text-sm focus:outline-none focus:border-zinc-950" />
            </div>
            <div className="flex border border-zinc-200">
              <button onClick={() => setView("list")} data-testid="view-list"
                className={`px-3 py-2 border-r border-zinc-200 transition-colors ${view === "list" ? "bg-zinc-950 text-white" : "bg-white hover:bg-zinc-50"}`}>
                <ListIcon className="w-4 h-4" strokeWidth={1.75} />
              </button>
              <button onClick={() => setView("grid")} data-testid="view-grid"
                className={`px-3 py-2 transition-colors ${view === "grid" ? "bg-zinc-950 text-white" : "bg-white hover:bg-zinc-50"}`}>
                <LayoutGrid className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>
          </div>
          <div className="border-t border-zinc-100 p-3 flex flex-wrap items-center gap-2">
            <Pill testid="filter-all" active={status === "all"} onClick={() => setStatus("all")}>{t.common.all}</Pill>
            <Pill testid="filter-in-stock" active={status === "in_stock"} onClick={() => setStatus("in_stock")}>{t.common.inStock}</Pill>
            <Pill testid="filter-sold" active={status === "sold"} onClick={() => setStatus("sold")}>{t.common.sold}</Pill>
            <Pill testid="filter-gallery" active={status === "gallery"} onClick={() => setStatus("gallery")}>{t.common.gallery}</Pill>
            <div className="w-px h-6 bg-zinc-200 mx-1"></div>
            {themes.length > 0 && (
              <select value={theme} onChange={(e) => setTheme(e.target.value)} data-testid="filter-theme"
                className="border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs focus:outline-none focus:border-zinc-950">
                <option value="all">Alle Themen</option>
                {themes.map((th) => <option key={th} value={th}>{th}</option>)}
              </select>
            )}
            {collections.length > 0 && (
              <select value={collectionId} onChange={(e) => setCollectionId(e.target.value)} data-testid="filter-collection"
                className="border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs focus:outline-none focus:border-zinc-950">
                <option value="all">{t.inventory.allCollections}</option>
                <option value="none">{t.inventory.noCollection}</option>
                {collections.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            )}
            <select value={priceFilter} onChange={(e) => setPriceFilter(e.target.value)} data-testid="filter-price"
              className="border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs focus:outline-none focus:border-zinc-950">
              <option value="all">{t.inventory.priceAll}</option>
              <option value="10">{t.inventory.priceOver10}</option>
              <option value="20">{t.inventory.priceOver20}</option>
              <option value="50">{t.inventory.priceOver50}</option>
            </select>
            <div className="font-mono-data text-[10px] text-zinc-500 uppercase tracking-wider ml-auto">
              {items.length} {items.length === 1 ? t.common.item : t.common.items}
            </div>
          </div>
        </div>

        {items.length === 0 ? (
          <div className="border border-dashed border-zinc-300 p-16 text-center bg-white">
            <ImageOff className="w-10 h-10 text-zinc-300 mx-auto mb-3" strokeWidth={1.25} />
            <div className="font-display text-xl uppercase">{t.inventory.noMatches}</div>
            <p className="text-sm text-zinc-500 mt-2">{t.inventory.adjustFilters}</p>
            <Link to="/inventory/new" className="inline-block mt-5 bg-zinc-950 text-white px-5 py-2.5 text-xs font-bold uppercase tracking-wider hover:bg-zinc-800">
              {t.inventory.addBtn}
            </Link>
          </div>
        ) : view === "list" ? (
          <FigureList items={items} onDelete={setDeleteTarget} />
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3" data-testid="inventory-grid">
            {items.map((m) => <FigureCard key={m.id} m={m} onDelete={() => setDeleteTarget(m)} />)}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Figur löschen?"
        description={deleteTarget ? `"${deleteTarget.name}" (${deleteTarget.serial_number}) wird unwiderruflich entfernt.` : ""}
        confirmLabel="Endgültig löschen"
        onConfirm={confirmDelete}
        testid="inventory-delete-dialog"
      />
    </div>
  );
}

function Pill({ active, onClick, children, testid }) {
  return (
    <button onClick={onClick} data-testid={testid}
      className={`px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider border transition-colors ${
        active ? "bg-zinc-950 text-white border-zinc-950" : "bg-white text-zinc-700 border-zinc-200 hover:border-zinc-950"
      }`}>
      {children}
    </button>
  );
}

function KpiMini({ label, value, accent, testid }) {
  return (
    <div className="border border-zinc-200 bg-white p-3 sm:p-4 relative" data-testid={testid}>
      <span className="absolute top-0 left-0 w-1 h-full" style={{ background: accent }}></span>
      <div className="font-mono-data text-[9px] uppercase tracking-[0.22em] text-zinc-500 pl-1">{label}</div>
      <div className="font-mono-data text-lg sm:text-xl font-bold mt-1.5 pl-1">{value}</div>
    </div>
  );
}

function FigureList({ items, onDelete }) {
  return (
    <div className="border border-zinc-200 bg-white divide-y divide-zinc-100" data-testid="inventory-list">
      {items.map((m) => <FigureRow key={m.id} m={m} onDelete={onDelete} />)}
    </div>
  );
}

function FigureRow({ m, onDelete }) {
  const img = m.images?.[0] ? fileUrl(m.images[0]) : null;
  return (
    <div className="flex items-stretch hover:bg-zinc-50 transition-colors group" data-testid={`figure-row-${m.id}`}>
      <Link to={`/inventory/${m.id}`} className="flex items-stretch flex-1 min-w-0">
        <div className="w-16 h-16 sm:w-20 sm:h-20 shrink-0 bg-zinc-100 border-r border-zinc-100 overflow-hidden">
          {img ? (
            <img src={img} alt={m.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200" />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-zinc-50 to-zinc-100">
              <ImageOff className="w-5 h-5 text-zinc-300" strokeWidth={1.25} />
            </div>
          )}
        </div>
        <div className="flex-1 min-w-0 flex items-center px-4 py-2 gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 mb-0.5 flex-wrap">
              <div className="font-mono-data text-[10px] text-zinc-500 uppercase tracking-wider">{m.serial_number}</div>
              <StatusBadge status={m.status} />
              {m.theme && (
                <span className="hidden sm:inline-flex items-center px-1.5 py-0 text-[9px] font-bold uppercase tracking-wider border border-[#0055BF] text-[#0055BF] bg-blue-50">
                  {m.theme}
                </span>
              )}
            </div>
            <div className="font-bold text-sm text-zinc-950 group-hover:text-[#E3000B] truncate">{m.name}</div>
            <div className="font-mono-data text-[10px] text-zinc-500 mt-0.5 truncate">
              {m.condition || "—"} {m.purchase_date ? ` · ${m.purchase_date}` : ""}
            </div>
          </div>
          <div className="hidden sm:flex flex-col items-end shrink-0 w-24">
            <div className="font-mono-data text-[9px] uppercase tracking-wider text-zinc-400">
              {m.collection_id ? "Sammlung" : "Einkauf"}
            </div>
            <div className="font-mono-data text-sm font-bold text-zinc-950">
              {m.collection_id ? <span className="text-[11px] text-[#0055BF]">inkl.</span> : fmt(m.total_cost)}
            </div>
          </div>
          <div className="flex flex-col items-end shrink-0 w-24">
            <div className="font-mono-data text-[9px] uppercase tracking-wider text-zinc-400">
              {m.status === "sold" ? "Verkauf" : (m.status === "gallery" ? "Galerie" : "Bestandswert")}
            </div>
            {m.status === "sold" && m.sale_price != null ? (
              <div className="font-mono-data text-sm font-bold inline-flex items-center gap-0.5 text-[#00963E]">
                <ArrowUp className="w-3 h-3" />{fmt(m.sale_price)}
              </div>
            ) : m.status === "in_stock" ? (
              ((m.estimated_value > 0) || (m.sale_price > 0)) ? (
                <div className="font-mono-data text-sm font-bold text-zinc-700">≈ {fmt(m.estimated_value || m.sale_price)}</div>
              ) : (
                <div className="font-mono-data text-sm text-zinc-400">—</div>
              )
            ) : (
              <div className="font-mono-data text-sm text-zinc-400">—</div>
            )}
          </div>
        </div>
      </Link>
      <div className="flex items-center gap-1 pr-2 sm:pr-3">
        <Link to={`/inventory/${m.id}/edit`} data-testid={`edit-${m.id}`}
          className="text-[10px] font-bold uppercase tracking-wider text-zinc-700 hover:text-zinc-950 border border-zinc-200 hover:border-zinc-950 px-2 py-1.5 transition-colors">
          Bearb.
        </Link>
        <button onClick={() => onDelete(m)} data-testid={`delete-${m.id}`}
          className="text-[10px] font-bold uppercase tracking-wider text-[#E3000B] border border-zinc-200 hover:border-[#E3000B] hover:bg-red-50 px-2 py-1.5 transition-colors">
          ✕
        </button>
      </div>
    </div>
  );
}

function FigureCard({ m, onDelete }) {
  const img = m.images?.[0] ? fileUrl(m.images[0]) : null;
  return (
    <div className="border border-zinc-200 bg-white hover:border-zinc-950 transition-all group flex flex-col" data-testid={`figure-card-${m.id}`}>
      <Link to={`/inventory/${m.id}`} className="block">
        <div className="aspect-square bg-zinc-100 border-b border-zinc-200 relative overflow-hidden">
          {img ? <img src={img} alt={m.name} className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300" /> : (
            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-zinc-50 to-zinc-100">
              <ImageOff className="w-10 h-10 text-zinc-300" strokeWidth={1.25} />
            </div>
          )}
          <div className="absolute top-2 left-2"><StatusBadge status={m.status} /></div>
        </div>
      </Link>
      <div className="p-3 flex flex-col gap-1 flex-1">
        <div className="font-mono-data text-[9px] text-zinc-500 uppercase tracking-wider truncate">{m.serial_number}</div>
        <Link to={`/inventory/${m.id}`} className="font-bold text-sm text-zinc-950 hover:text-[#E3000B] truncate">{m.name}</Link>
        {m.theme && (
          <span className="inline-flex self-start items-center px-1.5 py-0 text-[9px] font-bold uppercase tracking-wider border border-[#0055BF] text-[#0055BF] bg-blue-50">{m.theme}</span>
        )}
        <div className="grid grid-cols-2 gap-2 mt-1 pt-2 border-t border-zinc-100 text-right">
          <div className="text-left">
            <div className="font-mono-data text-[9px] uppercase tracking-wider text-zinc-400">
              {m.collection_id ? "Sammlung" : "Einkauf"}
            </div>
            <div className="font-mono-data text-xs font-bold">
              {m.collection_id ? <span className="text-[10px] text-[#0055BF]">inkl.</span> : fmt(m.total_cost)}
            </div>
          </div>
          <div>
            <div className="font-mono-data text-[9px] uppercase tracking-wider text-zinc-400">
              {m.status === "sold" ? "Verkauf" : (m.status === "in_stock" ? "Wert" : "—")}
            </div>
            {m.status === "sold" && m.sale_price != null ? (
              <div className="font-mono-data text-xs font-bold text-[#00963E]">{fmt(m.sale_price)}</div>
            ) : m.status === "in_stock" && ((m.estimated_value > 0) || (m.sale_price > 0)) ? (
              <div className="font-mono-data text-xs font-bold text-zinc-700">≈ {fmt(m.estimated_value || m.sale_price)}</div>
            ) : <div className="font-mono-data text-xs text-zinc-400">—</div>}
          </div>
        </div>
      </div>
    </div>
  );
}
