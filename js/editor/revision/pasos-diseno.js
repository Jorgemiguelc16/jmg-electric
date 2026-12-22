/* PASOS DEL DISEÑO · el centro de control del editor
   Primera sección del panel izquierdo: los 8 pasos del diseño con el plano, en el orden en que se trabaja (plano,
   ambientes, iluminación, salidas, tableros y circuitos, tuberías y montantes, revisión, cálculo y láminas). Cada paso
   dice si está hecho (✓), si tiene algo por resolver (!) o si está por hacer, qué falta y en qué planta, con un botón
   que elige en el plano lo que falta y los botones de las ventanas y herramientas que lo resuelven (las mismas de la
   cinta). Se abre solo el paso en que se va (el primero con algo pendiente); un clic en otro lo abre.
   El último paso lleva el cálculo en vivo (#edVivo, que llena edVivo en js/editor/dibujo/repartir-pasos.js).
   Se actualiza con edVivo (el autoguardado del diseño) y no cambia nada del cálculo: solo lee el diseño. */
const ED_PASOS = [
  ["plano", "Plano y plantas"],
  ["amb", "Áreas y ambientes"],
  ["lux", "Iluminación"],
  ["sal", "Salidas"],
  ["tab", "Tableros y circuitos"],
  ["tub", "Tuberías y montantes"],
  ["rev", "Revisión"],
  ["res", "Cálculo y láminas"]
];
// Íconos de los pasos (como los de la cinta: trazo azul y detalle cobre)
const ED_PASO_ICO = {
  plano:
    '<rect x="3" y="4" width="18" height="16"/><path d="M3 12h8v8M11 8h10"/><path d="M15 16h3" stroke="#c77d2e" stroke-width="2"/>',
  amb: '<path d="M3 4h18v16H3zM12 4v7M12 15v5M3 11h5"/><path d="M14 13h5v5h-5z" stroke="#c77d2e" stroke-dasharray="2 1.5"/>',
  lux: '<path d="M9 17h6M10 20h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/><path d="M12 7v4" stroke="#c77d2e" stroke-width="2"/>',
  sal: '<circle cx="12" cy="10" r="5"/><path d="M12 2v3M12 15v6M4 10h3M17 10h3"/><path d="M9 21h6" stroke="#c77d2e" stroke-width="2"/>',
  tab: '<rect x="4" y="5" width="16" height="14"/><path d="M4 19 20 5v14z" fill="#14304f"/><path d="M8 19v2M12 19v2M16 19v2" stroke="#c77d2e"/>',
  tub: '<path d="M4 18V9a3 3 0 0 1 3-3h10"/><circle cx="4" cy="19" r="1.8" fill="#c77d2e" stroke="#c77d2e"/><circle cx="19" cy="6" r="1.8" fill="#c77d2e" stroke="#c77d2e"/><path d="m7 11 2-2M7 14l2-2"/>',
  rev: '<path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6z"/><path d="m8.5 12 2.5 2.5 4.5-5" stroke="#c77d2e" stroke-width="2"/>',
  res: '<path d="M4 20V4M4 20h16"/><path d="M8 16v-4M12 16V8M16 16v-6" stroke="#c77d2e" stroke-width="2.4"/>'
};
// Botones de cada paso: [acción, texto, ayuda]. La acción «def» es la que se resalta cuando el paso tiene algo pendiente
const CD_ACC = {
  plano: [
    ["abrir", "Abrir plano", "Abre el plano de arquitectura (DXF o PDF)"],
    ["planta", "Encuadrar plantas", "Encuadre con dos esquinas cada planta del edificio (1er piso, 2do piso…)"],
    ["escala", "Comprobar escala", "Designe dos puntos de una medida conocida y escriba cuánto mide"],
    ["capas", "Capas", "Capas del plano de arquitectura y del diseño"]
  ],
  amb: [
    [
      "areaF",
      "Área del piso",
      "Clic dentro del edificio: el área techada de la planta por la cara interior de sus muros exteriores (Regla 050-110)"
    ],
    ["areaQ", "Piso por puntos", "Clic en cada esquina de la cara interior de los muros exteriores, con el enganche"],
    [
      "copiar",
      "Copiar a las otras plantas",
      "Copia el área del piso al mismo lugar de las plantas que aún no la tienen"
    ],
    ["ambientes", "Ambientes", "Ventana Ambientes e iluminación: el tipo de cada ambiente"],
    ["detectar", "Detectar ambientes", "Busca los nombres de ambientes escritos en el plano y marca su contorno"]
  ],
  lux: [
    ["calculo", "Cálculo de iluminación", "Método de los lúmenes por ambiente (EM.010)"],
    ["lcauto", "Colocar luminarias", "Coloca en cada ambiente las luminarias que pide el cálculo"],
    ["niveles", "Niveles", "Iluminancia de cada tipo de ambiente (EM.010, Anexo)"],
    ["tipos", "Tipos de luminaria", "Potencia, flujo luminoso y factor de utilización de cada tipo"]
  ],
  sal: [
    ["ctauto", "Colocar tomacorrientes", "Los tomacorrientes que pide el CNE-Utilización en cada ambiente"],
    ["itauto", "Colocar interruptores", "El interruptor de cada ambiente junto a la puerta, con su letra"],
    ["conm", "Conmutaciones", "Interruptores de tres y cuatro vías que encienden las mismas luminarias"],
    ["biblio", "Símbolos", "Todos los símbolos de la Norma DGE (cargas especiales, comunicaciones…)"]
  ],
  tab: [
    ["coltab", "Colocar tablero", "Coloque el tablero en el plano; doble clic en él para sus circuitos"],
    ["acauto", "Asignar circuitos", "Reparte las salidas en circuitos de los tableros (Regla 070-3000)"],
    ["potencias", "Potencias", "Potencia de cada salida y de cada circuito"]
  ],
  tub: [
    ["tuauto", "Trazar tuberías", "Une las salidas de cada circuito con un recorrido corto desde el tablero"],
    ["subida", "Montante: subida", "Canalización que sube a la planta de arriba"],
    ["bajada", "Montante: bajada", "Canalización que baja a la planta de abajo"],
    ["conectar", "Conectar puntas", "Conecta las puntas de tubería que ya están sobre un artefacto"],
    ["tubT", "Tubería a mano", "Tubería por el techo, desde una salida del tablero"]
  ],
  rev: [["revisar", "Revisar diseño", "Lista de observaciones del diseño, con «Ver» para cada una"]],
  res: [
    ["res", "Ver resultados", "Guarda el diseño y muestra los resultados del proyecto"],
    ["lamina", "Láminas", "Láminas del proyecto para imprimir"],
    ["expediente", "Expediente", "Expediente técnico del proyecto"]
  ]
};
// Acción que se resalta cuando el paso está pendiente
const CD_DEF = {
  plano: "planta",
  amb: "areaF",
  lux: "lcauto",
  sal: "itauto",
  tab: "acauto",
  tub: "tuauto",
  rev: "revisar",
  res: "res"
};
// Estado del panel: el paso que el usuario abrió (null: el paso en que se va; "": ninguno) y lo que se puede elegir
const CD = { abierto: null, faltas: [], E: null };

