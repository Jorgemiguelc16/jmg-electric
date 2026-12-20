/* DISEÑO AVANZADO · REPARTIR, LIENZO Y PASOS DEL DISEÑO
   Repartir artefactos en un ambiente o a lo largo de un muro, bloque que se va a colocar y comparación con una
   versión, y pasos del diseño con el cálculo en vivo.
   Antes era parte de js/diseno-avanzado.js (hasta la v3.2); se dividió por tema sin cambiar el código. Los archivos del editor comparten variables y se
   cargan en orden desde index.html (ver GUIA-DEL-CODIGO.md). */
/* ---------- Repartir en un ambiente y a lo largo de un muro ----------
   Repartir: dos esquinas del ambiente y filas × columnas (se propone una cantidad con unos 2.5 m entre artefactos,
   criterio editable al escribir); cada artefacto queda en el centro de su parte del ambiente.
   A lo largo del muro: inicio y fin sobre el muro, un clic del lado del ambiente y la cantidad (o «c/3» para cada
   3 m); los de pared se encajan y giran contra el muro. El símbolo: el elegido o el último usado (B cambia). */
function dpIniciarRep(h, k) {
  plHerr(h);
  PLH.repK =
    k ||
    (dsSel()[0] && dsSel()[0].t === "sim" ? dsSel()[0].k : null) ||
    biRecientes()[0] ||
    (h === "rep" ? "luz" : "toma");
  DS_SEL.clear();
  plOrden();
}
function dpOrdenRep(h, n) {
  const c = DS_CAT[PLH.repK] || DS_CAT.luz,
    t =
      h === "rep"
        ? n
          ? "Esquina opuesta del ambiente"
          : "Una esquina del ambiente"
        : n === 0
          ? "Inicio sobre el muro"
          : n === 1
            ? "Fin sobre el muro"
            : "Clic del lado del ambiente";
  return `<b>${h === "rep" ? "Repartir en ambiente" : "A lo largo del muro"}</b> · ${esc(c.n)} · ${t} · <span class="pl-k">B</span> cambia el símbolo · <span class="pl-k">Esc</span> salir`;
}
// Posiciones (y giros) de los artefactos que se van a colocar
function dpPosRep(nf, nc) {
  const P = PLH.pts,
    k = PLH.repK,
    out = [];
  if (PLH.h === "rep") {
    const [a, b] = P,
      x0 = Math.min(a[0], b[0]),
      y0 = Math.min(a[1], b[1]),
      w = Math.abs(b[0] - a[0]),
      hh = Math.abs(b[1] - a[1]);
    for (let i = 0; i < nf; i++)
      for (let j = 0; j < nc; j++)
        out.push({ x: x0 + ((j + 0.5) * w) / nc, y: y0 + hh - ((i + 0.5) * hh) / nf, r: PLH.rot || 0 });
    return out;
  }
  const [a, b, lado] = P,
    dx = b[0] - a[0],
    dy = b[1] - a[1],
    L = Math.hypot(dx, dy) || 1,
    // Del muro hacia el ambiente: el lado del tercer clic
    s = Math.sign((lado[1] - a[1]) * dx - (lado[0] - a[0]) * dy) || 1,
    nx = (-dy / L) * s,
    ny = (dx / L) * s,
    vA = DSU.alinear;
  DSU.alinear = true;
  for (let i = 0; i < nf; i++) {
    const t = (i + 0.5) / nf,
      p = [a[0] + dx * t + (nx * 0.05) / EPL.f, a[1] + dy * t + (ny * 0.05) / EPL.f],
      al = DS_CAT[k] && DS_CAT[k].m ? dsAlinear(k, p) : null;
    out.push(
      al
        ? { x: al.x, y: al.y, r: al.r }
        : { x: p[0], y: p[1], r: Math.round(((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360) }
    );
  }
  DSU.alinear = vA;
  return out;
}
function dpPuntoRep(p) {
  PLH.pts.push(p);
  const h = PLH.h,
    n = PLH.pts.length;
  if (h === "rep" && n === 2) {
    const [a, b] = PLH.pts,
      w = Math.abs(b[0] - a[0]) * EPL.f,
      hh = Math.abs(b[1] - a[1]) * EPL.f;
    if (w * PLV.s < 0.01 || hh * PLV.s < 0.01) {
      PLH.pts = [];
      return plOrden();
    }
    const nc = Math.max(1, Math.round(w / 2.5)),
      nf = Math.max(1, Math.round(hh / 2.5));
    PLH.repN = [nf, nc];
    plOrden(`<b>Repartir en ambiente</b> · ${fmt(w, 2)} × ${fmt(hh, 2)} m`);
    return plPedir("Filas × columnas (criterio: cada 2.5 m)", `${nf}x${nc}`, v => {
      const m = /^\s*(\d+)\s*[x×*]\s*(\d+)\s*$/i.exec(String(v)) || /^\s*(\d+)\s*$/.exec(String(v));
      plPedir(null);
      if (!m) return toast("Escriba filas × columnas, por ejemplo 2x3");
      const f = Math.min(30, Math.max(1, +m[1])),
        c = Math.min(30, Math.max(1, m[2] ? +m[2] : 1));
      dpColocarRep(dpPosRep(f, c));
    });
  }
  if (h === "rmur" && n === 3) {
    const [a, b] = PLH.pts,
      L = Math.hypot(b[0] - a[0], b[1] - a[1]) * EPL.f;
    if (L < 0.05) {
      PLH.pts = [];
      return plOrden();
    }
    const nd = Math.max(1, Math.round(L / 3));
    PLH.repN = [nd, 1];
    plOrden(`<b>A lo largo del muro</b> · ${fmt(L, 2)} m`);
    return plPedir("Cantidad (o c/3 para uno cada 3 m)", String(nd), v => {
      const s = String(v).trim().replace(",", "."),
        m = /^c\s*\/\s*([\d.]+)$/i.exec(s),
        q = m ? Math.max(1, Math.round(L / Math.max(0.2, parseFloat(m[1])))) : parseInt(s, 10);
      plPedir(null);
      if (!(q >= 1)) return toast("Escriba la cantidad (por ejemplo 4) o la separación (por ejemplo c/3)");
      dpColocarRep(dpPosRep(Math.min(100, q), 1));
    });
  }
  plOrden();
  plSobreDibujar();
}
function dpColocarRep(pos) {
  const k = PLH.repK,
    c = DS_CAT[k];
  if (!c) return;
  const capa = DS_SIS[c.s].capa;
  dsCapa(capa);
  DS_SEL.clear();
  pos.forEach(p => DS_SEL.add(dsAgregar({ t: "sim", k, x: p.x, y: p.y, r: p.r || 0, capa, ...eqIniciales(k) }).id));
  PLH.pts = [];
  PLH.repN = null;
  edCambio();
  plOrden();
  toast(`${pos.length} × ${c.n.toLowerCase()} colocados · siga con otro ambiente o Esc para terminar`);
}
// Vista previa: el rectángulo o la línea del muro, y los artefactos donde quedarían
function dpSobreRep(g, q, d) {
  const h = PLH.h;
  if ((h !== "rep" && h !== "rmur") || !q || !PLH.pts.length || !DS_CAT[PLH.repK]) return;
  const gv = PL_OSCURO ? "#8fc1f0" : "#1f6fd6",
    P = PLH.pts;
  g.save();
  g.strokeStyle = gv;
  g.lineWidth = 1.2 * d;
  g.setLineDash([6 * d, 4 * d]);
  const pts = [...P, ...(P.length < (h === "rep" ? 2 : 3) ? [q] : [])],
    [a, b] = [plAPant(...pts[0]), pts[1] ? plAPant(...pts[1]) : null];
  if (h === "rep" && b) g.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
  if (h === "rmur" && b) {
    g.beginPath();
    g.moveTo(...a);
    g.lineTo(...b);
    g.stroke();
  }
  g.setLineDash([]);
  // Fantasmas con la cantidad propuesta (o la que se está escribiendo)
  const tmp = PLH.pts;
  if (pts.length >= (h === "rep" ? 2 : 3)) {
    PLH.pts = pts;
    let nf, nc;
    if (h === "rep") {
      const w = Math.abs(pts[1][0] - pts[0][0]) * EPL.f,
        hh = Math.abs(pts[1][1] - pts[0][1]) * EPL.f;
      [nf, nc] = PLH.repN || [Math.max(1, Math.round(hh / 2.5)), Math.max(1, Math.round(w / 2.5))];
      const m = !$("plCmdIn").hidden && /^\s*(\d+)\s*[x×*]\s*(\d+)\s*$/i.exec($("plCmdV").value);
      if (m) [nf, nc] = [Math.min(30, +m[1]), Math.min(30, +m[2])];
    } else {
      const L = Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]) * EPL.f,
        v = !$("plCmdIn").hidden ? $("plCmdV").value.trim() : "",
        m = /^c\s*\/\s*([\d.]+)$/i.exec(v.replace(",", "."));
      nf = m
        ? Math.max(1, Math.round(L / Math.max(0.2, parseFloat(m[1]))))
        : parseInt(v, 10) || (PLH.repN ? PLH.repN[0] : Math.max(1, Math.round(L / 3)));
      nc = 1;
    }
    g.globalAlpha = 0.5;
    dpPosRep(Math.min(100, nf), nc).forEach(p => {
      const [X, Y] = plAPant(p.x, p.y);
      dsDibSim(g, PLH.repK, X, Y, ((p.r || 0) * Math.PI) / 180, dsUk(PLH.repK) * PLV.s, gv, null, plDpr());
    });
  }
  PLH.pts = tmp;
  g.restore();
}

