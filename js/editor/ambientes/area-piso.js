/* ÁREA DEL PISO Y ÁREAS QUE SE SUMAN DOS VECES (editor de diseño)
   El área de una planta para el cálculo se marca de una de dos formas:
   · un área del piso (la techada por dimensiones interiores de la vivienda, Regla 050-110, o el contorno exterior en
     otros usos, Regla 050-210) y, dentro, los ambientes en «No se cuenta» (sirven para la iluminación, las salidas y
     la revisión por ambiente, pero sus m² ya están en el área del piso); o
   · solo los ambientes, cada uno contado (su suma).
   Aquí: reconocer el área del piso (ar.piso, el contorno exterior o un área sin tipo de ambiente que encierra a otras),
   poner solos en «No se cuenta» los ambientes que quedan dentro de ella, avisar de las áreas que se suman dos veces,
   marcar el área del piso con un clic (la cara interior de los muros exteriores, js/editor/ambientes/plantas-areas.js)
   y copiarla a las otras plantas. Nada de esto cambia el cálculo: solo llena el tipo de cada área como lo haría el
   proyectista. */
// Áreas marcadas del diseño
const apAreas = () =>
  (dsD() ? dsD().els : []).filter(e => e.t === "lin" && e.ar && Array.isArray(e.pts) && e.pts.length >= 6);
const apCentro = e => {
  let x = 0,
    y = 0;
  const n = e.pts.length / 2;
  for (let i = 0; i < e.pts.length; i += 2) (x += e.pts[i] / n), (y += e.pts[i + 1] / n);
  return [x, y];
};
/* Geometría de un área (superficie s, centro c, rectángulo que la encierra r y planta pl), calculada una sola vez por
   tarea: las revisiones comparan cada área con todas las demás y, sin esto, repetían la superficie y la planta en cada
   par. El caché se vacía al terminar la tarea (microtarea), antes de que el usuario pueda mover nada, así que nunca
   queda una geometría vieja */
let AP_GEO = null;
function apGeo(e) {
  if (!AP_GEO) {
    AP_GEO = new Map();
    queueMicrotask(() => (AP_GEO = null));
  }
  let g = AP_GEO.get(e);
  if (!g || g.p !== e.pts || g.n !== e.pts.length) {
    const p = e.pts,
      r = [Infinity, Infinity, -Infinity, -Infinity];
    for (let i = 0; i + 1 < p.length; i += 2) {
      if (p[i] < r[0]) r[0] = p[i];
      if (p[i + 1] < r[1]) r[1] = p[i + 1];
      if (p[i] > r[2]) r[2] = p[i];
      if (p[i + 1] > r[3]) r[3] = p[i + 1];
    }
    g = { p, n: p.length, s: plAreaPol(p), c: apCentro(e), r, pl: dpPlantaEl(e) };
    AP_GEO.set(e, g);
  }
  return g;
}
// ¿(x, y) dentro del área e? Primero su rectángulo (fuera de él nunca está dentro: mismo resultado, más rápido)
function apContiene(e, x, y) {
  const r = apGeo(e).r;
  return x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3] && plDentro(x, y, e.pts);
}
/* El área más chica de la lista que contiene el punto (la primera de la lista si dos miden igual): en qué ambiente
   está cada salida. Prepara una vez el rectángulo y la superficie de cada área y descarta por el rectángulo antes de
   mirar el polígono (el mismo resultado que recorrer cada área con plDentro y plAreaPol, mucho más rápido) */
