/* MUROS Y COLUMNAS DIBUJADOS PARA EL 3D
   El proyectista dibuja sobre el plano lo que el 3D levanta (EPL.m3); el plano y el cálculo no cambian.
   - Columnas (t "c"): un clic dentro de la columna del plano (la toma entera, rectangular o circular: ci) o dos
     esquinas opuestas; la circular sin dibujo, por su centro y su borde (M3.cf "cir").
   - Muros (t "+"), con su tipo (M3_K: muro, muro bajo, mampara de vidrio), su espesor y su alto. Se marcan
     (M3.f): «auto», un clic dentro del muro del plano (lo toma entero, js/editor/ambientes/muros-marcar.js) o
     dos esquinas opuestas en diagonal; «3p», el muro inclinado por tres puntos (dos de una cara y uno de la otra);
     «eje», clics seguidos por su eje (Esc termina), con «Ajustar a las líneas del plano»; «pts», punto por punto
     (t "p": muro de cualquier forma, pg = sus vértices; se cierra en el primer punto o con Intro). Los muros marcados por
     sus caras (ex) son exactos; los marcados por el eje se prolongan medio espesor en las uniones (esquinas, tes,
     columnas) para cerrar la esquina; en el vano de una puerta, no.
   - Tramos quitados (t "-"): solo para los muros automáticos del plano (js/editor/ambientes/muros-3d.js).
   La rejilla de lo dibujado (m3Dibujados) es la que usa planta-3d.js con «Muros: dibujados». */
const M3_K = {
  muro: { n: "Muro", e: 0.15, h: 0 },
  bajo: { n: "Muro bajo (parapeto, cerco)", e: 0.15, h: 1 },
  vidrio: { n: "Mampara de vidrio", e: 0.05, h: 0 }
};
// Herramienta: qué se dibuja (t), tipo de muro (k), espesor, alto del muro bajo, ajustar al plano, verlos en el plano
// f: cómo se marca el muro (auto, 3p, eje, pts); cf: cómo se marca la columna (auto: clic dentro o dos esquinas; cir)
const M3 = { t: "+", k: "muro", e: 0.15, h: 1, aj: true, ver: true, f: "auto", cf: "auto" };
const M3_DIB = new Map();
// Alto del muro (m): 0 = hasta el techo
const m3Alto = o => (o.t !== "+" && o.t !== "p" ? 0 : o.h > 0 ? o.h : o.k === "bajo" ? 1 : 0);
// Donde dos se cruzan gana el muro entero (3), luego el vidrio (2) y el muro bajo más alto (1)
const m3Rango = (a, v) => (v ? 2 : a > 0 ? 1 : 3);
// Los muros y columnas se ven en el plano mientras se dibujan, con la ventana abierta o si se pidió verlos siempre
const m3Visible = () =>
  M3.ver || (typeof PLH !== "undefined" && PLH.h === "muro3") || ($("abDlg") && !$("abDlg").hidden);
