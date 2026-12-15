/* PUESTA A TIERRA EN EL EXPEDIENTE Y EL EXCEL
   Textos, fórmulas y filas de los electrodos distintos de la varilla vertical (js/calculo/puesta-tierra.js): la ecuación
   y el cálculo paso a paso de la memoria, las especificaciones técnicas y el cuadro del libro Excel con sus fórmulas
   vivas. La varilla vertical conserva los suyos en expediente.js y excel-resumen.js. */
// Conductor o varilla horizontal: su largo y su radio en la fórmula de Dwight
const tiLargo = p => (p.tipo === "hor" ? p.Lv : p.L);
const tiRadio = p => (p.tipo === "hor" ? p.dv / 2 : ptRadio(p.S));
const tiFormula = p => (p.tipo === "mal" ? "Sverak, IEEE Std 80" : "Dwight, IEEE Std 142");
// «dos electrodos: placa de cobre…» para la descripción de la memoria
const tiFrase = p =>
  p.nVar > 1 ? `${p.nVar} electrodos en paralelo, cada uno: ${ptDesc(p)}` : `un electrodo: ${ptDesc(p)}`;
// Ecuación del electrodo en la lista de fórmulas. E: { mx, fr, mi, sb }, la escritura de ecuaciones del expediente
function tiEcuacion(p, { mx, fr, mi, sb }) {
  if (p.tipo === "mal")
    return `${mx(`${mi("R")} = ${mi("ρ")} · [${fr("1", sb("L", "T"))} + ${fr("1", "√(20 · A)")} · (1 + ${fr("1", `1 + ${mi("h")} · √(20 / A)`)})]`)}<span class="ex-dn">${sb("L", "T")}: conductor y varillas de la malla; A: área; ${mi("h")}: profundidad (${tiFormula(p)})</span>`;
  if (p.tipo === "pla")
    return `${mx(`${mi("R")} = ${fr(mi("ρ"), `8 · ${mi("a")}`)} + ${fr(mi("ρ"), `4π · ${mi("s")}`)} · (1 + ${fr(`7 ${mi("a")}²`, `24 ${mi("s")}²`)} + ${fr(`99 ${mi("a")}⁴`, `320 ${mi("s")}⁴`)})`)}<span class="ex-dn">${mi("a")}: radio del disco de igual área; ${mi("s")}: doble de la profundidad del centro (${tiFormula(p)})</span>`;
  return `${mx(`${mi("R")} = ${fr(mi("ρ"), `2π · ${mi("L")}`)} · (ln ${fr(`2 ${mi("L")}`, mi("a"))} + ln ${fr(mi("L"), mi("h"))} − 2 + ${fr(`2 ${mi("h")}`, mi("L"))} − ${fr(`${mi("h")}²`, `${mi("L")}²`)} + ${fr(`${mi("h")}⁴`, `2 ${mi("L")}⁴`)})`)}<span class="ex-dn">${mi("a")}: radio; ${mi("h")}: profundidad (${tiFormula(p)})</span>`;
}
// Cálculo del electrodo, paso a paso, en la memoria
function tiCalculo(r, { mx, fr, mi, sb }) {
  const p = r.pat,
    R = p.nVar > 1 ? p.Rn : p.Rt,
    dat =
      p.tipo === "mal"
        ? `A = ${fmt(p.ma * p.mb, 1)} m² · L<sub>T</sub> = ${fmt(p.Lc + p.mv * p.Lv, 1)} m · h = ${fmt(p.h, 2)} m`
        : p.tipo === "pla"
          ? `A = ${fmt(p.pa * p.pb, 3)} m² · a = ${fmt(Math.sqrt((p.pa * p.pb) / Math.PI), 3)} m · s = ${fmt(2 * Math.max(p.h + p.pb / 2, Math.sqrt((p.pa * p.pb) / Math.PI)), 2)} m`
          : `L = ${fmt(tiLargo(p), 2)} m · a = ${fmt(tiRadio(p), 5)} m · h = ${fmt(p.h, 2)} m`;
  return `<div class="ex-calc"><h4>Resistencia del electrodo: ${PT_TIPOS[p.tipo].n.toLowerCase()} (${tiFormula(p)})</h4><dl>
      <dt>Electrodo</dt><dd>${dat} · ρ = ${fmt(p.rho, 0)} Ω·m</dd>
      <dt>Sin tratamiento</dt><dd>${mx(`${mi("R")} = <b>${fmt(p.Rv, 2)} Ω</b>`)}</dd>
      ${p.fr < 1 ? `<dt>Con tratamiento</dt><dd>${mx(`${sb("R", "t")} = ${mi("R")} · ${sb("f", "r")} = ${fmt(p.Rv, 2)} × ${fmt(p.fr, 2)} = <b>${fmt(p.Rt, 2)} Ω</b>`)}</dd>` : ""}
      ${p.nVar > 1 ? `<dt>Electrodos en paralelo</dt><dd>${mx(`${sb("R", "n")} = ${fr(`${sb("R", "t")} · ${mi("F")}`, mi("n"))} = ${fr(`${fmt(p.Rt, 2)} × ${fmt(p.F, 2)}`, p.nVar)} = <b>${fmt(p.Rn, 2)} Ω</b>`)}<span class="ex-dn">${mi("F")}: influencia entre electrodos separados ${fmt(p.sep, 2)} m</span></dd>` : ""}
      <dt>Verificación</dt><dd>${fmt(R, 2)} Ω ${R <= PT_RMAX ? "≤" : ">"} 25 Ω (Regla 060-712) ${pill(R <= PT_RMAX)}</dd></dl></div>`;
}
// Especificaciones técnicas del electrodo
const tiEspecificaciones = r => {
  const p = r.pat;
  return [
    `${ptDesc(p).replace(/^./, x => x.toUpperCase())} (Regla ${PT_TIPOS[p.tipo].regla})${p.nVar > 1 ? `: ${p.nVar} unidades separadas al menos ${fmt(p.sep, 2)} m (Regla 060-702(6))` : ""}.`,
    ...(p.tipo === "zap"
      ? [
          "Conductor dentro de los 50 mm del fondo de la zapata, en contacto directo con el terreno; se coloca antes del vaciado."
        ]
      : []),
    "Conexión al electrodo con grapa empernada o soldadura exotérmica, y caja de registro de concreto con tapa.",
    ...(p.fr < 1 ? ["Tratamiento del relleno con bentonita, gel u otro compuesto, compactado por capas."] : []),
    `Conductor de cobre de ${r.Selec} mm² desde el electrodo hasta la barra de tierra del tablero general (Tabla 17).`,
    "Resistencia no mayor de 25 Ω (Regla 060-712)."
  ];
};
/* Cuadro del libro Excel: X = { pr, F, p0, inp, val }, las ayudas de excel-resumen.js (pr escribe una fila desde p0;
   F, una fórmula con su valor) */
