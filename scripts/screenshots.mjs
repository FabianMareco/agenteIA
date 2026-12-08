/*
 * Capturas de la demo pública para el caso de estudio (no necesita login).
 * Uso: con la app corriendo (npm run dev), en otra terminal:
 *   npx playwright install chromium   (solo la primera vez)
 *   node scripts/screenshots.mjs http://localhost:3000
 * Las imágenes quedan en docs/capturas/.
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";

const base = process.argv[2] ?? "http://localhost:3000";
const out = "docs/capturas";
mkdirSync(out, { recursive: true });

const shots = [
  ["01-demo-inicio", "/demo"],
  ["02-contenido", "/demo/demo-estudio?seccion=contenido"],
  ["03-contactos", "/demo/demo-estudio?seccion=contactos"],
  ["04-propuesta", "/demo/demo-estudio?seccion=propuestas"],
  ["05-proyectos", "/demo/demo-estetica?seccion=proyectos"],
  ["06-chat", "/chat/demo-estetica"],
];

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
for (const [name, path] of shots) {
  await page.goto(base + path, { waitUntil: "networkidle" });
  await page.screenshot({ path: `${out}/${name}.png`, fullPage: true });
  console.log(`${out}/${name}.png`);
}
await browser.close();
