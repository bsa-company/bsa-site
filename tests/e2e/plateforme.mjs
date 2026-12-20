// Phase 2 (lot 2) avec la fausse plateforme (tests/mock-plateforme/) : recette F4 phase 2, F5 (formulaire après le
// configurateur), F6 (catalogue, sélection, revalidation) du cahier des pages d'Isaac.
//
// Préparation (voir tests/mock-plateforme/README.md) :
//   S=$(openssl rand -hex 32)
//   MOCK_PORT=4011 node tests/apps-script/mock-server.mjs &                        # « e-mail de secours »
//   MOCK_PORT=4010 BSA_SITE_SECRET=$S SITE_REVALIDATE_URL=http://localhost:3002/api/revalidate \
//     node --experimental-strip-types tests/mock-plateforme/server.mjs &
//   BSA_API_URL=http://localhost:4010 BSA_SITE_SECRET=$S APPS_SCRIPT_URL=http://localhost:4011/exec \
//     APPS_SCRIPT_SECRET=secret-de-test-assez-long-0123456789 NEXT_PUBLIC_SITE_ENV=production npx next build
//   (mêmes variables) npx next start -p 3002
//   PLAYWRIGHT=~/outils-doc/node_modules node tests/e2e/plateforme.mjs http://localhost:3002
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(path.join(process.env.PLAYWRIGHT ?? path.resolve("node_modules"), "noop.js"));
const { chromium } = require("playwright");

const BASE = (process.argv[2] ?? "http://localhost:3002").replace(/\/$/, "");
const MOCK = process.env.MOCK ?? "http://localhost:4010";
const GAS = process.env.GAS ?? "http://localhost:4011";
const NB = "\u00a0";
const failures = [];
let checks = 0;
const check = (ok, message) => {
  checks += 1;
  if (!ok) failures.push(message);
};

const post = (url, body) => fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body ?? {}) }).then((r) => r.json().catch(() => ({})));
const mockJournal = async () => (await (await fetch(`${MOCK}/__mock/journal`)).json()).data;
const gasDemandes = async () => {
  const data = await (await fetch(`${GAS}/__journal`)).json();
  const entries = Array.isArray(data) ? data : (data.journal ?? []);
  return entries.filter((entry) => (entry.corps ?? entry.body)?.form === "demande");
};
const force = (body) => post(`${MOCK}/__mock/prochaine`, body);

await post(`${MOCK}/__mock/reset`);
await post(`${MOCK}/__mock/catalogue`, { remettre: true });
await post(`${GAS}/__reset`);
await post(`${GAS}/__mode`, { mode: "success" });

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const consoleErrors = [];
async function open(url) {
  const page = await context.newPage();
  page.on("console", (message) => {
    // 429, 400 et 502 provoqués volontairement par le test (fausse plateforme ou faux script) : pas des erreurs du site.
    if (/status of (429|400|502)/.test(message.text())) return;
    if (message.type() === "error" || message.type() === "warning") consoleErrors.push(`${url} : ${message.text().slice(0, 200)}`);
  });
  await page.goto(`${BASE}${url}`, { waitUntil: "load" });
  await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(500);
  return page;
}
const form = (page, sel = "#devis") => page.locator(`${sel} form`).first();
const field = (page, name, sel) => form(page, sel).locator(`[name="${name}"]`).first();
const submit = (page, sel) => form(page, sel).locator('button[type="submit"]').click();
const confirmation = async (page, sel = "#devis") => {
  await page.locator(`${sel} [data-form-state="succes"]`).waitFor({ timeout: 60_000 });
  return page.locator(`${sel} [data-form-state="succes"]`).innerText();
};
const png = (size) => Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(size - 8, 3)]);
async function question(page, text) {
  await field(page, "email").fill("contact@bsa-company.com");
  await field(page, "message").fill(text);
  await submit(page);
}