function apMenorEn(lista) {
  const G = lista.map(a => {
    const g = apGeo(a);
    return [a, g.r, g.s];
  });
  return (x, y) => {
    let m = null,
      ma = 0;
    for (const [a, r, s] of G) {
      if (x < r[0] || x > r[2] || y < r[1] || y > r[3] || !plDentro(x, y, a.pts)) continue;
      if (!m || s < ma) (m = a), (ma = s);
    }
    return m;
  };
}
// a dentro de b: su centro en b, b mayor y de la misma planta y del mismo departamento (edificio)
function apDentro(a, b) {
  if (a === b || (a.ar.dep ?? -1) !== (b.ar.dep ?? -1)) return false;
  const ga = apGeo(a),
    gb = apGeo(b);
  return ga.s < gb.s && apContiene(b, ga.c[0], ga.c[1]) && ga.pl === gb.pl;
}
// Área del piso: la marcada como tal, el contorno exterior o un área sin tipo de ambiente que encierra a otras
function apEsPiso(e, A) {
  if (!e || !e.ar) return false;
  if (e.ar.piso === true || e.ar.tp === "ext") return true;
  if (e.ar.piso === false || e.ar.amb) return false;
  return (A || apAreas()).some(o => apDentro(o, e));
}
// Área del piso que se cuenta y encierra a e (o null)
function apPisoDe(e, A) {
  const L = A || apAreas();
  return L.find(o => o.ar.tp !== "no" && apEsPiso(o, L) && apDentro(e, o)) || null;
}
// Un ambiente nuevo dentro del área del piso no se cuenta (ya está en ella). Devuelve true si lo cambió
function apRolAuto(el, A) {
  if (!el || !el.ar || el.ar.tp === "no" || apEsPiso(el, A)) return false;
  if (!apPisoDe(el, A)) return false;
  el.ar.tp = "no";
  return true;
}
// Un área del piso nueva: los ambientes que quedan dentro y se contaban pasan a «No se cuenta». Devuelve cuántos
function apAlMarcarPiso(piso) {
  let n = 0;
  apAreas().forEach(o => {
    if (o.ar.tp !== "no" && !o.ar.piso && o.ar.tp !== "ext" && apDentro(o, piso)) {
      o.ar.tp = "no";
      n++;
    }
  });
  return n;
}
/* Áreas del piso de antes (sin la marca): un área techada sin tipo de ambiente que encierra a otras queda marcada como
   área del piso, para que el cálculo de iluminación no la tome como un ambiente sin tipo. No toca las que el
   proyectista ya dijo qué son (ar.piso true o false). Se llama al pintar los pasos del diseño */
function apMigrar() {
  const A = apAreas();
  A.forEach(e => {
    if (e.ar.piso === undefined && e.ar.tp === "tech" && !e.ar.amb && A.some(o => apDentro(o, e))) e.ar.piso = true;
  });
}
// Áreas que se suman dos veces: se cuentan y están dentro de otra que también se cuenta
function apDobles() {
  const A = apAreas(),
    C = A.filter(e => e.ar.tp !== "no"),
    // Solo se comparan las del mismo departamento y la misma planta (apDentro no acepta otras): el mismo resultado,
    // sin comparar cada área con todas
    clave = e => `${e.ar.dep ?? -1}|${apGeo(e).pl}`,
    G = new Map();
  C.forEach(e => (G.get(clave(e)) || G.set(clave(e), []).get(clave(e))).push(e));
  return C.filter(e => G.get(clave(e)).some(o => apDentro(e, o)));
}
function apNoContar(ids) {
  const s = new Set(ids);
  let n = 0;
  apAreas().forEach(e => {
    if (s.has(e.id) && e.ar.tp !== "no") {
      e.ar.tp = "no";
      n++;
    }
  });
  if (n) edCambio();
  toast(
    n
      ? `${n} área${n === 1 ? "" : "s"} en «No se cuenta»: su superficie ya está en el área que la${n === 1 ? "" : "s"} encierra`
      : "Nada que cambiar"
  );
}
// Áreas del piso de cada planta (m²): [{ ip, n, m2, els }] (una fila por planta encuadrada, o una sin plantas)
function apResumen() {
  const A = apAreas(),
    P = EPL && EPL.plantas.length ? EPL.plantas : [{ n: "Plano" }];
  return P.map((p, ip) => {
    const els = A.filter(e => e.ar.tp !== "no" && apEsPiso(e, A) && (EPL.plantas.length ? dpPlantaEl(e) === ip : true));
    return { ip, n: p.n, m2: els.reduce((s, e) => s + dsM2(e), 0), els };
  });
}

/* ---------- Marcar el área del piso (clic dentro del edificio) ----------
   La búsqueda tarda alrededor de un segundo: primero se avisa y luego se busca */
