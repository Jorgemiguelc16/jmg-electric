/* TABLEROS Y BANCO DE MEDIDORES EN METROS
   El tablero de un suministro (tableroGeo), el tablero general del edificio (tgGeo) y el banco de medidores (bancoGeo)
   como piezas rectas en metros, con los dispositivos, filas y medidas de sus láminas (tableroModulos, suministrosBanco y
   bancoFilas). Los usan la vista 3D de las láminas (js/planos/vista-iso.js) y la ventana Vista 3D
   (js/ventanas/equipos-3d.js): x a lo ancho, y hacia el fondo (el frente mira a −y) y z hacia arriba.
   El fondo de los gabinetes y de las cajas, los interruptores y las barras son esquemáticos (criterio de dibujo). */
const MD_COL = {
  gab: "#dfe3e8",
  gabIn: "#eef1f4",
  pvc: "#f4f6f8",
  humo: "#6f7b88",
  riel: "#b9c0c8",
  canal: "#cdd3da",
  mod: "#f3f5f7",
  id: "#dbe8f6",
  gen: "#d5dae0",
  eq: "#e6ecdf",
  res: "#e3e6ea",
  neg: "#1f2328",
  cobre: "#c27a3a",
  muro: "#e8e2d6",
  piso: "#c9cdd2",
  caja: "#b4bcc5",
  puerta: "#dde2e7"
};
// Modelo vacío con su dibujante: caja(x0, x1, y0, y1, z abajo, z arriba, color, más datos)
function mdNuevo() {
  const G = { piezas: [], textos: [], cables: [], cotas: [], marcas: [], det: [], notas: "" };
  return {
    G,
    caja: (x0, x1, y0, y1, a, b, c, op = {}) => G.piezas.push({ x0, x1, y0, y1, z0: b, z1: a, c, ...op }),
    // Texto en una cara: centro (x, y, z), ancho y alto que no debe pasar
    texto: (t, x, y, z, w, h, op = {}) => G.textos.push({ t: String(t), p: [x, y, z], w, h, lado: "-y", ...op }),
    cable: (p, r, f, op = {}) => G.cables.push({ p, r, c: f === "PE" ? PAL.VE : COND[f] || f, f, ...op }),
    // Detalle de armado, solo para la vista que se gira (js/ventanas/detalle-3d.js); las piezas con lam: 1 son las que
    // ese detalle reemplaza, y quedan solo en las láminas
    det: (t, q) => G.det.push({ t, ...q }),
    // Parte del tablero, numerada en el orden en que se agrega
    marca: (nom, p) => G.marcas.push({ n: G.marcas.length + 1, nom, p })
  };
}
/* Gabinete de a × h × f metros, con el fondo en y = 0, y su puerta: «abierta» a 90° con las bisagras a la izquierda,
   «cerrada» o «sin». tab y nom: su placa; dir: el directorio de circuitos de la cara interior, por líneas */
