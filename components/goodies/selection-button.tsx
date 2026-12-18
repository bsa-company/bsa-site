"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";
import { addToSelection, removeFromSelection, useSelection, type SelectionItem } from "@/lib/goodies/stockage";
import { cn } from "@/lib/utils";

type Message = "added" | "removed" | "full" | null;

/**
 * Bouton « Ajouter à ma sélection » / « Retirer de ma sélection » de la fiche objet (cahier des pages, A6), avec le
 * message annoncé dessous. Stockage indisponible : bouton masqué, message « Votre navigateur ne permet pas… ».
 */
export function SelectionButton({ item }: { item: Omit<SelectionItem, "qty"> }) {
  const t = useTranslations("goodiesCommun.selection");
  const selection = useSelection();
  const [message, setMessage] = useState<Message>(null);
  if (selection === "serveur") return <span className="hidden" />;
  if (selection === null) {
    return (
      <p aria-live="polite" className="type-small text-gris-600">
        {t("unavailable")}
      </p>
    );
  }
  const present = selection.some((line) => line.ref === item.ref);
  const onClick = () => {
    if (present) {
      removeFromSelection(item.ref);
      setMessage("removed");
      return;
    }
    const result = addToSelection(item);
    setMessage(result === "added" || result === "present" ? "added" : result === "full" ? "full" : null);
  };
  return (
    <div className="grid gap-2">
      <button type="button" onClick={onClick} className={cn(buttonVariants({ variant: "secondaire" }), "w-full md:w-auto")}>
        {present ? t("remove") : t("add")}
      </button>
      <p aria-live="polite" className="type-small text-gris-600">
        {message === "added" && (
          <>
            {t("added")}{" "}
            <Link href="/entreprises/ma-selection" className="font-semibold text-noir underline underline-offset-4">
              {t("view")}
            </Link>
          </>
        )}
        {message === "removed" && t("removed")}
        {message === "full" && t("full")}
      </p>
    </div>
  );
}
