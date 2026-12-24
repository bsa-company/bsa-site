"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { controlClass, labelClass } from "@/components/ui/form-styles";
import { cn } from "@/lib/utils";
import { allerA } from "./lien";

const MESSAGES: Record<string, string> = { incorrect: "Mot de passe incorrect" };

/** Page demandée avant la connexion. Seulement une page de /gestion : jamais une adresse extérieure. */
const suite = () => {
  const voulue = new URLSearchParams(window.location.search).get("suite") ?? "";
  return /^\/gestion(\/(?!connexion)[\w-]+)*$/.test(voulue) ? voulue : "/gestion";
};

export function Connexion() {
  const [visible, setVisible] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState("");
  const champ = useRef<HTMLInputElement>(null);
  const envoyer = async () => {
    if (envoi) return;
    setEnvoi(true);
    setErreur("");
    let code = "serveur";
    try {
      const reponse = await fetch("/api/gestion/connexion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ motDePasse: champ.current?.value ?? "" }),
        signal: AbortSignal.timeout(30_000),
      });
      const corps = await reponse.json();
      if (corps.ok) return allerA(suite());
      code = corps.erreur;
    } catch {
      // Réseau coupé : même message que le service en panne.
    }
    setEnvoi(false);
    setErreur(MESSAGES[code] ?? "La connexion est momentanément impossible. Réessayez dans un instant.");
    champ.current?.focus();
    champ.current?.select();
  };
  return (
    <form
      method="post"
      className="mt-8"
      onSubmit={(evenement) => {
        evenement.preventDefault();
        envoyer();
      }}
    >
      {/* Nom de compte fixe : les gestionnaires de mots de passe rangent le mot de passe sous ce nom. */}
      <input type="text" name="username" autoComplete="username" value="Espace offres BSA" readOnly hidden />
      <label htmlFor="mot-de-passe" className={labelClass}>
        Mot de passe
      </label>
      <div className="relative">
        <input
          ref={champ}
          id="mot-de-passe"
          name="password"
          type={visible ? "text" : "password"}
          autoComplete="current-password"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          required
          aria-invalid={Boolean(erreur)}
          aria-describedby="erreur-connexion aide-connexion"
          className={cn(controlClass, "h-[52px] pr-24")}
        />
        <button
          type="button"
          aria-pressed={visible}
          aria-controls="mot-de-passe"
          onClick={() => setVisible(!visible)}
          className="absolute inset-y-1 right-1 min-w-11 rounded-[8px] px-3 type-small font-semibold hover:bg-gris-100"
        >
          {visible ? "Masquer" : "Afficher"}
        </button>
      </div>
      <p id="erreur-connexion" role="alert" className="min-h-7 pt-1 text-erreur">
        {erreur}
      </p>
      <Button type="submit" disabled={envoi} className="h-[52px] w-full md:h-[52px]">
        {envoi ? "Connexion…" : "Se connecter"}
      </Button>
      <p id="aide-connexion" className="mt-4 type-small text-gris-600">
        Après 8 essais, attendez 15&nbsp;minutes.
      </p>
    </form>
  );
}
