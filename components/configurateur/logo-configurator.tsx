"use client";

import Image from "next/image";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type DragEvent as ReactDragEvent,
  type KeyboardEvent,
} from "react";
import { ArrowLeft, ArrowRight, Download, LayoutGrid } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { ProductPreview, type PreviewLogo } from "@/components/configurateur/product-preview";
import { PreviewStage } from "@/components/configurateur/preview-stage";
import { ChoicePills, LogoDropzone, QuantityStepper, SettingsBlock, Switch } from "@/components/configurateur/parts";
import { MobileQuoteBar } from "@/components/sourcing/mobile-quote-bar";
import { buttonVariants } from "@/components/ui/button";
import {
  canvasToBlob,
  checkLogoFile,
  hasWhiteBackground,
  loadImage,
  processLogo,
  rasterizeLogo,
  recolorLogo,
  renderPreviewPng,
  snapshotLogo,
  type LogoError,
} from "@/lib/configurateur/logo";
import { encodePack, type PackItem } from "@/lib/configurateur/pack";
import { LOGO_MAX_BYTES as ATTACHMENT_MAX_BYTES } from "@/lib/formulaires/fichier";
import { clearConfiguratorLogo, saveConfiguratorLogo } from "@/lib/formulaires/logo-transfert";
import {
  LOGO_EXEMPLE,
  PRODUITS,
  TAILLE,
  logoBlend,
  produitByKey,
  zoneOf,
  type Ink,
  type PlacementKey,
  type Produit,
  type ProduitKey,
} from "@/lib/configurateur/produits";
import type { MediaSource } from "@/lib/media";
import { devisEntreprisesHref } from "@/lib/rayons";
import { cn, formatNumber } from "@/lib/utils";

type Color = "original" | "blanc" | "noir";
type Variants = { original: string; blanc: string; noir: string; ink: Ink };
type UserLogo = { name: string; base: HTMLCanvasElement };
type BlockKey = "logo" | "color" | "size" | "placement";

/** Logo d'exemple NOVA : SVG noir et sa version blanche, aucune conversion nécessaire. */
const EXAMPLE: Variants = { original: LOGO_EXEMPLE.noir, blanc: LOGO_EXEMPLE.blanc, noir: LOGO_EXEMPLE.noir, ink: "fonce" };
const COLORS: Color[] = ["original", "blanc", "noir"];

/** Stockage de session (sur l'appareil uniquement) : réglages, quantités et copie du logo (1 200 px, ou 800 px si le
 *  stockage est plein), pour les retrouver au retour sur la page. Effacé à la fermeture de l'onglet. */
const STORAGE = "bsa-configurateur";
const STORAGE_LOGO = "bsa-configurateur-logo";

function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(query);
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/**
 * Configurateur « Votre logo partout » (/entreprises/votre-logo, session 3). Tout se passe dans le navigateur :
 * le logo n'est envoyé que si le visiteur le joint à une demande de devis (copie IndexedDB, session 4). Desktop : aperçu (60 %, collant) + vignettes, réglages à droite (40 %).
 * Mobile : aperçu pleine largeur, vignettes en défilement horizontal aimanté, réglages en accordéon, barre fixe
 * « Demander un devis pour ce pack ». Vue « Pack complet » : les 8 produits et leurs quantités.
 */
