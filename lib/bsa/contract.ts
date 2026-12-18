// lib/bsa/contract.ts : copie du contrat de la plateforme BSA (packages/contract/src/site.ts), à ne pas modifier.
// Seule différence avec l'original : les trois types communs sont recopiés ici au lieu d'être importés.
import { z } from "zod/v3";

export const IsoDateTime = z.string().datetime({ offset: true });
export const IsoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export const FileKey = z.string().regex(/^[0-9a-f]{40}\.(jpg|png|webp|svg|pdf|eps)$/);

/** What a visitor of the site can ask. devis, echantillons, rappel, objet_sur_mesure and question are also asked from the client pages. */
export const SITE_REQUEST_TYPES = ["devis", "catalogue", "echantillons", "rappel", "objet_sur_mesure", "dossier_fournisseur", "acces_espace", "question"] as const;
export type SiteRequestType = (typeof SITE_REQUEST_TYPES)[number];
/** The values of the « Effectif » select of the site's current form. */
export const HEADCOUNT_RANGES = ["lt50", "50-250", "250-1000", "1000-5000", "gt5000"] as const;
/** The values of the « Pôles » checkboxes of the site's current form. */
export const SITE_POLES = ["logo", "supplies", "tech"] as const;
export const LOGO_COLORS = ["original", "white", "black"] as const;
export const PLACEMENTS = ["face", "coeur", "dos"] as const;
export const SITE_LANGS = ["fr", "en"] as const;
/** What happens to a request on BSA's side. */
export const LEAD_STATUSES = ["nouveau", "traite", "ecarte"] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

/** An empty field of a form arrives as "": it means « not given ». */
const blank = (v: unknown): unknown => (typeof v === "string" && v.trim() === "" ? null : v);
const maybe = <T extends z.ZodTypeAny>(schema: T) => z.preprocess(blank, schema.nullable().optional()).transform((v) => (v ?? null) as z.output<T> | null);
const text = (max: number) => z.string().trim().max(max, `${max} caractères au plus.`);

const email = z.string().trim().toLowerCase().max(200, "Adresse e-mail trop longue.").email("Adresse e-mail à vérifier.");
const phone = z.string().trim().regex(/^[+0-9][0-9 .()-]{7,20}$/, "Numéro de téléphone à vérifier.");
const website = z.string().trim().max(200, "Adresse trop longue.").regex(/^(https?:\/\/)?([a-z0-9-]+\.)+[a-z]{2,}(\/\S*)?$/i, "Adresse du site à vérifier (exemple : www.entreprise.fr).");
const ref = z.string().trim().regex(/^[A-Z0-9-]{3,40}$/, "Référence d’objet à vérifier.");

export const SitePerson = z.object({
  /** « Nom et prénom », one field as on the current form. */
  name: maybe(text(120)), role: maybe(text(120)), email, phone: maybe(phone),
});
export const SiteCompany = z.object({
  name: maybe(text(160)), website: maybe(website), headcount: maybe(z.enum(HEADCOUNT_RANGES)),
});
/** One line of « Ma sélection ». qty null = not given yet. */
export const SiteItem = z.object({ ref, qty: z.number().int().min(1).max(1_000_000).nullable().default(null) });
/** What the visitor composed in the configurator. `objects` = refs of the catalogue, or the configurator's own ids (mug, gourde…) before it reads the catalogue. */
export const SitePack = z.object({
  objects: z.array(z.string().trim().regex(/^[A-Za-z0-9_-]{2,40}$/)).min(1).max(40),
  logoColor: z.enum(LOGO_COLORS), placement: z.enum(PLACEMENTS),
  /** Size of the logo in % of the largest size the print zone allows. */
  sizePct: z.number().int().min(10).max(100).nullable().default(null),
});
export const SiteNeed = z.object({
  message: maybe(text(2000)),
  /** The free text « Produits et quantités » of the current form. */
  products: maybe(text(1000)),
  items: z.array(SiteItem).max(50).default([]),
  pack: SitePack.nullable().default(null),
  poles: z.array(z.enum(SITE_POLES)).max(3).default([]),
  /** « Date souhaitée » (YYYY-MM-DD). */
  neededBy: maybe(IsoDate),
  /** « Nombre d’adresses de livraison ». */
  addresses: z.number().int().min(1).max(10_000).nullable().default(null),
  /** Where to send the samples (type echantillons). */
  shippingAddress: maybe(text(400)),
  /** When to call back (type rappel), in the visitor's words: « demain matin ». */
  moment: maybe(text(80)),
});
const utm = maybe(text(150));
export const SiteOrigin = z.object({
  /** Path of the page where the form was sent: /entreprises/kits-d-accueil */
  page: maybe(text(300)),
  /** First page of the visit, kept in sessionStorage. */
  landing: maybe(text(300)),
  /** document.referrer when it is another site, else null. */
  referrer: maybe(text(300)),
  utm: z.object({ source: utm, medium: utm, campaign: utm, term: utm, content: utm }).partial().default({}),
});

