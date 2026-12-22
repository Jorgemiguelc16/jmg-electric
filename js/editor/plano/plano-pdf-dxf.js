/* PLANO EN PDF · ESCALA, DXF Y APERTURA EN EL EDITOR
   La escala del plano (por las cotas, una medida conocida o la escrita en el rótulo), el DXF de AutoCAD 2013 en metros con sus
   capas, la carga de pdf.js y la apertura en el editor. La lectura de las páginas y el rearmado de líneas, arcos y textos
   están en js/editor/plano/plano-pdf.js, que se carga antes; se separó sin cambiar el código. */
/* ---------- Escala ---------- */
/* Escala por las cotas: cada número con decimales (2.51) se compara con la línea de su cota: una línea cuyo punto medio
   queda junto al texto, o dos en línea que el texto separa (la cota escrita en medio de su línea, a lo largo o de
   través). Metros escritos ÷ largo en el papel = escala. Gana la escala en que coinciden más cotas (al menos cuatro, y el
   doble que la siguiente) */
function pdfEscCotas(lin, txt) {
  const cot = txt.filter(t => /^\d{1,2}[.,]\d{1,3}$/.test(t.s.trim()));
  if (cot.length < 4) return null;
  const R = lin.filter(t => t.p.length === 4).map(t => t.p),
    votos = new Map();
  cot.forEach(t => {
    const v = parseFloat(t.s.replace(",", "."));
    if (!(v >= 0.3)) return;
    const c = Math.cos(t.rot),
      s = Math.sin(t.rot),
      mx = t.x + (c * t.w) / 2 - (s * t.h) / 2,
      my = t.y + (s * t.w) / 2 + (c * t.h) / 2,
      vistas = new Set(),
      ver = (L, tol) => {
        const e = L > 2 && pdfEscUsual((v * 1000) / L, tol);
        if (e) vistas.add(e);
      };
    // A lo largo del texto y de través: u, avance sobre la línea; w, distancia del texto a la línea
    [
      [c, s],
      [-s, c]
    ].forEach(([ux, uy], k) => {
      const izq = [],
        der = [];
      R.forEach(p => {
        const dx = p[2] - p[0],
          dy = p[3] - p[1],
          L = Math.hypot(dx, dy);
        if (L < 1 || Math.abs(dx * uy - dy * ux) > 0.02 * L) return;
        if (Math.abs((p[1] - my) * ux - (p[0] - mx) * uy) > 2.5 * t.h) return;
        const a = (p[0] - mx) * ux + (p[1] - my) * uy,
          b = (p[2] - mx) * ux + (p[3] - my) * uy,
          [u0, u1] = a < b ? [a, b] : [b, a];
        if (!k && Math.abs(u0 + u1) / 2 < Math.max(0.6 * t.h, 0.06 * L)) ver(L, 0.02);
        const hueco = (k ? t.h : t.w) / 2 + 2 * t.h;
        if (u1 <= 0 && -u1 < hueco) izq.push(-u0);
        if (u0 >= 0 && u0 < hueco) der.push(u1);
      });
      // Las dos mitades de la línea, parecidas; las marcas de los extremos le quitan algo de largo
      izq.forEach(a => der.forEach(b => Math.abs(a - b) < 0.12 * (a + b) && ver(a + b, 0.045)));
    });
    vistas.forEach(e => votos.set(e, (votos.get(e) || 0) + 1));
  });
  const o = [...votos].sort((a, b) => b[1] - a[1]);
  return o.length && o[0][1] >= 4 && (!o[1] || o[0][1] >= 2 * o[1][1]) ? { den: o[0][0], n: o[0][1] } : null;
}
// Medida que guarda AutoCAD en el PDF (unidades del dibujo por punto de la página), si da una escala usual
function pdfEscMedida(bytes) {
  const s = new TextDecoder("latin1").decode(bytes),
    V = new Set();
  for (const m of s.matchAll(/\/Measure\b[\s\S]{0,400}?\/X\s*\[\s*<<[^>]*?\/C\s+([\d.]+)/g)) V.add(+m[1]);
  if (V.size !== 1) return 0;
  const v = ([...V][0] / PDF_MM) * 1000;
  return [1, 100, 1000].map(k => pdfEscUsual(v / k)).find(Boolean) || 0;
}
// Escala escrita en la lámina (1:50, 1/50): la que más se repite
function pdfEscEscrita(txt) {
  const n = new Map();
  txt.forEach(t => {
    for (const m of t.s.matchAll(/(?:^|[^\d])1\s*[:/]\s*(\d{2,4})(?!\d|[.,]\d)/g)) {
      const e = PDF_ESC.includes(+m[1]) ? +m[1] : 0;
      // Con «esc» delante vale más que un 1/50 suelto
      if (e) n.set(e, (n.get(e) || 0) + (/esc/i.test(t.s) ? 5 : 1));
    }
  });
  const o = [...n].sort((a, b) => b[1] - a[1]);
  return o.length && (!o[1] || o[0][1] > o[1][1]) ? o[0][0] : 0;
}
/* Escala de la página: { den, de: "cotas" | "medida" | "escrita" | "" }. Sin ningún dato, 1:100 por defecto (criterio) y
   se pide comprobarla */
function pdfEscala(lin, txt, medida) {
  const c = pdfEscCotas(lin, txt);
  if (c) return { den: c.den, de: "cotas", n: c.n };
  if (medida) return { den: medida, de: "medida" };
  const e = pdfEscEscrita(txt);
  return e ? { den: e, de: "escrita" } : { den: 100, de: "" };
}

/* ---------- DXF ---------- */
// Nombre de capa sin los signos que AutoCAD no acepta
const pdfNomCapa = n =>
  String(n)
    .replace(/[<>/\\":;?*|=',`\u0000-\u001f]/g, "_")
    .trim()
    .slice(0, 120);
// Capa de una línea en un PDF sin capas: por su color y grosor
function pdfCapaAuto(col, g) {
  const v = [1, 3, 5].map(i => parseInt(col.slice(i, i + 2), 16)),
    mx = Math.max(...v),
    mn = Math.min(...v);
  let nom = mx < 60 ? "negro" : "gris";
  if (mx - mn > 40) {
    const [r, gg, b] = v,
      d = mx - mn,
      h = (60 * (mx === r ? ((gg - b) / d + 6) % 6 : mx === gg ? (b - r) / d + 2 : (r - gg) / d + 4)) % 360;
    nom = ["rojo", "naranja", "amarillo", "verde", "verde", "celeste", "azul", "violeta", "magenta", "rojo"][
      h < 15 ? 0 : h < 45 ? 1 : h < 70 ? 2 : h < 165 ? 3 : h < 200 ? 5 : h < 255 ? 6 : h < 285 ? 7 : h < 340 ? 8 : 9
    ];
  }
  return `PDF ${nom} ${col.slice(1)}${g ? " " + g.toFixed(2) + " mm" : " relleno"}`;
}
/* Escribe el DXF (AutoCAD 2013, en metros) de las páginas leídas, una al lado de la otra. pags: [{ lin, rel, txt, an, al
   (mm de papel), den (escala) }]; apagadas: capas ocultas en el PDF */
function pdfDxf(pags, apagadas = new Set()) {
  const ents = [],
    capas = new Map(),
    tipos = new Map(),
    conCapas = pags.some(g => [...g.lin, ...g.rel].some(t => t.capa));
  let x0 = 0,
    alto = 0;
  const capa = t => {
    const n = t.capa
      ? pdfNomCapa(t.capa)
      : conCapas
        ? "0"
        : t.s
          ? "PDF textos"
          : pdfCapaAuto(t.col, t.g && +t.g.toFixed(2));
    if (!capas.has(n)) capas.set(n, apagadas.has(t.capa) ? -7 : 7);
    return n;
  };
  const color = c => {
    const v = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
    // Casi negro o blanco: color 7 (negro en papel, blanco en fondo oscuro)
    return Math.max(...v) < 70 || Math.min(...v) > 245 ? [62, 7] : [62, 8, 420, v[0] * 65536 + v[1] * 256 + v[2]];
  };
  pags.forEach(g => {
    const k = g.den / 1000,
      ox = x0,
      X = v => (v * k + ox).toFixed(5),
      Y = v => (v * k).toFixed(5),
      R = v => (v * k).toFixed(5);
    g.rel.forEach(t =>
      ents.push([
        "HATCH",
        ...[8, capa(t), ...color(t.col)],
        ...[100, "AcDbHatch", 10, "0.0", 20, "0.0", 30, "0.0", 210, "0.0", 220, "0.0", 230, "1.0"],
        ...[2, "SOLID", 70, 1, 71, 0, 91, t.L.length],
        ...t.L.flatMap((p, i) => {
          const n = p.length / 2,
            m = Math.hypot(p[0] - p[2 * n - 2], p[1] - p[2 * n - 1]) < 1e-3 ? n - 1 : n,
            v = [92, i ? 2 : 3, 72, 0, 73, 1, 93, m];
          for (let j = 0; j < m; j++) v.push(10, X(p[2 * j]), 20, Y(p[2 * j + 1]));
          v.push(97, 0);
          return v;
        }),
        ...[75, 0, 76, 1, 98, 0]
      ])
    );
    pdfUnir(pdfTrazos(g.lin)).forEach(t => {
      let lt = [];
      if (t.tr) {
        // Trazo y espacio alternados, en metros del dibujo
        const pat = (t.tr.length % 2 ? [...t.tr, ...t.tr] : t.tr).map(v => Math.max(v * k, 0.0001)),
          cl = pat.map(v => v.toFixed(4)).join(" ");
        if (!tipos.has(cl)) tipos.set(cl, ["PDF_TRAZOS_" + (tipos.size + 1), pat]);
        lt = [6, tipos.get(cl)[0]];
      }
      const gr = Math.round(t.g * 100),
        cab = [
          8,
          capa(t),
          ...lt,
          ...color(t.col),
          370,
          PDF_GROSOR.reduce((a, b) => (Math.abs(b - gr) < Math.abs(a - gr) ? b : a))
        ];
      pdfArcos(t.p).forEach(q => {
        if (q.t === "pol" && q.p.length === 4)
          ents.push([
            "LINE",
            ...cab,
            100,
            "AcDbLine",
            10,
            X(q.p[0]),
            20,
            Y(q.p[1]),
            30,
            "0.0",
            11,
            X(q.p[2]),
            21,
            Y(q.p[3]),
            31,
            "0.0"
          ]);
        else if (q.t === "pol") {
          const v = [];
          for (let j = 0; j < q.p.length; j += 2) v.push(10, X(q.p[j]), 20, Y(q.p[j + 1]));
          ents.push(["LWPOLYLINE", ...cab, 100, "AcDbPolyline", 90, q.p.length / 2, 70, q.c ? 1 : 0, 43, "0.0", ...v]);
        } else {
          const cir = [100, "AcDbCircle", 10, X(q.x), 20, Y(q.y), 30, "0.0", 40, R(q.r)],
            gra = a => ((((a * 180) / Math.PI) % 360) + 360) % 360;
          ents.push(
            q.t === "cir"
              ? ["CIRCLE", ...cab, ...cir]
              : ["ARC", ...cab, ...cir, 100, "AcDbArc", 50, gra(q.a0).toFixed(4), 51, gra(q.a1).toFixed(4)]
          );
        }
      });
    });
    g.txt.forEach(t =>
      ents.push([
        "TEXT",
        ...[8, capa(t), ...color(t.col), 100, "AcDbText", 10, X(t.x), 20, Y(t.y), 30, "0.0", 40, R(t.h), 1, t.s],
        ...[
          50,
          ((t.rot * 180) / Math.PI).toFixed(3),
          ...(t.hz && Math.abs(t.hz - 1) > 0.01 ? [41, t.hz.toFixed(3)] : [])
        ],
        ...[7, "JMG_ARIAL", 100, "AcDbText"]
      ])
    );
    x0 += g.an * k * 1.04;
    alto = Math.max(alto, g.al * k);
  });
  const s = dxfEnBase(ents, {
    capas: [...capas],
    tipos: [...tipos.values()],
    estilos: DXF_ESTILOS,
    ext: [0, 0, x0 || 1, alto || 1]
  });
  // La base va en milímetros (láminas); el plano, en metros
  return s.replace(/(\$INSUNITS\s+70\s+)\d+/, (m, a) => a + "6");
}

/* ---------- Abrir ---------- */
// pdf.js, una sola vez y solo cuando se abre un PDF
let PDF_LIB = null;
async function pdfLib() {
  if (PDF_LIB) return PDF_LIB;
  const base = new URL("externos/pdfjs/", document.baseURI).href;
  let L;
  try {
    L = await import(base + "pdf.min.mjs");
  } catch (e) {
    throw new Error("no se cargó el lector de PDF. Verifique la conexión y vuelva a intentarlo");
  }
  L.GlobalWorkerOptions.workerSrc = base + "pdf.worker.min.mjs";
  return (PDF_LIB = L);
}
// «1-3, 5» → [1, 2, 3, 5] (solo páginas que existen; vacío: todas)
function pdfPaginas(t, n) {
  const S = new Set();
  String(t || "")
    .split(/[,;\s]+/)
    .filter(Boolean)
    .forEach(x => {
      const m = x.match(/^(\d+)(?:-(\d+))?$/);
      if (m) for (let i = +m[1]; i <= Math.min(+(m[2] || m[1]), n); i++) if (i >= 1) S.add(i);
    });
  return String(t || "").trim() ? [...S].sort((a, b) => a - b) : Array.from({ length: n }, (_, i) => i + 1);
}
// Páginas que se abren de una vez como máximo
const PDF_MAX = 12;
/* Lee el PDF y lo convierte: { buf (el DXF), pags: [{ pag, den, de }], ocul (capas ocultas) }. pedir(n) pregunta qué
   páginas abrir cuando hay varias (devuelve una lista, o null si se cancela). aviso(texto): avance */
async function pdfADxf(buf, pedir, aviso = () => {}) {
  const L = await pdfLib(),
    bytes = new Uint8Array(buf);
  let doc;
  const medida = pdfEscMedida(bytes);
  try {
    // pdf.js se queda con los bytes que recibe: va una copia
    doc = await L.getDocument({ data: bytes.slice(), isEvalSupported: false, verbosity: 0 }).promise;
  } catch (e) {
    throw new Error(
      e && e.name === "PasswordException"
        ? "el PDF tiene contraseña: guárdelo sin ella y vuelva a abrirlo"
        : "el PDF está dañado o no se puede leer"
    );
  }
  try {
    const cuales = doc.numPages > 1 ? await pedir(doc.numPages) : [1];
    if (!cuales || !cuales.length) return null;
    const oc = await doc.getOptionalContentConfig(),
      grupo = id => (id && oc.getGroup(id)) || null,
      apagadas = new Set(),
      pags = [];
    let img = 0;
    for (const n of cuales.slice(0, PDF_MAX)) {
      aviso(cuales.length > 1 ? `Leyendo la página ${n} del PDF…` : "Leyendo el PDF…");
      const p = await doc.getPage(n),
        [m, an, al] = pdfPagina(p.view, p.rotate, p.userUnit),
        r = pdfOps(await p.getOperatorList(), L.OPS, m, id => {
          const g = grupo(id);
          if (g && !g.visible) apagadas.add(g.name);
          return g ? g.name : "";
        });
      img += r.img;
      r.txt = pdfTextos(r.txt);
      pags.push({ pag: n, an, al, ...r, ...pdfEscala(r.lin, r.txt, medida) });
      p.cleanup();
    }
    if (pags.reduce((a, g) => a + g.lin.length + g.rel.length, 0) < 20)
      throw new Error(
        img
          ? "es una imagen (un plano escaneado o una foto), sin líneas que leer. Pida el PDF exportado desde el programa de dibujo, o el DXF"
          : "no tiene un dibujo con líneas"
      );
    return {
      buf: new TextEncoder().encode(pdfDxf(pags, apagadas)).buffer,
      pags: pags.map(({ pag, den, de, n }) => ({ pag, den, de, n }))
    };
  } finally {
    doc.destroy();
  }
}

/* ---------- En el editor ---------- */
// De dónde sale la unidad, con las mismas palabras que un DXF (PL_DE); con varias páginas, la menos segura
const pdfDe = pags => (pags.some(p => !p.de) ? "tamaño" : pags.every(p => p.de === "cotas") ? "cotas" : "cabecera");
// Pregunta qué páginas abrir: lista de números, o null si se cancela
const pdfPedirPaginas = n =>
  new Promise(ok => {
    plCargando(false);
    confirmar(
      `El PDF tiene ${n} páginas`,
      `<p>Elija las que tienen plantas de arquitectura: se abren una al lado de la otra, cada una con su escala (hasta ${PDF_MAX}).</p><label class="pdf-pag">Páginas<input type="text" id="pdfPags" value="1${n > 1 ? "-" + Math.min(n, PDF_MAX) : ""}" maxlength="60" autocomplete="off" spellcheck="false" /></label><p>Escriba, por ejemplo, <b>2</b>, <b>1-3</b> o <b>1, 4</b>.</p>`,
      "Abrir",
      si => {
        const L = si ? pdfPaginas($("pdfPags").value, n) : null;
        if (si && !L.length) toast(`Escriba páginas entre 1 y ${n}`);
        if (si) plCargando(true);
        ok(L && L.length ? L : null);
      },
      "Plano en PDF"
    );
  });
/* Capas de instalaciones por su nombre: un PDF de otro proyectista suele traer encima el diseño eléctrico o sanitario.
   Se ofrece ocultarlas (se vuelven a mostrar en Capas) */
const PDF_INST =
  /el[eé]ctri|electr[oó]n|alumbr|tomacorr|interrupt|luminar|l[aá]mpara|fluoresc|tablero|unifilar|(^|[^a-z])(mep|ie)([^a-z]|$)|voz|datos?([^a-z]|$)|data([^a-z]|$)|tele|tel[eé]f|tv|internet|intercom|comunic|puesta a tierra|^tierra|circ|desag|sanitar|agua|gas([^a-z]|$)|hidr/i;
const pdfCapasInst = () =>
  Object.keys(PL_MOD.capas).filter(n => PL_MOD.capas[n].n > 0 && !EPL.ocultas.includes(n) && PDF_INST.test(n));
// Plano nuevo abierto desde un PDF: su escala y de dónde salió, y las capas de otras instalaciones
function pdfAbierto(pags) {
  const E = [...new Set(pags.map(p => p.den))].map(d => "1:" + fmt(d, d % 1 ? 1 : 0)).join(" y "),
    DE = {
      cotas: "según las cotas del plano",
      medida: "guardada en el PDF por el programa de dibujo",
      escrita: "escrita en la lámina: compruébela con una cota conocida (Comprobar escala)"
    },
    sin = pags.some(p => !p.de);
  toast(
    sin
      ? "El PDF no dice su escala: se abrió a 1:100. Mida una cota conocida con «Comprobar escala» antes de diseñar"
      : `Plano abierto desde el PDF a escala ${E}, ${[...new Set(pags.map(p => DE[p.de]))].join(" y ")}`
  );
  const L = pdfCapasInst();
  if (!L.length || L.length === Object.keys(PL_MOD.capas).filter(n => PL_MOD.capas[n].n > 0).length) return;
  confirmar(
    "¿Ocultar las instalaciones que trae el plano?",
    `<p>Por su nombre, ${L.length} capa${L.length > 1 ? "s parecen" : " parece"} de instalaciones eléctricas, de comunicaciones o sanitarias de otro diseño: <b>${L.slice(0, 6).map(esc).join(", ")}</b>${L.length > 6 ? ` y ${L.length - 6} más` : ""}.</p><p>Ocultas, queda la arquitectura para dibujar su diseño. Se vuelven a mostrar en <b>Capas</b>.</p>`,
    "Ocultar",
    ok => {
      if (!ok || !EPL || !PL_MOD) return;
      EPL.ocultas = [...new Set([...EPL.ocultas, ...L])];
      plPreparar();
      edCambio();
    },
    "Plano en PDF"
  );
}
