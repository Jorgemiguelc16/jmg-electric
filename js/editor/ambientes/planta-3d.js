/* VENTANA PLANTA EN 3D (editor de diseño · etapas 1 a 3 de la vista 3D de la planta)
   El edificio en tres dimensiones con las áreas marcadas en el editor: cada planta a la altura de su piso (altura de
   entrepiso de Parámetros), alineada por su punto base; el área del piso (o, si no la hay, los ambientes) es la losa, y
   cada ambiente lleva su piso de color y sus paredes transparentes hasta la altura del techo, con su nombre y sus m².
   Las salidas (luminarias, interruptores, tomacorrientes, tableros…) van a su altura de montaje, la misma del cálculo
   (p3Alturas), y las tuberías y los montantes, como los mide el cálculo (p3Tuberias). Se ve todo el edificio o hasta un piso (los de arriba se quitan para ver adentro). Usa el visor de
   js/ventanas/visor-3d.js. Solo muestra: no cambia el diseño ni el cálculo. */
let P3_SEL = "todo",
  P3_PLANO = true,
  P3_SAL = true,
  P3_ALT = false,
  P3_TUB = true;
const P3_VW = ventanaMovil(document.querySelector("#p3Dlg .vw"), "jmg-electric-planta-3d", {
  w: 1180,
  h: 740,
  minW: 820,
  minH: 460
});
// Color del piso de cada ambiente (por su tipo); el patio o jardín, verde
const P3_COL = {
  bano: "#d3e4ee",
  lav: "#dbe6ea",
  coc: "#f0e2c6",
  esc: "#d9d9d6",
  gar: "#d6d6d2",
  pas: "#ebe4d6",
  terr: "#d2e3c4",
  patio: "#d2e3c4",
  libre: "#d2e3c4",
  otro: "#eee5d4"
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
/* Tuberías como las mide el cálculo (js/calculo/calculo-plano.js): por el techo a la altura del techo, por el piso
   a 0 m y por la pared a la altura del artefacto donde empieza; en cada artefacto, el tramo vertical hasta su altura
   de montaje; en una derivación, lo que sube o baja de una tubería a la otra, y los montantes, de un piso a otro.
   ubic(el): { q (piso), bx, by } de la planta visible del elemento, o null. Devuelve los metros de la vista */
function p3Tuberias(G, { f, hT, alt, ubic }) {
  const els = dsD().els,
    por = new Map(els.map(e => [e.id, e])),
    tubs = els.filter(t => t.t === "tub" && Array.isArray(t.pts) && t.pts.length >= 4),
    nivel = new Map(),
    tol = 0.01 / f,
    // Lo que va por el piso, apenas sobre él para que se vea
    P3 = (x, y, u, z) => [(x - u.bx) * f, (y - u.by) * f, u.q.z + Math.max(z, 0.02)],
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
    for (let j = 0; j + 1 < c.length; j += 2) pts.push(P3(c[j], c[j + 1], u, lv));
    for (let j = 1; j < pts.length; j++) m.h += Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]);
    // Los tramos verticales hasta cada artefacto, unidos a la tubería con su codo
    const camino = [...pts];
    if (h0 !== null) {
      camino.unshift(P3(t.pts[0], t.pts[1], u, h0));
      m.v += Math.abs(lv - h0);
    }
    if (h1 !== null) {
      camino.push(P3(t.pts[t.pts.length - 2], t.pts[t.pts.length - 1], u, h1));
      m.v += Math.abs(lv - h1);
    }
    G.tubs.push({
      pts: camino.filter((p, j) => !j || Math.hypot(...t3res(p, camino[j - 1])) > 1e-4),
      piso: t.modo === "piso",
      ali: !!t.ali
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
      G.verts.push([P3(x, y, u, nivel.get(t.id)), P3(x, y, u, nivel.get(o.id))]);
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
    if (u) G.cajas.push(P3(s.x, s.y, u, nivelDe(s)));
  });
  plCadenas(sims, por).forEach(ch =>
    ch.slice(1).forEach((b, j) => {
      const a = ch[j],
        [ua, ub] = [ubic(a), ubic(b)];
      if (!ua || !ub || ua.q === ub.q) return;
      const pa = P3(a.x, a.y, ua, nivelDe(a)),
        pb = P3(b.x, b.y, ub, nivelDe(b));
      G.mon.push([pa, pb]);
      m.v += Math.hypot(...t3res(pa, pb));
    })
  );
  return m;
}
// Modelo para el visor: losas, pisos de los ambientes, paredes y nombres de los pisos elegidos
function p3Modelo() {
  const f = EPL && EPL.f > 0 ? EPL.f : 1,
    hEnt = p3Num("hEnt", 3.1),
    hT = Math.min(p3Num("hTecho", 2.9), hEnt - 0.05),
    e = Math.max(0.1, Math.min(0.3, hEnt - hT)),
    A = apAreas(),
    pisos = p3Pisos(A, hEnt),
    hasta = pisos.findIndex(q => q.k === P3_SEL),
    vis = hasta < 0 ? pisos : pisos.slice(0, hasta + 1),
    top = vis[vis.length - 1],
    G = {
      losas: [],
      amb: [],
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
      pisos
    },
    alt = P3_SAL || P3_TUB ? p3Alturas() : null,
    sims = P3_SAL ? dsD().els.filter(s => s.t === "sim" && DS_CAT[s.k] && !PL_PASO.has(s.k) && !DP_MON.has(s.k)) : [],
    lim = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity, z: Infinity, zt: -Infinity };
  vis.forEach(q => {
    q.plantas.forEach(({ i, bx, by }) => {
      const mias = A.filter(a => i < 0 || dpPlantaEl(a) === i),
        P = a => {
          const r = [],
            c = dsCurva(a);
          for (let j = 0; j + 1 < c.length; j += 2) r.push([(c[j] - bx) * f, (c[j + 1] - by) * f]);
          // Sin el último punto si repite el primero
          const [u, v] = [r[0], r[r.length - 1]];
          if (r.length > 3 && Math.hypot(u[0] - v[0], u[1] - v[1]) < 1e-6) r.pop();
          return r;
        },
        pisoA = mias.filter(a => apEsPiso(a, A)),
        cuartos = mias.filter(a => !apEsPiso(a, A));
      (pisoA.length ? pisoA : cuartos).forEach(a => G.losas.push({ P: P(a), z: q.z, e }));
      cuartos.forEach(a => {
        const pts = P(a),
          libre = a.ar.tp === "libre",
          k = libre ? "libre" : a.ar.amb;
        G.amb.push({ P: pts, z: q.z, h: hT, libre, col: P3_COL[k] || P3_COL.otro });
        if (q !== top) return;
        // Nombre en el centro del ambiente
        const s = t3AreaSig(pts) || 1e-9,
          c = pts.reduce(
            (o, p, j) => {
              const r = pts[(j + 1) % pts.length],
                x = p[0] * r[1] - r[0] * p[1];
              return [o[0] + (p[0] + r[0]) * x, o[1] + (p[1] + r[1]) * x];
            },
            [0, 0]
          );
        G.rotulos.push({
          t: a.ar.n || PL_TAREA[a.ar.tp] || "Área",
          s: `${fmt(dsM2(a), 2)} m²`,
          p: [c[0] / (6 * s), c[1] / (6 * s), q.z + 0.02]
        });
      });
      // El plano de arquitectura en líneas sobre el piso (los trazos que caen en la planta)
      const pl = i >= 0 && EPL.plantas[i],
        dentro = (x, y) => !pl || (x >= pl.x0 && x <= pl.x1 && y >= pl.y0 && y <= pl.y1);
      if (P3_PLANO && typeof PL_MOD !== "undefined" && PL_MOD && Array.isArray(PL_MOD.trazos))
        PL_MOD.trazos.forEach(tr => {
          const p = tr.p;
          if (tr.k !== "l" || !Array.isArray(p) || p.length < 4 || !dentro(p[0], p[1])) return;
          if (G.lineas.length > 6e5) return;
          const n = tr.c ? p.length : p.length - 2;
          for (let j = 0; j < n; j += 2) {
            const m = (j + 2) % p.length;
            G.lineas.push(
              (p[j] - bx) * f,
              (p[j + 1] - by) * f,
              q.z + 0.014,
              (p[m] - bx) * f,
              (p[m + 1] - by) * f,
              q.z + 0.014
            );
          }
        });
      // Salidas a su altura de montaje (lo que va al techo, bajo el techo)
      sims.forEach(s => {
        if (i >= 0 && dpPlantaEl(s) !== i) return;
        const h = alt(s);
        if (h === null || !Number.isFinite(h)) return;
        const techo = h >= hT - 0.01,
          x = (s.x - bx) * f,
          y = (s.y - by) * f;
        G.sims.push({
          p: [x, y, q.z + Math.min(h, hT)],
          hr: Math.min(h, hT),
          techo,
          luz: techo && plArt(s.k)[0] === "al",
          col: (DS_SIS[DS_CAT[s.k].s] || DS_SIS.can).col
        });
        if (P3_ALT && q === top) G.rotulos.push({ t: `${fmt(h, 2)} m`, p: [x, y, q.z + Math.min(h, hT)], c: "no" });
      });
      mias.forEach(a =>
        P(a).forEach(([x, y]) => {
          lim.x0 = Math.min(lim.x0, x);
          lim.x1 = Math.max(lim.x1, x);
          lim.y0 = Math.min(lim.y0, y);
          lim.y1 = Math.max(lim.y1, y);
        })
      );
    });
    lim.z = Math.min(lim.z, q.z - e);
    lim.zt = Math.max(lim.zt, q.z + hT);
  });
  G.lim = Number.isFinite(lim.x0) ? lim : { x0: 0, x1: 1, y0: 0, y1: 1, z: 0, zt: 1 };
  // Tuberías y montantes de las plantas que se ven
  const U = new Map();
  vis.forEach(q => q.plantas.forEach(({ i, bx, by }) => U.set(i, { q, bx, by })));
  const mt = P3_TUB
      ? p3Tuberias(G, { f, hT, alt, ubic: el => U.get(EPL.plantas.length ? dpPlantaEl(el) : -1) || null })
      : null,
    nS = G.sims.length;
  G.metros = mt;
  G.notas = `${P3_SAL ? `${nS} salida${nS === 1 ? "" : "s"} a su altura de montaje (la del cálculo). ` : ""}${mt ? `Tuberías: ${fmt(mt.h, 1)} m de recorrido y ${fmt(mt.v, 1)} m de tramos verticales y montantes, medidos como en el cálculo. ` : ""}Altura de entrepiso ${fmt(hEnt, 2)} m y del techo ${fmt(hT, 2)} m (Parámetros › Alturas). Paredes en el contorno de cada ambiente marcado; las losas, en el área del piso.`;
  return G;
}
// Escena: losas de concreto, pisos de color, paredes transparentes y sus aristas
function p3Escena(G) {
  const { op, arista, vidrio, fin } = t3Obra(),
    LOSA = t3rgb("#cfcac1"),
    PARED = t3rgb("#9db4ca"),
    PATIO = t3rgb("#8fb07a");
  G.losas.forEach(({ P, z, e }) => op.losa(P, z - 0.004, z - e, LOSA, T3_MAT.concreto));
  G.amb.forEach(({ P, z, h, libre, col }) => {
    op.losa(P, z + 0.012, z, t3rgb(col), T3_MAT.mate);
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
              libre ? PATIO : PARED,
              T3_MAT.vidrio
            );
        }),
      [cx, cy, z + hh / 2],
      libre ? 0.12 : 0.17
    );
    // Aristas: el borde de arriba y las esquinas (no los puntos alineados de un arco)
    P.forEach((a, i) => {
      const b = P[(i + 1) % P.length],
        o = P[(i + P.length - 1) % P.length],
        g = Math.abs((a[0] - o[0]) * (b[1] - a[1]) - (a[1] - o[1]) * (b[0] - a[0])),
        l = Math.hypot(a[0] - o[0], a[1] - o[1]) * Math.hypot(b[0] - a[0], b[1] - a[1]);
      arista([...a, z + hh], [...b, z + hh]);
      if (l > 0 && g / l > 0.26) arista([...a, z + 0.012], [...a, z + hh]);
    });
  });
  // Salidas: luminaria de techo, un disco con su difusor; lo demás, una caja en el color de su sistema
  const BLANCO = t3rgb("#fff8e1");
  G.sims.forEach(({ p: [x, y, z], hr, techo, luz, col }) => {
    const c = t3rgb(col);
    if (techo) {
      op.cil([x, y, z], [x, y, z - 0.03], 0.14, 0.14, c, T3_MAT.plastico, 24);
      if (luz) op.cil([x, y, z - 0.03], [x, y, z - 0.04], 0.11, 0.11, BLANCO, T3_MAT.plastico, 24);
      return;
    }
    // Lo que va al ras del piso, sobre el piso
    const zc = z + Math.max(0, 0.08 - hr);
    op.caja(
      { x0: x - 0.06, x1: x + 0.06, y0: y - 0.06, y1: y + 0.06, z0: zc + 0.08, z1: zc - 0.08 },
      c,
      T3_MAT.plastico,
      0.012
    );
  });
  // Tuberías (por el techo o la pared, por el piso y de alimentador), derivaciones, montantes y cajas
  const [TT, TP, TA, MON, CAJA] = [DS_SIS.tubT.col, DS_SIS.tubP.col, "#37474f", "#607d8b", "#90a4ae"].map(t3rgb);
  G.tubs.forEach(({ pts, piso, ali }) => {
    if (pts.length < 2) return;
    const r = ali ? 0.026 : 0.017;
    op.tubo(pts, r, ali ? TA : piso ? TP : TT, T3_MAT.plastico, r * 4, 10);
  });
  G.verts.forEach(([a, b]) => op.cil(a, b, 0.017, 0.017, TT, T3_MAT.plastico, 10));
  G.mon.forEach(([a, b]) => op.cil(a, b, 0.032, 0.032, MON, T3_MAT.plastico, 14));
  G.cajas.forEach(([x, y, z]) =>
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
// Abre la ventana (planta3D(false) la cierra)
function planta3D(abrir = true) {
  if (!abrir) {
    $("p3Dlg").hidden = true;
    // Suelta el lienzo común, que pasa a la próxima vista 3D que se abra
    $("p3Vista").innerHTML = "";
    return vwFondo();
  }
  if (!EPL || !apAreas().length)
    return toast("Marque las áreas de los ambientes (Insertar › Área) para ver la planta en 3D");
  $("p3Dlg").hidden = false;
  vwFondo();
  P3_VW.abrir();
  T3.vista = "iso";
  p3Render();
}
function p3Render() {
  if ($("p3Dlg").hidden || !EPL) return;
  const G = p3Modelo(),
    A = apAreas(),
    L = [
      ["todo", "Todo el edificio", `${G.pisos.length} piso${G.pisos.length === 1 ? "" : "s"}`],
      ...G.pisos.map(q => {
        const n = A.filter(a => q.plantas.some(p => p.i < 0 || dpPlantaEl(a) === p.i) && !apEsPiso(a, A)).length;
        return [q.k, q.n, `${n} ambiente${n === 1 ? "" : "s"} · nivel ${fmt(q.z, 2)} m`];
      })
    ];
  if (!L.some(x => x[0] === P3_SEL)) P3_SEL = "todo";
  const nom = (L.find(x => x[0] === P3_SEL) || L[0])[1];
  $("p3Lista").innerHTML = L.map(
    ([c, n, d]) =>
      `<button type="button" role="option" data-p3="${esc(c)}" aria-selected="${c === P3_SEL}"${c === P3_SEL ? ' class="on"' : ""}><b>${esc(n)}</b><small>${esc(d)}</small></button>`
  ).join("");
  $("p3Vista").innerHTML =
    `<div class="e3-cab"><h3>${esc(P3_SEL === "todo" ? nom : `Hasta ${nom.toLowerCase()}`)}</h3><span class="p3-chks"><label class="p3-chk"><input type="checkbox" data-p3-sal${P3_SAL ? " checked" : ""}>Salidas</label><label class="p3-chk"><input type="checkbox" data-p3-tub${P3_TUB ? " checked" : ""}>Tuberías</label><label class="p3-chk"><input type="checkbox" data-p3-alt${P3_ALT ? " checked" : ""}${P3_SAL ? "" : " disabled"}>Alturas</label><label class="p3-chk"><input type="checkbox" data-p3-plano${P3_PLANO ? " checked" : ""}>Plano de arquitectura en el piso</label></span></div>${t3Html([["cotas", "Nombres y áreas"]])}<p class="pt-d">Arrastre para girar, rueda para acercar, botón derecho para desplazar y doble clic para volver. ${esc(G.notas)}</p>`;
  t3Montar(document.querySelector("#p3Vista .pt-3l"), G, p3Escena, `planta, ${nom}`, p3Render);
}
$("p3Dlg").addEventListener("click", e => {
  const s = e.target.closest("[data-p3]"),
    a = e.target.closest("[data-p3a]");
  if (s) {
    P3_SEL = s.dataset.p3;
    p3Render();
    $("p3Lista").querySelector(".on").focus();
  } else if (a) {
    if (a.dataset.p3a === "max") P3_VW.maximizar();
    else planta3D(false);
  }
});
$("p3Dlg").addEventListener("change", e => {
  const d = e.target.dataset || {};
  if ("p3Plano" in d) P3_PLANO = e.target.checked;
  else if ("p3Sal" in d) P3_SAL = e.target.checked;
  else if ("p3Alt" in d) P3_ALT = e.target.checked;
  else if ("p3Tub" in d) P3_TUB = e.target.checked;
  else return;
  p3Render();
});
$("p3Lista").addEventListener("keydown", e => {
  const d = { ArrowDown: 1, ArrowUp: -1 }[e.key],
    b = [...$("p3Lista").children];
  if (!d) return;
  e.preventDefault();
  b[(b.findIndex(x => x.classList.contains("on")) + d + b.length) % b.length].click();
});
addEventListener("keydown", e => {
  if (e.key === "Escape" && !$("p3Dlg").hidden) {
    e.stopPropagation();
    planta3D(false);
  }
});
// Botón de la cinta (Vista › Planta en 3D)
document.addEventListener("click", e => {
  if (e.target.closest("[data-p3-abrir]")) planta3D();
});
