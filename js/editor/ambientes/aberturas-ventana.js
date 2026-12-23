/* VENTANA «MUROS, PUERTAS Y VENTANAS DEL 3D» · PESTAÑA PUERTAS Y VENTANAS (y piezas comunes de las dos pestañas)
   Como las propiedades de tipo de los programas de dibujo: a la izquierda los tipos (con su símbolo en planta y
   cuántos hay en el plano); a la derecha el tipo elegido, con su alzado acotado (ancho, alto y alféizar), sus medidas
   (criterio de dibujo, editable: EPL.abC) y las aberturas de ese tipo marcadas en el plano. Con una abertura elegida
   (clic en su marca del plano o en la lista), arriba su ficha: sus propias medidas, cambiar el tipo o quitarla.
   La ventana y la otra pestaña: js/editor/ambientes/aberturas.js y muros-ventana.js. Solo para la vista 3D. */

/* ---------- Piezas comunes de las dos pestañas ---------- */
// Lista de tipos de la izquierda: grupos [título, [[clave, nombre, icono, cuántos]]], el elegido y su atributo
function abwNav(grupos, act, attr) {
  return `<nav class="abw-nav" aria-label="Tipos">${grupos
    .map(
      ([g, L]) =>
        `<div class="abw-gr">${g}</div>` +
        L.map(
          ([k, n, ico, c]) =>
            `<button type="button" class="abw-it${k === act ? " on" : ""}" ${attr}="${k}" aria-pressed="${k === act}">${ico}<span>${esc(n)}</span>${c ? `<em>${c}</em>` : ""}</button>`
        ).join("")
    )
    .join("")}</nav>`;
}
// Grupo con título (como los recuadros de los cuadros de diálogo de los programas de dibujo)
const abwGrupo = (t, h, cls = "") => `<section class="abw-g${cls ? " " + cls : ""}"><h4>${t}</h4>${h}</section>`;
// Fila de la rejilla de propiedades: nombre, campo y unidad o nota
const abwProp = (n, campo, u = "") => `<label class="abw-p"><span>${n}</span>${campo}<small>${u}</small></label>`;
const abwNum = (attr, v, min, ph = "") =>
  `<input type="number" step="0.05" min="${min}" ${attr} value="${v}"${ph ? ` placeholder="${ph}"` : ""}>`;

/* ---------- Dibujos: símbolo en planta y alzado acotado ---------- */
// Símbolo en planta de cada tipo (20 × 20), como en el plano de arquitectura
const AB_ICO = {
  p1: '<path d="M1 16h4M15 16h4"/><path d="M5 16V5"/><path d="M5 5a11 11 0 0 1 10 11" stroke-dasharray="2 1.5"/>',
  p2: '<path d="M1 16h2M17 16h2"/><path d="M3 16V9M17 16V9"/><path d="M3 9a7 7 0 0 1 7 7M17 9a7 7 0 0 0-7 7" stroke-dasharray="2 1.5"/>',
  pc: '<path d="M1 14h3M16 14h3M4 12.5h7M9 15.5h7"/><path d="M6 9h8M12 7.5 14 9l-2 1.5"/>',
  pv: '<path d="M1 16h4M15 16h4"/><path d="M5 16V5M6.2 16V5"/><path d="M6 5a10 10 0 0 1 9 11" stroke-dasharray="2 1.5"/>',
  pm: '<path d="M1 16h4M15 16h4"/><path d="M5 16V5" stroke-width="2"/><path d="M5 5a11 11 0 0 1 10 11" stroke-dasharray="2 1.5"/>',
  p0: '<path d="M1 16h4M15 16h4M5 13v6M15 13v6"/><path d="M7 16h6" stroke-dasharray="1 1.5"/>',
  pg: '<path d="M1 14h2M17 14h2M3 14h14" stroke-dasharray="2 1.5"/><path d="M3 11v6M17 11v6"/>',
  v: '<path d="M1 7.5h4v5H1M19 7.5h-4v5h4M5 8.5h10M5 10h10M5 11.5h10"/>',
  vb: '<path d="M1 7.5h6v5H1M19 7.5h-6v5h6M7 8.5h6M7 10h6M7 11.5h6"/>',
  vp: '<path d="M1 7.5h2v5H1M19 7.5h-2v5h2M3 8.5h14M3 10h14M3 11.5h14M10 7v6"/>'
};
const abIco = t =>
  `<svg class="abw-ico" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true">${AB_ICO[t] || AB_ICO.p1}</svg>`;
