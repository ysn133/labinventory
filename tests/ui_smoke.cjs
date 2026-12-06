const assert = require("node:assert/strict");
const { spawnSync, execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { setTimeout: sleep } = require("node:timers/promises");
const { JSDOM } = require("jsdom");

const temporary = fs.mkdtempSync(path.join(os.tmpdir(), "labinventory-ui-"));
const database = path.join(temporary, "inventory.sqlite3");
const archive = path.resolve("labinventory.zip");
let release;

function extractRelease(name) {
  release = path.join(temporary, name);
  execFileSync("unzip", ["-q", archive, "-d", release], { stdio: "inherit" });
}

function request(url, options = {}) {
  const bridge = `
import json, sys
from app import app
url, method, data = json.load(sys.stdin)
with app.test_client() as client:
    response = client.open(url, method=method, data=data, content_type="application/json")
    print(json.dumps([response.status_code, response.get_data(as_text=True)]))
`;
  const input = path.join(temporary, "request.json");
  const output = path.join(temporary, "response.json");
  fs.writeFileSync(input, JSON.stringify([url, options.method || "GET", options.body || null]));
  const inputFd = fs.openSync(input, "r");
  const outputFd = fs.openSync(output, "w");
  try {
    const result = spawnSync(process.env.PYTHON || "python3", ["-c", bridge], {
      cwd: release,
      env: { ...process.env, LABINVENTORY_SQL_CONNECTION_STRING: "", LABINVENTORY_SQLITE_PATH: database, PYTHONDONTWRITEBYTECODE: "1" },
      stdio: [inputFd, outputFd, "inherit"],
    });
    assert.equal(result.status, 0, result.error?.message);
  } finally {
    fs.closeSync(inputFd);
    fs.closeSync(outputFd);
  }
  return JSON.parse(fs.readFileSync(output, "utf8"));
}

function mount() {
  const [status, html] = request("/");
  assert.equal(request("/images/spectrophotometre.png", { method: "HEAD" })[0], 200);
  assert.equal(status, 200);
  const dom = new JSDOM(html, { url: "http://labinventory.test", runScripts: "outside-only", pretendToBeVisual: true });
  const { window } = dom;
  const scripts = [...window.document.querySelectorAll('script[type="module"][src]')];
  assert.ok(scripts.length);
  window.scrollTo = () => {};
  window.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  window.HTMLElement.prototype.getBoundingClientRect = () => ({ width: 600, height: 220, top: 0, left: 0, bottom: 220, right: 600 });
  window.fetch = async (url, options) => {
    const [code, body] = request(url, options);
    return new Response(code === 204 ? null : body, { status: code, headers: { "Content-Type": "application/json" } });
  };
  for (const script of scripts) {
    window.eval(fs.readFileSync(path.join(release, "frontend/dist", script.getAttribute("src")), "utf8"));
  }
  return dom;
}

async function until(condition, description) {
  for (let attempt = 0; attempt < 100; attempt++) {
    const result = condition();
    if (result) return result;
    await sleep(25);
  }
  throw new Error(`Timed out: ${description}`);
}

async function exercise() {
  extractRelease("first");
  let dom = mount();
  try {
    const document = () => dom.window.document;
    const find = (selector) => document().querySelector(selector);
    const element = (selector) => until(() => find(selector), selector);
    const text = (value) => until(() => document().body.textContent.includes(value), value);
    const gone = (selector) => until(() => !find(selector), `removed ${selector}`);
    const button = (label) => until(() => Array.from(document().querySelectorAll("button")).find(
      (item) => item.getAttribute("aria-label") === label || item.textContent.trim() === label
    ), label);
    const click = async (label) => (await button(label)).click();
    const field = async (selector, value) => {
      const item = await element(selector);
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(item), "value").set.call(item, value);
      item.dispatchEvent(new dom.window.Event(item.tagName === "SELECT" ? "change" : "input", { bubbles: true }));
    };
    const form = (name, value) => field(`[role="dialog"] [name="${name}"]`, value);

    await text("Bonjour, Amélie");
    await click("Notifications");
    await text("Rappels de maintenance");
    await click("Voir la maintenance");
    await text("Planifier une opération");
    await click("Catégories");
    await click("Nouvelle catégorie");
    await form("name", "Microscopie");
    await form("description", "Catégorie vérifiée");
    await click("Enregistrer");
    await text("Une catégorie porte déjà ce nom.");
    assert.equal(find('[role="dialog"] [name="name"]').value, "Microscopie");
    await click("Fermer le message");
    await form("name", "Optique UI");
    await form("description", "Catégorie vérifiée");
    await click("Enregistrer");
    await gone('[role="dialog"]');
    await text("Optique UI");

    await click("Équipements");
    await click("Page suivante");
    await text("2 / 2");
    await click("Page précédente");
    await click("Ajouter un équipement");
    await form("name", "Analyseur UI");
    await form("category", "Optique UI");
    await form("location", "Salle de démonstration");
    await form("acquisitionDate", "2025-08-16");
    await form("description", "Équipement de vérification");
    await click("Ajouter au parc");
    await gone('[role="dialog"]');
    await text("Analyseur UI");
    await field('select[aria-label="Modifier l’état de Analyseur UI"]', "En maintenance");
    await until(() => find('select[aria-label="Modifier l’état de Analyseur UI"]')?.value === "En maintenance"
      && !find('select[aria-label="Modifier l’état de Analyseur UI"]')?.disabled, "equipment status saved");
    await field('input[placeholder="Rechercher par nom, ID ou localisation..."]', "Analyseur UI");
    await text("1 équipement");
    await click("Vue en grille");
    await click("Actions pour Analyseur UI");
    await click("Voir Analyseur UI");
    await text("Équipement de vérification");
    await text("Statut mis à jour");

    await click("Maintenance");
    await click("Planifier une opération");
    const item = JSON.parse(request("/api/workspace")[1]).equipment.find((entry) => entry.name === "Analyseur UI");
    await form("equipmentId", item.id);
    await form("type", "Contrôle UI");
    await form("technician", "Camille");
    await form("scheduledDate", "2026-12-12");
    await form("description", "Vérifier l’optique");
    await click("Enregistrer l’opération");
    await gone('[role="dialog"]');
    await text("Contrôle UI");
    const operation = JSON.parse(request("/api/workspace")[1]).maintenance[0];
    await field(`select[aria-label="Modifier l’état de l’opération ${operation.id}"]`, "Terminée");
    await gone(`select[aria-label="Modifier l’état de l’opération ${operation.id}"]`);
    await click("Terminées");
    await text("Contrôle UI");

    await click("Historique");
    await text("Statut de maintenance mis à jour");
    await field('input[placeholder="Rechercher une activité..."]', "Analyseur UI");
    await text("Statut de maintenance mis à jour");
    await until(() => !document().body.textContent.includes("Maintenance démarrée"), "history search filters results");
    await click("Paramètres du laboratoire");
    await field('input[name="manager"]', "Camille Verdier");
    await click("Affichage compact");
    await click("Alertes de maintenance");
    await field('select[name="dateFormat"]', "iso");
    await click("Enregistrer les paramètres");
    await text("Paramètres enregistrés");
    await gone('button[aria-label="Notifications"]');

    dom.window.close();
    extractRelease("second");
    dom = mount();
    await text("Bonjour, Camille");
    await gone('button[aria-label="Notifications"]');
    await click("Équipements");
    await text("2025-08-16");
    assert.equal(find('[data-compact]')?.getAttribute("data-compact"), "false");
    assert.equal(find('select[aria-label="Modifier l’état de Analyseur UI"]').value, "En maintenance");
    const data = JSON.parse(request("/api/workspace")[1]);
    assert.equal(data.equipment.find((entry) => entry.id === item.id).name, item.name);
    assert.equal(data.maintenance.find((entry) => entry.id === operation.id).status, "Terminée");
    await click("Supprimer Analyseur UI");
    await click("Confirmer la suppression");
    await gone('select[aria-label="Modifier l’état de Analyseur UI"]');
    assert.ok(JSON.parse(request("/api/workspace")[1]).maintenance.find((entry) => entry.id === operation.id));
    console.log("UI workflows and persistence across two extracted releases passed.");
  } finally {
    dom.window.close();
  }
}

exercise().catch((error) => {
  console.error(error);
  process.exitCode = 1;
}).finally(() => fs.rmSync(temporary, { recursive: true, force: true }));
