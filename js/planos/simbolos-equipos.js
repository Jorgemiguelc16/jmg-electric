/* SÍMBOLOS DE EQUIPOS MODERNOS (cámaras, seguridad, alarma contra incendio, redes, automatización y cargador de
   vehículo eléctrico). Los llama simboloDGE() (js/planos/simbolos.js) con sus mismas primitivas.
   La Norma DGE (R.M. N.° 091-2002-EM/VME) trae solo algunos: sirena (08-80-51), dispositivo sensible a la proximidad
   con su método de operación escrito (07-74-02) y contacto activado por un imán (07-74-07); se dibujan como en ella.
   Los demás no tienen símbolo en la norma: son criterio de la plataforma, sencillos y con sus iniciales, y la leyenda
   del plano los explica. Cada función recibe las primitivas (t), el centro (x, y) y el tamaño (z). */
// Rombo con sus dos líneas: el sensor de la sección 074
function seRombo({ L }, x, y, d, z) {
  L(x - d, y, x, y - d);
  L(x, y - d, x + d, y);
  L(x + d, y, x, y + d);
  L(x, y + d, x - d, y);
  [-0.8 * z, 0.8 * z].forEach(c => {
    const h = d - Math.abs(c);
    L(x + c, y - h, x + c, y + h, 1);
  });
}
// Dispositivo sensible a la proximidad (07-74-02): recuadro, rombo, salida a la derecha y el método de operación
function seSensor(t, x, y, z, met) {
  t.R(x - 7 * z, y - 6.5 * z, 13 * z, 13 * z, { fi: "#fff" });
  seRombo(t, x - 0.5 * z, y - 2 * z, 3 * z, z);
  t.T(x - 0.5 * z, y + 5.4 * z, met, { s: 4.6 * z, b: 1, a: "middle" });
  t.L(x + 6 * z, y, x + 9 * z, y);
}
// Sirena (08-80-51): triángulo con sus dos llegadas
function seSirena({ L }, x, y, z) {
  L(x - 6 * z, y, x, y - 6 * z);
  L(x, y - 6 * z, x + 6 * z, y);
  L(x + 6 * z, y, x - 6 * z, y);
  L(x - 3 * z, y, x - 3 * z, y + 6 * z);
  L(x + 3 * z, y, x + 3 * z, y + 6 * z);
}
// Cámara: soporte en el muro (a la izquierda), cuerpo y lente
function seCamara({ L, R }, x, y, z) {
  L(x - 8 * z, y - 3.5 * z, x - 8 * z, y + 3.5 * z, 1.4);
  L(x - 8 * z, y, x - 5 * z, y);
  R(x - 5 * z, y - 3 * z, 8.5 * z, 6 * z, { fi: "#fff" });
  L(x + 3.5 * z, y - 1.3 * z, x + 7.5 * z, y - 3.6 * z);
  L(x + 7.5 * z, y - 3.6 * z, x + 7.5 * z, y + 3.6 * z);
  L(x + 7.5 * z, y + 3.6 * z, x + 3.5 * z, y + 1.3 * z);
}
// Equipo con su nombre: un recuadro con sus iniciales; doble, con doble contorno
function seCaja({ R, T }, x, y, z, txt, doble) {
  R(x - 8.5 * z, y - 5.5 * z, 17 * z, 11 * z, { fi: "#fff" });
  if (doble) R(x - 7.2 * z, y - 4.2 * z, 14.4 * z, 8.4 * z, { sw: 0.8 });
  T(x, y + 2.2 * z, txt, { s: 6 * z, b: 1, a: "middle" });
}
// Detector: círculo con sus iniciales
function seDetector({ C, T }, x, y, z, txt) {
  C(x, y, 6.5 * z);
  T(x, y + 2.2 * z, txt, { s: 6 * z, b: 1, a: "middle" });
}
const SIMB_EQ = {
  // --- Cámaras y seguridad ---
  cam: (t, x, y, z) => seCamara(t, x, y, z),
  camD: ({ L, R, C }, x, y, z) => {
    C(x, y, 6.8 * z);
    R(x - 4.2 * z, y - 2 * z, 4.8 * z, 4 * z, { sw: 1 });
    L(x + 0.6 * z, y - 0.8 * z, x + 3.8 * z, y - 2.4 * z, 1);
    L(x + 3.8 * z, y - 2.4 * z, x + 3.8 * z, y + 2.4 * z, 1);
    L(x + 3.8 * z, y + 2.4 * z, x + 0.6 * z, y + 0.8 * z, 1);
  },
  camP: (t, x, y, z) => {
    seCamara(t, x, y, z);
    t.T(x, y + 8.6 * z, "PTZ", { s: 4.8 * z, b: 1, a: "middle" });
  },
  nvr: (t, x, y, z) => seCaja(t, x, y, z, "NVR"),
  alaP: (t, x, y, z) => seCaja(t, x, y, z, "CA"),
  pir: (t, x, y, z) => seSensor(t, x, y, z, "PIR"),
  mag: (t, x, y, z) => {
    const { L } = t;
    L(x - 8 * z, y - 2.6 * z, x - 8 * z, y + 2.6 * z, 2.2);
    L(x - 8 * z, y - 2.6 * z, x - 6 * z, y - 2.6 * z, 2.2);
    L(x - 8 * z, y + 2.6 * z, x - 6 * z, y + 2.6 * z, 2.2);
    seRombo(t, x - 2.4 * z, y, 2.6 * z, z);
    L(x + 0.2 * z, y, x + 3.6 * z, y, 1, INK_S, "2 1.5");
    L(x + 5 * z, y - 8 * z, x + 5 * z, y - 3 * z);
    L(x + 2.2 * z, y - 3.4 * z, x + 5 * z, y + 2.6 * z);
    L(x + 5 * z, y + 2.6 * z, x + 5 * z, y + 8 * z);
  },
  sir: (t, x, y, z) => seSirena(t, x, y, z),
  acc: ({ R, C }, x, y, z) => {
    R(x - 5 * z, y - 7 * z, 10 * z, 14 * z, { fi: "#fff" });
    R(x - 3.2 * z, y - 5.2 * z, 6.4 * z, 3.4 * z, { sw: 1 });
    [0.8, 3, 5.2].forEach(b => [-2.4, 0, 2.4].forEach(a => C(x + a * z, y + b * z, 0.7 * z, { fi: INK_S, st: "" })));
  },
  vport: ({ R, C }, x, y, z) => {
    R(x - 7.5 * z, y - 5.5 * z, 15 * z, 11 * z, { fi: "#fff" });
    R(x - 6 * z, y - 4 * z, 9 * z, 8 * z, { sw: 1 });
    C(x - 1.5 * z, y - 1 * z, 1.5 * z, { sw: 1, fi: "none" });
    R(x - 4 * z, y + 1.4 * z, 5 * z, 2.6 * z, { sw: 1 });
    C(x + 5.2 * z, y - 2 * z, 0.9 * z, { fi: INK_S, st: "" });
    C(x + 5.2 * z, y + 2 * z, 0.9 * z, { fi: INK_S, st: "" });
  },
  // --- Detección de incendio ---
  dHumo: (t, x, y, z) => seDetector(t, x, y, z, "DH"),
  dTemp: (t, x, y, z) => seDetector(t, x, y, z, "DT"),
  dGas: (t, x, y, z) => seDetector(t, x, y, z, "DG"),
  pulInc: ({ R, C, T }, x, y, z) => {
    R(x - 6.5 * z, y - 6.5 * z, 13 * z, 13 * z, { fi: "#fff" });
    C(x, y - 2.2 * z, 2.6 * z, { fi: INK_S, st: "" });
    T(x, y + 5.4 * z, "EM", { s: 4.8 * z, b: 1, a: "middle" });
  },
  sirInc: (t, x, y, z) => {
    seSirena(t, x, y, z);
    t.T(x + 6.2 * z, y + 7 * z, "I", { s: 7 * z, b: 1, it: 1 });
  },
  ciInc: (t, x, y, z) => seCaja(t, x, y, z, "CI", true),
  // --- Redes ---
  wifi: ({ L, C }, x, y, z) => {
    C(x, y + 5 * z, 1.3 * z, { fi: INK_S, st: "" });
    [4, 7, 10].forEach(r => {
      const n = 6,
        p = i => {
          const a = -Math.PI * (0.75 - (0.5 * i) / n);
          return [x + r * z * Math.cos(a), y + 5 * z + r * z * Math.sin(a)];
        };
      for (let i = 0; i < n; i++) L(...p(i), ...p(i + 1));
    });
  },
  rack: ({ L, R, C }, x, y, z) => {
    R(x - 6.5 * z, y - 8 * z, 13 * z, 16 * z, { fi: "#fff" });
    [-4, 0, 4].forEach(d => L(x - 6.5 * z, y + d * z, x + 6.5 * z, y + d * z, 1));
    [-6, -2, 2].forEach(d => [-4.2, -2.1, 0].forEach(a => C(x + a * z, y + d * z, 0.6 * z, { fi: INK_S, st: "" })));
  },
  // --- Energía y automatización ---
  cargVE: ({ L, R, C }, x, y, z) => {
    R(x - 6.5 * z, y - 8 * z, 10 * z, 16 * z, { fi: "#fff" });
    // Rayo
    L(x - 0.4 * z, y - 5.5 * z, x - 3.6 * z, y + 0.6 * z);
    L(x - 3.6 * z, y + 0.6 * z, x + 0.6 * z, y - 0.6 * z);
    L(x + 0.6 * z, y - 0.6 * z, x - 2.6 * z, y + 5.5 * z);
    // Manguera con su conector
    L(x + 3.5 * z, y + 4 * z, x + 7 * z, y + 4 * z);
    L(x + 7 * z, y + 4 * z, x + 7 * z, y - 2.4 * z);
    C(x + 7 * z, y - 4 * z, 1.6 * z);
  },
  cortM: ({ L, C, T }, x, y, z) => {
    L(x - 9 * z, y - 6 * z, x + 9 * z, y - 6 * z, 1.4);
    C(x - 5 * z, y - 0.5 * z, 4 * z);
    T(x - 5 * z, y + 1.6 * z, "M", { s: 6 * z, b: 1, a: "middle" });
    [2, 4.2, 6.4, 8.6].forEach((a, i, v) => {
      L(x + a * z, y - 6 * z, x + a * z, y + (i % 2 ? 4 : 5.5) * z, 1);
      if (i) L(x + v[i - 1] * z, y + (i % 2 ? 5.5 : 4) * z, x + a * z, y + (i % 2 ? 4 : 5.5) * z, 1);
    });
  },
  portM: ({ L, C, T }, x, y, z) => {
    C(x - 4 * z, y, 4.6 * z);
    T(x - 4 * z, y + 2.2 * z, "M", { s: 6.4 * z, b: 1, a: "middle" });
    L(x + 0.6 * z, y, x + 9 * z, y, 1.4);
    [3, 6, 9].forEach(a => L(x + a * z, y - 5 * z, x + a * z, y + 5 * z, 1.1));
  },
  termo: ({ R, T }, x, y, z) => {
    R(x - 6 * z, y - 6 * z, 12 * z, 12 * z, { fi: "#fff" });
    T(x, y + 2.5 * z, "t°", { s: 7.5 * z, b: 1, it: 1, a: "middle" });
  },
  sPres: (t, x, y, z) => seSensor(t, x, y, z, "SP")
};
