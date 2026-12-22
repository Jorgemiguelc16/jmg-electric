/* ABRIR UN PLANO EN PDF · LECTURA (la escala, el DXF y la apertura en el editor: js/editor/plano/plano-pdf-dxf.js)
   Convierte un PDF exportado de un programa de dibujo (AutoCAD, Revit, ArchiCAD…) en un DXF de AutoCAD 2013, en metros,
   y el editor sigue con ese DXF: capas, enganches, áreas, láminas, nube y «DXF con la arquitectura» funcionan igual.
   - El PDF lo lee pdf.js (Mozilla, licencia Apache 2.0), una copia propia en externos/pdfjs/ que se carga solo al abrir un
     PDF. Todo se hace en la computadora del usuario: el archivo no se sube a internet.
   - Se leen las líneas, las curvas, los rellenos y los textos, con su color, y las capas si el PDF las trae; si no,
     una capa por cada color y grosor. Los arcos, que el PDF guarda en tramos rectos, se vuelven a armar como arcos.
   - La escala sale de las cotas escritas en el plano, de la medida que guarda AutoCAD en el PDF o de la escala escrita
     en la lámina, en ese orden (pdfEscala); se comprueba con «Comprobar escala», como la de un DXF.
   - Un PDF escaneado (una imagen) no tiene líneas: se avisa y no se abre.
   Las funciones pdfOps… a pdfDxf no usan la pantalla: las prueban las pruebas sin navegador. */

// Escalas usuales de los planos (1:n)
const PDF_ESC = [10, 20, 25, 30, 33.333, 40, 50, 60, 75, 100, 125, 150, 200, 250, 300, 400, 500, 750, 1000, 2000];
const pdfEscUsual = (v, tol = 0.012) => PDF_ESC.find(e => Math.abs(v / e - 1) < tol) || 0;
// Milímetros de papel por punto del PDF
const PDF_MM = 25.4 / 72;
// Grosores de línea que acepta el DXF (centésimas de milímetro)
const PDF_GROSOR = [0, 5, 9, 13, 15, 18, 20, 25, 30, 35, 40, 50, 53, 60, 70, 80, 90, 100, 106, 120, 140, 158, 200, 211];

/* ---------- Lectura de una página ---------- */
// Matriz del PDF [a b c d e f]: x' = a·x + c·y + e, y' = b·x + d·y + f; pdfMul(m, n) aplica primero n
const pdfMul = (m, n) => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5]
];
// De la página (con su giro y su unidad) a milímetros de papel, con el origen abajo a la izquierda: [matriz, ancho, alto]
function pdfPagina(view, giro, unidad) {
  const [x0, y0, x1, y1] = view,
    w = x1 - x0,
    h = y1 - y0,
    k = PDF_MM * (unidad || 1),
    r = (((giro || 0) % 360) + 360) % 360,
    m =
      r === 90
        ? [0, -k, k, 0, -y0 * k, (x0 + w) * k]
        : r === 180
          ? [-k, 0, 0, -k, (x0 + w) * k, (y0 + h) * k]
          : r === 270
            ? [0, k, -k, 0, (y0 + h) * k, -x0 * k]
            : [k, 0, 0, k, -x0 * k, -y0 * k];
  return r % 180 ? [m, h * k, w * k] : [m, w * k, h * k];
}
const pdfHex = c => {
  if (typeof c[0] === "string") return /^#[0-9a-f]{6}$/i.test(c[0]) ? c[0].toLowerCase() : "#808080";
  return [0, 1, 2].every(i => Number.isFinite(c[i]))
    ? "#" +
        [0, 1, 2]
          .map(i =>
            Math.max(0, Math.min(255, Math.round(c[i])))
              .toString(16)
              .padStart(2, "0")
          )
          .join("")
    : "#808080";
};
/* Recorre las órdenes de dibujo de la página ({ fnArray, argsArray } y OPS, de pdf.js) con la matriz m de pdfPagina.
   nomCapa(id) da el nombre de la capa del PDF. Devuelve { lin, rel, txt, img } en milímetros de papel:
   lin { capa, col, g (grosor), tr (trazos o null), p: [x, y…] }, rel { capa, col, L: [[x, y…]…] },
   txt { capa, col, x, y, h, rot, w, s } e img, cuántas imágenes tiene. */
