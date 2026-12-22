/* VENTANA «MUROS, PUERTAS Y VENTANAS DEL 3D» · PESTAÑA MUROS Y COLUMNAS
   La ventana es la de js/editor/ambientes/aberturas.js (se mueve, se agranda y se maximiza como las demás, AB_VW);
   las piezas comunes (lista de tipos, grupos, rejilla de propiedades) en aberturas-ventana.js. Como la pestaña de
   puertas: a la izquierda qué se dibuja (muro, muro bajo, mampara de vidrio, columna) con cuántos hay; a la derecha
   su corte acotado, cómo marcarlo (M3.f para los muros, M3.cf para las columnas) con sus medidas, y los dibujados de
   ese tipo para verlos en el plano (se eligen, con sus cuadraditos) o borrarlos. Abajo, de dónde salen los muros del
   3D, verlos en el plano y borrar todos. Solo para la vista 3D. */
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
// A qué tipo de la lista va cada uno (los tramos quitados, con los muros)
const m3TipoDe = o => (o.t === "c" ? "c" : o.t === "-" ? "muro" : o.k || "muro");
/* Corte acotado del tipo k (muro, bajo, vidrio) o la columna en planta (rectangular y circular). Las medidas son las
   de la herramienta; el techo a 2.60 m es solo una referencia del dibujo */
