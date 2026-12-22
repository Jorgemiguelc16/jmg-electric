/* ALINEAR PISOS (editor de diseño)
   Pone el punto base de cada planta en el mismo punto del edificio, para que los pisos queden exactos uno encima del
   otro (vista 3D, montantes, «Copiar a otra planta»):
   - Automático: compara los puntos del plano de arquitectura de cada planta (extremos de líneas y centros: esquinas de
     columnas y muros, el contorno del lote) con los de la planta de referencia (el 1er piso) y busca el corrimiento
     con el que más puntos coinciden (votación de corrimientos y ajuste fino por mínimos cuadrados). La precisión es
     la del dibujo: se informa cuántos puntos coinciden y su error medio en milímetros.
   - A mano: piso por piso, clic en la misma esquina de una columna o un muro; solo vale un punto enganchado (extremo,
     punto medio, centro o cruce de dos líneas), aunque el enganche de la barra de estado esté apagado.
   - Comprobación: con los puntos base de ahora, cuántos puntos coinciden y cuánto se corre cada piso.
   Solo mueve los puntos base: no cambia el diseño ni el cálculo. */
let APS = null;
// Tolerancia para que dos puntos coincidan (m) y lo que se busca alrededor del corrimiento de ahora (m)
const APS_TOL = 0.01,
  APS_MAX = 1400;
// Puntos de la arquitectura dentro de la planta i: extremos (1) y centros (3) de las capas a la vista, sin repetidos
function apsPuntos(i) {
  const P = EPL.plantas[i],
    sn = PL_MOD && PL_MOD.snap;
  if (!P || !sn) return [];
  const oc = new Set(EPL.ocultas),
    q = APS_TOL / 10 / (EPL.f || 1),
    vistos = new Set(),
    r = [];
  for (let j = 0; j < sn.length; j += 3) {
    const t = sn[j + 2],
      x = sn[j],
      y = sn[j + 1];
    if ((t !== 1 && t !== 3) || x < P.x0 || x > P.x1 || y < P.y0 || y > P.y1) continue;
    if (oc.has(PL_MOD.snapC[j / 3]) || (typeof PL_BORR !== "undefined" && PL_BORR.has(PL_MOD.snapE[j / 3]))) continue;
    const k = Math.round(x / q) + "," + Math.round(y / q);
    if (vistos.has(k)) continue;
    vistos.add(k);
    r.push([x, y]);
  }
  return r;
}
// Rejilla de puntos para buscar el más cercano
function apsRejilla(A, c) {
  const G = new Map();
  A.forEach((p, i) => {
    const k = Math.floor(p[0] / c) + "," + Math.floor(p[1] / c);
    (G.get(k) || G.set(k, []).get(k)).push(i);
  });
  return (x, y, r) => {
    const cx = Math.floor(x / c),
      cy = Math.floor(y / c);
    let m = null,
      md = r;
    for (let a = cx - 1; a <= cx + 1; a++)
      for (let b = cy - 1; b <= cy + 1; b++)
        for (const i of G.get(a + "," + b) || []) {
          const d = Math.hypot(A[i][0] - x, A[i][1] - y);
          if (d < md) [m, md] = [i, d];
        }
    return m;
  };
}
/* Con el corrimiento t (B − t ≈ A): los puntos que coinciden a menos de tol, ajustando t con su promedio.
   Devuelve { t, n, rms, max, pares: [[iA, iB]…] } */
