/* VISTA 3D EN LAS LÁMINAS
   Dibuja en líneas (proyección axonométrica) los modelos en metros de los tableros y del banco de medidores
   (js/planos/modelo-tableros.js) y del electrodo de puesta a tierra (js/planos/tierra-vistas.js). Solo usa polígonos,
   líneas y textos, que el DXF conserva. La vista que se gira con el mouse está en js/ventanas/visor-3d.js. */
// Vectores: resta, producto cruz, producto escalar y unitario (también los usa el visor 3D, millones de veces en un
// edificio: con tres componentes, sin map; las mismas operaciones y el mismo resultado)
const t3res = (a, b) => (a.length === 3 ? [a[0] - b[0], a[1] - b[1], a[2] - b[2]] : a.map((x, i) => x - b[i]));
const t3cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const t3esc = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const t3uni = a => {
  if (a.length === 3) {
    const l = Math.hypot(a[0], a[1], a[2]) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  }
  const l = Math.hypot(...a) || 1;
  return a.map(x => x / l);
};
// Aclara (f > 1) u oscurece (f < 1) un color
const isoTono = (hex, f) =>
  "#" +
  [1, 3, 5]
    .map(i => {
      const v = parseInt(hex.slice(i, i + 2), 16);
      return Math.round(Math.max(0, Math.min(255, f > 1 ? v + (255 - v) * (f - 1) : v * f)))
        .toString(16)
        .padStart(2, "0");
    })
    .join("");
/* Vista del espacio lim (metros) que entra en el recuadro x, y, w, h; con cajas, se ajusta a lo que ellas ocupan. Se
   mira desde adelante (−y), la derecha (+x) y arriba. A(punto): su lugar en la lámina; k: puntos por metro */
function isoVista(lim, x, y, w, h, yaw = -62, pit = 24, cajas = [{ ...lim, z1: lim.z, z0: lim.zt || 0 }]) {
  const a = (yaw * Math.PI) / 180,
    p = (pit * Math.PI) / 180,
    f = [Math.cos(p) * Math.cos(a), Math.cos(p) * Math.sin(a), Math.sin(p)],
    s = [-Math.sin(a), Math.cos(a), 0],
    u = t3cruz(f, s),
    Q = [];
  for (const c of cajas)
    for (const i of [c.x0, c.x1])
      for (const j of [c.y0, c.y1]) for (const l of [c.z0, c.z1]) Q.push([t3esc([i, j, l], s), t3esc([i, j, l], u)]);
  const [u0, u1, v0, v1] = [0, 1].flatMap(i => [Math.min(...Q.map(q => q[i])), Math.max(...Q.map(q => q[i]))]),
    k = Math.min(w / (u1 - u0), h / (v1 - v0)),
    ox = x + (w - (u1 - u0) * k) / 2 - u0 * k,
    oy = y + (h - (v1 - v0) * k) / 2 + v1 * k;
  return { k, f, A: q => [ox + t3esc(q, s) * k, oy - t3esc(q, u) * k], lim };
}
const isoPol = (o, pts, fi, st = PAL.INK, sw = 0.5) =>
  o.push(
    `<polygon points="${pts.map(q => q.map(px2).join(" ")).join(" ")}" fill="${fi}"${st ? ` stroke="${st}" stroke-width="${sw}"` : ""}/>`
  );
/* Orden de pintado: la pieza b va después de a si está delante, encima o más a la derecha. Entre dos piezas manda el
   eje en que están más separadas */
function isoOrden(P, V) {
  const n = P.length,
    C = P.map(p => {
      const q = [];
      for (const i of [p.x0, p.x1]) for (const j of [p.y0, p.y1]) for (const l of [p.z0, p.z1]) q.push(V.A([i, j, l]));
      return [0, 1].flatMap(i => [Math.min(...q.map(t => t[i])), Math.max(...q.map(t => t[i]))]);
    }),
    detras = P.map(() => []),
    e = 1e-6;
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      const [a, b] = [C[i], C[j]];
      if (a[0] > b[1] - e || b[0] > a[1] - e || a[2] > b[3] - e || b[2] > a[3] - e) continue;
      const [p, q] = [P[i], P[j]],
        // Separación de q delante de p, y de p delante de q
        qp = Math.max(q.x0 - p.x1, p.y0 - q.y1, q.z1 - p.z0),
        pq = Math.max(p.x0 - q.x1, q.y0 - p.y1, p.z1 - q.z0);
      if (qp >= pq) detras[j].push(i);
      else detras[i].push(j);
    }
  const out = [],
    est = new Uint8Array(n),
    ir = i => {
      if (est[i]) return;
      est[i] = 1;
      detras[i].forEach(ir);
      out.push(P[i]);
    };
  for (let i = 0; i < n; i++) ir(i);
  return out;
}
/* Pinta piezas: cajas { x0, x1, y0, y1, z0 (arriba), z1 (abajo), c }, capas redondas { cx, cy, r, z0, z1, c } y tramos
   { seg: [a, b], g: grosor en metros, c } */
