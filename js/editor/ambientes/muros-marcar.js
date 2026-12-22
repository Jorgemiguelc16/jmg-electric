/* MUROS Y COLUMNAS DEL 3D: MARCARLOS SOBRE EL PLANO Y CORREGIRLOS
   Sigue a js/editor/ambientes/muros-dibujo.js (la herramienta, sus opciones y cómo se guardan en EPL.m3).
   - Muro con un clic (m3MuroEn): dentro del muro del plano, sus dos caras (las líneas paralelas más cercanas a cada
     lado, de 0.04 a 0.60 m entre sí) y sus extremos (la primera línea que cruza su eje hacia cada lado: la esquina,
     el marco de una puerta o ventana, una columna). Mientras se pasa el mouse se ilumina lo que se tomará.
   - Muro en diagonal (m3Diagonal): dos esquinas opuestas; el lado largo es el largo y el corto, el espesor.
   - Muro inclinado (m3TresPuntos): dos esquinas de una cara y un punto de la otra.
   - Columna circular (m3CirculoEn): clic dentro de un círculo del plano; o su centro y su borde.
   - Pinzamientos del muro o la columna elegida: extremos (largo), caras (espesor), esquinas, centro y borde.
   - Repetir: después de salir de la herramienta, clic derecho (o Intro) la vuelve a abrir como estaba (M3_ULT).
   Todo es solo para la vista 3D: ni el plano ni el cálculo cambian. */
let M3_ULT = false,
  M3_MEMO = null;
// Columna circular de centro c y radio r (dibujo), guardada por su caja
const m3ColCirc = (c, r) => ({ t: "c", ci: 1, x0: c[0] - r, y0: c[1] - r, x1: c[0] + r, y1: c[1] + r });
const m3Mm = v => Math.round(v * 1000) / 1000;

/* ---------- Detectar en el plano ---------- */
/* Columna circular del plano alrededor de p: la línea cerrada más chica que lo encierra y es un círculo (todos sus
   puntos a la misma distancia del centro, con un 4 % de tolerancia), de 0.10 a 2 m de diámetro. { c, r } o null */
function m3CirculoEn(p) {
  if (!PL_MOD || !p) return null;
  const f = EPL.f || 1,
    X = new Set(EPL.capX || []);
  let mejor = null;
  PL_MOD.trazos.forEach(t => {
    if (t.k !== "l" || !Array.isArray(t.p) || t.p.length < 16 || t.ent === "DIMENSION" || t.ent === "HATCH") return;
    if (X.has(t.capa) || PL_BORR.has(t.e) || /achur|hatch|trama/i.test(t.capa || "")) return;
    const [x0, y0, x1, y1] = dpCaja(t);
    if (p[0] < x0 || p[0] > x1 || p[1] < y0 || p[1] > y1) return;
    const q = t.p,
      n = q.length;
    if (!t.c && Math.hypot(q[0] - q[n - 2], q[1] - q[n - 1]) > (x1 - x0) * 0.02) return;
    const c = [(x0 + x1) / 2, (y0 + y1) / 2],
      r = (x1 - x0 + (y1 - y0)) / 4;
    if (!(r > 0) || Math.abs(x1 - x0 - (y1 - y0)) > r * 0.08) return;
    if (2 * r * f < 0.1 || 2 * r * f > 2 || Math.hypot(p[0] - c[0], p[1] - c[1]) > r) return;
    for (let i = 0; i < n; i += 2) if (Math.abs(Math.hypot(q[i] - c[0], q[i + 1] - c[1]) - r) > r * 0.04) return;
    if (!mejor || r < mejor.r) mejor = { c, r };
  });
  return mejor;
}
/* Muro del plano alrededor de p: { a, b, e } (eje en el dibujo, espesor en m) o null.
   Para cada dirección de las líneas cercanas, las paralelas que pasan a la altura de p: la más cercana a cada lado
   son sus caras; gana la dirección con el espesor más chico (de 0.04 a 0.60 m). Los extremos: la primera línea que
   cruza el eje hacia cada lado, hasta 30 m */
