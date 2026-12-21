/* AJUSTAR DISTRIBUCIÓN DE LUMINARIAS (diseño automático, fase B1)
   Ventana de un ambiente para acomodar sus luminarias a gusto del proyectista, con vista previa en el plano y el
   resultado del cálculo de iluminación al instante (el mismo motor: lumCalc, método de los lúmenes, EM.010):
   · forma: matriz (columnas a lo largo × filas a lo ancho), en una fila (pasadizos), una al centro, central +
     perimetral (una al centro y otras alrededor, por ejemplo dicroicos, de otro tipo de luminaria), en las paredes
     (apliques o reflectores repartidos según el largo de cada pared) o en las gradas (luces de escalón a lo largo
     de una pared o de las dos); las de pared se apoyan en el muro como al colocarlas a mano (dsApoyar);
   · la distancia a la pared, en cada sentido: vacía, la automática (la mitad de la separación); escrita, es criterio
     del proyectista y la separación entre luminarias sale de ella;
   · el tipo de luminaria y el símbolo de cada grupo (el central y el perimetral pueden ser distintos);
   · el resultado: cuántas, potencia, iluminancia media que darían contra la pedida (Cumple / Bajo lo pedido) y el
     aviso si la separación pasa la máxima (altura útil × la relación del tipo o de Parámetros, criterio).
   «Aplicar» reemplaza las luminarias de alumbrado normal del ambiente (las de emergencia no se tocan), conserva su
   circuito y su letra de encendido si todas tenían la misma, y guarda la distribución en el área (ar.dist) para
   volver a abrirla igual. Ctrl+Z deshace. Se abre desde «Colocar luminarias», desde el cálculo de iluminación y con
   clic derecho en un ambiente o en sus luminarias. No cambia el cálculo eléctrico: solo dónde van las luminarias. */
const AD_FORMAS = [
  ["mat", "Matriz", "Columnas × filas con la misma separación"],
  ["fila", "En una fila", "A lo largo del ambiente, centrada (pasadizos)"],
  ["cen", "Una al centro", "Una sola luminaria en el centro del ambiente"],
  ["cp", "Central + perimetral", "Una al centro y otras alrededor, a la misma distancia de las paredes"],
  ["par", "En las paredes", "Apliques o reflectores repartidos en las paredes según su largo"],
  ["grad", "En las gradas", "Luces de escalón a lo largo de una pared de la escalera, o de las dos"]
];
// Símbolos para elegir: los que van en un punto del ambiente (techo, proyector, farol) y los que van en la pared
const AD_SIMS = ["luz", "luzEmp", "lumG", "lamp", "fluor", "fluorEmp", "posLuz", "proy", "farol"];
const AD_SIMS_P = ["braq", "braqEmp", "braqPA", "proyP", "escal"];
// Lados de la escalera para las luces de escalón
const AD_LADOS = { a: "En una pared", b: "En la pared de enfrente", ab: "En las dos paredes" };
// Estado: el área (id), las opciones (o), de dónde se abrió (volver: "lc", "cal" o "") y lo que se ve en el plano
const AD = { id: null, o: null, volver: "", vista: null };
const AD_VW = ventanaMovil(document.querySelector("#adDlg .vw"), "jmg-electric-distribucion", {
  w: 430,
  h: 640,
  minW: 380,
  minH: 360
});

