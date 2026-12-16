/* PUESTA A TIERRA EN METROS: GEOMETRÍA Y VISTA SUPERIOR
   tierraGeo(r): el electrodo elegido con sus medidas reales, en metros (x a lo largo, y a lo ancho, z hacia arriba; el
   piso terminado en z = 0). La usan la vista superior (tierraPlantaSvg) y la vista 3D (js/ventanas/puesta-tierra-3d.js),
   para que las dos muestren lo mismo. Lo que el proyecto no define (ancho de la zapata, columnas, caja y, sin su dato,
   el diámetro del hoyo) es esquemático. */
const TI_MAX = 4; // electrodos que se dibujan, si hay más
// Número de cada material en el cuadro de la lámina IE-03: { nombre corto: número }
const tierraNumeros = r =>
  Object.fromEntries(
    r.pat.tipo
      ? ptMateriales(r).map((m, i) => [m[3], i + 1])
      : pozoCorte(r, [], 0, 0, 524, false).M.map(m => [m[4], m[0]])
  );
// Varillas de la malla: en las esquinas y, si hay más, repartidas en el borde (f de 0 a 1 → posición de 0 a 1)
function tierraBorde(f) {
  const s = ((f * 4) % 4) + 1e-9,
    q = s % 1;
  return s < 1 ? [q, 0] : s < 2 ? [1, q] : s < 3 ? [1 - q, 1] : [0, 1 - q];
}
function tierraGeo(r) {
  const p = r.pat,
    pz = r.c.pozo,
    t = p.tipo || "var",
    rep = t === "var" || t === "hor" || t === "pla",
    n = rep ? p.nVar : 1,
    k = Math.min(n, TI_MAX),
    sep = rep ? ptSep(p) : 0,
    tapa = pz.tapa || 0.6,
    lc = Math.max(0.3, tapa - 0.1),
    G = {
      t,
      n,
      k,
      sep,
      // Caja de registro: lado exterior, alto y su tapa
      caja: { l: lc, h: Math.max(0.35, t === "var" ? p.cab + 0.12 : 0), tapa, e: pz.tapaE || 0.05 },
      cajas: [],
      huecos: [], // excavaciones: { x0, x1, y0, y1, z } o { cx, cy, r, z }
      gel: [], // suelo tratado, con la misma forma y z0, z1
      varillas: [], // [[x, y, z], [x, y, z]], de la cabeza a la punta
      placas: [],
      desnudos: [], // conductor que es electrodo: listas de puntos
      conductor: [], // conductor de puesta a tierra: listas de puntos
      conex: [],
      cruces: [],
      concreto: [],
      cotas: [], // [punto, punto, texto, lado en la vista superior, cuánto se aparta en 3D]
      marcas: [] // [nombre del material, punto que señala]
    },
    zc = -0.15, // conductor dentro de la caja, hacia el tablero
    xs = Array.from({ length: k }, (_, i) => i * sep),
    // De la conexión sube a su caja
    sube = (x, z) =>
      G.conductor.push([
        [x, 0, z],
        [x, 0, zc]
      ]);
  let xf = 0, // caja de donde sale el conductor al tablero
    yf = 0;
  if (t === "var") {
    const d = pz.d || 0.9,
      fondo = Math.max(pz.h || 0, p.prof + 0.25);
    G.sinHoyo = !pz.d;
    xf = xs[k - 1];
    xs.forEach(x => {
      G.huecos.push({ cx: x, cy: 0, r: d / 2, z: -fondo });
      G.varillas.push([
        [x, 0, -p.cab],
        [x, 0, -p.prof]
      ]);
      G.cajas.push([x, 0]);
      G.conex.push([x, 0, -p.cab - 0.04]);
      sube(x, -p.cab);
      if (p.fr < 1)
        [
          [pz.sal, 0.3, "sal"],
          [pz.carb, 0.66, "carbon"]
        ].forEach(([q, f, m]) => {
          const z = -G.caja.h - (fondo - G.caja.h) * f;
          if (q > 0) G.gel.push({ cx: x, cy: 0, r: d / 2, z0: z, z1: z - 0.12, m });
        });
    });
    G.cotas.push([[xf, 0, 0], [xf, 0, -p.prof], `${fmt(p.prof, 2)} m`, "z", [-d / 2 - 0.12, 0, 0]]);
    if (pz.d) G.cotas.push([[-d / 2, 0, 0], [d / 2, 0, 0], `Hoyo Ø ${fmt(d, 2)} m`, "y", [0, -d / 2 - 0.12, 0]]);
    G.marcas.push(
      ["Tapa", [xf - tapa * 0.3, tapa * 0.2, G.caja.e]],
      ["Conector", [xf, 0, -p.cab - 0.04]],
      ["Varilla", [xf, 0, -p.prof * 0.55]],
      ["Tierra cernida", [xf - d * 0.35, -d * 0.2, -fondo + 0.15]]
    );
    G.gel
      .filter(g => g.cx === xf)
      .forEach(g =>
        G.marcas.push(
          g.m === "sal"
            ? ["Sal", [xf + d * 0.3, d * 0.1, g.z0 - 0.06]]
            : ["Carbón", [xf + d * 0.34, -d * 0.2, g.z0 - 0.06]]
        )
      );
  } else if (t === "hor" || t === "con") {
    const L = t === "hor" ? p.Lv : p.L,
      x = xs[k - 1],
      fin = x + L,
      a = PT_ZANJA / 2,
      z = -p.h;
    G.huecos.push({ x0: -0.2, x1: fin + 0.2, y0: -a, y1: a, z: z - 0.12 });
    if (p.fr < 1) G.gel.push({ x0: -0.2, x1: fin + 0.2, y0: -a, y1: a, z0: z + 0.1, z1: z - 0.1, m: "gel" });
    xs.forEach(q => {
      xf = q + L - Math.min(0.3, L * 0.15);
      (t === "hor" ? G.varillas : G.desnudos).push([
        [q + L, 0, z],
        [q, 0, z]
      ]);
      G.cajas.push([xf, 0]);
      G.conex.push([xf, 0, z]);
      sube(xf, z);
    });
    G.cotas.push(
      [
        [x, 0, z],
        [fin, 0, z],
        t === "hor" ? `Varilla ${fmt(L, 2)} m` : `${fmt(L, 1)} m de cobre desnudo`,
        "y",
        [0, -a - 0.15, -0.2]
      ],
      [[-0.2, -a, 0], [-0.2, a, 0], `${fmt(PT_ZANJA, 2)} m`, "x", [-0.15, 0, 0]],
      [[-0.2, -a, 0], [-0.2, -a, z], `${fmt(p.h, 2)} m`, "z"]
    );
    G.marcas.push(
      [t === "hor" ? "Varilla" : "Electrodo", [x + L * 0.45, 0, z]],
      ["Zanja", [x + L * 0.2, -a * 0.6, -0.02]],
      ["Conexión", [xf, 0, z]],
      ["Caja", [xf - tapa * 0.3, tapa * 0.2, G.caja.e]],
      ["Tratamiento", [x + L * 0.65, a * 0.7, z]]
    );
  } else if (t === "pla") {
    const g = Math.max(0.02, p.pe / 1000),
      an = p.pa / 2;
    xf = xs[k - 1];
    G.fe = p.pm === "fe";
    xs.forEach(x => {
      const q = { x0: x - an - 0.15, x1: x + an + 0.15, y0: -0.25, y1: 0.25 };
      G.placas.push({ x0: x - an, x1: x + an, y0: -g / 2, y1: g / 2, z0: -p.h, z1: -p.h - p.pb });
      G.huecos.push({ ...q, z: -p.h - p.pb - 0.1 });
      if (p.fr < 1) G.gel.push({ ...q, z0: -p.h + 0.08, z1: -p.h - p.pb - 0.08, m: "gel" });
      G.cajas.push([x, 0]);
      G.conex.push([x, 0, -p.h - 0.03]);
      sube(x, -p.h);
    });
    G.cotas.push(
      [[xf - an, 0, -p.h - p.pb], [xf + an, 0, -p.h - p.pb], `${fmt(p.pa, 2)} m`, "y", [0, -0.35, -0.2]],
      [[xf - an, 0, -p.h], [xf - an, 0, -p.h - p.pb], `${fmt(p.pb, 2)} m`, "z", [-0.3, 0, 0]],
      [[xf - an, 0, 0], [xf - an, 0, -p.h], `${fmt(p.h, 2)} m`, "z", [-0.3, 0, 0]]
    );
    G.marcas.push(
      ["Placa", [xf + an * 0.5, 0, -p.h - p.pb * 0.6]],
      ["Conexión", [xf, 0, -p.h - 0.03]],
      ["Caja", [xf - tapa * 0.3, tapa * 0.2, G.caja.e]],
      ["Tratamiento", [xf + an + 0.08, -0.15, -p.h - p.pb * 0.4]]
    );
  } else if (t === "zap") {
    // Zapata corrida esquemática: 0.80 m de ancho, con columnas de 0.30 m
    const L = p.L,
      z = -p.h + 0.05,
      nc = Math.max(2, Math.round(L / 3.5) + 1),
      alto = Math.min(0.4, p.h * 0.6);
    G.concreto.push({ x0: -0.15, x1: L + 0.15, y0: -0.4, y1: 0.4, z0: -p.h + alto, z1: -p.h });
    for (let i = 0; i < nc; i++) {
      const x = 0.15 + ((L - 0.3) * i) / (nc - 1);
      G.concreto.push({ x0: x - 0.15, x1: x + 0.15, y0: -0.15, y1: 0.15, z0: 0.55, z1: -p.h + alto, col: 1 });
    }
    xf = L + 0.75;
    G.desnudos.push([
      [0, 0, z],
      [L, 0, z]
    ]);
    G.conductor.push([
      [L - 0.1, 0, z],
      [xf, 0, z],
      [xf, 0, zc]
    ]);
    G.conex.push([L - 0.1, 0, z]);
    G.cajas.push([xf, 0]);
    G.cotas.push(
      [[0, 0, z], [L, 0, z], `${fmt(L, 1)} m de cobre desnudo`, "y", [0, -0.6, -0.12]],
      [[-0.15, -0.4, 0], [-0.15, -0.4, -p.h], `${fmt(p.h, 2)} m`, "z"]
    );
    G.marcas.push(
      ["Electrodo", [L * 0.35, 0, z]],
      ["Conexión", [L - 0.1, 0, z]],
      ["Caja", [xf - tapa * 0.3, tapa * 0.2, G.caja.e]]
    );
  } else {
    const z = -p.h,
      [ma, mb] = [p.ma / 2, p.mb / 2],
      X = i => (p.ma * i) / (p.nx - 1) - ma,
      Y = i => (p.mb * i) / (p.ny - 1) - mb;
    xf = X(Math.floor(p.nx / 2));
    yf = Y(Math.floor(p.ny / 2));
    for (let i = 0; i < p.nx; i++)
      G.desnudos.push([
        [X(i), -mb, z],
        [X(i), mb, z]
      ]);
    for (let i = 0; i < p.ny; i++)
      G.desnudos.push([
        [-ma, Y(i), z],
        [ma, Y(i), z]
      ]);
    if (p.nx * p.ny <= 400)
      for (let i = 0; i < p.nx; i++) for (let j = 0; j < p.ny; j++) G.cruces.push([X(i), Y(j), z]);
    for (let i = 0; i < Math.min(p.mv, 60); i++) {
      const [vx, vy] = tierraBorde(i / p.mv),
        q = [(vx - 0.5) * p.ma, (vy - 0.5) * p.mb];
      G.varillas.push([
        [...q, z],
        [...q, z - p.Lv]
      ]);
    }
    G.cajas.push([xf, yf]);
    G.conex.push([xf, yf, z]);
    G.conductor.push([
      [xf, yf, z],
      [xf, yf, zc]
    ]);
    G.cotas.push(
      [[-ma, -mb, z], [ma, -mb, z], `${fmt(p.ma, 1)} m`, "y", [0, -0.3, -0.2]],
      [[-ma, -mb, z], [-ma, mb, z], `${fmt(p.mb, 1)} m`, "x", [-0.3, 0, 0]],
      [[ma, -mb, 0], [ma, -mb, z], `${fmt(p.h, 2)} m`, "z", [0.3, 0, 0]]
    );
    if (p.mv) G.cotas.push([[ma, -mb, z], [ma, -mb, z - p.Lv], `Varilla ${fmt(p.Lv, 2)} m`, "z", [0.3, 0, 0]]);
    G.marcas.push(
      ["Malla", [-ma + p.ma * 0.2, mb, z]],
      ["Cruces", [X(Math.max(1, p.nx - 2)), mb, z]],
      ["Conexión", [xf, yf, z]],
      ["Caja", [xf - tapa * 0.3, yf + tapa * 0.2, G.caja.e]]
    );
    if (p.mv) G.marcas.push(["Varillas", [-ma, mb, z - p.Lv * 0.6]]);
  }
  if (k > 1) {
    // Unidos por debajo del piso, y la separación entre los dos primeros
    const [a, b] = G.cajas;
    G.conductor.push([
      [a[0], 0, zc],
      [xf, 0, zc]
    ]);
    G.cotas.push([[a[0], 0, 0], [b[0], 0, 0], `≥ ${ptSepTxt(p)} m`, "y", [0, -tapa / 2 - 0.12, 0]]);
  }
  // Hacia el tablero, por su tubo
  const sale = (t === "mal" ? p.ma / 2 : xf) + Math.max(1, Math.min(2, (xf + 1) * 0.15));
  G.conductor.push([
    [xf, yf, zc],
    [sale, yf, zc]
  ]);
  G.tubo = [
    [xf + lc / 2 - 0.05, yf, zc],
    [sale - 0.12, yf, zc]
  ];
  G.sale = [sale, yf, zc];
  G.marcas.push(["Conductor", [sale - 0.05, yf, zc]], ["Tubo", [(xf + lc / 2 + sale) / 2, yf, zc]]);
  // Lo que ocupa todo, y el bloque de terreno que lo rodea
  const P = [
      ...G.varillas.flat(),
      ...G.desnudos.flat(),
      ...G.conductor.flat(),
      ...G.cajas.flatMap(([x, y]) => [
        [x - tapa / 2, y - tapa / 2, -G.caja.h],
        [x + tapa / 2, y + tapa / 2, -G.caja.h]
      ]),
      ...G.huecos.flatMap(h =>
        h.r
          ? [
              [h.cx - h.r, h.cy - h.r, h.z],
              [h.cx + h.r, h.cy + h.r, h.z]
            ]
          : [
              [h.x0, h.y0, h.z],
              [h.x1, h.y1, h.z]
            ]
      ),
      ...G.concreto.flatMap(c => [
        [c.x0, c.y0, c.z1],
        [c.x1, c.y1, c.z1]
      ])
    ],
    ex = i => [Math.min(...P.map(q => q[i])), Math.max(...P.map(q => q[i]))],
    [x0, x1] = ex(0),
    [y0, y1] = ex(1);
  G.util = { x0, x1, y0, y1 };
  G.roca = p.roca && (t === "hor" || t === "con" || t === "pla") ? -1.2 : null;
  G.lim = { x0: x0 - 0.4, x1, y0: y0 - 0.45, y1: y1 + 0.45, z: Math.min(ex(2)[0] - 0.3, G.roca ? -1.55 : 0) };
  // Solo los materiales que están en el cuadro, con su número
  const N = tierraNumeros(r);
  G.marcas = G.marcas.filter(([m]) => N[m]).map(([nom, q]) => ({ n: N[nom], nom, p: q }));
  return G;
}
// Lo que se dibuja distinto de la obra
const tierraNotas = G =>
  [
    G.n > G.k ? `Se dibujan ${G.k} de ${G.n} electrodos.` : "",
    G.sinHoyo ? "Diámetro del hoyo, esquemático." : "",
    G.t === "zap" ? "Zapata y columnas, esquemáticas." : ""
  ]
    .filter(Boolean)
    .join(" ");
