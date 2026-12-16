/* VENTANA PUESTA A TIERRA · PESTAÑAS DEL CENTRO
   Lo que se ve al centro de la ventana (js/ventanas/puesta-tierra.js), una pestaña a la vez: el detalle de la lámina
   IE-03, la memoria de cálculo paso a paso, las curvas de resistencia, la comparación de los seis tipos, los materiales
   y la tabla de suelos del CNE. Todo sale de lo calculado (r.pat); aquí no se calcula nada nuevo. */
const PT_PANELES = [
  ["det", "Detalle"],
  ["mem", "Memoria de cálculo"],
  ["cur", "Curvas"],
  ["cmp", "Comparación"],
  ["mat", "Materiales"],
  ["sue", "Suelo"]
];
// Escritura de ecuaciones, como en el expediente
const PT_EQ = {
  mi: s => `<i>${s}</i>`,
  sb: (v, s) => `<i>${v}</i><sub>${s}</sub>`,
  fr: (a, b) => `<span class="mf"><span>${a}</span><span>${b}</span></span>`,
  mx: x => `<span class="mx">${x}</span>`
};
// La línea de 25 Ω: hasta dónde puede subir la resistividad con los mismos electrodos (R es proporcional a ρ)
const ptRhoMax = p => (p.rho * PT_RMAX) / p.Rn;

/* ---------- Detalle ---------- */
// Tres vistas del electrodo: [clave, nombre, dibujo, nota]
let PT_VDET = "cor";
const PT_VISTAS = [
  [
    "cor",
    "Corte",
    r => `<div class="pt-dib">${tierraSvg(r)}</div>`,
    () => "Dibujo sin escala, el mismo de la lámina IE-03. Los números son los del cuadro de <b>Materiales</b>."
  ],
  [
    "sup",
    "Vista superior",
    r => `<div class="pt-dib">${tierraPlantaSvg(r)}</div>`,
    () => "A escala, con las medidas del proyecto. Los números son los del cuadro de <b>Materiales</b>."
  ],
  [
    "3d",
    "3D",
    () =>
      t3Html([
        ["cotas", "Cotas y números"],
        ["suelo", "Terreno"]
      ]),
    r =>
      `Arrastre para girar, rueda para acercar, botón derecho para desplazar y doble clic para volver. Medidas del proyecto; varillas, placas y conductores van más gruesos para que se vean. ${tierraNotas(tierraGeo(r))}`
  ]
];
const ptPanDet = r => {
  const [, , dib, nota] = PT_VISTAS.find(v => v[0] === PT_VDET);
  return `<div class="pt-vs" role="group" aria-label="Vista">${PT_VISTAS.map(([k, n]) => `<button type="button" data-ptd="${k}" aria-pressed="${k === PT_VDET}">${n}</button>`).join("")}</div>${dib(r)}<p class="pt-d">${nota(r)}</p>`;
};

