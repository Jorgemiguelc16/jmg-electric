/* MUROS DEL PLANO EN LA VISTA 3D
   Los muros del 3D salen del plano de arquitectura, no de las áreas (que son para el piso y la iluminación y se
   cierran aunque en la obra no haya muro). Las líneas de las capas de muros (las mismas que cierran los ambientes,
   dpCapasMuro) se dibujan en una rejilla fina (2 cm): los espacios cerrados y angostos entre dos líneas (el muro,
   las columnas) son sólidos; los ambientes y el exterior, anchos, quedan vacíos. Así el muro tiene su espesor, sus
   esquinas y sus uniones como en el dibujo, y donde no hay muro (pasillo abierto a la sala) no hay pared.
   - Puertas y ventanas marcadas (js/editor/ambientes/aberturas.js) abren su vano a su altura: dintel arriba y
     antepecho abajo; las puertas del plano sin marcar dejan su dintel a 2.10 m.
   - Correcciones a mano (EPL.m3): muros agregados y tramos quitados, con dos clics (herramienta «Muro»).
   Sin muros en el plano (o con «Muros: de las áreas»), el 3D usa los contornos de las áreas (planta-3d.js). */
const M3_CEL = 0.02,
  // Mitad del espesor máximo de un muro (m): un espacio cerrado más ancho es un ambiente
  M3_MEDIO = 0.3,
  // Capas que no son muros aunque el plano no tenga capa de muros (escaleras, muebles, pisos, tramas…)
  M3_NO = /escal|stair|grad|sanit|mueb|mobil|equip|arbol|veget|jard|piso|tile|achur|hatch|trama|nivel|corte/i;
let M3_CACHE = { k: "", r: null };
const m3Lista = () => (EPL && Array.isArray(EPL.m3) ? EPL.m3 : []);
// Capas de muros: las elegidas o reconocidas por su nombre; si no hay, las continuas que no son otra cosa
function m3EsCapa() {
  const mur = dpCapasMuro();
  return mur ? c => mur.has(c) : c => !DP_NO_MURO.test(c || "") && !M3_NO.test(c || "");
}
/* Rejilla de los muros de la caja b (dibujo): { X0, Y0, cel, W, H, wall } con wall[r * W + i] = 1 en el muro
   (fila r desde arriba). null si el plano no tiene muros en la caja */