function isoPintar(o, V, piezas) {
  const { A } = V,
    P = piezas.map(p => {
      if (p.seg) {
        const [a, b] = p.seg,
          m = i => Math.min(a[i], b[i]),
          M = i => Math.max(a[i], b[i]);
        return { ...p, x0: m(0), x1: M(0), y0: m(1), y1: M(1), z0: M(2), z1: m(2) };
      }
      return p.r ? { ...p, x0: p.cx - p.r, x1: p.cx + p.r, y0: p.cy - p.r, y1: p.cy + p.r } : p;
    });
  isoOrden(P, V).forEach(p => {
    const sw = p.sw || 0.5;
    if (p.seg) {
      const [[x0, y0], [x1, y1]] = p.seg.map(A),
        d = Math.hypot(x1 - x0, y1 - y0);
      if (d < 0.3) return;
      const g = Math.max(p.min || 1.6, (p.g || 0) * V.k) / 2,
        nx = (-(y1 - y0) / d) * g,
        ny = ((x1 - x0) / d) * g;
      isoPol(
        o,
        [
          [x0 + nx, y0 + ny],
          [x1 + nx, y1 + ny],
          [x1 - nx, y1 - ny],
          [x0 - nx, y0 - ny]
        ],
        p.c,
        isoTono(p.c, 0.55),
        0.4
      );
      return;
    }
    if (p.r) {
      const aro = (z, a0, a1) =>
        Array.from({ length: 25 }, (_, i) => {
          const t = a0 + ((a1 - a0) * i) / 24;
          return A([p.cx + p.r * Math.cos(t), p.cy + p.r * Math.sin(t), z]);
        });
      // El contorno se parte donde el borde es tangente a la vista
      const t0 = Math.atan2(V.f[1], V.f[0]) - Math.PI / 2;
      isoPol(o, [...aro(p.z1, t0, t0 + Math.PI), ...aro(p.z0, t0 + Math.PI, t0)], isoTono(p.c, 0.85), PAL.GR, sw);
      isoPol(o, aro(p.z0, 0, 2 * Math.PI).slice(0, -1), p.c, PAL.GR, sw);
      return;
    }
    const { x0, x1, y0, y1, z0, z1, c } = p,
      st = isoTono(c, 0.45);
    if (x1 - x0 > 1e-6 && z0 - z1 > 1e-6)
      isoPol(o, [A([x0, y0, z1]), A([x1, y0, z1]), A([x1, y0, z0]), A([x0, y0, z0])], c, st, sw);
    isoPol(o, [A([x1, y0, z1]), A([x1, y1, z1]), A([x1, y1, z0]), A([x1, y0, z0])], isoTono(c, 0.82), st, sw);
    isoPol(o, [A([x0, y0, z0]), A([x1, y0, z0]), A([x1, y1, z0]), A([x0, y1, z0])], isoTono(c, 1.35), st, sw);
  });
}
// Cotas del modelo [a, b, texto, _, apartada]: línea con sus topes y el texto al lado de afuera
function isoCotas(o, V, cotas, s = 7) {
  const { L, T } = trazos(o),
    { GR } = PAL,
    l = V.lim,
    cen = V.A([(l.x0 + l.x1) / 2, (l.y0 + l.y1) / 2, (l.z + (l.zt || 0)) / 2]);
  cotas.forEach(([a, b, t, , sep = [0, 0, 0]]) => {
    const q = [a, b].map(p => V.A(p.map((v, i) => v + sep[i]))),
      ref = [a, b].map(V.A),
      [[x0, y0], [x1, y1]] = q,
      d = Math.hypot(x1 - x0, y1 - y0);
    if (d < 12) return;
    q.forEach(([x, y], i) => L(ref[i][0], ref[i][1], x, y, 0.35, GR));
    L(x0, y0, x1, y1, 0.7, GR);
    let [nx, ny] = [(y1 - y0) / d, -(x1 - x0) / d];
    const m = [(x0 + x1) / 2, (y0 + y1) / 2];
    // Hacia donde está apartada; si no lo está, hacia afuera del modelo
    const af =
      Math.hypot(x0 - ref[0][0], y0 - ref[0][1]) > 1 ? ref[0].map((v, i) => q[0][i] - v) : m.map((v, i) => v - cen[i]);
    if (af[0] * nx + af[1] * ny < 0) [nx, ny] = [-nx, -ny];
    q.forEach(([x, y]) => L(x - nx * 3, y - ny * 3, x + nx * 3, y + ny * 3, 0.9, GR));
    const lado = Math.abs(nx) > 0.35;
    T(m[0] + nx * 6, m[1] + ny * 6 + (ny > 0.3 ? s * 0.8 : ny < -0.3 ? 0 : s * 0.35), t, {
      s,
      b: 1,
      a: lado ? (nx > 0 ? "start" : "end") : "middle"
    });
    // Borde blanco, para que se lea sobre el dibujo (en el DXF no va)
    o.push(o.pop().replace("<text ", '<text paint-order="stroke" stroke="#fff" stroke-width="2.2" '));
  });
}
/* Numeración: los números en dos columnas a los lados del recuadro x, y, w, h, en el orden de lo que señalan, para que
   sus líneas no se crucen. Devuelve { n, nom, q: lo señalado, x, y, der: a la derecha } */