function apMarcar(p) {
  if (!PL_MOD) return;
  toast("Marcando el área del piso…");
  setTimeout(() => apMarcarYa(p), 40);
}
function apMarcarYa(p) {
  if (!PL_MOD) return;
  const ip = dpPlantaDe(p[0], p[1]);
  if (EPL.plantas.length && ip < 0) return toast("Haga clic dentro de una planta encuadrada");
  const ya = apAreas().find(e => e.ar.piso && e.ar.tp !== "no" && (ip < 0 || dpPlantaEl(e) === ip));
  if (ya)
    return toast(
      `${EPL.plantas[ip] ? EPL.plantas[ip].n : "Esta planta"} ya tiene su área del piso: bórrela si quiere marcarla otra vez`
    );
  const t0 = performance.now(),
    r = dpAreaDetectar(p, "piso");
  if (r.err) return toast(r.err + " · Revise las capas de muros (Áreas › Capas de muros) o márquela por puntos");
  const capa = DS_SIS.are.capa,
    nom = EPL.plantas[ip] ? EPL.plantas[ip].n : "";
  dsCapa(capa);
  const el = dsAgregar({
    t: "lin",
    pts: r.pts,
    c: true,
    capa,
    ar: { tp: "tech", piso: true, n: `Área techada${nom ? " · " + nom : ""}`.slice(0, 60), p: [p[0], p[1]] }
  });
  const n = apAlMarcarPiso(el);
  DS_SEL.clear();
  DS_SEL.add(el.id);
  edCambio();
  plOrden();
  toast(
    `Área techada${nom ? " de " + nom : ""}: ${fmt(dsM2(el), 2)} m²${n ? ` · ${n} ambiente${n === 1 ? "" : "s"} pasaron a «No se cuenta»` : ""}. Revise el contorno: un patio sin techo o una cochera abierta se ajustan con sus vértices`
  );
  console.debug(`Área del piso en ${Math.round(performance.now() - t0)} ms`);
}

/* ---------- Copiar el área del piso a las otras plantas ----------
   La misma forma en el mismo lugar de cada planta (entre sus puntos base o, sin ellos, entre las esquinas de sus
   encuadres), en las plantas que aún no tienen su área del piso */
function apCopiar(src) {
  const P = EPL ? EPL.plantas : [];
  if (P.length < 2) return toast("Encuadre al menos dos plantas (Inicio › Encuadrar planta)");
  const A = apAreas(),
    el = src || A.find(e => e.ar.tp !== "no" && apEsPiso(e, A));
  if (!el) return toast("Primero marque el área del piso de una planta (Dibujo › Área del piso)");
  const i = dpPlantaEl(el);
  if (i < 0) return toast("El área del piso está fuera de las plantas encuadradas");
  const R = apResumen(),
    destino = P.map((p, j) => j).filter(j => j !== i && !R[j].els.length);
  if (!destino.length) return toast("Todas las plantas ya tienen su área del piso");
  const capa = el.capa || DS_SIS.are.capa,
    sinBase = !dpTieneBase(P[i]) || destino.some(j => !dpTieneBase(P[j])),
    nuevas = [];
  let nAmb = 0;
  destino.forEach(j => {
    const [dx, dy] = dpDesp(i, j),
      n = dsAgregar({
        t: "lin",
        pts: el.pts.map((v, k) => v + (k % 2 ? dy : dx)),
        c: true,
        capa,
        ar: {
          tp: el.ar.tp === "ext" ? "ext" : "tech",
          ...(el.ar.tp === "ext" ? {} : { piso: true }),
          n: `${el.ar.tp === "ext" ? "Contorno exterior" : "Área techada"} · ${P[j].n}`.slice(0, 60),
          ...(Number.isInteger(el.ar.dep) ? { dep: el.ar.dep } : {}),
          ...(el.ar.p ? { p: [el.ar.p[0] + dx, el.ar.p[1] + dy] } : {})
        }
      });
    nuevas.push(n.id);
    nAmb += apAlMarcarPiso(n);
  });
  DS_SEL.clear();
  nuevas.forEach(id => DS_SEL.add(id));
  edCambio();
  plSobreDibujar();
  toast(
    `Área del piso copiada a ${destino.map(j => P[j].n).join(", ")}${nAmb ? ` · ${nAmb} ambiente${nAmb === 1 ? "" : "s"} pasaron a «No se cuenta»` : ""}${sinBase ? ". Sin punto base en todas las plantas: se copió por la esquina del encuadre, revise que coincida" : ". Revise el contorno donde la planta cambia (volados, azotea)"}`
  );
}

/* ---------- ¿Qué es esta área? (panel de propiedades) ----------
   Una sola pregunta en lugar del tipo para el cálculo: cada respuesta pone el tipo (PL_TAREA) y la marca del piso */
