/* PREPARAR EL SITIO PARA PUBLICAR (Firebase Hosting)
   Arma la carpeta sitio/ (no se sube al repositorio) solo con lo que la plataforma necesita en el navegador, tomado de
   lo guardado en git (una rama o commit; por defecto, el commit actual): index.html, js/, css/, img/, externos/, las
   imágenes de la portada y del creador y, del manual, el PDF y el plano de ejemplo. Nunca van las herramientas, las
   pruebas, el texto del manual, las guías ni las notas. Cada archivo .js y .css lleva arriba el aviso de derechos de
   autor. Al final comprueba que esté en la carpeta todo lo que piden index.html, el código y los estilos.
   Uso: npm run preparar-sitio -- [rama] [--probar]   (diseno: sitio de pruebas; main: oficial; «.»: los archivos
   como están ahora en esta carpeta, aún sin commit, solo para probar)
   --probar: sirve la carpeta en esta computadora y la abre en Chrome: ningún archivo pedido falta (ni el lector de
   PDF), ningún error en la página, la dirección del sitio de pruebas se reconoce y el aviso de mudanza sale solo en
   la dirección vieja.
   Publicar, con la sesión de Firebase iniciada (npx firebase login):
     npx firebase deploy --only hosting:beta      → https://jmg-electric-beta.web.app
     npx firebase deploy --only hosting:oficial   → https://jmg-electric.web.app */
