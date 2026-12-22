/* PUERTAS, VENTANAS Y PORTONES (editor de diseño)
   Aberturas de la arquitectura para que la vista 3D se vea como la obra (Vista › 3D › Puertas y ventanas, y en la
   cinta del 3D, Mostrar): se marcan con dos clics sobre el muro
   (con enganche), se escriben con su ancho o se toman del plano: las puertas por el arco de su hoja y las ventanas
   por sus líneas en la capa de ventanas (abVentanasPlano). Se guardan con
   el plano (EPL.abs), aparte del diseño eléctrico: no entran en el cálculo, las láminas, el metrado ni el DXF. En el
   plano 2D se ven como una marca suave; un clic en ella (o en el 3D) abre su ficha para cambiar el tipo o las
   medidas. Las medidas de cada tipo son un criterio de dibujo, editable (EPL.abC). El 3D está en
   js/editor/ambientes/aberturas-3d.js. */
// Tipos: nombre, nombre corto, ancho, alto (0: hasta el techo) y alféizar en metros (criterio de dibujo)
const AB_TIPOS = {
  p1: { n: "Puerta de una hoja", c: "Puerta", w: 0.9, h: 2.1, z: 0 },
  p2: { n: "Puerta de dos hojas", c: "Puerta 2H", w: 1.6, h: 2.1, z: 0 },
  pc: { n: "Puerta corrediza", c: "Corrediza", w: 1.8, h: 2.1, z: 0 },
  pv: { n: "Puerta o mampara de vidrio", c: "Mampara", w: 1.2, h: 2.1, z: 0 },
  pg: { n: "Portón de garaje", c: "Portón", w: 2.8, h: 2.4, z: 0 },
  v: { n: "Ventana", c: "Ventana", w: 1.5, h: 1.2, z: 0.9 },
  vb: { n: "Ventana alta (baño)", c: "V. alta", w: 0.6, h: 0.4, z: 1.8 },
  vp: { n: "Ventanal de piso a techo", c: "Ventanal", w: 2.0, h: 0, z: 0 }
};
// Tipo elegido, abertura elegida y pestaña de la ventana (muros y columnas, o puertas y ventanas)
const AB = { t: "p1", sel: null, tab: "muros" };
const abLista = () => (EPL && Array.isArray(EPL.abs) ? EPL.abs : []);
// Medidas del tipo: las del proyecto (si se cambiaron) o las de la tabla
function abMed(t) {
  const b = AB_TIPOS[t] || AB_TIPOS.p1,
    c = (EPL && EPL.abC && EPL.abC[t]) || {};
  return { ...b, ...c };
}
// Alto y alféizar de una abertura (los suyos o los de su tipo); ancho en metros
const abAlto = o => (Number.isFinite(o.h) ? o.h : abMed(o.t).h),
  abAlf = o => (Number.isFinite(o.z) ? o.z : abMed(o.t).z),
  abAncho = o => Math.hypot(o.x1 - o.x0, o.y1 - o.y0) * (EPL.f || 1);
