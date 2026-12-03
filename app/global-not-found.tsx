import type { Metadata } from "next";
import Link from "next/link";
import { display, text } from "@/lib/fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: "Page introuvable | BSA Company",
  robots: { index: false, follow: false },
};

/** 404 des URL qui ne correspondent à aucune route (ex. fichiers inexistants). */
export default function GlobalNotFound() {
  return (
    <html lang="fr" className={`${display.variable} ${text.variable}`}>
      <body data-theme="clair" className="flex min-h-svh items-center">
        <main className="container-bsa py-20">
          <p className="font-display text-[clamp(5rem,3rem+10vw,11rem)] font-extrabold leading-none tracking-[-0.04em]">404</p>
          <h1 className="type-h2 mt-4">Cette page n&apos;existe pas.</h1>
          <p lang="en" className="mt-2 text-gris-600">
            This page does not exist.
          </p>
          <p className="mt-8 flex gap-6 font-semibold">
            <Link href="/" className="inline-flex min-h-11 items-center underline underline-offset-4">
              Accueil
            </Link>
            <Link href="/en" lang="en" className="inline-flex min-h-11 items-center underline underline-offset-4">
              Home
            </Link>
          </p>
        </main>
      </body>
    </html>
  );
}