/* ---------- Estado de cada paso ----------
   { st: ok (hecho) | av (algo por resolver) | opc (opcional) | no (por hacer), d: resumen corto, f: lo que falta }.
   Cada falta: { t: texto, ids: elementos para elegirlos, pl: [[planta, cantidad]] } */
// Planta de un elemento (su centro): índice en EPL.plantas o -1
function cdPlanta(e) {
  if (!EPL || !EPL.plantas || !EPL.plantas.length) return -1;
  let x = e.x,
    y = e.y;
  if (Array.isArray(e.pts) && e.pts.length >= 2 && x === undefined) {
    x = 0;
    y = 0;
    const n = e.pts.length / 2;
    for (let i = 0; i < e.pts.length; i += 2) {
      x += e.pts[i] / n;
      y += e.pts[i + 1] / n;
    }
  }
  return dpPlantaDe(x, y);
}
const cdS = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
// Una falta con sus elementos, contados por planta
function cdFalta(t, els) {
  const por = new Map();
  els.forEach(e => {
    const ip = cdPlanta(e);
    por.set(ip, (por.get(ip) || 0) + 1);
  });
  return { t, ids: els.map(e => e.id).filter(Boolean), pl: [...por].sort((a, b) => a[0] - b[0]) };
}
function edPasosEstado() {
  // Las áreas del piso de antes quedan marcadas (js/editor/ambientes/area-piso.js)
  if (EPL && PL_MOD) apMigrar();
  const D = dsD(),
    els = D ? D.els : [],
    E = {},
    hayPlano = !!(EPL && PL_MOD),
    nPl = hayPlano ? EPL.plantas.length : 0;
  E.plano = hayPlano
    ? {
        st: "ok",
        d: `${plNomUnidad(EPL.f)}${nPl ? ` · ${cdS(nPl, "planta", "plantas")}` : " · sin plantas encuadradas"}`,
        f: []
      }
    : { st: "no", d: "Abra el plano", f: [] };
  /* Ambientes: las áreas marcadas que no son el área del piso (el contorno exterior o un área sin tipo que encierra a
     otras, js/editor/ambientes/area-piso.js), las que no tienen tipo y las que se suman dos veces */
  const todas = apAreas(),
    // Sin el ascensor ni el ducto: no son ambientes (js/editor/ambientes/zonas.js)
    areas = todas.filter(e => !apEsPiso(e, todas) && !znHueco(e)),
    conTipo = areas.filter(e => e.ar.amb),
    sinTipo = areas.filter(e => !e.ar.amb),
    dobles = hayPlano ? apDobles() : [],
    sims = els.filter(e => e.t === "sim"),
    arts = sims.filter(e => e.k !== "tab" && plArt(e.k)[0]);
  /* Áreas: el área techada de cada planta (el área del piso o, sin ella, la suma de sus ambientes que se cuentan); las
     plantas sin área, las que se suman dos veces y los ambientes sin tipo. Los ambientes son opcionales: sirven para
     la iluminación, las salidas y la revisión por ambiente */
  const cuenta = todas.filter(e => e.ar.tp !== "no"),
    RP = hayPlano ? apResumen() : [],
    m2Pl = r => cuenta.filter(e => (nPl ? cdPlanta(e) === r.ip : true)).reduce((t, e) => t + dsM2(e), 0),
    tot = cuenta.reduce((t, e) => t + dsM2(e), 0),
    escrita = +$("area").value > 0;
  if (!todas.length)
    E.amb = escrita
      ? { st: "opc", d: "Con el área escrita", f: [] }
      : { st: "no", d: "Marque el área del piso", f: [] };
  else {
    const f = [],
      sinA = nPl > 1 ? RP.filter(r => !m2Pl(r)) : [],
      faltaPl = sinA.length > 0 && sinA.length < RP.length;
    if (dobles.length) {
      const F = cdFalta(cdS(dobles.length, "área se suma dos veces", "áreas se suman dos veces"), dobles);
      F.fix = [
        "nocontar",
        "No contarlas",
        "Las pone en «No se cuenta»: su superficie ya está en el área que las encierra"
      ];
      f.push(F);
    }
    if (faltaPl) f.push({ t: `${sinA.map(r => r.n).join(", ")}: sin área techada`, ids: [], pl: [] });
    if (sinTipo.length) f.push(cdFalta(cdS(sinTipo.length, "ambiente sin tipo", "ambientes sin tipo"), sinTipo));
    E.amb = {
      st: f.length ? "av" : "ok",
      d: dobles.length
        ? `${dobles.length} se suma${dobles.length === 1 ? "" : "n"} dos veces`
        : faltaPl
          ? `${sinA.length} planta${sinA.length === 1 ? "" : "s"} sin área`
          : sinTipo.length
            ? `${sinTipo.length} sin tipo`
            : `${fmt(tot, 2)} m²${conTipo.length ? ` · ${cdS(conTipo.length, "ambiente", "ambientes")}` : ""}`,
      f,
      det:
        nPl > 1
          ? RP.map(r => `${r.n}: ${m2Pl(r) ? `${fmt(m2Pl(r), 2)} m²${r.els.length ? "" : " (ambientes)"}` : "—"}`).join(
              " · "
            )
          : RP.length && RP[0].els.length
            ? "Con su área del piso"
            : conTipo.length
              ? "Suma de los ambientes"
              : ""
    };
  }
  // Iluminación: el método de los lúmenes de cada ambiente (bajo lo pedido o sin luminarias)
  let R = null;
  try {
    R = hayPlano && conTipo.length ? ilCalc() : null;
  } catch (er) {
    R = null;
  }
  if (!R || !R.areas.length)
    E.lux = { st: conTipo.length ? "no" : "opc", d: conTipo.length ? "Por calcular" : "Sin ambientes", f: [] };
  else {
    const por = id => els.find(e => e.id === id),
      bajo = R.areas
        .filter(a => a.estado === "bajo")
        .map(a => por(a.id))
        .filter(Boolean),
      sinL = R.areas
        .filter(a => a.estado === "sinLum")
        .map(a => por(a.id))
        .filter(Boolean),
      ok = R.areas.filter(a => a.estado === "ok").length,
      f = [];
    if (sinL.length) f.push(cdFalta(cdS(sinL.length, "ambiente sin luminarias", "ambientes sin luminarias"), sinL));
    if (bajo.length) f.push(cdFalta(cdS(bajo.length, "ambiente bajo lo pedido", "ambientes bajo lo pedido"), bajo));
    E.lux = f.length
      ? { st: "av", d: `${sinL.length + bajo.length} por revisar`, f }
      : { st: "ok", d: `${ok} cumple${ok === 1 ? "" : "n"}`, f: [] };
  }
  // Salidas: luminarias, tomacorrientes e interruptores; las luminarias sin interruptor y los ambientes de vivienda
  // sin tomacorriente (los que la Regla 150-702 pide)
  const lums = new Map(((D && D.lums) || []).filter(t => t && t.id).map(t => [t.id, t])),
    luz = sims.filter(e => itLuminaria(e, lums)),
    ints = sims.filter(dsEsInt),
    tomas = sims.filter(e => plArt(e.k)[0] === "to"),
    esp = sims.filter(e => plArt(e.k)[0] === "esp"),
    areaDe = (x, y) => {
      let m = null,
        ma = 0;
      areas.forEach(a => {
        if (!plDentro(x, y, a.pts)) return;
        const s = plAreaPol(a.pts);
        if (!m || s < ma) (m = a), (ma = s);
      });
      return m;
    },
    letras = new Map(),
    conInt = new Set();
  ints.forEach(s => {
    const ip = cdPlanta(s);
    if (!letras.has(ip)) letras.set(ip, new Set());
    dsLetras(s).forEach(l => letras.get(ip).add(l));
    const a = areaDe(s.x, s.y);
    if (a) conInt.add(a.id);
  });
  const luzSin = luz.filter(e => {
    const L = dsLetras(e);
    if (L.length) return !L.some(l => (letras.get(cdPlanta(e)) || new Set()).has(l));
    const a = areaDe(e.x, e.y);
    return !!a && !conInt.has(a.id);
  });
  const conToma = new Set();
  tomas.forEach(s => {
    const a = areaDe(s.x, s.y);
    if (a) conToma.add(a.id);
  });
  const ambSinToma = areas.filter(
    a => typeof CT_REGLA !== "undefined" && CT_REGLA[a.ar.amb] && !CT_REGLA[a.ar.amb].no && !conToma.has(a.id)
  );
  const nSal = luz.length + tomas.length + ints.length + esp.length;
  if (!nSal) E.sal = { st: "no", d: "Por colocar", f: [] };
  else {
    const f = [];
    if (luzSin.length)
      f.push(cdFalta(cdS(luzSin.length, "luminaria sin interruptor", "luminarias sin interruptor"), luzSin));
    if (ambSinToma.length)
      f.push(cdFalta(cdS(ambSinToma.length, "ambiente sin tomacorriente", "ambientes sin tomacorriente"), ambSinToma));
    E.sal = {
      st: f.length ? "av" : "ok",
      d: f.length ? `${luzSin.length + ambSinToma.length} por revisar` : cdS(nSal, "salida", "salidas"),
      f,
      det: `${luz.length} luminaria${luz.length === 1 ? "" : "s"} · ${tomas.length} toma${tomas.length === 1 ? "" : "s"} · ${ints.length} interruptor${ints.length === 1 ? "" : "es"}${esp.length ? ` · ${esp.length} especial${esp.length === 1 ? "" : "es"}` : ""}`
    };
  }
  // Tableros y circuitos
  const tabs = sims.filter(e => e.k === "tab"),
    tabSin = tabs.filter(e => !(e.nc > 0 || e.gen)),
    sinCir = arts.filter(e => !e.cir && !dsEsInt(e) && dsClase(e));
  if (!tabs.length) E.tab = { st: "no", d: "Coloque el TG", f: [] };
  else {
    const f = [];
    if (sinCir.length) f.push(cdFalta(cdS(sinCir.length, "salida sin circuito", "salidas sin circuito"), sinCir));
    if (tabSin.length) f.push(cdFalta(cdS(tabSin.length, "tablero sin circuitos", "tableros sin circuitos"), tabSin));
    const nc = tabs.reduce((s, t) => s + (t.gen ? 0 : t.nc || 0), 0);
    E.tab = f.length
      ? { st: "av", d: sinCir.length ? `${sinCir.length} sin circuito` : `${tabSin.length} sin circuitos`, f }
      : {
          st: "ok",
          d: `${cdS(tabs.length, "tablero", "tableros")} · ${nc} circuito${nc === 1 ? "" : "s"}`,
          f: []
        };
  }
  // Tuberías y montantes: lo que no tiene tubería, las puntas sueltas y las plantas a las que no llega un montante
  const tubs = els.filter(e => e.t === "tub"),
    sl = D ? dsSueltos() : { sims: [], puntas: [] },
    sinMon = D && nPl > 1 ? cdSinMontante(D) : [];
  if (!tubs.length) E.tub = { st: "no", d: "Una los circuitos", f: sinMon };
  else {
    const f = [];
    if (sl.sims.length)
      f.push(cdFalta(cdS(sl.sims.length, "artefacto sin tubería", "artefactos sin tubería"), sl.sims));
    if (sl.puntas.length)
      f.push(
        cdFalta(
          cdS(sl.puntas.length, "punta de tubería suelta", "puntas de tubería sueltas"),
          sl.puntas.map(o => o.el)
        )
      );
    f.push(...sinMon);
    E.tub = f.length
      ? { st: "av", d: sl.sims.length ? `${sl.sims.length} sin tubería` : `${f.length} por revisar`, f }
      : { st: "ok", d: cdS(tubs.length, "tubería", "tuberías"), f: [] };
  }
  // Revisión del diseño
  const RV = D && els.length ? dsVerificar() : [],
    sg = RV.filter(o => o.nivel === "seg").length,
    av = RV.filter(o => o.nivel === "aviso").length;
  E.rev = !arts.length
    ? { st: "no", d: "Sin salidas", f: [] }
    : sg
      ? { st: "av", d: `${sg} de seguridad`, f: [] }
      : av
        ? { st: "av", d: `${av} aviso${av > 1 ? "s" : ""}`, f: [] }
        : { st: "ok", d: "Sin avisos", f: [] };
  E.rev.n = { sg, av, nt: RV.length - sg - av };
  // Las primeras observaciones (primero las de seguridad), cada una con «Elegir»; el resto, en la ventana Revisión
  if (arts.length) {
    const por = new Map(els.map(e => [e.id, e])),
      obs = RV.filter(o => o.nivel === "seg" || o.nivel === "aviso").sort(
        (a, b) => (a.nivel === "seg" ? 0 : 1) - (b.nivel === "seg" ? 0 : 1)
      );
    E.rev.f = obs
      .slice(0, 4)
      .map(o =>
        cdFalta((o.nivel === "seg" ? "Seguridad: " : "") + o.t, (o.ids || []).map(id => por.get(id)).filter(Boolean))
      );
    if (obs.length > 4) E.rev.mas = obs.length - 4;
  }
  // Cálculo
  const r = LAST,
    ok = r && r.alims.every(a => a.ok) && r.circ.every(q => q.ok);
  E.res =
    PROY.calPlano !== "1"
      ? { st: "no", d: "Con datos escritos", f: [] }
      : !r
        ? { st: "no", d: "Faltan datos", f: [] }
        : r.prelim
          ? { st: "av", d: "Preliminar", f: [] }
          : ok
            ? { st: "ok", d: "Conforme", f: [] }
            : { st: "av", d: "Revisar", f: [] };
  return E;
}
/* Plantas a las que llegan circuitos de un tablero de otra planta sin un montante que las una (como al trazar las
   tuberías, js/editor/ambientes/tuberias-auto.js): una falta por planta, con sus salidas */
