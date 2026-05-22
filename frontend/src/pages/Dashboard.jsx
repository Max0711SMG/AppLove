import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, TrendingUp, Package, Trophy, ArrowDown, ArrowUp } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import StatCard, { fmt } from "@/components/StatCard";
import StatusBadge from "@/components/StatusBadge";
import { getSummary, getTimeseries, getBestSellers, listMinifigures } from "@/lib/api";
import { t } from "@/lib/i18n";
import {
  ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid, Area, ComposedChart,
} from "recharts";

export default function Dashboard() {
  const [summary, setSummary] = useState(null);
  const [series, setSeries] = useState([]);
  const [best, setBest] = useState([]);
  const [recent, setRecent] = useState([]);

  useEffect(() => {
    Promise.all([getSummary(), getTimeseries(), getBestSellers(5), listMinifigures({})])
      .then(([s, t2, b, all]) => {
        setSummary(s);
        setSeries(t2);
        setBest(b);
        setRecent(all.slice(0, 6));
      })
      .catch(() => {});
  }, []);

  return (
    <div data-testid="dashboard-page">
      <PageHeader
        overline={t.dashboard.overline}
        title={t.dashboard.title}
        subtitle={t.dashboard.subtitle}
        right={
          <Link
            to="/inventory/new"
            data-testid="dashboard-add-fig-btn"
            className="bg-zinc-950 text-white px-5 py-2.5 text-xs font-bold uppercase tracking-wider hover:bg-zinc-800 transition-colors flex items-center gap-2"
          >
            {t.nav.newFig} <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        }
        testid="dashboard-header"
      />

      <div className="px-4 sm:px-6 md:px-10 py-6 sm:py-8 space-y-6 sm:space-y-8">
        {/* KPIs */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
          <StatCard
            testid="kpi-revenue"
            label={t.dashboard.revenue}
            value={summary?.revenue ?? 0}
            sublabel={`${summary?.sold_count ?? 0} ${t.dashboard.salesLabel}`}
            accent="#0055BF"
          />
          <StatCard
            testid="kpi-profit"
            label={t.dashboard.profit}
            value={summary?.profit ?? 0}
            sublabel={`${t.common.avg} ${fmt(summary?.avg_profit_per_sale ?? 0)} / ${t.dashboard.salesLabel.slice(0, -1)}`}
            accent="#00963E"
          />
          <StatCard
            testid="kpi-roi"
            label={t.dashboard.roi}
            raw={`${(summary?.roi ?? 0).toFixed(1)}%`}
            sublabel={t.dashboard.vsCost}
            accent="#FFD500"
          />
          <StatCard
            testid="kpi-stock-value"
            label={t.dashboard.stockValue}
            value={summary?.stock_value ?? 0}
            sublabel={`${summary?.in_stock_count ?? 0} ${t.dashboard.inStock}`}
            accent="#E3000B"
          />
          <StatCard
            testid="kpi-total"
            label={t.dashboard.totalItems}
            raw={`${summary?.total_items ?? 0}`}
            sublabel={t.dashboard.allTime}
            currency={false}
            accent="#09090B"
          />
        </div>

        {/* Chart + best sellers */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          <div className="lg:col-span-2 border border-zinc-200 bg-white" data-testid="chart-revenue-profit">
            <div className="flex flex-wrap items-start justify-between gap-3 p-6 border-b border-zinc-100">
              <div>
                <div className="font-mono-data text-[10px] uppercase tracking-[0.22em] text-zinc-500 mb-1.5">
                  {t.dashboard.timeSeries}
                </div>
                <h3 className="font-display text-2xl uppercase tracking-tight">{t.dashboard.revAndProfit}</h3>
              </div>
              <div className="flex items-end gap-6">
                <div>
                  <div className="font-mono-data text-[9px] uppercase tracking-[0.2em] text-zinc-500 mb-1 flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 bg-[#0055BF]"></span> {t.common.revenue}
                  </div>
                  <div className="font-mono-data text-lg font-bold text-zinc-950">{fmt(summary?.revenue ?? 0)}</div>
                </div>
                <div>
                  <div className="font-mono-data text-[9px] uppercase tracking-[0.2em] text-zinc-500 mb-1 flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 bg-[#00963E]"></span> {t.common.profit}
                  </div>
                  <div className={`font-mono-data text-lg font-bold ${(summary?.profit ?? 0) >= 0 ? "text-[#00963E]" : "text-[#E3000B]"}`}>{fmt(summary?.profit ?? 0)}</div>
                </div>
              </div>
            </div>
            <div className="h-80 p-4 pl-2">
              {series.length === 0 ? (
                <EmptyChart label={t.dashboard.noSalesChart} />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={series} margin={{ left: 8, right: 24, top: 24, bottom: 8 }}>
                    <defs>
                      <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#0055BF" stopOpacity={0.22} />
                        <stop offset="100%" stopColor="#0055BF" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="pro" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#00963E" stopOpacity={0.18} />
                        <stop offset="100%" stopColor="#00963E" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#f4f4f5" vertical={false} />
                    <XAxis dataKey="month" tickLine={false} axisLine={{ stroke: "#e4e4e7" }} tick={{ fontSize: 11 }} />
                    <YAxis tickLine={false} axisLine={false} tickFormatter={(v) => `€${v}`} tick={{ fontSize: 11 }} width={56} />
                    <Tooltip
                      contentStyle={{ border: "1px solid #09090B", borderRadius: 0, fontFamily: "JetBrains Mono", fontSize: 12, padding: "8px 12px" }}
                      labelStyle={{ color: "#71717A", fontWeight: 700, fontSize: 10, textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 4 }}
                      formatter={(v, name) => [fmt(v), name]}
                    />
                    <Area type="linear" dataKey="revenue" stroke="#0055BF" strokeWidth={2.5} fill="url(#rev)" name={t.common.revenue} dot={{ r: 4, fill: "#0055BF", stroke: "white", strokeWidth: 2 }} activeDot={{ r: 6 }} />
                    <Area type="linear" dataKey="profit" stroke="#00963E" strokeWidth={2.5} fill="url(#pro)" name={t.common.profit} dot={{ r: 4, fill: "#00963E", stroke: "white", strokeWidth: 2 }} activeDot={{ r: 6 }} />
                  </ComposedChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          <div className="border border-zinc-200 bg-white" data-testid="best-sellers">
            <div className="p-6 border-b border-zinc-100">
              <div className="font-mono-data text-[10px] uppercase tracking-[0.22em] text-zinc-500 mb-1.5">
                {t.dashboard.topPerformers}
              </div>
              <h3 className="font-display text-2xl uppercase tracking-tight flex items-center gap-2">
                <Trophy className="w-5 h-5" strokeWidth={1.75} /> {t.dashboard.bestSellers}
              </h3>
            </div>
            <div className="p-6 space-y-3">
              {best.length === 0 && <div className="text-xs text-zinc-500">{t.dashboard.noSales}</div>}
              {best.map((b, i) => (
                <Link
                  to={`/inventory/${b.id}`}
                  key={b.id}
                  className="flex items-center justify-between border-b border-zinc-100 last:border-0 pb-3 last:pb-0 hover:bg-zinc-50 -mx-3 px-3 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono-data text-xs text-zinc-400 w-5">{String(i + 1).padStart(2, "0")}</span>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-zinc-950 truncate">{b.name}</div>
                      <div className="font-mono-data text-[10px] text-zinc-500 uppercase tracking-wider truncate">
                        {b.theme || "—"} · {b.sku}
                      </div>
                    </div>
                  </div>
                  <div className={`font-mono-data text-sm font-bold shrink-0 ${b.profit >= 0 ? "text-[#00963E]" : "text-[#E3000B]"}`}>
                    {b.profit >= 0 ? "+" : ""}{fmt(b.profit)}
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>

        {/* Recent */}
        <div className="border border-zinc-200 bg-white" data-testid="recent-activity">
          <div className="p-6 border-b border-zinc-100 flex items-center justify-between">
            <div>
              <div className="font-mono-data text-[10px] uppercase tracking-[0.22em] text-zinc-500 mb-1.5">{t.dashboard.recent}</div>
              <h3 className="font-display text-2xl uppercase tracking-tight">{t.dashboard.lastTracked}</h3>
            </div>
            <Link to="/inventory" className="text-xs font-bold uppercase tracking-wider border-b border-zinc-950 hover:text-[#E3000B] hover:border-[#E3000B] transition-colors">
              {t.dashboard.viewAll}
            </Link>
          </div>
          {recent.length === 0 ? (
            <div className="p-12 text-center">
              <Package className="w-10 h-10 text-zinc-300 mx-auto mb-3" strokeWidth={1.25} />
              <div className="text-sm text-zinc-500">{t.dashboard.noFigsYet}</div>
              <Link to="/inventory/new" className="inline-block mt-4 bg-zinc-950 text-white px-4 py-2 text-xs font-bold uppercase tracking-wider hover:bg-zinc-800 transition-colors">
                {t.dashboard.addFirst}
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="bg-zinc-50 border-b border-zinc-200 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                    <th className="text-left py-3 px-6">SKU</th>
                    <th className="text-left py-3 px-4">Name</th>
                    <th className="text-left py-3 px-4">{t.detail.theme}</th>
                    <th className="text-left py-3 px-4">Status</th>
                    <th className="text-right py-3 px-4">{t.common.cost}</th>
                    <th className="text-right py-3 px-6">{t.common.profit}</th>
                  </tr>
                </thead>
                <tbody>
                  {recent.map((r) => (
                    <tr key={r.id} className="border-b border-zinc-100 hover:bg-zinc-50 transition-colors">
                      <td className="py-3 px-6 font-mono-data text-xs">{r.sku}</td>
                      <td className="py-3 px-4 text-sm font-medium">
                        <Link to={`/inventory/${r.id}`} className="hover:text-[#E3000B]">{r.name}</Link>
                      </td>
                      <td className="py-3 px-4 text-sm text-zinc-600">{r.theme || "—"}</td>
                      <td className="py-3 px-4"><StatusBadge status={r.status} /></td>
                      <td className="py-3 px-4 text-right font-mono-data text-sm text-zinc-600">{fmt(r.total_cost)}</td>
                      <td className="py-3 px-6 text-right">
                        {r.profit !== null && r.profit !== undefined ? (
                          <span className={`font-mono-data text-sm font-bold inline-flex items-center gap-1 ${r.profit >= 0 ? "text-[#00963E]" : "text-[#E3000B]"}`}>
                            {r.profit >= 0 ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />}
                            {fmt(Math.abs(r.profit))}
                          </span>
                        ) : (
                          <span className="text-zinc-300 font-mono-data text-sm">—</span>
                        )}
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

function EmptyChart({ label }) {
  return (
    <div className="h-full w-full flex items-center justify-center">
      <div className="text-center">
        <TrendingUp className="w-8 h-8 text-zinc-300 mx-auto mb-2" strokeWidth={1.25} />
        <div className="text-xs text-zinc-500 font-mono-data uppercase tracking-wider">{label}</div>
      </div>
    </div>
  );
}
