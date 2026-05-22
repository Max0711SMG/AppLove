import React from "react";

const fmt = (n, currency = true) => {
  if (n === null || n === undefined || Number.isNaN(n)) return "—";
  const v = Number(n);
  if (currency) return `€${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return v.toLocaleString("en-US");
};

export default function StatCard({ label, value, sublabel, accent, currency = true, testid, raw }) {
  return (
    <div
      data-testid={testid}
      className="border border-zinc-200 bg-white p-6 hover:border-zinc-950 transition-colors duration-150 flex flex-col gap-2 min-h-[140px]"
    >
      <div className="flex items-center justify-between">
        <div className="font-mono-data text-[10px] uppercase tracking-[0.2em] text-zinc-500">{label}</div>
        {accent && <div className="w-2 h-2" style={{ background: accent }} />}
      </div>
      <div className="font-mono-data text-3xl md:text-4xl font-bold text-zinc-950 tracking-tight leading-none mt-2">
        {raw !== undefined ? raw : fmt(value, currency)}
      </div>
      {sublabel && <div className="text-xs text-zinc-500 mt-auto">{sublabel}</div>}
    </div>
  );
}

export { fmt };
