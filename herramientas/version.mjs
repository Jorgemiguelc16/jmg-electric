/* NÚMERO DE VERSIÓN («npm run version -- 3.5.0-b7»), solo para preparar una publicación: cambia los archivos, no hace
   commit ni publica nada (eso sigue siendo con la aprobación de Jorge, ver CLAUDE.md).
   · Versión del sitio de pruebas (3.5.0-b7): la versión de caché ?v= de todos los archivos en index.html, para que los
     navegadores no usen una copia vieja.
   · Versión oficial (3.6.0): además, package.json, package-lock.json y VERSION en js/base/tablas-cne.js (la que
     queda en los proyectos guardados); y recuerda lo que va a mano: NOVEDADES (js/base/textos.js), el manual y su PDF.
   Sin número, dice la versión actual. */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { raiz } from "./chrome.mjs";

const nueva = process.argv[2],
  leer = f => readFileSync(join(raiz, f), "utf8"),
  html = leer("index.html"),
  actuales = [...new Set([...html.matchAll(/\?v=([^"]+)"/g)].map(m => m[1]))],
  pkg = JSON.parse(leer("package.json"));
if (!nueva) {
  console.log(`Versión de caché en index.html: ${actuales.join(", ")} · package.json: ${pkg.version}`);
  console.log("Uso: npm run version -- 3.5.0-b7 (sitio de pruebas) o npm run version -- 3.6.0 (oficial)");
  process.exit(0);
}
if (!/^\d+\.\d+\.\d+(-b\d+)?$/.test(nueva)) {
  console.log(`«${nueva}» no es una versión: use 3.6.0 (oficial) o 3.6.0-b1 (sitio de pruebas)`);
  process.exit(1);
}
if (actuales.length > 1) console.log(`⚠ index.html tenía varias versiones de caché: ${actuales.join(", ")}`);
// Cambia el texto y comprueba cuántas veces: si no encuentra lo que espera, no escribe nada
const cambios = [];
function cambiar(f, re, por, esperadas) {
  const t = leer(f),
    // Contadas con la marca g (sin ella, match da la coincidencia y sus grupos)
    n = (t.match(new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g")) || []).length;
  if (esperadas !== undefined && n !== esperadas) {
    console.log(`✘ ${f}: se esperaban ${esperadas} apariciones y hay ${n}; no se cambió nada`);
    process.exit(1);
  }
  cambios.push([f, t.replace(re, por), n]);
}
cambiar("index.html", /\?v=[^"]+"/g, `?v=${nueva}"`);
const oficial = !nueva.includes("-b");
if (oficial) {
  // La del paquete, en el primer nivel (dos espacios): no las de otras claves
  cambiar("package.json", /^( {2}"version": ")[^"]+(")/m, `$1${nueva}$2`, 1);
  // package-lock.json: la versión del paquete y la de su entrada "" (las de las dependencias no se tocan)
  const tl = leer("package-lock.json"),
    lock = JSON.parse(tl);
  lock.version = nueva;
  if (lock.packages && lock.packages[""]) lock.packages[""].version = nueva;
  // Con el mismo fin de línea que tenía (CRLF en Windows)
  const nl = tl.includes("\r\n") ? "\r\n" : "\n";
  cambios.push(["package-lock.json", (JSON.stringify(lock, null, 2) + "\n").replace(/\n/g, nl), 2]);
  cambiar("js/base/tablas-cne.js", /(VERSION = ")v[^"]+(")/, `$1v${nueva}$2`, 1);
}
for (const [f, t] of cambios) writeFileSync(join(raiz, f), t);
cambios.forEach(([f, , n]) => console.log(`✔ ${f}: ${n} cambio${n === 1 ? "" : "s"} → ${nueva}`));
if (oficial)
  console.log(
    "A mano, antes de publicar la oficial: NOVEDADES (js/base/textos.js), el manual (manual/), npm run manual-pdf y las ayudas de cada criterio nuevo."
  );
console.log("Luego: npm run verificar, commit y publicar solo con la aprobación de Jorge.");
