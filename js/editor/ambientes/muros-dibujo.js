/* MUROS Y COLUMNAS DIBUJADOS PARA EL 3D
   El proyectista dibuja sobre el plano lo que el 3D levanta (EPL.m3); el plano y el cálculo no cambian.
   - Columnas (t "c"): un clic dentro de la columna del plano (toma su rectángulo) o dos esquinas opuestas.
   - Muros (t "+"): clics seguidos por su eje (Esc termina), con su tipo (M3_K: muro, muro bajo, mampara de
     vidrio), su espesor y su alto. Con «Ajustar a las líneas del plano», el eje y el espesor salen de las dos
     líneas del muro del plano que quedan a cada lado de lo marcado. En las uniones (esquinas, tes, columnas) el
     muro se prolonga medio espesor para cerrar la esquina; en el vano de una puerta, no.
   - Tramos quitados (t "-"): solo para los muros automáticos del plano (js/editor/ambientes/muros-3d.js).
   La rejilla de lo dibujado (m3Dibujados) es la que usa planta-3d.js con «Muros: dibujados». */
const M3_K = {
  muro: { n: "Muro", e: 0.15, h: 0 },
  bajo: { n: "Muro bajo (parapeto, cerco)", e: 0.15, h: 1 },
  vidrio: { n: "Mampara de vidrio", e: 0.05, h: 0 }
};
// Herramienta: qué se dibuja (t), tipo de muro (k), espesor, alto del muro bajo, ajustar al plano, verlos en el plano
const M3 = { t: "+", k: "muro", e: 0.15, h: 1, aj: true, ver: false };
const M3_DIB = new Map();
// Alto del muro (m): 0 = hasta el techo
const m3Alto = o => (o.t !== "+" ? 0 : o.h > 0 ? o.h : o.k === "bajo" ? 1 : 0);
// Donde dos se cruzan gana el muro entero (3), luego el vidrio (2) y el muro bajo más alto (1)
const m3Rango = (a, v) => (v ? 2 : a > 0 ? 1 : 3);
// Los muros y columnas se ven en el plano mientras se dibujan, con la ventana abierta o si se pidió verlos siempre
const m3Visible = () =>
  M3.ver || (typeof PLH !== "undefined" && PLH.h === "muro3") || ($("abDlg") && !$("abDlg").hidden);
