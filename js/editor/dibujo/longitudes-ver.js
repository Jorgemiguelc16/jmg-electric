/* LONGITUDES DE LAS TUBERÍAS EN LA PANTALLA (editor de diseño)
   Para diseñar sin tantos números: el botón LONGITUDES de la barra de estado las oculta o muestra todas, y su ▾
   elige cuáles se ven por sistema (alumbrado, tomacorrientes y cargas especiales, comunicaciones y seguridad,
   alimentadores y sin circuito) y por circuito; el clic derecho en una tubería oculta o muestra las de sus circuitos.
   Solo en la pantalla del editor (DS_PANT, mientras se dibuja el plano en js/editor/plano/plano-vista.js): las
   láminas, el PDF y el DXF siguen a Diseño › Tuberías › Longitud y a lo elegido en cada tubería. No cambia el diseño
   ni el cálculo. Lo general y los sistemas se recuerdan (DSU.lon, DSU.lonSis); los circuitos, mientras dure la
   sesión (DS_LON_CIR), porque sus nombres son de cada proyecto. */
let DS_PANT = false;
const DS_LON_CIR = new Set();
const DS_LON_SIS = [
  ["alu", "Alumbrado"],
  ["tom", "Tomacorrientes y cargas especiales"],
  ["com", "Comunicaciones y seguridad"],
  ["otro", "Alimentadores y sin circuito"]
];
if (typeof DSU.lon !== "boolean") DSU.lon = true;
if (!Array.isArray(DSU.lonSis)) DSU.lonSis = [];
// Circuitos de la tubería, como «tablero|circuito»
const dsLonCirs = el => (el.tab ? [el.cir, ...(el.cx || [])].filter(Boolean).map(c => `${el.tab}|${c}`) : []);
// ¿Se escribe la longitud de esta tubería? En las láminas y exportaciones, siempre (según su ajuste)
function dsLonVer(el) {
  if (!DS_PANT) return true;
  if (!DSU.lon) return false;
  if (DSU.lonSis.length) {
    const S = dsSisDe(el) || ["otro"];
    if (S.every(s => DSU.lonSis.includes(s))) return false;
  }
  const C = dsLonCirs(el);
  return !(C.length && C.every(c => DS_LON_CIR.has(c)));
}
const dsLonFiltro = () => DSU.lonSis.length > 0 || DS_LON_CIR.size > 0;
// Circuitos con tuberías en el diseño: [clave, nombre], por tablero y número
function dsLonCircuitos() {
  const D = dsD();
  if (!D) return [];
  const tabs = new Map(D.els.filter(e => e.k === "tab").map(e => [e.id, e.nom || "TG"])),
    M = new Map();
  D.els.forEach(el => {
    if (el.t !== "tub" || el.ali) return;
    dsLonCirs(el).forEach(k => {
      if (!M.has(k)) {
        const [t, c] = k.split("|");
        M.set(k, { k, c, t: tabs.get(t) || "Tablero" });
      }
    });
  });
  const L = [...M.values()].sort(
    (a, b) => a.t.localeCompare(b.t, "es", { numeric: true }) || a.c.localeCompare(b.c, "es", { numeric: true })
  );
  const varios = new Set(L.map(x => x.t)).size > 1;
  return L.map(x => [x.k, varios ? `${x.c} · ${x.t}` : x.c]);
}
// El botón de la barra de estado: encendido si se ven; con un punto si hay un filtro
function dsLonBoton() {
  const b = document.querySelector("#editor [data-edlon]");
  if (!b) return;
  b.setAttribute("aria-pressed", String(DSU.lon));
  b.classList.toggle("ed-parcial", DSU.lon && dsLonFiltro());
}
function dsLonRender() {
  const C = dsLonCircuitos(),
    chk = (attr, v, on, t, extra = "") =>
      `<label><input type="checkbox" ${attr}="${esc(v)}"${on ? " checked" : ""}${DSU.lon ? "" : " disabled"}>${extra}${esc(t)}</label>`;
  $("edLon").innerHTML =
    `<div class="ed-rt">Longitudes en la pantalla</div>` +
    `<label><input type="checkbox" data-lon="todo"${DSU.lon ? " checked" : ""}><b>Mostrar las longitudes</b></label>` +
    `<div class="ed-rt">Por sistema</div>` +
    DS_LON_SIS.map(([k, n]) =>
      chk("data-lons", k, !DSU.lonSis.includes(k), n, `<i style="color:${(LA_SIS[k] || { col: "#7a8591" }).col}">●</i>`)
    ).join("") +
    `<div class="ed-rt">Por circuito${C.length ? `<span class="ed-lon-t"><button type="button" data-lonc="*"${DSU.lon ? "" : " disabled"}>Todos</button> · <button type="button" data-lonc="-"${DSU.lon ? "" : " disabled"}>Ninguno</button></span>` : ""}</div>` +
    (C.length
      ? `<div class="ed-lon-c">${C.map(([k, n]) => chk("data-lonc", k, !DS_LON_CIR.has(k), n)).join("")}</div>`
      : `<p>Todavía no hay tuberías con circuito.</p>`) +
    `<p>Solo en la pantalla, para diseñar sin tantos números. Las láminas y el PDF siguen a Diseño › Tuberías › Longitud.</p>`;
}
function dsLonCambio(aviso) {
  dsGuardarPref();
  dsLonBoton();
  if (!$("edLon").hidden) dsLonRender();
  plDibujar();
  if (aviso) toast(aviso);
}
function dsLonAlternar() {
  DSU.lon = !DSU.lon;
  dsLonCambio(
    DSU.lon
      ? "Longitudes de las tuberías visibles"
      : "Longitudes ocultas en la pantalla (las láminas no cambian) · LONGITUDES las vuelve a mostrar"
  );
}
// Clic derecho en tuberías: ocultar o mostrar en la pantalla las longitudes de sus circuitos
function dsLonMenu(sel, b) {
  const C = [...new Set(sel.filter(el => el.t === "tub").flatMap(dsLonCirs))];
  if (!C.length) return;
  const nom = [...new Set(C.map(k => k.split("|")[1]))].join(", ");
  if (C.some(k => !DS_LON_CIR.has(k))) b("lonocu", `Ocultar en pantalla las longitudes de ${esc(nom)}`);
  if (C.some(k => DS_LON_CIR.has(k))) b("lonver", `Mostrar en pantalla las longitudes de ${esc(nom)}`);
}
function dsLonMenuAccion(a) {
  const C = [
    ...new Set(
      dsSel()
        .filter(el => el.t === "tub")
        .flatMap(dsLonCirs)
    )
  ];
  C.forEach(k => (a === "lonocu" ? DS_LON_CIR.add(k) : DS_LON_CIR.delete(k)));
  if (a === "lonver") DSU.lon = true;
  dsLonCambio(
    a === "lonocu"
      ? `Longitudes de ${[...new Set(C.map(k => k.split("|")[1]))].join(", ")} ocultas en la pantalla · LONGITUDES ▾ para volver a verlas`
      : "Longitudes visibles"
  );
}
// Barra de estado: el botón y su ▾ (la ventanita se cierra con un clic fuera)
$("editor").addEventListener("click", e => {
  if (e.target.closest("[data-edlon]")) return dsLonAlternar();
  if (e.target.closest("[data-edlonm]")) {
    $("edLon").hidden = !$("edLon").hidden;
    if (!$("edLon").hidden) dsLonRender();
    return;
  }
  const b = e.target.closest("#edLon [data-lonc]");
  if (b && b.tagName === "BUTTON") {
    const C = dsLonCircuitos().map(([k]) => k);
    if (b.dataset.lonc === "*") DS_LON_CIR.clear();
    else C.forEach(k => DS_LON_CIR.add(k));
    return dsLonCambio();
  }
  if (!e.target.closest("#edLon")) $("edLon").hidden = true;
});
$("edLon").addEventListener("change", e => {
  const t = e.target,
    d = t.dataset;
  if (d.lon) DSU.lon = t.checked;
  else if (d.lons)
    DSU.lonSis = DS_LON_SIS.map(([k]) => k).filter(k => (k === d.lons ? !t.checked : DSU.lonSis.includes(k)));
  else if (d.lonc) t.checked ? DS_LON_CIR.delete(d.lonc) : DS_LON_CIR.add(d.lonc);
  dsLonCambio();
});
