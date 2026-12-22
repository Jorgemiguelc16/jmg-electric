/* Pruebas de la interfaz · Editor de diseño: cajas de paso, láminas por sistema y longitudes en la pantalla.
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
  prueba(
    "Editor de diseño: cajas de paso numeradas, montante desde la caja, alimentadores que pasan y rótulo",
    async ok => {
      await ejemplo("uni");
      await abrirPlano();
      // Banco con el medidor M-1 del TD-2; caja en el 1er piso; TD-2 en el 2do
      await ev(
        `(() => { EPL.plantas = [1, 2].map(n => ({ n: n + (n === 2 ? 'do' : 'er') + ' piso', x0: ${OX} + 20 * (n - 1), y0: ${OY}, x1: ${OX} + 20 * (n - 1) + 10, y1: ${OY} + 8 }));
      const C = 'E-CANALIZACION';
      window._b = dsAgregar({ t: 'sim', k: 'bmed', x: ${OX} + 2, y: ${OY} + 2, r: 0, capa: C, meds: [{ d: 'TD-2', f: 1 }] });
      window._c = dsAgregar({ t: 'sim', k: 'cajaCuad', x: ${OX} + 6, y: ${OY} + 2, r: 0, capa: C });
      window._c2 = dsAgregar({ t: 'sim', k: 'caja', x: ${OX} + 6, y: ${OY} + 6, r: 0, capa: C });
      edCambio(); return 1; })()`
      );
      ok(
        JSON.stringify(await J("[_c.nom, _c2.nom]")) === JSON.stringify(["CP-1", "CP-2"]),
        "las cajas de paso se numeran solas: CP-1, CP-2"
      );
      await ev(
        "(() => { const o = JSON.parse(JSON.stringify(_c2)); dsAgregar(o); edCambio(); window._c3 = o; return 1; })()"
      );
      ok((await ev("_c3.nom")) === "CP-3", "la caja copiada toma el número siguiente");
      // Por el menú del clic derecho: la lista de plantas sale donde estaba el menú (no lejos, junto a la caja)
      const pos = await J(
        "(() => { DS_SEL.clear(); DS_SEL.add(_c.id); edMenuLista([_c.x, _c.y], '<button type=\"button\" data-edm=\"montante\">m</button>', null); edMenuPos(300, 200); const a = ED_MENU.getBoundingClientRect(); edMenuAccion('montante'); const b = ED_MENU.getBoundingClientRect(); return [ED_MENU.hidden, Math.round(a.left - b.left), Math.round(a.top - b.top), ED_MENU.textContent]; })()"
      );
      ok(
        JSON.stringify(pos) === JSON.stringify([false, 0, 0, "Montante hasta la planta2do piso"]),
        `la lista de plantas sale donde estaba el menú (${JSON.stringify(pos)})`
      );
      // Montante desde la caja: en el 2do piso va otra caja igual
      await clic('#edMenu [data-edm="sal:1"]');
      const par = await J(
        "(() => { const o = dsD().els.find(e => e.id === _c.mon); window._p = o; return o && [o.k, dpPlantaEl(o), o.mon === _c.id, o.nom]; })()"
      );
      ok(
        JSON.stringify(par) === JSON.stringify(["cajaCuad", 1, true, "CP-4"]),
        `montante desde la caja: otra caja cuadrada en el 2do piso (${JSON.stringify(par)})`
      );
      // Sin alimentador que pase todavía: la caja dice qué tiene y qué le falta
      const pasos = await ev(
        "(() => { DS_SEL.clear(); DS_SEL.add(_c.id); edProps(); const u = document.querySelector('.ds-pasos'); return u ? u.textContent : ''; })()"
      );
      ok(
        /No llega ninguna tubería/.test(pasos) &&
          /Montante: CP-1 \(1er piso\) → CP-4 \(2do piso\)/.test(pasos) &&
          /Falta la tubería de CP-4/.test(pasos),
        `la caja sin alimentador dice qué le falta (${pasos})`
      );
      await ev(
        `(() => { const C = 'E-TUB-TECHO';
      window._t = dsAgregar({ t: 'sim', k: 'tab', x: _p.x + 3, y: _p.y, r: 0, capa: 'E-TABLEROS', nom: 'TD-2', nc: 1, ct: ['al'] });
      window._u1 = dsAgregar({ t: 'tub', pts: [_b.x, _b.y, _c.x, _c.y], modo: 'techo', capa: C, c0: _b.id, c1: _c.id });
      window._u2 = dsAgregar({ t: 'tub', pts: [_p.x, _p.y, ...dsBorde(_t, _p.x, _p.y)], modo: 'techo', capa: C, c0: _p.id, c1: _t.id, ali: true });
      edCambio(); return 1; })()`
      );
      const al = await J(
        "(() => { const A = dcAlimentadores().find(x => x.nom === 'TD-2'); if (!A) { const R = dcDatos().R; return { noms: dcAlimentadores().map(x => x.nom), dm: Object.keys(R.desdeMed), ru: Object.keys(R.rutas), u1: [_u1.c0, _u1.c1, _u1.cir], u2: [_u2.c0, _u2.c1, _u2.cir], t: _t.id }; } return [A.med, A.ids.has(_c.id), A.ids.has(_p.id), A.ids.has(_u2.id)]; })()"
      );
      ok(
        JSON.stringify(al) === JSON.stringify(["M-1", true, true, true]),
        `el alimentador M-1 → TD-2 pasa por la caja, el montante y su tubería (${JSON.stringify(al)})`
      );
      ok(
        (await ev("dcRotuloTexto(_c, dcAlimentadores())")) === "Sube por muro para TD-2",
        "rótulo de la caja del 1er piso: «Sube por muro para TD-2»"
      );
      ok((await ev("dcRotuloTexto(_p, dcAlimentadores())")) === "Llega para TD-2", "en la caja del 2do piso: llega");
      // Propiedades de la caja: su número y el alimentador que pasa
      await ev("DS_SEL.clear(); DS_SEL.add(_c.id); edProps(); 1");
      ok(
        await ev(
          "(() => { const t = document.querySelector('.ds-ali'); return !!t && /M-1 → TD-2/.test(t.textContent) && !!document.querySelector('[data-dsp=\"nom\"]'); })()"
        ),
        "propiedades de la caja: su número y «M-1 → TD-2»"
      );
      // Rótulo automático: sigue al nombre del tablero; escrito a mano, deja de seguirlo
      await ev("dcPonerRotulo(); 1");
      ok(
        await ev(
          "(() => { const r = dsD().els.find(e => e.aut === _c.id); window._r = r; return !!r && r.t === 'dir'; })()"
        ),
        "rótulo puesto como directriz desde la caja"
      );
      await ev("_t.nom = 'TD-02'; _b.meds[0].d = 'TD-02'; edCambio(); 1");
      ok((await ev("_r.s")) === "Sube por muro para TD-02", "el rótulo se actualiza al cambiar el nombre del tablero");
      await ev("DS_SEL.clear(); DS_SEL.add(_r.id); edProps(); 1");
      await ev(
        "(() => { const i = document.querySelector('[data-dsp=\"s\"]'); i.value = 'Sube por ducto'; i.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()"
      );
      ok(
        (await ev("_r.s + '|' + (_r.aut || '')")) === "Sube por ducto|",
        "escrito a mano: queda como lo escribió el proyectista"
      );
      // Circuito de una salida del 2do piso: solo los tableros de su piso
      const grupos = await J(
        "(() => { const tb1 = dsAgregar({ t: 'sim', k: 'tab', x: _c.x - 2, y: _c.y, r: 0, capa: 'E-TABLEROS', nom: 'TD-01', nc: 2, ct: ['al', 'tg'] }); _t.nc = 2; const lz = dsAgregar({ t: 'sim', k: 'luz', x: _t.x + 1, y: _t.y + 2, r: 0, capa: DS_SIS[DS_CAT.luz.s].capa }); edCambio(); DS_SEL.clear(); DS_SEL.add(lz.id); edProps(); const g = [...document.querySelectorAll('.ds-cir optgroup')].map(o => o.label); edMenuCircuitos(null); g.push(ED_MENU.querySelector('.ed-mt').textContent); ED_MENU.hidden = true; DS_SEL.clear(); dsD().els.splice(dsD().els.indexOf(tb1), 1); dsD().els.splice(dsD().els.indexOf(lz), 1); edCambio(); return g; })()"
      );
      ok(
        JSON.stringify(grupos) === JSON.stringify(["TD-02", "Circuitos de TD-02"]),
        `circuitos de una salida del 2do piso: solo su tablero (${JSON.stringify(grupos)})`
      );
      // Revisión: una tubería juntada (C-1 con C-2 en «Lleva también») cuenta para las dos salidas del tablero,
      // también si llega al tablero por su otra punta
      const juntas = await J(
        "(() => { const lz = dsAgregar({ t: 'sim', k: 'luz', x: _t.x + 1, y: _t.y + 3, r: 0, capa: DS_SIS[DS_CAT.luz.s].capa }), o = dsSalidasTab(_t)[0].p, u = dsAgregar({ t: 'tub', pts: [lz.x, lz.y, o[0], o[1]], modo: 'techo', capa: 'E-TUB-TECHO', c0: lz.id, c1: _t.id, cir: 'C-1', tab: _t.id, cx: ['C-2'] }); edCambio(); const de = () => dsVerificar().filter(x => /^TD-02:/.test(x.t)).map(x => x.t), a = de(); delete u.cx; edCambio(); const b = de(); [u, lz].forEach(e => dsD().els.splice(dsD().els.indexOf(e), 1)); edCambio(); return [a, b]; })()"
      );
      ok(
        JSON.stringify(juntas) === JSON.stringify([[], ["TD-02: C-2 sin tubería"]]),
        `revisión: la tubería juntada cuenta para C-1 y C-2 (${JSON.stringify(juntas)})`
      );
      // Montante que pasa por un piso: sin marca de «sin conectar» ahí; su símbolo se elige (canalización o caja)
      const pasa = await J(
        `(() => { EPL.plantas.push({ n: '3er piso', x0: ${OX} + 40, y0: ${OY}, x1: ${OX} + 50, y1: ${OY} + 8 }); const C = 'E-CANALIZACION', a = dsAgregar({ t: 'sim', k: 'subida', x: ${OX} + 3, y: ${OY} + 5, r: 0, capa: C }), b = dsAgregar({ t: 'sim', k: 'atrav', x: ${OX} + 23, y: ${OY} + 5, r: 0, capa: C }), c = dsAgregar({ t: 'sim', k: 'bajada', x: ${OX} + 43, y: ${OY} + 5, r: 0, capa: C });
      a.mon = b.id; b.mon = a.id; b.mon2 = c.id; c.mon = b.id; edCambio();
      const sl = dsSueltos().sims.map(e => e.id), out = [sl.includes(a.id), sl.includes(b.id), dpSimbolosMon(a), dpSimbolosMon(b), dpSimbolosMon(c)];
      DS_SEL.clear(); DS_SEL.add(b.id); edProps();
      const cambia = v => { const s = document.querySelector('[data-dsp="kmon"]'); s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); };
      cambia('cajaCuad'); out.push(b.k, /^CP-\\d+$/.test(b.nom || ''), b.mon === a.id && b.mon2 === c.id, !!document.querySelector('[data-dsp="kmon"]'));
      cambia('atrav'); out.push(b.k, b.nom === undefined);
      const uso = v => { const s = document.querySelector('[data-dsp="uso"]'); s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); };
      const u0 = document.querySelector('[data-dsp="uso"]').value; uso('cir'); out.push(u0, b.ali, document.querySelector('[data-dsp="uso"]').value, !!document.querySelector('.ds-cir, [data-dsp="cir"]'), [...document.querySelectorAll('.ed-ps')].some(x => /Alimentadores que pasan/.test(x.textContent))); uso('ali'); out.push(b.ali, document.querySelector('[data-dsp="uso"]').value);
      PLH.pts = []; dsPuntoTub([c.x, c.y], [c.x, c.y, 9, { con: c.id }]); out.push(PLH.ali); PLH.pts = []; PLH.ali = false; PLH.conIni = null;
      DS_SEL.clear(); [a, b, c].forEach(e => dsD().els.splice(dsD().els.indexOf(e), 1)); EPL.plantas.pop(); edCambio(); return out; })()`
      );
      ok(
        JSON.stringify(pasa) ===
          JSON.stringify([
            true,
            false,
            ["subida", "cajaCuad", "caja"],
            ["atrav", "cajaCuad", "caja"],
            ["bajada", "cajaCuad", "caja"],
            "cajaCuad",
            true,
            true,
            true,
            "atrav",
            true,
            "ali",
            false,
            "cir",
            true,
            false,
            true,
            "ali",
            true
          ]),
        `montante que pasa por un piso: sin marca, símbolo elegible y alimentador desde su extremo (${JSON.stringify(pasa)})`
      );
      // Punto base: el montante cae en el mismo lugar del edificio aunque las plantas se encuadren distinto
      const pb = await J(
        `(() => { const [a, b] = EPL.plantas; a.x0 -= 3; dpPuntoBase([${OX} + 1, ${OY} + 1]); dpPuntoBase([${OX} + 21, ${OY} + 1]); const d = dpDesp(0, 1); a.x0 += 3; return [d, !!edMenuAccion]; })()`
      );
      ok(
        JSON.stringify(pb[0]) === JSON.stringify([20, 0]),
        `con punto base: desplazamiento entre los puntos base (${JSON.stringify(pb[0])})`
      );
      // Arquitectura nueva desplazada: el punto base se mueve con su planta (y el desplazamiento entre plantas no cambia)
      const pbArq = await J(
        `(() => { const s = JSON.stringify(EPL), p = EPL.plantas[0], b0 = [p.bx, p.by, p.x0], d0 = dpDesp(0, 1); const mu = dx => [[0, 0, 10, 0], [10, 0, 10, 8], [10, 8, 0, 8], [0, 8, 0, 0], [3, 0, 3, 8]].map(q => ({ capa: 'MUROS', k: 'L', p: q.map((v, i) => v + (i % 2 ? ${OY} : ${OX} + dx)) })); try { dpCompararArq({ trazos: mu(0) }, { trazos: mu(2) }, []); } catch (e) { return String(e); } const r = [p.bx - b0[0], p.by - b0[1], p.x0 - b0[2], JSON.stringify(dpDesp(0, 1)) === JSON.stringify(d0)]; EPL = JSON.parse(s); PL_CMP = null; edCambio(); return r; })()`
      );
      ok(
        JSON.stringify(pbArq) === JSON.stringify([2, 0, 2, true]),
        `arquitectura desplazada: el punto base va con su planta (${JSON.stringify(pbArq)})`
      );
      // Tramo compartido: los conductores de los tres alimentadores, cada uno con su tierra, y la tubería que los contiene
      const tc = await J(
        "(() => { const a = { s: { n: 2, tri: false }, S: 10, St: 10 }, b = { s: { n: 2, tri: false }, S: 6, St: 6 }, t = {}; dcEscribirAli(t, [a, a, b], ['TD-02', 'TD-03', 'TD-04']); return [t.cond, t.sec, t.dia]; })()"
      );
      ok(
        JSON.stringify(tc) ===
          JSON.stringify([
            { f: 6, n: 0, t: true },
            "2×(2-1×10 + 1×10 T) + 2-1×6 + 1×6 T mm² (alimentadores TD-02, TD-03, TD-04)",
            35
          ]),
        `tramo con tres alimentadores juntos (${JSON.stringify(tc)})`
      );
      await clic('[data-ed="aceptar"]');
      await ev("(() => { const o = JSON.parse(JSON.stringify(estado())); aplicar(o); })()");
      ok(
        await ev("PLANO.dis.els.some(e => e.k === 'cajaCuad' && e.nom === 'CP-1')"),
        "el número de la caja se guarda con el proyecto"
      );
    }
  );
  prueba(
    "Láminas por sistema: alumbrado, tomacorrientes y comunicaciones de un solo diseño, separar en láminas y el sistema en el 3D",
    async ok => {
      await ejemplo("uni");
      await abrirPlano();
      // Un tablero con un circuito de alumbrado (C-1) y uno de tomacorrientes (C-2), una tubería con los dos, un
      // detector de humo, un alimentador y un texto
      await ev(`(() => {
        const tb = dsAgregar({ t: 'sim', k: 'tab', x: ${OX} + 3, y: ${OY} + 7.9, r: 180, capa: 'E-TABLEROS', nom: 'TG', nc: 2 }), A = { tab: tb.id };
        window.__sis = {
          tb,
          luz: dsAgregar({ t: 'sim', k: 'luz', x: ${OX} + 3, y: ${OY} + 5, r: 0, capa: 'E-ALUMBRADO', cir: 'C-1', ...A }),
          int: dsAgregar({ t: 'sim', k: 'int', x: ${OX} + 1, y: ${OY} + 5, r: 0, capa: 'E-ALUMBRADO', cir: 'C-1', ...A }),
          toma: dsAgregar({ t: 'sim', k: 'toma', x: ${OX} + 2, y: ${OY} + 4, r: 0, capa: 'E-TOMACORRIENTES', cir: 'C-2', ...A }),
          humo: dsAgregar({ t: 'sim', k: 'dHumo', x: ${OX} + 6, y: ${OY} + 5, r: 0, capa: 'E-SEGURIDAD' }),
          t1: dsAgregar({ t: 'tub', pts: [${OX} + 3, ${OY} + 7.9, ${OX} + 3, ${OY} + 5], modo: 'techo', capa: 'E-TUBERIAS-TECHO', cir: 'C-1', ...A }),
          t2: dsAgregar({ t: 'tub', pts: [${OX} + 3, ${OY} + 7.9, ${OX} + 2, ${OY} + 4], modo: 'piso', capa: 'E-TUBERIAS-PISO', cir: 'C-2', ...A }),
          tx: dsAgregar({ t: 'tub', pts: [${OX} + 3, ${OY} + 7.9, ${OX} + 4, ${OY} + 7.9], modo: 'techo', capa: 'E-TUBERIAS-TECHO', cir: 'C-1', cx: ['C-2'], ...A }),
          ali: dsAgregar({ t: 'tub', pts: [${OX} + 3, ${OY} + 7.9, ${OX} + 3, ${OY} + 9], modo: 'piso', capa: 'E-TUBERIAS-PISO', ali: true, ...A }),
          txt: dsAgregar({ t: 'txt', x: ${OX} + 5, y: ${OY} + 1, ht: 0.2, s: 'SALA', capa: 'E-TEXTOS' })
        };
        dsAgregar({ t: 'lin', c: true, capa: 'E-AREAS', pts: [${OX}, ${OY}, ${OX} + 10, ${OY}, ${OX} + 10, ${OY} + 8, ${OX}, ${OY} + 8], ar: { tp: 'tech', n: 'Sala', amb: 'sala' } });
        EPL.plantas = [{ n: '1er piso', x0: ${OX} - 0.5, y0: ${OY} - 0.5, x1: ${OX} + 10.5, y1: ${OY} + 9.5 }];
        dsD().lams = [{}];
        dsD().lamI = 0;
        edCambio();
        return 1;
      })()`);
      const cl = await J(
        "(() => { const S = window.__sis, d = e => JSON.stringify(dsSisDe(e)); return Object.fromEntries(Object.entries(S).map(([k, e]) => [k, d(e)])); })()"
      );
      ok(
        cl.luz === '["alu"]' &&
          cl.int === '["alu"]' &&
          cl.toma === '["tom"]' &&
          cl.humo === '["com"]' &&
          cl.t1 === '["alu"]' &&
          cl.t2 === '["tom"]' &&
          cl.tx === '["alu","tom"]' &&
          cl.tb === "null" &&
          cl.ali === "null" &&
          cl.txt === "null",
        `cada elemento a su sistema; tablero, alimentador y texto en todos (${JSON.stringify(cl)})`
      );
      // El tipo elegido en la ventana Tablero manda: C-1 como tomacorrientes pasa su luminaria a esa lámina
      ok(
        await J(
          "(() => { const S = window.__sis; S.tb.ct = ['tg', 'tg']; edCambio(); const r = dsSisDe(S.luz)[0]; delete S.tb.ct; edCambio(); return r === 'tom' && dsSisDe(S.luz)[0] === 'alu'; })()"
        ),
        "el tipo del circuito elegido en el tablero manda"
      );
      // Leyenda y cuadro de circuitos de cada sistema
      const lc = await J(`(() => {
        const ley = s => laCon(50, { sis: s }, () => dsFilasLey().map(f => f.k || f.tub || "").filter(Boolean)),
          cua = s => laCon(50, { sis: s }, () => dsFilasCua().filter(f => f.c).map(f => f.c));
        return { lAlu: ley("alu"), lTom: ley("tom"), lCom: ley("com"), cAlu: cua("alu"), cTom: cua("tom"), cCom: cua("com"), cTodo: cua("") };
      })()`);
      ok(
        lc.lAlu.includes("luz") &&
          !lc.lAlu.includes("toma") &&
          !lc.lAlu.includes("dHumo") &&
          lc.lTom.includes("toma") &&
          !lc.lTom.includes("luz") &&
          lc.lCom.includes("dHumo") &&
          !lc.lCom.includes("luz") &&
          JSON.stringify(lc.cAlu) === '["C-1"]' &&
          JSON.stringify(lc.cTom) === '["C-2"]' &&
          lc.cCom.length === 0 &&
          JSON.stringify(lc.cTodo) === '["C-1","C-2"]',
        `leyenda y cuadro de circuitos de cada sistema (${JSON.stringify(lc)})`
      );
      // La ventana Lámina: «Contenido» y su título automático
      await clic('#editor [data-tab-e="salida"]');
      await clic('#editor [data-pl="lamina"]');
      await esperar(150);
      await poner("#laSis", "alu");
      const v1 = await J(
        "({ sis: dsD().lams[0].sis, tit: dsD().lams[0].tit, svg: /Alumbrado/.test($('laPrev').innerHTML) && !/Tomacorriente doble/.test($('laPrev').innerHTML) })"
      );
      ok(
        v1.sis === "alu" && v1.tit === "Instalaciones eléctricas · Alumbrado" && v1.svg,
        `«Contenido: Alumbrado» con su título (${JSON.stringify(v1)})`
      );
      await poner("#laSis", "");
      ok(
        await J("dsD().lams[0].sis === undefined && dsD().lams[0].tit === LA_DEF.tit"),
        "de vuelta a todo el diseño, con el título de siempre"
      );
      // Separar por sistemas: una lámina por sistema de la planta, numeradas en orden; la segunda vez no repite
      await clic('#lamDlg [data-la="sistemas"]');
      const sp = await J(
        "({ L: dsD().lams.map(l => [l.num, l.sis, l.zona || '', l.tit]), sel: $('laSel').options.length, sisV: $('laSis').value })"
      );
      ok(
        JSON.stringify(sp.L.map(l => [l[0], l[1]])) ===
          JSON.stringify([
            ["IE-01", "alu"],
            ["IE-02", "tom"],
            ["IE-03", "com"]
          ]) &&
          sp.L[1][3] === "Instalaciones eléctricas · Tomacorrientes y cargas especiales" &&
          sp.sel === 3,
        `separar por sistemas: tres láminas (${JSON.stringify(sp)})`
      );
      ok(
        await J("(() => { const r = laSvg(laOp(1)); return !/muestra lo mismo/.test(r.aviso); })()"),
        "la misma planta con otro contenido no se avisa como repetida"
      );
      await clic('#lamDlg [data-la="sistemas"]');
      ok(await J("dsD().lams.length === 3"), "separar otra vez no repite las láminas");
      await clic('#lamDlg [data-la="cerrar"]');
      // 3D: un sistema a la vista, lo demás en gris u oculto; tuberías con el color de su sistema
      await clic('#editor [data-ed3d="3d"]');
      await esperar(500);
      await clic('#editor [data-tab-3="mostrar"]');
      ok(
        await J(
          "!!$('p3Rib').querySelector('select[data-p3s=sis]') && $('p3Rib').querySelector('select[data-p3s=sisO]').disabled"
        ),
        "3D: «Ver» todos los sistemas, «Lo demás» sin elegir"
      );
      await poner('#p3Rib select[data-p3s="sis"]', "alu");
      const d3 = await J(`(() => {
        const S = window.__sis, s = P3_G.sims.find(o => o.id === S.toma.id), t = P3_G.tubs.find(o => o.id === S.t1.id);
        P3.colSis = true;
        const r = { toma: s && p3SisVer(s.sis), t1: t && p3SisVer(t.sis), col: t && p3SisCol(t.sis), mix: p3SisCol(["alu", "tom"]), sisO: !$('p3Rib').querySelector('select[data-p3s=sisO]').disabled };
        P3.sisO = "ocu";
        r.oculta = p3SisVer(s.sis);
        P3.colSis = false;
        return r;
      })()`);
      ok(
        d3.toma === "ate" &&
          d3.t1 === "" &&
          d3.col === "#d08700" &&
          d3.mix === (await J("DS_SIS.can.col")) &&
          d3.sisO &&
          d3.oculta === "ocu",
        `3D: lo de otro sistema en gris u oculto, colores por sistema (${JSON.stringify(d3)})`
      );
      await ev(
        "P3.sis = ''; P3.sisO = 'ate'; P3.rx = false; P3_TAB = 'vista'; p3Modo(false); dsD().lams = [{}]; delete window.__sis; 1"
      );
    }
  );
  prueba(
    "Longitudes en la pantalla: el botón LONGITUDES las oculta todas, su ▾ por sistema y por circuito, el clic derecho por circuito; las láminas no cambian",
    async ok => {
      await ejemplo("uni");
      await abrirPlano();
      await ev(`(() => {
        DSU.lon = true; DSU.lonSis = []; DS_LON_CIR.clear();
        dsD().etq = 'total';
        const tb = dsAgregar({ t: 'sim', k: 'tab', x: ${OX} + 3, y: ${OY} + 7.9, r: 180, capa: 'E-TABLEROS', nom: 'TG', nc: 2 }), A = { tab: tb.id };
        dsAgregar({ t: 'sim', k: 'luz', x: ${OX} + 3, y: ${OY} + 5, r: 0, capa: 'E-ALUMBRADO', cir: 'C-1', ...A });
        dsAgregar({ t: 'sim', k: 'toma', x: ${OX} + 2, y: ${OY} + 4, r: 0, capa: 'E-TOMACORRIENTES', cir: 'C-2', ...A });
        window.__lon = {
          t1: dsAgregar({ t: 'tub', pts: [${OX} + 3, ${OY} + 7.9, ${OX} + 3, ${OY} + 5], modo: 'techo', capa: 'E-TUBERIAS-TECHO', cir: 'C-1', ...A }),
          t2: dsAgregar({ t: 'tub', pts: [${OX} + 3, ${OY} + 7.9, ${OX} + 2, ${OY} + 4], modo: 'piso', capa: 'E-TUBERIAS-PISO', cir: 'C-2', ...A }),
          tx: dsAgregar({ t: 'tub', pts: [${OX} + 3, ${OY} + 7.9, ${OX} + 6, ${OY} + 7.9], modo: 'techo', capa: 'E-TUBERIAS-TECHO', cir: 'C-1', cx: ['C-2'], ...A }),
          ali: dsAgregar({ t: 'tub', pts: [${OX} + 3, ${OY} + 7.9, ${OX} + 3, ${OY} + 10], modo: 'piso', capa: 'E-TUBERIAS-PISO', ali: true, ...A })
        };
        edCambio();
        plVer(${OX} - 1, ${OY} + 2, ${OX} + 8, ${OY} + 11);
        // Cuenta las longitudes escritas en la pantalla («2.90 m»)
        window.__lonN = () => {
          const f = CanvasRenderingContext2D.prototype.fillText, L = [];
          CanvasRenderingContext2D.prototype.fillText = function (s, ...r) { if (/^\\d+[.,]\\d\\d m$/.test(s)) L.push(s); return f.call(this, s, ...r); };
          try { plPintar(); } finally { CanvasRenderingContext2D.prototype.fillText = f; }
          return L.length;
        };
        return 1;
      })()`);
      ok((await J("__lonN()")) === 4, "con todo a la vista: las 4 longitudes");
      await clic("#editor [data-edlon]");
      ok(
        await J(
          "DSU.lon === false && __lonN() === 0 && document.querySelector('#editor [data-edlon]').getAttribute('aria-pressed') === 'false' && dsLonVer(__lon.t1)"
        ),
        "LONGITUDES: ninguna en la pantalla (en las láminas siguen)"
      );
      await clic("#editor [data-edlon]");
      await clic("#editor [data-edlonm]");
      ok(
        await J("!$('edLon').hidden && $('edLon').querySelectorAll('[data-lonc]:not(button)').length === 2"),
        "▾: la ventanita con los sistemas y los dos circuitos"
      );
      await ev(
        "(() => { const c = $('edLon').querySelector('[data-lons=alu]'); c.checked = false; c.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()"
      );
      ok(
        await J("__lonN() === 3 && document.querySelector('#editor [data-edlon]').classList.contains('ed-parcial')"),
        "sin alumbrado: se oculta la de C-1; la de C-1 y C-2 sigue (tiene tomacorrientes)"
      );
      await ev(
        "(() => { const c = $('edLon').querySelector('[data-lons=alu]'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); const k = $('edLon').querySelector('[data-lonc$=\"|C-2\"]'); k.checked = false; k.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()"
      );
      ok((await J("__lonN()")) === 3, "sin C-2: se oculta la suya; la que lleva C-1 y C-2 sigue");
      await clic('#edLon [data-lonc="-"]');
      ok((await J("__lonN()")) === 1, "Ninguno: solo la del alimentador");
      await clic('#edLon [data-lonc="*"]');
      ok((await J("__lonN()")) === 4, "Todos: las 4");
      // Clic derecho en la tubería de C-1: ocultar las de su circuito
      await ev("DS_SEL.clear(); DS_SEL.add(__lon.t1.id); dsLonMenuAccion('lonocu'); 1");
      ok(
        await J(
          "DS_LON_CIR.size === 1 && __lonN() === 3 && !dsLonVer((DS_PANT = true, __lon.t1)) && ((DS_PANT = false), true)"
        ),
        "clic derecho: se ocultan las longitudes de C-1"
      );
      await ev(
        "DSU.lon = true; DSU.lonSis = []; DS_LON_CIR.clear(); dsGuardarPref(); dsLonBoton(); $('edLon').hidden = true; DS_SEL.clear(); delete window.__lon; delete window.__lonN; 1"
      );
    }
  );
};
