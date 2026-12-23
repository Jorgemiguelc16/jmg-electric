/* TODAS LAS PRUEBAS («npm run verificar»), antes de cada publicación.
   1) Las revisiones rápidas, en fila (si una falla, se para ahí): ESLint con el orden de carga, el formato, los tipos
      del motor y el cálculo (34 casos y el cálculo desde el plano).
   2) Las largas, a la vez en cinco filas (la máquina tiene varios núcleos y así se espera menos):
      · la interfaz en Chrome (herramientas/pruebas-ui.mjs) en tres grupos de archivos, cada uno en su Chrome (cada
        archivo de pruebas empieza con su propio proyecto: se comprobó que cada uno pasa solo). Por el nombre: 01 y
        07 en adelante; 02 a 04b2; y el resto (un archivo nuevo cae solo en alguno);
      · planos, DXF y PDF, uno tras otro; y en otra fila, el Excel y las reglas de la nube.
   La salida de cada prueba se muestra entera cuando termina (sin mezclarse con la otra fila) y al final, un cuadro con
   el resultado y el tiempo de cada una. Sale con error si alguna falló.
   «npm run verificar -- --en-fila»: todo una tras otra, como antes (para buscar un problema sin la otra fila). */
import { spawn } from "node:child_process";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { raiz } from "./chrome.mjs";

const enFila = process.argv.includes("--en-fila");
const PASOS_RAPIDOS = [
    ["Revisión (ESLint y orden)", "revisar"],
    ["Formato (Prettier)", "revisar-formato"],
    ["Tipos del motor", "tipos"],
    ["Cálculo", "test"]
  ],
  // Grupos de la interfaz, por el nombre del archivo (de unos 100 s cada uno)
  archivosUI = readdirSync(join(raiz, "herramientas", "pruebas-ui"))
    .filter(f => f.endsWith(".mjs"))
    .map(f => f.replace(/\.mjs$/, ""))
    .sort(),
  grupo = f => (f < "02" || f >= "07" ? 0 : f < "04b3" ? 1 : 2),
  GRUPOS_UI = [0, 1, 2].map(g => archivosUI.filter(f => grupo(f) === g)),
  FILAS_INTERFAZ = GRUPOS_UI.map((fs, g) => [
    [`Interfaz ${g + 1} (${fs.length} archivos)`, "pruebas-ui", `--archivos=${fs.join(",")}`]
  ]),
  FILA_INTERFAZ = [["Interfaz (Chrome)", "pruebas-ui"]],
  FILA_PLANOS = [
    ["Planos", "pruebas-planos"],
    ["DXF", "pruebas-dxf"],
    ["PDF", "pruebas-pdf"],
    ["Vista 3D (huella)", "huella-3d"]
  ],
  FILA_EXCEL = [
    ["Excel", "pruebas-excel"],
    ["Reglas de la nube", "pruebas-reglas"]
  ],
  FILA_ARCHIVOS = [...FILA_PLANOS, ...FILA_EXCEL];
const hechos = [];

// Corre «npm run <guion>» guardando su salida; la muestra entera al terminar
function correr([nombre, guion, ...args]) {
  return new Promise(ok => {
    const t0 = Date.now(),
      p = spawn("npm", ["run", "--silent", guion, ...(args.length ? ["--", ...args] : [])], { cwd: raiz, shell: true }),
      salida = [];
    p.stdout.on("data", d => salida.push(d));
    p.stderr.on("data", d => salida.push(d));
    p.on("close", codigo => {
      const s = ((Date.now() - t0) / 1000).toFixed(0);
      process.stdout.write(`\n── ${nombre} (${s} s) ${codigo === 0 ? "✔" : "✘"}\n${Buffer.concat(salida).toString()}`);
      hechos.push({ nombre, bien: codigo === 0, s: +s });
      ok(codigo === 0);
    });
  });
}
// Una fila: una prueba tras otra; sigue aunque una falle (para ver todo lo que falla), salvo pararAlFallar
async function fila(pasos, pararAlFallar = false) {
  let bien = true;
  for (const p of pasos) {
    const b = await correr(p);
    bien = bien && b;
    if (!b && pararAlFallar) break;
  }
  return bien;
}

const t0 = Date.now();
let bien = await fila(PASOS_RAPIDOS, true);
if (bien) {
  const r = enFila
    ? [await fila([...FILA_ARCHIVOS, ...FILA_INTERFAZ])]
    : await Promise.all([...FILAS_INTERFAZ.map(f => fila(f)), fila(FILA_PLANOS), fila(FILA_EXCEL)]);
  bien = r.every(Boolean);
}
const total = ((Date.now() - t0) / 1000).toFixed(0);
console.log(`\n${"═".repeat(46)}`);
hechos.forEach(h => console.log(`${h.bien ? "✔" : "✘"} ${h.nombre.padEnd(30)} ${String(h.s).padStart(5)} s`));
console.log(
  bien
    ? `✔ Todo bien en ${total} s${enFila ? " (en fila)" : ""}`
    : `✘ Algo falló (${hechos.filter(h => !h.bien).length}) en ${total} s: vea arriba su salida`
);
process.exit(bien ? 0 : 1);
