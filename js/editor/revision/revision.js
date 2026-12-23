/* DISEÑO ELÉCTRICO · REVISIÓN DEL DISEÑO
   Lo que revisa (dsVerificar) y su ventana (filtros por gravedad, recuadros y criterios). La biblioteca de símbolos y la
   ventana Tablero están en js/editor/dibujo/biblioteca.js y tablero.js.
   Antes era parte de js/diseno.js (hasta la v3.2); se dividió por tema sin cambiar el código. Los archivos del editor comparten variables y se
   cargan en orden desde index.html (ver GUIA-DEL-CODIGO.md). */
/* ---------- Revisión del diseño ----------
   Avisos para un diseño profesional: lo que no está conectado, artefactos y tuberías sin circuito, circuitos con
   más salidas que el criterio, tuberías con más curvas que el criterio entre dos cajas o artefactos, tomacorrientes
   sin conductor de protección marcado, letras de encendido sin interruptor (o sin luminarias) y tableros sin
   circuitos. Los límites son criterios de la plataforma, editables en la ventana; verifíquelos con el CNE. */
// duc: alcance desde la ducha o tina para los interruptores (CNE-U 170-326(3) no da la distancia; criterio: 0.6 m,
// la zona 2 de los baños de la IEC 60364-7-701)
const dsCrit = () => ({ sal: 12, cur: 360, duc: 0.6, ...((dsD() && dsD().crit) || {}) });
// Curvas de una tubería: suma de los cambios de dirección (en los vértices y en los arcos), en grados
function dsGiroTotal(el) {
  const P = dsCurva(el);
  let tot = 0,
    a0 = null;
  for (let i = 2; i < P.length; i += 2) {
    const dx = P[i] - P[i - 2],
      dy = P[i + 1] - P[i - 1];
    if (Math.hypot(dx, dy) < 1e-9) continue;
    const a = Math.atan2(dy, dx);
    if (a0 !== null) {
      let d = Math.abs(a - a0);
      if (d > Math.PI) d = 2 * Math.PI - d;
      tot += d;
    }
    a0 = a;
  }
  return (tot * 180) / Math.PI;
}
/* Revisión del diseño. Tras cada cambio la piden el panel de pasos, el resumen y el guardado (tres o más veces con el
   mismo diseño): se recuerda la última y se devuelve mientras no cambie nada de lo que lee (el diseño y el plano del
   editor, los datos del proyecto, el último cálculo y el plano DXF); si algo cambia, se rehace. Mismo resultado */
