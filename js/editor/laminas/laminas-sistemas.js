/* LÁMINAS Y 3D POR SISTEMA: ALUMBRADO, TOMACORRIENTES, COMUNICACIONES
   Se dibuja un solo diseño. Cada lámina muestra todo o un sistema (op.sis, «Contenido» en la ventana Lámina) y
   «Separar por sistemas» arma, por cada lámina de todo, una de alumbrado, una de tomacorrientes y cargas especiales y,
   si las hay, una de comunicaciones y seguridad. El 3D muestra todos o uno, con lo demás atenuado u oculto (P3.sis).
   A qué sistema va cada elemento (dsSisDe):
   - comunicaciones y seguridad (símbolos de E-COMUNICACIONES y E-SEGURIDAD, tuberías de comunicaciones): «com»;
   - lo que es de un circuito, por el tipo del circuito: el elegido en la ventana Tablero o el que le da el cálculo
     desde el plano (alumbrado → «alu»; tomacorrientes, cocina y cargas especiales → «tom»). Una tubería con circuitos
     de los dos sistemas va en las dos láminas, con todos sus conductores (los que de verdad lleva);
   - sin circuito, por su símbolo: luminarias e interruptores, alumbrado; tomacorrientes y fuerza, tomacorrientes;
   - tableros, puesta a tierra, cajas de paso, montantes, alimentadores, textos, cotas y lo demás: en todas.
   La leyenda y el cuadro de circuitos de una lámina de un sistema solo llevan lo suyo. Solo muestra: el diseño y el
   cálculo no cambian. */
const LA_SIS = {
  alu: { n: "Alumbrado", col: "#d08700" },
  tom: { n: "Tomacorrientes y cargas especiales", col: "#c62828" },
  com: { n: "Comunicaciones y seguridad", col: "#00838f" }
};
// Tipo de circuito del cálculo (PL_TCIR) → sistema
const LA_SIS_TC = { al: "alu", tg: "tom", tc: "tom", esp: "tom" };
// Sistema que se está dibujando (lámina de un sistema); null: todo
let DS_SIS_VER = null;
// Título de la lámina de un sistema
const laTitSis = s => (LA_SIS[s] ? `Instalaciones eléctricas · ${LA_SIS[s].n}` : LA_DEF.tit);

/* Tipo de cada circuito «tablero|circuito»: el del cálculo desde el plano (el elegido en la ventana Tablero o, si no,
   el de sus salidas) y, en los circuitos sin salidas con carga, el elegido. Se guarda hasta el próximo cambio */
const laTiposCir = () =>
  dpCache("tcir", () => {
    const T = new Map(),
      D = dsD();
    try {
      const R = planoCalc({ f: EPL.f, plantas: EPL.plantas, dis: D }, ctx(), { al_p: 0, tg_p: 0, tc_p: 0, hEnt: 3.1 });
      (R ? R.tabs : []).forEach(tb => tb.circs.forEach(q => T.set(`${tb.id}|${q.cir}`, q.tipo)));
    } catch (e) {
      // Sin cálculo: por los símbolos
    }
    D.els.forEach(tb => {
      if (tb.k !== "tab") return;
      (tb.ct || []).forEach((t, i) => {
        const k = `${tb.id}|C-${i + 1}`;
        if (!T.has(k) && LA_SIS_TC[t]) T.set(k, t);
      });
    });
    return T;
  });