import { spawnSync } from "node:child_process";
import { createServer } from "node:http";
import { mkdirSync, rmSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = join(dirname(fileURLToPath(import.meta.url)), ".."),
  args = process.argv.slice(2),
  ref = args.find(a => !a.startsWith("--")) || "HEAD",
  PROBAR = args.includes("--probar"),
  dest = join(raiz, "sitio"),
  AVISO =
    "/* JMG - ELECTRIC · © 2026 Jorge Miguel Condori Huayllani (JMG Projects & Energy). Todos los derechos reservados: " +
    "se prohíbe copiar, distribuir o modificar este código sin autorización escrita del autor. */\n";
const git = (args, buffer) => {
  const r = spawnSync("git", args, { cwd: raiz, encoding: buffer ? "buffer" : "utf8", maxBuffer: 1 << 28 });
  if (r.status !== 0) {
    console.error(`✘ git ${args.join(" ")}: ${String(r.stderr).trim()}`);
    process.exit(1);
  }
  return r.stdout;
};
// Lo que va: solo lo que usa la plataforma en el navegador
const va = f =>
  f === "index.html" ||
  /^(js|css|img|externos)\//.test(f) ||
  ["foto.png", "logo.png", "og.png"].includes(f) ||
  /^manual\/[^/]+\.(pdf|dxf)$/.test(f);
const aqui = ref === ".",
  commit = aqui ? "sin commit" : git(["rev-parse", "--short", ref]).trim(),
  archivos = (
    aqui ? git(["ls-files", "--cached", "--others", "--exclude-standard"]) : git(["ls-tree", "-r", "--name-only", ref])
  )
    .split("\n")
    .filter(Boolean)
    .filter(va)
    .filter(f => !aqui || existsSync(join(raiz, f)));
rmSync(dest, { recursive: true, force: true });
let bytes = 0;
for (const f of archivos) {
  let b = aqui ? readFileSync(join(raiz, f)) : git(["cat-file", "blob", `${ref}:${f}`], true);
  if (/\.(js|css)$/.test(f) && !f.startsWith("externos/")) b = Buffer.concat([Buffer.from(AVISO, "utf8"), b]);
  mkdirSync(dirname(join(dest, f)), { recursive: true });
  writeFileSync(join(dest, f), b);
  bytes += b.length;
}
// Comprobación: lo que piden index.html (src, href), el código y los estilos está en la carpeta
const falta = new Set(),
  pedir = r => {
    const f = r.split(/[?#]/)[0];
    if (!f || /^(https?:|data:|mailto:|blob:|#)/.test(r) || f.endsWith("/")) return;
    if (!existsSync(join(dest, f))) falta.add(f);
  };
const html = readFileSync(join(dest, "index.html"), "utf8");
for (const m of html.matchAll(/\b(?:src|href)="([^"]+)"/g)) pedir(m[1]);
for (const f of archivos.filter(x => /^(js|css)\/.*\.(js|css)$/.test(x))) {
  const t = readFileSync(join(dest, f), "utf8");
  for (const m of t.matchAll(/["'(]((?:img|externos|manual)\/[A-Za-z0-9_.\/-]+\.[a-z0-9]+)/g)) pedir(m[1]);
}
const prohibido = [
  "herramientas",
  "pruebas",
  "node_modules",
  "CLAUDE.md",
  "GUIA-DEL-CODIGO.md",
  "CODIGOS APLICADOS"
].filter(x => existsSync(join(dest, x)));
console.log(`Sitio de ${ref} (${commit}): ${archivos.length} archivos, ${(bytes / 1048576).toFixed(1)} MB en sitio/`);
if (falta.size) console.log("✘ Faltan: " + [...falta].join(", "));
if (prohibido.length) console.log("✘ No debería ir: " + prohibido.join(", "));
if (falta.size || prohibido.length) process.exit(1);
console.log("✔ Todo lo que pide la página está; nada de desarrollo.");
if (!PROBAR) process.exit(0);

/* ---------- Prueba del sitio armado, servido como en internet (desde la raíz) ---------- */
const { abrirApp, esperar } = await import("./chrome.mjs");
const TIPO = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".pdf": "application/pdf",
  ".dxf": "application/dxf",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".map": "application/json"
};
const srv = createServer((q, r) => {
  const u = decodeURIComponent(q.url.split("?")[0]),
    f = join(dest, u === "/" ? "index.html" : u);
  if (!f.startsWith(dest) || !existsSync(f)) {
    r.writeHead(404);
    return r.end();
  }
  r.writeHead(200, { "Content-Type": TIPO[(f.match(/\.[a-z0-9]+$/) || [""])[0]] || "application/octet-stream" });
  r.end(readFileSync(f));
});
await new Promise(ok => srv.listen(0, "127.0.0.1", ok));
const base = `http://127.0.0.1:${srv.address().port}/`,
  malos = [],
  errores = [];
const { ev, cerrar } = await abrirApp({
  url: base,
  antes: cdp => Promise.all([cdp("Network.enable"), cdp("Runtime.enable")]),
  alEvento: d => {
    const p = d.params || {};
    if (d.method === "Network.responseReceived" && p.response.status >= 400 && p.response.url.startsWith(base))
      malos.push(`${p.response.status} ${p.response.url.slice(base.length)}`);
    if (d.method === "Runtime.exceptionThrown")
      errores.push(p.exceptionDetails.exception?.description || p.exceptionDetails.text);
    if (d.method === "Runtime.consoleAPICalled" && p.type === "error")
      errores.push(p.args.map(a => a.value ?? a.description ?? "").join(" "));
  }
});
await esperar(1500);
const r = JSON.parse(
  await ev(`(async () => {
  // El lector de PDF (se carga al abrir un PDF)
  let pdf = false;
  try { pdf = !!(await import("./externos/pdfjs/pdf.min.mjs")); } catch (e) { pdf = String(e); }
  const beta = [sitioBeta("/", "jmg-electric-beta.web.app"), sitioBeta("/", "jmg-electric.web.app"), sitioBeta("/jmg-electric-beta/", "jorgemiguelc16.github.io"), sitioBeta("/jmg-electric/", "jorgemiguelc16.github.io")];
  mudAviso("jmg-electric.web.app");
  const otra = !!document.querySelector(".mudanza");
  mudAviso("jorgemiguelc16.github.io");
  const m = document.querySelector(".mudanza"), vieja = !!m && m.textContent.includes("jmg-electric.web.app") && !!m.querySelector('[data-mud="resp"]');
  if (m) m.remove();
  return JSON.stringify({ pdf, beta, otra, vieja, BETA, aviso: document.body.textContent.replace(/\\s+/g, " ").includes("Todos los derechos reservados") });
})()`)
);
cerrar();
srv.close();
const pdfOk = r.pdf === true,
  betaOk = JSON.stringify(r.beta) === "[true,false,true,false]" && r.BETA === false,
  mudOk = !r.otra && r.vieja;
const linea = (ok, t) => console.log(`${ok ? "✔" : "✘"} ${t}`);
linea(
  !malos.length,
  malos.length ? "Archivos que no se encontraron: " + malos.join(", ") : "Ningún archivo pedido falta"
);
linea(!errores.length, errores.length ? "Errores en la página: " + errores.join(" | ") : "Ningún error en la página");
linea(pdfOk, "El lector de PDF carga" + (pdfOk ? "" : ": " + r.pdf));
linea(betaOk, "Sitio de pruebas reconocido por su dirección " + JSON.stringify(r.beta));
linea(mudOk, "Aviso de mudanza solo en la dirección vieja");
linea(r.aviso, "Aviso de derechos de autor en la página");
process.exit(malos.length || errores.length || !pdfOk || !betaOk || !mudOk || !r.aviso ? 1 : 0);
