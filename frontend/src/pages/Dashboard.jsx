import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, TrendingUp, Package, Coins, Trophy, ArrowDown, ArrowUp } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import StatCard, { fmt } from "@/components/StatCard";
import { getSummary, getTimeseries, getBestSellers, listMinifigures } from "@/lib/api";
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, Area, AreaChart,
} from "recharts";

export default function Dashboard() {
  const [summary, setSummary] = useState(null);
  const [series, setSeries] = useState([]);
  const [best, setBest] = useState([]);
  const [recent, setRecent] = useState([]);

  useEffect(() => {
    Promise.all([getSummary(), getTimeseries(), getBestSellers(5), listMinifigures({})])
      .then(([s, t, b, all]) => {
        setSummary(s);
        setSeries(t);
        setBest(b);
        setRecent(all.slice(0, 6));
      })
      .catch(() => {});
  }, []);

  return (
    <div data-testid="dashboard-page">
      <PageHeader
        overline="Control Room / 01"
        title="Dashboard"
        subtitle="Live overview of your minifigure reselling operation. Stock, revenue, profit and trends — at a glance."
        right={
          <Link
            to="/inventory/new"
            data-testid="dashboard-add-fig-btn"
            className="bg-zinc-950 text-white px-5 py-2.5 text-xs font-bold uppercase tracking-wider hover:bg-zinc-800 transition-colors flex items-center gap-2"
          >
            New Minifig <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        }
        testid="dashboard-header"
      />

      <div className="px-6 md:px-10 py-8 space-y-8">
        {/* KPIs */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
          <StatCard
            testid="kpi-revenue"
            label="Lifetime Revenue"
            value={summary?.revenue ?? 0}
            sublabel={`${summary?.sold_count ?? 0} sales`}
            accent="#0055BF"
          />
          <StatCard
            testid="kpi-profit"
            label="Net Profit"
            value={summary?.profit ?? 0}
            sublabel={`Avg ${fmt(summary?.avg_profit_per_sale ?? 0)} / sale`}
            accent="#00963E"
          />
          <StatCard
            testid="kpi-roi"
            label="Return on Investment"
            raw={`${(summary?.roi ?? 0).toFixed(1)}%`}
            sublabel="vs. cost of sold"
            accent="#FFD500"
          />
          <StatCard
            testid="kpi-stock-value"
            label="Stock Value"
            value={summary?.stock_value ?? 0}
            sublabel={`${summary?.in_stock_count ?? 0} in stock`}
            accent="#E3000B"
          />
          <StatCard
            testid="kpi-total"
            label="Total Items Tracked"
            raw={`${summary?.total_items ?? 0}`}
            sublabel="All time"
            currency={false}
            accent="#09090B"
          />
        </div>

        {/* Chart + best sellers */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          <div className="lg:col-span-2 border border-zinc-200 bg-white p-6" data-testid="chart-revenue-profit">
            <div className="flex items-center justify-between mb-4">
              <div>
                <div className="font-mono-data text-[10px] uppercase tracking-[0.2em] text-zinc-500 mb-1">
                  Time Series / Sales
                </div>
                <h3 className="font-display text-2xl uppercase tracking-tight">Revenue & Profit</h3>
              </div>
              <div className="flex items-center gap-4 text-[11px] font-mono-data text-zinc-600 uppercase tracking-wider">
                <span className="flex items-center gap-1.5"><span className="w-3 h-1 bg-[#0055BF]"></span> Revenue</span>
                <span className="flex items-center gap-1.5"><span className="w-3 h-1 bg-[#00963E]"></span> Profit</span>
              </div>
            </div>
            <div className="h-72">
              {series.length === 0 ? (
                <EmptyChart label="No sales recorded yet" />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={series} margin={{ left: -10, right: 8, top: 8, bottom: 0 }}>
                    <defs>
                      <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#0055BF" stopOpacity={0.15} />
                        <stop offset="100%" stopColor="#0055BF" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#f4f4f5" vertical={false} />
                    <XAxis dataKey="month" tickLine={false} axisLine={{ stroke: "#e4e4e7" }} />
                    <YAxis tickLine={false} axisLine={false} />
                    <Tooltip
                      contentStyle={{ border: "1px solid #09090B", borderRadius: 0, fontFamily: "JetBrains Mono", fontSize: 12 }}
                      formatter={(v) => fmt(v)}
                    />
                    <Area type="linear" dataKey="revenue" stroke="#0055BF" strokeWidth={2} fill="url(#rev)" />
                    <Line type="linear" dataKey="profit" stroke="#00963E" strokeWidth={2} dot={{ r: 3, fill: "#00963E" }} />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          <div className="border border-zinc-200 bg-white p-6" data-testid="best-sellers">
            <div className="flex items-center justify-between mb-4">
              <div>
                <div className="font-mono-data text-[10px] uppercase tracking-[0.2em] text-zinc-500 mb-1">
                  Top Performers
                </div>
                <h3 className="font-display text-2xl uppercase tracking-tight flex items-center gap-2">
                  <Trophy className="w-5 h-5" strokeWidth={1.75} /> Best Sellers
                </h3>
              </div>
            </div>
            <div className="space-y-3">
              {best.length === 0 && <div className="text-xs text-zinc-500">No sales yet.</div>}
              {best.map((b, i) => (
                <Link
                  to={`/inventory/${b.id}`}
                  key={b.id}
                  className="flex items-center justify-between border-b border-zinc-100 last:border-0 pb-3 last:pb-0 hover:bg-zinc-50 -mx-2 px-2 transition-colors"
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
                  <div className="font-mono-data text-sm font-bold text-[#00963E] shrink-0">+{fmt(b.profit)}</div>
                </Link>
              ))}
            </div>
          </div>
        </div>

        {/* Recent */}
        <div className="border border-zinc-200 bg-white" data-testid="recent-activity">
          <div className="p-6 border-b border-zinc-200 flex items-center justify-between">
            <div>
              <div className="font-mono-data text-[10px] uppercase tracking-[0.2em] text-zinc-500 mb-1">Recent</div>
              <h3 className="font-display text-2xl uppercase tracking-tight">Last Tracked</h3>
            </div>
            <Link to="/inventory" className="text-xs font-bold uppercase tracking-wider border-b border-zinc-950 hover:text-[#E3000B] hover:border-[#E3000B] transition-colors">
              View all →
            </Link>
          </div>
          {recent.length === 0 ? (
            <div className="p-10 text-center">
              <Package className="w-10 h-10 text-zinc-300 mx-auto mb-3" strokeWidth={1.25} />
              <div className="text-sm text-zinc-500">No minifigures tracked yet.</div>
              <Link to="/inventory/new" className="inline-block mt-4 bg-zinc-950 text-white px-4 py-2 text-xs font-bold uppercase tracking-wider hover:bg-zinc-800 transition-colors">
                Add your first
              </Link>
            </div>
          ) : (
            <table className="w-full">
              <thead>
                <tr className="bg-zinc-50 border-b border-zinc-200 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                  <th className="text-left py-3 px-6">SKU</th>
                  <th className="text-left py-3 px-4">Name</th>
                  <th className="text-left py-3 px-4">Theme</th>
                  <th className="text-left py-3 px-4">Status</th>
                  <th className="text-right py-3 px-4">Cost</th>
                  <th className="text-right py-3 px-6">Profit</th>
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
                    <td className="py-3 px-4">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="py-3 px-4 text-right font-mono-data text-sm text-zinc-600">{fmt(r.purchase_price)}</td>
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
          )}
        </div>
      </div>
    </div>
  );
}

export function StatusBadge({ status }) {
  const styles = {
    in_stock: "border-[#00963E] text-[#00963E] bg-green-50",
    sold: "border-[#E3000B] text-[#E3000B] bg-red-50",
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider border ${styles[status] || "border-zinc-300 text-zinc-600"}`}>
      {status === "in_stock" ? "In Stock" : "Sold"}
    </span>
  );
}

function EmptyChart({ label }) {
  return (
    <div className="h-full w-full flex items-center justify-center border border-dashed border-zinc-200">
      <div className="text-center">
        <TrendingUp className="w-8 h-8 text-zinc-300 mx-auto mb-2" strokeWidth={1.25} />
        <div className="text-xs text-zinc-500 font-mono-data uppercase tracking-wider">{label}</div>
      </div>
    </div>
  );
}
