import { cn } from "@/lib/utils";

/**
 * Emplacement visuel « paroi de conteneur maritime marquée BSA » (SVG, sans photo).
 * Sera remplacé par l'image générée par IA décrite dans docs/images-a-generer.md
 * (voir l'identifiant passé dans `slot`).
 *
 * Les nervures sont un motif répétitif : en survol, le parent ajoute la classe
 * `is-active` et la paroi glisse lentement, comme un conteneur qu'on charge.
 */
export function ContainerWall({
  slot,
  className,
  idPrefix,
  layout = "panneau",
}: {
  slot: string;
  className?: string;
  /** Préfixe unique des identifiants SVG (plusieurs instances par page). */
  idPrefix: string;
  /** `panneau` : marquage en haut à gauche (premier écran de l'accueil). `large` : marquage à droite, à mi-hauteur. */
  layout?: "panneau" | "large";
}) {
  const id = (name: string) => `${idPrefix}-${name}`;
  const wide = layout === "large";
  const rods = wide ? [1078, 1158] : [862, 948, 1062, 1148];

  return (
    <div data-image-slot={slot} aria-hidden="true" className={cn("absolute inset-0 overflow-hidden", className)}>
      <svg
        className="container-wall h-full w-full"
        viewBox="0 0 1200 1400"
        preserveAspectRatio="xMidYMid slice"
        role="presentation"
      >
        <defs>
          {/* Profil d'une nervure de tôle ondulée */}
          <linearGradient id={id("rib")} x1="0" x2="44" y1="0" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#191249" />
            <stop offset="0.16" stopColor="#251c6e" />
            <stop offset="0.34" stopColor="#33298c" />
            <stop offset="0.5" stopColor="#261d70" />
            <stop offset="0.66" stopColor="#140f40" />
            <stop offset="0.84" stopColor="#100b36" />
            <stop offset="1" stopColor="#191249" />
          </linearGradient>
          <pattern id={id("ribs")} width="44" height="1400" patternUnits="userSpaceOnUse">
            <rect width="44" height="1400" fill={`url(#${id("rib")})`} />
          </pattern>
          {/* Lumière chaude de quai (kraft) */}
          <radialGradient id={id("lamp")} cx="0.12" cy="0.98" r="0.85">
            <stop offset="0" stopColor="#e6cfac" stopOpacity="0.62" />
            <stop offset="0.4" stopColor="#c9a274" stopOpacity="0.26" />
            <stop offset="1" stopColor="#c9a274" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={id("cool")} cx="0.92" cy="0.05" r="0.7">
            <stop offset="0" stopColor="#7c5cd6" stopOpacity="0.35" />
            <stop offset="1" stopColor="#7c5cd6" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={id("shade")} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#0c0826" stopOpacity="0.75" />
            <stop offset="0.18" stopColor="#0c0826" stopOpacity="0" />
            <stop offset="0.72" stopColor="#0c0826" stopOpacity="0" />
            <stop offset="1" stopColor="#0c0826" stopOpacity="0.9" />
          </linearGradient>
          <linearGradient id={id("rod")} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="#0f0a33" />
            <stop offset="0.45" stopColor="#5a4fb0" />
            <stop offset="0.6" stopColor="#3b3191" />
            <stop offset="1" stopColor="#0f0a33" />
          </linearGradient>
          <linearGradient id={id("rail")} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#2a2178" />
            <stop offset="0.5" stopColor="#1a1350" />
            <stop offset="1" stopColor="#0f0a33" />
          </linearGradient>
        </defs>

        <rect width="1200" height="1400" fill="#130e37" />

        {/* Tôle ondulée — glisse en survol */}
        <g className="container-wall__ribs">
          <rect x="-44" width="1332" height="1400" fill={`url(#${id("ribs")})`} />
        </g>

        {/* Marquage peint au pochoir : le logo BSA et son cadre */}
        <g
          className="container-wall__mark"
          color="#e6cfac"
          opacity="0.92"
          transform={wide ? "translate(500 330) scale(0.82)" : undefined}
        >
          <rect x="128" y="130" width="560" height="262" fill="none" stroke="currentColor" strokeWidth="5" />
          <use href="/brand/sprite.svg#bsa-lettres" x="184" y="176" width="448" height="170" />
          <text
            className="container-wall__code"
            x="128"
            y="470"
            fill="currentColor"
            fontFamily="var(--font-archivo), Arial, sans-serif"
            fontSize="54"
            fontWeight="700"
            letterSpacing="6"
            style={{ fontVariationSettings: '"wdth" 62' }}
          >
            BSAU
          </text>
        </g>

        {/* Ombrage des nervures par-dessus la peinture (la peinture suit la tôle) */}
        <rect x="0" width="1200" height="1400" fill={`url(#${id("ribs")})`} opacity="0.32" />

        {/* Barres de fermeture des portes */}
        <g className="container-wall__rods">
          {rods.map((x, index) => (
            <g key={x}>
              <rect x={x} y="40" width="14" height="1320" fill={`url(#${id("rod")})`} />
              <rect x={x - 8} y="96" width="30" height="34" rx="3" fill="#1d1652" stroke="#3b3191" strokeWidth="2" />
              <rect x={x - 8} y="1262" width="30" height="34" rx="3" fill="#1d1652" stroke="#3b3191" strokeWidth="2" />
              <g transform={`translate(${x + 7} ${index % 2 === 0 ? 760 : 820})`}>
                <rect x="-6" y="-8" width="12" height="16" rx="2" fill="#2e2482" />
                <rect x="4" y="-6" width="86" height="12" rx="6" fill={`url(#${id("rod")})`} />
              </g>
            </g>
          ))}
        </g>

        {/* Rails haut et bas */}
        <rect y="0" width="1200" height="44" fill={`url(#${id("rail")})`} />
        <rect y="1356" width="1200" height="44" fill={`url(#${id("rail")})`} />
        <rect y="44" width="1200" height="2" fill="#4b3fa6" opacity="0.5" />
        <rect y="1354" width="1200" height="2" fill="#4b3fa6" opacity="0.4" />

        {/* Lumières et ombres */}
        <rect width="1200" height="1400" fill={`url(#${id("shade")})`} />
        <rect width="1200" height="1400" fill={`url(#${id("cool")})`} />
        <rect width="1200" height="1400" fill={`url(#${id("lamp")})`} className="container-wall__lamp" />
      </svg>
    </div>
  );
}
