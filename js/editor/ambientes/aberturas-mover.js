/* PUERTAS Y VENTANAS: ELEGIR, MOVER Y CAMBIAR EL ANCHO EN EL PLANO (editor de diseño)
   Un clic en la marca de una puerta o ventana (js/editor/ambientes/aberturas.js) la elige: su ficha va al panel
   Propiedades y se ven sus cuadraditos. Arrastrar la marca, o el cuadradito del medio, la mueve: cerca de una línea
   de muro del plano se acomoda a ella (su centro sobre la línea y su dirección la del muro; con Mayús, libre). Los
   cuadraditos de los extremos cambian el ancho a lo largo de la abertura, con el otro extremo fijo. Al soltar, si
   quedó encima de otra, vuelve a donde estaba. Doble clic: la ventana «Muros, puertas y ventanas del 3D» con todas
   sus medidas; Supr la borra y Esc la suelta. Todo se deshace con Ctrl+Z. Solo para la vista 3D: el plano y el
   cálculo no cambian. */
// La abertura elegida en el plano (sin herramienta y con la ventana cerrada)
const abElegida = () => (!PLH.h && AB.sel && $("abDlg").hidden && abLista().find(q => q.id === AB.sel)) || null;
function abElegir(id) {
  AB.sel = id || null;
  if (id && typeof DS_SEL !== "undefined") DS_SEL.clear();
  edProps();
  plSobreDibujar();
}
// Cuadraditos: los dos extremos (ancho) y el medio (mover)
const abAgarres = o => [
  { t: "a", p: [o.x0, o.y0] },
  { t: "b", p: [o.x1, o.y1] },
  { t: "c", p: [(o.x0 + o.x1) / 2, (o.y0 + o.y1) / 2] }
];
// Arrastre de la abertura o desde su cuadradito t, empezado en el punto p (dibujo)
const abArrastre = (o, t, p) => ({
  o,
  t,
  orig: { x0: o.x0, y0: o.y0, x1: o.x1, y1: o.y1 },
  off: [p[0] - (o.x0 + o.x1) / 2, p[1] - (o.y0 + o.y1) / 2],
  mov: false
});
// El cuadradito bajo el cursor (X, Y en el lienzo), de la abertura elegida
function abAgarreEn(X, Y) {
  const o = abElegida();
  if (!o) return null;
  const r = 7 * plDpr(),
    ag = abAgarres(o).find(g => {
      const [x, y] = plAPant(g.p[0], g.p[1]);
      return Math.hypot(x - X, y - Y) <= r;
    });
  return ag ? abArrastre(o, ag.t, ag.p) : null;
}
// Arrastre hasta p (dibujo), desde como estaba al empezar; libre (Mayús): sin acomodarse al muro ni engancharse
function abAgarreMover(ag, p, libre) {
  const o = ag.o,
    v = ag.orig,
    f = EPL.f || 1,
    A = [v.x0, v.y0],
    B = [v.x1, v.y1],
    L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1,
    d = [(B[0] - A[0]) / L, (B[1] - A[1]) / L],
    min = 0.2 / f;
  if (ag.t === "a" || ag.t === "b") {
    // El extremo se mueve a lo largo de la abertura (se engancha a las esquinas del plano); el otro queda fijo
    const e = !libre && plEnganche(p[0], p[1]),
      q = e ? [e[0], e[1]] : p;
    if (ag.t === "b") {
      const t = Math.max((q[0] - A[0]) * d[0] + (q[1] - A[1]) * d[1], min);
      Object.assign(o, { x1: A[0] + d[0] * t, y1: A[1] + d[1] * t });
    } else {
      const t = Math.max((B[0] - q[0]) * d[0] + (B[1] - q[1]) * d[1], min);
      Object.assign(o, { x0: B[0] - d[0] * t, y0: B[1] - d[1] * t });
    }
  } else {
    // Se mueve entera, con el mismo ancho; cerca de una línea de muro, sobre ella y en su dirección
    let c = [p[0] - ag.off[0], p[1] - ag.off[1]],
      u = d;
    const s = !libre && plSegCercano(c[0], c[1], (26 * plDpr()) / PLV.s, true);
    if (s) {
      const l = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]);
      if (l > 0) {
        u = [(s.b[0] - s.a[0]) / l, (s.b[1] - s.a[1]) / l];
        // El mismo sentido que tenía: la hoja sigue abriendo hacia el mismo lado
        if (u[0] * d[0] + u[1] * d[1] < 0) u = [-u[0], -u[1]];
        c = s.p;
      }
    }
    const h = L / 2;
    Object.assign(o, { x0: c[0] - u[0] * h, y0: c[1] - u[1] * h, x1: c[0] + u[0] * h, y1: c[1] + u[1] * h });
  }
  const m = abMed(o.t);
  $("plXY").textContent = `${m.c} · ancho ${fmt(abAncho(o), 2)} m`;
  plSobreDibujar();
}
// Al soltar: queda (con deshacer), o vuelve a donde estaba si quedó encima de otra
function abAgarreSoltar(ag) {
  if (!ag.mov) return plSobreDibujar();
  const o = ag.o,
    q = abSolapa(
      [o.x0, o.y0],
      [o.x1, o.y1],
      abLista().filter(x => x !== o)
    );
  if (q) {
    Object.assign(o, ag.orig);
    toast(`Ahí ya hay una ${abMed(q.t).n.toLowerCase()}: vuelve a donde estaba`);
    return plSobreDibujar();
  }
  edCambio();
  edProps();
  plSobreDibujar();
}
// Los cuadraditos de la elegida (el del medio, más chico)
function abAgarresDib(g, d) {
  const o = abElegida();
  if (!o) return;
  g.save();
  g.setLineDash([]);
  g.lineWidth = 1.5 * d;
  abAgarres(o).forEach(({ t, p }) => {
    const [X, Y] = plAPant(p[0], p[1]),
      s = (t === "c" ? 6 : 7) * d;
    g.fillStyle = PL_OSCURO ? "#111922" : "#fff";
    g.fillRect(X - s / 2, Y - s / 2, s, s);
    g.strokeStyle = PL_OSCURO ? "#6ecdc8" : "#0f5f5b";
    g.strokeRect(X - s / 2, Y - s / 2, s, s);
  });
  g.restore();
}
/* ---------- Ficha en Propiedades ---------- */
function abProps(c) {
  const o = abElegida();
  if (!o) return false;
  const m = abMed(o.t),
    alto = abAlto(o),
    campo = (k, h) => `<label class="ed-pf ed-pc"><span>${k}</span>${h}</label>`,
    num = (k, v, ph) =>
      `<input type="number" step="0.05" min="${k === "w" ? 0.2 : 0}" data-abp="${k}" value="${v}"${ph ? ` placeholder="${ph}" title="Vacío: ${ph}"` : ""}>`,
    btn = (k, t, tit) => `<button type="button" class="btn sec sm" data-abp="${k}" title="${tit}">${t}</button>`;
  c.innerHTML =
    `<div class="ed-pt">${esc(m.n)}<small>Solo para la vista 3D: el plano y el cálculo no cambian</small></div>` +
    campo(
      "Tipo",
      `<select data-abp="t">${Object.entries(AB_TIPOS)
        .map(([k, v]) => `<option value="${k}"${k === o.t ? " selected" : ""}>${esc(v.n)}</option>`)
        .join("")}</select>`
    ) +
    campo("Ancho (m)", num("w", abNum(abAncho(o)))) +
    campo("Alto (m)", num("h", alto > 0 ? abNum(alto) : "", "hasta el techo")) +
    campo("Alféizar (m)", num("z", abNum(abAlf(o)))) +
    campo("Encima", abEncSel('data-abp="enc"', abEnc(o))) +
    (abHoja(o.t)
      ? campo("Hoja", abMatSel('data-abp="mat"', abMat(o))) +
        `<div class="ed-pb">${btn("voltear", "Voltear la hoja", "La hoja abre hacia el otro lado del muro")}${o.t !== "p2" ? btn("bisagra", "Bisagra al otro lado", "La bisagra al otro extremo de la puerta") : ""}</div>`
      : "") +
    `<p class="pl-nota">Arrástrela para moverla: cerca de un muro se acomoda a él (con <span class="pl-k">Mayús</span>, libre). Los cuadraditos de los extremos cambian el ancho. Doble clic: todas sus medidas.</p>` +
    `<div class="ed-pb">${Number.isFinite(o.h) || Number.isFinite(o.z) || o.enc ? btn("tipo", "Medidas del tipo", `Alto ${abNum(m.h) || "hasta el techo"} y alféizar ${abNum(m.z)} m`) : ""}${btn("ventana", "Más…", "La ventana de puertas y ventanas, con su alzado y las de su tipo")}<button type="button" class="btn sec sm ed-del" data-abp="borrar">Borrar</button></div>`;
  return true;
}
$("edPropC").addEventListener("click", e => {
  const b = e.target.closest("[data-abp]");
  if (!b || b.tagName === "INPUT" || b.tagName === "SELECT" || !abElegida()) return;
  const k = b.dataset.abp;
  if (k === "ventana") return abAbrir(AB.sel);
  abCambiar(AB.sel, k);
});
$("edPropC").addEventListener("change", e => {
  const t = e.target;
  if (t.dataset.abp && abElegida()) abCambiar(AB.sel, t.dataset.abp, t.value);
});
