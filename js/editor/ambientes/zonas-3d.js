/* ZONAS ESPECIALES EN LA VISTA 3D (js/editor/ambientes/zonas.js dice qué es cada zona)
   · Ascensor y ducto: un hueco que atraviesa todos los pisos (del de más abajo al último, sin la azotea salvo que
     esté marcado en ella), aunque esté marcado en un solo piso (todos los pisos comparten los ejes de su punto
     base). En cada piso: sus muros, el hueco abierto en la losa (menos en el de abajo, que tiene su fondo) y, en el
     ascensor, la puerta de acero de dos hojas hacia el lado elegido (o hacia el centro de la planta) y la cabina en
     el piso de abajo.
   · Escalera: los peldaños se arman con la contrahuella (criterio) y el alto de piso a piso, en un tramo o en U con
     descanso (znEscalera), hasta el piso de arriba, cuya losa se abre; con su baranda.
   Criterios de dibujo, solo para la vista 3D: no entran en el cálculo ni en las láminas. */
const zn3Centro = P => P.reduce((c, p) => [c[0] + p[0] / P.length, c[1] + p[1] / P.length], [0, 0]);
// Zonas del edificio en metros (ejes del punto base de cada planta): huecos (ascensor y ducto) y escaleras
function zn3Zonas(A, pisos, f) {
  const huecos = [],
    escs = [];
  pisos.forEach((q, j) =>
    q.plantas.forEach(({ i, bx, by }) => {
      const mias = A.filter(a => i < 0 || dpPlantaEl(a) === i),
        M = ([x, y]) => [(x - bx) * f, (y - by) * f],
        todo = mias.flatMap(a => znPol(a).map(M)),
        cen = todo.length ? zn3Centro(todo) : [0, 0];
      mias.forEach(a => {
        const t = znDe(a);
        if (!t) return;
        const P = znPol(a).map(M);
        if (P.length < 3) return;
        if (t === "esc") return escs.push({ a, P, j });
        // El mismo hueco marcado en varios pisos: uno solo (el primero, el de más abajo)
        const c = zn3Centro(P),
          o = huecos.find(h => h.t === t && (plDentro(c[0], c[1], h.P.flat()) || plDentro(h.c[0], h.c[1], P.flat())));
        if (o) return o.js.push(j);
        huecos.push({ t, a, P, c, cen, js: [j] });
      });
    })
  );
  const ult = pisos.reduce((m, q, j) => (q.piso === undefined || q.piso > 0 ? j : m), 0);
  huecos.forEach(h => {
    h.j0 = 0;
    h.j1 = Math.max(ult, ...h.js);
    // La puerta del ascensor: hacia el lado elegido o, sin elegir, hacia el centro de la planta
    const s = h.a.ar.sube;
    h.E = znEjes(h.P, Number.isFinite(s) ? s : (Math.atan2(h.cen[1] - h.c[1], h.cen[0] - h.c[0]) * 180) / Math.PI);
  });
  return { huecos, escs };
}
// Puertas de ascensor del piso j (metros de la planta), corridas al muro: abren su vano en las paredes del plano
function zn3Vanos(Z, j, kq) {
  return Z.huecos
    .filter(h => h.t === "asc" && h.E && j >= h.j0 && j <= h.j1)
    .map(h => {
      const E = h.E,
        vm = (E.v0 + E.v1) / 2,
        w = Math.min(ZN_PUERTA[0], (E.v1 - E.v0) * 0.8) / 2,
        u = E.u1 + 0.06;
      return {
        id: `zn:${h.a.id}:${kq}`,
        t: "asc",
        a: znPt(E, u, vm - w),
        b: znPt(E, u, vm + w),
        z0: 0,
        z1: ZN_PUERTA[1]
      };
    });
}
// Lo de las zonas en el piso j: muros del hueco, su fondo y la cabina; peldaños y baranda de las escaleras
function zn3Planta(G, Z, { j, q, top, hEnt, hT, hP, muros, pisos }) {
  G.znS = G.znS || [];
  G.znR = G.znR || [];
  G.znHecho = G.znHecho || new Set();
  Z.huecos.forEach((h, k) => {
    if (j < h.j0 || j > h.j1 || G.znHecho.has(`${k}|${j}`)) return;
    G.znHecho.add(`${k}|${j}`);
    if (muros) p3Paredes(G, h.P, q.z, hP || (j < h.j1 ? hEnt : hT), [], zn3Vanos({ huecos: [h] }, j, q.k));
    if (j === h.j0) {
      // Fondo del hueco y, en el ascensor, la cabina (con un respiro de 8 cm a los muros)
      G.znS.push({ Q: h.P, t: q.z + 0.006, b: q.z - 0.004, col: "#4b5157", k: "concreto" });
      const E = h.E;
      if (h.t === "asc" && E) {
        const m = 0.08,
          Q = [
            [E.u0 + m, E.v0 + m],
            [E.u1 - m, E.v0 + m],
            [E.u1 - m, E.v1 - m],
            [E.u0 + m, E.v1 - m]
          ].map(([u, v]) => znPt(E, u, v));
        if (E.u1 - E.u0 > 2.5 * m && E.v1 - E.v0 > 2.5 * m) {
          G.znS.push({ Q, t: q.z + 2.3, b: q.z + 0.02, col: "#c4cad0", k: "metal", filo: true });
          G.znS.push({ Q, t: q.z + 2.34, b: q.z + 2.3, col: "#8f979f", k: "metal" });
        }
      }
    }
    if (q === top)
      G.rotulos.push({ t: h.a.ar.n || ZN_TIPOS[h.t].n, s: "atraviesa los pisos", p: [h.c[0], h.c[1], q.z + 0.02] });
  });
  Z.escs.forEach(e => {
    if (e.j !== j) return;
    const H = pisos[j + 1] ? pisos[j + 1].z - q.z : hEnt,
      E = znEscalera(e.P, e.a.ar.sube, H, znCh(e.a), 1);
    if (!E) return;
    const caja = (u0, u1, v0, v1, t, b, filo) =>
      G.znS.push({
        Q: [
          [u0, v0],
          [u1, v0],
          [u1, v1],
          [u0, v1]
        ].map(([u, v]) => znPt(E, u, v)),
        t: q.z + t,
        b: q.z + Math.max(0, b),
        col: "#d3cdc3",
        k: "concreto",
        filo
      });
    // Cada peldaño con su losa debajo (15 cm): por abajo queda escalonada
    E.tramos.forEach(T => {
      const p = (T.u1 - T.u0) / T.n;
      for (let i = 0; i < T.n; i++) {
        const t = T.h0 + (i + 1) * E.r,
          [a, b] = T.dir > 0 ? [T.u0 + i * p, T.u0 + (i + 1) * p] : [T.u1 - (i + 1) * p, T.u1 - i * p];
        caja(a, b, T.v0, T.v1, t, t - E.r - 0.15, true);
      }
    });
    if (E.descanso) {
      const D = E.descanso;
      caja(D.u0, D.u1, D.v0, D.v1, D.h, D.h - 0.17, true);
    }
    // Baranda a 0.90 m sobre la nariz de los peldaños: en un tramo, a su izquierda; en U, en el ojo entre los tramos
    const R = 0.9,
      tubo = (a, b) => G.znR.push([a, b]),
      pz = (u, v, z) => [...znPt(E, u, v), q.z + z],
      poste = (u, v, z) => tubo(pz(u, v, z), pz(u, v, z + R));
    E.tramos.forEach((T, i) => {
      const p = (T.u1 - T.u0) / T.n,
        v = E.tipo === "U" ? (i === 0 ? T.v1 - 0.04 : T.v0 + 0.04) : T.v1 - 0.04,
        ini = T.dir > 0 ? T.u0 + p / 2 : T.u1 - p / 2,
        fin = T.dir > 0 ? T.u1 - p / 2 : T.u0 + p / 2,
        z0 = T.h0 + E.r,
        z1 = T.h0 + T.n * E.r;
      tubo(pz(ini, v, z0 + R), pz(fin, v, z1 + R));
      const n = Math.max(1, Math.ceil(Math.abs(fin - ini) / 1.2));
      for (let s = 0; s <= n; s++) poste(ini + ((fin - ini) * s) / n, v, z0 + ((z1 - z0) * s) / n);
    });
    if (E.tipo === "U") {
      // Une las dos barandas por el borde del descanso
      const D = E.descanso,
        [T0, T1] = E.tramos,
        z = D.h + R;
      tubo(pz(T0.u1 - (T0.u1 - T0.u0) / T0.n / 2, T0.v1 - 0.04, z), pz(D.u0, T0.v1 - 0.04, z));
      tubo(pz(D.u0, T0.v1 - 0.04, z), pz(D.u0, T1.v0 + 0.04, z));
      tubo(pz(D.u0, T1.v0 + 0.04, z), pz(T1.u1 - (T1.u1 - T1.u0) / T1.n / 2, T1.v0 + 0.04, z));
    }
  });
}
/* Huecos en las losas y los pisos: los ascensores y ductos en sus pisos (menos el de abajo) y la escalera en la losa
   del piso de arriba. Si el piso es el mismo hueco, no se dibuja */
