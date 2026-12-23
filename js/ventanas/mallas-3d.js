/* VISTA 3D · MALLAS
   Triángulos de las vistas 3D (js/ventanas/visor-3d.js): cajas de aristas redondeadas, cilindros, conductores con sus
   codos y cuñas, y el constructor de escenas t3Obra. Cada vértice lleva posición, normal, color y material (T3_MAT, en
   js/ventanas/luz-3d.js). */
function t3Malla() {
  const v = [],
    put = (p, n, c, k) => v.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], k),
    /* Triángulo con la normal de cada vértice, ordenado para que mire hacia afuera. g = (b − a) × (c − a) y la suma
       de g · n de los tres vértices, escritos sin arreglos intermedios (las mismas operaciones que t3cruz, t3res y
       t3esc, en el mismo orden: el mismo resultado) */
    triN = (a, b, c, na, nb, nc, col, k) => {
      const u0 = b[0] - a[0],
        u1 = b[1] - a[1],
        u2 = b[2] - a[2],
        w0 = c[0] - a[0],
        w1 = c[1] - a[1],
        w2 = c[2] - a[2],
        g0 = u1 * w2 - u2 * w1,
        g1 = u2 * w0 - u0 * w2,
        g2 = u0 * w1 - u1 * w0,
        s =
          g0 * na[0] +
            g1 * na[1] +
            g2 * na[2] +
            (g0 * nb[0] + g1 * nb[1] + g2 * nb[2]) +
            (g0 * nc[0] + g1 * nc[1] + g2 * nc[2]) >=
          0;
      put(a, na, col, k);
      put(s ? b : c, s ? nb : nc, col, k);
      put(s ? c : b, s ? nc : nb, col, k);
    },
    tri = (a, b, c, n, col, k) => triN(a, b, c, n, n, n, col, k);
  return {
    v,
    // Caja de x0..x1, y0..y1, z0 (arriba)..z1 (abajo), con las aristas redondeadas en el radio b
    caja({ x0, x1, y0, y1, z0, z1 }, col, k = 0, b = 0) {
      const C = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2],
        H = [(x1 - x0) / 2, (y1 - y0) / 2, (z0 - z1) / 2],
        r = Math.min(b, Math.min(...H) * 0.45),
        U = [-1, 1],
        // Esquina s = (±1, ±1, ±1) vista desde la cara del eje e
        P = (s, e) => s.map((q, i) => C[i] + q * (H[i] - (i === e ? 0 : r))),
        N = (s, e) => s.map((q, i) => (i === e ? q : 0)),
        sg = (e, a, f, b2, g, c) => {
          const s = [0, 0, 0];
          s[e] = a;
          s[f] = b2;
          s[g] = c;
          return s;
        };
      for (let e = 0; e < 3; e++) {
        const f = (e + 1) % 3,
          g = (e + 2) % 3;
        U.forEach(a => {
          const q = [sg(e, a, f, -1, g, -1), sg(e, a, f, 1, g, -1), sg(e, a, f, 1, g, 1), sg(e, a, f, -1, g, 1)],
            p = q.map(s => P(s, e)),
            n = N(q[0], e);
          tri(p[0], p[1], p[2], n, col, k);
          tri(p[0], p[2], p[3], n, col, k);
          if (r < 1e-5) return;
          // Arista con la cara del eje f
          U.forEach(c => {
            const [s0, s1] = [sg(e, a, f, c, g, -1), sg(e, a, f, c, g, 1)],
              [ne, nf] = [N(s0, e), N(s0, f)];
            triN(P(s0, e), P(s1, e), P(s1, f), ne, ne, nf, col, k);
            triN(P(s0, e), P(s1, f), P(s0, f), ne, nf, nf, col, k);
          });
        });
      }
      if (r >= 1e-5)
        U.forEach(a =>
          U.forEach(c =>
            U.forEach(d => {
              const s = [a, c, d];
              triN(P(s, 0), P(s, 1), P(s, 2), N(s, 0), N(s, 1), N(s, 2), col, k);
            })
          )
        );
    },
    // Cara plana de cuatro esquinas que se ve de los dos lados (paredes de la vista de la planta)
    cara(q, col, k = 0) {
      const n = t3uni(t3cruz(t3res(q[2], q[0]), t3res(q[3], q[1])));
      [n, n.map(x => -x)].forEach(m => {
        tri(q[0], q[1], q[2], m, col, k);
        tri(q[0], q[2], q[3], m, col, k);
      });
    },
    // Losa de un polígono cualquiera [[x, y]…] entre z0 (arriba) y z1 (abajo): tapas triangulizadas y bordes
    losa(P, z0, z1, col, k = 0) {
      t3Triangulos(P).forEach(([a, b, c]) =>
        [
          [z0, [0, 0, 1]],
          [z1, [0, 0, -1]]
        ].forEach(([z, n]) => tri([...P[a], z], [...P[b], z], [...P[c], z], n, col, k))
      );
      P.forEach((a, i) => {
        const b = P[(i + 1) % P.length],
          d = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (d < 1e-6) return;
        // Normal hacia afuera: a la derecha del borde si el polígono va contra el reloj
        const s = t3AreaSig(P) > 0 ? 1 : -1,
          n = [((b[1] - a[1]) / d) * s, (-(b[0] - a[0]) / d) * s, 0];
        tri([...a, z0], [...b, z0], [...b, z1], n, col, k);
        tri([...a, z0], [...b, z1], [...a, z1], n, col, k);
      });
    },
    // Seis caras planas de ocho esquinas: las cuatro de atrás y las cuatro de adelante, en el mismo orden
    cuna(q, col, k = 0) {
      const cen = [0, 1, 2].map(i => q.reduce((t, p) => t + p[i], 0) / 8);
      [
        [0, 1, 2, 3],
        [4, 5, 6, 7],
        [0, 1, 5, 4],
        [1, 2, 6, 5],
        [2, 3, 7, 6],
        [3, 0, 4, 7]
      ].forEach(f => {
        const [a, b, c, d] = f.map(i => q[i]);
        let n = t3uni(t3cruz(t3res(c, a), t3res(d, b)));
        if (t3esc(n, t3res(a, cen)) < 0) n = n.map(x => -x);
        tri(a, b, c, n, col, k);
        tri(a, c, d, n, col, k);
      });
    },
    // Cilindro de a hasta b (radios ra y rb), con sus tapas; rb = 0 es una punta
    cil(a, b, ra, rb, col, k = 1, N = 28) {
      const d = t3uni(t3res(b, a)),
        s = t3uni(t3cruz(d, Math.abs(d[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1])),
        t = t3cruz(d, s),
        dir = i => {
          const q = (i / N) * 2 * Math.PI;
          return s.map((x, j) => x * Math.cos(q) + t[j] * Math.sin(q));
        },
        en = (c, n, r) => c.map((x, j) => x + n[j] * r),
        atras = d.map(x => -x);
      for (let i = 0; i < N; i++) {
        const n0 = dir(i),
          n1 = dir(i + 1),
          [a0, a1, b0, b1] = [en(a, n0, ra), en(a, n1, ra), en(b, n0, rb), en(b, n1, rb)];
        if (N > 8) {
          triN(a0, a1, b1, n0, n1, n1, col, k);
          if (rb > 0) triN(a0, b1, b0, n0, n1, n0, col, k);
        } else {
          // Con pocas caras es una tuerca o la cabeza de un perno: caras planas
          const m = t3uni(n0.map((x, j) => x + n1[j]));
          tri(a0, a1, b1, m, col, k);
          tri(a0, b1, b0, m, col, k);
        }
        tri(a, a1, a0, atras, col, k);
        if (rb > 0) tri(b, b0, b1, d, col, k);
      }
    },
    // Conductor o tubo por los puntos pts, de radio r, con los codos redondeados en el radio R
    tubo(pts, r, col, k = 7, R = r * 6, N = 12) {
      const q = [pts[0]],
        dist = (a, b) => Math.hypot(...t3res(a, b)),
        hacia = (a, b, d) => {
          const l = dist(a, b) || 1;
          return a.map((x, i) => x + ((b[i] - x) * d) / l);
        };
      pts.slice(1, -1).forEach((b, i) => {
        const [a, c] = [pts[i], pts[i + 2]],
          d = Math.min(R, dist(a, b) * 0.5, dist(b, c) * 0.5),
          [p0, p1] = [hacia(b, a, d), hacia(b, c, d)];
        for (let j = 0; j <= 6; j++) {
          const t = j / 6;
          q.push(b.map((x, m) => (1 - t) ** 2 * p0[m] + 2 * t * (1 - t) * x + t * t * p1[m]));
        }
      });
      q.push(pts[pts.length - 1]);
      const p = q.filter((x, i) => !i || dist(x, q[i - 1]) > 1e-6),
        D = p.slice(1).map((x, i) => t3uni(t3res(x, p[i])));
      if (!D.length) return;
      let s = t3uni(t3cruz(D[0], Math.abs(D[0][2]) > 0.9 ? [1, 0, 0] : [0, 0, 1]));
      const aros = p.map((x, i) => {
        const t = t3uni((D[i - 1] || D[0]).map((y, j) => y + (D[i] || D[D.length - 1])[j])),
          e = t3esc(s, t);
        s = t3uni(s.map((y, j) => y - t[j] * e));
        const u = t3cruz(t, s);
        return Array.from({ length: N + 1 }, (_, m) => {
          const g = (m / N) * 2 * Math.PI,
            n = s.map((y, j) => y * Math.cos(g) + u[j] * Math.sin(g));
          return [x.map((y, j) => y + n[j] * r), n];
        });
      });
      aros.slice(1).forEach((B, i) => {
        const A = aros[i];
        for (let m = 0; m < N; m++) {
          triN(A[m][0], A[m + 1][0], B[m + 1][0], A[m][1], A[m + 1][1], B[m + 1][1], col, k);
          triN(A[m][0], B[m + 1][0], B[m][0], A[m][1], B[m + 1][1], B[m][1], col, k);
        }
      });
      [
        [aros[0], p[0], D[0].map(x => -x)],
        [aros[aros.length - 1], p[p.length - 1], D[D.length - 1]]
      ].forEach(([A, c, n]) => {
        for (let m = 0; m < N; m++) tri(c, A[m][0], A[m + 1][0], n, col, k);
      });
    }
  };
}
/* Constructor de una escena: op (opacos), tr (transparentes, cada uno con su centro, para pintarlos de atrás a
   adelante), pa (la pared, que se desvanece en su borde), ar (aristas), ins (moldes de las piezas iguales con sus
   copias) y las piezas que las llenan */
