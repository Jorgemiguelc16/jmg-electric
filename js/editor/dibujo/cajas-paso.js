/* CAJAS DE PASO Y DERIVACIONES (editor de diseño)
   Dos cosas que en la obra van en una caja y que el dibujo puede dejar sueltas:
   - una tubería que pasa por una caja de paso sin unirse a ella (la caja se puso encima de una tubería ya
     dibujada): «Unir a la caja» la parte en dos tuberías que llegan a la caja;
   - una derivación sin caja: la punta de una tubería sobre un vértice de otra (el editor la cuenta conectada): «Poner
     caja» pone una caja de paso (símbolo general, 09-93-08) en ese vértice, parte allí la otra tubería y une las tres.
   Las muestra la Revisión del diseño (js/editor/revision/revision.js) y, en naranja, la vista 3D
   (js/editor/ambientes/planta-3d.js). Solo los botones cambian el diseño, como cualquier edición. */
// Las cajas de paso por las que una tubería puede pasar (las de los montantes, no)
const DS_CAJA_PASO = new Set(["caja", "cajaCuad", "cajaCon", "terminal"]);
// Nivel de una tubería (el de su recorrido): piso, pared o techo
const dsNivelTub = t => (t.modo === "piso" ? "piso" : t.modo === "pared" ? "pared" : "techo");
/* { pasan: [{ caja, tub }], deriv: [{ tub, fin (0: su inicio, 1: su final), otra, v (vértice de la otra), p }] } */
function dsCajasPaso() {
  const D = dsD(),
    out = { pasan: [], deriv: [] };
  if (!D) return out;
  const f = (EPL && EPL.f) || 1,
    tol = 0.01 / f,
    // A menos de 5 cm del centro de la caja (su medio lado)
    r = 0.05 / f,
    tubs = D.els.filter(e => e.t === "tub" && dsVis(e) && Array.isArray(e.pts) && e.pts.length >= 4),
    cajas = D.els.filter(e => e.t === "sim" && DS_CAJA_PASO.has(e.k) && dsVis(e));
  cajas.forEach(c => {
    const suyas = tubs.filter(t => t.c0 === c.id || t.c1 === c.id),
      nv = suyas.length ? dsNivelTub(suyas[0]) : null;
    tubs.forEach(t => {
      if (t.c0 === c.id || t.c1 === c.id || (nv && dsNivelTub(t) !== nv)) return;
      const n = t.pts.length;
      // Una punta sobre la caja es una punta suelta (la Revisión ya la avisa), no una que pasa
      if ([0, n - 2].some(j => Math.hypot(t.pts[j] - c.x, t.pts[j + 1] - c.y) < r)) return;
      if (dsTramos(t).some(tr => Math.hypot(...dsEnTramo(tr, [c.x, c.y]).p.map((v, j) => v - [c.x, c.y][j])) < r))
        out.pasan.push({ caja: c.id, tub: t.id });
    });
  });
  // Derivaciones: la punta suelta de una tubería sobre un vértice interior de otra
  tubs.forEach(t => {
    const n = t.pts.length;
    [
      [0, !t.c0 && !t.tab],
      [1, !t.c1]
    ].forEach(([fin, libre]) => {
      if (!libre) return;
      const x = t.pts[fin ? n - 2 : 0],
        y = t.pts[fin ? n - 1 : 1];
      for (const o of tubs) {
        if (o === t) continue;
        for (let v = 1; v < o.pts.length / 2 - 1; v++)
          if (Math.hypot(o.pts[2 * v] - x, o.pts[2 * v + 1] - y) < tol)
            return out.deriv.push({ tub: t.id, fin, otra: o.id, v, p: [o.pts[2 * v], o.pts[2 * v + 1]] });
      }
    });
  });
  return out;
}
/* Parte la tubería t en su vértice v: dos tuberías con todo lo suyo (circuito, conductores, diámetro…), la primera
   hasta la caja y la segunda desde ella */