function apsEvaluar(A, B, t, tol, r0 = tol * 2, cerca = apsRejilla(A, r0)) {
  let T = t.slice(),
    pares = [];
  for (const r of [r0, tol * 2, tol, tol]) {
    pares = [];
    B.forEach((b, j) => {
      const i = cerca(b[0] - T[0], b[1] - T[1], r);
      if (i !== null) pares.push([i, j]);
    });
    if (!pares.length) break;
    T = [0, 1].map(k => pares.reduce((s, [i, j]) => s + B[j][k] - A[i][k], 0) / pares.length);
  }
  const e = pares.map(([i, j]) => Math.hypot(B[j][0] - T[0] - A[i][0], B[j][1] - T[1] - A[i][1]));
  return {
    t: T,
    n: pares.length,
    rms: e.length ? Math.sqrt(e.reduce((s, v) => s + v * v, 0) / e.length) : 0,
    max: e.length ? Math.max(...e) : 0,
    pares
  };
}
/* Corrimiento de B respecto de A (unidades del dibujo) cerca de prior (a menos de ven): votación de las diferencias
   entre puntos en una rejilla de celdas de 2·tol y ajuste fino de los mejores candidatos con todos los puntos.
   Devuelve el mejor { t, n, rms, max, pares } y n2, lo que logra el mejor corrimiento distinto (para ver si es claro) */
function apsDesp(A, B, prior, ven, tol) {
  if (!A.length || !B.length) return null;
  const mue = L => (L.length <= APS_MAX ? L : L.filter((p, i) => i % Math.ceil(L.length / APS_MAX) === 0)),
    a2 = mue(A),
    b2 = mue(B);
  let c = tol * 2,
    N = Math.ceil((2 * ven) / c) + 1;
  if (N > 2400) {
    c = (2 * ven) / 2400;
    N = 2401;
  }
  const V = new Int32Array(N * N);
  for (const b of b2) {
    const bx = b[0] - prior[0] + ven,
      by = b[1] - prior[1] + ven;
    for (const a of a2) {
      const x = Math.round((bx - a[0]) / c),
        y = Math.round((by - a[1]) / c);
      if (x >= 0 && y >= 0 && x < N && y < N) V[y * N + x]++;
    }
  }
  // Los mejores candidatos (las celdas con más votos)
  const top = [];
  for (let k = 0; k < V.length; k++) {
    const v = V[k];
    if (v < 2 || (top.length >= 12 && v <= top[top.length - 1][0])) continue;
    top.push([v, k]);
    top.sort((p, q) => q[0] - p[0]);
    if (top.length > 12) top.pop();
  }
  if (!top.length) return null;
  const r0 = Math.max(tol * 2, c),
    cerca = apsRejilla(A, r0),
    R = top
      .map(([, k]) => [prior[0] - ven + (k % N) * c, prior[1] - ven + Math.floor(k / N) * c])
      .map(t => apsEvaluar(A, B, t, tol, r0, cerca))
      .sort(
        (p, q) =>
          q.n - p.n || Math.hypot(...p.t.map((v, i) => v - prior[i])) - Math.hypot(...q.t.map((v, i) => v - prior[i]))
      );
  const m = R[0],
    otro = R.find(r => Math.hypot(r.t[0] - m.t[0], r.t[1] - m.t[1]) > tol * 5);
  return { ...m, n2: otro ? otro.n : 0 };
}
// Plantas por piso: la de referencia (la del piso más bajo sobre el terreno) primero
function apsOrden() {
  const P = EPL.plantas.map((p, i) => ({ i, piso: plPisoPlanta(p, i) })),
    o = q => (q.piso > 0 ? q.piso : q.piso === 0 ? 1e3 : 2e3);
  return P.sort((a, b) => o(a) - o(b) || a.i - b.i);
}
// Corrimiento de ahora de la planta j respecto de la i (por sus puntos base o, si no, por sus encuadres)
const apsAhora = (i, j) => dpDesp(i, j);
/* Alineación automática de todas las plantas con la de referencia: filas { i, n, rms, max, corre (m: cuánto se
   corre el piso con los puntos base de ahora), t, ok, estado } */
