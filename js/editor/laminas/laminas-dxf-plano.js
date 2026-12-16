/* DESCARGAR EL PLANO DE ARQUITECTURA EN DXF
   El plano abierto en el editor, solo (sin el diseño eléctrico): el DXF del arquitecto, o el PDF convertido a DXF. Va
   completo: las capas ocultas en el editor, apagadas; lo borrado, en la capa JMG-ARQ-BORRADO. Sirve desde que se abre
   el plano, aunque el diseño esté vacío. */

/* Un plano que vino de un PDF está en metros (EPL.f = 1). Si su escala se corrigió con «Comprobar escala», cada unidad
   vale EPL.f metros: al exportarlo se multiplica el dibujo, para que en AutoCAD mida lo real. Solo entran los objetos
   que escribe la plataforma (el plano convertido, el diseño y las láminas). Un DXF del arquitecto no se toca. */
const DXF_LARGOS = {
  LINE: [10, 20, 11, 21],
  CIRCLE: [10, 20, 40],
  ARC: [10, 20, 40],
  TEXT: [10, 20, 11, 21, 40],
  SOLID: [10, 20, 11, 21, 12, 22, 13, 23],
  HATCH: [10, 20],
  LWPOLYLINE: [10, 20, 40, 41, 43],
  POLYLINE: [40, 41],
  VERTEX: [10, 20, 40, 41],
  // Tablas: trazos de los tipos de línea y la vista al abrir
  LTYPE: [40, 49],
  VPORT: [12, 22, 40]
};
const esPlanoPdf = () => !!EPL && /\.pdf$/i.test(EPL.nombre || "");
function dxfEscalar(s, f) {
  const nl = s.includes("\r\n") ? "\r\n" : "\n",
    L = s.split(/\r?\n/);
  let sec = "",
    cods = null;
  for (let i = 0; i + 1 < L.length; i += 2) {
    const c = L[i].trim(),
      v = L[i + 1].trim();
    if (c === "0") {
      if (v === "SECTION") sec = "?";
      else if (v === "ENDSEC") sec = "";
      cods = sec === "ENTITIES" || sec === "TABLES" ? DXF_LARGOS[v] : null;
    } else if (sec === "?" && c === "2") sec = v;
    else if (sec === "HEADER" && c === "9") cods = /^\$(EXT|LIM)(MIN|MAX)$/.test(v) ? [10, 20] : null;
    else if (cods && cods.includes(+c)) L[i + 1] = String(+(parseFloat(v) * f).toFixed(6));
  }
  return L.join(nl);
}
const dxfEnMetros = s => (esPlanoPdf() && Math.abs(EPL.f - 1) > 1e-9 ? dxfEscalar(s, EPL.f) : s);

/* Capas de la arquitectura ocultas o eliminadas en el editor: van apagadas en todo DXF que lleve el plano. usadas: las
   capas del diseño; si el archivo trae una con el mismo nombre, queda encendida para que el diseño se vea */
function laCapasOcultas(usadas = []) {
  const U = new Set(usadas.map(n => String(n).toUpperCase()));
  return [...new Set([...(EPL.ocultas || []), ...(EPL.capX || [])])].filter(
    n => PL_MOD.capas[n] && !U.has(n.toUpperCase())
  );
}
/* El DXF del plano solo: { datos, apagadas, borrados }. Un DXF binario va tal cual (sin apagar capas ni apartar lo
   borrado); en un R12, lo borrado queda en su capa */
function laDxfArq(buf) {
  let s = laTextoDe(buf);
  if (s.startsWith("AutoCAD Binary DXF")) return { datos: buf, apagadas: 0, borrados: 0 };
  const oc = laCapasOcultas(),
    ob = laOcultarBorrados(s),
    con = ob.n
      ? dxfEnBase([], { capas: [["JMG-ARQ-BORRADO", -8, 1]], tipos: [], estilos: [], ext: plExtUtil() }, ob.s)
      : null;
  s = dxfEnMetros(laApagarCapas(con || s, oc));
  return { datos: laBytesDe(s), apagadas: oc.length, borrados: con ? ob.n : 0 };
}
async function lamDxfArq() {
  if (!EPL || !PL_MOD) return toast("Primero abra el plano de arquitectura");
  let a = null;
  try {
    a = await plLeerArchivo(EPL.sha);
  } catch (e) {
    a = null;
  }
  if (!a || !a.buf) return toast("El plano no está guardado en este navegador: ábralo de nuevo para descargarlo");
  const r = laDxfArq(a.buf),
    nom = (EPL.nombre || "Plano").replace(/\.(dxf|pdf)$/i, "").replace(/[\\/:*?"<>|]/g, "") || "Plano";
  descargarLocal(new Blob([r.datos], { type: "application/dxf" }), `${nom}.dxf`);
  toast(
    (esPlanoPdf() ? "PDF convertido a DXF, en metros y con sus capas" : "Plano de arquitectura en DXF") +
      (r.apagadas
        ? `; ${r.apagadas === 1 ? "la capa oculta va apagada" : `las ${r.apagadas} capas ocultas van apagadas`}`
        : "") +
      (r.borrados ? "; lo borrado va en la capa JMG-ARQ-BORRADO" : "")
  );
}