const AP_ROL = [
  [
    "piso",
    "Área techada del piso",
    "Vivienda: la planta completa por la cara interior de los muros exteriores (Regla 050-110)"
  ],
  [
    "amb",
    "Ambiente (no se suma)",
    "Su superficie ya está en el área del piso; sirve para la iluminación y las salidas"
  ],
  ["ambS", "Ambiente que se suma", "Sin área del piso: el área de la planta es la suma de sus ambientes"],
  ["libre", "Libre no techada", "Patio, terraza o jardín sin techo"],
  ["sot", "Sótano", "Área de sótano"],
  ["ext", "Contorno exterior del piso", "Otros usos: por las dimensiones exteriores (Regla 050-210)"],
  ["aulas", "Aulas o alta intensidad", "Áreas con carga de alumbrado mayor (aulas)"]
];
function apRol(el, A) {
  const tp = el.ar.tp;
  if (tp === "ext") return "ext";
  if (tp === "no") return "amb";
  if (tp === "tech") return apEsPiso(el, A) ? "piso" : "ambS";
  return tp;
}
// Cambia lo que es el área (desde el panel de propiedades)
function apPonerRol(el, rol) {
  const ar = el.ar;
  // false: el proyectista dijo que no es el área del piso (no se vuelve a tomar como tal)
  ar.piso = false;
  if (rol === "piso") {
    ar.tp = "tech";
    ar.piso = true;
    delete ar.amb;
    const n = apAlMarcarPiso(el);
    if (n) toast(`${n} ambiente${n === 1 ? "" : "s"} dentro de esta área pasaron a «No se cuenta»`);
  } else if (rol === "amb") ar.tp = "no";
  else if (rol === "ambS") ar.tp = "tech";
  else if (PL_TAREA[rol]) {
    ar.tp = rol;
    if (rol === "ext") {
      delete ar.piso;
      delete ar.amb;
      const n = apAlMarcarPiso(el);
      if (n) toast(`${n} ambiente${n === 1 ? "" : "s"} dentro del contorno pasaron a «No se cuenta»`);
    }
  }
}

/* ---------- Área del piso por puntos ----------
   Clic en cada esquina (con el enganche a los extremos e intersecciones del DXF, las coordenadas son las del plano);
   Intro o clic derecho la cierra (js/editor/dibujo/diseno-edicion.js, dsTerminar) */
function apPisoPuntos(pts) {
  const capa = DS_SIS.are.capa;
  dsCapa(capa);
  const el = dsAgregar({ t: "lin", pts, c: true, capa, ar: { tp: "tech", piso: true, n: "" } }),
    ip = dpPlantaEl(el),
    nom = EPL.plantas[ip] ? EPL.plantas[ip].n : "";
  el.ar.n = `Área techada${nom ? " · " + nom : ""}`.slice(0, 60);
  const n = apAlMarcarPiso(el);
  DS_SEL.clear();
  DS_SEL.add(el.id);
  edCambio();
  plOrden();
  toast(
    `Área techada${nom ? " de " + nom : ""}: ${fmt(dsM2(el), 2)} m²${n ? ` · ${n} ambiente${n === 1 ? "" : "s"} pasaron a «No se cuenta»` : ""}`
  );
  return el;
}

/* ---------- Ajuste del contorno a las líneas del DXF ----------
   El contorno que se detecta sale de una cuadrícula (cerca de 1 cm por celda): sus lados quedan a una celda de la
   cara del muro y con dientes junto a las puertas. Cada lado se pone sobre la línea del muro del DXF que corre a su
   lado (paralela, a menos de AP_TOL), los dientes entre dos lados de la misma línea (cortos, o poco profundos como
   el vano de una puerta: hasta AP_VANO, el espesor de un muro) se quitan y cada esquina
   es el cruce de dos lados: así el área mide lo mismo que en el plano. Si el resultado se aparta del contorno
   detectado (más de AP_DIF del área o una esquina a más de AP_LEJOS), queda el detectado. */
const AP_TOL = 0.05,
  AP_DIENTE = 0.5,
  // Un vano (puerta o ventana) deja un escalón de hasta el espesor del muro: se cierra por la cara del muro
  AP_VANO = 0.16,
  // Espiga: lo que encierra un ida y vuelta (m²)
  AP_ESPIGA = 0.01,
  AP_DIF = 0.03,
  AP_LEJOS = 0.3;