function zn3Huecos(G, Z, pisos) {
  // en: huecos de las losas; enPiso: también en los pisos de los ambientes (el de abajo del hueco deja ver su fondo)
  const en = new Map(),
    enPiso = new Map(),
    poner = (M, j, P) => {
      if (j < 0 || j >= pisos.length) return;
      const z = pisos[j].z.toFixed(3);
      if (!M.has(z)) M.set(z, []);
      M.get(z).push(P);
    };
  Z.huecos.forEach(h => {
    for (let j = h.j0; j <= h.j1; j++) {
      if (j > h.j0) poner(en, j, h.P);
      poner(enPiso, j, h.P);
    }
  });
  Z.escs.forEach(e => [en, enPiso].forEach(M => poner(M, e.j + 1, e.P)));
  if (!enPiso.size) return;
  const cortar = (o, M) => {
    const Hs = M.get(o.z.toFixed(3));
    if (!Hs) return;
    const s = Math.abs(t3AreaSig(o.P)),
      oc = zn3Centro(o.P);
    Hs.forEach(H => {
      const c = zn3Centro(H);
      if (Math.abs(t3AreaSig(H)) >= s * 0.9 && plDentro(oc[0], oc[1], H.flat())) o.sinPiso = true;
      else if (plDentro(c[0], c[1], o.P.flat())) (o.H = o.H || []).push(H);
    });
  };
  G.losas.forEach(o => cortar(o, en));
  G.losas = G.losas.filter(o => !o.sinPiso);
  G.amb.forEach(o => cortar(o, enPiso));
}
/* Losa del polígono P con los huecos H, entre z0 (arriba) y z1 (abajo): en franjas entre las alturas de los vértices,
   cada franja en trapecios (par e impar: lo que queda dentro de P y fuera de los huecos) */
