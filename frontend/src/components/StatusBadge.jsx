import React from "react";
import { STATUS_LABEL } from "@/lib/i18n";

export default function StatusBadge({ status }) {
  const styles = {
    in_stock: "border-[#00963E] text-[#00963E] bg-green-50",
    sold: "border-[#E3000B] text-[#E3000B] bg-red-50",
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider border ${styles[status] || "border-zinc-300 text-zinc-600"}`}>
      {STATUS_LABEL[status] || status}
    </span>
  );
}
