/* DETALLE DEL ELECTRODO DE PUESTA A TIERRA
   tierraCorte(): corte del terreno con el electrodo elegido (varilla horizontal, conductor en zanja, placa, conductor
   en la zapata o malla), con sus cotas, la numeración del cuadro de materiales y la conexión ampliada. Es el mismo
   dibujo en la ventana Puesta a tierra (tierraSvg) y en la lámina IE-03 (detalleTierra). El pozo con varilla vertical
   tiene el suyo: pozoCorte(), en js/planos/detalles.js.
   Solo usa líneas, rectángulos, círculos, elipses, polígonos y textos, que el DXF conserva. Dibujo sin escala. */
const TI_COL = { tie: "#8a6a4a", con: "#c9ced5", rel: "#f4efe7", gel: "#dfe5e0", bro: "#b8894a", roc: "#dcdfe3" };
// Piezas que se repiten en los cortes; M: materiales del electrodo (ptMateriales), para la numeración
function tierraPiezas(o, M) {
  const { L, T, R, C, TRI } = trazos(o),
    { INK, NAVY, CU, GR } = PAL;
  let sd = 11;
  // Azar repetible: el mismo dibujo siempre
  const rnd = () => (sd = (sd * 9301 + 49297) % 233280) / 233280;
  const raya = (x, y) => L(x, y, x - 7, y + 7, 0.6, TI_COL.tie);
  const P = {
    // Nivel del terreno de a a b, con su rayado; sin él en los huecos [[desde, hasta]…]
    suelo(a, b, y, huecos = []) {
      L(a, y, b, y, 1.6);
      for (let x = a + 8; x < b; x += 10)
        if (!huecos.some(([p, q]) => x > p - 1 && x - 7 < q + 1)) {
          raya(x, y + 2);
          if ((x - a) % 30 < 10) C(x - 2, y + 13, 0.7, { fi: TI_COL.tie, st: "" });
        }
    },
    // Terreno natural a los costados (xa, xb) y debajo (yb) de una excavación desde ya
    contorno(xa, xb, ya, yb) {
      for (let y = ya + 16; y < yb - 2; y += 13) {
        raya(xa - 4, y);
        raya(xb + 12, y);
      }
      for (let x = xa + 6; x < xb + 6; x += 11) raya(x, yb + 3);
    },
    // Excavación con su relleno punteado
    relleno(xa, xb, ya, yb) {
      R(xa, ya, xb - xa, yb - ya, { fi: TI_COL.rel, st: "" });
      const n = Math.min(170, ((xb - xa) * (yb - ya)) / 150);
      for (let i = 0; i < n; i++)
        C(xa + 3 + rnd() * (xb - xa - 6), ya + 3 + rnd() * (yb - ya - 6), 0.5 + rnd() * 0.4, { fi: "#6b5a48", st: "" });
      L(xa, ya, xa, yb, 1.2);
      L(xb, ya, xb, yb, 1.2);
      L(xa, yb, xb, yb, 1.2);
    },
    // Suelo tratado alrededor del electrodo
    tratado(x, y, w, h) {
      R(x, y, w, h, { fi: TI_COL.gel, st: GR, sw: 0.5 });
      for (let i = 0; i < (w * h) / 55; i++)
        C(x + 3 + rnd() * (w - 6), y + 2 + rnd() * (h - 4), 0.8, { fi: "#fff", st: GR, sw: 0.35 });
    },
    agregado(x, y, w, h, n) {
      for (let i = 0; i < n; i++) {
        const a = x + 2 + rnd() * (w - 6),
          b = y + 2 + rnd() * (h - 6);
        TRI(a, b, a + 2.4, b + 1, a + 0.8, b + 2.6, "#7d8794");
      }
    },
    roca(a, b, y, h) {
      R(a, y, b - a, h, { fi: TI_COL.roc, st: "" });
      L(a, y, b, y, 0.9, "#7d8794", "5 3");
      for (let x = a + 12; x < b - 100; x += 19)
        TRI(x, y + 8 + (x % 3) * 3, x + 9, y + 6, x + 5, y + 14 + (x % 2) * 3, "#aab1b9");
      T(b - 4, y + h - 5, "Roca, a menos de 1.2 m", { s: 7, a: "end", f: GR });
    },
    // Caja de registro de concreto con su tapa, centrada en cx
    caja(cx, y) {
      R(cx - 24, y, 48, 32, { fi: "#fbfcfd", st: "" });
      [cx - 30, cx + 24].forEach(a => {
        R(a, y, 6, 32, { fi: TI_COL.con, st: INK, sw: 0.9 });
        P.agregado(a - 1, y, 7, 32, 4);
      });
      R(cx - 33, y - 6, 66, 6, { fi: "#aeb6c0", st: INK, sw: 1 });
      R(cx - 8, y - 8.6, 16, 2.6, { fi: "#5a6470", st: "" });
    },
    // Del tubo del tablero a la caja, y baja hasta el electrodo
    bajada(cx, y, x1, yb) {
      R(cx + 20, y + 11, x1 - cx - 20, 7, { fi: "#e9edf1", st: GR, sw: 0.8 });
      L(cx + 7, y + 14.5, x1, y + 14.5, 1.5, CU);
      L(cx, y + 21, cx + 7, y + 14.5, 1.5, CU);
      L(cx, y + 21, cx, yb, 1.5, CU);
      T(x1 + 4, y + 17, "Al tablero", { s: 7.2, f: GR });
    },
    varillaH(a, b, y) {
      R(a, y - 3, b - a, 6, { fi: CU, st: "#6f3f16", sw: 0.6 });
      R(a + 2, y - 1.8, b - a - 4, 1.1, { fi: "#e0a86e", st: "" });
      TRI(a, y - 3, a, y + 3, a - 7, y, CU);
    },
    varillaV(x, a, b) {
      R(x - 2.6, a, 5.2, b - a - 6, { fi: CU, st: "#6f3f16", sw: 0.6 });
      R(x - 1.3, a + 2, 1, b - a - 10, { fi: "#e0a86e", st: "" });
      TRI(x - 2.6, b - 6, x + 2.6, b - 6, x, b, CU);
    },
    // Cable desnudo, con las rayas de sus hilos
    cable(a, b, y, g = 3.6) {
      R(a, y - g / 2, b - a, g, { fi: CU, st: "#6f3f16", sw: 0.4 });
      for (let x = a + 4; x < b - 2; x += 5) L(x, y + g / 2, x + 2.4, y - g / 2, 0.5, "#6f3f16");
    },
    conector(x, y) {
      R(x - 6, y - 5.5, 12, 11, { fi: TI_COL.bro, st: INK, sw: 0.9 });
      R(x + 6, y - 2.2, 4.4, 4.4, { fi: "#7a5a2e", st: INK, sw: 0.6 });
    },
    cotaV(x, a, b, s) {
      L(x, a, x, b, 0.7, GR);
      [a, b].forEach(q => L(x - 3, q + 3, x + 3, q - 3, 0.9, GR));
      const yt = (a + b) / 2;
      o.push(
        `<text x="${px2(x - 4)}" y="${px2(yt)}" font-size="7.4" font-weight="700" text-anchor="middle" fill="${INK}" transform="rotate(-90 ${px2(x - 4)} ${px2(yt)})">${esc(s)}</text>`
      );
    },
    cotaH(y, a, b, s) {
      L(a, y, b, y, 0.7, GR);
      [a, b].forEach(q => L(q - 3, y + 3, q + 3, y - 3, 0.9, GR));
      T((a + b) / 2, y - 4, s, { s: 7.4, b: 1, a: "middle" });
    },
    // Número del cuadro de materiales con su nombre corto, en (x, y), señalando (tx, ty)
    globo(nom, x, y, tx, ty) {
      const i = M.findIndex(m => m[3] === nom);
      if (i < 0) return;
      L(x, y, tx, ty, 0.6, GR);
      C(x, y, 7, { fi: "#fff", st: NAVY, sw: 1 });
      T(x, y + 2.7, String(i + 1), { s: 7.5, b: 1, a: "middle", f: NAVY });
      T(x + 10, y + 2.7, nom, { s: 6.8, f: GR });
    },
    titulo: (x, y, s) => T(x, y, s, { s: 7, b: 1, f: NAVY }),
    // Señala una parte de una sección con su nombre al costado
    nombre(x, y, tx, ty, s) {
      L(x - 3, y - 2.4, tx, ty, 0.6, GR);
      T(x, y, s, { s: 6.8, f: GR });
    }
  };
  return P;
}
/* Detalle A: la conexión ampliada en un círculo de radio r. (xm, ym): su lugar en el corte, marcado con la letra A */
function tierraConexion(o, p, ax, ay, r, xm, ym) {
  const { L, T, R, C } = trazos(o),
    { INK, NAVY, CU, GR } = PAL,
    letra = (l, x, y, tx, ty) => {
      L(x, y, tx, ty, 0.6, GR);
      C(tx, ty, 5.5, { fi: "#fff", st: NAVY, sw: 0.9 });
      T(tx, ty + 2.6, l, { s: 7, b: 1, a: "middle", f: NAVY });
    },
    elip = (x, y, rx, ry, fi) =>
      o.push(
        `<ellipse cx="${px2(x)}" cy="${px2(y)}" rx="${rx}" ry="${ry}" fill="${fi}" stroke="${INK}" stroke-width="0.8"/>`
      ),
    hilos = (a, b, ya, yb, paso, vert) => {
      if (vert) for (let y = ya + 3; y < yb - 2; y += paso) L(a, y + 2.5, b, y, 0.5, "#6f3f16");
      else for (let x = a + 3; x < b - 3; x += paso) L(x, yb, x + 3.5, ya, 0.5, "#6f3f16");
    };
  o.push(
    `<circle cx="${px2(xm)}" cy="${px2(ym)}" r="12" fill="none" stroke="${NAVY}" stroke-width="0.8" stroke-dasharray="3 2"/>`
  );
  T(xm - 14, ym - 8, "A", { s: 8, b: 1, a: "end", f: NAVY });
  C(ax, ay, r, { fi: "#fbfcfd", st: NAVY, sw: 1 });
  T(ax, ay - r - 6, "DETALLE A · CONEXIÓN", { s: 7, b: 1, a: "middle", f: NAVY });
  if (p.tipo === "pla") {
    R(ax - 30, ay + 2, 60, 34, { fi: p.pm === "fe" ? "#98a2ad" : CU, st: INK, sw: 0.9 });
    R(ax - 4, ay - 42, 8, 34, { fi: "#d08a4a", st: "#6f3f16", sw: 0.6 });
    hilos(ax - 4, ax + 4, ay - 42, ay - 8, 5, true);
    R(ax - 9, ay - 12, 18, 30, { fi: TI_COL.bro, st: INK, sw: 0.9 });
    C(ax, ay + 9, 4.4, { fi: "#7a5a2e", st: INK, sw: 0.8 });
    C(ax, ay + 9, 1.8, { fi: "#d7ae6e", st: INK, sw: 0.5 });
  } else {
    const var_ = p.tipo === "hor",
      g = var_ ? 14 : 9;
    R(ax - 42, ay + 6, 84, g, { fi: CU, st: "#6f3f16", sw: 0.7 });
    if (var_) R(ax - 40, ay + 8.5, 80, 2.2, { fi: "#e0a86e", st: "" });
    else hilos(ax - 42, ax + 42, ay + 6, ay + 6 + g, 6, false);
    R(ax - 4, ay - 42, 8, 46, { fi: "#d08a4a", st: "#6f3f16", sw: 0.6 });
    hilos(ax - 4, ax + 4, ay - 42, ay, 5, true);
    if (var_) {
      R(ax - 13, ay, 26, 26, { fi: TI_COL.bro, st: INK, sw: 0.9 });
      elip(ax, ay, 13, 3.2, "#d7ae6e");
      R(ax + 13, ay + 8, 9, 9, { fi: "#7a5a2e", st: INK, sw: 0.8 });
    } else {
      elip(ax, ay + 10, 15, 11, TI_COL.bro);
      elip(ax, ay + 2, 8, 3, "#d7ae6e");
    }
  }
  letra("A", ax + 4, ay - 26, ax + 26, ay - 30);
  letra("B", ax - 10, ay + 4, ax - 34, ay - 14);
  letra("C", ax - 26, ay + (p.tipo === "pla" ? 28 : 12), ax - 24, ay + 40);
  [
    "A  Conductor de puesta a tierra",
    `B  ${p.tipo === "pla" ? "Terminal empernado o soldado" : p.tipo === "hor" ? "Grapa empernada o soldadura" : "Soldadura exotérmica o grapa"}`,
    `C  ${{ hor: "Varilla", pla: "Placa", mal: "Conductor de la malla" }[p.tipo] || "Cobre desnudo del electrodo"}`
  ].forEach((t, i) => T(ax - 56, ay + r + 12 + i * 10, t, { s: 6.8, f: GR }));
}
/* Corte completo en el recuadro x, y de ancho w y 300 de alto: el corte a la izquierda y, en los 150 de la derecha, la
   conexión ampliada (arriba queda el lugar de los datos del cálculo) */
