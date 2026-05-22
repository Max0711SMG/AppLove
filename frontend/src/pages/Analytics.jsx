import React, { useEffect, useState } from "react";
import PageHeader from "@/components/PageHeader";
import RangeFilter from "@/components/RangeFilter";
import { getTimeseries, getByPlatform, getBestSellers, getSummary } from "@/lib/api";
import { fmt } from "@/components/StatCard";
import { t } from "@/lib/i18n";
import {
  ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid,
  PieChart, Pie, Cell, ComposedChart, Area, Line, LabelList,
} from "recharts";

const COLORS = ["#0055BF", "#E3000B", "#FFD500", "#00963E", "#09090B", "#71717A"];
const labelStyle = { fill: "#27272A", fontFamily: "JetBrains Mono", fontSize: 10, fontWeight: 700 };
const tooltipStyle = { border: "1px solid #09090B", borderRadius: 0, fontFamily: "JetBrains Mono", fontSize: 12, padding: "8px 12px" };
const tooltipLabel = { color: "#71717A", fontWeight: 700, fontSize: 10, textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 4 };

export default function Analytics() {
  const [range, setRange] = useState({ key: "all", start: null, end: null });
  const [series, setSeries] = useState([]);
  const [byPlatform, setByPlatform] = useState([]);
  const [best, setBest] = useState([]);
  const [summary, setSummary] = useState(null);

  useEffect(() => {
    const granularity = range.key === "today" || range.key === "d7" ? "day" : "month";
    Promise.all([
      getTimeseries(range, granularity),
      getByPlatform(range),
      getBestSellers(10, range),
      getSummary(range),
    ]).then(([ts, pl, b, s]) => {
      setSeries(ts); setByPlatform(pl); setBest(b); setSummary(s);
    }).catch(() => {});
  }, [range]);

  const hasData = series.length > 0 || byPlatform.length > 0;

  return (
    <div data-testid="analytics-page">
      <PageHeader
        overline={t.analytics.overline}
        title={t.analytics.title}
        subtitle={t.analytics.subtitle}
        right={<RangeFilter range={range} onChange={setRange} testid="analytics-range" />}
      />

      <div className="px-4 sm:px-6 md:px-10 py-6 sm:py-8 space-y-6">
        {summary && (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <SmallStat label={t.analytics.revenue} value={fmt(summary.revenue)} accent="#0055BF" />
            <SmallStat label={t.analytics.profit} value={fmt(summary.profit)} accent="#00963E" color={summary.profit >= 0 ? "#00963E" : "#E3000B"} />
            <SmallStat label={t.analytics.roi} value={`${summary.roi.toFixed(1)}%`} accent="#FFD500" />
            <SmallStat label={t.analytics.avgSale} value={fmt(summary.avg_sale_price)} accent="#E3000B" />
            <SmallStat label={t.analytics.avgProfit} value={fmt(summary.avg_profit_per_sale)} accent="#09090B" />
          </div>
        )}

        {!hasData ? (
          <div className="border border-dashed border-zinc-300 p-16 text-center bg-white">
            <div className="font-display text-xl uppercase">{t.analytics.notEnough}</div>
            <p className="text-sm text-zinc-500 mt-2">{t.analytics.notEnoughHint}</p>
          </div>
        ) : (
          <>
            <ChartCard title={t.analytics.revOverTime} code="A1" testid="chart-timeseries">
              <ResponsiveContainer width="100%" height={340}>
                <ComposedChart data={series} margin={{ left: 8, right: 24, top: 30, bottom: 8 }}>
                  <defs>
                    <linearGradient id="a-rev" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#0055BF" stopOpacity={0.18} />
                      <stop offset="100%" stopColor="#0055BF" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="a-cost" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#E4E4E7" stopOpacity={0.8} />
                      <stop offset="100%" stopColor="#E4E4E7" stopOpacity={0.2} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#f4f4f5" vertical={false} strokeDasharray="2 2" />
                  <XAxis dataKey="period" tickLine={false} axisLine={{ stroke: "#e4e4e7" }} tick={{ fontSize: 11 }} />
                  <YAxis tickLine={false} axisLine={false} tickFormatter={(v) => `€${v}`} tick={{ fontSize: 11 }} width={56} />
                  <Tooltip contentStyle={tooltipStyle} labelStyle={tooltipLabel} formatter={(v, n) => [fmt(v), n]} />
                  <Area type="monotone" dataKey="cost" stroke="#A1A1AA" strokeWidth={1} fill="url(#a-cost)" name={t.common.cost} dot={false} />
                  <Area type="monotone" dataKey="revenue" stroke="#0055BF" strokeWidth={1.5} fill="url(#a-rev)" name={t.analytics.revenue} dot={{ r: 3, fill: "#0055BF", stroke: "white", strokeWidth: 1.5 }}>
                    <LabelList dataKey="revenue" position="top" formatter={(v) => `€${v}`} style={labelStyle} />
                  </Area>
                  <Line type="monotone" dataKey="profit" stroke="#00963E" strokeWidth={1.5} dot={{ r: 3.5, fill: "#00963E", stroke: "white", strokeWidth: 1.5 }} name={t.analytics.profit} />
                </ComposedChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard title={t.analytics.revByPlatform} code="A2" testid="chart-by-platform">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                <ResponsiveContainer width="100%" height={260}>
                  <PieChart>
                    <Pie data={byPlatform} dataKey="revenue" nameKey="platform" outerRadius={100} innerRadius={62} paddingAngle={3} stroke="white" strokeWidth={2}>
                      {byPlatform.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} labelStyle={tooltipLabel} formatter={(v) => fmt(v)} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="space-y-2 px-2">
                  {byPlatform.map((p, i) => {
                    const totalRev = byPlatform.reduce((s, x) => s + x.revenue, 0) || 1;
                    const pct = (p.revenue / totalRev * 100).toFixed(1);
                    return (
                      <div key={p.platform} className="flex items-center gap-3 py-1.5 border-b border-zinc-100 last:border-0">
                        <span className="w-3 h-3 shrink-0" style={{ background: COLORS[i % COLORS.length] }}></span>
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-bold uppercase tracking-wider text-zinc-900 truncate">{p.platform}</div>
                          <div className="font-mono-data text-[10px] text-zinc-500">{p.count} {p.count === 1 ? "Verkauf" : "Verkäufe"}</div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-mono-data text-sm font-bold">{fmt(p.revenue)}</div>
                          <div className="font-mono-data text-[10px] text-zinc-500">{pct}%</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </ChartCard>

            <ChartCard title={t.analytics.topTen} code="A3" testid="chart-best-sellers">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-zinc-50 border-b border-zinc-200 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                      <th className="text-left py-3 px-4 w-12">#</th>
                      <th className="text-left py-3 px-4">Name</th>
                      <th className="text-left py-3 px-4">Seriennr.</th>
                      <th className="text-left py-3 px-4">Thema</th>
                      <th className="text-right py-3 px-4">{t.analytics.revenue}</th>
                      <th className="text-right py-3 px-4">{t.analytics.profit}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {best.map((b, i) => (
                      <tr key={b.id} className="border-b border-zinc-100 hover:bg-zinc-50">
                        <td className="py-3 px-4 font-mono-data text-xs text-zinc-400">{String(i + 1).padStart(2, "0")}</td>
                        <td className="py-3 px-4 text-sm font-medium">{b.name}</td>
                        <td className="py-3 px-4 font-mono-data text-xs text-zinc-600">{b.serial_number}</td>
                        <td className="py-3 px-4 text-sm text-zinc-600">{b.theme || "—"}</td>
                        <td className="py-3 px-4 text-right font-mono-data text-sm">{fmt(b.revenue)}</td>
                        <td className={`py-3 px-4 text-right font-mono-data text-sm font-bold ${b.profit >= 0 ? "text-[#00963E]" : "text-[#E3000B]"}`}>{fmt(b.profit)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </ChartCard>
          </>
        )}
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
      <div className="border-b border-zinc-100 px-5 py-3.5 flex items-center gap-3">
        <span className="font-mono-data text-[10px] uppercase tracking-[0.22em] text-zinc-400">/ {code}</span>
        <h3 className="font-display text-lg uppercase tracking-tight">{title}</h3>
      </div>
      <div className="p-4">{children}</div>
    </div>
  );
}