/* ---------- Memoria de cálculo ---------- */
function ptPanMem(r) {
  const { mi, sb, fr, mx } = PT_EQ,
    p = r.pat,
    t = p.tipo || "var",
    dat = [["Resistividad del suelo", mi("ρ"), `${fmt(p.rho, 0)} Ω·m`]],
    paso = (n, tit, cuerpo, nota) =>
      `<section class="pt-p"><h4><b>${n}</b>${tit}</h4>${cuerpo}${nota ? `<p class="pt-d">${nota}</p>` : ""}</section>`;
  let eq,
    sus = "";
  if (t === "var") {
    const a = p.dv / 2;
    dat.push(
      ["Longitud de la varilla", mi("L"), `${fmt(p.Lv, 2)} m`],
      ["Radio de la varilla", mi("a"), `${fmt(a, 5)} m`]
    );
    eq = mx(`${mi("R")} = ${fr(mi("ρ"), `2π · ${mi("L")}`)} · (ln ${fr(`4 ${mi("L")}`, mi("a"))} − 1)`);
    sus = mx(
      `${mi("R")} = ${fr(fmt(p.rho, 0), `2π × ${fmt(p.Lv, 2)}`)} × (ln ${fr(`4 × ${fmt(p.Lv, 2)}`, fmt(a, 5))} − 1) = <b>${fmt(p.Rv, 2)} Ω</b>`
    );
  } else {
    if (t === "mal")
      dat.push(
        ["Área de la malla", mi("A"), `${fmt(p.ma, 1)} × ${fmt(p.mb, 1)} = ${fmt(p.ma * p.mb, 1)} m²`],
        [
          "Conductor y varillas",
          sb("L", "T"),
          `${fmt(p.Lc, 1)}${p.mv ? ` + ${p.mv} × ${fmt(p.Lv, 2)}` : ""} = ${fmt(p.Lc + p.mv * p.Lv, 1)} m`
        ],
        ["Profundidad", mi("h"), `${fmt(p.h, 2)} m`]
      );
    else if (t === "pla") {
      const a = Math.sqrt((p.pa * p.pb) / Math.PI);
      dat.push(
        ["Área de una cara", mi("A"), `${fmt(p.pa, 2)} × ${fmt(p.pb, 2)} = ${fmt(p.pa * p.pb, 3)} m²`],
        ["Radio del disco de igual área", mi("a"), `√(A / π) = ${fmt(a, 3)} m`],
        ["Doble de la profundidad del centro", mi("s"), `${fmt(2 * Math.max(p.h + p.pb / 2, a), 2)} m`]
      );
    } else
      dat.push(
        ["Longitud del electrodo", mi("L"), `${fmt(tiLargo(p), 2)} m`],
        ["Radio del electrodo", mi("a"), `${fmt(tiRadio(p), 5)} m`],
        ["Profundidad", mi("h"), `${fmt(p.h, 2)} m`]
      );
    eq = tiEcuacion(p, PT_EQ);
    // La misma ecuación con sus números
    const N = v => fmt(v, 2),
      rho = fmt(p.rho, 0);
    if (t === "mal")
      sus = `${rho} × [${fr("1", fmt(p.Lc + p.mv * p.Lv, 1))} + ${fr("1", `√(20 × ${fmt(p.ma * p.mb, 1)})`)} × (1 + ${fr("1", `1 + ${N(p.h)} × √(20 / ${fmt(p.ma * p.mb, 1)})`)})]`;
    else if (t === "pla") {
      const a = Math.sqrt((p.pa * p.pb) / Math.PI),
        s = N(2 * Math.max(p.h + p.pb / 2, a)),
        A = fmt(a, 3);
      sus = `${fr(rho, `8 × ${A}`)} + ${fr(rho, `4π × ${s}`)} × (1 + ${fr(`7 × ${A}²`, `24 × ${s}²`)} + ${fr(`99 × ${A}⁴`, `320 × ${s}⁴`)})`;
    } else {
      const L = N(tiLargo(p)),
        h = N(Math.min(p.h, tiLargo(p) / 2)),
        a = fmt(tiRadio(p), 5);
      sus = `${fr(rho, `2π × ${L}`)} × (ln ${fr(`2 × ${L}`, a)} + ln ${fr(L, h)} − 2 + ${fr(`2 × ${h}`, L)} − ${fr(`${h}²`, `${L}²`)} + ${fr(`${h}⁴`, `2 × ${L}⁴`)})`;
    }
    sus = mx(`${mi("R")} = ${sus} = <b>${fmt(p.Rv, 2)} Ω</b>`);
  }
  let n = 0;
  const ok = p.Rn <= PT_RMAX;
  return `<div class="pt-mem">${[
    paso(
      ++n,
      "Datos",
      `<table class="pt-tb"><tbody>${dat.map(([a, s, v]) => `<tr><td>${a}</td><td class="c">${s}</td><td class="n">${v}</td></tr>`).join("")}</tbody></table>`
    ),
    paso(
      ++n,
      "Resistencia de un electrodo en el suelo natural",
      `<div class="pt-eq">${eq}</div><div class="pt-eq">${sus}</div>`,
      `Fórmula de ${t === "mal" ? "Sverak (IEEE Std 80)" : "Dwight (IEEE Std 142)"}: criterio de cálculo, el CNE no da fórmulas.`
    ),
    p.fr < 1
      ? paso(
          ++n,
          "Con el suelo tratado",
          `<div class="pt-eq">${mx(`${sb("R", "t")} = ${mi("R")} · ${sb("f", "r")} = ${fmt(p.Rv, 2)} × ${fmt(p.fr, 2)} = <b>${fmt(p.Rt, 2)} Ω</b>`)}</div>`,
          "Factor de tratamiento: criterio del proyectista, según el producto que se use."
        )
      : "",
    p.nVar > 1
      ? paso(
          ++n,
          `${p.nVar} electrodos en paralelo`,
          `<div class="pt-eq">${mx(`${sb("R", "n")} = ${fr(`${sb("R", "t")} · ${mi("F")}`, mi("n"))} = ${fr(`${fmt(p.Rt, 2)} × ${fmt(p.F, 2)}`, p.nVar)} = <b>${fmt(p.Rn, 2)} Ω</b>`)}</div>`,
          `F: influencia entre electrodos separados ${ptSepTxt(p)} m o más (Regla 060-702(6)).`
        )
      : "",
    paso(
      ++n,
      "Verificación",
      `<div class="pt-eq">${mx(`${fmt(p.Rn, 2)} Ω ${ok ? "≤" : "&gt;"} 25 Ω`)} ${ptPill(ok)}</div>`,
      "Regla 060-712. El valor se confirma midiendo en obra."
    ),
    paso(
      ++n,
      "Conductor de puesta a tierra",
      `<div class="pt-eq">${mx(`${mi("S")} = <b>${r.Selec} mm²</b> de cobre`)}</div>`,
      `Tabla 17, con la capacidad del conductor de la acometida: ${fmt(r.alims[0].Izc, 0)} A.`
    )
  ].join("")}</div>`;
}

