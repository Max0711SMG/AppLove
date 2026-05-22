import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import PageHeader from "@/components/PageHeader";
import { listMinifigures, getSummary } from "@/lib/api";
import { fmt } from "@/components/StatCard";
import { ArrowUp, ArrowDown, Tag } from "lucide-react";
import { t } from "@/lib/i18n";

export default function Sales() {
  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState(null);

  useEffect(() => {
    Promise.all([
      listMinifigures({ status: "sold", is_draft: false }),
      getSummary({ key: "all", start: null, end: null }),
    ]).then(([sold, s]) => { setItems(sold); setSummary(s); }).catch(() => {});
  }, []);

  // Σ aller Zeilen-Werte — math identisch mit Tabelle
  const totalRevenue = items.reduce((s, i) => s + Number(i.sale_price || 0), 0);
  const totalCost = items.reduce((s, i) => s + Number(i.total_cost || 0), 0);
  const grossProfit = items.reduce((s, i) => s + Number(i.profit || 0), 0);
  const stockValue = summary?.stock_value ?? 0;

  return (
    <div data-testid="sales-page">
      <PageHeader overline={t.sales.overline} title={t.sales.title} subtitle={t.sales.subtitle} />

      <div className="px-4 sm:px-6 md:px-10 py-6 sm:py-8 space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          <SalesStat testid="sales-kpi-count" label="Anzahl Verkäufe" value={items.length} accent="#09090B" />
          <SalesStat testid="sales-kpi-revenue" label="Umsatz" value={fmt(totalRevenue)} accent="#0055BF" />
          <SalesStat testid="sales-kpi-cost" label="Einkauf (verkauft)" value={fmt(totalCost)} accent="#71717A" />
          <SalesStat testid="sales-kpi-gross" label="Brutto-Gewinn" value={fmt(grossProfit)}
            accent={grossProfit >= 0 ? "#00963E" : "#E3000B"} color={grossProfit >= 0 ? "#00963E" : "#E3000B"} />
          <SalesStat testid="sales-kpi-stock-value" label="Bestandswert" value={fmt(stockValue)} accent="#E3000B" />
        </div>

        <div className="text-[11px] font-mono-data text-zinc-500 uppercase tracking-wider px-1">
          Brutto-Gewinn = Umsatz − Einkauf (anteilig Collection). Globale Ausgaben & Bestand siehe Übersicht (Cashflow-Gewinn).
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
                    <th className="text-right py-3 px-4">{t.sales.th.cost}</th>
                    <th className="text-right py-3 px-4">{t.sales.th.price}</th>
                    <th className="text-right py-3 px-5">{t.sales.th.profit}</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((r) => (
                    <tr key={r.id} className="border-b border-zinc-100 hover:bg-zinc-50 transition-colors">
                      <td className="py-3 px-5 font-mono-data text-xs">{r.serial_number}</td>
                      <td className="py-3 px-4 text-sm font-medium">
                        <Link to={`/inventory/${r.id}`} className="hover:text-[#E3000B]">{r.name}</Link>
                      </td>
                      <td className="py-3 px-4 text-sm text-zinc-600">{r.theme || "—"}</td>
                      <td className="py-3 px-4 font-mono-data text-xs text-zinc-600">{r.sale_date || "—"}</td>
                      <td className="py-3 px-4 text-sm text-zinc-600">{r.sale_platform || "—"}</td>
                      <td className="py-3 px-4 text-right font-mono-data text-sm text-zinc-600">{fmt(r.total_cost)}</td>
                      <td className="py-3 px-4 text-right font-mono-data text-sm font-bold">{fmt(r.sale_price)}</td>
                      <td className="py-3 px-5 text-right">
                        <span className={`font-mono-data text-sm font-bold inline-flex items-center gap-1 ${r.profit >= 0 ? "text-[#00963E]" : "text-[#E3000B]"}`}>
                          {r.profit >= 0 ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />}
                          {fmt(Math.abs(r.profit))}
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
