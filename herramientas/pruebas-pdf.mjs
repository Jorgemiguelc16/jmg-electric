/* Pruebas de la apertura de planos en PDF sin navegador («npm run pruebas-pdf»), solo para desarrollo. Con la misma copia
   de pdf.js que usa la app (externos/pdfjs/) y un PDF propio (herramientas/pdf-prueba.js: una planta de 10 × 8 m a 1:50):
   la escala por cada camino, las medidas, los arcos y las líneas de trazos rearmados, las capas, los textos, el giro de
   la página, varias páginas, un PDF sin capas y uno escaneado; y el DXF que sale, con las reglas de AutoCAD 2013. */
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { join } from "node:path";
const req = createRequire(import.meta.url),
  { crearContexto } = req("./contexto.js"),
  { dxf2013Problemas } = req("./dxf-2013.js"),
  { pdfPrueba } = req("./pdf-prueba.js");

const t0 = Date.now(),
  { ctx, run, raiz } = crearContexto([
    "js/planos/dxf-base.js",
    "js/planos/exportar-planos.js",
    "js/planos/dxf-archivo.js",
    "js/editor/plano/dxf.js",
    "js/editor/plano/plano-pdf.js",
    "js/editor/plano/plano-pdf-dxf.js"
  ]),
  // pdf.js avisa en la consola que en Node no puede dibujar: aquí solo se leen las órdenes
  aviso = console.warn,
  log = console.log;
console.warn = console.log = () => {};
const lib = await import(pathToFileURL(join(raiz, "externos/pdfjs/pdf.min.mjs")).href);
lib.GlobalWorkerOptions.workerSrc = pathToFileURL(join(raiz, "externos/pdfjs/pdf.worker.min.mjs")).href;
console.warn = aviso;
console.log = log;
Object.assign(ctx, { TextDecoder, TextEncoder, Uint8Array, pdfjsPrueba: lib });
run("PDF_LIB = pdfjsPrueba");
const pdfADxf = run("pdfADxf"),
  modeloDxf = run("modeloDxf");
let bien = 0,
  mal = 0;
const ok = (c, t) => (c ? bien++ : (mal++, console.log("✘ " + t)));
const cerca = (a, b, d = 0.01) => Math.abs(a - b) <= d;
async function abrir(op, cuales = [1]) {
  const b = pdfPrueba(op),
    r = await pdfADxf(new Uint8Array(b).buffer, async () => cuales),
    txt = Buffer.from(r.buf).toString("utf8");
  return { r, txt, m: modeloDxf(new Uint8Array(r.buf)) };
}
const caja = t => {
  const x = t.p.filter((_, i) => !(i % 2)),
    y = t.p.filter((_, i) => i % 2);
  return [Math.max(...x) - Math.min(...x), Math.max(...y) - Math.min(...y)];
};
const muro = m => m.trazos.find(t => t.capa === "A-MURO" && t.k === "l" && t.c);