function pdfOps({ fnArray, argsArray }, OPS, m, nomCapa) {
  const N = {},
    lin = [],
    rel = [],
    txt = [],
    pila = [],
    marcas = [];
  Object.entries(OPS).forEach(([k, v]) => (N[v] = k));
  let img = 0,
    capa = "",
    cam = [],
    recorte = false,
    s = {
      m,
      cs: "#000000",
      cf: "#000000",
      g: 1,
      tr: null,
      tam: 1,
      esp: 0,
      espP: 0,
      hz: 1,
      lead: 0,
      rise: 0,
      modo: 0,
      clip: null
    },
    tm = [1, 0, 0, 1, 0, 0],
    tl = tm;
  const pt = (x, y) => [s.m[0] * x + s.m[2] * y + s.m[4], s.m[1] * x + s.m[3] * y + s.m[5]],
    esc = q => Math.sqrt(Math.abs(q[0] * q[3] - q[1] * q[2])) || 1;
  const sub = (x, y) => cam.push(pt(x, y));
  // Punto actual y comienzo del camino: pdf.js puede repartir un camino en varias órdenes seguidas
  let cx = 0,
    cy = 0,
    ix = 0,
    iy = 0;
  const armar = (ops, a) => {
    let i = 0;
    const L = (x, y) => {
        if (!cam.length) return sub(x, y);
        const q = pt(x, y);
        cam[cam.length - 1].push(q[0], q[1]);
      },
      B = (x1, y1, x2, y2, x3, y3) => {
        for (let j = 1; j <= 12; j++) {
          const t = j / 12,
            u = 1 - t,
            [c0, c1, c2, c3] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
          L(c0 * cx + c1 * x1 + c2 * x2 + c3 * x3, c0 * cy + c1 * y1 + c2 * y2 + c3 * y3);
        }
      };
    for (const o of ops) {
      const k = N[o];
      if (k === "moveTo" || k === "lineTo") {
        cx = a[i++];
        cy = a[i++];
        if (k === "moveTo") sub((ix = cx), (iy = cy));
        else L(cx, cy);
      } else if (k === "curveTo") {
        B(a[i], a[i + 1], a[i + 2], a[i + 3], a[i + 4], a[i + 5]);
        cx = a[i + 4];
        cy = a[i + 5];
        i += 6;
      } else if (k === "curveTo2" || k === "curveTo3") {
        if (k === "curveTo2") B(cx, cy, a[i], a[i + 1], a[i + 2], a[i + 3]);
        else B(a[i], a[i + 1], a[i + 2], a[i + 3], a[i + 2], a[i + 3]);
        cx = a[i + 2];
        cy = a[i + 3];
        i += 4;
      } else if (k === "rectangle") {
        const [x, y, w, h] = [a[i], a[i + 1], a[i + 2], a[i + 3]];
        i += 4;
        sub(x, y);
        L(x + w, y);
        L(x + w, y + h);
        L(x, y + h);
        L(x, y);
        cx = ix = x;
        cy = iy = y;
      } else if (k === "closePath") {
        L(ix, iy);
        cx = ix;
        cy = iy;
      }
    }
  };
  // Rectángulo que ocupa un conjunto de caminos, y si queda todo fuera del recorte
  const caja = C => {
      let [a, b, c, d] = [Infinity, Infinity, -Infinity, -Infinity];
      for (const p of C)
        for (let j = 0; j < p.length; j += 2) {
          if (p[j] < a) a = p[j];
          if (p[j] > c) c = p[j];
          if (p[j + 1] < b) b = p[j + 1];
          if (p[j + 1] > d) d = p[j + 1];
        }
      return [a, b, c, d];
    },
    fuera = b => s.clip && (b[2] < s.clip[0] || b[0] > s.clip[2] || b[3] < s.clip[1] || b[1] > s.clip[3]),
    dentro = b => !s.clip || (b[0] >= s.clip[0] && b[2] <= s.clip[2] && b[1] >= s.clip[1] && b[3] <= s.clip[3]);
  // Blanco sobre el papel blanco: solo tapa lo de abajo, no se dibuja
  const blanco = c => /^#f[a-f]f[a-f]f[a-f]$/.test(c);
  const pintar = (linea, relleno) => {
    const C = cam.filter(p => p.length >= 4);
    if (relleno && !blanco(s.cf)) {
      const L = C.filter(p => p.length >= 6 && !fuera(caja([p])));
      if (L.length) rel.push({ capa, col: s.cf, L });
    }
    // Contorno del mismo color que su relleno: basta el relleno
    if (linea && !blanco(s.cs) && !(relleno && s.cs === s.cf))
      C.forEach(p => {
        const b = caja([p]),
          o = { capa, col: s.cs, g: s.g * esc(s.m), tr: s.tr && s.tr.map(v => v * esc(s.m)) };
        if (fuera(b)) return;
        if (dentro(b)) return lin.push({ ...o, p });
        for (let j = 0; j + 3 < p.length; j += 2) {
          const q = pdfRecorta(p[j], p[j + 1], p[j + 2], p[j + 3], s.clip);
          if (q) lin.push({ ...o, p: q });
        }
      });
    fin();
  };
  // Fin del camino: si era un recorte, limita lo que sigue (al rectángulo que lo contiene)
  const fin = () => {
    if (recorte && cam.length) {
      const b = caja(cam),
        c = s.clip;
      s.clip = c ? [Math.max(b[0], c[0]), Math.max(b[1], c[1]), Math.min(b[2], c[2]), Math.min(b[3], c[3])] : b;
    }
    recorte = false;
    cam = [];
  };
  const cerrar = () => cam.forEach(p => p.length >= 4 && p.push(p[0], p[1]));
  const linea = (x, y) => (tm = tl = pdfMul(tl, [1, 0, 0, 1, x, y]));
  const escribir = gl => {
    let t = "",
      av = 0;
    for (const g of gl) {
      if (typeof g === "number") {
        av -= (g / 1000) * s.tam * s.hz;
        if (g < -250 && t && !t.endsWith(" ")) t += " ";
      } else if (g) {
        t += g.unicode || "";
        av += ((g.width / 1000) * s.tam + s.esp + (g.isSpace ? s.espP : 0)) * s.hz;
      }
    }
    const q = pdfMul(s.m, pdfMul(tm, [1, 0, 0, 1, 0, s.rise])),
      w = Math.hypot(q[0], q[1]) * av,
      // Altura de las mayúsculas, como la altura de un texto de AutoCAD (criterio: 0.72 del tamaño de la letra)
      h = 0.72 * Math.abs(s.tam) * Math.hypot(q[2], q[3]);
    tm = pdfMul(tm, [1, 0, 0, 1, av, 0]);
    t = [...t].filter(ch => ch >= " " && !(ch >= "" && ch <= "") && ch !== "�").join("");
    // Modo 3: texto invisible (el que agregan los programas que reconocen letras en un escaneado)
    if (!t.trim() || !(h > 0.2) || s.modo === 3 || s.modo === 7 || fuera([q[4], q[5], q[4], q[5]])) return;
    txt.push({ capa, col: s.cf, x: q[4], y: q[5], h, rot: Math.atan2(q[1], q[0]), w, hz: s.hz, s: t });
  };
  for (let i = 0; i < fnArray.length; i++) {
    const a = argsArray[i] || [];
    switch (N[fnArray[i]]) {
      case "save":
        pila.push({ ...s });
        break;
      case "restore":
        if (pila.length) s = pila.pop();
        break;
      case "transform":
        s.m = pdfMul(s.m, a);
        break;
      case "paintFormXObjectBegin":
        pila.push({ ...s });
        if (a[0]) s.m = pdfMul(s.m, a[0]);
        break;
      case "paintFormXObjectEnd":
        if (pila.length) s = pila.pop();
        break;
      case "beginMarkedContent":
        marcas.push(capa);
        break;
      case "beginMarkedContentProps": {
        marcas.push(capa);
        const o = a[1];
        if (a[0] === "OC" && o) capa = nomCapa(o.id || (Array.isArray(o.ids) && o.ids[0])) || capa;
        break;
      }
      case "endMarkedContent":
        if (marcas.length) capa = marcas.pop();
        break;
      case "setLineWidth":
        s.g = a[0];
        break;
      case "setDash":
        s.tr = Array.isArray(a[0]) && a[0].length && a[0].some(v => v > 0) ? a[0].slice(0, 12) : null;
        break;
      case "setGState":
        (a[0] || []).forEach(([k, v]) => {
          if (k === "LW") s.g = v;
          if (k === "D") s.tr = v && v[0] && v[0].length && v[0].some(x => x > 0) ? v[0].slice(0, 12) : null;
          if (k === "Font" && v) s.tam = v[1];
        });
        break;
      case "setStrokeRGBColor":
        s.cs = pdfHex(a);
        break;
      case "setFillRGBColor":
        s.cf = pdfHex(a);
        break;
      case "setStrokeColorN":
        s.cs = "#808080";
        break;
      case "setFillColorN":
        s.cf = "#808080";
        break;
      case "constructPath":
        armar(a[0], a[1]);
        break;
      case "clip":
      case "eoClip":
        recorte = true;
        break;
      case "endPath":
        fin();
        break;
      case "stroke":
        pintar(true, false);
        break;
      case "closeStroke":
        cerrar();
        pintar(true, false);
        break;
      case "fill":
      case "eoFill":
        pintar(false, true);
        break;
      case "closeFillStroke":
      case "closeEOFillStroke":
        cerrar();
        pintar(true, true);
        break;
      case "fillStroke":
      case "eoFillStroke":
        pintar(true, true);
        break;
      case "beginText":
        tm = tl = [1, 0, 0, 1, 0, 0];
        break;
      case "setTextMatrix":
        tm = tl = (a.length === 1 ? a[0] : a).slice(0, 6);
        break;
      case "setFont":
        s.tam = a[1];
        break;
      case "setCharSpacing":
        s.esp = a[0];
        break;
      case "setWordSpacing":
        s.espP = a[0];
        break;
      case "setHScale":
        s.hz = a[0] / 100;
        break;
      case "setLeading":
        s.lead = -a[0];
        break;
      case "setTextRise":
        s.rise = a[0];
        break;
      case "setTextRenderingMode":
        s.modo = a[0];
        break;
      case "moveText":
        linea(a[0], a[1]);
        break;
      case "setLeadingMoveText":
        s.lead = a[1];
        linea(a[0], a[1]);
        break;
      case "nextLine":
        linea(0, s.lead);
        break;
      case "showText":
      case "showSpacedText":
        escribir(a[0] || []);
        break;
      case "paintImageXObject":
      case "paintInlineImageXObject":
      case "paintImageMaskXObject":
        img++;
        break;
    }
  }
  return { lin, rel, txt, img };
}
// Tramo A→B dentro del rectángulo R (Liang-Barsky), o null si no lo toca
function pdfRecorta(ax, ay, bx, by, R) {
  const dx = bx - ax,
    dy = by - ay;
  let t0 = 0,
    t1 = 1;
  for (const [p, q] of [
    [-dx, ax - R[0]],
    [dx, R[2] - ax],
    [-dy, ay - R[1]],
    [dy, R[3] - ay]
  ]) {
    if (!p) {
      if (q < 0) return null;
      continue;
    }
    const r = q / p;
    if (p < 0) t0 = Math.max(t0, r);
    else t1 = Math.min(t1, r);
    if (t0 >= t1) return null;
  }
  return [ax + t0 * dx, ay + t0 * dy, ax + t1 * dx, ay + t1 * dy];
}

