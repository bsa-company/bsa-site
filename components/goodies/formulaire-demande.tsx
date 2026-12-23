"use client";

import { Suspense, useCallback, useEffect, useId, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { AlertCircle, ArrowRight, ChevronDown, CircleCheck, LoaderCircle, RotateCcw } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { HoneypotField } from "@/components/forms/form-feedback";
import { LogoAttachment, validateAttachment, type Attachment } from "@/components/forms/logo-attachment";
import { buttonVariants } from "@/components/ui/button";
import { choicePillClass, controlClass, labelClass } from "@/components/ui/form-styles";
import {
  EMPTY_VALUES,
  FIELDS_BY_TYPE,
  HEADCOUNTS,
  MESSAGE_MAX,
  POLES,
  REF_RE,
  composeMessage,
  fieldsOf,
  isRequired,
  packMessageLines,
  todayInParis,
  validateAll,
  validateField,
  type Field,
  type FieldError,
  type ItemPayload,
  type PackPayload,
  type PoleValue,
  type RequestType,
  type TextField,
  type Values,
} from "@/lib/demande/regles";
import type { AttachmentError } from "@/lib/formulaires/fichier";
import { MIN_DELAY_MS } from "@/lib/formulaires/envoi";
import { ESPACE_CLIENT_URL, PRIVACY_NOTICE_VERSION } from "@/lib/goodies/config";
import {
  clearSelection,
  loadLogo,
  onLogoChange,
  readObjet,
  readOrigine,
  readPack,
  readSelection,
  type ObjetData,
  type PackData,
  type SelectionItem,
} from "@/lib/goodies/stockage";
import { site } from "@/lib/site";
import { cn, formatNumber } from "@/lib/utils";

/**
 * Formulaire unique de demande (cahier des pages, partie B), évolution du devis Entreprises : types devis, catalogue à
 * vos couleurs, échantillons, rappel, objet sur mesure, dossier fournisseur, accès à l'espace client, question.
 *
 * - Champs par type (B3) : lib/demande/regles.ts ; un champ absent du type est retiré du DOM (sa valeur reste en
 *   mémoire si l'on revient au type précédent, mais elle n'est pas envoyée).
 * - Résumé (B5) : `?from=selection|configurateur|objet` (Ma sélection, pack du configurateur, fiche objet), logo du
 *   configurateur repris d'IndexedDB (« Votre logo sera joint à la demande. », « Retirer »).
 * - Envoi : FormData en POST sur /api/demande (jamais vers la plateforme), même identifiant pour les nouvelles
 *   tentatives ; rien ne part, ni demande ni logo, avant le clic sur le bouton d'envoi.
 */

type From = "selection" | "configurateur" | "objet";
type Status = "idle" | "sending" | "sent" | "rate" | "error" | "fieldErrors";
type Errors = Partial<Record<Field | "summary", FieldError & { text?: string }>>;
type Summary =
  | { from: "selection"; items: SelectionItem[] }
  | { from: "configurateur"; pack: PackData }
  | { from: "objet"; objet: ObjetData };

const CLIENT_TIMEOUT_MS = 50_000;
const NB = "\u00a0";

const uuid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) =>
        (Number(c) ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (Number(c) / 4)))).toString(16),
      );

/** Couleur et emplacement du configurateur → valeurs du contrat (B5). */
const COLOR: Record<string, PackPayload["logoColor"]> = { original: "original", blanc: "white", noir: "black" };
const PLACEMENT: Record<string, PackPayload["placement"]> = { face: "face", coeur: "coeur", dos: "dos", centre: "face", coin: "face" };

/** Lignes du pack retenues : quantité ≥ 1, sinon l'objet affiché au moment du clic (B5). */
function packLines(pack: PackData) {
  const withQty = pack.objects.filter((object) => object.qty >= 1);
  if (withQty.length) return withQty;
  const current = pack.objects.find((object) => object.key === pack.current) ?? pack.objects[0];
  return current ? [{ ...current, qty: 0 }] : [];
}

/** Lit `?type=`, `?pole=`, `?from=` (et l'ancien `?pack=`) une fois, dans un Suspense (pages statiques). */
function UrlPreset({ onPreset }: { onPreset: (params: { type: string | null; pole: string | null; from: string | null; pack: string | null }) => void }) {
  const params = useSearchParams();
  const type = params.get("type");
  const pole = params.get("pole");
  const from = params.get("from");
  const pack = params.get("pack");
  useEffect(() => {
    onPreset({ type, pole, from, pack });
  }, [type, pole, from, pack, onPreset]);
  return null;
}

/** Logo de plus de 3 Mo repris du configurateur : PNG de 2 000 px au plus (canvas), sauf SVG (non joint). */
async function shrinkLogo(file: File): Promise<File | null> {
  if (file.size <= 3 * 1024 * 1024) return file;
  if (file.type === "image/svg+xml" || /\.svg$/i.test(file.name)) return null;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob || blob.size > 3 * 1024 * 1024) return null;
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".png", { type: "image/png" });
  } catch {
    return null;
  }
}