let AP_SEG = null;
// Tramos rectos de las líneas de muros del plano (las mismas que usa la detección), en el dibujo
function apSegmentos() {
  const mur = dpCapasMuro(),
    oc = new Set(EPL.ocultas || []),
    k = [mur ? [...mur].join("|") : "", [...oc].join("|"), PL_BORR.size].join("#");
  if (AP_SEG && AP_SEG.m === PL_MOD && AP_SEG.k === k) return AP_SEG.s;
  const S = [];
  PL_MOD.trazos.forEach(t => {
    if (oc.has(t.capa) || PL_BORR.has(t.e) || t.lt || t.ent === "DIMENSION") return;
    if (mur ? !mur.has(t.capa) : DP_NO_MURO.test(t.capa)) return;
    if (dpEsBarrido(t)) {
      S.push(...dpRadiosCerrada(t));
      return;
    }
    if (["ARC", "CIRCLE", "ELLIPSE", "SPLINE"].includes(t.ent)) return;
    const q = t.p;
    if (q.length === 4 && dpEsHoja(t, q[0], q[1], q[2], q[3])) return;
    for (let j = 0; j + 3 < q.length; j += 2) S.push([q[j], q[j + 1], q[j + 2], q[j + 3]]);
    if (t.c && q.length >= 6) S.push([q[q.length - 2], q[q.length - 1], q[0], q[1]]);
  });
  AP_SEG = { m: PL_MOD, k, s: S };
  return S;
}
function apAjustar(pts) {
  if (!PL_MOD || !Array.isArray(pts) || pts.length < 6) return pts;
  const f = EPL.f || 1,
    tol = AP_TOL / f,
    S = apSegmentos(),
    n = pts.length / 2,
    P = [];
  for (let i = 0; i < n; i++) P.push([pts[2 * i], pts[2 * i + 1]]);
  const cruz = (u, v) => u[0] * v[1] - u[1] * v[0],
    dLinea = (L, q) => Math.abs((q[0] - L.p[0]) * L.u[1] - (q[1] - L.p[1]) * L.u[0]),
    proy = (L, q) => {
      const t = (q[0] - L.p[0]) * L.u[0] + (q[1] - L.p[1]) * L.u[1];
      return [L.p[0] + L.u[0] * t, L.p[1] + L.u[1] * t];
    };
  // Cada lado, sobre la línea del muro más cercana que corre a su lado
  let L = P.map((a, i) => {
    const b = P[(i + 1) % n],
      dx = b[0] - a[0],
      dy = b[1] - a[1],
      len = Math.hypot(dx, dy),
      u = len ? [dx / len, dy / len] : [1, 0],
      m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    let mejor = null;
    if (len >= tol)
      S.forEach(s => {
        if (
          Math.max(s[0], s[2]) < Math.min(a[0], b[0]) - tol ||
          Math.min(s[0], s[2]) > Math.max(a[0], b[0]) + tol ||
          Math.max(s[1], s[3]) < Math.min(a[1], b[1]) - tol ||
          Math.min(s[1], s[3]) > Math.max(a[1], b[1]) + tol
        )
          return;
        const sl = Math.hypot(s[2] - s[0], s[3] - s[1]);
        if (sl < 1e-9) return;
        const v = [(s[2] - s[0]) / sl, (s[3] - s[1]) / sl];
        if (Math.abs(cruz(u, v)) > 0.035) return;
        const Ls = { p: [s[0], s[1]], u: v },
          d = dLinea(Ls, m);
        if (d > tol || dLinea(Ls, a) > 2 * tol || dLinea(Ls, b) > 2 * tol) return;
        const t0 = (a[0] - s[0]) * v[0] + (a[1] - s[1]) * v[1],
          t1 = (b[0] - s[0]) * v[0] + (b[1] - s[1]) * v[1],
          ov = Math.min(Math.max(t0, t1), sl) - Math.max(Math.min(t0, t1), 0);
        if (ov < 0.5 * Math.min(len, sl)) return;
        // Gana la línea que más acompaña al lado (no un tramo corto casi paralelo, como el radio de una puerta)
        if (!mejor || ov > mejor.ov + tol || (ov > mejor.ov - tol && d < mejor.d))
          mejor = { d, ov, p: Ls.p, u: v[0] * u[0] + v[1] * u[1] < 0 ? [-v[0], -v[1]] : v };
      });
    return { p: mejor ? mejor.p : a, u: mejor ? mejor.u : u, a, b, len, ok: !!mejor };
  });
  const misma = (A, B) =>
    Math.abs(cruz(A.u, B.u)) < 0.035 && dLinea(A, B.p) < 0.03 / f && A.u[0] * B.u[0] + A.u[1] * B.u[1] > 0;
  // Dientes: lados cortos entre dos lados sobre la misma línea (o dos lados seguidos en la misma línea) se juntan
  for (let vuelta = 0, cambio = true; cambio && vuelta < 50 && L.length > 3; vuelta++) {
    cambio = false;
    for (let i = 0; i < L.length && !cambio; i++)
      for (let k = 1; k <= 4 && k < L.length - 1 && !cambio; k++) {
        const j = (i + k) % L.length,
          medio = [];
        for (let m = 1; m < k; m++) medio.push(L[(i + m) % L.length]);
        const corto = medio.reduce((t, x) => t + x.len, 0) <= AP_DIENTE / f,
          vano = k <= 4 && medio.every(x => dLinea(L[i], x.a) <= AP_VANO / f && dLinea(L[i], x.b) <= AP_VANO / f);
        // Una espiga (una línea suelta que entra al ambiente, ida y vuelta): casi sin área entre ella y el muro
        const q = medio.length ? [...medio.map(x => x.a), medio[medio.length - 1].b].flat() : [],
          fino = q.length >= 6 && plAreaPol(q) <= AP_ESPIGA / (f * f);
        if (!misma(L[i], L[j]) || !(corto || vano || fino)) continue;
        L[i] = { ...L[i], b: L[j].b, len: L[i].len + L[j].len, ok: L[i].ok || L[j].ok };
        const quitar = new Set([...medio, L[j]]);
        L = L.filter(x => !quitar.has(x));
        cambio = true;
      }
  }
  if (L.length < 3) return pts;
  // Esquinas: el cruce de cada par de lados; dos lados paralelos (un escalón): el extremo de cada uno
  const out = [];
  for (let i = 0; i < L.length; i++) {
    const A = L[(i - 1 + L.length) % L.length],
      B = L[i],
      c = cruz(A.u, B.u);
    if (Math.abs(c) < 0.035) {
      out.push(proy(A, A.b), proy(B, B.a));
      continue;
    }
    const t = ((B.p[0] - A.p[0]) * B.u[1] - (B.p[1] - A.p[1]) * B.u[0]) / c,
      q = [A.p[0] + A.u[0] * t, A.p[1] + A.u[1] * t];
    if (Math.hypot(q[0] - B.a[0], q[1] - B.a[1]) > AP_LEJOS / f) return pts;
    out.push(q);
  }
  const R = out.flat(),
    a0 = plAreaPol(pts),
    a1 = plAreaPol(R);
  return a1 > 0 && Math.abs(a1 - a0) <= AP_DIF * a0 ? R : pts;
}