function znLosaHueca(op, P, H, z0, z1, col, k) {
  const anillos = [P, ...H],
    ed = [];
  anillos.forEach(R =>
    R.forEach((a, i) => {
      const b = R[(i + 1) % R.length];
      if (Math.abs(a[1] - b[1]) > 1e-9) ed.push([a, b]);
    })
  );
  const ys = [...new Set(anillos.flat().map(p => p[1]))].sort((x, y) => x - y),
    xEn = ([a, b], y) => a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]);
  for (let i = 0; i + 1 < ys.length; i++) {
    const [y0, y1] = [ys[i], ys[i + 1]];
    if (y1 - y0 < 1e-7) continue;
    const ym = (y0 + y1) / 2,
      cr = ed
        .filter(([a, b]) => a[1] < ym !== b[1] < ym)
        .map(e => ({ e, x: xEn(e, ym) }))
        .sort((p, q) => p.x - q.x);
    for (let j = 0; j + 1 < cr.length; j += 2) {
      const [A, B] = [cr[j].e, cr[j + 1].e],
        Q = [
          [xEn(A, y0), y0],
          [xEn(B, y0), y0],
          [xEn(B, y1), y1],
          [xEn(A, y1), y1]
        ].filter((p, m, L) => Math.hypot(p[0] - L[(m + 1) % 4][0], p[1] - L[(m + 1) % 4][1]) > 1e-9);
      if (Q.length >= 3) op.losa(Q, z0, z1, col, k);
    }
  }
}
// Dibujo: peldaños, descansos, fondos y cabinas; las barandas de acero
function zn3Pintar(op, arista, G) {
  const C = t3rgb,
    ACERO = C("#7f878f");
  (G.znS || []).forEach(({ Q, t, b, col, k, filo }) => {
    op.losa(Q, t, b, C(col), T3_MAT[k]);
    if (filo) Q.forEach((a, i) => arista([...a, t], [...Q[(i + 1) % Q.length], t]));
  });
  (G.znR || []).forEach(([a, b]) => op.cil(a, b, 0.022, 0.022, ACERO, T3_MAT.metal, 12));
}
// Puerta de ascensor en su vano (aberturas-3d.js, abPintar): marco de acero en todo el muro y dos hojas cerradas
function zn3PuertaAsc(caja, { L, w }, z0, z1) {
  const ACERO = t3rgb("#b9c0c7"),
    MARCO = t3rgb("#8a929a"),
    e = 0.06,
    [s0, s1] = [w / 2 - 0.015, w / 2 + 0.015],
    m = L / 2;
  caja(0, e, -0.01, w + 0.01, z0, z1, MARCO, T3_MAT.metal);
  caja(L - e, L, -0.01, w + 0.01, z0, z1, MARCO, T3_MAT.metal);
  caja(0, L, -0.01, w + 0.01, z1 - e, z1, MARCO, T3_MAT.metal);
  // Umbral de acero y las dos hojas
  caja(0, L, -0.01, w + 0.01, z0, z0 + 0.016, MARCO, T3_MAT.metal);
  caja(e, m - 0.004, s0, s1, z0 + 0.016, z1 - e, ACERO, T3_MAT.metal);
  caja(m + 0.004, L - e, s0, s1, z0 + 0.016, z1 - e, ACERO, T3_MAT.metal);
}