// Cota con sus líneas de referencia: de (x0,y0) a (x1,y1) en pantalla, texto t; v: vertical
function abwCota(x0, y0, x1, y1, t, v) {
  const f = (a, b) => `${a.toFixed(1)},${b.toFixed(1)}`,
    // Marcas de cota inclinadas, como en los planos de arquitectura
    tk = (x, y) => `M${f(x - 3, y + 3)}L${f(x + 3, y - 3)}`,
    mx = (x0 + x1) / 2,
    my = (y0 + y1) / 2;
  return `<path class="co" d="M${f(x0, y0)}L${f(x1, y1)}${tk(x0, y0)}${tk(x1, y1)}"/>${
    v
      ? `<text class="ct" x="${(x0 - 4).toFixed(1)}" y="${my.toFixed(1)}" text-anchor="middle" transform="rotate(-90 ${(x0 - 4).toFixed(1)} ${my.toFixed(1)})">${t}</text>`
      : `<text class="ct" x="${mx.toFixed(1)}" y="${(y0 - 4).toFixed(1)}" text-anchor="middle">${t}</text>`
  }`;
}
/* Alzado de la abertura en su muro, acotado: m = { w, h, z } en metros (h 0: hasta el techo). El techo se dibuja a
   2.60 m (o más si la abertura es más alta): es solo una referencia del dibujo */
