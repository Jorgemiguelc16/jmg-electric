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
// a dentro de b: su centro en b, b mayor y de la misma planta y del mismo departamento (edificio)
const apDentro = (a, b) =>
  a !== b &&
  (a.ar.dep ?? -1) === (b.ar.dep ?? -1) &&
  plAreaPol(a.pts) < plAreaPol(b.pts) &&
  plDentro(...apCentro(a), b.pts) &&
  dpPlantaEl(a) === dpPlantaEl(b);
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
    C = A.filter(e => e.ar.tp !== "no");
  return C.filter(e => C.some(o => apDentro(e, o)));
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
