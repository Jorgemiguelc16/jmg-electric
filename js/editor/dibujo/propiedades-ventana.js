/* DISEÑO ELÉCTRICO · VENTANA PROPIEDADES (doble clic en un elemento del diseño)
   Con el estilo de las fichas de tipo de los programas de dibujo, como «Muros, puertas y ventanas del 3D»:
   - a la izquierda, la ficha: el símbolo DGE grande con su nombre y código, el alzado acotado de su montaje (piso,
     techo y la salida a su altura) y las acciones (girar, copiar, borrar);
   - a la derecha, sus datos en recuadros con título (Datos eléctricos, Montaje, Dibujo…).
   Los campos son los mismos del panel de propiedades (dsProps, js/editor/dibujo/diseno-propiedades.js) y se cambian
   igual (js/editor/dibujo/propiedades-cambios.js, que escucha a #elC): aquí solo se ordenan. Solo muestra: el diseño y
   el cálculo no cambian. Antes estaba al final de js/editor/dibujo/diseno-cinta.js. */
const EL_VW = ventanaMovil(document.querySelector("#elDlg .vw"), "jmg-electric-propiedades-ficha", {
  w: 780,
  h: 640,
  minW: 560,
  minH: 320
});
let EL_ID = null;
function elAbrir(id) {
  const el = dsD() && dsD().els.find(e => e.id === id);
  if (!el) return;
  EL_ID = id;
  DS_SEL.clear();
  PL_ASEL.clear();
  DS_SEL.add(id);
  $("elDlg").hidden = false;
  vwFondo();
  EL_VW.abrir();
  edProps();
  plSobreDibujar();
  elRender();
}
function elCerrar() {
  $("elDlg").hidden = true;
  EL_ID = null;
  vwFondo();
}
function elRender() {
  if ($("elDlg").hidden) return;
  const sel = dsSel();
  if (sel.length !== 1 || sel[0].id !== EL_ID) return elCerrar();
  $("elT").textContent = dsNomEl(sel[0]);
  const c = $("elC"),
    y = c.querySelector(".elw-der")?.scrollTop || 0;
  dsProps(c);
  elOrdenar(c, sel[0]);
  const d = c.querySelector(".elw-der");
  if (d) d.scrollTop = y;
}

