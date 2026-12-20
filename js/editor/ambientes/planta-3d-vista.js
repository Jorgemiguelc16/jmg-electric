/* PLANTA EN 3D · LA VISTA EN EL EDITOR
   «2D | 3D» en la barra de estado del editor (y Vista › Vista 3D): el diseño se hace en 2D y se mira en 3D en el mismo
   lugar del plano, con el modelo de js/editor/ambientes/planta-3d.js. Arriba, qué se ve: hasta qué piso, las paredes,
   el circuito resaltado, las salidas, tuberías, alturas y el plano en el piso, y «Guardar imagen» (PNG con los
   nombres). Un clic en una salida, una tubería, una caja o un montante muestra su ficha y resalta su circuito; «Ver
   en el plano» vuelve al 2D con ese elemento elegido. Los cambios del diseño (y Ctrl+Z) rehacen la vista sola.
   A la izquierda, el panel de control: elegir (la vista no se mueve), girar o mano (desplazar) al arrastrar, acercar,
   alejar, encuadrar y girar sola. Abajo, las vistas (isométrica, arriba, frente, atrás, izquierda, derecha, girar
   90°) y «Enfocar» un ambiente. Los clics, la rueda y las teclas de la vista 3D no llegan al plano 2D. */
let P3_ON = false,
  P3_G = null,
  P3_FICHA = null,
  P3_T = 0,
  P3_HERR = "girar",
  P3_FOCO = "",
  P3_GIRA = 0;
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
    P3_FOCO = "";
    p3Render();
  } else {
    // Suelta el lienzo común, que pasa a la próxima vista 3D que se abra, con su manejo de siempre
    p3GirarSola(false);
    $("p3Vista").innerHTML = "";
    P3_FICHA = null;
    T3.herr = "girar";
    T3.noche = 0;
    T3.trasGirar = null;
    plDibujar();
  }
}
// Ambientes de todos los pisos, para «Enfocar»: [[id, nombre, piso]…]
function p3Ambientes() {
  const A = apAreas(),
    r = [],
    varios = P3_G.pisos.length > 1;
  P3_G.pisos.forEach(q =>
    q.plantas.forEach(({ i }) =>
      A.filter(a => !apEsPiso(a, A) && (i < 0 || dpPlantaEl(a) === i)).forEach(a =>
        r.push([a.id, `${a.ar.n || PL_TAREA[a.ar.tp] || "Área"}${varios ? ` · ${q.n}` : ""}`, q.k])
      )
    )
  );
  return r;
}
const P3_ICO = {
  elegir: '<path d="M6 3.5 18 12l-5.6 1.2 3 6.3-2.2 1-3-6.3L6 18z"/>',
  girar:
    '<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M18.5 2.5v4h-4"/><ellipse cx="12" cy="12" rx="3.2" ry="8" opacity=".55"/>',
  mano: '<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12M11 11V4.5a1.5 1.5 0 0 1 3 0V12M14 11V5.5a1.5 1.5 0 0 1 3 0V13M8 13v-2.5a1.5 1.5 0 0 0-3 0V14a7 7 0 0 0 7 7h1a6 6 0 0 0 6-6v-3.5a1.5 1.5 0 0 0-3 0"/>',
  mas: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5M8 10.5h5M10.5 8v5"/>',
  men: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5M8 10.5h5"/>',
  ajustar: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
  sola: '<path d="M12 3a9 9 0 1 1-8.3 5.5"/><path d="M3.5 3.5V9H9"/><path d="m10 9 5 3-5 3z"/>'
};
// Lugar del lienzo con el panel de control (izquierda) y la barra de vistas (abajo)
function p3HtmlVista() {
  const b = (k, n, t) =>
      `<button type="button" data-p3n="${k}" title="${t}" aria-label="${n}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${P3_ICO[k]}</svg></button>`,
    v = (k, n, t) => `<button type="button" data-t3="${k}" title="${t}">${n}</button>`;
  return (
    `<div class="pt-3d"><div class="pt-3l"></div>` +
    `<div class="pl-nav p3-nav" role="toolbar" aria-label="Control de la vista 3D">` +
    b("elegir", "Elegir", "Elegir: clic en un elemento para ver su ficha; arrastrar no mueve la vista") +
    b("girar", "Girar", "Girar: arrastre para girar el edificio (clic en un elemento: su ficha)") +
    b("mano", "Mano", "Mano: arrastre para desplazar la vista (también con el botón derecho o la rueda presionada)") +
    b("mas", "Acercar", "Acercar (también: rueda del mouse)") +
    b("men", "Alejar", "Alejar (también: rueda del mouse)") +
    b("ajustar", "Encuadrar", "Encuadrar todo el edificio") +
    b("sola", "Girar sola", "Girar sola: el edificio da vueltas despacio (para presentar)") +
    `</div><div class="pt-3b" role="toolbar" aria-label="Vistas">` +
    v("iso", "Isométrica", "Desde una esquina, de arriba") +
    `<button type="button" data-p3n="g90" title="Gira la vista 90° alrededor del edificio">Girar 90°</button><i></i>` +
    v("sup", "Arriba", "Desde arriba, como el plano") +
    v("fre", "Frente", "Desde el frente (abajo del plano)") +
    v("atr", "Atrás", "Desde atrás (arriba del plano)") +
    v("izq", "Izquierda", "Desde la izquierda") +
    v("der", "Derecha", "Desde la derecha") +
    `<i></i><label class="p3-sel">Enfocar<select data-p3e></select></label>` +
    `<i></i><label><input type="checkbox" data-t3c="cotas"${T3.cotas ? " checked" : ""}>Nombres</label></div></div>`
  );
}
// Marca la herramienta y lo que está encendido en el panel
function p3Panel() {
  const z = $("p3Vista");
  z.dataset.herr = P3_HERR;
  z.querySelectorAll("[data-p3n]").forEach(b =>
    b.classList.toggle("on", b.dataset.p3n === P3_HERR || (b.dataset.p3n === "sola" && !!P3_GIRA))
  );
  const s = z.querySelector("[data-p3e]");
  if (s && P3_G)
    s.innerHTML = [["", "Todo el edificio"], ...p3Ambientes()]
      .map(([k, n]) => `<option value="${esc(k)}"${k === P3_FOCO ? " selected" : ""}>${esc(n)}</option>`)
      .join("");
}
// Acerca la vista a un ambiente (y muestra hasta su piso); "" vuelve a todo el edificio
function p3Enfocar(id) {
  P3_FOCO = id;
  T3.zoom = 1;
  T3.pan = [0, 0];
  const am = id && p3Ambientes().find(a => a[0] === id);
  if (am && P3.sel !== am[2] && P3_G.pisos.findIndex(q => q.k === am[2]) < P3_G.pisos.length - 1) {
    P3.sel = am[2];
    p3Render(true);
  }
  const a = id && P3_G.amb.find(x => x.id === id);
  if (a && T3.cv) {
    const r = T3.cv.getBoundingClientRect(),
      K = t3Camara(r.width / r.height),
      Q = a.P.flatMap(([x, y]) => [K.a([x, y, a.z]), K.a([x, y, a.z + a.h])]).map(([u, v]) => [2 * u - 1, 1 - 2 * v]),
      lim = j => [Math.min(...Q.map(q => q[j])), Math.max(...Q.map(q => q[j]))],
      [[x0, x1], [y0, y1]] = [lim(0), lim(1)],
      z = Math.max(1, Math.min(12, 0.85 / Math.max((x1 - x0) / 2, (y1 - y0) / 2, 0.01)));
    T3.zoom = z;
    T3.pan = [(-z * (x0 + x1)) / 2, (-z * (y0 + y1)) / 2];
  }
  t3Pintar();
  p3Panel();
}
// Girar sola: unas vueltas lentas; se detiene al tocar la vista
function p3GirarSola(on) {
  cancelAnimationFrame(P3_GIRA);
  P3_GIRA = 0;
  if (on && P3_ON) {
    let t0 = performance.now(),
      u = t0;
    const paso = t => {
      if (!P3_ON || !T3.cv || !T3.cv.isConnected) return (P3_GIRA = 0);
      t3Girar(-(t - t0) * 0.012, 0);
      t0 = t;
      t3Pintar();
      if (t - u > 400) {
        u = t;
        p3Fondo();
      }
      P3_GIRA = requestAnimationFrame(paso);
    };
    P3_GIRA = requestAnimationFrame(paso);
  }
  if (P3_ON) p3Panel();
}
// «Abiertas hacia la vista»: al terminar de girar, si cambian las paredes que miran al ojo, se rehace la escena
function p3Fondo() {
  if (!P3_ON || P3.pared !== "fondo" || !P3_G) return;
  const abre = p3Abiertas();
  if (P3_G.muros.map(m => (abre(m.n) ? 1 : 0)).join("") !== P3_G.firma) p3Render(true);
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
    `<label class="p3-sel">Paredes<select data-p3s="pared">${op(P3_PAREDES, P3.pared)}</select></label>` +
    `<label class="p3-sel" title="Noche: cómo iluminan las luminarias; mapa: la iluminancia en el piso de cada ambiente, en lux">Luz<select data-p3s="luz">${op(
      [
        ["dia", "Día"],
        ["noche", "Noche (simulación)"],
        ["lux", "Mapa de iluminancia"]
      ],
      P3.luz
    )}</select></label>` +
    `<label class="p3-sel">Resaltar<select data-p3s="res"${cirs.length ? "" : " disabled"}>${op([["", cirs.length ? "Ningún circuito" : "Sin circuitos"], ...cirs], P3.res)}</select></label>` +
    `<span class="p3-chks">${chk("sal", "Salidas", "Luminarias, interruptores, tomacorrientes, tableros… a su altura de montaje")}${chk("tub", "Tuberías", "Tuberías, bajadas, cajas y montantes, como los mide el cálculo")}${chk("alt", "Alturas", "La altura de montaje de cada salida", !P3.sal)}${chk("plano", "Plano en el piso", "El plano de arquitectura en líneas sobre el piso")}${G.ref ? chk("col", "Columna de referencia", "La línea naranja: el punto base de cada planta, el mismo punto del edificio en todos los pisos (Alinear pisos)") : ""}</span>` +
    (G.aviso
      ? `<span class="p3-aviso" role="status">⚠ ${esc(G.aviso)} <button type="button" class="btn sm" data-p3a>Alinear pisos</button></span>`
      : "") +
    `<button type="button" class="btn sm sec" data-p3i title="Guarda lo que se ve como imagen PNG, con los nombres">Guardar imagen</button>`;
  if (!conservar || !$("p3Vista").querySelector(".p3-nav")) $("p3Vista").innerHTML = p3HtmlVista();
  $("p3Nota").textContent =
    `Panel de la izquierda: elegir, girar o mano al arrastrar; rueda para acercar; clic en un elemento para ver su ficha. ${G.notas}`;
  if (conservar) T3.vista = null;
  T3.herr = P3_HERR;
  T3.noche = P3.luz === "noche" ? 1 : 0;
  // Leyenda del mapa de iluminancia
  const d3 = $("p3Vista").querySelector(".pt-3d");
  d3.querySelectorAll(".p3-ley").forEach(x => x.remove());
  d3.insertAdjacentHTML("beforeend", p3LuzLeyenda());
  T3.trasGirar = () => setTimeout(p3Fondo, 0);
  t3Montar($("p3Vista").querySelector(".pt-3l"), G, p3Escena, "planta del proyecto", () => p3Render(true));
  p3Panel();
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
    "<style>text{font:11px Arial,Helvetica,sans-serif;fill:#14212e;paint-order:stroke;stroke:#fff;stroke-width:3.5px;stroke-linejoin:round}.ra{font-weight:700;font-size:11.5px}.no{fill:#46525f}.bajo{fill:#b3261e;font-weight:700}</style>"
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
  if (e.target.matches("[data-p3e]")) return p3Enfocar(e.target.value);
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
  const f = e.target.closest("[data-p3f]"),
    n = e.target.closest("[data-p3n]");
  if (e.target.closest("[data-p3i]")) return p3Imagen();
  if (e.target.closest("[data-p3a]")) return apsAbrir();
  if (e.target.closest("[data-t3]")) {
    // Una vista de abajo: todo el edificio
    P3_FOCO = "";
    return p3Panel();
  }
  if (n) {
    const a = n.dataset.p3n;
    if (["elegir", "girar", "mano"].includes(a)) {
      P3_HERR = T3.herr = a;
      return p3Panel();
    }
    if (a === "mas" || a === "men") return t3Acercar(a === "mas" ? 1.2 : 1 / 1.2);
    if (a === "ajustar") return p3Enfocar("");
    if (a === "sola") return p3GirarSola(!P3_GIRA);
    if (a === "g90") {
      t3Girar(90, 0);
      t3Pintar();
      return p3Fondo();
    }
    return;
  }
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
  e => {
    P3_PD = e.button === 0 && e.target.tagName === "CANVAS" ? [e.clientX, e.clientY] : null;
    if (e.target.tagName === "CANVAS" && P3_GIRA) p3GirarSola(false);
  },
  true
);
// Lo que pasa en la vista 3D no llega al plano 2D de abajo (mano, selección, rueda, menú, teclas como Supr)
["pointerdown", "pointermove", "pointerup", "wheel", "dblclick", "contextmenu"].forEach(n =>
  p3Zona().addEventListener(n, e => e.stopPropagation(), n === "wheel" ? { passive: true } : undefined)
);
p3Zona().addEventListener("keydown", e => {
  if (!(e.ctrlKey || e.metaKey)) e.stopPropagation();
});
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