// El ambiente de la ventana: su área, su cálculo de iluminación, sus ejes y los tipos de luminaria de alumbrado normal
function adAmb() {
  const D = dsD(),
    el = D && D.els.find(e => String(e.id) === String(AD.id));
  if (!el || !el.ar || !el.c) return null;
  const R = ilCalc(),
    a = R && R.areas.find(x => x.id === el.id),
    G = lcMarco(el.pts);
  if (!a || !G) return null;
  return { el, a, G, P: R.par, f: EPL.f || 1, tipos: (D.lums || []).filter(t => !t.emer) };
}
// Símbolo de un tipo de luminaria: el que ya usa en el diseño (si es de la lista); si no, el dado
function adSimDe(lt, def, lista = AD_SIMS) {
  if (!dsD().els.some(e => e.t === "sim" && e.lt === lt)) return def;
  const k = lcSimbolo(lt);
  return lista.includes(k) ? k : def;
}
// La distribución automática (la de «Colocar luminarias»: la matriz del cálculo) con el tipo lt
function adAuto(A, lt) {
  const { el, a, P, f, tipos } = A,
    t = tipos.find(x => x.id === lt),
    fu = t && t.fu > 0 ? t.fu : lumFU(a.K, P.rt, P.rp, P.rs),
    N = t && a.Em > 0 ? lumNecesarias(a.Em, a.m2, lumFlujo(t).lm, fu, P.fm) : 0,
    rs = t && t.sep > 0 ? t.sep : P.sep,
    M = lcMatriz(el.pts, Math.max(1, N), f, rs * a.h),
    otro = tipos.find(x => x.id !== lt) || t;
  return {
    f: "mat",
    lt,
    k: adSimDe(lt, "luz"),
    nx: M ? M.nx : 1,
    ny: M ? M.ny : 1,
    pu: null,
    pv: null,
    n: Math.max(2, M ? M.pos.length : 2),
    c: true,
    lt2: otro ? otro.id : lt,
    k2: adSimDe(otro ? otro.id : lt, "luzEmp"),
    n2: 4,
    d2: 0.6,
    // En las paredes: cantidad y símbolo; en las gradas: una cada 0.90 m (unos tres peldaños, criterio)
    np: 4,
    kp: adSimDe(lt, "braq", AD_SIMS_P),
    ng: Math.max(2, Math.round((Math.max(A.G.W, A.G.H) * f) / 0.9)),
    kg: adSimDe(lt, "escal", AD_SIMS_P),
    lado: "a",
    pg: null
  };
}
// Al abrir: la distribución guardada en el área o, sin ella, la automática
function adInicial(A) {
  const { el, a, tipos } = A,
    hay = id => tipos.some(t => t.id === id),
    lt = hay(el.ar.lt) ? el.ar.lt : hay(a.ref) ? a.ref : tipos[0].id,
    o = adAuto(A, lt),
    d = el.ar.dist;
  if (!d) return o;
  const r = { ...o, ...d, lt, lt2: hay(d.lt2) ? d.lt2 : o.lt2 };
  if (!AD_SIMS.includes(r.k)) r.k = o.k;
  if (!AD_SIMS.includes(r.k2)) r.k2 = o.k2;
  if (!AD_SIMS_P.includes(r.kp)) r.kp = o.kp;
  if (!AD_SIMS_P.includes(r.kg)) r.kg = o.kg;
  if (!AD_LADOS[r.lado]) r.lado = o.lado;
  return r;
}

/* Puntos de la distribución (en el dibujo), cada uno con su símbolo y su tipo de luminaria: { L: [{ k, lt, x, y, r }],
   fuera (los que caen fuera de un ambiente que no es rectangular), sep: separaciones y distancias a la pared en m
   (su, sv, pu, pv; null donde no aplica) } */