// Si el punto p (dibujo) cae en el muro o la columna q, con una holgura tol
function m3Toca(q, p, tol) {
  if (q.t === "c")
    return (
      p[0] >= Math.min(q.x0, q.x1) - tol &&
      p[0] <= Math.max(q.x0, q.x1) + tol &&
      p[1] >= Math.min(q.y0, q.y1) - tol &&
      p[1] <= Math.max(q.y0, q.y1) + tol
    );
  const dx = q.x1 - q.x0,
    dy = q.y1 - q.y0,
    l2 = dx * dx + dy * dy || 1,
    t = Math.max(0, Math.min(1, ((p[0] - q.x0) * dx + (p[1] - q.y0) * dy) / l2));
  return Math.hypot(p[0] - q.x0 - dx * t, p[1] - q.y0 - dy * t) <= (q.e || 0.15) / (EPL.f || 1) / 2 + tol;
}
// Lo dibujado a la rejilla R (la de los muros automáticos o una vacía): columnas, muros y tramos quitados
function m3Pintar(R, L) {
  const f = EPL.f || 1,
    llenos = L.filter(o => o.t !== "-");
  L.forEach(o => {
    if (o.t === "c") {
      const a = [Math.min(o.x0, o.x1), Math.min(o.y0, o.y1)];
      return m3Banda(R, a, [1, 0], [0, 1], 0, Math.abs(o.x1 - o.x0), 0, Math.abs(o.y1 - o.y0), c => {
        R.wall[c] = 1;
        R.alto[c] = 0;
        R.vid[c] = 0;
      });
    }
    const l = Math.hypot(o.x1 - o.x0, o.y1 - o.y0);
    if (!(l > 0)) return;
    const d = [(o.x1 - o.x0) / l, (o.y1 - o.y0) / l],
      n = [-d[1], d[0]],
      e = (o.e || (o.t === "-" ? 0.6 : 0.15)) / f / 2;
    if (o.t === "-") return m3Banda(R, [o.x0, o.y0], d, n, 0, l, -e, e, c => (R.wall[c] = 0));
    // En una unión con otro muro o una columna, medio espesor más para cerrar la esquina
    const une = p => (llenos.some(q => q !== o && m3Toca(q, p, e + 0.02 / f)) ? e : 0),
      a = m3Alto(o),
      v = o.k === "vidrio" ? 1 : 0,
      r = m3Rango(a, v);
    m3Banda(R, [o.x0, o.y0], d, n, -une([o.x0, o.y0]), l + une([o.x1, o.y1]), -e, e, c => {
      if (R.wall[c]) {
        const r0 = m3Rango(R.alto[c], R.vid[c]);
        if (r0 > r || (r0 === r && (r !== 1 || R.alto[c] >= a))) return;
      }
      R.wall[c] = 1;
      R.alto[c] = a;
      R.vid[c] = v;
    });
  });
}
// Rejilla vacía de la caja b (dibujo), con celdas de 2 cm (más grandes si la caja es enorme)
function m3Vacia(b) {
  let cel = M3_CEL / (EPL.f || 1);
  const c2 = ((b.x1 - b.x0) * (b.y1 - b.y0)) / (cel * cel);
  if (c2 > 6e6) cel *= Math.sqrt(c2 / 6e6);
  const W = Math.ceil((b.x1 - b.x0) / cel) + 4,
    H = Math.ceil((b.y1 - b.y0) / cel) + 4,
    N = W * H;
  return {
    X0: b.x0 - 2 * cel,
    Y0: b.y0 - 2 * cel,
    cel,
    W,
    H,
    wall: new Uint8Array(N),
    alto: new Float32Array(N),
    vid: new Uint8Array(N)
  };
}
// Rejilla de los muros y columnas dibujados en la caja b; null si no hay ninguno
function m3Dibujados(b) {
  const L = m3Lista().filter(
    o =>
      o.t !== "-" &&
      Math.max(o.x0, o.x1) >= b.x0 &&
      Math.min(o.x0, o.x1) <= b.x1 &&
      Math.max(o.y0, o.y1) >= b.y0 &&
      Math.min(o.y0, o.y1) <= b.y1
  );
  if (!L.length) return null;
  const k = JSON.stringify([b, L, EPL.f]);
  if (M3_DIB.has(k)) return M3_DIB.get(k);
  const R = m3Vacia(b);
  m3Pintar(R, L);
  if (M3_DIB.size > 8) M3_DIB.clear();
  M3_DIB.set(k, R);
  return R;
}
// Tramos de las líneas visibles del plano cerca de la caja [x0, y0, x1, y1] (dibujo); con es, solo esas capas
function m3Tramos(c, es, fn) {
  const X = new Set(EPL.capX || []);
  PL_MOD.trazos.forEach(t => {
    if (t.k !== "l" || !Array.isArray(t.p) || t.p.length < 4 || t.ent === "DIMENSION" || t.ent === "HATCH") return;
    if (X.has(t.capa) || PL_BORR.has(t.e) || /achur|hatch|trama/i.test(t.capa || "") || (es && !es(t.capa))) return;
    const [a, b, d, e] = dpCaja(t);
    if (d < c[0] || a > c[2] || e < c[1] || b > c[3]) return;
    const q = t.p,
      n = t.c ? q.length : q.length - 2;
    for (let j = 0; j < n; j += 2) fn(q[j], q[j + 1], q[(j + 2) % q.length], q[(j + 3) % q.length]);
  });
}
/* Columna del plano alrededor de p: la línea más cercana hacia cada lado (derecha, izquierda, arriba, abajo); si
   cierran un rectángulo de 0.10 a 1.20 m, [x0, y0, x1, y1]; si no, null */