function m3MuroEn(p) {
  if (!PL_MOD || !EPL || !p) return null;
  const f = EPL.f || 1,
    k = [Math.round(p[0] * f * 200), Math.round(p[1] * f * 200), PL_MOD.trazos.length, PL_BORR.size, f].join();
  if (M3_MEMO && M3_MEMO.k === k && M3_MEMO.m === PL_MOD) return M3_MEMO.r;
  const r = m3MuroEn0(p);
  M3_MEMO = { k, m: PL_MOD, r };
  return r;
}
function m3MuroEn0(p) {
  const f = EPL.f || 1,
    es = m3EsCapa(),
    lim = 0.7 / f,
    segs = [];
  m3Tramos([p[0] - lim, p[1] - lim, p[0] + lim, p[1] + lim], es, (x0, y0, x1, y1) => {
    const l = Math.hypot(x1 - x0, y1 - y0);
    if (l > 0) segs.push({ a: [x0, y0], d: [(x1 - x0) / l, (y1 - y0) / l], l });
  });
  const dirs = [];
  segs.forEach(s => {
    const d = s.d[0] < -1e-12 || (Math.abs(s.d[0]) <= 1e-12 && s.d[1] < 0) ? [-s.d[0], -s.d[1]] : s.d;
    if (!dirs.some(q => Math.abs(q[0] * d[1] - q[1] * d[0]) < 0.01)) dirs.push(d);
  });
  let mejor = null;
  dirs.forEach(d => {
    const n = [-d[1], d[0]];
    let pos = Infinity,
      neg = -Infinity;
    segs.forEach(s => {
      if (Math.abs(s.d[0] * d[1] - s.d[1] * d[0]) > 0.01) return;
      const u0 = (s.a[0] - p[0]) * d[0] + (s.a[1] - p[1]) * d[1],
        u1 = u0 + s.l * (s.d[0] * d[0] + s.d[1] * d[1]);
      if (Math.min(u0, u1) > 1e-9 || Math.max(u0, u1) < -1e-9) return;
      const o = (s.a[0] - p[0]) * n[0] + (s.a[1] - p[1]) * n[1];
      if (o > 1e-9) pos = Math.min(pos, o);
      else if (o < -1e-9) neg = Math.max(neg, o);
    });
    if (!Number.isFinite(pos) || !Number.isFinite(neg)) return;
    const e = (pos - neg) * f;
    if (e < 0.04 || e > 0.6) return;
    if (!mejor || e < mejor.e) mejor = { d, n, c: (pos + neg) / 2, e };
  });
  if (!mejor) return null;
  const { d, n, c } = mejor,
    o = [p[0] + n[0] * c, p[1] + n[1] * c],
    L = 30 / f;
  let mas = L,
    menos = L;
  const A = [o[0] - d[0] * L, o[1] - d[1] * L],
    B = [o[0] + d[0] * L, o[1] + d[1] * L],
    m = 1e-6 / f;
  m3Tramos(
    [Math.min(A[0], B[0]) - m, Math.min(A[1], B[1]) - m, Math.max(A[0], B[0]) + m, Math.max(A[1], B[1]) + m],
    es,
    (x0, y0, x1, y1) => {
      const sx = x1 - x0,
        sy = y1 - y0,
        den = d[0] * sy - d[1] * sx;
      if (Math.abs(den) < 1e-9 * Math.hypot(sx, sy)) return;
      const qx = x0 - o[0],
        qy = y0 - o[1],
        t = (qx * sy - qy * sx) / den,
        u = (qx * d[1] - qy * d[0]) / den;
      if (u < -1e-9 || u > 1 + 1e-9) return;
      if (t > 1e-9) mas = Math.min(mas, t);
      else if (t < -1e-9) menos = Math.min(menos, -t);
    }
  );
  if (mas >= L || menos >= L || (mas + menos) * f < 0.1) return null;
  return {
    a: [o[0] - d[0] * menos, o[1] - d[1] * menos],
    b: [o[0] + d[0] * mas, o[1] + d[1] * mas],
    e: m3Mm(mejor.e)
  };
}
/* Muro por dos esquinas opuestas (dibujo): el lado largo es su largo y el corto su espesor (0.02 a 2 m); el eje va
   por el medio. { a, b, e } o null */