// Si el punto p (dibujo) cae en el muro o la columna q, con una holgura tol
// Centro y radio de una columna circular (dibujo)
const m3Circ = q => ({ c: [(q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2], r: Math.abs(q.x1 - q.x0) / 2 });
function m3Toca(q, p, tol) {
  if (q.t === "c" && q.ci) {
    const { c, r } = m3Circ(q);
    return Math.hypot(p[0] - c[0], p[1] - c[1]) <= r + tol;
  }
  if (q.t === "p") return m3EnPol(q.pg, p) || m3DistPol(q.pg, p) <= tol;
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
  // Celda c del muro de alto a (vidrio v, rango r): donde dos se cruzan gana el de más rango
  const pon = (c, a, v, r) => {
    if (R.wall[c]) {
      const r0 = m3Rango(R.alto[c], R.vid[c]);
      if (r0 > r || (r0 === r && (r !== 1 || R.alto[c] >= a))) return;
    }
    R.wall[c] = 1;
    R.alto[c] = a;
    R.vid[c] = v;
    if (R.col) R.col[c] = 0;
  };
  L.forEach(o => {
    if (o.t === "c" && o.ci) return;
    // Muro punto por punto: las celdas dentro de su contorno
    if (o.t === "p") {
      const a = m3Alto(o),
        v = o.k === "vidrio" ? 1 : 0,
        r = m3Rango(a, v);
      return m3Banda(R, [o.x0, o.y0], [1, 0], [0, 1], 0, o.x1 - o.x0, 0, o.y1 - o.y0, c => {
        const x = R.X0 + ((c % R.W) + 0.5) * R.cel,
          y = R.Y0 + (R.H - Math.floor(c / R.W) - 0.5) * R.cel;
        if (m3EnPol(o.pg, [x, y])) pon(c, a, v, r);
      });
    }
    if (o.t === "c") {
      const a = [Math.min(o.x0, o.x1), Math.min(o.y0, o.y1)];
      return m3Banda(R, a, [1, 0], [0, 1], 0, Math.abs(o.x1 - o.x0), 0, Math.abs(o.y1 - o.y0), c => {
        R.wall[c] = 1;
        R.alto[c] = 0;
        R.vid[c] = 0;
        if (R.col) R.col[c] = 1;
      });
    }
    const l = Math.hypot(o.x1 - o.x0, o.y1 - o.y0);
    if (!(l > 0)) return;
    const d = [(o.x1 - o.x0) / l, (o.y1 - o.y0) / l],
      n = [-d[1], d[0]],
      e = (o.e || (o.t === "-" ? 0.6 : 0.15)) / f / 2;
    if (o.t === "-") return m3Banda(R, [o.x0, o.y0], d, n, 0, l, -e, e, c => (R.wall[c] = 0));
    // En una unión con otro muro o una columna, medio espesor más para cerrar la esquina
    // Los marcados por sus caras (ex) son exactos: no se prolongan
    const une = p => (!o.ex && llenos.some(q => q !== o && m3Toca(q, p, e + 0.02 / f)) ? e : 0),
      a = m3Alto(o),
      v = o.k === "vidrio" ? 1 : 0,
      r = m3Rango(a, v);
    m3Banda(R, [o.x0, o.y0], d, n, -une([o.x0, o.y0]), l + une([o.x1, o.y1]), -e, e, c => pon(c, a, v, r));
  });
  /* Columnas circulares: el 3D las levanta como un cilindro (R.ci, m3AlModelo); en la rejilla su círculo queda sin
     muro (lo que pase por ahí lo tapa el cilindro) y como columna (no ensancha el vano de una puerta) */
  R.ci = L.filter(o => o.t === "c" && o.ci);
  R.ci.forEach(o => {
    const { c, r } = m3Circ(o);
    m3Banda(R, [c[0] - r, c[1] - r], [1, 0], [0, 1], 0, 2 * r, 0, 2 * r, k => {
      const x = R.X0 + ((k % R.W) + 0.5) * R.cel,
        y = R.Y0 + (R.H - Math.floor(k / R.W) - 0.5) * R.cel;
      if (Math.hypot(x - c[0], y - c[1]) > r) return;
      R.wall[k] = 0;
      if (R.col) R.col[k] = 1;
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
    vid: new Uint8Array(N),
    // Las columnas: no cuentan para el espesor del muro junto a una puerta
    col: new Uint8Array(N)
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
  // Los muros dibujados: de ellos sale el espesor de cada puerta o ventana (m3EspDib)
  R.L = L;
  if (M3_DIB.size > 8) M3_DIB.clear();
  M3_DIB.set(k, R);
  return R;
}
/* Espesor de una puerta o ventana (de a, a lo largo d, de largo L, en el dibujo) en los muros dibujados: el muro
   paralelo en el que está o que llega a sus extremos (los de al lado del vano). [s0, s1] desde la línea a-b, hacia n;
   null si no está en ningún muro (va sin dintel) */
function m3EspDib(L, a, d, n, largo) {
  const f = EPL.f || 1;
  let mejor = null;
  L.forEach(o => {
    if (o.t === "p") {
      const m = m3EspPol(o, a, d, n, largo);
      if (m && (!mejor || Math.abs(m[2]) < Math.abs(mejor[2]))) mejor = m;
      return;
    }
    if (o.t !== "+") return;
    const l = Math.hypot(o.x1 - o.x0, o.y1 - o.y0);
    if (!(l > 0)) return;
    const w = [(o.x1 - o.x0) / l, (o.y1 - o.y0) / l];
    if (Math.abs(w[0] * d[1] - w[1] * d[0]) > 0.1) return;
    const e = (o.e || 0.15) / f / 2,
      // Eje del muro respecto de la línea de la abertura, y su tramo a lo largo de ella
      s = (o.x0 - a[0]) * n[0] + (o.y0 - a[1]) * n[1],
      u0 = (o.x0 - a[0]) * d[0] + (o.y0 - a[1]) * d[1],
      u1 = (o.x1 - a[0]) * d[0] + (o.y1 - a[1]) * d[1],
      junto = 0.3 / f;
    if (Math.abs(s) > e + 0.1 / f) return;
    if (Math.max(u0, u1) < -junto || Math.min(u0, u1) > largo + junto) return;
    if (!mejor || Math.abs(s) < Math.abs(mejor[2])) mejor = [s - e, s + e, s];
  });
  return mejor && [mejor[0], mejor[1]];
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
/* Eje y espesor del muro del plano entre a y b (dibujo): en siete puntos del tramo, las líneas paralelas de las
   capas de muros a menos de 0.70 m. Las que están a menos de 0.10 m entre sí son un mismo muro (con una ventana o
   un tarrajeo en medio); entre grupos, dos líneas seguidas de 0.04 a 0.60 m también. Gana el intervalo que encierra
   lo marcado (o el más cercano) y, en el tramo, el espesor que más se repite. { a, b, e } o null */
function m3Ajustar(a, b) {
  const f = EPL.f || 1,
    L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (!(L > 0)) return null;
  const d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L],
    n = [-d[1], d[0]],
    lim = 0.7 / f,
    us = [0.08, 0.22, 0.36, 0.5, 0.64, 0.78, 0.92].map(k => k * L),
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
        if (Math.abs(s) <= lim) S[i].push(s * f);
      });
    }
  );
  const res = [];
  S.forEach(lst => {
    const s = [...new Set(lst.map(v => Math.round(v * 1000)))].sort((x, y) => x - y).map(v => v / 1000);
    if (s.length < 2) return;
    // Grupos de líneas a menos de 0.10 m entre sí
    const G = [[s[0], s[0]]];
    for (let i = 1; i < s.length; i++) {
      if (s[i] - G[G.length - 1][1] < 0.1) G[G.length - 1][1] = s[i];
      else G.push([s[i], s[i]]);
    }
    const cand = G.filter(g => g[1] - g[0] >= 0.04);
    for (let i = 0; i + 1 < G.length; i++) {
      const g = G[i + 1][0] - G[i][1];
      if (g <= 0.6) cand.push([G[i][1], G[i + 1][0]]);
    }
    let mejor = null;
    cand.forEach(([s0, s1]) => {
      if (s1 - s0 > 0.6) return;
      const dist = s0 - 0.03 > 0 ? s0 : s1 + 0.03 < 0 ? -s1 : 0;
      if (dist <= 0.1 && (!mejor || dist < mejor[0])) mejor = [dist, (s0 + s1) / 2, s1 - s0];
    });
    if (mejor) res.push(mejor);
  });
  if (!res.length) return null;
  // El espesor más repetido (al centímetro); a igual cuenta, el mayor
  const cuenta = new Map();
  res.forEach(r => {
    const k = Math.round(r[2] * 100);
    cuenta.set(k, (cuenta.get(k) || 0) + 1);
  });
  const ek = [...cuenta.entries()].sort((x, y) => y[1] - x[1] || y[0] - x[0])[0][0],
    sel = res.filter(r => Math.round(r[2] * 100) === ek),
    c = sel.map(r => r[1]).sort((x, y) => x - y)[Math.floor(sel.length / 2)] / f,
    e = Math.round(sel.map(r => r[2]).sort((x, y) => x - y)[Math.floor(sel.length / 2)] * 1000) / 1000;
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
  if (M3.t === "c" && M3.cf === "cir")
    return n
      ? "Designe un punto del borde de la columna · o escriba su radio"
      : "Designe el centro de la columna circular";
  if (M3.t === "c")
    return n
      ? "Designe la esquina opuesta de la columna"
      : "Clic dentro de una columna del plano (rectangular o circular: la toma entera) · o designe una esquina de la columna";
  if (M3.t === "-")
    return n
      ? "Designe el otro extremo del tramo de muro que sobra · o escriba su largo"
      : "Designe un extremo del tramo de muro que sobra (0.60 m de ancho), por su eje";
  const K = M3_K[M3.k] || M3_K.muro,
    nom = K.n.toLowerCase();
  if (M3.f === "auto")
    return n
      ? `Designe la esquina opuesta del ${nom} (en diagonal)`
      : `Clic dentro de un muro del plano (lo toma entero) · o designe una esquina del ${nom} para marcarlo en diagonal`;
  if (M3.f === "pts")
    return n >= 3
      ? `Designe la siguiente esquina · clic en el primer punto o <span class="pl-k">Intro</span> para cerrar el ${nom} · <span class="pl-k">Retroceso</span> quita la última`
      : n
        ? `Designe la siguiente esquina del contorno del ${nom} · <span class="pl-k">Retroceso</span> quita la última`
        : `Designe una esquina del ${nom}: se marca su contorno punto por punto`;
  if (M3.f === "3p")
    return n === 2
      ? `Designe un punto de la otra cara del ${nom} (da su espesor)`
      : n
        ? `Designe el otro extremo de la misma cara`
        : `Designe una esquina del ${nom} inclinado, en una de sus caras`;
  const e = M3.aj ? "con el espesor del plano" : `de ${fmt(M3.e, 2)} m`;
  return n
    ? `Designe el siguiente punto (${nom} ${e}) · o escriba su largo · <span class="pl-k">Esc</span> para terminar`
    : `Designe el inicio del muro por el medio de su dibujo (${nom} ${e})`;
}
function m3Nuevo(o, msg) {
  if (!Array.isArray(EPL.m3)) EPL.m3 = [];
  EPL.m3.push({ id: "m3" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), ...o });
  edCambio();
  plOrden();
  plSobreDibujar();
  toast(msg + " (solo para el 3D: el plano no cambia)");
}
// Muro nuevo de tipo M3.k, por su eje a-b y su espesor e (m); ex: marcado por sus caras, exacto
function m3NuevoMuro(a, b, e, ex, como) {
  const f = EPL.f || 1,
    K = M3_K[M3.k] || M3_K.muro;
  m3Nuevo(
    {
      t: "+",
      k: M3.k,
      x0: a[0],
      y0: a[1],
      x1: b[0],
      y1: b[1],
      e,
      ...(ex ? { ex: 1 } : {}),
      ...(M3.k === "bajo" ? { h: M3.h } : {})
    },
    `${K.n} de ${fmt(Math.hypot(b[0] - a[0], b[1] - a[1]) * f, 2)} × ${fmt(e, 2)} m${como ? " " + como : ""}`
  );
}
// Clic de la herramienta (PLH.pts: los puntos designados, n de ellos)
function m3Punto(n) {
  const P = PLH.pts,
    f = EPL.f || 1;
  if (M3.t === "c" && M3.cf === "cir") {
    if (n < 2) return plOrden();
    const [c, q] = P,
      r = Math.hypot(q[0] - c[0], q[1] - c[1]);
    PLH.pts = [];
    if (r * f < 0.05) {
      toast("La columna circular debe medir al menos 0.10 m de diámetro");
      return plOrden();
    }
    return m3Nuevo(m3ColCirc(c, r), `Columna circular de ${fmt(2 * r * f, 2)} m de diámetro`);
  }
  if (M3.t === "c") {
    if (n === 1) {
      // Dentro de una columna del plano: circular o rectangular
      const ci = m3CirculoEn(PLH.cur || P[0]);
      if (ci) {
        PLH.pts = [];
        return m3Nuevo(
          m3ColCirc(ci.c, ci.r),
          `Columna circular de ${fmt(2 * ci.r * f, 2)} m de diámetro tomada del plano`
        );
      }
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
  if (M3.t === "+" && M3.f === "auto") {
    if (n === 1) {
      // Un clic dentro del muro del plano lo toma entero; en una esquina (enganche a un extremo o un cruce de líneas),
      // empieza la diagonal
      const esquina = PLH.eng && [1, 7].includes(PLH.eng[2]),
        m = !esquina && m3MuroEn(PLH.cur || P[0]);
      if (!m) return plOrden();
      PLH.pts = [];
      if (m3YaHay(m)) {
        toast("Ese muro ya está dibujado");
        return plOrden();
      }
      return m3NuevoMuro(m.a, m.b, m.e, true, "tomado del plano");
    }
    const m = m3Diagonal(P[0], P[1]);
    PLH.pts = [];
    if (!m) {
      toast("Marque dos esquinas opuestas del muro: al menos 0.10 m de largo y de 0.02 a 2 m de espesor");
      return plOrden();
    }
    return m3NuevoMuro(m.a, m.b, m.e, true, "en diagonal");
  }
  // Punto por punto: el clic en el primer punto cierra el contorno (Intro también, m3PoliCerrar)
  if (M3.t === "+" && M3.f === "pts") {
    const u = P[n - 1],
      v = P[n - 2];
    if (n > 1 && Math.hypot(u[0] - v[0], u[1] - v[1]) * f < 0.005) PLH.pts.pop();
    else if (n >= 4) {
      const [X, Y] = plAPant(P[0][0], P[0][1]),
        [x, y] = plAPant(u[0], u[1]);
      if (Math.hypot(X - x, Y - y) <= 8 * plDpr()) {
        PLH.pts.pop();
        return m3PoliCerrar();
      }
    }
    return plOrden();
  }
  if (M3.t === "+" && M3.f === "3p") {
    if (n < 3) {
      if (n === 2 && Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]) * f < 0.1) {
        PLH.pts = [P[0]];
        toast("El muro debe medir al menos 0.10 m de largo");
      }
      return plOrden();
    }
    const m = m3TresPuntos(P[0], P[1], P[2]);
    PLH.pts = [];
    if (!m) {
      toast("El tercer punto da el espesor: de 0.02 a 2 m desde la primera cara");
      return plOrden();
    }
    return m3NuevoMuro(m.a, m.b, m.e, true, "inclinado");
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
  // Muro por el eje: ajustado a las líneas del plano (si se pide y las hay) y sigue desde el último punto
  const aj = M3.aj && m3Ajustar(a, b),
    [p, q] = aj ? [aj.a, aj.b] : [a, b],
    e = aj ? aj.e : M3.e;
  PLH.pts = [b];
  m3NuevoMuro(p, q, e, false, aj ? "(espesor del plano)" : "");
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
    herr = PLH.h === "muro3",
    q = herr && M3.t === "+" && M3.f === "eje" && PLH.pts.length ? plPuntoActual() : null;
  if (!(L.length && m3Visible()) && !q && !herr) return;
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
      if (o.t === "c" && o.ci) {
        const { c, r } = m3Circ(o),
          [X, Y] = plAPant(c[0], c[1]);
        g.beginPath();
        g.arc(X, Y, r * PLV.s, 0, 2 * Math.PI);
        g.fillStyle = osc ? "rgba(110,205,200,.55)" : "rgba(24,128,124,.5)";
        g.fill();
        g.strokeStyle = osc ? "#6ecdc8" : "#18807c";
        g.lineWidth = w * d;
        g.setLineDash([]);
        return g.stroke();
      }
      if (o.t === "c") {
        const P = [
          [o.x0, o.y0],
          [o.x1, o.y0],
          [o.x1, o.y1],
          [o.x0, o.y1]
        ].map(p => plAPant(p[0], p[1]));
        return traza(P, osc ? "rgba(110,205,200,.55)" : "rgba(24,128,124,.5)", osc ? "#6ecdc8" : "#0f5f5b", w);
      }
      if (o.t === "p") {
        const P = [];
        for (let i = 0; i < o.pg.length; i += 2) P.push(plAPant(o.pg[i], o.pg[i + 1]));
        return o.k === "vidrio"
          ? traza(P, osc ? "rgba(140,190,235,.35)" : "rgba(60,130,200,.28)", osc ? "#8cbeeb" : "#2f6fb0", w)
          : traza(
              P,
              osc ? "rgba(110,205,200,.28)" : "rgba(24,128,124,.22)",
              osc ? "#6ecdc8" : "#18807c",
              w,
              o.k === "bajo" ? [5, 3] : null
            );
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
  // Lo que se marca con la herramienta (js/editor/ambientes/muros-marcar.js): vista previa y medidas
  if (herr) m3Previa(g, d, traza);
  // Pinzamientos del muro o la columna elegida
  if (!PLH.h && m3Visible()) m3AgarresDib(g, d);
  g.restore();
}
// Muro o columna bajo el punto p (dibujo), solo si se ven en el plano
function m3Hit(p, r) {
  if (!m3Visible()) return null;
  return (
    m3Lista().find(o =>
      m3Toca(o, p, o.t === "c" || o.t === "p" ? r : Math.max(r - (o.e || 0.15) / (EPL.f || 1) / 2, 0))
    ) || null
  );
}
const m3Num = v => fmt(v, 2).replace(",", ".");
// Íconos de los modos: columna, muro, muro bajo, mampara de vidrio
const M3_ICO = {
  c: '<rect x="7" y="7" width="10" height="10" fill="currentColor" opacity=".35"/><rect x="7" y="7" width="10" height="10"/>',
  muro: '<path d="M3 9h18v6H3z" fill="currentColor" opacity=".35"/><path d="M3 9h18M3 15h18"/>',
  bajo: '<path d="M3 13h18v4H3z" fill="currentColor" opacity=".35"/><path d="M3 13h18M3 17h18" stroke-dasharray="3 2"/>',
  vidrio: '<path d="M3 11h18v2H3z" fill="#5b9bd5" opacity=".45"/><path d="M3 11h18M3 13h18" stroke="#2f6fb0"/>'
};
const m3Ico = k =>
  `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5">${M3_ICO[k]}</svg>`;
// Modo de la herramienta: columna o un tipo de muro
const m3ModoAct = () => (M3.t === "c" ? "c" : M3.k);
function m3Modo(x) {
  if (x === "c") M3.t = "c";
  else {
    M3.t = "+";
    if (M3_K[x] && M3.k !== x) {
      M3.k = x;
      M3.e = M3_K[x].e;
    }
  }
  PLH.pts = [];
}
const M3_MODOS = [
  ["c", "Columna", "Un clic dentro de la columna del plano (rectangular o circular), o dos esquinas"],
  ["muro", "Muro", "Hasta el techo"],
  ["bajo", "Muro bajo", "Parapeto o cerco, 1.00 m"],
  ["vidrio", "Vidrio", "Mampara, hasta el techo"]
];
// El muro o la columna elegida con un clic (su ficha va en el panel Propiedades)
const m3Elegido = () => (AB.sel && m3Lista().find(q => q.id === AB.sel)) || null;
// Panel Propiedades: la herramienta en curso (modos y medidas) o la ficha de lo elegido
function m3Props(c) {
  const o = !PLH.h && m3Elegido();
  if (o) return (c.innerHTML = m3Ficha(o));
  const L = m3Lista(),
    md = m3ModoAct(),
    col = md === "c",
    campo = (k, h) => `<label class="ed-pf ed-pc"><span>${k}</span>${h}</label>`,
    sel = (k, v, ops) =>
      `<select data-m3p="${k}">${ops.map(([x, n]) => `<option value="${x}"${x === v ? " selected" : ""}>${n}</option>`).join("")}</select>`,
    ayuda = col
      ? M3.cf === "cir"
        ? "Clic en el centro de la columna y otro en su borde (o escriba el radio). En el 3D sale redonda."
        : "Clic dentro de una columna del plano, rectangular o circular: la toma entera. Si no está dibujada, marque dos esquinas opuestas."
      : M3.f === "auto"
        ? 'Clic dentro de un muro del plano: al pasar el mouse se ilumina el muro que se tomará. Si no lo encuentra, clic en una esquina del muro (se pega a ella) y otro en la esquina opuesta. Clic derecho o <span class="pl-k">Esc</span> para terminar.'
        : M3.f === "pts"
          ? 'Para muros de cualquier forma (con varias esquinas o curvos): clic en cada esquina del contorno, en orden; para una curva, varios puntos seguidos. Se cierra con un clic en el primer punto o con <span class="pl-k">Intro</span>; <span class="pl-k">Retroceso</span> quita la última esquina.'
          : M3.f === "3p"
            ? "Para muros inclinados: dos esquinas de una misma cara y un punto de la cara de enfrente, que da el espesor."
            : `Clics seguidos por el medio del muro; ${M3.aj ? "el eje y el espesor salen de las líneas del plano" : "con el espesor escrito"}. <span class="pl-k">Esc</span> corta el muro para empezar otro; otro <span class="pl-k">Esc</span> termina.`;
  c.innerHTML =
    `<div class="ed-pt">Muros y columnas del 3D<small>${L.filter(q => q.t === "c").length} columnas · ${L.filter(q => q.t === "+" || q.t === "p").length} muros · solo para la vista 3D</small></div>` +
    `<div class="m3-modos">${M3_MODOS.map(([k, n, d]) => `<button type="button" class="m3-modo${k === md ? " on" : ""}" data-m3p="${k}" title="${esc(d)}" aria-pressed="${k === md}">${m3Ico(k)}<span>${n}</span></button>`).join("")}</div>` +
    (col
      ? campo(
          "Cómo marcarla",
          sel("cf", M3.cf, [
            ["auto", "Clic o esquinas"],
            ["cir", "Circular (centro)"]
          ])
        )
      : campo(
          "Cómo marcarlo",
          sel("f", M3.f, [
            ["auto", "Clic o diagonal"],
            ["3p", "Inclinado (3 ptos.)"],
            ["pts", "Punto por punto"],
            ["eje", "Por el eje"]
          ])
        ) +
        (M3.f === "eje"
          ? campo(
              "Espesor (m)",
              `<input type="number" step="0.05" min="0.02" data-m3p="e" value="${m3Num(M3.e)}"${M3.aj ? ' title="Si hay líneas del muro en el plano, se usa su espesor"' : ""}>`
            )
          : "") +
        (M3.k === "bajo"
          ? campo("Alto (m)", `<input type="number" step="0.05" min="0.1" data-m3p="h" value="${m3Num(M3.h)}">`)
          : "") +
        (M3.f === "eje"
          ? `<label class="ed-pf m3-chk"><input type="checkbox" data-m3p="aj"${M3.aj ? " checked" : ""}><span>Ajustar a las líneas del plano</span></label>`
          : "")) +
    `<p class="pl-nota m3-ayuda">${ayuda}</p>` +
    `<div class="ed-pb"><button type="button" class="btn sm" data-m3p="fin">Terminar</button><button type="button" class="btn sec sm" data-m3p="ventana">Más opciones…</button></div>`;
}
// Pestaña «Muros y columnas» de la ventana: de dónde salen los muros y con qué se dibujan
function m3Html() {
  const L = m3Lista(),
    n = k => L.filter(o => (k === "c" ? o.t === "c" : (o.t === "+" || o.t === "p") && (o.k || "muro") === k)).length,
    op = (v, t) => `<option value="${v}"${P3.muros === v ? " selected" : ""}>${t}</option>`;
  return `<p class="pl-nota">Dibuje sobre el plano lo que el 3D levanta: primero las columnas y después los muros. Elija qué dibujar: la ventana se cierra y las opciones quedan en el panel <b>Propiedades</b> mientras dibuja. Puertas y ventanas abren su vano en estos muros.</p><div class="m3-cartas">${M3_MODOS.map(([k, t, d]) => `<button type="button" class="m3-carta" data-m3modo="${k}">${m3Ico(k)}<b>${t}</b><small>${esc(d)}</small><em>${n(k) || ""}</em></button>`).join("")}</div><div class="ab-acc"><label class="chk">Muros del 3D <select data-ab="murosDe">${op("dib", "Dibujados")}${op("plano", "Automáticos del plano (de prueba)")}${op("areas", "De las áreas")}</select></label><label class="chk"><input type="checkbox" data-ab="m3ver"${M3.ver ? " checked" : ""}> Verlos en el plano</label>${P3.muros === "plano" ? '<button type="button" class="btn sm sec" data-ab="m3menos">Quitar un tramo</button>' : ""}<button type="button" class="btn sm sec" data-ab="m3todas"${L.length ? "" : " disabled"}>Borrar todos${L.length ? ` (${L.length})` : ""}</button></div>`;
}
// Cambio del muro o columna elegida desde su ficha: tipo, espesor, alto o borrar
function m3Cambiar(id, campo, valor) {
  const o = m3Lista().find(q => q.id === id);
  if (!o) return;
  if (campo === "borrar") {
    EPL.m3 = m3Lista().filter(q => q !== o);
    AB.sel = null;
  } else if (campo === "d") {
    const v = parseFloat(String(valor).replace(",", "."));
    if (!(v >= 0.1 && v <= 3)) return toast("Escriba un diámetro entre 0.10 y 3 m");
    const { c } = m3Circ(o),
      r = v / 2 / (EPL.f || 1);
    Object.assign(o, { x0: c[0] - r, y0: c[1] - r, x1: c[0] + r, y1: c[1] + r });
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
  if (!$("abDlg").hidden) abRender();
  edProps();
  plSobreDibujar();
}
// Opciones de la herramienta (panel Propiedades o ventana): modo, espesor, alto, ajustar, verlos
function m3Opcion(a, t) {
  if (a === "m3e" || a === "e") {
    const v = parseFloat(t.value.replace(",", "."));
    if (v >= 0.02 && v <= 2) M3.e = Math.round(v * 1000) / 1000;
  } else if (a === "m3h" || a === "h") {
    const v = parseFloat(t.value.replace(",", "."));
    if (v >= 0.1 && v <= 20) M3.h = Math.round(v * 1000) / 1000;
  } else if (a === "m3aj" || a === "aj") M3.aj = t.checked;
  else if (
    (a === "f" && ["auto", "3p", "eje", "pts"].includes(t.value)) ||
    (a === "cf" && ["auto", "cir"].includes(t.value))
  ) {
    M3[a] = t.value;
    PLH.pts = [];
  } else if (a === "m3ver") M3.ver = t.checked;
  if (!$("abDlg").hidden) abRender();
  if (PLH.h === "muro3") plOrden();
  if (a === "aj" || a === "f" || a === "cf") edProps();
  plSobreDibujar();
}
// Clic en un muro o columna dibujada (sin herramienta): se elige y su ficha va a Propiedades
function m3Elegir(id) {
  AB.sel = id;
  if (typeof DS_SEL !== "undefined") DS_SEL.clear();
  edProps();
  plSobreDibujar();
}
// Panel Propiedades: los botones y campos de la herramienta y de la ficha
$("edPropC").addEventListener("click", e => {
  const b = e.target.closest("[data-m3p], [data-m3f]");
  if (!b || b.tagName === "INPUT" || b.tagName === "SELECT") return;
  if (b.dataset.m3f) return m3Cambiar(AB.sel, b.dataset.m3f);
  const a = b.dataset.m3p;
  if (a === "fin") return plHerr(null);
  if (a === "ventana") {
    plHerr(null);
    return abAbrir(null, "muros");
  }
  m3Modo(a);
  plOrden();
  edProps();
  plSobreDibujar();
});
$("edPropC").addEventListener("change", e => {
  const t = e.target;
  if (t.dataset.m3f) return m3Cambiar(AB.sel, t.dataset.m3f, t.value);
  if (t.dataset.m3p) m3Opcion(t.dataset.m3p, t);
});
