/* CONMUTACIONES (ventana del editor de diseño)
   Una conmutación es un grupo de interruptores de tres vías (y de cuatro vías en medio) que encienden las mismas
   luminarias desde dos o más puntos. En el diseño se guarda como siempre: todos sus interruptores y sus luminarias
   llevan la misma letra de encendido; con ella el cálculo de conductores (js/editor/dibujo/diseno-conductores.js)
   pone los dos viajeros entre los interruptores y el retorno a las luminarias. Esta ventana no cambia ese cálculo:
   muestra los grupos, los crea y los revisa.
   · Grupos: por letra, de los interruptores de tres o cuatro vías (DP_3V) con una sola letra; los de una misma planta
     forman un grupo; los que están solos en su planta con la misma letra (la escalera: uno arriba, otro abajo) se
     juntan en uno entre plantas. Sus luminarias: las de esa letra en esas plantas.
   · Crear con lo elegido: los interruptores y luminarias elegidos en el plano reciben una letra libre de esas
     plantas; los interruptores simples pasan a tres vías (los dos primeros) o a cuatro vías (los demás).
   · Revisión de cada grupo: dos de tres vías (extremos), los demás de cuatro vías; con luminarias; sin interruptores
     simples con la misma letra; sin circuitos distintos.
   · Sugerencias: escaleras sin conmutación (CNE-U 170-328(1), norma) y pasadizos largos (criterio, CM_LARGO).
   La ventana no oscurece el plano: se elige en él con la ventana de selección o Mayús + clic mientras está abierta. */
// Interruptores de los extremos de una conmutación; los demás de DP_3V (cuatro vías, conmutador intermedio) van en medio
const CM_EXT = new Set(["int3", "int3PA", "conm", "int2v"]);
// Tipos que se pueden elegir para un interruptor de la conmutación
const CM_TIPOS = ["int3", "int3PA", "int4", "conm", "conmInt", "int2v"];
// Pasadizo largo (m): a partir de este largo se sugiere conmutar desde sus dos extremos (criterio del proyectista)
const CM_LARGO = 6;
// Colores de los grupos en el plano
const CM_COL = ["#1f6fd6", "#c2410c", "#2e7d32", "#7b1fa2", "#00838f", "#ad1457"];
// sel: el grupo resaltado; G y clave: los grupos calculados y el estado del diseño con que se calcularon
const CM = { sel: "", G: null, clave: "" };
// Estado del diseño (cambia con cada cambio y con deshacer o rehacer): los grupos se recalculan solo si cambió
const cmClave = () => `${ED.hist.length}|${ED.redo.length}|${(ED.hist[ED.hist.length - 1] || "").length}`;
function cmGruposAlDia() {
  const k = cmClave();
  if (!CM.G || CM.clave !== k) {
    CM.G = cmGrupos();
    CM.clave = k;
  }
  return CM.G;
}
const CMU_VW = ventanaMovil(document.querySelector("#cmDlg .vw"), "jmg-electric-conmutaciones", {
  w: 470,
  h: 640,
  minW: 400,
  minH: 360
});
const cmEsLum = e => e.t === "sim" && plArt(e.k)[0] === "al" && !dsEsInt(e) && !LUM_EMER.has(e.k);