function tierraCorte(o, r, x, y, w) {
  const { L, T, R, C } = trazos(o),
    { INK, CU, GR } = PAL,
    p = r.pat,
    t = p.tipo,
    P = tierraPiezas(o, ptMateriales(r)),
    W = w - 158,
    yG = y + 34,
    // Columna de los números, y fin del tubo hacia el tablero
    bx = x + W - 84,
    x1 = x + W - 44;
  T(x, yG - 5, "Nivel del piso", { s: 6.8, f: GR });
  let con;
  if (t === "hor" || t === "con") {
    // Zanja a lo largo
    const xa = x + 50,
      xc = x + W - 154,
      xb = xc + 38,
      ye = yG + 92,
      yb = ye + 13,
      n = t === "hor" ? Math.min(p.nVar, 2) : 1;
    if (p.roca) P.roca(x, x + W, yb + 30, 26);
    P.suelo(x, x + W, yG, [[xa, xb]]);
    P.relleno(xa, xb, yG + 1, yb);
    P.contorno(xa, xb, yG, yb);
    if (p.fr < 1) P.tratado(xa + 1, ye - 11, xb - xa - 2, 23);
    const a = xa + 14,
      b = xb - 10,
      l = (b - a - (n - 1) * 20) / n;
    if (t === "con") P.cable(a, b, ye);
    else
      for (let i = 0; i < n; i++) {
        const q = a + i * (l + 20);
        if (i) P.cable(q - 22, q + 4, ye, 2.4);
        P.varillaH(q, q + l, ye);
      }
    P.caja(xc, yG);
    P.bajada(xc, yG, x1, ye);
    P.conector(xc, ye);
    P.cotaV(xa - 20, yG, ye, `${fmt(p.h, 2)} m`);
    if (t === "con") P.cotaH(yb + 24, a, b, `Cobre desnudo ${fmt(p.S, 0)} mm² · ${fmt(p.L, 1)} m`);
    else P.cotaH(yb + 24, a, a + l, `Varilla ${fmt(p.Lv, 2)} m`);
    if (n > 1) T(b, yb + 20, `${p.nVar} varillas en línea`, { s: 6.8, a: "end", f: GR });
    P.globo("Zanja", xa + 18, yG - 20, xa + 34, yG + 34);
    P.globo("Caja", xc - 66, yG - 20, xc - 26, yG - 4);
    P.globo("Tubo", bx, yG + 36, bx - 10, yG + 18);
    P.globo("Conductor", bx, yG + 55, xc, yG + 52);
    P.globo("Conexión", bx, yG + 74, xc + 7, ye - 2);
    P.globo(t === "hor" ? "Varilla" : "Electrodo", bx, yG + 93, xb - 14, ye + 1);
    P.globo("Tratamiento", bx, yG + 112, xb - 20, ye + 8);
    con = [xc, ye];
    // Sección de la zanja
    const sx = x + 50,
      sg = y + 226,
      sb = sg + 50,
      se = sb - 9,
      cx = sx + 26;
    P.titulo(x, sg - 12, "SECCIÓN DE LA ZANJA");
    P.suelo(x, sx + 84, sg, [[sx, sx + 52]]);
    P.relleno(sx, sx + 52, sg + 1, sb);
    P.contorno(sx, sx + 52, sg - 4, sb);
    if (p.fr < 1) P.tratado(sx + 1, se - 10, 50, 18);
    C(cx, se, 3.4, { fi: CU, st: "#6f3f16", sw: 0.8 });
    P.cotaV(sx - 18, sg, se, `${fmt(p.h, 2)} m`);
    P.cotaH(sb + 19, sx, sx + 52, `${fmt(PT_ZANJA, 2)} m`);
    P.nombre(sx + 100, sg + 14, sx + 38, sg + 16, "Relleno compactado por capas");
    if (p.fr < 1) P.nombre(sx + 100, sg + 30, sx + 44, se - 3, "Suelo tratado (bentonita o gel)");
    P.nombre(sx + 100, sg + 46, cx + 3, se, t === "hor" ? `Varilla de ${varillaDe(p).n}` : "Cobre desnudo");
  } else if (t === "pla") {
    const n = Math.min(p.nVar, 2),
      yp = yG + 84,
      ah = 88,
      aw = Math.max(34, Math.min(n > 1 ? 62 : 110, (ah * p.pa) / p.pb)),
      yb = yp + ah + 12,
      xa = x + 62,
      paso = aw + 46,
      ult = xa + 14 + (n - 1) * paso,
      xc = ult + aw / 2;
    if (p.roca) P.roca(x, x + W, yb + 30, 26);
    P.suelo(
      x,
      x + W,
      yG,
      Array.from({ length: n }, (_, i) => [xa + i * paso, xa + i * paso + aw + 28])
    );
    for (let i = 0; i < n; i++) {
      const a = xa + i * paso;
      P.relleno(a, a + aw + 28, yG + 1, yb);
      if (p.fr < 1) P.tratado(a + 1, yp - 12, aw + 26, ah + 23);
    }
    P.contorno(xa, ult + aw + 14, yG, yb);
    if (n > 1) {
      L(xa + 14 + aw / 2, yG + 46, xc, yG + 46, 1.5, CU);
      L(xa + 14 + aw / 2, yG + 46, xa + 14 + aw / 2, yp, 1.5, CU);
    }
    for (let i = 0; i < n; i++) {
      const a = xa + 14 + i * paso;
      R(a, yp, aw, ah, { fi: p.pm === "fe" ? "#98a2ad" : CU, st: INK, sw: 1 });
      R(a + 3, yp + 3, 2.4, ah - 6, { fi: p.pm === "fe" ? "#c3cad2" : "#e0a86e", st: "" });
    }
    P.caja(xc, yG);
    P.bajada(xc, yG, x1, yp);
    for (let i = 0; i < n; i++) P.conector(xa + 14 + i * paso + aw / 2, yp + 4);
    P.cotaV(xa - 20, yG, yp, `${fmt(p.h, 2)} m`);
    P.cotaV(xa - 20, yp, yp + ah, `${fmt(p.pb, 2)} m`);
    P.cotaH(yb + 24, xa + 14, xa + 14 + aw, `${fmt(p.pa, 2)} m`);
    if (n > 1) T(ult + aw + 14, yb + 20, `${p.nVar} placas en línea`, { s: 6.8, a: "end", f: GR });
    P.globo("Caja", xc - 70, yG - 20, xc - 26, yG - 4);
    P.globo("Tubo", bx, yG + 36, bx - 10, yG + 18);
    P.globo("Conductor", bx, yG + 60, xc, yG + 60);
    P.globo("Conexión", bx, yG + 84, xc + 8, yp + 4);
    P.globo("Placa", bx, yG + 108, ult + aw - 8, yp + 34);
    P.globo("Tratamiento", bx, yG + 132, ult + aw + 8, yp + 62);
    con = [xc, yp + 4];
    P.titulo(x, y + 284, "PLACA VERTICAL, CON SUS DOS CARAS EN CONTACTO CON EL TERRENO");
  } else if (t === "zap") {
    const xa = x + 50,
      zw = 150,
      c = xa + zw / 2,
      yb = yG + 118,
      zh = 40,
      xc = xa + zw + 46;
    P.suelo(x, x + W, yG, [[xa - 8, xa + zw + 8]]);
    P.relleno(xa - 8, xa + zw + 8, yG + 1, yb);
    P.contorno(xa - 8, xa + zw + 8, yG, yb);
    // Columna y zapata, con su fierro
    R(c - 17, yG - 24, 34, yb - zh - yG + 24, { fi: TI_COL.con, st: INK, sw: 1 });
    R(xa, yb - zh, zw, zh, { fi: TI_COL.con, st: INK, sw: 1.1 });
    P.agregado(c - 17, yG - 24, 34, yb - zh - yG + 24, 12);
    P.agregado(xa, yb - zh, zw, zh - 12, 26);
    [c - 11, c + 11].forEach(q => L(q, yG - 24, q, yb - 13, 1, "#4b5563"));
    for (let q = yG - 16; q < yb - zh; q += 14) L(c - 11, q, c + 11, q, 0.7, "#4b5563");
    L(xa + 6, yb - 13, xa + zw - 6, yb - 13, 1, "#4b5563");
    for (let q = xa + 12; q < xa + zw - 6; q += 14) C(q, yb - 15.5, 1.5, { fi: "#4b5563", st: "" });
    P.cable(xa + 8, xa + zw - 8, yb - 5, 3.4);
    L(xa + zw - 8, yb - 5, xc, yb - 5, 1.5, CU);
    P.caja(xc, yG);
    P.bajada(xc, yG, x1, yb - 5);
    P.conector(xa + zw - 18, yb - 5);
    P.cotaV(xa - 26, yG, yb, `${fmt(p.h, 2)} m`);
    P.cotaH(yb + 24, xa + 8, xa + zw - 8, `${fmt(p.L, 1)} m de cobre desnudo ${fmt(p.S, 0)} mm²`);
    P.globo("Caja", xc - 18, yG - 22, xc - 6, yG - 5);
    P.globo("Tubo", bx, yG + 40, bx - 4, yG + 18);
    P.globo("Conductor", bx, yG + 62, xc, yG + 62);
    P.globo("Conexión", bx, yG + 84, xa + zw - 12, yb - 9);
    P.globo("Electrodo", bx, yb + 16, xa + zw - 36, yb - 4);
    con = [xa + zw - 18, yb - 5];
    // El fondo de la zapata, ampliado
    const sx = x + 50,
      sy = y + 222,
      sb = sy + 46;
    P.titulo(x, sy - 10, "FONDO DE LA ZAPATA");
    R(sx, sy, 100, 46, { fi: TI_COL.con, st: "" });
    P.agregado(sx, sy, 100, 22, 14);
    L(sx, sb, sx + 100, sb, 1.2);
    for (let q = sx + 6; q < sx + 106; q += 11) L(q, sb + 3, q - 7, sb + 10, 0.6, TI_COL.tie);
    L(sx, sy + 24, sx + 100, sy + 24, 1.8, "#4b5563");
    for (let q = sx + 14; q < sx + 96; q += 24) C(q, sy + 19.5, 3, { fi: "#4b5563", st: "" });
    C(sx + 50, sb - 12, 4, { fi: CU, st: "#6f3f16", sw: 0.8 });
    P.cotaV(sx - 12, sb - 12, sb, "");
    T(sx - 18, sb - 3, "≤ 50 mm", { s: 7.4, b: 1, a: "end" });
    P.nombre(sx + 122, sy + 14, sx + 88, sy + 20, "Fierro de la zapata");
    P.nombre(sx + 122, sy + 32, sx + 54, sb - 12, "Cobre desnudo del electrodo");
    P.nombre(sx + 122, sy + 50, sx + 94, sb + 2, "Concreto en contacto con el terreno");
  } else {
    // Malla: la planta y el corte
    const lado = 126,
      e = lado / Math.max(p.ma, p.mb),
      gw = p.ma * e,
      gh = p.mb * e,
      gx = x + 24,
      gy = yG + 8,
      nx = Math.min(p.nx, 41),
      ny = Math.min(p.ny, 41),
      x0 = x + 178,
      xm = x + W;
    o.pop(); // el «Nivel del piso» va en el corte
    P.titulo(gx - 7, yG - 22, "PLANTA");
    if (nx > 2 || ny > 2) T(gx - 7, yG - 10, `Cuadrícula de ${fmt(p.mc, 1)} m como máximo`, { s: 6.8, f: GR });
    R(gx - 7, gy - 7, gw + 14, gh + 14, { fi: TI_COL.rel, st: TI_COL.tie, sw: 0.5 });
    for (let i = 0; i < nx; i++) L(gx + (gw * i) / (nx - 1), gy, gx + (gw * i) / (nx - 1), gy + gh, 1.4, CU);
    for (let i = 0; i < ny; i++) L(gx, gy + (gh * i) / (ny - 1), gx + gw, gy + (gh * i) / (ny - 1), 1.4, CU);
    if (nx * ny <= 120)
      for (let i = 0; i < nx; i++)
        for (let j = 0; j < ny; j++)
          C(gx + (gw * i) / (nx - 1), gy + (gh * j) / (ny - 1), 1.9, { fi: TI_COL.bro, st: INK, sw: 0.4 });
    // Varillas: en las esquinas y, si hay más, repartidas en el borde
    for (let i = 0; i < Math.min(p.mv, 60); i++) {
      const s = (((i / p.mv) * 4) % 4) + 1e-9,
        f = s % 1,
        [vx, vy] = s < 1 ? [f, 0] : s < 2 ? [1, f] : s < 3 ? [1 - f, 1] : [0, 1 - f];
      C(gx + vx * gw, gy + vy * gh, 4, { fi: "#fff", st: CU, sw: 1.8 });
      C(gx + vx * gw, gy + vy * gh, 1.2, { fi: CU, st: "" });
    }
    P.cotaH(gy + gh + 22, gx, gx + gw, `${fmt(p.ma, 1)} m`);
    P.cotaV(gx - 14, gy, gy + gh, `${fmt(p.mb, 1)} m`);
    const yg = gy + gh + 44;
    P.globo("Varillas", gx + 2, yg, gx, gy + gh + 3);
    P.globo("Malla", gx + 62, yg, gx + gw * 0.36, gy + gh);
    P.globo("Cruces", gx + 112, yg, gx + gw, gy + gh - 1);
    // Corte
    const ye = yG + 74,
      yv = ye + 88,
      xa = x0 + 32,
      xb = xm - 22,
      xc = xa + 44;
    P.titulo(x0, yG - 22, "CORTE");
    T(x0, yG - 5, "Nivel del piso", { s: 6.8, f: GR });
    P.suelo(x0, xm, yG, [[xc - 30, xc + 30]]);
    P.cable(xa, xb, ye, 3.2);
    if (p.mv) [xa, xb].forEach(a => P.varillaV(a, ye, yv));
    P.caja(xc, yG);
    R(xc + 20, yG + 11, xb + 6 - xc - 20, 7, { fi: "#e9edf1", st: GR, sw: 0.8 });
    L(xc + 7, yG + 14.5, xb + 6, yG + 14.5, 1.5, CU);
    L(xc, yG + 21, xc + 7, yG + 14.5, 1.5, CU);
    L(xc, yG + 21, xc, ye, 1.5, CU);
    T(xm, yG - 5, "Al tablero →", { s: 6.8, a: "end", f: GR });
    P.conector(xc, ye);
    P.cotaV(xa - 12, yG, ye, `${fmt(p.h, 2)} m`);
    if (p.mv) P.cotaV(xa - 12, ye, yv, `Varilla ${fmt(p.Lv, 2)} m`);
    P.globo("Caja", xc - 12, yG - 22, xc - 4, yG - 5);
    P.globo("Tubo", xc + 40, yG + 36, xc + 46, yG + 18);
    P.globo("Conductor", xc + 40, yG + 55, xc, yG + 46);
    P.globo("Conexión", xc + 22, ye + 30, xc + 3, ye + 5);
    con = [xc, ye];
  }
  tierraConexion(o, p, x + w - 74, y + 200, 52, con[0], con[1]);
}
// Varios electrodos iguales: su disposición en planta, en un recuadro de 140 × 95
function tierraPlanta(o, p, x, y) {
  const { L, T, R, C } = trazos(o),
    { NAVY, CU, GR, LN } = PAL,
    k = Math.min(p.nVar, 4),
    paso = 104 / (k - 1),
    t = p.tipo || "var",
    P = tierraPiezas(o, []);
  R(x, y, 140, 95, { st: LN, fi: "#f3f6f9", sw: 0.8 });
  T(x + 8, y + 14, "DISPOSICIÓN EN PLANTA", { s: 6.8, b: 1, f: NAVY });
  L(x + 18, y + 38, x + 18 + 104, y + 38, 1.4, CU);
  for (let i = 0; i < k; i++) {
    const a = x + 18 + i * paso;
    if (t === "hor") R(a - 12, y + 35.5, 24, 5, { fi: CU, st: "#6f3f16", sw: 0.6 });
    else if (t === "pla") R(a - 9, y + 35.5, 18, 5, { fi: p.pm === "fe" ? "#98a2ad" : CU, st: "#6f3f16", sw: 0.6 });
    else {
      C(a, y + 38, 7, { fi: "#fff", st: GR, sw: 0.8 });
      C(a, y + 38, 2.6, { fi: CU, st: "#6f3f16", sw: 0.6 });
    }
  }
  P.cotaH(y + 62, x + 18, x + 18 + paso, `≥ ${ptSepTxt(p)} m`);
  T(x + 8, y + 78, `${p.nVar} electrodos iguales${p.nVar > k ? ` (se dibujan ${k})` : ""}`, { s: 7.2 });
  T(x + 8, y + 88, "Separación: Regla 060-702(6)", { s: 6.8, f: GR });
}
// Recuadro con los datos del cálculo, de 140 × 95
function tierraDatos(o, p, x, y) {
  const { T, R } = trazos(o),
    { NAVY, LN } = PAL,
    n = p.nVar;
  R(x, y, 140, 95, { st: LN, fi: "#f3f6f9", sw: 0.8 });
  T(x + 8, y + 14, "DATOS DEL CÁLCULO", { s: 6.8, b: 1, f: NAVY });
  [
    `Resistividad: ${fmt(p.rho, 0)} Ω·m`,
    `Factor de tratamiento: ${fmt(p.fr, 2)}`,
    `R de un electrodo: ${fmt(p.Rt, 2)} Ω`,
    n > 1 ? `${n} electrodos: R ≈ ${fmt(p.Rn, 2)} Ω` : `Electrodos: 1`,
    n > 1 ? `Separación mínima: ${fmt(p.sep, 2)} m` : `Profundidad: ${fmt(p.h, 2)} m`,
    `Reglas ${PT_TIPOS[p.tipo].regla.split("(")[0]} y 060-712`
  ].forEach((s, i) => T(x + 8, y + 28 + i * 11, s, { s: 7.2 }));
}
/* Dibujo suelto para la ventana Puesta a tierra: el mismo de la lámina IE-03. Con varios electrodos, su disposición en
   planta en el lugar de los datos del cálculo (la ventana los muestra al costado) */
function tierraSvg(r) {
  const o = [],
    p = r.pat,
    W = 544,
    vert = !p.tipo,
    H = vert ? 366 : 326;
  if (vert) pozoCorte(r, o, 10, 40, 524, p.nVar < 2);
  else tierraCorte(o, r, 10, 10, 524);
  if (p.nVar > 1) tierraPlanta(o, p, W - 160, vert ? 74 : 16);
  else if (!vert) tierraDatos(o, p, W - 160, 16);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" font-family="Arial, Helvetica, sans-serif" role="img" aria-label="${esc(`Detalle: ${PT_TIPOS[p.tipo || "var"].n}`)}"><rect width="${W}" height="${H}" fill="#fff"/>${o.join("")}</svg>`;
}
function detalleTierra(r, o, px, y0, pw) {
  const { T, R } = trazos(o),
    { NAVY, GR } = PAL,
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
  tierraCorte(o, r, px + 4, y0 + 24, pw - 4);
  tierraDatos(o, p, px + pw - 144, y0 + 30);
  let my = y0 + 24 + hC + 18;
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
