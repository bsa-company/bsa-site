// Cartes « Un réseau international » (session 13 : deux cartes zoomées, sans numéros), sur l'accueil et /sourcing,
// FR et EN, de 320 à 1920 px (Chromium) :
// - mise en page : dès 1024 px, A « Europe et Maghreb » à gauche sur 7/12, B « Asie » à droite sur 5/12, 24 px
//   d'écart, même hauteur (560 px au plus, 43,75 % du conteneur ; entre 480 et 560 px à 1440 et 1920 px) ; de 768 à
//   1023 px, 6/12 et 6/12, 360 px de haut ; sous 768 px, A puis B, pleine largeur, au rapport du cadre, 24 px
//   d'écart ; 32 px entre le texte et les cartes (24 px sous 768 px) ; intitulé en sur-titre sous chaque carte, à
//   gauche ; `role="img"` et texte alternatif de chaque carte ; aucun repère, trait ni numéro ;
// - aucun pays du réseau coupé : chaque pays entier dans sa carte, avec au moins 3 % de marge autour des pays ;
// - pastille des 23 pays (survol de la liste) : nom exact, style (fond #0A0A0A, texte blanc IBM Plex Sans 600 13 px,
//   arrondi complet, 6 × 12 px), au-dessus du point d'ancrage du pays, jamais hors de sa carte ; une seule à la fois ;
//   pays et nom mis en avant ;
// - liste : 23 pays dans l'ordre, carré noir de 10 × 10 px, colonnes remplies l'une après l'autre : 4 dès 1024 px
//   (6 + 6 + 6 + 5), 3 de 768 à 1023 px (8 + 8 + 7), 2 en dessous (12 + 11) ; aucun débordement horizontal ;
// - survol réel (souris) d'un pays, toucher (pays, second toucher, liste, toucher ailleurs) ; apparition (gris puis
//   noir, la carte A puis la B ; tout de suite et sans fondu de pastille avec moins d'animations).
//
// Usage (Playwright n'est pas une dépendance du projet) :
//   PLAYWRIGHT=~/outils-doc/node_modules node tests/e2e/carte-reseau.mjs [URL de base]
// URL par défaut : http://localhost:3000.
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(path.join(process.env.PLAYWRIGHT ?? path.resolve("node_modules"), "noop.js"));
const { chromium } = require("playwright");

const BASE = process.argv[2] ?? "http://localhost:3000";
const DESKTOP = [1920, 1440, 1280, 1024, 1023, 900, 768];
const MOBILE = [767, 430, 390, 375, 360, 320];
const PAGES = ["/", "/sourcing", "/en", "/en/sourcing"];
/** Les 23 pays, dans l'ordre de la liste (CLAUDE.md § 1) ; les 18 premiers sur la carte A, les 5 derniers sur la B. */
const CODES = ["fr", "es", "pt", "it", "de", "be", "nl", "gb", "ch", "at", "dk", "pl", "lt", "hu", "hr", "gr", "ma", "tn", "cn", "vn", "th", "kr", "jp"];
const MAP_OF = (code) => (CODES.indexOf(code) < 18 ? "europe" : "asie");
const NAMES = {
  fr: ["France", "Espagne", "Portugal", "Italie", "Allemagne", "Belgique", "Pays-Bas", "Royaume-Uni", "Suisse", "Autriche", "Danemark", "Pologne", "Lituanie", "Hongrie", "Croatie", "Grèce", "Maroc", "Tunisie", "Chine", "Vietnam", "Thaïlande", "Corée du Sud", "Japon"],
  en: ["France", "Spain", "Portugal", "Italy", "Germany", "Belgium", "Netherlands", "United Kingdom", "Switzerland", "Austria", "Denmark", "Poland", "Lithuania", "Hungary", "Croatia", "Greece", "Morocco", "Tunisia", "China", "Vietnam", "Thailand", "South Korea", "Japan"],
};
const CAPTIONS = { fr: ["Europe et Maghreb", "Asie"], en: ["Europe and North Africa", "Asia"] };
const ALTS = {
  fr: ["Carte du réseau BSA en Europe et au Maghreb\u00a0: 18\u00a0pays", "Carte du réseau BSA en Asie\u00a0: 5\u00a0pays"],
  en: ["Map of BSA's network in Europe and North Africa: 18 countries", "Map of BSA's network in Asia: 5 countries"],
};
const COLUMNS = (width) => (width >= 1024 ? { columns: 4, first: 6 } : width >= 768 ? { columns: 3, first: 8 } : { columns: 2, first: 12 });

