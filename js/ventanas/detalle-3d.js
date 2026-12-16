/* VISTA 3D · DETALLE DE ARMADO
   Lo que hace reconocible cada equipo en la vista que se gira: bornes con sus tornillos, palancas, riel DIN con su
   perfil, canaletas ranuradas, barras con pernos, bisagras, chapa, rejillas, visores y abrazaderas. Cada modelo de
   js/planos/modelo-tableros.js anota dónde va cada cosa (G.det). Formas genéricas, sin marca: criterio de dibujo, no
   cambian medidas ni cálculo. */
const D3C = Object.fromEntries(
  Object.entries({
    acero: "#c6cbd1",
    zinc: "#d4d8dc",
    laton: "#cfa54c",
    cobre: "#d08a52",
    hueco: "#15181c",
    negro: "#22262b",
    azul: "#1d4e89",
    rojo: "#c62828",
    verde: "#2e7d4f",
    blanco: "#f4f5f6",
    gris: "#aab1b9",
    junta: "#2b2f34",
    amarillo: "#f2c200",
    placa: "#ced3d8",
    tubo: "#9aa3ad",
    canal: "#c3c9d0"
  }).map(([k, v]) => [k, t3rgb(v)])
);
const d3Caja = (o, x0, x1, y0, y1, z1, z0, c, k = 0, b = 0.0005) => o.op.caja({ x0, x1, y0, y1, z0, z1 }, c, k, b);
// Tornillo de cabeza ranurada que mira al frente, en (x, y, z)
function d3Tornillo(o, x, y, z, r, c = D3C.acero) {
  o.op.cil([x, y, z], [x, y - r * 0.5, z], r, r * 0.86, c, T3_MAT.metal, 16);
  d3Caja(o, x - r * 0.72, x + r * 0.72, y - r * 0.52, y - r * 0.4, z - r * 0.13, z + r * 0.13, D3C.hueco, 11, 0);
}
// Perno hexagonal con su arandela
function d3Perno(o, x, y, z, r) {
  o.op.cil([x, y, z], [x, y - r * 0.25, z], r * 1.35, r * 1.35, D3C.zinc, T3_MAT.metal, 18);
  o.op.cil([x, y - r * 0.25, z], [x, y - r * 0.95, z], r, r, D3C.acero, T3_MAT.metal, 6);
}
const DET3 = {
  /* Interruptor o diferencial: un cuerpo por polo, con el borne arriba y abajo, y las palancas unidas. Hacia arriba:
     cerrado */
  modulo(o, { x, w, z, yF, yM, yN, pol, tipo, eq, c }) {
    const col = t3rgb(tipo === "gen" || tipo === "mod" ? "#eceef0" : c),
      pw = w / pol;
    for (let i = 0; i < pol; i++) {
      const [a, b, m] = [x + i * pw + 0.00012, x + (i + 1) * pw - 0.00012, x + (i + 0.5) * pw];
      d3Caja(o, a, b, yM, yF, z - 0.0425, z + 0.0425, col, 0, 0.0009);
      // Frente, con sus hombros inclinados
      o.op.cuna(
        [
          [a, yM, z - 0.027],
          [b, yM, z - 0.027],
          [b, yM, z + 0.027],
          [a, yM, z + 0.027],
          [a + 0.0004, yN, z - 0.0224],
          [b - 0.0004, yN, z - 0.0224],
          [b - 0.0004, yN, z + 0.0224],
          [a + 0.0004, yN, z + 0.0224]
        ],
        col,
        0
      );
      [1, -1].forEach(s => {
        const zt = z + s * 0.0345,
          r = Math.min(0.0042, pw * 0.27);
        o.op.cil([m, yM + 0.0002, zt], [m, yM - 0.00025, zt], r * 1.18, r * 1.18, D3C.hueco, 11, 20);
        d3Tornillo(o, m, yM - 0.0002, zt, r * 0.86);
        // Boca del borne, en el canto
        const zc = z + s * 0.0425;
        d3Caja(o, m - r, m + r, yM + 0.005, yM + 0.013, zc - 0.0003, zc + 0.0003, D3C.hueco, 11, 0);
      });
      if (eq === "med") continue;
      if (eq === "dps") {
        // Cartucho con su indicador
        d3Caja(o, a + 0.002, b - 0.002, yN - 0.0012, yN, z - 0.0045, z + 0.0105, D3C.gris, 0);
        d3Caja(o, m - 0.0025, m + 0.0025, yN - 0.0016, yN - 0.001, z + 0.001, z + 0.005, D3C.verde, 0, 0);
        continue;
      }
      // Ranura de la palanca
      d3Caja(o, m - pw * 0.33, m + pw * 0.33, yN - 0.0003, yN, z - 0.0052, z + 0.0102, D3C.hueco, 11, 0);
    }
    if (eq) return;
    const l0 = x + pw * 0.22,
      l1 = x + w - pw * 0.22,
      pc = tipo === "id" ? D3C.azul : D3C.negro;
    // Palanca: una sola barra para todos los polos
    o.op.cuna(
      [
        [l0, yN, z + 0.0005],
        [l1, yN, z + 0.0005],
        [l1, yN, z + 0.0078],
        [l0, yN, z + 0.0078],
        [l0 + 0.0006, yN - 0.0088, z + 0.0056],
        [l1 - 0.0006, yN - 0.0088, z + 0.0056],
        [l1 - 0.0006, yN - 0.0082, z + 0.0096],
        [l0 + 0.0006, yN - 0.0082, z + 0.0096]
      ],
      pc,
      0
    );
    // Señal de contactos cerrados
    d3Caja(o, x + pw * 0.32, x + pw * 0.68, yN - 0.0005, yN, z - 0.0042, z - 0.0018, D3C.rojo, 0, 0);
    if (tipo === "id") {
      // Botón de prueba
      const bx = x + w - Math.min(pw * 0.5, w * 0.16);
      d3Caja(o, bx - 0.0034, bx + 0.0034, yN - 0.0022, yN, z - 0.0185, z - 0.0118, D3C.amarillo, 0, 0.0008);
    }
  },
  // Riel DIN de 35 mm: perfil de sombrero con sus ranuras
  riel(o, { x0, x1, y, z }) {
    const g = 0.0011,
      k = T3_MAT.galvanizado,
      c = D3C.zinc;
    d3Caja(o, x0, x1, y + 0.0065, y + 0.0065 + g, z - 0.0135, z + 0.0135, c, k, 0);
    [1, -1].forEach(s => {
      const [a, b] = [z + s * 0.0135, z + s * 0.0175].sort((p, q) => p - q);
      d3Caja(o, x0, x1, y, y + g, a, b, c, k, 0.0003);
      d3Caja(o, x0, x1, y, y + 0.0075, z + s * 0.0135 - g / 2, z + s * 0.0135 + g / 2, c, k, 0);
    });
    for (let x = x0 + 0.005; x < x1 - 0.004; x += 0.025)
      d3Caja(o, x, Math.min(x1, x + 0.014), y + 0.0062, y + 0.0066, z - 0.0028, z + 0.0028, D3C.hueco, 11, 0);
    // Apoyos en la placa
    [x0 + 0.02, x1 - 0.03].forEach(x => d3Caja(o, x, x + 0.01, y + 0.0076, -0.006, z - 0.008, z + 0.008, c, k));
  },
  // Canaleta ranurada con su tapa
  canaleta(o, { x0, x1, y0, y1, z }) {
    d3Caja(o, x0, x1, y0 + 0.004, y1, z - 0.0125, z + 0.0125, D3C.canal, T3_MAT.canaleta, 0);
    d3Caja(o, x0 - 0.0003, x1 + 0.0003, y0, y0 + 0.0055, z - 0.0136, z + 0.0136, D3C.canal, 0, 0.0012);
  },
  // Diente del peine de cobre, hasta el borne
  diente(o, { x, y, z0, z1 }) {
    d3Caja(o, x - 0.0017, x + 0.0017, y - 0.0012, y + 0.0012, z1 - 0.002, z0, D3C.cobre, 1, 0.0003);
  },
  // Barra de neutro o de tierra: latón perforado con un tornillo por conductor, sobre sus aisladores
  barra(o, { x0, x1, y, yF, z, n, pe, alto = 0.006 }) {
    const c = pe ? D3C.verde : D3C.azul;
    d3Caja(o, x0, x1, y, y + 0.01, z - alto, z + alto, D3C.laton, 1, 0.0007);
    for (let i = 0; i < n; i++) {
      const x = x0 + ((x1 - x0) * (i + 0.5)) / n;
      d3Tornillo(o, x, y, z, Math.min(0.0036, alto * 0.55));
    }
    [x0 + 0.004, x1 - 0.014].forEach(x =>
      d3Caja(o, x, x + 0.01, y + 0.0098, yF, z - alto * 1.25, z + alto * 1.25, c, 0, 0.0008)
    );
  },
  perno: (o, { x, y, z, r }) => d3Perno(o, x, y, z, r),
  // Interruptor en caja moldeada: frente, bornes con pernos, separadores de fase y palanca
  moldeada(o, { xs, w, xc, z0, z1 }) {
    const k = T3_MAT.mate,
      zm = (z0 + z1) / 2;
    d3Caja(
      o,
      xc - w / 2 + 0.005,
      xc + w / 2 - 0.005,
      -0.1268,
      -0.119,
      z0 + 0.052,
      z1 - 0.054,
      t3rgb("#2d3238"),
      k,
      0.002
    );
    xs.forEach(x =>
      [z0 + 0.014, z1 - 0.014].forEach(z => {
        d3Caja(o, x - 0.012, x + 0.012, -0.1212, -0.119, z - 0.0125, z + 0.0125, D3C.hueco, k, 0);
        d3Caja(o, x - 0.009, x + 0.009, -0.1228, -0.1205, z - 0.0115, z + 0.0115, D3C.cobre, 1, 0.0006);
        d3Perno(o, x, -0.1228, z, 0.0058);
      })
    );
    xs.slice(1).forEach((x, i) => {
      const m = (x + xs[i]) / 2;
      [z0 + 0.014, z1 - 0.014].forEach(z =>
        d3Caja(o, m - 0.001, m + 0.001, -0.129, -0.119, z - 0.02, z + 0.02, D3C.negro, k, 0.0003)
      );
    });
    // Palanca en su ranura, hacia arriba: cerrado
    d3Caja(o, xc - 0.0115, xc + 0.0115, -0.1274, -0.1262, zm - 0.02, zm + 0.02, D3C.hueco, k, 0);
    o.op.cuna(
      [
        [xc - 0.0085, -0.1265, zm - 0.002],
        [xc + 0.0085, -0.1265, zm - 0.002],
        [xc + 0.0085, -0.1265, zm + 0.012],
        [xc - 0.0085, -0.1265, zm + 0.012],
        [xc - 0.0065, -0.147, zm + 0.007],
        [xc + 0.0065, -0.147, zm + 0.007],
        [xc + 0.0065, -0.146, zm + 0.017],
        [xc - 0.0065, -0.146, zm + 0.017]
      ],
      D3C.gris,
      0
    );
    [-1, 1].forEach(s =>
      [z0 + 0.034, z1 - 0.034].forEach(z => d3Tornillo(o, xc + s * (w / 2 - 0.007), -0.12, z, 0.003))
    );
  },
  /* Gabinete: reborde contra la pared, placa de montaje, junta de la puerta, bisagras, chapa, rejillas y la trenza de
     tierra de la puerta */
  gabinete(o, { a, h, f, e, puerta, pvc, filas }) {
    const c = t3rgb(pvc ? MD_COL.pvc : MD_COL.gab),
      k = pvc ? 0 : T3_MAT.pintura,
      r = pvc ? 0.014 : 0.016,
      g = 0.012,
      [y0, y1] = [-f - 0.0016, -f + 0.0012];
    // Reborde del marco, por fuera de la caja
    d3Caja(o, -r, a + r, y0, y1, h - e, h + r, c, k, 0);
    d3Caja(o, -r, a + r, y0, y1, -r, e, c, k, 0);
    d3Caja(o, -r, e, y0, y1, e, h - e, c, k, 0);
    d3Caja(o, a - e, a + r, y0, y1, e, h - e, c, k, 0);
    if (!pvc) {
      d3Caja(o, 0.013, a - 0.013, -0.0056, -0.0008, 0.013, h - 0.013, D3C.placa, T3_MAT.galvanizado, 0.0006);
      [0.022, a - 0.022].forEach(x => [0.022, h - 0.022].forEach(z => d3Perno(o, x, -0.0056, z, 0.0036)));
    }
    if (puerta === "sin") return;
    const ab = puerta === "abierta",
      // De las medidas de la puerta (u de la bisagra a la manija, p hacia afuera desde su cara interior) a su lugar
      pz = (u0, u1, v0, v1, p0, p1, col, kk, b) =>
        ab
          ? d3Caja(o, g - p1, g - p0, -f - u1, -f - u0, v0, v1, col, kk, b)
          : d3Caja(o, u0, u1, -f - p1, -f - p0, v0, v1, col, kk, b),
      pto = (u, v, p) => (ab ? [g - p, -f - u, v] : [u, -f - p, v]);
    // Bisagras
    (h > 0.6 ? [0.12, 0.5, 0.88] : [0.17, 0.83]).forEach(q => {
      const l = pvc ? 0.014 : 0.024,
        z = h * q,
        R = pvc ? 0.0034 : 0.005;
      o.op.cil([-0.004, -f - 0.005, z - l], [-0.004, -f - 0.005, z + l], R, R, pvc ? c : D3C.acero, pvc ? 0 : 1, 18);
      [-0.33, 0.33].forEach(s =>
        o.op.cil(
          [-0.004, -f - 0.005, z + l * s - 0.0004],
          [-0.004, -f - 0.005, z + l * s + 0.0004],
          R * 1.03,
          R * 1.03,
          D3C.hueco,
          11,
          18
        )
      );
    });
    if (pvc) {
      // Tirador de la tapa transparente
      pz(a - 0.013, a - 0.005, h / 2 - 0.022, h / 2 + 0.022, g, g + 0.006, t3rgb("#cfd6dd"), 0, 0.0015);
      return;
    }
    // Doblez del borde y junta de goma, por dentro de la puerta
    const d = 0.013;
    [
      [0.004, a - 0.004, 0.004, 0.0062],
      [0.004, a - 0.004, h - 0.0062, h - 0.004],
      [0.004, 0.0062, 0.0062, h - 0.0062],
      [a - 0.0062, a - 0.004, 0.0062, h - 0.0062]
    ].forEach(q => ab && pz(...q, -d + 0.004, 0, c, k, 0.0005));
    [
      [0.009, a - 0.009, 0.009, 0.0165],
      [0.009, a - 0.009, h - 0.0165, h - 0.009],
      [0.009, 0.0165, 0.0165, h - 0.0165],
      [a - 0.0165, a - 0.009, 0.0165, h - 0.0165]
    ].forEach(q => ab && pz(...q, -0.0035, 0, D3C.junta, T3_MAT.mate, 0.0012));
    // Rejillas de ventilación, como en la vista de la puerta
    const rw = a * 0.34;
    for (let i = 0; i < 5; i++) {
      const v = h * 0.075 + i * Math.min(0.013, h * 0.02);
      pz(a / 2 - rw / 2, a / 2 + rw / 2, v, v + 0.0034, g, g + 0.0004, D3C.hueco, 11, 0);
      pz(a / 2 - rw / 2, a / 2 + rw / 2, v + 0.0034, v + 0.0062, g, g + 0.003, c, k, 0.0012);
    }
    // Chapa con su llave y, por dentro, su lengüeta
    const u = a - 0.035,
      v = h * 0.5;
    o.op.cil(pto(u, v - h * 0.085, g), pto(u, v - h * 0.085, g + 0.004), 0.0095, 0.009, D3C.zinc, 1, 24);
    pz(u - 0.0012, u + 0.0012, v - h * 0.085 - 0.005, v - h * 0.085 + 0.005, g + 0.0038, g + 0.0043, D3C.hueco, 11, 0);
    if (!ab) return;
    pz(u - 0.006, u + 0.022, v - 0.009, v + 0.009, -0.006, -0.0028, D3C.zinc, 1, 0.0008);
    o.op.cil(pto(u, v, 0), pto(u, v, -0.009), 0.006, 0.006, D3C.acero, 1, 6);
    // Trenza de tierra entre la caja y la puerta
    const zt = Math.max(0.03, h * 0.07);
    o.op.tubo(
      [
        [e, -f + 0.035, zt],
        [e + 0.012, -f + 0.03, zt],
        [e + 0.03, -f + 0.004, zt - 0.012],
        [g + 0.014, -f - 0.03, zt],
        [g, -f - 0.034, zt]
      ],
      0.0024,
      D3C.verde,
      T3_MAT.cableTierra,
      0.02
    );
    [
      [
        [e, -f + 0.035, zt],
        [e + 0.004, -f + 0.035, zt]
      ],
      [
        [g, -f - 0.034, zt],
        [g + 0.004, -f - 0.034, zt]
      ]
    ].forEach(([p, q]) => o.op.cil(p, q, 0.0055, 0.0055, D3C.acero, 1, 6));
  },
  // Caja de la concesionaria: junta de la puerta, bisagras, chapa y, en la de medidor, el precinto
  cajaM(o, { x0, x1, y, z0, z1, toma }) {
    const h = z1 - z0,
      zc = z0 + h * 0.34,
      xc = x1 - 0.026;
    [z0 + h * 0.14, z0 + h * 0.86].forEach(z =>
      o.op.cil([x0 + 0.0125, y, z - 0.014], [x0 + 0.0125, y, z + 0.014], 0.0042, 0.0042, D3C.acero, 1, 16)
    );
    o.op.cil([xc, y, zc], [xc, y - 0.005, zc], 0.0085, 0.008, D3C.zinc, 1, 22);
    d3Caja(o, xc - 0.0012, xc + 0.0012, y - 0.0054, y - 0.0048, zc - 0.0045, zc + 0.0045, D3C.hueco, 11, 0);
    if (toma) {
      for (let i = 0; i < 5; i++) {
        const z = z1 - 0.05 - i * 0.013,
          m = (x0 + x1) / 2;
        d3Caja(o, m - 0.06, m + 0.06, y - 0.0003, y, z, z + 0.004, D3C.hueco, 11, 0);
        d3Caja(o, m - 0.06, m + 0.06, y - 0.003, y, z + 0.004, z + 0.0068, t3rgb(MD_COL.puerta), T3_MAT.pintura, 0.001);
      }
      return;
    }
    // Precinto
    const zp = zc + 0.03;
    d3Caja(o, xc - 0.004, xc + 0.004, y - 0.006, y, zp - 0.003, zp + 0.003, D3C.zinc, 1, 0.0006);
    o.op.tubo(
      [
        [xc - 0.0015, y - 0.006, zp],
        [xc - 0.006, y - 0.009, zp - 0.008],
        [xc, y - 0.006, zp - 0.014]
      ],
      0.0007,
      D3C.acero,
      1,
      0.006,
      8
    );
    d3Caja(o, xc - 0.0035, xc + 0.0035, y - 0.0075, y - 0.0045, zp - 0.022, zp - 0.014, D3C.rojo, 0, 0.0009);
  },
  // Medidor electrónico detrás del visor de la puerta
  medidor(o, { x0, x1, y, z0, z1 }) {
    const w = x1 - x0,
      h = z1 - z0,
      [a, b] = [x0 + w * 0.13, x1 - w * 0.13],
      [c, d] = [z0 + h * 0.14, z1 - h * 0.14],
      yf = y - 0.021;
    d3Caja(o, a, b, yf, y, c + h * 0.16, d, t3rgb("#eef0f1"), 0, 0.004);
    d3Caja(o, a + 0.002, b - 0.002, yf + 0.003, y, c, c + h * 0.165, t3rgb("#3a4048"), 11, 0.002);
    [0.25, 0.75].forEach(q => d3Tornillo(o, a + (b - a) * q, yf + 0.003, c + h * 0.08, 0.0026));
    // Pulso luminoso
    o.op.cil([b - w * 0.1, yf, d - h * 0.1], [b - w * 0.1, yf - 0.0012, d - h * 0.1], 0.0018, 0.0015, D3C.rojo, 0, 14);
    // Marco de goma y visor
    const m = 0.004;
    [
      [x0 - m, x1 + m, z1, z1 + m],
      [x0 - m, x1 + m, z0 - m, z0],
      [x0 - m, x0, z0, z1],
      [x1, x1 + m, z0, z1]
    ].forEach(([p, q, r, s]) => d3Caja(o, p, q, y - 0.027, y + 0.003, r, s, D3C.junta, 11, 0.0008));
    o.solido({ x0, x1, y0: y - 0.0262, y1: y - 0.0245 }, z1, z0, t3rgb("#dfeaf0"), T3_MAT.vidrio, 0.08);
  },
  // Tubo por el muro, con su conector a la caja y sus abrazaderas
  tubo(o, { x, y, z0, z1, r }) {
    o.op.cil([x, y, z0], [x, y, z0 + 0.012], r * 1.45, r * 1.45, D3C.zinc, 1, 6);
    o.op.cil([x, y, z0 + 0.012], [x, y, z0 + 0.034], r * 1.2, r * 1.2, D3C.tubo, 0, 24);
    for (let z = z0 + 0.1; z < z1 - 0.03; z += 0.35) {
      o.op.cil([x, y, z - 0.006], [x, y, z + 0.006], r * 1.12, r * 1.12, D3C.zinc, 1, 24);
      [-1, 1].forEach(s => {
        const e = x + s * r * 1.9;
        d3Caja(o, e - r * 0.95, e + r * 0.95, -0.0025, 0, z - 0.006, z + 0.006, D3C.zinc, 1, 0.0004);
        d3Tornillo(o, e, -0.0025, z, 0.0028);
      });
    }
  }
};
// Material de cada color de los modelos
const D3_MAT = {
  [MD_COL.gab]: "pintura",
  [MD_COL.gabIn]: "pintura",
  [MD_COL.riel]: "galvanizado",
  [MD_COL.canal]: "canaleta",
  [MD_COL.neg]: "mate",
  [MD_COL.cobre]: "metal",
  [MD_COL.muro]: "pared",
  [MD_COL.piso]: "concreto",
  [MD_COL.caja]: "pintura",
  [MD_COL.puerta]: "pintura"
};
// Escena de un modelo: sus piezas, conductores, detalle y, si va en una pared (G.pared: su plano y), la pared
function t3EscenaPiezas(G) {
  const o = t3Obra(),
    l = G.lim,
    diag = Math.hypot(l.x1 - l.x0, l.y1 - l.y0, l.zt - l.z);
  G.piezas.forEach(p => {
    if (p.lam) return;
    const c = t3rgb(p.c === MD_COL.cobre ? "#d08a52" : p.c),
      k = T3_MAT[D3_MAT[p.c]] || 0;
    if (p.al) o.solido(p, p.z0, p.z1, c, T3_MAT.vidrio, p.al);
    else o.op.caja(p, c, k, p.b ?? diag * 0.0016);
  });
  G.cables.forEach(q => {
    const r = Math.max(q.r, diag * 0.0007),
      pe = q.f === "PE",
      tubo = !COND[q.f] && !pe;
    o.op.tubo(
      q.p,
      r,
      pe ? D3C.verde : t3rgb(q.f === "S" ? "#202327" : q.f === "N" ? "#eceff1" : q.c),
      pe ? T3_MAT.cableTierra : tubo ? T3_MAT.plastico : T3_MAT.cable
    );
  });
  G.det.forEach(({ t, ...q }) => DET3[t](o, q));
  if (G.pared !== undefined) {
    const m = 5 * Math.max(l.x1 - l.x0, l.zt - l.z),
      [a, h, y] = [l.x1, l.zt, G.pared],
      col = t3rgb("#e0ded9"),
      // Cuatro paños alrededor del hueco del gabinete empotrado; si va adosado, uno
      P = G.hueco
        ? [
            [-m, a + m, h, h + m],
            [-m, a + m, -m, 0],
            [-m, 0, 0, h],
            [a, a + m, 0, h]
          ]
        : [[-m, a + m, -m, h + m]];
    P.forEach(([x0, x1, z0, z1]) => {
      const n = [0, -1, 0],
        v = [
          [x0, z0],
          [x1, z0],
          [x1, z1],
          [x0, z0],
          [x1, z1],
          [x0, z1]
        ];
      v.forEach(([x, z]) => o.pa.v.push(x, y, z, ...n, ...col, T3_MAT.pared));
    });
  }
  return o.fin();
}
