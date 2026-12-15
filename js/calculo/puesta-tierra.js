/* CÁLCULO · TIPOS DE ELECTRODO DE PUESTA A TIERRA
   Los electrodos artificiales de la Regla 060-702 además de la varilla vertical (pozo() de calculo-tierra-fases.js, el
   tipo por defecto): varilla horizontal, conductor enterrado en zanja, placa, conductor en la zapata y malla.
   - Los mínimos (PT_TIPOS y ptRevisar) son del CNE-U: Reglas 060-702, 060-712 y 060-812, Tablas 17 y 43.
   - Las fórmulas de resistencia NO están en el CNE: son las de Dwight (IEEE Std 142) para electrodos enterrados y la de
     Sverak (IEEE Std 80) para la malla. Criterio de cálculo: el valor se confirma midiendo en obra.
   electrodo(p) devuelve los mismos datos que pozo() (Rv, Rt, nVar, Rn, ok…), para que los resultados, el metrado, los
   planos y el expediente los usen igual. Con la varilla vertical, c.pat no lleva «tipo». */
const PT_TIPOS = {
  var: {
    n: "Varilla vertical",
    regla: "060-702(3)",
    d: "La más usada: pozo con varilla de 2 m o más, y la punta a 2.5 m de profundidad.",
    campos: ["Lv", "dv", "dvMat", "pzCab"]
  },
  hor: {
    n: "Varilla horizontal",
    regla: "060-702(3)(d)(ii)",
    d: "Varilla echada en una zanja a 0.60 m. El CNE la admite donde hay roca a menos de 1.2 m.",
    campos: ["Lv", "dv", "dvMat", "ptH", "ptRoca"]
  },
  con: {
    n: "Conductor en zanja",
    regla: "060-702(1)",
    d: "Cobre desnudo tendido en una zanja. El CNE no lo nombra: entra como «otro dispositivo similar».",
    campos: ["ptL", "ptS", "ptH", "ptRoca"]
  },
  pla: {
    n: "Placa",
    regla: "060-702(4)",
    d: "Placa metálica de 0.2 m² de contacto o más, enterrada a 0.60 m o más.",
    campos: ["ptPa", "ptPb", "ptPe", "ptPm", "ptH", "ptRoca"]
  },
  zap: {
    n: "Conductor en la zapata",
    regla: "060-702(2)",
    d: "6 m o más de cobre desnudo dentro del concreto de la cimentación. Se coloca antes del vaciado.",
    campos: ["ptL", "ptS", "ptH"]
  },
  mal: {
    n: "Malla",
    regla: "060-702(1)",
    d: "Cuadrícula de cobre desnudo con varillas. El CNE no la nombra para este uso: «otro dispositivo similar».",
    campos: ["ptMa", "ptMb", "ptMc", "ptMv", "ptS", "ptH", "Lv", "dv", "dvMat"]
  }
};
const PT_RMAX = 25;
// Radio de un conductor de cobre a partir de su sección en mm² (m)
const ptRadio = S => Math.sqrt(S / Math.PI) / 1000;
/* Conductor o varilla horizontal de longitud L y radio a, enterrado a la profundidad h (Dwight, IEEE Std 142):
   en la fórmula el largo es 2l y la profundidad s/2. Más allá de h = L/2 la serie deja de valer: se usa ese valor */
