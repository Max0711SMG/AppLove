import React from "react";

const fmt = (n, currency = true) => {
  if (n === null || n === undefined || Number.isNaN(n)) return "—";
  const v = Number(n);
  if (currency) return `€${v.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return v.toLocaleString("de-DE");
};

const fmtCompact = (n) => {
  if (n === null || n === undefined || Number.isNaN(n)) return "—";
  const v = Number(n);
  return `€${v.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

export default function StatCard({ label, value, sublabel, accent, currency = true, testid, raw, trend }) {
  return (
    <div
      data-testid={testid}
      className="border border-zinc-200 bg-white p-5 hover:border-zinc-950 transition-colors duration-150 flex flex-col gap-2 min-h-[136px] relative group"
    >
      {accent && <span className="absolute top-0 left-0 w-1 h-full" style={{ background: accent }}></span>}
      <div className="flex items-center justify-between pl-1">
        <div className="font-mono-data text-[9px] uppercase tracking-[0.22em] text-zinc-500">{label}</div>
        {trend !== undefined && trend !== null && (
          <span className={`font-mono-data text-[10px] font-bold ${trend >= 0 ? "text-[#00963E]" : "text-[#E3000B]"}`}>
            {trend >= 0 ? "▲" : "▼"} {Math.abs(trend)}%
          </span>
        )}
      </div>
      <div className="font-mono-data text-3xl md:text-[34px] font-bold text-zinc-950 tracking-tight leading-none mt-2 pl-1">
        {raw !== undefined ? raw : fmt(value, currency)}
      </div>
      {sublabel && <div className="text-[11px] text-zinc-500 mt-auto pl-1">{sublabel}</div>}
    </div>
  );
}

export { fmt, fmtCompact };
