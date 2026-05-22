import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ImageOff, Image as ImageIcon } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import { listMinifigures, fileUrl } from "@/lib/api";
import { t } from "@/lib/i18n";

export default function Gallery() {
  const [items, setItems] = useState([]);

  useEffect(() => {
    listMinifigures({ status: "gallery", is_draft: false }).then(setItems).catch(() => {});
  }, []);

  return (
    <div data-testid="gallery-page">
      <PageHeader overline={t.gallery.overline} title={t.gallery.title} subtitle={t.gallery.subtitle} />

      <div className="px-4 sm:px-6 md:px-10 py-6 sm:py-8">
        {items.length === 0 ? (
          <div className="border border-dashed border-zinc-300 p-16 text-center bg-white">
            <ImageIcon className="w-10 h-10 text-zinc-300 mx-auto mb-3" strokeWidth={1.25} />
            <div className="font-display text-xl uppercase">{t.gallery.empty}</div>
            <p className="text-sm text-zinc-500 mt-2">{t.gallery.emptyHint}</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
            {items.map((m) => {
              const img = m.images?.[0] ? fileUrl(m.images[0]) : null;
              return (
                <Link key={m.id} to={`/inventory/${m.id}`} data-testid={`gallery-item-${m.id}`}
                  className="border border-zinc-200 bg-white hover:border-zinc-950 transition-colors group block">
                  <div className="aspect-square bg-zinc-100 overflow-hidden relative">
                    {img ? (
                      <img src={img} alt={m.name} className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-zinc-50 to-zinc-100">
                        <ImageOff className="w-10 h-10 text-zinc-300" strokeWidth={1.25} />
                      </div>
                    )}
                    <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent text-white p-3">
                      <div className="font-mono-data text-[9px] uppercase tracking-wider opacity-80">{m.serial_number}</div>
                      <div className="font-bold text-sm truncate">{m.name}</div>
                      {m.theme && <div className="font-mono-data text-[10px] uppercase tracking-wider opacity-70 mt-0.5">{m.theme}</div>}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