function ptHorizontal(rho, L, a, h) {
  const l = L / 2,
    s = 2 * Math.min(h, l);
  return (
    (rho / (4 * Math.PI * l)) *
    (Math.log((4 * l) / a) + Math.log((4 * l) / s) - 2 + s / (2 * l) - s ** 2 / (16 * l ** 2) + s ** 4 / (512 * l ** 4))
  );
}
// Placa vertical enterrada con su centro a la profundidad hc (Dwight): la rectangular, como un disco de igual área
function ptPlaca(rho, A, hc) {
  const a = Math.sqrt(A / Math.PI),
    s = 2 * Math.max(hc, a);
  return (
    rho / (8 * a) + (rho / (4 * Math.PI * s)) * (1 + ((7 / 24) * a ** 2) / s ** 2 + ((99 / 320) * a ** 4) / s ** 4)
  );
}
// Malla de área A, longitud total de conductor (con sus varillas) Lt y profundidad h (Sverak, IEEE Std 80)
const ptMalla = (rho, A, Lt, h) => rho * (1 / Lt + (1 / Math.sqrt(20 * A)) * (1 + 1 / (1 + h * Math.sqrt(20 / A))));
/* n electrodos iguales en línea, separados sep: cada uno suma la elevación de tensión que le producen los demás,
   ρ / (2π d). Se usa en varillas horizontales y placas (las verticales, con el factor de agrupamiento FAGR) */
function ptParalelo(R1, rho, n, sep) {
  if (n <= 1) return R1;
  let m = 0;
  for (let d = 1; d < n; d++) m += (2 * (n - d)) / d;
  return (R1 + ((rho / (2 * Math.PI * sep)) * m) / n) / n;
}
// Conductor de la malla: los hilos de cada sentido, separados a lo más mc
function ptHilos(p) {
  const nx = Math.ceil(p.ma / p.mc - 1e-9) + 1,
    ny = Math.ceil(p.mb / p.mc - 1e-9) + 1;
  return { nx, ny, Lc: nx * p.mb + ny * p.ma };
}
// Datos del electrodo desde los campos del proyecto (ctx); g y n leen el texto y el número de un campo
function ptDatos(g, n) {
  const tipo = g("patTipo");
  if (!PT_TIPOS[tipo] || tipo === "var") return {};
  const pos = (id, d) => (n(id) > 0 ? n(id) : d);
  return {
    tipo,
    h: pos("ptH", 0.6),
    roca: g("ptRoca") === "1",
    L: pos("ptL", 10),
    S: pos("ptS", 25),
    pa: pos("ptPa", 0.6),
    pb: pos("ptPb", 0.6),
    pe: pos("ptPe", 3),
    pm: g("ptPm") === "fe" ? "fe" : "nf",
    ma: pos("ptMa", 5),
    mb: pos("ptMb", 5),
    mc: pos("ptMc", 2.5),
    mv: Math.max(0, Math.round(n("ptMv")))
  };
}
function electrodo(p) {
  // El tratamiento se aplica al relleno de la zanja o del hoyo: no en la zapata ni en la malla
  const fr = p.tipo === "zap" || p.tipo === "mal" ? 1 : p.fr,
    uno = L =>
      p.tipo === "hor"
        ? ptHorizontal(p.rho, p.Lv, p.dv / 2, p.h)
        : p.tipo === "pla"
          ? ptPlaca(p.rho, p.pa * p.pb, p.h + p.pb / 2)
          : p.tipo === "mal"
            ? ptMalla(p.rho, p.ma * p.mb, ptHilos(p).Lc + p.mv * p.Lv, p.h)
            : ptHorizontal(p.rho, L, ptRadio(p.S), p.h),
    Rv = uno(p.L),
    Rt = Rv * fr,
    // Varillas y placas se repiten; un conductor se alarga y una malla se amplía
    repite = p.tipo === "hor" || p.tipo === "pla",
    sep = Math.max(2, p.tipo === "hor" ? p.Lv : p.tipo === "pla" ? Math.max(p.pa, p.pb) : 0);
  let nVar = 1,
    Rn = Rt;
  while (repite && Rn > PT_RMAX && nVar < 60) Rn = ptParalelo(Rt, p.rho, ++nVar, sep);
  // Longitud de conductor con la que se llega a 25 Ω (hasta 500 m)
  let Lreq = null;
  if ((p.tipo === "con" || p.tipo === "zap") && Rn > PT_RMAX)
    for (let L = Math.ceil(p.L * 2) / 2; L <= 500 && Lreq === null; L += 0.5) if (uno(L) * fr <= PT_RMAX) Lreq = L;
  return {
    ...p,
    fr,
    Rv,
    Rt,
    ok: Rt <= PT_RMAX,
    nVar,
    F: (Rn * nVar) / Rt,
    Rn,
    sep: repite ? sep : 0,
    Lreq,
    ...(p.tipo === "mal" ? ptHilos(p) : {}),
    okL: p.tipo !== "hor" || p.Lv >= 2,
    okD: p.tipo !== "hor" || p.dv >= varillaDe(p).dmin - 1e-6,
    prof: p.h,
    okP: p.h >= 0.6 - 1e-9
  };
}
// Diámetro de la varilla en pulgadas, si es comercial
const ptPulg = p => PULG[p.dv] || `${fmt(p.dv * 1000, 1)} mm`;
// Descripción de un electrodo: «placa de cobre de 0.60 × 0.60 m y 3 mm, enterrada a 0.60 m»
function ptDesc(p) {
  const t = p.tipo || "var",
    h = fmt(p.h, 2);
  if (t === "hor")
    return `varilla de ${varillaDe(p).n} de ${fmt(p.Lv, 2)} m × ${ptPulg(p)}, enterrada en horizontal en una zanja a ${h} m`;
  if (t === "con")
    return `conductor de cobre desnudo de ${fmt(p.S, 0)} mm² y ${fmt(p.L, 1)} m, tendido en una zanja a ${h} m`;
  if (t === "pla")
    return `placa de ${p.pm === "fe" ? "acero" : "cobre"} de ${fmt(p.pa, 2)} × ${fmt(p.pb, 2)} m y ${fmt(p.pe, 1)} mm de espesor, enterrada a ${h} m`;
  if (t === "zap")
    return `conductor de cobre desnudo de ${fmt(p.S, 0)} mm² y ${fmt(p.L, 1)} m, embebido en la zapata de cimentación a ${h} m`;
  if (t === "mal")
    return `malla de ${fmt(p.ma, 1)} × ${fmt(p.mb, 1)} m de cobre desnudo de ${fmt(p.S, 0)} mm² con cuadrícula de ${fmt(p.mc, 1)} m${p.mv ? ` y ${p.mv} varilla${p.mv > 1 ? "s" : ""} de ${varillaDe(p).n} de ${fmt(p.Lv, 2)} m` : ""}, enterrada a ${h} m`;
  return `varilla de ${varillaDe(p).n} de ${fmt(p.Lv, 2)} m × ${ptPulg(p)}, con la cabeza a ${fmt(p.cab, 2)} m bajo el terreno`;
}
// Sección mínima del conductor embebido en concreto (Tabla 43), según la capacidad del conductor de la acometida (A)
const ptT43 = amp => T43.find(([a]) => amp <= a)[1];
/* Revisión de un electrodo contra el CNE-U: [[estado, regla, texto]…], con estado true (cumple), false (no cumple) o
   "warn" (por confirmar). p: lo que da pozo(); amp: capacidad del conductor de la acometida; Sel: conductor de puesta a
   tierra de la Tabla 17 */