/* ---------- Rearmar los objetos ---------- */
// Dos puntos a menos de esto (mm de papel) son el mismo
const PDF_TOL = 0.02;
/* Líneas de trazos: AutoCAD las guarda como rayitas sueltas, una tras otra. Cinco o más en la misma recta y separadas
   por el mismo espacio (no mucho mayor que la rayita: si no, es un achurado de puntos) vuelven a ser una sola línea con su tipo de línea (trazos; trazo y punto), como en un DXF: así no
   se confunden con muros al buscar los ambientes */
function pdfTrazos(lin) {
  const out = [],
    largo = t => Math.hypot(t.p[2] - t.p[0], t.p[3] - t.p[1]),
    igual = (a, b) => Math.abs(a - b) <= Math.max(0.04, 0.12 * Math.max(a, b)),
    estilo = t => `${t.capa}|${t.col}|${t.g}`;
  for (let i = 0; i < lin.length; ) {
    const t0 = lin[i],
      p0 = t0.p;
    let j = i + 1,
      hueco = 0,
      ux = 0,
      uy = 0;
    if (p0.length === 4 && !t0.tr && i + 1 < lin.length) {
      // La dirección, del comienzo de la primera rayita al fin de la siguiente (una rayita puede ser un punto)
      const p1 = lin[i + 1].p,
        dx = p1[2] - p0[0],
        dy = p1[3] - p0[1],
        D = Math.hypot(dx, dy);
      if (p1.length === 4 && D > 0.05) {
        ux = dx / D;
        uy = dy / D;
        hueco = (p1[0] - p0[2]) * ux + (p1[1] - p0[3]) * uy;
        const enRecta = p =>
            [0, 2].every(k => Math.abs((p[k + 1] - p0[1]) * ux - (p[k] - p0[0]) * uy) < 0.03) &&
            (p[2] - p[0]) * ux + (p[3] - p[1]) * uy > -0.001,
          e0 = estilo(t0);
        if (hueco > 0.05 && hueco < 1 + 3 * Math.max(largo(t0), largo(lin[i + 1])) && enRecta(p0))
          while (j < lin.length) {
            const t = lin[j],
              a = lin[j - 1].p;
            if (t.p.length !== 4 || t.tr || estilo(t) !== e0 || !enRecta(t.p)) break;
            if (!igual((t.p[0] - a[2]) * ux + (t.p[1] - a[3]) * uy, hueco)) break;
            j++;
          }
      }
    }
    if (j - i >= 5) {
      // Trazo típico (el de los extremos puede ir cortado); trazo y punto si los del medio se alternan
      const a = largo(lin[i + 1]),
        b = largo(lin[i + 2]),
        fin = lin[j - 1].p;
      out.push({
        ...t0,
        p: [p0[0], p0[1], fin[2], fin[3]],
        tr: igual(a, b) ? [a, hueco] : [Math.max(a, b), hueco, Math.min(a, b), hueco]
      });
      i = j;
    } else {
      out.push(t0);
      i++;
    }
  }
  return out;
}
/* Une los tramos seguidos que continúan uno en otro (el PDF guarda cada curva o polilínea en tramos sueltos), si son de
   la misma capa, color, grosor y trazo */
