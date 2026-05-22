import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, FolderKanban } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import ConfirmDialog from "@/components/ConfirmDialog";
import { listCollections, createCollection, deleteCollection, uploadImage, fileUrl } from "@/lib/api";
import { fmt } from "@/components/StatCard";
import { t, PLATFORMS } from "@/lib/i18n";
import { toast } from "sonner";

const emptyForm = { name: "", description: "", image: null, purchase_price: "", purchase_date: "", purchase_platform: "" };

export default function Collections() {
  const [items, setItems] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const fetchAll = () => listCollections().then(setItems).catch(() => {});
  useEffect(() => { fetchAll(); }, []);

  const onUpload = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setUploading(true);
    try {
      const res = await uploadImage(f);
      setForm((p) => ({ ...p, image: res.path }));
    } catch { toast.error(t.common.uploadFailed); }
    finally { setUploading(false); e.target.value = ""; }
  };

  const onSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) { toast.error("Name ist erforderlich"); return; }
    setSaving(true);
    try {
      await createCollection({
        name: form.name.trim(),
        description: form.description,
        image: form.image,
        purchase_price: parseFloat(form.purchase_price) || 0,
        purchase_date: form.purchase_date || null,
        purchase_platform: form.purchase_platform || null,
      });
      toast.success("Sammlung angelegt");
      setForm(emptyForm);
      setShowForm(false);
      fetchAll();
    } catch { toast.error(t.common.saveFailed); }
    finally { setSaving(false); }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteCollection(deleteTarget.id);
      toast.success("Sammlung gelöscht");
      setDeleteTarget(null);
      fetchAll();
    } catch { toast.error(t.common.deleteFailed); }
  };

  return (
    <div data-testid="collections-page">
      <PageHeader
        overline={t.collections.overline}
        title={t.collections.title}
        subtitle={t.collections.subtitle}
        right={
          <button onClick={() => setShowForm((s) => !s)} data-testid="collections-add-btn"
            className="bg-zinc-950 text-white px-5 py-2.5 text-xs font-bold uppercase tracking-wider hover:bg-zinc-800 transition-colors flex items-center gap-2">
            <Plus className="w-3.5 h-3.5" /> {t.collections.addBtn}
          </button>
        }
      />

      <div className="px-4 sm:px-6 md:px-10 py-6 sm:py-8 space-y-5">
        {showForm && (
          <form onSubmit={onSave} className="border border-zinc-200 bg-white p-5 space-y-4" data-testid="collection-form">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="block">
                <span className="block text-[10px] font-bold uppercase tracking-[0.15em] text-zinc-900 mb-1.5">{t.collections.name}</span>
                <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={t.collections.namePh}
                  className="border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm w-full focus:outline-none focus:border-zinc-950"
                  data-testid="collection-name-input" />
              </label>
              <label className="block">
                <span className="block text-[10px] font-bold uppercase tracking-[0.15em] text-zinc-900 mb-1.5">Cover-Bild</span>
                <div className="flex items-center gap-2">
                  {form.image && <img src={fileUrl(form.image)} alt="" className="w-12 h-12 object-cover border border-zinc-200" />}
                  <label className="border border-zinc-200 hover:border-zinc-950 px-3 py-2 text-[11px] font-bold uppercase tracking-wider cursor-pointer">
                    {uploading ? t.form.uploading : (form.image ? "Ändern" : t.form.upload)}
                    <input type="file" accept="image/*" className="hidden" onChange={onUpload} disabled={uploading} />
                  </label>
                </div>
              </label>
              <label className="block">
                <span className="block text-[10px] font-bold uppercase tracking-[0.15em] text-zinc-900 mb-1.5">Einkaufspreis (€) *</span>
                <input type="number" step="0.01" required value={form.purchase_price} onChange={(e) => setForm({ ...form, purchase_price: e.target.value })}
                  className="border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm w-full focus:outline-none focus:border-zinc-950"
                  data-testid="collection-purchase-price" />
              </label>
              <label className="block">
                <span className="block text-[10px] font-bold uppercase tracking-[0.15em] text-zinc-900 mb-1.5">Einkaufsdatum</span>
                <input type="date" value={form.purchase_date} onChange={(e) => setForm({ ...form, purchase_date: e.target.value })}
                  className="border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm w-full focus:outline-none focus:border-zinc-950" />
              </label>
              <label className="block md:col-span-2">
                <span className="block text-[10px] font-bold uppercase tracking-[0.15em] text-zinc-900 mb-1.5">Plattform Einkauf</span>
                <select value={form.purchase_platform} onChange={(e) => setForm({ ...form, purchase_platform: e.target.value })}
                  className="border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm w-full focus:outline-none focus:border-zinc-950">
                  <option value="">—</option>
                  {PLATFORMS.map((p) => <option key={p}>{p}</option>)}
                </select>
              </label>
            </div>
            <label className="block">
              <span className="block text-[10px] font-bold uppercase tracking-[0.15em] text-zinc-900 mb-1.5">{t.collections.description}</span>
              <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder={t.collections.descPh}
                className="border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm w-full focus:outline-none focus:border-zinc-950" />
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowForm(false)} className="border border-zinc-200 px-4 py-2.5 text-xs font-bold uppercase tracking-wider hover:border-zinc-950">
                {t.common.cancel}
              </button>
              <button type="submit" disabled={saving} data-testid="collection-save-btn" className="bg-zinc-950 text-white px-5 py-2.5 text-xs font-bold uppercase tracking-wider hover:bg-zinc-800 disabled:opacity-50">
                {t.collections.save}
              </button>
            </div>
          </form>
        )}

        {items.length === 0 ? (
          <div className="border border-dashed border-zinc-300 p-16 text-center bg-white">
            <FolderKanban className="w-10 h-10 text-zinc-300 mx-auto mb-3" strokeWidth={1.25} />
            <div className="font-display text-xl uppercase">{t.collections.empty}</div>
            <p className="text-sm text-zinc-500 mt-2">{t.collections.emptyHint}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {items.map((c) => (
              <div key={c.id} className="border border-zinc-200 bg-white hover:border-zinc-950 transition-colors group" data-testid={`collection-${c.id}`}>
                <Link to={`/collections/${c.id}`} className="block">
                  <div className="aspect-[2/1] bg-zinc-100 overflow-hidden relative">
                    {c.image ? (
                      <img src={fileUrl(c.image)} alt={c.name} className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-zinc-50 to-zinc-100">
                        <FolderKanban className="w-12 h-12 text-zinc-300" strokeWidth={1.25} />
                      </div>
                    )}
                  </div>
                  <div className="p-4">
                    <div className="font-bold text-base text-zinc-950 group-hover:text-[#E3000B]">{c.name}</div>
                    {c.description && <p className="text-xs text-zinc-500 mt-1 line-clamp-2">{c.description}</p>}
                    <div className="grid grid-cols-4 gap-2 mt-3 pt-3 border-t border-zinc-100 text-center">
                      <Stat label="Gesamt" value={c.figure_count} />
                      <Stat label="Lager" value={c.in_stock_count} />
                      <Stat label="Verk." value={c.sold_count} />
                      <Stat label="Gal." value={c.gallery_count} />
                    </div>
                    <div className="grid grid-cols-3 gap-1 mt-3 pt-3 border-t border-zinc-100">
                      <div>
                        <div className="font-mono-data text-[9px] uppercase tracking-wider text-zinc-400">Einkauf</div>
                        <div className="font-mono-data text-sm font-bold text-zinc-950">{fmt(c.purchase_price)}</div>
                      </div>
                      <div className="text-center">
                        <div className="font-mono-data text-[9px] uppercase tracking-wider text-zinc-400">Verkauft</div>
                        <div className="font-mono-data text-sm font-bold text-[#0055BF]">{fmt(c.revenue)}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono-data text-[9px] uppercase tracking-wider text-zinc-400">Gewinn</div>
                        <div className={`font-mono-data text-sm font-bold ${c.profit >= 0 ? "text-[#00963E]" : "text-[#E3000B]"}`}>{fmt(c.profit)}</div>
                      </div>
                    </div>
                  </div>
                </Link>
                <div className="border-t border-zinc-100 p-2 flex gap-1">
                  <Link to={`/collections/${c.id}`} className="flex-1 border border-zinc-200 hover:border-zinc-950 py-1.5 text-[10px] font-bold uppercase tracking-wider text-center transition-colors">
                    Öffnen
                  </Link>
                  <button onClick={() => setDeleteTarget(c)} data-testid={`collection-delete-${c.id}`}
                    className="border border-zinc-200 hover:border-[#E3000B] text-[#E3000B] py-1.5 px-3 text-[10px] font-bold uppercase tracking-wider transition-colors">
                    ✕
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title={t.collections.confirmDelete}
        description={t.collections.confirmDeleteHint + (deleteTarget ? ` ("${deleteTarget.name}")` : "")}
        confirmLabel="Endgültig löschen"
        onConfirm={confirmDelete}
        testid="collection-delete-dialog"
      />
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div>
      <div className="font-mono-data text-[9px] uppercase tracking-wider text-zinc-400">{label}</div>
      <div className="font-mono-data text-sm font-bold">{value}</div>
    </div>
  );
}