function ptRevisar(p, amp, Sel) {
  const A = [],
    t = p.tipo || "var",
    si = (ok, regla, bien, mal) => A.push([ok, regla, ok === true ? bien : mal]),
    R1 = fmt(p.Rt, 1),
    Rn = fmt(p.Rn, 1);
  // Resistencia (060-712)
  if (p.Rn <= PT_RMAX)
    A.push([
      true,
      "060-712",
      p.nVar > 1
        ? `Con un electrodo, ${R1} Ω; con ${p.nVar}, separados al menos ${ptSepTxt(p)} m, ≈ ${Rn} Ω ≤ 25 Ω.`
        : `Resistencia estimada ${R1} Ω ≤ 25 Ω.`
    ]);
  else
    A.push([
      false,
      "060-712",
      `Resistencia estimada ${Rn} Ω${p.nVar > 1 ? ` incluso con ${p.nVar} electrodos` : ""}, mayor de 25 Ω. ${
        p.Lreq
          ? `Con ${fmt(p.Lreq, 1)} m de conductor se llega a 25 Ω.`
          : t === "mal"
            ? "Amplíe la malla."
            : "Trate el suelo o elija otro tipo de electrodo."
      }`
    ]);
  if (t === "var" || t === "hor" || (t === "mal" && p.mv > 0)) {
    const v = varillaDe(p);
    si(
      p.Lv >= 2 && p.dv >= v.dmin - 1e-6,
      "060-702(3)(a)(b)",
      `Varilla de ${v.n} de ${fmt(p.Lv, 2)} m × ${ptPulg(p)}: cumple 2 m y ${v.txt}.`,
      `La varilla de ${v.n} debe tener al menos 2 m de longitud y ${v.txt} de diámetro.`
    );
  }
  if (t === "var")
    si(
      p.okP,
      "060-702(3)(d)",
      `La punta llega a ${fmt(p.prof, 2)} m, no menos de 2.5 m.`,
      `La punta llega solo a ${fmt(p.prof, 2)} m: debe alcanzar 2.5 m. Con roca a menos de 1.2 m, elija la varilla horizontal.`
    );
  if (t === "hor" && !p.roca)
    A.push([
      "warn",
      "060-702(3)(d)(ii)",
      "El CNE admite la varilla horizontal solo donde hay roca a menos de 1.2 m de profundidad: confírmelo en el terreno y márquelo en «Roca»."
    ]);
  if (t === "pla") {
    const ct = 2 * p.pa * p.pb,
      emin = p.pm === "fe" ? 6 : 1.5;
    si(
      ct >= 0.2 - 1e-9,
      "060-702(4)(a)",
      `${fmt(ct, 2)} m² de contacto con el terreno (las dos caras), no menos de 0.2 m².`,
      `Solo ${fmt(ct, 2)} m² de contacto con el terreno (las dos caras): se piden al menos 0.2 m².`
    );
    si(
      p.pe >= emin - 1e-9,
      "060-702(4)(b)",
      `Espesor de ${fmt(p.pe, 1)} mm, no menos de ${emin} mm.`,
      `Espesor de ${fmt(p.pe, 1)} mm: en ${p.pm === "fe" ? "acero" : "metal no ferroso"} se piden al menos ${emin} mm.`
    );
  }
  if (t === "zap") {
    const s43 = ptT43(amp);
    si(
      p.L >= 6 - 1e-9,
      "060-702(2)(a)",
      `${fmt(p.L, 1)} m de conductor en la zapata, no menos de 6 m.`,
      `Solo ${fmt(p.L, 1)} m de conductor: se piden al menos 6 m.`
    );
    si(
      p.S >= s43,
      "Tabla 43",
      `Conductor de ${fmt(p.S, 0)} mm², no menos de ${s43} mm².`,
      `Conductor de ${fmt(p.S, 0)} mm²: para esta acometida se piden al menos ${s43} mm².`
    );
    A.push([
      "warn",
      "060-702(2)",
      "El conductor va dentro de los 50 mm del fondo de la zapata, y la zapata en contacto directo con el terreno: coordínelo antes del vaciado."
    ]);
  }
  if (t === "con" || t === "mal")
    si(
      p.S >= Sel ? true : "warn",
      "Criterio · Tabla 17",
      `Conductor de ${fmt(p.S, 0)} mm², no menor que el de puesta a tierra (${Sel} mm²).`,
      `Conductor de ${fmt(p.S, 0)} mm², menor que el de puesta a tierra (${Sel} mm², Tabla 17): use al menos esa sección.`
    );
  if (t !== "var") {
    const regla =
      t === "zap"
        ? "060-702(2)"
        : t === "hor"
          ? "060-702(3)(d)(ii)"
          : t === "pla"
            ? "060-702(4)(c)"
            : "Criterio · 060-702";
    if (p.okP) A.push([true, regla, `Enterrado a ${fmt(p.h, 2)} m bajo el piso terminado, no menos de 0.60 m.`]);
    else if (p.roca && t !== "zap" && t !== "mal")
      A.push([
        "warn",
        "060-702(5)",
        `A ${fmt(p.h, 2)} m: con roca se permite menos de 0.60 m si se cubre con 450 mm de material granulado o 100 mm de concreto.`
      ]);
    else A.push([false, regla, `Enterrado a ${fmt(p.h, 2)} m: se piden al menos 0.60 m bajo el piso terminado.`]);
  }
  return A;
}
// Separación mínima entre electrodos (060-702(6)): 2 m o su longitud, la mayor (criterio del lado seguro)
const ptSep = p => (p.tipo ? p.sep : Math.max(2, p.Lv));
const ptSepTxt = p => fmt(ptSep(p), Number.isInteger(ptSep(p)) ? 0 : 2);
// Tubo del conductor de puesta a tierra: metálico si es de 10 mm² o menos (Regla 060-806(3)); si no, PVC (criterio)
const ptTubo = Sel => (Sel <= 10 ? "Tubería metálica eléctrica (EMT)" : "Tubo PVC");
/* Materiales del electrodo (los tipos distintos de la varilla vertical), para el metrado y la lámina IE-03:
   [[cantidad, unidad, descripción, nombre corto]…]. Zanja de 0.40 m de ancho: criterio */