function t3Obra() {
  const op = t3Malla(),
    pa = t3Malla(),
    tr = [],
    ar = [],
    moldes = new Map(),
    tramos = [],
    arista = (a, b) => ar.push(...a, ...b),
    vidrio = (f, c, alfa) => {
      const m = t3Malla();
      f(m);
      tr.push({ v: m.v, c, alfa });
    };
  return {
    op,
    pa,
    tr,
    ar,
    arista,
    vidrio,
    /* Pieza opaca que se repite igual (una salida, una caja): clave, lo que la distingue (forma, colores, materiales);
       fr = { x, y, z, d, n }, su lugar y sus ejes en la planta (d y n de largo 1 y a 90°); dibuja(m, fr) la dibuja en
       la malla m con esos ejes. Se dibuja una sola vez, como molde, en su sitio (0, 0, 0) con d = (±1, 0) y n = (0, 1),
       y de cada copia se guarda solo su lugar y su dirección: en la pantalla, lo mismo. Si d y n van al revés (el muro
       con su interior a la derecha), el molde se dibuja con d = (−1, 0), para que la copia solo gire y no se refleje.
       Con T3.sinMoldes (pruebas) se dibuja entera en la malla opaca, como antes, y se anota su tramo */
    pieza(clave, fr, dibuja) {
      const s = fr.d[0] * fr.n[1] - fr.d[1] * fr.n[0] < 0 ? -1 : 1,
        K = s < 0 ? clave + "|−" : clave,
        inst = [fr.x, fr.y, fr.z, s * fr.d[0], s * fr.d[1]];
      if (typeof T3 !== "undefined" && T3.sinMoldes) {
        const a = op.v.length;
        dibuja(op, fr);
        return tramos.push([K, a, op.v.length, inst]);
      }
      let q = moldes.get(K);
      if (!q) {
        const m = t3Malla();
        dibuja(m, { x: 0, y: 0, z: 0, d: [s, 0], n: [0, 1] });
        moldes.set(K, (q = { clave: K, v: m.v, i: [] }));
      }
      q.i.push(...inst);
    },
    // Aristas de una caja
    marco({ x0, x1, y0, y1, z0, z1 }) {
      const e = [
        [x0, y0],
        [x1, y0],
        [x1, y1],
        [x0, y1]
      ];
      e.forEach((a, i) => {
        const b = e[(i + 1) % 4];
        arista([...a, z0], [...b, z0]);
        arista([...a, z1], [...b, z1]);
        arista([...a, z0], [...a, z1]);
      });
    },
    // Caja o cilindro transparente
    solido(h, z0, z1, col, k, alfa) {
      const z = (z0 + z1) / 2;
      if (h.r) vidrio(m => m.cil([h.cx, h.cy, z0], [h.cx, h.cy, z1], h.r, h.r, col, k, 40), [h.cx, h.cy, z], alfa);
      else vidrio(m => m.caja({ ...h, z0, z1 }, col, k), [(h.x0 + h.x1) / 2, (h.y0 + h.y1) / 2, z], alfa);
    },
    fin: (extra = {}) => ({
      op: op.v,
      pa: pa.v,
      tr,
      ar,
      ins: [...moldes.values()].filter(q => q.v.length && q.i.length),
      ...(tramos.length ? { tramos } : {}),
      ...extra
    })
  };
}
// Área con signo de un polígono [[x, y]…] (positiva si va contra el reloj)
const t3AreaSig = P =>
  P.reduce((s, a, i) => s + a[0] * P[(i + 1) % P.length][1] - P[(i + 1) % P.length][0] * a[1], 0) / 2;