const browser = await chromium.launch();
const failures = [];
let checks = 0;
const fail = (message) => failures.push(message);
const near = (a, b, tolerance = 1) => Math.abs(a - b) <= tolerance;

/** Mesures dans la page : cartes, pays, intitulés, pastilles des 23 pays, liste. */
async function measure(page) {
  return page.evaluate(async ({ CODES }) => {
    const rect = (element) => {
      const r = element.getBoundingClientRect();
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
    };
    const section = document.querySelector("#reseau");
    const group = section.querySelector("[data-map-group]");
    const container = section.querySelector(".container-bsa");
    const cs = getComputedStyle(container);
    const inner = container.getBoundingClientRect().width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const text = section.querySelector("p.type-lead");
    const maps = [...group.querySelectorAll("[data-map]")].map((map) => {
      const svg = map.querySelector("svg");
      const caption = map.closest("figure").querySelector("figcaption");
      const captionStyle = getComputedStyle(caption);
      const box = rect(map);
      const frame = svg.viewBox.baseVal;
      const scale = Math.min(box.width / frame.width, box.height / frame.height);
      const countries = [...svg.querySelectorAll("use[data-anchor-x]")].map((use) => ({
        code: use.dataset.country,
        rect: rect(use),
        anchor: [
          box.left + (box.width - frame.width * scale) / 2 + Number(use.dataset.anchorX) * scale,
          box.top + (box.height - frame.height * scale) / 2 + Number(use.dataset.anchorY) * scale,
        ],
        fill: getComputedStyle(use).fill,
      }));
      return {
        key: map.dataset.map,
        box,
        ratio: frame.width / frame.height,
        role: svg.getAttribute("role"),
        alt: svg.getAttribute("aria-label"),
        caption: {
          text: caption.textContent,
          rect: rect(caption),
          eyebrow: caption.classList.contains("eyebrow"),
          size: captionStyle.fontSize,
          weight: captionStyle.fontWeight,
          transform: captionStyle.textTransform,
        },
        countries,
      };
    });

    // Pastilles : survol (souris) de chaque nom de la liste, puis sortie de la zone.
    const root = group.parentElement;
    const tips = [];
    for (const code of CODES) {
      const li = section.querySelector(`li[data-country="${code}"]`);
      li.dispatchEvent(new PointerEvent("pointerover", { bubbles: true, pointerType: "mouse" }));
      const shown = [...group.querySelectorAll("[data-map-tip][data-visible]")];
      const tip = shown[0];
      const style = tip ? getComputedStyle(tip) : null;
      tips.push({
        code,
        count: shown.length,
        map: tip?.closest("[data-map]").dataset.map,
        text: tip?.textContent,
        rect: tip ? rect(tip) : null,
        style: style && {
          size: style.fontSize,
          weight: style.fontWeight,
          family: style.fontFamily,
          background: style.backgroundColor,
          color: style.color,
          padding: `${style.paddingTop} ${style.paddingRight} ${style.paddingBottom} ${style.paddingLeft}`,
          radius: parseFloat(style.borderTopLeftRadius),
        },
        hover: {
          list: li.hasAttribute("data-hover"),
          map: group.querySelectorAll(`use[data-country="${code}"][data-hover]`).length,
        },
      });
    }
    root.dispatchEvent(new PointerEvent("pointerleave", { pointerType: "mouse" }));
    const leftover = group.querySelectorAll("[data-map-tip][data-visible], [data-hover]").length;

    const ul = section.querySelector("ul[aria-label]");
    const list = [...ul.querySelectorAll("li")].map((li) => {
      const square = getComputedStyle(li, "::before");
      const name = li.querySelector("[data-name]");
      return {
        code: li.dataset.country,
        left: Math.round(li.getBoundingClientRect().left),
        name: li.textContent.trim(),
        square: `${square.width} ${square.height} ${square.backgroundColor}`,
        nameLines: Math.round(name.getBoundingClientRect().height / parseFloat(getComputedStyle(li).lineHeight)),
      };
    });
    return {
      inner,
      group: rect(group),
      textBottom: text.getBoundingClientRect().bottom,
      maps,
      tips,
      leftover,
      list,
      listTop: ul.getBoundingClientRect().top,
      old: section.querySelectorAll("[data-map-marker], [data-map-label], svg[aria-hidden]").length,
      scrollWidth: document.documentElement.scrollWidth,
    };
  }, { CODES });
}

