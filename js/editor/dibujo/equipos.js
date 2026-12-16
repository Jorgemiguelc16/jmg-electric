/* DISEÑO ELÉCTRICO · EQUIPOS MODERNOS (cámaras, seguridad, alarma contra incendio, redes, automatización y cargador de
   vehículo eléctrico): alimentación PoE, notas de la norma en Propiedades y tuberías de comunicaciones.
   Los símbolos están en js/planos/simbolos-equipos.js; qué equipos son de baja tensión (PL_SEN), centrales (PL_CEN) y de
   alarma contra incendio (PL_INC), en js/calculo/plano-base.js; su revisión, en js/editor/revision/revision-equipos.js. */
/* Potencia por puerto de un switch PoE (W), de Parámetros: por defecto, lo máximo que entrega el puerto (IEEE 802.3af,
   15.4 W; 802.3at, 30 W, para las cámaras con movimiento y los Wi-Fi) */
const EQ_POE = { cam: "eqPoeCam", camD: "eqPoeCam", camP: "eqPoeMov", wifi: "eqPoeMov" };
const eqPar = id => parseFloat(PROY[id]) || 0;
/* Con qué datos se coloca un equipo: si lleva electrónica de potencia. Su potencia es la de Parámetros (criterio) hasta que
   el proyectista escriba la de la placa */
const eqIniciales = k => (PL_ESP[k] && PL_ESP[k][4] ? { elc: true } : {});
// Potencia del grabador o del gabinete con su switch PoE: la propia más la de los puertos de las cámaras y los Wi-Fi
function eqPoe(k) {
  const L = dsD() ? dsD().els.filter(e => e.t === "sim" && EQ_POE[e.k] && !e.cir) : [],
    w = L.reduce((s, e) => s + eqPar(EQ_POE[e.k]), 0);
  return { n: L.length, w, p: Math.ceil((eqPar(PL_ESP[k][3]) + w) / 10) * 10 };
}
// Nota de cada equipo en sus propiedades: lo que pide el CNE o la norma del equipo
const EQ_NOTA = {
  cargVE:
    "CNE-U 440-300: desde 20 A, circuito independiente que no alimente otras cargas; 440-302: carga continua. La IEC 60364-7-722 pide diferencial tipo B, o tipo A si el cargador detecta 6 mA de corriente continua.",
  ciInc:
    "CNE-U 370-108: circuito independiente, identificado, con el medio de desconexión pintado de rojo y bloqueable en «cerrado». 370-102(3): sus conductores no comparten tubo ni caja con otros.",
  dHumo:
    "CNE-U 370-110: en viviendas puede ir en un circuito de alumbrado y tomacorrientes (no en los de la Regla 150-704 ni en los que tienen protección contra fallas a tierra) y sin interruptor en medio; si es de 220 V, elija su circuito.",
  dGas: "Altura según el gas (criterio): el GLP es más pesado que el aire, cerca del piso; el gas natural es más liviano, cerca del techo. Escríbala en Montaje.",
  portM:
    "CNE-U 150-704(10): en una vivienda, el garaje con puerta eléctrica lleva un circuito independiente, en el que también van los tomacorrientes y las luminarias del garaje.",
  intW: "Casi todos necesitan el neutro en su caja: la tubería lo suma sola (criterio). Verifíquelo en la ficha del equipo.",
  sPres:
    "Necesita alimentación propia: la tubería suma el otro conductor (criterio). Únalo a sus luminarias con la letra de encendido."
};
// Bloque de notas de un equipo para el panel de propiedades
function eqProps(el) {
  const c = t => `<p class="ds-crit ds-crit0">${t}</p>`,
    poe = (el.k === "nvr" || el.k === "rack") && eqPoe(el.k);
  return (
    (PL_SEN.has(el.k)
      ? c(
          "Baja tensión o datos: no necesita circuito de 220 V. Elíjalo solo si este equipo se conecta a 220 V. Su tubería no lleva conductores de 220 V (CNE-U 090-212(3) y 340-308(3))."
        )
      : "") +
    (poe && poe.n
      ? c(
          `Si el switch PoE está en este equipo: ${poe.n} equipo${poe.n === 1 ? "" : "s"} del plano (cámaras y Wi-Fi) piden ${fmt(poe.w, 1)} W en sus puertos (${fmt(eqPar("eqPoeCam"), 1)} W por cámara fija y ${fmt(eqPar("eqPoeMov"), 1)} W por cámara con movimiento o Wi-Fi: se cambian en Parámetros › Cargas y circuitos).`
        ) +
        `<div class="ed-pb"><button type="button" class="btn sec sm" data-dsa="poe"${el.p === poe.p ? " disabled" : ""}>Usar ${fmt(poe.p, 0)} W</button></div>`
      : "") +
    (EQ_NOTA[el.k] ? c(EQ_NOTA[el.k]) : "")
  );
}
// Botón «Usar … W»: la potencia con los puertos PoE
function eqUsarPoe() {
  dsSel().forEach(el => {
    if (el.k === "nvr" || el.k === "rack") el.p = eqPoe(el.k).p;
  });
  edCambio();
  edProps();
}
/* ---------- Tuberías de comunicaciones ----------
   Las que llevan datos, señal o baja tensión (Clase 2) y no un circuito de 220 V: las marcadas así (t.com) y las que salen
   de un equipo de baja tensión sin circuito. No toman el circuito de lo que conectan ni se avisan como «sin circuito». */
const eqTubsCom = () => dpCache("com", () => plTubCom(dsD().els));
// Cambia el uso de una tubería a comunicaciones (o de vuelta), con su capa
function eqMarcarCom(t, si) {
  const tub = t.modo === "piso" ? DS_SIS.tubP.capa : DS_SIS.tubT.capa;
  if (si) {
    t.com = true;
    ["ali", "cir", "tab", "cx", "cond", "condA", "sec"].forEach(c => delete t[c]);
    if (t.capa === DS_SIS.tubT.capa || t.capa === DS_SIS.tubP.capa) t.capa = DS_SIS.com.capa;
    dsCapa(t.capa);
  } else {
    t.com = false;
    if (t.capa === DS_SIS.com.capa) t.capa = tub;
    dsCapa(t.capa);
  }
}
/* ¿La tubería que empieza en este equipo es de comunicaciones? Sí en uno de baja tensión sin circuito y en una central
   (grabador, gabinete, alarma) que ya tiene la tubería de su circuito */
const eqEmpiezaCom = s =>
  plSen(s) ||
  (PL_CEN.has(s.k) && dsD().els.some(t => t.t === "tub" && t.cir && !t.com && (t.c0 === s.id || t.c1 === s.id)));
