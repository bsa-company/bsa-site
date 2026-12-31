import { z } from "zod";
import { CARTONS_MAX, MODES_PROPOSES } from "./calcul";
import { CODE_RE, TYPES_COMMANDE } from "./types";

/** Coordonnées et commande : même schéma dans le navigateur et sur la route /api/offres/commande. */
const OBLIGATOIRE = "Ce champ est obligatoire.";
const TROP_LONG = "Ce texte est trop long.";
const CODE_POSTAL = "Le code postal doit contenir 5 chiffres.";

const obligatoire = (max: number) => z.string().trim().min(1, { error: OBLIGATOIRE }).max(max, { error: TROP_LONG });
const facultatif = (max: number) => z.string().trim().max(max, { error: TROP_LONG });

const PORTABLE = "Saisissez un numéro de portable valide, par exemple 06 12 34 56 78.";
/** 06 ou 07 et 10 chiffres, +33 6 ou +33 7, ou un autre indicatif suivi de 8 à 15 chiffres en tout. Espaces, points et tirets permis. */
export function portableValide(saisie: string): boolean {
  const numero = saisie.replace(/[\s.-]/g, "");
  return /^(?:0|\+33)[67]\d{8}$/.test(numero) || (/^\+[1-9]\d{7,14}$/.test(numero) && !numero.startsWith("+33"));
}

export const coordonneesSchema = z
  .object({
    magasin: obligatoire(160),
    societe: obligatoire(160),
    siret: z
      .string()
      .transform((valeur) => valeur.replace(/\s/g, ""))
      .pipe(z.string().min(1, { error: OBLIGATOIRE }).regex(/^\d{14}$/, { error: "Le SIRET doit contenir 14 chiffres." })),
    contact: obligatoire(120),
    portable: z.string().trim().max(40, { error: PORTABLE }).refine(portableValide, { error: PORTABLE }),
    /** Téléphone du magasin. */
    telephone: facultatif(40).refine((numero) => !numero || /^\+?[\d\s().-]{6,}$/.test(numero), { error: "Saisissez un numéro de téléphone valide." }),
    email: obligatoire(254).pipe(z.email({ error: "Saisissez une adresse e-mail valide." })),
    adresse: obligatoire(300),
    codePostal: obligatoire(10).regex(/^\d{5}$/, { error: CODE_POSTAL }),
    ville: obligatoire(120),
    facturationDifferente: z.boolean(),
    facturationAdresse: facultatif(300),
    facturationCodePostal: facultatif(10),
    facturationVille: facultatif(120),
    observations: facultatif(500),
  })
  .superRefine((valeurs, contexte) => {
    if (!valeurs.facturationDifferente) return;
    const refuser = (champ: string, message: string) => contexte.addIssue({ code: "custom", path: [champ], message });
    if (!valeurs.facturationAdresse) refuser("facturationAdresse", OBLIGATOIRE);
    if (!valeurs.facturationCodePostal) refuser("facturationCodePostal", OBLIGATOIRE);
    else if (!/^\d{5}$/.test(valeurs.facturationCodePostal)) refuser("facturationCodePostal", CODE_POSTAL);
    if (!valeurs.facturationVille) refuser("facturationVille", OBLIGATOIRE);
  })
  // Case décochée : une adresse saisie puis repliée n'est pas envoyée.
  .transform((valeurs) =>
    valeurs.facturationDifferente
      ? valeurs
      : { ...valeurs, facturationAdresse: "", facturationCodePostal: "", facturationVille: "" },
  );

export type Coordonnees = z.output<typeof coordonneesSchema>;
export type Champ = keyof Coordonnees;
export type Erreurs = Partial<Record<Champ, string>>;

export function erreursDe(valeurs: Coordonnees): Erreurs {
  const resultat = coordonneesSchema.safeParse(valeurs);
  const erreurs: Erreurs = {};
  for (const probleme of resultat.error?.issues ?? []) {
    const champ = probleme.path[0] as Champ;
    erreurs[champ] ??= probleme.message;
  }
  // zod n'exécute superRefine que si les champs de base sont valides : les champs de facturation sont revus à part.
  if (valeurs.facturationDifferente) {
    if (!valeurs.facturationAdresse.trim()) erreurs.facturationAdresse ??= OBLIGATOIRE;
    if (!valeurs.facturationCodePostal.trim()) erreurs.facturationCodePostal ??= OBLIGATOIRE;
    else if (!/^\d{5}$/.test(valeurs.facturationCodePostal.trim())) erreurs.facturationCodePostal ??= CODE_POSTAL;
    if (!valeurs.facturationVille.trim()) erreurs.facturationVille ??= OBLIGATOIRE;
  }
  return erreurs;
}

export const commandeSchema = z.object({
  idOffre: z.string().regex(CODE_RE),
  codeMagasin: z.string().regex(CODE_RE),
  cle: z.uuid(),
  type: z.enum(TYPES_COMMANDE),
  paiement: z.enum(MODES_PROPOSES),
  quantites: z
    .record(z.string().regex(CODE_RE), z.number().int().min(1).max(CARTONS_MAX))
    .refine((quantites) => Object.keys(quantites).length > 0 && Object.keys(quantites).length <= 200),
  totalHt: z.number().int().positive(),
  coordonnees: coordonneesSchema,
});

export type DonneesCommande = z.output<typeof commandeSchema>;
