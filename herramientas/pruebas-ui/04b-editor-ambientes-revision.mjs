/* Pruebas de la interfaz · Editor de diseño: ambientes, revisión de seguridad, cálculo de iluminación, colocar y ajustar luminarias, exteriores y gradas.
   Se cargan desde herramientas/pruebas-ui.mjs, en el orden del nombre del archivo (el estado de una prueba puede seguir
   en la siguiente: estos archivos 04b… van uno tras otro); reciben los ayudantes comunes. */
export default ({
  prueba,
  ev,
  J,
  cdp,
  esperar,
  raiz,
  join,
  readFileSync,
  writeFileSync,
  mkdtempSync,
  tmpdir,
  dxfR12Problemas,
  dxf2013Problemas,
  poner,
  clic,
  raton,
  dobleClic,
  tecla,
  deshacer,
  ejemplo,
  OX,
  OY,
  abrirPlano,
  clicPlano,
  orden,
  ctrlZ,
  teclaE,
  moverPlano,
  arrastrarPlano
}) => {
  prueba("Ambientes: nombres del plano, tipo de ambiente, detección y ventana", async ok => {
    await ejemplo("uni");
    await abrirPlano();
    // Reconocimiento del nombre: debe empezar con el ambiente (no notas ni leyendas)
    const k = await J(
      `["SALA", "SS.HH.", "BAÑOS MUJERES", "PATIO DE SERVICIO", "COMEDOR - COCINA", "Dorm. 1", "ASENTAMIENTO URBANO", "TOMACORRIENTE - COCINA", "en baños", "Jardinera"].map(plAmbDe)`
    );
    ok(
      k.join() === "sala,bano,bano,lav,coc,dorm,,,,",
      `tipo por el nombre escrito: ${k.map(x => x || "—").join(", ")}`
    );
    const R = await J("dpRotulos().map(r => [r.amb, r.n]).sort()");
    ok(R.length === 3, `tres nombres de ambientes en el plano de prueba (${R.length})`);
    ok(
      R.some(([a, n]) => a === "bano" && n === "BAÑO - COCINA"),
      "texto de dos líneas (COCINA / BAÑO): gana el baño, por prioridad"
    );
    // Detección desde la ventana (sin plantas encuadradas: lo visible en pantalla)
    await clic('#editor [data-pl="amb"]');
    ok(!(await ev("$('ambDlg').hidden")), "la cinta abre la ventana Ambientes");
    await clic('#ambDlg [data-am="detectar"]');
    for (let i = 0; i < 100 && (await ev("AM_OCUP || !AM_RES")); i++) await esperar(100);
    const A = await J(
      "dsD().els.filter(e => e.ar).map(e => ({ n: e.ar.n, amb: e.ar.amb, tp: e.ar.tp, m2: +dsM2(e).toFixed(2), p: !!e.ar.p }))"
    );
    ok(A.length === 2, `dos ambientes detectados (${A.length})`);
    const sala = A.find(a => a.amb === "sala"),
      der = A.find(a => a.amb === "bano");
    ok(sala && sala.n === "SALA" && sala.tp === "tech", "la sala: su nombre, su tipo y techada");
    ok(sala && Math.abs(sala.m2 - 48) < 0.6, `la sala mide unos 48 m² (${sala && sala.m2})`);
    ok(der && /DORMITORIO NIÑOS/.test(der.n), `dos nombres en un mismo ambiente se juntan (${der && der.n})`);
    ok(
      A.every(a => a.p),
      "cada ambiente guarda su punto (para volver a medirlo si cambia la arquitectura)"
    );
    ok(
      (await ev("$('amLista').querySelectorAll('.am-fila:not(.am-cab)').length")) === 2,
      "la ventana lista los dos ambientes"
    );
    ok(
      /50 lx|100 lx/.test(await ev("$('amLista').textContent")) &&
        /150-702\(3\)/.test(await ev("$('amLista').textContent")),
      "muestra la iluminancia de la EM.010 y la regla del CNE"
    );
    // Cambiar el tipo en la ventana: el botón del tipo abre la ventana para elegirlo
    await ev(`(() => { const id = dsD().els.find(e => e.ar && e.ar.amb === "bano").id;
    $('amLista').querySelector('[data-am-tipo="' + id + '"]').click(); return 1; })()`);
    ok(
      await ev("!$('ambDlg').hidden && AM_TAB === 'lux' && !!LX_PICK && LX_G === 'viv'"),
      "el botón del tipo abre la ventana para elegirlo, en los de vivienda"
    );
    await ev(`document.querySelector('#lxLista [data-lx-pick="dorm"]').click(); 1`);
    ok(
      (await J("dsD().els.filter(e => e.ar && e.ar.amb === 'dorm').length")) === 1,
      "el tipo cambiado en la ventana queda en el ambiente"
    );
    // Detectar otra vez no duplica
    await clic('#ambDlg [data-am="detectar"]');
    for (let i = 0; i < 100 && (await ev("AM_OCUP")); i++) await esperar(100);
    ok((await J("dsD().els.filter(e => e.ar).length")) === 2, "detectar otra vez no duplica los ambientes");
    await ev("ambCerrar(); 1");
    // Propiedades del área y validación al guardar
    await ev("dsVerIds([dsD().els.find(e => e.ar && e.ar.amb === 'sala').id]); 1");
    ok(
      await ev("!!document.querySelector('[data-dsa=\"ambtipo\"]')"),
      "las propiedades del área tienen el tipo de ambiente"
    );
    ok(
      (await J("disValido(JSON.parse(JSON.stringify(EPL.dis))).els.filter(e => e.ar && e.ar.amb).length")) === 2 &&
        !(await J(
          "!!(disValido({ els: [{ id: 'd1', t: 'lin', pts: [0,0,1,0,1,1], c: true, capa: 'E-AREAS', ar: { tp: 'tech', n: 'x', amb: 'constructor' } }] }).els[0].ar.amb)"
        )),
      "el tipo de ambiente se guarda y se valida"
    );
    ok(
      (await J("dpRotuloEn(dsD().els.find(e => e.ar && e.ar.amb === 'sala').pts).n")) === "SALA",
      "al marcar un área con un clic se propone el nombre escrito adentro"
    );
    // Ocultar las áreas (cinta › Áreas y ambientes): solo la vista; siguen en el proyecto y en las verificaciones
    const v0 = await J("dsVerificar().length");
    await clic("#dsVerAreas");
    ok(
      !(await J("dsCapa('E-AREAS').vis")) &&
        (await J("dsD().els.filter(e => e.ar && e.ar.amb).length")) === 2 &&
        (await J("dsVerificar().length")) === v0,
      "«Mostrar las áreas» las oculta sin quitarlas ni cambiar la revisión"
    );
    await ev("plHerr('areaR'); 1");
    ok(
      (await J("dsCapa('E-AREAS').vis")) && (await ev("$('dsVerAreas').checked")),
      "al marcar un área nueva, las áreas ocultas se vuelven a mostrar"
    );
    await ev("plHerr(null); 1");
    await clic('[data-ed="cancelar"]');
    await ev(
      "document.querySelector('.welcome:not([hidden]) .vw-btn.def, .welcome:not([hidden]) .btn:not(.sec)')?.click(); 1"
    );
  });

  prueba("Revisión: reglas de seguridad del CNE por ambiente (baño, lavandería, circuitos y escalera)", async ok => {
    await ejemplo("uni");
    await abrirPlano();
    await ev("document.body.classList.remove('sin-acceso'); $('acceso').hidden = true; 1");
    // Ambientes: baño (x 0–6), lavandería (x 6–10) y una escalera dentro del baño; la columna (círculo en 3, 4) es
    // la ducha, marcada a mano desde la arquitectura
    const R = await J(`(() => {
    const X = ${OX}, Y = ${OY}, ar = (x0, y0, x1, y1, amb) => dsAgregar({ t: "lin", c: true, capa: "E-AREAS", pts: [X + x0, Y + y0, X + x1, Y + y0, X + x1, Y + y1, X + x0, Y + y1], ar: { tp: "tech", n: "", amb } });
    ar(0, 0, 6, 8, "bano"); ar(6, 0, 10, 8, "lav"); ar(4.5, 6.5, 5.5, 7.5, "esc");
    const tb = dsAgregar({ t: "sim", k: "tab", x: X + 0.5, y: Y + 0.5, r: 0, capa: "E-TABLEROS", nom: "TG", nc: 6 }),
      s = (k, x, y, cir, o = {}) => dsAgregar({ t: "sim", k, x: X + x, y: Y + y, r: 0, capa: "E-DIBUJO", cir, tab: tb.id, ...o });
    s("toma", 3.3, 4, "C-1"); s("toma", 3.8, 4, "C-1"); s("int", 3, 4.5, "C-1");
    s("toma", 8, 6, "C-2"); s("luz", 2, 7, "C-2");
    s("aire", 8, 2, "C-3", { p: 1500 }); s("toma", 1, 1, "C-3");
    s("fza", 1, 3, "C-4", { p: 4000 }); s("toma", 1, 2, "C-4");
    s("luz", 5, 7, "C-5", { enc: "a" }); s("int3", 4.6, 6.6, "C-5", { enc: "a" });
    const col = PL_MOD.trazos.find(t => t.ent === "CIRCLE");
    PL_ASEL.clear(); PL_ASEL.add(col.e);
    return { tb: tb.id };
  })()`);
    await ev("edMenuAccion('ducha'); 1");
    ok(
      (await J("EPL.duchas.length")) === 1,
      "la ducha se marca desde la arquitectura (clic derecho › Es una ducha o tina)"
    );
    ok((await J("dpDuchas().length")) === 1, "la ducha marcada se reconoce");
    const V = await J("dsVerificar().map(o => [o.nivel, o.t])"),
      hay = (nv, re) => V.some(([n, t]) => n === nv && re.test(t));
    ok(hay("seg", /tomacorriente a 0\.15 m de la ducha/), "150-702(14): tomacorriente a menos de 500 mm de la ducha");
    ok(hay("aviso", /tomacorriente a 0\.65 m de la ducha/), "150-702(14): a menos de 1 m, aviso");
    ok(
      hay("seg", /interruptor a 0\.35 m de la ducha/),
      "170-326(3): interruptor al alcance desde la ducha (criterio 0.6 m)"
    );
    ok(hay("seg", /C-2.*lavandería comparten el circuito/), "150-704(7): la lavandería sin circuito independiente");
    ok(hay("seg", /C-3.*aire acondicionado comparte/), "150-704(12): el aire acondicionado sin circuito independiente");
    ok(hay("seg", /C-4.*20\.20 A comparte/), "150-702(2): carga de más de 15 A sin circuito independiente");
    ok(hay("seg", /tres vías/), "170-328: escalera con un solo interruptor de tres vías");
    ok(V[0][0] === "seg", "lo de seguridad va primero en la lista");
    // Con el segundo interruptor de tres vías, la escalera cumple
    await ev(
      `(() => { dsAgregar({ t: "sim", k: "int3", x: ${OX} + 5.4, y: ${OY} + 7.4, r: 0, capa: "E-DIBUJO", cir: "C-5", tab: "${R.tb}", enc: "a" }); return 1; })()`
    );
    ok(
      !(await J("dsVerificar().some(o => /tres vías/.test(o.t))")),
      "con interruptores de tres vías arriba y abajo, la escalera cumple"
    );
    // Diferencial: el circuito del cálculo (con el diseño) sin diferencial
    const dif =
      await J(`(() => { const L0 = LAST; LAST = { circ: [{ src: { t: "plano", tab: "${R.tb}", cir: "C-1" } }] };
    const v = dsVerificar().some(o => o.nivel === "seg" && /sin interruptor diferencial/.test(o.t));
    LAST = { circ: [{ src: { t: "plano", tab: "${R.tb}", cir: "C-1" }, idName: "ID-1" }] };
    const w = dsVerificar().some(o => /sin interruptor diferencial/.test(o.t));
    LAST = L0; return [v, w]; })()`);
    ok(dif[0] && !dif[1], "150-700(13): tomacorriente del baño sin diferencial (y con ID-1, cumple)");
    // Salidas por circuito: los interruptores no son salidas (como en el cálculo); 12 tomacorrientes (y un interruptor) cumplen; el alumbrado va por la carga
    const sal = await J(`(() => { const X = ${OX}, Y = ${OY}, n = [];
      for (let i = 0; i < 12; i++) n.push(dsAgregar({ t: "sim", k: "toma", x: X + 1 + i * 0.3, y: Y + 5, r: 0, capa: "E-TOMACORRIENTES", cir: "C-9", tab: "${R.tb}" }).id);
      dsAgregar({ t: "sim", k: "int", x: X + 1, y: Y + 5.5, r: 0, capa: "E-ALUMBRADO", cir: "C-9", tab: "${R.tb}" });
      const a = dsVerificar().some(o => /^C-9.*salidas/.test(o.t));
      dsAgregar({ t: "sim", k: "toma", x: X + 5, y: Y + 5, r: 0, capa: "E-TOMACORRIENTES", cir: "C-9", tab: "${R.tb}" });
      const b = dsVerificar().find(o => /^C-9.*salidas/.test(o.t));
      return [a, b ? b.t : ""]; })()`);
    ok(
      !sal[0] && /13 salidas/.test(sal[1]),
      "la revisión cuenta como salidas solo las que tienen carga (el interruptor no), como el cálculo"
    );
    // Criterio editable del alcance desde la ducha
    await ev(
      "revAbrir(); $('revDuc').value = '0.3'; $('revDuc').dispatchEvent(new Event('change', { bubbles: true })); 1"
    );
    ok(
      (await J("dsCrit().duc")) === 0.3 && !(await J("dsVerificar().some(o => /interruptor a 0.35 m/.test(o.t))")),
      "el alcance desde la ducha es un criterio editable"
    );
    ok(
      /de seguridad/.test(await ev("$('revNota').textContent")) &&
        (await ev("!!document.querySelector('#revLista .rev-it.seg .rev-seg')")),
      "la ventana marca lo de seguridad"
    );
    await ev("revCerrar(); 1");
    ok(
      (await J("planoValido({ ...EPL, duchas: [EPL.duchas[0], -1, 'x'] }).duchas.length")) === 1,
      "la ducha marcada se guarda y se valida"
    );
    // Los rectángulos se ven al marcar (o con la revisión abierta); clic derecho dentro de uno elige esa ducha o tina
    ok(await J("DP_VER_DUCHAS"), "al marcar una ducha se ven los rectángulos");
    const ePrim = await J("EPL.duchas[0]"),
      cen =
        await J(`(() => { const u = dpDuchas()[0], [X, Y] = plAPant((u.caja[0] + u.caja[2]) / 2, (u.caja[1] + u.caja[3]) / 2), r = plBase.getBoundingClientRect();
      return [r.left + (X * r.width) / plBase.width, r.top + (Y * r.height) / plBase.height]; })()`);
    await ev("DS_SEL.clear(); PL_ASEL.clear(); 1");
    for (const type of ["mousePressed", "mouseReleased"])
      await cdp("Input.dispatchMouseEvent", { type, x: cen[0], y: cen[1], button: "right", buttons: 2, clickCount: 1 });
    await esperar(150);
    ok(
      (await J("[...PL_ASEL]")).join() === String(ePrim) &&
        /No es una ducha o tina/.test(await ev("ED_MENU.hidden ? '' : ED_MENU.textContent")),
      "clic derecho dentro del rectángulo: elige la ducha y ofrece «No es una ducha o tina»"
    );
    await ev("edMenuCerrar(); 1");
    // Una reconocida por el nombre de su bloque también se puede quitar (y no vuelve a reconocerse)
    const eAuto = await J(
      `(() => { const t = PL_MOD.trazos.find(t => t.ent === "LINE" && t.e !== ${ePrim}); t.bl = "TINA-01"; return t.e; })()`
    );
    ok(
      (await J(`dpDuchas().find(u => u.e === ${eAuto})?.por || ""`)).includes("bloque «TINA-01»"),
      "se reconoce por el nombre de su bloque"
    );
    await ev(`revAbrir(); 1`);
    ok(
      (await J("document.querySelectorAll('#revLista [data-revdq]').length")) === 2 &&
        /Reconocida por su bloque/.test(await ev("$('revLista').textContent")),
      "la revisión lista las duchas y tinas con su origen y «Quitar»"
    );
    await ev(`document.querySelector('#revLista [data-revdq="${eAuto}"]').click(); 1`);
    ok(
      !(await J(`dpDuchas().some(u => u.e === ${eAuto})`)) && (await J(`EPL.noduchas.includes(${eAuto})`)),
      "«Quitar» saca también la reconocida por su nombre"
    );
    ok(
      (await J(`planoValido({ ...EPL, noduchas: [${eAuto}, -3, 'x'] }).noduchas.join()`)) === String(eAuto),
      "la ducha quitada se guarda y se valida"
    );
    await ev(`PL_ASEL.clear(); PL_ASEL.add(${eAuto}); edMenuAccion('ducha'); 1`);
    ok(
      (await J(`dpDuchas().some(u => u.e === ${eAuto} && u.m)`)) && !(await J("!!EPL.noduchas")),
      "volver a marcarla la recupera"
    );
    await ev("revCerrar(); DP_VER_DUCHAS = false; 1");
    ok(!(await J("dpVerDuchas()")), "fuera de la revisión, «Ocultar las duchas y tinas» las quita de la vista");
    await clic('[data-ed="cancelar"]');
    await ev(
      "document.querySelector('.welcome:not([hidden]) .vw-btn.def, .welcome:not([hidden]) .btn:not(.sec)')?.click(); 1"
    );
  });

  prueba(
    "Cálculo de iluminación: pestaña por ambiente, tipo de luminaria del ambiente, FU del fabricante y aviso en la revisión",
    async ok => {
      await ejemplo("uni");
      await abrirPlano();
      await ev("document.body.classList.remove('sin-acceso'); $('acceso').hidden = true; 1");
      // Oficina de 6 × 4 m (EM.010 «ofi2», 500 lx) con 3 paneles de 4000 lm
      const R = await J(`(() => {
    const X = ${OX}, Y = ${OY}, u = 1 / EPL.f, D = dsD();
    D.lums = [{ id: "L1", n: "Panel LED", w: 40, lm: 4000 }, { id: "L2", n: "Downlight LED", w: 18, lm: 1800 }];
    const a = dsAgregar({ t: "lin", c: true, capa: "E-AREAS", pts: [X, Y, X + 6 * u, Y, X + 6 * u, Y + 4 * u, X, Y + 4 * u], ar: { tp: "tech", n: "Oficina prueba", amb: "ofi2" } });
    [1, 3, 5].forEach(x => dsAgregar({ t: "sim", k: "luz", x: X + x * u, y: Y + u, r: 0, capa: "E-ALUMBRADO", lt: "L1" }));
    edCambio();
    return { a: a.id };
  })()`);
      const area = `ilCalc().areas.find(a => a.id === ${JSON.stringify(R.a)})`;
      await clic('#editor [data-pl="ilum"]');
      ok(
        !(await J("$('ambDlg').hidden || $('amPaneCal').hidden")) && (await J("AM_TAB")) === "cal",
        "la cinta abre la pestaña Cálculo de iluminación"
      );
      const A = await J(area),
        fila = () => ev(`$('ilLista').querySelector('[data-il-lt="${R.a}"]').closest('.il-fila').textContent`);
      ok(
        A.Em === 500 && A.n === 3 && A.estado === "bajo" && A.N > 3 && A.ref === "L1",
        `oficina con 3 paneles: pide 500 lx, faltan luminarias (${A.N} necesarias, ${Math.round(A.EmR)} lx)`
      );
      const f1 = await fila();
      ok(/Bajo lo pedido/.test(f1) && new RegExp(`faltan ${A.N - 3}`).test(f1), "la fila dice cuántas faltan");
      ok(
        await J("dsVerificar().some(o => o.nivel === 'aviso' && /menos iluminancia que la pedida/.test(o.t))"),
        "la revisión avisa del ambiente con menos iluminancia que la pedida"
      );
      // Tipo de luminaria del ambiente: con el downlight hacen falta más
      await poner(`#ilLista [data-il-lt="${R.a}"]`, "L2");
      const B = await J(area);
      ok(
        B.ref === "L2" && B.N > A.N && (await J(`dsD().els.find(e => e.id === ${JSON.stringify(R.a)}).ar.lt`)) === "L2",
        "el tipo elegido para el ambiente se guarda y da otra cantidad"
      );
      // FU del fabricante en la ventana de tipos; al cerrarla se vuelve a la pestaña
      await clic('#amPaneCal [data-il="lum"]');
      ok(!(await J("$('lumDlg').hidden")) && (await J("$('ambDlg').hidden")), "«Tipos de luminaria» abre su ventana");
      await poner("#luLista [data-lu-k=fu]", "0.9");
      ok((await J("dsD().lums[0].fu")) === 0.9, "el FU del fabricante queda en el tipo");
      await ev("lumCerrar(); 1");
      ok(
        !(await J("$('ambDlg').hidden")) && (await J("AM_TAB")) === "cal",
        "al cerrar Tipos de luminaria se vuelve al cálculo"
      );
      await poner(`#ilLista [data-il-lt="${R.a}"]`, "");
      const C = await J(area);
      ok(C.fuFab && C.fu === 0.9 && C.N < A.N, `con el FU del fabricante (0.9) hacen falta menos (${C.N})`);
      // Con las que faltan, cumple y el aviso se va
      await J(`(() => {
    const X = ${OX}, Y = ${OY}, u = 1 / EPL.f;
    for (let i = 0; i < ${A.N}; i++) dsAgregar({ t: "sim", k: "luz", x: X + (0.5 + (i % 5)) * u, y: Y + 3 * u, r: 0, capa: "E-ALUMBRADO", lt: "L1" });
    edCambio();
    return 1;
  })()`);
      await ev("ambRender(); 1");
      ok(
        (await J(area)).estado === "ok" && /Cumple/.test(await fila()),
        "con las luminarias necesarias, el ambiente cumple"
      );
      ok(
        !(await J("dsVerificar().some(o => /menos iluminancia que la pedida/.test(o.t))")),
        "sin el aviso en la revisión"
      );
      ok(/kWh al año/.test(await ev("$('ilLista').textContent")), "el total muestra la energía al año");
      // Memoria: el resultado lleva el cálculo de iluminación (r.ilum) y el Excel y el expediente lo muestran
      const M = JSON.parse(
        await ev(`(async () => {
    const L0 = LAST, p = estado();
    p.PLANO = EPL;
    LAST = calcular(p);
    try {
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(await exportar());
      const ws = wb.getWorksheet("Iluminación"), fx = [];
      ws.eachRow(rw => rw.eachCell(c => c.formula && fx.push(c.formula)));
      const hojas = wb.worksheets.map(w => w.name),
        ex = expediente(LAST, "formal", []);
      return JSON.stringify({ ilum: !!LAST.ilum, hojas, fx: fx.join(" "), anexos: hojas.indexOf("Anexos") - hojas.indexOf("Iluminación"), ex: /Cálculo de iluminación/.test(ex) && /Reporte de consumo energético/.test(ex) && /Limpieza|Ambiente limpio/.test(ex) });
    } finally {
      LAST = L0;
    }
  })()`)
      );
      ok(
        M.ilum && M.hojas.includes("Iluminación") && M.anexos === 1,
        "el Excel lleva la hoja Iluminación antes de Anexos"
      );
      ok(
        /ROUNDUP\(/.test(M.fx) && /\*\$E\$\d+\*\$E\$\d+\/1000/.test(M.fx),
        "la hoja calcula con fórmulas: luminarias necesarias y energía con las horas y los días"
      );
      ok(M.ex, "el expediente lleva el cálculo de iluminación, sus suposiciones y el reporte de energía");
      await ev("ambCerrar(); 1");
      await clic('[data-ed="cancelar"]');
      await ev(
        "document.querySelector('.welcome:not([hidden]) .vw-btn.def, .welcome:not([hidden]) .btn:not(.sec)')?.click(); 1"
      );
    }
  );

  prueba("Colocar luminarias: matriz uniforme y centrada, vista previa y deshacer", async ok => {
    await ejemplo("uni");
    await abrirPlano();
    await ev("document.body.classList.remove('sin-acceso'); $('acceso').hidden = true; 1");
    // La matriz: centrada, con la misma separación y la mitad hacia las paredes
    const M = await J(`(() => {
    const r = (w, h) => [0, 0, w, 0, w, h, 0, h];
    const of = lcMatriz(r(6, 4), 6, 1, 3),
      pa = lcMatriz(r(10, 2), 2, 1, 3),
      L = [0, 0, 8, 0, 8, 3, 3, 3, 3, 8, 0, 8],
      el = lcMatriz(L, 5, 1, 3),
      c = Math.cos(Math.PI / 6), s = Math.sin(Math.PI / 6),
      rot = lcMatriz(r(6, 4).map((v, i, a) => (i % 2 ? a[i - 1] * s + v * c : v * c - a[i + 1] * s)), 6, 1, 3);
    return {
      of: of && [of.nx, of.ny, of.su, of.sv, of.pos.map(p => p.x + "," + p.y).join(" ")],
      pa: pa && [pa.nx, pa.ny, pa.su, pa.sv],
      el: el && [el.pos.length, el.pos.every(p => plDentro(p.x, p.y, L))],
      rot: rot && [rot.nx * rot.ny, Math.round(rot.su * 100), Math.round(rot.sv * 100), Math.round(rot.ang)]
    };
  })()`);
    ok(
      M.of && M.of[0] === 3 && M.of[1] === 2 && M.of[2] === 2 && M.of[3] === 2 && M.of[4] === "1,1 3,1 5,1 1,3 3,3 5,3",
      `oficina 6 × 4 con 6: matriz 3 × 2 cada 2 m, a 1 m de las paredes (${M.of})`
    );
    ok(
      M.pa && M.pa[0] === 4 && M.pa[1] === 1 && M.pa[2] === 2.5,
      `pasadizo 10 × 2 con 2: la separación máxima pide 4 en fila cada 2.5 m (${M.pa})`
    );
    ok(M.el && M.el[0] >= 5 && M.el[1], `ambiente en L: todas dentro y al menos las pedidas (${M.el})`);
    ok(
      M.rot && M.rot[0] === 6 && M.rot[1] === 200 && M.rot[2] === 200 && Math.abs(M.rot[3]) === 30,
      `ambiente girado 30°: la matriz se alinea con sus muros (${M.rot})`
    );
    // En el plano: una oficina sin luminarias y una sala con una
    const R = await J(`(() => {
    const X = ${OX}, Y = ${OY}, u = 1 / EPL.f, D = dsD();
    D.lums = [{ id: "L1", n: "Panel LED", w: 40, lm: 4000 }];
    dsAgregar({ t: "lin", c: true, capa: "E-AREAS", pts: [X, Y, X + 6 * u, Y, X + 6 * u, Y + 4 * u, X, Y + 4 * u], ar: { tp: "tech", n: "Oficina auto", amb: "ofi2" } });
    dsAgregar({ t: "lin", c: true, capa: "E-AREAS", pts: [X + 8 * u, Y, X + 13 * u, Y, X + 13 * u, Y + 4 * u, X + 8 * u, Y + 4 * u], ar: { tp: "tech", n: "Sala auto", amb: "ofi2" } });
    dsAgregar({ t: "sim", k: "luz", x: X + 9 * u, y: Y + u, r: 0, capa: "E-ALUMBRADO", lt: "L1" });
    edCambio();
    return { n0: D.els.length };
  })()`);
    const area = nom => `ilCalc().areas.find(a => a.nom === ${JSON.stringify(nom)})`,
      nLum = "dsD().els.filter(e => e.t === 'sim' && e.lt === 'L1').length";
    await esperar(700);
    await ev("ilAbrir(); 1");
    await clic('#amPaneCal [data-il="auto"]');
    ok(
      !(await J("$('lcDlg').hidden")) && (await J("$('ambDlg').hidden")),
      "«Colocar luminarias» abre su ventana desde el cálculo"
    );
    const of = await J(area("Oficina auto")),
      filas = await J(
        "[...document.querySelectorAll('#lcDlg .lc-fila')].map(f => [f.querySelector('[data-lc-si]')?.checked, f.textContent])"
      );
    const fo = filas.find(f => /Oficina auto/.test(f[1])),
      fs = filas.find(f => /Sala auto/.test(f[1]));
    ok(fo && fo[0] && /3 × 2/.test(fo[1]), "la oficina sin luminarias viene marcada con su matriz 3 × 2");
    ok(fs && !fs[0] && /ya tiene/.test(fs[1]), "la sala que ya tiene luminarias no se toca (solo ambientes sin)");
    // Vista previa: la línea de comandos pregunta; N vuelve a la ventana
    await clic('#lcDlg [data-lc="ver"]');
    ok(
      (await J("$('lcDlg').hidden")) &&
        /¿Colocar 6 luminarias/.test(await ev("$('plCmdL').textContent")) &&
        (await J("LC.vista.length")) >= 1,
      "la vista previa cierra la ventana y pregunta en la línea de comandos"
    );
    await ev("LC.pedido('N'); 1");
    ok(!(await J("$('lcDlg').hidden")) && (await J(nLum)) === 1, "con N vuelve a la ventana sin colocar nada");
    // Colocar: la oficina cumple; el diseño vuelve al cálculo
    await clic('#lcDlg [data-lc="colocar"]');
    const of2 = await J(area("Oficina auto"));
    ok(
      (await J(nLum)) === 7 && of2.n === 6 && of2.estado === "ok" && of.estado === "sinLum",
      `colocadas las 6 de la oficina: cumple (${Math.round(of2.EmR)} lx)`
    );
    ok(
      (await J("$('lcDlg').hidden")) && !(await J("$('ambDlg').hidden")) && (await J("AM_TAB")) === "cal",
      "al colocar se vuelve al cálculo de iluminación"
    );
    // Ctrl+Z deshace todo de una vez
    await ev("edHist(-1); 1");
    ok((await J(nLum)) === 1 && (await J(area("Oficina auto"))).n === 0, "deshacer quita todas las colocadas");
    // «Todos»: reemplaza la que tiene la sala por su matriz
    await ev("lcAbrir(); $('lcModo').value = 'todos'; LC.render(); 1");
    await clic('#lcDlg [data-lc="colocar"]');
    const sa = await J(area("Sala auto"));
    ok(
      sa.n >= sa.N && sa.N > 1 && (await J(nLum)) === 6 + sa.n,
      `«Todos» reemplaza la luminaria de la sala por su matriz (${sa.n})`
    );
    ok((await J("dsD().els.length")) === R.n0 - 1 + 6 + sa.n, "la luminaria que tenía la sala se quitó");
    // Separación máxima del tipo de luminaria: se elige (haz cerrado 1.0) o se escribe otro valor
    await ev("ambCerrar(); lumAbrir(); 1");
    const sepTxt = await ev(
      "[...document.querySelector('#luLista [data-lu-k=sepT]').options].map(o => o.textContent).join('|')"
    );
    ok(
      /Del proyecto · 1.5\|Haz abierto · 1.5\|Haz medio · 1.2\|Haz cerrado · 1.0\|Otro valor/.test(sepTxt),
      `Tipos de luminaria: separación máxima del proyecto, usual u otra (${sepTxt})`
    );
    await poner("#luLista [data-lu-k=sepT]", "1");
    const rs = () => J(`lcPropuesta().find(x => x.a.nom === "Oficina auto").rs`);
    ok((await J("dsD().lums[0].sep")) === 1 && (await rs()) === 1, "con «Haz cerrado» se coloca con 1.0 × altura útil");
    await poner("#luLista [data-lu-k=sepT]", "otro");
    ok(
      !!(await J("document.querySelector('#luLista [data-lu-k=sep]')")),
      "«Otro valor» muestra el número para escribir"
    );
    await poner("#luLista [data-lu-k=sep]", "0.8");
    ok(
      (await J("dsD().lums[0].sep")) === 0.8 &&
        (await rs()) === 0.8 &&
        (await J("document.querySelector('#luLista [data-lu-k=sepT]').value")) === "otro",
      "el valor escrito (0.8) queda en el tipo"
    );
    await poner("#luLista [data-lu-k=sepT]", "");
    ok(!(await J("'sep' in dsD().lums[0]")) && (await rs()) === 1.5, "«Del proyecto» vuelve al valor de Parámetros");
    await ev("lumCerrar(); $('lcModo').value = 'sin'; ambCerrar(); 1");
    await clic('[data-ed="cancelar"]');
    await ev(
      "document.querySelector('.welcome:not([hidden]) .vw-btn.def, .welcome:not([hidden]) .btn:not(.sec)')?.click(); 1"
    );
  });

  prueba("Ajustar distribución: matriz, distancia a la pared, central + perimetral, aplicar y deshacer", async ok => {
    await ejemplo("uni");
    await abrirPlano();
    await ev("document.body.classList.remove('sin-acceso'); $('acceso').hidden = true; 1");
    // Una oficina de 6 × 4 m con una luminaria que ya tiene su circuito
    const R = await J(`(() => {
      const X = ${OX}, Y = ${OY}, u = 1 / EPL.f, D = dsD();
      D.lums = [{ id: "L1", n: "Panel LED", w: 40, lm: 4000 }, { id: "L2", n: "Dicroico", w: 7, lm: 500 }];
      const ar = dsAgregar({ t: "lin", c: true, capa: "E-AREAS", pts: [X, Y, X + 6 * u, Y, X + 6 * u, Y + 4 * u, X, Y + 4 * u], ar: { tp: "tech", n: "Oficina ajuste", amb: "ofi2" } });
      const lu = dsAgregar({ t: "sim", k: "luz", x: X + 3 * u, y: Y + 2 * u, r: 0, capa: "E-ALUMBRADO", lt: "L1", cir: "C-1", tab: "T9", enc: "a" });
      // Un jardín no techado sin luminarias
      dsAgregar({ t: "lin", c: true, capa: "E-AREAS", pts: [X, Y + 5 * u, X + 4 * u, Y + 5 * u, X + 4 * u, Y + 7 * u, X, Y + 7 * u], ar: { tp: "libre", n: "Jardín ajuste", amb: "patio" } });
      edCambio();
      return { id: ar.id, lu: lu.id, I: JSON.stringify(ar.id), LU: JSON.stringify(lu.id), u, X, Y };
    })()`);
    const res = () => ev("$('adRes').textContent"),
      vista = () =>
        J(
          "AD.vista.L.map(p => [Math.round((p.x - " +
            R.X +
            ") / " +
            R.u +
            " * 100) / 100, Math.round((p.y - " +
            R.Y +
            ") / " +
            R.u +
            " * 100) / 100, p.lt, p.k])"
        ),
      nLum = `ilCalc().areas.find(a => a.id === ${R.I})`;
    // Clic derecho: en el ambiente o en sus luminarias
    ok(
      (await J(`adAmbDe([dsD().els.find(e => e.id === ${R.I})])`)) === R.id &&
        (await J(`adAmbDe([dsD().els.find(e => e.id === ${R.LU})])`)) === R.id,
      "el clic derecho la ofrece en el ambiente y en sus luminarias"
    );
    // Área no techada sin luminarias: no es un incumplimiento y «Colocar luminarias» no la elige sola
    const jar = await J(
      `(() => { const R = ilCalc(), a = R.areas.find(x => x.nom === "Jardín ajuste"); return [a.estado, a.libre, R.areas.filter(x => x.estado === "sinLum").length]; })()`
    );
    ok(
      jar[0] === "libre" && jar[1] === true && jar[2] === 0,
      `jardín no techado sin luminarias: «No techada, sin luminarias», no cuenta como que falta (${jar})`
    );
    ok(
      (await J(`lcPropuesta().find(x => x.a.nom === "Jardín ajuste").si`)) === false,
      "«Colocar luminarias» no lo elige solo (se marca si se ilumina)"
    );
    await ev(`adAbrir(${R.I}); 1`);
    ok(
      !(await J("$('adDlg').hidden")) &&
        (await J("AD.o.f")) === "mat" &&
        (await J("[AD.o.nx, AD.o.ny].join('x')")) === "3x2",
      "se abre con la distribución automática: matriz 3 × 2"
    );
    ok(
      (await J("getComputedStyle($('adDlg')).pointerEvents")) === "none" &&
        (await J("getComputedStyle($('adDlg')).backgroundColor")) === "rgba(0, 0, 0, 0)",
      "sin fondo oscuro: el plano se ve y se puede acercar detrás"
    );
    let v = await vista();
    ok(
      v.length === 6 &&
        v.map(p => p[0] + "," + p[1]).join(" ") === "1,1 3,1 5,1 1,3 3,3 5,3" &&
        /cumple/.test(await res()),
      `vista previa en el plano: 6 luminarias centradas, y cumple (${await res()})`
    );
    ok(
      await J(`adOculta(dsD().els.find(e => e.id === ${R.LU}))`),
      "la luminaria que se reemplaza no se dibuja mientras la ventana está abierta (la vista previa va en su lugar)"
    );
    // Menos columnas: el resultado se actualiza al instante
    await poner("#adC [data-ad-v=nx]", "2");
    v = await vista();
    ok(v.length === 4 && /bajo lo pedido/.test(await res()), `2 × 2: 4 luminarias, bajo lo pedido (${await res()})`);
    // Distancia a la pared escrita: la separación sale de ella
    await poner("#adC [data-ad-v=nx]", "3");
    await poner("#adC [data-ad-v=pu]", "0.5");
    v = await vista();
    ok(
      v
        .filter(p => p[1] === 1)
        .map(p => p[0])
        .join(",") === "0.5,3,5.5" && /2[.,]50 m a lo largo/.test(await res()),
      `a 0.5 m de la pared: columnas en 0.5, 3 y 5.5 m, cada 2.5 m (${await res()})`
    );
    await poner("#adC [data-ad-v=pu]", "5");
    ok(/mayor que la mitad/.test(await res()), "avisa si la distancia a la pared pasa la mitad del ambiente");
    await poner("#adC [data-ad-v=pu]", "");
    // Central + perimetral: una al centro y cuatro dicroicos en las esquinas, a 0.6 m de las paredes
    await clic('#adC [data-ad-f="cp"]');
    v = await vista();
    ok(
      v.length === 5 &&
        v
          .filter(p => p[2] === "L1")
          .map(p => p[0] + "," + p[1])
          .join() === "3,2" &&
        v
          .filter(p => p[2] === "L2")
          .map(p => p[0] + "," + p[1])
          .join(" ") === "0.6,0.6 5.4,0.6 5.4,3.4 0.6,3.4" &&
        v.filter(p => p[2] === "L2").every(p => p[3] === "luzEmp"),
      `central + 4 dicroicos empotrados en las esquinas (${JSON.stringify(v)})`
    );
    await poner("#adC [data-ad-v=n2]", "8");
    v = await vista();
    ok(
      v.filter(p => p[2] === "L2").length === 8 && /1 × L1.*8 × L2/.test(await res()),
      `8 perimetrales: esquinas y pares en los lados (${await res()})`
    );
    // Aplicar: reemplaza, conserva circuito y letra, guarda la distribución
    await clic('#adDlg [data-ad="aplicar"]');
    const a = await J(nLum),
      nuevas = await J(
        `dsD().els.filter(e => ${JSON.stringify(a.ids)}.includes(e.id)).map(e => [e.lt, e.cir, e.tab, e.enc].join("|"))`
      );
    ok(
      (await J("$('adDlg').hidden")) && a.n === 9 && !a.ids.includes(R.lu),
      `al aplicar: 9 luminarias y la anterior se quitó (${a.n})`
    );
    ok(
      nuevas.every(x => /^L[12]\|C-1\|T9\|a$/.test(x)),
      "las nuevas conservan el circuito, el tablero y la letra de encendido"
    );
    ok(
      (await J(`dsD().els.find(e => e.id === ${R.I}).ar.dist.f`)) === "cp" &&
        (await J(`dsD().els.find(e => e.id === ${R.I}).ar.dist.n2`)) === 8,
      "la distribución queda guardada en el ambiente"
    );
    await ev(`adAbrir(${R.I}); 1`);
    ok((await J("AD.o.f")) === "cp" && (await J("AD.o.n2")) === 8, "al volver a abrir, la misma distribución");
    await clic('#adDlg [data-ad="cerrar"]');
    ok(
      !(await J(`dsD().els.filter(e => e.t === "sim").some(adOculta)`)),
      "al cerrar la ventana, las luminarias del ambiente se ven de nuevo"
    );
    // Validación al abrir el proyecto: solo datos válidos
    ok(
      (await J("JSON.stringify(valDist({ f: 'cp', nx: 99, pu: -1, d2: 0.6, k: 'luz', lt2: 'x' }))")) ===
        '{"f":"cp","k":"luz","d2":0.6}',
      "al abrir un proyecto se quitan los valores no válidos de la distribución"
    );
    // Ctrl+Z deshace todo de una vez
    await ev("edHist(-1); 1");
    ok((await J(nLum)).n === 1 && (await J(nLum)).ids.includes(R.lu), "deshacer vuelve a la luminaria que tenía");
    // Desde el cálculo de iluminación y desde «Colocar luminarias»: al cerrar, se vuelve a esa ventana
    await ev("ilAbrir(); 1");
    await clic(`#amPaneCal [data-il-adj="${R.id}"]`);
    ok(
      !(await J("$('adDlg').hidden")) && (await J("$('ambDlg').hidden")),
      "«Ajustar» del cálculo de iluminación la abre"
    );
    await clic('#adDlg [data-ad="cerrar"]');
    ok(!(await J("$('ambDlg').hidden")) && (await J("AM_TAB")) === "cal", "al cerrarla se vuelve al cálculo");
    await ev("ambCerrar(); lcAbrir(); $('lcModo').value = 'todos'; LC.render(); 1");
    await clic(`#lcDlg [data-lc-adj="${R.id}"]`);
    ok(!(await J("$('adDlg').hidden")) && (await J("$('lcDlg').hidden")), "«Ajustar…» de Colocar luminarias la abre");
    await ev("$('adDlg').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); 1");
    ok(
      (await J("$('adDlg').hidden")) && !(await J("$('lcDlg').hidden")),
      "con Esc se cierra y vuelve a Colocar luminarias"
    );
    await ev("$('lcModo').value = 'sin'; LC.cerrar(false); 1");
    await clic('[data-ed="cancelar"]');
    await ev(
      "document.querySelector('.welcome:not([hidden]) .vw-btn.def, .welcome:not([hidden]) .btn:not(.sec)')?.click(); 1"
    );
  });

  prueba("Luminarias de exterior y de gradas: símbolos, en las paredes, en las gradas y sus alturas", async ok => {
    await ejemplo("uni");
    await abrirPlano();
    await ev("document.body.classList.remove('sin-acceso'); $('acceso').hidden = true; 1");
    // Los símbolos nuevos: en el catálogo, con su dibujo, su clase y su altura
    ok(
      await J(
        `["proyP", "braqPA", "escal", "farol"].every(k => DS_CAT[k] && DS_CAT[k].s === "alu" && plArt(k)[0] === "al" && simboloDGE([], k, 0, 0, 1))`
      ),
      "reflector en la pared, aplique hermético, luz de gradas y farol: en el catálogo, dibujados y con carga de alumbrado"
    );
    ok(
      (await J(
        `[plArt("escal")[1], ctx(estado()).alt.esc, plArt("farol")[1], plArt("braqPA")[1], DS_CAT.farol.c].join()`
      )) === "esc,0.3,0,braq,criterio",
      "luz de gradas a 0.30 m (Parámetros), farol con su caja al pie, aplique a la altura del braquete; el farol es criterio"
    );
    // Una sala de 4 × 3 m con su luminaria de techo y una escalera de 1 × 3.6 m
    const R = await J(`(() => {
      const X = ${OX}, Y = ${OY}, u = 1 / EPL.f, D = dsD();
      D.lums = [{ id: "L1", n: "Aplique LED", w: 12, lm: 1000 }, { id: "L2", n: "Luz de escalón", w: 3, lm: 150 }];
      const sa = dsAgregar({ t: "lin", c: true, capa: "E-AREAS", pts: [X, Y, X + 4 * u, Y, X + 4 * u, Y + 3 * u, X, Y + 3 * u], ar: { tp: "tech", n: "Sala pared", amb: "sala" } });
      const lu = dsAgregar({ t: "sim", k: "luz", x: X + 2 * u, y: Y + 1.5 * u, r: 0, capa: "E-ALUMBRADO", lt: "L1", cir: "C-1", tab: "T9" });
      const es = dsAgregar({ t: "lin", c: true, capa: "E-AREAS", pts: [X + 5 * u, Y, X + 6 * u, Y, X + 6 * u, Y + 3.6 * u, X + 5 * u, Y + 3.6 * u], ar: { tp: "tech", n: "Escalera gradas", amb: "esc" } });
      edCambio();
      return { S: JSON.stringify(sa.id), E: JSON.stringify(es.id), LU: JSON.stringify(lu.id), u, X, Y };
    })()`);
    const res = () => ev("$('adRes').textContent"),
      vista = () =>
        J(
          `AD.vista.L.map(p => [Math.round((p.x - ${R.X}) / ${R.u} * 100) / 100, Math.round((p.y - ${R.Y}) / ${R.u} * 100) / 100, p.k, p.r])`
        );
    // En las paredes: 4 apliques, uno en cada pared, apoyados en el muro (sus giros miran hacia adentro)
    await ev(`adAbrir(${R.S}); 1`);
    await clic('#adC [data-ad-f="par"]');
    await poner("#adC [data-ad-v=lt]", "L1");
    let v = await vista();
    ok(
      v.length === 4 &&
        v.every(p => p[2] === "braq") &&
        new Set(v.map(p => p[3])).size === 4 &&
        v.every(p => p[0] < 0.4 || p[0] > 3.6 || p[1] < 0.4 || p[1] > 2.6),
      `en las paredes: 4 braquetes, uno en cada muro con su giro (${JSON.stringify(v)})`
    );
    ok(
      /Las de techo \(1\) se quedan/.test(await res()) && !(await J(`adOculta(dsD().els.find(e => e.id === ${R.LU}))`)),
      `la luminaria de techo no se reemplaza (${await res()})`
    );
    await poner("#adC [data-ad-v=kp]", "braqPA");
    await poner("#adC [data-ad-v=np]", "6");
    v = await vista();
    ok(
      v.length === 6 && v.every(p => p[2] === "braqPA"),
      "6 apliques herméticos, repartidos según el largo de las paredes"
    );
    await clic('#adDlg [data-ad="aplicar"]');
    const sala = await J(`ilCalc().areas.find(a => a.nom === "Sala pared")`);
    ok(sala.n === 7 && sala.ids.includes(JSON.parse(R.LU)), `al aplicar: la de techo y los 6 apliques (${sala.n})`);
    // En las gradas: una luz cada 0.90 m (criterio), en las dos paredes; el resultado es solo una referencia
    await ev(`adAbrir(${R.E}); 1`);
    await clic('#adC [data-ad-f="grad"]');
    await poner("#adC [data-ad-v=lt]", "L2");
    ok((await J("AD.o.ng")) === 4 && (await J("AD.o.kg")) === "escal", "en las gradas: 4 luces de escalón en 3.6 m");
    await poner("#adC [data-ad-v=lado]", "ab");
    v = await vista();
    ok(
      v.length === 8 &&
        v.filter(p => p[0] < 5.5).length === 4 &&
        v.every(p => p[2] === "escal") &&
        /solo referencia/.test(await res()) &&
        /peldaños/.test(await res()),
      `en las dos paredes: 8, con el aviso de que la iluminancia es solo referencia (${await res()})`
    );
    await clic('#adDlg [data-ad="aplicar"]');
    const d = await J(`dsD().els.find(e => e.id === ${R.E}).ar.dist`);
    ok(
      d.f === "grad" && d.lado === "ab" && d.ng === 4 && d.kg === "escal",
      "la distribución de las gradas queda guardada"
    );
    ok(
      (await J("JSON.stringify(valDist({ f: 'par', np: 6, kp: 'braqPA', lado: 'x', ng: 0, pg: 0.2 }))")) ===
        '{"f":"par","np":6,"kp":"braqPA","pg":0.2}',
      "al abrir un proyecto se validan los datos de pared y de gradas"
    );
    await ev("edHist(-1); edHist(-1); 1");
    ok((await J(`ilCalc().areas.find(a => a.nom === "Sala pared").n`)) === 1, "Ctrl+Z deshace cada distribución");
    await clic('[data-ed="cancelar"]');
    await ev(
      "document.querySelector('.welcome:not([hidden]) .vw-btn.def, .welcome:not([hidden]) .btn:not(.sec)')?.click(); 1"
    );
  });

  prueba(
    "Revisión del diseño: filtros por gravedad con su cuenta, recuadros por gravedad y criterios a la izquierda",
    async ok => {
      await ejemplo("uni");
      await abrirPlano();
      await ev(`(() => { const OX = ${OX}, OY = ${OY};
      const tb = dsAgregar({ t: "sim", k: "tab", x: OX + 3, y: OY + 7.9, r: 180, capa: "E-TABLEROS", nom: "TG", nc: 2 });
      dsAgregar({ t: "sim", k: "luz", x: OX + 3, y: OY + 5, r: 0, capa: "E-ALUMBRADO", cir: "C-1", tab: tb.id });
      dsAgregar({ t: "sim", k: "toma", x: OX + 2, y: OY + 4, r: 0, capa: "E-TOMACORRIENTES", cir: "C-2", tab: tb.id });
      edCambio(); return 1; })()`);
      await ev("revAbrir(); 1");
      const v = await J(`({
      nav: [...document.querySelectorAll("#revNav [data-revf]")].map(b => [b.dataset.revf, b.querySelector("em")?.textContent || "0"]),
      g: [...document.querySelectorAll("#revLista .rev-g")].map(x => x.classList[2]),
      n: dsVerificar().length,
      av: dsVerificar().filter(o => o.nivel === "aviso").length
    })`);
      const cta = k => +(v.nav.find(x => x[0] === k) || [])[1];
      ok(
        ["todo", "seg", "aviso", "info"].every(k => v.nav.some(x => x[0] === k)) &&
          cta("todo") === v.n &&
          cta("aviso") === v.av,
        `filtros con su cuenta: ${v.nav.map(x => x.join(" ")).join(", ")}`
      );
      ok(v.g.length >= 1 && v.g.includes("aviso"), `un recuadro por gravedad: ${v.g.join(", ")}`);
      await clic('#revNav [data-revf="aviso"]');
      ok(
        (await J("[...document.querySelectorAll('#revLista .rev-g')].map(x => x.classList[2])")).join() === "aviso" &&
          (await ev("document.querySelectorAll('#revLista .rev-it').length")) === v.av,
        "el filtro «Avisos» deja solo los avisos"
      );
      await poner("#revSal", "5");
      ok((await ev("dsD().crit.sal")) === 5, "los criterios se siguen editando a la izquierda");
      await clic('[data-rev="cerrar"]');
      await ev("revAbrir(); 1");
      ok((await ev("REV_F")) === "todo", "al abrir de nuevo, se ve todo");
      await clic('[data-rev="cerrar"]');
    }
  );

  prueba(
    "Revisión: alumbrado por la carga (070-3000), 12 salidas para tomacorrientes y sin mezclar luminarias con tomacorrientes",
    async ok => {
      await ejemplo("uni");
      await abrirPlano();
      const r = await J(`(() => { const OX = ${OX}, OY = ${OY};
      const tb = dsAgregar({ t: "sim", k: "tab", x: OX + 3, y: OY + 7.9, r: 180, capa: "E-TABLEROS", nom: "TG", nc: 4 }),
        A = (k, cir, i, p) => dsAgregar({ t: "sim", k, x: OX + 0.3 * (i % 30), y: OY + 0.5 + (cir === "C-1" ? 0 : cir === "C-2" ? 1 : cir === "C-3" ? 2 : 3) + 0.25 * Math.floor(i / 30), r: 0, capa: k === "luz" ? "E-ALUMBRADO" : "E-TOMACORRIENTES", cir, tab: tb.id, ...(p ? { p } : {}) });
      for (let i = 0; i < 21; i++) A("luz", "C-1", i, 25);
      for (let i = 0; i < 13; i++) A("toma", "C-2", i);
      A("luz", "C-3", 0); A("toma", "C-3", 1);
      for (let i = 0; i < 30; i++) A("luz", "C-4", i, 100);
      edCambio();
      const L = dsVerificar0().map(o => o.t);
      return { L, alSal: ctx(estado()).alSal };
    })()`);
      const tiene = re => r.L.filter(t => re.test(t));
      ok(r.alSal === "carga", "Parámetros: alumbrado según la carga");
      ok(
        !tiene(/^C-1 de TG/).length,
        `21 luminarias de 25 W en un circuito: sin aviso (${tiene(/^C-1/).join(" | ") || "nada"})`
      );
      ok(tiene(/^C-2 de TG: 13 salidas/).length === 1, "13 tomacorrientes: más de 12 salidas");
      ok(
        tiene(/mezcla/).length === 1 && /C-3 de TG: mezcla 1 luminaria y 1 tomacorriente/.test(tiene(/mezcla/)[0]),
        `mezcla, un solo aviso: ${tiene(/mezcla/).join(" | ")}`
      );
      ok(
        tiene(/^C-4 de TG: [\d.,]+ A de alumbrado/).length === 1,
        `30 luminarias de 100 W: más del 80 % del ITM (${tiene(/^C-4/).join(" | ")})`
      );
    }
  );
};