// Sistema de un circuito del tablero tb: por su tipo o, sin tipo, por la clase de sus salidas (las del cálculo)
function laSisCir(tb, cir, arts) {
  const t = laTiposCir().get(`${tb}|${cir}`);
  if (LA_SIS_TC[t]) return LA_SIS_TC[t];
  const n = c => (arts || []).filter(e => plArt(e.k)[0] === c).length;
  return n("al") > n("to") + n("esp") ? "alu" : n("to") + n("esp") ? "tom" : null;
}
// Sistemas a los que va el elemento (lista); null: va en todas
function dsSisDe(el) {
  if (el.t === "sim") {
    const s = (DS_CAT[el.k] || {}).s;
    if (s === "com" || s === "seg") return ["com"];
    if (!s || s === "tab" || s === "tie") return null;
    const t = el.tab && el.cir && laTiposCir().get(`${el.tab}|${el.cir}`);
    if (LA_SIS_TC[t]) return [LA_SIS_TC[t]];
    return s === "alu" ? ["alu"] : s === "tom" || s === "fza" ? ["tom"] : null;
  }
  if (el.t === "tub") {
    if (eqTubsCom().has(el)) return ["com"];
    if (el.ali || !el.tab) return null;
    const T = laTiposCir(),
      S = [
        ...new Set(
          [el.cir, ...(el.cx || [])]
            .filter(Boolean)
            .map(c => LA_SIS_TC[T.get(`${el.tab}|${c}`)])
            .filter(Boolean)
        )
      ];
    return S.length ? S : null;
  }
  return null;
}
// Si el elemento va en la lámina o la vista del sistema s
const dsEnSis = (el, s) => {
  const S = dsSisDe(el);
  return !S || S.includes(s);
};

/* «Separar por sistemas»: cada lámina de todo el diseño pasa a ser una por sistema, de los que tiene su zona (con las
   mismas opciones). Las láminas quedan numeradas en orden (IE-01, IE-02…; las partes de una planta dividida, con
   letra: IE-03A) */
function lamSepararSis() {
  if (!EPL || !PL_MOD) return toast("Primero abra el plano de arquitectura");
  const D = dsD(),
    L = laLista(),
    hay = (op, s) => {
      const z = laZonaBase(op);
      return D.els.some(e => {
        if ((e.t !== "sim" && e.t !== "tub") || !(dsSisDe(e) || []).includes(s)) return false;
        const b = dsBBox(e);
        return b[2] >= z[0] && b[0] <= z[2] && b[3] >= z[1] && b[1] <= z[3];
      });
    },
    nuevas = [];
  let n = 0;
  L.forEach((l, i) => {
    const op = laOp(i);
    if (LA_SIS[op.sis]) return nuevas.push(l);
    const S = Object.keys(LA_SIS).filter(s => hay(op, s));
    if (!S.length) return nuevas.push(l);
    n++;
    // El título propio del proyectista se conserva y se le agrega el sistema
    const tit = s => (op.tit && op.tit !== LA_DEF.tit ? `${op.tit} · ${LA_SIS[s].n}` : laTitSis(s));
    S.forEach(s => nuevas.push({ ...l, sis: s, tit: tit(s) }));
  });
  if (!n)
    return toast(
      L.some((l, i) => LA_SIS[laOp(i).sis])
        ? "Las láminas ya están separadas por sistema"
        : "Las láminas no tienen diseño eléctrico que separar"
    );
  // Números en orden: cada lámina el siguiente; las partes de una misma zona y sistema, con letra
  let k = 0,
    ant = null,
    letra = 0;
  nuevas.forEach(o => {
    const clave = [o.zona || "", o.sis || "", (o.parte || []).slice(2).join(",")].join("|");
    if (Array.isArray(o.parte) && clave === ant) {
      letra++;
      o.num = "IE-" + String(k).padStart(2, "0") + String.fromCharCode(64 + letra);
    } else {
      k++;
      letra = 0;
      o.num = "IE-" + String(k).padStart(2, "0");
    }
    ant = Array.isArray(o.parte) ? clave : null;
  });
  L.splice(0, L.length, ...nuevas);
  D.lamI = Math.min(D.lamI || 0, L.length - 1);
  edCambio();
  if (!$("lamDlg").hidden) lamCargar();
  toast(`${L.length} láminas por sistema: ${L.map(l => l.num).join(", ")}`);
}

/* ---------- En el 3D ---------- */
// Cómo se ve un elemento de los sistemas S: "" normal, "ate" atenuado (gris), "ocu" oculto
function p3SisVer(S) {
  if (!LA_SIS[P3.sis] || !S || S.includes(P3.sis)) return "";
  return P3.sisO === "ocu" ? "ocu" : "ate";
}
// Color de la tubería por su sistema (con «Colores por sistema»); con dos sistemas, el de las canalizaciones
const p3SisCol = S => (!P3.colSis || !S ? null : S.length === 1 ? LA_SIS[S[0]].col : DS_SIS.can.col);
