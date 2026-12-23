/* PUERTAS, VENTANAS Y PORTONES EN LA VISTA 3D
   Las aberturas marcadas en el plano (js/editor/ambientes/aberturas.js) abren su vano en las paredes del 3D
   (js/editor/ambientes/planta-3d.js, p3Paredes) y se dibujan como en la obra: puertas de madera con la hoja
   entreabierta, corredizas, mamparas y ventanas de aluminio con vidrio, ventanales de piso a techo y el portón de
   garaje metálico. Un clic en una de ellas abre su ficha para cambiar el tipo o las medidas. Solo muestra. */
// Aberturas de una planta, en metros de la vista (M: del dibujo a la vista): extremos y alturas sobre el piso
function abVanos(dentro, M) {
  return abLista()
    .filter(o => dentro((o.x0 + o.x1) / 2, (o.y0 + o.y1) / 2))
    .map(o => {
      const z0 = abAlf(o),
        h = abAlto(o);
      return {
        id: o.id,
        t: o.t,
        a: M(o.x0, o.y0),
        b: M(o.x1, o.y1),
        z0,
        z1: h > 0 ? z0 + h : 99,
        enc: abEnc(o),
        s: o.s,
        mat: abMat(o),
        bi: o.bi
      };
    });
}
// Una puerta del plano (arco) que ya está marcada como abertura no abre su vano dos veces
function abTapaPuerta(h) {
  return !!abHit(h, 0.3 / (EPL.f || 1));
}
/* Primer muro en el que cae cada abertura: allí se dibuja (origen en la cara del ambiente, hacia afuera n). muro:
   si está en un muro (que pone su dintel y su antepecho); h: el alto del muro, hasta donde llega lo de encima */
function abRegistrar(G, v, o, d, n, w, u0, u1, z, h, muro = true) {
  G.abVan = G.abVan || {};
  if (G.abVan[v.id]) return;
  // La hoja abre hacia −n (adentro del ambiente); con su lado elegido (v.s: +1 a la izquierda de a→b), desde la otra
  // cara si hace falta
  const l = Math.hypot(v.b[0] - v.a[0], v.b[1] - v.a[1]) || 1,
    nl = [-(v.b[1] - v.a[1]) / l, (v.b[0] - v.a[0]) / l],
    vol = (v.s === 1 || v.s === -1) && -(n[0] * nl[0] + n[1] * nl[1]) * v.s < 0;
  if (vol) {
    o = [o[0] + n[0] * w, o[1] + n[1] * w];
    n = [-n[0], -n[1]];
  }
  G.abVan[v.id] = {
    id: v.id,
    t: v.t,
    o: [o[0] + d[0] * u0, o[1] + d[1] * u0],
    d,
    n,
    w,
    mat: v.mat,
    bi: v.bi,
    L: u1 - u0,
    zb: z,
    z0: v.z0,
    z1: Math.min(v.z1, h),
    hc: h,
    enc: v.enc,
    muro
  };
}
// Las que no caen en ningún muro (sin ambientes marcados): sobre su propia línea, con el espesor del muro
function abSueltas(G, V, z, h) {
  V.forEach(v => {
    if (G.abVan && G.abVan[v.id]) return;
    const L = Math.hypot(v.b[0] - v.a[0], v.b[1] - v.a[1]);
    if (L < 0.2) return;
    const d = [(v.b[0] - v.a[0]) / L, (v.b[1] - v.a[1]) / L],
      n = [d[1], -d[0]];
    abRegistrar(G, v, [v.a[0] - (n[0] * P3_MURO) / 2, v.a[1] - (n[1] * P3_MURO) / 2], d, n, P3_MURO, 0, L, z, h, false);
  });
}
/* Lo de encima de cada abertura hasta el techo (AB_ENC), como pared del modelo (G.muros, con la normal de la abertura
   para que se quite con ella hacia la vista): sin muro a los lados, el muro de encima y el antepecho de las ventanas;
   con vidrio, el panel de la sobreluz (su marco, en abPintar). Una vez por abertura */
