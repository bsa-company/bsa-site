"use client";

import { useEffect, useMemo, useRef } from "react";
import { AlertCircle, FileText, Paperclip, Stamp, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button";
import { labelClass } from "@/components/ui/form-styles";
import { checkAttachment, formatFileSize, isPreviewable, LOGO_FILE_ACCEPT, type AttachmentError } from "@/lib/formulaires/fichier";
import { site } from "@/lib/site";
import { cn } from "@/lib/utils";

export type Attachment = { file: File; source: "configurateur" | "visiteur" };

/** Contrôle d'un fichier choisi : taille (3 Mo), extension et signature réelle (premiers octets). */
export async function validateAttachment(file: File): Promise<AttachmentError | null> {
  const head = new Uint8Array(await file.slice(0, 1024).arrayBuffer());
  return checkAttachment(file.name, file.size, head);
}

/**
 * Champ « Votre logo (facultatif) » du devis Entreprises (session 4). Miniature (images) ou icône (PDF, AI, EPS),
 * nom, poids et « Retirer ». Fichier trop lourd : message, la demande part quand même sans le fichier.
 */
export function LogoAttachment({
  id,
  attachment,
  error,
  onSelect,
  onRemove,
  label,
  help,
}: {
  id: string;
  attachment: Attachment | null;
  error: AttachmentError | null;
  onSelect: (file: File) => void;
  onRemove: () => void;
  /** Libellé propre au formulaire (formulaire unique, session 12 : « Un fichier : croquis, photo ou logo »). */
  label?: string;
  /** Aide ajoutée sous les formats acceptés. */
  help?: string;
}) {
  const t = useTranslations("formulaires.logo");
  const td = useTranslations("devis");
  const locale = useLocale();
  const inputRef = useRef<HTMLInputElement>(null);
  const preview = useMemo(
    () => (attachment && isPreviewable(attachment.file.name) ? URL.createObjectURL(attachment.file) : null),
    [attachment],
  );
  useEffect(() => () => (preview ? URL.revokeObjectURL(preview) : undefined), [preview]);

  const hintId = `${id}-aide`;
  const errorId = `${id}-erreur`;

  return (
    <div className="md:col-span-2">
      <p id={`${id}-libelle`} className={labelClass}>
        {label ?? t("label")}
        <span className="font-normal text-gris-600"> ({td("optional")})</span>
      </p>

      {attachment ? (
        <div data-logo-attachment={attachment.source} className="flex items-center gap-4 rounded-field border border-gris-300 bg-white p-3">
          <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-[8px] border border-gris-200 bg-gris-100">
            {preview ? (
              // Fichier local (URL blob), jamais injecté dans le DOM : un SVG reste inerte dans un <img>.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="" className="size-full object-contain p-1" />
            ) : (
              <FileText aria-hidden="true" className="size-6 text-gris-600" strokeWidth={1.5} />
            )}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[0.9375rem] font-semibold">{attachment.file.name}</span>
            <span className="block type-small text-gris-600">
              {formatFileSize(attachment.file.size, locale)}
              {attachment.source === "configurateur" && (
                <>
                  {" · "}
                  <Stamp aria-hidden="true" className="inline size-3.5 align-[-2px]" strokeWidth={1.75} /> {t("fromConfigurator")}
                </>
              )}
            </span>
          </span>
          <button
            type="button"
            onClick={onRemove}
            aria-label={t("removeLabel", { name: attachment.file.name })}
            className={cn(buttonVariants({ variant: "secondaire", size: "compact" }), "shrink-0")}
          >
            <X aria-hidden="true" />
            {t("remove")}
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:gap-4">
          <input
            ref={inputRef}
            id={id}
            type="file"
            accept={LOGO_FILE_ACCEPT}
            aria-labelledby={`${id}-libelle`}
            aria-describedby={error ? `${errorId} ${hintId}` : hintId}
            aria-invalid={error === "format" || undefined}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) onSelect(file);
            }}
            className="peer sr-only"
          />
          <label
            htmlFor={id}
            className={cn(
              buttonVariants({ variant: "secondaire" }),
              "w-full cursor-pointer md:w-auto peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-noir",
            )}
          >
            <Paperclip aria-hidden="true" />
            {t("choose")}
          </label>
          <p id={hintId} className="type-small text-gris-600">
            {t("formats")}
            {help && (
              <>
                <br />
                {help}
              </>
            )}
          </p>
        </div>
      )}

      {error && (
        <p id={errorId} className="mt-2 flex items-start gap-1.5 type-small text-erreur">
          <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {error === "size" ? t("tooHeavy", { email: site.email }) : t("format")}
        </p>
      )}
    </div>
  );
}
