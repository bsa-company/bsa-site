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
  type MouseEvent as ReactMouseEvent,
} from "react";
import { ArrowLeft, ArrowRight, Download, LayoutGrid } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { CataloguePreview, type CatalogueLogo } from "@/components/configurateur/catalogue-preview";
import { ProductPreview, type PreviewLogo } from "@/components/configurateur/product-preview";
import { PreviewStage } from "@/components/configurateur/preview-stage";
import { ChoicePills, LogoDropzone, QuantityStepper, SettingsBlock, Switch } from "@/components/configurateur/parts";
import { MobileQuoteBar } from "@/components/sourcing/mobile-quote-bar";
import { buttonVariants } from "@/components/ui/button";
import {
  canvasToBlob,
  checkLogoFile,
  hasWhiteBackground,
  processLogo,
  rasterizeLogo,
  recolorLogo,
  renderPreviewPng,
  type LogoError,
} from "@/lib/configurateur/logo";
import {
  LOGO_EXEMPLE,
  PRINT_BLUR,
  PRODUITS,
  TAILLE,
  logoBlend,
  zoneOf,
  type Ink,
  type PlacementKey,
  type Produit,
  type ProduitKey,
} from "@/lib/configurateur/produits";
import {
  TAILLE_CATALOGUE,
  blendOf,
  catalogueColor,
  fillFromSlider,
  isWhiteLogo,
  renderCataloguePng,
  sizePctFromSlider,
  zoneLuminance,
  type CataloguePhoto,
  type PrintZone,
} from "@/lib/goodies/placement";
import { clearLogo, loadLogo, readPack, saveLogo, writePack, type PackData } from "@/lib/goodies/stockage";
import type { MediaSource } from "@/lib/media";
import { cn, formatNumber } from "@/lib/utils";

type Color = "original" | "blanc" | "noir";

/** Objet du catalogue de la plateforme passé par la page (C4.3) : avec photo et zone d'impression. */
export type ConfiguratorObject = {
  key: string;
  name: string;
  nameEn: string | null;
  family: string;
  photo: CataloguePhoto;
  printZone: PrintZone;
};
export type ConfiguratorFamily = { slug: string; name: string; nameEn: string };

/** Un objet du configurateur : l'un des 8 objets de secours, ou un objet du catalogue (jamais les deux listes mêlées). */
type Item =
  | { kind: "secours"; key: ProduitKey; produit: Produit }
  | { kind: "catalogue"; key: string; object: ConfiguratorObject };
type Variants = { original: string; blanc: string; noir: string; ink: Ink };
type UserLogo = { name: string; base: HTMLCanvasElement };
type BlockKey = "logo" | "color" | "size" | "placement";

/** Logo d'exemple NOVA : SVG noir et sa version blanche, aucune conversion nécessaire. */
const EXAMPLE: Variants = { original: LOGO_EXEMPLE.noir, blanc: LOGO_EXEMPLE.blanc, noir: LOGO_EXEMPLE.noir, ink: "fonce" };
const COLORS: Color[] = ["original", "blanc", "noir"];

/** Stockage de session (sur l'appareil uniquement) : réglages et quantités, pour les retrouver au retour sur la page.
 *  Effacé à la fermeture de l'onglet. Le logo déposé, lui, est gardé dans IndexedDB (`bsa-site` / `logo` / `courant`,
 *  lib/goodies/stockage.ts) et rechargé à la visite suivante, jusqu'à « Retirer » (session 12). */
const STORAGE = "bsa-configurateur";
/** Ancienne copie du logo en stockage de session (sessions 3 à 11) : effacée si elle existe encore. */
const STORAGE_LOGO = "bsa-configurateur-logo";

const STAGE_SIZES = "(min-width: 80rem) 700px, (min-width: 64rem) 56vw, (min-width: 48rem) calc(100vw - 64px), 100vw";
const PACK_SIZES = "(min-width: 80rem) 296px, (min-width: 64rem) 23vw, (min-width: 48rem) 46vw, 44vw";

