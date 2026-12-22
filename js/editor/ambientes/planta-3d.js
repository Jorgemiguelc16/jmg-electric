/* PLANTA EN 3D · MODELO Y ESCENA (editor de diseño)
   El edificio en tres dimensiones con lo dibujado en el editor, para la vista 3D del editor (js/editor/ambientes/
   planta-3d-vista.js, botón 2D | 3D de la barra de estado):
   - cada planta a la altura de su piso (altura de entrepiso de Parámetros), alineada por su punto base; el área del
     piso (o, si no la hay, los ambientes) es la losa de concreto;
   - cada ambiente con su piso (madera, cerámico en baños, cocina y lavandería, cemento en patios y garajes) y sus
     paredes de enlucido de 12 cm hacia afuera de su contorno, con el vano de cada puerta del plano (p3Puertas) y su
     dintel a 2.10 m (criterio de dibujo); o abiertas hacia la vista (sin las que tapan lo de adentro), cortadas a
     1.50 m, bajas (1 m), transparentes, solo el contorno o sin paredes (P3_PAREDES);
   - las salidas a su altura de montaje, la misma del cálculo (p3Alturas): luminarias con su difusor encendido, placas
     de tomacorrientes e interruptores sobre el muro más cercano, el tablero como gabinete;
   - las tuberías y los montantes, como los mide el cálculo (p3Tuberias), en el color de su circuito.
   Se ve todo el edificio o hasta un piso; un circuito se puede resaltar. Solo muestra: no cambia el diseño ni el
   cálculo. Usa el visor de js/ventanas/visor-3d.js. */
const P3 = {
  sel: "todo",
  plano: false,
  sal: true,
  alt: false,
  tub: true,
  // Rayos X: los muros transparentes y las tuberías a la vista; sin él, empotradas en el piso, el techo y los muros
  rx: false,
  pared: "solida",
  res: "",
  /* Sistema a la vista (js/editor/laminas/laminas-sistemas.js): todos (""), alumbrado, tomacorrientes o
     comunicaciones; lo demás atenuado («ate») u oculto («ocu»); tuberías con el color de su sistema */
  sis: "",
  sisO: "ate",
  colSis: false,
  // Luz: día, noche (simulación) o mapa de iluminancia (js/editor/ambientes/planta-3d-luz.js)
  luz: "dia",
  // Columna de referencia (los puntos base) a la vista
  col: true,
  /* Muros: dibujados a mano (js/editor/ambientes/muros-dibujo.js), automáticos del plano de arquitectura
     (js/editor/ambientes/muros-3d.js) o de los contornos de las áreas; sin muros dibujados, de las áreas */
  muros: "dib"
};
// Tipos de paredes: [clave, nombre, alto (null: hasta el techo), con muro sólido]
const P3_PAREDES = [
  ["solida", "Completas", null, true],
  ["fondo", "Abiertas hacia la vista", null, true],
  ["media", "Cortadas a 1.50 m", 1.5, true],
  ["baja", "Bajas (1 m)", 1, true],
  ["vidrio", "Transparentes", null, false],
  ["linea", "Solo el contorno", null, false],
  ["sin", "Sin paredes", null, false]
];
const p3Pared = () => P3_PAREDES.find(q => q[0] === P3.pared) || P3_PAREDES[0];
// Vistas de la planta: [giro, inclinación] en grados; desde más arriba que en los equipos, para ver adentro
const P3_VISTAS = {
  iso: [-56, 40],
  sup: [-90, 89.9],
  fre: [-90, 14],
  atr: [90, 14],
  izq: [180, 14],
  der: [0, 14]
};
// Alto de los vanos de puerta y espesor de las paredes (criterios de dibujo, no del cálculo)
const P3_PUERTA = 2.1,
  P3_MURO = 0.12;
// Piso de cada tipo de ambiente: [color, material]
const P3_PISO = {
  bano: ["#e4e6e4", "ceramica"],
  lav: ["#dfe2e1", "ceramica"],
  coc: ["#ebe6dc", "ceramica"],
  esc: ["#cfcbc4", "concreto"],
  gar: ["#bdb9b1", "concreto"],
  terr: ["#c4c0b6", "concreto"],
  patio: ["#c4c0b6", "concreto"],
  libre: ["#c4c0b6", "concreto"],
  otro: ["#c29a6e", "madera"]
};
const p3Num = (id, d) => {
  const v = parseFloat(($(id) || {}).value);
  return v > 0 ? v : d;
};
/* Alturas de montaje como en el cálculo desde el plano (js/calculo/calculo-plano.js): la propia del elemento o la
   de Parámetros › Alturas; los tomacorrientes de un circuito de cocina, a la de cocina. null: sigue a su tubería */