function apsCalcular() {
  const O = apsOrden(),
    ref = O[0],
    f = EPL.f || 1,
    tol = APS_TOL / f,
    A = apsPuntos(ref.i),
    P0 = EPL.plantas[ref.i],
    ven = Math.max(3 / f, 0.35 * Math.max(P0.x1 - P0.x0, P0.y1 - P0.y0));
  const filas = O.slice(1).map(q => {
    const base = { i: q.i, piso: q.piso };
    if (q.piso === ref.piso) return { ...base, estado: "mismo", ok: false };
    const B = apsPuntos(q.i),
      prior = apsAhora(ref.i, q.i),
      r = apsDesp(A, B, prior, ven, tol);
    if (!r || r.n < 4) return { ...base, estado: "sin", ok: false, n: r ? r.n : 0 };
    const ok = r.n >= 8 && r.n >= 1.6 * r.n2;
    return {
      ...base,
      ...r,
      ok,
      estado: ok ? "ok" : "dudoso",
      corre: Math.hypot(r.t[0] - prior[0], r.t[1] - prior[1]) * f
    };
  });
  return { ref: ref.i, A, filas };
}
// Aplica la alineación automática: el punto base de la referencia en un punto que coincide en todos los pisos
function apsAplicar(R) {
  const P = EPL.plantas,
    buenas = R.filas.filter(r => r.ok);
  if (!buenas.length) return 0;
  const P0 = P[R.ref];
  if (!dpTieneBase(P0)) {
    // Un punto que coincide en todos los pisos, en una esquina del edificio: el más cercano a la esquina de sus
    // ambientes (o, si no tiene, al centro de lo que coincide)
    const cuenta = new Map();
    buenas.forEach(r => r.pares.forEach(([i]) => cuenta.set(i, (cuenta.get(i) || 0) + 1)));
    const max = Math.max(...cuenta.values()),
      cand = [...cuenta.keys()].filter(i => cuenta.get(i) === max).map(i => R.A[i]),
      amb = apAreas().filter(a => dpPlantaEl(a) === R.ref),
      xs = amb.flatMap(a => a.pts.filter((v, k) => k % 2 === 0)),
      ys = amb.flatMap(a => a.pts.filter((v, k) => k % 2 === 1)),
      o = xs.length
        ? [Math.min(...xs), Math.min(...ys)]
        : [0, 1].map(k => cand.reduce((s, p) => s + p[k], 0) / cand.length),
      [x, y] = cand.reduce((m, p) =>
        Math.hypot(p[0] - o[0], p[1] - o[1]) < Math.hypot(m[0] - o[0], m[1] - o[1]) ? p : m
      );
    P0.bx = x;
    P0.by = y;
  }
  buenas.forEach(r => {
    P[r.i].bx = P0.bx + r.t[0];
    P[r.i].by = P0.by + r.t[1];
  });
  edCambio();
  return buenas.length;
}
// Comprobación con los puntos base de ahora: { i: { n, rms, corre } } de cada planta respecto de la referencia
function apsComprobar() {
  if (!EPL || EPL.plantas.length < 2 || !PL_MOD) return null;
  const R = apsCalcular(),
    f = EPL.f || 1,
    out = {};
  R.filas.forEach(r => {
    if (r.estado === "ok" || r.estado === "dudoso") out[r.i] = { n: r.n, rms: r.rms * f, corre: r.corre, ok: r.ok };
  });
  return out;
}
/* ---------- Ventana ---------- */
const apsMm = v => (v < 0.0005 ? "0 mm" : v < 0.1 ? `${fmt(v * 1000, 1)} mm` : `${fmt(v * 100, 1)} cm`);
const APS_VW = ventanaMovil(document.querySelector("#apsDlg .vw"), "jmg-electric-alinear-pisos", {
  w: 760,
  h: 560,
  minW: 520,
  minH: 300
});
function apsAbrir() {
  if (!EPL || EPL.plantas.length < 2) return toast("Encuadre al menos dos plantas (Inicio › Encuadrar planta)");
  if (!PL_MOD) return toast("Abra el plano de arquitectura para alinear los pisos");
  if ($("apsDlg").hidden) {
    $("apsDlg").hidden = false;
    APS_VW.abrir();
  }
  vwFondo();
  apsRender();
}
function apsCerrar() {
  $("apsDlg").hidden = true;
  vwFondo();
}
function apsRender() {
  const R = (APS = { ...(APS || {}), R: apsCalcular() }).R,
    P = EPL.plantas,
    f = EPL.f || 1,
    est = {
      ok: "✔ Exacto",
      dudoso: "Dudoso: hay otro corrimiento casi igual de bueno (por ejemplo, ejes que se repiten). Márquelo a mano",
      sin: "No se encontraron puntos comunes. Márquelo a mano",
      mismo: "Del mismo piso que la referencia: no se alinea"
    },
    fila = r =>
      `<tr class="aps-${r.estado}"><td>${esc(P[r.i].n || "")}</td><td class="n">${r.n ?? "—"}</td><td class="n">${r.estado === "ok" || r.estado === "dudoso" ? apsMm(r.rms * f) : "—"}</td><td class="n">${r.corre !== undefined ? apsMm(r.corre) : "—"}</td><td>${est[r.estado]}</td></tr>`,
    buenas = R.filas.filter(r => r.ok).length;
  $("apsLista").innerHTML =
    `<p class="pl-nota">Referencia: <b>${esc(P[R.ref].n || "")}</b> (${R.A.length} puntos del plano de arquitectura). Se busca, en cada planta, el corrimiento con el que coinciden más esquinas de columnas y muros; la precisión es la del dibujo.</p>` +
    `<table class="aps-t"><thead><tr><th>Planta</th><th class="n">Puntos que coinciden</th><th class="n">Error medio</th><th class="n">Corrido ahora</th><th>Resultado</th></tr></thead><tbody>${R.filas.map(fila).join("")}</tbody></table>` +
    `<p class="pl-nota">«Corrido ahora»: cuánto queda desplazado cada piso con los puntos base de ahora (o, si no los tiene, con las esquinas de los encuadres). Solo cambian los puntos base: el diseño y el cálculo no cambian.</p>`;
  $("apsDlg").querySelector('[data-aps="aplicar"]').disabled = !buenas;
}
/* ---------- A mano: piso por piso, un punto enganchado ---------- */
// Punto exacto del plano cerca de p (dibujo): un extremo, punto medio o centro; si no, el cruce de dos líneas
function apsPuntoExacto(x, y) {
  if (!PL_MOD || !PL_IDX) return null;
  const r = (14 * plDpr()) / PLV.s,
    sn = PL_MOD.snap,
    I = PL_IDX,
    oc = new Set(EPL.ocultas),
    n = Math.min(40, Math.ceil(r / I.tam)),
    ci = Math.floor((x - I.x0) / I.tam),
    cj = Math.floor((y - I.y0) / I.tam);
  let m = null,
    md = r;
  for (let a = ci - n; a <= ci + n; a++)
    for (let b = cj - n; b <= cj + n; b++)
      for (const i of I.pts.get(a + "," + b) || []) {
        if (sn[i + 2] > 3 || oc.has(PL_MOD.snapC[i / 3]) || PL_BORR.has(PL_MOD.snapE[i / 3])) continue;
        const d = Math.hypot(sn[i] - x, sn[i + 1] - y) + (sn[i + 2] === 1 ? 0 : r * 0.15);
        if (d < md) [m, md] = [[sn[i], sn[i + 1], sn[i + 2]], d];
      }
  if (m) return m;
  const s = plSegmentos(x, y, r).slice(0, 160);
  for (let i = 0; i < s.length; i++)
    for (let j = i + 1; j < s.length; j++) {
      const c = plCruce(s[i], s[j]);
      if (!c) continue;
      const d = Math.hypot(c[0] - x, c[1] - y);
      if (d < md) [m, md] = [[c[0], c[1], 7], d];
    }
  return m;
}
function apsManual() {
  apsCerrar();
  // Se marca en el plano 2D
  if (P3_ON) p3Modo(false);
  if (DS_SEL) DS_SEL.clear();
  APS = { ...(APS || {}), O: apsOrden().filter((q, k, L) => k === 0 || q.piso !== L[0].piso), k: 0, pts: [] };
  // Para ver el punto enganchado mientras se mueve el cursor
  if (!$("plSnap").checked) {
    $("plSnap").checked = true;
    $("plSnap").dispatchEvent(new Event("change", { bubbles: true }));
  }
  plHerr("pbase");
  apsPaso();
}
function apsPaso() {
  const { O, k } = APS,
    P = EPL.plantas[O[k].i],
    m = (P.x1 - P.x0) * 0.03;
  plVer(P.x0 - m, P.y0 - m, P.x1 + m, P.y1 + m);
  plOrden(
    `<b>Alinear pisos</b> · ${esc(P.n || "")} (${k + 1} de ${O.length}): ${k ? "clic en la <b>misma</b> esquina" : "clic en una esquina de una columna o un muro que suba por todos los pisos"}; solo vale un punto enganchado · <span class="pl-k">Esc</span> para salir`
  );
}
// Clic de la herramienta: p es el punto (con el enganche de la barra, si lo hubo)
function apsClic(p) {
  const { O, k } = APS,
    e = PLH.eng && PLH.eng[2] <= 3 ? PLH.eng : PLH.eng && PLH.eng[2] === 7 ? PLH.eng : apsPuntoExacto(p[0], p[1]);
  if (!e) return toast("Haga clic justo en una esquina o en el cruce de dos líneas: el punto debe engancharse");
  if (dpPlantaDe(e[0], e[1]) !== O[k].i) return toast(`El punto debe estar dentro de ${EPL.plantas[O[k].i].n}`);
  APS.pts.push([e[0], e[1]]);
  if (k + 1 < O.length) {
    APS.k++;
    return apsPaso();
  }
  O.forEach((q, j) => {
    EPL.plantas[q.i].bx = APS.pts[j][0];
    EPL.plantas[q.i].by = APS.pts[j][1];
  });
  plHerr(null);
  edCambio();
  // Comprobación: cuántos puntos del plano coinciden con estos puntos base
  const f = EPL.f || 1,
    tol = APS_TOL / f,
    A = apsPuntos(O[0].i),
    res = O.slice(1).map(q => {
      const r = apsEvaluar(A, apsPuntos(q.i), apsAhora(O[0].i, q.i), tol);
      return { q, r, corre: Math.hypot(...r.t.map((v, j) => v - apsAhora(O[0].i, q.i)[j])) * f };
    }),
    malos = res.filter(x => x.r.n < 8 || x.corre > 0.005);
  toast(
    malos.length
      ? `Puntos base puestos. Revise ${malos.map(x => EPL.plantas[x.q.i].n).join(", ")}: ${malos.map(x => (x.r.n < 8 ? "pocos puntos coinciden" : `el plano coincide mejor corrido ${apsMm(x.corre)}`)).join("; ")}`
      : `Pisos alineados: en cada piso coinciden ${Math.min(...res.map(x => x.r.n))} o más puntos del plano, con error medio ${apsMm(Math.max(...res.map(x => x.r.rms)) * f)}`
  );
}
/* ---------- Eventos ---------- */
$("apsDlg").addEventListener("click", e => {
  if (e.target.id === "apsDlg") return apsCerrar();
  const b = e.target.closest("[data-aps]");
  if (!b) return;
  const a = b.dataset.aps;
  if (a === "max") return APS_VW.maximizar();
  if (a === "cerrar") return apsCerrar();
  if (a === "manual") return apsManual();
  if (a === "aplicar") {
    const n = apsAplicar(APS.R);
    apsCerrar();
    toast(
      n
        ? `${n} planta${n > 1 ? "s" : ""} alineada${n > 1 ? "s" : ""} con ${EPL.plantas[APS.R.ref].n}: los puntos base quedan en el mismo punto del edificio`
        : "No hay plantas con resultado exacto para aplicar"
    );
  }
});
$("apsDlg").addEventListener("keydown", e => {
  if (e.key === "Escape") {
    e.preventDefault();
    apsCerrar();
  }
  e.stopPropagation();
});