// Los grupos del diseño, cada uno con su letra, plantas, interruptores, luminarias, nombre y avisos
function cmGrupos() {
  const D = dsD();
  if (!D) return [];
  const sims = D.els.filter(e => e.t === "sim"),
    pl = e => dpPlantaEl(e),
    poner = (M, k, v) => (M.get(k) || M.set(k, []).get(k)).push(v),
    porL = new Map(),
    G = [];
  sims.forEach(e => dsEsInt(e) && DP_3V.has(e.k) && dsLetras(e).length === 1 && poner(porL, e.enc, e));
  porL.forEach((L, letra) => {
    const porP = new Map(),
      solos = [];
    L.forEach(e => poner(porP, pl(e), e));
    porP.forEach((l, p) => (l.length >= 2 ? G.push({ letra, ints: l, pls: [p] }) : solos.push(...l)));
    if (solos.length) G.push({ letra, ints: solos, pls: [...new Set(solos.map(pl))].sort((a, b) => a - b) });
  });
  // Nombre: los ambientes de sus luminarias (o de sus interruptores)
  const R = ilCalc(),
    ambDe = new Map();
  (R ? R.areas : []).forEach(a => a.ids.forEach(id => ambDe.set(id, a.nom || a.tipo || "Ambiente")));
  G.forEach(g => {
    const ps = new Set(g.pls);
    g.id = g.letra + "|" + g.pls.join(",");
    g.lums = sims.filter(e => cmEsLum(e) && e.enc === g.letra && ps.has(pl(e)));
    g.uni = sims.filter(e => dsEsInt(e) && !DP_3V.has(e.k) && dsLetras(e).includes(g.letra) && ps.has(pl(e)));
    g.ext = g.ints.filter(e => CM_EXT.has(e.k)).length;
    g.med = g.ints.length - g.ext;
    const noms = [...new Set(g.lums.map(e => ambDe.get(e.id)).filter(Boolean))];
    g.nom = noms.length ? noms.join(" + ") : "Sin luminarias";
    g.plNom = g.pls.map(p => (EPL.plantas[p] ? EPL.plantas[p].n : "")).filter(Boolean);
    g.esc = !!R && R.areas.some(a => a.amb === "esc" && a.ids.some(id => g.lums.some(e => e.id === id)));
    // Avisos: { k: clave, t: texto }
    const A = [],
      av = { push: (k, t) => A.push({ k, t }) };
    if (g.ext < 2)
      av.push(
        "falta",
        g.esc
          ? "Falta el interruptor de tres vías del otro extremo de la escalera (CNE-U 170-328(1)): póngale la misma letra al de la otra planta."
          : "Falta un interruptor de tres vías: una conmutación necesita dos, uno en cada punto de mando."
      );
    if (g.ext > 2)
      av.push("tres", `Tiene ${g.ext} de tres vías: solo van dos (los extremos); los del medio son de cuatro vías.`);
    if (!g.lums.length)
      av.push("sinLum", "No enciende ninguna luminaria: elíjalas en el plano y pulse «Agregar lo elegido».");
    if (g.uni.length)
      av.push(
        "uni",
        `${g.uni.length === 1 ? "Un interruptor simple tiene" : `${g.uni.length} interruptores simples tienen`} la misma letra «${esc(g.letra)}»: no conmuta${g.uni.length === 1 ? "" : "n"}; cámbielo a tres o cuatro vías o quítele la letra.`
      );
    const cirs = new Set([...g.ints, ...g.lums].filter(e => e.cir && e.tab).map(e => e.tab + "|" + e.cir));
    if (cirs.size > 1)
      av.push(
        "cir",
        "Sus interruptores y luminarias están en circuitos distintos: una conmutación va en un solo circuito."
      );
    g.avisos = A;
  });
  return G.sort((a, b) => (a.pls[0] ?? 0) - (b.pls[0] ?? 0) || a.letra.localeCompare(b.letra, "es", { numeric: true }));
}
// Sugerencias: escaleras sin conmutación (norma) y pasadizos largos (criterio)
function cmSugerencias(G) {
  const R = ilCalc();
  if (!R) return [];
  const enG = new Set(G.flatMap(g => g.lums.map(e => e.id))),
    D = dsD(),
    f = EPL.f || 1,
    S = [];
  R.areas.forEach(a => {
    if (!a.n || a.ids.some(id => enG.has(id))) return;
    if (a.amb === "esc")
      S.push({
        a,
        txt: `${esc(a.nom || "Escalera")}: CNE-U 170-328(1) pide interruptores de tres vías en la base y en la cabecera (con cuatro o más peldaños).`
      });
    else if (a.amb === "pas") {
      const el = D.els.find(e => e.id === a.id),
        G2 = el && lcMarco(el.pts),
        L = G2 ? Math.max(G2.W, G2.H) * f : 0;
      if (L >= CM_LARGO)
        S.push({
          a,
          txt: `${esc(a.nom || "Pasadizo")} de ${fmt(L, 1)} m: conviene encenderlo desde sus dos extremos (criterio: desde ${CM_LARGO} m).`
        });
    }
  });
  return S;
}