function p3Alturas() {
  const c = ctx(),
    A = c.alt,
    tc = new Set();
  try {
    const R = planoCalc(EPL, c, { al_p: 0, tg_p: 0, tc_p: 0, hEnt: p3Num("hEnt", 3.1) });
    (R ? R.tabs : []).forEach(tb => tb.circs.forEach(q => q.tipo === "tc" && q.sal.forEach(s => tc.add(s.id))));
  } catch (e) {
    // Sin cálculo, los tomacorrientes van a la altura general
  }
  return el => {
    if (Number.isFinite(el.h)) return el.h;
    const a = plArt(el.k)[1];
    if (a === null) return null;
    if (a === "T") return A.techo;
    if (typeof a === "number") return a;
    if (a === "toma" && tc.has(el.id)) return A.tomaC;
    return A[a] ?? 0;
  };
}
/* Pisos del edificio: [{ k, n, z, plantas: [{ i, bx, by }] }], de abajo hacia arriba. Sin plantas encuadradas, uno
   solo con todo el diseño */
function p3Pisos(A, hEnt) {
  const PL = (EPL && EPL.plantas) || [];
  if (!PL.length) {
    const xs = A.flatMap(e => e.pts.filter((v, i) => i % 2 === 0)),
      ys = A.flatMap(e => e.pts.filter((v, i) => i % 2 === 1));
    return [{ k: "1", n: "Planta", z: 0, plantas: [{ i: -1, bx: Math.min(...xs), by: Math.min(...ys) }] }];
  }
  const M = new Map();
  PL.forEach((p, i) => {
    const piso = plPisoPlanta(p, i),
      k = String(piso);
    if (!M.has(k)) M.set(k, { k, piso, n: p.n || dpNomPiso(piso), plantas: [] });
    M.get(k).plantas.push({ i, bx: dpTieneBase(p) ? p.bx : p.x0, by: dpTieneBase(p) ? p.by : p.y0 });
  });
  // El sótano abajo, la azotea («No se cuenta») arriba
  const orden = q => (q.piso === 0 ? -0.5 : q.piso < 0 ? 1e3 : q.piso),
    L = [...M.values()].sort((a, b) => orden(a) - orden(b)),
    i1 = Math.max(
      0,
      L.findIndex(q => q.piso > 0)
    );
  L.forEach((q, j) => (q.z = (j - i1) * hEnt));
  return L;
}
/* Alineación de los pisos (js/editor/ambientes/alinear-pisos.js), guardada mientras no cambien las plantas: con los
   puntos base de ahora, cuánto se corre cada piso respecto del plano de arquitectura */
let P3_ALI = { k: "", r: null };
function p3Alineacion() {
  const k =
    JSON.stringify(EPL.plantas.map(p => [p.x0, p.y0, p.x1, p.y1, p.bx, p.by])) +
    EPL.ocultas.join() +
    (typeof PL_BORR !== "undefined" ? PL_BORR.size : 0);
  if (P3_ALI.k !== k) P3_ALI = { k, r: apsComprobar() };
  return P3_ALI.r || {};
}
// Puertas del plano de arquitectura (el barrido de la hoja): bisagra y los dos extremos del arco, en el dibujo
function p3Puertas() {
  if (typeof PL_MOD === "undefined" || !PL_MOD || !Array.isArray(PL_MOD.trazos)) return [];
  return PL_MOD.trazos
    .filter(dpEsBarrido)
    .map(dpRadiosPuerta)
    .filter(Boolean)
    .map(([hx, hy, ax, ay, bx, by]) => ({
      h: [hx, hy],
      e: [
        [ax, ay],
        [bx, by]
      ]
    }));
}
/* Paredes de un ambiente: por cada lado del contorno (metros, sobre el piso z), una pared de espesor P3_MURO hacia
   afuera, partida en los vanos de las puertas (con su dintel). D: puertas del plano en metros de esta planta; V:
   puertas, ventanas y portones marcados (js/editor/ambientes/aberturas-3d.js), con su alféizar y su alto */