function tiExcel(r, { pr, F, p0, inp, val }) {
  const p = r.pat,
    num = f => ({ ...inp, fmt: f }),
    cal = f => ({ ...val, fmt: f });
  let k = p0;
  // Escribe una fila y devuelve su celda
  const fila = (...a) => {
    pr(...a);
    return `E${k++}`;
  };
  fila("Tipo de electrodo", PT_TIPOS[p.tipo].n, "", `Regla ${PT_TIPOS[p.tipo].regla}`, { ...val, fmt: "@" });
  const rho = fila("Resistividad del suelo", p.rho, "Ω·m", "Medición por método de Wenner", num("0"));
  let f;
  if (p.tipo === "mal") {
    const A = fila("Área de la malla", p.ma * p.mb, "m²", `${fmt(p.ma, 1)} × ${fmt(p.mb, 1)} m`, num("0.0")),
      Lt = fila("Conductor y varillas", p.Lc + p.mv * p.Lv, "m", `Cuadrícula de ${fmt(p.mc, 1)} m`, num("0.0")),
      h = fila("Profundidad", p.h, "m", "Bajo el piso terminado", num("0.00"));
    f = `${rho}*(1/${Lt}+1/SQRT(20*${A})*(1+1/(1+${h}*SQRT(20/${A}))))`;
  } else if (p.tipo === "pla") {
    const A = fila(
        "Área de una cara de la placa",
        p.pa * p.pb,
        "m²",
        `${fmt(p.pa, 2)} × ${fmt(p.pb, 2)} m`,
        num("0.000")
      ),
      hc = fila("Profundidad del centro de la placa", p.h + p.pb / 2, "m", "Bajo el piso terminado", num("0.00")),
      a = fila(
        "Radio del disco de igual área",
        F(`SQRT(${A}/PI())`, Math.sqrt((p.pa * p.pb) / Math.PI)),
        "m",
        "a = √(A / π)",
        cal("0.000")
      ),
      s = `(2*MAX(${hc},${a}))`;
    f = `${rho}/(8*${a})+${rho}/(4*PI()*${s})*(1+7/24*${a}^2/${s}^2+99/320*${a}^4/${s}^4)`;
  } else {
    const L = fila("Longitud del electrodo", tiLargo(p), "m", "Enterrado en horizontal", num("0.00")),
      a = fila("Radio del electrodo", tiRadio(p), "m", "Varilla o conductor", num("0.00000")),
      hh = fila("Profundidad", p.h, "m", "Bajo el piso terminado", num("0.00")),
      h = `MIN(${hh},${L}/2)`;
    f = `${rho}/(2*PI()*${L})*(LN(2*${L}/${a})+LN(${L}/${h})-2+2*${h}/${L}-(${h}/${L})^2+(${h}/${L})^4/2)`;
  }
  const Rv = fila(
      "Resistencia del electrodo sin tratamiento",
      F(f, p.Rv),
      "Ω",
      `${tiFormula(p)} (criterio)`,
      cal("0.00")
    ),
    fr = fila("Factor de reducción por tratamiento", p.fr, "—", "Bentonita, gel u otro (estimado)", num("0.00")),
    Rt = fila("Resistencia con tratamiento", F(`${Rv}*${fr}`, p.Rt), "Ω", "Valor esperado", {
      ...cal("0.00"),
      bold: 1
    }),
    n = fila("Electrodos en paralelo", p.nVar, "unid.", p.sep ? `Separación ≥ ${fmt(p.sep, 2)} m` : "—", num("0")),
    Fa = fila("Influencia entre electrodos", p.F, "—", "1 con un solo electrodo", cal("0.00")),
    Rn = fila("Resistencia del conjunto", F(`${Rt}*${Fa}/${n}`, p.Rn), "Ω", "R = Rt · F / n", {
      ...cal("0.00"),
      bold: 1
    });
  fila("Conductor de puesta a tierra", r.Selec, "mm²", "Cobre · Tabla 17", cal("0"));
  const ok = p.Rn <= PT_RMAX ? "CONFORME" : "REVISAR";
  fila("Verificación", F(`IF(${Rn}<=25,"CONFORME","REVISAR")`, ok), "", "R ≤ 25 Ω · Regla 060-712", {
    ...val,
    bold: 1
  });
}