/* Vista superior a escala, con sus cotas, la numeración del cuadro de materiales y una escala gráfica. Los diámetros y
   espesores muy chicos se amplían para que se vean */
function tierraPlantaSvg(r) {
  const o = [],
    G = tierraPlantaDib(o, r, 0, 0);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 544 340" font-family="Arial, Helvetica, sans-serif" role="img" aria-label="${esc(`Vista superior: ${PT_TIPOS[G.t].n}`)}"><rect width="544" height="340" fill="#fff"/>${o.join("")}</svg>`;
}
// El dibujo, de 544 × 340, desde (dx, dy)
function tierraPlantaDib(o, r, dx, dy) {
  const W = 544,
    H = 340,
    G = tierraGeo(r),
    { L, T, R, C, TRI } = trazos(o),
    { INK, NAVY, CU, GR } = PAL,
    P = tierraPiezas(o, []),
    u = G.util,
    // Zona del dibujo, dejando lugar a los números (arriba) y a las cotas (abajo)
    [zx, zy, zw, zh] = [54, 84, W - 54 - 66, 204 - 20 * G.cotas.filter(c => c[3] === "y").length],
    k = Math.min(zw / (u.x1 - u.x0), zh / (u.y1 - u.y0)),
    ox = dx + zx + (zw - (u.x1 - u.x0) * k) / 2,
    oy = dy + zy + (zh - (u.y1 - u.y0) * k) / 2,
    X = v => ox + (v - u.x0) * k,
    Y = v => oy + (u.y1 - v) * k,
    rect = (q, m, e) => R(X(q.x0) + m, Y(q.y1) + m, (q.x1 - q.x0) * k - 2 * m, (q.y1 - q.y0) * k - 2 * m, e);
  T(dx + 12, dy + 20, "VISTA SUPERIOR", { s: 8.5, b: 1, f: NAVY });
  // Excavaciones (lo enterrado), con su relleno
  G.huecos.forEach(h => {
    const e = { fi: TI_COL.rel, st: INK, sw: 0.9 };
    if (h.r) C(X(h.cx), Y(h.cy), h.r * k, e);
    else rect(h, 0, e);
  });
  if (G.t === "mal")
    rect({ x0: -r.pat.ma / 2, x1: r.pat.ma / 2, y0: -r.pat.mb / 2, y1: r.pat.mb / 2 }, -8, {
      fi: TI_COL.rel,
      st: TI_COL.tie,
      sw: 0.5
    });
  G.gel.filter(g => !g.r).forEach(g => rect(g, 1, { fi: TI_COL.gel, st: "" }));
  G.concreto.forEach(c => rect(c, 0, { fi: c.col ? "#aab1b9" : TI_COL.con, st: INK, sw: c.col ? 1.1 : 0.9 }));
  // Electrodos
  G.desnudos.forEach(([a, b]) => L(X(a[0]), Y(a[1]), X(b[0]), Y(b[1]), G.t === "mal" ? 1.5 : 2.4, CU));
  G.placas.forEach(q =>
    R(X(q.x0), Y(0) - 2.5, (q.x1 - q.x0) * k, 5, { fi: G.fe ? "#98a2ad" : CU, st: "#6f3f16", sw: 0.6 })
  );
  if (G.cruces.length <= 120) G.cruces.forEach(([x, y]) => C(X(x), Y(y), 1.9, { fi: TI_COL.bro, st: INK, sw: 0.4 }));
  // Cajas, por debajo del conductor; su tapa, encima y sin relleno
  const cuad = (x, y, m, sw, col, dash) =>
    [
      [-m, -m, m, -m],
      [m, -m, m, m],
      [m, m, -m, m],
      [-m, m, -m, -m]
    ].forEach(([a, b, c, d]) => L(X(x) + a, Y(y) + b, X(x) + c, Y(y) + d, sw, col, dash));
  // Conductor de puesta a tierra y su tubo
  const [ta, tb] = G.tubo;
  R(X(ta[0]), Y(ta[1]) - 3.5, (tb[0] - ta[0]) * k, 7, { fi: "#e9edf1", st: GR, sw: 0.7 });
  G.varillas.forEach(([a, b]) => {
    if (a[0] !== b[0]) P.varillaH(X(b[0]) + 4, X(a[0]), Y(a[1]));
  });
  G.conductor.forEach(c =>
    c.slice(1).forEach((q, i) => {
      if (q[0] !== c[i][0]) L(X(c[i][0]), Y(c[i][1]), X(q[0]), Y(q[1]), 1.4, CU);
    })
  );
  G.varillas.forEach(([a, b]) => {
    if (a[0] !== b[0]) return;
    C(X(a[0]), Y(a[1]), 4.2, { fi: "#fff", st: CU, sw: 1.6 });
    C(X(a[0]), Y(a[1]), 1.6, { fi: CU, st: "" });
  });
  G.cajas.forEach(([x, y]) => {
    cuad(x, y, (G.caja.tapa / 2) * k, 1.1, INK);
    cuad(x, y, (G.caja.l / 2) * k, 0.7, GR, "3 2");
  });
  if (G.t !== "var") G.conex.forEach(([x, y]) => R(X(x) - 3, Y(y) - 3, 6, 6, { fi: TI_COL.bro, st: INK, sw: 0.8 }));
  const xs = X(G.sale[0]),
    ys = Y(G.sale[1]);
  TRI(xs, ys - 3.5, xs, ys + 3.5, xs + 7, ys, CU);
  T(xs + 11, ys - 1, "Al", { s: 7.2, f: GR });
  T(xs + 11, ys + 8, "tablero", { s: 7.2, f: GR });
  // Cotas: a lo largo, abajo, una por fila; a lo ancho, a la izquierda
  let y = Y(u.y0) + 26;
  G.cotas.forEach(([a, b, s, lado]) => {
    if (lado === "y") {
      [a, b].forEach(q => L(X(q[0]), Y(q[1]) + 6, X(q[0]), y + 3, 0.4, TI_COL.con));
      P.cotaH(y, X(a[0]), X(b[0]), s);
      y += 20;
    } else if (lado === "x") {
      const [a1, b1] = [Y(b[1]), Y(a[1])];
      if (b1 - a1 > 34) P.cotaV(X(a[0]) - 20, a1, b1, s);
      else {
        // Muy angosto para su texto: va al costado
        P.cotaV(X(a[0]) - 12, a1, b1, "");
        T(X(a[0]) - 18, (a1 + b1) / 2 + 2.6, s, { s: 7.4, b: 1, a: "end" });
      }
    }
  });
  [
    `Tapa de ${fmt(G.caja.tapa, 2)} × ${fmt(G.caja.tapa, 2)} m; en trazos, la caja que cubre.`,
    `Diámetros ampliados para que se vean. ${tierraNotas(G)}`
  ].forEach((s, i) => T(dx + 12, dy + H - 23 + i * 11, s, { s: 7, f: GR }));
  // Escala gráfica: un tramo redondo, en cuatro partes
  const e = [0.2, 0.4, 1, 2, 4, 10, 20, 40].find(v => v * k >= 60) || 100,
    ex = dx + W - 28 - e * k;
  for (let i = 0; i < 4; i++)
    R(ex + (i * e * k) / 4, dy + H - 20, (e * k) / 4, 4, { fi: i % 2 ? "#fff" : INK, st: INK, sw: 0.7 });
  [0, e / 2, e].forEach(v =>
    T(ex + v * k, dy + H - 24, fmt(v, Number.isInteger(v) ? 0 : 1) + (v === e ? " m" : ""), {
      s: 6.8,
      a: "middle",
      f: GR
    })
  );
  // Números del cuadro de materiales, arriba y en el orden de lo que señalan
  const M = G.marcas.sort((a, b) => a.p[0] - b.p[0] || a.p[1] - b.p[1]),
    paso = (W - 40) / M.length;
  M.forEach((m, i) => {
    const gx = dx + 26 + i * paso,
      gy = dy + 46;
    // Con varios electrodos, cada número señala el más cercano (el conductor y su tubo son uno solo)
    if (G.k > 1 && m.nom !== "Conductor" && m.nom !== "Tubo") {
      const j = Math.round((X(m.p[0]) - gx) / (G.sep * k));
      m.p = [m.p[0] - Math.max(0, Math.min(G.k - 1, j)) * G.sep, ...m.p.slice(1)];
    }
    L(gx, gy + 7, gx, gy + 15, 0.6, GR);
    L(gx, gy + 15, X(m.p[0]), Y(m.p[1]), 0.6, GR);
    C(X(m.p[0]), Y(m.p[1]), 1.4, { fi: NAVY, st: "" });
    C(gx, gy, 7, { fi: "#fff", st: NAVY, sw: 1 });
    T(gx, gy + 2.7, String(m.n), { s: 7.5, b: 1, a: "middle", f: NAVY });
    T(gx + 10, gy + 2.7, m.nom, { s: 6.8, f: GR });
  });
  return G;
}