/* ---------- Curvas ---------- */
// Tope y paso redondos de un eje
function ptEje(max, n = 5) {
  const b = max / n,
    e = 10 ** Math.floor(Math.log10(b)),
    paso = [1, 2, 5, 10].map(k => k * e).find(k => k >= b - 1e-12);
  return { paso, tope: Math.ceil(max / paso - 1e-9) * paso };
}
/* Gráfico de una serie contra el límite de 25 Ω. pts: [[x, R]…]; act: [x, R] de lo elegido; barras: una columna por
   valor de x. Al pasar el mouse se lee cada punto (ptCurvaLeer) */
const PT_GRAF = [];
function ptGrafico({ tit, pts, act, ux, dx, barras }) {
  const W = 430,
    H = 250,
    [ml, mr, mt, mb] = [40, 14, 14, 38],
    x0 = barras ? 0.4 : pts[0][0],
    x1 = barras ? pts.length + 0.6 : pts[pts.length - 1][0],
    // Una curva que se dispara al inicio no aplasta el resto: el eje llega a 4 veces el límite o a lo elegido
    yT = Math.max(...pts.map(q => q[1])),
    yM = Math.max(30, barras ? yT : Math.min(yT, Math.max(100, act[1] * 1.25))),
    { paso, tope } = ptEje(yM),
    X = v => ml + ((v - x0) / (x1 - x0)) * (W - ml - mr),
    Y = v => H - mb - (Math.min(v, tope) / tope) * (H - mt - mb),
    f = v => fmt(v, v >= 10 || Number.isInteger(v) ? 0 : dx),
    o = [];
  for (let v = 0; v <= tope + 1e-9; v += paso)
    o.push(
      `<line class="gr" x1="${ml}" x2="${W - mr}" y1="${px2(Y(v))}" y2="${px2(Y(v))}"/><text x="${ml - 6}" y="${px2(Y(v) + 3.5)}" text-anchor="end">${fmt(v, Number.isInteger(paso) ? 0 : 1)}</text>`
    );
  if (barras)
    pts.forEach(([x]) => o.push(`<text x="${px2(X(x))}" y="${H - mb + 15}" text-anchor="middle">${x}</text>`));
  else {
    const ex = ptEje(x1 - x0, 6).paso;
    for (let v = Math.ceil(x0 / ex - 1e-9) * ex; v <= x1 + 1e-9; v += ex)
      o.push(
        `<text x="${px2(X(v))}" y="${H - mb + 15}" text-anchor="middle">${fmt(v, Number.isInteger(ex) ? 0 : 1)}</text>`
      );
  }
  o.push(`<text x="${(ml + W - mr) / 2}" y="${H - 5}" text-anchor="middle">${esc(ux)}</text>`);
  if (barras) {
    const bw = Math.min(24, (X(2) - X(1)) * 0.6);
    pts.forEach(([x, y]) => {
      const a = X(x) - bw / 2,
        t = Y(y),
        k = Math.min(4, H - mb - t);
      o.push(
        `<path class="ba${x === act[0] ? " on" : ""}" d="M${px2(a)} ${H - mb}V${px2(t + k)}q0 ${-k} ${k} ${-k}h${px2(bw - 2 * k)}q${k} 0 ${k} ${k}V${H - mb}Z"/>`
      );
    });
  }
  const yl = Y(PT_RMAX);
  o.push(
    `<line class="li" x1="${ml}" x2="${W - mr}" y1="${px2(yl)}" y2="${px2(yl)}"/><text class="lt" x="${W - mr}" y="${px2(yl - 5)}" text-anchor="end">Límite 25 Ω · 060-712</text>`
  );
  if (!barras) {
    const L = pts.filter(q => q[1] <= tope);
    o.push(
      `<path class="cu" d="M${L.map(([x, y]) => `${px2(X(x))} ${px2(Y(y))}`).join("L")}"/><circle class="pu" cx="${px2(X(act[0]))}" cy="${px2(Y(act[1]))}" r="5"/>`
    );
  }
  // Valor de lo elegido, del lado donde cabe
  const ax = X(act[0]),
    der = ax < W - 110,
    // Cerca del rótulo del límite, el valor sube por encima de él
    yv = Math.abs(Y(act[1]) - yl) < 24 && ax > W - 175 ? yl - 21 : Y(act[1]) - 8;
  o.push(
    `<text class="va" x="${px2(barras ? ax : ax + (der ? 9 : -9))}" y="${px2(yv)}" text-anchor="${barras ? "middle" : der ? "start" : "end"}">${fmt(act[1], 1)} Ω</text>`,
    `<g class="cz" visibility="hidden"><line x1="0" x2="0" y1="${mt}" y2="${H - mb}"/><circle r="4"/></g>`
  );
  const i = PT_GRAF.push({ pts, X, Y, W, ux, f }) - 1;
  return `<figure class="pt-g"><figcaption>${esc(tit)}</figcaption><div class="pt-gz"><svg viewBox="0 0 ${W} ${H}" data-ptg="${i}" role="img" aria-label="${esc(`${tit}. Elegido: ${f(act[0])}, ${fmt(act[1], 1)} ohmios`)}">${o.join("")}</svg><output class="pt-gt" hidden></output></div></figure>`;
}
// El punto más cercano al mouse, con su valor
function ptCurvaLeer(e) {
  const s = e.target.closest?.("svg[data-ptg]");
  document.querySelectorAll("#ptVista svg[data-ptg]").forEach(q => {
    if (q === s) return;
    q.querySelector(".cz").setAttribute("visibility", "hidden");
    q.nextElementSibling.hidden = true;
  });
  const g = s && PT_GRAF[+s.dataset.ptg];
  if (!g) return;
  const b = s.getBoundingClientRect(),
    x = ((e.clientX - b.left) / b.width) * g.W,
    q = g.pts.reduce((m, c) => (Math.abs(g.X(c[0]) - x) < Math.abs(g.X(m[0]) - x) ? c : m)),
    cz = s.querySelector(".cz"),
    t = s.nextElementSibling;
  cz.setAttribute("visibility", "visible");
  cz.setAttribute("transform", `translate(${px2(g.X(q[0]))} 0)`);
  cz.querySelector("circle").setAttribute("cy", px2(g.Y(q[1])));
  t.hidden = false;
  t.innerHTML = `<b>${fmt(q[1], 1)} Ω</b>${esc(g.ux.replace(/ \(.*/, ""))}: ${fmt(q[0], Number.isInteger(q[0]) ? 0 : 2)}`;
  const p = g.X(q[0]) / g.W;
  t.style.left = p > 0.6 ? "auto" : `${(p * 100 + 2).toFixed(1)}%`;
  t.style.right = p > 0.6 ? `${((1 - p) * 100 + 2).toFixed(1)}%` : "auto";
}
// Qué medida del electrodo mueve la primera curva: nombre, valor actual, tramo y cómo se cambia
function ptMedida(p) {
  const t = p.tipo || "var";
  if (t === "var" || t === "hor")
    return ["Longitud de la varilla (m)", p.Lv, 1, Math.max(6, p.Lv * 1.3), x => ({ Lv: x })];
  if (t === "pla")
    return [
      "Ancho de la placa (m), con la misma proporción",
      p.pa,
      0.2,
      Math.max(1.5, p.pa * 1.5),
      x => ({ pa: x, pb: (x * p.pb) / p.pa })
    ];
  if (t === "mal")
    return [
      "Largo de la malla (m), con la misma proporción",
      p.ma,
      Math.min(2, p.ma),
      Math.max(15, p.ma * 1.6),
      x => ({ ma: x, mb: (x * p.mb) / p.ma })
    ];
  return ["Longitud del conductor (m)", p.L, 2, Math.max(30, p.L * 1.5), x => ({ L: x })];
}
function ptPanCur(r) {
  PT_GRAF.length = 0;
  const p = r.pat,
    rep = !p.tipo || p.tipo === "hor" || p.tipo === "pla",
    curva = (a, b, f) =>
      Array.from({ length: 61 }, (_, i) => a + ((b - a) * i) / 60).map(x => [x, pozo({ ...p, ...f(x) }).Rt]),
    [ux, v, a, b, f] = ptMedida(p),
    G = [
      ptGrafico({ tit: "Resistencia de un electrodo según su tamaño", pts: curva(a, b, f), act: [v, p.Rt], ux, dx: 1 })
    ];
  if (rep) {
    const n = Math.max(6, p.nVar + 2),
      Rn = k => (p.tipo ? ptParalelo(p.Rt, p.rho, k, p.sep) : (p.Rt * fAgr(k)) / k);
    G.push(
      ptGrafico({
        tit: "Resistencia del conjunto según la cantidad",
        pts: Array.from({ length: n }, (_, i) => [i + 1, Rn(i + 1)]),
        act: [p.nVar, p.Rn],
        ux: `Electrodos en paralelo, separados ${ptSepTxt(p)} m`,
        dx: 0,
        barras: n <= 20
      })
    );
  } else
    G.push(
      ptGrafico({
        tit: "Resistencia según la profundidad",
        pts: curva(0.3, Math.max(2, p.h * 1.5), x => ({ h: x })),
        act: [p.h, p.Rt],
        ux: "Profundidad (m)",
        dx: 1
      })
    );
  return `<div class="pt-gs">${G.join("")}</div><p class="pt-d">En el suelo del proyecto (${fmt(p.rho, 0)} Ω·m${p.fr < 1 ? `, tratado con factor ${fmt(p.fr, 2)}` : ""}). Pase el mouse para leer cada valor. Curvas de las mismas fórmulas de la memoria (criterio).</p>`;
}

