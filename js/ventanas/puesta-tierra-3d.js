/* VENTANA PUESTA A TIERRA · VISTA 3D
   El electrodo en el terreno, en tres dimensiones y con sus medidas: arma la escena de tierraGeo
   (js/planos/planta-tierra.js) para el visor (js/ventanas/visor-3d.js). */
// El electrodo, sus cajas, las excavaciones y el bloque de terreno
function t3EscenaTierra(G) {
  const [CU, DES, BRO, CON, FE, ASA, TUB, REL, TIE, ROC] = [
      "#e0925a",
      "#d27c45",
      "#c9a04f",
      "#b9c0c8",
      "#98a2ad",
      "#4b5563",
      "#8f9aa6",
      "#8d6f4c",
      "#cdb48f",
      "#9aa2ab"
    ].map(t3rgb),
    GEL = { sal: [t3rgb("#f4f4ee"), 0.62], carbon: [t3rgb("#2c2e31"), 0.68], gel: [t3rgb("#a9bfb4"), 0.3] },
    l = G.lim,
    diag = Math.hypot(l.x1 - l.x0, l.y1 - l.y0, l.z),
    // Varillas y conductores se amplían según el tamaño de la escena, para que se vean
    rv = Math.max(0.018, diag * 0.0058),
    rc = Math.max(0.011, diag * 0.0034),
    { op, arista, vidrio, marco, solido, fin } = t3Obra(),
    cable = (pts, r, c) => op.tubo(pts, r, c, T3_MAT.metal, r * 5, 14),
    aro = ({ cx, cy, r }, z) => {
      const q = i => [cx + r * Math.cos((i * Math.PI) / 20), cy + r * Math.sin((i * Math.PI) / 20), z];
      for (let i = 0; i < 40; i++) arista(q(i), q(i + 1));
    },
    // Conector de bronce con sus dos pernos
    cubo = ([x, y, z], m) => {
      op.caja({ x0: x - m, x1: x + m, y0: y - m, y1: y + m, z0: z + m, z1: z - m }, BRO, T3_MAT.metal, m * 0.3);
      [-0.45, 0.45].forEach(s =>
        op.cil([x + m * s, y - m, z], [x + m * s, y - m * 1.35, z], m * 0.34, m * 0.34, ASA, T3_MAT.metal, 6)
      );
    };
  G.varillas.forEach(([a, b]) => {
    const d = t3uni(t3res(b, a)),
      q = b.map((x, i) => x - d[i] * rv * 4);
    op.cil(a, q, rv, rv, CU);
    op.cil(q, b, rv, 0, CU);
  });
  G.desnudos.forEach(c => cable(c, rc * 1.25, DES));
  G.conductor.forEach(c => cable(c, rc, CU));
  G.placas.forEach(q => op.caja(q, G.fe ? FE : CU, T3_MAT.metal, 0.002));
  G.conex.forEach(q => cubo(q, rv * 2.1));
  G.cruces.forEach(q => cubo(q, rc * 2));
  // Cajas de registro: paredes de concreto, tapa y su asa
  const { l: lado, h, tapa, e } = G.caja,
    a = lado / 2,
    b = a - 0.05,
    m = tapa / 2;
  G.cajas.forEach(([x, y]) => {
    const q = (x0, x1, y0, y1) => ({ x0: x + x0, x1: x + x1, y0: y + y0, y1: y + y1 });
    [q(-a, a, -a, -b), q(-a, a, b, a), q(-a, -b, -b, b), q(b, a, -b, b)].forEach(w => solido(w, 0, -h, CON, 3, 0.42));
    marco({ ...q(-a, a, -a, a), z0: 0, z1: -h });
    solido(q(-m, m, -m, m), e, 0, CON, 3, 0.72);
    marco({ ...q(-m, m, -m, m), z0: e, z1: 0 });
    // Asa de fierro doblado
    op.tubo(
      [
        [x - 0.07, y, e - 0.01],
        [x - 0.07, y, e + 0.035],
        [x + 0.07, y, e + 0.035],
        [x + 0.07, y, e - 0.01]
      ],
      0.008,
      ASA,
      T3_MAT.metal,
      0.025
    );
  });
  G.concreto.forEach(c => {
    solido(c, c.z0, c.z1, CON, 3, c.col ? 0.6 : 0.4);
    marco(c);
  });
  vidrio(q => q.cil(G.tubo[0], G.tubo[1], rc * 2.6, rc * 2.6, TUB, 1, 18), G.tubo[0], 0.3);
  G.gel.forEach(g => solido(g, g.z0, g.z1, GEL[g.m][0], 2, GEL[g.m][1]));
  // Excavaciones
  G.huecos.forEach(q => {
    solido(q, -0.002, q.z, REL, 2, 0.12);
    if (q.r) [0, q.z].forEach(z => aro(q, z));
    else marco({ ...q, z0: 0, z1: q.z });
  });
  // Terreno: el bloque y, en su parte baja, la roca
  const bl = t3Malla(),
    corte = G.roca || l.z;
  bl.caja({ ...l, z0: 0, z1: corte }, TIE, 2);
  marco({ ...l, z0: 0, z1: corte });
  if (G.roca) {
    bl.caja({ ...l, z0: corte, z1: l.z }, ROC, 3);
    marco({ ...l, z0: corte, z1: l.z });
  }
  return fin({ bl: bl.v });
}
// Pone la vista 3D en la ventana con el electrodo de r
const t3MontarTierra = r =>
  t3Montar(
    document.querySelector("#ptVista .pt-3l"),
    tierraGeo(r),
    t3EscenaTierra,
    PT_TIPOS[r.pat.tipo || "var"].n,
    ptCalc
  );
