/* ZONAS ESPECIALES: ASCENSOR, ESCALERA Y DUCTO (editor de diseño)
   Una zona especial es un área marcada (como la de un ambiente) que dice lo que es:
   · Ascensor (ar.zona "asc") y ducto (ar.zona "duc"): huecos que atraviesan todos los pisos. No son ambientes (no
     tienen tipo de ambiente: el diseño automático no les pone salidas ni entran en el cálculo de iluminación). En el
     3D salen con sus muros, el hueco en cada losa y, en el ascensor, la puerta en cada piso y la cabina abajo
     (js/editor/ambientes/zonas-3d.js).
   · Escalera: el tipo de ambiente «Escalera» de siempre (ar.amb "esc": su iluminación y sus interruptores de tres
     vías). En el 3D se arman sus peldaños hasta el piso de arriba, con la abertura en esa losa y la baranda.
   ar.sube: hacia dónde sube la escalera o hacia dónde da la puerta del ascensor, en el plano (0 a la derecha, 90
   arriba, 180 a la izquierda, 270 abajo); sin él, automático. ar.ch: contrahuella de la escalera (criterio del 3D).
   Se marcan con un clic dentro del contorno o, si allí no hay un contorno cerrado, con dos esquinas. El área para el
   cálculo sigue como la de cualquier área (dentro del área del piso, «No se cuenta»): nada de esto cambia el
   cálculo. En pantalla: el ascensor con su aspa, el ducto achurado y la escalera con su flecha y «SUBE». */
const ZN_TIPOS = {
  asc: { n: "Ascensor", h: "areaAsc" },
  esc: { n: "Escalera", h: "areaEsc" },
  duc: { n: "Ducto", h: "areaDuc" }
};
// Herramienta de la cinta → zona
const ZN_HERR = { areaAsc: "asc", areaEsc: "esc", areaDuc: "duc" };
Object.entries(ZN_HERR).forEach(([h, t]) => {
  DS_HERR[h] = `${ZN_TIPOS[t].n} (clic adentro o dos esquinas)`;
  PL_NOMH[h] = DS_HERR[h];
});
/* Criterios de dibujo de la escalera (solo el 3D y la flecha del plano, no el cálculo): contrahuella 0.17 m; si con
   ella el paso en un solo tramo queda menor de 0.25 m y la zona es ancha (1.40 m o más), va en U: dos tramos y un
   descanso al fondo. Puerta del ascensor de 0.90 × 2.10 m */
const ZN_CH = 0.17,
  ZN_PASO = 0.25,
  ZN_ANCHO_U = 1.4,
  ZN_PUERTA = [0.9, 2.1],
  // Más grande que esto no es un ascensor ni un ducto ni una escalera: se pide la otra esquina
  ZN_MAX = 60;
const ZN_DIR = [
  ["", "Automático"],
  ["0", "A la derecha →"],
  ["90", "Hacia arriba ↑"],
  ["180", "A la izquierda ←"],
  ["270", "Hacia abajo ↓"]
];
// Zona de un área: "asc", "duc", "esc" o ""
const znDe = e =>
  e && e.ar ? (e.ar.zona === "asc" || e.ar.zona === "duc" ? e.ar.zona : e.ar.amb === "esc" ? "esc" : "") : "";
