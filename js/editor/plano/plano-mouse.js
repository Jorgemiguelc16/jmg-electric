/* EDITOR DE DISEÑO · MOUSE Y TECLADO SOBRE EL PLANO
   Clic, arrastre, rueda, doble clic, longitud escrita, arrastrar un DXF, ventanita de enganches y botones de enganche y orto.
   Antes era la segunda mitad de js/editor/plano/plano-herramientas.js; se separó sin cambiar el código. Se carga justo después. */
/* ---------- Mouse y teclado sobre el plano ----------
   Como en los programas de dibujo: la rueda acerca y aleja; la rueda presionada (o la barra espaciadora con el botón
   izquierdo) desplaza la vista; en Seleccionar, un clic elige, arrastrar un elemento del diseño lo mueve, arrastrar
   un pinzamiento edita el elemento (vértice, curvatura del tramo, radio, línea de cota) y arrastrar sobre un lugar
   vacío hace un marco de selección (de izquierda a derecha, ventana; al revés, captura). Mayús presionada coloca y
   mueve sin enganche. Con una herramienta de dibujo, escribir un número da la longitud del tramo. */
let PL_ESPACIO = false;
// El lienzo sigue al mouse aunque salga de él mientras se arrastra (si el navegador lo permite)
const plCapturar = e => {
  try {
    plLienzo.setPointerCapture(e.pointerId);
  } catch (_) {}
};
plLienzo.addEventListener(
  "wheel",
  e => {
    if (!PL_MOD) return;
    e.preventDefault();
    const [X, Y] = plMouse(e),
      f = Math.pow(1.0015, -e.deltaY * (e.deltaMode === 1 ? 33 : 1));
    plZoom(Math.min(4, Math.max(0.25, f)), X, Y);
  },
  { passive: false }
);
plLienzo.addEventListener("pointerdown", e => {
  if (!PL_MOD || e.target.closest(".pl-cmd, .pl-nav, .ed-ang")) return;
  $("edRefs").hidden = true;
  const [X, Y] = plMouse(e);
  if (e.button === 1 || (e.button === 0 && (PL_ESPACIO || PLH.h === "mano"))) {
    plVistaPush(true);
    e.preventDefault();
    // Doble clic con la rueda: ajustar a la pantalla
    if (e.button === 1) {
      const t = Date.now();
      if (t - (plLienzo.ultRueda || 0) < 350) {
        plLienzo.ultRueda = 0;
        return plAjustar();
      }
      plLienzo.ultRueda = t;
    }
    PLH.pan = { X, Y, cx: PLV.cx, cy: PLV.cy, mov: false };
    plCapturar(e);
    plLienzo.classList.add("moviendo");
    return;
  }
  if (e.button !== 0) return;
  plCapturar(e);
  PLH.abajo = [X, Y];
  if (PLH.h) return;
  // Cuadradito de la puerta o ventana elegida (js/editor/ambientes/aberturas-mover.js)
  const aba = abAgarreEn(X, Y);
  if (aba) {
    PLH.abag = aba;
    return;
  }
  // Pinzamiento del muro o la columna del 3D elegida (js/editor/ambientes/muros-marcar.js)
  const m3a = m3AgarreEn(X, Y);
  if (m3a) {
    PLH.m3ag = m3a;
    return;
  }
  // Seleccionar: un pinzamiento de lo seleccionado edita; un elemento del diseño se elige y se prepara para moverlo;
  // si no, marco de selección
  // Con Ctrl o Mayús (sumar a la selección) no se toman los pinzamientos: el clic elige o quita el elemento
  const ag = dsD() && DS_SEL.size && !(e.shiftKey || e.ctrlKey || e.metaKey) ? dsAgarreEn(X, Y) : null;
  if (ag) {
    PLH.agarre = { ...ag, orig: JSON.stringify(dsD().els.find(el => el.id === ag.id)), mov: false };
    return;
  }
  /* Ctrl + clic o Shift + clic: agrega a la selección (o quita si ya estaba), para cambiar varios a la vez en
     Propiedades; también con el marco de selección */
  const p = plADib(X, Y),
    id = dsD() ? dsHit(p[0], p[1], (6 * plDpr()) / PLV.s) : null,
    suma = e.shiftKey || e.ctrlKey || e.metaKey,
    // Una puerta o ventana marcada (js/editor/ambientes/aberturas.js) va antes que el borde de un área: su ficha
    ab = !suma && (abHit(p, (6 * plDpr()) / PLV.s) || m3Hit(p, (6 * plDpr()) / PLV.s)),
    elId = id && dsD().els.find(x => x.id === id);
  if (ab && (!elId || elId.ar)) {
    // Un muro o columna del 3D (js/editor/ambientes/muros-dibujo.js): su ficha en Propiedades
    if (m3Lista().includes(ab)) {
      PLH.abajo = null;
      return m3Elegir(ab.id);
    }
    // Una puerta o ventana: se elige (su ficha en Propiedades) y, si se arrastra, se mueve
    abElegir(ab.id);
    PLH.abag = abArrastre(ab, "cuerpo", p);
    return;
  }
  if (m3Elegido() || abElegida()) {
    AB.sel = null;
    edProps();
    plSobreDibujar();
  }
  if (id) dsPresionar(id, p, suma);
  else PLH.marco = { X0: X, Y0: Y, X1: X, Y1: Y, mov: false, shift: suma };
});
plLienzo.addEventListener("pointermove", e => {
  if (!PL_MOD) return;
  const [X, Y] = plMouse(e);
  if (PLH.pan) {
    PLH.pan.mov = true;
    PLV.cx = PLH.pan.cx - (X - PLH.pan.X) / PLV.s;
    PLV.cy = PLH.pan.cy + (Y - PLH.pan.Y) / PLV.s;
    plDibujar();
    return;
  }
  const p = plADib(X, Y);
  PLH.cur = p;
  PLH.libre = e.shiftKey;
  const lejos = PLH.abajo && Math.hypot(X - PLH.abajo[0], Y - PLH.abajo[1]) > 4 * plDpr();
  if (PLH.m3ag) {
    if (!lejos && !PLH.m3ag.mov) return;
    PLH.m3ag.mov = true;
    PLH.eng = plEnganche(p[0], p[1]);
    const q = PLH.eng ? [PLH.eng[0], PLH.eng[1]] : p;
    $("plXY").textContent = `X ${plFm(q[0])}   Y ${plFm(q[1])} m`;
    return m3AgarreMover(PLH.m3ag, q);
  }
  // Puerta o ventana: se mueve o cambia su ancho (js/editor/ambientes/aberturas-mover.js)
  if (PLH.abag) {
    if (!lejos && !PLH.abag.mov) return;
    PLH.abag.mov = true;
    return abAgarreMover(PLH.abag, p, e.shiftKey);
  }
  // Pinzamiento: la curvatura y la línea de cota siguen al cursor; lo demás se engancha
  if (PLH.agarre) {
    if (!lejos && !PLH.agarre.mov) return;
    PLH.agarre.mov = true;
    // La curvatura, la línea de cota, el giro y la letra siguen al cursor; lo demás se engancha
    PLH.eng = ["m", "o", "giro", "letra"].includes(PLH.agarre.t) ? null : plEnganche(p[0], p[1]);
    const q = plPuntoActual() || p;
    $("plXY").textContent = `X ${plFm(q[0])}   Y ${plFm(q[1])} m`;
    return dsAgarreMover(PLH.agarre, q);
  }
  const arrastre = PLH.arr && lejos;
  // El enganche actúa con las herramientas y al mover elementos (no con Longitud de objetos)
  PLH.eng = (PLH.h && PLH.h !== "obj") || arrastre || (PLH.arr && PLH.arr.mov) ? plEnganche(p[0], p[1]) : null;
  // Símbolo de pared: se encaja en el muro más cercano (sin Mayús)
  PLH.alin = PLH.h && PLH.h.startsWith("col:") && !PLH.libre ? dsAlinear(PLH.h.slice(4), p) : null;
  if (PLH.alin) PLH.eng = null;
  const q = plPuntoActual() || p;
  $("plXY").textContent = `X ${plFm(q[0])}   Y ${plFm(q[1])} m`;
  if (arrastre || (PLH.arr && PLH.arr.mov)) return dsMover(q);
  if (PLH.marco) {
    Object.assign(PLH.marco, { X1: X, Y1: Y });
    if (Math.hypot(X - PLH.marco.X0, Y - PLH.marco.Y0) > 4 * plDpr()) PLH.marco.mov = true;
    return plSobreDibujar();
  }
  if (PLH.h) return plSobreDibujar();
  // Lo que está bajo el cursor en Seleccionar: un pinzamiento, el diseño y, si no, la arquitectura
  const ag = DS_SEL.size ? dsAgarreEn(X, Y) : null,
    r = (6 * plDpr()) / PLV.s,
    id = ag ? null : dsD() ? dsHit(p[0], p[1], r) : null,
    i = id || ag || EPL.tenue ? -1 : plObjeto(p[0], p[1], (8 * plDpr()) / PLV.s);
  plLienzo.classList.toggle("sobre-dis", !!id);
  plLienzo.classList.toggle("sobre-ag", !!ag);
  const agk = ag ? `${ag.id}|${ag.t}|${ag.i}` : "",
    agk0 = PLH.agSobre ? `${PLH.agSobre.id}|${PLH.agSobre.t}|${PLH.agSobre.i}` : "";
  if (id !== PLH.dsSobre || i !== PLH.sobre || agk !== agk0) {
    PLH.dsSobre = id;
    PLH.sobre = i;
    PLH.agSobre = ag;
    plSobreDibujar();
  } else if (id && DSU.info !== false) plSobreDibujar(); // los datos siguen al cursor
});
plLienzo.addEventListener("pointerup", e => {
  if (PLH.pan) {
    PLH.pan = null;
    plLienzo.classList.remove("moviendo");
    return;
  }
  if (e.button !== 0 || !PLH.abajo) return;
  const [X, Y] = plMouse(e),
    lejos = Math.hypot(X - PLH.abajo[0], Y - PLH.abajo[1]) > 6 * plDpr();
  const abajo = PLH.abajo;
  PLH.abajo = null;
  if (PLH.abag) {
    const ag = PLH.abag;
    PLH.abag = null;
    PLH.eng = null;
    return abAgarreSoltar(ag);
  }
  if (PLH.m3ag) {
    const ag = PLH.m3ag;
    PLH.m3ag = null;
    PLH.eng = null;
    if (!ag.mov) return plSobreDibujar();
    edCambio();
    edProps();
    return plSobreDibujar();
  }
  if (PLH.agarre) {
    const ag = PLH.agarre,
      eng = PLH.eng;
    PLH.agarre = null;
    PLH.eng = null;
    if (ag.mov) dsAgarreSoltar(ag, eng);
    // Un clic (sin arrastrar) en el punto de giro: escribir el ángulo ahí mismo
    if (!ag.mov && ag.t === "giro") return edAngEditar();
    return ag.mov ? edCambio() : plSobreDibujar();
  }
  if (PLH.arr) return dsSoltar();
  if (PLH.marco) {
    const mc = PLH.marco;
    PLH.marco = null;
    if (mc.mov) return dsMarco(mc);
    // Clic en un lugar vacío: suelta la selección del diseño y elige la línea de la arquitectura bajo el cursor
    if (!mc.shift) DS_SEL.clear();
    return plSeleccionar(plADib(abajo[0], abajo[1]), mc.shift);
  }
  if (!PLH.h || lejos) return;
  // Un clic en el mismo punto que el anterior (doble clic) termina el recorrido, la polilínea o la tubería
  const p = plPuntoActual() || plADib(X, Y),
    u = PLH.pts[PLH.pts.length - 1];
  if (u && !PLH.med && Math.hypot(p[0] - u[0], p[1] - u[1]) * PLV.s < 3) {
    if (PLH.h === "rec") return plTerminarRecorrido();
    if (dsTerminar()) return;
  }
  if (!$("plCmdIn").hidden) return;
  if (dsEsHerr(PLH.h)) dsPunto(p);
  else plPunto(p);
});
plLienzo.addEventListener("pointerleave", () => {
  PLH.cur = PLH.eng = PLH.alin = null;
  PLH.sobre = -1;
  PLH.dsSobre = null;
  $("plXY").textContent = "";
  plSobreDibujar();
});
plLienzo.addEventListener("dblclick", e => {
  if (PLH.h === "rec") {
    e.preventDefault();
    plTerminarRecorrido();
  } else if (dsTerminar()) e.preventDefault();
  else if (!PLH.h) {
    // Doble clic en un tablero: su ventana de circuitos; en otro elemento, Propiedades; en una puerta o ventana, su
    // ventana con todas sus medidas
    const [X, Y] = plMouse(e),
      p = plADib(X, Y),
      r = (6 * plDpr()) / PLV.s,
      id = dsD() ? dsHit(p[0], p[1], r) : null,
      el = id && dsD().els.find(x => x.id === id),
      ab = abHit(p, r);
    if (ab && (!el || el.ar)) abAbrir(ab.id);
    else if (el) el.k === "tab" ? tabAbrir(id) : elAbrir(id);
  }
});
// Herramientas que aceptan una longitud escrita (desde el último punto, en la dirección del cursor)
const PL_CON_LONG = [
  "abert",
  "muro3",
  "dist",
  "rec",
  "lin",
  "pol",
  "rect",
  "cir",
  "tubT",
  "tubP",
  "fila",
  "areaP",
  "areaQ",
  "areaR"
];
function plLongitudEscrita(tecla) {
  plPedir(
    PLH.h === "cir" ? "Radio (m)" : "Longitud del tramo (m)",
    tecla,
    v => {
      const L = parseFloat(String(v).replace(",", ".")),
        p = dsPuntoAdistancia(L);
      plPedir(null);
      if (!p) return toast("Escriba una longitud en metros, mayor que cero");
      if (dsEsHerr(PLH.h)) dsPunto(p);
      else plPunto(p);
    },
    true
  );
}
addEventListener("keydown", e => {
  if (!ED.abierto || document.querySelector(".welcome:not([hidden])")) return;
  const k = e.key.toLowerCase(),
    ctrl = e.ctrlKey || e.metaKey,
    // Un campo de una ventana ya cerrada (oculto) no cuenta: las teclas vuelven al plano
    enCampo =
      /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) && document.activeElement.offsetParent !== null;
  // Deshacer y rehacer del editor (el del proyecto no actúa mientras el editor está abierto)
  if (ctrl && (k === "z" || k === "y")) {
    if (enCampo) return;
    e.preventDefault();
    // Marcando un muro del 3D: Ctrl+Z quita el último punto
    if (k === "z" && !e.shiftKey && PLH.h === "muro3" && PLH.pts.length) return m3QuitarPunto();
    return edHist(k === "y" || e.shiftKey ? 1 : -1);
  }
  if (enCampo) return;
  if (ctrl && k === "f" && PL_MOD) {
    e.preventDefault();
    return buAbrir();
  }
  // Buscar y reemplazar en el diseño (js/editor/dibujo/seleccion.js)
  if (ctrl && k === "h" && PL_MOD && dsD()) {
    e.preventDefault();
    return brAbrir();
  }
  if (ctrl && k === "x") {
    if (!PL_MOD) return;
    e.preventDefault();
    return edBorrar(true);
  }
  if (ctrl && (k === "a" || k === "c" || k === "v")) {
    if (!dsD() || !PL_MOD) return;
    e.preventDefault();
    return k === "a" ? dsTodo() : k === "c" ? dsCopiar() : dsPegar();
  }
  // Comandos escritos: una letra (sin herramienta) abre la línea de comandos; R con selección gira y B abre la
  // biblioteca, como siempre
  if (
    /^[a-zA-Z]$/.test(e.key) &&
    !ctrl &&
    !e.altKey &&
    !PLH.h &&
    PL_MOD &&
    $("plCmdIn").hidden &&
    !(k === "r" && DS_SEL.size) &&
    k !== "b"
  ) {
    e.preventDefault();
    return edComando(e.key);
  }
  // Intro repite lo último: los muros del 3D (js/editor/ambientes/muros-marcar.js) o el último comando escrito
  if (e.key === "Enter" && !PLH.h && M3_ULT && PL_MOD && $("plCmdIn").hidden) {
    e.preventDefault();
    return m3Repetir();
  }
  if (e.key === "Enter" && !PLH.h && ED.ultCmd && PL_MOD && $("plCmdIn").hidden) {
    e.preventDefault();
    return edEjecutar(ED.ultCmd);
  }
  // Longitud escrita con el teclado mientras se dibuja o se mide
  if (
    /^[0-9.,]$/.test(e.key) &&
    !ctrl &&
    PL_CON_LONG.includes(PLH.h) &&
    PLH.pts.length &&
    !PLH.med &&
    $("plCmdIn").hidden
  ) {
    e.preventDefault();
    return plLongitudEscrita(e.key === "," ? "0." : e.key === "." ? "0." : e.key);
  }
  if (e.key === " " && !PL_ESPACIO) {
    e.preventDefault();
    PL_ESPACIO = true;
    plLienzo.classList.add("mano");
  } else if (e.key === "Escape") {
    e.preventDefault();
    $("edRefs").hidden = $("edLon").hidden = true;
    if ($("editor").classList.contains("ed-pres")) return edPresentar(false);
    // Con un recorrido, polilínea o tubería en curso, Esc la termina; con otra herramienta, sale de ella; si no,
    // suelta la selección
    if (PLH.h === "rec" && !PLH.med && PLH.pts.length > 1) return plTerminarRecorrido();
    // Muros del 3D: Esc cierra el muro punto por punto (con tres esquinas o más) o corta el muro en curso; la
    // herramienta sigue para el siguiente
    if (PLH.h === "muro3" && PLH.pts.length) {
      if (M3.t === "+" && M3.f === "pts" && PLH.pts.length >= 3) return m3PoliCerrar();
      PLH.pts = [];
      plOrden();
      return plSobreDibujar();
    }
    if (dsTerminar()) return;
    if (DP_COMP && !PLH.h) {
      DP_COMP = null;
      return plSobreDibujar();
    }
    if (PLH.h) return plHerr(null);
    if (!PLH.h && m3Elegido()) return m3Elegir(null);
    if (!PLH.h && abElegida()) return abElegir(null);
    if (DS_SEL.size || PLH.obj >= 0 || PL_ASEL.size) {
      DS_SEL.clear();
      PL_ASEL.clear();
      PLH.obj = -1;
      edProps();
      plSobreDibujar();
    }
  } else if (e.key === "Enter" && PLH.h === "abprev") {
    e.preventDefault();
    abPrevAceptar();
  } else if (e.key === "Enter" && PLH.h === "muro3") {
    // Muros del 3D: cierra el muro punto por punto (js/editor/ambientes/muros-marcar.js)
    e.preventDefault();
    m3Terminar();
  } else if (e.key === "Backspace" && PLH.h === "muro3" && PLH.pts.length) {
    // Quita la última esquina marcada
    e.preventDefault();
    m3QuitarPunto();
  } else if (e.key === "Enter" && (PLH.h === "rec" || dsEsHerr(PLH.h))) {
    e.preventDefault();
    if (PLH.h === "rec") plTerminarRecorrido();
    else dsTerminar();
  } else if (e.key === "Delete" || e.key === "Supr") {
    // Una puerta o ventana elegida (js/editor/ambientes/aberturas-mover.js)
    if (!PLH.h && abElegida()) {
      e.preventDefault();
      return abCambiar(AB.sel, "borrar");
    }
    // Un muro o columna del 3D elegida (js/editor/ambientes/muros-dibujo.js)
    if (!PLH.h && m3Elegido()) {
      e.preventDefault();
      // Sobre una esquina de un muro por puntos, quita solo esa esquina
      return m3QuitarEsquina() || m3Cambiar(AB.sel, "borrar");
    }
    e.preventDefault();
    if (!edQuitarVerticeBajoCursor()) edBorrar(false);
  } else if (k === "b" && !ctrl && !e.altKey && PL_MOD) {
    e.preventDefault();
    bibAbrir();
  } else if (k === "r" && !ctrl && dsD()) {
    e.preventDefault();
    dsGirar();
  } else if (k === "f" && !ctrl && dsEsTub(PLH.h)) {
    // Invierte el lado de la curva del tramo siguiente
    e.preventDefault();
    PLH.lado = -(PLH.lado || 1);
    plSobreDibujar();
  } else if (k === "c" && !ctrl && dsEsTub(PLH.h)) {
    e.preventDefault();
    DSU.curva = !DSU.curva;
    dsGuardarPref();
    dsCinta();
    plOrden();
    plSobreDibujar();
    toast(DSU.curva ? "Tramos curvos" : "Tramos rectos");
  } else if (e.key.startsWith("Arrow") && !PLH.h && DS_SEL.size) {
    e.preventDefault();
    const dx = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0,
      dy = e.key === "ArrowDown" ? -1 : e.key === "ArrowUp" ? 1 : 0;
    dsEmpujar(dx, dy, e.shiftKey);
  } else if (e.key === "F3" || e.key === "F8") {
    e.preventDefault();
    edAlternar(e.key === "F3" ? "plSnap" : "plOrto");
  } else if (e.key === "F1" && ctrl) {
    e.preventDefault();
    edCinta(true);
  } else if (e.key === "F10") {
    e.preventDefault();
    dsAlternarRejilla("polar", true);
  } else if (e.key === "F7" || e.key === "F9") {
    e.preventDefault();
    dsAlternarRejilla(e.key === "F7" ? "rej" : "forz", true);
  }
});
addEventListener("keyup", e => {
  if (e.key === " ") {
    PL_ESPACIO = false;
    plLienzo.classList.remove("mano");
  }
});
new ResizeObserver(() => {
  if (ED.abierto && plTam()) plDibujar();
}).observe(plLienzo);
// Arrastrar un archivo DXF sobre el editor
["dragover", "drop"].forEach(t =>
  $("editor").addEventListener(t, e => {
    if (!e.dataTransfer || ![...e.dataTransfer.types].includes("Files")) return;
    e.preventDefault();
    if (t === "drop") plAbrir(e.dataTransfer.files[0]);
  })
);
// Ventanita de enganches: se abre con ▾ (barra de estado), con Puntos de enganche (cinta Medir) o con clic derecho
// en ENGANCHE, junto al botón; se cierra al hacer clic fuera
function edRefsAbrir(b, abrir = true) {
  const v = $("edRefs");
  v.hidden = !abrir;
  if (!abrir) return;
  const ed = $("editor").getBoundingClientRect(),
    r = b.getBoundingClientRect(),
    S = parseFloat(getComputedStyle($("ws")).zoom) || 1;
  if (b.closest(".ed-estado")) Object.assign(v.style, { top: "", left: "", right: "", bottom: "" });
  else
    Object.assign(v.style, {
      top: (r.bottom - ed.top) / S + 4 + "px",
      left: Math.max(4, (r.left - ed.left) / S) + "px",
      right: "auto",
      bottom: "auto"
    });
}
document.querySelector('#editor [data-edtg="plSnap"]').addEventListener("contextmenu", e => {
  e.preventDefault();
  edRefsAbrir(e.currentTarget);
});
$("editor").addEventListener("click", e => {
  const br = e.target.closest("[data-edrefs]");
  if (br) {
    edRefsAbrir(br, $("edRefs").hidden);
    return;
  }
  if (!e.target.closest("#edRefs")) $("edRefs").hidden = true;
  if (!e.target.closest('#edFondo, [data-pl="fondo"]')) $("edFondo").hidden = true;
  if (!e.target.closest('#edBuscar, [data-pl="buscar"]')) $("edBuscar").hidden = true;
});
// Enganche y orto: casilla en la cinta (Medir) y botón en la barra de estado, siempre iguales
function edAlternar(id, aviso = true) {
  const c = $(id);
  c.checked = !c.checked;
  edBotonesEstado();
  if (aviso) toast(`${id === "plSnap" ? "Enganche" : "Orto"} ${c.checked ? "activado" : "desactivado"}`);
  plSobreDibujar();
}
function edBotonesEstado() {
  if (typeof dsCinta === "function") dsCinta();
}
["plSnap", "plOrto"].forEach(id =>
  $(id).addEventListener("change", () => {
    edBotonesEstado();
    plSobreDibujar();
  })
);
