import React, { useEffect, useState } from "react";
import { Plus, Receipt, Trash2 } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import ConfirmDialog from "@/components/ConfirmDialog";
import { listExpenses, createExpense, deleteExpense } from "@/lib/api";
import { fmt } from "@/components/StatCard";
import { t } from "@/lib/i18n";
import { toast } from "sonner";

export default function Expenses() {
  const [items, setItems] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ label: "", amount: "", date: new Date().toISOString().slice(0, 10), category: "Versandmaterial", notes: "" });
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const fetchAll = () => listExpenses().then(setItems).catch(() => {});
  useEffect(() => { fetchAll(); }, []);

  const total = items.reduce((s, e) => s + (Number(e.amount) || 0), 0);

  const onSave = async (e) => {
    e.preventDefault();
    if (!form.label.trim() || !form.amount) { toast.error("Bezeichnung und Betrag sind Pflichtfelder"); return; }
    setSaving(true);
    try {
      await createExpense({ ...form, amount: parseFloat(form.amount) || 0 });
      toast.success("Ausgabe erfasst");
      setForm({ label: "", amount: "", date: new Date().toISOString().slice(0, 10), category: "Versandmaterial", notes: "" });
      setShowForm(false);
      fetchAll();
    } catch { toast.error(t.common.saveFailed); }
    finally { setSaving(false); }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteExpense(deleteTarget.id);
      toast.success("Ausgabe gelöscht");
      setDeleteTarget(null);
      fetchAll();
    } catch { toast.error(t.common.deleteFailed); }
  };

  return (
    <div data-testid="expenses-page">
      <PageHeader
        overline={t.expenses.overline}
        title={t.expenses.title}
        subtitle={t.expenses.subtitle}
        right={
          <button onClick={() => setShowForm((s) => !s)} data-testid="expenses-add-btn"
            className="bg-zinc-950 text-white px-5 py-2.5 text-xs font-bold uppercase tracking-wider hover:bg-zinc-800 flex items-center gap-2">
            <Plus className="w-3.5 h-3.5" /> {t.expenses.addBtn}
          </button>
        }
      />

      <div className="px-4 sm:px-6 md:px-10 py-6 sm:py-8 space-y-5">
        <div className="border border-zinc-200 bg-white p-5 relative max-w-sm">
          <span className="absolute top-0 left-0 w-1 h-full bg-[#E3000B]"></span>
          <div className="font-mono-data text-[9px] uppercase tracking-[0.22em] text-zinc-500 pl-1">{t.expenses.total}</div>
          <div className="font-mono-data text-3xl font-bold mt-2 pl-1 text-[#E3000B]">{fmt(total)}</div>
        </div>

        {showForm && (
          <form onSubmit={onSave} className="border border-zinc-200 bg-white p-5 space-y-4" data-testid="expense-form">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="block">
                <span className="block text-[10px] font-bold uppercase tracking-[0.15em] text-zinc-900 mb-1.5">Bezeichnung *</span>
                <input required value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} placeholder={t.expenses.labelPh}
                  className="border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm w-full focus:outline-none focus:border-zinc-950" data-testid="expense-label-input" />
              </label>
              <label className="block">
                <span className="block text-[10px] font-bold uppercase tracking-[0.15em] text-zinc-900 mb-1.5">Betrag (€) *</span>
                <input required type="number" step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })}
                  className="border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm w-full focus:outline-none focus:border-zinc-950" data-testid="expense-amount-input" />
              </label>
              <label className="block">
                <span className="block text-[10px] font-bold uppercase tracking-[0.15em] text-zinc-900 mb-1.5">Datum</span>
                <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })}
                  className="border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm w-full focus:outline-none focus:border-zinc-950" />
              </label>
              <label className="block">
                <span className="block text-[10px] font-bold uppercase tracking-[0.15em] text-zinc-900 mb-1.5">Kategorie</span>
                <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm w-full focus:outline-none focus:border-zinc-950">
                  {t.expenses.categories.map((c) => <option key={c}>{c}</option>)}
                </select>
              </label>
            </div>
            <label className="block">
              <span className="block text-[10px] font-bold uppercase tracking-[0.15em] text-zinc-900 mb-1.5">Notizen</span>
              <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm w-full focus:outline-none focus:border-zinc-950" />
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowForm(false)} className="border border-zinc-200 px-4 py-2.5 text-xs font-bold uppercase tracking-wider hover:border-zinc-950">
                {t.common.cancel}
              </button>
              <button type="submit" disabled={saving} data-testid="expense-save-btn" className="bg-zinc-950 text-white px-5 py-2.5 text-xs font-bold uppercase tracking-wider hover:bg-zinc-800 disabled:opacity-50">
                {t.common.save}
              </button>
            </div>
          </form>
        )}

        {items.length === 0 ? (
          <div className="border border-dashed border-zinc-300 p-16 text-center bg-white">
            <Receipt className="w-10 h-10 text-zinc-300 mx-auto mb-3" strokeWidth={1.25} />
            <div className="font-display text-xl uppercase">{t.expenses.empty}</div>
            <p className="text-sm text-zinc-500 mt-2">{t.expenses.emptyHint}</p>
          </div>
        ) : (
          <div className="border border-zinc-200 bg-white" data-testid="expenses-table">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="bg-zinc-50 border-b border-zinc-200 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                    <th className="text-left py-3 px-5">{t.expenses.th.label}</th>
                    <th className="text-left py-3 px-4">{t.expenses.th.category}</th>
                    <th className="text-left py-3 px-4">{t.expenses.th.date}</th>
                    <th className="text-right py-3 px-4">{t.expenses.th.amount}</th>
                    <th className="w-12"></th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((e) => (
                    <tr key={e.id} className="border-b border-zinc-100 hover:bg-zinc-50">
                      <td className="py-3 px-5 text-sm font-medium">{e.label}</td>
                      <td className="py-3 px-4 text-xs text-zinc-600">{e.category}</td>
                      <td className="py-3 px-4 font-mono-data text-xs text-zinc-600">{e.date || "—"}</td>
                      <td className="py-3 px-4 text-right font-mono-data text-sm font-bold text-[#E3000B]">−{fmt(e.amount)}</td>
                      <td className="py-3 px-3">
                        <button onClick={() => setDeleteTarget(e)} data-testid={`expense-delete-${e.id}`} className="text-zinc-400 hover:text-[#E3000B] p-1">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Ausgabe löschen?"
        description={deleteTarget ? `"${deleteTarget.label}" (${fmt(deleteTarget.amount)}) wird unwiderruflich entfernt.` : ""}
        confirmLabel="Endgültig löschen"
        onConfirm={confirmDelete}
        testid="expense-delete-dialog"
      />
    </div>
  );
}
