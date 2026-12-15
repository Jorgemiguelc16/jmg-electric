/* VENTANA PUESTA A TIERRA
   Diseño del sistema de puesta a tierra (cinta: Parámetros › Puesta a tierra): se elige el tipo de electrodo (vertical:
   varilla o placa; horizontal: varilla echada, conductor en zanja, conductor en la zapata o malla), sus medidas y el
   suelo (con la Tabla A2-06 del CNE), y se ve al lado el corte con sus cotas, la resistencia y la revisión de cada
   regla. Al pie, los seis tipos comparados en el mismo suelo.
   El cálculo está en js/calculo/puesta-tierra.js y el dibujo en js/planos/detalle-tierra.js. Los datos son los campos
   fs-p-pat y fs-p-elec de Parámetros: los cambios quedan pendientes (PT_PEND) hasta «Aplicar» o «Aceptar». */
let PT_PEND = null;
const PT_VW = ventanaMovil(document.querySelector("#ptDlg .vw"), "jmg-electric-puesta-tierra", {
  w: 1180,
  h: 720,
  minW: 900,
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
  return `<label class="pt-c${id in PT_PEND ? " mod" : ""}" title="${esc(lb.dataset.ayuda || c.dataset.ayuda || "")}"><span>${esc(id === "ptH" ? "Profundidad" : n)}${uni ? ` <i>(${esc(uni)})</i>` : ""}</span>${
    c.tagName === "SELECT"
      ? `<select ${a}>${[...c.options].map(o => `<option value="${esc(o.value)}"${o.value === v ? " selected" : ""}>${esc(o.textContent)}</option>`).join("")}</select>`
      : `<input ${a} type="number"${["step", "min", "max"].map(k => (c.getAttribute(k) ? ` ${k}="${esc(c.getAttribute(k))}"` : "")).join("")} value="${esc(v)}">`
  }</label>`;
}
// Los seis tipos con los datos de la ventana, en el mismo suelo
function ptComparar(r) {
  const base = { ...r.c.pat };
  delete base.tipo;
  return Object.keys(PT_TIPOS).map(t => {
    const g = id => (id === "patTipo" ? t : ptValor(id)),
      p = pozo({ ...base, ...ptDatos(g, id => parseFloat(g(id)) || 0) }),
      R = ptRevisar(p, r.alims[0].Izc, r.Selec);
    return { t, p, est: R.some(x => x[0] === false) ? false : R.some(x => x[0] === "warn") ? "warn" : true };
  });
}
const PT_EST = { true: ["ok", "Cumple"], warn: ["av", "Por confirmar"], false: ["no", "No cumple"] };
const ptPill = e => `<span class="pt-e ${PT_EST[e][0]}">${PT_EST[e][1]}</span>`;
function ptRender() {
  if (!PT_PEND) return;
  const t = ptValor("patTipo"),
    T = PT_TIPOS[t];
  $("ptTipos").innerHTML = PT_GRUPOS.map(
    ([g, ts]) =>
      `<div class="pt-gt"><h4>${g}</h4><div class="pt-ts">${ts
        .map(
          k =>
            `<button type="button" role="radio" aria-checked="${k === t}" class="pt-t${k === t ? " on" : ""}" data-ptt="${k}"><svg viewBox="0 0 28 22" aria-hidden="true"><path class="su" d="M1 5h26"/>${PT_ICO[k]}</svg><span><b>${esc(PT_TIPOS[k].n)}</b><small>${esc(PT_TIPOS[k].regla)}</small></span></button>`
        )
        .join("")}</div></div>`
  ).join("");
  $("ptDat").innerHTML =
    `<h3>${esc(T.n)}</h3><p class="pt-d">${esc(T.d)}</p><div class="pt-cs">${T.campos.map(ptCampo).join("")}</div>`;
  $("ptSue").innerHTML = `<h3>Suelo</h3><div class="pt-cs">${PT_SUELO.map(ptCampo).join("")}</div>
    <p class="pt-d" id="ptFr"></p>
    <details${PT_TAB ? " open" : ""}><summary>Tabla A2-06 del CNE: resistividad de terrenos típicos</summary>
    <table class="pt-tb"><thead><tr><th></th><th>Terreno</th><th>Ω·m</th><th>Usar</th></tr></thead><tbody id="ptA2"></tbody></table>
    <p class="pt-d">Valores referenciales: dependen de la humedad del terreno. Use el mayor si no tiene medición, y mida en campo (método de Wenner) antes de construir.</p></details>`;
  ptCalc();
}
let PT_TAB = false;
// Lo que depende del cálculo: el dibujo, los resultados, la revisión y la comparación (sin tocar los campos)
function ptCalc() {
  if (!PT_PEND) return;
  const hay = Object.keys(PT_PEND).length,
    r = (hay && previaCampos(PT_PEND)) || LAST,
    p = r.pat,
    t = p.tipo || "var",
    rho = parseFloat(ptValor("rho_s"));
  $("ptA2").innerHTML = TA2_06.map(
    ([s, n, a, b]) =>
      `<tr${rho >= a && rho <= b ? ' class="on"' : ""}><td>${s}</td><td>${esc(n)}</td><td>${a} – ${b}</td><td><button type="button" data-ptrho="${b}" title="Usar ${b} Ω·m, el mayor del terreno">${b}</button></td></tr>`
  ).join("");
  $("ptFr").textContent =
    t === "zap" || t === "mal"
      ? "En la zapata y en la malla no se aplica el factor de tratamiento: se calcula con el suelo natural."
      : "Factor 1 sin tratamiento; 0.3 a 0.6 con bentonita o gel (criterio).";
  $("ptDib").innerHTML = tierraSvg(p);
  const rev = ptRevisar(p, r.alims[0].Izc, r.Selec),
    ok = p.Rn <= PT_RMAX;
  $("ptRes").innerHTML =
    `<div class="pt-big ${ok ? "ok" : "no"}"><b>${fmt(p.Rn, 1)} Ω</b><span>${ok ? "≤ 25 Ω" : "> 25 Ω"}<small>Regla 060-712</small></span></div>
    <dl><dt>${p.nVar > 1 ? "Electrodos" : "Electrodo"}</dt><dd>${p.nVar > 1 ? `${p.nVar}, separados ${ptSepTxt(p)} m o más` : "1"}</dd>
    <dt>Un electrodo</dt><dd>${fmt(p.Rv, 1)} Ω${p.fr < 1 ? ` · con tratamiento ${fmt(p.Rt, 1)} Ω` : ""}</dd>
    <dt>Conductor al tablero</dt><dd>${r.Selec} mm² Cu · Tabla 17</dd></dl>`;
  $("ptRev").innerHTML =
    `<h3>Revisión con el CNE</h3><ul>${rev.map(([e, g, x]) => `<li class="${PT_EST[e][0]}"><b>${esc(g)}</b> ${esc(x)}</li>`).join("")}${
      // 060-806(3): el conductor de puesta a tierra de 10 mm² o menos, con protección metálica
      r.Selec <= 10
        ? `<li class="ok"><b>060-806(3)</b> El conductor de puesta a tierra de ${r.Selec} mm² (10 mm² o menos) va en tubería metálica: así sale en el metrado y en la IE-03.</li>`
        : ""
    }</ul><p class="pt-d">La resistencia sale de ${t === "mal" ? "la fórmula de Sverak (IEEE Std 80)" : "las fórmulas de Dwight (IEEE Std 142)"}: es criterio, el CNE no da fórmulas. Confírmela midiendo en obra.</p>`;
  const bien = v => `<td class="n">${v}</td>`;
  $("ptCmp").innerHTML =
    `<h3>Los seis tipos en este suelo</h3><table class="pt-tb"><thead><tr><th>Tipo</th><th class="n">Un electrodo</th><th class="n">Cantidad</th><th class="n">Conjunto</th><th>Revisión</th><th></th></tr></thead><tbody>${ptComparar(
      r
    )
      .map(
        x =>
          `<tr${x.t === t ? ' class="on"' : ""}><td title="${esc(ptDesc(x.p))}">${esc(PT_TIPOS[x.t].n)}</td>${bien(`${fmt(x.p.Rt, 1)} Ω`)}${bien(x.p.nVar)}${bien(`${fmt(x.p.Rn, 1)} Ω`)}<td>${ptPill(x.est)}</td><td>${x.t === t ? "Elegido" : `<button type="button" data-ptt="${x.t}">Elegir</button>`}</td></tr>`
      )
      .join("")}</tbody></table>`;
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
    PT_TAB = !!$("ptSue").querySelector("details")?.open;
    return ptRender();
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
addEventListener("keydown", e => {
  if (e.key === "Escape" && !$("ptDlg").hidden) puestaTierra(false);
});