function m3Rejilla(b) {
  const f = EPL.f || 1;
  let cel = M3_CEL / f;
  const cel2 = ((b.x1 - b.x0) * (b.y1 - b.y0)) / (cel * cel);
  if (cel2 > 6e6) cel *= Math.sqrt(cel2 / 6e6);
  const X0 = b.x0 - 2 * cel,
    Y0 = b.y0 - 2 * cel,
    W = Math.ceil((b.x1 - b.x0) / cel) + 4,
    H = Math.ceil((b.y1 - b.y0) / cel) + 4,
    N = W * H,
    cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const g = cv.getContext("2d", { willReadFrequently: true }),
    es = m3EsCapa(),
    X = new Set(EPL.capX || []),
    px = (x, y) => [(x - X0) / cel, H - (y - Y0) / cel];
  g.lineWidth = 1.2;
  g.strokeStyle = "#000";
  g.beginPath();
  let n = 0;
  PL_MOD.trazos.forEach(t => {
    if (t.k !== "l" || !Array.isArray(t.p) || t.p.length < 4 || t.lt || t.ent === "DIMENSION") return;
    if (X.has(t.capa) || PL_BORR.has(t.e) || !es(t.capa)) return;
    // La puerta: ni su arco ni su hoja abierta son muro
    if (dpEsBarrido(t) || (t.p.length === 4 && dpEsHoja(t, t.p[0], t.p[1], t.p[2], t.p[3]))) return;
    const [a, c, d, e] = dpCaja(t);
    if (d < b.x0 || a > b.x1 || e < b.y0 || c > b.y1) return;
    const q = t.p;
    g.moveTo(...px(q[0], q[1]));
    for (let j = 2; j < q.length; j += 2) g.lineTo(...px(q[j], q[j + 1]));
    if (t.c) g.closePath();
    n++;
  });
  if (!n) return null;
  g.stroke();
  const img = g.getImageData(0, 0, W, H).data,
    bar = new Uint8Array(N);
  for (let i = 0; i < N; i++) bar[i] = img[4 * i + 3] > 40 ? 1 : 0;
  // Distancia a la línea más cercana (chaflán 3-4, en tercios de celda)
  const D = new Uint16Array(N);
  for (let i = 0; i < N; i++) D[i] = bar[i] ? 0 : 65000;
  for (let r = 0; r < H; r++)
    for (let i = 0; i < W; i++) {
      const k = r * W + i;
      if (!D[k]) continue;
      let v = D[k];
      if (i > 0) v = Math.min(v, D[k - 1] + 3);
      if (r > 0) {
        v = Math.min(v, D[k - W] + 3);
        if (i > 0) v = Math.min(v, D[k - W - 1] + 4);
        if (i + 1 < W) v = Math.min(v, D[k - W + 1] + 4);
      }
      D[k] = v;
    }
  for (let r = H - 1; r >= 0; r--)
    for (let i = W - 1; i >= 0; i--) {
      const k = r * W + i;
      if (!D[k]) continue;
      let v = D[k];
      if (i + 1 < W) v = Math.min(v, D[k + 1] + 3);
      if (r + 1 < H) {
        v = Math.min(v, D[k + W] + 3);
        if (i + 1 < W) v = Math.min(v, D[k + W + 1] + 4);
        if (i > 0) v = Math.min(v, D[k + W - 1] + 4);
      }
      D[k] = v;
    }
  // Espacios cerrados (vecinos en cruz): angostos y sin tocar el borde, muro
  const lab = new Int32Array(N).fill(-1),
    pila = new Int32Array(N),
    lim = Math.round((M3_MEDIO / (cel * f)) * 3 + 3),
    wall = new Uint8Array(N),
    comp = [];
  for (let s = 0; s < N; s++) {
    if (bar[s] || lab[s] >= 0) continue;
    const id = comp.length;
    let tope = 0,
      cnt = 0,
      mx = 0,
      borde = false;
    pila[tope++] = s;
    lab[s] = id;
    const celdas = [];
    while (tope) {
      const k = pila[--tope],
        i = k % W,
        r = (k - i) / W;
      cnt++;
      celdas.push(k);
      if (D[k] > mx) mx = D[k];
      if (i === 0 || r === 0 || i === W - 1 || r === H - 1) borde = true;
      const vec = [i > 0 && k - 1, i + 1 < W && k + 1, r > 0 && k - W, r + 1 < H && k + W];
      for (const m of vec)
        if (m !== false && !bar[m] && lab[m] < 0) {
          lab[m] = id;
          pila[tope++] = m;
        }
    }
    comp.push(cnt);
    if (!borde && mx <= lim && cnt >= 3) for (const k of celdas) wall[k] = 1;
  }
  // Las líneas que bordean el muro son parte de él
  const w2 = wall.slice();
  for (let r = 1; r < H - 1; r++)
    for (let i = 1; i < W - 1; i++) {
      const k = r * W + i;
      if (!bar[k] || wall[k]) continue;
      if (
        wall[k - 1] ||
        wall[k + 1] ||
        wall[k - W] ||
        wall[k + W] ||
        wall[k - W - 1] ||
        wall[k - W + 1] ||
        wall[k + W - 1] ||
        wall[k + W + 1]
      )
        w2[k] = 1;
    }
  let nm = 0;
  for (let i = 0; i < N; i++) nm += w2[i];
  if (nm < 50) return null;
  return { X0, Y0, cel, W, H, wall: w2 };
}
// Si (x, y) está dentro del polígono P
function dentroP(P, x, y) {
  let s = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++)
    if (P[i][1] > y !== P[j][1] > y && x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0])
      s = !s;
  return s;
}
// Recorre las celdas dentro del rectángulo girado: desde a, a lo largo d (u en [u0, u1]) y al costado n (s en [s0, s1])
function m3Banda(R, a, d, n, u0, u1, s0, s1, fn) {
  const { X0, Y0, cel, W, H } = R,
    esq = [
      [u0, s0],
      [u1, s0],
      [u1, s1],
      [u0, s1]
    ].map(([u, s]) => [a[0] + d[0] * u + n[0] * s, a[1] + d[1] * u + n[1] * s]),
    xs = esq.map(p => p[0]),
    ys = esq.map(p => p[1]),
    i0 = Math.max(0, Math.floor((Math.min(...xs) - X0) / cel)),
    i1 = Math.min(W - 1, Math.ceil((Math.max(...xs) - X0) / cel)),
    r0 = Math.max(0, Math.floor(H - (Math.max(...ys) - Y0) / cel)),
    r1 = Math.min(H - 1, Math.ceil(H - (Math.min(...ys) - Y0) / cel));
  for (let r = r0; r <= r1; r++)
    for (let i = i0; i <= i1; i++) {
      const x = X0 + (i + 0.5) * cel,
        y = Y0 + (H - r - 0.5) * cel,
        u = (x - a[0]) * d[0] + (y - a[1]) * d[1],
        s = (x - a[0]) * n[0] + (y - a[1]) * n[1];
      if (u >= u0 && u <= u1 && s >= s0 && s <= s1) fn(r * W + i);
    }
}
// Muros de la caja b (en caché mientras no cambien el plano, sus capas, los borrados y las correcciones a mano)
function m3Muros(b) {
  const k = JSON.stringify([PL_SHA, b, [...(dpCapasMuro() || [])], EPL.capX || [], PL_BORR.size, m3Lista(), EPL.f]);
  if (M3_CACHE.k === k && M3_CACHE.m === PL_MOD) return M3_CACHE.r;
  const R = m3Rejilla(b);
  if (R) {
    const f = EPL.f || 1;
    // Correcciones a mano: muros agregados (+) y tramos quitados (−)
    m3Lista().forEach(o => {
      const L = Math.hypot(o.x1 - o.x0, o.y1 - o.y0);
      if (!(L > 0)) return;
      const d = [(o.x1 - o.x0) / L, (o.y1 - o.y0) / L],
        n = [-d[1], d[0]],
        e = (o.e || (o.t === "-" ? 0.6 : 0.15)) / f / 2,
        ext = o.t === "+" ? e : 0;
      m3Banda(R, [o.x0, o.y0], d, n, -ext, L + ext, -e, e, c => (R.wall[c] = o.t === "+" ? 1 : 0));
    });
  }
  M3_CACHE = { k, m: PL_MOD, r: R };
  return R;
}
// Espesor del muro a los lados del vano (s0…s1 desde la línea a-b, en el dibujo), mirando junto a sus extremos
function m3Espesor(R, a, d, n, L) {
  const f = EPL.f || 1,
    { X0, Y0, cel, W, H, wall } = R,
    S = [];
  [-0.06 / f, L + 0.06 / f].forEach(u => {
    let mejor = null;
    for (let s = -0.6 / f; s <= 0.6 / f; s += cel) {
      const x = a[0] + d[0] * u + n[0] * s,
        y = a[1] + d[1] * u + n[1] * s,
        i = Math.floor((x - X0) / cel),
        r = Math.floor(H - (y - Y0) / cel);
      if (i < 0 || r < 0 || i >= W || r >= H || !wall[r * W + i]) continue;
      if (!mejor || s > mejor[1] + 1.5 * cel) {
        // Un tramo nuevo: el que está más cerca de la línea
        if (!mejor || Math.abs(s) < Math.min(Math.abs(mejor[0]), Math.abs(mejor[1]))) mejor = [s, s];
      } else mejor[1] = s;
    }
    if (mejor) S.push(mejor);
  });
  if (!S.length) return [-0.075 / f, 0.075 / f];
  return [Math.min(...S.map(x => x[0])) - cel / 2, Math.max(...S.map(x => x[1])) + cel / 2];
}
/* Muros de una planta al modelo: rectángulos de la rejilla (juntados por filas) con los vanos de las puertas y
   ventanas (V: {id, t, a, b en el dibujo, z0, z1}), en metros (M). Registra cada abertura para dibujarla (abVan) */