// Ascensor o ducto: un hueco, no un ambiente
const znHueco = e => !!(e && e.ar && (e.ar.zona === "asc" || e.ar.zona === "duc"));
const znCh = e => (e && e.ar && e.ar.ch >= 0.12 && e.ar.ch <= 0.22 ? e.ar.ch : ZN_CH);
// Pone lo que es la zona (o la quita con "")
function znPoner(el, t) {
  const ar = el.ar,
    antes = znDe(el),
    nomZona = !ar.n || Object.values(ZN_TIPOS).some(z => z.n === ar.n);
  delete ar.zona;
  if (antes === "esc" && t !== "esc") delete ar.amb;
  if (t === "asc" || t === "duc") {
    ar.zona = t;
    delete ar.amb;
    delete ar.lt;
    delete ar.dist;
  } else if (t === "esc") ar.amb = "esc";
  if (t !== "esc") delete ar.ch;
  if (!t) delete ar.sube;
  // No es el área del piso (no se vuelve a tomar como tal)
  if (t) ar.piso = false;
  if (nomZona) {
    if (t) ar.n = ZN_TIPOS[t].n;
    else if (antes) ar.n = "";
  }
}
// Cambios desde el panel de propiedades
function znCambiar(el, k, v) {
  if (k === "arzona") return znPoner(el, ZN_TIPOS[v] ? v : "");
  if (k === "arsube") {
    if (["0", "90", "180", "270"].includes(v)) el.ar.sube = +v;
    else delete el.ar.sube;
  } else if (k === "arch") {
    const c = parseFloat(String(v).replace(",", "."));
    if (c >= 0.12 && c <= 0.22) el.ar.ch = Math.round(c * 1000) / 1000;
    else delete el.ar.ch;
  }
}
// Alto de piso a piso (Parámetros › Alturas), el mismo del 3D
const znEntrepiso = () => p3Num("hEnt", 3.1);
// Campos de la zona en el panel de propiedades de un área (ambiente)
function znCampos(el, campo, fila) {
  const t = znDe(el),
    opc = [["", "Ninguna (ambiente)"], ...Object.entries(ZN_TIPOS).map(([k, z]) => [k, z.n])];
  let h =
    dsSec("Zona especial") +
    campo(
      "Es",
      `<select data-dsp="arzona" title="Ascensor y ducto atraviesan todos los pisos en el 3D; la escalera arma sus peldaños hasta el piso de arriba">${opc.map(([k, n]) => `<option value="${k}"${k === t ? " selected" : ""}>${n}</option>`).join("")}</select>`
    );
  if (!t) return h;
  if (t !== "duc")
    h += campo(
      t === "esc" ? "Sube" : "Puerta",
      `<select data-dsp="arsube">${ZN_DIR.map(([k, n]) => `<option value="${k}"${String(el.ar.sube ?? "") === k ? " selected" : ""}>${n}</option>`).join("")}</select>`
    );
  if (t === "esc") {
    const E = znEscalera(znPol(el), el.ar.sube, znEntrepiso(), znCh(el), EPL.f || 1);
    h +=
      campo(
        "Contrahuella",
        `<input type="number" data-dsp="arch" value="${el.ar.ch ?? ""}" placeholder="${ZN_CH}" step="0.005" min="0.12" max="0.22"><i>m</i>`
      ) +
      (E
        ? fila(
            "Peldaños",
            `${E.N} de ${fmt(E.r * 100, 1)} cm<small>${E.tipo === "U" ? "en U, con descanso" : "en un tramo"} · paso ${fmt(E.paso * 100, 1)} cm · de piso a piso ${fmt(E.H, 2)} m</small>`
          )
        : "") +
      `<p class="ds-crit">Criterio del 3D (no del cálculo): la contrahuella y el alto de piso a piso (Parámetros › Alturas) dan los peldaños. Sigue siendo el ambiente «Escalera»: su iluminación y sus interruptores de tres vías.</p>`;
  } else
    h += `<p class="ds-crit">No es un ambiente: el diseño automático no le pone salidas. En el 3D atraviesa todos los pisos${t === "asc" ? ", con su puerta en cada piso y la cabina en el de abajo" : ""}.</p>`;
  return h;
}
// Contorno del área como [[x, y]…] (sin repetir el primer punto al final)
function znPol(el) {
  const c = dsCurva(el),
    r = [];
  for (let j = 0; j + 1 < c.length; j += 2) r.push([c[j], c[j + 1]]);
  const [u, v] = [r[0], r[r.length - 1]];
  if (r.length > 3 && Math.hypot(u[0] - v[0], u[1] - v[1]) < 1e-9) r.pop();
  return r;
}
/* Ejes de la zona: el lado más largo da las cuatro direcciones posibles; se toma la más cercana a la pedida (grados en
   el plano) o, sin pedir, la del lado más largo hacia la derecha (o hacia arriba). Devuelve el origen O, la dirección
   d, la normal a su izquierda n y lo que ocupa el contorno en esos ejes (u0…u1 a lo largo, v0…v1 a lo ancho) */
