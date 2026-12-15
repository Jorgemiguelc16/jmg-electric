/* DETALLE DEL ELECTRODO DE PUESTA A TIERRA
   tierraCorte(): corte del terreno con el electrodo elegido (varilla vertical u horizontal, conductor en zanja, placa,
   conductor en la zapata o malla) y sus medidas. Lo usan la ventana Puesta a tierra y la lámina IE-03.
   detalleTierra(): el detalle completo de la lámina IE-03 (corte, datos del cálculo y cuadro de materiales) para los
   tipos distintos de la varilla vertical; el pozo con varilla conserva su propio detalle (js/planos/detalles.js).
   Solo usa líneas, rectángulos, círculos, polígonos y textos, que el DXF conserva. Dibujo sin escala. */
function tierraCorte(o, p, x, y, w, h) {
  const { L, T, R, C, TRI } = trazos(o),
    { INK, NAVY, CU, GR } = PAL,
    t = p.tipo || "var",
    TIE = "#8a6a4a",
    CON = "#c9ced5",
    yG = y + 30,
    yF = y + h,
    // Profundidad que muestra el corte (m) y escala vertical
    D =
      t === "var"
        ? Math.max(2.7, p.cab + p.Lv) + 0.35
        : t === "pla"
          ? p.h + p.pb + 0.35
          : t === "mal" && p.mv
            ? p.h + p.Lv + 0.35
            : Math.max(p.h + 0.5, p.roca ? 1.5 : 1.1),
    k = (yF - yG) / D,
    Y = m => yG + m * k;
  const cotaV = (cx, a, b, s) => {
      L(cx, a, cx, b, 0.7, GR);
      [a, b].forEach(q => L(cx - 3, q + 3, cx + 3, q - 3, 0.9, GR));
      o.push(
        `<text x="${px2(cx - 4)}" y="${px2((a + b) / 2)}" font-size="8" font-weight="700" text-anchor="middle" fill="${INK}" transform="rotate(-90 ${px2(cx - 4)} ${px2((a + b) / 2)})">${esc(s)}</text>`
      );
    },
    cotaH = (cy, a, b, s) => {
      L(a, cy, b, cy, 0.7, GR);
      [a, b].forEach(q => L(q - 3, cy + 3, q + 3, cy - 3, 0.9, GR));
      T((a + b) / 2, cy - 4, s, { s: 8, b: 1, a: "middle" });
    };
  // La malla: su planta a la izquierda y el corte a la derecha
  let x0 = x,
    x1 = x + w;
  if (t === "mal") {
    const lado = Math.min(w * 0.4, h - 44),
      e = lado / Math.max(p.ma, p.mb),
      gw = p.ma * e,
      gh = p.mb * e,
      gx = x + 26,
      gy = y + 22,
      nx = Math.min(p.nx, 41),
      ny = Math.min(p.ny, 41);
    T(gx + gw / 2, y + 10, "PLANTA", { s: 7.4, b: 1, a: "middle", f: NAVY });
    R(gx - 6, gy - 6, gw + 12, gh + 12, { fi: "#f4efe7", st: "" });
    for (let i = 0; i < nx; i++) L(gx + (gw * i) / (nx - 1), gy, gx + (gw * i) / (nx - 1), gy + gh, 1.3, CU);
    for (let i = 0; i < ny; i++) L(gx, gy + (gh * i) / (ny - 1), gx + gw, gy + (gh * i) / (ny - 1), 1.3, CU);
    // Varillas: en las esquinas y, si hay más, repartidas en el borde
    for (let i = 0; i < Math.min(p.mv, 60); i++) {
      const s = (((i / p.mv) * 4) % 4) + 1e-9,
        f = s % 1,
        [vx, vy] = s < 1 ? [f, 0] : s < 2 ? [1, f] : s < 3 ? [1 - f, 1] : [0, 1 - f];
      C(gx + vx * gw, gy + vy * gh, 3.2, { fi: "#fff", st: CU, sw: 1.6 });
    }
    cotaH(gy + gh + 17, gx, gx + gw, `${fmt(p.ma, 1)} m`);
    cotaV(gx - 12, gy, gy + gh, `${fmt(p.mb, 1)} m`);
    x0 = x + w * 0.5;
    T((x0 + x1) / 2, y + 10, "CORTE", { s: 7.4, b: 1, a: "middle", f: NAVY });
  }
  const W = x1 - x0;
  // Terreno, con su achurado en la superficie, y la roca si la hay
  R(x0, yG, W, yF - yG, { fi: "#f4efe7", st: "" });
  if (p.roca && (t === "hor" || t === "con" || t === "pla") && Y(1.2) < yF) {
    R(x0, Y(1.2), W, yF - Y(1.2), { fi: "#dcdfe3", st: "" });
    L(x0, Y(1.2), x1, Y(1.2), 0.8, "#7d8794", "5 3");
    for (let a = x0 + 14; a < x1 - 8; a += 22) TRI(a, Y(1.2) + 12, a + 8, Y(1.2) + 9, a + 5, Y(1.2) + 17, "#aab1b9");
    T(x1 - 8, yF - 5, "Roca (a menos de 1.2 m)", { s: 7, a: "end", f: GR });
  }
  L(x0, yG, x1, yG, 1.6);
  for (let a = x0 + 8; a < x1; a += 10) L(a, yG + 2, a - 7, yG + 9, 0.6, TIE);
  T(x0 + 4, yG - 5, "Nivel del piso", { s: 7, f: GR });
  // Caja de registro sobre el punto de conexión y conductor hacia el tablero
  const caja = cx => {
      R(cx - 15, yG, 30, 24, { fi: "#fbfcfd", st: INK, sw: 1 });
      R(cx - 18, yG - 6, 36, 6, { fi: "#aeb6c0", st: INK, sw: 1 });
      L(cx + 15, yG + 12, x1 - 4, yG + 12, 1.4, CU);
      T(x1 - 6, yG - 5, "Al tablero →", { s: 7, a: "end", f: GR });
    },
    baja = (cx, yb) => {
      L(cx, yG + 12, cx, yb, 1.4, CU);
      L(cx, yG + 12, cx + 15, yG + 12, 1.4, CU);
    },
    varilla = (cx, ya, yb) => {
      R(cx - 2.6, ya, 5.2, yb - ya, { fi: CU, st: "#6f3f16", sw: 0.6 });
      TRI(cx - 2.6, yb, cx + 2.6, yb, cx, yb + 7, CU);
    },
    zanja = (a, b) => R(a, yG + 1, b - a, Y(p.h) + 6 - yG, { fi: "#e6dccb", st: TIE, sw: 0.6 }),
    xc = x0 + W * 0.42;
  if (t === "var") {
    const n = Math.min(p.nVar, 3),
      dx = W * 0.22,
      xa = xc - ((n - 1) * dx) / 2;
    for (let i = 0; i < n; i++) {
      const cx = xa + i * dx;
      R(cx - 22, yG + 1, 44, Math.min(yF - yG - 4, (p.cab + p.Lv + 0.15) * k), { fi: "#e6dccb", st: TIE, sw: 0.6 });
      varilla(cx, Y(p.cab), Y(p.cab + p.Lv) - 7);
    }
    if (n > 1) {
      L(xa, Y(p.cab) + 3, xa + (n - 1) * dx, Y(p.cab) + 3, 1.4, CU);
      cotaH(yF - 4, xa, xa + dx, `≥ ${ptSepTxt(p)} m`);
    }
    caja(xa + (n - 1) * dx);
    baja(xa + (n - 1) * dx, Y(p.cab) + 2);
    cotaV(xa - 34, Y(p.cab), Y(p.cab + p.Lv), `Varilla ${fmt(p.Lv, 2)} m`);
    cotaV(xa - 52, yG, Y(p.cab + p.Lv), `Profundidad ${fmt(p.prof, 2)} m`);
  } else if (t === "hor") {
    const n = Math.min(p.nVar, 2),
      l = W * (n > 1 ? 0.3 : 0.5),
      xa = x0 + 52,
      ye = Y(p.h);
    zanja(xa - 10, xa + l * n + (n - 1) * 20 + 10);
    for (let i = 0; i < n; i++) {
      const a = xa + i * (l + 20);
      R(a, ye - 2.6, l, 5.2, { fi: CU, st: "#6f3f16", sw: 0.6 });
    }
    if (n > 1) L(xa + l, ye, xa + l + 20, ye, 1.4, CU);
    const fin = xa + l * n + (n - 1) * 20;
    caja(fin - 8);
    baja(fin - 8, ye);
    cotaH(ye + 20, xa, xa + l, `Varilla ${fmt(p.Lv, 2)} m`);
    cotaV(xa - 20, yG, ye, `${fmt(p.h, 2)} m`);
  } else if (t === "con") {
    const xa = x0 + 52,
      xb = x1 - 60,
      ye = Y(p.h);
    zanja(xa - 10, xb + 10);
    L(xa, ye, xb, ye, 3, CU);
    caja(xb - 8);
    baja(xb - 8, ye);
    cotaH(ye + 20, xa, xb, `Cobre desnudo ${fmt(p.S, 0)} mm² · ${fmt(p.L, 1)} m`);
    cotaV(xa - 20, yG, ye, `${fmt(p.h, 2)} m`);
  } else if (t === "pla") {
    const n = Math.min(p.nVar, 2),
      ah = p.pb * k,
      aw = Math.min(W * 0.26, p.pa * k),
      xa = x0 + 62,
      sep = aw + 46;
    for (let i = 0; i < n; i++) {
      const a = xa + i * sep;
      R(a - 12, yG + 1, aw + 24, Y(p.h + p.pb) + 8 - yG, { fi: "#e6dccb", st: TIE, sw: 0.6 });
      R(a, Y(p.h), aw, ah, { fi: p.pm === "fe" ? "#98a2ad" : CU, st: INK, sw: 0.9 });
    }
    const c = xa + (n - 1) * sep + aw / 2;
    if (n > 1) {
      L(xa + aw / 2, yG + 18, c, yG + 18, 1.4, CU);
      L(xa + aw / 2, yG + 18, xa + aw / 2, Y(p.h), 1.4, CU);
    }
    caja(c);
    baja(c, Y(p.h) + 2);
    cotaV(xa - 24, yG, Y(p.h), `${fmt(p.h, 2)} m`);
    cotaV(xa - 24, Y(p.h), Y(p.h + p.pb), `${fmt(p.pb, 2)} m`);
    cotaH(Y(p.h + p.pb) + 24, xa, xa + aw, `${fmt(p.pa, 2)} m`);
  } else if (t === "zap") {
    const xa = x0 + 52,
      zw = W * 0.5,
      yb = Y(p.h) + 5,
      zh = Math.min(44, (yb - yG) * 0.5),
      cw = 30,
      c = xa + zw / 2;
    R(c - cw / 2, yG - 22, cw, yb - zh - yG + 22, { fi: CON, st: INK, sw: 1 });
    R(xa, yb - zh, zw, zh, { fi: CON, st: INK, sw: 1.1 });
    for (let i = 0; i < 14; i++)
      TRI(
        xa + 8 + i * (zw / 15),
        yb - zh + 8 + (i % 3) * 6,
        xa + 11 + i * (zw / 15),
        yb - zh + 9 + (i % 3) * 6,
        xa + 9 + i * (zw / 15),
        yb - zh + 11 + (i % 3) * 6,
        "#7d8794"
      );
    L(xa + 7, yb - 5, xa + zw - 7, yb - 5, 2.6, CU);
    const s = xa + zw + 34;
    L(xa + zw - 7, yb - 5, s, yb - 5, 1.4, CU);
    caja(s);
    baja(s, yb - 5);
    cotaV(xa - 20, yG, yb, `${fmt(p.h, 2)} m`);
    cotaH(Math.min(yF - 2, yb + 17), xa + 7, xa + zw - 7, `${fmt(p.L, 1)} m de cobre desnudo ${fmt(p.S, 0)} mm²`);
    T(x1 - 6, yG + 40, "A 50 mm o menos", { s: 7, a: "end", f: GR });
    T(x1 - 6, yG + 49, "del fondo", { s: 7, a: "end", f: GR });
  } else {
    const xa = x0 + 34,
      xb = x1 - 34,
      ye = Y(p.h);
    L(xa, ye, xb, ye, 2.6, CU);
    if (p.mv) [xa, xb].forEach(a => varilla(a, ye, Y(p.h + p.Lv) - 7));
    caja((xa + xb) / 2);
    baja((xa + xb) / 2, ye);
    cotaV(xa - 14, yG, ye, `${fmt(p.h, 2)} m`);
    if (p.mv) cotaV(xa - 14, ye, Y(p.h + p.Lv), `Varilla ${fmt(p.Lv, 2)} m`);
  }
}
// Dibujo suelto del electrodo, para la ventana Puesta a tierra
function tierraSvg(p, W = 460, H = 270) {
  const o = [];
  tierraCorte(o, p, 12, 10, W - 24, H - 26);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" font-family="Arial, Helvetica, sans-serif" role="img" aria-label="${esc(PT_TIPOS[p.tipo || "var"].n)}"><rect width="${W}" height="${H}" fill="#fff"/>${o.join("")}</svg>`;
}
function detalleTierra(r, o, px, y0, pw) {
  const { T, R } = trazos(o),
    { NAVY, GR, LN } = PAL,
    p = r.pat,
    n = p.nVar,
    M = ptMateriales(r),
    hC = 300;
  R(px, y0, pw, 18, { st: "", fi: NAVY });
  T(px + pw / 2, y0 + 12.5, `DETALLE DE PUESTA A TIERRA · ${PT_TIPOS[p.tipo].n.toUpperCase()} · ESCALA S/E`, {
    s: 8.5,
    b: 1,
    a: "middle",
    f: "#fff"
  });
  tierraCorte(o, p, px + 6, y0 + 26, pw - 166, hC);
  const dx = px + pw - 150;
  R(dx, y0 + 34, 150, 95, { st: LN, fi: "#f3f6f9", sw: 0.8 });
  T(dx + 8, y0 + 48, "DATOS DEL CÁLCULO", { s: 6.8, b: 1, f: NAVY });
  [
    `Resistividad: ${fmt(p.rho, 0)} Ω·m`,
    `Factor de tratamiento: ${fmt(p.fr, 2)}`,
    `R de un electrodo: ${fmt(p.Rt, 2)} Ω`,
    n > 1 ? `${n} electrodos: R ≈ ${fmt(p.Rn, 2)} Ω` : `Electrodos: 1`,
    n > 1 ? `Separación mínima: ${fmt(p.sep, 2)} m` : `Profundidad: ${fmt(p.h, 2)} m`,
    `Reglas ${PT_TIPOS[p.tipo].regla.split("(")[0]} y 060-712`
  ].forEach((s, i) => T(dx + 8, y0 + 62 + i * 11, s, { s: 7.2 }));
  let my = y0 + 26 + hC + 22;
  my += cuadroSvg(o, px, my, {
    tit: "CUADRO DE MATERIALES DE LA PUESTA A TIERRA",
    cols: [
      { t: "ÍTEM", w: 38, a: "middle" },
      { t: "CANT.", w: 50, a: "end" },
      { t: "UND.", w: 42, a: "middle" },
      { t: "DESCRIPCIÓN", w: pw - 130, a: "start" }
    ],
    filas: M.map(([q, u, d], i) => [
      { t: String(i + 1), b: 1, f: NAVY },
      { t: fmt(q, Number.isInteger(+q.toFixed(2)) ? 0 : 1), b: 1 },
      { t: u, f: GR },
      d
    ]),
    rh: 15,
    s: 7.4
  });
  return {
    my,
    notas: [
      `Electrodo: ${ptDesc(p)}${n > 1 ? `; ${n} electrodos separados al menos ${fmt(p.sep, 2)} m (Regla 060-702(6))` : ""} (Regla ${PT_TIPOS[p.tipo].regla}). Conductor de puesta a tierra de ${r.Selec} mm² según la Tabla 17; resistencia no mayor de 25 Ω (Regla 060-712).`,
      `Resistencia estimada con la fórmula de ${p.tipo === "mal" ? "Sverak (IEEE Std 80)" : "Dwight (IEEE Std 142)"}: criterio de cálculo, el CNE no la fija. Confírmela midiendo en obra.`,
      p.fr < 1
        ? "Relleno compactado por capas, con el tratamiento del suelo (bentonita o gel) del factor indicado."
        : "Sin tratamiento del suelo (factor 1)."
    ]
  };
}
