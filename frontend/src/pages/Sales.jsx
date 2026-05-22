import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import PageHeader from "@/components/PageHeader";
import { listMinifigures } from "@/lib/api";
import { fmt } from "@/components/StatCard";
import { ArrowUp, ArrowDown, Tag } from "lucide-react";

export default function Sales() {
  const [items, setItems] = useState([]);

  useEffect(() => {
    listMinifigures({ status: "sold" }).then(setItems).catch(() => {});
  }, []);

  const totalRevenue = items.reduce((s, i) => s + Number(i.sale_price || 0), 0);
  const totalProfit = items.reduce((s, i) => s + Number(i.profit || 0), 0);

  return (
    <div data-testid="sales-page">
      <PageHeader
        overline="Ledger / 03"
        title="Sales"
        subtitle="A complete log of every minifigure sold. Track revenue, profit, buyers and platforms."
      />

      <div className="px-6 md:px-10 py-8 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="border border-zinc-200 bg-white p-6">
            <div className="font-mono-data text-[10px] uppercase tracking-[0.2em] text-zinc-500">Sales Count</div>
            <div className="font-mono-data text-3xl font-bold mt-2">{items.length}</div>
          </div>
          <div className="border border-zinc-200 bg-white p-6">
            <div className="font-mono-data text-[10px] uppercase tracking-[0.2em] text-zinc-500">Total Revenue</div>
            <div className="font-mono-data text-3xl font-bold mt-2 text-[#0055BF]">{fmt(totalRevenue)}</div>
          </div>
          <div className="border border-zinc-200 bg-white p-6">
            <div className="font-mono-data text-[10px] uppercase tracking-[0.2em] text-zinc-500">Net Profit</div>
            <div className={`font-mono-data text-3xl font-bold mt-2 ${totalProfit >= 0 ? "text-[#00963E]" : "text-[#E3000B]"}`}>
              {fmt(totalProfit)}
            </div>
          </div>
        </div>

        <div className="border border-zinc-200 bg-white" data-testid="sales-table">
          {items.length === 0 ? (
            <div className="p-16 text-center">
              <Tag className="w-10 h-10 text-zinc-300 mx-auto mb-3" strokeWidth={1.25} />
              <div className="font-display text-xl uppercase">No sales yet</div>
              <p className="text-sm text-zinc-500 mt-2">Mark a minifigure as sold to see it here.</p>
            </div>
          ) : (
            <table className="w-full">
              <thead>
                <tr className="bg-zinc-50 border-b border-zinc-200 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                  <th className="text-left py-3 px-6">SKU</th>
                  <th className="text-left py-3 px-4">Name</th>
                  <th className="text-left py-3 px-4">Theme</th>
                  <th className="text-left py-3 px-4">Sale Date</th>
                  <th className="text-left py-3 px-4">Platform</th>
                  <th className="text-left py-3 px-4">Buyer</th>
                  <th className="text-right py-3 px-4">Cost</th>
                  <th className="text-right py-3 px-4">Price</th>
                  <th className="text-right py-3 px-6">Profit</th>
                </tr>
              </thead>
              <tbody>
                {items.map((r) => (
                  <tr key={r.id} className="border-b border-zinc-100 hover:bg-zinc-50 transition-colors">
                    <td className="py-3 px-6 font-mono-data text-xs">{r.sku}</td>
                    <td className="py-3 px-4 text-sm font-medium">
                      <Link to={`/inventory/${r.id}`} className="hover:text-[#E3000B]">{r.name}</Link>
                    </td>
                    <td className="py-3 px-4 text-sm text-zinc-600">{r.theme || "—"}</td>
                    <td className="py-3 px-4 font-mono-data text-xs text-zinc-600">{r.sale_date || "—"}</td>
                    <td className="py-3 px-4 text-sm text-zinc-600">{r.sale_platform || "—"}</td>
                    <td className="py-3 px-4 text-sm text-zinc-600">{r.buyer || "—"}</td>
                    <td className="py-3 px-4 text-right font-mono-data text-sm text-zinc-600">{fmt(r.purchase_price)}</td>
                    <td className="py-3 px-4 text-right font-mono-data text-sm font-bold">{fmt(r.sale_price)}</td>
                    <td className="py-3 px-6 text-right">
                      <span className={`font-mono-data text-sm font-bold inline-flex items-center gap-1 ${r.profit >= 0 ? "text-[#00963E]" : "text-[#E3000B]"}`}>
                        {r.profit >= 0 ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />}
                        {fmt(Math.abs(r.profit))}
                      </span>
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