/* ---------- F4 phase 2 : la demande arrive dans la plateforme, avec la page, l'arrivée, les utm et le logo ---------- */
{
  const page = await open("/entreprises?utm_source=test&utm_campaign=recette#devis");
  await field(page, "name").fill("Essai Recette");
  await field(page, "company").fill("BSA Essai");
  await field(page, "email").fill("contact@bsa-company.com");
  await field(page, "headcount").selectOption("1000-5000");
  await form(page).locator('input[name="poles"][value="logo"]').check({ force: true });
  await field(page, "products").fill("300 kits d'accueil");
  await form(page).locator('input[type="file"]').setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: png(200 * 1024) });
  await submit(page);
  check((await confirmation(page)).includes("Demande reçue."), "plateforme : confirmation");
  const { demandes, logos, journal } = await mockJournal();
  const demande = demandes.at(-1);
  check(demande?.type === "devis" && demande?.company?.name === "BSA Essai", "plateforme : demande reçue");
  check(demande?.origin?.landing === "/entreprises" && demande?.origin?.utm?.source === "test" && demande?.origin?.utm?.campaign === "recette", `plateforme : origine ${JSON.stringify(demande?.origin)}`);
  check(demande?.origin?.page === "/entreprises", "plateforme : page");
  check(Boolean(demande?.logoKey) && logos.some((logo) => logo.key === demande.logoKey && /png/.test(logo.type)), "plateforme : logo envoyé avant la demande");
  check(journal.filter((entry) => entry.path === "/site/v1/demandes").every((entry) => entry.signature !== false), "plateforme : signatures valides");
  check((await gasDemandes()).length === 0, "plateforme : rien vers l'e-mail de secours");
  await page.close();
}

/* ---------- 5xx une fois : nouvelle tentative avec le même identifiant, une seule demande ---------- */
{
  const before = (await mockJournal()).demandes.length;
  await force({ route: "/site/v1/demandes", status: 503, fois: 1 });
  const page = await open("/entreprises?type=question#devis");
  await question(page, "Question de recette : 5xx puis succès.");
  check((await confirmation(page)).includes("Demande reçue."), "5xx puis succès : confirmation");
  const { demandes, journal } = await mockJournal();
  check(demandes.length === before + 1, "5xx puis succès : une seule demande");
  const ids = journal.filter((entry) => entry.path === "/site/v1/demandes").slice(-2).map((entry) => entry.recu?.id);
  check(ids.length === 2 && ids[0] === ids[1], `5xx puis succès : même identifiant (${ids.join(", ")})`);
  await page.close();
}

/* ---------- 5xx trois fois : e-mail de secours ---------- */
{
  await force({ route: "/site/v1/demandes", status: 500, fois: 3 });
  const page = await open("/entreprises?type=question#devis");
  await question(page, "Question de recette : plateforme en panne.");
  check((await confirmation(page)).includes("Demande reçue."), "5xx ×3 : confirmation");
  const secours = await gasDemandes();
  check(secours.length === 1 && String((secours[0].corps ?? secours[0].body).corps).includes(`Données complètes${NB}:`), "5xx ×3 : demande complète par l'e-mail de secours");
  await page.close();
}

/* ---------- 401 : e-mail de secours ---------- */
{
  await force({ route: "/site/v1/demandes", status: 401, fois: 1 });
  const page = await open("/entreprises?type=question#devis");
  await question(page, "Question de recette : signature refusée.");
  check((await confirmation(page)).includes("Demande reçue."), "401 : confirmation");
  check((await gasDemandes()).length === 2, "401 : e-mail de secours");
  await page.close();
}

/* ---------- 409 : e-mail de secours ---------- */
{
  await force({ route: "/site/v1/demandes", status: 409, fois: 1 });
  const page = await open("/entreprises?type=question#devis");
  await question(page, "Question de recette : identifiant déjà servi.");
  check((await confirmation(page)).includes("Demande reçue."), "409 : confirmation");
  check((await gasDemandes()).length === 3, "409 : e-mail de secours");
  await page.close();
}

/* ---------- 429 : « Trop de demandes… », puis « Réessayer » → e-mail de secours ---------- */
{
  await force({ route: "/site/v1/demandes", status: 429, motif: "visiteur", fois: 2 });
  const page = await open("/entreprises?type=question#devis");
  await question(page, "Question de recette : trop de demandes.");
  await page.locator('#devis [role="alert"]').waitFor({ timeout: 30_000 });
  check((await page.locator('#devis [role="alert"]').innerText()).includes("Trop de demandes en peu de temps. Réessayez dans une minute."), "429 : message");
  await page.getByRole("button", { name: "Réessayer" }).click();
  check((await confirmation(page)).includes("Demande reçue."), "429 puis Réessayer : confirmation");
  check((await gasDemandes()).length === 4, "429 puis Réessayer : e-mail de secours");
  await page.close();
}