const PT_ZANJA = 0.4;
function ptMateriales(r) {
  const p = r.pat,
    pz = r.c.pozo,
    n = p.nVar,
    trat = p.fr < 1,
    zanja =
      p.tipo === "con"
        ? p.L
        : p.tipo === "hor"
          ? n * p.Lv + (n - 1) * Math.max(0, p.sep - p.Lv)
          : p.tipo === "mal"
            ? p.Lc
            : 0,
    M = [
      [
        pz.cond + (n > 1 ? (n - 1) * p.sep : 0),
        "m",
        `Conductor de puesta a tierra de cobre de ${r.Selec} mm²`,
        "Conductor"
      ]
    ];
  if (p.tipo === "hor")
    M.push([n, "Und.", `Varilla de ${varillaDe(p).n} Ø ${ptPulg(p)} × ${fmt(p.Lv, 2)} m`, "Varilla"]);
  if (p.tipo === "con" || p.tipo === "zap")
    M.push([p.L, "m", `Conductor de cobre desnudo de ${fmt(p.S, 0)} mm² (electrodo)`, "Electrodo"]);
  if (p.tipo === "pla")
    M.push([
      n,
      "Und.",
      `Placa de ${p.pm === "fe" ? "acero" : "cobre"} de ${fmt(p.pa, 2)} × ${fmt(p.pb, 2)} m × ${fmt(p.pe, 1)} mm`,
      "Placa"
    ]);
  if (p.tipo === "mal") {
    M.push([p.Lc, "m", `Conductor de cobre desnudo de ${fmt(p.S, 0)} mm² (malla)`, "Malla"]);
    M.push([p.nx * p.ny, "Und.", "Soldadura exotérmica en los cruces", "Cruces"]);
    if (p.mv) M.push([p.mv, "Und.", `Varilla de ${varillaDe(p).n} Ø ${ptPulg(p)} × ${fmt(p.Lv, 2)} m`, "Varillas"]);
  }
  M.push([n, "Und.", "Conexión del conductor al electrodo: grapa empernada o soldadura exotérmica", "Conexión"]);
  if (zanja > 0)
    M.push([
      zanja * PT_ZANJA * p.h,
      "m³",
      `Zanja de ${fmt(PT_ZANJA, 2)} m de ancho: excavación y relleno compactado`,
      "Zanja"
    ]);
  if (trat) M.push([n, "Glb.", "Tratamiento del suelo (bentonita o gel)", "Tratamiento"]);
  M.push([n, "Und.", "Caja de registro de concreto con tapa", "Caja"]);
  if (pz.pvc) M.push([pz.pvc, "m", `${ptTubo(r.Selec)} de protección del conductor`, "Tubo"]);
  return M.filter(m => m[0] > 0);
}
