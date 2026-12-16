/* LÁMINA DE VISTAS DE LA PUESTA A TIERRA (IE-03A)
   Continúa la IE-03 (js/planos/detalles.js): la vista superior a escala (js/planos/planta-tierra.js) y la vista 3D del
   electrodo en el terreno, con las medidas del proyecto y los números del cuadro de materiales de la IE-03. */
/* Vista 3D del electrodo en el recuadro x, y, w, h. El terreno se ve cortado: se pintan el fondo y las caras de atrás,
   y de las de adelante solo sus aristas */
function tierraIso(o, r, x, y, w, h) {
  const G = tierraGeo(r),
    { L, T } = trazos(o),
    { GR, CU } = PAL,
    l = G.lim,
    largo = l.x1 - l.x0 > 4 * (l.y1 - l.y0),
    V = isoVista({ ...l, zt: G.concreto.length ? 0.6 : 0.1 }, x + 96, y + 26, w - 192, h - 52, largo ? -28 : -62, 24),
    { A } = V,
    pz = [],
    // Caras de adentro de una caja: fondo, atrás (y1) e izquierda (x0)
    dentro = ({ x0, x1, y0, y1 }, z0, z1, c, st, sw = 0.6) => {
      isoPol(o, [A([x0, y0, z1]), A([x1, y0, z1]), A([x1, y1, z1]), A([x0, y1, z1])], isoTono(c, 1.25), st, sw);
      isoPol(o, [A([x0, y1, z1]), A([x1, y1, z1]), A([x1, y1, z0]), A([x0, y1, z0])], c, st, sw);
      isoPol(o, [A([x0, y0, z1]), A([x0, y1, z1]), A([x0, y1, z0]), A([x0, y0, z0])], isoTono(c, 0.9), st, sw);
    },
    // Sus aristas de adelante
    frente = ({ x0, x1, y0, y1 }, z0, z1, st, sw, dash) =>
      [
        [x0, y0, z0, x1, y0, z0],
        [x1, y0, z0, x1, y1, z0],
        [x0, y0, z1, x1, y0, z1],
        [x1, y0, z1, x1, y1, z1],
        [x1, y0, z0, x1, y0, z1],
        [x0, y0, z0, x0, y0, z1],
        [x1, y1, z0, x1, y1, z1]
      ].forEach(([a, b, c, d, e, f]) => {
        const [p, q] = [A([a, b, c]), A([d, e, f])];
        L(p[0], p[1], q[0], q[1], sw, st, dash);
      }),
    aro = (c, z) =>
      Array.from({ length: 40 }, (_, i) =>
        A([c.cx + c.r * Math.cos((i * Math.PI) / 20), c.cy + c.r * Math.sin((i * Math.PI) / 20), z])
      ),
    corte = G.roca || l.z;
  // Terreno y, en su parte baja, la roca
  if (G.roca) dentro(l, corte, l.z, "#c3c9d0", TI_COL.tie);
  dentro(l, 0, corte, "#e6d8c1", TI_COL.tie);
  if (G.roca) {
    // El suelo del corte no tapa la roca que sigue debajo
    frente(l, corte, l.z, "#7d8794", 0.6);
    const q = A([l.x1, l.y0, (corte + l.z) / 2]);
    T(q[0] - 8, q[1] + 2, "Roca", { s: 6.8, a: "end", f: GR });
  }
  // Excavaciones con su relleno, suelo tratado de las zanjas y zapata
  G.huecos.forEach(q => {
    if (!q.r) return dentro(q, 0, q.z, "#d3bd9b", TI_COL.tie, 0.5);
    const t0 = Math.atan2(V.f[1], V.f[0]) - Math.PI / 2,
      arco = (z, a, b) =>
        Array.from({ length: 25 }, (_, i) => {
          const t = a + ((b - a) * i) / 24;
          return A([q.cx + q.r * Math.cos(t), q.cy + q.r * Math.sin(t), z]);
        });
    isoPol(o, [...arco(q.z, t0, t0 + Math.PI), ...arco(0, t0 + Math.PI, t0 + 2 * Math.PI)], "#d3bd9b", TI_COL.tie, 0.6);
    isoPol(o, aro(q, q.z), isoTono("#d3bd9b", 1.2), TI_COL.tie, 0.5);
  });
  G.gel.forEach(g => {
    if (g.r) pz.push({ cx: g.cx, cy: g.cy, r: g.r, z0: g.z0, z1: g.z1, c: g.m === "sal" ? "#fbfbf8" : "#4a4d51" });
    else dentro(g, g.z0, g.z1, "#cfdbd3", GR, 0.4);
  });
  G.concreto.forEach(c => dentro(c, c.z0, c.z1, TI_COL.con, GR, 0.5));
  G.cajas.forEach(([cx, cy]) => {
    const a = G.caja.l / 2;
    dentro({ x0: cx - a, x1: cx + a, y0: cy - a, y1: cy + a }, 0, -G.caja.h, "#d5dae0", GR, 0.5);
  });
  // Tramos verticales partidos en las capas de sal y carbón, para que cada una tape lo suyo
  const tramo = (a, b, e) => {
    if (a[2] === b[2] || a[0] !== b[0] || a[1] !== b[1]) return pz.push({ seg: [a, b], ...e });
    const [za, zb] = [Math.max(a[2], b[2]), Math.min(a[2], b[2])],
      cortes = G.gel
        .filter(g => g.r && Math.hypot(a[0] - g.cx, a[1] - g.cy) < g.r && g.z0 < za && g.z1 > zb)
        .sort((p, q) => q.z0 - p.z0);
    let z = za;
    [...cortes, { z0: zb }].forEach(c => {
      if (z - c.z0 > 1e-6)
        pz.push({
          seg: [
            [a[0], a[1], z],
            [a[0], a[1], c.z0]
          ],
          ...e
        });
      z = c.z1;
    });
  };
  const linea = (pts, e) => pts.slice(1).forEach((q, i) => tramo(pts[i], q, e));
  G.varillas.forEach(v => linea(v, { c: "#c27a3a", g: 0.016, min: 3.4 }));
  G.desnudos.forEach(v => linea(v, { c: "#b5652a", g: 0.01, min: 2.2 }));
  G.conductor.forEach(v => linea(v, { c: CU, g: 0.006, min: 1.5 }));
  G.placas.forEach(q => pz.push({ ...q, c: G.fe ? "#98a2ad" : "#c27a3a" }));
  const m = 3.4 / V.k;
  G.conex.forEach(([a, b, c]) =>
    pz.push({ x0: a - m, x1: a + m, y0: b - m, y1: b + m, z0: c + m, z1: c - m, c: TI_COL.bro })
  );
  if (G.cruces.length <= 120)
    G.cruces.forEach(([a, b, c]) =>
      pz.push({
        x0: a - m / 2,
        x1: a + m / 2,
        y0: b - m / 2,
        y1: b + m / 2,
        z0: c + m / 2,
        z1: c - m / 2,
        c: TI_COL.bro
      })
    );
  isoPintar(o, V, pz);
  // Aristas de adelante de lo que se ve por dentro, y las tapas
  G.huecos.forEach(q => (q.r ? isoPol(o, aro(q, 0), "none", TI_COL.tie, 0.6) : frente(q, 0, q.z, TI_COL.tie, 0.5)));
  G.gel.filter(g => !g.r).forEach(g => frente(g, g.z0, g.z1, GR, 0.35));
  G.concreto.forEach(c => frente(c, c.z0, c.z1, GR, 0.6));
  const { l: lado, h: hc, tapa, e } = G.caja;
  G.cajas.forEach(([cx, cy]) => {
    const q = a => ({ x0: cx - a, x1: cx + a, y0: cy - a, y1: cy + a });
    frente(q(lado / 2), 0, -hc, GR, 0.6);
  });
  frente(l, 0, corte, TI_COL.tie, 0.7);
  isoPintar(
    o,
    V,
    G.cajas.flatMap(([cx, cy]) => [
      {
        x0: cx - tapa / 2,
        x1: cx + tapa / 2,
        y0: cy - tapa / 2,
        y1: cy + tapa / 2,
        z0: e,
        z1: 0,
        c: "#c3c9d0",
        sw: 0.8
      },
      { x0: cx - 0.07, x1: cx + 0.07, y0: cy - 0.012, y1: cy + 0.012, z0: e + 0.02, z1: e, c: "#5a6470" }
    ])
  );
  isoCotas(o, V, G.cotas, 7);
  isoNumeros(o, V, G.marcas, x, y, w, h, { Conductor: "al tablero" });
  const piso = [l.x0, l.x1].flatMap(a => [A([a, l.y0, 0]), A([a, l.y1, 0])]).sort((a, b) => a[1] - b[1])[0];
  T(piso[0], piso[1] - (G.concreto.length ? 0.6 * V.k : 0) - 7, "Nivel del piso", { s: 6.8, a: "middle", f: GR });
  return G;
}
// Lámina IE-03A
function tierraVistas(r) {
  const o = [],
    W = 1123,
    { T, R } = trazos(o),
    { NAVY, GR, LN } = PAL,
    p = r.pat,
    y0 = 58,
    hv = 350;
  T(20, 28, `VISTAS DE LA PUESTA A TIERRA (continuación de la lámina ${ieNum("IE-03")})`, { s: 13, b: 1, f: NAVY });
  T(
    20,
    43,
    `${PT_TIPOS[p.tipo || "var"].n} · vista superior y vista 3D con las medidas del proyecto · los números son los del cuadro de materiales de la lámina ${ieNum("IE-03")}`,
    { s: 8.5, f: GR }
  );
  const banda = (x, w, t) => {
    R(x, y0, w, 18, { st: "", fi: NAVY });
    T(x + w / 2, y0 + 12.5, t, { s: 8.5, b: 1, a: "middle", f: "#fff" });
    R(x, y0 + 18, w, hv, { st: LN, sw: 0.8 });
  };
  o.push(`<g data-capa="E-DETALLE">`);
  banda(20, 544, "VISTA SUPERIOR · A LA ESCALA GRÁFICA INDICADA");
  tierraPlantaDib(o, r, 20, y0 + 18);
  banda(580, W - 600, "VISTA 3D DEL ELECTRODO EN EL TERRENO · ESCALA S/E");
  const G = tierraIso(o, r, 580, y0 + 18, W - 600, hv);
  o.push(`</g>`);
  const yr = y0 + 18 + hv + 16,
    hr = 124,
    rx = W - 480;
  notasSvg(
    o,
    20,
    yr,
    rx - 40,
    hr,
    [
      `Electrodo: ${ptDesc(p)}${p.nVar > 1 ? `; ${p.nVar} electrodos separados al menos ${ptSepTxt(p)} m (Regla 060-702(6))` : ""}. Conductor de puesta a tierra de ${r.Selec} mm² hasta el tablero.`,
      "Las varillas, los conductores y las placas se dibujan más gruesos que su medida, para que se vean; en la vista 3D, el terreno se muestra cortado.",
      tierraNotas(G),
      `Medidas, materiales y reglas del CNE: lámina ${ieNum("IE-03")}.`
    ].filter(Boolean)
  );
  rotuloSvg(o, rx, yr, W - 20 - rx, hr, r.c.proj, "Vistas de la puesta a tierra · Escala gráfica", "IE-03A");
  const H = yr + hr + 16;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Arial, Helvetica, sans-serif"><rect width="${W}" height="${H}" fill="#fff"/><rect x="6" y="4" width="${W - 12}" height="${H - 10}" fill="none" stroke="${NAVY}" stroke-width="1.5"/>${o.join("")}</svg>`;
  return { svg, W, H };
}
// Las dos láminas de la leyenda y la puesta a tierra
const detallesHojas = r => [
  { ...detalles(r), hoja: "IE-03" },
  { ...tierraVistas(r), hoja: "IE-03A" }
];