function check(d, tag, width, lang) {
  const [A, B] = d.maps;
  if (d.maps.length !== 2 || A.key !== "europe" || B.key !== "asie") return fail(`${tag} : cartes ${d.maps.map((m) => m.key)}`);
  if (d.scrollWidth > width) fail(`${tag} : débordement horizontal (${d.scrollWidth} px)`);
  if (d.old) fail(`${tag} : ${d.old} repères, traits ou pastilles permanentes`);
  if (!near(d.group.width, d.inner)) fail(`${tag} : cartes sur ${d.group.width} px pour un conteneur de ${d.inner} px`);

  // Mise en page
  const gw = d.group.width;
  const gapText = d.group.top - d.textBottom;
  if (!near(gapText, width >= 768 ? 32 : 24)) fail(`${tag} : ${gapText.toFixed(1)} px entre le texte et les cartes`);
  if (width >= 768) {
    const share = width >= 1024 ? [7 / 12, 5 / 12] : [1 / 2, 1 / 2];
    if (!near(A.box.width, (gw - 24) * share[0]) || !near(B.box.width, (gw - 24) * share[1])) fail(`${tag} : largeurs ${A.box.width.toFixed(1)} / ${B.box.width.toFixed(1)} px`);
    if (!near(B.box.left - A.box.right, 24)) fail(`${tag} : écart de ${(B.box.left - A.box.right).toFixed(1)} px entre les cartes`);
    if (!near(A.box.top, B.box.top) || !near(A.box.height, B.box.height)) fail(`${tag} : cartes de hauteurs ${A.box.height} / ${B.box.height} px`);
    const height = width >= 1024 ? Math.min(560, gw * 0.4375) : 360;
    if (!near(A.box.height, height)) fail(`${tag} : cartes de ${A.box.height} px de haut (attendu ${height.toFixed(1)})`);
    if ((width === 1440 || width === 1920) && (A.box.height < 480 || A.box.height > 560)) fail(`${tag} : hauteur ${A.box.height} px hors de 480–560`);
  } else {
    for (const map of d.maps) {
      if (!near(map.box.width, gw)) fail(`${tag} : carte ${map.key} de ${map.box.width} px de large`);
      if (!near(map.box.height, map.box.width / map.ratio)) fail(`${tag} : carte ${map.key} de ${map.box.height} px de haut (rapport du cadre ${map.ratio.toFixed(3)})`);
    }
    if (!near(B.box.top - A.caption.rect.bottom, 24)) fail(`${tag} : ${(B.box.top - A.caption.rect.bottom).toFixed(1)} px entre les deux cartes`);
  }
  d.maps.forEach((map, i) => {
    if (map.role !== "img" || map.alt !== ALTS[lang][i]) fail(`${tag} : carte ${map.key} role=${map.role} aria-label « ${map.alt} »`);
    const c = map.caption;
    if (c.text !== CAPTIONS[lang][i] || !c.eyebrow || c.size !== "12px" || c.weight !== "600" || c.transform !== "uppercase") fail(`${tag} : intitulé de la carte ${map.key} (« ${c.text} », ${c.size} ${c.weight} ${c.transform})`);
    if (!near(c.rect.left, map.box.left) || c.rect.top < map.box.bottom || c.rect.top - map.box.bottom > 24) fail(`${tag} : intitulé de la carte ${map.key} mal placé`);
  });

  // Aucun pays coupé ; au moins 3 % de marge autour des pays de chaque carte
  for (const map of d.maps) {
    const all = map.countries.map((c) => c.rect);
    for (const c of map.countries) {
      const r = c.rect;
      if (r.left < map.box.left - 0.5 || r.top < map.box.top - 0.5 || r.right > map.box.right + 0.5 || r.bottom > map.box.bottom + 0.5) fail(`${tag} : « ${c.code} » coupé par le bord de la carte ${map.key}`);
      if (c.fill !== "rgb(10, 10, 10)") fail(`${tag} : « ${c.code} » en ${c.fill}`);
    }
    const u = {
      left: Math.min(...all.map((r) => r.left)),
      top: Math.min(...all.map((r) => r.top)),
      right: Math.max(...all.map((r) => r.right)),
      bottom: Math.max(...all.map((r) => r.bottom)),
    };
    const mx = 0.03 * (u.right - u.left) - 0.75;
    const my = 0.03 * (u.bottom - u.top) - 0.75;
    if (u.left - map.box.left < mx || map.box.right - u.right < mx || u.top - map.box.top < my || map.box.bottom - u.bottom < my) {
      fail(`${tag} : marge de la carte ${map.key} sous 3 % (${[u.left - map.box.left, map.box.right - u.right, u.top - map.box.top, map.box.bottom - u.bottom].map((v) => v.toFixed(1)).join(" / ")} px)`);
    }
  }

  // Pastilles
  for (const tip of d.tips) {
    const name = NAMES[lang][CODES.indexOf(tip.code)];
    if (tip.count !== 1) {
      fail(`${tag} : ${tip.count} pastilles affichées pour « ${tip.code} »`);
      continue;
    }
    const map = d.maps.find((m) => m.key === MAP_OF(tip.code));
    const country = map.countries.find((c) => c.code === tip.code);
    const s = tip.style;
    const r = tip.rect;
    if (tip.map !== map.key || tip.text !== name) fail(`${tag} : pastille « ${tip.text} » sur la carte ${tip.map} pour « ${tip.code} »`);
    if (s.size !== "13px" || s.weight !== "600" || !/plex/i.test(s.family) || s.background !== "rgb(10, 10, 10)" || s.color !== "rgb(255, 255, 255)" || s.padding !== "6px 12px 6px 12px" || s.radius < r.height / 2) {
      fail(`${tag} : style de la pastille « ${tip.code} » (${JSON.stringify(s)})`);
    }
    if (r.left < map.box.left - 0.5 || r.top < map.box.top - 0.5 || r.right > map.box.right + 0.5 || r.bottom > map.box.bottom + 0.5) fail(`${tag} : pastille « ${tip.code} » hors de la carte`);
    // Au-dessus du point d'ancrage, centrée sur lui, sauf si elle a été recalée contre un bord.
    const [ax, ay] = country.anchor;
    const clampedX = near(r.left, map.box.left) || near(r.right, map.box.right);
    const clampedY = near(r.top, map.box.top) || near(r.bottom, map.box.bottom);
    if (!clampedX && !near((r.left + r.right) / 2, ax, 1.5)) fail(`${tag} : pastille « ${tip.code} » décalée du pays (${((r.left + r.right) / 2 - ax).toFixed(1)} px)`);
    if (!clampedY && !near(r.bottom, ay - 6, 1.5)) fail(`${tag} : pastille « ${tip.code} » pas au-dessus du pays (${(r.bottom - ay).toFixed(1)} px)`);
    if (!tip.hover.list || tip.hover.map !== 2) fail(`${tag} : « ${tip.code} » pas mis en avant (liste ${tip.hover.list}, carte ${tip.hover.map})`);
  }
  if (d.leftover) fail(`${tag} : ${d.leftover} éléments encore mis en avant après la sortie`);

  // Liste
  if (d.listTop < Math.max(A.caption.rect.bottom, B.caption.rect.bottom)) fail(`${tag} : la liste n'est pas sous les cartes`);
  if (d.list.map((i) => i.code).join() !== CODES.join()) fail(`${tag} : ordre de la liste ${d.list.map((i) => i.code).join()}`);
  if (d.list.map((i) => i.name).join() !== NAMES[lang].join()) fail(`${tag} : noms de la liste ${d.list.map((i) => i.name).join()}`);
  for (const item of d.list) {
    if (item.square !== "10px 10px rgb(10, 10, 10)") fail(`${tag} : carré de « ${item.code} » : ${item.square}`);
    if (item.nameLines > 1) fail(`${tag} : « ${item.name} » sur ${item.nameLines} lignes dans la liste`);
  }
  const range = COLUMNS(width);
  const columns = [...new Set(d.list.map((i) => i.left))];
  const first = d.list.filter((i) => i.left === columns[0]).length;
  if (columns.length !== range.columns || first !== range.first) fail(`${tag} : liste en ${columns.length} colonnes (${first} dans la première)`);
}

