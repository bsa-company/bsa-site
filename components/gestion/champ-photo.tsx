"use client";

import { ImagePlus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { envoyerPhoto, FormatIllisible, preparerPhoto } from "@/lib/offres/photo-navigateur";
import { cn } from "@/lib/utils";

type Etat = { phase: "repos" | "preparation" | "echec" | "illisible" } | { phase: "envoi"; pourcent: number };

/** Photo envoyée dès qu'elle est choisie, avec progression et « Réessayer ». Le reste du formulaire n'est pas touché. */
export function ChampPhoto({
  id,
  nom,
  libelle,
  photo,
  erreur,
  petite = false,
  onPhoto,
  onOccupe,
}: {
  id: string;
  nom: string;
  libelle: string;
  photo: string;
  erreur?: string;
  petite?: boolean;
  onPhoto: (photo: string) => void;
  onOccupe: (occupe: boolean) => void;
}) {
  const [etat, setEtat] = useState<Etat>({ phase: "repos" });
  const [apercu, setApercu] = useState<string | null>(null);
  const choix = useRef<HTMLInputElement>(null);
  const jpeg = useRef<Blob | null>(null);
  const envoi = useRef<AbortController | null>(null);

  useEffect(() => () => void (apercu && URL.revokeObjectURL(apercu)), [apercu]);
  useEffect(() => () => envoi.current?.abort(), []);

  const envoyer = async () => {
    if (!jpeg.current) return;
    envoi.current?.abort();
    const controle = (envoi.current = new AbortController());
    onOccupe(true);
    setEtat({ phase: "envoi", pourcent: 0 });
    try {
      const recue = await envoyerPhoto(jpeg.current, (pourcent) => !controle.signal.aborted && setEtat({ phase: "envoi", pourcent }), controle.signal);
      if (controle.signal.aborted) return;
      onPhoto(recue);
      setEtat({ phase: "repos" });
    } catch {
      if (controle.signal.aborted) return;
      setEtat({ phase: "echec" });
    }
    onOccupe(false);
  };
  const choisir = async (fichier: File | undefined) => {
    if (!fichier) return;
    envoi.current?.abort();
    setEtat({ phase: "preparation" });
    onOccupe(true);
    try {
      jpeg.current = await preparerPhoto(fichier);
      setApercu(URL.createObjectURL(jpeg.current));
      await envoyer();
    } catch (raison) {
      setEtat({ phase: raison instanceof FormatIllisible ? "illisible" : "echec" });
      onOccupe(false);
    }
  };

  const source = apercu ?? (photo ? `/api/gestion/photo/${photo}` : null);
  const enCours = etat.phase === "preparation" || etat.phase === "envoi";
  return (
    <div>
      <input
        ref={choix}
        id={id}
        type="file"
        accept="image/*"
        tabIndex={-1}
        className="sr-only"
        aria-hidden="true"
        onChange={(evenement) => {
          choisir(evenement.target.files?.[0]);
          evenement.target.value = "";
        }}
      />
      <button
        type="button"
        data-champ={nom}
        onClick={() => choix.current?.click()}
        aria-describedby={`etat-${id}`}
        className={cn(
          "relative flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 overflow-hidden rounded-card bg-[#f7f7f6] font-semibold hover:bg-gris-100",
          !source && "border border-dashed border-gris-600",
          erreur && !source && "border-erreur",
        )}
      >
        {source ? (
          // Photo entière, comme sur la fiche. `img` simple : aperçu local ou photo privée.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={source} alt="" className="absolute inset-0 size-full object-contain" />
        ) : (
          <ImagePlus aria-hidden="true" className="size-7" strokeWidth={1.5} />
        )}
        <span
          className={cn(source && "absolute bottom-3 rounded-field border border-noir bg-white px-4 py-3 text-[0.9375rem] leading-none")}
        >
          {source ? (petite ? "Changer" : "Changer la photo") : libelle}
        </span>
      </button>
      <div id={`etat-${id}`} role="status" className="min-h-6 pt-1 type-small">
        {(etat.phase === "preparation" || etat.phase === "envoi") && (
          <div className="pt-1">
            <div className="h-1.5 overflow-hidden rounded-pill bg-gris-200">
              <div className="h-full bg-noir transition-[width] duration-150" style={{ width: `${etat.phase === "envoi" ? etat.pourcent : 0}%` }} />
            </div>
            <p className="pt-1 text-gris-600">
              {etat.phase !== "envoi" ? "Préparation de la photo…" : etat.pourcent < 100 ? `Envoi de la photo : ${etat.pourcent} %` : "Enregistrement de la photo…"}
            </p>
          </div>
        )}
        {etat.phase === "illisible" && (
          <p className="text-erreur">Ce format n&apos;est pas lu par ce navigateur. Ajoutez la photo depuis votre iPhone, ou en JPG.</p>
        )}
        {!enCours && etat.phase === "repos" && erreur && <p className="text-erreur">{erreur}</p>}
      </div>
      {etat.phase === "echec" && (
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <p role="alert" className="text-erreur">La photo n&apos;est pas partie.</p>
          <Button variant="secondaire" size="compact" onClick={envoyer}>
            Réessayer
          </Button>
        </div>
      )}
    </div>
  );
}
