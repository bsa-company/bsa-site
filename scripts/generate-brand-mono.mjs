#!/usr/bin/env node
// Versions monochromes des logos de marques (session 5) : public/brands/<clé>.svg → public/brands/mono/<clé>.svg
//
// Principe : le dessin d'origine devient un MASQUE SVG appliqué à un aplat #1A1A1A.
//   - couleurs « encre » (toutes, sauf le quasi-blanc) → blanc dans le masque → aplat visible ;
//   - quasi-blanc (min(R, G, B) ≥ 230 : texte d'une pastille, liseré) → noir dans le masque → ajouré (transparent).
// L'ordre de peinture est conservé : un texte blanc posé sur une pastille colorée devient un texte ajouré dans une
// pastille pleine (Nivea, Barilla, LU…). Même viewBox que le fichier couleur : les deux versions se superposent
// exactement (survol). Réglages par marque dans OVERRIDES.
//
// Usage : node scripts/generate-brand-mono.mjs [clé…]   (sans argument : tous les SVG de public/brands/)
// Ariel et Lipton n'existent qu'en PNG : leur version monochrome a été vectorisée à part (potrace), voir docs/marques.md.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname;
const SRC = join(ROOT, "public/brands");
const OUT = join(SRC, "mono");
const INK = "#1A1A1A";

/**
 * Réglages par marque :
 * - `reserve` : couleurs (minuscules) à ajourer en plus du quasi-blanc ;
 * - `ink` : couleurs quasi blanches à garder en encre ;
 * - `dropUrlFills` : remplissages par dégradé supprimés (reflets décoratifs).
 */
const OVERRIDES = {
  // Liseré jaune autour des lettres : ajouré, pour que les lettres restent séparées.
  bonduelle: { reserve: ["#fff200"] },
  // Signature jaune « Créateur de biscuits depuis 1846 » sur le rectangle rouge : ajourée, comme le « LU » blanc.
  lu: { reserve: ["#ffd400"] },
  // Reflets blancs en dégradé sur les lettres : supprimés.
  haribo: { dropUrlFills: true },
};

function rgbOf(value) {
  const v = value.trim().toLowerCase();
  if (v === "white") return [255, 255, 255];
  if (v === "black") return [0, 0, 0];
  let m = v.match(/^#([0-9a-f]{3})$/);
  if (m) return [...m[1]].map((c) => parseInt(c + c, 16));
  m = v.match(/^#([0-9a-f]{6})$/);
  if (m) return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16));
  m = v.match(/^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/);
  if (m) return m.slice(1, 4).map(Number);
  return null;
}

function normalize(value) {
  const rgb = rgbOf(value);
  return rgb ? `#${rgb.map((c) => c.toString(16).padStart(2, "0")).join("")}` : value.trim().toLowerCase();
}

function maskColor(value, rules) {
  const v = value.trim();
  const low = v.toLowerCase();
  if (low.startsWith("url(")) return rules.dropUrlFills ? "none" : v;
  if (["none", "inherit", "transparent", "currentcolor"].includes(low)) return v;
  const rgb = rgbOf(v);
  if (!rgb) return v;
  const hex = normalize(v);
  if (rules.reserve?.includes(hex)) return "#000";
  if (rules.ink?.includes(hex)) return "#fff";
  return Math.min(...rgb) >= 230 ? "#000" : "#fff";
}

function remap(text, rules) {
  const props = "fill|stroke|stop-color|color|flood-color";
  return text
    .replace(new RegExp(`\\b(${props})="([^"]+)"`, "gi"), (_, p, v) => `${p}="${maskColor(v, rules)}"`)
    .replace(new RegExp(`(^|[;{\\s"])(${props})\\s*:\\s*([^;"}]+)`, "gi"), (_, pre, p, v) => `${pre}${p}:${maskColor(v, rules)}`);
}

function convert(key) {
  const svg = readFileSync(join(SRC, `${key}.svg`), "utf8");
  const open = svg.match(/<svg\b([^>]*)>/);
  if (!open) throw new Error(`${key} : balise <svg> introuvable`);
  const attrs = open[1];
  const viewBox = attrs.match(/viewBox="([^"]+)"/)?.[1];
  if (!viewBox) throw new Error(`${key} : viewBox manquant`);
  const [x, y, w, h] = viewBox.trim().split(/[\s,]+/).map(Number);
  const width = attrs.match(/\swidth="([^"]+)"/)?.[1] ?? String(w);
  const height = attrs.match(/\sheight="([^"]+)"/)?.[1] ?? String(h);
  const namespaces = [...attrs.matchAll(/\s(xmlns(?::\w+)?)="([^"]+)"/g)].map((m) => `${m[1]}="${m[2]}"`).join(" ");
  // Attributs d'origine utiles au dessin (fill, fill-rule, style…), sans ceux de la boîte ni l'accessibilité.
  const kept = attrs
    .replace(/\s(xmlns(?::\w+)?|viewBox|width|height|x|y|version|xml:space|enable-background|aria-label|role|id)="[^"]*"/g, "")
    .trim();
  const rules = OVERRIDES[key] ?? {};
  // Remplissage et couleur hérités : blancs (encre) par défaut, ou ceux du fichier d'origine une fois convertis.
  const keptFill = kept.match(/\bfill="([^"]+)"/)?.[1];
  const keptColor = kept.match(/\bcolor="([^"]+)"/)?.[1];
  const fill = keptFill ? maskColor(keptFill, rules) : "#fff";
  const color = keptColor ? maskColor(keptColor, rules) : "#fff";
  const rest = kept.replace(/\s?\b(fill|color)="[^"]*"/g, "").trim();
  const inner = svg.slice(open.index + open[0].length, svg.lastIndexOf("</svg>"));
  const box = `x="${x}" y="${y}" width="${w}" height="${h}"`;
  const out =
    `<svg ${namespaces} viewBox="${viewBox}" width="${width}" height="${height}">` +
    `<defs><mask id="bsa-mono" maskUnits="userSpaceOnUse" ${box}>` +
    `<svg ${box} viewBox="${viewBox}" fill="${fill}" color="${color}"${rest ? ` ${remap(rest, rules)}` : ""}>${remap(inner, rules)}</svg>` +
    `</mask></defs>` +
    `<rect ${box} fill="${INK}" mask="url(#bsa-mono)"/></svg>\n`;
  writeFileSync(join(OUT, `${key}.svg`), out);
  return out.length;
}

mkdirSync(OUT, { recursive: true });
const keys = process.argv.slice(2).length
  ? process.argv.slice(2)
  : readdirSync(SRC)
      .filter((f) => f.endsWith(".svg"))
      .map((f) => basename(f, ".svg"));
for (const key of keys) console.log(`${key} → public/brands/mono/${key}.svg (${convert(key)} o)`);