/* ---------- Medida de cada lado sobre el plano (área elegida) ----------
   Para compararla con las cotas del plano; clic derecho en un vértice lo quita y en un lado agrega uno */
function apSobre(g, d) {
  const S = dsSel();
  if (S.length !== 1 || !S[0].ar || S[0].t !== "lin" || PLH.h) return;
  const e = S[0],
    n = e.pts.length / 2,
    f = EPL.f || 1,
    [cx, cy] = plAPant(...apCentro(e));
  g.save();
  g.font = `600 ${10.5 * d}px "IBM Plex Sans", Arial, sans-serif`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  for (let i = 0; i < n; i++) {
    const a = [e.pts[2 * i], e.pts[2 * i + 1]],
      b = [e.pts[(2 * i + 2) % e.pts.length], e.pts[(2 * i + 3) % e.pts.length]],
      L = Math.hypot(b[0] - a[0], b[1] - a[1]) * f;
    const A = plAPant(...a),
      B = plAPant(...b);
    if (Math.hypot(B[0] - A[0], B[1] - A[1]) < 46 * d) continue;
    let mx = (A[0] + B[0]) / 2,
      my = (A[1] + B[1]) / 2;
    // Hacia adentro del área, para no tapar la línea del muro
    const k = 12 * d,
      dx = cx - mx,
      dy = cy - my,
      h = Math.hypot(dx, dy) || 1;
    mx += (dx / h) * k;
    my += (dy / h) * k;
    const t = fmt(L, 2),
      w = g.measureText(t).width + 8 * d;
    g.fillStyle = PL_OSCURO ? "rgba(20,28,38,.85)" : "rgba(255,255,255,.9)";
    g.fillRect(mx - w / 2, my - 8 * d, w, 16 * d);
    g.fillStyle = PL_OSCURO ? "#8fc1f0" : "#14304f";
    g.fillText(t, mx, my);
  }
  g.restore();
}