/* ---------- Comparación, materiales y suelo ---------- */
function ptPanCmp(r, C) {
  const t = r.pat.tipo || "var";
  return `<table class="pt-tb pt-cmp"><thead><tr><th>Tipo</th><th class="n">Un electrodo</th><th class="n">Cantidad</th><th class="n">Conjunto</th><th>Revisión</th><th>Por qué</th><th></th></tr></thead><tbody>${C.map(
    x => {
      const m = x.R.find(q => q[0] === false) || x.R.find(q => q[0] === "warn");
      return `<tr${x.t === t ? ' class="on"' : ""}><td><b>${esc(PT_TIPOS[x.t].n)}</b><small>${esc(ptDesc(x.p))}</small></td><td class="n">${fmt(x.p.Rt, 1)} Ω</td><td class="n">${x.p.nVar}</td><td class="n">${fmt(x.p.Rn, 1)} Ω</td><td>${ptPill(x.est)}</td><td class="q">${m ? `<b>${esc(m[1])}</b> ${esc(m[2])}` : "Cumple todas las reglas revisadas."}</td><td>${x.t === t ? "Elegido" : `<button type="button" data-ptt="${x.t}">Elegir</button>`}</td></tr>`;
    }
  ).join(
    ""
  )}</tbody></table><p class="pt-d">Los seis tipos en el mismo suelo, con las medidas escritas en cada uno.</p>`;
}
function ptPanMat(r) {
  const p = r.pat,
    M = p.tipo
      ? ptMateriales(r).map(([q, u, d], i) => [i + 1, q, u, d])
      : pozoCorte(r, [], 0, 0, 524, false).M.map(([n, q, u, d]) => [n, q, u, d]);
  return `<table class="pt-tb"><thead><tr><th class="c">Ítem</th><th class="n">Cantidad</th><th>Und.</th><th>Descripción</th></tr></thead><tbody>${M.map(
    ([n, q, u, d]) =>
      `<tr><td class="c"><span class="pt-gl">${n}</span></td><td class="n">${fmt(q, Number.isInteger(+q.toFixed(2)) ? 0 : 1)}</td><td>${u}</td><td>${esc(d)}</td></tr>`
  ).join(
    ""
  )}</tbody></table><p class="pt-d">Cantidades para ${p.nVar > 1 ? `los ${p.nVar} electrodos` : "el electrodo"}, iguales a las de la lámina IE-03. La longitud del conductor, el tubo${p.tipo ? "" : ", la tapa, la sal, el carbón y la tierra"} y el ancho de la zanja son criterio. ${p.tipo ? "" : "Se cambian en «Materiales del pozo…»."}</p>`;
}
function ptPanSue(rho) {
  // Cada terreno, como un tramo en una escala logarítmica de 1 a 10 000 Ω·m
  const tope = Math.max(...TA2_06.map(x => x[3]), 1000),
    pos = v => (Math.log10(Math.max(1, v)) / Math.log10(tope)) * 100;
  return `<table class="pt-tb pt-su"><thead><tr><th></th><th>Terreno</th><th class="n">Ω·m</th><th>De menor a mayor resistividad</th><th>Usar</th></tr></thead><tbody>${TA2_06.map(
    ([s, n, a, b]) =>
      `<tr${rho >= a && rho <= b ? ' class="on"' : ""}><td>${s}</td><td>${esc(n)}</td><td class="n">${a} – ${b}</td><td><span class="pt-ra"><i style="left:${pos(a).toFixed(1)}%;width:${Math.max(1.5, pos(b) - pos(a)).toFixed(1)}%"></i><u style="left:${pos(rho).toFixed(1)}%"></u></span></td><td><button type="button" data-ptrho="${b}" title="Usar ${b} Ω·m, el mayor del terreno">${b}</button></td></tr>`
  ).join(
    ""
  )}</tbody></table><p class="pt-d">Tabla A2-06 del CNE: valores referenciales, dependen de la humedad del terreno. La línea marca los ${fmt(rho, 0)} Ω·m del proyecto. Sin medición use el mayor del terreno, y mida en campo (método de Wenner) antes de construir.</p>`;
}
