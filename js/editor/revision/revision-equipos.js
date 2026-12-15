/* EDITOR DE DISEÑO · REVISIÓN DE LOS EQUIPOS MODERNOS
   Reglas del CNE-Utilización para comunicaciones y baja tensión, alarma contra incendio, cargador de vehículo eléctrico
   y puerta de garaje. Las llama dsVerificar() (js/editor/revision/revision.js); no necesitan los ambientes marcados,
   salvo la del garaje:
   - 340-308(3) y 090-212(3): los conductores de comunicaciones y de Clase 2 no comparten tubo ni caja con los de
     alumbrado o fuerza, salvo con una barrera o un compartimento;
   - 370-102(3): los de la alarma contra incendio son independientes de todo otro alambrado;
   - 370-108(1): la alarma contra incendio, en un circuito independiente;
   - 440-300: el cargador de vehículo eléctrico de 20 A o más, en un circuito independiente;
   - 150-704(10): en una vivienda, la puerta eléctrica del garaje en un circuito solo para el garaje. */
function dpVerifEquipos(add) {
  const D = dsD();
  if (!D) return;
  const por = new Map(D.els.map(e => [e.id, e])),
    sims = D.els.filter(e => e.t === "sim" && dsVis(e)),
    tubs = D.els.filter(e => e.t === "tub" && dsVis(e)),
    com = plTubCom(D.els),
    fin = t => [t.c0, t.c1].map(id => por.get(id)).filter(Boolean),
    n = (l, a, b) => `${l.length} ${l.length === 1 ? a : b}`,
    REG =
      "CNE-U 340-308(3) (comunicaciones) y 090-212(3) (Clase 2): sus conductores no van en el mismo tubo ni caja que los de alumbrado o fuerza, salvo separados por una barrera.",
    INC =
      "CNE-U 370-102(3): los conductores de la alarma contra incendio son independientes de todo otro alambrado y no entran en un tubo ni caja ocupados por otro.";
  // Equipos de baja tensión a los que llega la tubería de un circuito de 220 V
  const mal = [false, true].map(inc =>
    tubs.flatMap(t => (t.cir && !com.has(t) ? fin(t).filter(s => plSen(s) && PL_INC.has(s.k) === inc) : []))
  );
  mal.forEach((l, i) => {
    const s = [...new Set(l)];
    if (s.length)
      add(
        "seg",
        `${n(s, "equipo", "equipos")} de ${i ? "alarma contra incendio" : "datos o baja tensión"} en la tubería de un circuito de 220 V`,
        s.map(e => e.id),
        `${i ? INC : REG} Llévelo con su propia tubería; si el equipo se conecta a 220 V, elija su circuito en Propiedades.`
      );
  });
  // Cajas que comparten una tubería de comunicaciones y una de circuito o alimentador
  const cajas = sims.filter(s => {
    if (!PL_PASO.has(s.k) || ["subida", "bajada", "atrav"].includes(s.k)) return false;
    const T = tubs.filter(t => t.c0 === s.id || t.c1 === s.id);
    return T.some(t => com.has(t)) && T.some(t => !com.has(t) && (t.cir || t.ali));
  });
  if (cajas.length)
    add(
      "seg",
      `${n(cajas, "caja", "cajas")} con comunicaciones y 220 V a la vez`,
      cajas.map(e => e.id),
      `${REG} Ponga una caja para cada uno.`
    );
  // Circuitos independientes
  const G = new Map();
  sims.forEach(e => {
    if (!e.cir || !dsClase(e)) return;
    const k = (e.tab || "") + "|" + e.cir;
    (G.get(k) || G.set(k, []).get(k)).push(e);
  });
  const areas = D.els.filter(e => e.t === "lin" && e.ar && e.ar.amb && e.pts.length >= 6),
    enGaraje = e => areas.some(a => a.ar.amb === "gar" && plDentro(e.x, e.y, a.pts)),
    viv = MODE !== "multi" && usoAct() === "viv";
  G.forEach(l => {
    const tb = por.get(l[0].tab),
      nom = `${l[0].cir}${tb && tb.nom ? " de " + tb.nom : ""}`,
      ids = l.map(e => e.id),
      ve = l.filter(e => e.k === "cargVE" && dpCorriente(e) >= 20),
      inc = l.filter(e => e.k === "ciInc"),
      por2 = l.filter(e => e.k === "portM");
    if (ve.length && l.length > 1)
      add(
        "seg",
        `${nom}: el cargador de vehículo eléctrico comparte el circuito`,
        ids,
        "CNE-U 440-300: el equipo de carga de 20 A o más va en un circuito derivado independiente que no alimente otras cargas, salvo su ventilación."
      );
    if (inc.length && l.length > inc.length)
      add(
        "seg",
        `${nom}: la alarma contra incendio comparte el circuito`,
        ids,
        "CNE-U 370-108(1): el sistema de alarma contra incendio se alimenta con un circuito independiente, identificado y con su medio de desconexión pintado de rojo."
      );
    if (viv && por2.length && areas.some(a => a.ar.amb === "gar")) {
      const fuera = l.filter(e => e.k !== "portM" && !enGaraje(e));
      if (fuera.length)
        add(
          "seg",
          `${nom}: la puerta eléctrica del garaje comparte el circuito con ${n(fuera, "salida", "salidas")} de otro ambiente`,
          ids,
          "CNE-U 150-704(10): el garaje con puerta eléctrica lleva un circuito derivado independiente, en el que se conectan también los tomacorrientes y las luminarias del garaje."
        );
    }
  });
}