function adPos(A, o) {
  const { G, f } = A,
    { c, s, loc, u0, u1, v0, v1, W, H } = G,
    r = G.ang ? (Math.round(((G.ang * 180) / Math.PI) * 100) / 100 + 360) % 360 : 0,
    uc = (u0 + u1) / 2,
    vc = (v0 + v1) / 2,
    L = [],
    R = { L, fuera: 0, sep: { su: null, sv: null, pu: null, pv: null } };
  const poner = (u, v, k, lt) => {
    if (plDentro(u, v, loc)) L.push({ k, lt, x: u * c - v * s, y: u * s + v * c, r });
    else R.fuera++;
  };
  /* n luminarias en un largo T (unidades del dibujo), con la distancia a la pared p (m; null: la mitad de la
     separación). Devuelve los desplazamientos desde el borde, la separación y la distancia a la pared (m) */
  const linea = (n, T, p) => {
    if (n <= 1) return { xs: [T / 2], sep: null, pared: (T / 2) * f };
    if (p == null) {
      const d = T / n;
      return { xs: Array.from({ length: n }, (_, i) => (i + 0.5) * d), sep: d * f, pared: (d / 2) * f };
    }
    const pu = Math.min(p / f, T / 2),
      d = (T - 2 * pu) / (n - 1);
    return { xs: Array.from({ length: n }, (_, i) => pu + i * d), sep: d * f, pared: pu * f };
  };
  // Centro: el del rectángulo envolvente o, si cae fuera (ambiente en L), el centroide del polígono
  const centro = () => {
    if (plDentro(uc, vc, loc)) return [uc, vc];
    let a = 0,
      cx = 0,
      cy = 0;
    for (let i = 0, n = loc.length; i < n; i += 2) {
      const j = (i + 2) % n,
        k = loc[i] * loc[j + 1] - loc[j] * loc[i + 1];
      a += k;
      cx += (loc[i] + loc[j]) * k;
      cy += (loc[i + 1] + loc[j + 1]) * k;
    }
    return a ? [cx / (3 * a), cy / (3 * a)] : [uc, vc];
  };
  if (o.f === "mat") {
    const lu = linea(o.nx, W, o.pu),
      lv = linea(o.ny, H, o.pv);
    lv.xs.forEach(y => lu.xs.forEach(x => poner(u0 + x, v0 + y, o.k, o.lt)));
    R.sep = { su: lu.sep, sv: lv.sep, pu: lu.pared, pv: lv.pared };
  } else if (o.f === "fila") {
    // A lo largo del lado más largo, centrada en el otro
    const largo = W >= H,
      l = linea(o.n, largo ? W : H, o.pu);
    l.xs.forEach(x => (largo ? poner(u0 + x, vc, o.k, o.lt) : poner(uc, v0 + x, o.k, o.lt)));
    R.sep = largo
      ? { su: l.sep, sv: null, pu: l.pared, pv: (H / 2) * f }
      : { su: null, sv: l.sep, pu: (W / 2) * f, pv: l.pared };
  } else if (o.f === "par" || o.f === "grad") {
    // En la pared: el punto (u, v) del muro y la dirección (du, dv) hacia él, en los ejes del ambiente
    const apoyar = (u, v, du, dv, k) => {
      const e = 0.05 / f;
      if (!plDentro(u - du * e, v - dv * e, loc)) return R.fuera++;
      const q = dsApoyar(k, [u * c - v * s, u * s + v * c], du * c - dv * s, du * s + dv * c);
      L.push({ k, lt: o.lt, x: q.x, y: q.y, r: q.r });
    };
    if (o.f === "par") {
      // Repartidas en las paredes según su largo (las de menos de 0.30 m no llevan), a la mitad de sus partes
      const n = loc.length / 2,
        lados = [];
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n,
          a = [loc[2 * i], loc[2 * i + 1]],
          b = [loc[2 * j], loc[2 * j + 1]],
          l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (l * f >= 0.3) lados.push({ a, b, l });
      }
      const P0 = lados.reduce((x, d) => x + d.l, 0);
      // Cuántas en cada pared: por su largo, con el método del mayor resto
      lados.forEach(d => {
        d.q = (o.np * d.l) / P0;
        d.n = Math.floor(d.q);
      });
      let falta = o.np - lados.reduce((x, d) => x + d.n, 0);
      [...lados].sort((p, q) => q.q - q.n - (p.q - p.n)).forEach(d => falta-- > 0 && d.n++);
      lados.forEach(({ a, b, l, n: m }) => {
        let du = (b[1] - a[1]) / l,
          dv = -(b[0] - a[0]) / l;
        const mu = (a[0] + b[0]) / 2,
          mv = (a[1] + b[1]) / 2,
          e = 0.05 / f;
        // La dirección hacia el muro es la que sale del ambiente
        if (plDentro(mu + du * e, mv + dv * e, loc)) {
          du = -du;
          dv = -dv;
        }
        for (let i = 0; i < m; i++) {
          const t = (i + 0.5) / m;
          apoyar(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, du, dv, o.kp);
        }
      });
      R.sep = { su: null, sv: null, pu: null, pv: null };
    } else {
      // A lo largo del lado más largo (el sentido de la escalera), en una pared, en la de enfrente o en las dos
      const largo = W >= H,
        l = linea(o.ng, largo ? W : H, o.pg),
        lados = { a: [0], b: [1], ab: [0, 1] }[o.lado] || [0];
      lados.forEach(w =>
        l.xs.forEach(x =>
          largo ? apoyar(u0 + x, w ? v1 : v0, 0, w ? 1 : -1, o.kg) : apoyar(w ? u1 : u0, v0 + x, w ? 1 : -1, 0, o.kg)
        )
      );
      R.sep = largo ? { su: l.sep, sv: null, pu: null, pv: null } : { su: null, sv: l.sep, pu: null, pv: null };
    }
  } else if (o.f === "cen") {
    const [u, v] = centro();
    poner(u, v, o.k, o.lt);
    R.sep = { su: null, sv: null, pu: (W / 2) * f, pv: (H / 2) * f };
  } else {
    if (o.c) {
      const [u, v] = centro();
      poner(u, v, o.k, o.lt);
    }
    // Perimetral: en un rectángulo a d2 de las paredes; con 2, en los extremos del lado largo; con 4 o más (pares),
    // en las esquinas y los demás repartidos en los lados, en pares enfrentados, según su largo
    const d = Math.min(o.d2 / f, W * 0.499, H * 0.499),
      a0 = u0 + d,
      a1 = u1 - d,
      b0 = v0 + d,
      b1 = v1 - d,
      n = o.n2 < 4 ? 2 : o.n2 + (o.n2 % 2),
      P2 = (u, v) => poner(u, v, o.k2, o.lt2);
    if (n === 2) {
      if (W >= H) [a0, a1].forEach(u => P2(u, vc));
      else [b0, b1].forEach(v => P2(uc, v));
    } else {
      [
        [a0, b0],
        [a1, b0],
        [a1, b1],
        [a0, b1]
      ].forEach(([u, v]) => P2(u, v));
      const m = (n - 4) / 2,
        lu = a1 - a0,
        lv = b1 - b0,
        ku = lu + lv > 0 ? Math.round((m * lu) / (lu + lv)) : m,
        kv = m - ku;
      for (let i = 1; i <= ku; i++) [b0, b1].forEach(v => P2(a0 + (i * lu) / (ku + 1), v));
      for (let i = 1; i <= kv; i++) [a0, a1].forEach(u => P2(u, b0 + (i * lv) / (kv + 1)));
    }
    R.sep = { su: null, sv: null, pu: d * f, pv: d * f };
  }
  return R;
}
/* Luminarias del ambiente que la distribución reemplaza: las de su clase. Las formas de pared (en las paredes, en
   las gradas) reemplazan las que van en la pared; las demás, las de techo: así una escalera puede tener sus luces
   de techo y sus luces de escalón, y una sala sus luminarias y sus apliques */
