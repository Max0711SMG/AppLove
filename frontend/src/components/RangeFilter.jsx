import React, { useState } from "react";
import { Calendar as CalendarIcon, ChevronDown } from "lucide-react";
import { refreshPresets, formatDateDE } from "@/lib/range";
import { t } from "@/lib/i18n";

/**
 * range: { key: 'today'|'d7'|'d30'|'d90'|'all'|'custom', start: string|null, end: string|null }
 */
export default function RangeFilter({ range, onChange, testid = "range-filter" }) {
  const [open, setOpen] = useState(false);
  const [customStart, setCustomStart] = useState(range?.start || "");
  const [customEnd, setCustomEnd] = useState(range?.end || "");

  const presets = refreshPresets();

  const apply = (key) => {
    if (key === "custom") {
      onChange({ key: "custom", start: customStart || null, end: customEnd || null });
    } else {
      onChange({ key, ...presets[key] });
    }
    setOpen(false);
  };

  const currentLabel = () => {
    if (!range) return "Allzeit";
    if (range.key === "custom") {
      return `${formatDateDE(range.start)} — ${formatDateDE(range.end)}`;
    }
    return presets[range.key]?.label || "Allzeit";
  };

  return (
    <div className="relative" data-testid={testid}>
      <button
        onClick={() => setOpen((o) => !o)}
        data-testid={`${testid}-trigger`}
        className="flex items-center gap-2 border border-zinc-200 bg-white px-3 py-2 hover:border-zinc-950 transition-colors min-w-[180px]"
      >
        <CalendarIcon className="w-4 h-4 text-zinc-600" strokeWidth={1.75} />
        <div className="flex-1 text-left">
          <div className="font-mono-data text-[9px] uppercase tracking-[0.2em] text-zinc-500 leading-none mb-0.5">{t.range.label}</div>
          <div className="font-mono-data text-xs font-bold text-zinc-950 leading-none">{currentLabel()}</div>
        </div>
        <ChevronDown className={`w-3.5 h-3.5 text-zinc-500 transition-transform ${open ? "rotate-180" : ""}`} strokeWidth={1.75} />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full mt-1 w-[min(290px,calc(100vw-32px))] max-w-[calc(100vw-32px)] bg-white border border-zinc-950 z-50 shadow-xl" data-testid={`${testid}-panel`}>
            <div className="p-2 grid grid-cols-2 gap-1">
              {["today", "d7", "d30", "d90", "all"].map((k) => (
                <button
                  key={k}
                  onClick={() => apply(k)}
                  data-testid={`${testid}-${k}`}
                  className={`px-3 py-2 text-[11px] font-bold uppercase tracking-wider border transition-colors ${
                    range?.key === k ? "bg-zinc-950 text-white border-zinc-950" : "border-zinc-200 hover:border-zinc-950"
                  }`}
                >
                  {presets[k].label}
                </button>
              ))}
            </div>
            <div className="border-t border-zinc-200 p-3 space-y-2">
              <div className="font-mono-data text-[10px] uppercase tracking-[0.2em] text-zinc-500">{t.range.custom}</div>
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="block text-[9px] uppercase tracking-wider text-zinc-700 mb-1">{t.range.from}</span>
                  <input type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} className="w-full border border-zinc-200 bg-zinc-50 px-2 py-1.5 text-xs focus:outline-none focus:border-zinc-950" />
                </label>
                <label className="block">
                  <span className="block text-[9px] uppercase tracking-wider text-zinc-700 mb-1">{t.range.to}</span>
                  <input type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} className="w-full border border-zinc-200 bg-zinc-50 px-2 py-1.5 text-xs focus:outline-none focus:border-zinc-950" />
                </label>
              </div>
              <button
                onClick={() => apply("custom")}
                data-testid={`${testid}-apply`}
                disabled={!customStart && !customEnd}
                className="w-full bg-zinc-950 text-white py-2 text-[11px] font-bold uppercase tracking-wider hover:bg-zinc-800 transition-colors disabled:opacity-40"
              >
                {t.range.apply}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