function znEjes(P, sube) {
  if (!P || P.length < 3) return null;
  let mejor = null;
  P.forEach((a, i) => {
    const b = P[(i + 1) % P.length],
      L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (!mejor || L > mejor.L) mejor = { L, ang: Math.atan2(b[1] - a[1], b[0] - a[0]) };
  });
  if (!mejor || mejor.L < 1e-9) return null;
  const cand = [0, 1, 2, 3].map(k => mejor.ang + (k * Math.PI) / 2),
    dif = (x, y) => Math.abs(Math.atan2(Math.sin(x - y), Math.cos(x - y))),
    pedido = Number.isFinite(sube) ? (sube * Math.PI) / 180 : null,
    // Sin pedir: a lo largo del lado más largo, hacia la derecha (o hacia arriba si es vertical)
    ang = cand
      .filter((c, k) => pedido !== null || k % 2 === 0)
      .reduce((m, c) =>
        pedido !== null
          ? dif(c, pedido) < dif(m, pedido)
            ? c
            : m
          : Math.cos(c) > Math.cos(m) + 1e-6 ||
              (Math.abs(Math.cos(c) - Math.cos(m)) <= 1e-6 && Math.sin(c) > Math.sin(m))
            ? c
            : m
      ),
    d = [Math.cos(ang), Math.sin(ang)],
    n = [-d[1], d[0]],
    O = P[0],
    us = P.map(p => (p[0] - O[0]) * d[0] + (p[1] - O[1]) * d[1]),
    vs = P.map(p => (p[0] - O[0]) * n[0] + (p[1] - O[1]) * n[1]);
  return { O, d, n, u0: Math.min(...us), u1: Math.max(...us), v0: Math.min(...vs), v1: Math.max(...vs) };
}
// Punto (u, v) de los ejes, en las unidades del contorno
const znPt = (E, u, v) => [E.O[0] + E.d[0] * u + E.n[0] * v, E.O[1] + E.d[1] * u + E.n[1] * v];
/* Escalera en la zona P (unidades del contorno; f: metros por unidad), del piso al de arriba (H m) con la contrahuella
   ch. Tramos [{ u0, u1, v0, v1, dir, n, h0 }] (dir +1 sube hacia u1, −1 hacia u0; n peldaños desde la altura h0) y el
   descanso de la escalera en U */
