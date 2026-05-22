import React from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export default function ConfirmDialog({
  open,
  onOpenChange,
  title = "Wirklich löschen?",
  description = "Diese Aktion kann nicht rückgängig gemacht werden.",
  confirmLabel = "Löschen",
  cancelLabel = "Abbrechen",
  onConfirm,
  destructive = true,
  testid = "confirm-dialog",
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent
        data-testid={testid}
        className="rounded-none border border-zinc-950 max-w-sm"
      >
        <AlertDialogHeader>
          <AlertDialogTitle className="font-display uppercase tracking-tight text-2xl">
            {title}
          </AlertDialogTitle>
          <AlertDialogDescription className="text-sm text-zinc-600 leading-relaxed">
            {description}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="gap-2">
          <AlertDialogCancel
            data-testid={`${testid}-cancel`}
            className="rounded-none border border-zinc-200 text-zinc-900 px-5 py-2.5 text-xs font-bold uppercase tracking-wider hover:border-zinc-950 hover:bg-white"
          >
            {cancelLabel}
          </AlertDialogCancel>
          <AlertDialogAction
            data-testid={`${testid}-confirm`}
            onClick={onConfirm}
            className={`rounded-none px-5 py-2.5 text-xs font-bold uppercase tracking-wider ${
              destructive
                ? "bg-[#E3000B] text-white hover:bg-red-800"
                : "bg-zinc-950 text-white hover:bg-zinc-800"
            }`}
          >
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
