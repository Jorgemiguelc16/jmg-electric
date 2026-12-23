/* EDIFICIO DE PRUEBA: CUÁNTO AGUANTA LA PLATAFORMA (solo para desarrollo)
   Arma un multifamiliar como lo haría un usuario y mide cada paso. El plano sale del de ejemplo del manual
   (manual/plano-ejemplo.dxf, una vivienda de 12 × 9 m) repetido como departamentos: D por piso (en filas de dos) y
   P pisos, cada piso con su marco de planta. Luego: ambientes detectados, un tablero por departamento y el diseño
   automático completo (luminarias, tomacorrientes, interruptores, circuitos y tuberías) en todas las plantas. Con
   el diseño hecho mide lo que el usuario siente: un cambio, deshacer, dibujar, mover el cursor, la revisión, el
   cálculo, la vista 3D y el guardado, y el tamaño del proyecto y de la memoria.
   Uso: npm run edificio -- [pisos] [departamentos por piso] [--json archivo]   (por defecto 7 pisos y 4 por piso)
   Los tiempos dependen de la computadora: sirven para comparar antes y después de un cambio en la misma máquina.
   --huella-3d: en vez de medir, saca la huella de la escena 3D (el modelo y todos sus vértices, en cuatro modos:
   normal, Rayos X, paredes en línea y todo el edificio) y la compara con la guardada en pruebas/huella-3d.json; con
   --guardar, la guarda. El edificio sale igual cada vez (los ids son números seguidos): sirve para comprobar que un
   cambio del código de la vista 3D no cambia lo que se ve. «npm run huella-3d» (3 pisos y 2 departamentos). La huella
   se saca pieza por pieza (T3.sinMoldes) y además se comprueba que los moldes de las piezas iguales y sus copias caen
   sobre esas piezas (herramientas/moldes-3d.mjs). */
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { abrirApp, esperar, raiz } from "./chrome.mjs";
import { COMPARAR_MOLDES } from "./moldes-3d.mjs";

const args = process.argv.slice(2),
  iJ = args.indexOf("--json"),
  salidaJson = iJ >= 0 ? args[iJ + 1] : null,
  nums = args.filter((a, i) => /^\d+$/.test(a) && (iJ < 0 || i !== iJ + 1)).map(Number),
  PISOS = nums[0] || 7,
  DEPS = nums[1] || 4,
  HUELLA_3D = args.includes("--huella-3d"),
  GUARDAR = args.includes("--guardar");

/* ---------- El plano: el de ejemplo repetido (DXF R12, en metros) ---------- */
// Cada departamento ocupa 15 × 12 m (la vivienda y sus cotas); los pisos van uno al lado del otro, a 40 m
const DX = 15,
  DY = 12,
  FILAS = Math.ceil(DEPS / 2),
  PASO_PISO = 2 * DX + 10;
const origenDep = (p, d) => [p * PASO_PISO + (d % 2) * DX, Math.floor(d / 2) * DY];
function planoEdificio() {
  const lin = readFileSync(join(raiz, "manual", "plano-ejemplo.dxf"), "latin1").split(/\r?\n/),
    par = [];
  for (let i = 0; i + 1 < lin.length; i += 2) par.push([lin[i].trim(), lin[i + 1]]);
  const ini = par.findIndex((p, i) => p[0] === "2" && p[1].trim() === "ENTITIES" && par[i - 1][1].trim() === "SECTION"),
    fin = par.findIndex((p, i) => i > ini && p[0] === "0" && p[1].trim() === "ENDSEC"),
    ent = par.slice(ini + 1, fin),
    // Coordenadas: x en 10/11, y en 20/21 (con sus cuatro decimales)
    mover = (dx, dy) =>
      ent.map(([c, v]) =>
        c === "10" || c === "11"
          ? [c, (+v + dx).toFixed(4)]
          : c === "20" || c === "21"
            ? [c, (+v + dy).toFixed(4)]
            : [c, v]
      );
  const copias = [];
  for (let p = 0; p < PISOS; p++) for (let d = 0; d < DEPS; d++) copias.push(...mover(...origenDep(p, d)));
  const todo = [...par.slice(0, ini + 1), ...copias, ...par.slice(fin)];
  const dir = mkdtempSync(join(tmpdir(), "jmg-edificio-")),
    f = join(dir, `edificio-${PISOS}p-${DEPS}d.dxf`);
  writeFileSync(f, todo.map(([c, v]) => `${c.padStart(3)}\n${v}`).join("\n") + "\n", "latin1");
  return { f, kb: Math.round(readFileSync(f).length / 1024) };
}