function m3Diagonal(a, b) {
  const f = EPL.f || 1,
    w = Math.abs(b[0] - a[0]),
    h = Math.abs(b[1] - a[1]),
    e = Math.min(w, h) * f;
  if (Math.max(w, h) * f < 0.1 || e < 0.02 || e > 2 || Math.max(w, h) <= Math.min(w, h)) return null;
  if (w > h) {
    const y = (a[1] + b[1]) / 2;
    return { a: [Math.min(a[0], b[0]), y], b: [Math.max(a[0], b[0]), y], e: m3Mm(e) };
  }
  const x = (a[0] + b[0]) / 2;
  return { a: [x, Math.min(a[1], b[1])], b: [x, Math.max(a[1], b[1])], e: m3Mm(e) };
}
// Muro inclinado: a y b, dos esquinas de una misma cara; c, un punto de la cara de enfrente. { a, b, e } o null
function m3TresPuntos(a, b, c) {
  const f = EPL.f || 1,
    L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (!(L * f >= 0.1)) return null;
  const n = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L],
    s = (c[0] - a[0]) * n[0] + (c[1] - a[1]) * n[1],
    e = Math.abs(s) * f;
  if (e < 0.02 || e > 2) return null;
  return {
    a: [a[0] + (n[0] * s) / 2, a[1] + (n[1] * s) / 2],
    b: [b[0] + (n[0] * s) / 2, b[1] + (n[1] * s) / 2],
    e: m3Mm(e)
  };
}
// Ya hay un muro dibujado en el mismo lugar (paralelo y con el medio del nuevo dentro de él)
function m3YaHay(m) {
  const L = Math.hypot(m.b[0] - m.a[0], m.b[1] - m.a[1]) || 1,
    d = [(m.b[0] - m.a[0]) / L, (m.b[1] - m.a[1]) / L],
    mid = [(m.a[0] + m.b[0]) / 2, (m.a[1] + m.b[1]) / 2];
  return m3Lista().some(o => {
    if (o.t !== "+") return false;
    const l = Math.hypot(o.x1 - o.x0, o.y1 - o.y0) || 1;
    return Math.abs(((o.x1 - o.x0) / l) * d[1] - ((o.y1 - o.y0) / l) * d[0]) < 0.02 && m3Toca(o, mid, 0);
  });
}

/* ---------- Vista previa mientras se marca ---------- */
function m3Previa(g, d, traza) {
  const f = EPL.f || 1,
    osc = PL_OSCURO,
    acento = osc ? "#ffd166" : "#c77700",
    relleno = osc ? "rgba(255,209,102,.28)" : "rgba(199,119,0,.2)",
    pts = PLH.pts,
    cur = PLH.cur,
    q = plPuntoActual(),
    esquina = PLH.eng && [1, 7].includes(PLH.eng[2]),
    etiqueta = (txt, x, y) => {
      const [X, Y] = plAPant(x, y);
      g.font = `600 ${11.5 * d}px "IBM Plex Sans", Arial, sans-serif`;
      plEtiqueta(g, txt, X, Y - 10 * d, acento, "center", "bottom");
    },
    banda = m => {
      traza(m3BandaPant(m.a[0], m.a[1], m.b[0], m.b[1], m.e / f / 2), relleno, acento, 2);
      etiqueta(
        `${fmt(Math.hypot(m.b[0] - m.a[0], m.b[1] - m.a[1]) * f, 2)} × ${fmt(m.e, 2)} m`,
        (m.a[0] + m.b[0]) / 2,
        (m.a[1] + m.b[1]) / 2
      );
    },
    circulo = (c, r) => {
      const [X, Y] = plAPant(c[0], c[1]);
      g.beginPath();
      g.arc(X, Y, r * PLV.s, 0, 2 * Math.PI);
      g.fillStyle = relleno;
      g.fill();
      g.strokeStyle = acento;
      g.lineWidth = 2 * d;
      g.setLineDash([]);
      g.stroke();
      etiqueta(`Ø ${fmt(2 * r * f, 2)} m`, c[0], c[1] + r);
    };
  if (M3.t === "+" && M3.f === "auto") {
    if (!pts.length && cur && !esquina) {
      const m = m3MuroEn(cur);
      if (m) banda(m);
    } else if (pts.length === 1 && q) {
      const m = m3Diagonal(pts[0], q);
      if (m)
        etiqueta(
          `${fmt(Math.hypot(m.b[0] - m.a[0], m.b[1] - m.a[1]) * f, 2)} × ${fmt(m.e, 2)} m`,
          (pts[0][0] + q[0]) / 2,
          Math.max(pts[0][1], q[1])
        );
    }
  } else if (M3.t === "+" && M3.f === "3p" && pts.length === 2 && q) {
    const m = m3TresPuntos(pts[0], pts[1], q);
    if (m) banda(m);
  } else if (M3.t === "c" && M3.cf === "cir" && pts.length === 1 && q)
    circulo(pts[0], Math.hypot(q[0] - pts[0][0], q[1] - pts[0][1]));
  else if (M3.t === "c" && M3.cf !== "cir" && !pts.length && cur) {
    const ci = m3CirculoEn(cur);
    if (ci) return circulo(ci.c, ci.r);
    const r = m3Columna(cur);
    if (r) {
      traza(
        [
          [r[0], r[1]],
          [r[2], r[1]],
          [r[2], r[3]],
          [r[0], r[3]]
        ].map(p => plAPant(p[0], p[1])),
        relleno,
        acento,
        2
      );
      etiqueta(`${fmt((r[2] - r[0]) * f, 2)} × ${fmt((r[3] - r[1]) * f, 2)} m`, (r[0] + r[2]) / 2, r[3]);
    }
  } else if (M3.t === "c" && M3.cf !== "cir" && pts.length === 1 && q)
    etiqueta(
      `${fmt(Math.abs(q[0] - pts[0][0]) * f, 2)} × ${fmt(Math.abs(q[1] - pts[0][1]) * f, 2)} m`,
      (pts[0][0] + q[0]) / 2,
      Math.max(pts[0][1], q[1])
    );
}

