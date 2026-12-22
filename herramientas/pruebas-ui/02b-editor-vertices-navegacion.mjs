/* Pruebas de la interfaz · Editor de diseño: vértices, artefactos conectados, salidas del tablero, polar, fila, espejo, leyenda y navegación.
   Se cargan desde herramientas/pruebas-ui.mjs, en el orden del nombre del archivo (el estado de una prueba puede seguir
   en la siguiente); reciben los ayudantes comunes. */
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
  prueba("Editor de diseño: quitar y agregar vértices, partir, unir y tramos rectos o en arco", async ok => {
    await ejemplo("uni");
    await abrirPlano();
    // Clic derecho en un punto del dibujo (coordenadas relativas al plano de prueba)
    const derecho = async (x, y) => {
      const [X, Y] = await J(
        `(() => { const [X, Y] = plAPant(${OX} + ${x}, ${OY} + ${y}), r = plBase.getBoundingClientRect(); return [r.left + (X * r.width) / plBase.width, r.top + (Y * r.height) / plBase.height]; })()`
      );
      // La pantalla de ingreso puede aparecer tarde cuando esta prueba corre sola: no debe tapar el plano
      await ev("document.body.classList.remove('sin-acceso'); $('acceso').hidden = true; 1");
      await cdp("Input.dispatchMouseEvent", { type: "mouseMoved", x: X, y: Y, buttons: 0 });
      for (const type of ["mousePressed", "mouseReleased"])
        await cdp("Input.dispatchMouseEvent", {
          type,
          x: X,
          y: Y,
          button: "right",
          buttons: type === "mousePressed" ? 2 : 0,
          clickCount: 1
        });
      for (let i = 0; i < 20 && (await ev("$('edMenu').hidden")); i++) await esperar(50);
    };
    const menu = () =>
      J("[...document.querySelectorAll('#edMenu [data-edm]')].filter(b => !b.disabled).map(b => b.dataset.edm)");
    // Línea de tres tramos: recto, en arco (semicírculo de radio 1) y recto
    const nueva = (pts, extra = "") =>
      ev(`(() => { const el = dsAgregar({ t: "lin", pts: [${pts.map((v, i) => (i % 2 ? `${OY} + ${v}` : `${OX} + ${v}`)).join(",")}], c: false, capa: "E-DIBUJO"${extra} });
      DS_SEL.clear(); DS_SEL.add(el.id); edCambio(); edProps(); return el.id; })()`);
    const L = id =>
      J(
        `(() => { const el = dsD().els.find(e => e.id === "${id}"); return el ? { n: el.pts.length / 2, b: el.b || [], L: +dsLargo(el).toFixed(4), c: el.c, c0: el.c0, c1: el.c1, cir: el.cir } : null; })()`
      );
    let id = await nueva([1, 1, 3, 1, 5, 1, 7, 1], ", b: [0, 1, 0]");
    await derecho(3, 1);
    let m = await menu();
    ok(
      m.includes("vquitar") && m.includes("vpartir"),
      `clic derecho en un vértice: quitar y partir (${m.slice(0, 3).join(", ")})`
    );
    await clic('#edMenu [data-edm="vquitar"]');
    let e = await L(id);
    ok(
      e.n === 3 && Math.abs(e.L - 6) < 1e-6,
      `vértice quitado: sus dos tramos quedan en uno recto (${e.n} vértices, ${e.L} m)`
    );
    // Supr con el cursor sobre un vértice quita el vértice, no la línea
    await derecho(5, 1);
    await teclaE("Escape", "Escape", 27);
    await ev(`(() => { DS_SEL.clear(); DS_SEL.add("${id}"); plSobreDibujar(); return 1; })()`);
    await teclaE("Delete", "Delete", 46);
    e = await L(id);
    ok(e && e.n === 2, `Supr sobre un vértice lo quita y la línea sigue (${e && e.n} vértices)`);
    // Clic derecho en un tramo: agregar vértice, volver arco
    await derecho(3, 1);
    m = await menu();
    ok(
      m.includes("tvert") && m.includes("tarco") && m.includes("tpartir"),
      "clic derecho en un tramo: agregar vértice, arco y partir"
    );
    await clic('#edMenu [data-edm="tarco"]');
    e = await L(id);
    ok(e.b[0] && e.L > 6, `tramo vuelto arco (curvatura ${e.b[0] && e.b[0].toFixed(3)})`);
    await ev(`(() => { DS_SEL.clear(); DS_SEL.add("${id}"); return 1; })()`);
    await derecho(
      4,
      await J(`(() => { const t = dsTramos(dsD().els.find(e => e.id === "${id}"))[0]; return t.m[1] - ${OY}; })()`)
    );
    await clic('#edMenu [data-edm="trecto"]');
    e = await L(id);
    ok(!e.b.some(Boolean) && Math.abs(e.L - 6) < 1e-6, "y vuelto recto otra vez");
    // Partir un semicírculo en su punto medio: dos cuartos de circunferencia del mismo radio
    id = await nueva([0, 6, 2, 6], ", b: [1]");
    const r = await J(
      `(() => { const el = dsD().els.find(e => e.id === "${id}"), p = dsPartirEn(el, 0, [${OX} + 1, ${OY} + 4.5]); edCambio(); return p.map(x => ({ id: x.id, L: dsLargo(x), b: x.b, pts: x.pts.map((v, i) => +(v - (i % 2 ? ${OY} : ${OX})).toFixed(6)) })); })()`
    );
    ok(
      r.length === 2 && Math.abs(r[0].L + r[1].L - Math.PI) < 1e-6,
      `partido en dos: ${r.map(x => x.L.toFixed(4)).join(" + ")} = π`
    );
    ok(
      r.every(x => Math.abs(Math.abs(x.b[0]) - Math.tan(Math.PI / 8)) < 1e-6) && r[0].pts[2] === 1 && r[0].pts[3] === 5,
      "cada parte es un cuarto de circunferencia y se parten en el punto del arco (1, 5)"
    );
    // Unirlas de nuevo
    await ev(`(() => { DS_SEL.clear(); DS_SEL.add("${r[0].id}"); DS_SEL.add("${r[1].id}"); return 1; })()`);
    await derecho(0, 6);
    m = await menu();
    ok(m.includes("unir"), "con dos líneas elegidas, el menú ofrece unirlas");
    await clic('#edMenu [data-edm="unir"]');
    {
      const e0 = await L(r[0].id),
        e1 = await L(r[1].id);
      e = e0 || e1;
      ok(!(e0 && e1) && e.n === 3 && Math.abs(e.L - Math.PI) < 1e-3, `unidas en una sola (${e.n} vértices, ${e.L} m)`);
    }
    // Unir dos líneas separadas: un tramo recto las conecta (la segunda está al revés)
    const a1 = await nueva([0, 7, 1, 7]),
      a2 = await nueva([3, 7, 1.5, 7]);
    const u = await J(
      `(() => { const D = dsD(), x = dsUnir(D.els.find(e => e.id === "${a1}"), D.els.find(e => e.id === "${a2}")); return { gap: x.gap }; })()`
    );
    e = await L(a1);
    ok(
      Math.abs(u.gap - 0.5) < 1e-6 && e.n === 4 && Math.abs(e.L - 3) < 1e-6,
      `unidas con un tramo recto de ${u.gap} m (largo ${e.L} m)`
    );
    // Tubería: al partirla, cada parte conserva su circuito y su conexión a su artefacto
    const t = await J(`(() => {
    const s1 = dsAgregar({ t: "sim", k: "toma", x: ${OX} + 1, y: ${OY} + 2, r: 0, capa: "E-TOMACORRIENTES" }),
      s2 = dsAgregar({ t: "sim", k: "toma", x: ${OX} + 5, y: ${OY} + 2, r: 0, capa: "E-TOMACORRIENTES" }),
      tb = dsAgregar({ t: "tub", pts: [${OX} + 1, ${OY} + 2, ${OX} + 3, ${OY} + 2, ${OX} + 5, ${OY} + 2], c: false, modo: "techo", cir: "C-2", c0: s1.id, c1: s2.id, capa: "E-TUBERIAS-TECHO" });
    edCambio();
    const p = dsPartir(tb, 1);
    edCambio();
    return p.map(x => ({ id: x.id, c0: x.c0 || "", c1: x.c1 || "", cir: x.cir, s1: s1.id, s2: s2.id }));
  })()`);
    ok(
      t.length === 2 && t[0].c0 === t[0].s1 && !t[0].c1 && t[1].c1 === t[1].s2 && !t[1].c0,
      "tubería partida: cada parte sigue conectada a su tomacorriente"
    );
    ok(
      t.every(x => x.cir === "C-2"),
      "las dos partes conservan el circuito C-2"
    );
    const tu = await J(
      `(() => { const D = dsD(), x = dsUnir(D.els.find(e => e.id === "${t[1].id}"), D.els.find(e => e.id === "${t[0].id}")); edCambio(); const el = x.el; return { c0: el.c0, c1: el.c1, n: el.pts.length / 2 }; })()`
    );
    ok(
      tu.n === 3 && [tu.c0, tu.c1].sort().join() === [t[0].s1, t[1].s2].sort().join(),
      "unida otra vez, conectada a los dos tomacorrientes"
    );
    // No se unen tuberías de distinto circuito; un área no se parte ni pierde un tramo
    ok(
      /distinto circuito/.test(
        await J(`dsUniblesMotivo({ t: "tub", pts: [0,0,1,0], cir: "C-1" }, { t: "tub", pts: [1,0,2,0], cir: "C-2" })`)
      ),
      "tuberías de distinto circuito: no se unen"
    );
    const ar =
      await J(`(() => { const el = dsAgregar({ t: "lin", pts: [${OX} + 1, ${OY} + 1, ${OX} + 4, ${OY} + 1, ${OX} + 4, ${OY} + 3, ${OX} + 1, ${OY} + 3], c: true, capa: "E-AREAS", ar: { tp: "tech", n: "x", p: [${OX} + 2, ${OY} + 2] } });
    const a = dsPartir(el, 1), b = dsQuitarTramo(el, 0), v = dsAgregarVertice(el, 0, [${OX} + 2, ${OY} + 1]);
    return { a: typeof a, b: typeof b, v, n: el.pts.length / 2, p: !!el.ar.p, m2: +dsM2(el).toFixed(4) }; })()`);
    ok(ar.a === "string" && ar.b === "string", "un área para el cálculo no se parte ni pierde un tramo");
    ok(
      ar.v === 1 && ar.n === 5 && Math.abs(ar.m2 - 6) < 1e-6 && !ar.p,
      "a un área se le agrega un vértice (misma área, ya no se vuelve a detectar sola)"
    );
    await clic('[data-ed="cancelar"]');
    await ev(
      "document.querySelector('.welcome:not([hidden]) .vw-btn.def, .welcome:not([hidden]) .btn:not(.sec)')?.click(); 1"
    );
  });

  prueba("Editor de diseño: tuberías conectadas a los artefactos (imán, borde, circuito y mover)", async ok => {
    await ejemplo("uni");
    await abrirPlano();
    // Tablero con 4 circuitos y dos luminarias en el techo
    await ev(
      `(() => { dsAgregar({ t: 'sim', k: 'tab', x: ${OX} + 3, y: ${OY} + 7.9, r: 180, capa: 'E-TABLEROS', nom: 'TG', nc: 4 });
      dsAgregar({ t: 'sim', k: 'luz', x: ${OX} + 2, y: ${OY} + 5, r: 0, capa: 'E-ALUMBRADO' });
      dsAgregar({ t: 'sim', k: 'luz', x: ${OX} + 4.5, y: ${OY} + 5, r: 0, capa: 'E-ALUMBRADO' }); edCambio(); })()`
    );
    const [l1, l2] = await J("dsD().els.filter(e => e.k === 'luz').map(e => e.id)");
    const sal = await J("dsSalidasTab(dsD().els.find(e => e.k === 'tab')).map(o => o.p)");
    await clic('#editor [data-pl="tubT"]');
    await clicPlano(sal[0][0], sal[0][1], 0);
    // Clics cerca (no en el centro) de cada luminaria: el imán los conecta
    await clicPlano(OX + 2.06, OY + 5.04, 0);
    await clicPlano(OX + 4.45, OY + 4.97, 0);
    await teclaE("Escape", "Escape", 27);
    const t = await J("dsD().els.filter(e => e.t === 'tub')");
    ok(t.length === 2, `dos tuberías: tablero → luminaria y luminaria → luminaria (${t.length})`);
    ok(
      t[0] && t[0].cir === "C-1" && t[0].c1 === l1 && t[0].c0 === t[0].tab,
      "la primera sale de C-1 y llega a la luminaria 1"
    );
    ok(
      t[1] && t[1].c0 === l1 && t[1].c1 === l2 && t[1].cir === "C-1",
      "la segunda une las luminarias, con el mismo circuito"
    );
    ok(
      await ev(`dsD().els.filter(e => e.k === 'luz').every(e => e.cir === 'C-1')`),
      "las luminarias toman el circuito C-1"
    );
    const r = await ev(
      `(() => { const l = dsD().els.find(e => e.id === '${l1}'), tb = dsD().els.find(e => e.t === 'tub'); const c = dsCentroCon(l); return Math.hypot(tb.pts[tb.pts.length - 2] - c[0], tb.pts[tb.pts.length - 1] - c[1]) / dsRadioCon(l); })()`
    );
    ok(Math.abs(r - 1) < 0.02, `la tubería termina en el borde de la luminaria (${r.toFixed(3)} × radio)`);
    ok(await ev("dsSueltos().puntas.length === 0 && dsSueltos().sims.length === 0"), "nada queda suelto");
    // Mover la luminaria 2: la punta de la tubería la sigue
    await ev(`(() => { const l = dsD().els.find(e => e.id === '${l2}'); l.y -= 1.2; edCambio(); })()`);
    const d = await ev(
      `(() => { const l = dsD().els.find(e => e.id === '${l2}'), tb = dsD().els.filter(e => e.t === 'tub')[1], c = dsCentroCon(l); return Math.hypot(tb.pts[tb.pts.length - 2] - c[0], tb.pts[tb.pts.length - 1] - c[1]) / dsRadioCon(l); })()`
    );
    ok(Math.abs(d - 1) < 0.02, "al mover la luminaria, la tubería la sigue");
    // Borrar la luminaria 2: la tubería queda con su punta suelta (aviso)
    await ev(`DS_SEL.clear(); DS_SEL.add('${l2}'); 1`);
    await teclaE("Delete", "Delete", 46);
    ok(
      await ev("dsSueltos().puntas.length === 1 && /Sin conectar/.test($('dsResumen').textContent)"),
      "punta suelta avisada en el panel"
    );
    await ctrlZ();
    ok(await ev("dsSueltos().puntas.length === 0"), "Ctrl+Z la vuelve a conectar");
    await clic('[data-ed="aceptar"]');
    await ev("(() => { const o = JSON.parse(JSON.stringify(estado())); aplicar(o); })()");
    ok(
      await ev(`PLANO.dis.els.filter(e => e.t === 'tub')[1].c1 === '${l2}'`),
      "las conexiones se guardan con el proyecto"
    );
  });

  prueba(
    "Editor de diseño: salidas del tablero, color por circuito, conductores, encendido, polar, fila, espejo y leyenda",
    async ok => {
      await ejemplo("uni");
      await abrirPlano();
      await ev(
        `(() => { dsAgregar({ t: 'sim', k: 'tab', x: ${OX} + 3, y: ${OY} + 7.9, r: 180, capa: 'E-TABLEROS', nom: 'TG', nc: 4 });
      dsAgregar({ t: 'sim', k: 'toma', x: ${OX} + 2, y: ${OY} + 4, r: 0, capa: 'E-TOMACORRIENTES' }); edCambio(); })()`
      );
      const tb = await J("dsD().els.find(e => e.k === 'tab')"),
        to = await J("dsD().els.find(e => e.k === 'toma')");
      // Tubería dibujada desde el tomacorriente hasta el tablero: clic en el tablero muestra sus salidas
      await clic('#editor [data-pl="tubT"]');
      await clicPlano(to.x + 0.02, to.y + 0.02, 0);
      await clicPlano(tb.x, tb.y - 0.05, 0);
      await esperar(80);
      ok(
        await ev(
          "!$('edMenu').hidden && $('edMenu').querySelectorAll('[data-edm^=\"sal:\"]:not([data-edm=\"sal:-1\"])').length === 4 && !!$('edMenu').querySelector('[data-edm=\"sal:-1\"]')"
        ),
        "clic en el tablero: menú con sus 4 salidas y la opción de alimentador"
      );
      await clic('#edMenu [data-edm="sal:2"]');
      const t = await J("dsD().els.find(e => e.t === 'tub')");
      ok(
        t && t.cir === "C-3" && t.c0 === tb.id && t.c1 === to.id,
        `la tubería sale de C-3 del TG y llega al tomacorriente (${t && t.cir})`
      );
      ok(await ev(`dsD().els.find(e => e.k === 'toma').cir === 'C-3'`), "el tomacorriente toma el circuito C-3");
      // Al mover el tablero, la tubería sigue a su salida
      await ev(`(() => { const b = dsD().els.find(e => e.k === 'tab'); b.x += 0.5; edCambio(); })()`);
      ok(
        await ev(
          `(() => { const b = dsD().els.find(e => e.k === 'tab'), o = dsSalidasTab(b).find(q => q.n === 'C-3'), t = dsD().els.find(e => e.t === 'tub'); return Math.hypot(t.pts[0] - o.p[0], t.pts[1] - o.p[1]) < 1e-9; })()`
        ),
        "al mover el tablero, la tubería sigue a su salida"
      );
      await teclaE("Escape", "Escape", 27);
      // Color por circuito
      await poner("#dsColor", "cir");
      ok(
        await ev(
          "dsColorEl(dsD().els.find(e => e.t === 'tub'), dsCapaDe(dsD().els.find(e => e.t === 'tub'))) === dsColCir('C-3')"
        ),
        "color por circuito"
      );
      await poner("#dsColor", "tipo");
      // Conductores de la tubería
      await ev(`DS_SEL.clear(); DS_SEL.add(dsD().els.find(e => e.t === 'tub').id); edProps(); 1`);
      await poner('#edPropC [data-dsp="condF"]', "2");
      await ev(
        "(c => { c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); })(document.querySelector('#edPropC [data-dsp=\"condT\"]'))"
      );
      ok(
        await ev("JSON.stringify(dsD().els.find(e => e.t === 'tub').cond) === JSON.stringify({ f: 2, n: 0, t: true })"),
        "conductores: 2 fases y tierra"
      );
      // Encendido
      await ev(
        `DS_SEL.clear(); dsAgregar({ t: 'sim', k: 'luz', x: ${OX} + 4, y: ${OY} + 5, r: 0, capa: 'E-ALUMBRADO' }); DS_SEL.add(dsD().els[dsD().els.length - 1].id); edProps(); 1`
      );
      await poner('#edPropC [data-dsp="enc"]', "B");
      ok((await ev("dsSel()[0].enc")) === "b", "letra de encendido «b»");
      // Interruptor doble: una letra por tecla; la revisión cuenta cada una y su tubería lleva la fase y dos retornos
      const dob = await J(
        `(() => { const I = { t: 'sim', k: 'int' }, L = { t: 'sim', k: 'luz' };
      const r = { ab: dsEncLimpio('AB', I), sep: dsEncLimpio('a1, b', I), luz: dsEncLimpio('ab', L), txt: dsEncTxt({ enc: 'a,b' }) };
      const n0 = dsD().els.length, tb = dsD().els.find(e => e.k === 'tab');
      const la = dsAgregar({ t: 'sim', k: 'luz', x: ${OX} + 8, y: ${OY} + 2, r: 0, capa: 'E-ALUMBRADO', enc: 'x' });
      const sw = dsAgregar({ t: 'sim', k: 'int', x: ${OX} + 8, y: ${OY} + 3, r: 0, capa: 'E-ALUMBRADO', enc: 'x,y' });
      const lb = dsAgregar({ t: 'sim', k: 'luz', x: ${OX} + 9, y: ${OY} + 2, r: 0, capa: 'E-ALUMBRADO', enc: 'y' });
      // Recorrido: tablero → luminaria «x» → luminaria «y», y de la «x» al interruptor «x,y»
      const o = dsSalidasTab(tb)[0], d = { cir: o.n, tab: tb.id };
      [la, sw, lb].forEach(e => Object.assign(e, d));
      const tub = (p, c0, c1) => dsAgregar({ t: 'tub', pts: p, modo: 'techo', capa: 'E-TUBERIAS-TECHO', c0, c1, ...d });
      const t0 = tub([...o.p, ${OX} + 8, ${OY} + 2], tb.id, la.id),
        tu = tub([${OX} + 8, ${OY} + 2, ${OX} + 8, ${OY} + 3], la.id, sw.id),
        t2 = tub([${OX} + 8, ${OY} + 2, ${OX} + 9, ${OY} + 2], la.id, lb.id);
      dsIdxSucio(); dsCondAuto();
      const k = c => (c.f || 0) + dsNeutros(c);
      r.v = dsVerificar().map(o => o.t).filter(t => /«[xy]»/.test(t));
      r.int = dpCond(tu.cond); r.col = [dsTubInt(tu), dsTubInt(t0)].join();
      r.t0 = !t0.cond.r && k(t0.cond) === 2 && t0.cond.t; r.t2 = t2.cond.r === 1 && k(t2.cond) === 1 && t2.cond.t;
      dsD().els.splice(n0); dsIdxSucio(); return r; })()`
      );
      ok(
        dob.ab === "a,b" &&
          dob.sep === "a1,b" &&
          dob.luz === "ab" &&
          dob.txt === "ab" &&
          dob.int === "1F+2R" &&
          dob.t0 &&
          dob.t2 &&
          dob.col === "true,false" &&
          !dob.v.length,
        `interruptor doble «a,b»: fase al interruptor y un retorno por tecla hasta sus luminarias; su tubería en color (${JSON.stringify(dob)})`
      );
      // Copiar en fila: 3 copias a 1.5 m
      await clic('#editor [data-pl="fila"]');
      await poner("#plCmdV", "3");
      await clic("#plCmdOk");
      ok((await ev("PLH.h")) === "fila", "Copiar en fila listo para designar la separación");
      await clicPlano(OX + 4, OY + 5, 0);
      await ev(`dsPunto([${OX} + 5.5, ${OY} + 5]); 1`);
      ok((await ev("dsD().els.filter(e => e.k === 'luz').length")) === 4, "3 copias en fila de la luminaria");
      ok(
        await ev(`dsD().els.filter(e => e.k === 'luz').some(e => Math.abs(e.x - (${OX} + 8.5)) < 1e-6)`),
        "la última a 4.50 m"
      );
      // Espejo del tomacorriente respecto de una línea vertical en x = 5
      await ev(`DS_SEL.clear(); DS_SEL.add(dsD().els.find(e => e.k === 'toma').id); 1`);
      await clic('#editor [data-pl="espejo"]');
      await ev(`dsPunto([${OX} + 5, ${OY}]); dsPunto([${OX} + 5, ${OY} + 1]); 1`);
      const tm = await J("dsD().els.filter(e => e.k === 'toma')");
      ok(
        tm.length === 2 && Math.abs(tm[1].x - (OX + 8)) < 1e-6 && tm[1].r === 180,
        `espejo: copia en x = 8 y girada 180° (${tm[1] && tm[1].r}°)`
      );
      // Polar: con 45°, un punto cerca de la diagonal se alinea a ella
      await ev(
        `PLH.h = 'lin'; PLH.pts = [[${OX}, ${OY}]]; PLH.cur = [${OX} + 2, ${OY} + 2.04]; PLH.eng = null; PLH.libre = false; DSU.polar = true; DSU.polarInc = 45; 1`
      );
      const pp = await J("plPuntoActual()");
      ok(Math.abs(pp[0] - pp[1] - (OX - OY)) < 1e-6, "rastreo polar a 45°");
      await ev("plHerr(null); 1");
      // Leyenda
      await clic('#editor [data-pl="ley"]');
      await clicPlano(OX + 11, OY + 8, 0);
      const ley = await J("dsFilasLey().map(f => f.k || f.tub || Object.keys(f.cond || {})[0])");
      ok(
        (await ev("dsD().els.some(e => e.t === 'ley')")) &&
          ["luz", "toma", "tab", "techo", "f", "t"].every(k => ley.includes(k)),
        `leyenda con lo usado (${ley.join(", ")})`
      );
      await clic('[data-ed="aceptar"]');
      await ev("(() => { const o = JSON.parse(JSON.stringify(estado())); aplicar(o); })()");
      ok(
        await ev(
          "PLANO.dis.els.some(e => e.t === 'ley') && PLANO.dis.els.find(e => e.t === 'tub').cond.f === 2 && PLANO.dis.els.some(e => e.enc === 'b')"
        ),
        "leyenda, conductores y encendido se guardan"
      );
    }
  );

  prueba(
    "Editor de diseño: mano, zoom ventana, doble clic, clic derecho, comandos, marcas, revisión y autoguardado",
    async ok => {
      await ejemplo("uni");
      await abrirPlano();
      // Mano: arrastrar desplaza la vista
      await clic('#plNav [data-pl="mano"]');
      ok((await ev("PLH.h")) === "mano", "la mano queda activa");
      const cx0 = await ev("PLV.cx");
      await arrastrarPlano([OX + 3, OY + 3], [OX + 5, OY + 3]);
      ok((await ev("PLV.cx")) < cx0 - 1, "arrastrar con la mano desplaza el plano");
      await clic('#plNav [data-pl="zprev"]');
      ok(Math.abs((await ev("PLV.cx")) - cx0) < 1e-6, "Vista anterior vuelve a la vista de antes");
      // Zoom ventana
      await clic('#plNav [data-pl="zventana"]');
      await clicPlano(OX + 1, OY + 1, 0);
      await clicPlano(OX + 3, OY + 2, 0);
      ok(
        (await ev("PLH.h")) === null && Math.abs((await ev("PLV.cx")) - (OX + 2)) < 1e-6,
        "zoom ventana al rectángulo"
      );
      await ev("plAjustar(); 1");
      // Comando por teclado: T + Intro = tubería; clic derecho la termina
      await teclaE("t", "KeyT", 84);
      await teclaE("Enter", "Enter", 13);
      await ev("plAceptarPedido(); 1");
      ok((await ev("PLH.h")) === "tubT", "comando T: tubería en techo");
      await clicPlano(OX + 1, OY + 2, 0);
      await clicPlano(OX + 4, OY + 2, 0);
      const [X, Y] = await J(
        `(() => { const [X, Y] = plAPant(${OX + 4}, ${OY + 2}), r = plBase.getBoundingClientRect(); return [r.left + (X * r.width) / plBase.width, r.top + (Y * r.height) / plBase.height]; })()`
      );
      await cdp("Input.dispatchMouseEvent", {
        type: "mousePressed",
        x: X,
        y: Y,
        button: "right",
        buttons: 2,
        clickCount: 1
      });
      await cdp("Input.dispatchMouseEvent", {
        type: "mouseReleased",
        x: X,
        y: Y,
        button: "right",
        buttons: 0,
        clickCount: 1
      });
      await esperar(80);
      ok(
        (await ev("dsD().els.filter(e => e.t === 'tub').length")) === 1 && (await ev("$('edMenu').hidden")),
        "clic derecho termina la tubería, sin menú"
      );
      await teclaE("Escape", "Escape", 27);
      // Intro sin herramienta repite el último comando
      await teclaE("Enter", "Enter", 13);
      ok((await ev("PLH.h")) === "tubT", "Intro repite el último comando");
      await teclaE("Escape", "Escape", 27);
      // Clic en el medio de la tubería: ventanita de conductores
      const pm = await J("dsPuntoA(dsD().els.find(e => e.t === 'tub'), 0.5).pt");
      await clicPlano(pm[0], pm[1], 0);
      await esperar(60);
      ok(
        await ev("!$('edMenu').hidden && !!$('edMenu').querySelector('[data-edc=\"f\"]')"),
        "clic en el medio de la tubería: sus conductores"
      );
      await poner('#edMenu [data-edc="f"]', "4");
      ok((await ev("dsD().els.find(e => e.t === 'tub').cond.f")) === 4, "4 fases desde la ventanita");
      await ev("edMenuCerrar(); 1");
      // Doble clic en un artefacto: su ventana de propiedades
      await ev(
        `dsAgregar({ t: 'sim', k: 'luz', x: ${OX} + 6, y: ${OY} + 5, r: 0, capa: 'E-ALUMBRADO' }); edCambio(); 1`
      );
      const [Xl, Yl] = await J(
        `(() => { const [X, Y] = plAPant(${OX + 6}, ${OY + 5}), r = plBase.getBoundingClientRect(); return [r.left + (X * r.width) / plBase.width, r.top + (Y * r.height) / plBase.height]; })()`
      );
      for (const n of [1, 2]) {
        await cdp("Input.dispatchMouseEvent", {
          type: "mousePressed",
          x: Xl,
          y: Yl,
          button: "left",
          buttons: 1,
          clickCount: n
        });
        await cdp("Input.dispatchMouseEvent", {
          type: "mouseReleased",
          x: Xl,
          y: Yl,
          button: "left",
          buttons: 0,
          clickCount: n
        });
      }
      await esperar(120);
      ok(
        await ev("!$('elDlg').hidden && /alumbrado/i.test($('elT').textContent)"),
        "doble clic abre la ventana de la luminaria"
      );
      await poner('#elC [data-dsp="enc"]', "c");
      ok((await ev("dsD().els.find(e => e.k === 'luz').enc")) === "c", "la ventana cambia sus datos");
      await clic('[data-el="cerrar"]');
      // Revisión del diseño
      await clic('#editor [data-pl="revisar"]');
      ok(
        await ev("!$('revDlg').hidden && /sin tubería/.test($('revLista').textContent)"),
        "la revisión avisa del artefacto sin tubería"
      );
      await poner("#revSal", "5");
      ok((await ev("dsD().crit.sal")) === 5, "criterio editable de salidas por circuito");
      await clic('[data-rev="cerrar"]');
      // Autoguardado: se guarda la copia de lo no aplicado
      await ev("edAutoguardar(true); 1");
      ok(/"s"/.test(await ev("localStorage.getItem(ED_REC) || ''")), "autoguardado de los cambios sin aplicar");
      await clic('[data-ed="aceptar"]');
      ok((await ev("localStorage.getItem(ED_REC)")) === null, "al aplicar, la copia de recuperación se borra");
    }
  );

  prueba("Propiedades con ficha: símbolo, alzado acotado de su montaje, recuadros con título y acciones", async ok => {
    await ejemplo("uni");
    await abrirPlano();
    await ev(`(() => { const OX = ${OX}, OY = ${OY};
      window.__to = dsAgregar({ t: "sim", k: "toma", x: OX + 2, y: OY + 4, r: 0, capa: "E-TOMACORRIENTES" });
      window.__lu = dsAgregar({ t: "sim", k: "luz", x: OX + 3, y: OY + 5, r: 0, capa: "E-ALUMBRADO" });
      edCambio(); return 1; })()`);
    await ev("elAbrir(__to.id); 1");
    await esperar(80);
    const v = await J(`({
      ficha: !!document.querySelector("#elC .elw-izq .elw-ficha .ds-prev svg"),
      ancho: document.querySelector("#elDlg .vw").offsetWidth,
      grupos: [...document.querySelectorAll("#elC .elw-der .elw-g h4")].map(h => h.textContent),
      alz: document.querySelector("#elC .elw-mont svg")?.textContent || "",
      def: fmt(dsAlturaDef("toma"), 2),
      nota: document.querySelector("#elC .elw-nota")?.textContent || ""
    })`);
    ok(v.ficha && v.ancho >= 560, `ficha con el símbolo a la izquierda y ventana ancha (${v.ancho} px)`);
    ok(
      ["Datos eléctricos", "Montaje", "Dibujo"].every(g => v.grupos.includes(g)),
      `los datos en recuadros con título: ${v.grupos.join(", ")}`
    );
    ok(v.alz.includes(v.def) && /Parámetros/.test(v.nota), `alzado con la altura de Parámetros (${v.def} m)`);
    // Escribir la altura en Montaje: cambia el elemento y su alzado, que dice que es propia
    await poner('#elC [data-dsp="h"]', "1.2");
    await esperar(60);
    const h = await J(
      `({ h: dsD().els.find(e => e.id === __to.id).h, alz: document.querySelector("#elC .elw-mont svg").textContent, nota: document.querySelector("#elC .elw-nota").textContent })`
    );
    ok(h.h === 1.2 && h.alz.includes("1.20") && /propia/.test(h.nota), "la altura escrita va al elemento y al alzado");
    // Acciones al pie de la ficha
    const r0 = await ev("dsD().els.find(e => e.id === __to.id).r || 0");
    await clic('#elC .elw-izq [data-dsa="girar"]');
    await esperar(60);
    ok(
      (await ev("dsD().els.find(e => e.id === __to.id).r || 0")) !== r0 && !(await ev("$('elDlg').hidden")),
      "«Girar» de la ficha gira el elemento y la ventana sigue abierta"
    );
    // La luminaria va en el techo
    await ev("elAbrir(__lu.id); 1");
    await esperar(60);
    ok(
      /En el techo/.test(await ev("document.querySelector('#elC .elw-nota')?.textContent || ''")),
      "la luminaria, en el techo"
    );
    await clic('[data-el="cerrar"]');
    ok(await ev("$('elDlg').hidden"), "se cierra");
  });

  prueba(
    "Tablero con ficha: datos y resumen a la izquierda, esquema y cuadro de circuitos con salidas y potencia del cálculo",
    async ok => {
      await ejemplo("uni");
      await abrirPlano();
      await ev(`(() => { const OX = ${OX}, OY = ${OY};
      const tb = dsAgregar({ t: "sim", k: "tab", x: OX + 3, y: OY + 7.9, r: 180, capa: "E-TABLEROS", nom: "TG", nc: 3 });
      dsAgregar({ t: "sim", k: "luz", x: OX + 3, y: OY + 5, r: 0, capa: "E-ALUMBRADO", cir: "C-1", tab: tb.id });
      dsAgregar({ t: "sim", k: "toma", x: OX + 2, y: OY + 4, r: 0, capa: "E-TOMACORRIENTES", cir: "C-2", tab: tb.id });
      dsAgregar({ t: "sim", k: "toma", x: OX + 4, y: OY + 4, r: 0, capa: "E-TOMACORRIENTES", cir: "C-2", tab: tb.id });
      window.__tb = tb; edCambio(); return 1; })()`);
      await ev("tabAbrir(__tb.id); 1");
      await esperar(80);
      const v = await J(`({
      ancho: document.querySelector("#tabDlg .vw").offsetWidth,
      res: $("taRes").textContent,
      filas: [...document.querySelectorAll("#taLista .ta-fila")].map(f => [f.querySelector(".ta-sal").textContent, f.querySelector(".ta-w").textContent]),
      p: tabPotencias(__tb.id),
      th: document.querySelector("#taGc .ta-th").textContent,
      inputs: $("taLista").querySelectorAll("input").length
    })`);
      ok(
        v.ancho >= 640 && /Circuito/.test(v.th) && /Potencia/.test(v.th),
        `ventana ancha con el cuadro de circuitos (${v.ancho} px)`
      );
      ok(v.filas.length === 3 && v.inputs === 3, "una fila por circuito, con su descripción");
      ok(
        v.filas[0][0] === "1 alum." && v.filas[1][0] === "2 toma." && v.filas[2][0] === "—",
        `salidas de cada circuito: ${v.filas.map(f => f[0]).join(" | ")}`
      );
      ok(
        v.p["C-1"] > 0 &&
          v.filas[0][1] === (await ev(`fmt(${v.p["C-1"]}, 0)`)) + " W" &&
          v.filas[1][1] === (await ev(`fmt(${v.p["C-2"]}, 0)`)) + " W",
        `potencia de cada circuito, la del cálculo desde el plano: ${v.filas.map(f => f[1]).join(" | ")}`
      );
      ok(
        /3/.test(v.res) && /1 alum\. · 2 toma\./.test(v.res) && /del cálculo/.test(v.res),
        `resumen del tablero: ${v.res}`
      );
      // Tablero general: sin cuadro de circuitos
      await poner("#taGen", "1");
      ok(
        await ev("$('taGc').hidden && /Solo alimentadores/.test($('taRes').textContent)"),
        "tablero general: sin cuadro de circuitos"
      );
      await clic('[data-ta="cerrar"]');
      ok(await ev("$('tabDlg').hidden && !dsD().els.find(e => e.id === __tb.id).gen"), "Cancelar no cambia el tablero");
    }
  );
};