export type FormulaireDemandeProps = {
  /** Types proposés (B1) ; plusieurs = sélecteur « Votre demande ». */
  types: readonly RequestType[];
  typeInitial: RequestType;
  /** Niveau du titre de la confirmation (h2 quand le formulaire est le contenu principal de la page). */
  confirmationHeading?: "h2" | "h3";
  /** La page lit `?from=` (résumé B5) : /entreprises et /entreprises/catalogue-a-vos-couleurs. */
  readsSummary?: boolean;
  /** Références publiées du catalogue (B5.1), ou null si le catalogue est indisponible (aucune ligne marquée). */
  publishedRefs?: string[] | null;
};

export function FormulaireDemande(props: FormulaireDemandeProps) {
  return <FormulaireDemandeInner key={props.typeInitial} {...props} />;
}

function FormulaireDemandeInner({ types, typeInitial, confirmationHeading = "h3", readsSummary = false, publishedRefs = null }: FormulaireDemandeProps) {
  const t = useTranslations("demande");
  const tf = useTranslations("formulaires");
  const locale = useLocale();
  const id = useId();
  const [type, setType] = useState<RequestType>(typeInitial);
  const [values, setValues] = useState<Values>(EMPTY_VALUES);
  const [touched, setTouched] = useState<Set<Field>>(new Set());
  const [errors, setErrors] = useState<Errors>({});
  const [status, setStatus] = useState<Status>("idle");
  const [requestId, setRequestId] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [live, setLive] = useState("");
  const [summary, setSummary] = useState<Summary | null>(null);
  const [configLogo, setConfigLogo] = useState<File | null>(null);
  const [configLogoRemoved, setConfigLogoRemoved] = useState(false);
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [attachmentError, setAttachmentError] = useState<AttachmentError | null>(null);
  const [sentFromSelection, setSentFromSelection] = useState(false);
  const startedAt = useRef(0);
  const sendingRef = useRef(false);
  const attemptRef = useRef<1 | 2>(1);
  const confirmationRef = useRef<HTMLHeadingElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    startedAt.current = Date.now();
    setRequestId(uuid());
  }, []);

  /* ---------- Préréglages de l'adresse ---------- */
  const applyPreset = useCallback(
    ({ type: wanted, pole, from, pack: legacy }: { type: string | null; pole: string | null; from: string | null; pack: string | null }) => {
      if (wanted && (types as readonly string[]).includes(wanted)) setType(wanted as RequestType);
      if (pole && (POLES as readonly string[]).includes(pole)) {
        setValues((current) => (current.poles.includes(pole as PoleValue) ? current : { ...current, poles: POLES.filter((key) => key === pole || current.poles.includes(key)) }));
      }
      if (!readsSummary) return;
      const source = from as From | null;
      if (source === "selection") {
        const items = readSelection();
        if (items && items.length) setSummary({ from: "selection", items });
      } else if (source === "configurateur") {
        const pack = readPack();
        if (pack) setSummary({ from: "configurateur", pack });
      } else if (source === "objet") {
        const objet = readObjet();
        if (objet) setSummary({ from: "objet", objet });
      } else if (legacy && !readPack()) {
        // Ancien format `?pack=mug-face-50_…` : recopié dans « Produits souhaités et quantités » (anciens liens).
        const lines = legacy
          .split("_")
          .slice(0, 8)
          .map((part) => part.split("-"))
          .filter((part) => part.length === 3)
          .map(([product, placement, quantity]) => `${product} (${placement})${NB}: ${Number(quantity) > 0 ? quantity : "quantité à préciser"}`);
        if (lines.length) setValues((current) => ({ ...current, products: current.products || lines.join("\n") }));
      }
    },
    [types, readsSummary],
  );

  /* ---------- Logo du configurateur (IndexedDB) ---------- */
  useEffect(() => {
    let alive = true;
    const refresh = () =>
      void loadLogo().then((file) => {
        if (alive) setConfigLogo(file);
      });
    refresh();
    const stop = onLogoChange(refresh);
    return () => {
      alive = false;
      stop();
    };
  }, []);

  const acceptsLogo = Boolean(FIELDS_BY_TYPE[type].logo);
  const showConfigLogo = acceptsLogo && configLogo !== null && !configLogoRemoved;
  const configLogoPreview = useMemo(() => (configLogo ? URL.createObjectURL(configLogo) : null), [configLogo]);
  useEffect(() => () => (configLogoPreview ? URL.revokeObjectURL(configLogoPreview) : undefined), [configLogoPreview]);

  /* ---------- Résumé (B5) ---------- */
  const published = useMemo(() => (publishedRefs ? new Set(publishedRefs) : null), [publishedRefs]);
  const summaryData = useMemo(() => {
    if (!summary) return { items: [] as ItemPayload[], pack: null as PackPayload | null, packText: "", text: "" };
    if (summary.from === "selection") {
      const kept = summary.items.filter((item) => !published || published.has(item.ref));
      const text = kept
        .map((item) => `${item.name} (Réf. ${item.ref})${NB}: ${item.qty ? `${formatNumber(item.qty, "fr-FR")} pièces` : "quantité à préciser"}`)
        .join("\n");
      return { items: kept.map((item) => ({ ref: item.ref, qty: item.qty })), pack: null, packText: "", text };
    }
    if (summary.from === "objet") {
      const { objet } = summary;
      return { items: [{ ref: objet.ref, qty: null }], pack: null, packText: "", text: `${objet.name} (Réf. ${objet.ref})${NB}: quantité à préciser` };
    }
    const { pack } = summary;
    const lines = packLines(pack);
    const current = pack.objects.find((object) => object.key === pack.current) ?? lines[0];
    const packPayload: PackPayload = {
      objects: lines.map((line) => line.key),
      logoColor: COLOR[pack.logoColor] ?? "original",
      placement: PLACEMENT[current?.placement ?? pack.placement] ?? PLACEMENT[pack.placement] ?? "face",
      sizePct: pack.sizePct,
    };
    const items = lines.filter((line) => REF_RE.test(line.key)).map((line) => ({ ref: line.key, qty: line.qty >= 1 ? line.qty : null }));
    const fallbackLines = lines.filter((line) => !REF_RE.test(line.key));
    const packText = packMessageLines(fallbackLines.map((line) => ({ name: line.name, placementLabel: line.placementLabel, qty: line.qty })));
    const colorFr = { original: "Couleurs d'origine", blanc: "Blanc", noir: "Noir" }[pack.logoColor] ?? pack.logoColor;
    const text = [
      ...lines.map(
        (line) =>
          `${line.name} (${REF_RE.test(line.key) ? `Réf. ${line.key}` : line.placementLabel})${NB}: ${line.qty >= 1 ? formatNumber(line.qty, "fr-FR") : "quantité à préciser"}`,
      ),
      `Couleur du logo${NB}: ${colorFr} · Taille${NB}: ${pack.sliderPct}${NB}%`,
    ].join("\n");
    return { items, pack: packPayload, packText, text };
  }, [summary, published]);
  const hasSummary = summaryData.items.length > 0 || summaryData.pack !== null;

  const context = useMemo(
    () => ({
      hasLogo: Boolean(attachment) || showConfigLogo,
      hasSummary,
      packLinesLength: summaryData.packText.length,
    }),
    [attachment, showConfigLogo, hasSummary, summaryData.packText.length],
  );
  const visible = fieldsOf(type);

  /* ---------- Saisie et validation ---------- */
  const check = (field: Field, next: Values) => {
    const error = validateField(type, field, next, context);
    setErrors((current) => ({ ...current, [field]: error ?? undefined }));
  };

  const onChange = (field: TextField) => (value: string) => {
    const next = { ...values, [field]: value };
    setValues(next);
    if (touched.has(field) || errors[field]) check(field, next);
    // Règle devis : des produits ou un message remplis effacent l'erreur « décrivez votre besoin ».
    if (field === "message" && errors.products?.key === "need") check("products", next);
  };

  const onBlur = (field: Field) => () => {
    setTouched((current) => new Set(current).add(field));
    check(field, values);
  };

  const togglePole = (pole: PoleValue) => {
    const poles = values.poles.includes(pole) ? values.poles.filter((key) => key !== pole) : [...values.poles, pole];
    const next = { ...values, poles: POLES.filter((key) => poles.includes(key)) };
    setValues(next);
    if (touched.has("poles") || errors.poles) check("poles", next);
  };

  const changeType = (next: RequestType) => {
    setType(next);
    setErrors({});
    setStatus((current) => (current === "fieldErrors" ? "idle" : current));
    setLive(t("updated", { label: t(`types.${next as "devis"}`) }));
  };

  /* ---------- Envoi ---------- */
  const focusFirstError = (found: Errors) => {
    const first = [...visible, "summary" as const].find((field) => found[field]);
    if (!first) return;
    const target =
      first === "summary"
        ? document.getElementById(`${id}-resume`)
        : first === "logo"
          ? document.getElementById(`${id}-logo`)
          : document.getElementById(`${id}-${first}`);
    target?.focus();
  };

  const buildFormData = async (): Promise<FormData | "logoTooLarge"> => {
    const data = new FormData();
    data.set("requestType", type);
    data.set("requestId", requestId);
    data.set("lang", locale === "en" ? "en" : "fr");
    data.set("privacyNotice", PRIVACY_NOTICE_VERSION);
    data.set("page", window.location.pathname.slice(0, 300));
    const origine = readOrigine();
    data.set("landing", origine.landing ?? "");
    data.set("referrer", origine.referrer ?? "");
    for (const key of ["source", "medium", "campaign", "term", "content"] as const) data.set(`utm_${key}`, origine.utm[key] ?? "");
    data.set("items", JSON.stringify(summaryData.items));
    data.set("pack", summaryData.pack ? JSON.stringify(summaryData.pack) : "");
    data.set("summary", summaryData.text);
    data.set("attempt", String(attemptRef.current));
    data.set("website", honeypot);
    data.set("elapsed", String(Date.now() - startedAt.current));
    for (const field of visible) {
      if (field === "poles") values.poles.forEach((pole) => data.append("poles", pole));
      else if (field === "message") data.set("message", composeMessage(summaryData.packText, values.message));
      else if (field !== "logo") data.set(field, values[field].trim());
    }
    if (acceptsLogo) {
      if (attachment) data.set("logo", attachment.file);
      else if (showConfigLogo && configLogo) {
        const file = await shrinkLogo(configLogo);
        if (!file) return "logoTooLarge";
        data.set("logo", file);
      }
    }
    return data;
  };

  const send = async () => {
    if (sendingRef.current) return;
    const found: Errors = validateAll(type, values, context);
    if (attachmentError && acceptsLogo) found.logo = { key: attachmentError === "size" ? "logoTooLarge" : "logoFormat" };
    if (Object.values(found).some(Boolean)) {
      setErrors(found);
      setStatus("fieldErrors");
      requestAnimationFrame(() => focusFirstError(found));
      return;
    }
    sendingRef.current = true;
    setErrors({});
    setStatus("sending");
    setLive(t("states.sendingLive"));
    try {
      const data = await buildFormData();
      if (data === "logoTooLarge") {
        const logoError: Errors = { logo: { key: "logoTooLarge" } };
        setErrors(logoError);
        setStatus("fieldErrors");
        requestAnimationFrame(() => focusFirstError(logoError));
        return;
      }
      // Anti-robots : 3 s au minimum entre l'affichage et l'envoi.
      const before = Date.now() - startedAt.current;
      if (before < MIN_DELAY_MS) {
        await new Promise((resolve) => setTimeout(resolve, MIN_DELAY_MS - before + 50));
        data.set("elapsed", String(Date.now() - startedAt.current));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);
      let response: Response;
      try {
        response = await fetch("/api/demande", { method: "POST", body: data, signal: controller.signal });
      } finally {
        clearTimeout(timer);
      }
      const json = (await response.json().catch(() => null)) as
        | { ok: true }
        | { ok: false; error?: string; errors?: { field: string; message: string }[] }
        | null;
      if (json?.ok) return succeed();
      if (json && "errors" in json && json.errors?.length) {
        const serverErrors: Errors = {};
        let general = false;
        for (const error of json.errors) {
          if (error.field === "general") general = true;
          else serverErrors[error.field as Field] = { key: "summary", text: error.message };
        }
        if (general && !Object.keys(serverErrors).length) return fail();
        setErrors(serverErrors);
        setStatus("fieldErrors");
        setLive(t("states.fieldErrors"));
        requestAnimationFrame(() => focusFirstError(serverErrors));
        return;
      }
      if (json && "error" in json && json.error === "rate") {
        setStatus("rate");
        setLive(t("states.rate"));
        return;
      }
      if (json && "error" in json && json.error === "fallback") return openMailto();
      fail();
    } catch {
      fail();
    } finally {
      sendingRef.current = false;
    }
  };

  const fail = () => {
    setStatus("error");
    setLive(tf("live.error"));
  };

  const succeed = () => {
    setSentFromSelection(summary?.from === "selection");
    setStatus("sent");
    setLive(t("success.title"));
    requestAnimationFrame(() => {
      confirmationRef.current?.focus({ preventScroll: true });
      confirmationRef.current?.closest("[data-form-state]")?.scrollIntoView({ block: "start", behavior: "smooth" });
    });
  };

  /** Mode de secours local (aucun envoi possible côté serveur) : e-mail pré-rempli, comme avant la session 4. */
  const openMailto = () => {
    const lines = visible
      .filter((field) => field !== "logo")
      .map((field) => {
        const value = field === "poles" ? values.poles.map((pole) => t(`poles.${pole}`)).join(", ") : values[field as TextField];
        return value ? `${fieldLabel(field)}${locale === "fr" ? `${NB}:` : ":"} ${value}` : "";
      })
      .filter(Boolean);
    const body = [summaryData.text, ...lines].filter(Boolean).join("\n");
    const subject = `${t(`submit.${type}`)} — ${values.company || values.email}`;
    window.location.href = `mailto:${site.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setStatus("sent");
    setLive(t("states.mailto"));
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    attemptRef.current = 1;
    void send();
  };

  const retry = (attempt: 1 | 2) => {
    attemptRef.current = attempt;
    void send();
  };

  const again = () => {
    setValues(EMPTY_VALUES);
    setTouched(new Set());
    setErrors({});
    setAttachment(null);
    setAttachmentError(null);
    setRequestId(uuid());
    attemptRef.current = 1;
    startedAt.current = Date.now();
    setStatus("idle");
    requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>("input:not([tabindex='-1']), select, textarea")?.focus());
  };

  /* ---------- Rendu des champs ---------- */
  const fieldId = (field: Field) => `${id}-${field}`;
  const errorId = (field: Field | "summary") => `${id}-${field}-erreur`;
  const errorFor = (field: Field | "summary") => errors[field];
  const errorText = (field: Field | "summary") => {
    const error = errorFor(field);
    if (!error) return null;
    const text =
      error.text ??
      (error.key === "max"
        ? t("errors.max", { n: formatNumber(error.max ?? 0, locale === "en" ? "en-GB" : "fr-FR") })
        : t(`errors.${error.key as Exclude<typeof error.key, "max">}`));
    return (
      <p id={errorId(field)} className="mt-2 flex items-start gap-1.5 type-small text-erreur">
        <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        {text}
      </p>
    );
  };

  function fieldLabel(field: Field): string {
    if (field === "products") {
      if (type === "echantillons") return t("fields.productsEchantillons");
      if (type === "objet_sur_mesure") return t("fields.productsSurMesure");
    }
    if (field === "message") {
      if (type === "objet_sur_mesure") return t("fields.messageSurMesure");
      if (type === "question") return t("fields.messageQuestion");
      if (type === "dossier_fournisseur") return t("fields.messageDossier");
    }
    if (field === "logo" && type === "objet_sur_mesure") return t("fields.logoSurMesure");
    return t(`fields.${field as "name"}`);
  }

  const mark = (field: Field) =>
    isRequired(type, field, context.hasLogo) ? (
      <>
        <span aria-hidden="true"> *</span>
        <span className="sr-only"> {t("required")}</span>
      </>
    ) : (
      <span className="font-normal text-gris-600"> {t("optional")}</span>
    );

  const a11y = (field: Field, describedBy?: string) => {
    const invalid = Boolean(errorFor(field));
    const ids = [invalid ? errorId(field) : null, describedBy].filter(Boolean).join(" ");
    return {
      id: fieldId(field),
      name: field,
      "aria-invalid": invalid || undefined,
      "aria-describedby": ids || undefined,
      "aria-required": isRequired(type, field, context.hasLogo) || undefined,
    };
  };

  const label = (field: Field) => (
    <label htmlFor={fieldId(field)} className={labelClass}>
      {fieldLabel(field)}
      {mark(field)}
    </label>
  );

  const help = (field: Field, text: string) => (
    <p id={`${fieldId(field)}-aide`} className="mt-2 type-small text-gris-600">
      {text}
    </p>
  );

  const input = (
    field: "name" | "company" | "role" | "email" | "phone" | "companySite" | "moment",
    props: { type?: string; autoComplete?: string; inputMode?: "email" | "tel" | "text" | "url"; placeholder?: string; help?: string },
  ): ReactNode => (
    <div key={field}>
      {label(field)}
      <input
        {...a11y(field, props.help ? `${fieldId(field)}-aide` : undefined)}
        type={props.type ?? "text"}
        autoComplete={props.autoComplete}
        inputMode={props.inputMode}
        placeholder={props.placeholder}
        value={values[field]}
        onChange={(event) => onChange(field)(event.target.value)}
        onBlur={onBlur(field)}
        className={cn(controlClass, "h-12")}
      />
      {props.help && help(field, props.help)}
      {errorText(field)}
    </div>
  );

  const area = (field: "products" | "shippingAddress" | "message", rows: number, placeholder?: string) => {
    const maxLength = field === "message" ? MESSAGE_MAX - summaryData.packText.length : field === "products" ? 1000 : 400;
    return (
      <div key={field} className="md:col-span-2">
        {label(field)}
        <textarea
          {...a11y(field)}
          rows={rows}
          maxLength={maxLength}
          autoComplete={field === "shippingAddress" ? "street-address" : undefined}
          placeholder={placeholder}
          value={values[field]}
          onChange={(event) => onChange(field)(event.target.value)}
          onBlur={onBlur(field)}
          className={cn(controlClass, "resize-y py-3 leading-[1.625rem]", rows >= 4 ? "min-h-28" : "min-h-24")}
        />
        {errorText(field)}
      </div>
    );
  };

  const messagePlaceholder =
    type === "devis"
      ? t("placeholders.messageDevis")
      : type === "objet_sur_mesure"
        ? t("placeholders.messageSurMesure")
        : type === "dossier_fournisseur"
          ? t("placeholders.messageDossier")
          : undefined;

  const renderField = (field: Field): ReactNode => {
    switch (field) {
      case "name":
        return input("name", { autoComplete: "name" });
      case "company":
        return input("company", { autoComplete: "organization" });
      case "role":
        return input("role", { autoComplete: "organization-title", placeholder: t("placeholders.role") });
      case "email":
        return input("email", { type: "email", autoComplete: "email", inputMode: "email" });
      case "phone":
        return input("phone", { type: "tel", autoComplete: "tel", inputMode: "tel" });
      case "companySite":
        return input("companySite", { inputMode: "url", autoComplete: "url", placeholder: t("placeholders.companySite"), help: t("help.companySite") });
      case "moment":
        return input("moment", { placeholder: t("placeholders.moment") });
      case "headcount":
        return (
          <div key={field}>
            {label("headcount")}
            <div className="relative">
              <select
                {...a11y("headcount")}
                value={values.headcount}
                onChange={(event) => {
                  const next = { ...values, headcount: event.target.value };
                  setValues(next);
                  check("headcount", next);
                }}
                onBlur={onBlur("headcount")}
                className={cn(controlClass, "h-12 cursor-pointer appearance-none pr-11", !values.headcount && "text-gris-600")}
              >
                <option value="" disabled>
                  {t("placeholders.headcount")}
                </option>
                {HEADCOUNTS.map((headcount) => (
                  <option key={headcount} value={headcount}>
                    {t(`headcounts.${headcount}`)}
                  </option>
                ))}
              </select>
              <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-4 top-1/2 size-4 -translate-y-1/2" />
            </div>
            {errorText("headcount")}
          </div>
        );
      case "poles":
        return (
          <fieldset key={field} className="md:col-span-2" aria-describedby={errorFor("poles") ? errorId("poles") : undefined}>
            <legend className={labelClass}>
              {t("fields.poles")}
              {mark("poles")}
            </legend>
            <div className="flex flex-wrap gap-2">
              {POLES.map((pole, index) => (
                <label key={pole} className="relative">
                  <input
                    id={index === 0 ? fieldId("poles") : undefined}
                    type="checkbox"
                    name="poles"
                    value={pole}
                    checked={values.poles.includes(pole)}
                    onChange={() => togglePole(pole)}
                    onBlur={onBlur("poles")}
                    className="peer sr-only"
                  />
                  <span className={cn(choicePillClass, errorFor("poles") ? "border-erreur" : "border-gris-300 hover:border-noir")}>
                    {t(`poles.${pole}`)}
                  </span>
                </label>
              ))}
            </div>
            {errorText("poles")}
          </fieldset>
        );
      case "products":
        return area("products", 4, t("placeholders.products"));
      case "shippingAddress":
        return area("shippingAddress", 3);
      case "message":
        return area("message", 4, messagePlaceholder);
      case "addresses":
        return (
          <div key={field}>
            {label("addresses")}
            <input
              {...a11y("addresses", `${fieldId("addresses")}-aide`)}
              type="number"
              min={1}
              max={10000}
              step={1}
              inputMode="numeric"
              value={values.addresses}
              onChange={(event) => onChange("addresses")(event.target.value)}
              onBlur={onBlur("addresses")}
              className={cn(controlClass, "h-12")}
            />
            {help("addresses", t("help.addresses"))}
            {errorText("addresses")}
          </div>
        );
      case "date":
        return (
          <div key={field}>
            {label("date")}
            <input
              {...a11y("date")}
              type="date"
              // Minimum = aujourd'hui à Paris, posé au focus (une date calculée au rendu serait figée par le pré-rendu).
              onFocus={(event) => {
                event.currentTarget.min = todayInParis();
              }}
              value={values.date}
              onChange={(event) => onChange("date")(event.target.value)}
              onBlur={onBlur("date")}
              className={cn(controlClass, "h-12")}
            />
            {errorText("date")}
          </div>
        );
      case "logo":
        if (showConfigLogo) return null;
        return (
          <div key={field} className="md:col-span-2">
            <LogoAttachment
              id={`${id}-logo`}
              attachment={attachment}
              error={attachmentError}
              label={fieldLabel("logo")}
              help={type === "objet_sur_mesure" ? t("help.logoSurMesure") : undefined}
              onSelect={(file) =>
                void validateAttachment(file).then((error) => {
                  setAttachmentError(error);
                  setAttachment(error ? null : { file, source: "visiteur" });
                  setErrors((current) => ({ ...current, logo: undefined }));
                })
              }
              onRemove={() => {
                setAttachment(null);
                setAttachmentError(null);
                requestAnimationFrame(() => document.getElementById(`${id}-logo`)?.focus());
              }}
            />
            {!attachmentError && errorText("logo")}
          </div>
        );
    }
  };

  /* ---------- Confirmation (B10) ---------- */
  if (status === "sent") {
    const Heading = confirmationHeading;
    const text = type === "rappel" ? t("success.textRappel") : type === "acces_espace" ? t("success.textAcces") : t("success.text");
    return (
      <div data-form-state="succes" role="status" className="flex flex-col items-start">
        <span aria-hidden="true" className="grid size-14 place-items-center rounded-full bg-succes/10 text-succes">
          <CircleCheck className="size-7" strokeWidth={1.75} />
        </span>
        <Heading ref={confirmationRef} tabIndex={-1} className="type-h3 mt-5 outline-none">
          {t("success.title")}
        </Heading>
        <p className="mt-2 text-gris-600">{text}</p>
        {type !== "acces_espace" && (
          <p className="mt-2 text-gris-600">
            {t.rich("success.phone", {
              tel: (chunks) => (
                <a href={site.phone.href} className="whitespace-nowrap font-semibold text-noir underline underline-offset-4">
                  {chunks}
                </a>
              ),
            })}
          </p>
        )}
        {sentFromSelection && (
          <p className="mt-2 text-gris-600">
            {t("success.selectionKept")}{" "}
            <button type="button" onClick={() => clearSelection()} className="font-semibold text-noir underline underline-offset-4">
              {t("success.clearSelection")}
            </button>
          </p>
        )}
        <div className="mt-6 flex w-full flex-col items-start gap-4 md:flex-row md:items-center">
          {type === "catalogue" && (
            <Link href="/entreprises/votre-logo" className={cn(buttonVariants({ variant: "secondaire" }), "w-full md:w-auto")}>
              {t("success.tryLogo")}
              <ArrowRight aria-hidden="true" className="arrow-slide" />
            </Link>
          )}
          {type === "objet_sur_mesure" && (
            <Link href="/entreprises/catalogue" className={cn(buttonVariants({ variant: "secondaire" }), "w-full md:w-auto")}>
              {t("success.viewCatalogue")}
            </Link>
          )}
          {type === "acces_espace" ? (
            ESPACE_CLIENT_URL && (
              <a href={`${ESPACE_CLIENT_URL}/connexion`} className="inline-flex min-h-11 items-center font-semibold text-noir underline underline-offset-4">
                {t("success.signIn")}
              </a>
            )
          ) : (
            <button type="button" onClick={again} className="inline-flex min-h-11 items-center font-semibold text-noir underline underline-offset-4">
              {t("success.again")}
            </button>
          )}
        </div>
      </div>
    );
  }

  /* ---------- Formulaire ---------- */
  const sending = status === "sending";
  const selector = types.length > 1;

  return (
    <div data-form-state={status}>
      <Suspense fallback={null}>
        <UrlPreset onPreset={applyPreset} />
      </Suspense>
      <p role="status" aria-live="polite" className="sr-only">
        {live}
      </p>

      <form ref={formRef} noValidate onSubmit={onSubmit} aria-describedby={`${id}-note`} aria-busy={sending || undefined}>
        {(status === "fieldErrors" || status === "rate" || status === "error") && (
          <div role="alert" className="mb-6 rounded-field border border-erreur/30 bg-erreur/5 px-4 py-3">
            <p className="flex items-start gap-2 type-small font-semibold text-erreur">
              <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              <span>
                {status === "fieldErrors"
                  ? t("states.fieldErrors")
                  : status === "rate"
                    ? t("states.rate")
                    : t.rich("states.error", {
                        mail: (chunks) => (
                          <a href={`mailto:${site.email}`} className="underline underline-offset-2">
                            {chunks}
                          </a>
                        ),
                        tel: (chunks) => (
                          <a href={site.phone.href} className="whitespace-nowrap underline underline-offset-2">
                            {chunks}
                          </a>
                        ),
                      })}
              </span>
            </p>
            {(status === "rate" || status === "error") && (
              <button
                type="button"
                onClick={() => retry(status === "rate" ? 2 : attemptRef.current)}
                className={cn(buttonVariants({ variant: "secondaire", size: "compact" }), "mt-3 w-full md:w-auto")}
              >
                <RotateCcw aria-hidden="true" />
                {t("states.retry")}
              </button>
            )}
          </div>
        )}

        <fieldset disabled={sending} className="min-w-0">
          {selector && (
            <fieldset className="mb-6">
              <legend className={labelClass}>
                {t("typeLegend")}
                <span aria-hidden="true"> *</span>
                <span className="sr-only"> {t("required")}</span>
              </legend>
              <div role="radiogroup" className="flex flex-wrap gap-2">
                {types.map((option) => (
                  <label key={option} className="relative">
                    <input
                      type="radio"
                      name="requestType"
                      value={option}
                      checked={type === option}
                      onChange={() => changeType(option)}
                      className="peer sr-only"
                    />
                    <span className={cn(choicePillClass, "border-gris-300 hover:border-noir")}>{t(`types.${option as "devis"}`)}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          {summary && <SummaryBlock id={`${id}-resume`} summary={summary} published={published} error={errorText("summary")} />}

          {showConfigLogo && configLogoPreview && (
            <div className="mb-6 flex items-center gap-4 rounded-card border border-gris-200 bg-white p-4">
              <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-[8px] border border-gris-200 bg-gris-100">
                {/* Fichier local (URL blob) : un SVG reste inerte dans un <img>. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={configLogoPreview} alt={t("summary.logoAlt")} className="size-full object-contain p-1" />
              </span>
              <p className="min-w-0 flex-1 text-[0.9375rem] font-semibold">{t("summary.logo")}</p>
              <button
                type="button"
                id={`${id}-logo`}
                onClick={() => {
                  setConfigLogoRemoved(true);
                  setErrors((current) => ({ ...current, logo: undefined }));
                }}
                className="inline-flex min-h-11 items-center font-semibold text-noir underline underline-offset-4"
              >
                {t("summary.logoRemove")}
              </button>
            </div>
          )}
          {showConfigLogo && errorText("logo")}

          <p id={`${id}-note`} className="mb-6 type-small text-gris-600">
            {t("requiredNote")}
          </p>

          <HoneypotField value={honeypot} onChange={setHoneypot} />

          <div className="grid gap-5 md:grid-cols-2">{visible.map((field) => renderField(field))}</div>

          <div className="mt-8 flex flex-col gap-4">
            <button
              type="submit"
              disabled={sending}
              aria-disabled={sending || undefined}
              // Mobile : un libellé long passe à la ligne au lieu d'élargir la page (52 px de haut sur une ligne).
              className={cn(
                buttonVariants({ variant: "principal" }),
                "w-full disabled:cursor-wait disabled:opacity-80 max-md:h-auto max-md:min-h-[52px] max-md:whitespace-normal max-md:py-3 max-md:leading-5 md:w-fit",
              )}
            >
              {sending ? (
                <>
                  <LoaderCircle aria-hidden="true" className="animate-spin" />
                  {t("states.sending")}
                </>
              ) : (
                <>
                  {t(`submit.${type}`)}
                  <ArrowRight aria-hidden="true" className="arrow-slide" />
                </>
              )}
            </button>
            <p className="type-small text-gris-600">
              {tf.rich("note", {
                link: (chunks) => (
                  <Link href="/confidentialite" className="font-semibold text-noir underline underline-offset-4">
                    {chunks}
                  </Link>
                ),
              })}
            </p>
          </div>
        </fieldset>
      </form>
    </div>
  );
}

/* ------------------------------------------------------------------------------------------------------------------ */
/* Résumé au-dessus du formulaire (B5)                                                                               */
/* ------------------------------------------------------------------------------------------------------------------ */

function Thumb({ src }: { src: string | null }) {
  return (
    <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-[8px] bg-gris-100">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src && <img src={src} alt="" width={48} height={48} className="size-full object-cover" />}
    </span>
  );
}

function SummaryBlock({ id, summary, published, error }: { id: string; summary: Summary; published: Set<string> | null; error: ReactNode }) {
  const t = useTranslations("demande.summary");
  const locale = useLocale();
  const name = (item: { name: string; nameEn: string | null }) => (locale === "en" ? (item.nameEn ?? item.name) : item.name);
  const qty = (value: number | null) => (value && value >= 1 ? t("qty", { qty: formatNumber(value, locale === "en" ? "en-GB" : "fr-FR") }) : t("qtyUnknown"));

  let title: string;
  let rows: ReactNode[];
  let settings: string | null = null;
  let link: ReactNode;
  if (summary.from === "selection") {
    title = t("titleSelection");
    rows = summary.items.map((item) => {
      const retired = published !== null && !published.has(item.ref);
      return (
        <li key={item.ref} className="flex items-center gap-3 py-3">
          <Thumb src={item.photo160} />
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">{name(item)}</span>
            <span className="block type-small text-gris-600">{t("ref", { ref: item.ref })}</span>
          </span>
          <span className="type-small text-gris-600">{retired ? t("retired") : qty(item.qty)}</span>
        </li>
      );
    });
    link = (
      <Link href="/entreprises/ma-selection" className="inline-flex min-h-11 items-center font-semibold text-noir underline underline-offset-4">
        {t("editSelection")}
      </Link>
    );
  } else if (summary.from === "objet") {
    title = t("titleObjet");
    const { objet } = summary;
    rows = [
      <li key={objet.ref} className="flex items-center gap-3 py-3">
        <Thumb src={objet.photo160} />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{name(objet)}</span>
          <span className="block type-small text-gris-600">{t("ref", { ref: objet.ref })}</span>
        </span>
        <span className="type-small text-gris-600">{t("qtyUnknown")}</span>
      </li>,
    ];
    link = (
      <Link
        href={{ pathname: "/entreprises/catalogue/[famille]/[objet]", params: { famille: objet.family, objet: objet.slug } }}
        className="inline-flex min-h-11 items-center font-semibold text-noir underline underline-offset-4"
      >
        {t("viewObjet")}
      </Link>
    );
  } else {
    title = t("titlePack");
    const { pack } = summary;
    rows = packLines(pack).map((line) => (
      <li key={line.key} className="flex items-center gap-3 py-3">
        <Thumb src={line.photo160} />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{name(line)}</span>
          <span className="block type-small text-gris-600">{t("placement", { label: line.placementLabel })}</span>
        </span>
        <span className="type-small text-gris-600">{qty(line.qty)}</span>
      </li>
    ));
    settings = t("settings", { color: t(`colors.${pack.logoColor}`), size: String(pack.sliderPct) });
    link = (
      <Link
        href={{ pathname: "/entreprises/votre-logo", query: { reprendre: "1" } }}
        className="inline-flex min-h-11 items-center font-semibold text-noir underline underline-offset-4"
      >
        {t("editPack")}
      </Link>
    );
  }

  return (
    <div id={id} tabIndex={-1} className="mb-6 rounded-card border border-gris-200 bg-white p-4 outline-none md:p-5">
      <h3 className="type-h3">{title}</h3>
      <ul className="mt-2 divide-y divide-gris-200">{rows}</ul>
      {settings && <p className="mt-2 type-small text-gris-600">{settings}</p>}
      <div className="mt-2">{link}</div>
      {error}
    </div>
  );
}