function m3Corte(k) {
  const W = 300,
    H = 214,
    f2 = v => fmt(v, 2);
  if (k === "c") {
    // En planta: una rectangular de 0.30 × 0.30 y una circular de 0.40 m
    const s = 190,
      y = 70,
      l = 0.3 * s,
      r = 0.2 * s;
    return `<svg class="abw-fig" viewBox="0 0 ${W} ${H}" role="img" aria-label="Columnas en planta"><rect class="cs" x="62" y="${y}" width="${l}" height="${l}"/>${abwCota(62, y - 12, 62 + l, y - 12, "0.30")}${abwCota(48, y + l, 48, y, "0.30", true)}<circle class="cs" cx="205" cy="${y + l / 2}" r="${r}"/>${abwCota(205 - r, y - 12 - (r - l / 2), 205 + r, y - 12 - (r - l / 2), "Ø 0.40")}<text class="rt" x="${62 + l / 2}" y="${y + l + 40}" text-anchor="middle">rectangular</text><text class="rt" x="205" y="${y + l + 40}" text-anchor="middle">circular</text><text class="rt" x="${W / 2}" y="${H - 8}" text-anchor="middle">en planta · en el 3D llegan hasta el techo</text></svg>`;
  }
  const Hc = 2.6,
    e = k === "vidrio" ? 0.02 : M3.e || (M3_K[k] || M3_K.muro).e,
    h = k === "bajo" ? Math.min(M3.h || 1, Hc) : Hc,
    s = (H - 50) / Hc,
    ew = Math.max(e * s * 1.6, k === "vidrio" ? 5 : 12),
    x0 = W / 2 - ew / 2,
    Y = v => 22 + (Hc - v) * s,
    piso = `<path class="pi" d="M40,${Y(0)}H${W - 40}"/><text class="rt" x="${W - 40}" y="${Y(0) + 12}" text-anchor="end">piso</text>`,
    techo = `<path class="te" d="M40,${Y(Hc)}H${W - 40}"/><text class="rt" x="${W - 40}" y="${Y(Hc) - 4}" text-anchor="end">techo</text>`,
    cuerpo =
      k === "vidrio"
        ? `<rect class="vi" x="${x0}" y="${Y(h)}" width="${ew}" height="${h * s}"/><rect class="mc" x="${x0 - 2}" y="${Y(h)}" width="${ew + 4}" height="4"/><rect class="mc" x="${x0 - 2}" y="${Y(0) - 4}" width="${ew + 4}" height="4"/>`
        : `<rect class="cs" x="${x0}" y="${Y(h)}" width="${ew}" height="${h * s}"/>`,
    cotaE = k === "vidrio" ? "" : abwCota(x0, Y(h) - 10, x0 + ew, Y(h) - 10, `espesor ${f2(e)}`),
    cotaH = abwCota(x0 + ew + 26, Y(h), x0 + ew + 26, Y(0), k === "bajo" ? `alto ${f2(h)}` : "hasta el techo", true);
  return `<svg class="abw-fig" viewBox="0 0 ${W} ${H}" role="img" aria-label="Corte acotado">${techo}${piso}${cuerpo}${cotaE}${cotaH}</svg>`;
}
function m3Html() {
  const L = m3Lista(),
    k = m3ModoAct(),
    col = k === "c",
    K = M3_MODOS.find(q => q[0] === k) || M3_MODOS[1],
    nom = q => (q === "vidrio" ? "Mampara de vidrio" : M3_MODOS.find(x => x[0] === q)[1]),
    n = q => L.filter(o => m3TipoDe(o) === q).length,
    item = q => [q, nom(q), m3Ico(q), n(q)],
    op = (v, t) => `<option value="${v}"${P3.muros === v ? " selected" : ""}>${t}</option>`,
    act = col ? M3.cf : M3.f,
    formas = (col ? M3_FORMAS_C : M3_FORMAS)
      .map(
        ([q, t, d]) =>
          `<label class="abw-op${q === act ? " on" : ""}"><input type="radio" name="m3o" data-m3o="${col ? "cf" : "f"}" value="${q}"${q === act ? " checked" : ""}><span><b>${t}</b><small>${esc(d)}</small></span></label>`
      )
      .join(""),
    medidas =
      (!col && M3.f === "eje"
        ? abwProp("Espesor", abwNum('data-ab="m3e"', m3Num(M3.e), 0.02), "m") +
          `<label class="abw-p abw-chk"><span></span><span><input type="checkbox" data-ab="m3aj"${M3.aj ? " checked" : ""}> Ajustar a las líneas del plano</span><small></small></label>`
        : "") + (k === "bajo" ? abwProp("Alto", abwNum('data-ab="m3h"', m3Num(M3.h), 0.1), "m") : ""),
    deTipo = L.filter(o => m3TipoDe(o) === k),
    filas = deTipo
      .slice(0, M3_LISTA_MAX)
      .map(o => {
        const [t, d] = m3Desc(o);
        return `<div class="abw-f${AB.sel === o.id ? " on" : ""}"><b class="abw-fn">N.° ${L.indexOf(o) + 1}</b><span>${esc(t)} · ${esc(d)}</span><button type="button" class="vw-btn chico" data-m3l="ver" data-id="${esc(o.id)}" title="Lo muestra en el plano, elegido: sus cuadraditos lo corrigen">Ver</button><button type="button" class="vw-btn chico" data-m3l="borrar" data-id="${esc(o.id)}">Borrar</button></div>`;
      })
      .join("");
  return (
    `<div class="abw">` +
    abwNav(
      [
        ["Muros", ["muro", "bajo", "vidrio"].map(item)],
        ["Columnas", [item("c")]]
      ],
      k,
      "data-m3k"
    ) +
    `<div class="abw-det">` +
    `<header class="abw-cab"><div><h3>${nom(k)}</h3><small>${esc(K[2])} · ${deTipo.length || "ninguno"} dibujado${deTipo.length === 1 ? "" : "s"}</small></div><button type="button" class="vw-btn def" data-m3modo="${k}" title="La ventana se cierra; las opciones siguen en el panel Propiedades">Dibujar en el plano</button></header>` +
    `<div class="abw-dos">${abwGrupo(col ? "En planta" : "Corte", m3Corte(k), "abw-alz")}${abwGrupo(
      col ? "Cómo marcarla" : "Cómo marcarlo",
      `<div class="abw-ops">${formas}</div>` + (medidas ? `<div class="abw-props">${medidas}</div>` : "")
    )}</div>` +
    abwGrupo(
      `Dibujados <small>${deTipo.length}</small>`,
      deTipo.length
        ? `<div class="abw-lista">${filas}</div>${deTipo.length > M3_LISTA_MAX ? `<p class="abw-nota">Se muestran los primeros ${M3_LISTA_MAX}.</p>` : ""}`
        : `<p class="abw-vacio">Todavía no hay ${col ? "columnas" : "de este tipo"}: «Dibujar en el plano».</p>`
    ) +
    `</div></div>` +
    `<div class="abw-pie"><label>Muros del 3D <select data-ab="murosDe">${op("dib", "Dibujados")}${op("plano", "Automáticos del plano (de prueba)")}${op("areas", "De las áreas")}</select></label><label><input type="checkbox" data-ab="m3ver"${M3.ver ? " checked" : ""}> Verlos en el plano</label>${P3.muros === "plano" ? '<button type="button" class="vw-btn" data-ab="m3menos">Quitar un tramo</button>' : ""}<span class="abw-esp"></span><button type="button" class="vw-btn" data-ab="m3todas"${L.length ? "" : " disabled"}>Borrar todos${L.length ? ` (${L.length})` : ""}</button></div>`
  );
}
// Cómo marcarlos (radios de la pestaña): pasan a la herramienta
$("abDlg").addEventListener("change", e => {
  const t = e.target,
    a = t.dataset.m3o;
  if (a) m3Opcion(a, t);
});
// Tipo de la lista (sin empezar a dibujar), ver (elegirlo y mostrarlo en el plano) o borrar uno
$("abDlg").addEventListener("click", e => {
  const tk = e.target.closest("[data-m3k]");
  if (tk) {
    m3Modo(tk.dataset.m3k);
    return abRender();
  }
  const b = e.target.closest("[data-m3l]"),
    o = b && m3Lista().find(q => q.id === b.dataset.id);
  if (!o) return;
  if (b.dataset.m3l === "borrar") return m3Cambiar(o.id, "borrar");
  abCerrar();
  if (typeof P3_ON !== "undefined" && P3_ON) p3Modo(false);
  // Para elegirlo tienen que verse en el plano
  M3.ver = true;
  const m = 1.5 / (EPL.f || 1);
  plVer(Math.min(o.x0, o.x1) - m, Math.min(o.y0, o.y1) - m, Math.max(o.x0, o.x1) + m, Math.max(o.y0, o.y1) + m);
  m3Elegir(o.id);
  toast(`${m3Desc(o)[0]} elegido: arrastre sus cuadraditos para corregirlo`);
});