function abAlzado(t, m) {
  const W = 300,
    H = 200,
    w = Math.max(0.2, m.w || 0.9),
    z = Math.max(0, m.z || 0),
    Hc = Math.max(2.6, z + (m.h || 0) + 0.3),
    h = m.h > 0 ? m.h : Hc - z,
    s = Math.min((W - 110) / (w + 1.2), (H - 46) / Hc),
    ox = (W - w * s) / 2 + 6,
    oy = 16 + Hc * s,
    X = x => ox + x * s,
    Y = y => oy - y * s,
    r = (x0, y0, x1, y1, c) =>
      `<rect class="${c}" x="${X(x0).toFixed(1)}" y="${Y(y1).toFixed(1)}" width="${((x1 - x0) * s).toFixed(1)}" height="${((y1 - y0) * s).toFixed(1)}"/>`,
    ln = (pts, c = "ln") =>
      `<path class="${c}" d="M${pts.map(([x, y]) => `${X(x).toFixed(1)},${Y(y).toFixed(1)}`).join("L")}"/>`,
    a = 0.06;
  let d = "";
  // El vano y su marco
  const y0 = z,
    y1 = z + h;
  d += r(0, y0, w, y1, "va") + r(0, y0, w, y1, "mc");
  const vid = (x0, x1, yA, yB) =>
    r(x0, yA, x1, yB, "vi") +
    ln([
      [x0 + (x1 - x0) * 0.25, yA + (yB - yA) * 0.55],
      [x0 + (x1 - x0) * 0.45, yA + (yB - yA) * 0.75]
    ]) +
    ln([
      [x0 + (x1 - x0) * 0.32, yA + (yB - yA) * 0.45],
      [x0 + (x1 - x0) * 0.58, yA + (yB - yA) * 0.75]
    ]);
  // Hoja que abre: líneas de giro con el vértice hacia las bisagras
  const hoja = (x0, x1, bis) => {
    const xb = bis < 0 ? x0 : x1,
      xo = bis < 0 ? x1 : x0;
    return (
      ln(
        [
          [xo, y1 - a],
          [xb, (y0 + y1) / 2],
          [xo, y0 + a]
        ],
        "gi"
      ) +
      ln([
        [xo - bis * 0.08, y0 + 1],
        [xo - bis * 0.08, y0 + 1.12]
      ])
    );
  };
  if (t === "p1" || t === "pm")
    d += hoja(a, w - a, m.bi ? 1 : -1) + (t === "pm" ? r(a + 0.08, y0 + 0.15, w - a - 0.08, y1 - 0.25, "mc") : "");
  else if (t === "p0") d += r(0, y0, w, y1, "va");
  else if (t === "p2")
    d +=
      ln([
        [w / 2, y0],
        [w / 2, y1 - a]
      ]) +
      hoja(a, w / 2, -1) +
      hoja(w / 2, w - a, 1);
  else if (t === "pv") d += vid(a + 0.04, w - a - 0.04, y0 + 0.1, y1 - a - 0.04) + hoja(a, w - a, -1);
  else if (t === "pc") {
    d += r(a, y0, w * 0.55, y1 - a, "mc") + r(w * 0.45, y0, w - a, y1 - a, "mc");
    const yf = Math.min(y1 - 0.3, y0 + 1.3);
    d +=
      ln([
        [w * 0.2, yf],
        [w * 0.4, yf]
      ]) +
      ln([
        [w * 0.35, yf + 0.05],
        [w * 0.4, yf],
        [w * 0.35, yf - 0.05]
      ]);
  } else if (t === "pg")
    for (let y = y0 + 0.5; y < y1 - 0.1; y += 0.5)
      d += ln([
        [a, y],
        [w - a, y]
      ]);
  else {
    // Ventanas: hojas con vidrio; el ventanal, paños de 1 m como máximo
    const n = t === "vb" ? 1 : t === "vp" ? Math.max(2, Math.ceil(w / 1)) : w > 1 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const xa = a + ((w - 2 * a) * i) / n,
        xb = a + ((w - 2 * a) * (i + 1)) / n;
      d += vid(xa + 0.02, xb - 0.02, y0 + a, y1 - a);
      if (i)
        d += ln([
          [xa, y0],
          [xa, y1]
        ]);
    }
    if (z > 0) d += r(-0.05, z - 0.04, w + 0.05, z, "mc");
  }
  // Encima, hasta el techo (AB_ENC): vidrio con su marco o abierto; con muro, el dintel
  const enc = AB_ENC[m.enc] && y1 < Hc - 0.02 ? m.enc : "muro",
    yt = enc === "muro" ? y1 : Hc;
  if (enc === "vidrio") d += r(0, y1, w, Hc, "mc") + vid(a, w - a, y1 + 0.04, Hc - 0.04);
  else if (enc === "nada") d += r(0, y1, w, Hc, "va");
  // El muro alrededor (achurado suave), el piso y el techo de referencia
  const muro = `<path class="mu" fill-rule="evenodd" d="M${X(-0.6).toFixed(1)},${Y(0).toFixed(1)}H${X(w + 0.6).toFixed(1)}V${Y(Hc).toFixed(1)}H${X(-0.6).toFixed(1)}Z M${X(0).toFixed(1)},${Y(y0).toFixed(1)}H${X(w).toFixed(1)}V${Y(yt).toFixed(1)}H${X(0).toFixed(1)}Z"/>`;
  const piso = `<path class="pi" d="M${X(-0.9).toFixed(1)},${Y(0).toFixed(1)}H${X(w + 0.9).toFixed(1)}"/><text class="rt" x="${X(w + 0.9).toFixed(1)}" y="${(Y(0) + 11).toFixed(1)}" text-anchor="end">piso</text>`;
  const techo = `<path class="te" d="M${X(-0.9).toFixed(1)},${Y(Hc).toFixed(1)}H${X(w + 0.9).toFixed(1)}"/><text class="rt" x="${X(w + 0.9).toFixed(1)}" y="${(Y(Hc) - 3).toFixed(1)}" text-anchor="end">techo</text>`;
  // Cotas: ancho abajo, alto a la derecha, alféizar a la izquierda
  const f2 = v => fmt(v, 2),
    cotas =
      abwCota(X(0), Y(0) + 22, X(w), Y(0) + 22, `ancho ${f2(w)}`) +
      abwCota(X(w + 0.38), Y(y1), X(w + 0.38), Y(y0), m.h > 0 ? `alto ${f2(h)}` : "hasta el techo", true) +
      (z > 0 ? abwCota(X(-0.85), Y(z), X(-0.85), Y(0), `alféizar ${f2(z)}`, true) : "");
  return `<svg class="abw-fig" viewBox="0 0 ${W} ${H + 14}" role="img" aria-label="Alzado acotado">${muro}${piso}${techo}${d}${cotas}</svg>`;
}

