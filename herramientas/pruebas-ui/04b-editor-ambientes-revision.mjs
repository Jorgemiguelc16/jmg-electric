/* Pruebas de la interfaz · Editor de diseño: ambientes, revisión de seguridad, tuberías al borde de los artefactos y presentación.
   Se cargan desde herramientas/pruebas-ui.mjs, en el orden del nombre del archivo; reciben los ayudantes comunes. */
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
    // Salidas por circuito: los interruptores no son salidas (como en el cálculo); 12 luminarias y su interruptor cumplen
    const sal = await J(`(() => { const X = ${OX}, Y = ${OY}, n = [];
      for (let i = 0; i < 12; i++) n.push(dsAgregar({ t: "sim", k: "luz", x: X + 1 + i * 0.3, y: Y + 5, r: 0, capa: "E-ALUMBRADO", cir: "C-9", tab: "${R.tb}" }).id);
      dsAgregar({ t: "sim", k: "int", x: X + 1, y: Y + 5.5, r: 0, capa: "E-ALUMBRADO", cir: "C-9", tab: "${R.tb}" });
      const a = dsVerificar().some(o => /^C-9.*salidas/.test(o.t));
      dsAgregar({ t: "sim", k: "luz", x: X + 5, y: Y + 5, r: 0, capa: "E-ALUMBRADO", cir: "C-9", tab: "${R.tb}" });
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

  prueba("Conmutaciones: crear con lo elegido, tres y cuatro vías, revisión, sugerencias y deshacer", async ok => {
    await ejemplo("uni");
    await abrirPlano();
    await ev("document.body.classList.remove('sin-acceso'); $('acceso').hidden = true; 1");
    // Un pasadizo de 8 m con dos luminarias encendidas por un interruptor simple («a») y otro interruptor sin letra
    const R = await J(`(() => {
      const X = ${OX}, Y = ${OY}, u = 1 / EPL.f, D = dsD();
      D.lums = [{ id: "L1", n: "Panel LED", w: 18, lm: 1800 }];
      dsAgregar({ t: "lin", c: true, capa: "E-AREAS", pts: [X, Y, X + 8 * u, Y, X + 8 * u, Y + 1.5 * u, X, Y + 1.5 * u], ar: { tp: "tech", n: "Pasadizo cm", amb: "pas" } });
      const l1 = dsAgregar({ t: "sim", k: "luz", x: X + 2 * u, y: Y + 0.75 * u, r: 0, capa: "E-ALUMBRADO", lt: "L1", enc: "a" }),
        l2 = dsAgregar({ t: "sim", k: "luz", x: X + 6 * u, y: Y + 0.75 * u, r: 0, capa: "E-ALUMBRADO", lt: "L1", enc: "a" }),
        s1 = dsAgregar({ t: "sim", k: "int", x: X + 0.3 * u, y: Y + 0.2 * u, r: 0, capa: "E-ALUMBRADO", enc: "a" }),
        s2 = dsAgregar({ t: "sim", k: "int", x: X + 7.7 * u, y: Y + 0.2 * u, r: 0, capa: "E-ALUMBRADO" }),
        s3 = dsAgregar({ t: "sim", k: "int", x: X + 4 * u, y: Y + 0.2 * u, r: 0, capa: "E-ALUMBRADO" });
      edCambio();
      return [l1, l2, s1, s2, s3].map(e => JSON.stringify(e.id));
    })()`);
    const [L1, L2, S1, S2, S3] = R,
      el = id => `dsD().els.find(e => e.id === ${id})`,
      elegir = ids => ev(`DS_SEL.clear(); [${ids.join(",")}].forEach(i => DS_SEL.add(i)); plSobreDibujar(); 1`),
      grupo = `cmGrupos().find(g => g.ints.some(e => e.id === ${S1}))`;
    ok(
      !!(await J("!!document.querySelector('#editor [data-pl=\"conm\"]')")),
      "botón «Conmutaciones» en Insertar › Colocar"
    );
    await ev("cmAbrir(); 1");
    ok(
      !(await J("$('cmDlg').hidden")) && /Aún no hay conmutaciones/.test(await ev("$('cnC').textContent")),
      "se abre, sin conmutaciones todavía"
    );
    ok(
      /Pasadizo cm de 8[.,]0 m/.test(await ev("$('cnC').textContent")),
      "sugiere conmutar el pasadizo de 8 m (criterio: desde 6 m)"
    );
    // Crear con lo elegido: dos interruptores y dos luminarias
    await elegir([S1, S2, L1, L2]);
    ok(
      /2 interruptores, 2 luminarias/.test(await ev("$('cmDlg').querySelector('[data-cm=crear]').textContent")),
      "el botón cuenta lo elegido en el plano"
    );
    await clic('#cmDlg [data-cm="crear"]');
    const g1 = await J(
      `(() => { const g = ${grupo}; return g && { letra: g.letra, n: g.ints.length, l: g.lums.length, k: g.ints.map(e => e.k).join(), av: g.avisos.length }; })()`
    );
    ok(
      g1 && g1.n === 2 && g1.l === 2 && g1.k === "int3,int3" && g1.av === 0 && g1.letra !== "a",
      `conmutación creada: los dos pasan a tres vías, letra nueva «${g1 && g1.letra}», sin avisos`
    );
    ok(
      (await J(
        `[${L1}, ${L2}, ${S2}].every(i => dsD().els.find(e => e.id === i).enc === ${JSON.stringify(g1.letra)})`
      )) &&
        /Correcta/.test(await ev("$('cnC').textContent")) &&
        !/Pasadizo cm de 8/.test(await ev("$('cnC').textContent")),
      "luminarias e interruptores con la misma letra; la tarjeta dice «Correcta» y la sugerencia se va"
    );
    // Cambiar un extremo a cuatro vías: falta uno de tres vías (ventana y Revisión del diseño)
    await poner(`#cnC [data-cm-k=${JSON.stringify(JSON.parse(S2))}]`, "int4");
    const rev = await J(
      "(() => { const L = []; dpVerifNorma((t, txt) => L.push(txt)); return L.filter(x => /Conmutación/.test(x)); })()"
    );
    ok(
      (await J(`${el(S2)}.k`)) === "int4" &&
        (await J(`${grupo}.avisos.map(x => x.k).join()`)) === "falta" &&
        rev.length === 1,
      `con un solo extremo de tres vías, avisa en la ventana y en la Revisión (${rev})`
    );
    await poner(`#cnC [data-cm-k=${JSON.stringify(JSON.parse(S2))}]`, "int3");
    // Agregar un tercer punto: pasa a cuatro vías
    await elegir([S3]);
    await clic(`#cnC .cm-g [data-cm="mas"]`);
    ok(
      (await J(`${el(S3)}.k`)) === "int4" &&
        (await J(`${grupo}.ints.length`)) === 3 &&
        (await J(`${grupo}.avisos.length`)) === 0,
      "el tercer interruptor entra como de cuatro vías (en medio), sin avisos"
    );
    await clic(`#cnC .cm-g [data-cm="menos"]`);
    ok(
      !(await J(`'enc' in ${el(S3)}`)) && (await J(`${grupo}.ints.length`)) === 2,
      "«Quitar lo elegido» lo saca de la conmutación"
    );
    // Un interruptor simple con la misma letra no conmuta
    await ev(
      `(() => { const s = ${el(S3)}; s.k = "int"; s.enc = ${JSON.stringify(g1.letra)}; edCambio(); return 1; })()`
    );
    ok(
      (await J(`${grupo}.avisos.map(x => x.k).join()`)) === "uni",
      "avisa si un interruptor simple tiene la misma letra"
    );
    // Deshacer
    await ev("edHist(-1); 1");
    ok((await J(`${grupo}.uni.length`)) === 0, "deshacer quita el cambio");
    await clic('#cmDlg [data-cm="cerrar"]');
    ok(await J("$('cmDlg').hidden"), "se cierra");
    await clic('[data-ed="cancelar"]');
    await ev(
      "document.querySelector('.welcome:not([hidden]) .vw-btn.def, .welcome:not([hidden]) .btn:not(.sec)')?.click(); 1"
    );
  });

  prueba("Colocar tomacorrientes: reglas del CNE 150-702, puertas, vista previa y deshacer", async ok => {
    await ejemplo("uni");
    await abrirPlano();
    await ev("document.body.classList.remove('sin-acceso'); $('acceso').hidden = true; 1");
    // Las reglas, en metros (f = 1), sobre ambientes rectangulares
    const T = await J(`(() => {
    const r = (w, h) => [0, 0, w, 0, w, h, 0, h],
      t = (pts, amb, pu = [], m2 = 0) => ctTomas(pts, CT_REGLA[amb], pu, 1, 0, m2),
      // Dormitorio 4 × 4.5 con la puerta (hoja de 0.9 m) en la esquina de abajo a la izquierda
      pu = [{ x: 0.1, y: 0, r: 0.9 }],
      d = t(r(4, 4.5), "dorm", pu),
      lejos = d.pos.every(p => Math.hypot(p.x - 0.1, p.y) >= 0.9 + 0.15 - 1e-6),
      pegados = d.pos.every(p => Math.min(Math.abs(p.x), Math.abs(p.x - 4), Math.abs(p.y), Math.abs(p.y - 4.5)) < 1e-6),
      dentro = d.pos.every(p => plDentro(p.x + p.nx * 0.1, p.y + p.ny * 0.1, r(4, 4.5)));
    return {
      dorm: [d.pos.length, +d.util.toFixed(2), +d.hueco.toFixed(2), lejos, pegados, dentro],
      sinPuerta: t(r(4, 4.5), "dorm").pos.length,
      coc: t(r(4, 3), "coc").pos.length,
      gar: t(r(6, 5), "gar", [], 30).pos.length,
      pas: t(r(10, 1.2), "pas").pos.length,
      bano: t(r(2, 1.5), "bano").pos.length,
      arm: t(r(2, 1), "arm").pos.length,
      corto: t([0, 0, 0.8, 0, 0.8, 0.8, 0, 0.8], "bano", [{ x: 0.4, y: 0, r: 0.7 }]).pos.length
    };
  })()`);
    ok(
      T.dorm[0] === 4 && T.dorm[1] === 14.8 && T.dorm[2] <= 2 && T.dorm[3] && T.dorm[4] && T.dorm[5],
      `dormitorio 4 × 4.5 con puerta: 4 en 14.80 m de pared útil (sin 1.15 m abajo y 1.05 m a la izquierda), ningún punto a más de 2 m (${T.dorm[2]}), lejos de la puerta, pegados al muro y mirando adentro`
    );
    ok(T.sinPuerta === 5, `sin puerta, todo el contorno (17 m): 5 (${T.sinPuerta})`);
    ok(T.coc === 4, `cocina 4 × 3: 3 en el mostrador (cada 1.80 m) y 1 del refrigerador (${T.coc})`);
    ok(T.gar === 2 && T.pas === 2, `garaje de 30 m²: 2 espacios (${T.gar}); pasadizo de 10 m: 2 (${T.pas})`);
    ok(T.bano === 1 && T.arm === 0 && T.corto === 0, "baño: 1; clóset: ninguno; sin pared de 0.90 m: ninguno");
    ok(
      (await J("ctReglaTxt({ ...CT_PUBLICO })")) === "1 cada 10 m" &&
        (await J(
          "(() => { const m = MODE; MODE = 'multi'; const r = ctRegla({ amb: 'pas' }).r; MODE = m; return r; })()"
        )) === "150-700(12)",
      "pasadizo de uso público de un edificio: uno doble cada 10 m, 150-700(12)"
    );
    // En el plano: un dormitorio sin tomacorrientes, una sala con uno, una terraza y una oficina (no es vivienda)
    await J(`(() => {
    const X = ${OX}, Y = ${OY}, u = 1 / EPL.f, rc = (x0, y0, w, h, n, amb) => dsAgregar({ t: "lin", c: true, capa: "E-AREAS", pts: [X + x0 * u, Y + y0 * u, X + (x0 + w) * u, Y + y0 * u, X + (x0 + w) * u, Y + (y0 + h) * u, X + x0 * u, Y + (y0 + h) * u], ar: { tp: "tech", n, amb } });
    rc(0, 0, 4, 4.5, "Dorm auto", "dorm");
    rc(5, 0, 4, 3, "Sala auto", "sala");
    rc(10, 0, 3, 2, "Terraza auto", "terr");
    rc(14, 0, 4, 4, "Oficina auto", "ofi2");
    dsAgregar({ t: "sim", k: "toma", x: X + 5 * u, y: Y + 1.5 * u, r: 0, capa: "E-TOMACORRIENTES" });
    edCambio();
    return 1;
  })()`);
    await esperar(700);
    const nTo = "dsD().els.filter(ctEsToma).length",
      fila = nom => `ctPropuesta().find(x => x.nom === ${JSON.stringify(nom)})`;
    await ev("ambAbrir(); 1");
    await clic('#ambDlg [data-am="tomas"]');
    ok(
      !(await J("$('ctDlg').hidden")) && (await J("$('ambDlg').hidden")),
      "«Colocar tomacorrientes» abre su ventana desde Ambientes"
    );
    const F = await J(
      "[...document.querySelectorAll('#ctLista .ct-fila')].slice(1).map(f => [f.querySelector('[data-ct-si]').checked, f.textContent])"
    );
    const fx = n => F.find(f => f[1].includes(n)) || [false, ""];
    ok(
      fx("Dorm auto")[0] && /150-702\(3\)/.test(fx("Dorm auto")[1]),
      "el dormitorio viene marcado con su regla 150-702(3)"
    );
    ok(!fx("Sala auto")[0] && /ya tiene 1/.test(fx("Sala auto")[1]), "la sala que ya tiene uno no se toca");
    ok(
      fx("Terraza auto")[0] && (await J(`${fila("Terraza auto")}.k`)) === "tomaPA",
      "la terraza lleva el tomacorriente a prueba de agua (150-702(4))"
    );
    ok(!fx("Oficina auto")[0] && /no es de vivienda/.test(fx("Oficina auto")[1]), "la oficina queda a criterio");
    // Vista previa; N vuelve a la ventana
    await clic('#ctDlg [data-ct="ver"]');
    const n = await J("CT.vista.reduce((s, x) => s + x.n, 0)");
    ok(
      (await J("$('ctDlg').hidden")) &&
        new RegExp(`¿Colocar ${n} tomacorrientes`).test(await ev("$('plCmdL').textContent")),
      "la vista previa pregunta en la línea de comandos"
    );
    await ev("CT.pedido('N'); 1");
    ok(!(await J("$('ctDlg').hidden")) && (await J(nTo)) === 1, "con N vuelve a la ventana sin colocar nada");
    // Colocar y volver a Ambientes; Ctrl+Z quita todo
    await clic('#ctDlg [data-ct="colocar"]');
    ok((await J(nTo)) === 1 + n && n >= 6, `colocados ${n} tomacorrientes`);
    ok(
      (await J("$('ctDlg').hidden")) && !(await J("$('ambDlg').hidden")) && (await J("AM_TAB")) === "amb",
      "al colocar se vuelve a Ambientes"
    );
    ok(
      (await J("dsD().els.filter(e => e.k === 'tomaPA').length")) === 1 &&
        (await J(`${fila("Dorm auto")}.ids.length`)) === (await J(`${fila("Dorm auto")}.n`)),
      "el dormitorio quedó con los suyos y la terraza con 1 a prueba de agua"
    );
    await ev("edHist(-1); 1");
    ok((await J(nTo)) === 1, "deshacer quita todos los colocados");
    // «Todos» reemplaza el de la sala
    await ev("ambCerrar(); ctAbrir(); $('ctModo').value = 'todos'; CT.render(); 1");
    const sa = await J(`${fila("Sala auto")}.n`);
    await clic('#ctDlg [data-ct="colocar"]');
    ok(
      (await J(`${fila("Sala auto")}.ids.length`)) === sa && sa >= 3,
      `«Todos» reemplaza el tomacorriente de la sala por los que pide la regla (${sa})`
    );
    await ev("$('ctModo').value = 'sin'; ambCerrar(); 1");
    await clic('[data-ed="cancelar"]');
    await ev(
      "document.querySelector('.welcome:not([hidden]) .vw-btn.def, .welcome:not([hidden]) .btn:not(.sec)')?.click(); 1"
    );
  });

  prueba(
    "Colocar interruptores: junto a la puerta, letras, escalera de tres vías y baño (170-326, 170-328)",
    async ok => {
      await ejemplo("uni");
      await abrirPlano();
      await ev("document.body.classList.remove('sin-acceso'); $('acceso').hidden = true; 1");
      /* En el plano (m): dormitorio, baño con ducha y escalera, con sus puertas hacia el pasadizo (muro de 0.20 m);
       el pasadizo ya tiene su interruptor. Cada puerta: bisagra en el borde del ambiente, hoja de 0.80 m cerrada a
       lo largo del muro y abierta hacia adentro */
      await J(`(() => {
    const X = ${OX}, Y = ${OY}, u = 1 / EPL.f, D = dsD(),
      P = (x, y) => [X + x * u, Y + y * u],
      rc = (x0, y0, x1, y1, n, amb) => dsAgregar({ t: "lin", c: true, capa: "E-AREAS", pts: [...P(x0, y0), ...P(x1, y0), ...P(x1, y1), ...P(x0, y1)], ar: { tp: "tech", n, amb } }),
      puerta = (hx, hy, e) => {
        const p = [];
        for (let i = 0; i <= 8; i++) {
          const a = (-Math.PI / 2) * (i / 8);
          p.push(...P(hx + 0.8 * Math.cos(a), hy + 0.8 * Math.sin(a)));
        }
        PL_MOD.trazos.push({ ent: "ARC", capa: "A-PUERTAS", p, e });
      };
    D.lums = [{ id: "L1", n: "Panel LED", w: 40, lm: 4000 }];
    rc(0, 0, 4, 4.5, "Dorm int", "dorm");
    rc(4.2, 2.7, 6.2, 4.5, "Baño int", "bano");
    rc(7, 0, 9, 4.5, "Esc int", "esc");
    rc(0, 4.7, 9, 6, "Pas int", "pas");
    puerta(0.3, 4.5, 990001);
    puerta(4.4, 4.5, 990002);
    puerta(7.2, 4.5, 990003);
    PL_MOD.trazos.push({ ent: "LINE", capa: "A-DUCHA", p: [...P(5.4, 3.8), ...P(6.1, 4.4)], e: 990004 });
    const luz = (x, y, enc) => dsAgregar({ t: "sim", k: "luz", x: X + x * u, y: Y + y * u, r: 0, capa: "E-ALUMBRADO", lt: "L1", ...(enc ? { enc } : {}) });
    luz(2, 2, "c");
    luz(5.2, 3.2);
    luz(8, 2);
    luz(4, 5.3, "a");
    dsAgregar({ t: "sim", k: "int", x: X + 1 * u, y: Y + 5.9 * u, r: 0, capa: "E-ALUMBRADO", enc: "a" });
    edCambio();
    return 1;
  })()`);
      await esperar(700);
      const fila = nom => `itPropuesta().find(x => x.nom === ${JSON.stringify(nom)})`,
        enM = nom =>
          J(
            `(() => { const x = ${fila(nom)}, u = 1 / EPL.f; return x && x.P && [+((x.P.x - ${OX}) / u).toFixed(2), +((x.P.y - ${OY}) / u).toFixed(2)]; })()`
          ),
        nInt = "dsD().els.filter(dsEsInt).length";
      await ev("ambAbrir(); 1");
      await clic('#ambDlg [data-am="ints"]');
      ok(
        !(await J("$('itDlg').hidden")) && (await J("$('ambDlg').hidden")),
        "«Colocar interruptores» abre su ventana desde Ambientes"
      );
      const F = await J(
        "[...document.querySelectorAll('#itLista .it-fila')].slice(1).map(f => [f.querySelector('[data-it-si]').checked, f.textContent])"
      );
      const fx = n => F.find(f => f[1].startsWith(n)) || [false, ""];
      ok(
        fx("Dorm int")[0] && fx("Baño int")[0] && fx("Esc int")[0] && /Pas int/.test(fx("Dorm int")[1]),
        "dormitorio, baño y escalera vienen marcados, con su puerta hacia el pasadizo"
      );
      ok(!fx("Pas int")[0] && /ya tiene 1/.test(fx("Pas int")[1]), "el pasadizo que ya tiene interruptor no se toca");
      const pd = await enM("Dorm int");
      ok(
        pd && pd[0] === 1.25 && pd[1] === 4.5 && (await J(`${fila("Dorm int")}.letra`)) === "c",
        `dormitorio: del lado de la manija, a 0.15 m del vano (${pd}), con la letra que ya tenían sus luminarias (c)`
      );
      const pb = await enM("Baño int");
      ok(
        (await J(`${fila("Baño int")}.fuera`)) && pb && pb[1] === 4.7 && /170-326/.test(fx("Baño int")[1]),
        `baño con ducha junto a la puerta: el interruptor va por fuera, en el pasadizo (${pb}), 170-326(3)`
      );
      ok(
        (await J(`${fila("Esc int")}.k`)) === "int3" && /170-328\(1\)/.test(fx("Esc int")[1]),
        "escalera: interruptor de tres vías, 170-328(1)"
      );
      const le = await J("itPropuesta().filter(x => x.si).map(x => x.letra)");
      ok(
        new Set(le).size === le.length && !le.includes("a"),
        `letras distintas y sin repetir la del pasadizo (${le.join(", ")})`
      );
      // Vista previa; N vuelve a la ventana
      await clic('#itDlg [data-it="ver"]');
      ok(
        (await J("$('itDlg').hidden")) && /¿Colocar 3 interruptores/.test(await ev("$('plCmdL').textContent")),
        "la vista previa pregunta en la línea de comandos"
      );
      await ev("IT.pedido('N'); 1");
      ok(!(await J("$('itDlg').hidden")) && (await J(nInt)) === 1, "con N vuelve a la ventana sin colocar nada");
      // Colocar: los interruptores y las luminarias quedan con la misma letra; Ctrl+Z quita todo
      const antes = await J("itPropuesta().filter(x => x.si).map(x => [x.letra, x.lums])");
      await clic('#itDlg [data-it="colocar"]');
      ok((await J(nInt)) === 4, "colocados 3 interruptores");
      ok(
        await J(`(() => {
      const D = dsD();
      return ${JSON.stringify(antes)}.every(([l, lums]) => {
        return lums.every(id => D.els.find(e => e.id === id).enc === l) && D.els.some(e => dsEsInt(e) && e.enc === l);
      }) && D.els.filter(e => e.k === "int3").length === 1;
    })()`),
        "cada luminaria quedó con la letra de su interruptor; uno de tres vías en la escalera"
      );
      ok((await J("$('itDlg').hidden")) && !(await J("$('ambDlg').hidden")), "al colocar se vuelve a Ambientes");
      await ev("edHist(-1); 1");
      ok((await J(nInt)) === 1, "deshacer quita todos los colocados");
      await ev("PL_MOD.trazos = PL_MOD.trazos.filter(t => !(t.e >= 990001 && t.e <= 990004)); ambCerrar(); 1");
      await clic('[data-ed="cancelar"]');
      await ev(
        "document.querySelector('.welcome:not([hidden]) .vw-btn.def, .welcome:not([hidden]) .btn:not(.sec)')?.click(); 1"
      );
    }
  );
  prueba(
    "Asignar circuitos: Regla 070-3000, cocina, lavandería, carga especial, interruptores y deshacer",
    async ok => {
      await ejemplo("uni");
      await abrirPlano();
      await ev("document.body.classList.remove('sin-acceso'); $('acceso').hidden = true; 1");
      // Tablero TG; sala, cocina, lavandería (con terma) y dormitorio; luminarias de 600 W (alumbrado según la carga:
      // hasta el 80 % de 16 A, 2534 W con fp 0.9)
      await J(`(() => {
    const X = ${OX}, Y = ${OY}, u = 1 / EPL.f, D = dsD(),
      P = (x, y) => [X + x * u, Y + y * u],
      rc = (x0, y0, x1, y1, n, amb) => dsAgregar({ t: "lin", c: true, capa: "E-AREAS", pts: [...P(x0, y0), ...P(x1, y0), ...P(x1, y1), ...P(x0, y1)], ar: { tp: "tech", n, amb } }),
      s = (k, x, y, o = {}) => dsAgregar({ t: "sim", k, x: X + x * u, y: Y + y * u, r: 0, capa: DS_SIS[DS_CAT[k].s].capa, ...o });
    D.lums = [{ id: "L1", n: "Panel LED", w: 600, lm: 4000 }];
    s("tab", 5.5, 4.5, { nom: "TG" });
    rc(0, 0, 5, 4, "Sala ac", "sala");
    rc(6, 0, 9, 4, "Cocina ac", "coc");
    rc(10, 0, 12, 3, "Lavandería ac", "lav");
    rc(0, 5, 4, 9, "Dorm ac", "dorm");
    [[1, 1], [2.5, 2], [4, 3]].forEach(([x, y]) => s("luz", x, y, { lt: "L1", enc: "a" }));
    [[7, 1], [8, 3]].forEach(([x, y]) => s("luz", x, y, { lt: "L1" }));
    s("luz", 11, 1.5, { lt: "L1" });
    [[1, 6], [3, 8]].forEach(([x, y]) => s("luz", x, y, { lt: "L1" }));
    [[0.1, 1], [0.1, 3], [4.9, 1], [2, 3.9]].forEach(([x, y]) => s("toma", x, y));
    [[6.1, 1], [6.1, 3], [8.9, 2]].forEach(([x, y]) => s("toma", x, y));
    s("toma", 10.1, 1);
    [[0.1, 6], [3.9, 6], [2, 8.9]].forEach(([x, y]) => s("toma", x, y));
    s("terma", 11.5, 2.5);
    s("int", 4.8, 3.8, { enc: "a" });
    edCambio();
    return 1;
  })()`);
      await esperar(700);
      await ev("ambAbrir(); 1");
      await clic('#ambDlg [data-am="circ"]');
      ok(
        !(await J("$('acDlg').hidden")) && (await J("$('ambDlg').hidden")),
        "«Asignar circuitos» abre su ventana desde Ambientes"
      );
      const L = await J(`(() => {
      const D = dsD(), por = new Map(D.els.map(e => [e.id, e])), amb = e => (D.els.find(a => a.ar && plDentro(e.x, e.y, a.pts)) || { ar: {} }).ar.n;
      return acPropuesta().map(x => ({ cir: x.cir, tipo: x.tipo, ct: x.ct, n: x.els.length, P: x.P, amb: [...new Set(x.els.map(id => amb(por.get(id))))] }));
    })()`);
      const al = L.filter(x => x.tipo === "al"),
        lim = await J("0.8 * ctx(estado()).alItm * SIST.mono220.V * ctx(estado()).fp");
      ok(
        al.length === 3 && al.every(x => x.P <= lim + 1e-6) && al.reduce((s, x) => s + x.n, 0) === 8,
        `alumbrado de 4800 W en 3 circuitos, cada uno hasta el 80 % del ITM (${al.map(x => x.P).join(", ")} W ≤ ${Math.round(lim)} W)`
      );
      const amb = al.flatMap(x => x.amb);
      ok(
        new Set(amb).size === amb.length,
        `ningún ambiente partido entre circuitos de alumbrado (${al.map(x => x.amb.join("+")).join(" | ")})`
      );
      const ti = t => L.filter(x => x.tipo === t);
      ok(
        ti("tg").length === 1 && ti("tg")[0].n === 7 && ti("coc").length === 1 && ti("coc")[0].ct === "tc",
        "tomacorrientes de sala y dormitorio en un circuito (7 ≤ 12); los de la cocina en el suyo"
      );
      ok(
        ti("lav").length === 1 && ti("lav")[0].n === 1 && ti("esp").length === 1,
        "lavandería en su propio circuito (150-704(7)) y la terma en uno solo"
      );
      ok(
        L.map(x => x.cir).join(" ") === "C-1 C-2 C-3 C-4 C-5 C-6 C-7",
        `circuitos numerados en orden: alumbrado, tomacorrientes, cocina, lavandería y carga especial (${L.map(x => x.cir + ":" + x.tipo).join(" ")})`
      );
      // Vista previa; N vuelve a la ventana
      await clic('#acDlg [data-ac="ver"]');
      ok(
        (await J("$('acDlg').hidden")) && /¿Asignar 7 circuitos/.test(await ev("$('plCmdL').textContent")),
        "la vista previa pregunta en la línea de comandos"
      );
      await ev("ASC.pedido('N'); 1");
      ok(
        !(await J("$('acDlg').hidden")) && (await J("dsD().els.filter(e => e.cir).length")) === 0,
        "con N vuelve a la ventana sin asignar nada"
      );
      await clic('#acDlg [data-ac="colocar"]');
      const T = await J(`(() => {
      const D = dsD(), tb = D.els.find(e => e.k === "tab"), it = D.els.find(e => e.k === "int"),
        lu = D.els.find(e => e.k === "luz" && e.enc === "a");
      return { nc: tb.nc, ct: (tb.ct || []).join(","), cd: tb.cd || [], sin: D.els.filter(e => dsClase(e) && e.k !== "tab" && !e.cir).length,
        int: it.cir === lu.cir && it.tab === tb.id };
    })()`);
      ok(
        T.nc === 7 && T.ct === "al,al,al,tg,tc,tc,esp" && T.sin === 0,
        `el tablero queda con 7 circuitos y sus tipos (${T.ct}); ninguna salida sin circuito`
      );
      ok(T.cd.some(d => /^Sala ac/i.test(d)) && T.cd[6] === "Terma eléctrica", `descripciones: ${T.cd.join(" | ")}`);
      ok(T.int, "el interruptor toma el circuito de las luminarias de su letra");
      ok((await J("$('acDlg').hidden")) && !(await J("$('ambDlg').hidden")), "al asignar se vuelve a Ambientes");
      await ev("ambCerrar(); acAbrir(); 1");
      ok(
        /No hay salidas sin circuito/.test(await ev("$('acLista').textContent")),
        "con todo asignado no queda nada que repartir"
      );
      await ev("ASC.cerrar(false); edHist(-1); 1");
      ok(
        (await J("dsD().els.filter(e => e.cir).length")) === 0 &&
          !(await J("dsD().els.find(e => e.k === 'tab').nc || 0")),
        "deshacer quita los circuitos de las salidas y del tablero"
      );
      await clic('[data-ed="cancelar"]');
      await ev(
        "document.querySelector('.welcome:not([hidden]) .vw-btn.def, .welcome:not([hidden]) .btn:not(.sec)')?.click(); 1"
      );
    }
  );
  prueba(
    "Trazar tuberías: árbol desde el tablero, interruptor desde su luminaria, piso y techo, montante entre plantas",
    async ok => {
      await ejemplo("uni");
      await abrirPlano();
      await ev("document.body.classList.remove('sin-acceso'); $('acceso').hidden = true; 1");
      // Dos plantas; TG en la primera con C-1 (alumbrado: dos luminarias, su interruptor y una luminaria en la segunda
      // planta) y C-2 (dos tomacorrientes)
      await J(`(() => {
    const X = ${OX}, Y = ${OY}, u = 1 / EPL.f, D = dsD(),
      s = (k, x, y, o = {}) => dsAgregar({ t: "sim", k, x: X + x * u, y: Y + y * u, r: 0, capa: DS_SIS[DS_CAT[k].s].capa, ...o });
    EPL.plantas = [{ n: "1er piso", x0: X - u, y0: Y - u, x1: X + 11 * u, y1: Y + 8 * u }, { n: "2do piso", x0: X + 12 * u, y0: Y - u, x1: X + 24 * u, y1: Y + 8 * u }];
    plPreparar();
    const tb = s("tab", 1, 1, { nom: "TG", nc: 2, ct: ["al", "tg"] }), c1 = { tab: tb.id, cir: "C-1" }, c2 = { tab: tb.id, cir: "C-2" };
    s("luz", 3, 3, { ...c1, enc: "a" });
    s("luz", 7, 3, { ...c1, enc: "b" });
    s("int", 7, 6, { ...c1, enc: "a" });
    s("luz", 16, 3, { ...c1, enc: "a" });
    s("toma", 4, 0.2, c2);
    s("toma", 8, 0.2, c2);
    edCambio();
    return 1;
  })()`);
      await esperar(700);
      await ev("ambAbrir(); 1");
      await clic('#ambDlg [data-am="tubs"]');
      ok(
        !(await J("$('tuDlg').hidden")) && (await J("$('ambDlg').hidden")),
        "«Trazar tuberías» abre su ventana desde Ambientes"
      );
      const fila = c => `tuPropuesta().find(x => x.cir === "${c}")`;
      ok(
        (await J(`${fila("C-1")}.falta`)) === 1 &&
          /falta el montante a 2do piso/.test(await ev("$('tuLista').textContent")),
        "sin montante, la luminaria de la otra planta queda sin tubería y la fila lo avisa"
      );
      // Montante entre las dos plantas
      await J(`(() => {
    const X = ${OX}, Y = ${OY}, u = 1 / EPL.f,
      a = dsAgregar({ t: "sim", k: "subida", x: X + 9 * u, y: Y + 5 * u, r: 0, capa: "E-DIBUJO" }),
      b = dsAgregar({ t: "sim", k: "bajada", x: X + 21 * u, y: Y + 5 * u, r: 0, capa: "E-DIBUJO" });
    dpEnlazar(a, b);
    edCambio(); TU.render();
    return 1;
  })()`);
      const R = await J(`(() => {
      const D = dsD(), por = new Map(D.els.map(e => [e.id, e])), tb = D.els.find(e => e.k === "tab");
      return tuPropuesta().map(x => ({ cir: x.cir, n: x.segs.length, falta: x.falta, piso: x.piso,
        desdeTab: x.segs.filter(s => s.c0 === tb.id).length,
        mon: x.segs.filter(s => ["subida", "bajada"].includes((por.get(s.c0) || por.get(s.c1) || {}).k) || ["subida", "bajada"].includes((por.get(s.c1) || {}).k)).length,
        int: x.segs.filter(s => (por.get(s.c1) || {}).k === "int").map(s => por.get(s.c0).enc) }));
    })()`);
      const [r1, r2] = R;
      ok(
        r1.falta === 0 && r1.n === 5 && r1.desdeTab === 1 && r1.mon === 2,
        `alumbrado: 5 tuberías, una sola desde el tablero, por el montante a la otra planta (${JSON.stringify(r1)})`
      );
      ok(
        r1.int.length === 1 && r1.int[0] === "a" && !r1.piso,
        "el interruptor sale de la luminaria de su letra; alumbrado por el techo"
      );
      ok(r2.n === 2 && r2.desdeTab === 1 && r2.piso, "tomacorrientes: 2 tuberías por el piso desde el tablero");
      // Vista previa y trazado
      await clic('#tuDlg [data-tu="ver"]');
      ok(
        /¿Trazar 2 circuitos/.test(await ev("$('plCmdL').textContent")),
        "la vista previa pregunta en la línea de comandos"
      );
      await ev("TU.pedido('N'); 1");
      await clic('#tuDlg [data-tu="colocar"]');
      const T = await J(`(() => {
      const D = dsD(), t = D.els.filter(e => e.t === "tub"),
        r = planoCalc({ f: EPL.f, plantas: EPL.plantas, dis: D }, ctx(estado()), { al_p: 100, tg_p: 180, tc_p: 180, hEnt: 3.1 });
      return { n: t.length, conCir: t.every(e => e.tab && e.cir && e.c0 && e.c1), piso: t.filter(e => e.modo === "piso").length,
        cond: t.every(e => e.cond && e.condA), sin: r.avisos.filter(a => /sin recorrido/.test(a.m)).map(a => a.m) };
    })()`);
      ok(
        T.n === 7 && T.conCir && T.piso === 2,
        `7 tuberías con su tablero, su circuito y conectadas a sus dos extremos (${T.n})`
      );
      ok(T.cond, "con sus conductores automáticos");
      ok(
        !T.sin.length,
        `el cálculo encuentra el recorrido de todas las salidas, también la de la otra planta${T.sin.length ? ": " + T.sin.join(" | ") : ""}`
      );
      await ev("ambCerrar(); tuAbrir(); 1");
      ok(
        /ya tiene/.test(await ev("$('tuLista').textContent")),
        "los circuitos con tuberías no se tocan en «Circuitos sin tuberías»"
      );
      await ev("TU.cerrar(false); edHist(-1); 1");
      ok((await J("dsD().els.filter(e => e.t === 'tub').length")) === 0, "deshacer quita todas las tuberías trazadas");
      await clic('[data-ed="cancelar"]');
      await ev(
        "document.querySelector('.welcome:not([hidden]) .vw-btn.def, .welcome:not([hidden]) .btn:not(.sec)')?.click(); 1"
      );
    }
  );
  prueba(
    "Área del piso: un clic la marca, los ambientes de adentro no se cuentan, doble conteo, copiar a otra planta y «¿Qué es esta área?»",
    async ok => {
      await ejemplo("uni");
      await abrirPlano();
      await ev("document.body.classList.remove('sin-acceso'); $('acceso').hidden = true; 1");
      await ev("dpAmbDetectar(-1).then(() => 1)");
      const A0 = await J("apAreas().map(e => ({ id: e.id, tp: e.ar.tp, m2: dsM2(e) }))");
      ok(A0.length === 2 && A0.every(a => a.tp === "tech"), "sin área del piso, los ambientes detectados se cuentan");
      // Un clic dentro del edificio (en la sala): el área techada por la cara interior de los muros exteriores
      await ev("apMarcarYa(apCentro(apAreas().find(e => e.ar.amb === 'sala'))); 1");
      const P = await J(
        "(() => { const p = apAreas().find(e => e.ar.piso); return p && { tp: p.ar.tp, n: p.ar.n, m2: dsM2(p), amb: apAreas().filter(e => !e.ar.piso).map(e => e.ar.tp) }; })()"
      );
      const suma = A0.reduce((s, a) => s + a.m2, 0);
      ok(
        P && P.tp === "tech" && P.m2 > suma && P.m2 < suma * 1.4,
        `área del piso techada, mayor que la suma de los ambientes (con los muros interiores): ${P && P.m2.toFixed(2)} m² de ${suma.toFixed(2)} m²`
      );
      ok(P && P.amb.every(t => t === "no"), "los ambientes de adentro pasan solos a «No se cuenta»");
      // Medidas exactas: cada lado sobre la línea del muro del DXF (sin la cuadrícula ni el diente de la puerta)
      const X1 = await J(`(() => {
    const u = 1 / EPL.f, r = v => +v.toFixed(4), p = apAreas().find(e => e.ar.piso), b = dsBBox(p);
    return { piso: [r((b[0] - ${OX}) / u), r((b[1] - ${OY}) / u), r((b[2] - ${OX}) / u), r((b[3] - ${OY}) / u)], n: p.pts.length / 2,
      amb: apAreas().filter(e => !e.ar.piso).map(e => [r(dsM2(e)), e.pts.length / 2]).sort((a, b) => a[0] - b[0]) };
  })()`);
      ok(
        X1.piso.join() === "0,0,10,8" && X1.n === 4,
        `área del piso con sus esquinas en las caras de los muros: 10 × 8 m (${JSON.stringify(X1.piso)}, ${X1.n} vértices)`
      );
      ok(
        X1.amb[1][0] === 48 && X1.amb[1][1] === 4 && X1.amb[0][0] === 31.52,
        `ambientes exactos: la puerta no les quita un pedazo y el radio de la hoja no tuerce el lado (${JSON.stringify(X1.amb)})`
      );
      ok((await J("apDobles().length")) === 0, "nada se suma dos veces");
      ok(
        (await J("ilCalc().areas.length")) === 2,
        "el cálculo de iluminación no toma el área del piso como un ambiente sin tipo"
      );
      // Detectar otra vez con el área del piso marcada: los ambientes se crean y no se cuentan
      await ev(
        "(() => { DS_SEL.clear(); const D = dsD(); for (let i = D.els.length - 1; i >= 0; i--) if (D.els[i].ar && !D.els[i].ar.piso) D.els.splice(i, 1); edCambio(); return 1; })()"
      );
      const R = JSON.parse(await ev("dpAmbDetectar(-1).then(r => JSON.stringify(r))"));
      ok(
        R.nuevas === 2 && R.noCuenta === 2 && !R.varias.length,
        `detectar con el área del piso ya marcada: 2 ambientes nuevos, los 2 en «No se cuenta» (${JSON.stringify(R)})`
      );
      // Doble conteo: un ambiente que vuelve a contarse
      await ev("apAreas().find(e => e.ar.amb === 'sala').ar.tp = 'tech'; edCambio(); 1");
      ok((await J("apDobles().length")) === 1, "un ambiente contado dentro del área del piso se suma dos veces");
      ok(
        await J("dsVerificar().some(o => o.nocontar && /se suma dos veces/.test(o.t))"),
        "la revisión lo avisa con «No contarlas»"
      );
      await ev("edVivo(); 1");
      ok(
        /se suma dos veces/.test(await ev("$('cdPasos').textContent")) &&
          (await J("!!document.querySelector('#cdPasos [data-cdfix]')")),
        "el paso Ambientes también lo avisa, con su botón"
      );
      await clic("#cdPasos [data-cdfix]");
      ok((await J("apDobles().length")) === 0, "«No contarlas» lo deja en «No se cuenta»");
      // ¿Qué es esta área?: el área del piso no muestra el tipo de ambiente; un ambiente sí
      await ev("DS_SEL.clear(); DS_SEL.add(apAreas().find(e => e.ar.piso).id); edProps(); 1");
      ok(
        (await ev("$('edPropC').querySelector('[data-dsp=\"arrol\"]').value")) === "piso" &&
          !(await J("!!$('edPropC').querySelector('[data-dsa=\"ambtipo\"]')")),
        "el área del piso: «Área techada del piso», sin tipo de ambiente"
      );
      await ev(
        "(() => { DS_SEL.clear(); DS_SEL.add(apAreas().find(e => e.ar.amb === 'sala').id); edProps(); const s = $('edPropC').querySelector('[data-dsp=\"arrol\"]'); s.value = 'ambS'; s.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()"
      );
      ok(
        (await J("apAreas().find(e => e.ar.amb === 'sala').ar")).tp === "tech" &&
          /se sumaría dos veces/.test(await ev("$('edPropC').textContent")),
        "un ambiente que se suma dentro del área del piso: la ficha advierte el doble conteo"
      );
      await ev(
        "(() => { const s = $('edPropC').querySelector('[data-dsp=\"arrol\"]'); s.value = 'amb'; s.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()"
      );
      ok((await J("apAreas().find(e => e.ar.amb === 'sala').ar.tp")) === "no", "y vuelve a «Ambiente (no se suma)»");
      // Se guarda la marca del área del piso
      ok(
        await J("disValido(JSON.parse(JSON.stringify(dsD()))).els.some(e => e.ar && e.ar.piso === true)"),
        "la marca del área del piso se conserva al guardar y abrir"
      );
      // Copiar a otra planta: dos plantas con su punto base
      const C = await J(`(() => {
    const p = apAreas().find(e => e.ar.piso), b = dsBBox(p), w = b[2] - b[0] + 10 / EPL.f, m = 2 / EPL.f;
    EPL.plantas = [{ n: "1er piso", x0: b[0] - m, y0: b[1] - m, x1: b[2] + m, y1: b[3] + m, bx: b[0], by: b[1] },
      { n: "2do piso", x0: b[0] - m + w, y0: b[1] - m, x1: b[2] + m + w, y1: b[3] + m, bx: b[0] + w, by: b[1] }];
    plPreparar();
    apCopiar(p);
    const q = apAreas().filter(e => e.ar.piso);
    return { n: q.length, nom: q.map(e => e.ar.n), dx: +((dsBBox(q[1])[0] - b[0]) / w).toFixed(3), m2: q.map(e => +dsM2(e).toFixed(2)) };
  })()`);
      ok(
        C.n === 2 && C.dx === 1 && C.m2[0] === C.m2[1] && /2do piso/.test(C.nom[1]),
        `«Copiar a las otras plantas»: la misma área en el mismo lugar del 2do piso (${JSON.stringify(C)})`
      );
      // Área del piso por puntos: un clic en cada esquina; los ambientes de adentro tampoco se cuentan
      await ev(
        "(() => { DS_SEL.clear(); const D = dsD(); for (let i = D.els.length - 1; i >= 0; i--) if (D.els[i].ar && D.els[i].ar.piso) D.els.splice(i, 1); apAreas().forEach(e => (e.ar.tp = 'tech')); edCambio(); return 1; })()"
      );
      const Q = await J(`(() => {
    const X = ${OX}, Y = ${OY}, u = 1 / EPL.f;
    cdAccion("areaQ");
    const h = PLH.h;
    PLH.pts = [[X, Y], [X + 10 * u, Y], [X + 10 * u, Y + 8 * u], [X, Y + 8 * u]];
    dsTerminar();
    const p = apAreas().find(e => e.ar.piso), t = [], h0 = PLH.h;
    PLH.h = null;
    apSobre({ save() {}, restore() {}, fillRect() {}, measureText: () => ({ width: 20 }), fillText: s => t.push(s) }, 1);
    PLH.h = h0;
    return { h, m2: p && +dsM2(p).toFixed(3), sel: p && DS_SEL.has(p.id), tp: apAreas().filter(e => !e.ar.piso).map(e => e.ar.tp), t };
  })()`);
      ok(
        Q.h === "areaQ" && Q.m2 === 80 && Q.sel && Q.tp.length === 2 && Q.tp.every(t => t === "no"),
        `«Piso por puntos»: el área techada del piso con las esquinas marcadas y los ambientes en «No se cuenta» (${JSON.stringify(Q)})`
      );
      ok(
        Q.t.length === 4 &&
          Q.t.filter(x => /^10(\.00)?$/.test(x)).length === 2 &&
          Q.t.filter(x => /^8(\.00)?$/.test(x)).length === 2,
        `el área elegida muestra la medida de cada lado (${Q.t.join(" · ")})`
      );
      // Paso 2 del panel: «Áreas y ambientes», con el área del piso primero
      ok(
        (await J("CD_DEF.amb === 'areaF' && CD_ACC.amb.map(a => a[0]).slice(0, 2).join() === 'areaF,areaQ'")) &&
          /1er piso: 80(\.00)? m²/.test(await J("(e => e.d + ' ' + (e.det || ''))(edPasosEstado().amb)")),
        "el paso «Áreas y ambientes» empieza por el área del piso y dice cuántos m² hay"
      );
      await clic('[data-ed="cancelar"]');
      await ev(
        "document.querySelector('.welcome:not([hidden]) .vw-btn.def, .welcome:not([hidden]) .btn:not(.sec)')?.click(); 1"
      );
    }
  );
  prueba(
    "Pasos del diseño: el panel dice qué falta y en qué planta, lo elige en el plano y abre la ventana que lo resuelve",
    async ok => {
      await ejemplo("uni");
      await abrirPlano();
      await ev("document.body.classList.remove('sin-acceso'); $('acceso').hidden = true; 1");
      // Dos plantas: en la primera, TG con C-1 (luminaria «a» y su interruptor) y un tomacorriente sin circuito; en la
      // segunda, una luminaria de C-1 con la letra «b», sin interruptor y sin montante que llegue a ella
      await J(`(() => {
    const X = ${OX}, Y = ${OY}, u = 1 / EPL.f,
      s = (k, x, y, o = {}) => dsAgregar({ t: "sim", k, x: X + x * u, y: Y + y * u, r: 0, capa: DS_SIS[DS_CAT[k].s].capa, ...o });
    EPL.plantas = [{ n: "1er piso", x0: X - u, y0: Y - u, x1: X + 11 * u, y1: Y + 8 * u }, { n: "2do piso", x0: X + 12 * u, y0: Y - u, x1: X + 24 * u, y1: Y + 8 * u }];
    plPreparar();
    const tb = s("tab", 1, 1, { nom: "TG", nc: 1, ct: ["al"] }), c1 = { tab: tb.id, cir: "C-1" };
    s("luz", 3, 3, { ...c1, enc: "a" });
    s("int", 7, 6, { ...c1, enc: "a" });
    s("luz", 16, 3, { ...c1, enc: "b" });
    s("toma", 4, 0.2);
    edCambio(); edVivo();
    return 1;
  })()`);
      await esperar(300);
      const pasos = await J("[...document.querySelectorAll('#cdPasos .pd-paso')].map(p => p.dataset.cdp)");
      ok(
        pasos.join() === "plano,amb,lux,sal,tab,tub,rev,res" && /de 8/.test(await ev("$('cdN').textContent")),
        `ocho pasos en el orden del trabajo (${pasos.join(", ")})`
      );
      ok(/Diseño \d\/8/.test(await ev("$('edAvance').textContent")), "el avance en la barra de estado cuenta los 8");
      // Se abre solo el primer paso con algo por resolver: Salidas (los ambientes son opcionales sin áreas marcadas)
      const ab = await J("document.querySelector('#cdPasos .pd-paso.ab').dataset.cdp");
      const sal = await ev("document.querySelector('#cdPasos [data-cdp=\"sal\"]').textContent");
      ok(ab === "sal", `se abre el paso en que se va: Salidas (${ab})`);
      ok(
        /1 luminaria sin interruptor/.test(sal) && /2do piso: 1/.test(sal),
        "dice qué falta y en qué planta: la luminaria «b» del 2do piso no tiene interruptor"
      );
      ok(
        await J('!!document.querySelector(\'#cdPasos [data-cdp="sal"] [data-cda="itauto"].def\')'),
        "resalta el botón que lo resuelve: «Colocar interruptores»"
      );
      await clic('#cdPasos [data-cdp="sal"] [data-cdel]');
      ok(
        await J("DS_SEL.size === 1 && dsD().els.find(e => DS_SEL.has(e.id)).enc === 'b'"),
        "«Elegir» elige en el plano la luminaria que falta"
      );
      // Tableros: el tomacorriente sin circuito; un clic en otro paso lo abre
      await clic('#cdPasos [data-cdk="tab"]');
      await esperar(100);
      ok(
        /1 salida sin circuito/.test(await ev("document.querySelector('#cdPasos [data-cdp=\"tab\"]').textContent")) &&
          (await J("document.querySelectorAll('#cdPasos .pd-paso.ab').length")) === 1,
        "un clic en Tableros y circuitos lo abre (uno a la vez): 1 salida sin circuito"
      );
      await clic('#cdPasos [data-cda="acauto"]');
      ok(!(await J("$('acDlg').hidden")), "«Asignar circuitos» abre su ventana");
      await ev("ASC.cerrar(false); 1");
      // Tuberías: la planta a la que no llega el montante
      await clic('#cdPasos [data-cdk="tub"]');
      await esperar(100);
      ok(
        /2do piso: falta el montante desde TG/.test(
          await ev("document.querySelector('#cdPasos [data-cdp=\"tub\"]').textContent")
        ),
        "Tuberías y montantes avisa que al 2do piso no llega un montante desde el TG"
      );
      await clic('#cdPasos [data-cdk="tub"]');
      await esperar(100);
      ok(
        (await J("document.querySelectorAll('#cdPasos .pd-paso.ab').length")) === 0,
        "un clic en el paso abierto lo cierra"
      );
      // El último paso lleva el cálculo en vivo
      await clic('#cdPasos [data-cdk="res"]');
      await esperar(100);
      ok(
        await J("$('edVivo').closest('.pd-paso')?.dataset.cdp === 'res' && !!$('edVivoE').closest('.pd-cab')"),
        "Cálculo y láminas muestra el cálculo en vivo"
      );
      // Panel oculto: «Diseño x/8» de la barra de estado lo muestra con los pasos
      await ev("plPanel.oculto = true; plPanel(); 1");
      await clic("#edAvance");
      await esperar(150);
      ok(
        await J(
          "!plPanel.oculto && !document.querySelector('#plLado [data-sec=\"pasos\"]').classList.contains('cerrada') && $('cdPasos').offsetHeight > 0"
        ),
        "«Diseño x/8» en la barra de estado muestra el panel con los pasos"
      );
      // El área del piso (sin tipo, encierra a los ambientes) no es un ambiente sin tipo; una sala sin tipo, sí
      const am = await J(`(() => {
    const X = ${OX}, Y = ${OY}, u = 1 / EPL.f, r = (x0, y0, x1, y1) => [X + x0 * u, Y + y0 * u, X + x1 * u, Y + y0 * u, X + x1 * u, Y + y1 * u, X + x0 * u, Y + y1 * u],
      ar = (pts, o) => dsAgregar({ t: "lin", pts, c: true, capa: DS_SIS.are.capa, ar: { p: [pts[0], pts[1]], ...o } });
    ar(r(0, 0, 10, 7), { tp: "tech", n: "PRIMER PISO" });
    ar(r(0.5, 0.5, 5, 4), { tp: "no", n: "Dormitorio", amb: "dorm" });
    const a = edPasosEstado().amb;
    ar(r(5.5, 0.5, 9.5, 4), { tp: "no", n: "Sala" });
    const b = edPasosEstado().amb;
    return { a: [a.st, a.f.map(f => f.t).join()], b: [b.st, b.f.map(f => f.t).join()] };
  })()`);
      ok(
        !/sin tipo/.test(am.a[1]) && am.b[0] === "av" && /1 ambiente sin tipo/.test(am.b[1]),
        `el área del piso no se avisa como ambiente sin tipo; una sala sin tipo, sí (${JSON.stringify(am)})`
      );
      await clic('[data-ed="cancelar"]');
      await ev(
        "document.querySelector('.welcome:not([hidden]) .vw-btn.def, .welcome:not([hidden]) .btn:not(.sec)')?.click(); 1"
      );
    }
  );
  prueba("Editor de diseño: la tubería llega justo al dibujo de cada artefacto (sin espacio)", async ok => {
    await ejemplo("uni");
    await abrirPlano();
    // Para cada símbolo (y girado), una tubería que llega desde lejos: su punta debe quedar sobre el dibujo
    const R = await J(`(() => {
    const dSeg = (x, y, a, b, c, d) => { const ex = c - a, ey = d - b, L = ex * ex + ey * ey || 1, s = Math.max(0, Math.min(1, ((x - a) * ex + (y - b) * ey) / L)); return Math.hypot(x - a - s * ex, y - b - s * ey); };
    const dist = (k, x, y) => { let m = Infinity; dsPrims(k).forEach(p => { const a = p.a;
      if (p.t === "l") m = Math.min(m, dSeg(x, y, ...a));
      else if (p.t === "c") m = Math.min(m, Math.abs(Math.hypot(x - a[0], y - a[1]) - a[2]));
      else if (p.t === "e") for (let i = 0; i < 720; i++) { const q = i * Math.PI / 360; m = Math.min(m, Math.hypot(x - a[0] - a[2] * Math.cos(q), y - a[1] - a[3] * Math.sin(q))); }
      else if (p.t === "r") { const [x0, y0, w, h] = a; m = Math.min(m, dSeg(x, y, x0, y0, x0 + w, y0), dSeg(x, y, x0 + w, y0, x0 + w, y0 + h), dSeg(x, y, x0 + w, y0 + h, x0, y0 + h), dSeg(x, y, x0, y0 + h, x0, y0)); }
      else if (p.t === "p") for (let i = 0; i + 1 < a.length; i += 2) { const j = i + 2 < a.length - 1 ? i + 2 : 0; m = Math.min(m, dSeg(x, y, a[i], a[i + 1], a[j], a[j + 1])); }
      else if (p.t === "t" && !dsEsLetra(k, p)) { const w = a[2] * 0.6 * p.tx.length, h = a[2] * 0.8, x0 = p.an === "middle" ? a[0] - w / 2 : a[0], y0 = a[1] - h; m = Math.min(m, dSeg(x, y, x0, y0, x0 + w, y0), dSeg(x, y, x0 + w, y0, x0 + w, y0 + h), dSeg(x, y, x0 + w, y0 + h, x0, y0 + h), dSeg(x, y, x0, y0 + h, x0, y0)); } }); return m; };
    const out = [];
    ["int", "int3", "conm", "toma", "luz", "braq", "aire", "tomaMult", "telTV", "posLuz", "subida"].forEach((k, i) => [0, 37].forEach(r => {
      const s = dsAgregar({ t: "sim", k, x: ${OX} + 1 + (i % 6) * 1.5, y: ${OY} + 2 + Math.floor(i / 6) * 2 + (r ? 1 : 0), r, capa: "E-DIBUJO" }),
        t = dsAgregar({ t: "tub", pts: [s.x - 0.8, s.y + 0.6, s.x, s.y], c: false, modo: "techo", capa: "E-TUBERIAS-TECHO", c1: s.id });
      edCambio();
      const [a, b] = dsALocal(s, t.pts[2], t.pts[3]);
      out.push([k, r, +dist(k, a, b).toFixed(4)]);
    }));
    return out; })()`);
    const mal = R.filter(x => x[2] > 0.01);
    ok(
      !mal.length,
      `${R.length} llegadas, todas sobre el dibujo del símbolo${mal.length ? " · con espacio: " + JSON.stringify(mal) : ""}`
    );
    ok(
      R.some(x => x[0] === "int") && R.some(x => x[1] === 37),
      "incluye el interruptor (antes quedaba a 4 unidades) y símbolos girados"
    );
    await clic('[data-ed="cancelar"]');
    await ev(
      "document.querySelector('.welcome:not([hidden]) .vw-btn.def, .welcome:not([hidden]) .btn:not(.sec)')?.click(); 1"
    );
  });

  prueba(
    "Cinta Insertar: en una laptop (1366 px) el grupo Colocación se pliega en «Colocar ▾»; con espacio, completo",
    async ok => {
      await ejemplo("uni");
      await abrirPlano();
      await clic('[data-tab-e="insertar"]');
      await esperar(200);
      const g = "document.querySelector('#editor .rgrp[data-plegable]')";
      ok(
        (await J(`${g}.classList.contains('plegado')`)) &&
          (await J(
            `${g}.getBoundingClientRect().right <= document.querySelector('#editor .ed-ribbon').getBoundingClientRect().right`
          )),
        "a 1366 px el grupo se pliega y entra en la cinta"
      );
      await clic("#editor [data-edcol]");
      ok(
        (await J(`${g}.classList.contains('abierto')`)) &&
          (await J("document.querySelector('#editor [data-pl=\"lcauto\"]').getBoundingClientRect().width > 0")),
        "«Colocar ▾» abre los comandos debajo (Colocar luminarias a la vista)"
      );
      await clic('#editor [data-pl="ctauto"]');
      ok(
        !(await J(`${g}.classList.contains('abierto')`)) && !(await J("$('ctDlg').hidden")),
        "un comando del panel se ejecuta y el panel se cierra"
      );
      await ev("CT.cerrar(false); 1");
      await cdp("Emulation.setDeviceMetricsOverride", {
        width: 1920,
        height: 900,
        deviceScaleFactor: 1,
        mobile: false
      });
      // Con la computadora ocupada, la cinta tarda en acomodarse: se espera hasta 3 s
      for (let i = 0; i < 30 && (await J(`${g}.classList.contains('plegado')`)); i++) await esperar(100);
      ok(!(await J(`${g}.classList.contains('plegado')`)), "a 1920 px el grupo se ve completo, como siempre");
      await cdp("Emulation.setDeviceMetricsOverride", {
        width: 1366,
        height: 768,
        deviceScaleFactor: 1,
        mobile: false
      });
      await esperar(300);
      await clic('[data-ed="cancelar"]');
      await ev(
        "document.querySelector('.welcome:not([hidden]) .vw-btn.def, .welcome:not([hidden]) .btn:not(.sec)')?.click(); 1"
      );
    }
  );

  prueba(
    "Cinta Dibujo: en una laptop (1366 px) entra completa, sin grupos apretados ni casillas perdidas",
    async ok => {
      await ejemplo("multi");
      await abrirPlano();
      await clic('[data-tab-e="dibujo"]');
      await esperar(200);
      const r = await J(`(() => {
      const c = document.querySelector("#editor .ed-ribbon"), rib = c.querySelector('[data-rib-e="dibujo"]');
      return {
        w: innerWidth,
        cabe: c.scrollWidth <= c.clientWidth + 1,
        apretados: [...rib.querySelectorAll(":scope > .rgrp")]
          .filter(g => g.scrollWidth > g.offsetWidth + 1)
          .map(g => g.querySelector(".gl").textContent),
        casillas: [...rib.querySelectorAll(".chk input[type=checkbox]")].every(x => x.offsetWidth >= 12),
        piso: !!rib.querySelector('[data-pl="areaF"]').offsetWidth && !!rib.querySelector("#dsVerAreas").offsetWidth
      };
    })()`);
      ok(
        r.w === 1366 && r.cabe && !r.apretados.length,
        `a ${r.w} px la cinta entra (apretados: ${r.apretados.join(", ") || "ninguno"})`
      );
      ok(r.casillas && r.piso, "se ven las casillas de tuberías, «Área del piso» y «Mostrar las áreas»");
      await clic('[data-ed="cancelar"]');
      await ev(
        "document.querySelector('.welcome:not([hidden]) .vw-btn.def, .welcome:not([hidden]) .btn:not(.sec)')?.click(); 1"
      );
    }
  );

  prueba("Editor de diseño: presentación y paneles ocultos sin perder el plano ni el zoom", async ok => {
    await ejemplo("uni");
    await abrirPlano();
    const vista = () => J("({ w: plLienzo.clientWidth, h: plLienzo.clientHeight, s: PLV.s, cx: PLV.cx, cy: PLV.cy })");
    const v0 = await vista();
    await ev("edPresentar(true); 1");
    await esperar(400);
    const v1 = await vista();
    ok(
      v1.w > v0.w && v1.h >= v0.h,
      `en la presentación el plano ocupa la pantalla (${v0.w}×${v0.h} → ${v1.w}×${v1.h})`
    );
    await ev("edPresentar(false); 1");
    await esperar(400);
    const v2 = await vista();
    ok(
      v2.w === v0.w && Math.abs(v2.s / v0.s - 1) < 1e-6 && Math.abs(v2.cx - v0.cx) < 1e-6,
      `al salir vuelve el mismo tamaño y el mismo zoom (${v0.s.toFixed(3)} → ${v2.s.toFixed(3)})`
    );
    await ev("plPanel.oculto = true; plPanel(); 1");
    await esperar(400);
    const v3 = await vista(),
      der = await J("$('edProp').clientWidth");
    ok(
      v3.w > v0.w && der > 100,
      `sin el panel izquierdo, el plano se agranda y las propiedades siguen a la derecha (${v3.w}, ${der})`
    );
    await ev("plPanel.oculto = false; plPanel(); 1");
    await clic('[data-ed="cancelar"]');
    await ev(
      "document.querySelector('.welcome:not([hidden]) .vw-btn.def, .welcome:not([hidden]) .btn:not(.sec)')?.click(); 1"
    );
  });

  prueba(
    "Editor de diseño: circuito desplegable, asignar circuito, tablero del circuito y conductores automáticos",
    async ok => {
      await ejemplo("uni");
      await abrirPlano();
      // Un tablero TD-1 (el proyecto solo tiene TG) con dos luminarias; la segunda tubería, con su circuito escrito a mano
      // (sin tablero), como pasaba al escribir «C-1» en Propiedades
      const ids = await J(`(() => {
    const D = dsD(), a = o => dsAgregar(o).id;
    const tb = a({ t: "sim", k: "tab", x: ${OX} + 3, y: ${OY} + 7.9, r: 180, capa: "E-TABLEROS", nom: "TD-1", nc: 3 }),
      l1 = a({ t: "sim", k: "luz", x: ${OX} + 3, y: ${OY} + 5, r: 0, capa: "E-ALUMBRADO", cir: "C-1", tab: tb }),
      l2 = a({ t: "sim", k: "luz", x: ${OX} + 3, y: ${OY} + 2, r: 0, capa: "E-ALUMBRADO", cir: "C-1" }),
      l3 = a({ t: "sim", k: "luz", x: ${OX} + 5, y: ${OY} + 2, r: 0, capa: "E-ALUMBRADO" });
    const t1 = a({ t: "tub", pts: [${OX} + 3, ${OY} + 7.6, ${OX} + 3, ${OY} + 5], c: false, modo: "techo", capa: "E-TUBERIAS-TECHO", c0: tb, c1: l1, cir: "C-1", tab: tb }),
      t2 = a({ t: "tub", pts: [${OX} + 3, ${OY} + 5, ${OX} + 3, ${OY} + 2], c: false, modo: "techo", capa: "E-TUBERIAS-TECHO", c0: l1, c1: l2, cir: "C-1" });
    edCambio();
    return { tb, l1, l2, l3, t1, t2 };
  })()`);
      const el = id => J(`dsD().els.find(e => e.id === "${id}")`);
      // El circuito escrito a mano toma el tablero de lo conectado: el cálculo ya encuentra su recorrido
      ok(
        (await el(ids.t2)).tab === ids.tb && (await el(ids.l2)).tab === ids.tb,
        "la tubería y la luminaria con el circuito escrito a mano toman el tablero de lo conectado"
      );
      // Conductores automáticos: monofásico 220 V, dos fases y tierra
      const c1 = (await el(ids.t1)).cond;
      ok(
        c1 && c1.f === 2 && !c1.n && c1.t && (await el(ids.t1)).condA,
        `conductores automáticos en 220 V: 2 fases y tierra (${JSON.stringify(c1)})`
      );
      // Con 380/220 V: fase y neutro
      const sist0 = await ev("PROY.sist");
      await ev(`PROY.sist = "tri380"; edCambio(); 1`);
      const c2 = (await el(ids.t1)).cond;
      ok(c2.f === 1 && c2.n === 1 && c2.t, `con 380/220 V: fase, neutro y tierra (${JSON.stringify(c2)})`);
      await ev(`PROY.sist = ${JSON.stringify(sist0)}; edCambio(); 1`);
      // Si el proyectista los cambia, se respetan
      await ev(`DS_SEL.clear(); DS_SEL.add("${ids.t1}"); edProps(); 1`);
      await poner('#edPropC [data-dsp="condF"]', 3);
      ok((await el(ids.t1)).cond.f === 3 && !(await el(ids.t1)).condA, "elegidos a mano: ya no cambian solos");
      ok(await ev(`!!$('edPropC').querySelector('[data-dsa="condauto"]')`), "botón para volver a los automáticos");
      await clic('#edPropC [data-dsa="condauto"]');
      ok((await el(ids.t1)).condA && (await el(ids.t1)).cond.f === 2, "«Conductores automáticos» los vuelve a marcar");
      // Circuito: desplegable con las salidas de cada tablero, agrupadas
      await ev(`DS_SEL.clear(); DS_SEL.add("${ids.l3}"); edProps(); 1`);
      const op = await J(
        `[...$('edPropC').querySelectorAll('select[data-dsp="cir"] option')].map(o => o.value + "/" + (o.parentElement.label || ""))`
      );
      ok(
        op.includes(`${ids.tb}|C-1/TD-1`) && op.includes(`${ids.tb}|C-3/TD-1`) && op[0] === "/",
        `desplegable de circuitos agrupado por tablero (${op.length} opciones)`
      );
      await poner('#edPropC select[data-dsp="cir"]', `${ids.tb}|C-2`);
      const l3 = await el(ids.l3);
      ok(l3.cir === "C-2" && l3.tab === ids.tb, "al elegir un circuito se guarda también su tablero");
      // Varias a la vez: clic derecho › Asignar circuito › C-3
      await ev(`DS_SEL.clear(); ["${ids.l2}", "${ids.l3}"].forEach(i => DS_SEL.add(i)); edProps(); 1`);
      ok(
        (await ev(`$('edPropC').querySelector('select[data-dsp="cir"]').value`)) === "~",
        "con circuitos distintos, el desplegable dice «(varios)»"
      );
      await ev(`edMenuAccion("asigcir"); 1`);
      ok(
        await ev(`!!$('edMenu').querySelector('[data-edm="asig:${ids.tb}|C-3"]')`),
        "menú «Asignar circuito» con las salidas del tablero"
      );
      await clic(`#edMenu [data-edm="asig:${ids.tb}|C-3"]`);
      ok(
        (await el(ids.l2)).cir === "C-3" && (await el(ids.l3)).cir === "C-3" && (await el(ids.l3)).tab === ids.tb,
        "las dos luminarias pasan a C-3 de una vez"
      );
      await ev(
        `["${ids.l2}"].forEach(i => { const e = dsD().els.find(x => x.id === i); e.cir = "C-1"; }); edCambio(); 1`
      );
      // TD-1 no está en el cálculo: aviso (no nota) con el botón «Renombrar a TG»
      await ev("revAbrir(); 1");
      const it = await J(`REV_L.findIndex(o => /TD-1 no está en el cálculo/.test(o.t))`);
      ok(
        it >= 0 &&
          (await J(`REV_L[${it}].nivel`)) === "aviso" &&
          (await ev(`!!document.querySelector('[data-revr="${it}"]')`)),
        "«TD-1 no está en el cálculo» como aviso, con botón «Renombrar a TG»"
      );
      await clic(`[data-revr="${it}"]`);
      ok((await el(ids.tb)).nom === "TG", "el botón renombra el tablero a TG");
      ok(!(await J(`REV_L.some(o => /no está en el cálculo/.test(o.t))`)), "y el aviso desaparece de la revisión");
      await ev("revCerrar(); 1");
      await clic('[data-ed="cancelar"]');
      await ev(
        "document.querySelector('.welcome:not([hidden]) .vw-btn.def, .welcome:not([hidden]) .btn:not(.sec)')?.click(); 1"
      );
    }
  );

  prueba("Equipos modernos: cámaras, alarma y cargador, tuberías de comunicaciones y su revisión", async ok => {
    await ejemplo("uni");
    await abrirPlano();
    const mal = await J("Object.keys(DS_CAT).filter(k => !dsPrims(k).length)");
    ok(!mal.length, `todos los símbolos del catálogo tienen dibujo (${mal.join(", ") || "sí"})`);
    ok(
      (await J("[dsCodTxt('sir'), dsCodTxt('mag'), dsCodTxt('cam')]")).join("|") ===
        "Norma DGE 08-80-51|Norma DGE 07-74-07|Sin símbolo en la Norma DGE · criterio",
      "código de la norma donde lo hay; la cámara, criterio"
    );
    // Biblioteca: el botón de la cinta la abre en el grupo, y la búsqueda encuentra sin tildes
    await ev(`document.querySelector('#editor [data-pl="equipos"]').click(); 1`);
    ok(
      !(await ev("$('bibDlg').hidden")) && (await J("!!document.querySelector('#biRejilla [data-bik=\"camD\"]')")),
      "«Equipos…» abre la Biblioteca en Cámaras y seguridad"
    );
    ok((await J("biBuscar('camara')")).length >= 3, "la búsqueda «camara» encuentra las cámaras");
    await ev("bibCerrar(); 1");
    // El grabador se coloca con la potencia sugerida de Parámetros
    const ids = await J(`(() => {
      const D = dsD(), a = o => dsAgregar(o).id, X = ${OX}, Y = ${OY},
        s = (k, x, y, o = {}) => a({ t: "sim", k, x: X + x, y: Y + y, r: 0, capa: DS_SIS[DS_CAT[k].s].capa, ...eqIniciales(k), ...o }),
        t = (c0, c1, o = {}) => { const p = [c0, c1].map(i => D.els.find(e => e.id === i)); return a({ t: "tub", pts: p.flatMap(e => [e.x, e.y]), c: false, modo: "techo", capa: "E-TUBERIAS-TECHO", c0, c1, ...o }); },
        tb = s("tab", 3, 7.9, { r: 180, nom: "TG", nc: 5, ct: ["al", "tg", "esp", "esp", "esp"] }),
        nvr = s("nvr", 3, 5, { cir: "C-3", tab: tb }), caja = s("caja", 5, 5), cam = s("cam", 6, 3), dom = s("camD", 5, 2),
        ve = s("cargVE", 1, 3, { cir: "C-4", tab: tb }), hu = s("dHumo", 1, 5), luz = s("luz", 2, 4, { cir: "C-1", tab: tb });
      const r = { tb, nvr, caja, cam, dom, ve, hu, luz, ali: t(tb, nvr, { cir: "C-3", tab: tb }), a: t(caja, nvr), b: t(cam, caja), c: t(dom, caja), v: t(tb, ve, { cir: "C-4", tab: tb }), l: t(tb, luz, { cir: "C-1", tab: tb }) };
      edCambio();
      return r;
    })()`);
    const el = id => J(`dsD().els.find(e => e.id === "${id}")`);
    ok(
      (
        await J(
          `[${JSON.stringify(ids.nvr)}, ${JSON.stringify(ids.ve)}].map(i => dsPotEl(dsD().els.find(e => e.id === i)))`
        )
      ).join() === "60,7040" && (await el(ids.ve)).elc === true,
      "potencias sugeridas: grabador 60 W, cargador 7040 W con electrónica"
    );
    ok(
      !(await el(ids.a)).cir && !(await el(ids.caja)).cir && !(await el(ids.cam)).cir,
      "el circuito del grabador no pasa a las tuberías de las cámaras"
    );
    ok(
      !(await J(
        `dsVerificar().some(o => /sin circuito/.test(o.t) && o.ids.some(i => ["${ids.a}", "${ids.b}", "${ids.cam}"].includes(i)))`
      )),
      "ni las cámaras ni sus tuberías se avisan «sin circuito»"
    );
    // PoE: dos cámaras de 15.4 W más los 60 W del grabador
    await ev(`DS_SEL.clear(); DS_SEL.add("${ids.nvr}"); edProps(); 1`);
    await clic('#edPropC [data-dsa="poe"]');
    ok((await el(ids.nvr)).p === 100, "«Usar 100 W»: el grabador con los puertos PoE de las dos cámaras");
    // Uso de una tubería: comunicaciones y de vuelta
    await ev(`DS_SEL.clear(); DS_SEL.add("${ids.b}"); edProps(); 1`);
    ok(
      (await ev(`document.querySelector('#edPropC [data-dsp="ali"]').value`)) === "2",
      "la tubería de la cámara dice Comunicaciones"
    );
    // Dibujar desde el grabador ya alimentado: comunicaciones, en su capa
    const nueva =
      await J(`(() => { plHerr("tubT"); const g = dsD().els.find(e => e.id === "${ids.nvr}"), h = dsD().els.find(e => e.id === "${ids.hu}");
      dsPuntoTub([g.x, g.y], [g.x, g.y, 9, { con: g.id }]); dsPuntoTub([h.x, h.y], [h.x, h.y, 9, { con: h.id }]); plHerr(null);
      return dsD().els.filter(e => e.t === "tub").pop(); })()`);
    ok(
      nueva.com === true && !nueva.cir && nueva.capa === "E-COMUNICACIONES",
      `tubería desde el grabador: comunicaciones (${nueva.capa})`
    );
    // Revisión: detector en la tubería de un circuito, caja compartida y cargador con otra salida
    const rev = async () => (await J("dsVerificar().filter(o => o.nivel === 'seg').map(o => o.t)")).join(" | ");
    ok(!/baja tensión|comunicaciones|cargador/.test(await rev()), "sin avisos de seguridad cuando van separados");
    await ev(`(() => { const D = dsD(), l = D.els.find(e => e.id === "${ids.luz}"), h = D.els.find(e => e.id === "${ids.hu}"), c = D.els.find(e => e.id === "${ids.caja}"), b = { t: "tub", c: false, modo: "techo", capa: "E-TUBERIAS-TECHO", cir: "C-1", tab: "${ids.tb}" };
      dsAgregar({ ...b, pts: [l.x, l.y, h.x, h.y], c0: l.id, c1: h.id });
      dsAgregar({ ...b, pts: [l.x, l.y, c.x, c.y], c0: l.id, c1: c.id });
      dsAgregar({ t: "sim", k: "toma", x: l.x, y: l.y + 1, r: 0, capa: "E-TOMACORRIENTES", cir: "C-4", tab: "${ids.tb}" });
      edCambio(); return 1; })()`);
    ok(!(await el(ids.hu)).cir, "el detector no toma solo el circuito de 220 V");
    const t = await rev();
    ok(
      /1 equipo de alarma contra incendio en la tubería de un circuito/.test(t),
      "370-102(3): detector en la tubería de un circuito"
    );
    ok(/1 caja con comunicaciones y 220 V/.test(t), "340-308(3): caja compartida");
    ok(
      /C-4 de TG: el cargador de vehículo eléctrico comparte el circuito/.test(t),
      "440-300: cargador con otra salida"
    );
    await clic('[data-ed="cancelar"]');
    await ev(
      "document.querySelector('.welcome:not([hidden]) .vw-btn.def, .welcome:not([hidden]) .btn:not(.sec)')?.click(); 1"
    );
  });
  prueba(
    "Vista 3D del editor: 2D | 3D, pisos, paredes con vanos, salidas a su altura, tuberías como el cálculo, resaltar, ficha e imagen",
    async ok => {
      await ejemplo("uni");
      await abrirPlano();
      await ev("document.body.classList.remove('sin-acceso'); $('acceso').hidden = true; 1");
      ok(
        !!(await J(
          "!!document.querySelector('#editor [data-p3-abrir]') && document.querySelectorAll('#editor [data-ed3d]:not(#p3Rib *)').length === 2"
        )),
        "botón «Vista 3D» en la cinta Vista y «2D | 3D» en la barra de estado"
      );
      // Triángulos de una losa en L (cóncava): seis esquinas, cuatro triángulos
      ok(
        (await J("t3Triangulos([[0,0],[4,0],[4,2],[2,2],[2,4],[0,4]]).length")) === 4,
        "una losa en L se divide en cuatro triángulos"
      );
      // Paredes: un vano de puerta de 1 m en el lado de abajo, con su dintel a 2.10 m
      const pv = await J(
        "(() => { const G = { muros: [] }; p3Paredes(G, [[0,0],[4,0],[4,3],[0,3]], 0, 2.9, [{ h: [1, 0.05], e: [[2, 0.05], [1, -0.95]] }]); return { n: G.muros.length, din: G.muros.filter(m => Math.abs(m.z1 - 2.1) < 1e-9).length }; })()"
      );
      ok(pv.n === 6 && pv.din === 1, `paredes partidas en el vano de la puerta, con su dintel (${JSON.stringify(pv)})`);
      // Sin áreas no pasa a 3D
      await clic('#editor [data-ed3d="3d"]');
      ok(!(await J("P3_ON")) && (await J("$('p3Zona').hidden")), "sin áreas marcadas no pasa a 3D (lo avisa)");
      // Dos ambientes en la planta: uno en L (losa cóncava) y otro rectangular
      await ev(`(() => {
      const X = ${OX}, Y = ${OY}, u = 1 / EPL.f;
      if (!EPL.plantas.length) EPL.plantas.push({ n: "1er piso", x0: X - 30 * u, y0: Y - 30 * u, x1: X + 30 * u, y1: Y + 30 * u });
      dsAgregar({ t: "lin", c: true, capa: "E-AREAS", pts: [X, Y, X + 4 * u, Y, X + 4 * u, Y + 2 * u, X + 2 * u, Y + 2 * u, X + 2 * u, Y + 4 * u, X, Y + 4 * u], ar: { tp: "tech", n: "Sala 3d", amb: "sala" } });
      dsAgregar({ t: "lin", c: true, capa: "E-AREAS", pts: [X + 4.2 * u, Y, X + 6.2 * u, Y, X + 6.2 * u, Y + 2 * u, X + 4.2 * u, Y + 2 * u], ar: { tp: "tech", n: "Baño 3d", amb: "bano" } });
      edCambio();
      return 1;
    })()`);
      await clic('#editor [data-ed3d="3d"]');
      await esperar(300);
      const g1 = await J(
        "(() => { const G = T3.G; return { on: P3_ON && !$('p3Zona').hidden && $('editor').classList.contains('ed-3d'), btn: document.querySelector('[data-ed3d=\"3d\"]').getAttribute('aria-pressed'), amb: G.amb.length, losas: G.losas.length, muros: G.muros.length, rot: G.rotulos.length, h: G.amb[0].h, mat: G.amb.map(a => a.mat).join(), lienzo: !!$('p3Vista').querySelector('canvas') }; })()"
      );
      ok(
        g1.on && g1.btn === "true" && g1.lienzo && g1.amb === 2 && g1.losas === 2 && g1.muros >= 10 && g1.rot === 2,
        `en 3D en el lugar del plano: 2 ambientes con losa, paredes y nombre (${JSON.stringify(g1)})`
      );
      ok(
        Math.abs(g1.h - 2.9) < 1e-9 && g1.mat === "madera,ceramica",
        "paredes hasta el techo (2.90 m); piso de madera en la sala y cerámico en el baño"
      );
      // Salidas a su altura de montaje, la del cálculo
      const hs = await J(`(() => {
      const X = ${OX}, Y = ${OY}, u = 1 / EPL.f, c = ctx().alt;
      dsAgregar({ t: "sim", k: "luz", x: X + 1 * u, y: Y + 1 * u, r: 0, capa: "E-ALUMBRADO" });
      dsAgregar({ t: "sim", k: "int", x: X + 0.1 * u, y: Y + 0.6 * u, r: 0, capa: "E-ALUMBRADO" });
      dsAgregar({ t: "sim", k: "toma", x: X + 3.8 * u, y: Y + 0.1 * u, r: 0, capa: "E-TOMACORRIENTES" });
      dsAgregar({ t: "sim", k: "toma", x: X + 1 * u, y: Y + 3.9 * u, r: 0, capa: "E-TOMACORRIENTES", h: 1.5 });
      edCambio();
      p3Render();
      const z = T3.G.sims.map(s => s.p[2]).sort((a, b) => a - b);
      return { z, c: [c.toma, c.int, c.techo], n: T3.G.sims.length, muro: T3.G.sims.filter(s => s.muro).length };
    })()`);
      ok(
        hs.n === 4 &&
          Math.abs(hs.z[0] - hs.c[0]) < 1e-9 &&
          Math.abs(hs.z[1] - hs.c[1]) < 1e-9 &&
          Math.abs(hs.z[2] - 1.5) < 1e-9 &&
          Math.abs(hs.z[3] - hs.c[2]) < 1e-9,
        `salidas a su altura: tomacorriente, interruptor, la altura propia (1.50 m) y la luminaria en el techo (${JSON.stringify(hs)})`
      );
      ok(hs.muro === 3, "las tres de pared van como placas sobre el muro más cercano");
      await clic("#p3Rib [data-p3c=alt]");
      ok(
        (await J("T3.G.rotulos.filter(r => r.c === 'no' && / m$/.test(r.t)).length")) === 4,
        "la casilla «Alturas» rotula la altura de cada salida"
      );
      await clic("#p3Rib [data-p3c=alt]");
      await clic("#p3Rib [data-p3c=sal]");
      ok((await J("T3.G.sims.length")) === 0, "la casilla «Salidas» las quita");
      await clic("#p3Rib [data-p3c=sal]");
      // Tuberías como las mide el cálculo (un tablero, una por el techo a la luminaria y otra por el piso)
      const mt = await J(`(() => {
      const X = ${OX}, Y = ${OY}, u = 1 / EPL.f;
      const tb = dsAgregar({ t: "sim", k: "tab", x: X + 0.1 * u, y: Y + 3.5 * u, r: 0, capa: "E-TABLEROS", nom: "TD-3D", nc: 1 }),
        lz = dsAgregar({ t: "sim", k: "luz", x: X + 1.5 * u, y: Y + 1.5 * u, r: 0, capa: "E-ALUMBRADO", tab: tb.id, cir: "C-1" }),
        to = dsAgregar({ t: "sim", k: "toma", x: X + 1.8 * u, y: Y + 3.9 * u, r: 0, capa: "E-TOMACORRIENTES", tab: tb.id, cir: "C-1" });
      dsAgregar({ t: "tub", pts: [X + 0.1 * u, Y + 3.5 * u, X + 0.3 * u, Y + 1.5 * u, X + 1.5 * u, Y + 1.5 * u], c: false, modo: "techo", capa: "E-TUBERIAS-TECHO", c0: tb.id, c1: lz.id, tab: tb.id, cir: "C-1" });
      dsAgregar({ t: "tub", pts: [X + 0.1 * u, Y + 3.5 * u, X + 1.8 * u, Y + 3.7 * u, X + 1.8 * u, Y + 3.9 * u], c: false, modo: "piso", capa: "E-TUBERIAS-PISO", c0: tb.id, c1: to.id, tab: tb.id, cir: "C-1" });
      edCambio();
      p3Render();
      const R = planoCalc(EPL, ctx(), { al_p: 0, tg_p: 0, tc_p: 0, hEnt: 3.1 }),
        c = R.tabs.find(x => x.nom === "TD-3D").circs[0],
        m = T3.G.metros;
      return { calc: c.Lmet, h: m.h, v: m.v, tubs: T3.G.tubs.length, z: T3.G.tubs.map(q => q.pts.map(p => +p[2].toFixed(3))), tb: tb.id, lz: lz.id };
    })()`);
      ok(
        mt.tubs === 2 && Math.abs(mt.h + mt.v - mt.calc) < 1e-6,
        `los metros de la vista (${mt.h.toFixed(2)} + ${mt.v.toFixed(2)}) son los del metrado del cálculo (${mt.calc.toFixed(2)})`
      );
      ok(
        mt.z.some(z => z.includes(2.94)) && mt.z.some(z => z.includes(-0.03)),
        `empotradas: una en la losa del techo (2.94 m) y otra en el contrapiso, con sus bajadas (${JSON.stringify(mt.z)})`
      );
      // Rayos X: a la vista, bajo el techo (2.90 m) y sobre el piso; los muros transparentes
      const rx = await J(
        "(() => { P3.rx = true; p3Render(true); const z = T3.G.tubs.map(q => q.pts.map(p => +p[2].toFixed(3))), h = T3.G.metros.h + T3.G.metros.v; P3.rx = false; p3Render(true); return { z, h }; })()"
      );
      ok(
        rx.z.some(z => z.includes(2.9)) && rx.z.some(z => z.includes(0.03)) && Math.abs(rx.h - mt.calc) < 1e-6,
        `Rayos X: tuberías a la vista, los mismos metros (${JSON.stringify(rx)})`
      );
      await clic("#p3Rib [data-p3c=tub]");
      ok((await J("T3.G.tubs.length")) === 0, "la casilla «Tuberías» las quita");
      await clic("#p3Rib [data-p3c=tub]");
      // Resaltar un circuito desde la barra
      const k = `${mt.tb}|C-1`;
      ok(
        await J(
          `[...document.querySelectorAll("#p3Rib [data-p3s=res] option")].some(o => o.value === ${JSON.stringify(k)} && /TD-3D · C-1/.test(o.textContent))`
        ),
        "la lista «Resaltar» tiene el circuito TD-3D · C-1"
      );
      await poner("#p3Rib [data-p3s=res]", k);
      ok((await J("P3.res")) === k, "se resalta el circuito elegido");
      await poner("#p3Rib [data-p3s=res]", "");
      // Un cambio del diseño (o deshacer) rehace la vista sola
      await ev(
        `(() => { const u = 1 / EPL.f; dsAgregar({ t: "sim", k: "toma", x: ${OX} + 5 * u, y: ${OY} + 0.1 * u, r: 0, capa: "E-TOMACORRIENTES" }); edCambio(); return 1; })()`
      );
      await esperar(500);
      const nS = await J("T3.G.sims.length");
      ok(nS === 8, `un cambio del diseño rehace la vista 3D sola (${nS} salidas)`);
      // Clic en la luminaria del circuito: su ficha y su circuito resaltado
      const q = await J(`(() => {
      const s = T3.G.sims.find(x => x.id === ${JSON.stringify(mt.lz)}), r = T3.cv.getBoundingClientRect(), K = t3Camara(r.width / r.height), [x, y] = K.a(s.p);
      return [r.left + x * r.width, r.top + y * r.height];
    })()`);
      await raton("mousePressed", q[0], q[1]);
      await raton("mouseReleased", q[0], q[1]);
      await esperar(300);
      const fi = await J("({ id: P3_FICHA, vis: !$('p3Ficha').hidden, txt: $('p3Ficha').textContent, res: P3.res })");
      ok(
        fi.id === mt.lz &&
          fi.vis &&
          /Salida de alumbrado en techo/.test(fi.txt) &&
          /TD-3D · C-1/.test(fi.txt) &&
          /2[.,]90 m/.test(fi.txt) &&
          fi.res === k,
        `clic en la luminaria: su ficha (código, circuito, altura) y su circuito resaltado (${fi.txt.slice(0, 120)})`
      );
      // Guardar imagen: un PNG
      const im = await ev(`new Promise(res => {
      const o = descargarLocal;
      descargarLocal = (b, n) => { descargarLocal = o; res(b.type + " " + b.size + " " + n); };
      p3Imagen();
      setTimeout(() => { descargarLocal = o; res("nada"); }, 4000);
    })`);
      ok(/^image\/png \d{4,} Planta 3D - /.test(im), `«Guardar imagen» descarga un PNG con lo que se ve (${im})`);
      // Ver en el plano: vuelve al 2D con la luminaria elegida
      await clic('#p3Ficha [data-p3f="plano"]');
      ok(
        !(await J("P3_ON")) &&
          (await J("$('p3Zona').hidden")) &&
          (await J(`DS_SEL.has(${JSON.stringify(mt.lz)}) && DS_SEL.size === 1`)),
        "«Ver en el plano» vuelve al 2D con la luminaria elegida"
      );
      await clic('#editor [data-ed3d="3d"]');
      const antes2 = await ev("JSON.stringify(dsD().els)");
      // Segundo piso: otra planta a la derecha con su punto base y un ambiente justo encima de la sala
      await ev(`(() => {
      const P = EPL.plantas[0], u = 1 / EPL.f, w = P.x1 - P.x0, X = P.x0 + w + 5 * u, dx = ${OX} - P.x0;
      P.bx = P.x0; P.by = P.y0;
      EPL.plantas.push({ n: "2do piso", x0: X, y0: P.y0, x1: X + w, y1: P.y1, bx: X, by: P.y0 });
      dsAgregar({ t: "lin", c: true, capa: "E-AREAS", pts: [X + dx, ${OY}, X + dx + 4 * u, ${OY}, X + dx + 4 * u, ${OY} + 2 * u, X + dx, ${OY} + 2 * u], ar: { tp: "tech", n: "Estudio 3d", amb: "est" } });
      edCambio();
      p3Render();
      return 1;
    })()`);
      const g2 = await J(
        "(() => { const G = T3.G, a = G.amb.find(x => x.z > 0); return { pisos: G.pisos.map(q => q.z), amb: G.amb.length, rot: G.rotulos.map(r => r.t), za: a && a.z, x: a && a.P[0][0], x1: G.amb[0].P[0][0], y: a && a.P[0][1], y1: G.amb[0].P[0][1] }; })()"
      );
      ok(
        Math.abs(g2.pisos[g2.pisos.length - 1] - 3.1) < 1e-9 && g2.amb === 3 && Math.abs(g2.za - 3.1) < 1e-9,
        `el 2do piso va a 3.10 m (entrepiso), sobre el primero (${JSON.stringify(g2.pisos)})`
      );
      ok(
        Math.abs(g2.x - g2.x1) < 1e-6 && Math.abs(g2.y - g2.y1) < 1e-6,
        "alineado por su punto base: el ambiente del 2do piso queda justo encima de la sala"
      );
      ok(
        g2.rot.length === 1 && g2.rot[0] === "Estudio 3d",
        "con todo el edificio, los nombres son los del piso de arriba"
      );
      // Montante: la subida del 1er piso y la bajada del 2do, en el mismo lugar respecto a su punto base
      const mon = await J(`(() => {
      const P = EPL.plantas[0], Q = EPL.plantas[1], u = 1 / EPL.f, dx = ${OX} + 2 * u - P.bx, dy = ${OY} + 2 * u - P.by;
      const a = dsAgregar({ t: "sim", k: "subida", x: P.bx + dx, y: P.by + dy, r: 0, capa: "E-CANALIZACION" }),
        b = dsAgregar({ t: "sim", k: "bajada", x: Q.bx + dx, y: Q.by + dy, r: 0, capa: "E-CANALIZACION" });
      dpEnlazar(a, b);
      edCambio();
      p3Render();
      const m = T3.G.mon[0];
      return { n: T3.G.mon.length, cajas: T3.G.cajas.length, L: m ? Math.hypot(...t3res(m.p[1], m.p[0])) : 0, dxy: m ? Math.hypot(m.p[1][0] - m.p[0][0], m.p[1][1] - m.p[0][1]) : 1 };
    })()`);
      ok(
        mon.n === 1 && mon.cajas >= 2 && Math.abs(mon.L - 3.1) < 1e-6 && mon.dxy < 1e-6,
        `el montante sube vertical 3.10 m (entrepiso) del 1er al 2do piso, con sus cajas (${JSON.stringify(mon)})`
      );
      // Hasta el 1er piso: los de arriba se quitan; paredes bajas y transparentes
      const k1 = await J("T3.G.pisos.find(q => q.piso === 1).k");
      await poner("#p3Rib [data-p3s=sel]", k1);
      ok(
        (await J("T3.G.amb.length")) === 2 && (await J("T3.G.rotulos.length")) === 2,
        "hasta el 1er piso: sus 2 ambientes"
      );
      await poner("#p3Rib [data-p3s=pared]", "baja");
      ok(await J("T3.G.amb.every(a => a.h === 1) && T3.G.muros.length > 0"), "paredes bajas: a 1 m");
      await poner("#p3Rib [data-p3s=pared]", "vidrio");
      ok((await J("T3.G.muros.length")) === 0, "paredes transparentes: sin muros sólidos");
      await poner("#p3Rib [data-p3s=pared]", "solida");
      await esperar(600);
      // Después de rehacer la vista, una sola capa de nombres, encima del dibujo y con los nombres
      ok(
        await J(
          "(() => { const L = document.querySelectorAll('#p3Vista .pt-3l > svg'); return L.length === 1 && L[0].previousElementSibling === T3.cv && (!T3.cotas || L[0].querySelectorAll('text').length > 0); })()"
        ),
        "tras rehacer la vista, los nombres siguen a la vista (una sola capa, sobre el dibujo)"
      );
      // Más tipos de paredes
      await poner("#p3Rib [data-p3s=pared]", "media");
      ok(await J("T3.G.amb.every(a => a.h === 1.5) && T3.G.muros.length > 0"), "paredes cortadas a 1.50 m");
      for (const k of ["linea", "sin"]) {
        await poner("#p3Rib [data-p3s=pared]", k);
        ok((await J("T3.G.muros.length")) === 0, `paredes «${k}»: sin muros sólidos, solo líneas`);
      }
      // Abiertas hacia la vista: desde el frente se quitan las que miran al frente; al girar 180° cambian
      await poner("#p3Rib [data-p3s=pared]", "fondo");
      await clic('#p3Rib [data-t3="fre"]');
      await esperar(150);
      const fa = await J("({ f: T3.G.firma, n: T3.G.muros.length, y: T3.yaw })");
      ok(fa.f.includes("1") && fa.f.includes("0"), `abiertas hacia la vista: se quitan las que miran al ojo (${fa.f})`);
      await clic('#p3Rib [data-t3="atr"]');
      await esperar(150);
      const fb = await J("({ f: T3.G.firma, y: T3.yaw })");
      ok(fb.f !== fa.f && Math.abs(fb.y - 90) < 1e-6, `desde atrás se abren las otras (${fb.f})`);
      await poner("#p3Rib [data-p3s=pared]", "solida");
      // Vistas: izquierda, derecha y girar 90°
      await clic('#p3Rib [data-t3="izq"]');
      ok((await J("T3.yaw")) === 180, "vista desde la izquierda");
      await clic('#p3Rib [data-p3n="g90"]');
      ok(Math.abs(((await J("T3.yaw")) % 360) - 270) < 1e-6 || Math.abs((await J("T3.yaw")) + 90) < 1e-6, "girar 90°");
      // Panel de control: con «Elegir» arrastrar no mueve la vista; con «Girar» sí; con «Mano» desplaza
      await clic('#p3Rib [data-t3="iso"]');
      const arrastrar = async () => {
        const r = await J(
          "(() => { const r = T3.cv.getBoundingClientRect(); return [r.left + r.width * 0.3, r.top + r.height * 0.8]; })()"
        );
        await raton("mousePressed", r[0], r[1]);
        for (let i = 1; i <= 4; i++)
          await cdp("Input.dispatchMouseEvent", {
            type: "mouseMoved",
            x: r[0] + 30 * i,
            y: r[1],
            button: "left",
            buttons: 1
          });
        await raton("mouseReleased", r[0] + 120, r[1]);
        // Después de soltar, pasar el cursor no mueve nada
        for (let i = 1; i <= 3; i++)
          await cdp("Input.dispatchMouseEvent", {
            type: "mouseMoved",
            x: r[0] - 40 * i,
            y: r[1] - 10 * i,
            button: "none",
            buttons: 0
          });
        await esperar(150);
      };
      ok(
        await J(
          "!!document.querySelector('#p3Vista .p3-nav') && !document.querySelector('#editor.ed-3d #plNav:not([hidden])')?.offsetParent"
        ),
        "panel de control del 3D (y el del plano, oculto)"
      );
      await ev("PLH.h = 'mano'; window.CX0 = PLV.cx; 1");
      await clic('#p3Vista [data-p3n="elegir"]');
      let c0 = await J("[T3.yaw, T3.pit, ...T3.pan]");
      await arrastrar();
      let c1 = await J("[T3.yaw, T3.pit, ...T3.pan]");
      ok(
        JSON.stringify(c0) === JSON.stringify(c1) && (await J("$('p3Vista').dataset.herr")) === "elegir",
        "con «Elegir», arrastrar no mueve la vista"
      );
      await clic('#p3Vista [data-p3n="girar"]');
      await arrastrar();
      c0 = await J("[T3.yaw, T3.pit, ...T3.pan]");
      ok(c0[0] !== c1[0], "con «Girar», arrastrar gira");
      await esperar(100);
      ok(
        JSON.stringify(await J("[T3.yaw, T3.pit, ...T3.pan]")) === JSON.stringify(c0),
        "al soltar, pasar el cursor ya no gira"
      );
      await clic('#p3Vista [data-p3n="mano"]');
      await arrastrar();
      c1 = await J("[T3.yaw, T3.pit, ...T3.pan]");
      ok(c1[0] === c0[0] && c1[2] !== c0[2], "con «Mano», arrastrar desplaza sin girar");
      ok(await J("PLV.cx === CX0"), "lo que se hace en el 3D no mueve el plano 2D de abajo (aunque tenga la mano)");
      await ev("PLH.h = null; 1");
      await clic('#p3Vista [data-p3n="girar"]');
      // Enfocar un ambiente: se acerca a él; Encuadrar vuelve a todo
      const sala = await J("p3Ambientes().find(a => /Sala 3d/.test(a[1]))[0]");
      await poner("#p3Rib [data-p3e]", sala);
      ok(
        (await J("T3.zoom")) > 1.2 && (await J("P3_FOCO")) === sala,
        `enfocar la sala acerca la vista (zoom ${(await J("T3.zoom")).toFixed(2)})`
      );
      await clic('#p3Vista [data-p3n="ajustar"]');
      ok(await J("T3.zoom === 1 && !P3_FOCO"), "encuadrar vuelve a todo el edificio");
      // Girar sola
      await clic('#p3Vista [data-p3n="sola"]');
      const y0 = await J("T3.yaw");
      await esperar(400);
      ok((await J("T3.yaw")) !== y0 && (await J("!!P3_GIRA")), "girar sola: da vueltas");
      await clic('#p3Vista [data-p3n="sola"]');
      ok(!(await J("P3_GIRA")), "y se detiene");
      // El plano de arquitectura en el piso
      await clic("#p3Rib [data-p3c=plano]");
      ok((await J("T3.G.lineas.length")) > 0, "la casilla pone el plano de arquitectura en el piso");
      await clic("#p3Rib [data-p3c=plano]");
      await clic('#editor [data-ed3d="2d"]');
      ok(
        await J("!P3_ON && $('p3Zona').hidden && !$('p3Vista').querySelector('canvas')"),
        "2D vuelve al plano y suelta el lienzo 3D"
      );
      ok(
        (await ev(
          "JSON.stringify(dsD().els.filter(e => !(e.ar && e.ar.n === 'Estudio 3d') && !['subida', 'bajada'].includes(e.k)))"
        )) === antes2,
        "solo muestra: el diseño no cambia"
      );
    }
  );
  prueba(
    "Alinear pisos: automático por el plano de arquitectura, a mano con punto enganchado, clic derecho exacto y aviso en el 3D",
    async ok => {
      // Corrimiento entre dos nubes de puntos: el exacto, aunque falten puntos, sobren otros y haya ruido de 1 mm
      const d1 = await J(`(() => {
      let s = 7;
      const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647),
        A = Array.from({ length: 300 }, () => [rnd() * 20, rnd() * 15]),
        T = [40.1234, 0.4567],
        B = A.filter((p, i) => i % 5).map(p => [p[0] + T[0] + (rnd() - 0.5) * 0.002, p[1] + T[1] + (rnd() - 0.5) * 0.002]);
      for (let i = 0; i < 90; i++) B.push([40 + rnd() * 20, rnd() * 15]);
      const r = apsDesp(A, B, [40, 0], 3, 0.01);
      return { e: Math.hypot(r.t[0] - T[0], r.t[1] - T[1]), n: r.n, n2: r.n2, rms: r.rms };
    })()`);
      ok(
        d1.e < 0.0005 && d1.n >= 230 && d1.n2 < d1.n / 2,
        `corrimiento exacto entre pisos (error ${(d1.e * 1000).toFixed(2)} mm, ${d1.n} puntos coinciden)`
      );
      // Una cuadrícula de columnas que se repite: hay otro corrimiento casi igual de bueno (dudoso)
      const d2 = await J(`(() => {
      const A = [];
      for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) A.push([i * 4, j * 4]);
      const r = apsDesp(A, A.map(p => [p[0] + 30, p[1]]), [31.5, 0], 6, 0.01);
      return { n: r.n, n2: r.n2 };
    })()`);
      ok(d2.n2 >= d2.n / 1.6, `ejes que se repiten: el resultado se marca dudoso (${d2.n} y ${d2.n2} puntos)`);
      // Con el plano de ejemplo: el 2do piso es una copia del plano corrida (y su encuadre, dibujado a mano, no coincide)
      await ejemplo("uni");
      await abrirPlano();
      await ev(
        "document.body.classList.remove('sin-acceso'); $('acceso').hidden = true; Object.assign(P3, { sel: 'todo', pared: 'solida', luz: 'dia', col: true }); 1"
      );
      const D = await J(`(() => {
      const e = PL_MOD.ext, W = e[2] - e[0], u = 1 / EPL.f,
        D = [W + 5 * u + 0.0123 * u, -0.0456 * u], sn = PL_MOD.snap, n = sn.length;
      window.APS_N = [n, PL_MOD.snapC.length, PL_MOD.snapE.length];
      for (let i = 0; i < n; i += 3) {
        sn.push(sn[i] + D[0], sn[i + 1] + D[1], sn[i + 2]);
        PL_MOD.snapC.push(PL_MOD.snapC[i / 3]);
        PL_MOD.snapE.push(PL_MOD.snapE[i / 3]);
      }
      EPL.plantas = [
        { n: "1er piso", x0: e[0] - u, y0: e[1] - u, x1: e[2] + u, y1: e[3] + u },
        { n: "2do piso", x0: e[0] - u + W + 5 * u, y0: e[1] - u, x1: e[2] + u + W + 5 * u, y1: e[3] + u }
      ];
      const r = [e[0] + 1 * u, e[1] + 1 * u, e[0] + 4 * u, e[1] + 1 * u, e[0] + 4 * u, e[1] + 4 * u, e[0] + 1 * u, e[1] + 4 * u];
      dsAgregar({ t: "lin", c: true, capa: "E-AREAS", pts: r, ar: { tp: "tech", n: "Sala A", amb: "sala" } });
      dsAgregar({ t: "lin", c: true, capa: "E-AREAS", pts: r.map((v, i) => v + D[i % 2]), ar: { tp: "tech", n: "Sala B", amb: "sala" } });
      edCambio();
      return D;
    })()`);
      // Sin puntos base: el 3D avisa
      await clic('#editor [data-ed3d="3d"]');
      await esperar(300);
      ok(
        !!(await J("document.querySelector('#p3Barra .p3-aviso [data-p3a]')")),
        "el 3D avisa que los pisos van por sus encuadres, con «Alinear pisos»"
      );
      await clic("#p3Barra [data-p3a]");
      await esperar(200);
      const t1 = await J(
        "({ vis: !$('apsDlg').hidden, filas: [...document.querySelectorAll('#apsLista tbody tr')].map(r => r.className + ' ' + r.textContent), ok: !document.querySelector('#apsDlg [data-aps=aplicar]').disabled })"
      );
      ok(
        t1.vis &&
          t1.ok &&
          t1.filas.length === 1 &&
          /aps-ok/.test(t1.filas[0]) &&
          /2do piso/.test(t1.filas[0]) &&
          /47[.,]\d mm/.test(t1.filas[0]),
        `Alinear pisos encuentra el 2do piso exacto y muestra que hoy está corrido unos 4.7 cm (${t1.filas[0]})`
      );
      await clic('#apsDlg [data-aps="aplicar"]');
      await esperar(400);
      const b1 = await J(
        `(() => { const [a, b] = EPL.plantas, f = EPL.f; return { dx: (b.bx - a.bx - ${D[0]}) * f, dy: (b.by - a.by - ${D[1]}) * f, base: dpTieneBase(a) && dpTieneBase(b), snap: PL_MOD.snap.some((v, i) => i % 3 === 0 && v === a.bx && PL_MOD.snap[i + 1] === a.by) }; })()`
      );
      ok(
        b1.base && Math.abs(b1.dx) < 1e-6 && Math.abs(b1.dy) < 1e-6 && b1.snap,
        `Aplicar: puntos base exactos (diferencia ${(Math.hypot(b1.dx, b1.dy) * 1000).toFixed(4)} mm), en un punto del plano`
      );
      await esperar(400);
      const g = await J(
        "({ ref: T3.G.ref, aviso: T3.G.aviso, x: T3.G.amb.map(a => a.P[0].map(v => +v.toFixed(6)).join()) , z: T3.G.amb.map(a => a.z) })"
      );
      ok(
        g.ref && !g.aviso && g.x[0] === g.x[1] && g.z[0] !== g.z[1],
        `en el 3D: la sala del 2do piso queda justo encima, con la columna de referencia y sin aviso (${JSON.stringify(g)})`
      );
      // A mano: solo vale un punto enganchado, piso por piso
      await ev("apsManual(); 1");
      ok(!(await J("P3_ON")) && (await J("PLH.h")) === "pbase", "«Marcar a mano» vuelve al 2D con la herramienta");
      const S = await J(`(() => {
      const a = EPL.plantas[0], sn = PL_MOD.snap;
      for (let i = 0; i < APS_N[0]; i += 3) if (sn[i + 2] === 1 && sn[i] > a.x0 && sn[i] < a.x1 && sn[i + 1] > a.y0 && sn[i + 1] < a.y1) return [sn[i], sn[i + 1]];
    })()`);
      await ev(`PLH.eng = null; apsClic([EPL.plantas[0].x0 + 0.05 / EPL.f, EPL.plantas[0].y0 + 0.05 / EPL.f]); 1`);
      const k0 = await J("APS.k");
      await ev(`PLH.eng = [${S[0]}, ${S[1]}, 1]; apsClic([${S[0]}, ${S[1]}]); 1`);
      const k1 = await J("APS.k");
      ok(k0 === 0 && k1 === 1, "un clic suelto no vale; uno enganchado pasa al piso siguiente");
      await ev(
        `PLH.eng = [${S[0]} + ${D[0]}, ${S[1]} + ${D[1]}, 1]; apsClic([${S[0]} + ${D[0]}, ${S[1]} + ${D[1]}]); 1`
      );
      const m = await J(
        `(() => { const [a, b] = EPL.plantas; return { h: PLH.h, e: Math.hypot(b.bx - a.bx - ${D[0]}, b.by - a.by - ${D[1]}) * EPL.f, a: a.bx === ${S[0]} }; })()`
      );
      ok(!m.h && m.a && m.e < 1e-9, "a mano: los puntos base quedan en la esquina enganchada de cada piso");
      // Clic derecho: el punto base se engancha a la esquina más cercana aunque el clic no sea exacto
      await ev(`plVer(${S[0]} - 3 / EPL.f, ${S[1]} - 3 / EPL.f, ${S[0]} + 3 / EPL.f, ${S[1]} + 3 / EPL.f); 1`);
      const px = await J(
        `(() => { const q = apsPuntoExacto(${S[0]} + 4 / PLV.s, ${S[1]} - 3 / PLV.s); return q && q[0] === ${S[0]} && q[1] === ${S[1]}; })()`
      );
      ok(px, "clic derecho cerca de una esquina: el punto exacto de la esquina");
      // Se deja el plano como estaba
      await ev(
        "PL_MOD.snap.length = APS_N[0]; PL_MOD.snapC.length = APS_N[1]; PL_MOD.snapE.length = APS_N[2]; EPL.plantas = []; edHist(-1); edHist(-1); 1"
      );
    }
  );
  prueba(
    "Vista 3D: noche y mapa de iluminancia (la media del cálculo de iluminación) y columna de referencia que se oculta",
    async ok => {
      await ejemplo("uni");
      await abrirPlano();
      await ev(
        "document.body.classList.remove('sin-acceso'); $('acceso').hidden = true; Object.assign(P3, { sel: 'todo', pared: 'solida', luz: 'dia', col: true }); 1"
      );
      const id = await J(`(() => {
      const X = ${OX}, Y = ${OY}, u = 1 / EPL.f;
      EPL.plantas = [
        { n: "1er piso", x0: X - 30 * u, y0: Y - 30 * u, x1: X + 30 * u, y1: Y + 30 * u, bx: X, by: Y },
        { n: "2do piso", x0: X + 70 * u, y0: Y - 30 * u, x1: X + 130 * u, y1: Y + 30 * u, bx: X + 100 * u, by: Y }
      ];
      dsD().lums = [{ id: "LT", n: "Panel LED", w: 18, lm: 1600 }];
      const a = dsAgregar({ t: "lin", c: true, capa: "E-AREAS", pts: [X, Y, X + 4 * u, Y, X + 4 * u, Y + 4 * u, X, Y + 4 * u], ar: { tp: "tech", n: "Sala luz", amb: "sala" } });
      dsAgregar({ t: "lin", c: true, capa: "E-AREAS", pts: [X + 100 * u, Y, X + 104 * u, Y, X + 104 * u, Y + 4 * u, X + 100 * u, Y + 4 * u], ar: { tp: "tech", n: "Estudio luz", amb: "est" } });
      dsAgregar({ t: "sim", k: "luz", x: X + 1 * u, y: Y + 2 * u, r: 0, capa: "E-ALUMBRADO", lt: "LT" });
      edCambio();
      return a.id;
    })()`);
      await clic('#editor [data-ed3d="3d"]');
      await esperar(300);
      // La cinta del 3D reemplaza a la del editor; sus pestañas; pantalla amplia sin los paneles de los costados
      const vis = sel => "[...document.querySelectorAll('" + sel + "')].filter(x => x.offsetParent !== null).length";
      const c1 = await J(
        `({ ed: ${vis("#editor [data-tab-e]")}, t3: ${vis("#editor [data-tab-3]")}, rib: ${vis("#p3Rib [data-rib-3]")}, iso: !!document.querySelector('#p3Rib [data-t3=iso]').offsetParent })`
      );
      ok(
        c1.ed === 0 && c1.t3 === 4 && c1.rib === 1 && c1.iso,
        `en 3D, la cinta del 3D con 4 pestañas en lugar de la del editor (${JSON.stringify(c1)})`
      );
      await clic('#editor [data-tab-3="luz"]');
      ok(
        await J(
          "!!document.querySelector('#p3Rib [data-p3luz=noche]').offsetParent && !document.querySelector('#p3Rib [data-t3=iso]').offsetParent"
        ),
        "la pestaña Luz muestra sus botones"
      );
      await clic("#p3Rib [data-p3amplia]");
      await esperar(200);
      ok(
        await J(
          "$('editor').classList.contains('p3-amplia') && !$('plLado').offsetParent && !$('edProp').offsetParent"
        ),
        "pantalla amplia: sin los paneles de los costados"
      );
      await clic("#p3Rib [data-p3amplia]");
      ok(await J("!$('editor').classList.contains('p3-amplia')"), "y vuelve a mostrarlos");
      // Columna de referencia: a la vista y se oculta con su casilla
      ok(
        await J(
          "T3.G.ref && !!document.querySelector('#p3Rib [data-p3c=col]') && /línea naranja/.test($('p3Nota').textContent)"
        ),
        "con los puntos base, la columna de referencia y su casilla"
      );
      await clic("#p3Rib [data-p3c=col]");
      ok(
        await J("!P3.col && !/línea naranja/.test($('p3Nota').textContent)"),
        "la casilla oculta la columna de referencia (sin borrarla)"
      );
      await clic("#p3Rib [data-p3c=col]");
      // Mapa de iluminancia: la media de cada ambiente es la del cálculo de iluminación
      await poner("#p3Rib [data-p3s=sel]", await J("T3.G.pisos[0].k"));
      await clic('#p3Rib [data-p3luz="lux"]');
      const L = await J(`(() => {
      const IL = lumCalc({ f: EPL.f, plantas: EPL.plantas, dis: dsD() }, ctx(estado()), lumPar(PROY)),
        r = IL.areas.find(a => a.id === ${JSON.stringify(id)}),
        l = T3.G.luz[${JSON.stringify(id)}],
        a = T3.G.amb.find(x => x.id === ${JSON.stringify(id)}),
        E = [...l.E].filter(v => !Number.isNaN(v)),
        en = (x, y) => l.E[Math.round((y - l.y0) / l.c) * l.nx + Math.round((x - l.x0) / l.c)];
      return { calc: r.EmR, em: l.Em, media: E.reduce((s, v) => s + v, 0) / E.length, cerca: en(1, 2), lejos: en(3.9, 0.1), min: l.min, max: l.max, rot: T3.G.rotulos.find(q => q.id === ${JSON.stringify(id)}).s, ley: !!document.querySelector('#p3Vista .p3-ley'), noche: T3.noche, P0: a.P[0] };
    })()`);
      ok(
        L.calc > 0 && Math.abs(L.em - L.calc) < 1e-9 && Math.abs(L.media - L.calc) / L.calc < 1e-6,
        `la iluminancia media del mapa es la del cálculo de iluminación (${L.media.toFixed(1)} = ${L.calc.toFixed(1)} lx)`
      );
      ok(
        L.cerca > L.lejos && L.min <= L.em && L.em <= L.max,
        `más luz bajo la luminaria (${L.cerca.toFixed(0)} lx) que en la esquina lejana (${L.lejos.toFixed(0)} lx)`
      );
      ok(
        L.ley && L.noche === 0 && /lx/.test(L.rot) && /mín/.test(L.rot),
        `leyenda en lux y rótulo con la iluminancia (${L.rot})`
      );
      // Noche: la escena se apaga
      await clic('#p3Rib [data-p3luz="noche"]');
      ok(
        await J("T3.noche === 1 && !document.querySelector('#p3Vista .p3-ley')"),
        "noche: la escena se apaga (sin leyenda)"
      );
      // Un ambiente sin luminarias queda a oscuras y, si pide luz, en rojo
      await poner("#p3Rib [data-p3s=sel]", "todo");
      const os = await J(
        "(() => { const r = T3.G.rotulos.find(q => q.t === 'Estudio luz'), l = T3.G.luz[r.id]; return { em: l.Em, max: l.max, pide: l.pide, sc: r.sc }; })()"
      );
      ok(
        os.em === 0 && os.max === 0 && os.pide > 0 && os.sc === "bajo",
        `un ambiente sin luminarias, a oscuras y en rojo (${JSON.stringify(os)})`
      );
      await clic('#p3Rib [data-p3luz="dia"]');
      ok(await J("T3.noche === 0 && !Object.keys(T3.G.luz).length"), "de día, como siempre");
      await clic('#p3Rib [data-p3luz="noche"]');
      await clic('#editor [data-ed3d="2d"]');
      ok(await J("T3.noche === 0"), "al volver al 2D el lienzo común queda de día (para las otras vistas 3D)");
      ok(
        await J(`${vis("#editor [data-tab-e]")} === 7 && ${vis("#editor [data-tab-3]")} === 0`),
        "en 2D vuelve la cinta del editor"
      );
      await ev("P3.luz = 'dia'; EPL.plantas = []; edHist(-1); 1");
    }
  );
  prueba(
    "Puertas y ventanas: dos clics sobre el muro, ancho escrito, puertas del plano, ficha en 2D y 3D, vanos en las paredes y aparte del cálculo",
    async ok => {
      await ejemplo("uni");
      await abrirPlano();
      await ev(
        "document.body.classList.remove('sin-acceso'); $('acceso').hidden = true; Object.assign(P3, { sel: 'todo', pared: 'solida', luz: 'dia', col: true }); 1"
      );
      await J(`(() => {
      const X = ${OX}, Y = ${OY}, u = 1 / EPL.f;
      EPL.plantas = [];
      EPL.abs = [];
      dsAgregar({ t: "lin", c: true, capa: "E-AREAS", pts: [X, Y, X + 4 * u, Y, X + 4 * u, Y + 4 * u, X, Y + 4 * u], ar: { tp: "tech", n: "Sala aberturas", amb: "sala" } });
      edCambio();
      plVer(X - 1 * u, Y - 1 * u, X + 5 * u, Y + 5 * u);
      return 1;
    })()`);
      const calc0 = await J("JSON.stringify(dsD())");
      // La ventana: elegir el tipo y marcar en el plano
      await clic('#editor [data-pl="abert"]');
      ok(
        await J("!$('abDlg').hidden && $('abLista').querySelectorAll('[data-abtipo]').length === 8"),
        "la ventana muestra los 8 tipos"
      );
      await clic('#abDlg [data-abtipo="v"]');
      ok(
        await J(
          "AB.t === 'v' && /alféizar 0.90/.test($('abLista').querySelector('.abw-fig').textContent) && /Ventana/.test($('abLista').querySelector('.abw-cab h3').textContent)"
        ),
        "el tipo elegido, con su alzado acotado (ancho, alto y alféizar)"
      );
      await clic('#abDlg [data-ab="dibujar"]');
      ok(
        await J("PLH.h === 'abert' && $('abDlg').hidden"),
        "Marcar en el plano: la herramienta, con la ventana cerrada"
      );
      ok(/escriba el ancho|extremo/.test(await orden()), "la línea de comandos explica la herramienta");
      const u = await J("1 / EPL.f");
      await clicPlano(OX + 1 * u, OY, 0);
      await clicPlano(OX + 2.5 * u, OY, 0);
      const a1 = await J("EPL.abs.map(o => [o.t, +abAncho(o).toFixed(3)])");
      ok(
        a1.length === 1 && a1[0][0] === "v" && Math.abs(a1[0][1] - 1.5) < 0.05,
        `dos clics: una ventana de 1.50 m (${JSON.stringify(a1)})`
      );
      // Ancho escrito después del primer clic
      await clicPlano(OX, OY + 1 * u, 0);
      await moverPlano(OX, OY + 3 * u);
      await teclaE("1", "Digit1", 49);
      await esperar(80);
      await ev("$('plCmdV').value = '1.2'; plAceptarPedido(); 1");
      await esperar(100);
      const a2 = await J("EPL.abs.map(o => +abAncho(o).toFixed(3))");
      ok(a2.length === 2 && Math.abs(a2[1] - 1.2) < 0.005, `ancho escrito: 1.20 m (${JSON.stringify(a2)})`);
      await ev("plHerr(null); 1");
      // Clic en la marca (encima del borde del área): su ficha, y se cambia el ancho
      const [cx, cy] = await J("[(EPL.abs[0].x0 + EPL.abs[0].x1) / 2, (EPL.abs[0].y0 + EPL.abs[0].y1) / 2]");
      await clicPlano(cx, cy, 0);
      await esperar(100);
      ok(
        await J("!$('abDlg').hidden && AB.sel === EPL.abs[0].id && /Elegida/.test($('abLista').textContent)"),
        "clic en la marca: su ficha (antes que el área)"
      );
      await ev(
        "(() => { const w = document.querySelector('#abLista [data-abf=w]'); w.value = '2'; w.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()"
      );
      ok(Math.abs((await J("abAncho(EPL.abs[0])")) - 2) < 0.001, "el ancho se cambia desde la ficha (desde el centro)");
      ok(
        await J(
          "$('abLista').querySelectorAll('.abw-f').length === 2 && !!$('abLista').querySelector('.abw-f.on [data-abi]')"
        ),
        "En el plano: las dos ventanas, la elegida resaltada"
      );
      // Medidas del tipo: criterio editable, guardado con el plano
      await ev(
        "(() => { const h = document.querySelector('#abLista [data-abc=\"v|h\"]'); h.value = '1.3'; h.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()"
      );
      ok(
        await J("EPL.abC.v.h === 1.3 && abAlto(EPL.abs[0]) === 1.3"),
        "el alto del tipo se cambia y lo toman sus ventanas"
      );
      // Puertas del plano: el arco de la hoja se vuelve una puerta
      const nP = await J("abDelPlano().length");
      ok(nP >= 1, `el plano de prueba trae ${nP} puerta(s) con su arco`);
      await clic('#abDlg [data-ab="plano"]');
      ok(
        await J(
          `PLH.h === "abprev" && $("abDlg").hidden && AB.prev.length === ${nP} && AB.prev.every(n => n.si) && EPL.abs.length === 2 && /Tomar del plano/.test($("edPropC").textContent)`
        ),
        "Tomar del plano: primero las muestra resaltadas, con su lista en Propiedades (aún no se agregan)"
      );
      // Un clic en una la quita; otro la vuelve a incluir
      const pv = await J(
        "(() => { const n = AB.prev[0], m = [(n.a[0] + n.b[0]) / 2, (n.a[1] + n.b[1]) / 2]; abPrevClic(m); const q = n.si; abPrevClic(m); return [q, n.si]; })()"
      );
      ok(pv[0] === false && pv[1] === true, "clic en una resaltada: se quita y se vuelve a incluir");
      await cdp("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
      await esperar(60);
      ok(
        await J(
          `!PLH.h && !AB.prev && EPL.abs.length === ${2 + nP} && EPL.abs.slice(2).every(o => o.t === "p1" || o.t === "p2") && abDelPlano().length === 0`
        ),
        "Intro: se agregan las elegidas y no se repiten"
      );
      // Ninguna encima de otra: marcar sobre una ya marcada no agrega nada
      const so = await J(
        "(() => { const o = EPL.abs[0], n = EPL.abs.length; AB.t = 'p1'; abPunto([o.x0, o.y0], [o.x1, o.y1]); return [n, EPL.abs.length, !!abSolapa([o.x0, o.y0], [o.x1, o.y1])]; })()"
      );
      ok(so[0] === so[1] && so[2], "una puerta encima de una ventana ya marcada no se agrega");
      // Una capa con puertas elegida como capa de ventanas: un «marco» sobre la puerta no es ventana, un trozo de
      // 0.30 m tampoco, y una ventana de esa capa empieza sin elegir
      const lote = await J(`(() => {
        const capaP = PL_MOD.trazos.find(dpEsBarrido).capa, guard = EPL.abs, n0 = PL_MOD.trazos.length, f = EPL.f;
        EPL.abs = [];
        EPL.abV = capaP;
        const D = abDelPlano().find(n => abEsPuertaT(n.t)), l = Math.hypot(D.b[0] - D.a[0], D.b[1] - D.a[1]),
          d = [(D.b[0] - D.a[0]) / l, (D.b[1] - D.a[1]) / l], nr = [-d[1], d[0]],
          lin = (a, L, off) => ({ k: "l", ent: "LINE", capa: capaP, p: [a[0] + nr[0] * off, a[1] + nr[1] * off, a[0] + d[0] * L + nr[0] * off, a[1] + d[1] * L + nr[1] * off] }),
          lejos = [D.a[0] + nr[0] * 4 / f, D.a[1] + nr[1] * 4 / f],
          corto = [D.a[0] + nr[0] * 7 / f, D.a[1] + nr[1] * 7 / f];
        [-0.05, 0.05].forEach(o => PL_MOD.trazos.push(lin(D.a, l, o / f)));
        [-0.07, 0, 0.07].forEach(o => PL_MOD.trazos.push(lin(lejos, 1.2 / f, o / f)));
        [-0.07, 0.07].forEach(o => PL_MOD.trazos.push(lin(corto, 0.3 / f, o / f)));
        const R = abDelPlano(), V = R.filter(n => !abEsPuertaT(n.t)),
          enPuerta = V.some(v => abSolapa(v.a, v.b, R.filter(n => abEsPuertaT(n.t))));
        abPrevEmpezar(R);
        const duda = AB.prev.filter(n => n.duda).map(n => [n.si, +(Math.hypot(n.b[0] - n.a[0], n.b[1] - n.a[1]) * f).toFixed(2)]);
        plHerr(null);
        PL_MOD.trazos.length = n0;
        EPL.abs = guard;
        delete EPL.abV;
        return { v: V.length, enPuerta, duda };
      })()`);
      ok(
        lote.v === 1 && !lote.enPuerta && JSON.stringify(lote.duda) === "[[false,1.2]]",
        `capa con puertas: ninguna ventana sobre la puerta ni de 0.30 m; la de 1.20 m, sin elegir (${JSON.stringify(lote)})`
      );
      await ev("AB.t = 'v'; abAbrir(null, 'puertas'); 1");
      ok(
        await J("p3Puertas().every(d => abTapaPuerta(d.h))"),
        "la puerta del plano no abre su vano dos veces en el 3D"
      );
      // Ventanas del plano: tres líneas paralelas en el muro (caras y vidrio); la capa se elige si su nombre no lo dice
      const nv0 = await J(`(() => {
        const X = ${OX}, Y = ${OY}, u = 1 / EPL.f, L = y => ({ k: "l", ent: "LINE", capa: "CARP-V", p: [X + 6 * u, Y + y * u, X + 7.5 * u, Y + y * u] });
        PL_MOD.trazos.push(L(-0.075), L(0), L(0.075));
        abRender();
        return abVentanasPlano().length;
      })()`);
      ok(nv0 === 0, "una capa sin «ventana» en su nombre no se toma sola");
      await ev(
        "(() => { const s = document.querySelector('#abDlg select[data-ab=capaV]'); s.value = 'CARP-V'; s.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()"
      );
      const vw = await J(
        `abVentanasPlano().map(n => [n.t, +(Math.hypot(n.b[0] - n.a[0], n.b[1] - n.a[1]) * EPL.f).toFixed(3), +((n.a[1] - ${OY}) * EPL.f).toFixed(3)])`
      );
      ok(
        vw.length === 1 && vw[0][0] === "v" && vw[0][1] === 1.5 && vw[0][2] === 0,
        `con su capa elegida: una ventana de 1.50 m por el eje del muro (${JSON.stringify(vw)})`
      );
      ok(
        await J(
          "EPL.abV === 'CARP-V' && planoValido(JSON.parse(JSON.stringify(EPL))).abV === 'CARP-V' && /1 ventana/.test($('abLista').textContent)"
        ),
        "la capa elegida se guarda y el botón cuenta la ventana"
      );
      await ev(
        "(() => { const s = document.querySelector('#abDlg select[data-ab=capaV]'); s.value = ''; s.dispatchEvent(new Event('change', { bubbles: true })); PL_MOD.trazos.splice(-3); abRender(); return 1; })()"
      );
      await clic('#abDlg [data-ab="cerrar"]');
      // Aparte del cálculo: el diseño eléctrico no cambia; se guardan con el plano
      ok(
        (await J("JSON.stringify(dsD())")) === calc0,
        "el diseño eléctrico (cálculo, láminas, metrado, DXF) no cambia"
      );
      ok(
        await J(
          `(() => { const v = planoValido(JSON.parse(JSON.stringify(EPL))); return v.abs.length === ${2 + nP} && v.abC.v.h === 1.3 && v.abs[0].t === "v"; })()`
        ),
        "se guardan con el plano (validados)"
      );
      // 3D: el vano en la pared, con antepecho y dintel
      await clic('#editor [data-ed3d="3d"]');
      await esperar(400);
      const m = await J(
        `(() => { const G = P3_G, ids = Object.keys(G.abVan || {}); const z = v => +v.toFixed(3); return { n: ids.length, ante: G.muros.some(m => z(m.z0) === 0.9 && z(m.z1) === 0), din: G.muros.some(m => z(m.z1) === 2.2) }; })()`
      );
      ok(
        m.n === 2 + nP && m.ante && m.din,
        `3D: cada abertura en su muro, con antepecho (0.90 m) y dintel (2.20 m) (${JSON.stringify(m)})`
      );
      // Clic en la ventana en el 3D: su ficha; cambiar a puerta de dos hojas
      const pos = await J(
        `(() => { const r = T3.cv.getBoundingClientRect(), id = "ab:" + EPL.abs[0].id; for (let y = r.top + 4; y < r.bottom; y += 5) for (let x = r.left + 4; x < r.right; x += 5) if (p3Elegir(x, y) === id) return [x, y]; return null; })()`
      );
      ok(!!pos, "la ventana se puede elegir en el 3D");
      if (pos) {
        await cdp("Input.dispatchMouseEvent", {
          type: "mousePressed",
          x: pos[0],
          y: pos[1],
          button: "left",
          buttons: 1,
          clickCount: 1
        });
        await cdp("Input.dispatchMouseEvent", {
          type: "mouseReleased",
          x: pos[0],
          y: pos[1],
          button: "left",
          buttons: 0,
          clickCount: 1
        });
        await esperar(200);
        ok(
          await J("!$('p3Ficha').hidden && !!$('p3Ficha').querySelector('select[data-ab3=t]')"),
          "clic en el 3D: su ficha, para cambiarla"
        );
        await ev(
          "(() => { const s = document.querySelector('#p3Ficha select[data-ab3=t]'); s.value = 'p2'; s.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()"
        );
        await esperar(500);
        ok(
          await J("EPL.abs[0].t === 'p2' && P3_G.abVan[EPL.abs[0].id].t === 'p2'"),
          "el tipo se cambia desde el 3D y la vista se rehace"
        );
        await clic('#p3Ficha [data-ab3="borrar"]');
        await esperar(400);
        ok(await J(`EPL.abs.length === ${1 + nP} && $('p3Ficha').hidden`), "Borrar desde la ficha del 3D");
      }
      // En la cinta del 3D, el botón abre la misma ventana
      await clic('#editor [data-tab-3="mostrar"]');
      await clic('#p3Rib [data-pl="abert"]');
      ok(await J("!$('abDlg').hidden"), "la cinta del 3D abre Puertas y ventanas");
      await clic('#abDlg [data-ab="dibujar"]');
      ok(await J("!P3_ON && PLH.h === 'abert'"), "Marcar en el plano desde el 3D: vuelve al 2D con la herramienta");
      await ev("plHerr(null); 1");
    }
  );
  prueba(
    "Muros del 3D: salen del plano (espesor, paso abierto sin pared), no de las áreas; correcciones a mano y «de las áreas»",
    async ok => {
      await ejemplo("uni");
      await abrirPlano();
      await ev(
        "document.body.classList.remove('sin-acceso'); $('acceso').hidden = true; Object.assign(P3, { sel: 'todo', pared: 'solida', luz: 'dia', col: true, muros: 'plano' }); 1"
      );
      // Casa de prueba lejos del plano: muro de 15 cm alrededor (10 × 6 m) y un muro interior que deja un paso
      // abierto de 6 m; dos áreas que se tocan donde no hay muro
      const r = await J(`(() => {
        const X = ${OX} + 200 / EPL.f, Y = ${OY}, u = 1 / EPL.f, e = 0.15 * u;
        const rect = (x0, y0, x1, y1) => ({ k: "l", ent: "LWPOLYLINE", capa: "MUROS", c: true, p: [x0, y0, x1, y0, x1, y1, x0, y1] });
        PL_MOD.trazos.push(rect(X, Y, X + 10 * u, Y + 6 * u), rect(X + e, Y + e, X + 10 * u - e, Y + 6 * u - e), rect(X + e, Y + 3 * u, X + 4 * u, Y + 3 * u + e));
        EPL.plantas = [];
        EPL.m3 = [];
        dsAgregar({ t: "lin", c: true, capa: "E-AREAS", pts: [X + e, Y + e, X + 10 * u - e, Y + e, X + 10 * u - e, Y + 3 * u, X + e, Y + 3 * u], ar: { tp: "tech", n: "Pasillo m3", amb: "otro" } });
        dsAgregar({ t: "lin", c: true, capa: "E-AREAS", pts: [X + e, Y + 3 * u, X + 10 * u - e, Y + 3 * u, X + 10 * u - e, Y + 6 * u - e, X + e, Y + 6 * u - e], ar: { tp: "tech", n: "Sala m3", amb: "sala" } });
        edCambio();
        window.__m3 = { X, Y, u, b: { x0: X - u, y0: Y - u, x1: X + 11 * u, y1: Y + 7 * u } };
        const R = m3Muros(window.__m3.b),
          at = (x, y) => R.wall[Math.floor(R.H - (Y + y * u - R.Y0) / R.cel) * R.W + Math.floor((X + x * u - R.X0) / R.cel)];
        return { borde: at(5, 0.07), esquina: at(0.07, 0.07), interior: at(2, 3.07), paso: at(7, 3.07), sala: at(5, 4.5), afuera: at(-0.5, 3) };
      })()`);
      ok(
        r.borde === 1 && r.esquina === 1 && r.interior === 1 && r.paso === 0 && r.sala === 0 && r.afuera === 0,
        `el muro del plano con su espesor y su esquina; el paso abierto y los ambientes, sin muro (${JSON.stringify(r)})`
      );
      // En el 3D: muros del plano; entre las dos áreas, solo donde hay muro
      await clic('#editor [data-ed3d="3d"]');
      await esperar(400);
      const m = await J(`(() => {
        const { X, Y, u } = window.__m3, f = EPL.f, x = (X - T3.G.plz[-1].bx) * f, y = (Y - T3.G.plz[-1].by) * f;
        const en = (px, py) => P3_G.muros.some(m => { const xs = m.P.map(p => p[0]), ys = m.P.map(p => p[1]); return px >= Math.min(...xs) && px <= Math.max(...xs) && py >= Math.min(...ys) && py <= Math.max(...ys); });
        return { plano: !!P3_G.murosPlano, interior: en(x + 2, y + 3.07), paso: en(x + 7, y + 3.07) };
      })()`);
      ok(
        m.plano && m.interior && !m.paso,
        `3D: muros del plano, sin pared en el paso abierto entre las áreas (${JSON.stringify(m)})`
      );
      await ev("P3.muros = 'areas'; p3Render(true); 1");
      ok(!(await J("!!P3_G.murosPlano")), "«Muros: de las áreas» vuelve a los contornos de las áreas");
      await ev("P3.muros = 'plano'; p3Modo(false); 1");
      // Correcciones a mano: la ventana, la herramienta con dos clics, quitar un tramo
      await ev("abAbrir(null, 'muros'); 1");
      ok(
        await J(
          "!!$('abLista').querySelector('[data-ab=murosDe]') && !!$('abLista').querySelector('[data-m3modo=muro]')"
        ),
        "la ventana tiene la pestaña de muros"
      );
      await clic('#abDlg [data-m3modo="muro"]');
      ok(await J("PLH.h === 'muro3' && $('abDlg').hidden"), "Dibujar muro: la herramienta");
      // Esta prueba marca el muro por su eje (la forma de antes); el clic dentro del muro va en otra prueba
      await ev("M3.f = 'eje'; 1");
      const { X, Y, u } = await J("window.__m3");
      await ev(`plVer(${X} - ${u}, ${Y} - ${u}, ${X} + 11 * ${u}, ${Y} + 7 * ${u}); 1`);
      await clicPlano(X + 6 * u, Y + 3.07 * u, 0);
      await clicPlano(X + 8 * u, Y + 3.07 * u, 0);
      await ev("plHerr(null); 1");
      const w = await J(
        `(() => { const { X, Y, u, b } = window.__m3, R = m3Muros(b), at = (x, y) => R.wall[Math.floor(R.H - (Y + y * u - R.Y0) / R.cel) * R.W + Math.floor((X + x * u - R.X0) / R.cel)]; return { n: EPL.m3.length, t: EPL.m3[0] && EPL.m3[0].t, paso: at(7, 3.07), lejos: at(9, 3.07) }; })()`
      );
      ok(
        w.n === 1 && w.t === "+" && w.paso === 1 && w.lejos === 0,
        `el muro agregado con dos clics está en el 3D (${JSON.stringify(w)})`
      );
      await ev(
        `(() => { M3.t = "-"; PLH.pts = [[${X} + 4 * ${u}, ${Y} + 0.07 * ${u}], [${X} + 5 * ${u}, ${Y} + 0.07 * ${u}]]; m3Punto(2); M3.t = "+"; M3.ver = true; return 1; })()`
      );
      const q = await J(
        `(() => { const { X, Y, u, b } = window.__m3, R = m3Muros(b), at = (x, y) => R.wall[Math.floor(R.H - (Y + y * u - R.Y0) / R.cel) * R.W + Math.floor((X + x * u - R.X0) / R.cel)]; return { quitado: at(4.5, 0.07), sigue: at(6, 0.07) }; })()`
      );
      ok(q.quitado === 0 && q.sigue === 1, `quitar un tramo: solo ese tramo (${JSON.stringify(q)})`);
      // Clic en la marca del muro agregado: su ficha; espesor y borrar
      await clicPlano(X + 7 * u, Y + 3.07 * u, 0);
      await esperar(100);
      ok(
        await J("AB.sel === EPL.m3[0].id && !!$('edPropC').querySelector('[data-m3f=e]')"),
        "clic en la marca: su ficha en Propiedades"
      );
      await ev(
        "(() => { const i = document.querySelector('#edPropC [data-m3f=e]'); i.value = '0.25'; i.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()"
      );
      ok(await J("EPL.m3[0].e === 0.25"), "el espesor se cambia desde la ficha");
      ok(
        await J(
          "(() => { const v = planoValido(JSON.parse(JSON.stringify(EPL))); return v.m3.length === 2 && v.m3[0].e === 0.25 && v.m3[1].t === '-'; })()"
        ),
        "las correcciones se guardan con el plano (validadas)"
      );
      await clic('#edPropC [data-m3f="borrar"]');
      ok(await J("EPL.m3.length === 1 && EPL.m3[0].t === '-'"), "Borrar la corrección elegida");
      await ev("M3.ver = false; P3.muros = 'dib'; 1");
      // La puerta del plano abre hacia el lado de su arco
      ok(
        await J("abLado([0, 0], [1, 0], [0.5, 0.8]) === 1 && abLado([0, 0], [1, 0], [0.5, -0.8]) === -1"),
        "el lado de apertura sale del arco de la puerta"
      );
      await ev("PL_MOD.trazos.splice(-3); EPL.m3 = []; M3.f = 'auto'; delete window.__m3; 1");
    }
  );

  prueba(
    "Muros y columnas dibujados: columna del plano con un clic o por esquinas, muros encadenados ajustados al plano, mampara de vidrio, muro bajo y 3D",
    async ok => {
      await ejemplo("uni");
      await abrirPlano();
      await ev(
        "document.body.classList.remove('sin-acceso'); $('acceso').hidden = true; Object.assign(P3, { sel: 'todo', pared: 'solida', luz: 'dia', col: true, muros: 'dib' }); Object.assign(M3, { k: 'muro', e: 0.15, aj: true, ver: false, f: 'eje', cf: 'auto' }); 1"
      );
      // Casa de 10 × 6 m con muro de 15 cm y una columna de 0.30 × 0.30 m afuera (líneas en MUROS)
      const { X, Y, u } = await J(`(() => {
        const X = ${OX} + 200 / EPL.f, Y = ${OY}, u = 1 / EPL.f, e = 0.15 * u;
        const rect = (x0, y0, x1, y1) => ({ k: "l", ent: "LWPOLYLINE", capa: "MUROS", c: true, p: [x0, y0, x1, y0, x1, y1, x0, y1] });
        PL_MOD.trazos.push(rect(X, Y, X + 10 * u, Y + 6 * u), rect(X + e, Y + e, X + 10 * u - e, Y + 6 * u - e), rect(X + 12 * u, Y, X + 12.3 * u, Y + 0.3 * u));
        EPL.plantas = [];
        EPL.m3 = [];
        dsAgregar({ t: "lin", c: true, capa: "E-AREAS", pts: [X + e, Y + e, X + 10 * u - e, Y + e, X + 10 * u - e, Y + 6 * u - e, X + e, Y + 6 * u - e], ar: { tp: "tech", n: "Sala m3d", amb: "sala" } });
        edCambio();
        window.__m3d = { X, Y, u };
        return window.__m3d;
      })()`);
      await ev(`plVer(${X} - ${u}, ${Y} - ${u}, ${X} + 16 * ${u}, ${Y} + 7 * ${u}); 1`);
      await clic('#editor [data-pl="abert"]');
      ok(
        await J("AB.tab === 'puertas' && !!$('abLista').querySelector('[data-abtipo]')"),
        "«Puertas y ventanas»: su pestaña"
      );
      await clic('#abDlg [data-abt="muros"]');
      ok(
        await J(
          "$('abLista').querySelector('[data-ab=murosDe]').value === 'dib' && $('abLista').querySelectorAll('[data-m3k]').length === 4 && !!$('abLista').querySelector('.abw-fig')"
        ),
        "pestaña de muros y columnas: dibujados, cuatro tarjetas"
      );
      // La ventana se mueve, se agranda y se maximiza como las demás; las formas de marcar pasan a la herramienta
      const vm = await J(`(() => {
        const b = document.querySelector("#abDlg .vw"), w0 = b.style.width, f0 = M3.f;
        document.querySelector('#abDlg [data-ab="max"]').click();
        const mx = b.classList.contains("max");
        document.querySelector('#abDlg [data-ab="max"]').click();
        const r = document.querySelector('#abDlg [data-m3o="f"][value="3p"]');
        r.checked = true;
        r.dispatchEvent(new Event("change", { bubbles: true }));
        const f = M3.f, on = !!document.querySelector('#abDlg .abw-op.on [value="3p"]');
        M3.f = f0;
        abRender();
        return { w0: !!w0, mx, sale: !b.classList.contains("max"), rs: b.querySelectorAll(".vw-rs").length > 0, f, on, formas: document.querySelectorAll("#abDlg [data-m3o]").length };
      })()`);
      ok(
        vm.w0 && vm.mx && vm.sale && vm.rs && vm.f === "3p" && vm.on && vm.formas === 4,
        `ventana de muros: se mueve, se agranda y se maximiza; las formas de marcar (${JSON.stringify(vm)})`
      );
      // Columna: un clic dentro de la del plano la toma entera
      await clic('#abDlg [data-m3k="c"]');
      ok(
        await J("!$('abDlg').hidden && M3.t === 'c' && !!$('abLista').querySelector('[data-m3o=cf]')"),
        "la lista elige la columna (sin cerrar la ventana): sus formas de marcar"
      );
      await clic('#abDlg [data-m3modo="c"]');
      ok(
        await J("PLH.h === 'muro3' && M3.t === 'c' && !!$('edPropC').querySelector('.m3-modo.on[data-m3p=c]')"),
        "Columna: la herramienta, con sus opciones en Propiedades"
      );
      await clicPlano(X + 12.15 * u, Y + 0.15 * u, 0);
      const c1 = await J(
        "(() => { const o = EPL.m3[0], f = EPL.f; return o && { t: o.t, w: +((o.x1 - o.x0) * f).toFixed(3), h: +((o.y1 - o.y0) * f).toFixed(3) }; })()"
      );
      ok(
        c1 && c1.t === "c" && c1.w === 0.3 && c1.h === 0.3,
        `columna tomada del plano: 0.30 × 0.30 m (${JSON.stringify(c1)})`
      );
      // Donde no hay columna dibujada: dos esquinas
      await clicPlano(X + 14 * u, Y + 2 * u, 0);
      await clicPlano(X + 14.4 * u, Y + 2.25 * u, 0);
      const c2 = await J(
        "(() => { const o = EPL.m3[1], f = EPL.f; return o && { t: o.t, w: +((o.x1 - o.x0) * f).toFixed(3), h: +((o.y1 - o.y0) * f).toFixed(3) }; })()"
      );
      ok(
        c2 && c2.t === "c" && c2.w === 0.4 && c2.h === 0.25,
        `columna por dos esquinas: 0.40 × 0.25 m (${JSON.stringify(c2)})`
      );
      // Muro ajustado (desde Propiedades, sin salir de la herramienta): el eje y el espesor salen del plano
      await clic('#edPropC [data-m3p="muro"]');
      ok(await J("PLH.h === 'muro3' && M3.t === '+' && M3.k === 'muro'"), "Propiedades: cambiar a muro sin salir");
      await clicPlano(X + 2 * u, Y + 0.03 * u, 0);
      await clicPlano(X + 8 * u, Y + 0.03 * u, 0);
      await ev("document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); 1");
      ok(await J("PLH.h === 'muro3' && PLH.pts.length === 0"), "Esc corta el muro y la herramienta sigue");
      const m1 = await J(
        `(() => { const o = EPL.m3[2], f = EPL.f; return o && { t: o.t, k: o.k, e: o.e, y0: +((o.y0 - ${Y}) * f).toFixed(3), y1: +((o.y1 - ${Y}) * f).toFixed(3) }; })()`
      );
      ok(
        m1 && m1.t === "+" && m1.k === "muro" && m1.e === 0.15 && m1.y0 === 0.075 && m1.y1 === 0.075,
        `muro ajustado al plano: eje al medio y 0.15 m de espesor (${JSON.stringify(m1)})`
      );
      // Mampara de vidrio: dos tramos seguidos, desde la cara del muro
      await clic('#edPropC [data-m3p="vidrio"]');
      ok(await J("M3.k === 'vidrio' && M3.e === 0.05 && PLH.h === 'muro3'"), "tipo mampara de vidrio: su espesor");
      await clicPlano(X + 5 * u, Y + 0.15 * u, 0);
      await clicPlano(X + 5 * u, Y + 3 * u, 0);
      await clicPlano(X + 7 * u, Y + 3 * u, 0);
      await ev("plHerr(null); 1");
      const v = await J("EPL.m3.filter(o => o.k === 'vidrio').map(o => o.e)");
      ok(v.length === 2 && v.every(e => e === 0.05), `dos tramos de vidrio seguidos (${JSON.stringify(v)})`);
      // Rejilla: la unión con el muro cerrada; el vidrio y el muro, cada uno lo suyo
      const R = await J(`(() => {
        const { X, Y, u } = window.__m3d, R = m3Dibujados({ x0: X - u, y0: Y - u, x1: X + 11 * u, y1: Y + 7 * u }),
          k = (x, y) => Math.floor(R.H - (Y + y * u - R.Y0) / R.cel) * R.W + Math.floor((X + x * u - R.X0) / R.cel);
        return { muro: R.wall[k(3, 0.075)], vid: R.vid[k(5, 1.5)], union: R.wall[k(5, 0.17)], fuera: R.wall[k(3, 2)] };
      })()`);
      ok(
        R.muro === 1 && R.vid === 1 && R.union === 1 && R.fuera === 0,
        `rejilla de lo dibujado (${JSON.stringify(R)})`
      );
      // En el 3D: muros dibujados, el vidrio transparente
      await clic('#editor [data-ed3d="3d"]');
      await esperar(400);
      const g = await J(`(() => {
        const { X, Y, u } = window.__m3d, f = EPL.f, x = (X - T3.G.plz[-1].bx) * f, y = (Y - T3.G.plz[-1].by) * f;
        const en = (px, py) => P3_G.muros.find(m => { const xs = m.P.map(p => p[0]), ys = m.P.map(p => p[1]); return px >= Math.min(...xs) && px <= Math.max(...xs) && py >= Math.min(...ys) && py <= Math.max(...ys); });
        const a = en(x + 3, y + 0.075), b = en(x + 5, y + 1.5);
        return { de: P3_G.murosPlano, muro: !!a && !a.v, z: a && +(a.z0 - a.z1).toFixed(2), vidrio: !!b && b.v === 1, nota: /dibujados/.test(P3_G.notas) };
      })()`);
      ok(
        g.de === "dib" && g.muro && g.z > 2 && g.vidrio && g.nota,
        `3D: muros dibujados y mampara de vidrio (${JSON.stringify(g)})`
      );
      await ev("p3Modo(false); 1");
      // Ficha del muro: muro bajo (1 m)
      await ev("M3.ver = true; plSobreDibujar(); 1");
      await clicPlano(X + 3 * u, Y + 0.075 * u, 0);
      await esperar(100);
      ok(
        await J("AB.sel === EPL.m3[2].id && !!$('edPropC').querySelector('[data-m3f=k]')"),
        "clic en el muro: su ficha"
      );
      await ev(
        "(() => { const s = document.querySelector('#edPropC [data-m3f=k]'); s.value = 'bajo'; s.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()"
      );
      ok(await J("EPL.m3[2].k === 'bajo' && m3Alto(EPL.m3[2]) === 1"), "muro bajo: 1 m de alto");
      await ev(
        "(() => { const i = document.querySelector('#edPropC [data-m3f=h]'); i.value = '1.2'; i.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()"
      );
      ok(await J("EPL.m3[2].h === 1.2"), "el alto se cambia desde la ficha");
      await ev("abCerrar(); p3Modo(true); 1");
      await esperar(400);
      const b3 = await J(`(() => {
        const { X, Y, u } = window.__m3d, f = EPL.f, x = (X - T3.G.plz[-1].bx) * f, y = (Y - T3.G.plz[-1].by) * f;
        const a = P3_G.muros.find(m => { const xs = m.P.map(p => p[0]), ys = m.P.map(p => p[1]); return x + 3 >= Math.min(...xs) && x + 3 <= Math.max(...xs) && y + 0.075 >= Math.min(...ys) && y + 0.075 <= Math.max(...ys); });
        return a && +(a.z0 - a.z1).toFixed(2);
      })()`);
      ok(b3 === 1.2, `3D: el muro bajo a 1.20 m (${b3})`);
      ok(
        await J(
          "(() => { const v = planoValido(JSON.parse(JSON.stringify(EPL))).m3; return v.length === 5 && v[0].t === 'c' && v[0].e === undefined && v[2].k === 'bajo' && v[2].h === 1.2 && v[3].k === 'vidrio'; })()"
        ),
        "muros y columnas se guardan con el plano (validados)"
      );
      // Puerta junto a una columna: el dintel toma el espesor del muro, no el de la columna; sin muro, sin dintel
      const pc = await J(`(() => {
        const f = EPL.f, u = 1 / f, b = { x0: 0, y0: 0, x1: 4 * u, y1: 2 * u };
        const col = { t: "c", x0: 1.7 * u, y0: 0.85 * u, x1: 2 * u, y1: 1.15 * u };
        const muro = { t: "+", k: "muro", x0: 0, y0: u, x1: 0.8 * u, y1: u, e: 0.15 };
        const R1 = m3Vacia(b); m3Pintar(R1, [col]);
        const R2 = m3Vacia(b); m3Pintar(R2, [col, muro]);
        const a = [0.8 * u, u], d = [1, 0], n = [0, 1], L = 0.9 * u;
        const e2 = m3Espesor(R2, a, d, n, L);
        // Esquina: un muro que cruza junto al extremo de la puerta no es su espesor; el muro dibujado en el que está, sí
        const cruza = { t: "+", k: "muro", x0: 1.8 * u, y0: 0, x1: 1.8 * u, y1: 2 * u, e: 0.15 };
        const R3 = m3Vacia(b); m3Pintar(R3, [cruza]);
        const e4 = m3EspDib([muro, cruza], a, d, n, L);
        return { solo: m3Espesor(R1, a, d, n, L), muro: e2 && +((e2[1] - e2[0]) * f).toFixed(2), cruza: m3Espesor(R3, a, d, n, L), dib: e4 && +((e4[1] - e4[0]) * f).toFixed(2) };
      })()`);
      ok(
        pc.solo === null && pc.muro > 0.14 && pc.muro < 0.2 && pc.cruza === null && pc.dib === 0.15,
        `puerta junto a una columna, sin cajón (${JSON.stringify(pc)})`
      );
      ok(
        await J(
          "p3Octogonal('luz').h === 0.04 && p3Octogonal('luzEmp').h === 0.055 && p3Octogonal('fluorHE').h === 0.055"
        ),
        "caja octogonal normal y honda (empotradas)"
      );
      ok(
        await J(`(() => {
          const s = $("matOcto"), r = [];
          s.value = "todas"; r.push(p3Octogonal("luz").h === 0.055);
          s.value = "no"; r.push(p3Octogonal("luzEmp").h === 0.04);
          s.value = "emp";
          r.push(metOcto("braq") === null && metOcto("toma") === null && metOcto("farol") === null);
          return r.every(Boolean);
        })()`),
        "la caja octogonal sigue el criterio de Parámetros › Materiales; braquetes y tomacorrientes no llevan"
      );
      // Sin muros dibujados: los contornos de las áreas, con el aviso
      await ev("window.__m3s = EPL.m3; EPL.m3 = []; p3Render(true); 1");
      await esperar(300);
      ok(
        await J("!P3_G.murosPlano && /dibuje las columnas y los muros/.test(P3_G.notas)"),
        "sin muros dibujados: los de las áreas, con el aviso"
      );
      await ev(
        "p3Modo(false); abCerrar(); M3.ver = false; Object.assign(M3, { k: 'muro', e: 0.15, f: 'auto' }); PL_MOD.trazos.splice(-3); EPL.m3 = []; delete window.__m3d; delete window.__m3s; 1"
      );
    }
  );
  prueba(
    "Marcar muros y columnas del 3D: un clic dentro del muro, en diagonal, inclinado, columna circular, pinzamientos y repetir",
    async ok => {
      await ejemplo("uni");
      await abrirPlano();
      await ev(
        "document.body.classList.remove('sin-acceso'); $('acceso').hidden = true; Object.assign(P3, { sel: 'todo', pared: 'solida', luz: 'dia', col: true, muros: 'dib' }); Object.assign(M3, { t: '+', k: 'muro', e: 0.15, aj: true, ver: true, f: 'auto', cf: 'auto' }); M3_ULT = false; 1"
      );
      // Casa de 10 × 6 m con muro de 15 cm (líneas en MUROS) y una columna circular de 0.40 m dibujada como círculo
      const { X, Y, u } = await J(`(() => {
        const X = ${OX} + 200 / EPL.f, Y = ${OY}, u = 1 / EPL.f, e = 0.15 * u;
        const rect = (x0, y0, x1, y1) => ({ k: "l", ent: "LWPOLYLINE", capa: "MUROS", c: true, p: [x0, y0, x1, y0, x1, y1, x0, y1] });
        const circ = [];
        for (let i = 0; i < 36; i++) circ.push(X + 5 * u + 0.2 * u * Math.cos((i * Math.PI) / 18), Y + 3 * u + 0.2 * u * Math.sin((i * Math.PI) / 18));
        PL_MOD.trazos.push(rect(X, Y, X + 10 * u, Y + 6 * u), rect(X + e, Y + e, X + 10 * u - e, Y + 6 * u - e), { k: "l", ent: "CIRCLE", capa: "COLUMNAS", c: true, p: circ });
        EPL.plantas = [];
        EPL.m3 = [];
        dsAgregar({ t: "lin", c: true, capa: "E-AREAS", pts: [X + e, Y + e, X + 10 * u - e, Y + e, X + 10 * u - e, Y + 6 * u - e, X + e, Y + 6 * u - e], ar: { tp: "tech", n: "Sala m3m", amb: "sala" } });
        edCambio();
        window.__m3m = { X, Y, u };
        return window.__m3m;
      })()`);
      await ev(`plVer(${X} - ${u}, ${Y} - ${u}, ${X} + 16 * ${u}, ${Y} + 7 * ${u}); m3Dibujar('+'); 1`);
      ok(
        await J("PLH.h === 'muro3' && !!$('edPropC').querySelector('select[data-m3p=f]')"),
        "Muro: «Cómo marcarlo» en Propiedades"
      );
      // Un clic dentro del muro de abajo: lo toma entero, de esquina a esquina, con su espesor
      await clicPlano(X + 5 * u, Y + 0.07 * u, 0);
      const m1 = await J(
        `(() => { const o = EPL.m3[0], f = EPL.f; return o && { t: o.t, ex: o.ex, e: o.e, x0: +((o.x0 - ${X}) * f).toFixed(3), x1: +((o.x1 - ${X}) * f).toFixed(3), y: +((o.y0 - ${Y}) * f).toFixed(3) }; })()`
      );
      ok(
        m1 && m1.t === "+" && m1.ex === 1 && m1.e === 0.15 && m1.x0 === 0 && m1.x1 === 10 && m1.y === 0.075,
        `un clic dentro del muro: 10 × 0.15 m, exacto (${JSON.stringify(m1)})`
      );
      ok(await J("PLH.h === 'muro3' && PLH.pts.length === 0"), "la herramienta sigue para el siguiente muro");
      await clicPlano(X + 6 * u, Y + 0.08 * u, 0);
      ok(await J("EPL.m3.length === 1"), "otro clic en el mismo muro no lo duplica");
      // Diagonal: dos esquinas opuestas (la primera, enganchada a una esquina del plano)
      const m2 = await J(`(() => {
        const { X, Y, u } = window.__m3m, f = EPL.f, e = 0.15 * u;
        PLH.eng = [X, Y, 1]; PLH.pts = [[X, Y]]; m3Punto(1);
        const espera = PLH.pts.length === 1 && /esquina opuesta/.test($("plCmdT").textContent);
        PLH.pts.push([X + e, Y + 6 * u]); m3Punto(2); PLH.eng = null;
        const o = EPL.m3[1];
        return o && { espera, ex: o.ex, e: o.e, x: +((o.x0 - X) * f).toFixed(3), y0: +((o.y0 - Y) * f).toFixed(3), y1: +((o.y1 - Y) * f).toFixed(3) };
      })()`);
      ok(
        m2 && m2.espera && m2.ex === 1 && m2.e === 0.15 && m2.x === 0.075 && m2.y0 === 0 && m2.y1 === 6,
        `muro en diagonal: el lado corto es el espesor (${JSON.stringify(m2)})`
      );
      ok(await J("m3Diagonal([0, 0], [0.5 / EPL.f, 0.5 / EPL.f]) === null"), "una diagonal cuadrada no es un muro");
      // Inclinado: dos esquinas de una cara y un punto de la otra
      const m3 = await J(`(() => {
        const { X, Y, u } = window.__m3m, f = EPL.f;
        M3.f = "3p"; PLH.pts = [[X + 2 * u, Y + 2 * u], [X + 5 * u, Y + 5 * u], [X + 2 * u + 0.2 * u, Y + 2 * u - 0.2 * u]]; m3Punto(3); M3.f = "auto";
        const o = EPL.m3[2];
        return o && { ex: o.ex, e: o.e, L: +(Math.hypot(o.x1 - o.x0, o.y1 - o.y0) * f).toFixed(3) };
      })()`);
      ok(
        m3 && m3.ex === 1 && m3.e === 0.283 && m3.L === 4.243,
        `muro inclinado por tres puntos (${JSON.stringify(m3)})`
      );
      // Columna circular: un clic dentro del círculo del plano
      await ev("m3Modo('c'); edProps(); 1");
      ok(await J("!!$('edPropC').querySelector('select[data-m3p=cf]')"), "Columna: «Cómo marcarla» en Propiedades");
      await clicPlano(X + 5 * u, Y + 3 * u, 0);
      const c1 = await J(
        "(() => { const o = EPL.m3[3], f = EPL.f; return o && { ci: o.ci, d: +((o.x1 - o.x0) * f).toFixed(3), h: +((o.y1 - o.y0) * f).toFixed(3) }; })()"
      );
      ok(
        c1 && c1.ci === 1 && c1.d === 0.4 && c1.h === 0.4,
        `columna circular tomada del plano: Ø 0.40 m (${JSON.stringify(c1)})`
      );
      // Columna circular sin dibujo: centro y borde
      const c2 = await J(`(() => {
        const { X, Y, u } = window.__m3m, f = EPL.f;
        M3.cf = "cir"; PLH.pts = [[X + 3 * u, Y + 2 * u], [X + 3.25 * u, Y + 2 * u]]; m3Punto(2);
        const o = EPL.m3[4];
        return o && { ci: o.ci, d: +((o.x1 - o.x0) * f).toFixed(3) };
      })()`);
      ok(c2 && c2.ci === 1 && c2.d === 0.5, `columna circular por centro y borde: Ø 0.50 m (${JSON.stringify(c2)})`);
      // Rejilla: el muro exacto no se prolonga; el círculo queda como columna, sin muro (el 3D pone un cilindro)
      const R = await J(`(() => {
        const { X, Y, u } = window.__m3m, R = m3Dibujados({ x0: X - u, y0: Y - u, x1: X + 15 * u, y1: Y + 7 * u }),
          k = (x, y) => Math.floor(R.H - (Y + y * u - R.Y0) / R.cel) * R.W + Math.floor((X + x * u - R.X0) / R.cel);
        return { muro: R.wall[k(5, 0.075)], fuera: R.wall[k(10.05, 0.075)], ci: R.ci.length, col: R.col[k(5, 3)], sinMuro: R.wall[k(5, 3)] };
      })()`);
      ok(
        R.muro === 1 && R.fuera === 0 && R.ci === 2 && R.col === 1 && R.sinMuro === 0,
        `rejilla: muro exacto y columnas circulares (${JSON.stringify(R)})`
      );
      ok(
        await J(
          "(() => { const v = planoValido(JSON.parse(JSON.stringify(EPL))).m3; return v.length === 5 && v[0].ex === 1 && v[3].ci === 1 && v[4].ci === 1 && v[3].e === undefined; })()"
        ),
        "muros exactos y columnas circulares se guardan con el plano (validados)"
      );
      // Repetir: al salir de la herramienta, clic derecho → «Repetir: Columna circular»; Intro también
      await ev("plHerr(null); 1");
      ok(await J("M3_ULT === true && !PLH.h"), "al salir, queda para repetir");
      await ev(
        `(() => { const [x, y] = plAPant(${X} + 12 * ${u}, ${Y} + 3 * ${u}), r = plBase.getBoundingClientRect(); plLienzo.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: r.left + (x * r.width) / plBase.width, clientY: r.top + (y * r.height) / plBase.height })); return 1; })()`
      );
      ok(
        await J(
          "!ED_MENU.hidden && /Repetir: Columna circular/.test(ED_MENU.querySelector('[data-edm=repetir]').textContent)"
        ),
        "clic derecho: «Repetir: Columna circular» arriba del menú"
      );
      await clic('#edMenu [data-edm="repetir"]');
      ok(await J("PLH.h === 'muro3' && M3.t === 'c' && M3.cf === 'cir'"), "Repetir abre la herramienta como estaba");
      // Con un comando escrito antes (Intro también lo repite), gana lo último: los muros
      await ev("plHerr(null); M3.cf = 'auto'; ED.ultCmd = 'Z'; 1");
      await cdp("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
      await esperar(60);
      ok(await J("PLH.h === 'muro3'"), "Intro también repite");
      await ev("plHerr(null); edEjecutar('Z'); 1");
      ok(await J("M3_ULT === false && ED.ultCmd === 'Z'"), "un comando escrito después pasa a ser lo que repite Intro");
      await ev("plHerr('muro3'); plHerr('lin'); plHerr(null); 1");
      ok(await J("M3_ULT === false"), "otra herramienta después de los muros también");
      await ev("ED.ultCmd = null; 1");
      // Pinzamientos: la cara de arriba del muro de abajo sube 10 cm (la de abajo queda fija); el extremo acorta el largo
      const pz = await J(`(() => {
        const { X, Y, u } = window.__m3m, f = EPL.f, o = EPL.m3[0];
        m3Elegir(o.id);
        const caras = m3Agarres(o).map(g => g.t).join();
        const g = m3Agarres(o).find(g => g.t === "s+"), [gx, gy] = plAPant(g.p[0], g.p[1]);
        const ag = m3AgarreEn(gx, gy);
        if (!ag) return { caras, ag: null };
        m3AgarreMover(ag, [X + 5 * u, Y + 0.25 * u]);
        const r1 = { e: o.e, y: +((o.y0 - Y) * f).toFixed(3) };
        const gb = m3Agarres(o).find(g => g.t === "b"), [bx, by] = plAPant(gb.p[0], gb.p[1]), ab = m3AgarreEn(bx, by);
        m3AgarreMover(ab, [X + 8 * u, Y + 3 * u]);
        return { caras, t: ag.t, ...r1, L: +((o.x1 - o.x0) * f).toFixed(3), y1: +((o.y1 - Y) * f).toFixed(3) };
      })()`);
      ok(
        pz.caras === "a,b,s+,s-" && pz.t === "s+" && pz.e === 0.25 && pz.y === 0.125 && pz.L === 8 && pz.y1 === 0.125,
        `pinzamientos: espesor por la cara y largo por el extremo (${JSON.stringify(pz)})`
      );
      const pc = await J(`(() => {
        const { X, Y, u } = window.__m3m, f = EPL.f, o = EPL.m3[3];
        m3Elegir(o.id);
        const g = m3Agarres(o).find(g => g.t === "cr"), [gx, gy] = plAPant(g.p[0], g.p[1]);
        m3AgarreMover(m3AgarreEn(gx, gy), [X + 5 * u + 0.3 * u, Y + 3 * u]);
        return { d: +((o.x1 - o.x0) * f).toFixed(3), cx: +(((o.x0 + o.x1) / 2 - X) * f).toFixed(3), ficha: !!$("edPropC").querySelector("[data-m3f=d]") };
      })()`);
      ok(
        pc.d === 0.6 && pc.cx === 5 && pc.ficha,
        `columna circular: el borde cambia el diámetro (${JSON.stringify(pc)})`
      );
      // Muro punto por punto: un contorno en L de 6 esquinas (Retroceso quita una de más; clic en el primero cierra)
      await ev("M3.f = 'pts'; m3Dibujar('+'); 1");
      ok(
        await J(
          "$('edPropC').querySelector('select[data-m3p=f]').value === 'pts' && /contorno/.test($('plCmdT').textContent)"
        ),
        "«Punto por punto» en Propiedades"
      );
      await ev(`(() => {
        const { X, Y, u } = window.__m3m;
        [[6, 1], [8, 1], [8, 3], [7.8, 3], [7.8, 1.2], [9, 9]].forEach(([x, y]) => { PLH.pts.push([X + x * u, Y + y * u]); m3Punto(PLH.pts.length); });
        return 1;
      })()`);
      await cdp("Input.dispatchKeyEvent", {
        type: "keyDown",
        key: "Backspace",
        code: "Backspace",
        windowsVirtualKeyCode: 8
      });
      await esperar(40);
      const pl = await J(`(() => {
        const { X, Y, u } = window.__m3m, f = EPL.f, n0 = PLH.pts.length;
        [[6, 1.2], [6, 1]].forEach(([x, y]) => { PLH.pts.push([X + x * u, Y + y * u]); m3Punto(PLH.pts.length); });
        const o = EPL.m3[EPL.m3.length - 1];
        if (!o || o.t !== "p") return { n0, t: o && o.t };
        const R = m3Dibujados({ x0: X - u, y0: Y - u, x1: X + 15 * u, y1: Y + 7 * u }),
          k = (x, y) => Math.floor(R.H - (Y + y * u - R.Y0) / R.cel) * R.W + Math.floor((X + x * u - R.X0) / R.cel),
          esp = m3EspPol(o, [X + 6.5 * u, Y + u], [1, 0], [0, 1], 0.8 * u);
        return {
          n0, quedan: PLH.pts.length, esq: o.pg.length / 2, area: +(m3AreaPol(o.pg) * f * f).toFixed(3),
          enL: R.wall[k(7, 1.1)], enL2: R.wall[k(7.9, 2)], fuera: R.wall[k(7, 2)],
          esp: esp && +((esp[1] - esp[0]) * f).toFixed(2)
        };
      })()`);
      ok(
        pl.n0 === 5 &&
          pl.quedan === 0 &&
          pl.esq === 6 &&
          pl.area === 0.76 &&
          pl.enL === 1 &&
          pl.enL2 === 1 &&
          pl.fuera === 0 &&
          pl.esp === 0.2,
        `muro en L punto por punto: 6 esquinas, 0.76 m², en la rejilla y con espesor para una puerta (${JSON.stringify(pl)})`
      );
      // Intro cierra el contorno
      await ev(
        `(() => { const { X, Y, u } = window.__m3m; [[1, 4], [2, 4], [1.5, 5]].forEach(([x, y]) => { PLH.pts.push([X + x * u, Y + y * u]); m3Punto(PLH.pts.length); }); return 1; })()`
      );
      await cdp("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
      await esperar(40);
      ok(
        await J("EPL.m3[EPL.m3.length - 1].pg.length === 6 && PLH.h === 'muro3' && !PLH.pts.length"),
        "Intro cierra el contorno y la herramienta sigue"
      );
      // Ctrl+Z quita el último punto (no deshace el muro anterior); «Terminar» cierra y guarda el muro en curso
      const nM = await J("EPL.m3.length");
      await ev(
        `(() => { const { X, Y, u } = window.__m3m; [[1, 5.5], [2, 5.5]].forEach(([x, y]) => { PLH.pts.push([X + x * u, Y + y * u]); m3Punto(PLH.pts.length); }); return 1; })()`
      );
      ok(
        await J(
          "!!$('edPropC').querySelector('[data-m3p=quitar]') && $('edPropC').querySelector('[data-m3p=cerrar]').disabled"
        ),
        "Propiedades: «Quitar el último punto» y «Cerrar el muro» (con menos de tres, apagado)"
      );
      await cdp("Input.dispatchKeyEvent", {
        type: "keyDown",
        key: "z",
        code: "KeyZ",
        modifiers: 2,
        windowsVirtualKeyCode: 90
      });
      await esperar(40);
      ok(
        await J(`PLH.pts.length === 1 && EPL.m3.length === ${nM}`),
        "Ctrl+Z quita el último punto y no el muro anterior"
      );
      await ev(
        `(() => { const { X, Y, u } = window.__m3m; [[2.2, 5.5], [1.6, 6.5]].forEach(([x, y]) => { PLH.pts.push([X + x * u, Y + y * u]); m3Punto(PLH.pts.length); }); return 1; })()`
      );
      await clic('#edPropC [data-m3p="fin"]');
      const tf = await J(
        "(() => { const o = EPL.m3[EPL.m3.length - 1]; return { h: PLH.h, n: EPL.m3.length, t: o.t, esq: o.pg.length / 2, sel: AB.sel === o.id, ficha: /por puntos/.test($('edPropC').textContent), ag: m3Agarres(o).length }; })()"
      );
      ok(
        tf.h === null && tf.n === nM + 1 && tf.t === "p" && tf.esq === 3 && tf.sel && tf.ficha && tf.ag === 6,
        `«Terminar» cierra y guarda el muro, que queda elegido con sus cuadraditos (${JSON.stringify(tf)})`
      );
      // La lista de la ventana: «Ver» lo elige en el plano y «Borrar» lo quita
      await ev("M3.ver = false; abAbrir(null, 'muros'); 1");
      const li = await J(
        "(() => { const o = EPL.m3[EPL.m3.length - 1], filas = $('abLista').querySelectorAll('.abw-f').length; $('abLista').querySelector(`[data-m3l=ver][data-id='${o.id}']`).click(); return { filas, n: EPL.m3.filter(q => m3TipoDe(q) === m3TipoDe(o)).length, cerro: $('abDlg').hidden, sel: AB.sel === o.id, ver: M3.ver }; })()"
      );
      ok(
        li.filas === li.n && li.cerro && li.sel && li.ver,
        `lista de dibujados: una fila por cada uno y «Ver» lo elige en el plano (${JSON.stringify(li)})`
      );
      await ev("abAbrir(null, 'muros'); 1");
      await ev(
        "$('abLista').querySelector(`[data-m3l=borrar][data-id='${EPL.m3[EPL.m3.length - 1].id}']`).click(); abCerrar(); 1"
      );
      ok(await J(`EPL.m3.length === ${nM}`), "«Borrar» de la lista lo quita");
      await ev("plHerr(null); M3.f = 'auto'; 1");
      // Sus cuadraditos: el del medio de un lado agrega una esquina; el contorno se guarda con el plano
      const pg = await J(`(() => {
        const { X, Y, u } = window.__m3m, f = EPL.f, o = EPL.m3.find(q => q.t === "p" && q.pg.length === 12);
        m3Elegir(o.id);
        const g = m3Agarres(o).find(g => g.t === "m0"), [gx, gy] = plAPant(g.p[0], g.p[1]), ag = m3AgarreEn(gx, gy);
        m3AgarreMover(ag, [X + 7 * u, Y + 0.8 * u]);
        const v = planoValido(JSON.parse(JSON.stringify(EPL))).m3.find(q => q.id === o.id);
        return { t: ag.t, esq: o.pg.length / 2, y0: +((o.y0 - Y) * f).toFixed(2), ficha: /por puntos/.test($("edPropC").textContent), v: v && v.t === "p" && v.pg.length === 14 && v.k === "muro" && v.y0 === o.y0 };
      })()`);
      ok(
        pg.t === "v1" && pg.esq === 7 && pg.y0 === 0.8 && pg.ficha && pg.v,
        `muro por puntos: el medio de un lado agrega una esquina; se guarda (${JSON.stringify(pg)})`
      );
      // Supr con el mouse sobre una esquina la quita (el muro queda)
      await ev("(() => { const o = m3Elegido(); PLH.cur = [o.pg[2], o.pg[3]]; return 1; })()");
      await cdp("Input.dispatchKeyEvent", {
        type: "keyDown",
        key: "Delete",
        code: "Delete",
        windowsVirtualKeyCode: 46
      });
      await esperar(40);
      ok(
        await J("!!m3Elegido() && m3Elegido().pg.length === 12"),
        "Supr sobre una esquina del muro por puntos la quita"
      );
      await ev("AB.sel = null; EPL.m3 = EPL.m3.filter(o => o.t !== 'p'); edCambio(); 1");
      // 3D: las columnas circulares son cilindros
      await clic('#editor [data-ed3d="3d"]');
      await esperar(400);
      const g3 = await J("(P3_G.colsC || []).map(c => +c.r.toFixed(3))");
      ok(
        g3.length === 2 && g3.includes(0.3) && g3.includes(0.25),
        `3D: dos columnas cilíndricas (${JSON.stringify(g3)})`
      );
      await ev(
        "p3Modo(false); AB.sel = null; M3.ver = false; Object.assign(M3, { t: '+', f: 'auto', cf: 'auto' }); M3_ULT = false; PL_MOD.trazos.splice(-3); EPL.m3 = []; delete window.__m3m; 1"
      );
    }
  );
};