/* ---------- La ventana ---------- */
function cmAbrir() {
  if (!amHayPlano()) return toast("Primero abra el plano de arquitectura");
  let guardada = false;
  try {
    guardada = !!localStorage.getItem("jmg-electric-conmutaciones");
  } catch (e) {}
  $("cmDlg").hidden = false;
  vwFondo();
  CMU_VW.abrir();
  if (!guardada) {
    const g = CMU_VW.leer();
    CMU_VW.poner({ ...g, x: innerWidth - g.w - 16, y: Math.max(8, (innerHeight - g.h) / 2) });
  }
  cmRender();
}
function cmCerrar() {
  $("cmDlg").hidden = true;
  vwFondo();
  plSobreDibujar();
}
// Lo elegido en el plano: interruptores y luminarias
function cmElegido() {
  const s = dsSel();
  return { ints: s.filter(dsEsInt), lums: s.filter(cmEsLum) };
}
const cmS = (n, a, b) => `${n} ${n === 1 ? a : b}`;
function cmCuenta() {
  const b = $("cmDlg").querySelector('[data-cm="crear"]');
  if (!b) return;
  const E = cmElegido(),
    t = `Crear con lo elegido (${cmS(E.ints.length, "interruptor", "interruptores")}, ${cmS(E.lums.length, "luminaria", "luminarias")})`;
  if (b.textContent !== t) b.textContent = t;
  b.disabled = E.ints.length < 2;
  $("cmDlg")
    .querySelectorAll('[data-cm="mas"], [data-cm="menos"]')
    .forEach(x => (x.disabled = !E.ints.length && !E.lums.length));
}
function cmRender() {
  if ($("cmDlg").hidden) return;
  CM.G = null;
  const G = cmGruposAlDia(),
    S = cmSugerencias(G),
    nom = k => (DS_CAT[k] ? DS_CAT[k].n : k),
    tipos = sel =>
      CM_TIPOS.map(k => `<option value="${k}"${k === sel ? " selected" : ""}>${esc(nom(k))}</option>`).join(""),
    pl = e => {
      const p = dpPlantaEl(e);
      return EPL.plantas[p] ? EPL.plantas[p].n : "";
    };
  if (CM.sel && !G.some(g => g.id === CM.sel)) CM.sel = "";
  const card = (g, i) =>
    `<div class="cm-g${g.id === CM.sel ? " on" : ""}${g.avisos.length ? " cm-mal" : ""}" data-cm-g="${esc(g.id)}" style="--cm-col:${CM_COL[i % CM_COL.length]}"><div class="cm-cab"><b>${esc(g.nom)}</b><span>letra «${esc(g.letra)}»${g.plNom.length ? ` · ${esc(g.plNom.join(" + "))}` : ""}</span><span class="cm-est">${g.avisos.length ? cmS(g.avisos.length, "aviso", "avisos") : "Correcta"}</span></div>` +
    `<div class="cm-ints">${g.ints.map(e => `<div class="cm-int"><span>${esc(pl(e) || "Interruptor")}</span><select data-cm-k="${esc(e.id)}" aria-label="Tipo de interruptor">${tipos(e.k)}</select><button type="button" class="vw-btn" data-cm-ver="${esc(e.id)}">Ver</button></div>`).join("")}</div>` +
    `<p class="cm-nota">Enciende ${cmS(g.lums.length, "luminaria", "luminarias")} · ${g.ext} de tres vías${g.med ? ` y ${g.med} de cuatro vías` : ""}. Conductores: entre los interruptores, los dos viajeros; del último a las luminarias, el retorno.${g.pls.length > 1 ? " Entre plantas, por el montante." : ""}</p>` +
    (g.avisos.length ? `<ul class="cm-avisos">${g.avisos.map(x => `<li>${x.t}</li>`).join("")}</ul>` : "") +
    `<div class="cm-bts"><button type="button" class="vw-btn" data-cm="ver">Ver en el plano</button><button type="button" class="vw-btn" data-cm="mas" title="Los interruptores y luminarias elegidos en el plano pasan a esta conmutación">Agregar lo elegido</button><button type="button" class="vw-btn" data-cm="menos" title="Quita la letra de los elegidos (salen de esta conmutación)">Quitar lo elegido</button></div></div>`;
  $("cnC").innerHTML =
    `<div class="cm-crear"><p>Elija en el plano los interruptores y las luminarias que encienden (ventana de selección o Mayús + clic) y pulse:</p><button type="button" class="vw-btn def" data-cm="crear"></button></div>` +
    `<h4 class="cm-tit">Conmutaciones del diseño</h4>` +
    (G.length
      ? G.map(card).join("")
      : '<p class="rev-ok">Aún no hay conmutaciones. Una conmutación son dos interruptores de tres vías (y de cuatro vías en medio, si hay más puntos) que encienden las mismas luminarias.</p>') +
    (S.length
      ? `<h4 class="cm-tit">Sugerencias</h4>${S.map(s => `<div class="cm-sug"><span>${s.txt}</span><button type="button" class="vw-btn" data-cm-sug="${esc(s.a.id)}" title="Elige sus luminarias y los interruptores que las encienden; luego elija el otro interruptor con Mayús + clic">Elegir sus luminarias</button></div>`).join("")}`
      : "");
  cmCuenta();
  plSobreDibujar();
}
/* Pone la letra a los interruptores y luminarias elegidos: los de una conmutación nueva (letra libre de sus plantas)
   o los que se agregan a la del grupo g. Los interruptores simples pasan a tres vías (hasta tener dos) o cuatro vías */