function m3AlModelo(G, R, V, M, z, h, ambQ) {
  const f = EPL.f || 1,
    { X0, Y0, cel, W, H } = R,
    wall = R.wall.slice(),
    prof = new Int32Array(W * H).fill(-1),
    huecos = [[]],
    claves = new Map([["", 0]]);
  for (let k = 0; k < wall.length; k++) if (wall[k]) prof[k] = 0;
  V.forEach(v => {
    const L = Math.hypot(v.b[0] - v.a[0], v.b[1] - v.a[1]);
    if (!(L * f > 0.15)) return;
    const d = [(v.b[0] - v.a[0]) / L, (v.b[1] - v.a[1]) / L],
      n = [-d[1], d[0]],
      [s0, s1] = m3Espesor(R, v.a, d, n, L),
      z1 = Math.min(v.z1, h);
    if (v.z0 >= h - 0.02) return;
    // El vano: las celdas del muro (o del hueco del plano) con esa altura abierta
    m3Banda(R, v.a, d, n, 0, L, s0 - cel, s1 + cel, c => {
      const ant = prof[c] < 0 ? [] : huecos[prof[c]],
        nue = [...ant, [v.z0, z1]].sort((x, y) => x[0] - y[0]),
        key = nue.map(q => q.join(":")).join("|");
      if (!claves.has(key)) {
        claves.set(key, huecos.length);
        huecos.push(nue);
      }
      prof[c] = claves.get(key);
      wall[c] = 1;
    });
    if (v.id) {
      // La hoja abre hacia −n desde la cara de origen: hacia su lado (s) o, sin él, hacia el ambiente
      const mid = M(v.a[0] + (d[0] * L) / 2, v.a[1] + (d[1] * L) / 2),
        hay = sg => {
          const e = (sg > 0 ? Math.abs(s1) : Math.abs(s0)) * f + 0.3;
          return ambQ.some(q => dentroP(q.P, mid[0] + n[0] * sg * e, mid[1] + n[1] * sg * e));
        },
        lado = v.s || (hay(1) && !hay(-1) ? 1 : -1),
        o = lado > 0 ? M(v.a[0] + n[0] * s1, v.a[1] + n[1] * s1) : M(v.a[0] + n[0] * s0, v.a[1] + n[1] * s0);
      G.abVan = G.abVan || {};
      G.abVan[v.id] = {
        id: v.id,
        t: v.t,
        o,
        d,
        n: lado > 0 ? [-n[0], -n[1]] : n,
        w: (s1 - s0) * f,
        L: L * f,
        zb: z,
        z0: v.z0,
        z1
      };
    }
  });
  // Rectángulos: tramos de cada fila con el mismo perfil, juntados con los de la fila de abajo iguales
  const rects = [];
  let act = new Map();
  for (let r = 0; r < H; r++) {
    const nx = new Map();
    for (let i = 0; i < W; ) {
      const p = prof[r * W + i];
      if (p < 0) {
        i++;
        continue;
      }
      let j = i;
      while (j < W && prof[r * W + j] === p) j++;
      const key = i + "," + j + "," + p,
        q = act.get(key);
      if (q) {
        q.r1 = r + 1;
        nx.set(key, q);
      } else {
        const o = { i0: i, i1: j, p, r0: r, r1: r + 1 };
        rects.push(o);
        nx.set(key, o);
      }
      i = j;
    }
    act = nx;
  }
  rects.forEach(({ i0, i1, p, r0, r1 }) => {
    const a = M(X0 + i0 * cel, Y0 + (H - r1) * cel),
      b = M(X0 + i1 * cel, Y0 + (H - r0) * cel),
      P = [a, [b[0], a[1]], b, [a[0], b[1]]],
      c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
      // Ambiente junto al muro (para su luz de noche)
      ai = (() => {
        for (const [dx, dy] of [
          [0.3, 0],
          [-0.3, 0],
          [0, 0.3],
          [0, -0.3]
        ]) {
          const o = ambQ.find(q =>
            dentroP(
              q.P,
              c[0] + dx + (Math.sign(dx) * (b[0] - a[0])) / 2,
              c[1] + dy + (Math.sign(dy) * (b[1] - a[1])) / 2
            )
          );
          if (o) return G.amb.indexOf(o);
        }
        return -1;
      })();
    let zz = 0;
    [...huecos[p], [h, h]].forEach(([h0, h1]) => {
      if (h0 > zz + (zz ? 0.02 : 0.01)) G.muros.push({ P, z0: z + Math.min(h0, h), z1: z + zz, c, ai });
      zz = Math.max(zz, h1);
    });
  });
}
// Aberturas de la caja b en el dibujo: las marcadas y, sin marcar, las puertas del plano (solo su dintel a 2.10 m)
function m3Vanos(dentro) {
  const V = abLista()
    .filter(o => dentro((o.x0 + o.x1) / 2, (o.y0 + o.y1) / 2))
    .map(o => {
      const z0 = abAlf(o),
        h = abAlto(o);
      return { id: o.id, t: o.t, a: [o.x0, o.y0], b: [o.x1, o.y1], z0, z1: h > 0 ? z0 + h : 99, s: o.s };
    });
  PL_MOD.trazos.filter(dpEsBarrido).forEach(t => {
    const c = dpRadiosCerrada(t)[0];
    if (!c || !dentro(c[0], c[1]) || abTapaPuerta([c[0], c[1]])) return;
    V.push({ id: null, a: [c[0], c[1]], b: [c[2], c[3]], z0: 0, z1: P3_PUERTA });
  });
  return V;
}
// Con «Abiertas hacia la vista»: cada muro mira hacia afuera desde el centro del edificio
function m3Normales(G) {
  // El edificio llega hasta sus muros (para el encuadre y para saber qué muro mira hacia afuera)
  G.muros.forEach(m => {
    if (!m.c) return;
    m.P.forEach(([x, y]) => {
      G.lim.x0 = Math.min(G.lim.x0, x);
      G.lim.x1 = Math.max(G.lim.x1, x);
      G.lim.y0 = Math.min(G.lim.y0, y);
      G.lim.y1 = Math.max(G.lim.y1, y);
    });
  });
  const cx = (G.lim.x0 + G.lim.x1) / 2,
    cy = (G.lim.y0 + G.lim.y1) / 2;
  G.muros.forEach(m => {
    if (m.n || !m.c) return;
    const dx = m.c[0] - cx,
      dy = m.c[1] - cy,
      l = Math.hypot(dx, dy) || 1;
    m.n = [dx / l, dy / l];
  });
}
/* ---------- Correcciones a mano: agregar un muro o quitar un tramo (dos clics, con su espesor) ---------- */
const M3 = { t: "+", e: 0.15 };
function m3Dibujar(t) {
  if (!PL_MOD || !EPL) return toast("Abra el plano de arquitectura para corregir los muros del 3D");
  M3.t = t;
  if (typeof P3_ON !== "undefined" && P3_ON) p3Modo(false);
  abCerrar();
  plHerr("muro3");
}
function m3Orden(n) {
  const q = M3.t === "+" ? "el muro que falta" : "el tramo de muro que sobra";
  return n
    ? `Designe el otro extremo de ${q} · o escriba su largo`
    : `Designe un extremo de ${q} (${fmt(M3.t === "+" ? M3.e : 0.6, 2)} m de espesor), por su eje`;
}
function m3Punto(a, b) {
  PLH.pts = [];
  if (Math.hypot(b[0] - a[0], b[1] - a[1]) * (EPL.f || 1) < 0.1) {
    toast("El tramo debe medir al menos 0.10 m");
    return plOrden();
  }
  if (!Array.isArray(EPL.m3)) EPL.m3 = [];
  EPL.m3.push({
    id: "m3" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    t: M3.t,
    x0: a[0],
    y0: a[1],
    x1: b[0],
    y1: b[1],
    e: M3.t === "+" ? M3.e : 0.6
  });
  edCambio();
  plOrden();
  plSobreDibujar();
  toast(M3.t === "+" ? "Muro agregado al 3D (el plano no cambia)" : "Tramo quitado del 3D (el plano no cambia)");
}
// Marca en el plano: el muro agregado relleno suave; el tramo quitado, con trazos rojos
function m3Dib(g, d) {
  const L = m3Lista();
  if (!L.length) return;
  const f = EPL.f || 1;
  g.save();
  L.forEach(o => {
    const l = Math.hypot(o.x1 - o.x0, o.y1 - o.y0);
    if (!(l > 0)) return;
    const n = [-(o.y1 - o.y0) / l, (o.x1 - o.x0) / l],
      e = (o.e || 0.15) / f / 2,
      P = [
        [o.x0 + n[0] * e, o.y0 + n[1] * e],
        [o.x1 + n[0] * e, o.y1 + n[1] * e],
        [o.x1 - n[0] * e, o.y1 - n[1] * e],
        [o.x0 - n[0] * e, o.y0 - n[1] * e]
      ].map(p => plAPant(p[0], p[1])),
      sel = AB.sel === o.id;
    g.beginPath();
    P.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    if (o.t === "+") {
      g.fillStyle = PL_OSCURO ? "rgba(110,205,200,.28)" : "rgba(24,128,124,.22)";
      g.fill();
    }
    g.strokeStyle = o.t === "+" ? (PL_OSCURO ? "#6ecdc8" : "#18807c") : "#c62828";
    g.lineWidth = (sel ? 2.4 : 1.4) * d;
    g.setLineDash(o.t === "+" ? [] : [6 * d, 4 * d]);
    g.stroke();
  });
  g.restore();
}
// Corrección bajo el punto p (dibujo): dentro de su banda o a menos de r de su eje
function m3Hit(p, r) {
  const f = EPL.f || 1;
  return (
    m3Lista().find(o => {
      const dx = o.x1 - o.x0,
        dy = o.y1 - o.y0,
        l2 = dx * dx + dy * dy || 1,
        t = Math.max(0, Math.min(1, ((p[0] - o.x0) * dx + (p[1] - o.y0) * dy) / l2));
      return Math.hypot(p[0] - o.x0 - dx * t, p[1] - o.y0 - dy * t) < Math.max(r, (o.e || 0.15) / f / 2);
    }) || null
  );
}
// En la ventana «Puertas y ventanas»: los muros del 3D y sus correcciones
function m3Ficha() {
  const o = AB.sel && m3Lista().find(q => q.id === AB.sel);
  return o
    ? `<p class="pl-nota"><b>Elegido:</b> ${o.t === "+" ? "muro agregado" : "tramo de muro quitado"} de ${fmt(Math.hypot(o.x1 - o.x0, o.y1 - o.y0) * (EPL.f || 1), 2)} m</p><div class="ab-ficha"><label>Espesor (m) <input type="number" step="0.05" min="0.05" data-m3f="e" value="${fmt(o.e || 0.15, 2).replace(",", ".")}"></label><button type="button" class="btn sm sec" data-m3f="borrar">Borrar</button></div>`
    : "";
}
function m3Html() {
  const L = m3Lista(),
    op = (v, n) => `<option value="${v}"${P3.muros === v ? " selected" : ""}>${n}</option>`;
  return `<h4 class="ab-h">Muros del 3D</h4><p class="pl-nota">Salen de las líneas de muros del plano de arquitectura, con su espesor; las áreas son solo para el piso y la iluminación. Si el plano tiene un muro mal dibujado, agréguelo o quite el tramo que sobra (solo en el 3D: el plano no cambia).</p><div class="ab-acc"><label class="chk">Muros <select data-ab="murosDe">${op("plano", "Del plano de arquitectura")}${op("areas", "De las áreas")}</select></label><label class="chk">Espesor (m) <input type="number" step="0.05" min="0.05" data-ab="m3e" value="${fmt(M3.e, 2).replace(",", ".")}"></label><button type="button" class="btn sm sec" data-ab="m3mas">Agregar muro</button><button type="button" class="btn sm sec" data-ab="m3menos">Quitar un tramo</button><button type="button" class="btn sm sec" data-ab="m3todas"${L.length ? "" : " disabled"}>Deshacer las correcciones${L.length ? ` (${L.length})` : ""}</button></div>`;
}
// Cambio de una corrección desde su ficha
function m3Cambiar(id, campo, valor) {
  const o = m3Lista().find(q => q.id === id);
  if (!o) return;
  if (campo === "borrar") {
    EPL.m3 = m3Lista().filter(q => q !== o);
    AB.sel = null;
  } else {
    const v = parseFloat(String(valor).replace(",", "."));
    if (!(v >= 0.05 && v <= 2)) return toast("Escriba un espesor entre 0.05 y 2 m");
    o.e = Math.round(v * 1000) / 1000;
  }
  edCambio();
  abRender();
  plSobreDibujar();
}
