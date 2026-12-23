/* FORMATO DE NÚMEROS Y TEXTOS
   Ayudas puras (no leen la pantalla ni el proyecto) que comparten el motor de cálculo, los planos, el Excel y la
   interfaz. Están aparte para que el motor de cálculo se cargue solo con base/tablas-cne.js, este archivo y
   js/calculo/ (herramientas/contexto.js, MOTOR). */
// Texto seguro para poner dentro de HTML o de un atributo
const esc = s =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;");
/* Número con d decimales y coma decimal (es-PE), sin separador de miles; «—» si no es un número. Un formateador por
   cantidad de decimales, creado una vez: toLocaleString con opciones crea uno en cada llamada (en el plano, miles por
   dibujo) y da el mismo texto (el estándar lo define con Intl.NumberFormat) */
const FMT_NF = new Map();
const fmt = (x, d = 2) => {
  if (!Number.isFinite(x)) return "—";
  let f = FMT_NF.get(d);
  if (!f)
    FMT_NF.set(
      d,
      (f = new Intl.NumberFormat("es-PE", { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: false }))
    );
  return f.format(x);
};
// Ordinal del piso (1er, 2do…) y nombre del tablero de distribución de cada piso
const ORD = n => ["", "1er", "2do", "3er", "4to", "5to", "6to", "7mo", "8vo", "9no", "10mo"][n] || n + "°";
const tabPiso = n => "TD-" + n;
// Diámetros comerciales de la varilla de puesta a tierra (m) en pulgadas
const PULG = { 0.0127: '1/2"', 0.0159: '5/8"', 0.0191: '3/4"' };