function p3Paredes(G, P, z, h, D, V = []) {
  const s = t3AreaSig(P) > 0 ? 1 : -1,
    w = P3_MURO;
  P.forEach((a, i) => {
    const b = P[(i + 1) % P.length],
      L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 0.02) return;
    const d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L],
      // Hacia afuera: a la derecha del lado si el contorno va contra el reloj
      n = [d[1] * s, -d[0] * s],
      t = q => (q[0] - a[0]) * d[0] + (q[1] - a[1]) * d[1],
      dist = q => Math.abs((q[0] - a[0]) * d[1] - (q[1] - a[1]) * d[0]),
      vanos = [];
    D.forEach(({ h: H, e }) => {
      const th = t(H);
      if (dist(H) > 0.35 || th < -0.3 || th > L + 0.3) return;
      const E = e.reduce((m, q) => (dist(q) < dist(m) ? q : m));
      if (dist(E) > 0.35) return;
      const [v0, v1] = [th, t(E)].sort((x, y) => x - y).map(v => Math.max(0, Math.min(L, v)));
      if (v1 - v0 > 0.4) vanos.push({ v0, v1, z0: 0, z1: P3_PUERTA });
    });
    V.forEach(v => {
      if (dist(v.a) > 0.35 || dist(v.b) > 0.35) return;
      const [v0, v1] = [t(v.a), t(v.b)].sort((x, y) => x - y).map(u => Math.max(0, Math.min(L, u)));
      if (v1 - v0 < 0.15 || v.z0 >= h - 0.02) return;
      vanos.push({ v0, v1, z0: v.z0, z1: v.z1 });
      abRegistrar(G, v, a, d, n, w, v0, v1, z, h);
    });
    // Tramos llenos entre los vanos (los extremos se alargan el espesor, para cerrar las esquinas); en cada tramo,
    // la pared sin las alturas de sus vanos: dintel encima, antepecho debajo de las ventanas
    const pieza = (u0, u1, z0, z1) => {
        const q = u => [a[0] + d[0] * u, a[1] + d[1] * u];
        G.muros.push({
          P: [q(u0), q(u1), q(u1).map((v, j) => v + n[j] * w), q(u0).map((v, j) => v + n[j] * w)],
          z0,
          z1,
          n
        });
      },
      cortes = [...new Set([-w, L + w, ...vanos.flatMap(v => [v.v0, v.v1])])].sort((x, y) => x - y);
    for (let j = 0; j + 1 < cortes.length; j++) {
      const [u0, u1] = [cortes[j], cortes[j + 1]],
        um = (u0 + u1) / 2;
      if (u1 - u0 < 0.005) continue;
      const hue = vanos
        .filter(v => v.v0 <= um && v.v1 >= um)
        .map(v => [Math.max(0, v.z0), Math.min(h, v.z1)])
        .sort((x, y) => x[0] - y[0]);
      let zz = 0;
      hue.forEach(([a0, a1]) => {
        // Un antepecho o un dintel de menos de 5 cm no se dibuja
        if (a0 > zz + (zz ? 0.01 : 0.05)) pieza(u0, u1, z + a0, z + zz);
        zz = Math.max(zz, a1);
      });
      if (h > zz + (hue.length ? 0.05 : 0.01)) pieza(u0, u1, z + h, z + zz);
    }
  });
}
/* Tuberías como las mide el cálculo (js/calculo/calculo-plano.js): por el techo a la altura del techo, por el piso
   a 0 m y por la pared a la altura del artefacto donde empieza; en cada artefacto, el tramo vertical hasta su altura
   de montaje; en una derivación, lo que sube o baja de una tubería a la otra, y los montantes, de un piso a otro.
   Como en la obra, empotradas: las del piso en el contrapiso, las del techo en la losa y las que suben a un
   tomacorriente o un interruptor, dentro del muro, detrás de su caja (no en el punto del símbolo, que en el plano
   va delante del muro). Con Rayos X (P3.rx), las del piso y el techo quedan a la vista, sobre el piso y bajo el techo.
   ubic(el): { q (piso), bx, by } de la planta visible del elemento, o null. Devuelve los metros de la vista */