function mdGabinete(M, a, h, f, puerta, { pvc = false, filas = [], tab, nom, dir = [] }) {
  const e = 0.006,
    c = pvc ? MD_COL.pvc : MD_COL.gab,
    { caja, texto, marca } = M;
  caja(0, a, -e, 0, 0, h, pvc ? MD_COL.pvc : MD_COL.gabIn);
  caja(0, e, -f, -e, 0, h, c);
  caja(a - e, a, -f, -e, 0, h, c);
  caja(e, a - e, -f, -e, 0, e, c);
  caja(e, a - e, -f, -e, h - e, h, c);
  M.det("gabinete", { a, h, f, e, puerta, pvc, filas });
  M.G.lim = { x0: 0, x1: a, y0: puerta === "abierta" ? -f - a : -f - 0.02, y1: 0, z: 0, zt: h };
  if (puerta === "sin") return;
  const ab = puerta === "abierta",
    g = 0.012,
    // De las medidas de la puerta (u de la bisagra a la manija) a su lugar
    pz = (u0, u1, v0, v1, p0, p1, col, op) =>
      ab ? caja(p0, p1, -f - u1, -f - u0, v0, v1, col, op) : caja(u0, u1, -f - p1, -f - p0, v0, v1, col, op),
    // Cara de afuera: con la puerta abierta mira a −x; la de adentro, a +x
    fuera = ab ? -0.0008 : -f - g - 0.0008,
    tx = (t, u, v, w, hh, op) =>
      ab ? texto(t, fuera, -f - u, v, w, hh, { lado: "-x", ...op }) : texto(t, u, fuera, v, w, hh, op);
  // Con la puerta abierta, su cara de afuera está en x = 0 y la de adentro en x = g
  const P0 = ab ? 0 : 0,
    P1 = g;
  if (pvc) {
    // Marco blanco con una ventana de policarbonato ahumado por fila
    const vs = filas.map(z => [Math.max(0.02, z - 0.058), Math.min(h - 0.015, z + 0.058)]).sort((p, q) => p[0] - q[0]);
    let z = 0;
    vs.forEach(([v0, v1]) => {
      if (v0 > z) pz(0, a, z, v0, P0, P1, MD_COL.pvc, { b: 0 });
      pz(0, 0.018, v0, v1, P0, P1, MD_COL.pvc, { b: 0 });
      pz(a - 0.018, a, v0, v1, P0, P1, MD_COL.pvc, { b: 0 });
      pz(0.018, a - 0.018, v0, v1, P0 + 0.004, P1 - 0.004, MD_COL.humo, { al: 0.32 });
      z = v1;
    });
    if (z < h) pz(0, a, z, h, P0, P1, MD_COL.pvc, { b: 0 });
    tx(tab, a / 2, Math.max(0.012, vs[0][0] / 2), a * 0.4, 0.014, { c: PAL.NAVY, b: 1 });
  } else {
    pz(0, a, 0, h, P0, P1, MD_COL.gab);
    const s = Math.min(a * 0.5, h * 0.26, 0.2),
      zs = h * 0.63;
    tx("", a / 2, zs, s, s * 1.45, { senal: true });
    tx(tab, a / 2, zs - s * 0.725 - 0.03, a * 0.5, 0.028, { c: PAL.NAVY, b: 1, bg: "#ffffff" });
    tx(nom, a / 2, zs - s * 0.725 - 0.056, a * 0.7, 0.012, { c: PAL.GR, b: 1 });
    // Manija con su chapa, hacia afuera
    if (ab) caja(-0.014, 0, -f - a + 0.025, -f - a + 0.045, h * 0.45, h * 0.55, MD_COL.neg);
    else caja(a - 0.045, a - 0.025, -f - g - 0.014, -f - g, h * 0.45, h * 0.55, MD_COL.neg);
    if (ab && dir.length) {
      // Directorio de circuitos en la cara interior
      const alto = Math.min(h * 0.62, (dir.length + 2) * 0.016),
        ln = alto / (dir.length + 1.6),
        w = a * 0.78,
        z1 = h * 0.5 + alto / 2,
        y = -f - a / 2;
      caja(g, g + 0.001, y - w / 2, y + w / 2, z1 - alto, z1, "#ffffff");
      const op = { lado: "+x", c: PAL.INK };
      texto(`TABLERO ${tab}`, g + 0.0018, y, z1 - ln * 0.8, w * 0.9, ln * 0.85, { ...op, c: PAL.NAVY, b: 1 });
      dir.forEach((t, i) =>
        texto(t, g + 0.0018, y - w * 0.46, z1 - ln * (i + 1.9), w * 0.92, ln * 0.78, { ...op, al: "izq" })
      );
      marca("Directorio", [g, y, z1 - alto * 0.3]);
    }
  }
}
// Tablero tb con sus dispositivos en riel DIN. puerta: «abierta», «cerrada» o «sin»
function tableroGeo(r, tb, puerta = "abierta") {
  const { gm, M: mods, filas, bornes, conN, a: al, sys } = tableroModulos(r, tb),
    pvc = gm.tipo === "pvc",
    a = gm.a / 1000,
    nf = filas.length,
    f = pvc ? 0.095 : gm.a >= 500 ? 0.2 : 0.15,
    base = pvc ? 0.016 : 0.045,
    // Margen de arriba y, abajo, el lugar de las barras de neutro y de tierra
    [mt, mb] = pvc ? [0.02, 0.05] : [0.05, 0.07],
    h = Math.max(gm.h / 1000, mt + mb + nf * 0.1),
    paso = Math.min(0.19, (h - mt - mb) / nf),
    zf = i => h - mt - paso * (i + 0.5),
    ancho = Math.max(...filas.map(q => (q.length ? q[q.length - 1].x + q[q.length - 1].pol * TAB_MW : 0))),
    u = Math.min(0.0175, (a - 0.03) / (ancho / TAB_MW || 1)) / TAB_MW,
    x0 = (a - ancho * u) / 2,
    D = mdNuevo(),
    { G, caja, texto, cable, marca } = D,
    canal = !pvc && paso >= 0.135,
    yM = -base - 0.05,
    yN = -base - 0.066;
  // Va empotrado: la pared, al ras de su frente
  G.pared = -f;
  G.hueco = true;
  G.tit = `Tablero ${tb.tab}`;
  const visto = {},
    una = (k, nom, p) => {
      if (!visto[k]) marca(nom, p);
      visto[k] = 1;
    };
  mdGabinete(D, a, h, f, puerta, {
    pvc,
    filas: filas.map((_, i) => zf(i)),
    tab: tb.tab,
    nom: tb.tab === "TSG" ? "SERVICIOS GENERALES" : tb.tab === "TG" ? "TABLERO GENERAL" : "TABLERO DE DISTRIBUCIÓN",
    dir: mods.filter(m => m.idn || m.g === "fd").map(m => `${m.t2 || "—"}   ${m.dst || ""}`)
  });
  const canaleta = z => {
    caja(0.02, a - 0.02, -base - 0.03, -0.006, z - 0.013, z + 0.013, MD_COL.canal, { lam: 1 });
    D.det("canaleta", { x0: 0.02, x1: a - 0.02, y0: -base - 0.03, y1: -0.006, z });
  };
  if (canal) for (let i = 0; i <= nf; i++) canaleta(zf(0) + paso / 2 - i * paso);
  filas.forEach((fila, i) => {
    const z = zf(i),
      fin = fila[fila.length - 1];
    caja(
      x0 - 0.012,
      x0 + (fin.x + fin.pol * TAB_MW) * u + 0.012,
      -base,
      -base + 0.008,
      z - 0.0175,
      z + 0.0175,
      MD_COL.riel,
      { lam: 1 }
    );
    D.det("riel", {
      x0: x0 - 0.012,
      x1: Math.min(a - 0.012, x0 + (fin.x + fin.pol * TAB_MW) * u + 0.012),
      y: -base,
      z
    });
    fila.forEach(m => {
      const w = m.pol * TAB_MW * u - 0.0006,
        x = x0 + m.x * u,
        cx = x + w / 2,
        tipo = m.id ? "id" : m.gen ? "gen" : m.eq ? "eq" : m.res ? "res" : "mod",
        col = MD_COL[tipo];
      // Cuerpo, frente con su palanca y, en el diferencial, el botón de prueba
      caja(x, x + w, yM, -base, z - 0.0425, z + 0.0425, col, { lam: 1 });
      caja(x, x + w, yN, yM, z - 0.0225, z + 0.0225, col, { lam: 1 });
      D.det("modulo", { x, w, z, yF: -base, yM, yN, pol: m.pol, tipo, eq: m.eq, c: col });
      if (m.eq === "med") texto("0000 kWh", cx, yN - 0.0008, z, w * 0.8, 0.013, { c: PAL.INK, bg: "#d9eedf", b: 1 });
      else {
        const lw = Math.min(0.012, w * 0.4);
        caja(cx - lw / 2, cx + lw / 2, yN - 0.007, yN, z - 0.002, z + 0.011, m.id ? PAL.NAVY : MD_COL.neg, {
          lam: 1
        });
      }
      if (m.id) caja(x + w - 0.008, x + w - 0.003, yN - 0.002, yN, z - 0.014, z - 0.009, "#ffd200", { no: 1, lam: 1 });
      // En el frente: la corriente arriba, y abajo la curva o la sensibilidad y la etiqueta del circuito
      if (m.t1) texto(m.t1.replace(" A", "A"), cx, yN - 0.0008, z + 0.0162, w * 0.92, 0.0088, { c: PAL.INK, b: 1 });
      // En el diferencial, a la izquierda del botón de prueba
      const [ce, we] = m.id ? [x + w * 0.37, w * 0.62] : [cx, w * 0.9];
      if (m.t3) texto(m.t3, ce, yN - 0.0008, z - 0.0086, we * 0.9, 0.0046, { c: PAL.GR });
      if (m.t2) texto(m.t2, ce, yN - 0.0008, z - 0.0163, we, 0.0092, { c: PAL.NAVY, b: 1, bg: "#ffffff" });
      const p = [cx, yN, z];
      if (m.gen) una("gen", "Interruptor general", p);
      else if (m.id) una("id", "Diferencial", p);
      else if (m.idn) una("cir", "Interruptor", p);
      else if (m.g === "fd") una("fd", "Alimentador", p);
      else if (m.eq) una("eq", "Equipos", p);
      else if (m.res) una("res", "Reserva", p);
      const bs = bornes(m.pol, m.fase);
      if (!canal) {
        // Sin canaletas, los conductores pasan por detrás de los rieles
        for (let k = 0; k < m.pol; k++) {
          const xk = x + (k + 0.5) * TAB_MW * u,
            b = bs[k] || "R",
            s = m.idn ? -1 : 1;
          if (m.eq || m.res) continue;
          cable(
            [
              [xk, yM + 0.006, z + s * 0.04],
              [xk, yM + 0.006, z + s * 0.05],
              [xk, -0.004, z + s * 0.056],
              [xk, -0.004, m.gen ? h - 0.007 : z]
            ],
            0.0016,
            b,
            { no: 1 }
          );
        }
        return;
      }
      // Conductores: los de llegada, desde la canaleta de arriba; los de salida, a la de abajo
      const y = -base - 0.022;
      for (let k = 0; k < m.pol; k++) {
        const xk = x + (k + 0.5) * TAB_MW * u,
          b = bs[k] || "R";
        if (m.id || m.eq || m.gen || m.g === "fd")
          cable(
            [
              [xk, y, z + 0.0425],
              [xk, y, z + paso / 2 - 0.013]
            ],
            0.0019,
            b,
            { no: 1 }
          );
        if (m.idn || m.g === "fd")
          cable(
            [
              [xk, y, z - 0.0425],
              [xk, y, z - paso / 2 + 0.013]
            ],
            0.0019,
            b,
            { no: 1 }
          );
      }
    });
    // Peine de cobre sobre los interruptores de cada diferencial
    [...new Set(fila.filter(m => m.idn).map(m => m.g))].forEach(g => {
      const q = fila.filter(m => m.g === g && m.idn),
        ult = q[q.length - 1];
      caja(
        x0 + (q[0].x + 4) * u,
        x0 + (ult.x + ult.pol * TAB_MW - 4) * u,
        -base - 0.034,
        -base - 0.03,
        z + 0.043,
        z + 0.049,
        MD_COL.cobre
      );
      q.forEach(m => {
        for (let k = 0; k < m.pol; k++)
          D.det("diente", { x: x0 + (m.x + (k + 0.5) * TAB_MW) * u, y: -base - 0.032, z0: z + 0.045, z1: z + 0.041 });
      });
    });
  });
  // Llegada del alimentador a la primera canaleta
  if (canal) {
    const bA = !sys.tri ? ["F", "N"] : sys.n === 4 ? ["R", "S", "T", "N"] : ["R", "S", "T"];
    [...bA, "PE"].forEach((b, k) =>
      cable(
        [
          [a - 0.03 - k * 0.011, -base - 0.012, h - 0.006],
          [a - 0.03 - k * 0.011, -base - 0.012, zf(0) + paso / 2 + 0.013]
        ],
        0.003,
        b,
        { no: 1 }
      )
    );
  }
  // Barras de neutro y de tierra; a la de tierra llega el conductor de protección de cada circuito
  const sal = mods.filter(m => m.idn || m.g === "fd"),
    zb = pvc ? 0.026 : 0.034,
    barra = (xa, xb, col) => {
      caja(xa, xb, -base - 0.016, -base - 0.006, zb - 0.006, zb + 0.006, col, { lam: 1 });
      [xa + 0.006, xb - 0.012].forEach(x =>
        caja(x, x + 0.006, -base - 0.006, -0.006, zb - 0.006, zb + 0.006, "#ffd200", { no: 1, lam: 1 })
      );
      D.det("barra", {
        x0: xa,
        x1: xb,
        y: -base - 0.016,
        yF: -0.006,
        z: zb,
        n: Math.max(6, sal.length + 1),
        pe: col === PAL.VE
      });
    };
  if (conN) {
    barra(a * 0.1, a * 0.46, MD_COL.cobre);
    marca("Barra de neutro", [a * 0.2, -base - 0.016, zb]);
  }
  barra(a * 0.54, a * 0.9, PAL.VE);
  const nT = Math.max(6, sal.length + 1);
  [...sal, 0].forEach((_, i) => {
    const x = a * 0.54 + (a * 0.36 * (i + 0.5)) / nT,
      zc = canal ? zf(nf - 1) - paso / 2 - 0.013 : zb + 0.03;
    cable(
      [
        [x, -base - 0.011, zb + 0.004],
        [x, -base - 0.011, zb + 0.014],
        [x, canal ? -base - 0.016 : -0.0045, Math.max(zb + 0.018, zc - 0.006)],
        [x, canal ? -base - 0.016 : -0.0045, canal ? zc : h - 0.007]
      ],
      0.0016,
      "PE",
      { no: 1 }
    );
  });
  // De la barra de neutro, solo el neutro de los alimentadores trifásicos con neutro: el de cada circuito sale de su
  // interruptor, aguas abajo de su diferencial (js/planos/tableros.js)
  const sN = sal.filter(m => m.nb);
  if (conN)
    sN.forEach((_, i) => {
      const x = a * 0.1 + (a * 0.36 * (i + 0.5)) / Math.max(6, sN.length + 1),
        zc = canal ? zf(nf - 1) - paso / 2 - 0.013 : zb + 0.03;
      cable(
        [
          [x, -base - 0.011, zb + 0.004],
          [x, -base - 0.011, zb + 0.014],
          [x, canal ? -base - 0.016 : -0.0045, Math.max(zb + 0.018, zc - 0.006)],
          [x, canal ? -base - 0.016 : -0.0045, canal ? zc : h - 0.007]
        ],
        0.0016,
        "N",
        { no: 1 }
      );
    });
  marca("Barra de tierra", [a * 0.8, -base - 0.016, zb]);
  if (canal) marca("Canaleta", [a - 0.035, -base - 0.03, zf(nf - 1) - paso / 2]);
  const mm = v => `≈ ${fmt(v * 1000, 0)} mm`;
  G.cotas.push(
    [[0, -f, 0], [a, -f, 0], mm(a), "y", [0, 0, -0.06 * h]],
    [[a, 0, 0], [a, 0, h], mm(h), "z", [0.12 * a, 0, 0]]
  );
  if (puerta === "cerrada" && !pvc) G.marcas = [];
  G.notas = `Gabinete ${pvc ? "de PVC" : "metálico"} ≈ ${gm.a} × ${gm.h} mm, referencial; su fondo, los interruptores, las barras, el cableado y la pared, esquemáticos. Alimentado con ITM ${al.s.tri ? 3 : 2}×${al.itm} A.`;
  return G;
}
// Tablero general del edificio: interruptor en caja moldeada, barras de cobre y una pletina por fase de cada suministro
function tgGeo(r, puerta = "abierta") {
  if (r.mode !== "multi") return null;
  const { M, filas, polos, tri } = tgSalidas(r),
    sis = SIST[r.sk],
    conN = !tri || sis.n === 4,
    gen = r.alims[0],
    gm = medidaGabinete(0, true),
    a = gm.a / 1000,
    h = gm.h / 1000,
    f = 0.25,
    D = mdNuevo(),
    { G, caja, texto, cable, marca } = D,
    nomF = q => (q === "R" && !tri ? "F" : q),
    barras = [...(conN ? ["N"] : []), ...polos],
    xc = a / 2,
    pb = 0.05,
    xB = q => xc + (barras.indexOf(q) - (barras.length - 1) / 2) * pb,
    yB = -0.075;
  // Se muestra adosado a la pared
  G.pared = 0;
  G.tit = "Tablero general TG";
  mdGabinete(D, a, h, f, puerta, {
    tab: "TG",
    nom: "TABLERO GENERAL",
    dir: M.map(m => `${m.med || "—"}   ${m.nom} · ${m.bm ? "Alimentador" : m.tab}`)
  });
  // Interruptor general en caja moldeada
  const np = polos.length,
    w = np * 0.035 + 0.02,
    [z0, z1] = [h - 0.29, h - 0.11],
    xp = k => xc + (k - (np - 1) / 2) * 0.035;
  D.det("moldeada", { xs: polos.map((_, k) => xp(k)), w, xc, z0, z1 });
  caja(xc - w / 2, xc + w / 2, -0.12, -0.02, z0, z1, MD_COL.neg);
  polos.forEach((q, k) =>
    [z0 + 0.004, z1 - 0.024].forEach(z =>
      caja(xp(k) - 0.011, xp(k) + 0.011, -0.124, -0.12, z, z + 0.02, MD_COL.riel, { lam: 1 })
    )
  );
  caja(xc - 0.012, xc + 0.012, -0.14, -0.12, (z0 + z1) / 2 - 0.02, (z0 + z1) / 2 + 0.012, MD_COL.riel, { lam: 1 });
  texto(`${np}×${gen.itm} A`, xc, -0.1208, z1 - 0.042, w * 0.85, 0.018, { c: PAL.INK, b: 1, bg: "#d9eedf" });
  texto(`Icu ${gen.pdc} kA`, xc, -0.1208, z0 + 0.038, w * 0.8, 0.013, { c: "#ffffff", b: 1 });
  marca("Interruptor general", [xc - w * 0.35, -0.12, (z0 + z1) / 2]);
  // Barras sobre sus aisladores
  const zA = z0 - 0.07,
    zD = 0.19,
    paso = Math.min(0.034, (zA - zD - 0.05) / filas.length);
  [zA - 0.012, zD].forEach(z =>
    caja(xB(barras[0]) - 0.035, xB(barras[barras.length - 1]) + 0.035, -0.065, -0.02, z, z + 0.02, "#8a4b2a")
  );
  barras.forEach(q => [zA - 0.002, zD + 0.01].forEach(z => D.det("perno", { x: xB(q), y: yB, z, r: 0.006 })));
  barras.forEach(q => {
    caja(xB(q) - 0.011, xB(q) + 0.011, yB, -0.065, zD - 0.01, zA + 0.02, q === "N" ? "#e6e9ed" : COND[q]);
    texto(nomF(q), xB(q), yB - 0.0008, zA + 0.008, 0.02, 0.014, { c: q === "N" ? PAL.INK : "#ffffff", b: 1 });
  });
  marca("Barras de cobre", [xB(barras[barras.length - 1]), yB, zD + 0.03]);
  // Llegada y unión del interruptor con las barras
  polos.forEach((q, k) => {
    cable(
      [
        [xp(k), -0.1, h - 0.006],
        [xp(k), -0.1, z1]
      ],
      0.005,
      q
    );
    cable(
      [
        [xp(k), -0.1, z0],
        [xp(k), -0.1, z0 - 0.028],
        [xB(q), -0.1, z0 - 0.028],
        [xB(q), -0.1, zA + 0.012],
        [xB(q), yB, zA + 0.012]
      ],
      0.005,
      q
    );
  });
  marca("Llegada de la caja toma", [xp(np - 1), -0.1, h - 0.05]);
  if (conN)
    cable(
      [
        [0.04, -0.06, h - 0.006],
        [0.04, -0.06, zA + 0.012],
        [xB("N") - 0.011, -0.06, zA + 0.012]
      ],
      0.005,
      "N"
    );
  // Salidas: la pletina de cada fase, hacia la canaleta de la derecha; el neutro, hacia la izquierda
  const xD = a - 0.09,
    xI = 0.09;
  caja(xD, xD + 0.04, -0.11, -0.006, 0.1, h - 0.06, MD_COL.canal);
  filas.forEach((s, i) => {
    const z = zA - 0.04 - i * paso,
      e = Math.min(0.006, paso * 0.28);
    caja(xB(s.f) - 0.011, xD - 0.06, yB - 0.012, yB - 0.008, z - e, z + e, MD_COL.cobre);
    caja(xB(s.f) - 0.006, xB(s.f) + 0.006, yB - 0.008, yB, z - e, z + e, MD_COL.cobre, { no: 1 });
    D.det("perno", { x: xB(s.f), y: yB - 0.012, z, r: Math.min(0.005, e * 0.85) });
    D.det("perno", { x: xD - 0.067, y: yB - 0.012, z, r: Math.min(0.004, e * 0.7) });
    cable(
      [
        [xD - 0.06, yB - 0.01, z],
        [xD, yB - 0.01, z]
      ],
      Math.min(0.0028, e),
      s.f
    );
    if (!(conN && filas.findIndex(x => x.m === s.m) === i)) return;
    D.det("perno", { x: xB("N"), y: yB - 0.012, z, r: Math.min(0.005, e * 0.85) });
    D.det("perno", { x: xI + 0.067, y: yB - 0.012, z, r: Math.min(0.004, e * 0.7) });
    caja(xI + 0.06, xB("N") + 0.011, yB - 0.012, yB - 0.008, z - e, z + e, MD_COL.cobre);
    cable(
      [
        [xI, yB - 0.01, z],
        [xI + 0.06, yB - 0.01, z]
      ],
      Math.min(0.0028, e),
      "N"
    );
  });
  marca("Salida a cada medidor", [xD - 0.07, yB - 0.012, zA - 0.04]);
  if (conN) {
    caja(xI - 0.04, xI, -0.11, -0.006, 0.1, zA - 0.005, MD_COL.canal);
    marca("Neutro de cada medidor", [xI + 0.07, yB - 0.012, zA - 0.04]);
  }
  // Riel DIN para equipos y barra de tierra
  caja(0.15, a - 0.15, -0.03, -0.022, 0.12, 0.155, MD_COL.riel, { lam: 1 });
  D.det("riel", { x0: 0.15, x1: a - 0.15, y: -0.03, z: 0.1375 });
  caja(0.12, a - 0.12, -0.05, -0.04, 0.05, 0.07, PAL.VE, { lam: 1 });
  [0.13, a - 0.15].forEach(x => caja(x, x + 0.02, -0.04, -0.006, 0.05, 0.07, "#ffd200", { no: 1, lam: 1 }));
  D.det("barra", {
    x0: 0.12,
    x1: a - 0.12,
    y: -0.05,
    yF: -0.006,
    z: 0.06,
    alto: 0.01,
    n: Math.min(26, M.length + 2),
    pe: true
  });
  marca("Barra de tierra", [a * 0.7, -0.05, 0.06]);
  const mm = v => `≈ ${fmt(v * 1000, 0)} mm`;
  G.cotas.push([[0, -f, 0], [a, -f, 0], mm(a), "y", [0, 0, -0.06]], [[a, 0, 0], [a, 0, h], mm(h), "z", [0.08, 0, 0]]);
  if (puerta === "cerrada") G.marcas = [];
  G.notas = `Gabinete metálico ≈ ${gm.a} × ${gm.h} mm, referencial; su fondo, el interruptor, las barras, el cableado y la pared, esquemáticos.`;
  return G;
}
// Banco de medidores con las medidas de la concesionaria, adosado a su muro
function bancoGeo(r) {
  if (r.mode !== "multi") return null;
  const bm = r.c.bm,
    { abajo, caja: medida, altoF, D: largo, yb, ytop } = bancoFilas(r),
    L = bm.tomaA + bm.sepT + largo,
    hM = Math.max(bm.hMax, ytop, bm.tomaS + bm.tomaH) + 0.2,
    D = mdNuevo(),
    { G, caja, texto, cable, marca } = D,
    e = 0.2,
    // Fondo de las cajas de medidor: no lo da la concesionaria en los datos, menor que el de la caja toma
    fm = Math.min(0.18, bm.tomaF);
  G.tit = "Banco de medidores";
  G.lim = { x0: -e, x1: L + e, y0: -0.6, y1: 0.12, z: -0.05, zt: hM };
  caja(-e, L + e, 0, 0.12, 0, hM, MD_COL.muro, { k: 3 });
  caja(-e, L + e, -0.6, 0.12, -0.05, 0, MD_COL.piso, { k: 3 });
  // Una caja con su puerta y su chapa
  const cuerpo = (x, w, z, h, f) => {
    caja(x + 0.001, x + w - 0.001, -f, 0, z, z + h, MD_COL.caja);
    caja(x + 0.012, x + w - 0.012, -f - 0.006, -f, z + 0.012, z + h - 0.012, MD_COL.puerta);
    caja(x + w - 0.03, x + w - 0.02, -f - 0.012, -f - 0.006, z + h * 0.3, z + h * 0.38, MD_COL.neg, { lam: 1 });
    D.det("cajaM", { x0: x, x1: x + w, y: -f - 0.006, z0: z, z1: z + h, toma: !x });
  };
  // Caja toma y la acometida, que llega por el piso
  cuerpo(0, bm.tomaA, bm.tomaS, bm.tomaH, bm.tomaF);
  const yT = -bm.tomaF - 0.0068,
    xT = bm.tomaA / 2;
  ["CAJA", "TOMA", "F1"].forEach((t, i) =>
    texto(t, xT, yT, bm.tomaS + bm.tomaH * 0.62 - i * 0.055, bm.tomaA * 0.6, 0.045, { c: PAL.INK, b: 1 })
  );
  texto("Concesionaria", xT, yT, bm.tomaS + 0.05, bm.tomaA * 0.6, 0.025, { c: PAL.GR });
  // En pared lateral llega por un tubo de 3" Ø (plano de la concesionaria), enterrado a 0.60 m
  cable(
    [
      [xT, -bm.tomaF / 2, 0],
      [xT, -bm.tomaF / 2, bm.tomaS]
    ],
    bm.ubic === "lateral" ? 0.0445 : 0.03,
    "#8f9aa6"
  );
  marca("Caja toma F1", [bm.tomaA * 0.3, yT, bm.tomaS + bm.tomaH * 0.8]);
  marca(bm.ubic === "lateral" ? 'Tubo de 3" Ø (0.60 m bajo el suelo)' : "Acometida", [
    xT,
    -bm.tomaF / 2 - 0.03,
    bm.tomaS * 0.4
  ]);
  abajo.forEach((fila, i) => {
    let x = bm.tomaA + bm.sepT;
    fila.forEach((m, j) => {
      const [w, h] = medida(m),
        z = yb[i],
        cx = x + w / 2,
        y = -fm - 0.0068;
      cuerpo(x, w, z, h, fm);
      // Visor con el medidor
      caja(x + w * 0.16, x + w * 0.84, -fm - 0.009, -fm - 0.006, z + h * 0.56, z + h * 0.92, "#cfdce4");
      caja(x + w * 0.25, x + w * 0.75, -fm - 0.03, -fm - 0.009, z + h * 0.61, z + h * 0.87, "#f3f5f7", { lam: 1 });
      D.det("medidor", { x0: x + w * 0.16, x1: x + w * 0.84, w, y: -fm - 0.009, z0: z + h * 0.56, z1: z + h * 0.92 });
      texto("00000", cx, -fm - 0.0308, z + h * 0.79, w * 0.42, h * 0.07, { c: PAL.INK, bg: "#d9eedf", b: 1 });
      texto("kWh", cx, -fm - 0.0308, z + h * 0.715, w * 0.3, h * 0.038, { c: PAL.GR, b: 1 });
      texto(m.med || m.nom, cx, y, z + h * 0.45, w * 0.7, h * 0.1, { c: PAL.NAVY, b: 1 });
      texto(m.nom, cx, y, z + h * 0.33, w * 0.72, h * 0.07, { c: PAL.INK });
      texto(m.tab, cx, y, z + h * 0.235, w * 0.6, h * 0.065, { c: PAL.GR });
      texto(m.fase, cx, y, z + h * 0.12, w * 0.5, h * 0.085, {
        c: colTxtCond(m.fase.length === 1 ? m.fase : ""),
        b: 1
      });
      // Instalación interna: sube por el muro hacia el tablero del suministro
      const xt = cx + (i % 2 ? -0.035 : 0.035);
      D.det("tubo", { x: xt, y: -0.022, z0: z + h, z1: hM, r: 0.0125 });
      cable(
        [
          [xt, -0.022, z + h],
          [xt, -0.022, hM]
        ],
        0.0125,
        "#8f9aa6"
      );
      if (i === abajo.length - 1 && !j) {
        marca("Tubo al tablero", [xt, -0.034, hM - 0.08]);
        marca(m.tri ? "Caja LTR" : "Caja LRM", [x + w * 0.3, y, z + h * 0.07]);
      }
      if (i === abajo.length - 1 && j === fila.length - 1) marca("Medidor", [cx, -fm - 0.03, z + h * 0.8]);
      x += w;
    });
  });
  const xm = bm.tomaA + bm.sepT,
    m2 = v => `${fmt(v, 2)} m`;
  G.cotas.push(
    [[L + e, 0.12, 0], [L + e, 0.12, ytop], m2(ytop), "z", [0.12, 0, 0]],
    [[0, -bm.tomaF, 0], [0, -bm.tomaF, bm.tomaS], m2(bm.tomaS), "z", [-0.08, 0, 0]],
    [[0, -bm.tomaF, bm.tomaS], [0, -bm.tomaF, bm.tomaS + bm.tomaH], m2(bm.tomaH), "z", [-0.08, 0, 0]],
    [[xm, -fm, yb[0]], [xm + largo, -fm, yb[0]], `D = ${m2(largo)}`, "y", [0, 0, -0.12]]
  );
  G.notas = `Medidas de ${bm.conc} (Parámetros › Banco de medidores). El fondo de las cajas de medidor, los tubos y el muro, esquemáticos.`;
  G.altoF = altoF;
  return G;
}
