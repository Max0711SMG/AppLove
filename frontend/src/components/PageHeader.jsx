import React from "react";

export default function PageHeader({ overline, title, subtitle, right, testid }) {
  return (
    <div className="border-b border-zinc-200 bg-white relative" data-testid={testid}>
      <div className="absolute left-0 top-0 bottom-0 w-1 bg-[#E3000B]"></div>
      <div className="px-4 sm:px-6 md:px-10 py-6 sm:py-8 md:py-10 flex flex-wrap items-start sm:items-end justify-between gap-4 pl-5 sm:pl-7 md:pl-11">
        <div className="min-w-0 w-full sm:w-auto sm:flex-1">
          {overline && (
            <div className="font-mono-data text-[10px] uppercase tracking-[0.28em] text-zinc-500 mb-3 flex items-center gap-2">
              <span className="w-6 h-px bg-zinc-300"></span>
              {overline}
            </div>
          )}
          <h1 className="font-display text-3xl sm:text-4xl md:text-5xl lg:text-6xl uppercase tracking-tight leading-[0.95] break-words">
            {title}
          </h1>
          {subtitle && <p className="text-sm text-zinc-500 mt-4 max-w-2xl leading-relaxed">{subtitle}</p>}
        </div>
        {right && <div className="flex items-center gap-2 flex-wrap">{right}</div>}
      </div>
    </div>
  );
}