function p3Tuberias(G, { f, hT, alt, ubic }) {
  const els = dsD().els,
    por = new Map(els.map(e => [e.id, e])),
    tubs = els.filter(t => t.t === "tub" && Array.isArray(t.pts) && t.pts.length >= 4),
    nivel = new Map(),
    tol = 0.01 / f,
    // Lo del piso, en el contrapiso (o apenas sobre él con Rayos X); lo del techo, en la losa (o bajo ella)
    zv = z => (z <= 0 ? (P3.rx ? 0.03 : -0.03) : z >= hT - 1e-6 ? (P3.rx ? hT : hT + 0.04) : z),
    P3D = (x, y, u, z) => [(x - u.bx) * f, (y - u.by) * f, u.q.z + zv(z)],
    // Artefacto de pared (ni en el techo ni al ras del piso): el punto dentro del muro, detrás de su caja
    enMuro = (s, u, h) => {
      if (!s || h === null || h >= hT - 0.01 || h < 0.05) return null;
      const x = (s.x - u.bx) * f,
        y = (s.y - u.by) * f,
        w = p3MuroCerca(
          x,
          y,
          G.amb.filter(a => Math.abs(a.z - u.q.z) < 1e-6)
        );
      return w && [w.q[0] - w.n[0] * 0.04, w.q[1] - w.n[1] * 0.04];
    },
    m = { h: 0, v: 0 };
  tubs.forEach(t => {
    const u = ubic(t);
    if (!u) return;
    const s0 = t.c0 && por.get(t.c0),
      s1 = t.c1 && por.get(t.c1),
      [h0, h1] = [s0, s1].map(s => {
        const h = s ? alt(s) : null;
        return Number.isFinite(h) ? Math.min(h, hT) : null;
      }),
      lv = t.modo === "piso" ? 0 : t.modo === "pared" ? (h0 ?? h1 ?? hT) : hT,
      c = dsCurva(t),
      pts = [];
    nivel.set(t.id, lv);
    for (let j = 0; j + 1 < c.length; j += 2) pts.push(P3D(c[j], c[j + 1], u, lv));
    for (let j = 1; j < pts.length; j++) m.h += Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]);
    // Los tramos verticales hasta cada artefacto, unidos a la tubería con su codo; en un artefacto de pared, la
    // tubería llega al muro y sube (o baja) por dentro de él hasta su caja
    const camino = [...pts],
      [w0, w1] = [enMuro(s0, u, h0), enMuro(s1, u, h1)];
    if (w0) camino[0] = [...w0, camino[0][2]];
    if (w1) camino[camino.length - 1] = [...w1, camino[camino.length - 1][2]];
    if (h0 !== null) {
      camino.unshift(w0 ? [...w0, u.q.z + h0] : P3D(t.pts[0], t.pts[1], u, h0));
      m.v += Math.abs(lv - h0);
    }
    if (h1 !== null) {
      camino.push(w1 ? [...w1, u.q.z + h1] : P3D(t.pts[t.pts.length - 2], t.pts[t.pts.length - 1], u, h1));
      m.v += Math.abs(lv - h1);
    }
    G.tubs.push({
      id: t.id,
      cirs: t.ali ? [] : [t.cir, ...(t.cx || [])].filter(Boolean).map(c => `${t.tab}|${c}`),
      col: t.ali || !t.cir ? null : dsColCir(t.cir, t.tab),
      pts: camino.filter((p, j) => !j || Math.hypot(...t3res(p, camino[j - 1])) > 1e-4),
      piso: t.modo === "piso",
      ali: !!t.ali,
      sis: dsSisDe(t)
    });
  });
  // Derivaciones: la punta suelta sobre el vértice de otra tubería de otro nivel
  tubs.forEach(t => {
    const u = ubic(t);
    if (!u || !nivel.has(t.id)) return;
    [
      [t.c0, 0],
      [t.c1, t.pts.length - 2]
    ].forEach(([c, j]) => {
      if (c) return;
      const [x, y] = [t.pts[j], t.pts[j + 1]],
        o = tubs.find(
          w =>
            w !== t &&
            nivel.has(w.id) &&
            w.pts.some((v, k) => k % 2 === 0 && Math.abs(v - x) < tol && Math.abs(w.pts[k + 1] - y) < tol)
        );
      if (!o || Math.abs(nivel.get(o.id) - nivel.get(t.id)) < 1e-6) return;
      G.verts.push({ id: t.id, p: [P3D(x, y, u, nivel.get(t.id)), P3D(x, y, u, nivel.get(o.id))], sis: dsSisDe(t) });
      m.v += Math.abs(nivel.get(o.id) - nivel.get(t.id));
    });
  });
  // Cajas de paso y montantes, al nivel de su tubería; los montantes unen sus pisos
  const nivelDe = el => {
      const t = tubs.find(w => (w.c0 === el.id || w.c1 === el.id) && nivel.has(w.id));
      return t ? nivel.get(t.id) : hT;
    },
    sims = els.filter(s => s.t === "sim");
  sims.forEach(s => {
    const u = (PL_PASO.has(s.k) || DP_MON.has(s.k)) && ubic(s);
    if (u) G.cajas.push({ id: s.id, p: P3D(s.x, s.y, u, nivelDe(s)) });
  });
  plCadenas(sims, por).forEach(ch =>
    ch.slice(1).forEach((b, j) => {
      const a = ch[j],
        [ua, ub] = [ubic(a), ubic(b)];
      if (!ua || !ub || ua.q === ub.q) return;
      const pa = P3D(a.x, a.y, ua, nivelDe(a)),
        pb = P3D(b.x, b.y, ub, nivelDe(b));
      G.mon.push({ id: a.id, p: [pa, pb] });
      m.v += Math.hypot(...t3res(pa, pb));
    })
  );
  return m;
}
// Lado de contorno más cercano a (x, y) a menos de 0.45 m: { q (punto en el muro), d (dirección), n (hacia adentro) }
function p3MuroCerca(x, y, amb) {
  let r = null,
    dm = 0.45;
  amb.forEach(({ P }) => {
    const s = t3AreaSig(P) > 0 ? 1 : -1;
    P.forEach((a, i) => {
      const b = P[(i + 1) % P.length],
        L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < 0.05) return;
      const d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L],
        u = Math.max(0.05, Math.min(L - 0.05, (x - a[0]) * d[0] + (y - a[1]) * d[1])),
        q = [a[0] + d[0] * u, a[1] + d[1] * u],
        g = Math.hypot(x - q[0], y - q[1]);
      if (g < dm) {
        dm = g;
        r = { q, d, n: [-d[1] * s, d[0] * s] };
      }
    });
  });
  return r;
}
// Modelo para el visor: losas, pisos, paredes, salidas, tuberías y nombres de los pisos elegidos
function p3Modelo() {
  const f = EPL && EPL.f > 0 ? EPL.f : 1,
    hEnt = p3Num("hEnt", 3.1),
    hT = Math.min(p3Num("hTecho", 2.9), hEnt - 0.05),
    e = Math.max(0.1, Math.min(0.3, hEnt - hT)),
    A = apAreas(),
    pisos = p3Pisos(A, hEnt),
    hasta = pisos.findIndex(q => q.k === P3.sel),
    vis = hasta < 0 ? pisos : pisos.slice(0, hasta + 1),
    top = vis[vis.length - 1],
    G = {
      losas: [],
      amb: [],
      muros: [],
      lineas: [],
      sims: [],
      tubs: [],
      verts: [],
      mon: [],
      cajas: [],
      rotulos: [],
      cotas: [],
      marcas: [],
      textos: [],
      pisos,
      plz: {},
      vistas: P3_VISTAS
    },
    alt = P3.sal || P3.tub ? p3Alturas() : null,
    sims = P3.sal ? dsD().els.filter(s => s.t === "sim" && DS_CAT[s.k] && !PL_PASO.has(s.k) && !DP_MON.has(s.k)) : [],
    [, , hP, solido] = p3Pared(),
    puertas = solido ? p3Puertas() : [],
    lim = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity, z: Infinity, zt: -Infinity };
  vis.forEach(q => {
    q.plantas.forEach(({ i, bx, by }) => {
      G.plz[i] = { bx, by };
      const mias = A.filter(a => i < 0 || dpPlantaEl(a) === i),
        M = (x, y) => [(x - bx) * f, (y - by) * f],
        P = a => {
          const r = [],
            c = dsCurva(a);
          for (let j = 0; j + 1 < c.length; j += 2) r.push(M(c[j], c[j + 1]));
          // Sin el último punto si repite el primero
          const [u, v] = [r[0], r[r.length - 1]];
          if (r.length > 3 && Math.hypot(u[0] - v[0], u[1] - v[1]) < 1e-6) r.pop();
          return r;
        },
        pl = i >= 0 && EPL.plantas[i],
        dentro = (x, y) => !pl || (x >= pl.x0 && x <= pl.x1 && y >= pl.y0 && y <= pl.y1),
        D = puertas
          .filter(d => dentro(...d.h) && !abTapaPuerta(d.h))
          .map(d => ({ h: M(...d.h), e: d.e.map(p => M(...p)) })),
        V = solido ? abVanos(dentro, M) : [],
        pisoA = mias.filter(a => apEsPiso(a, A)),
        cuartos = mias.filter(a => !apEsPiso(a, A)),
        ambQ = [],
        // Muros del plano: en el encuadre de la planta o, sin plantas, alrededor de las áreas
        caja =
          pl ||
          (() => {
            const xs = mias.flatMap(a => dsCurva(a).filter((v, j) => j % 2 === 0)),
              ys = mias.flatMap(a => dsCurva(a).filter((v, j) => j % 2 === 1)),
              m = 1 / f;
            return xs.length
              ? { x0: Math.min(...xs) - m, y0: Math.min(...ys) - m, x1: Math.max(...xs) + m, y1: Math.max(...ys) + m }
              : null;
          })(),
        cj = caja && { x0: caja.x0, y0: caja.y0, x1: caja.x1, y1: caja.y1 },
        RM =
          solido && cj && typeof PL_MOD !== "undefined" && PL_MOD && EPL
            ? P3.muros === "plano"
              ? m3Muros(cj)
              : P3.muros === "dib"
                ? m3Dibujados(cj)
                : null
            : null;
      if (RM) G.murosPlano = P3.muros;
      (pisoA.length ? pisoA : cuartos).forEach(a => G.losas.push({ P: P(a), z: q.z, e }));
      cuartos.forEach(a => {
        const pts = P(a),
          libre = a.ar.tp === "libre",
          [col, mat] = P3_PISO[libre ? "libre" : a.ar.amb] || P3_PISO.otro,
          // Patios y jardines: cerco bajo
          h = Math.min(libre ? 1 : hP || hT, hP || hT, hT),
          o = {
            id: a.id,
            pl: i,
            piso: q.k,
            n: a.ar.n || PL_TAREA[a.ar.tp] || "Área",
            P: pts,
            z: q.z,
            h,
            libre,
            col,
            mat
          };
        G.amb.push(o);
        ambQ.push(o);
        const m0 = G.muros.length;
        if (solido && !RM) p3Paredes(G, pts, q.z, h, D, V);
        for (let j = m0; j < G.muros.length; j++) G.muros[j].ai = G.amb.length - 1;
        if (q !== top) return;
        // Nombre en el centro del ambiente
        const s = t3AreaSig(pts) || 1e-9,
          c = pts.reduce(
            (o2, p, j) => {
              const r = pts[(j + 1) % pts.length],
                x = p[0] * r[1] - r[0] * p[1];
              return [o2[0] + (p[0] + r[0]) * x, o2[1] + (p[1] + r[1]) * x];
            },
            [0, 0]
          );
        G.rotulos.push({
          id: a.id,
          t: a.ar.n || PL_TAREA[a.ar.tp] || "Área",
          s: `${fmt(dsM2(a), 2)} m²`,
          p: [c[0] / (6 * s), c[1] / (6 * s), q.z + 0.02]
        });
      });
      if (RM) m3AlModelo(G, RM, m3Vanos(dentro), M, q.z, hP || hT, ambQ);
      else if (solido) abSueltas(G, V, q.z, hP || hT);
      // El plano de arquitectura en líneas sobre el piso (los trazos que caen en la planta)
      if (P3.plano && typeof PL_MOD !== "undefined" && PL_MOD && Array.isArray(PL_MOD.trazos))
        PL_MOD.trazos.forEach(tr => {
          const p = tr.p;
          if (tr.k !== "l" || !Array.isArray(p) || p.length < 4 || !dentro(p[0], p[1])) return;
          if (G.lineas.length > 6e5) return;
          const n = tr.c ? p.length : p.length - 2;
          for (let j = 0; j < n; j += 2) {
            const m = (j + 2) % p.length;
            G.lineas.push(...M(p[j], p[j + 1]), q.z + 0.016, ...M(p[m], p[m + 1]), q.z + 0.016);
          }
        });
      // Salidas a su altura de montaje: lo del techo, bajo el techo; lo demás, en el muro más cercano
      sims.forEach(s => {
        if (i >= 0 && dpPlantaEl(s) !== i) return;
        const h = alt(s);
        if (h === null || !Number.isFinite(h)) return;
        const [x, y] = M(s.x, s.y),
          hr = Math.min(h, hT),
          techo = h >= hT - 0.01,
          cl = plArt(s.k)[0];
        G.sims.push({
          id: s.id,
          k: s.k,
          cir: s.cir && s.tab ? `${s.tab}|${s.cir}` : "",
          p: [x, y, q.z + hr],
          h,
          hr,
          techo,
          tipo: s.k === "tab" ? "tab" : /^int/.test(s.k) ? "int" : cl === "to" ? "toma" : cl === "al" ? "luz" : "otro",
          muro: techo || hr < 0.05 ? null : p3MuroCerca(x, y, ambQ),
          col: (DS_SIS[DS_CAT[s.k].s] || DS_SIS.can).col,
          sis: dsSisDe(s)
        });
        if (P3.alt && q === top) G.rotulos.push({ t: `${fmt(h, 2)} m`, p: [x, y, q.z + hr], c: "no" });
      });
      mias.forEach(a =>
        P(a).forEach(([x, y]) => {
          lim.x0 = Math.min(lim.x0, x - P3_MURO);
          lim.x1 = Math.max(lim.x1, x + P3_MURO);
          lim.y0 = Math.min(lim.y0, y - P3_MURO);
          lim.y1 = Math.max(lim.y1, y + P3_MURO);
        })
      );
    });
    lim.z = Math.min(lim.z, q.z - e);
    lim.zt = Math.max(lim.zt, q.z + hT);
  });
  G.lim = Number.isFinite(lim.x0) ? lim : { x0: 0, x1: 1, y0: 0, y1: 1, z: 0, zt: 1 };
  m3Normales(G);
  // Tuberías y montantes de las plantas que se ven
  const U = new Map();
  vis.forEach(q => q.plantas.forEach(({ i, bx, by }) => U.set(i, { q, bx, by })));
  const mt = P3.tub
      ? p3Tuberias(G, { f, hT, alt, ubic: el => U.get(EPL.plantas.length ? dpPlantaEl(el) : -1) || null })
      : null,
    nS = G.sims.length;
  // Varios pisos: la columna de referencia (los puntos base) y un aviso si un piso no queda exacto encima del otro
  const PLs = (EPL && EPL.plantas) || [],
    varios = pisos.filter(q => q.plantas.some(p => p.i >= 0)).length > 1;
  G.ref = varios && PLs.every(dpTieneBase);
  G.aviso = "";
  if (varios && !G.ref)
    G.aviso = "Los pisos se ponen uno encima del otro por las esquinas de sus encuadres, que pueden no coincidir.";
  else if (G.ref) {
    const mal = Object.entries(p3Alineacion()).filter(([, v]) => v.corre > 0.01);
    if (mal.length)
      G.aviso = `${mal.map(([i, v]) => `${PLs[i].n} queda corrido ${apsMm(v.corre)}`).join(", ")} respecto del plano de arquitectura.`;
  }
  G.metros = mt;
  G.hT = hT;
  // Noche o mapa de iluminancia: la luz en el piso de cada ambiente
  p3Luz(G);
  p3LuzRotulos(G);
  G.notas = `${G.sinFlujo ? `${G.sinFlujo} luminaria${G.sinFlujo > 1 ? "s" : ""} sin tipo ni potencia: no se sabe cuánta luz ${G.sinFlujo > 1 ? "dan" : "da"} (Pasos del diseño › Iluminación › Tipos de luminaria). ` : ""}${P3.luz !== "dia" ? "Iluminancia: la media de cada ambiente es la del cálculo de iluminación (método de los lúmenes, EM.010); su reparto en el piso es una estimación punto por punto, con luminarias de reparto lambertiano (criterio de la simulación). " : ""}${G.ref && P3.col ? "La línea naranja es la columna de referencia (el punto base de cada planta). " : ""}${P3.sal ? `${nS} salida${nS === 1 ? "" : "s"} a su altura de montaje (la del cálculo). ` : ""}${mt ? `Tuberías: ${fmt(mt.h, 1)} m de recorrido y ${fmt(mt.v, 1)} m de tramos verticales y montantes, medidos como en el cálculo. ` : ""}${solido ? (G.murosPlano === "dib" ? "Muros y columnas dibujados. " : G.murosPlano ? "Muros automáticos del plano de arquitectura. " : `Muros de los contornos de las áreas${P3.muros === "dib" ? " (dibuje las columnas y los muros en «Muros y puertas» para que salgan exactos)" : P3.muros === "plano" ? " (el plano no tiene muros reconocibles)" : ""}. `) : ""}Entrepiso ${fmt(hEnt, 2)} m, techo ${fmt(hT, 2)} m (Parámetros › Alturas).`;
  return G;
}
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
  const { op, arista, vidrio, fin } = t3Obra(),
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
  G.losas.forEach(({ P, z, e }) => op.losa(P, z - 0.004, z - e, LOSA, T3_MAT.concreto));
  G.amb.forEach(({ P, z, h, libre, col, mat }) => {
    op.losa(P, z + 0.012, z, C(col), T3_MAT[mat]);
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
  // Puertas, ventanas y portones en sus vanos (no en las paredes quitadas hacia la vista)
  abPintar(op, vidrio, G, abre);
  // Salidas
  const OCTO = C("#a7b1ba");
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
      if (tipo === "luz") {
        const o = p3Octogonal(k);
        op.cil([x, y, z], [x, y, z + o.h], 0.054, 0.054, OCTO, T3_MAT.galvanizado, 8);
      }
      const r = tipo === "luz" ? 0.15 : 0.07,
        luz = tipo === "luz",
        // De noche, toda la luminaria encendida (se ve también desde arriba)
        brilla = luz && P3.luz === "noche";
      op.cil([x, y, z], [x, y, z - 0.025], r, r, brilla ? LZ : res ? c : BL, brilla ? T3_MAT.luz : T3_MAT.plastico, 28);
      op.cil(
        [x, y, z - 0.025],
        [x, y, z - 0.035],
        r * 0.8,
        r * 0.8,
        luz ? LZ : c,
        luz ? T3_MAT.luz : T3_MAT.plastico,
        28
      );
      return;
    }
    if (muro) {
      if (tipo === "tab") {
        // Gabinete: su borde de arriba a la altura del tablero
        p3Placa(op, muro, z - 0.2, 0.3, 0.4, 0.09, res ? c : C("#d4d8dd"), T3_MAT.pintura);
        p3Placa(op, muro, z - 0.2, 0.26, 0.36, 0.004, C("#c3c8ce"), T3_MAT.pintura, 0.09);
        p3Placa(op, muro, z - 0.2, 0.012, 0.06, 0.012, OSCURO, T3_MAT.plastico, 0.094);
        return;
      }
      // Tomacorriente doble: placa horizontal con las dos tomas lado a lado; interruptor: placa vertical
      if (tipo === "toma") {
        p3Placa(op, muro, z, 0.12, 0.075, 0.01, res ? c : BL, T3_MAT.plastico);
        [-0.028, 0.028].forEach(dl =>
          p3Placa(op, muro, z + 0.004, 0.026, 0.034, 0.004, OSCURO, T3_MAT.plastico, 0.009, dl)
        );
        // Un punto del color de su sistema, para distinguirla
        p3Placa(op, muro, z - 0.028, 0.012, 0.008, 0.003, c, T3_MAT.plastico, 0.01);
        return;
      }
      if (tipo === "int") {
        p3Placa(op, muro, z, 0.075, 0.12, 0.01, res ? c : BL, T3_MAT.plastico);
        p3Placa(op, muro, z, 0.028, 0.05, 0.008, res ? c : C("#e9e9e4"), T3_MAT.plastico, 0.009);
        p3Placa(op, muro, z - 0.048, 0.012, 0.008, 0.003, c, T3_MAT.plastico, 0.01);
        return;
      }
      p3Placa(op, muro, z, 0.12, 0.12, 0.05, res ? c : tipo === "luz" ? BL : c, T3_MAT.plastico);
      if (tipo === "luz") p3Placa(op, muro, z, 0.09, 0.08, 0.006, LZ, T3_MAT.luz, 0.05);
      return;
    }
    // Sin muro cerca o al ras del piso: una caja
    const zc = z + Math.max(0, 0.08 - hr);
    op.caja(
      { x0: x - 0.06, x1: x + 0.06, y0: y - 0.06, y1: y + 0.06, z0: zc + 0.08, z1: zc - 0.08 },
      c,
      T3_MAT.plastico,
      0.012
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
  G.cajas.forEach(({ p: [x, y, z] }) =>
    op.caja(
      { x0: x - 0.06, x1: x + 0.06, y0: y - 0.06, y1: y + 0.06, z0: z + 0.05, z1: z - 0.05 },
      CAJA,
      T3_MAT.galvanizado,
      0.008
    )
  );
  const L = G.lineas;
  for (let j = 0; j + 5 < L.length; j += 6) arista(L.slice(j, j + 3), L.slice(j + 3, j + 6));
  return fin();
}