function abEncima(G) {
  Object.values(G.abVan || {}).forEach(A => {
    if (A.encH || A.t === "asc") return;
    A.encH = 1;
    const { o, d, n, w, L, zb } = A,
      pt = (u, s) => [o[0] + d[0] * u + n[0] * s, o[1] + d[1] * u + n[1] * s],
      // El ambiente de un lado o del otro (para su luz de noche)
      ai = [-0.4, w + 0.4]
        .map(s => pt(L / 2, s))
        .map(p => G.amb.findIndex(q => q.z === zb && dentroP(q.P, p[0], p[1])))
        .find(i => i >= 0),
      pieza = (s0, s1, z0, z1, v) =>
        G.muros.push({
          P: [pt(0, s0), pt(L, s0), pt(L, s1), pt(0, s1)],
          z0: zb + z0,
          z1: zb + z1,
          n,
          ai: ai === undefined ? -1 : ai,
          ...(v ? { v: 1 } : {})
        });
    if (!A.muro && A.z0 > 0.05) pieza(0, w, A.z0, 0);
    if (!(A.hc - A.z1 > 0.05)) return;
    if (A.enc === "vidrio") pieza(w / 2 - 0.01, w / 2 + 0.01, A.hc - 0.05, A.z1, true);
    else if (A.enc !== "nada" && !A.muro) pieza(0, w, A.hc, A.z1);
  });
}
/* Dibujo de cada abertura. En su marco: u a lo largo (0…L), s en el espesor del muro (0 cara del ambiente … w),
   z sobre el piso */