/* Triángulos de un polígono simple, cóncavo o no (recorte de orejas): [[i, j, k]…]. Si no puede (polígono que se
   cruza), en abanico */
function t3Triangulos(P) {
  const n = P.length,
    s = t3AreaSig(P) > 0 ? 1 : -1,
    I = [...Array(n).keys()],
    T = [],
    cr = (a, b, c) => ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) * s,
    dentro = (p, a, b, c) => cr(a, b, p) > 1e-12 && cr(b, c, p) > 1e-12 && cr(c, a, p) > 1e-12;
  let vueltas = 0;
  while (I.length > 3 && vueltas < n * n) {
    vueltas++;
    let hecho = false;
    for (let m = 0; m < I.length; m++) {
      const [ia, ib, ic] = [I[(m + I.length - 1) % I.length], I[m], I[(m + 1) % I.length]],
        [a, b, c] = [P[ia], P[ib], P[ic]],
        g = cr(a, b, c);
      // Punto alineado: se quita sin triángulo
      if (Math.abs(g) < 1e-12) {
        I.splice(m, 1);
        hecho = true;
        break;
      }
      if (g < 0 || I.some(j => j !== ia && j !== ib && j !== ic && dentro(P[j], a, b, c))) continue;
      T.push([ia, ib, ic]);
      I.splice(m, 1);
      hecho = true;
      break;
    }
    if (!hecho) break;
  }
  if (I.length === 3) T.push([...I]);
  else for (let m = 1; m + 1 < I.length; m++) T.push([I[0], I[m], I[m + 1]]);
  return T;
}