// Completo: capas, cotas y medida
const a = await abrir({});
ok(a.r.pags[0].den === 50 && a.r.pags[0].de === "cotas", `escala 1:50 por las cotas (${JSON.stringify(a.r.pags)})`);
ok(a.r.pags[0].n >= 4, `cotas que coinciden: ${a.r.pags[0].n}`);
ok(a.m.unidad.f === 1 && a.m.unidad.nom === "metros", "el DXF está en metros");
ok(!dxf2013Problemas(a.txt).length, "DXF de AutoCAD 2013 sin problemas: " + dxf2013Problemas(a.txt).slice(0, 3));
{
  const [w, h] = caja(muro(a.m));
  ok(cerca(w, 10) && cerca(h, 8), `el contorno mide 10 × 8 m (${w.toFixed(3)} × ${h.toFixed(3)})`);
  const arco = a.m.trazos.filter(t => t.capa === "A-PUERTA" && t.ent === "ARC"),
    [aw, ah] = arco.length ? caja(arco[0]) : [0, 0];
  ok(arco.length === 1 && cerca(aw, 0.9) && cerca(ah, 0.9), `la puerta es un solo arco de 0.90 m (${arco.length})`);
  const cir = a.m.trazos.filter(t => t.capa === "IE-ALUMBRADO");
  ok(
    cir.length === 1 && cir[0].ent === "CIRCLE" && cerca(caja(cir[0])[0], 0.4),
    `las curvas partidas son un solo círculo (${cir.map(t => t.ent)})`
  );
  const viga = a.m.trazos.filter(t => t.capa === "A-PROY");
  ok(
    viga.length === 1 && !!viga[0].lt && cerca(caja(viga[0])[0], 19 * 0.28 + 0.18),
    `la viga proyectada es una línea de trazos (${viga.length}, «${viga[0] && viga[0].lt}»)`
  );
  ok(
    a.m.trazos.some(t => t.k === "f" && cerca(caja(t)[0], 0.3)),
    "la columna es un relleno"
  );
  ok(a.m.capas["A-OCULTA"] && !a.m.capas["A-OCULTA"].on, "la capa apagada en el PDF llega apagada");
  const tx = a.m.textos.map(t => t.s);
  ok(tx.includes("COCINA") && tx.includes("DORMITORIO"), `textos completos (${tx.slice(0, 4).join(", ")})`);
  ok(cerca(a.m.textos.find(t => t.s === "COCINA").h, 0.2, 0.01), "altura del texto en metros");
}
// La escala, por cada camino
const b = await abrir({ cotas: false });
ok(b.r.pags[0].den === 50 && b.r.pags[0].de === "medida", "sin cotas, la medida que guarda AutoCAD");
const c = await abrir({ cotas: false, medida: false });
ok(c.r.pags[0].den === 50 && c.r.pags[0].de === "escrita", "sin medida, la escala escrita");
const d = await abrir({ cotas: false, medida: false, escala: false });
ok(d.r.pags[0].den === 100 && d.r.pags[0].de === "", "sin ningún dato, 1:100 y se pide comprobarla");
ok(cerca(caja(muro(d.m))[0], 20), "a 1:100 el mismo dibujo mide el doble");
// Giro de la página: mismas medidas, de lado
const g = await abrir({ giro: 90 });
ok(
  cerca(caja(muro(g.m))[0], 8) && cerca(caja(muro(g.m))[1], 10) && g.r.pags[0].de === "cotas",
  "página girada 90°: 8 × 10 m y la escala por sus cotas"
);
// Sin capas: una por color y grosor
const s = await abrir({ capas: false });
ok(
  Object.keys(s.m.capas).some(n => /^PDF magenta/.test(n)) && Object.keys(s.m.capas).some(n => /^PDF negro/.test(n)),
  `sin capas, por color y grosor (${Object.keys(s.m.capas)})`
);
// Dos páginas, una al lado de la otra
const p = await abrir({ paginas: 3 }, [1, 3]);
{
  const M = p.m.trazos.filter(t => t.capa === "A-MURO" && t.c && t.k === "l");
  ok(p.r.pags.map(q => q.pag).join() === "1,3" && M.length === 2, "dos de tres páginas");
  ok(M.length === 2 && Math.abs(M[1].p[0] - M[0].p[0]) > 20, "la segunda va al lado, sin encimarse");
}
// Escaneado: aviso claro
try {
  await abrir({ imagen: true });
  ok(false, "un PDF escaneado no se abre");
} catch (e) {
  ok(/imagen/.test(e.message), "un PDF escaneado avisa que es una imagen: " + e.message);
}
// Páginas escritas
const P = run("pdfPaginas");
ok([...P("1-3, 5", 9)].join() === "1,2,3,5" && [...P("8-20", 9)].join() === "8,9" && ![...P("x", 9)].length, "páginas");
console.log(
  mal
    ? `\n✘ ${mal} de ${bien + mal} comprobaciones del PDF con problemas`
    : `✔ Planos en PDF: ${bien} comprobaciones en ${((Date.now() - t0) / 1000).toFixed(1)} s`
);
process.exit(mal ? 1 : 0);