function cdSinMontante(D) {
  const por = new Map(D.els.map(e => [e.id, e])),
    cadenas = plCadenas(
      D.els.filter(e => tuMontante(e) && e.ali !== true),
      por
    ),
    faltan = new Map();
  tuCircuitos().forEach(({ tb, sims }) => {
    const pb = cdPlanta(tb);
    sims
      .filter(s => !dsEsInt(s))
      .forEach(s => {
        const ip = cdPlanta(s);
        if (ip === pb || ip < 0) return;
        const hay = cadenas.some(ch => ch.some(e => cdPlanta(e) === pb) && ch.some(e => cdPlanta(e) === ip));
        if (hay) return;
        if (!faltan.has(ip)) faltan.set(ip, { de: new Set(), els: [] });
        faltan.get(ip).de.add(tb.nom || "tablero");
        faltan.get(ip).els.push(s);
      });
  });
  return [...faltan].map(([ip, o]) => {
    const F = cdFalta(
      `${cdPlNom(ip)}: falta el montante desde ${[...o.de].join(", ")} (${cdS(o.els.length, "salida", "salidas")})`,
      o.els
    );
    F.pl = [];
    return F;
  });
}
const cdPlNom = ip => (ip >= 0 && EPL && EPL.plantas[ip] ? EPL.plantas[ip].n : "Fuera de las plantas");