const adDePared = k => !!(DS_CAT[k] && (DS_CAT[k].m === "izq" || DS_CAT[k].m === "der"));
function adQuita(A, o) {
  const pared = o.f === "par" || o.f === "grad",
    D = dsD();
  return A.a.ids.filter(id => {
    const e = D.els.find(x => x.id === id);
    return e && adDePared(e.k) === pared;
  });
}
// Cálculo de iluminación del ambiente con la distribución en lugar de sus luminarias (el mismo motor, lumCalc)
function adCalc(A, L, ids) {
  const D = dsD(),
    quitar = new Set(ids),
    nuevos = L.map((p, i) => ({ t: "sim", id: "ad" + i, k: p.k, x: p.x, y: p.y, r: p.r, lt: p.lt })),
    R = lumCalc(
      { f: EPL.f, plantas: EPL.plantas, dis: { ...D, els: D.els.filter(e => !quitar.has(e.id)).concat(nuevos) } },
      ctx(estado()),
      lumPar(PROY)
    );
  return R && R.areas.find(x => x.id === A.el.id);
}

/* ---------- La ventana ---------- */
function adAbrir(id, volver = "") {
  if (!amHayPlano()) return toast("Primero abra el plano de arquitectura");
  if (!(dsD().lums || []).some(t => !t.emer && (t.lm > 0 || t.w > 0)))
    return toast("Agregue primero un tipo de luminaria con su potencia o su flujo (Tipos de luminaria)");
  AD.id = id;
  const A = adAmb();
  if (!A) return toast("Elija un ambiente marcado en el plano (un área de ambiente)");
  AD.o = adInicial(A);
  AD.volver = volver;
  // Sin selección: sus marcas quedarían sobre las luminarias que se ocultan
  DS_SEL.clear();
  PL_ASEL.clear();
  let guardada = false;
  try {
    guardada = !!localStorage.getItem("jmg-electric-distribucion");
  } catch (e) {}
  $("adDlg").hidden = false;
  vwFondo();
  AD_VW.abrir();
  // La primera vez, a la derecha, para que el ambiente se vea a la izquierda
  if (!guardada) {
    const g = AD_VW.leer();
    AD_VW.poner({ ...g, x: innerWidth - g.w - 16, y: Math.max(8, (innerHeight - g.h) / 2) });
  }
  const xs = A.el.pts.filter((_, i) => i % 2 === 0),
    ys = A.el.pts.filter((_, i) => i % 2 === 1),
    x0 = Math.min(...xs),
    x1 = Math.max(...xs),
    y0 = Math.min(...ys),
    y1 = Math.max(...ys),
    mg = 1 / (EPL.f || 1);
  plVer(x0 - mg, y0 - mg, x1 + (x1 - x0) * 0.9 + mg, y1 + mg);
  adForm();
}
function adCerrar(volver = true) {
  $("adDlg").hidden = true;
  AD.vista = null;
  vwFondo();
  plDibujar();
  const v = AD.volver;
  AD.volver = "";
  if (!volver) return;
  if (v === "lc") LC.abrir();
  else if (v === "cal") amVentana("cal");
}
// El formulario (se vuelve a escribir al cambiar de forma; los números solo actualizan el resultado)
function adForm() {
  const A = adAmb();
  if (!A) return adCerrar(false);
  const o = AD.o,
    { a, G, f, tipos } = A,
    m = (v, d = 2) => fmt(v, d),
    opT = sel =>
      tipos
        .map(
          t =>
            `<option value="${t.id}"${t.id === sel ? " selected" : ""}>${esc(t.id)} · ${esc(t.n || "")}${t.w > 0 ? ` · ${fmt(t.w, 0)} W` : ""}</option>`
        )
        .join(""),
    opS = (sel, lista) =>
      lista.map(k => `<option value="${k}"${k === sel ? " selected" : ""}>${esc(DS_CAT[k].n)}</option>`).join(""),
    num = (k, lab, v, min, max, step, uni, ph) =>
      `<label><span>${lab}</span><span class="ad-in"><input type="number" data-ad-v="${k}" value="${v ?? ""}" min="${min}" max="${max}" step="${step}"${ph ? ` placeholder="${ph}"` : ""}>${uni ? `<em>${uni}</em>` : ""}</span></label>`,
    lum = (kt, ks, lt, k, lista = AD_SIMS) =>
      `<label>Tipo de luminaria<select data-ad-v="${kt}">${opT(lt)}</select></label><label>Símbolo<select data-ad-v="${ks}">${opS(k, lista)}</select></label>`,
    Lm = G.W * f,
    Am = G.H * f;
  let cuerpo = "";
  if (o.f === "mat")
    cuerpo =
      `<div class="ad-sec"><h4>Luminaria</h4>${lum("lt", "k", o.lt, o.k)}</div>` +
      `<div class="ad-sec"><h4>Matriz</h4>${num("nx", `Columnas <small>a lo largo (${m(Lm)} m)</small>`, o.nx, 1, 40, 1)}${num("ny", `Filas <small>a lo ancho (${m(Am)} m)</small>`, o.ny, 1, 40, 1)}` +
      `${num("pu", "A la pared, a lo largo", o.pu, 0, 50, 0.05, "m", "auto")}${num("pv", "A la pared, a lo ancho", o.pv, 0, 50, 0.05, "m", "auto")}` +
      `<p class="ad-ayuda">Vacía, la distancia a la pared es la mitad de la separación (uniforme). Escrita, es criterio del proyectista y la separación sale de ella.</p></div>`;
  else if (o.f === "fila")
    cuerpo =
      `<div class="ad-sec"><h4>Luminaria</h4>${lum("lt", "k", o.lt, o.k)}</div>` +
      `<div class="ad-sec"><h4>Fila</h4>${num("n", `Cantidad <small>a lo largo (${m(Math.max(Lm, Am))} m)</small>`, o.n, 1, 40, 1)}${num("pu", "A la pared, en los extremos", o.pu, 0, 50, 0.05, "m", "auto")}</div>`;
  else if (o.f === "cen") cuerpo = `<div class="ad-sec"><h4>Luminaria</h4>${lum("lt", "k", o.lt, o.k)}</div>`;
  else if (o.f === "par")
    cuerpo =
      `<div class="ad-sec"><h4>Luminaria de pared</h4>${lum("lt", "kp", o.lt, o.kp, AD_SIMS_P)}</div>` +
      `<div class="ad-sec"><h4>En las paredes</h4>${num("np", "Cantidad <small>en todo el ambiente</small>", o.np, 1, 40, 1)}` +
      `<p class="ad-ayuda">Se reparten en las paredes según su largo, al medio de cada parte, a la altura del símbolo (Parámetros › Alturas). Si alguna cae en una puerta o una ventana, muévala después en el plano.</p></div>`;
  else if (o.f === "grad")
    cuerpo =
      `<div class="ad-sec"><h4>Luz de escalón</h4>${lum("lt", "kg", o.lt, o.kg, AD_SIMS_P)}</div>` +
      `<div class="ad-sec"><h4>En las gradas</h4>${num("ng", `Cantidad <small>por pared, a lo largo (${m(Math.max(Lm, Am))} m)</small>`, o.ng, 1, 40, 1)}` +
      `<label>Pared<select data-ad-v="lado">${Object.entries(AD_LADOS)
        .map(([k, n]) => `<option value="${k}"${k === o.lado ? " selected" : ""}>${n}</option>`)
        .join("")}</select></label>${num("pg", "A la pared, en los extremos", o.pg, 0, 50, 0.05, "m", "auto")}` +
      `<p class="ad-ayuda">Criterio: una luz cada tres peldaños aproximadamente (0.90 m), a la altura de Parámetros › Alturas (luz de escalón, 0.30 m).</p></div>`;
  else
    cuerpo =
      `<div class="ad-sec"><h4>Central</h4><label class="ad-chk"><input type="checkbox" data-ad-v="c"${o.c ? " checked" : ""}><span>Con una luminaria al centro</span></label>${lum("lt", "k", o.lt, o.k)}</div>` +
      `<div class="ad-sec"><h4>Perimetral</h4>${lum("lt2", "k2", o.lt2, o.k2)}${num("n2", "Cantidad <small>2, o 4 o más en pares</small>", o.n2, 2, 40, 2)}${num("d2", "A la pared", o.d2, 0, 50, 0.05, "m")}` +
      `<p class="ad-ayuda">Con 4 o más: una en cada esquina y las demás en los lados, enfrentadas. Con 2: en los extremos del lado largo.</p></div>`;
  $("adT").textContent = `Ajustar distribución · ${a.nom || a.tipo || "Ambiente"}`;
  $("adC").innerHTML =
    `<div class="ad-cab"><b>${esc(a.nom || a.tipo || "Ambiente")}</b><span>${esc(a.tipo || "sin tipo de ambiente")} · ${m(a.m2)} m² · ${m(Lm)} × ${m(Am)} m</span><span>${a.Em == null ? "No pide iluminancia" : `Pide ${m(a.Em, 0)} lx (${a.luxEst === "norma" ? `EM.010${a.em ? `, ${esc(a.em)}` : ""}` : "criterio"})`} · altura útil ${m(a.h)} m</span>${a.libre ? '<span class="ad-libre">Área no techada: no hace falta iluminarla; si se ilumina, se verifica con esa iluminancia (criterio del proyectista).</span>' : ""}</div>` +
    `<div class="ad-formas" role="radiogroup" aria-label="Forma de distribuir">${AD_FORMAS.map(([k, n, t]) => `<button type="button" role="radio" aria-checked="${k === o.f}" class="ad-forma${k === o.f ? " on" : ""}" data-ad-f="${k}" title="${t}">${adIcono(k)}<span>${n}</span></button>`).join("")}</div>` +
    cuerpo +
    `<div class="ad-sec ad-res" id="adRes" aria-live="polite"></div>`;
  adActualizar();
}
// Icono de cada forma
function adIcono(k) {
  const p = {
    mat: '<circle cx="6" cy="7" r="1.6"/><circle cx="12" cy="7" r="1.6"/><circle cx="18" cy="7" r="1.6"/><circle cx="6" cy="15" r="1.6"/><circle cx="12" cy="15" r="1.6"/><circle cx="18" cy="15" r="1.6"/>',
    fila: '<circle cx="5" cy="11" r="1.6"/><circle cx="12" cy="11" r="1.6"/><circle cx="19" cy="11" r="1.6"/>',
    cen: '<circle cx="12" cy="11" r="2.4"/>',
    cp: '<circle cx="12" cy="11" r="2.4"/><circle cx="5" cy="5" r="1.2"/><circle cx="19" cy="5" r="1.2"/><circle cx="5" cy="17" r="1.2"/><circle cx="19" cy="17" r="1.2"/>',
    par: '<rect x="8" y="2.6" width="2.4" height="2.4"/><rect x="13.6" y="17" width="2.4" height="2.4"/><rect x="2.6" y="9.8" width="2.4" height="2.4"/><rect x="19" y="9.8" width="2.4" height="2.4"/>',
    grad: '<rect x="4" y="2.6" width="2.4" height="2.4"/><rect x="10.8" y="2.6" width="2.4" height="2.4"/><rect x="17.6" y="2.6" width="2.4" height="2.4"/><path d="M3 9h18M3 12h18M3 15h18M3 18h18" stroke="#999" stroke-width=".8"/>'
  }[k];
  return `<svg viewBox="0 0 24 22" aria-hidden="true"><rect x="1.5" y="1.5" width="21" height="19" fill="none" stroke="currentColor" stroke-width="1.2"/><g fill="#c77d2e">${p}</g></svg>`;
}
// El resultado y la vista previa en el plano
function adActualizar() {
  const A = adAmb();
  if (!A) return adCerrar(false);
  const o = AD.o,
    Q = adPos(A, o),
    ids = adQuita(A, o),
    r = Q.L.length ? adCalc(A, Q.L, ids) : null,
    { a, P, tipos } = A,
    m = (v, d = 2) => fmt(v, d),
    t = tipos.find(x => x.id === o.lt),
    rs = t && t.sep > 0 ? t.sep : P.sep,
    smax = rs * a.h,
    S = Q.sep,
    avisos = [];
  AD.vista = { L: Q.L, ocultas: new Set(ids) };
  plDibujar();
  // Separación máxima (criterio): la separación entre luminarias y el doble de la distancia a la pared
  if (o.f === "mat" || o.f === "fila") {
    const pasa = [S.su, S.sv].some(x => x != null && x > smax + 1e-9) || [S.pu, S.pv].some(x => x > smax / 2 + 1e-9);
    if (pasa)
      avisos.push(
        `La separación pasa la máxima de ${m(smax)} m (altura útil × ${m(rs, 1)}, criterio): la iluminación puede quedar dispareja.`
      );
  }
  if (
    (o.f === "mat" || o.f === "fila") &&
    [o.pu, o.pv].some((p, i) => p != null && p * 2 > (i ? A.G.H : A.G.W) * A.f + 1e-9)
  )
    avisos.push("La distancia a la pared es mayor que la mitad del ambiente: se toma la mitad.");
  if (Q.fuera)
    avisos.push(
      `${Q.fuera} ${Q.fuera === 1 ? "punto cae" : "puntos caen"} fuera del ambiente (no es rectangular) y no se ${Q.fuera === 1 ? "coloca" : "colocan"}.`
    );
  if (o.f === "cp" && o.n2 > 3 && o.n2 % 2) avisos.push(`Perimetral en pares: se colocan ${o.n2 + 1}.`);
  const porTipo = {};
  Q.L.forEach(p => (porTipo[p.lt] = (porTipo[p.lt] || 0) + 1));
  const tipoTxt = Object.entries(porTipo)
    .map(
      ([id, n]) =>
        `${n} × ${esc(id)}${(tipos.find(x => x.id === id) || {}).n ? ` ${esc(tipos.find(x => x.id === id).n)}` : ""}`
    )
    .join(" + ");
  const sepTxt = [
    S.su != null ? `entre ellas ${m(S.su)} m a lo largo` : "",
    S.sv != null ? `${S.su != null ? "" : "entre ellas "}${m(S.sv)} m a lo ancho` : "",
    S.pu != null && S.pv != null ? `a la pared ${m(S.pu)} y ${m(S.pv)} m` : ""
  ]
    .filter(Boolean)
    .join(" · ");
  const ok = r && (a.Em == null || r.EmR + 1e-6 >= a.Em),
    cl = o.f === "par" || o.f === "grad" ? "de pared" : "de techo";
  /* Las luces de escalón van por debajo del plano de trabajo: el método de los lúmenes no las representa bien (su
     altura útil sería casi nula). El resultado se muestra, pero como referencia */
  if (o.f === "grad")
    avisos.push(
      "Las luces de escalón alumbran los peldaños (orientación). El método de los lúmenes no las representa bien porque van debajo del plano de trabajo: tome la iluminancia como referencia y verifique la escalera con sus luminarias de techo."
    );
  $("adRes").innerHTML = !Q.L.length
    ? '<h4>Resultado</h4><p class="ad-mal">Ninguna luminaria cae dentro del ambiente.</p>'
    : `<h4>Resultado</h4><div class="ad-dato"><span>Luminarias</span><b>${Q.L.length}</b><em>${tipoTxt}</em></div>` +
      `<div class="ad-dato"><span>Potencia</span><b>${m(r ? r.W : 0, 0)} W</b><em>${r ? `${m(r.Wm2, 1)} W/m²` : ""}</em></div>` +
      `<div class="ad-dato ad-em ${o.f === "grad" ? "" : ok ? "ad-ok" : "ad-mal"}"><span>Iluminancia media</span><b>${r ? m(r.EmR, 0) : "—"} lx</b><em>${a.Em == null ? "el ambiente no pide iluminancia" : o.f === "grad" ? `solo referencia: pide ${m(a.Em, 0)} lx` : ok ? `cumple: pide ${m(a.Em, 0)} lx` : `bajo lo pedido: pide ${m(a.Em, 0)} lx`}</em></div>` +
      (a.N != null && a.Em > 0
        ? `<p class="ad-ayuda">Con ${esc(a.ref)}, el método de los lúmenes pide ${a.N}.${sepTxt ? ` Separación: ${sepTxt}.` : ""}</p>`
        : sepTxt
          ? `<p class="ad-ayuda">Separación: ${sepTxt}.</p>`
          : "") +
      (avisos.length ? `<ul class="ad-avisos">${avisos.map(x => `<li>${x}</li>`).join("")}</ul>` : "") +
      `<p class="ad-ayuda">${ids.length ? (ids.length === 1 ? `Reemplaza la luminaria ${cl} del ambiente (conserva su circuito y su letra).` : `Reemplaza las ${ids.length} luminarias ${cl} del ambiente (conserva su circuito y su letra si todas tenían la misma).`) : `El ambiente no tiene luminarias ${cl} todavía.`}${a.n > ids.length ? ` Las ${cl === "de pared" ? "de techo" : "de pared"} (${a.n - ids.length}) se quedan.` : ""} Ctrl+Z deshace.</p>`;
  $("adDlg").querySelector('[data-ad="aplicar"]').disabled = !Q.L.length;
}
// Reemplaza las luminarias del ambiente por las de la distribución y la guarda en el área
function adAplicar() {
  const A = adAmb();
  if (!A) return adCerrar(false);
  const o = AD.o,
    Q = adPos(A, o);
  if (!Q.L.length) return;
  const D = dsD(),
    quitar = new Set(adQuita(A, o)),
    viejas = D.els.filter(e => quitar.has(e.id)),
    igual = k => {
      const v = viejas.map(e => e[k]);
      return v.length && v[0] != null && v.every(x => x === v[0]) ? v[0] : undefined;
    },
    cir = igual("cir"),
    tab = igual("tab"),
    enc = igual("enc");
  D.els = D.els.filter(e => !quitar.has(e.id));
  DS_SEL.clear();
  Q.L.forEach(p => {
    const capa = DS_SIS[DS_CAT[p.k].s].capa;
    dsCapa(capa);
    DS_SEL.add(
      dsAgregar({
        t: "sim",
        k: p.k,
        x: p.x,
        y: p.y,
        r: p.r,
        capa,
        lt: p.lt,
        ...(cir !== undefined && tab !== undefined ? { cir, tab } : {}),
        ...(enc !== undefined ? { enc } : {})
      }).id
    );
  });
  A.el.ar.lt = o.lt;
  A.el.ar.dist = {
    f: o.f,
    nx: o.nx,
    ny: o.ny,
    ...(o.pu != null ? { pu: o.pu } : {}),
    ...(o.pv != null ? { pv: o.pv } : {}),
    n: o.n,
    c: !!o.c,
    k: o.k,
    lt2: o.lt2,
    k2: o.k2,
    n2: o.n2,
    d2: o.d2,
    np: o.np,
    kp: o.kp,
    ng: o.ng,
    kg: o.kg,
    lado: o.lado,
    ...(o.pg != null ? { pg: o.pg } : {})
  };
  edCambio();
  toast(
    `${Q.L.length} luminaria${Q.L.length === 1 ? "" : "s"} en ${A.a.nom || "el ambiente"}${quitar.size ? ` (se quitaron ${quitar.size})` : ""} · Ctrl+Z para deshacer`
  );
  adCerrar();
}
/* Vista previa en el plano, como quedaría: mientras la ventana está abierta, las luminarias que se reemplazan no se
   dibujan (adOculta, desde dsPintar) y las de la distribución se dibujan con el color y el grosor de su capa */