const sizes = {};
for (const url of PAGES) {
  const lang = url.startsWith("/en") ? "en" : "fr";
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(BASE + url, { waitUntil: "networkidle" });
  for (const [index, width] of [...DESKTOP, ...MOBILE].entries()) {
    await page.setViewportSize({ width, height: 900 });
    await page.locator("#reseau").scrollIntoViewIfNeeded();
    // La première fois : la fin de l'apparition (les pays passent du gris au noir).
    await page.waitForTimeout(index ? 150 : 2200);
    const d = await measure(page);
    checks++;
    check(d, `${url} @${width}`, width, lang);
    sizes[width] = d.maps.map((m) => `${Math.round(m.box.width)}×${Math.round(m.box.height)}`).join(" + ");
  }
  await page.close();
}

// Apparition : gris avant que les cartes entrent dans l'écran, noirs ensuite, la carte A puis la B ; tout de suite
// avec moins d'animations (et pastille sans fondu)
for (const width of [1440, 900, 390]) {
  for (const reducedMotion of ["no-preference", "reduce"]) {
    const context = await browser.newContext({ viewport: { width, height: 800 }, reducedMotion });
    const page = await context.newPage();
    await page.goto(BASE + "/sourcing", { waitUntil: "networkidle" });
    const state = () =>
      page.evaluate(() => {
        const uses = [...document.querySelectorAll("#reseau use[data-anchor-x]")];
        return {
          fills: uses.map((u) => getComputedStyle(u).fill),
          delays: uses.map((u) => parseFloat(getComputedStyle(u).transitionDelay)),
          tip: getComputedStyle(document.querySelector("#reseau [data-map-tip]")).transitionDuration,
        };
      });
    const before = await state();
    await page.locator("#reseau [data-map-group]").scrollIntoViewIfNeeded();
    await page.waitForTimeout(2200);
    const after = await state();
    checks++;
    const black = (fills) => fills.length === 23 && fills.every((f) => f === "rgb(10, 10, 10)");
    if (reducedMotion === "no-preference") {
      if (!before.fills.every((f) => f === "rgb(229, 229, 229)")) fail(`apparition @${width} : pays noirs avant les cartes`);
      const lastA = Math.max(...after.delays.slice(0, 18));
      const firstB = Math.min(...after.delays.slice(18));
      if (!(firstB > lastA) || after.delays[0] !== 0) fail(`apparition @${width} : ordre des délais ${after.delays.join()}`);
      if (before.tip !== "0.2s") fail(`fondu de la pastille @${width} : ${before.tip}`);
    } else {
      if (!black(before.fills)) fail(`moins d'animations @${width} : pays gris avant les cartes`);
      if (parseFloat(before.tip) > 0.001) fail(`moins d'animations @${width} : fondu de la pastille ${before.tip}`);
    }
    if (!black(after.fills)) fail(`apparition @${width} (${reducedMotion}) : pays pas tous noirs après`);
    await context.close();
  }
}

