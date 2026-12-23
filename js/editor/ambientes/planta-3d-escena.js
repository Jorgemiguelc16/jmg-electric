/* PLANTA EN 3D · ESCENA
   Paredes abiertas hacia la vista, placas y cajas sobre los muros y la escena que se dibuja (`p3Escena`) con el modelo de
   js/editor/ambientes/planta-3d.js, que se carga antes; se separó sin cambiar el código. */
// Con «Abiertas hacia la vista», si la pared de normal n (hacia afuera) se quita con la cámara de ahora
function p3Abiertas() {
  if (P3.pared !== "fondo" || T3.pit > 70) return () => false;
  const y = (T3.yaw * Math.PI) / 180,
    o = [Math.cos(y), Math.sin(y)];
  return n => n[0] * o[0] + n[1] * o[1] > 0.08;
}
// Placa o caja de lado a lado (w) y de alto (hh) sobre el muro m, a la altura z, saliendo prof del muro (corrida lado
// a lo largo del muro)
function p3Placa(op, m, z, w, hh, prof, col, k, sale = 0, lado = 0) {
  const { q, d, n } = m,
    c = [q[0] + n[0] * sale + d[0] * lado, q[1] + n[1] * sale + d[1] * lado],
    P = [
      [c[0] - (d[0] * w) / 2, c[1] - (d[1] * w) / 2],
      [c[0] + (d[0] * w) / 2, c[1] + (d[1] * w) / 2],
      [c[0] + (d[0] * w) / 2 + n[0] * prof, c[1] + (d[1] * w) / 2 + n[1] * prof],
      [c[0] - (d[0] * w) / 2 + n[0] * prof, c[1] - (d[1] * w) / 2 + n[1] * prof]
    ];
  op.losa(P, z + hh / 2, z - hh / 2, col, k);
}
/* Caja octogonal de una salida de alumbrado (criterio de la vista 3D): honda (100 × 55 mm) en las salidas
   empotradas (09-93-53, 54, 56 y 58: dicroicos, paneles y fluorescentes empotrados), normal (100 × 40 mm) en las
   demás, la misma del metrado */
// Caja octogonal de la salida (criterio de Parámetros › Materiales, metOcto en cuadro-metrado.js)
const p3Octogonal = k => metOcto(k) || MET_OCTO.n;
/* Escena: losas, pisos, paredes, salidas, tuberías y montantes. Con un circuito resaltado (P3.res), lo suyo brilla
   en su color y las demás tuberías quedan en gris */
