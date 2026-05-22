import React, { useEffect, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { ArrowLeft, Upload, X, Save } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import { createMinifigure, updateMinifigure, getMinifigure, uploadImage, fileUrl } from "@/lib/api";
import { toast } from "sonner";

const CONDITIONS = ["Sealed", "New", "Used - Mint", "Used - Good", "Used - Worn", "Custom"];
const PLATFORMS = ["eBay", "BrickLink", "Facebook", "Instagram", "Vinted", "Local", "Other"];

const empty = {
  sku: "",
  name: "",
  theme: "",
  set_id: "",
  condition: "Used - Mint",
  purchase_price: "",
  purchase_date: "",
  purchase_platform: "",
  seller: "",
  sale_price: "",
  sale_date: "",
  sale_platform: "",
  buyer: "",
  status: "in_stock",
  notes: "",
  images: [],
};

export default function MinifigureForm() {
  const { id } = useParams();
  const editing = !!id;
  const navigate = useNavigate();
  const [form, setForm] = useState(empty);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (editing) {
      getMinifigure(id).then((d) => {
        setForm({
          ...empty,
          ...d,
          purchase_price: d.purchase_price ?? "",
          sale_price: d.sale_price ?? "",
          purchase_date: d.purchase_date ?? "",
          sale_date: d.sale_date ?? "",
          notes: d.notes ?? "",
          theme: d.theme ?? "",
          set_id: d.set_id ?? "",
          seller: d.seller ?? "",
          buyer: d.buyer ?? "",
          purchase_platform: d.purchase_platform ?? "",
          sale_platform: d.sale_platform ?? "",
          images: d.images ?? [],
        });
      });
    }
  }, [id, editing]);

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
      toast.success(`${paths.length} image(s) uploaded`);
    } catch (err) {
      toast.error("Upload failed");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const removeImage = (path) => {
    setForm((f) => ({ ...f, images: f.images.filter((p) => p !== path) }));
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!form.sku.trim() || !form.name.trim()) {
      toast.error("SKU and Name are required");
      return;
    }
    const payload = {
      ...form,
      purchase_price: parseFloat(form.purchase_price) || 0,
      sale_price: form.sale_price === "" ? null : parseFloat(form.sale_price),
    };
    setSaving(true);
    try {
      if (editing) {
        await updateMinifigure(id, payload);
        toast.success("Updated");
      } else {
        await createMinifigure(payload);
        toast.success("Minifigure added");
      }
      navigate("/inventory");
    } catch (err) {
      toast.error("Save failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div data-testid="minifigure-form-page">
      <PageHeader
        overline={editing ? "Modify / Record" : "Create / Record"}
        title={editing ? "Edit Minifigure" : "New Minifigure"}
        right={
          <Link
            to="/inventory"
            className="border border-zinc-200 text-zinc-900 px-5 py-2.5 text-xs font-bold uppercase tracking-wider hover:border-zinc-950 transition-colors flex items-center gap-2"
            data-testid="form-back-btn"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back
          </Link>
        }
      />

      <form onSubmit={onSubmit} className="px-6 md:px-10 py-8 space-y-6 max-w-5xl">
        {/* Identity */}
        <Section title="Identification" code="01">
          <Grid>
            <Field label="SKU / Figure ID *" testid="form-sku">
              <input required value={form.sku} onChange={(e) => update("sku", e.target.value)} className={inputCls} placeholder="e.g. sw0001" />
            </Field>
            <Field label="Name *" testid="form-name">
              <input required value={form.name} onChange={(e) => update("name", e.target.value)} className={inputCls} placeholder="e.g. Stormtrooper" />
            </Field>
            <Field label="Theme">
              <input value={form.theme} onChange={(e) => update("theme", e.target.value)} className={inputCls} placeholder="Star Wars, City, Castle…" />
            </Field>
            <Field label="Set ID">
              <input value={form.set_id} onChange={(e) => update("set_id", e.target.value)} className={inputCls} placeholder="75055" />
            </Field>
            <Field label="Condition">
              <select value={form.condition} onChange={(e) => update("condition", e.target.value)} className={inputCls}>
                {CONDITIONS.map((c) => <option key={c}>{c}</option>)}
              </select>
            </Field>
            <Field label="Status">
              <select value={form.status} onChange={(e) => update("status", e.target.value)} className={inputCls} data-testid="form-status">
                <option value="in_stock">In Stock</option>
                <option value="sold">Sold</option>
              </select>
            </Field>
          </Grid>
        </Section>

        {/* Purchase */}
        <Section title="Purchase" code="02">
          <Grid>
            <Field label="Purchase Price (€)">
              <input type="number" step="0.01" value={form.purchase_price} onChange={(e) => update("purchase_price", e.target.value)} className={inputCls} data-testid="form-purchase-price" />
            </Field>
            <Field label="Purchase Date">
              <input type="date" value={form.purchase_date} onChange={(e) => update("purchase_date", e.target.value)} className={inputCls} />
            </Field>
            <Field label="Bought From (Platform)">
              <select value={form.purchase_platform} onChange={(e) => update("purchase_platform", e.target.value)} className={inputCls}>
                <option value="">—</option>
                {PLATFORMS.map((p) => <option key={p}>{p}</option>)}
              </select>
            </Field>
            <Field label="Seller">
              <input value={form.seller} onChange={(e) => update("seller", e.target.value)} className={inputCls} />
            </Field>
          </Grid>
        </Section>

        {/* Sale */}
        <Section title="Sale" code="03">
          <Grid>
            <Field label="Sale Price (€)">
              <input type="number" step="0.01" value={form.sale_price} onChange={(e) => update("sale_price", e.target.value)} className={inputCls} data-testid="form-sale-price" />
            </Field>
            <Field label="Sale Date">
              <input type="date" value={form.sale_date} onChange={(e) => update("sale_date", e.target.value)} className={inputCls} />
            </Field>
            <Field label="Sold On (Platform)">
              <select value={form.sale_platform} onChange={(e) => update("sale_platform", e.target.value)} className={inputCls}>
                <option value="">—</option>
                {PLATFORMS.map((p) => <option key={p}>{p}</option>)}
              </select>
            </Field>
            <Field label="Buyer">
              <input value={form.buyer} onChange={(e) => update("buyer", e.target.value)} className={inputCls} />
            </Field>
          </Grid>
        </Section>

        {/* Notes */}
        <Section title="Notes" code="04">
          <textarea
            value={form.notes}
            onChange={(e) => update("notes", e.target.value)}
            rows={4}
            className={`${inputCls} font-sans`}
            placeholder="Internal notes, parts included, accessories, missing pieces…"
            data-testid="form-notes"
          />
        </Section>

        {/* Images */}
        <Section title="Photos" code="05">
          <div className="flex flex-wrap gap-3">
            {form.images.map((p) => (
              <div key={p} className="relative w-32 h-32 border border-zinc-200 bg-zinc-50">
                <img src={fileUrl(p)} alt="" className="w-full h-full object-cover" />
                <button type="button" onClick={() => removeImage(p)} className="absolute -top-2 -right-2 bg-[#E3000B] text-white w-6 h-6 flex items-center justify-center hover:bg-red-800">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
            <label data-testid="form-upload-image" className="w-32 h-32 border border-dashed border-zinc-300 flex flex-col items-center justify-center cursor-pointer hover:border-zinc-950 transition-colors bg-white">
              <Upload className="w-5 h-5 text-zinc-500 mb-1" strokeWidth={1.5} />
              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-600">
                {uploading ? "Uploading…" : "Upload"}
              </span>
              <input type="file" accept="image/*" multiple className="hidden" onChange={handleUpload} disabled={uploading} />
            </label>
          </div>
        </Section>

        {/* Actions */}
        <div className="flex justify-end gap-3 pt-4 border-t border-zinc-200">
          <Link to="/inventory" className="border border-zinc-200 text-zinc-900 px-6 py-2.5 text-xs font-bold uppercase tracking-wider hover:border-zinc-950 transition-colors">
            Cancel
          </Link>
          <button
            type="submit"
            disabled={saving}
            data-testid="form-save-btn"
            className="bg-zinc-950 text-white px-6 py-2.5 text-xs font-bold uppercase tracking-wider hover:bg-zinc-800 transition-colors flex items-center gap-2 disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" /> {saving ? "Saving…" : editing ? "Save Changes" : "Add Minifigure"}
          </button>
        </div>
      </form>
    </div>
  );
}

const inputCls = "border border-zinc-200 bg-zinc-50 rounded-none px-3 py-2 text-sm focus:outline-none focus:border-zinc-950 focus:ring-0 transition-all w-full";

function Section({ title, code, children }) {
  return (
    <div className="border border-zinc-200 bg-white">
      <div className="border-b border-zinc-200 px-6 py-4 flex items-center gap-3">
        <span className="font-mono-data text-[10px] uppercase tracking-[0.2em] text-zinc-400">/ {code}</span>
        <h2 className="font-display text-lg uppercase tracking-tight">{title}</h2>
      </div>
      <div className="p-6">{children}</div>
    </div>
  );
}

function Grid({ children }) {
  return <div className="grid grid-cols-1 md:grid-cols-2 gap-5">{children}</div>;
}

function Field({ label, children, testid }) {
  return (
    <label className="block" data-testid={testid}>
      <span className="block text-[10px] font-bold uppercase tracking-[0.15em] text-zinc-900 mb-1.5">{label}</span>
      {children}
    </label>
  );
}