// s: hacia qué lado abre la hoja (+1: a la izquierda de a→b; −1: a la derecha); sin s, hacia el ambiente
function abNueva(t, a, b, s) {
  if (!Array.isArray(EPL.abs)) EPL.abs = [];
  const o = {
    id: "ab" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    t,
    x0: a[0],
    y0: a[1],
    x1: b[0],
    y1: b[1],
    ...(s ? { s } : {})
  };
  EPL.abs.push(o);
  return o;
}
/* ---------- Herramienta: dos clics sobre el muro ---------- */
function abDibujar(t) {
  if (!PL_MOD || !EPL) return toast("Abra el plano de arquitectura para marcar puertas y ventanas");
  if (t) AB.t = t;
  if (typeof P3_ON !== "undefined" && P3_ON) p3Modo(false);
  abCerrar();
  plHerr("abert");
}
function abOrden(n) {
  const m = abMed(AB.t);
  return n
    ? `Designe el otro extremo · o escriba el ancho (${fmt(m.w, 2)} m)`
    : `Designe un extremo de la abertura sobre el muro (${esc(m.n.toLowerCase())}; para otro tipo: Puertas y ventanas)`;
}
// Segundo punto: la abertura queda marcada y la herramienta sigue para la siguiente
function abPunto(a, b) {
  PLH.pts = [];
  if (Math.hypot(b[0] - a[0], b[1] - a[1]) * (EPL.f || 1) < 0.2) {
    toast("La abertura debe medir al menos 0.20 m");
    return plOrden();
  }
  const o = abNueva(AB.t, a, b);
  edCambio();
  plOrden();
  plSobreDibujar();
  toast(`${abMed(o.t).n}: ${fmt(abAncho(o), 2)} m de ancho · se ve en la vista 3D`);
}
/* ---------- Marca en el plano 2D ---------- */
function abDib(g, d) {
  const L = abLista();
  if (!L.length) return;
  const col = PL_OSCURO ? "rgba(110,205,200," : "rgba(24,128,124,";
  g.save();
  g.lineCap = "butt";
  L.forEach(o => {
    const [X0, Y0] = plAPant(o.x0, o.y0),
      [X1, Y1] = plAPant(o.x1, o.y1),
      l = Math.hypot(X1 - X0, Y1 - Y0);
    if (l < 1) return;
    const sel = AB.sel === o.id,
      nx = (-(Y1 - Y0) / l) * 5 * d,
      ny = ((X1 - X0) / l) * 5 * d;
    g.strokeStyle = col + (sel ? ".75)" : ".32)");
    g.lineWidth = (sel ? 7 : 5) * d;
    g.beginPath();
    g.moveTo(X0, Y0);
    g.lineTo(X1, Y1);
    g.stroke();
    g.strokeStyle = col + ".8)";
    g.lineWidth = 1.2 * d;
    g.beginPath();
    [
      [X0, Y0],
      [X1, Y1]
    ].forEach(([x, y]) => {
      g.moveTo(x - nx, y - ny);
      g.lineTo(x + nx, y + ny);
    });
    g.stroke();
    if (l > 46 * d) {
      g.font = `600 ${10 * d}px "IBM Plex Sans", Arial, sans-serif`;
      g.fillStyle = col + ".95)";
      g.textAlign = "center";
      g.textBaseline = "bottom";
      g.fillText(`${abMed(o.t).c} ${fmt(abAncho(o), 2)}`, (X0 + X1) / 2 + nx * 1.4, (Y0 + Y1) / 2 + ny * 1.4);
    }
  });
  g.restore();
}
// Abertura bajo el punto p (dibujo), a menos de r
function abHit(p, r) {
  let m = null,
    dm = r;
  abLista().forEach(o => {
    const dx = o.x1 - o.x0,
      dy = o.y1 - o.y0,
      l2 = dx * dx + dy * dy || 1,
      t = Math.max(0, Math.min(1, ((p[0] - o.x0) * dx + (p[1] - o.y0) * dy) / l2)),
      g = Math.hypot(p[0] - o.x0 - dx * t, p[1] - o.y0 - dy * t);
    if (g < dm) {
      dm = g;
      m = o;
    }
  });
  return m;
}
// Lado del punto p respecto de la línea a→b: +1 a la izquierda, −1 a la derecha
const abLado = (a, b, p) => ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0 ? 1 : -1);
/* ---------- Puertas del plano: el arco de la hoja (con su lado cerrado) se vuelve una abertura ---------- */
function abDelPlano() {
  if (typeof PL_MOD === "undefined" || !PL_MOD || !Array.isArray(PL_MOD.trazos)) return [];
  const f = EPL.f || 1,
    P = [];
  PL_MOD.trazos.filter(dpEsBarrido).forEach(t => {
    const c = dpRadiosCerrada(t);
    if (!c.length) return;
    const [hx, hy, ex, ey] = c[0],
      r = Math.hypot(ex - hx, ey - hy) * f,
      // El otro radio del arco: la hoja abierta, del lado al que abre
      q = dpRadiosPuerta(t),
      ab = q[2] === ex && q[3] === ey ? [q[4], q[5]] : [q[2], q[3]];
    if (r < 0.35 || r > 1.6) return;
    P.push({ h: [hx, hy], e: [ex, ey], o: ab });
  });
  // Dos hojas que cierran en el mismo punto: una puerta de dos hojas, de bisagra a bisagra
  const tol = 0.06 / f,
    usada = new Set(),
    R = [];
  P.forEach((a, i) => {
    if (usada.has(i)) return;
    const j = P.findIndex((b, k) => k > i && !usada.has(k) && Math.hypot(a.e[0] - b.e[0], a.e[1] - b.e[1]) < tol);
    if (j >= 0) {
      usada.add(j);
      R.push({ t: "p2", a: a.h, b: P[j].h, s: abLado(a.h, P[j].h, a.o) });
    } else R.push({ t: "p1", a: a.h, b: a.e, s: abLado(a.h, a.e, a.o) });
  });
  R.push(...abVentanasPlano());
  // Sin las que ya están marcadas
  const r0 = 0.12 / f;
  return R.filter(n => {
    const m = [(n.a[0] + n.b[0]) / 2, (n.a[1] + n.b[1]) / 2];
    return !abHit(m, r0);
  });
}
/* Ventanas del plano: en su capa (por el nombre: ventana, window, vidrio…, o la elegida en la ventana), las líneas
   paralelas dentro del muro (sus caras y el vidrio) son una ventana de punta a punta, por el eje del muro. Las
   angostas de los baños, ventana alta */