function abPintar(op, vidrio, G, oculta = () => false) {
  const C = t3rgb,
    MADERA = C("#8a5a36"),
    MARCO = C("#6e4529"),
    ALU = C("#aeb6bf"),
    VID = C("#9cc3d8"),
    METAL = C("#9aa3ab"),
    RAYA = C("#7c858e"),
    MANIJA = C("#c9ccd0"),
    ALF = C("#d9d4cb");
  Object.values(G.abVan || {}).forEach(A => {
    if (oculta(A.n)) return;
    const { o, d, n, w, L, zb } = A,
      z0 = A.z0,
      z1 = Math.max(z0 + 0.1, A.z1),
      pt = (u, s) => [o[0] + d[0] * u + n[0] * s, o[1] + d[1] * u + n[1] * s],
      caja = (u0, u1, s0, s1, a, b, col, k) =>
        op.losa([pt(u0, s0), pt(u1, s0), pt(u1, s1), pt(u0, s1)], zb + b, zb + a, col, k),
      vid = (u0, u1, s, a, b) =>
        vidrio(
          m =>
            m.cara(
              [
                [...pt(u0, s), zb + a],
                [...pt(u1, s), zb + a],
                [...pt(u1, s), zb + b],
                [...pt(u0, s), zb + b]
              ],
              VID,
              T3_MAT.vidrio
            ),
          [...pt((u0 + u1) / 2, s), zb + (a + b) / 2],
          0.3
        ),
      // Marco alrededor del vano (jambas y dintel; con piso en las ventanas)
      marco = (e, s0, s1, col, k, abajo) => {
        caja(0, e, s0, s1, z0, z1, col, k);
        caja(L - e, L, s0, s1, z0, z1, col, k);
        caja(0, L, s0, s1, z1 - e, z1, col, k);
        if (abajo) caja(0, L, s0, s1, z0, z0 + e, col, k);
      },
      // Hoja abatible: bisagra en u = ub (dir +1 abre hacia u creciente), girada ang hacia adentro del ambiente
      hoja = (ub, dir, ancho, ang, mat = "madera") => {
        const a = (ang * Math.PI) / 180,
          v = [d[0] * dir * Math.cos(a) - n[0] * Math.sin(a), d[1] * dir * Math.cos(a) - n[1] * Math.sin(a)],
          p = [-v[1], v[0]],
          H = pt(ub, 0.02),
          e = 0.04,
          Q = [
            H,
            [H[0] + v[0] * ancho, H[1] + v[1] * ancho],
            [H[0] + v[0] * ancho + p[0] * e, H[1] + v[1] * ancho + p[1] * e],
            [H[0] + p[0] * e, H[1] + p[1] * e]
          ];
        // De madera, de acero o de vidrio templado (con su canto de aluminio)
        if (mat === "vidrio") {
          const M2 = [(Q[0][0] + Q[3][0]) / 2, (Q[0][1] + Q[3][1]) / 2],
            E2 = [M2[0] + v[0] * ancho, M2[1] + v[1] * ancho];
          vidrio(
            m =>
              m.cara(
                [
                  [...M2, zb + z0 + 0.01],
                  [...E2, zb + z0 + 0.01],
                  [...E2, zb + z1 - 0.012],
                  [...M2, zb + z1 - 0.012]
                ],
                VID,
                T3_MAT.vidrio
              ),
            [(M2[0] + E2[0]) / 2, (M2[1] + E2[1]) / 2, zb + (z0 + z1) / 2],
            0.3
          );
          [0, ancho - 0.03].forEach(a0 => {
            const P0 = [H[0] + v[0] * a0, H[1] + v[1] * a0],
              q = [
                P0,
                [P0[0] + v[0] * 0.03, P0[1] + v[1] * 0.03],
                [P0[0] + v[0] * 0.03 + p[0] * e, P0[1] + v[1] * 0.03 + p[1] * e],
                [P0[0] + p[0] * e, P0[1] + p[1] * e]
              ];
            op.losa(q, zb + z1 - 0.012, zb + z0 + 0.01, ALU, T3_MAT.metal);
          });
        } else
          op.losa(
            Q,
            zb + z1 - 0.012,
            zb + z0 + 0.01,
            mat === "metal" ? METAL : MADERA,
            mat === "metal" ? T3_MAT.metal : T3_MAT.madera
          );
        // Manija a 1 m
        const M = [H[0] + v[0] * (ancho - 0.07), H[1] + v[1] * (ancho - 0.07)],
          r = 0.018;
        op.caja(
          { x0: M[0] - r, x1: M[0] + r, y0: M[1] - r, y1: M[1] + r, z0: zb + z0 + 1.02, z1: zb + z0 + 0.98 },
          MANIJA,
          T3_MAT.metal
        );
      },
      e = 0.05;
    // Puerta de ascensor (js/editor/ambientes/zonas-3d.js)
    if (A.t === "asc") return zn3PuertaAsc(caja, A, z0, z1);
    // Sobreluz de vidrio hasta arriba (abEncima): sus jambas y el travesaño de arriba, de madera o de aluminio
    if (A.enc === "vidrio" && A.hc - z1 > 0.05) {
      const [col, k] =
        (A.t === "p1" || A.t === "p2") && (A.mat || "madera") === "madera"
          ? [MARCO, T3_MAT.madera]
          : [ALU, T3_MAT.metal];
      caja(0, e, -0.01, w + 0.01, z1, A.hc, col, k);
      caja(L - e, L, -0.01, w + 0.01, z1, A.hc, col, k);
      caja(0, L, -0.01, w + 0.01, A.hc - 0.05, A.hc, col, k);
      caja(0, L, -0.01, w + 0.01, z1, z1 + 0.04, col, k);
    }
    // Vano sin puerta: solo la abertura (sin marco ni hoja)
    if (A.t === "p0") return;
    if (A.t === "p1" || A.t === "p2" || A.t === "pm") {
      const mat = A.mat || (A.t === "pm" ? "metal" : "madera");
      if (mat === "madera") marco(e, -0.01, w + 0.01, MARCO, T3_MAT.madera);
      else marco(e, -0.01, w + 0.01, mat === "metal" ? METAL : ALU, T3_MAT.metal);
      const lib = L - 2 * e;
      if (A.t === "p2") {
        hoja(e, 1, lib / 2, 40, mat);
        hoja(L - e, -1, lib / 2, 40, mat);
      } else if (A.bi) hoja(L - e, -1, lib, 55, mat);
      else hoja(e, 1, lib, 55, mat);
      return;
    }
    if (A.t === "pc") {
      marco(e, -0.01, w + 0.01, MARCO, T3_MAT.madera);
      const lib = L - 2 * e,
        ph = lib * 0.55;
      caja(e, e + ph, w * 0.22, w * 0.22 + 0.035, z0 + 0.01, z1 - e, MADERA, T3_MAT.madera);
      caja(e + lib * 0.3, e + lib * 0.3 + ph, w * 0.58, w * 0.58 + 0.035, z0 + 0.01, z1 - e, MADERA, T3_MAT.madera);
      return;
    }
    if (A.t === "pg") {
      marco(0.06, -0.01, w + 0.01, METAL, T3_MAT.metal);
      const s = w * 0.45;
      caja(0.06, L - 0.06, s, s + 0.03, z0, z1 - 0.06, METAL, T3_MAT.metal);
      for (let z = z0 + 0.3; z < z1 - 0.12; z += 0.3)
        caja(0.06, L - 0.06, s - 0.008, s + 0.038, z - 0.012, z + 0.012, RAYA, T3_MAT.metal);
      return;
    }
    // Vidrio con marco de aluminio: mampara (puerta), ventana, ventana alta y ventanal
    const s = w / 2,
      ea = 0.04,
      piso = A.t === "pv" || A.t === "vp",
      partes = Math.max(1, Math.ceil((L - 2 * ea) / (A.t === "pv" ? 1 : 1.2)));
    marco(ea, s - 0.03, s + 0.03, ALU, T3_MAT.metal, true);
    for (let j = 1; j < partes; j++) {
      const u = ea + ((L - 2 * ea) * j) / partes;
      caja(u - 0.02, u + 0.02, s - 0.03, s + 0.03, z0 + ea, z1 - ea, ALU, T3_MAT.metal);
    }
    vid(ea, L - ea, s, z0 + ea, z1 - ea);
    if (A.t === "pv") {
      const u = L / 2 - 0.08;
      caja(u - 0.015, u + 0.015, s - 0.06, s - 0.03, z0 + 0.7, z0 + 1.3, MANIJA, T3_MAT.metal);
    }
    // Alféizar de las ventanas
    if (!piso) caja(-0.03, L + 0.03, -0.035, w + 0.03, z0 - 0.03, z0, ALF, T3_MAT.pintura);
  });
}
// Clic en el 3D: la abertura cuyo vano (visto de frente o de lado) contiene el cursor
function abElegir3D(px, prof, m, prueba) {
  Object.values((P3_G && P3_G.abVan) || {}).forEach(A => {
    const { o, d, n, w, L, zb } = A,
      pt = (u, z) => [o[0] + d[0] * u + (n[0] * w) / 2, o[1] + d[1] * u + (n[1] * w) / 2, zb + z],
      Q = [pt(0, A.z0), pt(L, A.z0), pt(L, A.z1), pt(0, A.z1)].map(px);
    let s = 0,
      dentro = true;
    Q.forEach((a, i) => {
      const b = Q[(i + 1) % 4],
        c = (b[0] - a[0]) * (m[1] - a[1]) - (b[1] - a[1]) * (m[0] - a[0]);
      if (!s && Math.abs(c) > 1e-9) s = Math.sign(c);
      if (c * s < 0) dentro = false;
    });
    if (dentro) prueba("ab:" + A.id, 6, prof(pt(L / 2, (A.z0 + A.z1) / 2)), 7);
  });
}
// Ficha de la abertura elegida en el 3D (se cambia ahí mismo)
function abFicha3D(id) {
  const o = abLista().find(q => q.id === id);
  if (!o) return null;
  return `<div class="p3-ft"><b>${esc(abMed(o.t).n)}</b><button type="button" class="ed-x" data-p3f="x" aria-label="Cerrar la ficha">×</button></div>${abFichaHtml(o, "ab3")}<p class="p3-fn">Criterio de dibujo, solo para la vista 3D: no entra en el cálculo ni en las láminas.</p><div class="p3-fb"><button type="button" class="btn sm" data-ab3="plano">Ver en el plano</button></div>`;
}
document.addEventListener("change", e => {
  const t = e.target.closest("#p3Ficha [data-ab3]");
  if (t && P3_FICHA) abCambiar(P3_FICHA.slice(3), t.dataset.ab3, t.value);
});
document.addEventListener("click", e => {
  const b = e.target.closest("#p3Ficha button[data-ab3]");
  if (!b || !P3_FICHA) return;
  const id = P3_FICHA.slice(3),
    a = b.dataset.ab3;
  if (a === "plano") {
    const o = abLista().find(q => q.id === id);
    p3Modo(false);
    if (!o) return;
    const m = Math.max(Math.abs(o.x1 - o.x0), Math.abs(o.y1 - o.y0), 3 / (EPL.f || 1)) * 0.8,
      c = [(o.x0 + o.x1) / 2, (o.y0 + o.y1) / 2];
    plVer(c[0] - m, c[1] - m, c[0] + m, c[1] + m);
    return abAbrir(id);
  }
  if (a === "borrar") P3_FICHA = null;
  abCambiar(id, a);
});
