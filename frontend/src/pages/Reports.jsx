import React, { useEffect, useState, useRef } from "react";
import { FileDown, FileImage } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import RangeFilter from "@/components/RangeFilter";
import { getReport } from "@/lib/api";
import { fmt } from "@/components/StatCard";
import { t, STATUS_LABEL } from "@/lib/i18n";
import { formatDateDE } from "@/lib/range";
import { toast } from "sonner";

export default function Reports() {
  const [range, setRange] = useState({ key: "d30", start: null, end: null });
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const reportRef = useRef(null);

  useEffect(() => {
    getReport(range).then(setData).catch(() => {});
  }, [range]);

  const exportPng = async () => {
    if (!reportRef.current) return;
    setBusy(true);
    try {
      const { default: html2canvas } = await import("html2canvas-pro");
      const canvas = await html2canvas(reportRef.current, { background: "#ffffff", scale: 2 });
      const link = document.createElement("a");
      link.download = `studsale-bericht-${new Date().toISOString().slice(0, 10)}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
      toast.success("Bild gespeichert");
    } catch (err) {
      console.error(err);
      toast.error("Export fehlgeschlagen");
    } finally { setBusy(false); }
  };

  const exportPdf = async () => {
    if (!reportRef.current) return;
    setBusy(true);
    try {
      const { default: html2canvas } = await import("html2canvas-pro");
      const { jsPDF } = await import("jspdf");
      const canvas = await html2canvas(reportRef.current, { background: "#ffffff", scale: 2 });
      const img = canvas.toDataURL("image/png");
      const pdf = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const imgW = pageW - 40;
      const imgH = (canvas.height * imgW) / canvas.width;
      let y = 20;
      if (imgH < pageH - 40) {
        pdf.addImage(img, "PNG", 20, y, imgW, imgH);
      } else {
        // multi-page slice
        let remainingH = canvas.height;
        let posY = 0;
        const pageImgH = Math.floor((pageH - 40) * canvas.width / imgW);
        while (remainingH > 0) {
          const sliceH = Math.min(pageImgH, remainingH);
          const sliceCanvas = document.createElement("canvas");
          sliceCanvas.width = canvas.width;
          sliceCanvas.height = sliceH;
          const ctx = sliceCanvas.getContext("2d");
          ctx.drawImage(canvas, 0, posY, canvas.width, sliceH, 0, 0, canvas.width, sliceH);
          const sliceData = sliceCanvas.toDataURL("image/png");
          if (posY > 0) pdf.addPage();
          pdf.addImage(sliceData, "PNG", 20, 20, imgW, (sliceH * imgW) / canvas.width);
          posY += sliceH;
          remainingH -= sliceH;
        }
      }
      pdf.save(`studsale-bericht-${new Date().toISOString().slice(0, 10)}.pdf`);
      toast.success("PDF gespeichert");
    } catch (err) {
      console.error(err);
      toast.error("Export fehlgeschlagen");
    } finally { setBusy(false); }
  };

  const s = data?.summary || {};

  return (
    <div data-testid="reports-page">
      <PageHeader
        overline={t.reports.overline}
        title={t.reports.title}
        subtitle={t.reports.subtitle}
        right={
          <div className="flex flex-wrap gap-2 items-center">
            <RangeFilter range={range} onChange={setRange} testid="reports-range" />
            <button onClick={exportPng} disabled={busy || !data} data-testid="report-png-btn"
              className="border border-zinc-200 text-zinc-900 px-4 py-2.5 text-xs font-bold uppercase tracking-wider hover:border-zinc-950 transition-colors flex items-center gap-2 disabled:opacity-50">
              <FileImage className="w-3.5 h-3.5" /> PNG
            </button>
            <button onClick={exportPdf} disabled={busy || !data} data-testid="report-pdf-btn"
              className="bg-zinc-950 text-white px-4 py-2.5 text-xs font-bold uppercase tracking-wider hover:bg-zinc-800 transition-colors flex items-center gap-2 disabled:opacity-50">
              <FileDown className="w-3.5 h-3.5" /> {busy ? t.reports.generating : "PDF"}
            </button>
          </div>
        }
      />

      <div className="px-4 sm:px-6 md:px-10 py-6 sm:py-8">
        <div ref={reportRef} className="bg-white border border-zinc-200 max-w-4xl mx-auto" data-testid="report-content">
          <div className="border-b-2 border-zinc-950 p-6 sm:p-8">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div>
                <div className="font-mono-data text-[10px] uppercase tracking-[0.25em] text-zinc-500 mb-2">Studsale · Geschäfts-Bericht</div>
                <h2 className="font-display text-3xl sm:text-4xl uppercase tracking-tight">{t.reports.title}</h2>
              </div>
              <div className="text-right">
                <div className="font-mono-data text-[10px] uppercase tracking-wider text-zinc-500">{t.reports.period}</div>
                <div className="font-mono-data text-sm font-bold">
                  {range.start ? formatDateDE(range.start) : "Anfang"} — {range.end ? formatDateDE(range.end) : "Heute"}
                </div>
                <div className="font-mono-data text-[10px] uppercase tracking-wider text-zinc-500 mt-2">{t.reports.generatedAt}</div>
                <div className="font-mono-data text-xs">{new Date().toLocaleString("de-DE")}</div>
              </div>
            </div>
          </div>

          <div className="p-6 sm:p-8 space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <ReportStat label="Umsatz" value={fmt(s.revenue || 0)} color="#0055BF" />
              <ReportStat label="Kosten gesamt" value={fmt(s.total_outflow || 0)} color="#71717A" />
              <ReportStat label="Ausgaben" value={fmt(s.global_expenses || 0)} color="#E3000B" />
              <ReportStat label="Gewinn (Cashflow)" value={fmt(s.cashflow_profit ?? s.profit ?? 0)} color={(s.cashflow_profit ?? s.profit ?? 0) >= 0 ? "#00963E" : "#E3000B"} />
              <ReportStat label="Verkäufe" value={`${s.sold_count || 0}`} mono />
              <ReportStat label="Rendite" value={`${(s.roi || 0).toFixed(1)}%`} />
              <ReportStat label="Ø Verkauf" value={fmt(s.avg_sale_price || 0)} />
              <ReportStat label="Lagerwert" value={fmt(s.stock_value || 0)} />
            </div>

            {data?.by_theme?.length > 0 && (
              <Section title="Gewinn nach Thema">
                <Table headers={["Thema", "Anzahl", "Umsatz", "Gewinn"]}>
                  {data.by_theme.slice(0, 8).map((t2, i) => (
                    <tr key={i} className="border-b border-zinc-100">
                      <td className="py-2 px-3 text-sm">{t2.theme}</td>
                      <td className="py-2 px-3 font-mono-data text-xs text-right">{t2.count}</td>
                      <td className="py-2 px-3 font-mono-data text-xs text-right">{fmt(t2.revenue)}</td>
                      <td className={`py-2 px-3 font-mono-data text-xs text-right font-bold ${t2.profit >= 0 ? "text-[#00963E]" : "text-[#E3000B]"}`}>{fmt(t2.profit)}</td>
                    </tr>
                  ))}
                </Table>
              </Section>
            )}

            {data?.by_platform?.length > 0 && (
              <Section title="Umsatz nach Plattform">
                <Table headers={["Plattform", "Anzahl", "Umsatz", "Gewinn"]}>
                  {data.by_platform.map((p, i) => (
                    <tr key={i} className="border-b border-zinc-100">
                      <td className="py-2 px-3 text-sm">{p.platform}</td>
                      <td className="py-2 px-3 font-mono-data text-xs text-right">{p.count}</td>
                      <td className="py-2 px-3 font-mono-data text-xs text-right">{fmt(p.revenue)}</td>
                      <td className={`py-2 px-3 font-mono-data text-xs text-right font-bold ${p.profit >= 0 ? "text-[#00963E]" : "text-[#E3000B]"}`}>{fmt(p.profit)}</td>
                    </tr>
                  ))}
                </Table>
              </Section>
            )}

            {data?.sales?.length > 0 && (
              <Section title={`Verkäufe im Zeitraum (${data.sales.length})`}>
                <Table headers={["Datum", "Seriennr.", "Name", "Plattform", "Kosten", "Preis", "Gewinn"]}>
                  {data.sales.slice(0, 30).map((sale, i) => (
                    <tr key={i} className="border-b border-zinc-100">
                      <td className="py-2 px-3 font-mono-data text-xs">{sale.sale_date || "—"}</td>
                      <td className="py-2 px-3 font-mono-data text-xs">{sale.serial_number}</td>
                      <td className="py-2 px-3 text-sm">{sale.name}</td>
                      <td className="py-2 px-3 text-xs">{sale.sale_platform || "—"}</td>
                      <td className="py-2 px-3 font-mono-data text-xs text-right">{fmt(sale.total_cost)}</td>
                      <td className="py-2 px-3 font-mono-data text-xs text-right">{fmt(sale.sale_price)}</td>
                      <td className={`py-2 px-3 font-mono-data text-xs text-right font-bold ${sale.profit >= 0 ? "text-[#00963E]" : "text-[#E3000B]"}`}>{fmt(sale.profit)}</td>
                    </tr>
                  ))}
                </Table>
                {data.sales.length > 30 && <div className="text-xs text-zinc-500 mt-2">… und {data.sales.length - 30} weitere</div>}
              </Section>
            )}

            {data?.expenses?.length > 0 && (
              <Section title={`Allgemeine Ausgaben (${data.expenses.length})`}>
                <Table headers={["Datum", "Bezeichnung", "Kategorie", "Betrag"]}>
                  {data.expenses.map((e, i) => (
                    <tr key={i} className="border-b border-zinc-100">
                      <td className="py-2 px-3 font-mono-data text-xs">{e.date || "—"}</td>
                      <td className="py-2 px-3 text-sm">{e.label}</td>
                      <td className="py-2 px-3 text-xs">{e.category}</td>
                      <td className="py-2 px-3 font-mono-data text-xs text-right font-bold text-[#E3000B]">−{fmt(e.amount)}</td>
                    </tr>
                  ))}
                </Table>
              </Section>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function ReportStat({ label, value, color }) {
  return (
    <div className="border border-zinc-200 p-3">
      <div className="font-mono-data text-[9px] uppercase tracking-[0.2em] text-zinc-500">{label}</div>
      <div className="font-mono-data text-xl font-bold mt-1" style={color ? { color } : {}}>{value}</div>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <div>
      <h3 className="font-display text-base uppercase tracking-tight mb-2 border-b border-zinc-200 pb-2">{title}</h3>
      {children}
    </div>
  );
}

function Table({ headers, children }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <thead>
          <tr className="bg-zinc-50 border-b-2 border-zinc-200 text-[10px] font-bold uppercase tracking-wider text-zinc-700">
            {headers.map((h, i) => <th key={i} className={`py-2 px-3 ${i >= headers.length - 3 ? "text-right" : "text-left"}`}>{h}</th>)}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