export function LogoConfigurator({ sources }: { sources: Record<string, MediaSource | null> }) {
  const t = useTranslations("configurateur");
  const locale = useLocale();
  const desktop = useMediaQuery("(min-width: 64rem)");

  const [productKey, setProductKey] = useState<ProduitKey>("mug");
  const [placements, setPlacements] = useState<Partial<Record<ProduitKey, PlacementKey>>>({});
  const [color, setColor] = useState<Color>("original");
  const [removeWhite, setRemoveWhite] = useState(false);
  const [size, setSize] = useState<number>(TAILLE.defaut);
  const [quantities, setQuantities] = useState<Partial<Record<ProduitKey, number>>>({});
  const [view, setView] = useState<"apercu" | "pack">("apercu");
  const [open, setOpen] = useState<Record<BlockKey, boolean>>({ logo: true, color: false, size: false, placement: false });
  const [userLogo, setUserLogo] = useState<UserLogo | null>(null);
  const [processed, setProcessed] = useState<{ logo: UserLogo; variants: Variants } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<LogoError | null>(null);
  const [dragging, setDragging] = useState(false);
  const [message, setMessage] = useState("");
  const [restored, setRestored] = useState(false);

  const thumbRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const packTitleRef = useRef<HTMLHeadingElement>(null);
  const packButtonRef = useRef<HTMLButtonElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const dragDepth = useRef(0);

  const produit: Produit = produitByKey(productKey) ?? PRODUITS[0];
  const placementOf = (item: Produit) => zoneOf(item, placements[item.key as ProduitKey]).key;
  const variants = userLogo && processed ? processed.variants : EXAMPLE;
  const productName = (item: Produit) => t(`products.${item.key as ProduitKey}.name`);

  /** Annonce pour les lecteurs d'écran (zone `aria-live`), même si le message se répète. */
  const announce = useCallback((text: string) => setMessage((current) => (current === text ? `${text} ` : text)), []);

  /** Logo affiché sur un produit : couleur choisie ; en « Couleurs d'origine », un logo foncé passe en blanc sur
   *  un produit sombre, et un logo clair passe en noir sur un produit pâle (sinon il serait invisible). */
  const autoColor = (item: Produit): "blanc" | "noir" | null => {
    if (color !== "original") return null;
    if (item.tone === "sombre" && variants.ink === "fonce") return "blanc";
    if (item.pale && variants.ink === "clair") return "noir";
    return null;
  };
  const logoFor = (item: Produit): PreviewLogo => {
    const effective = color === "original" ? (autoColor(item) ?? "original") : color;
    if (effective === "blanc") return { src: variants.blanc, ink: "clair" };
    if (effective === "noir") return { src: variants.noir, ink: "fonce" };
    return { src: variants.original, ink: variants.ink };
  };
  const auto = autoColor(produit);

  /* ---------- Restauration (retour sur la page) puis sauvegarde des réglages ---------- */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const saved = JSON.parse(sessionStorage.getItem(STORAGE) ?? "null");
        if (saved && typeof saved === "object") {
          if (produitByKey(saved.product)) setProductKey(saved.product);
          if (saved.placements && typeof saved.placements === "object") setPlacements(saved.placements);
          if (COLORS.includes(saved.color)) setColor(saved.color);
          if (typeof saved.size === "number") setSize(Math.min(TAILLE.max, Math.max(TAILLE.min, saved.size)));
          if (typeof saved.removeWhite === "boolean") setRemoveWhite(saved.removeWhite);
          if (saved.quantities && typeof saved.quantities === "object") setQuantities(saved.quantities);
        }
        const logo = JSON.parse(sessionStorage.getItem(STORAGE_LOGO) ?? "null");
        if (logo?.data?.startsWith?.("data:image/png;base64,")) {
          const image = await loadImage(logo.data);
          const base = document.createElement("canvas");
          base.width = image.naturalWidth;
          base.height = image.naturalHeight;
          base.getContext("2d")?.drawImage(image, 0, 0);
          if (!cancelled) setUserLogo({ name: String(logo.name ?? ""), base });
        } else {
          // Nouvelle session sans logo : la copie transmise au devis (IndexedDB) d'une visite précédente est effacée.
          void clearConfiguratorLogo();
        }
      } catch {
        // Stockage indisponible ou illisible : on repart des réglages par défaut.
      }
      if (!cancelled) setRestored(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!restored) return;
    try {
      sessionStorage.setItem(
        STORAGE,
        JSON.stringify({ product: productKey, placements, color, size, removeWhite, quantities }),
      );
    } catch {
      // Stockage plein ou désactivé : sans conséquence.
    }
  }, [restored, productKey, placements, color, size, removeWhite, quantities]);

  /* ---------- Préparation du logo (canvas) : fond blanc, recoloration, encre ---------- */
  useEffect(() => {
    if (!userLogo) return;
    let cancelled = false;
    (async () => {
      const result = processLogo(userLogo.base, removeWhite);
      const blobs = await Promise.all(
        [result.canvas, recolorLogo(result.canvas, "blanc"), recolorLogo(result.canvas, "noir")].map(canvasToBlob),
      );
      if (cancelled) return;
      const [original, blanc, noir] = blobs.map((blob) => URL.createObjectURL(blob));
      setProcessed({ logo: userLogo, variants: { original, blanc, noir, ink: result.ink } });
    })().catch(() => {
      if (!cancelled) setError("read");
    });
    return () => {
      cancelled = true;
    };
  }, [userLogo, removeWhite]);

  // Les URL locales remplacées sont libérées une fois les nouvelles affichées.
  useEffect(() => {
    if (!processed) return;
    const { original, blanc, noir } = processed.variants;
    return () => [original, blanc, noir].forEach((url) => URL.revokeObjectURL(url));
  }, [processed]);

  /* ---------- Fichier : contrôle, lecture, stockage local ---------- */
  const onFile = useCallback(
    async (file: File) => {
      setError(null);
      const check = await checkLogoFile(file);
      if (!check.ok) {
        setError(check.error);
        return;
      }
      setLoading(true);
      try {
        const base = await rasterizeLogo(file, check.kind);
        setRemoveWhite(hasWhiteBackground(base));
        setUserLogo({ name: file.name, base });
        setOpen((current) => ({ ...current, color: true }));
        announce(t("live.loaded", { name: file.name }));
        // Copie sur l'appareil (IndexedDB) pour la pré-attacher au devis Entreprises : le fichier d'origine, ou sa
        // version PNG de 1 200 px s'il dépasse la limite d'envoi (3 Mo).
        void (async () => {
          const blob = file.size <= ATTACHMENT_MAX_BYTES ? file : await canvasToBlob(base);
          const name = blob === file ? file.name : `${file.name.replace(/\.[^.]*$/, "") || "logo"}.png`;
          await saveConfiguratorLogo(blob, name);
        })().catch(() => {});
        // Copie pour le retour sur la page : 1 200 px (net sur iPhone), sinon 800 px si le stockage est plein.
        const stored = [undefined, 800].some((maxSide) => {
          try {
            sessionStorage.setItem(STORAGE_LOGO, JSON.stringify({ name: file.name, data: snapshotLogo(base, maxSide) }));
            return true;
          } catch {
            return false;
          }
        });
        if (!stored) {
          // Stockage plein ou désactivé : le logo reste affiché, il ne sera simplement pas retrouvé au retour.
          try {
            sessionStorage.removeItem(STORAGE_LOGO);
          } catch {}
        }
      } catch {
        setError("read");
      } finally {
        setLoading(false);
      }
    },
    [announce, t],
  );

  const removeLogo = () => {
    setUserLogo(null);
    setProcessed(null);
    setRemoveWhite(false);
    setError(null);
    try {
      sessionStorage.removeItem(STORAGE_LOGO);
    } catch {}
    void clearConfiguratorLogo();
    announce(t("live.removed"));
  };

  // Glisser-déposer : partout sur le configurateur ; ailleurs, le navigateur n'ouvre pas le fichier.
  useEffect(() => {
    const stop = (event: DragEvent) => {
      if (event.dataTransfer?.types.includes("Files")) event.preventDefault();
    };
    window.addEventListener("dragover", stop);
    window.addEventListener("drop", stop);
    return () => {
      window.removeEventListener("dragover", stop);
      window.removeEventListener("drop", stop);
    };
  }, []);

  const dropHandlers = {
    onDragEnter: (event: ReactDragEvent) => {
      if (!event.dataTransfer.types.includes("Files")) return;
      dragDepth.current += 1;
      setDragging(true);
    },
    onDragOver: (event: ReactDragEvent) => {
      if (event.dataTransfer.types.includes("Files")) event.preventDefault();
    },
    onDragLeave: () => {
      dragDepth.current = Math.max(0, dragDepth.current - 1);
      if (dragDepth.current === 0) setDragging(false);
    },
    onDrop: (event: ReactDragEvent) => {
      event.preventDefault();
      dragDepth.current = 0;
      setDragging(false);
      const file = event.dataTransfer.files?.[0];
      if (file) {
        if (view === "pack") setView("apercu");
        void onFile(file);
      }
    },
  };

  /* ---------- Produit (vignettes : groupe de boutons radio, flèches du clavier) ---------- */
  const selectProduct = (key: ProduitKey, focus = false) => {
    setProductKey(key);
    const index = PRODUITS.findIndex((item) => item.key === key);
    const item = PRODUITS[index];
    announce(t("live.product", { product: productName(item) }));
    if (focus) {
      const button = thumbRefs.current[index];
      button?.focus();
      button?.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  };

  const onThumbKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = PRODUITS.findIndex((item) => item.key === productKey);
    const last = PRODUITS.length - 1;
    const next =
      event.key === "ArrowRight" || event.key === "ArrowDown"
        ? index === last ? 0 : index + 1
        : event.key === "ArrowLeft" || event.key === "ArrowUp"
          ? index === 0 ? last : index - 1
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? last
              : null;
    if (next === null) return;
    event.preventDefault();
    selectProduct(PRODUITS[next].key, true);
  };

  /* ---------- Réglages ---------- */
  const changeColor = (value: Color) => {
    setColor(value);
    announce(t("live.color", { color: t(`colors.${value}`) }));
  };
  const changeRemoveWhite = (value: boolean) => {
    setRemoveWhite(value);
    announce(t(value ? "live.removeWhiteOn" : "live.removeWhiteOff"));
  };
  const changePlacement = (value: PlacementKey) => {
    setPlacements((current) => ({ ...current, [productKey]: value }));
    announce(t("live.placement", { placement: t(`placements.${value}`) }));
  };
  const setQuantity = (key: ProduitKey, value: number) => setQuantities((current) => ({ ...current, [key]: value }));
  const toggle = (key: BlockKey) => setOpen((current) => ({ ...current, [key]: !current[key] }));

  /* ---------- Pack et devis ---------- */
  const total = PRODUITS.reduce((sum, item) => sum + (quantities[item.key as ProduitKey] ?? 0), 0);
  const packItems = (): PackItem[] => {
    const chosen = PRODUITS.filter((item) => (quantities[item.key as ProduitKey] ?? 0) > 0);
    const list = chosen.length ? chosen : view === "pack" ? PRODUITS : [produit];
    return list.map((item) => ({
      product: item.key as ProduitKey,
      placement: placementOf(item),
      quantity: quantities[item.key as ProduitKey] ?? 0,
    }));
  };
  const quoteHref = devisEntreprisesHref("logo", encodePack(packItems()));

  const showPack = () => {
    setView("pack");
    announce(t("live.packView"));
    requestAnimationFrame(() => {
      packTitleRef.current?.focus({ preventScroll: true });
      rootRef.current?.scrollIntoView({ block: "start" });
    });
  };
  const showPreview = () => {
    setView("apercu");
    announce(t("live.previewView"));
    requestAnimationFrame(() => {
      packButtonRef.current?.focus({ preventScroll: true });
      rootRef.current?.scrollIntoView({ block: "start" });
    });
  };

  const download = async () => {
    const logo = logoFor(produit);
    try {
      const blob = await renderPreviewPng({
        produit,
        photo: sources[produit.key]?.src ?? null,
        logo: logo.src,
        placement: placementOf(produit),
        size: size / 100,
        blend: logoBlend(produit.tone, logo.ink),
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = t("fileName", { product: produit.key });
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      announce(t("live.downloaded"));
    } catch {
      setError("read");
    }
  };

  /** Texte alternatif de l'aperçu : celui du produit réellement affiché (sa photo peut être encore en chargement). */
  const altFor = (item: Produit) =>
    t(userLogo ? "alt.user" : "alt.example", {
      product: t(`products.${item.key as ProduitKey}.alt`),
      placement: t(`placements.${placementOf(item)}`),
    });

  return (
    <div ref={rootRef} className="scroll-mt-(--scroll-offset)" {...dropHandlers}>
      <p aria-live="polite" className="sr-only">
        {message}
      </p>

      {view === "apercu" ? (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-12">
          {/* ---------- Aperçu (collant en desktop) + vignettes ---------- */}
          <div className="min-w-0">
            {/* Collant sous l'en-tête : déplié (160 px) ou condensé (64 px, attribut data-condensed). */}
            <div className="transition-[top] duration-250 ease-(--ease-bsa) lg:sticky lg:top-[calc(var(--header-total)+24px)] lg:[html:has([data-condensed])_&]:top-[calc(var(--header-condensed-h)+24px)]">
              <div className="relative -mx-(--gutter) md:mx-0 lg:mx-auto lg:max-w-[min(100%,calc(100svh-var(--header-condensed-h)-72px-16px-48px))]">
                <PreviewStage
                  produits={PRODUITS}
                  activeKey={productKey}
                  sources={sources}
                  layerFor={(item) => ({ placement: placementOf(item), logo: logoFor(item), size: size / 100 })}
                  altFor={altFor}
                  sizes="(min-width: 80rem) 700px, (min-width: 64rem) 56vw, (min-width: 48rem) calc(100vw - 64px), 100vw"
                  className="md:rounded-card"
                />
                {!userLogo && (
                  <p className="pointer-events-none absolute left-3 top-3 max-w-[calc(100%-24px)] rounded-pill bg-[rgb(255_255_255/0.92)] px-3 py-1.5 text-[0.8125rem] font-semibold leading-5 backdrop-blur-[12px] md:left-4 md:top-4">
                    {t("example")}
                  </p>
                )}
              </div>

              <div
                role="radiogroup"
                aria-label={t("productsLabel")}
                onKeyDown={onThumbKey}
                className="-mx-(--gutter) mt-4 flex snap-x snap-mandatory scroll-px-(--gutter) gap-2 overflow-x-auto px-(--gutter) py-1 [scrollbar-width:none] md:mx-0 md:scroll-px-0 md:px-0 lg:mx-auto lg:grid lg:max-w-[min(100%,calc(100svh-var(--header-condensed-h)-72px-16px-48px))] lg:grid-cols-[repeat(8,minmax(0,72px))] lg:overflow-visible"
              >
                {PRODUITS.map((item, index) => {
                  const active = item.key === productKey;
                  const source = sources[item.key];
                  return (
                    <button
                      key={item.key}
                      ref={(node) => {
                        thumbRefs.current[index] = node;
                      }}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      aria-label={productName(item)}
                      tabIndex={active ? 0 : -1}
                      onClick={() => selectProduct(item.key as ProduitKey)}
                      className={cn(
                        "relative size-[72px] shrink-0 snap-start overflow-hidden rounded-box border-2 bg-gris-100 transition-colors duration-200 lg:aspect-square lg:size-auto",
                        active ? "border-noir" : "border-transparent hover:border-gris-300",
                      )}
                    >
                      {source ? (
                        <Image src={source.src} alt="" fill sizes="72px" loading="eager" className="object-cover" />
                      ) : (
                        <item.icon aria-hidden="true" className="absolute inset-0 m-auto size-7 text-gris-400" strokeWidth={1.25} />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* ---------- Réglages ---------- */}
          <div className="min-w-0 lg:border-t lg:border-gris-200">
            <SettingsBlock title={t("blocks.logo")} open={open.logo} onToggle={() => toggle("logo")} desktop={desktop}>
              <LogoDropzone
                logo={userLogo ? { name: userLogo.name, thumbnail: variants.original } : null}
                dragging={dragging}
                loading={loading}
                error={error}
                onFile={(file) => void onFile(file)}
                onRemove={removeLogo}
              />
            </SettingsBlock>

            <SettingsBlock title={t("blocks.color")} open={open.color} onToggle={() => toggle("color")} desktop={desktop}>
              <ChoicePills
                legend={t("blocks.color")}
                name="couleur"
                options={COLORS.map((value) => ({ value, label: t(`colors.${value}`) }))}
                value={color}
                onChange={changeColor}
              />
              {auto && (
                <p className="mt-3 text-[0.8125rem] leading-5 text-gris-600">
                  {t(auto === "blanc" ? "autoWhite" : "autoBlack")}
                </p>
              )}
              <div className="mt-5">
                <Switch
                  checked={removeWhite}
                  onChange={changeRemoveWhite}
                  label={t("removeWhite")}
                  hint={t("removeWhiteHint")}
                  disabled={!userLogo}
                />
              </div>
            </SettingsBlock>

            <SettingsBlock title={t("blocks.size")} open={open.size} onToggle={() => toggle("size")} desktop={desktop}>
              <div className="flex items-center gap-4">
                <input
                  type="range"
                  min={TAILLE.min}
                  max={TAILLE.max}
                  step={TAILLE.step}
                  value={size}
                  aria-label={t("blocks.size")}
                  aria-valuetext={t("sizeValue", { value: size })}
                  onChange={(event) => setSize(Number(event.target.value))}
                  className="h-11 min-w-0 flex-1 cursor-pointer accent-noir"
                />
                <output className="w-14 shrink-0 text-right text-[0.9375rem] font-semibold tabular-nums">
                  {t("sizeValue", { value: size })}
                </output>
              </div>
            </SettingsBlock>

            <SettingsBlock
              title={t("blocks.placement")}
              open={open.placement}
              onToggle={() => toggle("placement")}
              desktop={desktop}
            >
              <ChoicePills
                legend={t("blocks.placement")}
                name="emplacement"
                options={produit.placements.map((item) => ({ value: item.key, label: t(`placements.${item.key}`) }))}
                value={placementOf(produit)}
                onChange={changePlacement}
              />
            </SettingsBlock>

            <SettingsBlock title={t("blocks.actions")} open onToggle={() => {}} desktop={desktop} collapsible={false}>
              <div className="grid gap-3 xl:grid-cols-2">
                <button
                  ref={packButtonRef}
                  type="button"
                  onClick={showPack}
                  className={cn(buttonVariants({ variant: "secondaire" }), "w-full")}
                >
                  <LayoutGrid aria-hidden="true" />
                  {t("actions.pack")}
                </button>
                <button type="button" onClick={() => void download()} className={cn(buttonVariants({ variant: "secondaire" }), "w-full")}>
                  <Download aria-hidden="true" />
                  {t("actions.download")}
                </button>
                <Link href={quoteHref} className={cn(buttonVariants({ variant: "principal" }), "w-full xl:col-span-2")}>
                  {t("actions.quote")}
                  <ArrowRight aria-hidden="true" className="arrow-slide" />
                </Link>
              </div>
            </SettingsBlock>
          </div>
        </div>
      ) : (
        /* ---------- Vue « Pack complet » ---------- */
        <section aria-labelledby="pack-titre">
          <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
            <div>
              <h2 id="pack-titre" ref={packTitleRef} tabIndex={-1} className="type-h2 outline-none">
                {t("pack.title")}
              </h2>
              <p className="mt-3 type-lead text-gris-600">{t("pack.lead")}</p>
            </div>
            <button type="button" onClick={showPreview} className={cn(buttonVariants({ variant: "secondaire" }), "w-full md:w-auto")}>
              <ArrowLeft aria-hidden="true" />
              {t("actions.back")}
            </button>
          </div>

          <ul className="mt-(--head-gap) grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
            {PRODUITS.map((item) => {
              const key = item.key as ProduitKey;
              const name = productName(item);
              return (
                <li key={key} className="flex flex-col overflow-hidden rounded-card border border-gris-200 bg-white">
                  <ProductPreview
                    produit={item}
                    source={sources[key] ?? null}
                    placement={placementOf(item)}
                    logo={logoFor(item)}
                    size={size / 100}
                    sizes="(min-width: 80rem) 296px, (min-width: 64rem) 23vw, (min-width: 48rem) 46vw, 44vw"
                  />
                  <div className="flex flex-1 flex-col p-3 md:p-4">
                    <h3 className="text-[0.9375rem] font-semibold leading-5">{name}</h3>
                    <p className="mt-0.5 text-[0.8125rem] leading-5 text-gris-600">{t(`placements.${placementOf(item)}`)}</p>
                    <div className="mt-auto pt-3">
                      <QuantityStepper
                        value={quantities[key] ?? 0}
                        onChange={(value) => setQuantity(key, value)}
                        label={t("pack.quantity", { product: name })}
                        decreaseLabel={t("pack.decrease", { product: name })}
                        increaseLabel={t("pack.increase", { product: name })}
                      />
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="mt-6 flex flex-col gap-4 rounded-card border border-gris-200 bg-white p-5 md:flex-row md:items-center md:justify-between md:p-6">
            <p className="flex items-baseline gap-3" aria-live="polite">
              <span className="type-small text-gris-600">{t("pack.total")}</span>
              <span className="font-display text-[1.75rem] font-extrabold leading-8 tracking-[-0.02em]">
                {t("pack.items", { count: total, formatted: formatNumber(total, locale) })}
              </span>
            </p>
            <Link href={quoteHref} className={cn(buttonVariants({ variant: "principal" }), "w-full md:w-auto")}>
              {t("actions.quote")}
              <ArrowRight aria-hidden="true" className="arrow-slide" />
            </Link>
          </div>
        </section>
      )}

      <MobileQuoteBar quoteHref={quoteHref} quoteLabel={t("actions.quote")} alwaysVisible />
    </div>
  );
}