const adOculta = el => !!(AD.vista && AD.vista.ocultas.has(el.id) && !$("adDlg").hidden);
function adSobre(g) {
  if (!AD.vista || $("adDlg").hidden) return;
  g.save();
  AD.vista.L.forEach(p => {
    const [X, Y] = plAPant(p.x, p.y),
      el = { t: "sim", k: p.k, capa: DS_SIS[DS_CAT[p.k].s].capa, lt: p.lt },
      cap = dsCapaDe(el);
    dsDibSim(
      g,
      p.k,
      X,
      Y,
      (p.r * Math.PI) / 180,
      dsUk(p.k) * PLV.s,
      plColorDis(dsColorEl(el, cap)),
      PL_FONDO,
      dsGrosor(cap)
    );
  });
  g.restore();
}
/* Clic derecho: el ambiente de lo elegido (un área de ambiente, o luminarias de alumbrado de un mismo ambiente);
   su id o null */
function adAmbDe(sel) {
  if (!sel.length || !amHayPlano()) return null;
  if (
    sel.length === 1 &&
    sel[0].t === "lin" &&
    sel[0].c &&
    sel[0].ar &&
    sel[0].ar.tp !== "ext" &&
    sel[0].ar.piso !== true
  )
    return sel[0].id;
  if (!sel.every(e => e.t === "sim" && dsClase(e) === "al")) return null;
  const R = ilCalc(),
    a = R && R.areas.find(x => x.ids.includes(sel[0].id));
  return a && sel.every(e => a.ids.includes(e.id)) ? a.id : null;
}

