import React, { useEffect, useState, useRef, useCallback } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { ArrowLeft, Upload, X, Save, Plus, Trash2, FileText } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import { createMinifigure, updateMinifigure, getMinifigure, uploadImage, fileUrl, listCollections } from "@/lib/api";
import { t, CONDITIONS, PLATFORMS } from "@/lib/i18n";
import { fmt } from "@/components/StatCard";
import { toast } from "sonner";

const empty = {
  serial_number: "",
  name: "",
  theme: "",
  condition: "Gebraucht - Top",
  purchase_price: "",
  purchase_date: "",
  purchase_platform: "",
  estimated_value: "",
  sale_price: "",
  sale_date: "",
  sale_platform: "",
  status: "in_stock",
  notes: "",
  images: [],
  extras: [],
  collection_id: "",
  is_draft: false,
};

const AUTOSAVE_KEY = "studsale-draft-form";

export default function MinifigureForm() {
  const { id } = useParams();
  const editing = !!id;
  const navigate = useNavigate();
  const [form, setForm] = useState(empty);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [collections, setCollections] = useState([]);
  const [autoSavedAt, setAutoSavedAt] = useState(null);
  const autoSaveTimer = useRef(null);

  // Load existing or restore autosave
  useEffect(() => {
    listCollections().then(setCollections).catch(() => {});
    if (editing) {
      getMinifigure(id).then((d) => {
        setForm({
          ...empty, ...d,
          purchase_price: d.purchase_price ?? "",
          sale_price: d.sale_price ?? "",
          estimated_value: d.estimated_value ?? "",
          purchase_date: d.purchase_date ?? "",
          sale_date: d.sale_date ?? "",
          notes: d.notes ?? "",
          theme: d.theme ?? "",
          purchase_platform: d.purchase_platform ?? "",
          sale_platform: d.sale_platform ?? "",
          images: d.images ?? [],
          extras: d.extras ?? [],
          collection_id: d.collection_id ?? "",
        });
      });
    } else {
      // restore autosave
      try {
        const raw = localStorage.getItem(AUTOSAVE_KEY);
        if (raw) {
          const data = JSON.parse(raw);
          if (data && (data.name || data.serial_number)) {
            setForm({ ...empty, ...data });
            toast.info("Entwurf wiederhergestellt", { duration: 2000 });
          }
        }
      } catch {}
    }
  }, [id, editing]);

  // Auto-save to localStorage (only when creating new, not editing)
  useEffect(() => {
    if (editing) return;
    if (!form.name && !form.serial_number) return;
    if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
    autoSaveTimer.current = setTimeout(() => {
      try {
        localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(form));
        setAutoSavedAt(new Date());
      } catch {}
    }, 1500);
    return () => clearTimeout(autoSaveTimer.current);
  }, [form, editing]);

  const update = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const handleUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploading(true);
    try {
      const paths = [];
      for (const f of files) {
        const res = await uploadImage(f);
        paths.push(res.path);
      }
      setForm((prev) => ({ ...prev, images: [...prev.images, ...paths] }));
      toast.success(`${paths.length} ${t.common.uploaded}`);
    } catch {
      toast.error(t.common.uploadFailed);
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const removeImage = (p) => setForm((f) => ({ ...f, images: f.images.filter((x) => x !== p) }));

  const addExtra = () => setForm((f) => ({ ...f, extras: [...f.extras, { label: "", amount: "" }] }));
  const updateExtra = (i, key, v) => setForm((f) => ({ ...f, extras: f.extras.map((e, idx) => (idx === i ? { ...e, [key]: v } : e)) }));
  const removeExtra = (i) => setForm((f) => ({ ...f, extras: f.extras.filter((_, idx) => idx !== i) }));

  const extrasTotal = form.extras.reduce((s, e) => s + (parseFloat(e.amount) || 0), 0);

  const buildPayload = (isDraft) => ({
    ...form,
    purchase_price: parseFloat(form.purchase_price) || 0,
    sale_price: form.sale_price === "" ? null : parseFloat(form.sale_price),
    estimated_value: parseFloat(form.estimated_value) || 0,
    collection_id: form.collection_id || null,
    is_draft: isDraft,
    extras: form.extras
      .filter((e) => e.label.trim() || parseFloat(e.amount) > 0)
      .map((e) => ({ label: e.label.trim(), amount: parseFloat(e.amount) || 0 })),
  });

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!form.serial_number.trim() || !form.name.trim()) {
      toast.error(t.common.requiredFields);
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await updateMinifigure(id, buildPayload(false));
        toast.success(t.common.updated);
      } else {
        await createMinifigure(buildPayload(false));
        toast.success(t.common.added);
        localStorage.removeItem(AUTOSAVE_KEY);
      }
      navigate("/inventory");
    } catch {
      toast.error(t.common.saveFailed);
    } finally {
      setSaving(false);
    }
  };

  const onSaveDraft = useCallback(async () => {
    if (!form.serial_number.trim() && !form.name.trim()) {
      toast.error("Mindestens Seriennummer oder Name angeben");
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await updateMinifigure(id, buildPayload(true));
      } else {
        await createMinifigure({
          ...buildPayload(true),
          serial_number: form.serial_number.trim() || `DRAFT-${Date.now()}`,
          name: form.name.trim() || "Unbenannter Entwurf",
        });
        localStorage.removeItem(AUTOSAVE_KEY);
      }
      toast.success(t.common.draftSaved);
      navigate("/drafts");
    } catch {
      toast.error(t.common.saveFailed);
    } finally {
      setSaving(false);
    }
    // eslint-disable-next-line
  }, [form, editing, id, navigate]);

  return (
    <div data-testid="minifigure-form-page">
      <PageHeader
        overline={editing ? t.form.overlineEdit : t.form.overlineNew}
        title={editing ? t.form.edit : t.form.new}
        right={
          <Link to="/inventory"
            className="border border-zinc-200 text-zinc-900 px-4 py-2.5 text-xs font-bold uppercase tracking-wider hover:border-zinc-950 transition-colors flex items-center gap-2"
            data-testid="form-back-btn">
            <ArrowLeft className="w-3.5 h-3.5" /> {t.common.back}
          </Link>
        }
      />

      <form onSubmit={onSubmit} className="px-4 sm:px-6 md:px-10 py-6 sm:py-8 space-y-6 max-w-5xl">
        <Section title={t.form.sec.ident} code="01">
          <Grid>
            <Field label={t.form.serial} testid="form-serial">
              <input required value={form.serial_number} onChange={(e) => update("serial_number", e.target.value)} className={inputCls} placeholder={t.form.serialPh} data-testid="form-serial-input" />
            </Field>
            <Field label={t.form.name} testid="form-name">
              <input required value={form.name} onChange={(e) => update("name", e.target.value)} className={inputCls} placeholder={t.form.namePh} data-testid="form-name-input" />
            </Field>
            <Field label={t.form.theme}>
              <input value={form.theme} onChange={(e) => update("theme", e.target.value)} className={inputCls} placeholder={t.form.themePh} />
            </Field>
            <Field label={t.form.condition}>
              <select value={form.condition} onChange={(e) => update("condition", e.target.value)} className={inputCls}>
                {CONDITIONS.map((c) => <option key={c}>{c}</option>)}
              </select>
            </Field>
            <Field label={t.form.status}>
              <select value={form.status} onChange={(e) => update("status", e.target.value)} className={inputCls} data-testid="form-status">
                <option value="in_stock">{t.common.inStock}</option>
                <option value="sold">{t.common.sold}</option>
                <option value="gallery">{t.common.gallery}</option>
              </select>
            </Field>
            <Field label={t.form.collection}>
              <select value={form.collection_id || ""} onChange={(e) => update("collection_id", e.target.value)} className={inputCls} data-testid="form-collection">
                <option value="">{t.form.collectionNone}</option>
                {collections.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
          </Grid>
        </Section>

        {!form.collection_id && (
          <Section title={t.form.sec.purchase} code="02" hint="Wenn die Figur Teil einer Sammlung ist, lass diese Felder leer — der Einkauf wird auf Sammlungs-Ebene erfasst.">
            <Grid>
              <Field label={t.form.purchasePrice}>
                <input type="number" step="0.01" value={form.purchase_price} onChange={(e) => update("purchase_price", e.target.value)} className={inputCls} data-testid="form-purchase-price" />
              </Field>
              <Field label={t.form.purchaseDate}>
                <input type="date" value={form.purchase_date} onChange={(e) => update("purchase_date", e.target.value)} className={inputCls} />
              </Field>
              <Field label={t.form.boughtFrom}>
                <select value={form.purchase_platform} onChange={(e) => update("purchase_platform", e.target.value)} className={inputCls}>
                  <option value="">—</option>
                  {PLATFORMS.map((p) => <option key={p}>{p}</option>)}
                </select>
              </Field>
            </Grid>
          </Section>
        )}

        {form.collection_id && (
          <div className="border border-zinc-200 bg-blue-50 p-4 flex items-start gap-3">
            <div className="w-1 self-stretch bg-[#0055BF]"></div>
            <div>
              <div className="font-mono-data text-[10px] uppercase tracking-[0.2em] text-[#0055BF] mb-1">Sammlung gewählt</div>
              <p className="text-xs text-zinc-700 leading-relaxed">Der Einkaufspreis wird auf Sammlungs-Ebene erfasst (nicht hier). Gib unten optional einen <strong>geschätzten Marktwert</strong> an, damit diese Figur korrekt im Bestandswert auftaucht.</p>
            </div>
          </div>
        )}

        <Section title="Bestandswert-Schätzung" code="02b" hint="Geschätzter Marktwert dieser Figur. Wird im Bestandswert (Lagerwert) angezeigt, solange die Figur im Bestand ist.">
          <Grid>
            <Field label="Geschätzter Wert (€)">
              <input type="number" step="0.01" min="0" value={form.estimated_value} onChange={(e) => update("estimated_value", e.target.value)} className={inputCls} data-testid="form-estimated-value" placeholder="z. B. 40.00" />
            </Field>
          </Grid>
        </Section>

        <Section title={t.form.sec.extras} code="03" hint={t.form.extrasHint}>
          <div className="space-y-2" data-testid="form-extras">
            {form.extras.map((ex, i) => (
              <div key={i} className="flex flex-wrap items-end gap-2 border-b border-zinc-100 pb-2 last:border-0 last:pb-0">
                <div className="flex-1 min-w-[180px]">
                  <span className="block text-[10px] font-bold uppercase tracking-[0.15em] text-zinc-700 mb-1">{t.form.extraLabel}</span>
                  <input value={ex.label} onChange={(e) => updateExtra(i, "label", e.target.value)} className={inputCls} placeholder="z. B. Versand" data-testid={`form-extra-label-${i}`} />
                </div>
                <div className="w-28">
                  <span className="block text-[10px] font-bold uppercase tracking-[0.15em] text-zinc-700 mb-1">{t.form.extraAmount}</span>
                  <input type="number" step="0.01" min="0" value={ex.amount} onChange={(e) => updateExtra(i, "amount", e.target.value)} className={`${inputCls} font-mono-data`} data-testid={`form-extra-amount-${i}`} />
                </div>
                <button type="button" onClick={() => removeExtra(i)} data-testid={`form-extra-remove-${i}`} className="border border-zinc-200 text-zinc-700 hover:border-[#E3000B] hover:text-[#E3000B] px-3 py-2 transition-colors">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
            <div className="flex items-center justify-between pt-2">
              <button type="button" onClick={addExtra} data-testid="form-extra-add" className="inline-flex items-center gap-2 border border-zinc-200 text-zinc-900 px-3 py-2 text-[11px] font-bold uppercase tracking-wider hover:border-zinc-950 transition-colors">
                <Plus className="w-3.5 h-3.5" /> {t.form.extraAdd}
              </button>
              <div className="flex items-baseline gap-3 font-mono-data">
                <span className="text-[10px] uppercase tracking-[0.2em] text-zinc-500">{t.form.extrasTotal}</span>
                <span className="text-base font-bold text-zinc-950">{fmt(extrasTotal)}</span>
              </div>
            </div>
          </div>
        </Section>

        <Section title={t.form.sec.sale} code="04">
          <Grid>
            <Field label={t.form.salePrice}>
              <input type="number" step="0.01" value={form.sale_price} onChange={(e) => update("sale_price", e.target.value)} className={inputCls} data-testid="form-sale-price" />
            </Field>
            <Field label={t.form.saleDate}>
              <input type="date" value={form.sale_date} onChange={(e) => update("sale_date", e.target.value)} className={inputCls} />
            </Field>
            <Field label={t.form.soldOn}>
              <select value={form.sale_platform} onChange={(e) => update("sale_platform", e.target.value)} className={inputCls}>
                <option value="">—</option>
                {PLATFORMS.map((p) => <option key={p}>{p}</option>)}
              </select>
            </Field>
          </Grid>
        </Section>

        <Section title={t.form.sec.notes} code="05">
          <textarea value={form.notes} onChange={(e) => update("notes", e.target.value)} rows={4} className={`${inputCls} font-sans`} placeholder={t.form.notesPh} data-testid="form-notes" />
        </Section>

        <Section title={t.form.sec.photos} code="06">
          <div className="flex flex-wrap gap-3">
            {form.images.map((p) => (
              <div key={p} className="relative w-28 h-28 border border-zinc-200 bg-zinc-50">
                <img src={fileUrl(p)} alt="" className="w-full h-full object-cover" />
                <button type="button" onClick={() => removeImage(p)} className="absolute -top-2 -right-2 bg-[#E3000B] text-white w-6 h-6 flex items-center justify-center hover:bg-red-800">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
            <label data-testid="form-upload-image" className="w-28 h-28 border border-dashed border-zinc-300 flex flex-col items-center justify-center cursor-pointer hover:border-zinc-950 transition-colors bg-white">
              <Upload className="w-5 h-5 text-zinc-500 mb-1" strokeWidth={1.5} />
              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-600">
                {uploading ? t.form.uploading : t.form.upload}
              </span>
              <input type="file" accept="image/*" multiple className="hidden" onChange={handleUpload} disabled={uploading} />
            </label>
          </div>
        </Section>

        <div className="flex flex-wrap justify-between items-center gap-3 pt-4 border-t border-zinc-200">
          {!editing && autoSavedAt && (
            <div className="font-mono-data text-[10px] uppercase tracking-wider text-zinc-500 flex items-center gap-2">
              <span className="w-2 h-2 bg-[#00963E] rounded-full"></span> {t.common.autoSaved} · {autoSavedAt.toLocaleTimeString("de-DE")}
            </div>
          )}
          <div className="flex flex-wrap gap-2 ml-auto">
            <Link to="/inventory" className="border border-zinc-200 text-zinc-900 px-4 py-2.5 text-xs font-bold uppercase tracking-wider hover:border-zinc-950 transition-colors">
              {t.common.cancel}
            </Link>
            <button type="button" onClick={onSaveDraft} disabled={saving} data-testid="form-save-draft-btn"
              className="border border-zinc-200 text-zinc-900 px-4 py-2.5 text-xs font-bold uppercase tracking-wider hover:border-zinc-950 transition-colors flex items-center gap-2 disabled:opacity-50">
              <FileText className="w-3.5 h-3.5" /> {t.common.saveDraft}
            </button>
            <button type="submit" disabled={saving} data-testid="form-save-btn"
              className="bg-zinc-950 text-white px-5 py-2.5 text-xs font-bold uppercase tracking-wider hover:bg-zinc-800 transition-colors flex items-center gap-2 disabled:opacity-50">
              <Save className="w-3.5 h-3.5" /> {saving ? t.common.loading : editing ? t.form.saveEdit : t.form.saveNew}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

const inputCls = "border border-zinc-200 bg-zinc-50 rounded-none px-3 py-2 text-sm focus:outline-none focus:border-zinc-950 focus:ring-0 transition-all w-full";

function Section({ title, code, children, hint }) {
  return (
    <div className="border border-zinc-200 bg-white">
      <div className="border-b border-zinc-100 px-5 py-3.5 flex items-center gap-3">
        <span className="font-mono-data text-[10px] uppercase tracking-[0.22em] text-zinc-400">/ {code}</span>
        <h2 className="font-display text-lg uppercase tracking-tight">{title}</h2>
      </div>
      {hint && <p className="text-xs text-zinc-500 px-5 pt-3 -mb-1">{hint}</p>}
      <div className="p-5">{children}</div>
    </div>
  );
}

function Grid({ children }) {
  return <div className="grid grid-cols-1 md:grid-cols-2 gap-4">{children}</div>;
}

function Field({ label, children, testid }) {
  return (
    <label className="block" data-testid={testid}>
      <span className="block text-[10px] font-bold uppercase tracking-[0.15em] text-zinc-900 mb-1.5">{label}</span>
      {children}
    </label>
  );
}