function m3Columna(p) {
  const f = EPL.f || 1,
    lim = 1.2 / f,
    hit = [lim, lim, lim, lim];
  m3Tramos([p[0] - lim, p[1] - lim, p[0] + lim, p[1] + lim], null, (x0, y0, x1, y1) => {
    if (y0 !== y1 && (y0 - p[1]) * (y1 - p[1]) <= 0) {
      const dx = x0 + ((x1 - x0) * (p[1] - y0)) / (y1 - y0) - p[0];
      if (dx > 0) hit[0] = Math.min(hit[0], dx);
      else if (dx < 0) hit[1] = Math.min(hit[1], -dx);
    }
    if (x0 !== x1 && (x0 - p[0]) * (x1 - p[0]) <= 0) {
      const dy = y0 + ((y1 - y0) * (p[0] - x0)) / (x1 - x0) - p[1];
      if (dy > 0) hit[2] = Math.min(hit[2], dy);
      else if (dy < 0) hit[3] = Math.min(hit[3], -dy);
    }
  });
  const w = (hit[0] + hit[1]) * f,
    h = (hit[2] + hit[3]) * f;
  if (hit.some(v => v >= lim) || w < 0.1 || h < 0.1 || w > 1.2 || h > 1.2) return null;
  return [p[0] - hit[1], p[1] - hit[3], p[0] + hit[0], p[1] + hit[2]];
}
/* Eje y espesor del muro del plano entre a y b (dibujo): en tres puntos del tramo, las dos líneas paralelas
   seguidas (de 0.04 a 0.60 m entre sí) que encierran lo marcado o están más cerca. { a, b, e } o null */