let DS_VERIF = null;
// Datos del cálculo desde el plano para la revisión (con lo que hay en el editor); sin plano o con un error, null
function dcDatosSeguro() {
  try {
    return EPL && dsD() ? dcDatos() : null;
  } catch (e) {
    return null;
  }
}
function dsVerificar() {
  const k = [edSnapTurno(), JSON.stringify(PROY), MODE],
    o = DS_VERIF;
  if (o && o.last === LAST && o.mod === PL_MOD && o.k.every((v, i) => v === k[i])) return o.out.slice();
  const out = dsVerificar0();
  DS_VERIF = { k, last: LAST, mod: PL_MOD, out };
  return out.slice();
}
function dsVerificar0() {
  const D = dsD(),
    out = [];
  if (!D) return out;
  const C = dsCrit(),
    por = new Map(D.els.map(e => [e.id, e])),
    sims = D.els.filter(dsConecta),
    tubs = D.els.filter(e => e.t === "tub" && dsVis(e)),
    s = (n, a, b) => `${n} ${n === 1 ? a : b}`,
    add = (nivel, t, ids, d) => ids.length && out.push({ nivel, t, ids, d });
  const sl = dsSueltos();
  add(
    "aviso",
    s(sl.sims.length, "artefacto sin tubería", "artefactos sin tubería"),
    sl.sims.map(e => e.id),
    "Conéctelos con una tubería a su circuito."
  );
  add(
    "aviso",
    s(sl.puntas.length, "punta de tubería suelta", "puntas de tubería sueltas"),
    [...new Set(sl.puntas.map(o => o.el.id))],
    "Llévelas a un artefacto, a una caja o a la salida del tablero."
  );
  const sinCir = [
    ...sims.filter(e => !e.cir && !["can", "tie"].includes(DS_CAT[e.k].s) && !PL_MED.has(e.k) && !plSen(e)),
    ...tubs.filter(
      e =>
        !e.cir &&
        !e.ali &&
        !eqTubsCom().has(e) &&
        ![e.c0, e.c1].some(id => por.get(id) && (PL_MED.has(por.get(id).k) || por.get(id).k === "pat"))
    )
  ];
  add(
    "aviso",
    s(sinCir.length, "elemento sin circuito", "elementos sin circuito"),
    sinCir.map(e => e.id),
    "Empiece las tuberías en una salida del tablero: el circuito pasa solo a lo conectado."
  );
  /* Salidas por circuito: solo las que alimentan una carga (luminarias, tomacorrientes y cargas especiales), como en
     el cálculo (clase del artefacto en PL_ART); los interruptores, cajas y comunicaciones no son salidas.
     - Luminarias y tomacorrientes no se mezclan: cada uno en su circuito.
     - Alumbrado: como el cálculo, por la Regla 070-3000 según Parámetros: «según la carga» (hasta el 80 % del ITM de
       referencia, con la potencia del cálculo desde el plano) o con el máximo de salidas.
     - Tomacorrientes y lo demás: el máximo de salidas de esta ventana (criterio). */
  const DC = dsD().els.some(e => (e.k === "tab" && e.nc) || e.ar) ? dcDatosSeguro() : null,
    cP = DC ? DC.c : null,
    potCir = (tab, cir) => DC?.R?.tabs.find(t => t.id === tab)?.circs.find(q => q.cir === cir)?.P,
    grupos = new Map();
  sims.forEach(e => {
    if (!e.cir || !plArt(e.k)[0]) return;
    const k = (e.tab || "") + "|" + e.cir;
    (grupos.get(k) || grupos.set(k, []).get(k)).push(e);
  });
  grupos.forEach((l, k) => {
    const tab = k.split("|")[0],
      tb = por.get(tab),
      nom = `${l[0].cir}${tb && tb.nom ? " de " + tb.nom : ""}`,
      nAl = l.filter(e => plArt(e.k)[0] === "al").length,
      nTo = l.filter(e => plArt(e.k)[0] === "to").length;
    if (nAl && nTo)
      return add(
        "aviso",
        `${nom}: mezcla ${nAl} luminaria${nAl > 1 ? "s" : ""} y ${nTo} tomacorriente${nTo > 1 ? "s" : ""}`,
        l.map(e => e.id),
        "El alumbrado y los tomacorrientes van en circuitos separados: pase unos a otro circuito."
      );
    // Alumbrado según la carga: la corriente del circuito, con la potencia y el factor de potencia del cálculo
    if (nAl === l.length && cP && cP.alSal === "carga") {
      const P = potCir(tab, l[0].cir);
      if (!(P > 0)) return;
      const I = P / (SIST.mono220.V * cP.fp),
        lim = 0.8 * cP.alItm;
      if (I > lim + 1e-9)
        add(
          "aviso",
          `${nom}: ${fmt(I, 1)} A de alumbrado (${l.length} luminarias, ${fmt(P, 0)} W)`,
          l.map(e => e.id),
          `Más del 80 % del ITM de referencia de ${cP.alItm} A (${fmt(lim, 1)} A; Regla 070-3000(3), Parámetros): divídalo.`
        );
      return;
    }
    if (l.length <= C.sal) return;
    add(
      "aviso",
      `${nom}: ${l.length} salidas`,
      l.map(e => e.id),
      `Más de ${C.sal} salidas en un circuito (criterio): considere dividirlo.`
    );
  });
  // Curvas entre cajas
  tubs.forEach(t => {
    const g = dsGiroTotal(t);
    if (g > C.cur + 0.5)
      add(
        "aviso",
        `Tubería${t.cir ? " de " + t.cir : ""} con ${Math.round(g)}° de curvas`,
        [t.id],
        `Más de ${C.cur}° entre dos cajas o artefactos (criterio; verifique la regla del CNE): ponga una caja de paso.`
      ) && (out[out.length - 1].caja = t.id);
  });
  // Cajas de paso por las que pasa una tubería sin unirse, y derivaciones sin caja (js/editor/dibujo/cajas-paso.js)
  const CP = dsCajasPaso();
  add(
    "aviso",
    s(CP.pasan.length, "tubería pasa por una caja sin unirse a ella", "tuberías pasan por una caja sin unirse a ella"),
    [...new Set(CP.pasan.flatMap(q => [q.caja, q.tub]))],
    "La caja quedó encima de la tubería: únala, para que la tubería llegue a la caja y salga de ella."
  ) && (out[out.length - 1].unir = CP.pasan.map(q => q.caja + "|" + q.tub).join(","));
  add(
    "aviso",
    s(CP.deriv.length, "derivación sin caja", "derivaciones sin caja"),
    [...new Set(CP.deriv.flatMap(q => [q.tub, q.otra]))],
    "Una tubería sale de otra sin caja: en la obra la derivación va en una caja de paso (criterio; verifique la regla del CNE)."
  ) && (out[out.length - 1].deriv = CP.deriv.map(q => q.tub + "|" + q.fin).join(","));
  // Tuberías repetidas entre los mismos dos puntos: se juntan en una que lleva todos los circuitos
  dsTubRepetidas().forEach(g => {
    const tb = por.get(g[0].tab);
    add(
      "aviso",
      `${[...new Set(g.flatMap(t => [t.cir, ...(t.cx || [])]))].join(" y ")}${tb && tb.nom ? " de " + tb.nom : ""}: ${g.length} tuberías entre los mismos puntos`,
      g.map(t => t.id),
      "Júntelas en una sola tubería que lleve todos los circuitos (Lleva también): el cálculo aplica la Tabla 5C."
    ) && (out[out.length - 1].juntar = g.map(t => t.id).join(","));
  });
  // Tomacorrientes sin conductor de protección marcado
  const sinT = tubs.filter(
    t =>
      t.cond &&
      !t.cond.t &&
      [t.c0, t.c1].some(id => por.get(id) && DS_CAT[por.get(id).k] && DS_CAT[por.get(id).k].g === "Tomacorrientes")
  );
  add(
    "aviso",
    s(
      sinT.length,
      "tubería de tomacorrientes sin conductor de protección",
      "tuberías de tomacorrientes sin conductor de protección"
    ),
    sinT.map(e => e.id),
    "Marque la tierra (T) en sus conductores."
  );
  // Encendidos
  const luz = new Map(),
    intr = new Map();
  D.els.forEach(e => {
    if (!e.enc || !dsConEnc(e)) return;
    const m = dsEsInt(e) ? intr : luz;
    // Un interruptor doble o triple enciende cada letra de sus teclas
    dsLetras(e).forEach(l => (m.get(l) || m.set(l, []).get(l)).push(e));
  });
  luz.forEach((l, k) => {
    if (!intr.has(k))
      add(
        "aviso",
        `Encendido «${k}» sin interruptor`,
        l.map(e => e.id),
        `Ponga la letra «${k}» al interruptor que enciende estas luminarias.`
      );
  });
  intr.forEach((l, k) => {
    if (!luz.has(k))
      add(
        "info",
        `Interruptor «${k}» sin luminarias`,
        l.map(e => e.id),
        `Ninguna luminaria tiene la letra «${k}».`
      );
  });
  // Tableros
  D.els.forEach(tb => {
    if (tb.k !== "tab" || !dsVis(tb) || tb.gen) return;
    if (!tb.nc)
      return add(
        "aviso",
        `${tb.nom || "Tablero"} sin circuitos`,
        [tb.id],
        "Doble clic en el tablero para definir sus circuitos."
      );
    // Salidas con tubería (por cualquiera de sus puntas); una juntada lleva el suyo y los de «Lleva también»
    const usados = new Set(tubs.filter(t => t.c0 === tb.id || t.c1 === tb.id).flatMap(t => [t.cir, ...(t.cx || [])])),
      libres = dsSalidasTab(tb)
        .filter(o => !usados.has(o.n))
        .map(o => o.n);
    if (libres.length)
      add(
        "info",
        `${tb.nom || "Tablero"}: ${libres.join(", ")} sin tubería`,
        [tb.id],
        "Salidas del tablero que aún no tienen tubería (o reservas)."
      );
  });
  // Tuberías sin conductores indicados
  const sinCond = tubs.filter(t => !t.cond);
  add(
    "info",
    s(sinCond.length, "tubería sin conductores indicados", "tuberías sin conductores indicados"),
    sinCond.map(e => e.id),
    "Clic en el medio de la tubería para elegir sus conductores."
  );
  dpVerificar(add);
  // Tomacorrientes con las líneas de llegada contra el muro (colocados antes de que el círculo pasara al muro)
  const rev = dsTomasAlReves();
  if (
    add(
      "info",
      s(rev.length, "tomacorriente con las líneas contra el muro", "tomacorrientes con las líneas contra el muro"),
      rev.map(e => e.id),
      "Se colocaron con la forma anterior. «Voltear» los deja con el círculo en el muro y las líneas hacia el ambiente, en el mismo punto; las tuberías los siguen."
    )
  )
    out[out.length - 1].voltear = rev.map(e => e.id).join(",");
  // Áreas que se suman dos veces: dentro del área del piso (u otra que se cuenta) y contadas también
  const dob = apDobles();
  if (
    add(
      "aviso",
      s(dob.length, "área se suma dos veces", "áreas se suman dos veces"),
      dob.map(e => e.id),
      "Están dentro de otra área que también se cuenta (por ejemplo, el área del piso). Póngalas en «No se cuenta»: siguen sirviendo para la iluminación y las salidas."
    )
  )
    out[out.length - 1].nocontar = dob.map(e => e.id).join(",");
  // Reglas de seguridad del CNE-Utilización por ambiente (baños, lavandería, escaleras, circuitos independientes)
  dpVerifNorma(add);
  dpVerifEquipos(add);
  // Datos para el cálculo: salidas sin potencia o sin recorrido, circuitos mezclados, tableros que no coinciden
  (DC?.R?.avisos || []).forEach(a => {
    // La mezcla de alumbrado y tomacorrientes ya se avisa arriba, aunque el circuito tenga su tipo elegido
    if (a.t === "info" || a.k === "tipo") return;
    // Un tablero que no está en el cálculo deja sus salidas sin calcular: es un aviso, con su botón «Renombrar»
    add(a.t === "error" || a.k === "nom" ? "aviso" : "info", a.m, a.ids.length ? a.ids : ["-"], DC_AYUDA[a.k] || "") &&
      a.ren &&
      (out[out.length - 1].ren = { id: a.ids[0], nom: a.ren });
  });
  // Primero lo de seguridad, luego los avisos y al final las notas
  const ord = { seg: 0, aviso: 1, info: 2 };
  return out.sort((a, b) => ord[a.nivel] - ord[b.nivel]);
}
const REV_VW = ventanaMovil(document.querySelector("#revDlg .vw"), "jmg-electric-revision-grupos", {
  w: 900,
  h: 600,
  minW: 600,
  minH: 280
});
let REV_L = [],
  // Filtro de la lista: todo, seguridad, avisos, notas o las duchas y tinas del plano (al abrir, todo)
  REV_F = "todo";
