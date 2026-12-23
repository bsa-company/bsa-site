import { cookies } from "next/headers";
import { COOKIE, refus, reglagesCookie, repondre } from "@/lib/offres/acces";

export async function POST(requete: Request) {
  const refuse = await refus(requete);
  if (refuse) return refuse;
  (await cookies()).set(COOKIE, "", { ...reglagesCookie, maxAge: 0 });
  return repondre({ ok: true });
}