/* ---------- 400 de la plateforme : message sous le champ ---------- */
{
  await force({ route: "/site/v1/demandes", status: 400, fois: 1, errors: [{ field: "person.email", message: "Adresse e-mail à vérifier." }] });
  const page = await open("/entreprises?type=question#devis");
  await question(page, "Question de recette : erreur de champ.");
  await page.locator('#devis [role="alert"]').waitFor({ timeout: 30_000 });
  check((await form(page).innerText()).includes(`Saisissez une adresse e-mail valide (ex.${NB}: nom@entreprise.fr).`), "400 : message sous l'e-mail");
  await page.close();
}

/* ---------- Plateforme arrêtée : e-mail de secours ---------- */
{
  await post(`${MOCK}/__mock/arret`, { secondes: 20 });
  const page = await open("/entreprises?type=question#devis");
  await question(page, "Question de recette : plateforme arrêtée.");
  check((await confirmation(page)).includes("Demande reçue."), "plateforme arrêtée : confirmation");
  check((await gasDemandes()).length === 5, "plateforme arrêtée : e-mail de secours");
  await page.close();
  await new Promise((resolve) => setTimeout(resolve, 20_000));
}

/* ---------- F6 : fiche, Ma sélection (compteur, autre onglet), quantités, devis ---------- */
{
  const fiche = await open("/entreprises/catalogue/sacs-et-textile/tote-bag-ecru");
  const other = await open("/entreprises/catalogue");
  await fiche.getByRole("button", { name: "Ajouter à ma sélection" }).click();
  check((await fiche.locator("main").innerText()).includes("Ajouté à votre sélection."), "fiche : « Ajouté à votre sélection. »");
  check((await fiche.getByRole("banner").innerText()).includes("Ma sélection (1)"), "en-tête : « Ma sélection (1) »");
  await other.waitForTimeout(500);
  check((await other.getByRole("banner").innerText()).includes("Ma sélection (1)"), "autre onglet : compteur mis à jour");
  await other.close();
  // Ajouter aussi le mug
  await fiche.goto(`${BASE}/entreprises/catalogue/au-quotidien/mug-blanc`, { waitUntil: "load" });
  await fiche.waitForTimeout(800);
  await fiche.getByRole("button", { name: "Ajouter à ma sélection" }).click();
  await fiche.goto(`${BASE}/entreprises/ma-selection`, { waitUntil: "load" });
  await fiche.waitForTimeout(800);
  const qty = fiche.locator('main input[type="number"]').first();
  await qty.fill("0");
  check((await fiche.locator("main").innerText()).replace(/\u00a0/g, " ").includes("Indiquez un nombre entier entre 1 et 1 000 000."), "ma sélection : quantité 0 refusée");
  await qty.fill("200");
  await fiche.reload({ waitUntil: "load" });
  await fiche.waitForTimeout(800);
  check((await fiche.locator('main input[type="number"]').first().inputValue()) === "200", "ma sélection : quantité 200 gardée après rechargement");
  // Objet dépublié → marqué, non envoyé (revalidation signée par la plateforme)
  const changed = await post(`${MOCK}/__mock/catalogue`, { retirer: "BSA-G-001" });
  check(JSON.stringify(changed).includes("200") || JSON.stringify(changed).includes('"ok":true'), `revalidation signée : ${JSON.stringify(changed).slice(0, 160)}`);
  await fiche.waitForTimeout(1500);
  await fiche.reload({ waitUntil: "load" });
  await fiche.waitForTimeout(1200);
  await fiche.reload({ waitUntil: "load" });
  await fiche.waitForTimeout(1200);
  check((await fiche.locator("main").innerText()).includes("Cet objet n'est plus au catalogue."), "objet dépublié : marqué");
  // La revalidation sert une fois l'ancienne version (stale-while-revalidate, « max ») : /entreprises est régénérée.
  await fetch(`${BASE}/entreprises`);
  await new Promise((resolve) => setTimeout(resolve, 1500));
  await fiche.getByRole("link", { name: "Demander un devis pour ma sélection" }).click();
  await fiche.waitForURL(/from=selection/);
  await fiche.waitForTimeout(1200);
  check((await fiche.locator("#devis").innerText()).includes("Votre sélection"), "devis depuis la sélection : résumé");
  await field(fiche, "name").fill("Essai Recette");
  await field(fiche, "company").fill("BSA Essai");
  await field(fiche, "email").fill("contact@bsa-company.com");
  await field(fiche, "headcount").selectOption("lt50");
  await submit(fiche);
  const text = await confirmation(fiche);
  check(text.includes("Votre sélection reste enregistrée dans ce navigateur."), "devis depuis la sélection : ligne sélection");
  const demande = (await mockJournal()).demandes.at(-1);
  check(JSON.stringify(demande?.need?.items) === JSON.stringify([{ ref: "BSA-G-007", qty: 200 }]), `devis depuis la sélection : need.items ${JSON.stringify(demande?.need?.items)}`);
  await post(`${MOCK}/__mock/catalogue`, { remettre: true });
  await fiche.close();
}

