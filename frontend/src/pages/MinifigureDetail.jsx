import React, { useEffect, useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Edit3, Trash2, ImageOff } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import StatusBadge from "@/components/StatusBadge";
import ConfirmDialog from "@/components/ConfirmDialog";
import { getMinifigure, deleteMinifigure, fileUrl } from "@/lib/api";
import { fmt } from "@/components/StatCard";
import { t } from "@/lib/i18n";
import { toast } from "sonner";

export default function MinifigureDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [m, setM] = useState(null);
  const [active, setActive] = useState(0);
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    getMinifigure(id).then(setM).catch(() => navigate("/inventory"));
  }, [id, navigate]);

  if (!m) return <div className="p-10 text-sm text-zinc-500">{t.common.loading}</div>;

  const handleDelete = async () => {
    try {
      await deleteMinifigure(id);
      toast.success(`${m.name} ${t.common.deleted.toLowerCase()}`);
      navigate("/inventory");
    } catch {
      toast.error(t.common.deleteFailed);
    }
  };

  return (
    <div data-testid="minifigure-detail-page">
      <PageHeader
        overline={`SKU / ${m.sku}`}
        title={m.name}
        subtitle={m.theme}
        right={
          <div className="flex gap-2 w-full sm:w-auto">
            <Link to="/inventory" className="flex-1 sm:flex-none border border-zinc-200 text-zinc-900 px-3 sm:px-4 py-2.5 text-xs font-bold uppercase tracking-wider hover:border-zinc-950 transition-colors flex items-center justify-center gap-2">
              <ArrowLeft className="w-3.5 h-3.5" /> <span className="hidden sm:inline">{t.common.back}</span>
            </Link>
            <Link to={`/inventory/${id}/edit`} className="flex-1 sm:flex-none border border-zinc-200 text-zinc-900 px-3 sm:px-4 py-2.5 text-xs font-bold uppercase tracking-wider hover:border-zinc-950 transition-colors flex items-center justify-center gap-2">
              <Edit3 className="w-3.5 h-3.5" /> {t.common.edit}
            </Link>
            <button onClick={() => setConfirmOpen(true)} data-testid="detail-delete-btn" className="flex-1 sm:flex-none bg-[#E3000B] text-white px-3 sm:px-4 py-2.5 text-xs font-bold uppercase tracking-wider hover:bg-red-800 transition-colors flex items-center justify-center gap-2">
              <Trash2 className="w-3.5 h-3.5" /> <span className="hidden sm:inline">{t.common.delete}</span>
            </button>
          </div>
        }
      />

      <div className="px-4 sm:px-6 md:px-10 py-6 sm:py-8 grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-3">
          <div className="aspect-square border border-zinc-200 bg-white overflow-hidden">
            {m.images && m.images.length > 0 ? (
              <img src={fileUrl(m.images[active])} alt={m.name} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-zinc-50 to-zinc-100">
                <ImageOff className="w-16 h-16 text-zinc-300" strokeWidth={1} />
              </div>
            )}
          </div>
          {m.images && m.images.length > 1 && (
            <div className="grid grid-cols-6 gap-2">
              {m.images.map((p, i) => (
                <button key={p} onClick={() => setActive(i)} className={`aspect-square border ${active === i ? "border-zinc-950" : "border-zinc-200 hover:border-zinc-500"}`}>
                  <img src={fileUrl(p)} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <StatusBadge status={m.status} />
            {m.condition && (
              <span className="inline-flex items-center px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider border border-zinc-200 text-zinc-700 bg-white">
                {m.condition}
              </span>
            )}
          </div>

          <Block title={t.detail.sec.ident} code="01">
            <Row label={t.detail.sku} value={m.sku} mono />
            <Row label={t.detail.setId} value={m.set_id || "—"} mono />
            <Row label={t.detail.theme} value={m.theme || "—"} />
          </Block>

          <Block title={t.detail.sec.purchase} code="02">
            <Row label={t.detail.cost} value={fmt(m.purchase_price)} mono />
            <Row label={t.detail.date} value={m.purchase_date || "—"} mono />
            <Row label={t.detail.platform} value={m.purchase_platform || "—"} />
            <Row label={t.detail.seller} value={m.seller || "—"} />
          </Block>

          <Block title={t.detail.sec.extras} code="03">
            {m.extras && m.extras.length > 0 ? (
              <>
                {m.extras.map((e, i) => (
                  <Row key={i} label={e.label || "—"} value={fmt(e.amount)} mono />
                ))}
                <div className="pt-2 mt-1 border-t border-zinc-200">
                  <Row label={t.detail.extrasTotal} value={fmt(m.extras_total)} mono bold />
                </div>
              </>
            ) : (
              <div className="text-xs text-zinc-500">{t.detail.noExtras}</div>
            )}
          </Block>

          <Block title={t.detail.sec.sale} code="04">
            <Row label={t.detail.price} value={m.sale_price !== null && m.sale_price !== undefined ? fmt(m.sale_price) : "—"} mono />
            <Row label={t.detail.date} value={m.sale_date || "—"} mono />
            <Row label={t.detail.platform} value={m.sale_platform || "—"} />
            <Row label={t.detail.buyer} value={m.buyer || "—"} />
            <div className="pt-2 mt-1 border-t border-zinc-200">
              <Row label={t.detail.profit} value={m.profit !== null && m.profit !== undefined ? fmt(m.profit) : "—"} mono bold accent={m.profit !== null && m.profit !== undefined ? (m.profit >= 0 ? "#00963E" : "#E3000B") : null} />
            </div>
          </Block>

          {m.notes && (
            <Block title={t.detail.sec.notes} code="05">
              <p className="text-sm text-zinc-700 leading-relaxed whitespace-pre-wrap">{m.notes}</p>
            </Block>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Figur löschen?"
        description={`"${m.name}" (${m.sku}) wird unwiderruflich entfernt.`}
        confirmLabel="Endgültig löschen"
        onConfirm={handleDelete}
        testid="detail-delete-dialog"
      />
    </div>
  );
}

function Block({ title, code, children }) {
  return (
    <div className="border border-zinc-200 bg-white">
      <div className="border-b border-zinc-100 px-4 py-3 flex items-center gap-3">
        <span className="font-mono-data text-[10px] uppercase tracking-[0.22em] text-zinc-400">/ {code}</span>
        <h3 className="font-display text-base uppercase tracking-tight">{title}</h3>
      </div>
      <div className="p-4 space-y-2.5">{children}</div>
    </div>
  );
}

function Row({ label, value, mono, accent, bold }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="font-mono-data text-[10px] uppercase tracking-[0.15em] text-zinc-500">{label}</span>
      <span className={`${mono ? "font-mono-data" : ""} text-sm ${bold ? "font-bold" : "font-medium"}`} style={accent ? { color: accent } : {}}>{value}</span>
    </div>
  );
}