function cmAsignar(g) {
  const E = cmElegido();
  if (!g && E.ints.length < 2) return toast("Elija al menos dos interruptores (y las luminarias que encienden)");
  if (!E.ints.length && !E.lums.length) return toast("Elija en el plano interruptores o luminarias");
  if (E.ints.some(e => dsLetras(e).length > 1))
    return toast("Un interruptor doble o triple no conmuta: elija interruptores simples o de tres vías");
  const D = dsD(),
    todos = [...E.ints, ...E.lums],
    pls = new Set(todos.map(dpPlantaEl));
  let letra = g && g.letra;
  if (!letra) {
    const usadas = new Set();
    D.els.forEach(e => e.t === "sim" && pls.has(dpPlantaEl(e)) && dsLetras(e).forEach(l => usadas.add(l.trim())));
    letra = itLetra(usadas);
  }
  let ext =
    (g ? g.ints.filter(e => CM_EXT.has(e.k) && !E.ints.includes(e)).length : 0) +
    E.ints.filter(e => CM_EXT.has(e.k)).length;
  let cambiados = 0;
  E.ints.forEach(e => {
    if (!DP_3V.has(e.k)) {
      e.k = ext < 2 ? "int3" : "int4";
      if (e.k === "int3") ext++;
      cambiados++;
    }
    e.enc = letra;
  });
  E.lums.forEach(e => (e.enc = letra));
  edCambio();
  CM.sel = "";
  cmRender();
  CM.sel =
    (cmGrupos().find(x => x.letra === letra && x.ints.some(e => E.ints.includes(e) || (g && g.ints.includes(e)))) || {})
      .id || "";
  cmRender();
  toast(
    `Conmutación «${letra}»: ${cmS(E.ints.length, "interruptor", "interruptores")} y ${cmS(E.lums.length, "luminaria", "luminarias")}${cambiados ? ` (${cambiados} pasaron a tres o cuatro vías)` : ""} · Ctrl+Z para deshacer`
  );
}
// Quita la letra de los elegidos que son de la conmutación g
function cmQuitar(g) {
  const E = cmElegido(),
    de = new Set([...g.ints, ...g.lums]),
    L = [...E.ints, ...E.lums].filter(e => de.has(e));
  if (!L.length) return toast("Elija en el plano interruptores o luminarias de esta conmutación");
  L.forEach(e => delete e.enc);
  edCambio();
  cmRender();
  toast(
    `${cmS(L.length, "elemento salió", "elementos salieron")} de la conmutación «${g.letra}» · Ctrl+Z para deshacer`
  );
}
// En el plano: cada grupo con su color, una línea de trazos del primer interruptor a los demás y a sus luminarias
function cmSobre(g) {
  if ($("cmDlg").hidden || !dsD()) return;
  cmCuenta();
  // El diseño cambió (deshacer, otra ventana, a mano): la lista se escribe de nuevo, fuera de este dibujo
  if (CM.G && CM.clave !== cmClave()) setTimeout(cmRender, 0);
  const d = plDpr();
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  cmGruposAlDia().forEach((G, i) => {
    const on = G.id === CM.sel,
      col = CM_COL[i % CM_COL.length],
      P = e => plAPant(e.x, e.y),
      [x0, y0] = P(G.ints[0]);
    g.strokeStyle = col;
    g.globalAlpha = CM.sel && !on ? 0.35 : 0.9;
    g.lineWidth = (on ? 2.2 : 1.4) * d;
    g.setLineDash([6 * d, 4 * d]);
    [...G.ints.slice(1), ...G.lums].forEach(e => {
      const [x, y] = P(e);
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x, y);
      g.stroke();
    });
    g.setLineDash([]);
    [...G.ints, ...G.lums].forEach(e => {
      const [x, y] = P(e);
      g.beginPath();
      g.arc(x, y, (G.ints.includes(e) ? 9 : 7) * d, 0, 2 * Math.PI);
      g.stroke();
    });
  });
  g.restore();
}