function dsPartirTub(t, v, caja) {
  const D = dsD(),
    { pts, b, c0, c1 } = t,
    comun = Object.fromEntries(Object.entries(t).filter(([q]) => !["id", "pts", "b", "c0", "c1"].includes(q))),
    k = b || [],
    a = { ...comun, pts: pts.slice(0, 2 * (v + 1)), c1: caja.id, ...(c0 ? { c0 } : {}) },
    z = { ...comun, pts: pts.slice(2 * v), c0: caja.id, ...(c1 ? { c1 } : {}) };
  if (k.slice(0, v).some(Boolean)) a.b = k.slice(0, v);
  if (k.slice(v).some(Boolean)) z.b = k.slice(v);
  D.els = D.els.filter(e => e !== t);
  dsAgregar(a);
  dsAgregar(z);
  // La caja con el circuito de la tubería, si no tenía
  if (!caja.cir && t.cir) {
    caja.cir = t.cir;
    if (t.tab) caja.tab = t.tab;
  }
  return [a, z];
}
// «Unir a la caja»: cada tubería que pasa por su caja, partida en ella. L: «caja|tubería» separados por comas
function dsUnirCajas(L) {
  const D = dsD();
  let n = 0;
  L.forEach(par => {
    const [ic, it] = par.split("|"),
      c = D.els.find(e => e.id === ic),
      t = D.els.find(e => e.id === it);
    if (!c || !t || t.t !== "tub") return;
    // El punto de su recorrido más cercano a la caja: un vértice nuevo (si ya hay uno allí, ese)
    const T = dsTramos(t),
      cer = T.map(tr => ({ tr, ...dsEnTramo(tr, [c.x, c.y]) })).sort(
        (p, q) => Math.hypot(p.p[0] - c.x, p.p[1] - c.y) - Math.hypot(q.p[0] - c.x, q.p[1] - c.y)
      )[0];
    if (!cer) return;
    let v = cer.s < 1e-3 ? cer.tr.i : cer.s > 1 - 1e-3 ? cer.tr.i + 1 : dsAgregarVertice(t, cer.tr.i, [c.x, c.y]);
    if (v <= 0 || v >= t.pts.length / 2 - 1) return;
    dsPartirTub(t, v, c);
    n++;
  });
  if (n) edCambio();
  toast(
    n
      ? `${n} ${n === 1 ? "tubería unida a su caja" : "tuberías unidas a sus cajas"}: quedó en dos, que llegan a la caja`
      : "Nada que unir"
  );
  return n;
}
/* «Poner caja»: en cada derivación sin caja, una caja de paso en el vértice; la otra tubería partida allí y la
   punta de la derivación unida a la caja. L: «tubería|fin» separados por comas */
function dsCajasDeriv(L) {
  const D = dsD();
  let n = 0;
  L.forEach(par => {
    const [it, fin] = par.split("|"),
      d = dsCajasPaso().deriv.find(q => q.tub === it && String(q.fin) === fin),
      t = d && D.els.find(e => e.id === d.tub),
      o = d && D.els.find(e => e.id === d.otra);
    if (!t || !o) return;
    const caja = dsAgregar({
      t: "sim",
      k: "caja",
      x: d.p[0],
      y: d.p[1],
      r: 0,
      capa: DS_SIS[DS_CAT.caja.s].capa,
      ...(o.cir ? { cir: o.cir } : {}),
      ...(o.tab ? { tab: o.tab } : {})
    });
    dsCapa(caja.capa);
    dsPartirTub(o, d.v, caja);
    t[d.fin ? "c1" : "c0"] = caja.id;
    n++;
  });
  if (n) edCambio();
  toast(
    n ? `${n} ${n === 1 ? "caja de paso puesta" : "cajas de paso puestas"} en las derivaciones` : "Nada que cambiar"
  );
  return n;
}