/* ---------- Lienzo superior: bloque que se va a colocar y comparación con una versión ---------- */
function dpSobre(g, q, d) {
  dpSobreRep(g, q, d);
  // Vista previa de Colocar luminarias (js/editor/ambientes/luminarias-auto.js)
  if (typeof lcSobre === "function") lcSobre(g, d);
  // y de Ajustar distribución (js/editor/ambientes/distribucion-ventana.js)
  if (typeof adSobre === "function") adSobre(g, d);
  // y las conmutaciones (js/editor/ambientes/conmutaciones.js)
  if (typeof cmSobre === "function") cmSobre(g, d);
  // y de Colocar tomacorrientes (js/editor/ambientes/tomacorrientes-auto.js)
  if (typeof ctSobre === "function") ctSobre(g, d);
  if (typeof itSobre === "function") itSobre(g, d);
  if (typeof acSobre === "function") acSobre(g, d);
  if (typeof tuSobre === "function") tuSobre(g, d);
  // Medida de cada lado del área elegida (js/editor/ambientes/area-piso.js)
  if (typeof apSobre === "function") apSobre(g, d);
  const gv = PL_OSCURO ? "#8fc1f0" : "#1f6fd6";
  if (PLH.h === "blq" && PLH.blq && q) {
    g.save();
    g.globalAlpha = 0.5;
    g.strokeStyle = gv;
    g.lineWidth = 1.2 * d;
    PLH.blq.els.forEach(el =>
      dsFantasma(
        g,
        el,
        o => {
          dpEscalar(o, 1 / EPL.f);
          dsTrasladar(o, q[0], q[1]);
        },
        gv
      )
    );
    g.restore();
  }
  if (!DP_COMP || !dsD()) return;
  g.save();
  g.lineWidth = 6 * d;
  g.lineCap = g.lineJoin = "round";
  const halo = (el, col) => {
    g.strokeStyle = col;
    if (el.t === "sim")
      dsDibSim(
        g,
        el.k,
        ...plAPant(el.x, el.y),
        ((el.r || 0) * Math.PI) / 180,
        dsUk(el.k) * PLV.s,
        col,
        null,
        6 * d,
        el.dt
      );
    else {
      const b = dsBBox(el),
        [x0, y0] = plAPant(b[0], b[3]),
        [x1, y1] = plAPant(b[2], b[1]);
      if (el.t === "txt" || el.t === "ley") g.strokeRect(x0 - 3 * d, y0 - 3 * d, x1 - x0 + 6 * d, y1 - y0 + 6 * d);
      else {
        g.beginPath();
        dsLineas(el).forEach(p => plRuta(g, p, false));
        g.stroke();
      }
    }
  };
  g.globalAlpha = 0.4;
  dsD().els.forEach(el => {
    if (DP_COMP.add.has(el.id)) halo(el, "#2e9e4f");
    else if (DP_COMP.cam.has(el.id)) halo(el, "#e8890c");
  });
  g.globalAlpha = 0.75;
  g.setLineDash([6 * d, 4 * d]);
  g.lineWidth = 1.5 * d;
  g.strokeStyle = "#d32f2f";
  DP_COMP.quit.forEach(el => dsFantasma(g, el, () => {}, "#d32f2f"));
  g.restore();
  g.font = `600 ${11 * d}px "IBM Plex Sans", Arial, sans-serif`;
  plEtiqueta(
    g,
    `Comparando con «${DP_COMP.n}» · ${DP_COMP.add.size} agregados · ${DP_COMP.cam.size} cambiados · ${DP_COMP.quit.length} quitados · Esc para salir`,
    12 * d,
    plH() - 34 * d,
    "#14304f",
    "left",
    "top"
  );
}