$("cmDlg").addEventListener("click", e => {
  const G = () => cmGruposAlDia(),
    card = e.target.closest("[data-cm-g]"),
    g = card && G().find(x => x.id === card.dataset.cmG);
  const v = e.target.closest("[data-cm-ver]");
  if (v) return dsVerIds([v.dataset.cmVer]);
  const s = e.target.closest("[data-cm-sug]");
  if (s) {
    // Sus luminarias y los interruptores que hoy las encienden (por su letra, en su planta)
    const a = (ilCalc() || { areas: [] }).areas.find(x => String(x.id) === s.dataset.cmSug);
    if (!a) return;
    const D = dsD(),
      lums = D.els.filter(x => a.ids.includes(x.id)),
      letras = new Set(lums.map(x => x.enc).filter(Boolean)),
      p = new Set(lums.map(dpPlantaEl)),
      ints = D.els.filter(x => dsEsInt(x) && p.has(dpPlantaEl(x)) && dsLetras(x).some(l => letras.has(l)));
    dsVerIds([...lums, ...ints].map(x => x.id));
    return toast("Elija con Mayús + clic el otro interruptor (o los otros) y pulse «Crear con lo elegido»");
  }
  const b = e.target.closest("[data-cm]");
  if (b) {
    const a = b.dataset.cm;
    if (a === "cerrar") return cmCerrar();
    if (a === "max") return CMU_VW.maximizar();
    if (a === "crear") return cmAsignar(null);
    if (!g) return;
    if (a === "ver") {
      CM.sel = g.id;
      cmRender();
      return dsVerIds([...g.ints, ...g.lums].map(x => x.id));
    }
    if (a === "mas") return cmAsignar(g);
    if (a === "menos") return cmQuitar(g);
  }
  if (card && !e.target.closest("select, button") && CM.sel !== card.dataset.cmG) {
    CM.sel = card.dataset.cmG;
    cmRender();
  }
});
$("cmDlg").addEventListener("change", e => {
  const t = e.target;
  if (t.dataset.cmK === undefined) return;
  const el = dsD().els.find(x => String(x.id) === t.dataset.cmK);
  if (!el || !CM_TIPOS.includes(t.value)) return;
  el.k = t.value;
  edCambio();
  cmRender();
});
$("cmDlg").addEventListener("keydown", e => {
  if (e.key === "Escape") {
    e.preventDefault();
    cmCerrar();
  }
  e.stopPropagation();
});