// Grupos de la revisión por gravedad: su ícono (20 × 20), su nombre y su título en la lista
const REV_NIV = {
  seg: [
    '<path d="M10 2 3.5 4.5v5c0 4 2.8 7 6.5 8.5 3.7-1.5 6.5-4.5 6.5-8.5v-5z"/><path d="M10 6.5v4.5M10 13.4v.1"/>',
    "Seguridad",
    "Seguridad · reglas del CNE"
  ],
  aviso: ['<path d="M10 2.8 18 17H2z"/><path d="M10 8v4.5M10 14.6v.1"/>', "Avisos", "Avisos del diseño"],
  info: ['<circle cx="10" cy="10" r="7.5"/><path d="M10 9v5M10 6.2v.1"/>', "Notas", "Notas"]
};
const revIco = d =>
  `<svg class="abw-ico" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" aria-hidden="true">${d}</svg>`;
function revAbrir() {
  if (!dsD()) return;
  REV_F = "todo";
  $("revDlg").hidden = false;
  vwFondo();
  REV_VW.abrir();
  revRender();
  plSobreDibujar();
}
function revCerrar() {
  $("revDlg").hidden = true;
  vwFondo();
  plSobreDibujar();
}
/* Duchas y tinas del plano, al final de la revisión: de dónde salen (marcadas a mano o reconocidas por su bloque o su
   capa), con «Ver» y «Quitar». Desde ellas se miden las distancias del baño (CNE-U 150-702(14), 150-700(13), 170-326) */
