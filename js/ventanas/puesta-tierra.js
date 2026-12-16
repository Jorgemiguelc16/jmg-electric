/* VENTANA PUESTA A TIERRA
   Diseño del sistema de puesta a tierra (cinta: Parámetros › Puesta a tierra). A la izquierda, el tipo de electrodo con
   su resistencia en este suelo (vertical: varilla o placa; horizontal: varilla echada, conductor en zanja, conductor en
   la zapata o malla) y sus datos; al centro, las pestañas (js/ventanas/puesta-tierra-paneles.js); a la derecha, el
   resultado y la revisión de cada regla.
   El cálculo está en js/calculo/puesta-tierra.js y el dibujo en js/planos/detalle-tierra.js. Los datos son los campos
   fs-p-pat y fs-p-elec de Parámetros: los cambios quedan pendientes (PT_PEND) hasta «Aplicar» o «Aceptar». */
let PT_PEND = null,
  PT_PAN = "det";
const PT_VW = ventanaMovil(document.querySelector("#ptDlg .vw"), "jmg-electric-puesta-tierra-2", {
  w: 1340,
  h: 780,
  minW: 980,
  minH: 480
});
// Los tipos por su posición en el terreno, y el dibujo de su tarjeta (28 × 22, el piso a los 5)
const PT_GRUPOS = [
  ["Verticales", ["var", "pla"]],
  ["Horizontales", ["hor", "con", "zap", "mal"]]
];
const PT_ICO = {
  var: '<path class="cu" d="M14 5v15"/>',
  pla: '<path class="cu" d="M14 5v5"/><rect class="cu ll" x="8" y="10" width="12" height="9"/>',
  hor: '<path class="cu" d="M21 5v10M7 15h14" /><path class="cu g" d="M7 15h11"/>',
  con: '<path class="cu" d="M24 5v10H3"/>',
  zap: '<path class="co" d="M11 2h6v9h6v7H5v-7h6z"/><path class="cu" d="M7 16h14"/>',
  mal: '<path class="cu" d="M3 9h22M3 14h22M3 19h22M3 9v10M10 9v10M18 9v10M25 9v10"/>'
};
// Campos comunes a todos los tipos, y los del tipo elegido (PT_TIPOS[t].campos)
const PT_SUELO = ["rho_s", "fr"];
const ptValor = id => (id in (PT_PEND || {}) ? PT_PEND[id] : $(id).value);
function puestaTierra(abrir) {
  if (!abrir) {
    PT_PEND = null;
    $("ptDlg").hidden = true;
    vwFondo();
    return;
  }
  if (DESACT) calcularAhora();
  if (!LAST) return abrirParametros("pat");
  PT_PEND = {};
  $("ptDlg").hidden = false;
  vwFondo();
  PT_VW.abrir();
  ptRender();
}
// Un campo con su nombre, su unidad y la explicación de Parámetros
function ptCampo(id) {
  const c = $(id),
    lb = c.closest("label"),
    [nom, uni] = ppNombre(lb),
    v = ptValor(id),
    a = `data-ptc="${id}" id="pt-${id}"`,
    n = nom.replace(/^(Placa|Malla): /, "").replace(/^./, x => x.toUpperCase());
  return `<label class="pt-c${id in PT_PEND ? " mod" : ""}" title="${esc(lb.dataset.ayuda || c.dataset.ayuda || "")}"><span>${esc(id === "ptH" ? "Profundidad" : n)}</span><span class="u">${
    c.tagName === "SELECT"
      ? `<select ${a}>${[...c.options].map(o => `<option value="${esc(o.value)}"${o.value === v ? " selected" : ""}>${esc(o.textContent)}</option>`).join("")}</select>`
      : `<input ${a} type="number"${["step", "min", "max"].map(k => (c.getAttribute(k) ? ` ${k}="${esc(c.getAttribute(k))}"` : "")).join("")} value="${esc(v)}">`
  }<i>${esc(uni || "")}</i></span></label>`;
}
// Los seis tipos con los datos de la ventana, en el mismo suelo
function ptComparar(r) {
  const base = { ...r.c.pat };
  delete base.tipo;
  return Object.keys(PT_TIPOS).map(t => {
    const g = id => (id === "patTipo" ? t : ptValor(id)),
      p = pozo({ ...base, ...ptDatos(g, id => parseFloat(g(id)) || 0) }),
      R = ptRevisar(p, r.alims[0].Izc, r.Selec);
    return { t, p, R, est: R.some(x => x[0] === false) ? false : R.some(x => x[0] === "warn") ? "warn" : true };
  });
}
const PT_EST = { true: ["ok", "Cumple"], warn: ["av", "Por confirmar"], false: ["no", "No cumple"] };
const ptPill = e => `<span class="pt-e ${PT_EST[e][0]}">${PT_EST[e][1]}</span>`;
function ptRender() {
  if (!PT_PEND) return;
  const T = PT_TIPOS[ptValor("patTipo")];
  $("ptDat").innerHTML =
    `<h3>Datos: ${esc(T.n.toLowerCase())}</h3><p class="pt-d">${esc(T.d)}</p><div class="pt-cs">${T.campos.map(ptCampo).join("")}</div>`;
  $("ptSue").innerHTML =
    `<h3>Suelo</h3><div class="pt-cs">${PT_SUELO.map(ptCampo).join("")}</div><p class="pt-d" id="ptFr"></p>`;
  ptCalc();
}
// Lo que depende del cálculo: los tipos, la pestaña abierta, los resultados y la revisión (sin tocar los campos)
function ptCalc() {
  if (!PT_PEND) return;
  const hay = Object.keys(PT_PEND).length,
    r = (hay && previaCampos(PT_PEND)) || LAST,
    p = r.pat,
    t = p.tipo || "var",
    C = ptComparar(r);
  $("ptTipos").innerHTML = PT_GRUPOS.map(
    ([g, ts]) =>
      `<div class="pt-gr"><h4>${g}</h4>${ts
        .map(k => {
          const x = C.find(c => c.t === k),
            [c, n] = PT_EST[x.est];
          return `<button type="button" role="radio" aria-checked="${k === t}" class="pt-t${k === t ? " on" : ""}" data-ptt="${k}" title="${esc(PT_TIPOS[k].d)}"><svg viewBox="0 0 28 22" aria-hidden="true"><path class="su" d="M1 5h26"/>${PT_ICO[k]}</svg><span><b>${esc(PT_TIPOS[k].n)}</b><small>${PT_TIPOS[k].regla}</small></span><span class="v"><b>${fmt(x.p.Rn, 1)} Ω</b><small class="pt-e ${c}" title="${x.p.nVar > 1 ? `Con ${x.p.nVar} electrodos. ` : ""}${n}">${x.p.nVar > 1 ? `× ${x.p.nVar} · ` : ""}${n}</small></span></button>`;
        })
        .join("")}</div>`
  ).join("");
  $("ptFr").textContent =
    t === "zap" || t === "mal"
      ? "En la zapata y en la malla no se aplica el factor: se calcula con el suelo natural."
      : "1 sin tratamiento; 0.3 a 0.6 con bentonita o gel (criterio).";
  // Pestaña abierta
  $("ptTabs").innerHTML = PT_PANELES.map(
    ([k, n]) =>
      `<button type="button" role="tab" data-ptp="${k}" aria-selected="${k === PT_PAN}"${k === PT_PAN ? ' class="on"' : ""}>${n}</button>`
  ).join("");
  $("ptVista").innerHTML = {
    det: () => ptPanDet(r),
    mem: () => ptPanMem(r),
    cur: () => ptPanCur(r),
    cmp: () => ptPanCmp(r, C),
    mat: () => ptPanMat(r),
    sue: () => ptPanSue(p.rho)
  }[PT_PAN]();
  if (PT_PAN === "det" && PT_VDET === "3d") t3MontarTierra(r);
  // Resultado: la resistencia en una escala de 0 a 50 Ω con el límite al centro
  const ok = p.Rn <= PT_RMAX,
    rep = !p.tipo || p.tipo === "hor" || p.tipo === "pla";
  $("ptRes").innerHTML =
    `<h3>Resistencia de puesta a tierra</h3><div class="pt-big ${ok ? "ok" : "no"}"><b>${fmt(p.Rn, 1)} <i>Ω</i></b>${ptPill(ok)}</div>
    <div class="pt-esc ${ok ? "ok" : "no"}" aria-hidden="true"><i style="width:${Math.min(100, (p.Rn / 50) * 100).toFixed(1)}%"></i><u></u><span>0</span><span>25 Ω · 060-712</span><span>50</span></div>
    <dl>${[
      rep ? ["Electrodos", p.nVar > 1 ? `${p.nVar}, cada ${ptSepTxt(p)} m o más` : "1"] : "",
      ["Un electrodo", `${fmt(p.Rv, 1)} Ω`],
      p.fr < 1 ? ["Con el suelo tratado", `${fmt(p.Rt, 1)} Ω`] : "",
      ["Cumple hasta un suelo de", `${fmt(Math.floor(ptRhoMax(p)), 0)} Ω·m`],
      ["Conductor al tablero", `${r.Selec} mm² Cu`]
    ]
      .filter(Boolean)
      .map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`)
      .join("")}</dl>`;
  const rev = ptRevisar(p, r.alims[0].Izc, r.Selec);
  // 060-806(3): el conductor de puesta a tierra de 10 mm² o menos, con protección metálica
  if (r.Selec <= 10)
    rev.push([
      true,
      "060-806(3)",
      `El conductor de puesta a tierra de ${r.Selec} mm² (10 mm² o menos) va en tubería metálica: así sale en el metrado y en la IE-03.`
    ]);
  // Primero lo que falta
  const orden = [false, "warn", true],
    cuenta = orden.map(e => [e, rev.filter(x => x[0] === e).length]).filter(x => x[1]);
  $("ptRev").innerHTML =
    `<h3>Revisión con el CNE</h3><p class="pt-cu">${cuenta.map(([e, n]) => `<span class="pt-e ${PT_EST[e][0]}">${n} ${{ true: n > 1 ? "cumplen" : "cumple", warn: "por confirmar", false: n > 1 ? "no cumplen" : "no cumple" }[e]}</span>`).join("")}</p>
    <ul>${orden
      .flatMap(e => rev.filter(x => x[0] === e))
      .map(([e, g, x]) => `<li class="${PT_EST[e][0]}"><b>${esc(g)}</b><span>${esc(x)}</span></li>`)
      .join("")}</ul>
    <p class="pt-d">La resistencia es una estimación (criterio: ${t === "mal" ? "Sverak, IEEE Std 80" : "Dwight, IEEE Std 142"}). Confírmela midiendo en obra.</p>`;
  const n = Object.keys(PT_PEND).length;
  $("ptApply").disabled = !n;
  $("ptNota").textContent = n ? `${n} cambio${n > 1 ? "s" : ""} sin aplicar` : "";
}
function ptMarcar(id, v) {
  if (String(v) === String($(id).value)) delete PT_PEND[id];
  else PT_PEND[id] = String(v);
}
// Escribe lo elegido en los datos del proyecto (con su historial) y recalcula
function ptAplicar() {
  const ks = Object.keys(PT_PEND || {});
  if (!ks.length) return;
  ks.forEach(k => cambiarDato(k, PT_PEND[k]));
  PT_PEND = {};
  calcularAhora();
  histPush();
  toast("Puesta a tierra aplicada al cálculo, al metrado y a la lámina IE-03");
  ptRender();
}
$("ptDlg").addEventListener("input", e => {
  const id = e.target.dataset.ptc;
  if (!id || !PT_PEND) return;
  ptMarcar(id, e.target.value);
  e.target.closest(".pt-c").classList.toggle("mod", id in PT_PEND);
  ptCalc();
});
$("ptDlg").addEventListener("click", e => {
  const tp = e.target.closest("[data-ptt]"),
    rho = e.target.closest("[data-ptrho]");
  if (tp || rho) {
    ptMarcar(tp ? "patTipo" : "rho_s", tp ? tp.dataset.ptt : rho.dataset.ptrho);
    return ptRender();
  }
  const pan = e.target.closest("[data-ptp]");
  if (pan) {
    PT_PAN = pan.dataset.ptp;
    ptCalc();
    $("ptVista").scrollTop = 0;
    return $("ptTabs").querySelector(".on").focus();
  }
  const vd = e.target.closest("[data-ptd]");
  if (vd) {
    PT_VDET = vd.dataset.ptd;
    ptCalc();
    return $("ptVista").querySelector(`[data-ptd="${PT_VDET}"]`).focus();
  }
  const b = e.target.closest("[data-pta]");
  if (!b) return;
  const a = b.dataset.pta;
  if (a === "ok") {
    ptAplicar();
    puestaTierra(false);
  } else if (a === "apply") ptAplicar();
  else if (a === "cancel") puestaTierra(false);
  else if (a === "max") PT_VW.maximizar();
  else if (a === "help") {
    const p = $("ptAyuda");
    p.hidden = !p.hidden;
    b.setAttribute("aria-expanded", String(!p.hidden));
  } else if (a === "param") {
    // Los materiales del pozo (tapa, sal, carbón, longitud del conductor) siguen en Parámetros
    if (Object.keys(PT_PEND).length) ptAplicar();
    puestaTierra(false);
    abrirParametros("pat");
  }
});
["pointermove", "pointerleave"].forEach(x => $("ptVista").addEventListener(x, ptCurvaLeer));
// Flechas entre las pestañas
$("ptTabs").addEventListener("keydown", e => {
  const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (!d) return;
  const n = PT_PANELES.length;
  $("ptTabs").children[(PT_PANELES.findIndex(x => x[0] === PT_PAN) + d + n) % n].click();
});
addEventListener("keydown", e => {
  if (e.key === "Escape" && !$("ptDlg").hidden) puestaTierra(false);
});
