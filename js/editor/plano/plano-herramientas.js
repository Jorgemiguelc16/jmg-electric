/* EDITOR DE DISEÑO · HERRAMIENTAS Y PROPIEDADES
   Herramientas de medición, escala y plantas, y panel de propiedades. El mouse y el teclado están en js/editor/plano/plano-mouse.js.
   Antes era parte de js/plano.js (hasta la v3.2); se dividió por tema sin cambiar el código. Los archivos del editor comparten variables y se
   cargan en orden desde index.html (ver GUIA-DEL-CODIGO.md). */
/* ---------- Herramientas: distancia, recorrido, longitud de objetos, escala y plantas ---------- */
function plHerr(h) {
  // Marcar un área con las áreas ocultas: se vuelven a mostrar, para ver lo que se marca
  if (/^area/.test(h || "") && dsD() && !dsCapa("E-AREAS").vis) {
    dsCapa("E-AREAS").vis = true;
    toast("Las áreas estaban ocultas: se muestran para marcar la nueva");
    dsCinta();
    plDibujar();
  }
  /* Al salir de los muros del 3D se puede repetir con clic derecho o Intro (js/editor/ambientes/muros-marcar.js);
     otra herramienta después ya es «lo último» */
  if (h && h !== "muro3") M3_ULT = false;
  else if (PLH.h === "muro3" && !h) M3_ULT = true;
  // Un muro punto por punto en curso se cierra y se guarda al salir
  if (PLH.h === "muro3" && h !== "muro3") m3AlSalir();
  if (h !== "abprev") AB.prev = null;
  PLH.h = h;
  PLH.pts = [];
  PLH.sel = [];
  PLH.m3ag = PLH.abag = null;
  PLH.med = null;
  PLH.eng = null;
  PLH.arr = PLH.marco = PLH.alin = PLH.agarre = null;
  PLH.bul = [];
  PLH.lado = 1;
  PLH.cirIni = null;
  PLH.conIni = null;
  PLH.modoT = null;
  PLH.ali = PLH.com = false;
  plPedir(null);
  // Sin herramienta, el modo es Seleccionar
  document.querySelectorAll("#editor [data-pl]").forEach(b => b.classList.toggle("on", b.dataset.pl === (h || "sel")));
  plLienzo.classList.toggle("con-herr", !!h);
  plLienzo.classList.toggle("herr-mano", h === "mano");
  plOrden();
  edProps();
  plSobreDibujar();
}
// Indicación de la herramienta, como la línea de comandos de los programas de dibujo
function plOrden(txt) {
  const c = $("plCmdT");
  if (txt !== undefined) c.innerHTML = txt;
  else if (!PLH.h) c.innerHTML = "";
  else {
    const n = PLH.pts.length,
      T = {
        dist: n ? "Designe el segundo punto" : "Designe el primer punto",
        rec: n
          ? "Designe el siguiente punto · <b>Intro</b> o doble clic para terminar"
          : "Designe el primer punto del recorrido",
        obj: "Haga clic en las líneas o curvas para sumar su longitud · clic de nuevo para quitarla",
        escala: n
          ? "Designe el segundo punto de la medida conocida"
          : "Designe el primer punto de una medida conocida (por ejemplo, los extremos de una cota)",
        planta: n ? "Designe la esquina opuesta" : "Designe una esquina de la planta",
        mano: "Arrastre para desplazar el plano · rueda para acercar o alejar",
        zventana: n ? "Designe la esquina opuesta" : "Designe una esquina del rectángulo que quiere ver",
        lamzona: n ? "Designe la esquina opuesta" : "Designe una esquina de lo que va en la lámina",
        pbase: "Clic en la misma esquina de columna o muro en cada piso",
        abert: abOrden(n),
        abprev: abPrevOrden(),
        muro3: m3Orden(n)
      };
    c.innerHTML = dsEsHerr(PLH.h)
      ? dsOrden(PLH.h, n)
      : `<b>${PL_NOMH[PLH.h]}</b> · ${T[PLH.h]}${/pl-k">Esc</.test(T[PLH.h]) ? "" : ' · <span class="pl-k">Esc</span> para salir'}`;
  }
  $("plCmd").hidden = !c.innerHTML;
}
// Pide un dato en la línea de comandos (medida real, nombre de la planta, longitud escrita) y llama a fn con lo
// escrito; con seguir, el texto ya escrito queda y se sigue escribiendo a continuación
function plPedir(etq, val, fn, seguir) {
  const box = $("plCmdIn");
  plPedir.fn = fn || null;
  plPedir.din = !!seguir;
  box.hidden = !etq;
  $("plCmd").hidden = !$("plCmdT").innerHTML && !etq;
  if (!etq) {
    if (document.activeElement === $("plCmdV")) $("plCmdV").blur();
    return;
  }
  $("plCmdL").textContent = etq;
  $("plCmdV").value = val;
  $("plCmdV").inputMode = /medida|longitud|radio/i.test(etq) ? "decimal" : "text";
  const foco = () => {
    $("plCmdV").focus();
    if (seguir) $("plCmdV").setSelectionRange(val.length, val.length);
    else $("plCmdV").select();
  };
  if (seguir) foco();
  else setTimeout(foco, 20);
}
function plAceptarPedido() {
  const fn = plPedir.fn;
  if (fn) fn($("plCmdV").value.trim());
}
$("plCmdOk").addEventListener("click", plAceptarPedido);
$("plCmdV").addEventListener("input", () => (PLH.h === "rep" || PLH.h === "rmur") && plSobreDibujar());
$("plCmdV").addEventListener("keydown", e => {
  if (e.key === "Enter") {
    e.preventDefault();
    plAceptarPedido();
  } else if (e.key === "Escape") {
    // Una longitud escrita se descarta; con otro dato, se sale de la herramienta
    if (plPedir.din) plPedir(null);
    else plHerr(null);
  }
  e.stopPropagation();
});
function plPunto(p) {
  const h = PLH.h;
  // Alinear pisos a mano (js/editor/ambientes/alinear-pisos.js)
  if (h === "pbase") return apsClic(p);
  if (h === "obj") {
    const i = plObjeto(p[0], p[1], (8 * plDpr()) / PLV.s);
    if (i < 0) return plSumaObjetos();
    const k = PLH.sel.indexOf(i);
    if (k >= 0) PLH.sel.splice(k, 1);
    else PLH.sel.push(i);
    return plSumaObjetos();
  }
  if (PLH.med) {
    PLH.pts = [];
    PLH.med = null;
  }
  PLH.pts.push(p);
  const n = PLH.pts.length;
  if (h === "lamzona") {
    if (n < 2) return plOrden();
    const [a, b] = PLH.pts;
    plHerr(null);
    return lamZonaMarcada([Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])]);
  }
  if (h === "zventana") {
    if (n < 2) return plOrden();
    const [a, b] = PLH.pts;
    plHerr(null);
    if (Math.abs(a[0] - b[0]) * PLV.s > 6 && Math.abs(a[1] - b[1]) * PLV.s > 6)
      plVer(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]));
    return;
  }
  if (h === "dist" && n === 2) {
    const [a, b] = PLH.pts,
      l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      ang = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
    PLH.med = true;
    plOrden(
      `<b>Distancia ${plFm(l)} m</b> · ΔX ${plFm(Math.abs(b[0] - a[0]))} m · ΔY ${plFm(Math.abs(b[1] - a[1]))} m · ángulo ${fmt((ang + 360) % 360, 1)}° · clic para medir otra · <span class="pl-k">Esc</span> para salir`
    );
  } else if (h === "escala" && n === 2) {
    const [a, b] = PLH.pts,
      l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (!(l > 0)) {
      PLH.pts = [];
      return plOrden();
    }
    PLH.med = true;
    plOrden(`<b>Comprobar escala</b> · en el dibujo: ${plFm(l)} m`);
    plPedir("Medida real entre los dos puntos (m)", plFm(l), v => {
      const real = parseFloat(v.replace(",", "."));
      if (!(real > 0)) return toast("Escriba la medida real en metros, mayor que cero");
      EPL.f = real / l;
      EPL.de = "manual";
      plHerr(null);
      edCambio();
      toast(`Escala comprobada: 1 unidad del dibujo = ${fmt(EPL.f, EPL.f < 0.01 ? 4 : 3)} m`);
    });
  } else if (h === "planta" && n === 2) {
    const [a, b] = PLH.pts;
    if (Math.abs(a[0] - b[0]) * PLV.s < 8 || Math.abs(a[1] - b[1]) * PLV.s < 8) {
      PLH.pts = [];
      return plOrden();
    }
    PLH.med = true;
    const k = EPL.plantas.length + 1;
    plOrden(`<b>Encuadrar planta</b> · ${plFm(Math.abs(a[0] - b[0]))} × ${plFm(Math.abs(a[1] - b[1]))} m`);
    plPedir("Nombre de la planta", `${ORD(k)} piso`, v => {
      if (!v) return toast("Escriba un nombre para la planta");
      EPL.plantas.push({
        n: v.replace(/[<>]/g, "").slice(0, 60),
        x0: Math.min(a[0], b[0]),
        y0: Math.min(a[1], b[1]),
        x1: Math.max(a[0], b[0]),
        y1: Math.max(a[1], b[1])
      });
      plHerr(null);
      edCambio();
      toast("Planta encuadrada: haga clic en su nombre, en el panel Plantas, para verla");
    });
  } else if (h === "abert" && n === 2) return abPunto(...PLH.pts);
  else if (h === "abprev") return abPrevClic(PLH.pts.pop());
  else if (h === "muro3") return m3Punto(n);
  else plOrden();
  plSobreDibujar();
}
function plSumaObjetos() {
  const L = PLH.sel.reduce((s, i) => s + plLargo(PL_MOD.trazos[i]), 0),
    capas = [...new Set(PLH.sel.map(i => PL_MOD.trazos[i].capa))];
  plOrden(
    PLH.sel.length
      ? `<b>${PLH.sel.length} objeto${PLH.sel.length > 1 ? "s" : ""} · ${plFm(L)} m</b> · capa${capas.length > 1 ? "s" : ""} ${esc(capas.slice(0, 3).join(", "))}${capas.length > 3 ? "…" : ""} · clic en otro para sumarlo · <span class="pl-k">Esc</span> para salir`
      : undefined
  );
  plSobreDibujar();
}
function plTerminarRecorrido() {
  if (PLH.h !== "rec" || PLH.pts.length < 2) return;
  let L = 0;
  for (let i = 1; i < PLH.pts.length; i++)
    L += Math.hypot(PLH.pts[i][0] - PLH.pts[i - 1][0], PLH.pts[i][1] - PLH.pts[i - 1][1]);
  PLH.med = true;
  plOrden(
    `<b>Recorrido ${plFm(L)} m</b> · ${PLH.pts.length - 1} tramo${PLH.pts.length > 2 ? "s" : ""} · clic para medir otro · <span class="pl-k">Esc</span> para salir`
  );
  plSobreDibujar();
}
// Seleccionar: un clic en una línea la elige y muestra sus propiedades; en un lugar vacío, la suelta
// (también con el plano atenuado: el clic que no da en el diseño elige la arquitectura); si no hay línea, un texto
function plSeleccionar(p, suma) {
  // Un clic dentro de las letras de un texto elige el texto; si no, la línea más cercana
  const r = (8 * plDpr()) / PLV.s,
    tx = plTextoEn(p[0], p[1], 0);
  PLH.obj = tx ? -1 : plObjeto(p[0], p[1], r);
  if (!suma) PL_ASEL.clear();
  const n = PLH.obj >= 0 ? PL_MOD.trazos[PLH.obj].e : tx ? tx.e : null;
  if (n !== null) {
    if (suma && PL_ASEL.has(n)) {
      PL_ASEL.delete(n);
      PLH.obj = -1;
    } else PL_ASEL.add(n);
  }
  edProps();
  plSobreDibujar();
}