/* ---------- F5 : formulaire après le configurateur (pack de 3 objets + logo) ---------- */
{
  const page = await open("/entreprises/votre-logo");
  await page.evaluate(async () => {
    sessionStorage.setItem(
      "bsa:pack:v1",
      JSON.stringify({
        objects: [
          { key: "BSA-G-001", name: "Mug blanc", nameEn: "White mug", photo160: null, qty: 100, placementLabel: "Face", placement: "face" },
          { key: "BSA-G-005", name: "T-shirt blanc", nameEn: null, photo160: null, qty: 50, placementLabel: "Face", placement: "face" },
          { key: "BSA-G-007", name: "Tote bag écru", nameEn: null, photo160: null, qty: 20, placementLabel: "Face", placement: "face" },
        ],
        logoColor: "original",
        sizePct: 90,
        sliderPct: 100,
        placement: "face",
        hasLogo: true,
        current: "BSA-G-001",
      }),
    );
    const canvas = document.createElement("canvas");
    canvas.width = 40;
    canvas.height = 20;
    canvas.getContext("2d").fillRect(0, 0, 40, 20);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
    await new Promise((resolve, reject) => {
      const request = indexedDB.open("bsa-site", 2);
      request.onupgradeneeded = () => request.result.objectStoreNames.contains("logo") || request.result.createObjectStore("logo");
      request.onsuccess = () => {
        const tx = request.result.transaction("logo", "readwrite");
        tx.objectStore("logo").put({ blob, name: "logo-test.png", type: "image/png", savedAt: Date.now() }, "courant");
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      };
    });
  });
  await page.goto(`${BASE}/entreprises?from=configurateur&pole=logo#devis`, { waitUntil: "load" });
  await page.waitForTimeout(1500);
  const text = await page.locator("#devis").innerText();
  check(text.includes("Votre pack du configurateur") && (text.match(/Emplacement/g) ?? []).length === 3, "pack : résumé des 3 objets");
  check(text.includes(`Couleur du logo${NB}: Couleurs d'origine · Taille${NB}: 100${NB}%`), "pack : ligne de réglages");
  check(text.includes("Votre logo sera joint à la demande."), "pack : logo joint");
  await page.locator("#devis").getByRole("button", { name: "Retirer" }).click();
  check((await page.locator('#devis input[type="file"]').count()) === 1, "pack : « Retirer » → champ fichier");
  await page.close();
}

/* ---------- /api/revalidate : non signée → 401 ---------- */
{
  const response = await fetch(`${BASE}/api/revalidate`, { method: "POST", body: JSON.stringify({ refs: [], families: [] }) });
  check(response.status === 401, `/api/revalidate non signée : ${response.status}`);
}

/* ---------- Plateforme coupée après un premier affichage : le catalogue reste affiché ---------- */
{
  await post(`${MOCK}/__mock/arret`, { secondes: 15 });
  const page = await open("/entreprises/catalogue");
  const text = await page.locator("main").innerText();
  check(!text.includes("Objets à essayer avec votre logo") && (await page.locator("main section[aria-labelledby^='famille-']").count()) === 2, "plateforme coupée : catalogue toujours affiché");
  await page.close();
}

await browser.close();
check(consoleErrors.length === 0, `console :\n    ${consoleErrors.join("\n    ")}`);
console.log(`${checks} contrôles, ${failures.length} échec(s)`);
for (const failure of failures) console.log(`  ✗ ${failure}`);
process.exit(failures.length ? 1 : 0);
