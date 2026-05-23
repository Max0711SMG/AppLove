import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import PageHeader from "@/components/PageHeader";
import { listMinifigures, getSummary } from "@/lib/api";
import { fmt } from "@/components/StatCard";
import { ArrowUp, Tag } from "lucide-react";
import { t } from "@/lib/i18n";

export default function Sales() {
  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState(null);
  const [sort, setSort] = useState("date_desc");

  useEffect(() => {
    Promise.all([
      listMinifigures({ status: "sold", is_draft: false }),
      getSummary({ key: "all", start: null, end: null }),
    ]).then(([sold, s]) => { setItems(sold); setSummary(s); }).catch(() => {});
  }, []);

  const sortedItems = React.useMemo(() => {
    const arr = [...items];
    const cmp = {
      date_desc: (a, b) => (b.sale_date || b.updated_at || "").localeCompare(a.sale_date || a.updated_at || ""),
      date_asc: (a, b) => (a.sale_date || a.updated_at || "").localeCompare(b.sale_date || b.updated_at || ""),
      price_desc: (a, b) => Number(b.sale_price || 0) - Number(a.sale_price || 0),
      price_asc: (a, b) => Number(a.sale_price || 0) - Number(b.sale_price || 0),
      name_asc: (a, b) => (a.name || "").localeCompare(b.name || ""),
      name_desc: (a, b) => (b.name || "").localeCompare(a.name || ""),
    };
    arr.sort(cmp[sort] || cmp.date_desc);
    return arr;
  }, [items, sort]);

  // KPIs aus Summary (mathematisch konsistent mit allen anderen Seiten)
  const totalRevenue = summary?.revenue ?? 0;
  const cashflowProfit = summary?.cashflow_profit ?? 0;
  const stockValue = summary?.stock_value ?? 0;
  const totalOutflow = summary?.total_outflow ?? 0;

  return (
    <div data-testid="sales-page">
      <PageHeader overline={t.sales.overline} title={t.sales.title} subtitle={t.sales.subtitle} />

      <div className="px-4 sm:px-6 md:px-10 py-6 sm:py-8 space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          <SalesStat testid="sales-kpi-count" label="Anzahl Verkäufe" value={items.length} accent="#09090B" />
          <SalesStat testid="sales-kpi-revenue" label="Umsatz" value={fmt(totalRevenue)} accent="#0055BF" />
          <SalesStat testid="sales-kpi-outflow" label="Ausgaben (alle)" value={fmt(totalOutflow)} accent="#71717A" />
          <SalesStat testid="sales-kpi-gross" label="Gewinn (Cashflow)" value={fmt(cashflowProfit)}
            accent={cashflowProfit >= 0 ? "#00963E" : "#E3000B"} color={cashflowProfit >= 0 ? "#00963E" : "#E3000B"} />
          <SalesStat testid="sales-kpi-stock-value" label="Bestandswert" value={fmt(stockValue)} accent="#E3000B" />
        </div>

        {/* Sort bar */}
        <div className="flex items-center gap-2 px-1">
          <span className="font-mono-data text-[10px] uppercase tracking-[0.22em] text-zinc-500">Sortieren</span>
          <select value={sort} onChange={(e) => setSort(e.target.value)} data-testid="sales-sort"
            className="border border-zinc-200 bg-white px-3 py-1.5 text-xs focus:outline-none focus:border-zinc-950">
            <option value="date_desc">Datum (neueste zuerst)</option>
            <option value="date_asc">Datum (älteste zuerst)</option>
            <option value="price_desc">Preis (absteigend)</option>
            <option value="price_asc">Preis (aufsteigend)</option>
            <option value="name_asc">Name (A → Z)</option>
            <option value="name_desc">Name (Z → A)</option>
          </select>
        </div>

        <div className="border border-zinc-200 bg-white" data-testid="sales-table">
          {items.length === 0 ? (
            <div className="p-16 text-center">
              <Tag className="w-10 h-10 text-zinc-300 mx-auto mb-3" strokeWidth={1.25} />
              <div className="font-display text-xl uppercase">{t.sales.empty}</div>
              <p className="text-sm text-zinc-500 mt-2">{t.sales.emptyHint}</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="bg-zinc-50 border-b border-zinc-200 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                    <th className="text-left py-3 px-5">{t.sales.th.serial}</th>
                    <th className="text-left py-3 px-4">{t.sales.th.name}</th>
                    <th className="text-left py-3 px-4">{t.sales.th.theme}</th>
                    <th className="text-left py-3 px-4">{t.sales.th.date}</th>
                    <th className="text-left py-3 px-4">{t.sales.th.platform}</th>
                    <th className="text-right py-3 px-4">Herkunft</th>
                    <th className="text-right py-3 px-5">{t.sales.th.price}</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedItems.map((r) => (
                    <tr key={r.id} className="border-b border-zinc-100 hover:bg-zinc-50 transition-colors">
                      <td className="py-3 px-5 font-mono-data text-xs">{r.serial_number}</td>
                      <td className="py-3 px-4 text-sm font-medium">
                        <Link to={`/inventory/${r.id}`} className="hover:text-[#E3000B]">{r.name}</Link>
                      </td>
                      <td className="py-3 px-4 text-sm text-zinc-600">{r.theme || "—"}</td>
                      <td className="py-3 px-4 font-mono-data text-xs text-zinc-600">{r.sale_date || "—"}</td>
                      <td className="py-3 px-4 text-sm text-zinc-600">{r.sale_platform || "—"}</td>
                      <td className="py-3 px-4 text-right font-mono-data text-[11px] text-zinc-500">
                        {r.collection_id ? "Sammlung" : "Einzelkauf"}
                      </td>
                      <td className="py-3 px-5 text-right">
                        <span className="font-mono-data text-sm font-bold inline-flex items-center gap-1 text-[#00963E]">
                          <ArrowUp className="w-3 h-3" />
                          {fmt(r.sale_price)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function SalesStat({ label, value, accent, color }) {
  return (
    <div className="border border-zinc-200 bg-white p-5 relative">
      <span className="absolute top-0 left-0 w-1 h-full" style={{ background: accent }}></span>
      <div className="font-mono-data text-[9px] uppercase tracking-[0.22em] text-zinc-500 pl-1">{label}</div>
      <div className="font-mono-data text-2xl md:text-3xl font-bold mt-2 pl-1" style={color ? { color } : {}}>{value}</div>
    </div>
  );
}