function pdfUnir(lin) {
  const out = [];
  let u = null;
  const cerca = (a, b, c, d) => Math.abs(a - c) < PDF_TOL && Math.abs(b - d) < PDF_TOL;
  for (const t of lin) {
    const n = u ? u.p.length : 0;
    if (
      u &&
      n < 4000 &&
      u.capa === t.capa &&
      u.col === t.col &&
      u.g === t.g &&
      String(u.tr) === String(t.tr) &&
      cerca(u.p[n - 2], u.p[n - 1], t.p[0], t.p[1]) &&
      !cerca(u.p[0], u.p[1], u.p[n - 2], u.p[n - 1])
    ) {
      for (let j = 2; j < t.p.length; j++) u.p.push(t.p[j]);
    } else out.push((u = { ...t, p: t.p.slice() }));
  }
  // Sin puntos repetidos; un tramo sin largo (un punto) no se dibuja
  return out.flatMap(t => {
    const p = [t.p[0], t.p[1]];
    for (let j = 2; j < t.p.length; j += 2)
      if (!(Math.abs(t.p[j] - p[p.length - 2]) < 1e-4 && Math.abs(t.p[j + 1] - p[p.length - 1]) < 1e-4))
        p.push(t.p[j], t.p[j + 1]);
    return p.length >= 4 ? [{ ...t, p }] : [];
  });
}
// Centro y radio del círculo por tres puntos, o null si están en línea
function pdfCirculo(ax, ay, bx, by, cx, cy) {
  const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
  if (Math.abs(d) < 1e-9) return null;
  const a2 = ax * ax + ay * ay,
    b2 = bx * bx + by * by,
    c2 = cx * cx + cy * cy,
    x = (a2 * (by - cy) + b2 * (cy - ay) + c2 * (ay - by)) / d,
    y = (a2 * (cx - bx) + b2 * (ax - cx) + c2 * (bx - ax)) / d;
  return [x, y, Math.hypot(ax - x, ay - y)];
}
/* Parte una polilínea en sus tramos rectos y sus arcos: un arco son seis tramos o más que giran siempre hacia el mismo
   lado, cada uno menos de 30°, con todos los puntos a la misma distancia de un centro. Devuelve piezas
   { t: "pol", p, c } | { t: "arc", x, y, r, a0, a1 } (antihorario, en radianes) | { t: "cir", x, y, r } */