/* ---------- La pestaña ---------- */
function abPuertasHtml(o, D, nP, nV, capas) {
  const L = abLista(),
    t = AB.t,
    m = abMed(t),
    cu = k => L.filter(q => q.t === k).length,
    grupo = ks => ks.map(k => [k, AB_TIPOS[k].n, abIco(k), cu(k)]),
    deTipo = L.filter(q => q.t === t),
    propio = !!(EPL.abC && EPL.abC[t]);
  // Ficha de la abertura elegida: sus propias medidas (si no, las de su tipo)
  const ficha = o
    ? abwGrupo(
        `Elegida en el plano <small>${esc(AB_TIPOS[o.t].n)} · N.° ${L.indexOf(o) + 1}</small>`,
        `<div class="abw-props">${abwProp(
          "Tipo",
          `<select data-abf="t">${Object.entries(AB_TIPOS)
            .map(([k, v]) => `<option value="${k}"${k === o.t ? " selected" : ""}>${esc(v.n)}</option>`)
            .join("")}</select>`
        )}${abwProp("Ancho", abwNum('data-abf="w"', abNum(abAncho(o)), 0.2), "m · desde el centro")}${abwProp(
          "Alto",
          abwNum('data-abf="h"', abAlto(o) > 0 ? abNum(abAlto(o)) : "", 0, "hasta el techo"),
          Number.isFinite(o.h) ? "m · propio" : "m · del tipo"
        )}${abwProp("Alféizar", abwNum('data-abf="z"', abNum(abAlf(o)), 0), Number.isFinite(o.z) ? "m · propio" : "m · del tipo")}${abwProp("Encima", abEncSel('class="abw-enc" data-abf="enc"', abEnc(o)), o.enc ? "propio" : "del tipo")}${abHoja(o.t) ? abwProp("Hoja", abMatSel('class="abw-enc" data-abf="mat"', abMat(o)), o.mat ? "propio" : "del tipo") : ""}</div>` +
          `<div class="abw-bs">${Number.isFinite(o.h) || Number.isFinite(o.z) || o.enc ? '<button type="button" class="vw-btn" data-abf="tipo">Usar las medidas del tipo</button>' : ""}${abHoja(o.t) ? `<button type="button" class="vw-btn" data-abf="voltear" title="La hoja abre hacia el otro lado del muro">Voltear la hoja</button>${o.t !== "p2" ? '<button type="button" class="vw-btn" data-abf="bisagra" title="La bisagra al otro extremo de la puerta">Bisagra al otro lado</button>' : ""}` : ""}<button type="button" class="vw-btn" data-abv="${esc(o.id)}">Ver en el plano</button><button type="button" class="vw-btn" data-abf="borrar">Quitar</button><button type="button" class="vw-btn" data-ab="soltar">Soltar</button></div>`,
        "abw-sel"
      )
    : "";
  const filas = deTipo.length
    ? `<div class="abw-lista">${deTipo
        .map(q => {
          const pr = Number.isFinite(q.h) || Number.isFinite(q.z);
          return `<div class="abw-f${AB.sel === q.id ? " on" : ""}"><button type="button" class="abw-fn" data-abi="${esc(q.id)}" title="Elegirla para cambiar sus medidas">N.° ${L.indexOf(q) + 1}</button><span>${fmt(abAncho(q), 2)} × ${abAlto(q) > 0 ? fmt(abAlto(q), 2) : "techo"} m${abAlf(q) > 0 ? ` · alféizar ${fmt(abAlf(q), 2)}` : ""}${pr ? " · medidas propias" : ""}${abEnc(q) !== "muro" ? ` · encima: ${abEnc(q)}` : ""}</span><button type="button" class="vw-btn chico" data-abv="${esc(q.id)}">Ver</button><button type="button" class="vw-btn chico" data-abq="${esc(q.id)}">Quitar</button></div>`;
        })
        .join("")}</div>`
    : `<p class="abw-vacio">Todavía no hay ${esc(m.n.toLowerCase())} en el plano.</p>`;
  return (
    `<div class="abw">` +
    abwNav(
      [
        ["Puertas", grupo(["p1", "p2", "pm", "pc", "pv", "pg", "p0"])],
        ["Ventanas", grupo(["v", "vb", "vp"])]
      ],
      t,
      "data-abtipo"
    ) +
    `<div class="abw-det">` +
    ficha +
    `<header class="abw-cab"><div><h3>${esc(m.n)}</h3><small>${fmt(m.w, 2)} × ${m.h > 0 ? fmt(m.h, 2) : "hasta el techo"} m${m.z > 0 ? ` · alféizar ${fmt(m.z, 2)} m` : ""} · ${deTipo.length || "ninguna"} en el plano</small></div><button type="button" class="vw-btn def" data-ab="dibujar" title="Dos clics sobre el muro, con enganche (o el primero y el ancho escrito)">Marcar en el plano</button></header>` +
    `<div class="abw-dos">${abwGrupo("Alzado", abAlzado(t, m), "abw-alz")}${abwGrupo(
      "Medidas del tipo",
      `<div class="abw-props">${abwProp("Ancho", abwNum(`data-abc="${t}|w"`, abNum(m.w), 0.2), "m")}${abwProp(
        "Alto",
        abwNum(`data-abc="${t}|h"`, m.h > 0 ? abNum(m.h) : "", 0, "hasta el techo"),
        "m · vacío: hasta el techo"
      )}${abwProp("Alféizar", abwNum(`data-abc="${t}|z"`, abNum(m.z), 0), "m · del piso al borde inferior")}${abwProp("Encima", abEncSel(`class="abw-enc" data-abc="${t}|enc"`, abEncT(t)), "hasta el techo")}</div>` +
        `<p class="abw-nota">Criterio de dibujo para la vista 3D (editable). El ancho es el de la primera marca; cada abertura puede tener sus propias medidas.</p>` +
        (propio
          ? `<div class="abw-bs"><button type="button" class="vw-btn" data-ab="tipoIni">Medidas de origen</button></div>`
          : "")
    )}</div>` +
    abwGrupo(`En el plano <small>${deTipo.length}</small>`, filas) +
    `</div></div>` +
    `<div class="abw-pie"><button type="button" class="vw-btn" data-ab="plano"${D.length ? "" : " disabled"} title="Puertas: el arco de su hoja. Ventanas: sus líneas en la capa de ventanas. Primero se ven resaltadas, para elegir cuáles agregar">Tomar del plano…${D.length ? ` (${nP} puerta${nP === 1 ? "" : "s"}, ${nV} ventana${nV === 1 ? "" : "s"})` : ": nada nuevo"}</button><label title="La capa donde el plano tiene dibujadas las ventanas">Capa de ventanas <select data-ab="capaV"><option value="">Automática (por el nombre)</option>${capas.map(c => `<option value="${esc(c)}"${c === EPL.abV ? " selected" : ""}>${esc(c)}</option>`).join("")}</select></label><span class="abw-esp"></span><button type="button" class="vw-btn" data-ab="todas"${L.length ? "" : " disabled"}>Quitar todas${L.length ? ` (${L.length})` : ""}</button></div>`
  );
}
// Muestra la abertura en el plano: se cierra la ventana y queda resaltada un momento
function abVerEnPlano(id) {
  const o = abLista().find(q => q.id === id);
  if (!o) return;
  abCerrar();
  if (typeof P3_ON !== "undefined" && P3_ON) p3Modo(false);
  const m = 2 / (EPL.f || 1);
  plVer(Math.min(o.x0, o.x1) - m, Math.min(o.y0, o.y1) - m, Math.max(o.x0, o.x1) + m, Math.max(o.y0, o.y1) + m);
  AB.sel = id;
  plSobreDibujar();
  toast(`${abMed(o.t).n} resaltada · un clic en su marca abre su ficha`);
  setTimeout(() => {
    if (AB.sel === id && $("abDlg").hidden) {
      AB.sel = null;
      plSobreDibujar();
    }
  }, 2500);
}
// Tipo de la lista, elegir una abertura, verla, quitarla, soltarla o volver a las medidas de origen del tipo
$("abDlg").addEventListener("click", e => {
  const b = e.target.closest("[data-abtipo], [data-abi], [data-abv], [data-abq], [data-ab=soltar], [data-ab=tipoIni]");
  if (!b) return;
  const d = b.dataset;
  if (d.abtipo) {
    AB.t = d.abtipo;
    AB.sel = null;
  } else if (d.abi) AB.sel = d.abi;
  else if (d.abv) return abVerEnPlano(d.abv);
  else if (d.abq) return abCambiar(d.abq, "borrar");
  else if (d.ab === "soltar") AB.sel = null;
  else if (EPL.abC) {
    delete EPL.abC[AB.t];
    edCambio();
  }
  abRender();
  plSobreDibujar();
});
