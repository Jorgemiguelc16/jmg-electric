/* PLANTA EN 3D · SIMULACIÓN DE LA ILUMINACIÓN (vista 3D del editor, lista «Luz»)
   - Noche: la escena se apaga; cada luminaria brilla y el piso de cada ambiente se ve más o menos claro según la luz
     que le llega; las paredes, con la luz media de su ambiente.
   - Mapa de iluminancia: el piso de cada ambiente en colores de 0 a 750 lux o más, con su leyenda.
   La iluminancia media de cada ambiente es la del cálculo de iluminación (lumCalc: método de los lúmenes de la
   EM.010, con el flujo de cada tipo de luminaria, el factor de utilización y el de mantenimiento). Cómo se reparte
   en el piso es una estimación punto por punto (criterio de la simulación): cada luminaria del ambiente como una
   fuente de reparto lambertiano a su altura de montaje (E = Φ/π · h² / d⁴, en el plano de trabajo), escalada para
   que su promedio sea el del cálculo. Las paredes cortan la luz: a cada ambiente lo iluminan solo sus luminarias
   (las que el cálculo cuenta en él). Solo muestra: no cambia el diseño ni el cálculo. */
// Escala del mapa (lux) y sus colores: de oscuro (poca luz) a claro (mucha), en el orden de la luz
const P3_LUX = [0, 50, 100, 200, 300, 500, 750],
  P3_LUX_COL = ["#0d0829", "#3b0f70", "#8c2981", "#de4968", "#fe9f6d", "#fcd77f", "#fcfdbf"];
// Color del mapa para E lux (interpolado entre los escalones)
function p3LuxCol(E) {
  const C = P3_LUX_COL.map(t3rgb);
  if (!(E > 0)) return C[0];
  for (let i = 1; i < P3_LUX.length; i++)
    if (E <= P3_LUX[i]) {
      const t = (E - P3_LUX[i - 1]) / (P3_LUX[i] - P3_LUX[i - 1]);
      return C[i - 1].map((v, j) => v + (C[i][j] - v) * t);
    }
  return C[C.length - 1];
}
// Brillo de noche para E lux (0 a 1): lo que ve el ojo, que se acostumbra (sin luz, casi negro)
const p3Brillo = E => 0.03 + 0.97 * (1 - Math.exp(-Math.max(0, E) / 170));
/* Iluminancia en el piso de cada ambiente: G.luz = { [id del área]: { c, x0, y0, nx, ny, E (por vértice; NaN
   fuera), Em (media = la del cálculo), min, max, pide, n } }. G.plz: cómo pasar el dibujo de cada planta a metros */
function p3Luz(G) {
  G.luz = {};
  if (P3.luz === "dia" || !dsD()) return;
  const IL = lumCalc({ f: EPL.f, plantas: EPL.plantas, dis: dsD() }, ctx(estado()), lumPar(PROY));
  if (!IL) return;
  const L = IL.par,
    f = EPL.f || 1,
    tipos = new Map((dsD().lums || []).filter(t => t && t.id).map(t => [t.id, t])),
    porId = new Map(dsD().els.map(e => [e.id, e])),
    alt = p3Alturas(),
    // Flujo de una luminaria: el de su tipo (ficha) o su potencia × la eficacia de Parámetros, como el cálculo
    flujo = s => {
      const t = s.lt && tipos.get(s.lt),
        w = Number.isFinite(s.p) ? s.p : t && t.w > 0 ? t.w : 0;
      return t && t.lm > 0 ? t.lm : w * L.ef;
    };
  G.sinFlujo = IL.areas.reduce((s, r) => s + (r.sinFlujo || 0), 0);
  IL.areas.forEach(r => {
    const a = G.amb.find(x => x.id === r.id);
    if (!a) return;
    const tr = G.plz[a.pl] || { bx: 0, by: 0 },
      plano = r.suelo ? 0 : L.ht,
      lums = r.ids
        .map(id => porId.get(id))
        .filter(Boolean)
        .map(s => {
          const h = alt(s);
          return [
            (s.x - tr.bx) * f,
            (s.y - tr.by) * f,
            Math.max(0.1, (Number.isFinite(h) ? h : G.hT) - plano),
            flujo(s)
          ];
        })
        .filter(q => q[3] > 0),
      P = a.P,
      xs = P.map(p => p[0]),
      ys = P.map(p => p[1]),
      x0 = Math.min(...xs),
      y0 = Math.min(...ys),
      W = Math.max(...xs) - x0,
      H = Math.max(...ys) - y0,
      c = Math.min(0.25, Math.max(0.06, Math.sqrt(W * H) / 40)),
      nx = Math.max(2, Math.ceil(W / c) + 1),
      ny = Math.max(2, Math.ceil(H / c) + 1),
      pol = P.flat(),
      E = new Float32Array(nx * ny);
    let s = 0,
      n = 0;
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const x = Math.min(x0 + i * c, x0 + W),
          y = Math.min(y0 + j * c, y0 + H);
        // Los vértices fuera del ambiente (con un margen, para cerrar el borde) no se pintan
        if (!plDentro(x, y, pol) && !p3CercaBorde(x, y, P, c * 0.75)) {
          E[j * nx + i] = NaN;
          continue;
        }
        let e = 0;
        lums.forEach(([lx, ly, h, lm]) => {
          const d2 = (x - lx) ** 2 + (y - ly) ** 2 + h * h;
          e += ((lm / Math.PI) * h * h) / (d2 * d2);
        });
        E[j * nx + i] = e;
        s += e;
        n++;
      }
    // La media es la del cálculo de iluminación (con el factor de utilización y el de mantenimiento)
    const k = s > 0 ? (r.EmR * n) / s : 0;
    let mn = Infinity,
      mx = 0;
    for (let q = 0; q < E.length; q++)
      if (!Number.isNaN(E[q])) {
        E[q] *= k;
        mn = Math.min(mn, E[q]);
        mx = Math.max(mx, E[q]);
      }
    G.luz[r.id] = { c, x0, y0, nx, ny, E, Em: r.EmR, min: n ? mn : 0, max: mx, pide: r.Em, n: r.n };
  });
}
// ¿El punto está a menos de r de algún lado del contorno?
function p3CercaBorde(x, y, P, r) {
  return P.some((a, i) => {
    const b = P[(i + 1) % P.length];
    return plDistPS(x, y, a[0], a[1], b[0], b[1]) < r;
  });
}
/* Piso iluminado de cada ambiente: una malla con el color de cada vértice (mapa o noche), recortada al contorno;
   col(a): color del piso de su ambiente */