function znEscalera(P, sube, H, ch, f = 1) {
  const E = znEjes(P, sube);
  if (!E || !(H > 0)) return null;
  const N = Math.max(2, Math.round(H / ch)),
    r = H / N,
    L = E.u1 - E.u0,
    W = E.v1 - E.v0,
    U = (L * f) / N < ZN_PASO && W * f >= ZN_ANCHO_U,
    vm = (E.v0 + E.v1) / 2;
  if (!U)
    return {
      ...E,
      N,
      r,
      H,
      tipo: "recta",
      paso: (L * f) / N,
      tramos: [{ u0: E.u0, u1: E.u1, v0: E.v0, v1: E.v1, dir: 1, n: N, h0: 0 }]
    };
  // En U: sube por la derecha, descanso al fondo, vuelve por la izquierda
  const Ld = Math.min(W / 2, 0.4 * L, 1.2 / f),
    Lf = L - Ld,
    N1 = Math.ceil(N / 2),
    N2 = N - N1;
  return {
    ...E,
    N,
    r,
    H,
    tipo: "U",
    paso: (Lf * f) / N1,
    tramos: [
      { u0: E.u0, u1: E.u0 + Lf, v0: E.v0, v1: vm, dir: 1, n: N1, h0: 0 },
      { u0: E.u0, u1: E.u0 + Lf, v0: vm, v1: E.v1, dir: -1, n: N2, h0: N1 * r }
    ],
    descanso: { u0: E.u0 + Lf, u1: E.u1, v0: E.v0, v1: E.v1, h: N1 * r }
  };
}
/* ---------- Marcar: clic adentro o dos esquinas ---------- */
function znOrden(h, n) {
  const z = ZN_TIPOS[ZN_HERR[h]].n;
  return `<b>${z}</b> · ${n ? "Esquina opuesta" : "Clic dentro de su contorno o en una esquina"} · <span class="pl-k">Mayús</span> sin enganche · <span class="pl-k">Esc</span> salir`;
}
function znClic(p, h) {
  const t = ZN_HERR[h];
  if (PLH.pts.length) {
    const a = PLH.pts[0];
    PLH.pts = [];
    if (Math.hypot(p[0] - a[0], p[1] - a[1]) * PLV.s < 4) return plOrden();
    return znNueva([a[0], a[1], p[0], a[1], p[0], p[1], a[0], p[1]], t, null);
  }
  const r = typeof PL_MOD !== "undefined" && PL_MOD ? dpAreaDetectar(p, false) : { err: "sin plano" },
    m2 = r.err ? 0 : plAreaPol(r.pts) * EPL.f * EPL.f;
  if (!r.err && m2 >= 0.2 && m2 <= ZN_MAX) return znNueva(r.pts, t, p);
  PLH.pts = [p];
  toast(
    m2 > ZN_MAX
      ? `El contorno de ese clic es muy grande (${fmt(m2, 1)} m²): haga clic en la esquina opuesta`
      : "Aquí no hay un contorno cerrado: haga clic en la esquina opuesta"
  );
  plOrden();
}
function znNueva(pts, t, p) {
  const capa = DS_SIS.are.capa;
  dsCapa(capa);
  const el = dsAgregar({
    t: "lin",
    pts,
    c: true,
    capa,
    ar: { tp: dpAreaTipo(false), ...(p ? { p: [p[0], p[1]] } : {}) }
  });
  znPoner(el, t);
  // Dentro del área del piso no se cuenta (como cualquier ambiente)
  const dentro = apRolAuto(el);
  DS_SEL.clear();
  DS_SEL.add(el.id);
  edCambio();
  plOrden();
  toast(
    `${ZN_TIPOS[t].n}: ${fmt(dsM2(el), 2)} m² · ${PL_TAREA[el.ar.tp].toLowerCase()}${dentro ? " (ya está en el área del piso)" : ""} · ${t === "esc" ? "en el 3D, sus peldaños hasta el piso de arriba" : "en el 3D atraviesa todos los pisos"}`
  );
}
/* ---------- Dibujo en pantalla (las áreas no salen en las láminas) ---------- */
function znDib(g, el, col, s) {
  const t = znDe(el);
  if (!t) return;
  const P = znPol(el),
    S = P.map(p => plAPant(p[0], p[1])),
    ruta = () => {
      g.beginPath();
      S.forEach(([X, Y], i) => (i ? g.lineTo(X, Y) : g.moveTo(X, Y)));
      g.closePath();
    };
  g.save();
  g.strokeStyle = col;
  g.fillStyle = col;
  g.lineWidth = plDpr();
  if (t === "asc" || t === "duc") {
    ruta();
    g.clip();
    g.globalAlpha = 0.55;
    const xs = S.map(q => q[0]),
      ys = S.map(q => q[1]),
      [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    g.beginPath();
    if (t === "asc") {
      // Aspa de lado a lado: el hueco del ascensor
      g.moveTo(x0, y0);
      g.lineTo(x1, y1);
      g.moveTo(x1, y0);
      g.lineTo(x0, y1);
    } else {
      // Achurado a 45°
      const e = Math.max(6 * plDpr(), dsMm(1.5) * s);
      for (let c = x0 - (y1 - y0); c < x1; c += e) {
        g.moveTo(c, y1);
        g.lineTo(c + (y1 - y0), y0);
      }
    }
    g.stroke();
    g.restore();
    return;
  }
  // Escalera: flecha por el centro de sus tramos, desde el arranque hasta la llegada, y «SUBE» en el arranque
  const E = znEscalera(P, el.ar.sube, znEntrepiso(), znCh(el), EPL.f || 1);
  if (!E) return g.restore();
  const T = E.tramos,
    m = Math.min(0.3 / (EPL.f || 1), (E.u1 - E.u0) * 0.12),
    c = q => (q.v0 + q.v1) / 2,
    pts =
      E.tipo === "U"
        ? [
            [T[0].u0 + m, c(T[0])],
            [(E.descanso.u0 + E.descanso.u1) / 2, c(T[0])],
            [(E.descanso.u0 + E.descanso.u1) / 2, c(T[1])],
            [T[1].u0 + m, c(T[1])]
          ]
        : [
            [T[0].u0 + m, c(T[0])],
            [T[0].u1 - m, c(T[0])]
          ],
    Q = pts.map(([u, v]) => plAPant(...znPt(E, u, v)));
  g.globalAlpha = 0.85;
  g.beginPath();
  Q.forEach(([X, Y], i) => (i ? g.lineTo(X, Y) : g.moveTo(X, Y)));
  g.stroke();
  // Arranque: un círculo; llegada: la punta de la flecha
  const r0 = Math.max(2.5 * plDpr(), dsMm(0.8) * s);
  g.beginPath();
  g.arc(Q[0][0], Q[0][1], r0, 0, 2 * Math.PI);
  g.stroke();
  const [A, B] = [Q[Q.length - 2], Q[Q.length - 1]],
    ang = Math.atan2(B[1] - A[1], B[0] - A[0]),
    k = r0 * 2.6;
  g.beginPath();
  g.moveTo(B[0], B[1]);
  g.lineTo(B[0] - k * Math.cos(ang - 0.42), B[1] - k * Math.sin(ang - 0.42));
  g.lineTo(B[0] - k * Math.cos(ang + 0.42), B[1] - k * Math.sin(ang + 0.42));
  g.closePath();
  g.fill();
  const hp = dsMm(2) * s;
  if (hp >= 5) {
    g.font = `600 ${hp / 0.72}px Arial, sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    const [X, Y] = Q[0],
      dy = r0 + hp * 1.1;
    g.lineWidth = 3 * plDpr();
    g.strokeStyle = PL_FONDO;
    g.strokeText("SUBE", X, Y + dy);
    g.fillText("SUBE", X, Y + dy);
  }
  g.restore();
}