function m3Ajustar(a, b) {
  const f = EPL.f || 1,
    L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (!(L > 0)) return null;
  const d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L],
    n = [-d[1], d[0]],
    lim = 0.7 / f,
    us = [0.2, 0.5, 0.8].map(k => k * L),
    S = us.map(() => []);
  m3Tramos(
    [Math.min(a[0], b[0]) - lim, Math.min(a[1], b[1]) - lim, Math.max(a[0], b[0]) + lim, Math.max(a[1], b[1]) + lim],
    m3EsCapa(),
    (x0, y0, x1, y1) => {
      const sl = Math.hypot(x1 - x0, y1 - y0);
      if (!(sl > 0)) return;
      const sd = [(x1 - x0) / sl, (y1 - y0) / sl];
      if (Math.abs(d[0] * sd[1] - d[1] * sd[0]) > 0.05) return;
      us.forEach((u, i) => {
        const m = [a[0] + d[0] * u, a[1] + d[1] * u],
          t = (m[0] - x0) * sd[0] + (m[1] - y0) * sd[1];
        if (t < 0 || t > sl) return;
        const s = (x0 - m[0]) * n[0] + (y0 - m[1]) * n[1];
        if (Math.abs(s) <= lim) S[i].push(s);
      });
    }
  );
  const res = [],
    eps = 0.03 / f;
  S.forEach(lst => {
    const s = [...new Set(lst.map(v => Math.round(v * f * 1000)))].sort((x, y) => x - y).map(v => v / 1000 / f);
    let mejor = null;
    for (let i = 0; i + 1 < s.length; i++) {
      const g = (s[i + 1] - s[i]) * f;
      if (g < 0.04 || g > 0.6) continue;
      const dist = s[i] - eps > 0 ? s[i] : s[i + 1] + eps < 0 ? -s[i + 1] : 0;
      if (dist <= 0.1 / f && (!mejor || dist < mejor[0])) mejor = [dist, (s[i] + s[i + 1]) / 2, g];
    }
    if (mejor) res.push(mejor);
  });
  if (!res.length) return null;
  const med = k => res.map(r => r[k]).sort((x, y) => x - y)[Math.floor(res.length / 2)],
    c = med(1),
    e = Math.round(med(2) * 1000) / 1000;
  return { a: [a[0] + n[0] * c, a[1] + n[1] * c], b: [b[0] + n[0] * c, b[1] + n[1] * c], e };
}
/* ---------- La herramienta ---------- */
function m3Dibujar(t) {
  if (!PL_MOD || !EPL) return toast("Abra el plano de arquitectura para dibujar los muros del 3D");
  M3.t = t;
  if (typeof P3_ON !== "undefined" && P3_ON) p3Modo(false);
  abCerrar();
  plHerr("muro3");
}
function m3Orden(n) {
  if (M3.t === "c")
    return n
      ? "Designe la esquina opuesta de la columna"
      : "Clic dentro de una columna del plano (la toma entera) · o designe una esquina de la columna";
  if (M3.t === "-")
    return n
      ? "Designe el otro extremo del tramo de muro que sobra · o escriba su largo"
      : "Designe un extremo del tramo de muro que sobra (0.60 m de ancho), por su eje";
  const K = M3_K[M3.k] || M3_K.muro,
    e = M3.aj ? "con el espesor del plano" : `de ${fmt(M3.e, 2)} m`;
  return n
    ? `Designe el siguiente punto (${K.n.toLowerCase()} ${e}) · o escriba su largo · <span class="pl-k">Esc</span> para terminar`
    : `Designe el inicio del muro por el medio de su dibujo (${K.n.toLowerCase()} ${e})`;
}
function m3Nuevo(o, msg) {
  if (!Array.isArray(EPL.m3)) EPL.m3 = [];
  EPL.m3.push({ id: "m3" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), ...o });
  edCambio();
  plOrden();
  plSobreDibujar();
  toast(msg + " (solo para el 3D: el plano no cambia)");
}
// Clic de la herramienta (PLH.pts: los puntos designados, n de ellos)
function m3Punto(n) {
  const P = PLH.pts,
    f = EPL.f || 1;
  if (M3.t === "c") {
    if (n === 1) {
      const r = m3Columna(P[0]);
      if (!r) return plOrden();
      PLH.pts = [];
      return m3Nuevo(
        { t: "c", x0: r[0], y0: r[1], x1: r[2], y1: r[3] },
        `Columna de ${fmt((r[2] - r[0]) * f, 2)} × ${fmt((r[3] - r[1]) * f, 2)} m tomada del plano`
      );
    }
    const [a, b] = P;
    PLH.pts = [];
    if (Math.abs(b[0] - a[0]) * f < 0.05 || Math.abs(b[1] - a[1]) * f < 0.05) {
      toast("La columna debe medir al menos 0.05 m por lado");
      return plOrden();
    }
    return m3Nuevo(
      {
        t: "c",
        x0: Math.min(a[0], b[0]),
        y0: Math.min(a[1], b[1]),
        x1: Math.max(a[0], b[0]),
        y1: Math.max(a[1], b[1])
      },
      "Columna agregada"
    );
  }
  if (n < 2) return plOrden();
  const [a, b] = P.slice(-2);
  if (Math.hypot(b[0] - a[0], b[1] - a[1]) * f < 0.1) {
    PLH.pts = [a];
    toast("El tramo debe medir al menos 0.10 m");
    return plOrden();
  }
  if (M3.t === "-") {
    PLH.pts = [];
    return m3Nuevo({ t: "-", x0: a[0], y0: a[1], x1: b[0], y1: b[1], e: 0.6 }, "Tramo quitado del 3D");
  }
  // Muro: ajustado a las líneas del plano (si se pide y las hay) y sigue desde el último punto
  const aj = M3.aj && m3Ajustar(a, b),
    [p, q] = aj ? [aj.a, aj.b] : [a, b],
    e = aj ? aj.e : M3.e;
  PLH.pts = [b];
  m3Nuevo(
    { t: "+", k: M3.k, x0: p[0], y0: p[1], x1: q[0], y1: q[1], e, ...(M3.k === "bajo" ? { h: M3.h } : {}) },
    `${(M3_K[M3.k] || M3_K.muro).n} de ${fmt(Math.hypot(q[0] - p[0], q[1] - p[1]) * f, 2)} m, ${fmt(e, 2)} m de espesor${aj ? " (del plano)" : ""}`
  );
}
// Banda de un muro (dibujo → pantalla), con medio espesor e a cada lado
function m3BandaPant(x0, y0, x1, y1, e) {
  const l = Math.hypot(x1 - x0, y1 - y0) || 1,
    n = [-(y1 - y0) / l, (x1 - x0) / l];
  return [
    [x0 + n[0] * e, y0 + n[1] * e],
    [x1 + n[0] * e, y1 + n[1] * e],
    [x1 - n[0] * e, y1 - n[1] * e],
    [x0 - n[0] * e, y0 - n[1] * e]
  ].map(p => plAPant(p[0], p[1]));
}
/* Marcas en el plano: columnas rellenas, muros en banda (el bajo con borde de trazos, el vidrio celeste), tramos
   quitados con trazos rojos; mientras se dibuja, el tramo en curso con su espesor */