/* ---------- El panel ---------- */
// Paso que se abre solo: el primero con algo por resolver o por hacer (sin contar los opcionales)
function cdActual(E) {
  const p = ED_PASOS.find(([k]) => E[k].st === "av" || E[k].st === "no");
  return p ? p[0] : "res";
}
function cdPintar(E) {
  const cont = $("cdPasos"),
    guarda = $("cdGuarda"),
    vivo = $("edVivo"),
    vivoE = $("edVivoE");
  // El cálculo en vivo vuelve a su lugar antes de rehacer la lista (se pinta otra vez en el paso 8)
  guarda.append(vivoE, vivo);
  CD.E = E;
  const hechos = ED_PASOS.filter(([k]) => E[k].st === "ok").length,
    abierto = CD.abierto === null ? cdActual(E) : CD.abierto,
    ic = { ok: "✓", av: "!" },
    svg = k =>
      `<svg viewBox="0 0 24 24" fill="none" stroke="#14304f" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${ED_PASO_ICO[k]}</svg>`;
  $("cdN").textContent = `${hechos} de ${ED_PASOS.length}`;
  CD.faltas = [];
  cont.innerHTML = ED_PASOS.map(([k, t], i) => {
    const e = E[k],
      ab = k === abierto,
      cuerpo = ab ? cdCuerpo(k, e) : "";
    return `<div class="pd-paso ${e.st}${ab ? " ab" : ""}" data-cdp="${k}"><button type="button" class="pd-cab" data-cdk="${k}" aria-expanded="${ab}" title="${esc(`${i + 1}. ${t}: ${e.d || ""}`)}"><span class="pd-ico">${svg(k)}<i>${ic[e.st] || i + 1}</i></span><span class="pd-t">${t}</span>${k === "res" ? '<span class="pd-d" data-cdvivo></span>' : `<small class="pd-d">${esc(e.d || "")}</small>`}</button>${cuerpo}</div>`;
  }).join("");
  // El paso 8 lleva el cálculo en vivo: su estado en la línea y el detalle al abrirlo
  const r8 = cont.querySelector("[data-cdvivo]");
  if (r8) r8.append(vivoE);
  const c8 = cont.querySelector('[data-cdp="res"] .pd-cu');
  if (c8) c8.prepend(vivo);
}
// Lo que falta (con su planta y el botón para elegirlo) y los botones del paso
function cdCuerpo(k, e) {
  const def = e.st === "av" || e.st === "no" ? CD_DEF[k] : "",
    plN = EPL && EPL.plantas.length > 1;
  let h = "";
  if (e.det) h += `<p class="pd-det">${esc(e.det)}</p>`;
  if (k === "rev" && e.n && (e.n.sg || e.n.av || e.n.nt))
    h += `<p class="pd-det">${[
      e.n.sg ? `<b class="seg">${e.n.sg}</b> de seguridad` : "",
      e.n.av ? `<b class="av">${e.n.av}</b> aviso${e.n.av > 1 ? "s" : ""}` : "",
      e.n.nt ? `<b>${e.n.nt}</b> nota${e.n.nt > 1 ? "s" : ""}` : ""
    ]
      .filter(Boolean)
      .join(" · ")}</p>`;
  (e.f || []).forEach(F => {
    const j = CD.faltas.push(F) - 1,
      pl =
        plN && F.pl.length && !(F.pl.length === 1 && F.pl[0][0] < 0)
          ? `<small>${F.pl.map(([ip, n]) => `${esc(cdPlNom(ip))}: ${n}`).join(" · ")}</small>`
          : "";
    h += `<div class="pd-falta"><span>${esc(F.t)}${pl}</span>${F.fix ? `<button type="button" class="linkbtn" data-cdfix="${j}" title="${esc(F.fix[2])}">${F.fix[1]}</button>` : ""}${F.ids.length ? `<button type="button" class="linkbtn" data-cdel="${j}" title="Elige en el plano lo que falta">Elegir</button>` : ""}</div>`;
  });
  if (e.mas) h += `<p class="pd-det">y ${e.mas} más en «Revisar diseño»</p>`;
  h += `<div class="pd-acc">${CD_ACC[k]
    .map(
      ([a, t, ay]) =>
        `<button type="button" class="vw-btn${a === def ? " def" : ""}" data-cda="${a}" title="${esc(ay)}">${t}</button>`
    )
    .join("")}</div>`;
  return `<div class="pd-cu">${h}</div>`;
}
// Lo que hace cada botón: abre la ventana o activa la herramienta de la cinta (la misma, con sus avisos)
function cdAccion(a) {
  const herr = h => document.querySelector(`#editor [data-pl="${h}"]`)?.click();
  if (a === "abrir") return $("plArchivo").click();
  if (!(EPL && PL_MOD)) return toast("Primero abra el plano de arquitectura");
  if (a === "planta") {
    herr("planta");
    return toast("Encuadre cada planta del plano: dos clics en sus esquinas");
  }
  if (a === "areaQ") {
    herr("areaQ");
    return toast("Clic en cada esquina de la cara interior de los muros exteriores; Intro o clic derecho la cierra");
  }
  if (a === "escala" || a === "lcauto" || a === "ctauto" || a === "itauto" || a === "acauto" || a === "tuauto")
    return herr(a);
  if (a === "capas") return capasAbrir();
  if (a === "conm") return cmAbrir();
  if (a === "areaF") {
    herr("areaF");
    return toast("Haga clic dentro del edificio, en la planta: se marca su área techada");
  }
  if (a === "copiar") return apCopiar();
  if (a === "detectar") {
    ambAbrir();
    return document.querySelector('#ambDlg [data-am="detectar"]')?.click();
  }
  if (a === "ambientes") return ambAbrir();
  if (a === "calculo") return ilAbrir();
  if (a === "niveles") return amVentana("lux");
  if (a === "tipos") return lumAbrir();
  if (a === "biblio") return bibAbrir();
  if (a === "coltab") {
    herr("col:tab");
    return toast("Coloque el tablero en el plano; luego doble clic en él para darle sus circuitos");
  }
  if (a === "potencias") return herr("potencias");
  if (a === "subida" || a === "bajada") {
    herr("col:" + a);
    return toast(
      a === "subida"
        ? "Coloque la subida en esta planta; en la de arriba, la bajada en el mismo lugar (se enlazan solas)"
        : "Coloque la bajada en esta planta, en el mismo lugar que la subida de la de abajo"
    );
  }
  if (a === "conectar") {
    const k = dsConectarAuto();
    if (k) edCambio();
    return toast(
      k
        ? `${k} punta${k > 1 ? "s" : ""} conectada${k > 1 ? "s" : ""}`
        : "No hay puntas sobre un artefacto: arrastre cada punta suelta hasta su artefacto"
    );
  }
  if (a === "tubT") {
    herr("tubT");
    return toast("Tubería por el techo: empiece en una salida del tablero (C-1, C-2…) y una los artefactos");
  }
  if (a === "revisar") return revAbrir();
  if (a === "res") return edIrResultados();
  if (a === "lamina" || a === "expediente") return herr(a);
}
$("cdPasos").addEventListener("click", e => {
  const fx = e.target.closest("[data-cdfix]");
  if (fx) {
    const F = CD.faltas[+fx.dataset.cdfix];
    if (F && F.fix[0] === "nocontar") apNoContar(F.ids);
    return edVivo();
  }
  const el = e.target.closest("[data-cdel]");
  if (el) {
    const F = CD.faltas[+el.dataset.cdel];
    return F && dsElegir(F.ids, "Elegidos");
  }
  const a = e.target.closest("[data-cda]");
  if (a) return cdAccion(a.dataset.cda);
  const c = e.target.closest("[data-cdk]");
  if (!c) return;
  // Un clic en el paso abierto lo cierra; en otro, lo abre
  const k = c.dataset.cdk,
    ab = c.getAttribute("aria-expanded") === "true";
  CD.abierto = ab ? "" : k;
  if (CD.E) cdPintar(CD.E);
});
// «Diseño 5/8» en la barra de estado: muestra el panel con los pasos
function cdMostrar() {
  if (plPanel.oculto) {
    plPanel.oculto = false;
    edPanGuardar();
    plPanel();
    plTam();
    plDibujar();
  }
  const s = document.querySelector('#plLado [data-sec="pasos"]');
  if (s && s.classList.contains("cerrada")) s.querySelector("[data-sectg]").click();
  CD.abierto = null;
  edVivo();
  s && s.scrollIntoView({ block: "start" });
}
