/**
 * Optimise les photos livrées (PNG) pour le site, sans jamais modifier les originaux.
 *
 *   node scripts/optimize-images.mjs <dossier-des-originaux>
 *
 * - WebP qualité 82, sRGB, métadonnées supprimées ;
 * - largeur maximale : 2400 px (16:9), 1600 px (4:5 et carrés) — jamais d'agrandissement ;
 * - échec si un fichier dépasse 400 Ko.
 * Les noms de destination sont ceux de docs/images-a-generer.md.
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const MAP = {
  "bsa-sourcing-accueil-4x5.png": ["images/accueil/sourcing.webp", 1600],
  "bsa-entreprises-accueil-4x5.png": ["images/accueil/entreprises.webp", 1600],
  "bsa-sourcing-hero-16x9.png": ["images/sourcing/hero.webp", 2400],
  "bsa-entreprises-hero-16x9.png": ["images/entreprises/hero.webp", 2400],
  "bsa-camion-gros-plan-16x9.png": ["images/commun/camion-gros-plan.webp", 2400],
  "rayon-epicerie-salee.png": ["images/rayons/epicerie-salee.webp", 1600],
  "rayon-epicerie-sucree.png": ["images/rayons/epicerie-sucree.webp", 1600],
  "rayon-boissons.png": ["images/rayons/boissons.webp", 1600],
  "rayon-aperitif.png": ["images/rayons/aperitif.webp", 1600],
  "rayon-cafe-the.png": ["images/rayons/cafe-the.webp", 1600],
  "rayon-hygiene.png": ["images/rayons/hygiene.webp", 1600],
  "rayon-beaute.png": ["images/rayons/beaute.webp", 1600],
  "rayon-entretien.png": ["images/rayons/entretien.webp", 1600],
  "rayon-mdd.png": ["images/rayons/mdd.webp", 1600],
  "rayon-one-shot.png": ["images/rayons/one-shot.webp", 1600],
  "pole-personnalisation.png": ["images/entreprises/pole-logo.webp", 1600],
  "pole-fournitures.png": ["images/entreprises/pole-fournitures.webp", 1600],
  "pole-tech.png": ["images/entreprises/pole-tech.webp", 1600],
};

const MAX_BYTES = 400 * 1024;
const source = process.argv[2];
if (!source) {
  console.error("Usage : node scripts/optimize-images.mjs <dossier-des-originaux>");
  process.exit(1);
}

let failed = false;
for (const [file, [target, maxWidth]] of Object.entries(MAP)) {
  const input = path.join(source, file);
  if (!fs.existsSync(input)) {
    console.warn(`absent : ${file}`);
    continue;
  }
  const output = path.join(process.cwd(), "public", target);
  fs.mkdirSync(path.dirname(output), { recursive: true });
  // Lecture en mémoire : l'original n'est jamais ouvert en écriture.
  const buffer = await sharp(fs.readFileSync(input))
    .resize({ width: maxWidth, withoutEnlargement: true })
    .toColorspace("srgb")
    .webp({ quality: 82, effort: 6 })
    .toBuffer({ resolveWithObject: true });
  fs.writeFileSync(output, buffer.data);
  const kb = Math.round(buffer.data.length / 1024);
  const ok = buffer.data.length <= MAX_BYTES;
  if (!ok) failed = true;
  console.log(`${ok ? "ok " : "TROP LOURD"} ${target}  ${buffer.info.width}×${buffer.info.height}  ${kb} Ko`);
}
process.exit(failed ? 1 : 0);
