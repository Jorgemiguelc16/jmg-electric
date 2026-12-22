/* PUERTAS Y VENTANAS: PROTECCIONES AL MARCARLAS Y AL TOMARLAS DEL PLANO (editor de diseño)
   - Ninguna abertura encima de otra: ni al marcarla a mano (abPunto) ni al tomarla del plano (abSolapa).
   - «Tomar del plano» primero muestra lo encontrado (herramienta «abprev»): las puertas en verde y las ventanas en
     azul, con su lista en Propiedades; un clic en una la quita o la vuelve a incluir; Intro o «Agregar» agrega las
     elegidas y Esc cancela. Las ventanas de una capa que también tiene puertas (marcos y hojas parecen ventanas)
     empiezan sin elegir.
   - Mientras la herramienta de marcar está encendida, un letrero junto al cursor dice qué se marca.
   La detección está en js/editor/ambientes/aberturas.js. Solo para la vista 3D: no cambia el diseño ni el cálculo. */
// Extremos de una abertura marcada (x0…y1) o encontrada en el plano (a, b)
const abExt = q =>
  q.a
    ? [q.a, q.b]
    : [
        [q.x0, q.y0],
        [q.x1, q.y1]
      ];
/* La abertura de L que se encima con la de a a b: casi en la misma línea (a menos de 0.35 m) y compartiendo más de
   5 cm de largo; o null */
function abSolapa(a, b, L = abLista()) {
  const f = EPL.f || 1,
    l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (!(l > 0)) return null;
  const d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l],
    tol = 0.35 / f,
    min = 0.05 / f,
    cr = p => Math.abs(d[0] * (p[1] - a[1]) - d[1] * (p[0] - a[0])),
    pr = p => d[0] * (p[0] - a[0]) + d[1] * (p[1] - a[1]);
  return (
    L.find(q => {
      const [qa, qb] = abExt(q);
      if (cr(qa) > tol || cr(qb) > tol) return false;
      const t0 = pr(qa),
        t1 = pr(qb);
      return Math.min(Math.max(t0, t1), l) - Math.max(Math.min(t0, t1), 0) > min;
    }) || null
  );
}
// Capas del plano que tienen arcos de puerta: sus «ventanas» pueden ser marcos u hojas
const abCapasConPuertas = () => new Set(PL_MOD.trazos.filter(dpEsBarrido).map(t => t.capa));