function revDuchas() {
  const du = dpDuchas();
  if (!du.length) return "";
  return (
    `<section class="abw-g rev-g du"><h4>Duchas y tinas del plano <small>${du.length} · desde ellas se miden las distancias del baño</small></h4>` +
    du
      .map((u, i) => {
        const amb = dpAmbienteDe((u.caja[0] + u.caja[2]) / 2, (u.caja[1] + u.caja[3]) / 2);
        return `<div class="rev-it info"><i>▭</i><span>Ducha o tina ${i + 1}${amb ? " · " + esc(amb) : ""}<small>${u.m ? "Marcada a mano" : "Reconocida por " + esc(u.por)}</small></span><span class="pla-b"><button type="button" class="vw-btn" data-revdq="${u.e}" title="Ya no se toma como ducha o tina">Quitar</button><button type="button" class="vw-btn" data-revdv="${u.e}" title="Muestra la ducha o tina en el plano">Ver</button></span></div>`;
      })
      .join("") +
    "</section>"
  );
}
function revRender() {
  if ($("revDlg").hidden) return;
  const C = dsCrit();
  $("revSal").value = C.sal;
  $("revCur").value = C.cur;
  $("revDuc").value = C.duc;
  REV_L = dsVerificar();
  const av = REV_L.filter(o => o.nivel === "aviso").length,
    sg = REV_L.filter(o => o.nivel === "seg").length;
  const nDu = dpDuchas().length,
    cuenta = n => REV_L.filter(o => o.nivel === n).length;
  if (REV_F === "duchas" && !nDu) REV_F = "todo";
  $("revNav").innerHTML = abwNav(
    [
      [
        "Gravedad",
        [
          ["todo", "Todo", revIco('<path d="M4 5h12M4 10h12M4 15h12"/>'), REV_L.length],
          ...Object.entries(REV_NIV).map(([k, [ico, n]]) => [k, n, revIco(ico), cuenta(k)])
        ]
      ],
      ...(nDu
        ? [
            [
              "Del plano",
              [
                [
                  "duchas",
                  "Duchas y tinas",
                  revIco('<rect x="3" y="3" width="14" height="14" rx="1.5"/><circle cx="10" cy="10" r="3"/>'),
                  nDu
                ]
              ]
            ]
          ]
        : [])
    ],
    REV_F,
    "data-revf"
  );
  // Cada observación con su ícono, su texto y sus botones (el índice i es el de REV_L)
  const fila = (o, i) =>
    `<div class="rev-it ${o.nivel}"><i>${o.nivel === "seg" ? "⛔" : o.nivel === "aviso" ? "⚠" : "ℹ"}</i><span>${o.nivel === "seg" ? '<em class="rev-seg">Seguridad</em>' : ""}${esc(o.t)}<small>${esc(o.d)}</small></span><span class="pla-b">${o.ren ? `<button type="button" class="vw-btn" data-revr="${i}" title="Le pone al tablero el nombre que tiene en el cálculo">Renombrar a ${esc(o.ren.nom)}</button>` : ""}${o.caja ? `<button type="button" class="vw-btn" data-revc="${o.caja}" title="Parte la tubería en el medio de su recorrido con una caja de paso">Poner caja</button>` : ""}${o.unir ? `<button type="button" class="vw-btn" data-revu="${o.unir}" title="Parte cada tubería en su caja: dos tuberías que llegan a la caja">Unir a la caja</button>` : ""}${o.deriv ? `<button type="button" class="vw-btn" data-revd="${o.deriv}" title="Una caja de paso en cada derivación, con las tuberías unidas a ella">Poner caja</button>` : ""}${o.juntar ? `<button type="button" class="vw-btn" data-revj="${o.juntar}" title="Deja una sola tubería con todos los circuitos y sus conductores">Juntar</button>` : ""}${o.voltear ? `<button type="button" class="vw-btn" data-revv="${o.voltear}" title="Círculo al muro y líneas de llegada hacia el ambiente">Voltear</button>` : ""}${o.nocontar ? `<button type="button" class="vw-btn" data-revn="${o.nocontar}" title="Las pone en «No se cuenta»: su superficie ya está en el área que las encierra">No contarlas</button>` : ""}<button type="button" class="vw-btn" data-revi="${i}" title="Elige y muestra estos elementos">Ver</button></span></div>`;
  // Un recuadro por gravedad (el de seguridad primero), solo los del filtro elegido
  const grupos = Object.keys(REV_NIV)
    .filter(k => REV_F === "todo" || REV_F === k)
    .map(k => {
      const fs = REV_L.map((o, i) => (o.nivel === k ? fila(o, i) : "")).join("");
      return fs
        ? `<section class="abw-g rev-g ${k}"><h4>${REV_NIV[k][2]} <small>${cuenta(k)}</small></h4>${fs}</section>`
        : "";
    })
    .join("");
  $("revLista").innerHTML =
    REV_F === "duchas"
      ? ""
      : grupos ||
        (REV_L.length
          ? `<p class="rev-ok">✓ Nada de «${esc(REV_NIV[REV_F]?.[1] || "")}»: elija «Todo» para ver las demás observaciones.</p>`
          : '<p class="rev-ok">✓ Sin observaciones: el diseño está conectado y completo.</p>');
  if (REV_F === "todo" || REV_F === "duchas") $("revLista").insertAdjacentHTML("beforeend", revDuchas());
  $("revNota").textContent = REV_L.length
    ? `${sg ? `${sg} de seguridad · ` : ""}${av} aviso${av === 1 ? "" : "s"} · ${REV_L.length - av - sg} nota${REV_L.length - av - sg === 1 ? "" : "s"}`
    : "";
}
$("revDlg").addEventListener("click", e => {
  if (e.target.id === "revDlg") return revCerrar();
  const b = e.target.closest("[data-rev]"),
    v = e.target.closest("[data-revi]");
  if (b && b.dataset.rev === "cerrar") return revCerrar();
  const fl = e.target.closest("[data-revf]");
  if (fl) {
    REV_F = fl.dataset.revf;
    return revRender();
  }
  const rn = e.target.closest("[data-revr]");
  if (rn) {
    const o = REV_L[+rn.dataset.revr],
      tb = dsD().els.find(x => x.id === o.ren.id);
    if (tb) {
      tb.nom = o.ren.nom;
      edCambio();
      toast(`Tablero renombrado a ${o.ren.nom}: sus circuitos entran al cálculo`);
    }
    return revRender();
  }
  const pv = e.target.closest("[data-revv]");
  if (pv) {
    const n = dsVoltearTomas(pv.dataset.revv.split(","));
    toast(`${n} ${n === 1 ? "tomacorriente volteado" : "tomacorrientes volteados"}: círculo en el muro`);
    revRender();
    return plDibujar();
  }
  const pn = e.target.closest("[data-revn]");
  if (pn) {
    apNoContar(pn.dataset.revn.split(","));
    return revRender();
  }
  const pu = e.target.closest("[data-revu]");
  if (pu) {
    dsUnirCajas(pu.dataset.revu.split(","));
    return revRender();
  }
  const pd = e.target.closest("[data-revd]");
  if (pd) {
    dsCajasDeriv(pd.dataset.revd.split(","));
    return revRender();
  }
  const pj = e.target.closest("[data-revj]");
  if (pj) {
    dsJuntarTubs(pj.dataset.revj.split(","));
    return revRender();
  }
  const dq = e.target.closest("[data-revdq]");
  if (dq) {
    dpMarcarDucha([+dq.dataset.revdq], false);
    edCambio();
    toast("Ya no se toma como ducha o tina");
    revRender();
    return plSobreDibujar();
  }
  const dv = e.target.closest("[data-revdv]"),
    du = dv && dpDuchas().find(u => u.e === +dv.dataset.revdv);
  if (du) {
    revCerrar();
    DP_VER_DUCHAS = true;
    DS_SEL.clear();
    PL_ASEL.clear();
    PL_ASEL.add(du.e);
    const [x0, y0, x1, y1] = du.caja,
      m = Math.max(x1 - x0, y1 - y0, 2 / EPL.f) * 0.8;
    plVer(x0 - m, y0 - m, x1 + m, y1 + m);
    edProps();
    return plSobreDibujar();
  }
  const pc = e.target.closest("[data-revc]");
  if (pc) {
    dpPonerCaja(pc.dataset.revc);
    return revRender();
  }
  if (b && b.dataset.rev === "max") return REV_VW.maximizar();
  if (v) {
    const o = REV_L[+v.dataset.revi];
    revCerrar();
    DS_SEL.clear();
    PL_ASEL.clear();
    o.ids.forEach(id => DS_SEL.add(id));
    const bb = dsSel().map(dsBBox);
    if (bb.length) {
      const x0 = Math.min(...bb.map(q => q[0])),
        y0 = Math.min(...bb.map(q => q[1])),
        x1 = Math.max(...bb.map(q => q[2])),
        y1 = Math.max(...bb.map(q => q[3])),
        m = Math.max(x1 - x0, y1 - y0, 2 / EPL.f) * 0.35;
      plVer(x0 - m, y0 - m, x1 + m, y1 + m);
    }
    edProps();
    plSobreDibujar();
  }
});
$("revDlg").addEventListener("change", e => {
  if (!["revSal", "revCur", "revDuc"].includes(e.target.id)) return;
  const D = dsD(),
    C = dsCrit();
  D.crit = {
    sal: Math.max(1, Math.min(100, Math.round(+$("revSal").value) || C.sal)),
    cur: Math.max(90, Math.min(720, +$("revCur").value || C.cur)),
    duc: Math.max(0, Math.min(3, parseFloat(String($("revDuc").value).replace(",", ".")) || C.duc))
  };
  edCambio();
  revRender();
});
$("revDlg").addEventListener("keydown", e => {
  if (e.key === "Escape") {
    e.preventDefault();
    revCerrar();
  }
  e.stopPropagation();
});
