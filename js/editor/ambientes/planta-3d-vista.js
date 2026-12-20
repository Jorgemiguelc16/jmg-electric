/* PLANTA EN 3D · LA VISTA EN EL EDITOR
   «2D | 3D» en la barra de estado del editor (y Vista › Vista 3D): el diseño se hace en 2D y se mira en 3D en el mismo
   lugar del plano, con el modelo de js/editor/ambientes/planta-3d.js. Arriba, qué se ve: hasta qué piso, las paredes,
   el circuito resaltado, las salidas, tuberías, alturas y el plano en el piso, y «Guardar imagen» (PNG con los
   nombres). Un clic en una salida, una tubería, una caja o un montante muestra su ficha y resalta su circuito; «Ver
   en el plano» vuelve al 2D con ese elemento elegido. Los cambios del diseño (y Ctrl+Z) rehacen la vista sola. */
let P3_ON = false,
  P3_G = null,
  P3_FICHA = null,
  P3_T = 0;
const p3Zona = () => $("p3Zona");
// Circuitos con algo dibujado: [[«tablero|circuito», «TD-1 · C-1»]…], por tablero y número
function p3Circuitos() {
  const D = dsD();
  if (!D) return [];
  const tabs = new Map(D.els.filter(e => e.k === "tab").map(e => [e.id, e.nom || "TG"])),
    K = new Map();
  D.els.forEach(e => {
    if (!e.tab || !tabs.has(e.tab) || e.ali) return;
    [e.cir, ...(e.t === "tub" ? e.cx || [] : [])].filter(Boolean).forEach(c => K.set(`${e.tab}|${c}`, [e.tab, c]));
  });
  return [...K.entries()]
    .sort(
      ([, a], [, b]) =>
        tabs.get(a[0]).localeCompare(tabs.get(b[0]), "es", { numeric: true }) ||
        a[1].localeCompare(b[1], "es", { numeric: true })
    )
    .map(([k, [t, c]]) => [k, `${tabs.get(t)} · ${c}`]);
}
// Pasa a 3D (true) o a 2D (false)
function p3Modo(on) {
  if (on && (!EPL || !apAreas().length)) {
    toast("Marque las áreas de los ambientes (Insertar › Área) para ver la planta en 3D");
    on = false;
  }
  P3_ON = !!on;
  p3Zona().hidden = !P3_ON;
  $("editor").classList.toggle("ed-3d", P3_ON);
  document
    .querySelectorAll("[data-ed3d]")
    .forEach(b => b.setAttribute("aria-pressed", String(b.dataset.ed3d === (P3_ON ? "3d" : "2d"))));
  if (P3_ON) {
    T3.vista = "iso";
    p3Render();
  } else {
    // Suelta el lienzo común, que pasa a la próxima vista 3D que se abra
    $("p3Vista").innerHTML = "";
    P3_FICHA = null;
    plDibujar();
  }
}
// Arma la barra y monta la escena; conservar: no cambia la cámara (al resaltar o al cambiar el diseño)
function p3Render(conservar) {
  if (!P3_ON || !EPL) return;
  const G = (P3_G = p3Modelo()),
    pisos = [["todo", "Todo el edificio"], ...G.pisos.map(q => [q.k, `Hasta ${q.n.toLowerCase()}`])],
    cirs = p3Circuitos();
  if (P3.res && !cirs.some(([k]) => k === P3.res)) P3.res = "";
  const op = (L, v) =>
      L.map(([k, n]) => `<option value="${esc(k)}"${k === v ? " selected" : ""}>${esc(n)}</option>`).join(""),
    chk = (k, n, t, dis) =>
      `<label class="p3-chk" title="${t}"><input type="checkbox" data-p3c="${k}"${P3[k] ? " checked" : ""}${dis ? " disabled" : ""}>${n}</label>`;
  $("p3Barra").innerHTML =
    `<label class="p3-sel">Pisos<select data-p3s="sel">${op(pisos, P3.sel)}</select></label>` +
    `<label class="p3-sel">Paredes<select data-p3s="pared">${op(
      [
        ["solida", "Completas"],
        ["baja", "Bajas (1 m)"],
        ["vidrio", "Transparentes"]
      ],
      P3.pared
    )}</select></label>` +
    `<label class="p3-sel">Resaltar<select data-p3s="res"${cirs.length ? "" : " disabled"}>${op([["", cirs.length ? "Ningún circuito" : "Sin circuitos"], ...cirs], P3.res)}</select></label>` +
    `<span class="p3-chks">${chk("sal", "Salidas", "Luminarias, interruptores, tomacorrientes, tableros… a su altura de montaje")}${chk("tub", "Tuberías", "Tuberías, bajadas, cajas y montantes, como los mide el cálculo")}${chk("alt", "Alturas", "La altura de montaje de cada salida", !P3.sal)}${chk("plano", "Plano en el piso", "El plano de arquitectura en líneas sobre el piso")}</span>` +
    `<button type="button" class="btn sm sec" data-p3i title="Guarda lo que se ve como imagen PNG, con los nombres">Guardar imagen</button>`;
  if (!conservar || !$("p3Vista").querySelector(".pt-3l")) $("p3Vista").innerHTML = t3Html([["cotas", "Nombres"]]);
  $("p3Nota").textContent =
    `Arrastre para girar, rueda para acercar, botón derecho para desplazar; clic en un elemento para ver su ficha. ${G.notas}`;
  if (conservar) T3.vista = null;
  t3Montar($("p3Vista").querySelector(".pt-3l"), G, p3Escena, "planta del proyecto", () => p3Render(true));
  p3Ficha();
}
// Los cambios del diseño (edCambio, deshacer) rehacen la vista si está a la vista
function p3Cambio() {
  if (!P3_ON) return;
  clearTimeout(P3_T);
  P3_T = setTimeout(() => p3Render(true), 250);
}
/* ---------- Clic en la vista: el elemento más cercano al ojo bajo el cursor ---------- */
function p3Elegir(cx, cy) {
  const cv = T3.cv,
    G = P3_G;
  if (!cv || !G) return null;
  const r = cv.getBoundingClientRect(),
    K = t3Camara(r.width / r.height),
    px = q => {
      const [x, y] = K.a(q);
      return [x * r.width, y * r.height];
    },
    m = [cx - r.left, cy - r.top],
    segD = (a, b) => {
      const [p, q] = [px(a), px(b)],
        d = [q[0] - p[0], q[1] - p[1]],
        l = d[0] * d[0] + d[1] * d[1] || 1,
        t = Math.max(0, Math.min(1, ((m[0] - p[0]) * d[0] + (m[1] - p[1]) * d[1]) / l));
      return [
        Math.hypot(m[0] - p[0] - d[0] * t, m[1] - p[1] - d[1] * t),
        t3esc(
          a.map((v, i) => v + (b[i] - v) * t),
          K.f
        )
      ];
    };
  let mej = null;
  const prueba = (id, d, z, tol) => {
    if (d < tol && (!mej || z > mej.z + 0.05 || (Math.abs(z - mej.z) <= 0.05 && d < mej.d))) mej = { id, d, z };
  };
  G.sims.forEach(s => {
    const q = px(s.p);
    prueba(s.id, Math.hypot(q[0] - m[0], q[1] - m[1]), t3esc(s.p, K.f) + 0.1, 13);
  });
  G.cajas.forEach(c => {
    const q = px(c.p);
    prueba(c.id, Math.hypot(q[0] - m[0], q[1] - m[1]), t3esc(c.p, K.f), 11);
  });
  [...G.tubs.map(t => [t.id, t.pts]), ...G.verts.map(v => [v.id, v.p]), ...G.mon.map(v => [v.id, v.p])].forEach(
    ([id, pts]) => {
      for (let j = 1; j < pts.length; j++) {
        const [d, z] = segD(pts[j - 1], pts[j]);
        prueba(id, d, z, 7);
      }
    }
  );
  return mej && mej.id;
}
// Ficha del elemento elegido, arriba a la derecha de la vista
function p3Ficha() {
  const box = $("p3Ficha"),
    el = P3_FICHA && dsD() && dsD().els.find(e => e.id === P3_FICHA);
  box.hidden = !el;
  if (!el) return;
  const f = EPL.f || 1,
    tabN = id => {
      const t = dsD().els.find(e => e.id === id);
      return t ? t.nom || "TG" : "—";
    },
    cirs = [el.cir, ...(el.t === "tub" ? el.cx || [] : [])].filter(Boolean),
    s = P3_G && P3_G.sims.find(q => q.id === el.id),
    ip = EPL.plantas.length ? dpPlantaEl(el) : -1,
    fila = (k, v) => `<tr><th>${k}</th><td>${esc(v)}</td></tr>`,
    modo = { piso: "por el piso", pared: "por la pared" }[el.modo] || "por el techo";
  let tit, filas;
  if (el.t === "tub") {
    tit = el.ali ? "Tubería de alimentador" : `Tubería ${modo}`;
    filas =
      fila(
        "Circuito",
        cirs.length ? cirs.map(c => `${tabN(el.tab)} · ${c}`).join(", ") : el.ali ? "Alimentador" : "Sin circuito"
      ) + fila("Largo en planta", `${fmt(dsLargo(el) * f, 2)} m`);
  } else {
    tit = DS_CAT[el.k] ? DS_CAT[el.k].n : "Elemento";
    filas =
      fila("Código", dsCodTxt(el.k)) +
      (el.k === "tab"
        ? fila("Tablero", el.nom || "TG")
        : fila("Circuito", el.cir ? `${tabN(el.tab)} · ${el.cir}` : "Sin circuito")) +
      (s ? fila("Altura de montaje", `${fmt(s.h, 2)} m${Number.isFinite(el.h) ? " (la suya)" : " (Parámetros)"}`) : "");
  }
  if (ip >= 0) filas += fila("Planta", EPL.plantas[ip].n || "");
  const k = el.tab && cirs.length ? `${el.tab}|${cirs[0]}` : "";
  box.innerHTML = `<div class="p3-ft"><b>${esc(tit)}</b><button type="button" class="ed-x" data-p3f="x" aria-label="Cerrar la ficha">×</button></div><table>${filas}</table><div class="p3-fb">${k ? `<button type="button" class="btn sm sec" data-p3f="res" data-k="${esc(k)}">${P3.res === k ? "Quitar el resaltado" : "Resaltar su circuito"}</button>` : ""}<button type="button" class="btn sm" data-p3f="plano">Ver en el plano</button></div>`;
}
// Vuelve al 2D con el elemento elegido y a la vista
function p3VerEnPlano(id) {
  p3Modo(false);
  DS_SEL.clear();
  PL_ASEL.clear();
  DS_SEL.add(id);
  const bb = dsSel().map(dsBBox);
  if (bb.length) {
    const [x0, y0, x1, y1] = bb[0],
      m = Math.max(x1 - x0, y1 - y0, 3 / EPL.f) * 0.6;
    plVer(x0 - m, y0 - m, x1 + m, y1 + m);
  }
  edProps();
  plSobreDibujar();
}
/* ---------- Imagen ---------- */
function p3Imagen() {
  const cv = T3.cv;
  if (!cv || !cv.isConnected) return;
  // El lienzo no guarda su dibujo: se dibuja y se copia en el mismo momento
  t3Dibujar();
  const W = cv.width,
    H = cv.height,
    o = document.createElement("canvas"),
    g = o.getContext("2d"),
    svg = cv.parentElement.querySelector("svg").cloneNode(true),
    nombre = `Planta 3D - ${(($("p_nombre") || {}).value || "proyecto").replace(/[\\/:*?"<>|]/g, "").trim() || "proyecto"}.png`;
  o.width = W;
  o.height = H;
  g.drawImage(cv, 0, 0);
  svg.setAttribute("width", W);
  svg.setAttribute("height", H);
  svg.insertAdjacentHTML(
    "afterbegin",
    "<style>text{font:11px Arial,Helvetica,sans-serif;fill:#14212e;paint-order:stroke;stroke:#fff;stroke-width:3.5px;stroke-linejoin:round}.ra{font-weight:700;font-size:11.5px}.no{fill:#46525f}</style>"
  );
  const im = new Image();
  im.onload = () => {
    g.drawImage(im, 0, 0, W, H);
    o.toBlob(b => {
      descargarLocal(b, nombre);
      toast(`Imagen guardada: ${nombre}`);
    }, "image/png");
  };
  im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(svg));
}
/* ---------- Eventos ---------- */
document.addEventListener("click", e => {
  const b = e.target.closest("[data-ed3d], [data-p3-abrir]");
  if (b) p3Modo(b.dataset.ed3d ? b.dataset.ed3d === "3d" : !P3_ON);
});
p3Zona().addEventListener("change", e => {
  const s = e.target.dataset.p3s,
    c = e.target.dataset.p3c;
  if (s) P3[s] = e.target.value;
  else if (c) P3[c] = e.target.checked;
  else return;
  // Otros pisos: la vista se acomoda; lo demás conserva la cámara
  if (s === "sel") T3.vista = "iso";
  p3Render(s !== "sel");
});
p3Zona().addEventListener("click", e => {
  const f = e.target.closest("[data-p3f]");
  if (e.target.closest("[data-p3i]")) return p3Imagen();
  if (!f) return;
  const a = f.dataset.p3f;
  if (a === "x") {
    P3_FICHA = null;
    return p3Ficha();
  }
  if (a === "plano") return p3VerEnPlano(P3_FICHA);
  if (a === "res") {
    P3.res = P3.res === f.dataset.k ? "" : f.dataset.k;
    p3Render(true);
  }
});
// Un clic (sin arrastrar) en el lienzo elige lo que está debajo
let P3_PD = null;
p3Zona().addEventListener(
  "pointerdown",
  e => (P3_PD = e.button === 0 && e.target.tagName === "CANVAS" ? [e.clientX, e.clientY] : null),
  true
);
// El botón se suelta donde sea (el visor captura el puntero)
document.addEventListener(
  "pointerup",
  e => {
    const d = P3_PD;
    P3_PD = null;
    if (!P3_ON || !d || Math.hypot(e.clientX - d[0], e.clientY - d[1]) > 4) return;
    const id = p3Elegir(e.clientX, e.clientY);
    P3_FICHA = id;
    const el = id && dsD().els.find(x => x.id === id),
      c = el && el.tab && el.cir ? `${el.tab}|${el.cir}` : "";
    // Al elegir algo de un circuito, se resalta ese circuito
    if (c && P3.res !== c) {
      P3.res = c;
      p3Render(true);
    } else p3Ficha();
  },
  true
);
// Al salir del editor, vuelve al 2D
new MutationObserver(() => {
  if ($("editor").hidden && P3_ON) p3Modo(false);
}).observe($("editor"), { attributes: true, attributeFilter: ["hidden"] });
