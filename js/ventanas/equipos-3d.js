/* VENTANA VISTA 3D DE TABLEROS Y MEDIDORES
   Los tableros del proyecto, el tablero general del edificio y el banco de medidores en tres dimensiones, con sus
   dispositivos y medidas (modelos de js/planos/modelo-tableros.js en el visor js/ventanas/visor-3d.js). Se abre desde la
   cinta Planos y con «Ver en 3D» en cada plano. Solo muestra: no cambia el proyecto. */
let E3_SEL = "",
  E3_PUERTA = "abierta";
const E3_VW = ventanaMovil(document.querySelector("#e3Dlg .vw"), "jmg-electric-vista-3d", {
  w: 1180,
  h: 740,
  minW: 820,
  minH: 460
});
const E3_PUERTAS = [
  ["abierta", "Puerta abierta"],
  ["cerrada", "Cerrada"],
  ["sin", "Sin puerta"]
];
// Escena de un modelo hecho de cajas, cables y textos
function t3EscenaPiezas(G) {
  const o = t3Obra(),
    diag = Math.hypot(G.lim.x1 - G.lim.x0, G.lim.y1 - G.lim.y0, G.lim.zt - G.lim.z);
  G.piezas.forEach(p => {
    const c = t3rgb(p.c);
    if (p.al) o.solido(p, p.z0, p.z1, c, 0, p.al);
    else o.op.caja(p, c, p.k || ([MD_COL.cobre, MD_COL.riel].includes(p.c) ? 1 : 0));
    o.marco(p);
  });
  G.cables.forEach(q => {
    const r = Math.max(q.r, diag * 0.0009);
    o.cable(q.p, r, t3rgb(q.f === "S" ? "#26292e" : q.c));
    // Codos redondeados
    q.p.slice(1, -1).forEach(([x, y, z]) => o.op.cil([x, y, z + r], [x, y, z - r], r, r, t3rgb(q.c), 1, 14));
  });
  return o.fin();
}
// Lo que se puede ver: los tableros, en el orden del proyecto, y en un edificio el TG y el banco de medidores
function e3Lista(r) {
  const multi = r.mode === "multi";
  return [
    ...(multi
      ? [
          ["tg", "Tablero general TG", "Interruptor general y barras", p => tgGeo(r, p), true],
          ["bm", "Banco de medidores", r.c.bm.conc, () => bancoGeo(r), false]
        ]
      : []),
    ...r.tabs.map(t => [
      `t-${t.tab}`,
      `Tablero ${t.tab}`,
      `${t.desc}`.replace(/ · .*/, ""),
      p => tableroGeo(r, t, p),
      true
    ])
  ];
}
// Abre la ventana en un tablero («t-TG»…), el tablero general («tg»), el banco («bm») o lo último que se vio
function vista3D(cual) {
  if (cual === false) {
    $("e3Dlg").hidden = true;
    return vwFondo();
  }
  if (DESACT) calcularAhora();
  if (!LAST) return toast("Complete los datos del proyecto para ver los tableros en 3D");
  const L = e3Lista(LAST);
  if (cual) E3_SEL = cual;
  if (!L.some(x => x[0] === E3_SEL)) E3_SEL = L[0][0];
  $("e3Dlg").hidden = false;
  vwFondo();
  E3_VW.abrir();
  T3.vista = "iso";
  e3Render();
}
function e3Render() {
  if ($("e3Dlg").hidden || !LAST) return;
  const L = e3Lista(LAST),
    [k, nom, , modelo, puerta] = L.find(x => x[0] === E3_SEL) || L[0],
    G = modelo(E3_PUERTA);
  $("e3Lista").innerHTML = L.map(
    ([c, n, d]) =>
      `<button type="button" role="option" data-e3="${esc(c)}" aria-selected="${c === k}"${c === k ? ' class="on"' : ""}><b>${esc(n)}</b><small>${esc(d)}</small></button>`
  ).join("");
  $("e3Vista").innerHTML =
    `<div class="e3-cab"><h3>${esc(nom)}</h3>${puerta ? `<div class="pt-vs" role="group" aria-label="Puerta">${E3_PUERTAS.map(([c, n]) => `<button type="button" data-e3p="${c}" aria-pressed="${c === E3_PUERTA}">${n}</button>`).join("")}</div>` : ""}</div>${t3Html()}<p class="pt-d">Arrastre para girar, rueda para acercar, botón derecho para desplazar y doble clic para volver. ${esc(G.notas)}</p>`;
  t3Montar(document.querySelector("#e3Vista .pt-3l"), G, t3EscenaPiezas, nom, e3Render);
}
$("e3Dlg").addEventListener("click", e => {
  const s = e.target.closest("[data-e3]"),
    p = e.target.closest("[data-e3p]"),
    a = e.target.closest("[data-e3a]");
  if (s) {
    E3_SEL = s.dataset.e3;
    T3.vista = "iso";
    e3Render();
    $("e3Lista").querySelector(".on").focus();
  } else if (p) {
    E3_PUERTA = p.dataset.e3p;
    e3Render();
    $("e3Vista").querySelector(`[data-e3p="${E3_PUERTA}"]`).focus();
  } else if (a) {
    if (a.dataset.e3a === "max") E3_VW.maximizar();
    else vista3D(false);
  }
});
// Flechas en la lista
$("e3Lista").addEventListener("keydown", e => {
  const d = { ArrowDown: 1, ArrowUp: -1 }[e.key],
    b = [...$("e3Lista").children];
  if (!d) return;
  e.preventDefault();
  b[(b.findIndex(x => x.classList.contains("on")) + d + b.length) % b.length].click();
});
addEventListener("keydown", e => {
  if (e.key === "Escape" && !$("e3Dlg").hidden) vista3D(false);
});
// «Ver en 3D» de la cinta y de los planos
document.addEventListener("click", e => {
  const b = e.target.closest("[data-ver3d]");
  if (!b) return;
  if (b.dataset.ver3d !== "tierra") return vista3D(b.dataset.ver3d || undefined);
  PT_PAN = "det";
  PT_VDET = "3d";
  puestaTierra(true);
});