const needs: Record<SiteRequestType, readonly string[]> = {
  devis: ["company.name", "person.name"], catalogue: ["company.name", "person.name"], echantillons: ["company.name", "person.name", "need.shippingAddress"],
  rappel: ["person.name", "person.phone"], objet_sur_mesure: ["company.name", "person.name", "need.message"], dossier_fournisseur: ["company.name", "person.name"],
  acces_espace: [], question: ["need.message"],
};
const MISSING: Record<string, string> = {
  "company.name": "Indiquez le nom de votre entreprise.", "person.name": "Indiquez votre nom.", "person.phone": "Indiquez un numéro où vous rappeler.",
  "need.message": "Décrivez votre demande.", "need.shippingAddress": "Indiquez l’adresse de livraison des échantillons.",
};

/** POST /site/v1/demandes. `id` is made by the site when the form is shown: the same id sent twice is one request. */
export const SiteRequest = z.object({
  id: z.string().uuid("Identifiant de demande à vérifier."),
  type: z.enum(SITE_REQUEST_TYPES),
  sentAt: IsoDateTime,
  lang: z.enum(SITE_LANGS).default("fr"),
  person: SitePerson,
  company: SiteCompany.default({}),
  need: SiteNeed.default({}),
  origin: SiteOrigin.default({}),
  /** Key given by POST /site/v1/logos. */
  logoKey: FileKey.nullable().default(null),
  /** Date of the version of the privacy notice shown under the form. */
  privacyNotice: IsoDate,
}).superRefine((r, ctx) => {
  const values: Record<string, unknown> = { "company.name": r.company.name, "person.name": r.person.name, "person.phone": r.person.phone, "need.message": r.need.message, "need.shippingAddress": r.need.shippingAddress };
  for (const field of needs[r.type]) if (values[field] === null) ctx.addIssue({ code: "custom", path: field.split("."), message: MISSING[field]! });
  // The « plaquette » needs the brand: its logo, or its site where we find it.
  if (r.type === "catalogue" && !r.company.website && !r.logoKey) ctx.addIssue({ code: "custom", path: ["company", "website"], message: "Indiquez le site de votre entreprise ou joignez votre logo." });
});
export type SiteRequest = z.infer<typeof SiteRequest>;
export type SiteRequestInput = z.input<typeof SiteRequest>;

/** Answer of POST /site/v1/demandes (202). */
export const SiteRequestAnswer = z.object({ id: z.string().uuid(), status: z.literal("recu") });
/** Answer of POST /site/v1/logos (201). */
export const SiteLogoAnswer = z.object({ key: FileKey });
/** Error answer: `error` is one French sentence; `errors` lists the fields to fix (400 only). */
export const SiteError = z.object({ ok: z.literal(false), error: z.string(), errors: z.array(z.object({ field: z.string(), message: z.string() })).optional() });

/* ---------- the public catalogue: GET /site/v1/catalogue ---------- */
const Photo = z.object({
  width: z.number().int(), height: z.number().int(),
  /** Absolute addresses; they never change (the name is the hash of the content). */
  hd: z.string().url(), w900: z.string().url(), w480: z.string().url(), w160: z.string().url(),
});
/** Where the logo goes on `photo`, in pixels of the hd image. `cylinder` = the object is round: bend the logo around this axis. */
export const PrintZone = z.object({
  center: z.tuple([z.number(), z.number()]), maxWidth: z.number(), maxHeight: z.number().nullable(),
  cylinder: z.object({ axisX: z.number(), radius: z.number(), ellipse: z.number(), maxHalfAngleDeg: z.number() }).nullable(),
  /** Four corners (top-left, top-right, bottom-right, bottom-left) when the surface is seen at an angle. */
  quad: z.array(z.tuple([z.number(), z.number()])).length(4).nullable(),
  blend: z.enum(["multiply", "normal"]),
});
export const SiteFamily = z.object({ slug: z.string(), name: z.string(), nameEn: z.string(), count: z.number().int() });
export const SiteObject = z.object({
  /** BSA reference, the same in the CRM, the quotes and the orders. */
  ref: z.string(), slug: z.string(), family: z.string(),
  name: z.string(), nameEn: z.string().nullable(),
  material: z.string().nullable(), format: z.string().nullable(), marking: z.string().nullable(),
  /** null = not validated by BSA yet: show « Sur devis ». */
  moq: z.number().int().nullable(), leadTimeDays: z.number().int().nullable(),
  priceFrom: z.object({ unitPriceCents: z.number().int(), minQty: z.number().int() }).nullable(),
  photo: Photo.nullable(), printZone: PrintZone.nullable(),
  updatedAt: IsoDateTime,
});
export const SiteCatalogue = z.object({ updatedAt: IsoDateTime, families: z.array(SiteFamily), objects: z.array(SiteObject) });
export type SiteCatalogue = z.infer<typeof SiteCatalogue>;
export type SiteObject = z.infer<typeof SiteObject>;

/** Platform -> site: POST <SITE_REVALIDATE_URL>, signed with the same secret. */
export const SiteRevalidate = z.object({ refs: z.array(z.string()).max(500), families: z.array(z.string()).max(50) });
