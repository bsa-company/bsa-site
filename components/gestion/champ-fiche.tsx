"use client";

import { FileText } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { labelClass } from "@/components/ui/form-styles";
import { lien } from "@/components/offres/cadre";
import { cn } from "@/lib/utils";

const POIDS_MAX = 4 * 1024 * 1024;
const ERREURS: Record<string, string> = {
  pas_pdf: "Ce fichier n'est pas un PDF.",
  trop_lourd: "Ce PDF dépasse 4 Mo.",
  illisible: "Ce PDF est protégé ou illisible. Enregistrez-le à nouveau, puis réessayez.",
};
const PANNE = "La fiche technique n'est pas partie. Vérifiez la connexion, puis réessayez.";

/** Premier tri dans le navigateur (Vercel refuse plus de 4,5 Mo) ; le serveur vérifie le vrai contenu. */
async function envoyer(fichier: File, signal: AbortSignal): Promise<{ id: string } | { erreur: string }> {
  const debut = new TextDecoder("latin1").decode(await fichier.slice(0, 1024).arrayBuffer());
  if (!debut.includes("%PDF-")) return { erreur: ERREURS.pas_pdf };
  if (fichier.size > POIDS_MAX) return { erreur: ERREURS.trop_lourd };
  const reponse = await fetch("/api/gestion/fiche-technique", { method: "POST", headers: { "Content-Type": "application/pdf" }, body: fichier, signal });
  if (reponse.status === 401) return { erreur: "Votre session est terminée. Reconnectez-vous, puis réessayez." };
  const corps = (await reponse.json()) as { ok: boolean; id?: string; erreur?: string };
  return corps.ok && corps.id ? { id: corps.id } : { erreur: ERREURS[corps.erreur ?? ""] ?? PANNE };
}

/** Fiche technique facultative d'un produit : envoyée dès qu'elle est choisie. */
export function ChampFiche({ fiche, onFiche, onOccupe }: { fiche: string; onFiche: (fiche: string) => void; onOccupe: (occupe: boolean) => void }) {
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState("");
  const choix = useRef<HTMLInputElement>(null);
  const zone = useRef<HTMLDivElement>(null);
  const enCours = useRef<AbortController | null>(null);
  useEffect(() => () => enCours.current?.abort(), []);

  const choisir = async (fichier: File | undefined) => {
    if (!fichier) return;
    enCours.current?.abort();
    const controle = (enCours.current = new AbortController());
    setErreur("");
    setEnvoi(true);
    onOccupe(true);
    const recu = await envoyer(fichier, controle.signal).catch(() => ({ erreur: PANNE }));
    if (controle.signal.aborted) return;
    if ("id" in recu) onFiche(recu.id);
    else setErreur(recu.erreur);
    setEnvoi(false);
    onOccupe(false);
  };
  const ouvrir = () => choix.current?.click();
  const action = cn("min-h-11 type-small font-semibold", lien);

  return (
    <div ref={zone} tabIndex={-1} role="group" aria-labelledby="titre-fiche" aria-describedby="aide-fiche" className="outline-none">
      <p id="titre-fiche" className={cn(labelClass, "mb-0")}>
        Fiche technique (PDF)
      </p>
      <p id="aide-fiche" className="mb-2 type-small text-gris-600">
        Facultatif. 4 Mo maximum.
      </p>
      <input
        ref={choix}
        id="fiche-technique"
        type="file"
        accept="application/pdf,.pdf"
        tabIndex={-1}
        aria-hidden="true"
        className="sr-only"
        onChange={(evenement) => {
          void choisir(evenement.target.files?.[0]);
          evenement.target.value = "";
        }}
      />
      {envoi ? (
        <p className="flex h-12 items-center rounded-field border border-gris-300 bg-white px-4 text-gris-600">Envoi en cours…</p>
      ) : fiche ? (
        <div className="flex min-h-12 flex-wrap items-center gap-x-5 rounded-field border border-gris-300 bg-white px-4">
          <p className="mr-auto flex min-h-11 items-center gap-3">
            <FileText aria-hidden="true" className="size-5 shrink-0" strokeWidth={1.5} />
            Fiche technique ajoutée
          </p>
          <div className="flex gap-5">
            <a
              href={`/api/gestion/fiche-technique/${fiche}`}
              target="_blank"
              rel="noopener"
              aria-label="Voir la fiche technique (nouvel onglet)"
              className={cn(action, "-mr-4.5 inline-flex min-w-11 items-center")}
            >
              Voir
            </a>
            <button type="button" onClick={ouvrir} aria-label="Remplacer la fiche technique" className={action}>
              Remplacer
            </button>
            <button
              type="button"
              aria-label="Retirer la fiche technique"
              className={action}
              onClick={() => {
                setErreur("");
                onFiche("");
                zone.current?.focus();
              }}
            >
              Retirer
            </button>
          </div>
        </div>
      ) : (
        <Button type="button" variant="secondaire" className="h-12 md:h-12" onClick={ouvrir}>
          Ajouter un PDF
        </Button>
      )}
      <p role="alert" className="min-h-6 pt-1 type-small text-erreur">
        {erreur}
      </p>
      <p role="status" className="sr-only">
        {envoi ? "Envoi en cours" : ""}
      </p>
    </div>
  );
}