/* ---------- Pasos del diseño y cálculo en vivo ----------
   Los pasos del diseño (ED_PASOS y su estado, edPasosEstado) y su panel están en js/editor/revision/pasos-diseno.js;
   aquí, la pestaña Revisión de la cinta, el avance en la barra de estado y el cálculo del proyecto (#edVivo, que se
   muestra en el último paso), que se actualiza con el autoguardado del diseño. */
// Pestaña Revisión de la cinta: la revisión y el cálculo; el panel de los pasos y su resumen en la barra de estado
function edRevCinta(E) {
  const r = LAST,
    hechos = ED_PASOS.filter(([k]) => E[k].st === "ok").length,
    pend = ED_PASOS.filter(([k]) => E[k].st === "av").length,
    svg = k =>
      `<svg viewBox="0 0 24 24" fill="none" stroke="#14304f" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${ED_PASO_ICO[k]}</svg>`;
  const n = E.rev.n || { sg: 0, av: 0, nt: 0 },
    fila = (cl, t, v) =>
      `<button type="button" class="rs rev-c ${cl}${v ? "" : " cero"}" data-paso="rev"><b>${v}</b>${t}</button>`;
  let calc;
  if (PROY.calPlano !== "1")
    calc = `<div class="col rev-calc"><span class="rev-dato">Se calcula con los <b>datos escritos</b></span><button type="button" class="rs" data-vivo="calplano">Calcular con el diseño</button></div>`;
  else if (!r)
    calc = `<div class="col rev-calc"><span class="rev-dato pend">Faltan datos para calcular</span><button type="button" class="rs" data-vivo="datos">Escribir los datos que faltan</button></div>`;
  else {
    const ok = r.alims.every(a => a.ok) && r.circ.every(q => q.ok),
      { md, dv } = vivoDatos(r);
    calc = `<div class="col rev-calc"><span class="rev-dato">Máxima demanda ${md === null ? '<b class="w">pendiente</b>' : `<b>${fmt(md / 1000, 2)} kW</b>`}</span><span class="rev-dato">ΔV máxima ${dv === null ? '<b class="w">pendiente</b>' : `<b${dv > DV_TOT ? ' class="bad"' : ""}>${fmt(dv, 2)} %</b>`}</span><span class="rev-dato">Estado ${r.prelim ? `<b class="w" title="Calculado con lo que el diseño tiene; faltan ${r.prelim.length} datos">Preliminar</b>` : `<b class="${ok ? "ok" : "bad"}">${ok ? "Conforme" : "Revisar"}</b>`}</span></div>`;
  }
  $("edRevRib").innerHTML =
    `<div class="rgrp"><div class="gi"><button type="button" class="rb" data-paso="rev" title="Lista de observaciones del diseño, con «Ver» para cada una">${svg("rev")}<span>Revisar<br>diseño</span></button><div class="col">${fila("seg", "de seguridad", n.sg)}${fila("av", n.av === 1 ? "aviso" : "avisos", n.av)}${fila("nt", n.nt === 1 ? "nota" : "notas", n.nt)}</div></div><div class="gl">Revisión</div></div>` +
    `<div class="rgrp last"><div class="gi"><button type="button" class="rb" data-paso="res" title="Guarda el diseño y muestra los resultados del proyecto">${svg("res")}<span>Ver<br>resultados</span></button>${calc}</div><div class="gl">Cálculo</div></div>`;
  // Número en la pestaña y resumen en la barra de estado
  const obs = n.sg + n.av;
  $("edRevN").textContent = obs ? String(obs) : "";
  $("edRevN").className = "tb-n" + (n.sg ? " seg" : "");
  const av = $("edAvance");
  av.hidden = false;
  av.className = "ed-avance" + (n.sg ? " seg" : pend || obs ? " av" : hechos === ED_PASOS.length ? " ok" : "");
  av.textContent = `Diseño ${hechos}/${ED_PASOS.length}${n.sg ? ` · ${n.sg} de seguridad` : ""}${n.av ? ` · ${n.av} aviso${n.av > 1 ? "s" : ""}` : ""}`;
}
// Cómo sale del plano cada dato que falta (si no, se escribe en el proyecto)
const ED_PISTA = {
  area: "márquela con las áreas del plano (Dibujo › Área) o escríbala",
  Lalim: "dibuje el medidor y la tubería alimentador hasta el TG",
  Lgen: "dibuje el medidor y la tubería alimentador hasta el TG",
  Lbm: "dibuje la tubería alimentador del TG al banco"
};
const edPistaLi = x => `<li>${esc(x.l)}${ED_PISTA[x.id] ? `<small>${ED_PISTA[x.id]}</small>` : ""}</li>`;
function edVivo() {
  if (!ED.abierto) return;
  const E = edPasosEstado();
  edRevCinta(E);
  cdPintar(E);
  // Cálculo en vivo
  const r = LAST,
    v = $("edVivo");
  if (PROY.calPlano !== "1") {
    $("edVivoE").textContent = "Con datos escritos";
    v.innerHTML = `<p>El proyecto se calcula con los <b>datos escritos</b>; el diseño no cambia el cálculo.</p><button type="button" class="vw-btn def" data-vivo="calplano">Calcular con el diseño</button>`;
    return;
  }
  if (!r) {
    const F = faltantes(estado());
    $("edVivoE").textContent = F.length ? `${F.length} dato${F.length > 1 ? "s" : ""} por escribir` : "Faltan datos";
    v.innerHTML = `<p class="pend">Para calcular falta:</p><ul>${F.slice(0, 5)
      .map(edPistaLi)
      .join(
        ""
      )}${F.length > 5 ? `<li>y ${F.length - 5} más</li>` : ""}</ul><p class="nota">Dibuje los tableros con sus circuitos, las salidas y las tuberías: el cálculo los toma del plano.</p><button type="button" class="vw-btn" data-vivo="datos">Escribir los datos que faltan</button>`;
    return;
  }
  const ok = r.alims.every(a => a.ok) && r.circ.every(q => q.ok),
    { md, a0, dv } = vivoDatos(r),
    PD = r.pend,
    pend = '<span class="w">pendiente</span>',
    // Circuitos: los ya calculados y, de ellos, los que no cumplen
    cs = r.circ.filter(q => !(PD && PD.circ.has(q.key))),
    malos = cs.filter(q => !q.ok && !(PD && PD.cdv.has(q.key))).length;
  // Preliminar: calculado con lo que hay; debajo, lo que falta
  const F = r.prelim || [];
  $("edVivoE").innerHTML = F.length
    ? `<b class="w">Preliminar · ${F.length} pendiente${F.length > 1 ? "s" : ""}</b>`
    : `<b class="${ok ? "ok" : "bad"}">${ok ? "Conforme" : "Revisar"}</b>`;
  v.innerHTML =
    (F.length
      ? `<p class="nota">Calculado con lo que el diseño tiene hasta ahora; los valores cambian al completar:</p><ul>${F.slice(
          0,
          4
        )
          .map(edPistaLi)
          .join("")}${F.length > 4 ? `<li>y ${F.length - 4} más</li>` : ""}</ul>`
      : "") +
    `<dl><dt>Máxima demanda</dt><dd>${md === null ? pend : `${fmt(md / 1000, 2)} kW`}</dd>` +
    `<dt>Alimentador</dt><dd>${a0 ? `${a0.s.n}-1×${a0.S} mm² · ${a0.s.tri ? 3 : 2}×${a0.itm} A` : pend}</dd>` +
    `<dt>ΔV máxima</dt><dd${dv > DV_TOT ? ' class="bad"' : ""}>${dv === null ? pend : `${fmt(dv, 2)} %`}</dd>` +
    `<dt>Circuitos</dt><dd>${cs.length}${cs.length < r.circ.length ? ` de ${r.circ.length}` : ""}${malos ? ` · ${malos} por revisar` : ""}</dd></dl>` +
    `<button type="button" class="vw-btn" data-vivo="res">Ver resultados completos</button>` +
    (F.length ? `<button type="button" class="vw-btn" data-vivo="datos">Escribir los datos que faltan</button>` : "");
}
$("edRevRib").addEventListener("click", e => {
  const vv = e.target.closest("[data-vivo]");
  if (vv) return edVivoAccion(vv.dataset.vivo);
  const b = e.target.closest("[data-paso]");
  if (!b) return;
  const k = b.dataset.paso;
  if (k === "rev") return revAbrir();
  if (k === "res") edIrResultados();
});
$("edVivo").addEventListener("click", e => {
  const b = e.target.closest("[data-vivo]");
  if (b) edVivoAccion(b.dataset.vivo);
});
$("edAvance").addEventListener("click", () => cdMostrar());
// Secciones del panel izquierdo: cada una se muestra u oculta con su título (se recuerda en este navegador)
const ED_SECK = "jmg-electric-editor-secciones";
function edSecciones() {
  let o = {};
  try {
    o = JSON.parse(localStorage.getItem(ED_SECK) || "{}") || {};
  } catch (e) {}
  document.querySelectorAll("#plLado [data-sec]").forEach(s => {
    const cerrada = !!o[s.dataset.sec];
    s.classList.toggle("cerrada", cerrada);
    s.querySelector("[data-sectg]").setAttribute("aria-expanded", String(!cerrada));
  });
}
$("plLado").addEventListener("click", e => {
  const b = e.target.closest("[data-sectg]");
  if (!b) return;
  let o = {};
  try {
    o = JSON.parse(localStorage.getItem(ED_SECK) || "{}") || {};
  } catch (er) {}
  o[b.dataset.sectg] = !o[b.dataset.sectg];
  try {
    localStorage.setItem(ED_SECK, JSON.stringify(o));
  } catch (er) {}
  edSecciones();
});
edSecciones();
function edVivoAccion(a) {
  const b = { dataset: { vivo: a } };
  if (b.dataset.vivo === "calplano") {
    ponerDato("calPlano", "1");
    $("calPlano").dispatchEvent(new Event("change", { bubbles: true }));
    calcularAhora();
    edVivo();
    return toast("El proyecto se calcula con el diseño del plano");
  }
  if (b.dataset.vivo === "res") edIrResultados();
  // Los datos que el plano no da: el proyecto, con el primero que falta resaltado
  if (b.dataset.vivo === "datos") {
    edAplicar();
    edCerrar();
    const F = faltantes();
    if (F.length) document.querySelector(`[data-foco="${F[0].id}"]`)?.click();
  }
}
// Guarda el diseño, cierra el editor y muestra los resultados del proyecto
function edIrResultados() {
  edAplicar();
  edCerrar();
  document.querySelector('#ws [data-tab-r="resultados"]')?.click();
}
