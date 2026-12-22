/* PLANTA EN 3D · CINTA DEL 3D (editor de diseño)
   Con la vista 3D, la cinta del editor cambia por la suya (como las pestañas contextuales de los programas de
   dibujo), para que la vista tenga todo el alto:
   - Vista: plano 2D, vistas (isométrica, girar 90°, arriba, frente, atrás, izquierda, derecha), herramientas del
     mouse (elegir, girar, mano), acercar, alejar, encuadrar, girar sola, pisos y enfocar un ambiente, pantalla amplia
     (sin los paneles de los costados) y nombres;
   - Mostrar: tipo de paredes, puertas y ventanas (js/editor/ambientes/aberturas.js), salidas, tuberías, alturas, plano en el piso, columna de referencia, resaltar un
     circuito y el sistema a la vista (js/editor/laminas/laminas-sistemas.js);
   - Luz: día, noche (simulación) o mapa de iluminancia, y los tipos de luminaria y el cálculo de iluminación;
   - Imagen: guardar lo que se ve.
   Los controles son los de js/editor/ambientes/planta-3d-vista.js (data-p3s, data-p3c, data-p3n, data-t3…). Al
   volver al 2D, vuelve la cinta del editor. */
let P3_TAB = "vista";
// Íconos de la cinta del 3D (24 × 24, trazo)
const P3_CI = {
  d2: '<rect x="3" y="5" width="18" height="14" rx="1"/><path d="M7 9h4v6H7zM14 9h3M14 12h3M14 15h3" stroke="#c77d2e"/>',
  iso: '<path d="M12 3 3 8v8l9 5 9-5V8z"/><path d="M3 8l9 5 9-5M12 13v8" stroke="#c77d2e"/>',
  g90: '<path d="M20 12a8 8 0 1 1-3-6.2"/><path d="M17 2v4h4" stroke="#c77d2e"/><path d="M12 8v4l3 2"/>',
  sup: '<rect x="4" y="4" width="16" height="16"/><path d="M4 11h9v9M13 4v7" stroke="#c77d2e"/>',
  fre: '<rect x="4" y="7" width="16" height="13"/><path d="M10 20v-6h4v6" stroke="#c77d2e"/><path d="M4 7l8-4 8 4"/>',
  atr: '<rect x="4" y="7" width="16" height="13"/><path d="M8 12h3v3H8zM13 12h3v3h-3z" stroke="#c77d2e"/><path d="M4 7l8-4 8 4"/>',
  izq: '<path d="M10 4v16M10 4 4 8v12l6 0M10 4l10 3v13H10"/><path d="M5.5 12h3" stroke="#c77d2e"/>',
  der: '<path d="M14 4v16M14 4l6 4v12h-6M14 4 4 7v13h10"/><path d="M15.5 12h3" stroke="#c77d2e"/>',
  elegir: '<path d="M6 3.5 18 12l-5.6 1.2 3 6.3-2.2 1-3-6.3L6 18z"/>',
  // Órbita: un cubo con la vuelta alrededor
  girar:
    '<path d="M12 5.5 16.5 8v5L12 15.5 7.5 13V8z"/><path d="m7.5 8 4.5 2.5L16.5 8M12 10.5v5"/><path d="M5.5 10.5C2.4 12.6 2.8 15.2 6.4 16.9c3.4 1.6 7.8 1.6 11.2 0 3.6-1.7 4-4.3.9-6.4" stroke="#c77d2e"/><path d="m17.2 8.9 1.7 1.7-2.3.7" stroke="#c77d2e"/>',
  mano: '<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12M11 11V4.5a1.5 1.5 0 0 1 3 0V12M14 11V5.5a1.5 1.5 0 0 1 3 0V13M8 13v-2.5a1.5 1.5 0 0 0-3 0V14a7 7 0 0 0 7 7h1a6 6 0 0 0 6-6v-3.5a1.5 1.5 0 0 0-3 0"/>',
  mas: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5M8 10.5h5M10.5 8v5" stroke="#c77d2e"/>',
  men: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5M8 10.5h5" stroke="#c77d2e"/>',
  ajustar: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/><path d="M9 9h6v6H9z" stroke="#c77d2e"/>',
  sola: '<path d="M12 3a9 9 0 1 1-8.3 5.5"/><path d="M3.5 3.5V9H9"/><path d="m10 9 5 3-5 3z" stroke="#c77d2e"/>',
  amplia:
    '<rect x="3" y="5" width="18" height="14" rx="1"/><path d="M7 12h10M7 12l2.5-2.5M7 12l2.5 2.5M17 12l-2.5-2.5M17 12l-2.5 2.5" stroke="#c77d2e"/>',
  dia: '<circle cx="12" cy="12" r="4" stroke="#c77d2e"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
  noche:
    '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/><path d="M15 4l.6 1.4L17 6l-1.4.6L15 8l-.6-1.4L13 6l1.4-.6z" stroke="#c77d2e"/>',
  lux: '<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M3 9h18M3 14h18" opacity=".5"/><circle cx="9" cy="12" r="3" stroke="#c77d2e"/><circle cx="16" cy="12" r="2" stroke="#c77d2e"/>',
  tipos: '<circle cx="12" cy="9" r="5"/><path d="M9.5 16.5h5M10 19.5h4" stroke="#c77d2e"/>',
  calc: '<rect x="4" y="3" width="16" height="18" rx="1"/><path d="M8 7h8M8 11h2M12 11h2M16 11h0M8 15h2M12 15h2M16 15h0" stroke="#c77d2e"/>',
  abert:
    '<path d="M4 21V3h9v18"/><path d="M13 3l5 2v14l-5 2" stroke="#c77d2e"/><path d="M15.5 12v1" stroke="#c77d2e"/><path d="M2 21h20"/>',
  muros: '<path d="M3 20V8h18v12"/><path d="M3 14h18M9 8v6M15 14v6" stroke="#c77d2e"/>',
  img: '<rect x="3" y="5" width="18" height="14" rx="1"/><circle cx="9" cy="10" r="2" stroke="#c77d2e"/><path d="m3 17 5-4 4 3 3-2 6 4"/>'
};
const p3Ico = k =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="#14304f" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${P3_CI[k]}</svg>`;
// Botón grande (rb) o pequeño (rs): [atributos, ícono, texto, título, encendido]
const p3Rb = (at, ico, txt, tit, on, cls = "rb") =>
  `<button type="button" class="${cls}${on ? " on" : ""}" ${at} title="${esc(tit)}" aria-pressed="${!!on}">${p3Ico(ico)}<span>${txt}</span></button>`;
const p3Rs = (at, ico, txt, tit, on) => p3Rb(at, ico, txt, tit, on, "rs");
const p3Grupo = (cont, nom) => `<div class="rgrp"><div class="gi">${cont}</div><div class="gl">${nom}</div></div>`;
// Pestañas y cinta del 3D, con lo de ahora (G: el modelo; pisos, circuitos y ambientes del proyecto)
function p3Cinta(G, cirs) {
  const op = (L, v) =>
      L.map(([k, n]) => `<option value="${esc(k)}"${k === v ? " selected" : ""}>${esc(n)}</option>`).join(""),
    chk = (k, n, t, dis) =>
      `<label class="chk" title="${esc(t)}"><input type="checkbox" data-p3c="${k}"${P3[k] ? " checked" : ""}${dis ? " disabled" : ""}>${n}</label>`,
    pisos = [["todo", "Todo el edificio"], ...G.pisos.map(q => [q.k, `Hasta ${q.n.toLowerCase()}`])],
    amplia = $("editor").classList.contains("p3-amplia"),
    tabs = [
      ["vista", "Vista 3D"],
      ["mostrar", "Mostrar"],
      ["luz", "Luz"],
      ["imagen", "Imagen"]
    ],
    rib = {
      vista:
        p3Grupo(p3Rb('data-ed3d="2d"', "d2", "Plano<br>2D", "Vuelve al plano 2D para seguir diseñando"), "Diseño") +
        p3Grupo(
          p3Rb('data-t3="iso"', "iso", "Isométrica", "Desde una esquina, de arriba") +
            p3Rb('data-p3n="g90"', "g90", "Girar<br>90°", "Gira la vista 90° alrededor del edificio") +
            `<div class="col">${p3Rs('data-t3="sup"', "sup", "Arriba", "Desde arriba, como el plano")}${p3Rs('data-t3="fre"', "fre", "Frente", "Desde el frente (abajo del plano)")}${p3Rs('data-t3="atr"', "atr", "Atrás", "Desde atrás (arriba del plano)")}</div>` +
            `<div class="col">${p3Rs('data-t3="izq"', "izq", "Izquierda", "Desde la izquierda")}${p3Rs('data-t3="der"', "der", "Derecha", "Desde la derecha")}</div>`,
          "Vistas"
        ) +
        p3Grupo(
          ["elegir", "girar", "mano"]
            .map(k =>
              p3Rb(
                `data-p3n="${k}"`,
                k,
                { elegir: "Elegir", girar: "Girar", mano: "Mano" }[k],
                {
                  elegir: "Elegir: clic en un elemento para ver su ficha; arrastrar no mueve la vista",
                  girar: "Girar: arrastre para girar el edificio",
                  mano: "Mano: arrastre para desplazar la vista"
                }[k],
                P3_HERR === k
              )
            )
            .join("") +
            `<div class="col">${p3Rs('data-p3n="mas"', "mas", "Acercar", "Acercar (también: rueda del mouse)")}${p3Rs('data-p3n="men"', "men", "Alejar", "Alejar (también: rueda del mouse)")}${p3Rs('data-p3n="ajustar"', "ajustar", "Encuadrar", "Todo el edificio a la vista")}</div>` +
            p3Rb(
              'data-p3n="sola"',
              "sola",
              "Girar<br>sola",
              "El edificio da vueltas despacio (para presentar)",
              !!P3_GIRA
            ),
          "Mouse"
        ) +
        p3Grupo(
          `<div class="col"><label class="chk" title="Hasta qué piso se ve">Pisos<select data-p3s="sel">${op(pisos, P3.sel)}</select></label><label class="chk" title="Acerca la vista a un ambiente (y muestra hasta su piso)">Enfocar<select data-p3e></select></label></div>`,
          "Edificio"
        ) +
        p3Grupo(
          p3Rb(
            "data-p3amplia",
            "amplia",
            "Pantalla<br>amplia",
            "Oculta los paneles de los costados para que la vista 3D use toda la pantalla",
            amplia
          ) +
            `<div class="col"><label class="chk" title="Los nombres de los ambientes"><input type="checkbox" data-t3c="cotas"${T3.cotas ? " checked" : ""}>Nombres</label></div>`,
          "Pantalla"
        ),
      mostrar:
        p3Grupo(
          `<div class="col"><label class="chk" title="Cómo se ven las paredes: completas, abiertas hacia la vista, cortadas, bajas, transparentes, solo el contorno o sin paredes">Paredes<select data-p3s="pared">${op(P3_PAREDES, P3.pared)}</select></label><label class="chk" title="De dónde salen los muros: del plano de arquitectura (sus líneas de muros, con su espesor) o de los contornos de las áreas">Muros<select data-p3s="muros">${op(
            [
              ["dib", "Dibujados"],
              ["plano", "Automáticos del plano"],
              ["areas", "De las áreas"]
            ],
            P3.muros
          )}</select></label></div>`,
          "Paredes"
        ) +
        p3Grupo(
          p3Rb(
            'data-pl="muro3"',
            "muros",
            "Muros y<br>columnas",
            "Dibuje sobre el plano las columnas y los muros que levanta el 3D: muro, muro bajo o mampara de vidrio"
          ) +
            p3Rb(
              'data-pl="abert"',
              "abert",
              "Puertas y<br>ventanas",
              "Puertas, ventanas, mamparas y portones: márquelos en el plano o use las puertas del plano (solo para la vista 3D)"
            ),
          "Arquitectura"
        ) +
        p3Grupo(
          `<div class="col">${chk("sal", "Salidas", "Luminarias, interruptores, tomacorrientes, tableros… a su altura de montaje")}${chk("tub", "Tuberías", "Tuberías, bajadas, cajas y montantes, como los mide el cálculo: empotradas en el piso, el techo y los muros, como en la obra")}${chk("rx", "Rayos X", "Muros transparentes y tuberías a la vista, para ver por dónde va cada una hasta su tomacorriente, interruptor o luminaria", !P3.tub)}${chk("alt", "Alturas", "La altura de montaje de cada salida", !P3.sal)}</div><div class="col">${chk("plano", "Plano en el piso", "El plano de arquitectura en líneas sobre el piso")}${G.ref ? chk("col", "Columna de referencia", "La línea naranja: el punto base de cada planta, el mismo punto del edificio en todos los pisos (Alinear pisos)") : ""}</div>`,
          "Elementos"
        ) +
        p3Grupo(
          `<div class="col"><label class="chk" title="Su recorrido brilla en su color y lo demás queda en gris">Resaltar<select data-p3s="res"${cirs.length ? "" : " disabled"}>${op([["", cirs.length ? "Ningún circuito" : "Sin circuitos"], ...cirs], P3.res)}</select></label></div>`,
          "Circuito"
        ) +
        // Un sistema a la vista, lo demás atenuado u oculto (js/editor/laminas/laminas-sistemas.js)
        p3Grupo(
          `<div class="col"><label class="chk" title="Como las láminas por sistema: lo de ese sistema y lo común (tableros, cajas, montantes, alimentadores)">Ver<select data-p3s="sis">${op([["", "Todos los sistemas"], ...Object.entries(LA_SIS).map(([k, v]) => [k, v.n])], P3.sis)}</select></label><label class="chk" title="Lo de los otros sistemas">Lo demás<select data-p3s="sisO"${P3.sis ? "" : " disabled"}>${op(
            [
              ["ate", "En gris"],
              ["ocu", "Oculto"]
            ],
            P3.sisO
          )}</select></label></div><div class="col">${chk("colSis", "Colores por sistema", "Tuberías del color de su sistema (alumbrado naranja, tomacorrientes rojo, comunicaciones verde azulado) en vez del de su circuito")}</div>`,
          "Sistema"
        ),
      luz:
        p3Grupo(
          p3Rb('data-p3luz="dia"', "dia", "Día", "Con la luz del día", P3.luz === "dia") +
            p3Rb(
              'data-p3luz="noche"',
              "noche",
              "Noche",
              "Simulación de noche: cómo iluminan las luminarias (la media de cada ambiente es la del cálculo de iluminación)",
              P3.luz === "noche"
            ) +
            p3Rb(
              'data-p3luz="lux"',
              "lux",
              "Mapa de<br>iluminancia",
              "La iluminancia en el piso de cada ambiente, en lux, con su leyenda",
              P3.luz === "lux"
            ),
          "Luz"
        ) +
        p3Grupo(
          p3Rb(
            'data-pl="lums"',
            "tipos",
            "Tipos de<br>luminaria",
            "Tipos de luminaria del proyecto, con su flujo y su potencia"
          ) + p3Rb("data-p3il", "calc", "Cálculo de<br>iluminación", "Método de los lúmenes (EM.010) de cada ambiente"),
          "Luminarias"
        ),
      imagen: p3Grupo(
        p3Rb("data-p3i", "img", "Guardar<br>imagen", "Guarda lo que se ve como imagen PNG, con los nombres"),
        "Imagen"
      )
    };
  if (!tabs.some(([k]) => k === P3_TAB)) P3_TAB = "vista";
  $("p3Tabs").innerHTML = tabs
    .map(([k, n]) => `<button type="button" class="tb${k === P3_TAB ? " on" : ""}" data-tab-3="${k}">${n}</button>`)
    .join("");
  $("p3Rib").innerHTML = tabs
    .map(([k]) => `<div class="rib" data-rib-3="${k}"${k === P3_TAB ? "" : " hidden"}>${rib[k]}</div>`)
    .join("");
}
// Pestaña de la cinta del 3D
document.addEventListener("click", e => {
  const t = e.target.closest("[data-tab-3]");
  if (!t) return;
  P3_TAB = t.getAttribute("data-tab-3");
  document.querySelectorAll("[data-tab-3]").forEach(b => b.classList.toggle("on", b === t));
  document.querySelectorAll("[data-rib-3]").forEach(r => (r.hidden = r.getAttribute("data-rib-3") !== P3_TAB));
});