function p3LuzPiso(op, G) {
  if (P3.luz === "dia") return;
  const v = op.v,
    put = (p, col) => v.push(p[0], p[1], p[2], 0, 0, 1, col[0], col[1], col[2], T3_MAT.propio),
    calido = [1, 0.95, 0.86];
  G.amb.forEach(a => {
    const L = G.luz[a.id],
      z = a.z + 0.014;
    if (!L || a.sinPiso) return;
    const base = t3rgb(a.col),
      col = e => (P3.luz === "lux" ? p3LuxCol(e) : base.map((x, j) => Math.min(1, x * p3Brillo(e) * calido[j] * 1.08))),
      { c, x0, y0, nx, ny, E } = L,
      pt = (i, j) => [
        Math.min(x0 + i * c, Math.max(...a.P.map(p => p[0]))),
        Math.min(y0 + j * c, Math.max(...a.P.map(p => p[1]))),
        z
      ];
    for (let j = 0; j + 1 < ny; j++)
      for (let i = 0; i + 1 < nx; i++) {
        const q = [
          [i, j],
          [i + 1, j],
          [i + 1, j + 1],
          [i, j + 1]
        ];
        if (q.some(([u, w]) => Number.isNaN(E[w * nx + u]))) continue;
        // Solo lo que cae dentro del ambiente (el centro de la celda)
        const m = [x0 + (i + 0.5) * c, y0 + (j + 0.5) * c];
        if (!plDentro(m[0], m[1], a.P.flat()) || (a.H && a.H.some(h => plDentro(m[0], m[1], h.flat())))) continue;
        const P = q.map(([u, w]) => [pt(u, w), col(E[w * nx + u])]);
        [P[0], P[1], P[2], P[0], P[2], P[3]].forEach(([p, cc]) => put(p, cc));
      }
  });
}
// Color de la pared de noche: el de la pared con la luz media de su ambiente
function p3LuzPared(G, ai, PARED) {
  const a = G.amb[ai],
    L = a && G.luz[a.id];
  return PARED.map(x => x * p3Brillo(L ? L.Em : 0) * 0.85);
}
// Leyenda del mapa (HTML, abajo a la derecha de la vista)
function p3LuzLeyenda() {
  if (P3.luz !== "lux") return "";
  return `<div class="p3-ley" aria-label="Escala del mapa de iluminancia"><b>Iluminancia (lux)</b><span class="p3-ley-b" style="background:linear-gradient(to right,${P3_LUX_COL.join(",")})"></span><span class="p3-ley-n">${P3_LUX.map((v, i) => `<i style="left:${(i / (P3_LUX.length - 1)) * 100}%">${v}${i === P3_LUX.length - 1 ? "+" : ""}</i>`).join("")}</span></div>`;
}
// Nombre de cada ambiente con su iluminancia (media del cálculo y mínima de la simulación) y la que pide
function p3LuzRotulos(G) {
  if (P3.luz === "dia") return;
  G.rotulos.forEach(r => {
    const L = r.id && G.luz[r.id];
    if (!L) return;
    r.s = `${fmt(L.Em, 0)} lx${L.pide != null ? ` (pide ${fmt(L.pide, 0)})` : ""} · mín ${fmt(L.min, 0)}`;
    // Menos de lo que pide: en rojo
    if (L.pide != null && L.Em + 1e-6 < L.pide) r.sc = "bajo";
  });
}
