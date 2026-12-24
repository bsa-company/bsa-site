"use client";

import Image from "next/image";
import { useState } from "react";
import { cn } from "@/lib/utils";

/** Photo telle quelle, entière, dans un cadre 4:3. Sans photo (ou si elle ne se charge pas) : le cadre gris seul. */
export function Photo({ id, nom, sizes, prioritaire = false, className }: { id: string | null; nom: string; sizes: string; prioritaire?: boolean; className?: string }) {
  const [absente, setAbsente] = useState(false);
  return (
    <div className={cn("relative aspect-[4/3] w-full overflow-hidden rounded-card bg-[#f7f7f6]", className)}>
      {id && !absente && (
        <Image
          src={`/api/offres/photo/${id}`}
          alt={nom}
          fill
          sizes={sizes}
          unoptimized
          loading={prioritaire ? "eager" : "lazy"}
          className="object-contain"
          onError={() => setAbsente(true)}
        />
      )}
    </div>
  );
}
