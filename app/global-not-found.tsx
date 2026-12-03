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
      <body data-theme="nuit" className="flex min-h-svh items-center">
        <main className="container-bsa py-20">
          <p className="stencil font-display text-[clamp(6rem,4rem+14vw,16rem)] leading-none text-kraft-clair">404</p>
          <h1 className="mt-6 type-display-m">Cette page n&apos;existe pas.</h1>
          <p lang="en" className="mt-2 type-lead text-fg-muted">
            This page does not exist.
          </p>
          <p className="mt-10 flex gap-6 type-small">
            <Link href="/" className="link-trace">
              Accueil
            </Link>
            <Link href="/en" lang="en" className="link-trace">
              Home
            </Link>
          </p>
        </main>
      </body>
    </html>
  );
}