/** Point d'ancrage d'un pays, à l'écran. */
const anchorOf = (page, code) =>
  page.evaluate((code) => {
    const use = document.querySelector(`#reseau use[data-country="${code}"][data-anchor-x]`);
    const map = use.closest("[data-map]");
    const box = map.getBoundingClientRect();
    const frame = map.querySelector("svg").viewBox.baseVal;
    const scale = Math.min(box.width / frame.width, box.height / frame.height);
    return {
      x: box.left + (box.width - frame.width * scale) / 2 + Number(use.dataset.anchorX) * scale,
      y: box.top + (box.height - frame.height * scale) / 2 + Number(use.dataset.anchorY) * scale,
    };
  }, code);
const tipText = (page) =>
  page.evaluate(() => [...document.querySelectorAll("#reseau [data-map-tip][data-visible]")].map((t) => t.textContent).join());

// Survol réel (souris) d'un pays sur la carte
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(BASE + "/sourcing", { waitUntil: "networkidle" });
  await page.locator("#reseau [data-map-group]").scrollIntoViewIfNeeded();
  await page.waitForTimeout(2000);
  for (const [code, name] of [["fr", "France"], ["jp", "Japon"], ["lt", "Lituanie"]]) {
    const { x, y } = await anchorOf(page, code);
    await page.mouse.move(x, y);
    await page.waitForTimeout(250);
    const listed = await page.locator(`#reseau li[data-country="${code}"][data-hover]`).count();
    const tip = await tipText(page);
    const opacity = await page.evaluate(() => getComputedStyle(document.querySelector("#reseau [data-map-tip][data-visible]")).opacity);
    checks++;
    if (!listed || tip !== name || opacity !== "1") fail(`survol de « ${code} » : liste ${listed}, pastille « ${tip} » (opacité ${opacity})`);
  }
  await page.mouse.move(5, 5);
  await page.waitForTimeout(250);
  checks++;
  if (await tipText(page)) fail("survol : pastille encore visible après la sortie de la souris");
  await page.close();
}

