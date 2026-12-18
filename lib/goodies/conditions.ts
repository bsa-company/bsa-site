import { ACHATS_PUBLISHED, GUIDES_PUBLISHED, PLATFORM_ON } from "@/lib/goodies/config";

/**
 * Conditions d'affichage portées par les textes (`si` d'une question de FAQ, d'un lien ou d'une phrase de la
 * politique de confidentialité). Une condition précédée de « ! » est inversée. Absente : toujours vraie.
 */
const CONDITIONS: Record<string, boolean> = {
  plateforme: PLATFORM_ON,
  catalogue: PLATFORM_ON,
  achats: ACHATS_PUBLISHED,
  guideUrssaf: GUIDES_PUBLISHED.urssaf,
  guideTva: GUIDES_PUBLISHED.tva,
  guideBat: GUIDES_PUBLISHED.bat,
};

export function conditionMet(si?: string | null): boolean {
  if (!si) return true;
  const negated = si.startsWith("!");
  const value = CONDITIONS[negated ? si.slice(1) : si] ?? false;
  return negated ? !value : value;
}