function p3Escena(G) {
  const { op, arista, vidrio, pieza, fin } = t3Obra(),
    R = P3.res,
    C = t3rgb,
    LOSA = C("#cfcac1"),
    PARED = C("#f2efe9"),
    VIDRIO = C("#9db4ca"),
    BLANCO = C("#f5f5f2"),
    OSCURO = C("#2b2f33"),
    LUZ = C("#fff4d6"),
    GRIS = C("#b4bac1"),
    resC = R ? C(dsColCir(R.split("|")[1], R.split("|")[0])) : null;
  // Con huecos (ascensor, ducto, escalera): en trapecios (js/editor/ambientes/zonas-3d.js)
  G.losas.forEach(({ P, z, e, H }) =>
    H
      ? znLosaHueca(op, P, H, z - 0.004, z - e, LOSA, T3_MAT.concreto)
      : op.losa(P, z - 0.004, z - e, LOSA, T3_MAT.concreto)
  );
  G.amb.forEach(({ P, z, h, libre, col, mat, H, sinPiso }) => {
    if (!sinPiso && H) znLosaHueca(op, P, H, z + 0.012, z, C(col), T3_MAT[mat]);
    else if (!sinPiso) op.losa(P, z + 0.012, z, C(col), T3_MAT[mat]);
    const lado = f => P.forEach((a, i) => f(a, P[(i + 1) % P.length]));
    // Solo el contorno: las aristas de las paredes; sin paredes: el borde en el piso
    if (P3.pared === "linea") {
      lado((a, b) => {
        arista([...a, z + h], [...b, z + h]);
        arista([...a, z + 0.014], [...b, z + 0.014]);
        arista([...a, z], [...a, z + h]);
      });
      return;
    }
    if (P3.pared === "sin") return lado((a, b) => arista([...a, z + 0.014], [...b, z + 0.014]));
    if (P3.pared !== "vidrio") return;
    const cx = P.reduce((s, p) => s + p[0], 0) / P.length,
      cy = P.reduce((s, p) => s + p[1], 0) / P.length,
      hh = libre ? Math.min(1.2, h) : h;
    vidrio(
      m =>
        P.forEach((a, i) => {
          const b = P[(i + 1) % P.length];
          if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 1e-6)
            m.cara(
              [
                [...a, z],
                [...b, z],
                [...b, z + hh],
                [...a, z + hh]
              ],
              VIDRIO,
              T3_MAT.vidrio
            );
        }),
      [cx, cy, z + hh / 2],
      libre ? 0.12 : 0.17
    );
    P.forEach((a, i) => arista([...a, z + hh], [...P[(i + 1) % P.length], z + hh]));
  });
  // Noche o mapa: el piso con su luz
  p3LuzPiso(op, G);
  // Columna de referencia: el punto base de cada planta, el mismo punto del edificio en todos los pisos
  if (G.ref && P3.col) {
    const r = 0.06,
      { z, zt } = G.lim;
    op.losa(
      [
        [-r, -r],
        [r, -r],
        [r, r],
        [-r, r]
      ],
      zt + 0.35,
      z,
      C("#e8771e"),
      T3_MAT.pintura
    );
  }
  // Abiertas hacia la vista: sin las paredes que miran al ojo (salvo desde arriba), para ver adentro
  const abre = p3Abiertas();
  G.firma = G.muros.map(m => (abre(m.n) ? 1 : 0)).join("");
  // De noche, cada pared con la luz media de su ambiente
  const noche = P3.luz === "noche";
  G.muros.forEach(({ P, z0, z1, n, ai, v }) => {
    if (abre(n)) return;
    // Rayos X: el muro transparente, para ver las tuberías dentro
    if (P3.rx && P3.tub) {
      vidrio(
        m =>
          P.forEach((a, i) => {
            const b = P[(i + 1) % P.length];
            m.cara(
              [
                [...a, z1],
                [...b, z1],
                [...b, z0],
                [...a, z0]
              ],
              PARED,
              T3_MAT.vidrio
            );
          }),
        [(P[0][0] + P[2][0]) / 2, (P[0][1] + P[2][1]) / 2, (z0 + z1) / 2],
        0.22
      );
      return P.forEach((a, i) => arista([...a, z0], [...P[(i + 1) % P.length], z0]));
    }
    if (!v) return op.losa(P, z0, z1, noche ? p3LuzPared(G, ai, PARED) : PARED, noche ? T3_MAT.ambiente : T3_MAT.pared);
    // Mampara de vidrio: sus caras transparentes y el borde de arriba
    vidrio(
      m => {
        P.forEach((a, i) => {
          const b = P[(i + 1) % P.length];
          m.cara(
            [
              [...a, z1],
              [...b, z1],
              [...b, z0],
              [...a, z0]
            ],
            VIDRIO,
            T3_MAT.vidrio
          );
        });
        m.cara(
          P.map(p => [...p, z0]),
          VIDRIO,
          T3_MAT.vidrio
        );
      },
      [(P[0][0] + P[2][0]) / 2, (P[0][1] + P[2][1]) / 2, (z0 + z1) / 2],
      0.3
    );
    P.forEach((a, i) => arista([...a, z0], [...P[(i + 1) % P.length], z0]));
  });
  // Columnas circulares (js/editor/ambientes/muros-3d.js): cilindros lisos; con Rayos X, transparentes
  (G.colsC || []).forEach(({ c, r, z0, z1 }) => {
    const a = [c[0], c[1], z0],
      b = [c[0], c[1], z1];
    if (P3.rx && P3.tub)
      return vidrio(m => m.cil(a, b, r, r, PARED, T3_MAT.vidrio, 40), [c[0], c[1], (z0 + z1) / 2], 0.22);
    op.cil(a, b, r, r, PARED, T3_MAT.pared, 40);
  });
  // Peldaños y barandas de las escaleras, fondos y cabinas de los ascensores
  zn3Pintar(op, arista, G);
  // Puertas, ventanas y portones en sus vanos (no en las paredes quitadas hacia la vista)
  abPintar(op, vidrio, G, abre);
  /* Salidas: cada una es una pieza (t3Obra, js/ventanas/mallas-3d.js), dibujada una vez como molde por cada forma y
     colores, y repetida en su lugar: lo del techo y el piso, solo corrido (fT); lo del muro, con los ejes del muro (fM) */
  const OCTO = C("#a7b1ba"),
    fT = (x, y, z) => ({ x, y, z, d: [1, 0], n: [0, 1] }),
    fM = (m, z) => ({ x: m.q[0], y: m.q[1], z, d: m.d, n: m.n }),
    mu = f => ({ q: [f.x, f.y], d: f.d, n: f.n }),
    clave = (...a) => JSON.stringify(a);
  G.sims.forEach(({ k, p: [x, y, z], hr, techo, tipo, muro, col, cir, sis }) => {
    // De otro sistema (P3.sis): en gris o no se dibuja
    const vs = p3SisVer(sis);
    if (vs === "ocu") return;
    const res = R && cir === R,
      BL = vs ? GRIS : BLANCO,
      LZ = vs ? GRIS : LUZ,
      c = res ? resC : vs ? GRIS : C(col);
    if (techo) {
      // Caja octogonal de la salida (100 mm), sobre el techo: la tubería llega a ella y la luminaria cuelga debajo
      const o = tipo === "luz" ? p3Octogonal(k) : null,
        r = tipo === "luz" ? 0.15 : 0.07,
        luz = tipo === "luz",
        // De noche, toda la luminaria encendida (se ve también desde arriba)
        brilla = luz && P3.luz === "noche",
        [cA, mA] = brilla ? [LZ, T3_MAT.luz] : [res ? c : BL, T3_MAT.plastico],
        [cB, mB] = luz ? [LZ, T3_MAT.luz] : [c, T3_MAT.plastico];
      return pieza(clave("techo", o && o.h, r, cA, mA, cB, mB), fT(x, y, z), (m, f) => {
        if (o) m.cil([f.x, f.y, f.z], [f.x, f.y, f.z + o.h], 0.054, 0.054, OCTO, T3_MAT.galvanizado, 8);
        m.cil([f.x, f.y, f.z], [f.x, f.y, f.z - 0.025], r, r, cA, mA, 28);
        m.cil([f.x, f.y, f.z - 0.025], [f.x, f.y, f.z - 0.035], r * 0.8, r * 0.8, cB, mB, 28);
      });
    }
    if (muro) {
      if (tipo === "tab") {
        // Gabinete: su borde de arriba a la altura del tablero
        const cG = res ? c : C("#d4d8dd");
        return pieza(clave("tab", cG), fM(muro, z - 0.2), (m, f) => {
          const w = mu(f);
          p3Placa(m, w, f.z, 0.3, 0.4, 0.09, cG, T3_MAT.pintura);
          p3Placa(m, w, f.z, 0.26, 0.36, 0.004, C("#c3c8ce"), T3_MAT.pintura, 0.09);
          p3Placa(m, w, f.z, 0.012, 0.06, 0.012, OSCURO, T3_MAT.plastico, 0.094);
        });
      }
      // Tomacorriente doble: placa horizontal con las dos tomas lado a lado; interruptor: placa vertical
      if (tipo === "toma") {
        const cP = res ? c : BL;
        return pieza(clave("toma", cP, c), fM(muro, z), (m, f) => {
          const w = mu(f);
          p3Placa(m, w, f.z, 0.12, 0.075, 0.01, cP, T3_MAT.plastico);
          [-0.028, 0.028].forEach(dl =>
            p3Placa(m, w, f.z + 0.004, 0.026, 0.034, 0.004, OSCURO, T3_MAT.plastico, 0.009, dl)
          );
          // Un punto del color de su sistema, para distinguirla
          p3Placa(m, w, f.z - 0.028, 0.012, 0.008, 0.003, c, T3_MAT.plastico, 0.01);
        });
      }
      if (tipo === "int") {
        const cP = res ? c : BL,
          cT = res ? c : C("#e9e9e4");
        return pieza(clave("int", cP, cT, c), fM(muro, z), (m, f) => {
          const w = mu(f);
          p3Placa(m, w, f.z, 0.075, 0.12, 0.01, cP, T3_MAT.plastico);
          p3Placa(m, w, f.z, 0.028, 0.05, 0.008, cT, T3_MAT.plastico, 0.009);
          p3Placa(m, w, f.z - 0.048, 0.012, 0.008, 0.003, c, T3_MAT.plastico, 0.01);
        });
      }
      const cC = res ? c : tipo === "luz" ? BL : c;
      return pieza(clave("pared", cC, tipo === "luz" && LZ), fM(muro, z), (m, f) => {
        const w = mu(f);
        p3Placa(m, w, f.z, 0.12, 0.12, 0.05, cC, T3_MAT.plastico);
        if (tipo === "luz") p3Placa(m, w, f.z, 0.09, 0.08, 0.006, LZ, T3_MAT.luz, 0.05);
      });
    }
    // Tomacorriente en el piso (09-93-14/16): caja de piso al ras del acabado, con su marco de acero inoxidable, la
    // tapa de protección (con su bisagra y su ranura para levantarla) y un punto del color de su sistema
    if (/Piso$/.test(k)) {
      const [cM, cT] = res ? [c, c] : [C("#b7bec5"), C("#cfd4d9")];
      return pieza(clave("piso", cM, cT, c), fT(x, y, z - hr + 0.012), (m, f) => {
        const q = (r, a, b, col, mt) =>
          m.caja({ x0: f.x - r, x1: f.x + r, y0: f.y - r, y1: f.y + r, z0: f.z + a, z1: f.z + b }, col, mt);
        q(0.07, 0.005, 0, cM, T3_MAT.metal);
        q(0.058, 0.008, 0.005, cT, T3_MAT.metal);
        m.caja(
          { x0: f.x - 0.05, x1: f.x + 0.05, y0: f.y + 0.052, y1: f.y + 0.056, z0: f.z + 0.01, z1: f.z + 0.008 },
          C("#8e969e"),
          T3_MAT.metal
        );
        m.caja(
          { x0: f.x - 0.018, x1: f.x + 0.018, y0: f.y - 0.05, y1: f.y - 0.044, z0: f.z + 0.0085, z1: f.z + 0.0075 },
          OSCURO,
          T3_MAT.plastico
        );
        m.caja(
          { x0: f.x + 0.035, x1: f.x + 0.045, y0: f.y - 0.05, y1: f.y - 0.04, z0: f.z + 0.009, z1: f.z + 0.008 },
          c,
          T3_MAT.plastico
        );
      });
    }
    // Sin muro cerca o al ras del piso: una caja
    pieza(clave("caja", c), fT(x, y, z + Math.max(0, 0.08 - hr)), (m, f) =>
      m.caja(
        { x0: f.x - 0.06, x1: f.x + 0.06, y0: f.y - 0.06, y1: f.y + 0.06, z0: f.z + 0.08, z1: f.z - 0.08 },
        c,
        T3_MAT.plastico,
        0.012
      )
    );
  });
  // Tuberías en el color de su circuito; alimentadores, gruesos y oscuros; montantes y cajas de paso, galvanizados
  const [TA, MON, CAJA] = ["#37474f", "#7d8a96", "#a7b1ba"].map(C);
  G.tubs.forEach(({ pts, piso, ali, col, cirs, sis }) => {
    const vs = p3SisVer(sis);
    if (pts.length < 2 || vs === "ocu") return;
    const en = R && cirs.includes(R),
      sc = p3SisCol(sis),
      r = ali ? 0.026 : en ? 0.024 : vs ? 0.011 : 0.016,
      c = R ? (en ? resC : GRIS) : vs ? GRIS : ali ? TA : C(sc || col || (piso ? DS_SIS.tubP.col : DS_SIS.tubT.col));
    op.tubo(pts, r, c, en ? T3_MAT.luz : T3_MAT.plastico, r * 4, 10);
  });
  G.verts.forEach(({ p: [a, b], sis }) => {
    const vs = p3SisVer(sis);
    if (vs !== "ocu")
      op.cil(a, b, 0.016, 0.016, R || vs ? GRIS : C(p3SisCol(sis) || DS_SIS.tubT.col), T3_MAT.plastico, 10);
  });
  G.mon.forEach(({ p: [a, b] }) => op.cil(a, b, 0.032, 0.032, MON, T3_MAT.galvanizado, 14));
  /* Cajas de paso de 100 × 100 × 50 mm (criterio, la del metrado), empotradas con la tapa al ras: en la losa (la
     tapa en el techo), en el contrapiso (la tapa en el piso) o en el muro; con Rayos X, a la vista con sus tuberías.
     Las de los montantes y las que no tienen nivel, una caja */
  const TAPA = C("#c4cbd1"),
    TORN = C("#6f7880"),
    caja = (m, x, y, r, a, b, col, k = T3_MAT.galvanizado) =>
      m.caja({ x0: x - r, x1: x + r, y0: y - r, y1: y + r, z0: a, z1: b }, col, k),
    rx = !!P3.rx;
  G.cajas.forEach(({ p: [x, y, z], nv, zb, hT, muro }) => {
    if (nv === "techo")
      return pieza(clave("cTecho", rx), fT(x, y, zb + hT), (m, f) => {
        const zt = f.z;
        caja(m, f.x, f.y, 0.05, rx ? zt : zt + 0.05, rx ? zt - 0.05 : zt, CAJA);
        const zl = rx ? zt - 0.05 : zt;
        caja(m, f.x, f.y, 0.056, zl, zl - 0.003, TAPA);
        [-1, 1].forEach(sg =>
          caja(m, f.x + sg * 0.038, f.y + sg * 0.038, 0.005, zl - 0.003, zl - 0.0045, TORN, T3_MAT.metal)
        );
      });
    if (nv === "piso")
      return pieza(clave("cPiso", rx), fT(x, y, zb + 0.012), (m, f) => {
        const zp = f.z;
        caja(m, f.x, f.y, 0.05, rx ? zp + 0.05 : zp, rx ? zp : zp - 0.05, CAJA);
        const zl = rx ? zp + 0.05 : zp;
        caja(m, f.x, f.y, 0.056, zl + 0.003, zl, TAPA);
        [-1, 1].forEach(sg =>
          caja(m, f.x + sg * 0.038, f.y + sg * 0.038, 0.005, zl + 0.0045, zl + 0.003, TORN, T3_MAT.metal)
        );
      });
    // En el muro: la tapa al ras del muro y la caja adentro (con Rayos X se ve la caja)
    if (nv === "pared" && muro)
      return pieza(clave("cPared"), fM(muro, z), (m, f) => {
        const w = mu(f);
        p3Placa(m, w, f.z, 0.112, 0.112, 0.004, TAPA, T3_MAT.galvanizado);
        [-1, 1].forEach(sg =>
          p3Placa(m, w, f.z + sg * 0.038, 0.01, 0.01, 0.002, TORN, T3_MAT.metal, 0.004, sg * 0.038)
        );
      });
    pieza(clave("cSuelta"), fT(x, y, z), (m, f) =>
      m.caja(
        { x0: f.x - 0.06, x1: f.x + 0.06, y0: f.y - 0.06, y1: f.y + 0.06, z0: f.z + 0.05, z1: f.z - 0.05 },
        CAJA,
        T3_MAT.galvanizado,
        0.008
      )
    );
  });
  // Lo que en la obra va en una caja (js/editor/dibujo/cajas-paso.js): un aro naranja (Revisión del diseño)
  if (P3.tub)
    (G.cpAviso || []).forEach(([x, y, z]) => {
      op.cil([x, y, z - 0.004], [x, y, z + 0.004], 0.1, 0.1, C("#e8771e"), T3_MAT.luz, 24);
      op.cil([x, y, z - 0.006], [x, y, z + 0.006], 0.075, 0.075, C("#fff3e6"), T3_MAT.luz, 24);
    });
  const L = G.lineas;
  for (let j = 0; j + 5 < L.length; j += 6) arista(L.slice(j, j + 3), L.slice(j + 3, j + 6));
  return fin();
}