function pdfArcos(p) {
  const n = p.length / 2,
    out = [],
    cerr = n > 3 && Math.hypot(p[0] - p[2 * n - 2], p[1] - p[2 * n - 1]) < PDF_TOL,
    X = i => p[2 * i],
    Y = i => p[2 * i + 1];
  const giro = i => {
    const ux = X(i) - X(i - 1),
      uy = Y(i) - Y(i - 1),
      vx = X(i + 1) - X(i),
      vy = Y(i + 1) - Y(i);
    return Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
  };
  let ini = 0;
  const recta = (a, b, c) => {
    if (b > a) out.push({ t: "pol", p: p.slice(2 * a, 2 * b + 2), c: !!c });
  };
  for (let i = 1; i < n - 1; ) {
    const s = Math.sign(giro(i));
    let j = i;
    while (j < n - 1) {
      const g = giro(j) * s;
      if (!(g > 0.002 && g < 0.53)) break;
      j++;
    }
    // Puntos i − 1 … j: j − i + 1 tramos
    if (j - i + 1 >= 6) {
      const a = i - 1,
        k = j - a,
        c = pdfCirculo(
          X(a),
          Y(a),
          X(a + Math.round(k / 3)),
          Y(a + Math.round(k / 3)),
          X(a + Math.round((2 * k) / 3)),
          Y(a + Math.round((2 * k) / 3))
        );
      let ok = !!c && c[2] > 0.15 && c[2] < 2000;
      const tol = c ? Math.max(0.03, c[2] * 0.006) : 0;
      for (let q = a; ok && q <= j; q++) ok = Math.abs(Math.hypot(X(q) - c[0], Y(q) - c[1]) - c[2]) < tol;
      if (ok) {
        recta(ini, a);
        if (Math.hypot(X(a) - X(j), Y(a) - Y(j)) < PDF_TOL * 2) out.push({ t: "cir", x: c[0], y: c[1], r: c[2] });
        else {
          const g0 = Math.atan2(Y(a) - c[1], X(a) - c[0]),
            g1 = Math.atan2(Y(j) - c[1], X(j) - c[0]);
          out.push({ t: "arc", x: c[0], y: c[1], r: c[2], a0: s > 0 ? g0 : g1, a1: s > 0 ? g1 : g0 });
        }
        ini = j;
        i = j + 1;
        continue;
      }
    }
    i = Math.max(j, i + 1);
  }
  if (!out.length && cerr) return [{ t: "pol", p: p.slice(0, -2), c: true }];
  recta(ini, n - 1);
  return out;
}
/* Textos seguidos en el mismo renglón (algunos programas escriben letra por letra o palabra por palabra): un solo texto */
function pdfTextos(txt) {
  const out = [];
  for (const t of txt) {
    const u = out[out.length - 1];
    if (
      u &&
      u.capa === t.capa &&
      u.col === t.col &&
      Math.abs(u.h - t.h) < 0.02 * t.h &&
      Math.abs(u.rot - t.rot) < 0.01
    ) {
      const c = Math.cos(u.rot),
        s = Math.sin(u.rot),
        dx = t.x - u.x,
        dy = t.y - u.y,
        a = dx * c + dy * s - u.w,
        b = dy * c - dx * s;
      if (Math.abs(b) < 0.1 * t.h && a > -0.35 * t.h && a < 0.95 * t.h) {
        u.s += (a > 0.22 * t.h && !/\s$/.test(u.s) && !/^\s/.test(t.s) ? " " : "") + t.s;
        u.w += a + t.w;
        continue;
      }
    }
    out.push({ ...t });
  }
  return out.map(t => ({ ...t, s: t.s.replace(/\s+/g, " ").trim().slice(0, 500) })).filter(t => t.s);
}