// Toucher : un pays, le même (ferme), un nom de la liste, puis ailleurs (ferme)
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto(BASE + "/sourcing", { waitUntil: "networkidle" });
  await page.locator("#reseau [data-map-group]").scrollIntoViewIfNeeded();
  await page.waitForTimeout(2000);
  const es = await anchorOf(page, "es");
  await page.touchscreen.tap(es.x, es.y);
  await page.waitForTimeout(250);
  const first = await tipText(page);
  const listed = await page.locator('#reseau li[data-country="es"][data-hover]').count();
  await page.touchscreen.tap(es.x, es.y);
  await page.waitForTimeout(250);
  const second = await tipText(page);
  await page.locator('#reseau li[data-country="jp"]').tap();
  await page.waitForTimeout(250);
  const third = await tipText(page);
  await page.locator("#reseau h2").tap();
  await page.waitForTimeout(250);
  const fourth = await tipText(page);
  checks++;
  if (first !== "Espagne" || !listed) fail(`toucher de l'Espagne : pastille « ${first} », liste ${listed}`);
  if (second) fail(`second toucher de l'Espagne : pastille « ${second} » encore visible`);
  if (third !== "Japon") fail(`toucher de « Japon » dans la liste : pastille « ${third} »`);
  if (fourth) fail(`toucher ailleurs : pastille « ${fourth} » encore visible`);
  await context.close();
}
await browser.close();

console.log(`${checks} contrôles (${PAGES.length} pages × ${DESKTOP.length + MOBILE.length} largeurs, apparition, survol, toucher).`);
console.log(`Cartes (A + B) : ${Object.entries(sizes).map(([w, s]) => `${w} px : ${s}`).join(" ; ")}.`);
console.log(failures.length ? failures.join("\n") : "Aucun écart : 23 pays entiers, pastilles dans leur carte à toutes les largeurs.");
process.exit(failures.length ? 1 : 0);
