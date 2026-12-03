import { cn } from "@/lib/utils";
import styles from "./branded-objects.module.css";

/**
 * Emplacement visuel « objets personnalisés au logo du client » (SVG, sans photo).
 * Nature morte façon fiche produit : housse d'ordinateur, tapis de souris, mug de café,
 * gourde et smartphone générique. Chaque objet porte un logo générique.
 * Sera remplacé par l'image décrite dans docs/images-a-generer.md (identifiant `slot`).
 */

type Props = {
  slot: string;
  idPrefix: string;
  logoLabel: string;
  className?: string;
};

/** Logo générique : un rond, une barre, comme une marque quelconque. */
function GenericMark({ x, y, scale = 1, color }: { x: number; y: number; scale?: number; color: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} fill="none" stroke={color} strokeWidth="3.2">
      <circle cx="0" cy="0" r="13" />
      <path d="M-6 6 L6 -6" strokeLinecap="round" />
      <path d="M22 -4 H56 M22 5 H44" strokeLinecap="round" />
    </g>
  );
}

export function BrandedObjects({ slot, idPrefix, logoLabel, className }: Props) {
  const id = (name: string) => `${idPrefix}-${name}`;

  return (
    <div data-image-slot={slot} aria-hidden="true" className={cn(styles.scene, className)}>
      {/* Housse d'ordinateur (feutre lilas) */}
      <div className={cn(styles.object, styles.sleeve)}>
        <svg viewBox="0 0 420 290" className="h-auto w-full overflow-visible">
          <defs>
            <linearGradient id={id("felt")} x1="0" x2="1" y1="0" y2="1">
              <stop offset="0" stopColor="#e3d8f5" />
              <stop offset="0.55" stopColor="#cdbdec" />
              <stop offset="1" stopColor="#b9a4e2" />
            </linearGradient>
          </defs>
          <ellipse cx="210" cy="292" rx="190" ry="14" fill="#241a78" opacity="0.14" className={styles.shadow} />
          <g className={styles.body}>
            <rect x="4" y="16" width="412" height="268" rx="26" fill={`url(#${id("felt")})`} />
            <rect x="18" y="30" width="384" height="240" rx="16" fill="none" stroke="#a48fd4" strokeWidth="2" strokeDasharray="7 7" />
            <path d="M30 16 H392" stroke="#8a74c4" strokeWidth="4" strokeLinecap="round" />
            <rect x="360" y="8" width="20" height="30" rx="5" fill="#5a49a8" />
            <GenericMark x={300} y={232} color="#3a2ab0" />
          </g>
        </svg>
      </div>

      {/* Tapis de souris (rose) */}
      <div className={cn(styles.object, styles.pad)}>
        <svg viewBox="0 0 400 150" className="h-auto w-full overflow-visible">
          <defs>
            <linearGradient id={id("pad")} x1="0" x2="1" y1="0" y2="0">
              <stop offset="0" stopColor="#f6dcec" />
              <stop offset="1" stopColor="#e3afd0" />
            </linearGradient>
          </defs>
          <ellipse cx="200" cy="142" rx="190" ry="10" fill="#241a78" opacity="0.12" className={styles.shadow} />
          <g className={styles.body}>
            <path d="M60 18 H372 C384 18 392 28 388 40 L352 120 C348 130 340 136 328 136 H20 C8 136 0 126 4 114 L38 34 C42 24 50 18 60 18 Z" fill={`url(#${id("pad")})`} />
            <path d="M20 136 H328 C340 136 348 130 352 120 L353 126 C349 136 341 142 329 142 H21 C9 142 2 134 4 124 Z" fill="#c98bb5" opacity="0.8" />
            <GenericMark x={236} y={78} scale={0.9} color="#130e37" />
          </g>
        </svg>
      </div>

      {/* Mug de café (céramique blanche) */}
      <div className={cn(styles.object, styles.mug)}>
        <svg viewBox="0 0 270 250" className="h-auto w-full overflow-visible">
          <defs>
            <linearGradient id={id("ceramic")} x1="0" x2="1" y1="0" y2="0">
              <stop offset="0" stopColor="#d6cce9" />
              <stop offset="0.3" stopColor="#ffffff" />
              <stop offset="0.55" stopColor="#f6f2fb" />
              <stop offset="1" stopColor="#c8bce0" />
            </linearGradient>
            <linearGradient id={id("handle")} x1="0" x2="1">
              <stop offset="0" stopColor="#efe9f8" />
              <stop offset="1" stopColor="#c8bce0" />
            </linearGradient>
          </defs>
          <ellipse cx="112" cy="240" rx="96" ry="10" fill="#241a78" opacity="0.2" className={styles.shadow} />
          <g className={styles.body}>
            <path d="M196 86 C252 82 256 182 194 178" fill="none" stroke={`url(#${id("handle")})`} strokeWidth="20" strokeLinecap="round" />
            <path d="M30 44 H194 V190 C194 216 172 234 146 234 H78 C52 234 30 216 30 190 Z" fill={`url(#${id("ceramic")})`} />
            <ellipse cx="112" cy="44" rx="82" ry="17" fill="#f3eefa" stroke="#d6cce9" strokeWidth="2" />
            <ellipse cx="112" cy="46" rx="71" ry="11.5" fill="#3b2418" />
            <ellipse cx="102" cy="44" rx="34" ry="4" fill="#6b4530" opacity="0.6" />
            <GenericMark x={76} y={126} scale={1.15} color="#7a3fa8" />
            <text
              x="112"
              y="176"
              textAnchor="middle"
              fill="#59547a"
              fontFamily="var(--font-archivo), Arial, sans-serif"
              fontSize="15"
              fontWeight="600"
              style={{ fontVariationSettings: '"wdth" 75' }}
            >
              {logoLabel}
            </text>
          </g>
        </svg>
      </div>

      {/* Gourde (orchidée mate) */}
      <div className={cn(styles.object, styles.bottle)}>
        <svg viewBox="0 0 120 350" className="h-auto w-full overflow-visible">
          <defs>
            <linearGradient id={id("bottle")} x1="0" x2="1">
              <stop offset="0" stopColor="#6d3d95" />
              <stop offset="0.3" stopColor="#a777cf" />
              <stop offset="0.42" stopColor="#c7a0e6" />
              <stop offset="0.62" stopColor="#9561c0" />
              <stop offset="1" stopColor="#5a2f7f" />
            </linearGradient>
            <linearGradient id={id("cap")} x1="0" x2="1">
              <stop offset="0" stopColor="#130e37" />
              <stop offset="0.4" stopColor="#3a2ab0" />
              <stop offset="1" stopColor="#130e37" />
            </linearGradient>
          </defs>
          <ellipse cx="60" cy="344" rx="54" ry="7" fill="#241a78" opacity="0.22" className={styles.shadow} />
          <g className={styles.body}>
            <rect x="34" y="2" width="52" height="44" rx="10" fill={`url(#${id("cap")})`} />
            <rect x="30" y="40" width="60" height="9" rx="3" fill="#241a78" />
            <path d="M34 49 H86 C86 63 110 67 110 101 V302 C110 324 96 338 74 338 H46 C24 338 10 324 10 302 V101 C10 67 34 63 34 49 Z" fill={`url(#${id("bottle")})`} />
            <rect x="40" y="110" width="7" height="190" rx="3.5" fill="#ffffff" opacity="0.22" />
            <GenericMark x={42} y={206} scale={0.62} color="#ffffff" />
          </g>
        </svg>
      </div>

      {/* Smartphone générique : l'écran reprend le dégradé du logo */}
      <div className={cn(styles.object, styles.phone)}>
        <svg viewBox="0 0 150 300" className="h-auto w-full overflow-visible">
          <defs>
            <linearGradient id={id("screen")} x1="0" x2="1" y1="0" y2="1">
              <stop offset="0" stopColor="#3a2ab0" />
              <stop offset="1" stopColor="#b06cd6" />
            </linearGradient>
          </defs>
          <ellipse cx="75" cy="296" rx="62" ry="6" fill="#241a78" opacity="0.2" className={styles.shadow} />
          <g className={styles.body}>
            <rect x="4" y="4" width="142" height="286" rx="24" fill="#1b1639" />
            <rect x="11" y="11" width="128" height="272" rx="18" fill={`url(#${id("screen")})`} />
            <rect x="58" y="20" width="34" height="9" rx="4.5" fill="#1b1639" />
            <use href="/brand/sprite.svg#bsa-lettres" x="35" y="124" width="80" height="34" color="#ffffff" opacity="0.92" />
          </g>
        </svg>
      </div>
    </div>
  );
}
