/* VENTANA «MUROS, PUERTAS Y VENTANAS DEL 3D» · PESTAÑA MUROS Y COLUMNAS
   La ventana es la de js/editor/ambientes/aberturas.js (se mueve, se agranda y se maximiza como las demás, AB_VW).
   Esta pestaña tiene, en orden:
   1. Qué dibujar: columna, muro, muro bajo o mampara de vidrio; un clic empieza a dibujar en el plano (la ventana se
      cierra y las opciones siguen en el panel Propiedades);
   2. Cómo marcarlos: las formas de la herramienta (M3.f para los muros, M3.cf para las columnas), con lo que hace cada una;
   3. Dibujados: la lista con sus medidas, para verlos en el plano (se eligen, con sus cuadraditos) o borrarlos;
   y de dónde salen los muros del 3D, verlos en el plano y borrar todos. Solo para la vista 3D. */
const M3_FORMAS = [
  [
    "auto",
    "Clic o diagonal",
    "Un clic dentro del muro del plano lo toma entero; si no lo encuentra, dos esquinas opuestas"
  ],
  ["pts", "Punto por punto", "Las esquinas de su contorno, en orden: muros con varias esquinas o curvos"],
  ["3p", "Inclinado", "Dos esquinas de una cara y un punto de la cara de enfrente (da el espesor)"],
  ["eje", "Por el eje", "Clics seguidos por el medio del muro, con el espesor del plano o el escrito"]
];
const M3_FORMAS_C = [
  [
    "auto",
    "Clic o esquinas",
    "Un clic dentro de la columna del plano, rectangular o circular, o dos esquinas opuestas"
  ],
  ["cir", "Circular", "Su centro y un punto del borde (en el 3D sale redonda)"]
];
// Lista de lo dibujado: hasta cuántos se muestran
const M3_LISTA_MAX = 300;
// Qué es y sus medidas
function m3Desc(o) {
  const f = EPL.f || 1,
    m = v => fmt(v, 2);
  if (o.t === "c" && o.ci) return ["Columna circular", `Ø ${m(Math.abs(o.x1 - o.x0) * f)} m`];
  if (o.t === "c") return ["Columna", `${m(Math.abs(o.x1 - o.x0) * f)} × ${m(Math.abs(o.y1 - o.y0) * f)} m`];
  if (o.t === "-") return ["Tramo de muro quitado", `${m(Math.hypot(o.x1 - o.x0, o.y1 - o.y0) * f)} m`];
  const K = (M3_K[o.k] || M3_K.muro).n,
    a = m3Alto(o),
    alto = a > 0 ? ` · alto ${m(a)} m` : "";
  if (o.t === "p")
    return [`${K} por puntos`, `${o.pg.length / 2} esquinas · ${m(m3AreaPol(o.pg) * f * f)} m² en planta${alto}`];
  return [K, `${m(Math.hypot(o.x1 - o.x0, o.y1 - o.y0) * f)} × ${m(o.e || 0.15)} m${alto}`];
}
function m3Html() {
  const L = m3Lista(),
    n = k => L.filter(o => (k === "c" ? o.t === "c" : (o.t === "+" || o.t === "p") && (o.k || "muro") === k)).length,
    op = (v, t) => `<option value="${v}"${P3.muros === v ? " selected" : ""}>${t}</option>`,
    formas = (nm, act, lista) =>
      lista
        .map(
          ([k, t, d]) =>
            `<label class="m3-forma${k === act ? " on" : ""}"><input type="radio" name="m3o-${nm}" data-m3o="${nm}" value="${k}"${k === act ? " checked" : ""}><span><b>${t}</b><small>${esc(d)}</small></span></label>`
        )
        .join(""),
    filas = L.slice(0, M3_LISTA_MAX)
      .map((o, i) => {
        const [t, d] = m3Desc(o);
        return `<tr${AB.sel === o.id ? ' class="on"' : ""}><td class="n">${i + 1}</td><td>${esc(t)}</td><td>${esc(d)}</td><td class="m3-acc"><button type="button" class="btn sm sec" data-m3l="ver" data-id="${esc(o.id)}" title="Lo muestra en el plano, elegido: sus cuadraditos lo corrigen">Ver</button><button type="button" class="btn sm sec" data-m3l="borrar" data-id="${esc(o.id)}">Borrar</button></td></tr>`;
      })
      .join("");
  return (
    `<h4 class="m3-h">1. Qué dibujar<small>un clic empieza a dibujar en el plano; las opciones siguen en el panel Propiedades</small></h4>` +
    `<div class="m3-cartas">${M3_MODOS.map(([k, t, d]) => `<button type="button" class="m3-carta" data-m3modo="${k}">${m3Ico(k)}<b>${t}</b><small>${esc(d)}</small><em>${n(k) || ""}</em></button>`).join("")}</div>` +
    `<h4 class="m3-h">2. Cómo marcarlos</h4>` +
    `<div class="m3-formas"><div class="m3-fg"><span>Muros, muros bajos y vidrios</span>${formas("f", M3.f, M3_FORMAS)}</div><div class="m3-fg"><span>Columnas</span>${formas("cf", M3.cf, M3_FORMAS_C)}</div></div>` +
    `<h4 class="m3-h">3. Dibujados<small>${L.length ? `${L.length} · «Ver» lo elige en el plano para corregirlo con sus cuadraditos` : ""}</small></h4>` +
    (L.length
      ? `<div class="m3-lista"><table class="ab-tabla"><thead><tr><th class="n">N.°</th><th>Qué es</th><th>Medidas</th><th></th></tr></thead><tbody>${filas}</tbody></table>${L.length > M3_LISTA_MAX ? `<p class="pl-nota">Se muestran los primeros ${M3_LISTA_MAX}.</p>` : ""}</div>`
      : `<p class="pl-nota">Todavía no hay muros ni columnas dibujados: elija arriba qué dibujar.</p>`) +
    `<div class="ab-acc"><label class="chk">Muros del 3D <select data-ab="murosDe">${op("dib", "Dibujados")}${op("plano", "Automáticos del plano (de prueba)")}${op("areas", "De las áreas")}</select></label><label class="chk"><input type="checkbox" data-ab="m3ver"${M3.ver ? " checked" : ""}> Verlos en el plano</label>${P3.muros === "plano" ? '<button type="button" class="btn sm sec" data-ab="m3menos">Quitar un tramo</button>' : ""}<button type="button" class="btn sm sec" data-ab="m3todas"${L.length ? "" : " disabled"}>Borrar todos${L.length ? ` (${L.length})` : ""}</button></div>`
  );
}
// Cómo marcarlos (radios de la pestaña): pasan a la herramienta
$("abDlg").addEventListener("change", e => {
  const t = e.target,
    a = t.dataset.m3o;
  if (a) m3Opcion(a, t);
});
// Ver (elegirlo y mostrarlo en el plano) o borrar uno de la lista
$("abDlg").addEventListener("click", e => {
  const b = e.target.closest("[data-m3l]"),
    o = b && m3Lista().find(q => q.id === b.dataset.id);
  if (!o) return;
  if (b.dataset.m3l === "borrar") return m3Cambiar(o.id, "borrar");
  abCerrar();
  // Para elegirlo tienen que verse en el plano
  M3.ver = true;
  const m = 1.5 / (EPL.f || 1);
  plVer(Math.min(o.x0, o.x1) - m, Math.min(o.y0, o.y1) - m, Math.max(o.x0, o.x1) + m, Math.max(o.y0, o.y1) + m);
  m3Elegir(o.id);
  toast(`${m3Desc(o)[0]} elegido: arrastre sus cuadraditos para corregirlo`);
});