/* ---------- Panel de propiedades: el objeto seleccionado o, si no hay, el plano ---------- */
const PL_ENT = {
  LINE: "Línea",
  LWPOLYLINE: "Polilínea",
  POLYLINE: "Polilínea",
  ARC: "Arco",
  CIRCLE: "Círculo",
  ELLIPSE: "Elipse",
  SPLINE: "Curva spline",
  LEADER: "Directriz"
};
const PL_VER = {
  AC1009: "R12",
  AC1012: "R13",
  AC1014: "R14",
  AC1015: "2000",
  AC1018: "2004",
  AC1021: "2007",
  AC1024: "2010",
  AC1027: "2013",
  AC1032: "2018"
};
function edProps() {
  // Selección anterior (js/editor/dibujo/seleccion.js)
  if (typeof dsRecordarSel === "function") dsRecordarSel();
  const c = $("edPropC"),
    m = PL_MOD;
  const fila = (k, v) => `<div class="ed-pf"><span>${k}</span><b>${v}</b></div>`;
  if (!m || !EPL) {
    c.innerHTML = `<p class="pl-nota">Abra el plano de arquitectura para ver sus propiedades.</p>`;
    return;
  }
  // Muros y columnas del 3D: la herramienta o lo elegido (js/editor/ambientes/muros-dibujo.js)
  if (PLH.h === "muro3" || (!PLH.h && m3Elegido())) return m3Props(c);
  // Una puerta o ventana elegida (js/editor/ambientes/aberturas-mover.js)
  if (!PLH.h && abProps(c)) return;
  if (PLH.h === "abprev") return abPrevProps(c);
  if (DS_SEL.size && !PLH.h) return dsProps(c);
  // En el 3D: lo que se ve (js/editor/ambientes/planta-3d-nav.js)
  if (typeof P3_ON !== "undefined" && P3_ON && p3Props(c)) return;
  if (PLH.obj < 0 || PLH.h) {
    const oc = new Set(EPL.ocultas),
      capas = Object.keys(m.capas).filter(n => m.capas[n].n > 0);
    c.innerHTML =
      `<div class="ed-pt">Plano de arquitectura</div>` +
      fila("Archivo", `<span title="${esc(EPL.nombre)}">${esc(EPL.nombre)}</span>`) +
      fila(
        "Formato",
        /\.pdf$/i.test(EPL.nombre) ? "PDF (convertido a DXF)" : `DXF · AutoCAD ${PL_VER[m.version] || m.version}`
      ) +
      fila("Tamaño", `${fmt(EPL.kb / 1024, 1)} MB`) +
      fila("Unidad", `${plNomUnidad(EPL.f)}<small>${PL_DE[EPL.de] || ""}</small>`) +
      fila("Capas", `${capas.filter(n => !oc.has(n)).length} visibles de ${capas.length}`) +
      fila("Objetos", m.nEnt.toLocaleString("es-PE")) +
      fila("Bloques", m.nBloques) +
      fila("Plantas", EPL.plantas.length || "—") +
      (PL_BORR.size ? fila("Objetos borrados", PL_BORR.size.toLocaleString("es-PE")) : "") +
      `<p class="pl-nota">Haga clic en una línea del plano para ver sus propiedades. La arquitectura es una referencia: se consulta y se mide, pero no se mueve. Lo que sobre (muebles, textos, achurados) se puede borrar con <span class="pl-k">Supr</span> o <span class="pl-k">Ctrl</span>+<span class="pl-k">X</span>: solo se oculta en la plataforma; el archivo DXF no cambia.</p>` +
      (PL_BORR.size
        ? `<div class="ed-pb"><button type="button" class="btn sec sm" data-pl-rest>Restaurar los borrados</button></div>`
        : "");
    return;
  }
  const t = m.trazos[PLH.obj],
    L = plLargo(t),
    curva = /ARC|CIRCLE|ELLIPSE|SPLINE/.test(t.ent),
    totCapa = m.trazos.filter(x => x.capa === t.capa && x.k === "l").reduce((s, x) => s + plLargo(x), 0);
  c.innerHTML =
    `<div class="ed-pt">${PL_ENT[t.ent] || t.ent}${t.bl ? `<small>en el bloque ${esc(t.bl)}</small>` : ""}</div>` +
    fila("Capa", `<i class="ed-sw" style="background:${plColor(t.col)}"></i>${esc(t.capa)}`) +
    fila("Tipo de línea", t.lt ? esc(t.lt.toLowerCase()) : "continua") +
    fila(t.ent === "CIRCLE" ? "Perímetro" : "Longitud", `${plFm(L)} m`) +
    (t.c && t.p.length >= 6 ? fila("Área", `${fmt(plArea(t) * EPL.f * EPL.f, 2)} m²`) : "") +
    (curva ? "" : fila("Vértices", t.p.length / 2 - (t.c && t.ent !== "LINE" ? 1 : 0))) +
    fila("Cerrado", t.c ? "sí" : "no") +
    fila("Toda la capa", `${plFm(totCapa)} m`) +
    (PL_ASEL.size > 1 ? fila("Elegidos", `${PL_ASEL.size} objetos`) : "") +
    `<p class="pl-nota ed-bloq"><b>No se mueve:</b> la arquitectura es una referencia del plano del arquitecto. Se puede borrar${t.bl ? " (el bloque completo)" : ""}; el archivo DXF no cambia.</p>` +
    `<div class="ed-pb"><button type="button" class="btn sec sm" data-pl-oc="${esc(t.capa)}">Ocultar la capa</button><button type="button" class="btn sec sm ed-del" data-pl-del title="Supr o Ctrl+X">Borrar</button></div>`;
}
// Borra lo elegido, del diseño y de la arquitectura, en un solo paso de deshacer; con cortar, lo del diseño queda
// copiado para pegarlo con Ctrl+V
function edBorrar(cortar) {
  const sel = dsD() ? dsSel().filter(dsEditable) : [],
    na = PL_ASEL.size;
  if (!sel.length && !na) return toast("Elija primero lo que quiere borrar");
  if (sel.length) {
    if (cortar) DS_PORTA = sel.map(el => JSON.parse(JSON.stringify(el)));
    const ids = new Set(sel.map(el => el.id));
    dsD().els = dsD().els.filter(el => !ids.has(el.id));
    DS_SEL.clear();
  }
  if (na) {
    EPL.borr = [...new Set([...(EPL.borr || []), ...PL_ASEL])].sort((a, b) => a - b);
    PL_ASEL.clear();
    PLH.obj = -1;
    plPreparar();
  }
  edCambio();
  const s = n => (n > 1 ? "s" : ""),
    partes = [];
  if (sel.length) partes.push(`${sel.length} elemento${s(sel.length)} del diseño`);
  if (na) partes.push(`${na} objeto${s(na)} de la arquitectura`);
  toast(
    `${partes.join(" y ")}: ${cortar && sel.length ? "cortado" : "borrado"}${s(sel.length + na)} · Ctrl+Z para deshacer${cortar && sel.length ? " · Ctrl+V para pegar" : ""}`
  );
}
$("edPropC").addEventListener("click", e => {
  if (e.target.closest("[data-pl-del]")) return edBorrar(false);
  if (e.target.closest("[data-pl-rest]")) {
    const n = (EPL.borr || []).length;
    delete EPL.borr;
    plPreparar();
    edCambio();
    return toast(`${n} objeto${n > 1 ? "s" : ""} de la arquitectura restaurado${n > 1 ? "s" : ""}`);
  }
  const b = e.target.closest("[data-pl-oc]");
  if (!b) return;
  EPL.ocultas = [...new Set([...EPL.ocultas, b.dataset.plOc])];
  PLH.obj = -1;
  plPreparar();
  edCambio();
});
