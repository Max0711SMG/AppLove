import React from "react";

export default function PageHeader({ overline, title, subtitle, right, testid }) {
  return (
    <div className="border-b border-zinc-200 bg-white" data-testid={testid}>
      <div className="px-6 md:px-10 py-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          {overline && (
            <div className="font-mono-data text-[10px] uppercase tracking-[0.25em] text-zinc-500 mb-2">
              {overline}
            </div>
          )}
          <h1 className="font-display text-4xl md:text-5xl uppercase tracking-tight leading-none">
            {title}
          </h1>
          {subtitle && <p className="text-sm text-zinc-500 mt-3 max-w-xl">{subtitle}</p>}
        </div>
        {right && <div className="flex items-center gap-2">{right}</div>}
      </div>
    </div>
  );
}
