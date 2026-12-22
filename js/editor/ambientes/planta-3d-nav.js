/* PLANTA EN 3D · BARRA DE NAVEGACIÓN, CUBO DE VISTAS Y PROPIEDADES DE LA VISTA
   · La barra de la vista 3D es como la del plano: a la derecha, semitransparente, con su agarre para moverla (doble
     clic en el agarre: a su lugar) y el botón para ponerla horizontal o vertical (DSU.navH, el mismo del plano). Su
     posición es propia (DSU.nav3Pos, fracción de la vista) y se guarda en esta computadora.
   · Arriba a la derecha, el cubo de vistas, como en los programas de dibujo: muestra hacia dónde se mira; clic en una
     cara, esa vista (Arriba, Frente, Atrás, Izquierda, Derecha); arrastrarlo gira en cualquier sentido; la casita, la
     isométrica; las flechas, 90° a cada lado. Se redibuja con la cámara (T3.alPintar).
   · Sin nada elegido, el panel Propiedades muestra lo que se ve en el 3D (antes, la nota de abajo de la vista). */
// Lo que lleva la barra: herramientas, acercar, alejar, encuadrar y girar sola
const P3_NAV = [
  ["elegir", "Elegir", "Elegir: clic en un elemento para ver su ficha; arrastrar no mueve la vista"],
  [
    "girar",
    "Girar",
    "Girar (órbita): arrastre para girar el edificio en cualquier sentido; clic en un elemento: su ficha"
  ],
  ["mano", "Mano", "Mano: arrastre para desplazar la vista (también con el botón derecho o la rueda presionada)"],
  ["mas", "Acercar", "Acercar (también: rueda del mouse)"],
  ["men", "Alejar", "Alejar (también: rueda del mouse)"],
  ["ajustar", "Encuadrar", "Encuadrar todo el edificio"],
  ["sola", "Girar sola", "Girar sola: el edificio da vueltas despacio (para presentar)"]
];
const P3_SVG = (d, w = 1.7) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
function p3NavHtml() {
  const b = ([k, n, t]) =>
    `<button type="button" data-p3n="${k}" title="${t}" aria-label="${n}">${P3_SVG(P3_ICO[k])}</button>`;
  return (
    `<div class="pl-nav p3-nav" role="toolbar" aria-label="Control de la vista 3D">` +
    `<span class="pl-nav-asa" title="Arrastre para mover la barra · doble clic: a su lugar" aria-hidden="true"></span>` +
    P3_NAV.map(b).join("") +
    `<button type="button" data-navg="girar" data-p3g="girar" title="Barra horizontal o vertical">${P3_SVG('<path d="M4 9h11l-3-3M20 15H9l3 3"/>', 1.6)}</button>` +
    `</div>` +
    `<div class="p3-cubo" aria-label="Cubo de vistas"><button type="button" class="p3-cb-casa" data-t3="iso" title="Isométrica (también: doble clic en la vista)" aria-label="Isométrica">${P3_SVG('<path d="M4 11.5 12 5l8 6.5M6.5 9.5V19h11V9.5"/>', 1.8)}</button>` +
    `<button type="button" class="p3-cb-g i" data-p3n="gm90" title="Girar 90° a la izquierda" aria-label="Girar 90° a la izquierda">${P3_SVG('<path d="M19 8a9 9 0 0 0-14 4"/><path d="m5 7 0 5 5 0"/>', 1.8)}</button>` +
    `<button type="button" class="p3-cb-g d" data-p3n="g90" title="Girar 90° a la derecha" aria-label="Girar 90° a la derecha">${P3_SVG('<path d="M5 8a9 9 0 0 1 14 4"/><path d="m19 7 0 5-5 0"/>', 1.8)}</button>` +
    `<svg class="p3-cb" viewBox="0 0 96 96" role="group" aria-label="Caras del cubo: clic para esa vista, arrastre para girar"></svg></div>`
  );
}
// Pone la barra donde la dejó el usuario (o a la derecha, centrada) y en su orientación
function p3NavPoner() {
  const v = $("p3Vista"),
    n = v && v.querySelector(".p3-nav"),
    c = v && v.querySelector(".pt-3d");
  if (!n || !c) return;
  const p = DSU.nav3Pos;
  n.classList.toggle("horiz", !!DSU.navH);
  n.classList.toggle("libre", Array.isArray(p));
  if (Array.isArray(p)) {
    const W = c.clientWidth,
      H = c.clientHeight;
    n.style.left = Math.max(2, Math.min(W - n.offsetWidth - 2, p[0] * W)) + "px";
    n.style.top = Math.max(2, Math.min(H - n.offsetHeight - 2, p[1] * H)) + "px";
    n.style.right = "auto";
  } else n.style.left = n.style.top = n.style.right = "";
}
// Mover la barra por su agarre
p3Zona().addEventListener("pointerdown", e => {
  const asa = e.target.closest(".p3-nav .pl-nav-asa");
  if (!asa) return;
  e.preventDefault();
  e.stopPropagation();
  const n = asa.parentElement,
    c = n.closest(".pt-3d"),
    S = parseFloat(getComputedStyle($("ws")).zoom) || 1,
    r0 = n.getBoundingClientRect(),
    dx = (e.clientX - r0.left) / S,
    dy = (e.clientY - r0.top) / S;
  try {
    asa.setPointerCapture(e.pointerId);
  } catch (_) {}
  n.classList.add("drag");
  const mv = ev => {
    const r = c.getBoundingClientRect();
    DSU.nav3Pos = [((ev.clientX - r.left) / S - dx) / c.clientWidth, ((ev.clientY - r.top) / S - dy) / c.clientHeight];
    p3NavPoner();
  };
  // Lo que pasa en la vista 3D no sale de ella (planta-3d-vista.js): se escucha en la zona del 3D
  const Z = p3Zona(),
    up = () => {
      n.classList.remove("drag");
      Z.removeEventListener("pointermove", mv);
      Z.removeEventListener("pointerup", up);
      dsGuardarPref();
    };
  Z.addEventListener("pointermove", mv);
  Z.addEventListener("pointerup", up);
});
p3Zona().addEventListener("dblclick", e => {
  if (!e.target.closest(".p3-nav .pl-nav-asa")) return;
  DSU.nav3Pos = null;
  dsGuardarPref();
  p3NavPoner();
});
document.addEventListener("click", e => {
  if (!e.target.closest(".p3-nav [data-p3g='girar']")) return;
  DSU.navH = !DSU.navH;
  dsGuardarPref();
  p3NavPoner();
  if (typeof plNavPoner === "function") plNavPoner();
});
/* ---------- Cubo de vistas ---------- */
// Caras: la vista que da (P3_VISTAS), su normal y su nombre. Abajo no hay vista (la cámara no baja tanto)
const P3_CARAS = [
  ["sup", [0, 0, 1], "ARRIBA"],
  ["fre", [0, -1, 0], "FRENTE"],
  ["atr", [0, 1, 0], "ATRÁS"],
  ["izq", [-1, 0, 0], "IZQ."],
  ["der", [1, 0, 0], "DER."]
];
function p3Cubo() {
  const sv = P3_ON && $("p3Vista") && $("p3Vista").querySelector(".p3-cb");
  if (!sv) return;
  const { f, s, u } = t3Ejes(),
    R = 24,
    // La cara de la vista de ahora (la cámara en su ángulo, aunque se haya llegado girando)
    V = (P3_G && P3_G.vistas) || {},
    igual = k => V[k] && Math.abs(((T3.yaw - V[k][0] + 540) % 360) - 180) < 1 && Math.abs(T3.pit - V[k][1]) < 1,
    C = 48,
    pr = p => [C + R * t3esc(p, s), C - R * t3esc(p, u)].map(v => v.toFixed(1)).join(","),
    caras = P3_CARAS.map(([k, n, t]) => ({ k, n, t, d: t3esc(n, f) }))
      .filter(c => c.d > 0.03)
      .sort((a, b) => a.d - b.d),
    // Sombra suave del cubo en el piso (la base, un poco más ancha)
    base = [
      [-1.35, -1.35],
      [1.35, -1.35],
      [1.35, 1.35],
      [-1.35, 1.35]
    ]
      .map(([x, y]) => pr([x, y, -1]))
      .join(" ");
  sv.innerHTML =
    `<polygon class="p3-cb-sombra" points="${base}"/>` +
    caras
      .map(({ k, n, t, d }) => {
        const a = n[2] ? [1, 0, 0] : [0, 0, 1],
          b = t3cruz(n, a),
          Q = [
            [1, 1],
            [1, -1],
            [-1, -1],
            [-1, 1]
          ].map(([p, q]) => pr(n.map((v, i) => v + a[i] * p + b[i] * q))),
          [x, y] = pr(n).split(","),
          activa = igual(k);
        return (
          `<g class="p3-cb-cara${activa ? " on" : ""}" data-t3="${k}" style="--l:${(0.82 + 0.18 * d).toFixed(3)}"><title>Vista: ${t === "IZQ." ? "izquierda" : t === "DER." ? "derecha" : t.toLowerCase()}</title>` +
          `<polygon points="${Q.join(" ")}"/>` +
          (d > 0.35
            ? `<text x="${x}" y="${y}" style="opacity:${Math.min(1, (d - 0.35) * 2.5).toFixed(2)}">${t}</text>`
            : "") +
          `</g>`
        );
      })
      .join("");
}
// Arrastrar en el cubo: gira como en la vista; un clic sin arrastrar elige la cara
let P3_CB = null;
p3Zona().addEventListener("pointerdown", e => {
  const sv = e.target.closest(".p3-cb");
  if (!sv || e.button !== 0) return;
  P3_CB = { x: e.clientX, y: e.clientY, mov: false, sv, id: e.pointerId };
});
p3Zona().addEventListener("pointermove", e => {
  if (!P3_CB || P3_CB.cancela || !e.buttons) return;
  const dx = e.clientX - P3_CB.x,
    dy = e.clientY - P3_CB.y;
  if (!P3_CB.mov && Math.hypot(dx, dy) < 3) return;
  // Al empezar a arrastrar, el cubo sigue al mouse aunque salga de él (un clic quieto elige la cara de abajo)
  if (!P3_CB.mov)
    try {
      P3_CB.sv.setPointerCapture(P3_CB.id);
    } catch (_) {}
  P3_CB.mov = true;
  if (P3_GIRA) p3GirarSola(false);
  t3Girar(-dx * 0.9, dy * 0.9);
  P3_CB.x = e.clientX;
  P3_CB.y = e.clientY;
  t3Pintar();
});
p3Zona().addEventListener("pointerup", () => {
  if (!P3_CB || P3_CB.cancela) return;
  const mov = P3_CB.mov;
  P3_CB = mov ? { cancela: true } : null;
  if (mov) {
    if (T3.trasGirar) T3.trasGirar();
    // El clic que sigue al arrastre no elige una cara
    setTimeout(() => (P3_CB = null), 0);
  }
});
// Un clic en una cara después de arrastrar no cambia la vista
document.addEventListener(
  "click",
  e => {
    if (P3_CB && P3_CB.cancela && e.target.closest(".p3-cb")) {
      e.stopPropagation();
      P3_CB = null;
    }
  },
  true
);
/* ---------- Panel Propiedades en el 3D, sin nada elegido ---------- */
function p3Props(c) {
  const G = P3_G;
  if (!G) return false;
  const fila = (k, v) => `<div class="ed-pf"><span>${k}</span><b>${v}</b></div>`,
    sel = G.pisos.find(q => q.k === P3.sel),
    notas = String(G.notas || "")
      .split(/(?<=\.) (?=[A-ZÁÉÍÓÚÑ0-9])/)
      // Sin lo que ya está en las filas de arriba
      .filter(t => t && !/^(Entrepiso|Tuberías:|\d+ salidas? a su altura)/.test(t));
  c.innerHTML =
    `<div class="ed-pt">Vista 3D<small>${esc(sel ? `Hasta ${sel.n}` : "Todo el edificio")} · ${G.pisos.length} piso${G.pisos.length === 1 ? "" : "s"}</small></div>` +
    dsSec("Lo que se ve") +
    fila("Entrepiso", `${fmt(p3Num("hEnt", 3.1), 2)} m<small>techo ${fmt(G.hT, 2)} m · Parámetros › Alturas</small>`) +
    (G.metros
      ? fila("Tuberías", `${fmt(G.metros.h, 1)} m<small>${fmt(G.metros.v, 1)} m verticales y montantes</small>`)
      : "") +
    (P3.sal ? fila("Salidas", `${G.sims.length}<small>a su altura de montaje (la del cálculo)</small>`) : "") +
    (G.aviso ? `<p class="ds-crit"><b>⚠</b> ${esc(G.aviso)}</p>` : "") +
    notas.map(t => `<p class="ds-crit">${esc(t)}</p>`).join("") +
    dsSec("Mouse") +
    `<p class="ds-crit ds-crit0">Arrastre: según la herramienta de la barra (girar, mano o elegir) · botón derecho o rueda presionada: desplazar · rueda: acercar · doble clic: isométrica · flechas del teclado: girar · clic en un elemento: su ficha. El cubo de arriba a la derecha da las vistas y se arrastra para girar.</p>`;
  return true;
}
// Si la vista cambia de tamaño (paneles, pantalla amplia), la barra no se sale
new ResizeObserver(() => P3_ON && p3NavPoner()).observe(p3Zona());