const AB_VENT = /ventan|window|glaz|vidri|mampar|\bvent\b/i;
const abEsCapaV = (capa, bl) => (EPL.abV ? capa === EPL.abV : AB_VENT.test(capa || "") || AB_VENT.test(bl || ""));
function abVentanasPlano() {
  const f = EPL.f || 1,
    X = new Set(EPL.capX || []),
    S = [];
  PL_MOD.trazos.forEach(t => {
    if (!Array.isArray(t.p) || t.p.length < 4 || /ARC|CIRCLE|DIMENSION|TEXT/.test(t.ent || "")) return;
    if (X.has(t.capa) || (typeof PL_BORR !== "undefined" && PL_BORR.has(t.e))) return;
    if (!abEsCapaV(t.capa, t.bl) || (!EPL.abV && DP_PUERTA.test(t.capa || ""))) return;
    const n = t.p.length / 2,
      m = t.c ? n : n - 1;
    for (let i = 0; i < m; i++) {
      const j = (i + 1) % n,
        a = [t.p[2 * i], t.p[2 * i + 1]],
        b = [t.p[2 * j], t.p[2 * j + 1]],
        L = Math.hypot(b[0] - a[0], b[1] - a[1]) * f;
      if (L >= 0.3 && L <= 8) S.push({ a, b, L });
    }
  });
  // De la más larga a la más corta: cada una junta a sus paralelas cercanas (a menos de 0.45 m, casi del mismo largo)
  S.sort((x, y) => y.L - x.L);
  const usada = S.map(() => false),
    tolD = 0.45 / f,
    R = [];
  S.forEach((s, i) => {
    if (usada[i]) return;
    usada[i] = true;
    const l = s.L / f,
      d = [(s.b[0] - s.a[0]) / l, (s.b[1] - s.a[1]) / l],
      nr = [-d[1], d[0]],
      pr = q => (q[0] - s.a[0]) * d[0] + (q[1] - s.a[1]) * d[1],
      of = q => (q[0] - s.a[0]) * nr[0] + (q[1] - s.a[1]) * nr[1],
      offs = [0];
    S.forEach((o, k) => {
      if (usada[k]) return;
      const e = [(o.b[0] - o.a[0]) / (o.L / f), (o.b[1] - o.a[1]) / (o.L / f)];
      if (Math.abs(e[0] * d[1] - e[1] * d[0]) > 0.035) return;
      const [oa, ob] = [of(o.a), of(o.b)];
      if (Math.abs(oa) > tolD || Math.abs(ob) > tolD) return;
      const [p0, p1] = [pr(o.a), pr(o.b)].sort((x, y) => x - y);
      if (Math.min(p1, l) - Math.max(p0, 0) < 0.7 * (p1 - p0)) return;
      usada[k] = true;
      offs.push((oa + ob) / 2);
    });
    if (offs.length < 2) return;
    const om = (Math.min(...offs) + Math.max(...offs)) / 2,
      P = u => [s.a[0] + d[0] * u + nr[0] * om, s.a[1] + d[1] * u + nr[1] * om],
      c = P(l / 2),
      // El ambiente a cada lado del muro: en un baño, la angosta es ventana alta
      bano =
        s.L <= 1 &&
        [1, -1].some(sg => abAmbienteEn([c[0] + nr[0] * sg * (0.4 / f), c[1] + nr[1] * sg * (0.4 / f)]) === "bano");
    R.push({ t: bano ? "vb" : "v", a: P(0), b: P(l) });
  });
  return R;
}
// Tipo de ambiente del área que contiene el punto p (dibujo), o ""
function abAmbienteEn(p) {
  const A = typeof apAreas === "function" ? apAreas() : [];
  for (const a of A) {
    const c = dsCurva(a);
    let dentro = false;
    for (let i = 0, j = c.length - 2; i + 1 < c.length; j = i, i += 2)
      if (
        c[i + 1] > p[1] !== c[j + 1] > p[1] &&
        p[0] < ((c[j] - c[i]) * (p[1] - c[i + 1])) / (c[j + 1] - c[i + 1]) + c[i]
      )
        dentro = !dentro;
    if (dentro && a.ar) return a.ar.amb || "";
  }
  return "";
}
function abUsarPlano() {
  const N = abDelPlano();
  if (!N.length)
    return toast(
      "No hay puertas ni ventanas del plano sin marcar (puertas: el arco de su hoja; ventanas: sus líneas en la capa de ventanas)"
    );
  N.forEach(n => abNueva(n.t, n.a, n.b, n.s));
  edCambio();
  abRender();
  const np = N.filter(n => abEsPuertaT(n.t)).length,
    nv = N.length - np,
    s = (k, a, b) => `${k} ${k === 1 ? a : b}`;
  toast(
    `Del plano: ${[np && s(np, "puerta", "puertas"), nv && s(nv, "ventana", "ventanas")].filter(Boolean).join(" y ")}. Se pueden cambiar con un clic`
  );
}
const abEsPuertaT = t => /^p/.test(t);
// Capas del plano para elegir la de ventanas (las que tienen líneas)
function abCapasPlano() {
  const C = new Map();
  (PL_MOD.trazos || []).forEach(t => t.capa && t.k === "l" && C.set(t.capa, (C.get(t.capa) || 0) + 1));
  return [...C.keys()].sort((a, b) => a.localeCompare(b));
}
/* ---------- Ventana «Puertas y ventanas»: la elegida y los tipos ---------- */
// Se mueve, se agranda y se maximiza como las demás ventanas (js/ventanas/ventana.js)
const AB_VW = ventanaMovil(document.querySelector("#abDlg .vw"), "jmg-electric-muros-puertas", {
  w: 820,
  h: 640,
  minW: 560,
  minH: 360
});
function abAbrir(id, tab) {
  if (!PL_MOD || !EPL) return toast("Abra el plano de arquitectura para marcar puertas y ventanas");
  AB.sel = id || null;
  if (tab || id) AB.tab = tab || "puertas";
  if ($("abDlg").hidden) {
    $("abDlg").hidden = false;
    AB_VW.abrir();
  }
  vwFondo();
  abRender();
  plSobreDibujar();
}
function abCerrar() {
  if ($("abDlg").hidden) return;
  $("abDlg").hidden = true;
  AB.sel = null;
  vwFondo();
  plSobreDibujar();
}
const abNum = v => (Number.isFinite(v) ? fmt(v, 2).replace(",", ".") : "");
function abFichaHtml(o, x) {
  const m = abMed(o.t),
    alto = abAlto(o);
  return `<div class="ab-ficha"><label>Tipo <select data-${x}="t">${Object.entries(AB_TIPOS)
    .map(([k, v]) => `<option value="${k}"${k === o.t ? " selected" : ""}>${esc(v.n)}</option>`)
    .join(
      ""
    )}</select></label><label>Ancho (m) <input type="number" step="0.05" min="0.2" data-${x}="w" value="${abNum(abAncho(o))}"></label><label>Alto (m) <input type="number" step="0.05" min="0" data-${x}="h" value="${alto > 0 ? abNum(alto) : ""}" placeholder="techo" title="0: hasta el techo"></label><label>Alféizar (m) <input type="number" step="0.05" min="0" data-${x}="z" value="${abNum(abAlf(o))}"></label>${Number.isFinite(o.h) || Number.isFinite(o.z) ? `<button type="button" class="btn sm sec" data-${x}="tipo" title="Alto ${abNum(m.h) || "hasta el techo"} y alféizar ${abNum(m.z)} m">Medidas del tipo</button>` : ""}<button type="button" class="btn sm sec" data-${x}="borrar">Borrar</button></div>`;
}
function abRender() {
  const L = abLista(),
    o = AB.sel && L.find(q => q.id === AB.sel),
    D = abDelPlano(),
    nP = D.filter(n => abEsPuertaT(n.t)).length,
    nV = D.length - nP,
    capas = abCapasPlano(),
    filas = Object.entries(AB_TIPOS)
      .map(([k, v]) => {
        const m = abMed(k),
          n = L.filter(q => q.t === k).length;
        return `<tr><td><label class="chk"><input type="radio" name="abTipo" value="${k}"${k === AB.t ? " checked" : ""}> ${esc(v.n)}</label></td><td><input type="number" step="0.05" min="0.2" data-abc="${k}|w" value="${abNum(m.w)}"></td><td><input type="number" step="0.05" min="0" data-abc="${k}|h" value="${m.h > 0 ? abNum(m.h) : ""}" placeholder="techo" title="0: hasta el techo"></td><td><input type="number" step="0.05" min="0" data-abc="${k}|z" value="${abNum(m.z)}"></td><td class="n">${n || ""}</td></tr>`;
      })
      .join("");
  const nM = m3Lista().length,
    pes = (k, n, c) =>
      `<button type="button" class="ab-pes${AB.tab === k ? " on" : ""}" data-abt="${k}" role="tab" aria-selected="${AB.tab === k}">${n}${c ? ` <em>${c}</em>` : ""}</button>`;
  $("abDlg").querySelector('[data-ab="dibujar"]').textContent =
    AB.tab === "muros" ? "Dibujar muros" : "Marcar en el plano";
  $("abLista").innerHTML =
    `<div class="ab-pestanas" role="tablist">${pes("muros", "Muros y columnas", nM)}${pes("puertas", "Puertas y ventanas", L.length)}</div>` +
    (AB.tab === "muros" ? m3Html() : abPuertasHtml(o, D, nP, nV, capas, filas));
}
function abPuertasHtml(o, D, nP, nV, capas, filas) {
  const L = abLista();
  return (
    (o
      ? `<p class="pl-nota"><b>Elegida:</b> ${esc(abMed(o.t).n)} de ${fmt(abAncho(o), 2)} m</p>${abFichaHtml(o, "abf")}`
      : "") +
    `<p class="pl-nota">Elija el tipo y marque sus dos extremos sobre el muro (con enganche), o escriba el ancho después del primer clic. Las medidas son un criterio de dibujo, para la vista 3D: se pueden cambiar.</p><table class="ab-tabla"><thead><tr><th>Tipo</th><th>Ancho (m)</th><th>Alto (m)</th><th>Alféizar (m)</th><th class="n">En el plano</th></tr></thead><tbody>${filas}</tbody></table><div class="ab-acc"><button type="button" class="btn sm sec" data-ab="plano"${D.length ? "" : " disabled"} title="Puertas: el arco de su hoja. Ventanas: sus líneas en la capa de ventanas">Tomar del plano${D.length ? ` (${nP} puerta${nP === 1 ? "" : "s"}, ${nV} ventana${nV === 1 ? "" : "s"})` : ": nada nuevo"}</button><label class="chk" title="La capa donde el plano tiene dibujadas las ventanas">Ventanas en la capa <select data-ab="capaV"><option value="">Automática (por el nombre)</option>${capas.map(c => `<option value="${esc(c)}"${c === EPL.abV ? " selected" : ""}>${esc(c)}</option>`).join("")}</select></label><button type="button" class="btn sm sec" data-ab="todas"${L.length ? "" : " disabled"}>Quitar todas${L.length ? ` (${L.length})` : ""}</button></div>`
  );
}
// Cambio de una abertura desde su ficha (ventana o vista 3D): tipo, ancho (desde el centro), alto, alféizar
function abCambiar(id, campo, valor) {
  const o = abLista().find(q => q.id === id);
  if (!o) return;
  if (campo === "borrar") {
    EPL.abs = abLista().filter(q => q !== o);
    if (AB.sel === id) AB.sel = null;
  } else if (campo === "tipo") {
    delete o.h;
    delete o.z;
  } else if (campo === "t") {
    o.t = AB_TIPOS[valor] ? valor : o.t;
    delete o.h;
    delete o.z;
  } else {
    // El alto vacío: hasta el techo
    const v = campo === "h" && !String(valor).trim() ? 0 : parseFloat(String(valor).replace(",", "."));
    if (!Number.isFinite(v) || v < 0) return toast("Escriba una medida en metros");
    if (campo === "w") {
      if (v < 0.2) return toast("El ancho debe ser de al menos 0.20 m");
      const c = [(o.x0 + o.x1) / 2, (o.y0 + o.y1) / 2],
        l = Math.hypot(o.x1 - o.x0, o.y1 - o.y0) || 1,
        k = v / (EPL.f || 1) / l / 2;
      [o.x0, o.y0, o.x1, o.y1] = [
        c[0] - (o.x1 - o.x0) * k,
        c[1] - (o.y1 - o.y0) * k,
        c[0] + (o.x1 - o.x0) * k,
        c[1] + (o.y1 - o.y0) * k
      ];
    } else if (campo === "h" || campo === "z") o[campo] = Math.round(v * 1000) / 1000;
  }
  edCambio();
  if (!$("abDlg").hidden) abRender();
  plSobreDibujar();
}
$("abDlg").addEventListener("click", e => {
  const b = e.target.closest("[data-ab], [data-abf], [data-m3f], [data-abt], [data-m3modo]");
  if (!b || b.tagName === "INPUT" || b.tagName === "SELECT") return;
  if (b.dataset.abt) {
    AB.tab = b.dataset.abt;
    return abRender();
  }
  // Columna o un tipo de muro: se dibuja en el plano, con sus opciones en Propiedades
  if (b.dataset.m3modo) {
    m3Modo(b.dataset.m3modo);
    return m3Dibujar(M3.t);
  }
  if (b.dataset.abf) return abCambiar(AB.sel, b.dataset.abf);
  if (b.dataset.m3f) return m3Cambiar(AB.sel, b.dataset.m3f);
  const a = b.dataset.ab;
  // Muros del 3D (js/editor/ambientes/muros-3d.js)
  if (a === "m3mas" || a === "m3menos" || a === "m3col") return m3Dibujar({ m3mas: "+", m3menos: "-", m3col: "c" }[a]);
  if (a === "m3todas" && confirm(`¿Borrar los ${m3Lista().length} muros y columnas del 3D? (se puede deshacer)`)) {
    EPL.m3 = [];
    AB.sel = null;
    edCambio();
    abRender();
    return plSobreDibujar();
  }
  if (a === "cerrar") return abCerrar();
  if (a === "max") return AB_VW.maximizar();
  if (a === "dibujar") return AB.tab === "muros" ? m3Dibujar(M3.t === "c" ? "c" : "+") : abDibujar();
  if (a === "plano") return abUsarPlano();
  if (a === "todas" && confirm(`¿Quitar las ${abLista().length} puertas y ventanas marcadas? (se puede deshacer)`)) {
    EPL.abs = [];
    AB.sel = null;
    edCambio();
    abRender();
    plSobreDibujar();
  }
});
$("abDlg").addEventListener("change", e => {
  const t = e.target;
  if (t.name === "abTipo") return (AB.t = t.value);
  if (t.dataset.ab === "capaV") {
    if (t.value) EPL.abV = t.value;
    else delete EPL.abV;
    edCambio();
    return abRender();
  }
  if (t.dataset.abf) return abCambiar(AB.sel, t.dataset.abf, t.value);
  if (t.dataset.m3f) return m3Cambiar(AB.sel, t.dataset.m3f, t.value);
  if (t.dataset.ab === "murosDe") {
    P3.muros = t.value;
    abRender();
    return typeof p3Cambio === "function" && p3Cambio();
  }
  if (/^m3/.test(t.dataset.ab || "")) return m3Opcion(t.dataset.ab, t);
  if (t.dataset.abc) {
    const [k, c] = t.dataset.abc.split("|"),
      v = c === "h" && !t.value.trim() ? 0 : parseFloat(t.value.replace(",", "."));
    if (!Number.isFinite(v) || v < 0) return abRender();
    EPL.abC = EPL.abC || {};
    EPL.abC[k] = { ...(EPL.abC[k] || {}), [c]: Math.round(v * 1000) / 1000 };
    edCambio();
  }
});
$("abDlg").addEventListener("keydown", e => {
  if (e.key === "Escape") {
    e.stopPropagation();
    abCerrar();
  }
});
