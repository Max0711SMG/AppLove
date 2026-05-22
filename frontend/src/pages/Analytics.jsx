import React, { useEffect, useState } from "react";
import PageHeader from "@/components/PageHeader";
import { getTimeseries, getByTheme, getByPlatform, getBestSellers, getSummary } from "@/lib/api";
import { fmt } from "@/components/StatCard";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, LineChart, Line,
  PieChart, Pie, Cell, Legend,
} from "recharts";

const COLORS = ["#09090B", "#E3000B", "#0055BF", "#FFD500", "#00963E", "#71717A"];

export default function Analytics() {
  const [series, setSeries] = useState([]);
  const [byTheme, setByTheme] = useState([]);
  const [byPlatform, setByPlatform] = useState([]);
  const [best, setBest] = useState([]);
  const [summary, setSummary] = useState(null);

  useEffect(() => {
    Promise.all([getTimeseries(), getByTheme(), getByPlatform(), getBestSellers(10), getSummary()])
      .then(([t, th, pl, b, s]) => {
        setSeries(t);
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
        overline="Insights / 04"
        title="Analytics"
        subtitle="Deep dive into your reselling business performance. Trends, themes, platforms and ROI."
      />

      <div className="px-6 md:px-10 py-8 space-y-6">
        {!hasData && (
          <div className="border border-dashed border-zinc-300 p-16 text-center bg-white">
            <div className="font-display text-xl uppercase">Not enough data yet</div>
            <p className="text-sm text-zinc-500 mt-2">Track purchases & sales to unlock detailed analytics.</p>
          </div>
        )}

        {/* Summary strip */}
        {summary && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <SmallStat label="Revenue" value={fmt(summary.revenue)} accent="#0055BF" />
            <SmallStat label="Profit" value={fmt(summary.profit)} accent="#00963E" />
            <SmallStat label="ROI" value={`${summary.roi.toFixed(1)}%`} accent="#FFD500" />
            <SmallStat label="Avg Sale" value={fmt(summary.avg_profit_per_sale)} accent="#E3000B" />
          </div>
        )}

        {/* Revenue/Profit time series */}
        <ChartCard title="Revenue & Profit Over Time" code="A1" testid="chart-timeseries">
          {series.length === 0 ? (
            <EmptyChart />
          ) : (
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={series} margin={{ left: -10, right: 8, top: 8, bottom: 0 }}>
                <CartesianGrid stroke="#f4f4f5" vertical={false} />
                <XAxis dataKey="month" tickLine={false} axisLine={{ stroke: "#e4e4e7" }} />
                <YAxis tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ border: "1px solid #09090B", borderRadius: 0, fontFamily: "JetBrains Mono", fontSize: 12 }} formatter={(v) => fmt(v)} />
                <Legend wrapperStyle={{ fontFamily: "JetBrains Mono", fontSize: 11, textTransform: "uppercase" }} />
                <Line type="linear" dataKey="revenue" stroke="#0055BF" strokeWidth={2} dot={{ r: 3, fill: "#0055BF" }} />
                <Line type="linear" dataKey="profit" stroke="#00963E" strokeWidth={2} dot={{ r: 3, fill: "#00963E" }} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {/* By theme */}
          <ChartCard title="Profit by Theme" code="A2" testid="chart-by-theme">
            {byTheme.length === 0 ? (
              <EmptyChart />
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={byTheme.slice(0, 8)} margin={{ left: -10, right: 8, top: 8, bottom: 0 }}>
                  <CartesianGrid stroke="#f4f4f5" vertical={false} />
                  <XAxis dataKey="theme" tickLine={false} axisLine={{ stroke: "#e4e4e7" }} interval={0} angle={-20} dy={10} height={50} />
                  <YAxis tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ border: "1px solid #09090B", borderRadius: 0, fontFamily: "JetBrains Mono", fontSize: 12 }} formatter={(v) => fmt(v)} />
                  <Bar dataKey="profit" fill="#0055BF" radius={0} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </ChartCard>

          {/* By platform */}
          <ChartCard title="Revenue by Platform" code="A3" testid="chart-by-platform">
            {byPlatform.length === 0 ? (
              <EmptyChart />
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie data={byPlatform} dataKey="revenue" nameKey="platform" outerRadius={100} label>
                    {byPlatform.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip contentStyle={{ border: "1px solid #09090B", borderRadius: 0, fontFamily: "JetBrains Mono", fontSize: 12 }} formatter={(v) => fmt(v)} />
                  <Legend wrapperStyle={{ fontFamily: "JetBrains Mono", fontSize: 11, textTransform: "uppercase" }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </ChartCard>
        </div>

        {/* Best sellers table */}
        <ChartCard title="Top 10 Best Sellers (by profit)" code="A4" testid="chart-best-sellers">
          {best.length === 0 ? (
            <EmptyChart />
          ) : (
            <table className="w-full">
              <thead>
                <tr className="bg-zinc-50 border-b border-zinc-200 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                  <th className="text-left py-3 px-4 w-12">#</th>
                  <th className="text-left py-3 px-4">Name</th>
                  <th className="text-left py-3 px-4">SKU</th>
                  <th className="text-left py-3 px-4">Theme</th>
                  <th className="text-right py-3 px-4">Revenue</th>
                  <th className="text-right py-3 px-4">Profit</th>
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
                    <td className="py-3 px-4 text-right font-mono-data text-sm font-bold text-[#00963E]">{fmt(b.profit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </ChartCard>
      </div>
    </div>
  );
}

function SmallStat({ label, value, accent }) {
  return (
    <div className="border border-zinc-200 bg-white p-4">
      <div className="flex items-center justify-between">
        <div className="font-mono-data text-[10px] uppercase tracking-[0.2em] text-zinc-500">{label}</div>
        <span className="w-1.5 h-1.5" style={{ background: accent }} />
      </div>
      <div className="font-mono-data text-2xl font-bold mt-2">{value}</div>
    </div>
  );
}

function ChartCard({ title, code, children, testid }) {
  return (
    <div className="border border-zinc-200 bg-white" data-testid={testid}>
      <div className="border-b border-zinc-200 px-6 py-4 flex items-center gap-3">
        <span className="font-mono-data text-[10px] uppercase tracking-[0.2em] text-zinc-400">/ {code}</span>
        <h3 className="font-display text-lg uppercase tracking-tight">{title}</h3>
      </div>
      <div className="p-4">{children}</div>
    </div>
  );
}

function EmptyChart() {
  return (
    <div className="h-64 flex items-center justify-center border border-dashed border-zinc-200">
      <div className="font-mono-data text-[10px] uppercase tracking-wider text-zinc-400">No data</div>
    </div>
  );
}