/* ---------- «Tomar del plano»: primero se ve lo encontrado ---------- */
function abPrevEmpezar(N) {
  const C = abCapasConPuertas();
  AB.prev = N.map(n => ({ ...n, duda: !abEsPuertaT(n.t) && C.has(n.capa), si: !(!abEsPuertaT(n.t) && C.has(n.capa)) }));
  abCerrar();
  if (typeof P3_ON !== "undefined" && P3_ON) p3Modo(false);
  plHerr("abprev");
  const d = AB.prev.filter(n => n.duda).length;
  toast(
    `Del plano: revise lo resaltado y agregue lo elegido${d ? ` · ${d} ventana${d === 1 ? "" : "s"} de una capa con puertas, sin elegir` : ""}`
  );
}
function abPrevOrden() {
  return 'Clic en una puerta o ventana resaltada para quitarla o volver a incluirla · <span class="pl-k">Intro</span> agrega las elegidas · <span class="pl-k">Esc</span> cancela';
}
// Clic en el plano: la encontrada más cercana (a menos de 10 px) cambia de elegida a quitada
function abPrevClic(p) {
  const P = AB.prev || [],
    [X, Y] = plAPant(p[0], p[1]),
    dist = n => {
      const [a, b] = abExt(n).map(q => plAPant(q[0], q[1])),
        dx = b[0] - a[0],
        dy = b[1] - a[1],
        t = Math.max(0, Math.min(1, ((X - a[0]) * dx + (Y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
      return Math.hypot(a[0] + dx * t - X, a[1] + dy * t - Y);
    };
  let m = null,
    md = 10 * plDpr();
  P.forEach(n => {
    const v = dist(n);
    if (v < md) [m, md] = [n, v];
  });
  if (m) m.si = !m.si;
  plOrden();
  edProps();
  plSobreDibujar();
}
function abPrevAceptar() {
  const L = (AB.prev || []).filter(n => n.si);
  if (!L.length) return toast("No hay ninguna elegida: haga clic en las resaltadas para incluirlas");
  L.forEach(n => abNueva(n.t, n.a, n.b, n.s));
  edCambio();
  plHerr(null);
  const np = L.filter(n => abEsPuertaT(n.t)).length,
    nv = L.length - np,
    s = (k, a, b) => `${k} ${k === 1 ? a : b}`;
  toast(
    `Agregadas del plano: ${[np && s(np, "puerta", "puertas"), nv && s(nv, "ventana", "ventanas")].filter(Boolean).join(" y ")}. Se cambian con un clic en su marca`
  );
}
// Panel Propiedades: lo encontrado, para elegir
function abPrevProps(c) {
  const P = AB.prev || [],
    f = EPL.f || 1,
    nP = P.filter(n => abEsPuertaT(n.t)).length,
    ne = P.filter(n => n.si).length;
  c.innerHTML =
    `<div class="ed-pt">Tomar del plano<small>${nP} puerta${nP === 1 ? "" : "s"} y ${P.length - nP} ventana${P.length - nP === 1 ? "" : "s"} encontradas · ${ne} elegida${ne === 1 ? "" : "s"}</small></div>` +
    `<div class="ab-prev">${P.map(
      (n, i) =>
        `<label class="ab-prev-f${n.si ? "" : " no"}"><input type="checkbox" data-abp="${i}"${n.si ? " checked" : ""}>${abIco(n.t)}<span>${esc(AB_TIPOS[n.t].n)}<small>${fmt(Math.hypot(n.b[0] - n.a[0], n.b[1] - n.a[1]) * f, 2)} m${n.duda ? " · capa con puertas: ¿es ventana?" : ""}</small></span><button type="button" class="ab-prev-v" data-abpv="${i}" title="Acercar el plano a ella">Ver</button></label>`
    ).join("")}</div>` +
    `<p class="pl-nota m3-ayuda">Puertas en verde y ventanas en azul; las quitadas, en gris. Un clic en el plano o en la casilla la quita o la vuelve a incluir.</p>` +
    `<div class="ed-pb"><button type="button" class="btn sm" data-abp="si"${ne ? "" : " disabled"}>Agregar ${ne}</button><button type="button" class="btn sec sm" data-abp="todas">Todas</button><button type="button" class="btn sec sm" data-abp="ninguna">Ninguna</button><button type="button" class="btn sec sm" data-abp="no">Cancelar</button></div>`;
}
$("edPropC").addEventListener("click", e => {
  const v = e.target.closest("[data-abpv]"),
    b = e.target.closest("button[data-abp]");
  if (v) {
    e.preventDefault();
    const n = (AB.prev || [])[+v.dataset.abpv];
    if (!n) return;
    const m = 2 / (EPL.f || 1),
      [a, q] = abExt(n);
    return plVer(
      Math.min(a[0], q[0]) - m,
      Math.min(a[1], q[1]) - m,
      Math.max(a[0], q[0]) + m,
      Math.max(a[1], q[1]) + m
    );
  }
  if (!b) return;
  const a = b.dataset.abp;
  if (a === "si") return abPrevAceptar();
  if (a === "no") return plHerr(null);
  (AB.prev || []).forEach(n => (n.si = a === "todas"));
  edProps();
  plSobreDibujar();
});
$("edPropC").addEventListener("change", e => {
  const i = e.target.dataset.abp,
    n = i !== undefined && (AB.prev || [])[+i];
  if (!n) return;
  n.si = e.target.checked;
  edProps();
  plSobreDibujar();
});

/* ---------- En el plano: lo encontrado y el letrero de la herramienta ---------- */
function abDibExtra(g, d) {
  if (PLH.h === "abprev" && AB.prev) {
    g.save();
    g.lineCap = "round";
    g.font = `600 ${10.5 * d}px "IBM Plex Sans", Arial, sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "bottom";
    AB.prev.forEach(n => {
      const [[X0, Y0], [X1, Y1]] = abExt(n).map(q => plAPant(q[0], q[1])),
        col = !n.si ? "#8a96a3" : abEsPuertaT(n.t) ? "#2e7d32" : "#1565c0";
      g.strokeStyle = col;
      g.globalAlpha = n.si ? 0.85 : 0.6;
      g.lineWidth = (n.si ? 8 : 5) * d;
      g.setLineDash(n.si ? [] : [6 * d, 5 * d]);
      g.beginPath();
      g.moveTo(X0, Y0);
      g.lineTo(X1, Y1);
      g.stroke();
      g.globalAlpha = 1;
      g.fillStyle = col;
      g.fillText(`${n.si ? "" : "✕ "}${AB_TIPOS[n.t].c}`, (X0 + X1) / 2, Math.min(Y0, Y1) - 6 * d);
    });
    g.restore();
  }
  // Herramienta de marcar encendida: qué se marca, junto al cursor
  if (PLH.h === "abert" && PLH.cur) {
    const [X, Y] = plAPant(PLH.cur[0], PLH.cur[1]),
      m = abMed(AB.t),
      t = `${m.c} ${fmt(m.w, 2)} · Esc termina`;
    g.save();
    g.font = `600 ${11 * d}px "IBM Plex Sans", Arial, sans-serif`;
    const w = g.measureText(t).width + 12 * d,
      x = X + 16 * d,
      // Arriba del cursor: abajo va el nombre del enganche
      y = Y - 34 * d;
    g.fillStyle = PL_OSCURO ? "rgba(22,32,43,.92)" : "rgba(255,255,255,.94)";
    g.strokeStyle = "#18807c";
    g.lineWidth = d;
    g.fillRect(x, y, w, 18 * d);
    g.strokeRect(x, y, w, 18 * d);
    g.fillStyle = PL_OSCURO ? "#9fe0da" : "#12625f";
    g.textBaseline = "middle";
    g.fillText(t, x + 6 * d, y + 9 * d);
    g.restore();
  }
}
