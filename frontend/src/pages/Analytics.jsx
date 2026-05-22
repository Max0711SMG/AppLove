import React, { useEffect, useState } from "react";
import PageHeader from "@/components/PageHeader";
import { getTimeseries, getByTheme, getByPlatform, getBestSellers, getSummary } from "@/lib/api";
import { fmt } from "@/components/StatCard";
import { t } from "@/lib/i18n";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid,
  PieChart, Pie, Cell, Legend, ComposedChart, Area, Line,
} from "recharts";

const COLORS = ["#09090B", "#E3000B", "#0055BF", "#FFD500", "#00963E", "#71717A", "#A1A1AA"];

export default function Analytics() {
  const [series, setSeries] = useState([]);
  const [byTheme, setByTheme] = useState([]);
  const [byPlatform, setByPlatform] = useState([]);
  const [best, setBest] = useState([]);
  const [summary, setSummary] = useState(null);

  useEffect(() => {
    Promise.all([getTimeseries(), getByTheme(), getByPlatform(), getBestSellers(10), getSummary()])
      .then(([ts, th, pl, b, s]) => {
        setSeries(ts);
        setByTheme(th);
        setByPlatform(pl);
        setBest(b);
        setSummary(s);
      })
      .catch(() => {});
  }, []);

  const hasData = series.length > 0 || byTheme.length > 0;

  return (
    <div data-testid="analytics-page">
      <PageHeader
        overline={t.analytics.overline}
        title={t.analytics.title}
        subtitle={t.analytics.subtitle}
      />

      <div className="px-4 sm:px-6 md:px-10 py-6 sm:py-8 space-y-6">
        {!hasData && (
          <div className="border border-dashed border-zinc-300 p-16 text-center bg-white">
            <div className="font-display text-xl uppercase">{t.analytics.notEnough}</div>
            <p className="text-sm text-zinc-500 mt-2">{t.analytics.notEnoughHint}</p>
          </div>
        )}

        {summary && (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <SmallStat label={t.analytics.revenue} value={fmt(summary.revenue)} accent="#0055BF" />
            <SmallStat label={t.analytics.profit} value={fmt(summary.profit)} accent="#00963E" color={summary.profit >= 0 ? "#00963E" : "#E3000B"} />
            <SmallStat label={t.analytics.roi} value={`${summary.roi.toFixed(1)}%`} accent="#FFD500" />
            <SmallStat label={t.analytics.avgSale} value={fmt(summary.avg_sale_price)} accent="#E3000B" />
            <SmallStat label={t.analytics.avgProfit} value={fmt(summary.avg_profit_per_sale)} accent="#09090B" />
          </div>
        )}

        <ChartCard title={t.analytics.revOverTime} code="A1" testid="chart-timeseries">
          {series.length === 0 ? (
            <EmptyChart />
          ) : (
            <ResponsiveContainer width="100%" height={320}>
              <ComposedChart data={series} margin={{ left: 4, right: 16, top: 12, bottom: 8 }}>
                <defs>
                  <linearGradient id="a-rev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0055BF" stopOpacity={0.25} />
                    <stop offset="100%" stopColor="#0055BF" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#f4f4f5" vertical={false} />
                <XAxis dataKey="month" tickLine={false} axisLine={{ stroke: "#e4e4e7" }} />
                <YAxis tickLine={false} axisLine={false} tickFormatter={(v) => `€${v}`} />
                <Tooltip contentStyle={{ border: "1px solid #09090B", borderRadius: 0, fontFamily: "JetBrains Mono", fontSize: 12 }} formatter={(v) => fmt(v)} />
                <Legend wrapperStyle={{ fontFamily: "JetBrains Mono", fontSize: 11, textTransform: "uppercase", letterSpacing: "0.1em" }} />
                <Bar dataKey="cost" fill="#E4E4E7" name={t.common.cost} />
                <Area type="linear" dataKey="revenue" stroke="#0055BF" strokeWidth={2} fill="url(#a-rev)" name={t.analytics.revenue} />
                <Line type="linear" dataKey="profit" stroke="#00963E" strokeWidth={2.5} dot={{ r: 4, fill: "#00963E", stroke: "white", strokeWidth: 2 }} name={t.analytics.profit} />
              </ComposedChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          <ChartCard title={t.analytics.profitByTheme} code="A2" testid="chart-by-theme">
            {byTheme.length === 0 ? (
              <EmptyChart />
            ) : (
              <ResponsiveContainer width="100%" height={320}>
                <BarChart data={byTheme.slice(0, 8)} layout="vertical" margin={{ left: 4, right: 16, top: 12, bottom: 8 }}>
                  <CartesianGrid stroke="#f4f4f5" horizontal={false} />
                  <XAxis type="number" tickLine={false} axisLine={false} tickFormatter={(v) => `€${v}`} />
                  <YAxis type="category" dataKey="theme" tickLine={false} axisLine={false} width={110} />
                  <Tooltip contentStyle={{ border: "1px solid #09090B", borderRadius: 0, fontFamily: "JetBrains Mono", fontSize: 12 }} formatter={(v) => fmt(v)} />
                  <Bar dataKey="profit" fill="#00963E" radius={0} name={t.analytics.profit}>
                    {byTheme.slice(0, 8).map((entry, i) => (
                      <Cell key={i} fill={entry.profit >= 0 ? "#00963E" : "#E3000B"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </ChartCard>

          <ChartCard title={t.analytics.revByPlatform} code="A3" testid="chart-by-platform">
            {byPlatform.length === 0 ? (
              <EmptyChart />
            ) : (
              <ResponsiveContainer width="100%" height={320}>
                <PieChart>
                  <Pie data={byPlatform} dataKey="revenue" nameKey="platform" outerRadius={110} innerRadius={55} paddingAngle={2}>
                    {byPlatform.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip contentStyle={{ border: "1px solid #09090B", borderRadius: 0, fontFamily: "JetBrains Mono", fontSize: 12 }} formatter={(v) => fmt(v)} />
                  <Legend wrapperStyle={{ fontFamily: "JetBrains Mono", fontSize: 11, textTransform: "uppercase", letterSpacing: "0.1em" }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </ChartCard>
        </div>

        <ChartCard title={t.analytics.topTen} code="A4" testid="chart-best-sellers">
          {best.length === 0 ? (
            <EmptyChart />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="bg-zinc-50 border-b border-zinc-200 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                    <th className="text-left py-3 px-4 w-12">#</th>
                    <th className="text-left py-3 px-4">{t.sales.th.name}</th>
                    <th className="text-left py-3 px-4">SKU</th>
                    <th className="text-left py-3 px-4">{t.sales.th.theme}</th>
                    <th className="text-right py-3 px-4">{t.analytics.revenue}</th>
                    <th className="text-right py-3 px-4">{t.analytics.profit}</th>
                  </tr>
                </thead>
                <tbody>
                  {best.map((b, i) => (
                    <tr key={b.id} className="border-b border-zinc-100 hover:bg-zinc-50">
                      <td className="py-3 px-4 font-mono-data text-xs text-zinc-400">{String(i + 1).padStart(2, "0")}</td>
                      <td className="py-3 px-4 text-sm font-medium">{b.name}</td>
                      <td className="py-3 px-4 font-mono-data text-xs text-zinc-600">{b.sku}</td>
                      <td className="py-3 px-4 text-sm text-zinc-600">{b.theme || "—"}</td>
                      <td className="py-3 px-4 text-right font-mono-data text-sm">{fmt(b.revenue)}</td>
                      <td className={`py-3 px-4 text-right font-mono-data text-sm font-bold ${b.profit >= 0 ? "text-[#00963E]" : "text-[#E3000B]"}`}>{fmt(b.profit)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </ChartCard>
      </div>
    </div>
  );
}

function SmallStat({ label, value, accent, color }) {
  return (
    <div className="border border-zinc-200 bg-white p-4 relative">
      <span className="absolute top-0 left-0 w-1 h-full" style={{ background: accent }}></span>
      <div className="font-mono-data text-[9px] uppercase tracking-[0.22em] text-zinc-500 pl-1">{label}</div>
      <div className="font-mono-data text-xl md:text-2xl font-bold mt-2 pl-1" style={color ? { color } : {}}>{value}</div>
    </div>
  );
}

function ChartCard({ title, code, children, testid }) {
  return (
    <div className="border border-zinc-200 bg-white" data-testid={testid}>
      <div className="border-b border-zinc-100 px-6 py-4 flex items-center gap-3">
        <span className="font-mono-data text-[10px] uppercase tracking-[0.22em] text-zinc-400">/ {code}</span>
        <h3 className="font-display text-lg uppercase tracking-tight">{title}</h3>
      </div>
      <div className="p-4">{children}</div>
    </div>
  );
}

function EmptyChart() {
  return (
    <div className="h-64 flex items-center justify-center border border-dashed border-zinc-200">
      <div className="font-mono-data text-[10px] uppercase tracking-wider text-zinc-400">{t.analytics.noData}</div>
    </div>
  );
}