/** Liens des boutons du pack (C4.5) : le formulaire lit le pack dans `bsa:pack:v1` (`?from=configurateur`). */
const QUOTE_HREF = { pathname: "/entreprises", query: { from: "configurateur", pole: "logo" }, hash: "devis" } as const;
const PDF_HREF = { pathname: "/entreprises/catalogue-a-vos-couleurs", query: { from: "configurateur" } } as const;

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
 * Configurateur « Votre logo partout » (/entreprises/votre-logo, session 3 ; branché sur le catalogue de la plateforme
 * en session 12). Tout se passe dans le navigateur : le logo n'est envoyé que si le visiteur le joint à une demande
 * (copie IndexedDB, lue par le formulaire). Desktop : aperçu (60 %, collant) + vignettes, réglages à droite (40 %).
 * Mobile : aperçu pleine largeur, vignettes en défilement horizontal aimanté, réglages en accordéon, barre fixe
 * « Demander un devis pour ce pack ». Vue « Pack complet » : tous les objets et leurs quantités.
 *
 * Deux listes, jamais mêlées (C4.3) : les objets du catalogue de la plateforme (avec photo et zone d'impression), ou,
 * si le catalogue est absent ou vide, les 8 objets de secours, avec leurs photos, emplacements et règles actuels.
 */
export function LogoConfigurator({
  sources,
  names,
  catalogue,
}: {
  sources: Record<string, MediaSource | null>;
  /** Noms FR et EN des 8 objets de secours (écrits dans `bsa:pack:v1`, lus par le formulaire). */
  names: Record<ProduitKey, { fr: string; en: string }>;
  /** Objets du catalogue (C4.3) ; null ou vide : mode secours. */
  catalogue: { objects: ConfiguratorObject[]; families: ConfiguratorFamily[] } | null;
}) {
  const t = useTranslations("configurateur");
  const locale = useLocale();
  const desktop = useMediaQuery("(min-width: 64rem)");

  const catalogueMode = Boolean(catalogue && catalogue.objects.length > 0);
  const [items] = useState<Item[]>(() =>
    catalogue && catalogue.objects.length > 0
      ? catalogue.objects.map((object) => ({ kind: "catalogue", key: object.key, object }))
      : PRODUITS.map((produit) => ({ kind: "secours", key: produit.key as ProduitKey, produit })),
  );
  const taille = catalogueMode ? TAILLE_CATALOGUE : TAILLE;

  const [productKey, setProductKey] = useState<string>(items[0].key);
  const [placements, setPlacements] = useState<Partial<Record<string, PlacementKey>>>({});
  const [color, setColor] = useState<Color>("original");
  const [removeWhite, setRemoveWhite] = useState(false);
  const [size, setSize] = useState<number>(taille.defaut);
  const [quantities, setQuantities] = useState<Partial<Record<string, number>>>({});
  const [view, setView] = useState<"apercu" | "pack">("apercu");
  const [open, setOpen] = useState<Record<BlockKey, boolean>>({ logo: true, color: false, size: false, placement: false });
  const [userLogo, setUserLogo] = useState<UserLogo | null>(null);
  const [processed, setProcessed] = useState<{ logo: UserLogo; variants: Variants } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<LogoError | null>(null);
  const [dragging, setDragging] = useState(false);
  const [message, setMessage] = useState("");
  const [restored, setRestored] = useState(false);
  /** Luminance de la photo sous la zone d'impression, par objet du catalogue (null : mesure impossible). */
  const [luminances, setLuminances] = useState<Record<string, number | null>>({});

  const thumbRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const packTitleRef = useRef<HTMLHeadingElement>(null);
  const packButtonRef = useRef<HTMLButtonElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const dragDepth = useRef(0);

  const current: Item = items.find((item) => item.key === productKey) ?? items[0];
  const variants = userLogo && processed ? processed.variants : EXAMPLE;
  const fill = fillFromSlider(size);

  const placementOf = (item: Item): PlacementKey =>
    item.kind === "secours" ? zoneOf(item.produit, placements[item.key]).key : "face";
  const placementKeys = (item: Item): PlacementKey[] =>
    item.kind === "secours" ? item.produit.placements.map((placement) => placement.key) : ["face"];
  /** Nom court (vignette, carte du pack). */
  const productName = (item: Item) =>
    item.kind === "secours"
      ? t(`products.${item.key}.name`)
      : locale === "en"
        ? (item.object.nameEn ?? item.object.name)
        : item.object.name;
  /** Nom de la photo (« Mug blanc »), pour son texte alternatif (C4.2.3). */
  const photoName = (item: Item) => (item.kind === "secours" ? t(`products.${item.key}.label`) : productName(item));

  /** Annonce pour les lecteurs d'écran (zone `aria-live`), même si le message se répète. */
  const announce = useCallback((text: string) => setMessage((current) => (current === text ? `${text} ` : text)), []);

  /** Logo affiché sur un produit de secours : couleur choisie ; en « Couleurs d'origine », un logo foncé passe en blanc
   *  sur un produit sombre, et un logo clair passe en noir sur un produit pâle (sinon il serait invisible). */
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
  /** Objet du catalogue : passage automatique selon la luminosité de la photo sous la zone (C4.4). */
  const catalogueColorOf = (item: Extract<Item, { kind: "catalogue" }>) =>
    catalogueColor(luminances[item.key], color, variants.ink);
  const catalogueLogo = (item: Extract<Item, { kind: "catalogue" }>): CatalogueLogo => {
    const effective = catalogueColorOf(item).color;
    return { src: variants[effective], white: isWhiteLogo(effective, variants.ink) };
  };
  const auto = current.kind === "secours" ? autoColor(current.produit) : catalogueColorOf(current).auto;

  /* ---------- Luminosité des photos du catalogue (objet affiché, puis tous dans la vue « pack ») ---------- */
  useEffect(() => {
    if (!catalogueMode) return;
    const targets = (view === "pack" ? items : [current]).filter(
      (item): item is Extract<Item, { kind: "catalogue" }> => item.kind === "catalogue" && !(item.key in luminances),
    );
    let cancelled = false;
    for (const item of targets) {
      void zoneLuminance(item.object.photo, item.object.printZone).then((value) => {
        if (!cancelled) setLuminances((all) => (item.key in all ? all : { ...all, [item.key]: value }));
      });
    }
    return () => {
      cancelled = true;
    };
  }, [catalogueMode, items, current, view, luminances]);

  /* ---------- Restauration : réglages de la session, paramètres de l'adresse, logo gardé (IndexedDB) ---------- */
  useEffect(() => {
    let cancelled = false;
    const has = (key: unknown): key is string => typeof key === "string" && items.some((item) => item.key === key);
    const clampSize = (value: number) => Math.min(taille.max, Math.max(taille.min, value));
    (async () => {
      let savedRemoveWhite: boolean | null = null;
      try {
        const saved = JSON.parse(sessionStorage.getItem(STORAGE) ?? "null");
        if (saved && typeof saved === "object") {
          if (has(saved.product)) setProductKey(saved.product);
          if (saved.placements && typeof saved.placements === "object") setPlacements(saved.placements);
          if (COLORS.includes(saved.color)) setColor(saved.color);
          if (typeof saved.size === "number") setSize(clampSize(saved.size));
          if (typeof saved.removeWhite === "boolean") savedRemoveWhite = saved.removeWhite;
          if (saved.quantities && typeof saved.quantities === "object") setQuantities(saved.quantities);
        }
        sessionStorage.removeItem(STORAGE_LOGO);
      } catch {
        // Stockage indisponible ou illisible : on repart des réglages par défaut.
      }
      // Paramètres de l'adresse (C4.3), lus après l'affichage (la page reste statique) :
      // ?reprendre=1 restaure le pack (objet affiché, quantités, couleur, taille) ; ?objet= présélectionne un objet.
      const params = new URLSearchParams(window.location.search);
      if (params.get("reprendre") === "1") {
        const pack = readPack();
        if (pack) {
          if (has(pack.current)) setProductKey(pack.current);
          const restoredQuantities: Record<string, number> = {};
          for (const object of pack.objects) {
            if (has(object.key) && Number.isInteger(object.qty) && object.qty > 0) restoredQuantities[object.key] = object.qty;
          }
          setQuantities(restoredQuantities);
          if (COLORS.includes(pack.logoColor)) setColor(pack.logoColor);
          if (typeof pack.sliderPct === "number") setSize(clampSize(pack.sliderPct));
        }
      }
      const objet = params.get("objet");
      if (objet !== null) setProductKey(has(objet) ? objet : items[0].key);
      if (savedRemoveWhite !== null) setRemoveWhite(savedRemoveWhite);

      // Logo gardé sur l'appareil (IndexedDB) : rechargé, annoncé comme un dépôt.
      const file = await loadLogo();
      if (file && !cancelled) {
        const check = await checkLogoFile(file);
        if (check.ok) {
          try {
            const base = await rasterizeLogo(file, check.kind);
            if (cancelled) return;
            if (savedRemoveWhite === null) setRemoveWhite(hasWhiteBackground(base));
            setUserLogo({ name: file.name, base });
            announce(t("live.loaded", { name: file.name }));
          } catch {
            // Logo gardé illisible : le logo d'exemple reste affiché.
          }
        }
      }
      if (!cancelled) setRestored(true);
    })();
    return () => {
      cancelled = true;
    };
    // Une seule fois, au montage.
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  /* ---------- Fichier : contrôle, lecture, stockage local (IndexedDB) ---------- */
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
        // Le fichier d'origine reste sur l'appareil (IndexedDB) : rechargé à la visite suivante, joint à une demande
        // seulement si le visiteur l'envoie avec le formulaire.
        void saveLogo(file, file.name);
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
    void clearLogo();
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
  const selectProduct = (key: string, focus = false) => {
    setProductKey(key);
    const index = items.findIndex((item) => item.key === key);
    const item = items[index];
    announce(t("live.product", { product: productName(item) }));
    if (focus) {
      const button = thumbRefs.current[index];
      button?.focus();
      button?.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  };

  const onThumbKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = items.findIndex((item) => item.key === productKey);
    const last = items.length - 1;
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
    selectProduct(items[next].key, true);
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
  const setQuantity = (key: string, value: number) => setQuantities((current) => ({ ...current, [key]: value }));
  const toggle = (key: BlockKey) => setOpen((current) => ({ ...current, [key]: !current[key] }));

  /* ---------- Pack et devis (C4.5) ---------- */
  const total = items.reduce((sum, item) => sum + (quantities[item.key] ?? 0), 0);

  /** Pack écrit dans `bsa:pack:v1` au clic : objets en quantité (sinon l'objet affiché, quantité à préciser). */
  const buildPack = (): PackData => {
    const chosen = items.filter((item) => (quantities[item.key] ?? 0) > 0);
    const list = chosen.length ? chosen : [current];
    return {
      objects: list.map((item) => ({
        key: item.key,
        name: item.kind === "secours" ? names[item.key].fr : item.object.name,
        nameEn: item.kind === "secours" ? names[item.key].en : item.object.nameEn,
        photo160:
          item.kind === "secours" ? (sources[item.key] ? `/images/configurateur/${item.key}.webp` : null) : item.object.photo.w160,
        qty: quantities[item.key] ?? 0,
        placementLabel: t(`placements.${placementOf(item)}`),
        placement: placementOf(item),
      })),
      logoColor: color,
      sizePct: catalogueMode ? sizePctFromSlider(size) : null,
      sliderPct: size,
      placement: placementOf(current),
      hasLogo: Boolean(userLogo),
      current: current.key,
    };
  };

  /** Tout lien du configurateur vers le formulaire (boutons du pack, barre fixe du bas) écrit d'abord le pack. */
  const onClickCapture = (event: ReactMouseEvent) => {
    const link = (event.target as Element | null)?.closest?.("a");
    if (link?.getAttribute("href")?.includes("from=configurateur")) writePack(buildPack());
  };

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
    try {
      let blob: Blob;
      if (current.kind === "secours") {
        const logo = logoFor(current.produit);
        blob = await renderPreviewPng({
          produit: current.produit,
          photo: sources[current.key]?.src ?? null,
          logo: logo.src,
          placement: placementOf(current),
          size: size / 100,
          blend: logoBlend(current.produit.tone, logo.ink),
        });
      } else {
        const logo = catalogueLogo(current);
        blob = await renderCataloguePng({
          photo: current.object.photo,
          zone: current.object.printZone,
          logo: logo.src,
          fill,
          blend: blendOf(current.object.printZone, logo.white),
          printBlur: PRINT_BLUR,
        });
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = t("fileName", { product: current.key });
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      announce(t("live.downloaded"));
    } catch {
      setError("read");
    }
  };

  /** Libellé de l'aperçu : celui du produit réellement affiché (sa photo peut être encore en chargement). */
  const altFor = (item: Item) =>
    t(userLogo ? "alt.user" : "alt.example", {
      product: item.kind === "secours" ? t(`products.${item.key}.alt`) : productName(item),
      placement: t(`placements.${placementOf(item)}`),
    });
  /** Texte alternatif de la photo de l'aperçu (C4.2.3). */
  const photoAltFor = (item: Item) => t(userLogo ? "photoAlt.user" : "photoAlt.example", { name: photoName(item) });

  /** Aperçu d'un objet (calque de l'aperçu principal ou carte du pack). */
  const preview = (
    item: Item,
    options: { sizes: string; photoAlt?: string; eager?: boolean; priority?: boolean; onReady?: () => void; className?: string },
  ) =>
    item.kind === "secours" ? (
      <ProductPreview
        produit={item.produit}
        source={sources[item.key] ?? null}
        placement={placementOf(item)}
        logo={logoFor(item.produit)}
        size={size / 100}
        {...options}
      />
    ) : (
      <CataloguePreview
        photo={item.object.photo}
        zone={item.object.printZone}
        logo={catalogueLogo(item)}
        fill={fill}
        {...options}
      />
    );

  /** Carte d'un objet dans la vue « pack complet ». `heading` : h3 (8 objets de secours) ou h4 (sous une famille). */
  const packCard = (item: Item, Heading: "h3" | "h4") => {
    const name = productName(item);
    return (
      <li key={item.key} className="flex flex-col overflow-hidden rounded-card border border-gris-200 bg-white">
        {preview(item, { sizes: PACK_SIZES })}
        <div className="flex flex-1 flex-col p-3 md:p-4">
          <Heading className="text-[0.9375rem] font-semibold leading-5">{name}</Heading>
          <p className="mt-0.5 text-[0.8125rem] leading-5 text-gris-600">{t(`placements.${placementOf(item)}`)}</p>
          <div className="mt-auto pt-3">
            <QuantityStepper
              value={quantities[item.key] ?? 0}
              onChange={(value) => setQuantity(item.key, value)}
              label={t("pack.quantity", { product: name })}
              decreaseLabel={t("pack.decrease", { product: name })}
              increaseLabel={t("pack.increase", { product: name })}
            />
          </div>
        </div>
      </li>
    );
  };
  const packGridClass = "grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4";
  const families = catalogueMode
    ? (catalogue?.families ?? []).filter((family) => items.some((item) => item.kind === "catalogue" && item.object.family === family.slug))
    : [];

  return (
    <div ref={rootRef} className="scroll-mt-(--scroll-offset)" onClickCapture={onClickCapture} {...dropHandlers}>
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
                  items={items}
                  activeKey={productKey}
                  hasPhoto={(item) => item.kind === "catalogue" || Boolean(sources[item.key])}
                  renderLayer={(item, layer) =>
                    preview(item, {
                      sizes: STAGE_SIZES,
                      photoAlt: layer.visible ? photoAltFor(item) : "",
                      eager: true,
                      priority: layer.priority,
                      onReady: layer.onReady,
                      className: layer.className,
                    })
                  }
                  altFor={altFor}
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
                {items.map((item, index) => {
                  const active = item.key === productKey;
                  const source = item.kind === "secours" ? sources[item.key] : null;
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
                      onClick={() => selectProduct(item.key)}
                      className={cn(
                        "relative size-[72px] shrink-0 snap-start overflow-hidden rounded-box border-2 bg-gris-100 transition-colors duration-200 lg:aspect-square lg:size-auto",
                        active ? "border-noir" : "border-transparent hover:border-gris-300",
                      )}
                    >
                      {item.kind === "catalogue" ? (
                        // Vignette du catalogue (160 px), sans l'optimiseur d'images.
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.object.photo.w160}
                          alt=""
                          loading="eager"
                          // Priorité basse : pas de <link rel="preload"> implicite de React (voir components/goodies/blocs.tsx).
                          fetchPriority="low"
                          decoding="async"
                          draggable={false}
                          className="absolute inset-0 size-full object-cover"
                        />
                      ) : source ? (
                        <Image src={source.src} alt="" fill sizes="72px" loading="eager" fetchPriority="low" className="object-cover" />
                      ) : (
                        <item.produit.icon aria-hidden="true" className="absolute inset-0 m-auto size-7 text-gris-400" strokeWidth={1.25} />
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
                  min={taille.min}
                  max={taille.max}
                  step={taille.step}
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
                options={placementKeys(current).map((key) => ({ value: key, label: t(`placements.${key}`) }))}
                value={placementOf(current)}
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
                <Link href={QUOTE_HREF} className={cn(buttonVariants({ variant: "principal" }), "w-full xl:col-span-2")}>
                  {t("actions.quote")}
                  <ArrowRight aria-hidden="true" className="arrow-slide" />
                </Link>
                <Link href={PDF_HREF} className={cn(buttonVariants({ variant: "secondaire" }), "w-full xl:col-span-2")}>
                  {t("actions.pdf")}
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
              <p className="mt-3 type-lead text-gris-600">{t("pack.lead", { n: items.length })}</p>
            </div>
            <button type="button" onClick={showPreview} className={cn(buttonVariants({ variant: "secondaire" }), "w-full md:w-auto")}>
              <ArrowLeft aria-hidden="true" />
              {t("actions.back")}
            </button>
          </div>

          {catalogueMode ? (
            // Mode catalogue : objets groupés par famille, un intertitre par famille (C4.2.10).
            <div className="mt-(--head-gap) grid gap-10">
              {families.map((family) => (
                <div key={family.slug}>
                  <h3 className="type-h3">{locale === "en" ? family.nameEn : family.name}</h3>
                  <ul className={cn("mt-4", packGridClass)}>
                    {items
                      .filter((item) => item.kind === "catalogue" && item.object.family === family.slug)
                      .map((item) => packCard(item, "h4"))}
                  </ul>
                </div>
              ))}
            </div>
          ) : (
            <ul className={cn("mt-(--head-gap)", packGridClass)}>{items.map((item) => packCard(item, "h3"))}</ul>
          )}

          <div className="mt-6 flex flex-col gap-4 rounded-card border border-gris-200 bg-white p-5 md:flex-row md:items-center md:justify-between md:p-6">
            <p className="flex items-baseline gap-3" aria-live="polite">
              <span className="type-small text-gris-600">{t("pack.total")}</span>
              <span className="font-display text-[1.75rem] font-extrabold leading-8 tracking-[-0.02em]">
                {t("pack.items", { count: total, formatted: formatNumber(total, locale) })}
              </span>
            </p>
            <Link href={QUOTE_HREF} className={cn(buttonVariants({ variant: "principal" }), "w-full md:w-auto")}>
              {t("actions.quote")}
              <ArrowRight aria-hidden="true" className="arrow-slide" />
            </Link>
          </div>
        </section>
      )}

      <MobileQuoteBar quoteHref={QUOTE_HREF} quoteLabel={t("actions.quote")} alwaysVisible />
    </div>
  );
}