$("adDlg").addEventListener("click", e => {
  const f = e.target.closest("[data-ad-f]");
  if (f) {
    AD.o.f = f.dataset.adF;
    return adForm();
  }
  const b = e.target.closest("[data-ad]");
  if (!b) return;
  const a = b.dataset.ad;
  if (a === "cerrar") return adCerrar();
  if (a === "max") return AD_VW.maximizar();
  if (a === "aplicar") return adAplicar();
  if (a === "auto") {
    const A = adAmb();
    if (!A) return adCerrar(false);
    AD.o = { ...adAuto(A, AD.o.lt), f: AD.o.f };
    adForm();
  }
});
// Un cambio en el formulario: solo el resultado y la vista previa (el foco queda en el campo)
function adCambio(e) {
  const t = e.target,
    k = t.dataset.adV;
  if (!k || !AD.o) return;
  const o = AD.o;
  if (k === "c") o.c = t.checked;
  else if (["lt", "k", "lt2", "k2", "kp", "kg", "lado"].includes(k)) o[k] = t.value;
  else if (["pu", "pv", "pg"].includes(k)) {
    const v = parseFloat(t.value);
    o[k] = t.value.trim() === "" || !Number.isFinite(v) ? null : Math.min(50, Math.max(0, v));
  } else if (k === "d2") {
    const v = parseFloat(t.value);
    if (Number.isFinite(v)) o.d2 = Math.min(50, Math.max(0, v));
  } else {
    const v = parseInt(t.value, 10);
    if (Number.isFinite(v)) o[k] = Math.min(40, Math.max(k === "n2" ? 2 : 1, v));
  }
  // Al cambiar el tipo, el símbolo que ya usa ese tipo en el diseño
  if (k === "lt" || k === "lt2") {
    const ks = k === "lt2" ? "k2" : o.f === "par" ? "kp" : o.f === "grad" ? "kg" : "k";
    // (en las gradas, si el tipo aún no está en el plano, la luz de escalón)
    o[ks] = adSimDe(t.value, ks === "kg" ? "escal" : o[ks], ks === "kp" || ks === "kg" ? AD_SIMS_P : AD_SIMS);
    const s = $("adC").querySelector(`[data-ad-v="${ks}"]`);
    if (s) s.value = o[ks];
  }
  adActualizar();
}
$("adDlg").addEventListener("input", adCambio);
$("adDlg").addEventListener("change", adCambio);
$("adDlg").addEventListener("keydown", e => {
  if (e.key === "Escape") {
    e.preventDefault();
    adCerrar();
  }
  e.stopPropagation();
});
// Desde «Colocar luminarias»: el botón «Ajustar» de cada fila
$("lcDlg").addEventListener("click", e => {
  const b = e.target.closest("[data-lc-adj]");
  if (!b) return;
  LC.cerrar(false);
  adAbrir(b.dataset.lcAdj, "lc");
});