/* ---------- Pinzamientos del muro o la columna elegida ---------- */
// Sus puntos (dibujo): extremos (a, b) y caras (s+, s−) del muro; esquinas (k0…k3) de la columna; centro y borde
function m3Agarres(o) {
  if (!o) return [];
  if (o.t === "c" && o.ci) {
    const { c, r } = m3Circ(o);
    return [
      { t: "cc", p: c },
      { t: "cr", p: [c[0] + r, c[1]] }
    ];
  }
  if (o.t === "c")
    return [
      [o.x0, o.y0],
      [o.x1, o.y0],
      [o.x1, o.y1],
      [o.x0, o.y1]
    ].map((p, i) => ({ t: "k" + i, p }));
  const L = Math.hypot(o.x1 - o.x0, o.y1 - o.y0);
  if (!(L > 0)) return [];
  const n = [-(o.y1 - o.y0) / L, (o.x1 - o.x0) / L],
    e = (o.e || 0.15) / (EPL.f || 1) / 2,
    m = [(o.x0 + o.x1) / 2, (o.y0 + o.y1) / 2];
  return [
    { t: "a", p: [o.x0, o.y0] },
    { t: "b", p: [o.x1, o.y1] },
    { t: "s+", p: [m[0] + n[0] * e, m[1] + n[1] * e] },
    { t: "s-", p: [m[0] - n[0] * e, m[1] - n[1] * e] }
  ];
}
// El pinzamiento bajo el cursor (X, Y en el lienzo), del muro o columna elegida y a la vista
function m3AgarreEn(X, Y) {
  const o = !PLH.h && m3Visible() && m3Elegido();
  if (!o) return null;
  const r = 7 * plDpr(),
    ag = m3Agarres(o).find(g => {
      const [x, y] = plAPant(g.p[0], g.p[1]);
      return Math.hypot(x - X, y - Y) <= r;
    });
  return ag ? { o, t: ag.t, orig: JSON.parse(JSON.stringify(o)), mov: false } : null;
}
// Arrastre del pinzamiento hasta q (dibujo): cambia el muro o la columna desde como estaba al empezar
function m3AgarreMover(ag, q) {
  const o = ag.o,
    v = ag.orig,
    f = EPL.f || 1;
  if (ag.t === "cc") {
    const { r } = m3Circ(v);
    Object.assign(o, { x0: q[0] - r, y0: q[1] - r, x1: q[0] + r, y1: q[1] + r });
  } else if (ag.t === "cr") {
    const { c } = m3Circ(v),
      r = Math.max(Math.hypot(q[0] - c[0], q[1] - c[1]), 0.05 / f);
    Object.assign(o, { x0: c[0] - r, y0: c[1] - r, x1: c[0] + r, y1: c[1] + r });
  } else if (ag.t[0] === "k") {
    // La esquina opuesta queda fija
    const E = [
        [v.x0, v.y0],
        [v.x1, v.y0],
        [v.x1, v.y1],
        [v.x0, v.y1]
      ],
      op = E[(+ag.t[1] + 2) % 4],
      m = 0.05 / f;
    let x0 = Math.min(op[0], q[0]),
      x1 = Math.max(op[0], q[0]),
      y0 = Math.min(op[1], q[1]),
      y1 = Math.max(op[1], q[1]);
    if (x1 - x0 < m) q[0] < op[0] ? (x0 = op[0] - m) : (x1 = op[0] + m);
    if (y1 - y0 < m) q[1] < op[1] ? (y0 = op[1] - m) : (y1 = op[1] + m);
    Object.assign(o, { x0, y0, x1, y1 });
  } else {
    const A = [v.x0, v.y0],
      B = [v.x1, v.y1],
      L = Math.hypot(B[0] - A[0], B[1] - A[1]),
      d = [(B[0] - A[0]) / L, (B[1] - A[1]) / L],
      n = [-d[1], d[0]],
      min = 0.1 / f;
    if (ag.t === "b") {
      // El extremo se mueve a lo largo del muro (el largo cambia, la dirección no)
      const t = Math.max((q[0] - A[0]) * d[0] + (q[1] - A[1]) * d[1], min);
      Object.assign(o, { x1: A[0] + d[0] * t, y1: A[1] + d[1] * t });
    } else if (ag.t === "a") {
      const t = Math.max((B[0] - q[0]) * d[0] + (B[1] - q[1]) * d[1], min);
      Object.assign(o, { x0: B[0] - d[0] * t, y0: B[1] - d[1] * t });
    } else {
      // Una cara se mueve y la de enfrente queda fija: cambia el espesor y el eje
      const eh = (v.e || 0.15) / f / 2,
        s = (q[0] - A[0]) * n[0] + (q[1] - A[1]) * n[1],
        dm = 0.02 / f;
      let lo = -eh,
        hi = eh;
      if (ag.t === "s+") hi = Math.max(s, lo + dm);
      else lo = Math.min(s, hi - dm);
      const c = (lo + hi) / 2;
      Object.assign(o, {
        x0: A[0] + n[0] * c,
        y0: A[1] + n[1] * c,
        x1: B[0] + n[0] * c,
        y1: B[1] + n[1] * c,
        e: Math.min(2, m3Mm((hi - lo) * f))
      });
    }
  }
  plSobreDibujar();
}
// Los cuadraditos de los pinzamientos del elegido
function m3AgarresDib(g, d) {
  const o = m3Elegido();
  if (!o) return;
  const s = 7 * d;
  g.setLineDash([]);
  g.lineWidth = 1.5 * d;
  m3Agarres(o).forEach(({ p }) => {
    const [X, Y] = plAPant(p[0], p[1]);
    g.fillStyle = PL_OSCURO ? "#111922" : "#fff";
    g.fillRect(X - s / 2, Y - s / 2, s, s);
    g.strokeStyle = PL_OSCURO ? "#6ecdc8" : "#0f5f5b";
    g.strokeRect(X - s / 2, Y - s / 2, s, s);
  });
}

/* ---------- Repetir la herramienta ---------- */
// Nombre de lo que se repite, con su forma de marcar
function m3NomRepetir() {
  if (M3.t === "c") return M3.cf === "cir" ? "Columna circular" : "Columna";
  const K = M3_K[M3.k] || M3_K.muro;
  return M3.f === "3p" ? `${K.n} inclinado` : M3.f === "eje" ? `${K.n} por el eje` : K.n;
}
function m3Repetir() {
  m3Dibujar(M3.t === "-" ? "+" : M3.t);
}