function m3Dib(g, d) {
  const L = m3Lista(),
    f = EPL.f || 1,
    osc = PL_OSCURO,
    q = PLH.h === "muro3" && M3.t === "+" && PLH.pts.length ? plPuntoActual() : null;
  if (!(L.length && m3Visible()) && !q) return;
  const traza = (P, relleno, borde, ancho, rayas) => {
    g.beginPath();
    P.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    if (relleno) {
      g.fillStyle = relleno;
      g.fill();
    }
    g.strokeStyle = borde;
    g.lineWidth = ancho * d;
    g.setLineDash(rayas ? rayas.map(v => v * d) : []);
    g.stroke();
  };
  g.save();
  if (m3Visible())
    L.forEach(o => {
      const sel = AB.sel === o.id,
        w = sel ? 2.4 : 1.2;
      if (o.t === "c") {
        const P = [
          [o.x0, o.y0],
          [o.x1, o.y0],
          [o.x1, o.y1],
          [o.x0, o.y1]
        ].map(p => plAPant(p[0], p[1]));
        return traza(P, osc ? "rgba(110,205,200,.55)" : "rgba(24,128,124,.5)", osc ? "#6ecdc8" : "#0f5f5b", w);
      }
      if (!(Math.hypot(o.x1 - o.x0, o.y1 - o.y0) > 0)) return;
      const P = m3BandaPant(o.x0, o.y0, o.x1, o.y1, (o.e || 0.15) / f / 2);
      if (o.t === "-") return traza(P, null, "#c62828", w, [6, 4]);
      if (o.k === "vidrio")
        return traza(P, osc ? "rgba(140,190,235,.35)" : "rgba(60,130,200,.28)", osc ? "#8cbeeb" : "#2f6fb0", w);
      traza(
        P,
        osc ? "rgba(110,205,200,.28)" : "rgba(24,128,124,.22)",
        osc ? "#6ecdc8" : "#18807c",
        w,
        o.k === "bajo" ? [5, 3] : null
      );
    });
  if (q) {
    const a = PLH.pts[PLH.pts.length - 1];
    traza(
      m3BandaPant(a[0], a[1], q[0], q[1], (M3.aj ? 0.15 : M3.e) / f / 2),
      null,
      osc ? "#6ecdc8" : "#18807c",
      1,
      [4, 3]
    );
  }
  g.restore();
}
// Muro o columna bajo el punto p (dibujo), solo si se ven en el plano
function m3Hit(p, r) {
  if (!m3Visible()) return null;
  return m3Lista().find(o => m3Toca(o, p, o.t === "c" ? r : Math.max(r - (o.e || 0.15) / (EPL.f || 1) / 2, 0))) || null;
}
const m3Num = v => fmt(v, 2).replace(",", ".");
// Ficha del muro o columna elegida (en la ventana de muros, puertas y ventanas)
function m3Ficha() {
  const o = AB.sel && m3Lista().find(q => q.id === AB.sel);
  if (!o) return "";
  const f = EPL.f || 1,
    borrar = '<button type="button" class="btn sm sec" data-m3f="borrar">Borrar</button>';
  if (o.t === "c")
    return `<p class="pl-nota"><b>Elegida:</b> columna de ${fmt(Math.abs(o.x1 - o.x0) * f, 2)} × ${fmt(Math.abs(o.y1 - o.y0) * f, 2)} m</p><div class="ab-ficha">${borrar}</div>`;
  const L = fmt(Math.hypot(o.x1 - o.x0, o.y1 - o.y0) * f, 2),
    esp = `<label>Espesor (m) <input type="number" step="0.05" min="0.02" data-m3f="e" value="${m3Num(o.e || 0.15)}"></label>`;
  if (o.t === "-")
    return `<p class="pl-nota"><b>Elegido:</b> tramo de muro quitado de ${L} m</p><div class="ab-ficha">${esp}${borrar}</div>`;
  const a = m3Alto(o);
  return `<p class="pl-nota"><b>Elegido:</b> ${esc((M3_K[o.k] || M3_K.muro).n.toLowerCase())} de ${L} m</p><div class="ab-ficha"><label>Tipo <select data-m3f="k">${Object.entries(
    M3_K
  )
    .map(([k, v]) => `<option value="${k}"${(o.k || "muro") === k ? " selected" : ""}>${esc(v.n)}</option>`)
    .join(
      ""
    )}</select></label>${esp}<label>Alto (m) <input type="number" step="0.05" min="0" data-m3f="h" value="${a > 0 ? m3Num(a) : ""}" placeholder="techo" title="Vacío: hasta el techo"></label>${borrar}</div>`;
}
// Sección de la ventana: de dónde salen los muros del 3D y las herramientas para dibujarlos
function m3Html() {
  const L = m3Lista(),
    nC = L.filter(o => o.t === "c").length,
    nM = L.filter(o => o.t === "+").length,
    op = (v, n) => `<option value="${v}"${P3.muros === v ? " selected" : ""}>${n}</option>`,
    K = M3_K[M3.k] || M3_K.muro;
  return `<h4 class="ab-h">Muros y columnas del 3D</h4><p class="pl-nota">Dibújelos sobre el plano: primero las columnas (un clic dentro de cada una) y después los muros (clics seguidos por el medio del muro; <b>Esc</b> termina). Con «Ajustar a las líneas del plano», cada muro toma el eje y el espesor de su dibujo. Puertas y ventanas abren su vano en el muro. Sin muros dibujados, el 3D usa los contornos de las áreas.</p><div class="ab-acc"><label class="chk">Muros del 3D <select data-ab="murosDe">${op("dib", "Dibujados")}${op("plano", "Automáticos del plano (de prueba)")}${op("areas", "De las áreas")}</select></label><label class="chk"><input type="checkbox" data-ab="m3ver"${M3.ver ? " checked" : ""}> Verlos siempre en el plano</label><span class="pl-nota">${nC} columna${nC === 1 ? "" : "s"} · ${nM} muro${nM === 1 ? "" : "s"}</span></div><div class="ab-acc"><button type="button" class="btn sm sec" data-ab="m3col">Columna</button><label class="chk">Tipo <select data-ab="m3k">${Object.entries(
    M3_K
  )
    .map(([k, v]) => `<option value="${k}"${M3.k === k ? " selected" : ""}>${esc(v.n)}</option>`)
    .join(
      ""
    )}</select></label><label class="chk">Espesor (m) <input type="number" step="0.05" min="0.02" data-ab="m3e" value="${m3Num(M3.e)}"></label><label class="chk">Alto (m) <input type="number" step="0.05" min="0.1" data-ab="m3h" value="${M3.k === "bajo" ? m3Num(M3.h) : ""}" placeholder="techo"${M3.k === "bajo" ? "" : " disabled"}></label><label class="chk" title="El eje y el espesor salen de las dos líneas del muro del plano a cada lado de lo marcado"><input type="checkbox" data-ab="m3aj"${M3.aj ? " checked" : ""}> Ajustar a las líneas del plano</label><button type="button" class="btn sm sec" data-ab="m3mas">Dibujar ${esc(K.n.toLowerCase())}</button>${P3.muros === "plano" ? '<button type="button" class="btn sm sec" data-ab="m3menos">Quitar un tramo</button>' : ""}<button type="button" class="btn sm sec" data-ab="m3todas"${L.length ? "" : " disabled"}>Borrar todos${L.length ? ` (${L.length})` : ""}</button></div>`;
}
// Cambio del muro o columna elegida desde su ficha: tipo, espesor, alto o borrar
function m3Cambiar(id, campo, valor) {
  const o = m3Lista().find(q => q.id === id);
  if (!o) return;
  if (campo === "borrar") {
    EPL.m3 = m3Lista().filter(q => q !== o);
    AB.sel = null;
  } else if (campo === "k") {
    if (!M3_K[valor]) return;
    o.k = valor;
    delete o.h;
  } else {
    const v = campo === "h" && !String(valor).trim() ? 0 : parseFloat(String(valor).replace(",", "."));
    if (campo === "h") {
      if (!(v >= 0 && v <= 20)) return toast("Escriba un alto en metros (vacío: hasta el techo)");
      if (v > 0) o.h = Math.round(v * 1000) / 1000;
      else delete o.h;
    } else {
      if (!(v >= 0.02 && v <= 2)) return toast("Escriba un espesor entre 0.02 y 2 m");
      o.e = Math.round(v * 1000) / 1000;
    }
  }
  edCambio();
  abRender();
  plSobreDibujar();
}
// Cambios en la sección de muros de la ventana (desde js/editor/ambientes/aberturas.js)
function m3Opcion(a, t) {
  if (a === "m3e") {
    const v = parseFloat(t.value.replace(",", "."));
    if (v >= 0.02 && v <= 2) M3.e = Math.round(v * 1000) / 1000;
    return;
  }
  if (a === "m3h") {
    const v = parseFloat(t.value.replace(",", "."));
    if (v >= 0.1 && v <= 20) M3.h = Math.round(v * 1000) / 1000;
    return;
  }
  if (a === "m3k") {
    M3.k = M3_K[t.value] ? t.value : "muro";
    M3.e = M3_K[M3.k].e;
  } else if (a === "m3aj") M3.aj = t.checked;
  else if (a === "m3ver") M3.ver = t.checked;
  abRender();
  plSobreDibujar();
}
