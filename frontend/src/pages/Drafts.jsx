import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FileText, Trash2, ArrowRight } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import ConfirmDialog from "@/components/ConfirmDialog";
import { listMinifigures, deleteMinifigure } from "@/lib/api";
import { t } from "@/lib/i18n";
import { formatDateDE } from "@/lib/range";
import { toast } from "sonner";

export default function Drafts() {
  const [items, setItems] = useState([]);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const fetchAll = () => listMinifigures({ is_draft: true }).then(setItems).catch(() => {});
  useEffect(() => { fetchAll(); }, []);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMinifigure(deleteTarget.id);
      toast.success("Entwurf verworfen");
      setDeleteTarget(null);
      fetchAll();
    } catch { toast.error(t.common.deleteFailed); }
  };

  return (
    <div data-testid="drafts-page">
      <PageHeader overline={t.drafts.overline} title={t.drafts.title} subtitle={t.drafts.subtitle} />

      <div className="px-4 sm:px-6 md:px-10 py-6 sm:py-8">
        {items.length === 0 ? (
          <div className="border border-dashed border-zinc-300 p-16 text-center bg-white">
            <FileText className="w-10 h-10 text-zinc-300 mx-auto mb-3" strokeWidth={1.25} />
            <div className="font-display text-xl uppercase">{t.drafts.empty}</div>
            <p className="text-sm text-zinc-500 mt-2">{t.drafts.emptyHint}</p>
          </div>
        ) : (
          <div className="border border-zinc-200 bg-white divide-y divide-zinc-100" data-testid="drafts-list">
            {items.map((m) => (
              <div key={m.id} className="flex items-center hover:bg-zinc-50 transition-colors px-4 py-3 gap-3" data-testid={`draft-${m.id}`}>
                <div className="w-2 h-2 bg-[#FFD500] shrink-0" title="Entwurf"></div>
                <div className="flex-1 min-w-0">
                  <div className="font-mono-data text-[10px] text-zinc-500 uppercase tracking-wider">{m.serial_number}</div>
                  <div className="font-bold text-sm truncate">{m.name}</div>
                  <div className="font-mono-data text-[10px] text-zinc-500 uppercase tracking-wider mt-0.5">
                    Zuletzt geändert: {formatDateDE(m.updated_at)}
                  </div>
                </div>
                <Link to={`/inventory/${m.id}/edit`} data-testid={`draft-continue-${m.id}`}
                  className="bg-zinc-950 text-white px-3 py-2 text-[10px] font-bold uppercase tracking-wider hover:bg-zinc-800 flex items-center gap-1">
                  {t.drafts.continue} <ArrowRight className="w-3 h-3" />
                </Link>
                <button onClick={() => setDeleteTarget(m)} data-testid={`draft-delete-${m.id}`}
                  className="border border-zinc-200 text-[#E3000B] hover:border-[#E3000B] p-2 transition-colors">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Entwurf verwerfen?"
        description={deleteTarget ? `"${deleteTarget.name}" wird unwiderruflich entfernt.` : ""}
        confirmLabel="Verwerfen"
        onConfirm={confirmDelete}
        testid="draft-delete-dialog"
      />
    </div>
  );
}