function vistaNumeros(marcas, A, x, y, w, h, ml = 18, mr = 100) {
  const M = marcas.map(m => ({ ...m, q: A(m.p) })).sort((a, b) => a.q[0] - b.q[0]),
    med = Math.ceil(M.length / 2);
  return [M.slice(0, med), M.slice(med)].flatMap((c, der) => {
    c.sort((a, b) => a.q[1] - b.q[1]);
    const paso = Math.min(46, (h - 70) / c.length),
      alto = paso * (c.length - 1),
      y0 = Math.max(y + 44, Math.min(y + h - 30 - alto, c.reduce((t, m) => t + m.q[1], 0) / c.length - alto / 2));
    return c.map((m, i) => ({ ...m, x: der ? x + w - mr : x + ml, y: y0 + i * paso, der: !!der }));
  });
}
// sub: segunda línea de algunos nombres
function isoNumeros(o, V, marcas, x, y, w, h, sub = {}) {
  const { L, T, C } = trazos(o),
    { NAVY, GR } = PAL;
  vistaNumeros(marcas, V.A, x, y, w, h, 12, 74).forEach(m => {
    L(m.der ? m.x - 7 : m.x + 14 + m.nom.length * 3.7, m.y, m.q[0], m.q[1], 0.6, GR);
    C(m.q[0], m.q[1], 1.5, { fi: NAVY, st: "" });
    C(m.x, m.y, 7, { fi: "#fff", st: NAVY, sw: 1 });
    T(m.x, m.y + 2.7, String(m.n), { s: 7.5, b: 1, a: "middle", f: NAVY });
    T(m.x + 10, m.y + 2.7, m.nom, { s: 6.8, f: GR });
    if (sub[m.nom]) T(m.x + 10, m.y + 11, sub[m.nom], { s: 6.8, f: GR });
  });
}
/* Vista 3D de un modelo (tablero, tablero general o banco) en el recuadro x, y, w, h, con su título y sus medidas.
   Los conductores de los interruptores y los detalles muy chicos se omiten: no se distinguen a este tamaño */
function modeloIso(o, G, x, y, w, h, { tit = "VISTA 3D", nota = "", yaw, pit } = {}) {
  const { T, R } = trazos(o),
    { NAVY, GR, LN } = PAL;
  R(x, y, w, h, { st: LN, fi: "#fff", sw: 0.8 });
  T(x + 8, y + 13, tit, { s: 7, b: 1, f: NAVY });
  if (nota) T(x + 8, y + h - 7, nota, { s: 6, f: GR });
  // A la izquierda, lugar para las cotas que van a ese lado
  const ml = G.cotas.some(c => c[4] && c[4][0] < 0) ? 34 : 12,
    V = isoVista(G.lim, x + ml, y + 24, w - ml - 56, h - 24 - (nota ? 36 : 26), yaw, pit, G.piezas);
  isoPintar(o, V, [
    ...G.piezas.filter(p => !p.no),
    ...G.cables
      .filter(c => !c.no)
      .flatMap(c => c.p.slice(1).map((q, i) => ({ seg: [c.p[i], q], g: c.r * 2, c: c.c, min: 1 })))
  ]);
  isoCotas(o, V, G.cotas, 6.6);
}