/* ---------- La aplicación ---------- */
const R = { pisos: PISOS, deps: DEPS, pasos: {}, medidas: {}, tam: {} };
const plano = planoEdificio();
R.tam.dxfKB = plano.kb;
const { cdp, ev, cerrar } = await abrirApp();
await cdp("Emulation.setDeviceMetricsOverride", { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
await esperar(1000);
const J = async js => JSON.parse(await ev(`(async () => JSON.stringify(await (${js})))()`));
const reloj = async (nom, js) => {
  const r = await J(
    `(async () => { const a = performance.now(); const v = await (async () => { ${js} })(); return [performance.now() - a, v ?? null]; })()`
  );
  R.pasos[nom] = { ms: Math.round(r[0]), v: r[1] };
  console.log(`${nom.padEnd(44)} ${String(Math.round(r[0])).padStart(7)} ms${r[1] !== null ? "   " + r[1] : ""}`);
  return r[1];
};
// Memoria de JavaScript en uso, tras una limpieza (MB)
const memoria = async nom => {
  await cdp("HeapProfiler.collectGarbage").catch(() => {});
  const h = await cdp("Runtime.getHeapUsage"),
    mb = Math.round(h.result.usedSize / 1e6);
  (R.memoria ||= {})[nom] = mb;
  console.log(`${("Memoria · " + nom).padEnd(44)} ${String(mb).padStart(7)} MB`);
};
const esperarQue = async (js, max = 600) => {
  for (let i = 0; i < max && !(await J(js)); i++) await esperar(100);
};
console.log(`Edificio de prueba: ${PISOS} pisos × ${DEPS} departamentos (plano ${plano.kb} kB)\n`);
await ev(
  `(() => { document.querySelectorAll(".welcome, #acceso").forEach(x => (x.hidden = true)); document.body.classList.remove("sin-acceso", "wl-open"); cargarEjemplo("multi"); abrirWS(); edAbrir(false); return 1; })()`
);
await esperar(500);
await memoria("al empezar");

// Abrir el plano (como el usuario: el archivo en el selector)
await cdp("DOM.enable");
const doc = await cdp("DOM.getDocument", {}),
  q = await cdp("DOM.querySelector", { nodeId: doc.result.root.nodeId, selector: "#plArchivo" }),
  t0 = Date.now();
await cdp("DOM.setFileInputFiles", { nodeId: q.result.nodeId, files: [plano.f] });
await esperarQue("!!PL_MOD && $('plCarga').hidden");
R.pasos["Abrir el plano DXF"] = { ms: Date.now() - t0, v: await J("Object.keys(PL_MOD.capas).length + ' capas'") };
console.log(`${"Abrir el plano DXF".padEnd(44)} ${String(Date.now() - t0).padStart(7)} ms`);

// Marcos de las plantas y ambientes
await reloj(
  "Marcos de las plantas",
  `EPL.plantas = Array.from({ length: ${PISOS} }, (_, p) => ({ n: (p + 1) + "° piso", x0: p * ${PASO_PISO} - 1.5, y0: -1.5, x1: p * ${PASO_PISO} + ${2 * DX} - 1.5, y1: ${FILAS * DY} - 1.5 }));
   plPreparar(); edCambio(); return EPL.plantas.length + " plantas";`
);
await reloj(
  "Detectar ambientes (todas las plantas)",
  `ambAbrir(); AM_PL = -1; await ambDetectar(); ambCerrar();
   dsD().els.filter(e => e.ar).forEach(e => { if (e.ar.dep === undefined) e.ar.dep = 0; }); edCambio();
   return dsD().els.filter(e => e.ar).length + " ambientes";`
);
// Un tablero por departamento, en la sala junto al muro de la izquierda
await reloj(
  "Tableros (uno por departamento) y luminaria",
  `const o = ${JSON.stringify(Array.from({ length: PISOS * DEPS }, (_, i) => origenDep(Math.floor(i / DEPS), i % DEPS)))};
   o.forEach(([x, y], i) => dsAgregar({ t: "sim", k: "tab", x: x + 0.3, y: y + 3, r: 0, capa: "E-TABLEROS", nom: "TD-" + (i + 1), dep: 0, nc: 12 }));
   dsD().lums = [{ id: "L1", n: "Panel LED", w: 40, lm: 4000 }];
   edCambio(); return o.length + " tableros y un tipo de luminaria";`
);
// Diseño automático: cada ventana con «Todas las plantas» y su botón
for (const [nom, id, abrir] of [
  ["Colocar luminarias", "lc", "lcAbrir"],
  ["Colocar tomacorrientes", "ct", "ctAbrir"],
  ["Colocar interruptores", "it", "itAbrir"],
  ["Asignar circuitos", "ac", "acAbrir"],
  ["Trazar tuberías", "tu", "tuAbrir"]
])
  await reloj(
    nom,
    `const n0 = dsD().els.length; ${abrir}();
     if ($("${id}Dlg").hidden) return "no se abrió: " + $("toast").textContent;
     const b = document.querySelector('#${id}Dlg [data-${id}="colocar"]');
     if (b.disabled) { $("${id}Dlg").hidden = true; return "nada que colocar"; }
     b.click(); if (!$("${id}Dlg").hidden) $("${id}Dlg").hidden = true;
     return (dsD().els.length - n0) + " elementos nuevos · " + b.textContent.trim();`
  );
await ev("plAjustar(); vwFondo && vwFondo(); 1");
await memoria("con el diseño hecho");

/* ---------- Con el diseño hecho: lo que siente el usuario ---------- */
R.tam.elementos = await J("dsD().els.length");
R.tam.porTipo = await J(
  `(() => { const c = {}; dsD().els.forEach(e => { const k = e.t === "sim" ? (DS_CAT[e.k] ? DS_SIS[DS_CAT[e.k].s].capa : e.k) : e.ar ? "área" : e.t; c[k] = (c[k] || 0) + 1; }); return c; })()`
);
console.log(`\nDiseño: ${R.tam.elementos} elementos`, R.tam.porTipo, "\n");
if (HUELLA_3D) {
  const h = await J(`(() => {
    const fnv = (h, x) => { const t = String(x); for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h; };
    const arr = (h, v) => { if (!v) return fnv(h, "null"); for (let i = 0; i < v.length; i++) h = fnv(h, v[i]); return fnv(h, "|" + v.length); };
    const modos = { normal: {}, rx: { rx: true, tub: true, sal: true }, linea: { pared: "linea" }, todo: { sel: "todo", pared: "fondo", tub: true, sal: true, plano: true } };
    const P0 = JSON.parse(JSON.stringify(P3)), res = {}, mol = {}, comparar = ${COMPARAR_MOLDES};
    for (const [k, c] of Object.entries(modos)) {
      Object.assign(P3, JSON.parse(JSON.stringify(P0)), c);
      // La huella, pieza por pieza (como antes de los moldes); y los moldes, comparados con eso
      T3.sinMoldes = true;
      const G = p3Modelo(), E = p3Escena(G);
      T3.sinMoldes = false;
      mol[k] = comparar(E, p3Escena(G));
      let h = fnv(2166136261, JSON.stringify(G, (kk, v) => (typeof v === "function" ? "fn" : v)));
      for (const n of ["op", "pa", "ar", "bl"]) h = arr(h, E[n]);
      (E.tr || []).forEach(q => { h = fnv(arr(h, q.v), q.alfa); });
      res[k] = { huella: h.toString(16), numeros: (E.op || []).length };
    }
    Object.assign(P3, P0);
    return { res, mol };
  })()`);
  const archivo = join(raiz, "pruebas", "huella-3d.json"),
    clave = `${PISOS} pisos × ${DEPS}`,
    todas = (() => {
      try {
        return JSON.parse(readFileSync(archivo, "utf8"));
      } catch (e) {
        return {};
      }
    })(),
    antes = todas[clave];
  let mal = 0;
  for (const [k, m] of Object.entries(h.mol)) {
    if (!m.ok) mal++;
    console.log(
      m.ok
        ? `✔ moldes ${k.padEnd(7)} ${m.piezas} piezas = ${m.moldes} moldes × sus copias; diferencia de redondeo ${m.dp.toExponential(1)} m; números ${m.numeros.antes} → ${m.numeros.ahora}`
        : `✘ moldes ${k.padEnd(7)} ${m.error || `diferencia ${m.dp} m, normales ${m.dn}`}`
    );
  }
  for (const [k, v] of Object.entries(h.res)) {
    const igual = antes && antes[k] && antes[k].huella === v.huella;
    if (antes && !igual) mal++;
    console.log(
      `${!antes ? "·" : igual ? "✔" : "✘"} 3D ${k.padEnd(7)} ${v.huella}  (${v.numeros} números)${antes && !igual ? `  antes ${antes[k] ? antes[k].huella : "—"}` : ""}`
    );
  }
  if (GUARDAR || !antes) {
    todas[clave] = h.res;
    writeFileSync(archivo, JSON.stringify(todas, null, 1) + "\n");
    console.log(`Huella guardada en pruebas/huella-3d.json (${clave})`);
  } else console.log(mal ? `✘ La escena 3D cambió en ${mal} modo(s)` : "✔ La escena 3D es la misma que la guardada");
  cerrar();
  process.exit(mal && !GUARDAR ? 1 : 0);
}
const med = async (nom, js, n = 3) => {
  const r = await J(
    `(async () => { const ts = []; for (let i = 0; i < ${n}; i++) { const a = performance.now(); await (async () => { ${js} })(); ts.push(performance.now() - a); } return [Math.min(...ts), Math.max(...ts)]; })()`
  );
  R.medidas[nom] = { min: Math.round(r[0]), max: Math.round(r[1]) };
  console.log(`${nom.padEnd(44)} ${String(Math.round(r[0])).padStart(7)} ms  (máx ${Math.round(r[1])})`);
};
await med("Un cambio cualquiera (edCambio)", "edCambio()");
await med("  · copia para deshacer (edSnap)", "edSnap()");
await med("  · panel de pasos (edPasosEstado)", "edPasosEstado()");
await med(
  "  · revisión, la primera vez (dsVerificar0)",
  "typeof dsVerificar0 === 'function' ? dsVerificar0() : dsVerificar()"
);
await med("  · revisión repetida, sin cambios (dsVerificar)", "dsVerificar()");
await med(
  "Tras un cambio: lo que espera el usuario",
  "edCambio(); edVivo(); edGuardarYa(); typeof dsResumen === 'function' && dsResumen(true)",
  2
);
await med("Deshacer y rehacer", "edHist(-1); edHist(1)", 2);
await med("Dibujar el plano entero", "plPintar()");
await ev(
  "plVer(...(() => { const e = plExtUtil(); return [e[0], e[1], e[0] + (e[2] - e[0]) / 10, e[1] + (e[3] - e[1]) / 4]; })()); 1"
);
await med("Dibujar acercado (un departamento)", "plPintar()");
await med("Mover el cursor (dsHit)", "const e = plExtUtil(); dsHit((e[0] + e[2]) / 2, (e[1] + e[3]) / 2, 0.1)", 5);
await med(
  "Mover el cursor con enganche (plEnganche)",
  "PLH.h = 'tubT'; const e = plExtUtil(); plEnganche((e[0] + e[2]) / 2, (e[1] + e[3]) / 2); PLH.h = null",
  5
);
await ev("edGuardarYa(); 1");
await med("Guardar el proyecto (saveDraft)", "saveDraft()", 2);
R.tam.proyectoMB = +((await J("JSON.stringify(estado()).length")) / 1e6).toFixed(2);
await med("Calcular (con el diseño)", `ponerDato("calPlano", "1"); calcularAhora()`, 2);
R.tam.calculo = await J(
  `(() => { const r = typeof RES !== "undefined" && RES; return r ? { circuitos: (r.circ || []).length } : null; })()`
);
await med("Vista 3D: armar el modelo (p3Modelo)", "p3Modelo()", 2);
await reloj("Vista 3D: abrir y mostrar", "p3Modo(true); await new Promise(r => setTimeout(r, 50)); return null;");
await med("Vista 3D: redibujar (p3Render)", "p3Render(true)", 2);
await memoria("con la vista 3D abierta");
await ev("p3Modo(false); 1");
await memoria("al cerrar la vista 3D");
R.tam.memoriaMB = R.memoria["al cerrar la vista 3D"];
console.log(`\nTamaño del proyecto guardado: ${R.tam.proyectoMB} MB · memoria en uso: ${R.tam.memoriaMB} MB`);
const avisos = await J(
  "[...document.querySelectorAll('.toast, #toast')].map(t => t.textContent).filter(Boolean).slice(-1)"
);
if (avisos.length) console.log("Último aviso:", avisos[0]);
if (salidaJson) writeFileSync(salidaJson, JSON.stringify(R, null, 1));
await cerrar();
process.exit(0);
