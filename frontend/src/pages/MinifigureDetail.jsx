import React, { useEffect, useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Edit3, Trash2, ImageOff } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import { getMinifigure, deleteMinifigure, fileUrl } from "@/lib/api";
import { fmt } from "@/components/StatCard";
import { StatusBadge } from "@/pages/Dashboard";
import { toast } from "sonner";

export default function MinifigureDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [m, setM] = useState(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    getMinifigure(id).then(setM).catch(() => navigate("/inventory"));
  }, [id, navigate]);

  if (!m) return <div className="p-10 text-sm text-zinc-500">Loading…</div>;

  const handleDelete = async () => {
    if (!window.confirm("Delete this minifigure?")) return;
    await deleteMinifigure(id);
    toast.success("Deleted");
    navigate("/inventory");
  };

  return (
    <div data-testid="minifigure-detail-page">
      <PageHeader
        overline={`Archive / ${m.sku}`}
        title={m.name}
        subtitle={m.theme}
        right={
          <div className="flex gap-2">
            <Link to="/inventory" className="border border-zinc-200 text-zinc-900 px-4 py-2.5 text-xs font-bold uppercase tracking-wider hover:border-zinc-950 transition-colors flex items-center gap-2">
              <ArrowLeft className="w-3.5 h-3.5" /> Back
            </Link>
            <Link to={`/inventory/${id}/edit`} className="border border-zinc-200 text-zinc-900 px-4 py-2.5 text-xs font-bold uppercase tracking-wider hover:border-zinc-950 transition-colors flex items-center gap-2">
              <Edit3 className="w-3.5 h-3.5" /> Edit
            </Link>
            <button onClick={handleDelete} className="bg-[#E3000B] text-white px-4 py-2.5 text-xs font-bold uppercase tracking-wider hover:bg-red-800 transition-colors flex items-center gap-2">
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
          </div>
        }
      />

      <div className="px-6 md:px-10 py-8 grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-3">
          <div className="aspect-square border border-zinc-200 bg-white overflow-hidden">
            {m.images && m.images.length > 0 ? (
              <img src={fileUrl(m.images[active])} alt={m.name} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-zinc-50">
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

          <Block title="Identification" code="01">
            <Row label="SKU" value={m.sku} mono />
            <Row label="Set ID" value={m.set_id || "—"} mono />
            <Row label="Theme" value={m.theme || "—"} />
          </Block>

          <Block title="Purchase" code="02">
            <Row label="Cost" value={fmt(m.purchase_price)} mono />
            <Row label="Date" value={m.purchase_date || "—"} mono />
            <Row label="Platform" value={m.purchase_platform || "—"} />
            <Row label="Seller" value={m.seller || "—"} />
          </Block>

          <Block title="Sale" code="03">
            <Row label="Price" value={m.sale_price !== null && m.sale_price !== undefined ? fmt(m.sale_price) : "—"} mono />
            <Row label="Date" value={m.sale_date || "—"} mono />
            <Row label="Platform" value={m.sale_platform || "—"} />
            <Row label="Buyer" value={m.buyer || "—"} />
            <Row label="Profit" value={m.profit !== null && m.profit !== undefined ? fmt(m.profit) : "—"} mono accent={m.profit !== null && m.profit !== undefined ? (m.profit >= 0 ? "#00963E" : "#E3000B") : null} />
          </Block>

          {m.notes && (
            <Block title="Notes" code="04">
              <p className="text-sm text-zinc-700 leading-relaxed whitespace-pre-wrap">{m.notes}</p>
            </Block>
          )}
        </div>
      </div>
    </div>
  );
}

function Block({ title, code, children }) {
  return (
    <div className="border border-zinc-200 bg-white">
      <div className="border-b border-zinc-200 px-4 py-3 flex items-center gap-3">
        <span className="font-mono-data text-[10px] uppercase tracking-[0.2em] text-zinc-400">/ {code}</span>
        <h3 className="font-display text-base uppercase tracking-tight">{title}</h3>
      </div>
      <div className="p-4 space-y-2.5">{children}</div>
    </div>
  );
}

function Row({ label, value, mono, accent }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-zinc-50 pb-2 last:border-0 last:pb-0">
      <span className="font-mono-data text-[10px] uppercase tracking-[0.15em] text-zinc-500">{label}</span>
      <span className={`${mono ? "font-mono-data" : ""} text-sm font-medium`} style={accent ? { color: accent } : {}}>{value}</span>
    </div>
  );
}
