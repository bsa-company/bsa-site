import { cn } from "@/lib/utils";

/**
 * Emplacement visuel « cartons BSA sur palette, dans un entrepôt » (SVG, sans photo).
 * Sera remplacé par l'image décrite dans docs/images-a-generer.md (identifiant `slot`).
 */

type Box = { x: number; y: number; w: number; h: number; tone: number; mark?: "logo" | "arrows" };

const TONES = ["#c9a274", "#c39a69", "#cfa97c", "#bd955f"];

function Pallet({ x, y, w }: { x: number; y: number; w: number }) {
  const planks = 6;
  const gap = 10;
  const plankW = (w - gap * (planks - 1)) / planks;
  return (
    <g>
      {/* Plateau */}
      {Array.from({ length: planks }, (_, i) => (
        <rect key={i} x={x + i * (plankW + gap)} y={y} width={plankW} height="16" fill="#9a7748" />
      ))}
      <rect x={x} y={y} width={w} height="3" fill="#b8925f" opacity="0.6" />
      {/* Dés */}
      {[0, 0.5, 1].map((p) => (
        <rect key={p} x={x + p * (w - 70)} y={y + 16} width="70" height="34" fill="#7b5c36" />
      ))}
      <rect x={x} y={y + 50} width={w} height="14" fill="#8a6a43" />
    </g>
  );
}

function Carton({ box, id }: { box: Box; id: (name: string) => string }) {
  const { x, y, w, h, tone, mark } = box;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill={TONES[tone % TONES.length]} />
      <rect x={x} y={y} width={w} height={h} fill={`url(#${id("box-shade")})`} />
      {/* Rabat et ruban adhésif */}
      <rect x={x} y={y + h * 0.16} width={w} height="2" fill="#8a6a43" opacity="0.35" />
      <rect x={x + w / 2 - 12} y={y} width="24" height={h * 0.34} fill="#e6cfac" opacity="0.55" />
      {mark === "logo" && (
        <use
          href="/brand/sprite.svg#bsa-lettres"
          x={x + w * 0.18}
          y={y + h * 0.42}
          width={w * 0.64}
          height={h * 0.34}
          color="#5b3f22"
          opacity="0.78"
        />
      )}
      {mark === "arrows" && (
        <g transform={`translate(${x + w - 46} ${y + h - 44})`} fill="#5b3f22" opacity="0.7">
          <path d="M8 0 L16 10 H11 V26 H5 V10 H0 Z" />
          <path d="M26 0 L34 10 H29 V26 H23 V10 H18 Z" />
          <rect x="0" y="30" width="34" height="3" />
        </g>
      )}
    </g>
  );
}

export function CartonStack({ slot, idPrefix, className }: { slot: string; idPrefix: string; className?: string }) {
  const id = (name: string) => `${idPrefix}-${name}`;

  // Pile principale : 3 × 3 cartons sur une palette
  const front: Box[] = [];
  const cols = 3;
  const rows = 3;
  const bw = 176;
  const bh = 150;
  const gap = 6;
  const baseX = 150;
  const baseY = 840 - rows * (bh + gap);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const index = r * cols + c;
      front.push({
        x: baseX + c * (bw + gap),
        y: baseY + r * (bh + gap),
        w: bw,
        h: bh,
        tone: index,
        mark: index === 4 ? "logo" : index === 6 || index === 2 ? "arrows" : index === 0 ? "logo" : undefined,
      });
    }
  }
  // Pile du fond, plus petite et plus sombre (profondeur)
  const back: Box[] = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 2; c++) {
      back.push({ x: 620 + c * 128, y: 330 + r * 112, w: 124, h: 108, tone: r + c, mark: r === 1 && c === 1 ? "logo" : undefined });
    }
  }

  return (
    <div data-image-slot={slot} aria-hidden="true" className={cn("absolute inset-0 overflow-hidden", className)}>
      <svg viewBox="0 0 900 1000" preserveAspectRatio="xMidYMid slice" className="h-full w-full" role="presentation">
        <defs>
          <linearGradient id={id("box-shade")} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#fff3df" stopOpacity="0.18" />
            <stop offset="0.5" stopColor="#000" stopOpacity="0" />
            <stop offset="1" stopColor="#2a1a0a" stopOpacity="0.28" />
          </linearGradient>
          <radialGradient id={id("light")} cx="0.22" cy="0.05" r="0.95">
            <stop offset="0" stopColor="#e6cfac" stopOpacity="0.42" />
            <stop offset="0.45" stopColor="#c9a274" stopOpacity="0.1" />
            <stop offset="1" stopColor="#c9a274" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={id("floor")} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#1d1652" />
            <stop offset="1" stopColor="#0c0826" />
          </linearGradient>
          <linearGradient id={id("haze")} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#130e37" stopOpacity="0" />
            <stop offset="1" stopColor="#130e37" stopOpacity="0.55" />
          </linearGradient>
        </defs>

        {/* Mur et sol de l'entrepôt */}
        <rect width="900" height="1000" fill="#130e37" />
        <g opacity="0.35">
          {Array.from({ length: 10 }, (_, i) => (
            <rect key={i} x={i * 96} y="0" width="2" height="760" fill="#2e2482" />
          ))}
          <rect x="0" y="120" width="900" height="2" fill="#2e2482" />
          <rect x="0" y="440" width="900" height="2" fill="#2e2482" />
        </g>
        <rect y="760" width="900" height="240" fill={`url(#${id("floor")})`} />
        <rect y="760" width="900" height="2" fill="#3a2ab0" opacity="0.6" />

        {/* Pile du fond */}
        <g opacity="0.55">
          {back.map((box, i) => (
            <Carton key={i} box={box} id={id} />
          ))}
          <Pallet x={620} y={778} w={252} />
        </g>
        <rect x="600" y="300" width="300" height="560" fill={`url(#${id("haze")})`} />

        {/* Pile principale */}
        <ellipse cx={baseX + 270} cy="912" rx="330" ry="22" fill="#05030f" opacity="0.6" />
        {front.map((box, i) => (
          <Carton key={i} box={box} id={id} />
        ))}
        <Pallet x={baseX} y={842} w={cols * bw + (cols - 1) * gap} />

        <rect width="900" height="1000" fill={`url(#${id("light")})`} />
      </svg>
    </div>
  );
}