/* ---------- Ficha a la izquierda y recuadros a la derecha ---------- */
// Altura de montaje de un símbolo: la suya, la del techo o la de Parámetros › Alturas; null si no tiene
function elAltura(el) {
  if (el.t !== "sim") return null;
  const techo = parseFloat(PROY.hTecho) || 2.9;
  if (Number.isFinite(el.h)) return { h: el.h, techo, propia: true };
  if (plArt(el.k)[1] === "T" || el.k === "luz") return { h: techo, techo, enTecho: true };
  const d = dsAlturaDef(el.k);
  return d != null ? { h: d, techo, propia: false } : null;
}
// Alzado acotado del muro visto de frente: piso, techo y la salida a su altura, con su cota desde el piso (las clases
// del dibujo acotado de js/editor/ambientes/aberturas-ventana.js)
function elAlzado(el) {
  const A = elAltura(el);
  if (!A) return "";
  const W = 230,
    y0 = 136,
    s = (y0 - 22) / Math.max(A.techo, A.h, 0.5),
    yT = y0 - A.techo * s,
    yh = y0 - Math.min(A.h, A.techo) * s,
    cx = 128,
    f = v => v.toFixed(1),
    // La salida: en el techo, la luminaria bajo la losa; un tablero, su caja con las filas de interruptores; en el muro, su
    // caja con la tapa
    sal = A.enTecho
      ? `<circle class="elw-eq" cx="${cx}" cy="${f(yT + 8)}" r="6.5"/><path class="elw-eq" d="M${cx - 4.6} ${f(yT + 3.4)}l9.2 9.2M${cx + 4.6} ${f(yT + 3.4)}l-9.2 9.2"/>`
      : el.k === "tab" || el.k === "bmed"
        ? `<rect class="elw-eq" x="${cx - 13}" y="${f(yh - 17)}" width="26" height="34" rx="1.5"/><path class="elw-eq" d="M${cx - 8} ${f(yh - 9)}h16M${cx - 8} ${f(yh - 3)}h16M${cx - 8} ${f(yh + 3)}h16"/>`
        : `<rect class="elw-eq" x="${cx - 8}" y="${f(yh - 8)}" width="16" height="16" rx="1.5"/><circle class="elw-eq" cx="${cx}" cy="${f(yh)}" r="3.2"/>`,
    // Cota desde el piso, a la izquierda del muro, con el número de pie para que quepa aunque la altura sea poca
    yc = A.enTecho ? yT : yh,
    cota =
      abwCota(30, y0, 30, yc, "", true) +
      `<text class="ct" x="27" y="${f((y0 + yc) / 2 + 3.5)}" text-anchor="end">${fmt(A.enTecho ? A.techo : A.h, 2)}</text>`;
  return `<svg class="abw-fig elw-alz" viewBox="0 0 ${W} ${y0 + 16}" role="img" aria-label="Altura de montaje">
    <rect class="mu" x="40" y="${f(yT)}" width="${W - 70}" height="${f(y0 - yT)}"/>
    <path class="pi" d="M16 ${y0}H${W - 16}"/><path class="te" d="M16 ${f(yT)}H${W - 16}"/>
    <text class="rt" x="${W - 16}" y="${y0 + 12}" text-anchor="end">piso</text>
    <text class="rt" x="${W - 16}" y="${f(yT - 4)}" text-anchor="end">techo ${fmt(A.techo, 2)}</text>
    <path class="te" d="M${cx} ${y0}V${f(A.enTecho ? yT + 14 : yh + 8)}" opacity="0.5"/>
    ${sal}${cota}
  </svg>
  <p class="elw-nota">${
    A.enTecho
      ? "En el techo: la altura del techo de Parámetros › Alturas"
      : A.propia
        ? "Altura propia de esta salida"
        : "La de Parámetros › Alturas (criterio): escriba otra en Montaje"
  }</p>`;
}
// Ordena lo que armó dsProps: lo de antes del primer título (nombre, símbolo, «Editar símbolo…») va a la ficha; cada
// título con sus filas, a un recuadro; los botones de girar, copiar y borrar, al pie de la ficha
function elOrdenar(c, el) {
  const izq = document.createElement("aside"),
    der = document.createElement("div"),
    ficha = document.createElement("section");
  izq.className = "elw-izq";
  der.className = "elw-der";
  ficha.className = "abw-g elw-ficha";
  ficha.innerHTML = `<h4>${el.t === "sim" ? "Símbolo" : "Elemento"}</h4>`;
  let g = null;
  for (const k of [...c.children]) {
    if (k.classList.contains("ed-ps")) {
      g = document.createElement("section");
      g.className = "abw-g elw-g";
      g.innerHTML = `<h4>${esc(k.textContent)}</h4>`;
      der.append(g);
      k.remove();
    } else if (k.classList.contains("ed-pacc")) izq.append(k);
    else (g || ficha).append(k);
  }
  izq.prepend(ficha);
  const alz = elAlzado(el);
  if (alz) ficha.insertAdjacentHTML("afterend", `<section class="abw-g elw-mont"><h4>Montaje</h4>${alz}</section>`);
  c.classList.add("elw");
  c.append(izq, der);
}
$("elDlg").addEventListener("click", e => {
  if (e.target.id === "elDlg") return elCerrar();
  const b = e.target.closest("[data-el]");
  if (b && b.dataset.el === "cerrar") elCerrar();
  else if (b && b.dataset.el === "max") EL_VW.maximizar();
});
$("elDlg").addEventListener("keydown", e => {
  if (e.key === "Escape") {
    e.preventDefault();
    elCerrar();
  }
  e.stopPropagation();
});
