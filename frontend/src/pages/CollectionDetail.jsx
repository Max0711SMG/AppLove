import React, { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { ArrowLeft, Plus, ImageOff } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import StatusBadge from "@/components/StatusBadge";
import { getCollection, listMinifigures, updateMinifigure, fileUrl } from "@/lib/api";
import { fmt } from "@/components/StatCard";
import { t } from "@/lib/i18n";
import { toast } from "sonner";

export default function CollectionDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [collection, setCollection] = useState(null);
  const [figures, setFigures] = useState([]);
  const [available, setAvailable] = useState([]);
  const [showPicker, setShowPicker] = useState(false);

  const refresh = () => {
    listMinifigures({ collection_id: id, is_draft: false }).then(setFigures).catch(() => {});
    listMinifigures({ is_draft: false }).then((all) => setAvailable(all.filter((f) => !f.collection_id))).catch(() => {});
  };

  useEffect(() => {
    getCollection(id).then(setCollection).catch(() => navigate("/collections"));
    refresh();
    // eslint-disable-next-line
  }, [id]);

  const addFigure = async (figId) => {
    try {
      await updateMinifigure(figId, { collection_id: id });
      toast.success("Zur Sammlung hinzugefügt");
      refresh();
    } catch { toast.error(t.common.saveFailed); }
  };

  const removeFigure = async (figId) => {
    try {
      await updateMinifigure(figId, { collection_id: null });
      toast.success("Aus Sammlung entfernt");
      refresh();
    } catch { toast.error(t.common.saveFailed); }
  };

  if (!collection) return <div className="p-10 text-sm text-zinc-500">{t.common.loading}</div>;

  const sold = figures.filter((f) => f.status === "sold");
  const revenue = sold.reduce((s, f) => s + Number(f.sale_price || 0), 0);
  const profit = revenue - Number(collection.purchase_price || 0);

  return (
    <div data-testid="collection-detail-page">
      <PageHeader
        overline={`Sammlung / ${collection.name}`}
        title={collection.name}
        subtitle={collection.description}
        right={
          <Link to="/collections" className="border border-zinc-200 text-zinc-900 px-4 py-2.5 text-xs font-bold uppercase tracking-wider hover:border-zinc-950 transition-colors flex items-center gap-2">
            <ArrowLeft className="w-3.5 h-3.5" /> {t.common.back}
          </Link>
        }
      />

      <div className="px-4 sm:px-6 md:px-10 py-6 sm:py-8 space-y-5">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          <Stat label="Figuren" value={figures.length} accent="#09090B" />
          <Stat label="Einkauf" value={fmt(collection.purchase_price || 0)} accent="#09090B" />
          <Stat label="Verkauft" value={fmt(revenue)} accent="#0055BF" />
          <Stat label="Verkäufe" value={sold.length} accent="#E3000B" />
          <Stat label="Gewinn" value={fmt(profit)} accent="#00963E" color={profit >= 0 ? "#00963E" : "#E3000B"} />
        </div>

        {(collection.purchase_date || collection.purchase_platform) && (
          <div className="border border-zinc-200 bg-white p-4 flex flex-wrap gap-6 text-xs">
            {collection.purchase_date && (
              <div>
                <span className="font-mono-data text-[10px] uppercase tracking-wider text-zinc-500">Einkaufsdatum: </span>
                <span className="font-mono-data font-bold">{collection.purchase_date}</span>
              </div>
            )}
            {collection.purchase_platform && (
              <div>
                <span className="font-mono-data text-[10px] uppercase tracking-wider text-zinc-500">Plattform: </span>
                <span className="font-bold">{collection.purchase_platform}</span>
              </div>
            )}
          </div>
        )}

        <div className="border border-zinc-200 bg-white">
          <div className="p-4 border-b border-zinc-100 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-lg uppercase tracking-tight">{t.collections.figures} ({figures.length})</h3>
            <button onClick={() => setShowPicker((p) => !p)} data-testid="add-figure-to-collection-btn"
              className="bg-zinc-950 text-white px-4 py-2 text-xs font-bold uppercase tracking-wider hover:bg-zinc-800 flex items-center gap-2">
              <Plus className="w-3.5 h-3.5" /> {t.collections.addFigToCol}
            </button>
          </div>

          {showPicker && (
            <div className="border-b border-zinc-100 p-4 bg-zinc-50">
              {available.length === 0 ? (
                <div className="text-xs text-zinc-500 text-center py-4">Alle Figuren sind bereits einer Sammlung zugeordnet.</div>
              ) : (
                <div className="max-h-80 overflow-y-auto divide-y divide-zinc-100 bg-white border border-zinc-200">
                  {available.map((f) => (
                    <button key={f.id} onClick={() => addFigure(f.id)} className="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-zinc-50">
                      <div className="w-10 h-10 bg-zinc-100 border border-zinc-200 shrink-0">
                        {f.images?.[0] && <img src={fileUrl(f.images[0])} alt="" className="w-full h-full object-cover" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-bold truncate">{f.name}</div>
                        <div className="font-mono-data text-[10px] text-zinc-500 uppercase tracking-wider">{f.serial_number} · {f.theme || "—"}</div>
                      </div>
                      <StatusBadge status={f.status} />
                      <Plus className="w-4 h-4 text-zinc-400" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {figures.length === 0 ? (
            <div className="p-12 text-center text-sm text-zinc-500">{t.collections.noFigs}</div>
          ) : (
            <div className="divide-y divide-zinc-100">
              {figures.map((m) => (
                <div key={m.id} className="flex items-center hover:bg-zinc-50 transition-colors">
                  <Link to={`/inventory/${m.id}`} className="flex items-center flex-1 min-w-0">
                    <div className="w-16 h-16 bg-zinc-100 border-r border-zinc-100 shrink-0 overflow-hidden">
                      {m.images?.[0] ? (
                        <img src={fileUrl(m.images[0])} alt={m.name} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center"><ImageOff className="w-4 h-4 text-zinc-300" /></div>
                      )}
                    </div>
                    <div className="px-4 py-2 flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <div className="font-mono-data text-[10px] text-zinc-500 uppercase tracking-wider">{m.serial_number}</div>
                        <StatusBadge status={m.status} />
                      </div>
                      <div className="font-bold text-sm truncate">{m.name}</div>
                    </div>
                    <div className="hidden sm:block px-4 text-right w-28">
                      <div className="font-mono-data text-[9px] uppercase text-zinc-400">{m.status === "sold" ? "Verkauft" : "—"}</div>
                      <div className="font-mono-data text-sm font-bold">{m.sale_price ? fmt(m.sale_price) : "—"}</div>
                    </div>
                  </Link>
                  <button onClick={() => removeFigure(m.id)} className="px-3 py-2 text-[#E3000B] text-xs font-bold uppercase tracking-wider hover:bg-red-50 transition-colors">
                    Entfernen
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, accent, color }) {
  return (
    <div className="border border-zinc-200 bg-white p-5 relative">
      <span className="absolute top-0 left-0 w-1 h-full" style={{ background: accent }}></span>
      <div className="font-mono-data text-[9px] uppercase tracking-[0.22em] text-zinc-500 pl-1">{label}</div>
      <div className="font-mono-data text-2xl font-bold mt-2 pl-1" style={color ? { color } : {}}>{value}</div>
    </div>
  );
}
