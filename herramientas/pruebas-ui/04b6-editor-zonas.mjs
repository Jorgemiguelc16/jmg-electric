/* Pruebas de la interfaz · Editor de diseño: zonas especiales (ascensor, escalera y ducto) en el plano y en el 3D.
   Se cargan desde herramientas/pruebas-ui.mjs, en el orden del nombre del archivo; reciben los ayudantes comunes. */
export default ({ prueba, ev, J, esperar, clic, ejemplo, OX, OY, abrirPlano, clicPlano, ctrlZ }) => {
  prueba(
    "Zonas especiales: ascensor con dos esquinas, escalera y ducto; sus propiedades, al abrir el proyecto, deshacer y el 3D (hueco en las losas, puerta, cabina, peldaños)",
    async ok => {
      await ejemplo("uni");
      await abrirPlano();
      await ev(
        "document.body.classList.remove('sin-acceso'); $('acceso').hidden = true; Object.assign(P3, { sel: 'todo', pared: 'solida', luz: 'dia', muros: 'areas' }); 1"
      );
      // Un clic dentro de un ambiente del plano de prueba (4 × 8 m entre muros): la zona toma su contorno
      const c1 = await J(
        `(() => { znClic([${OX} + 8, ${OY} + 6], "areaEsc"); const e = dsD().els.filter(x => x.ar).pop(); const r = { m2: +dsM2(e).toFixed(1), amb: e.ar.amb, p: !!e.ar.p, n: e.ar.n, pend: PLH.pts.length }; DS_SEL.clear(); dsD().els.splice(dsD().els.indexOf(e), 1); edCambio(); return r; })()`
      );
      ok(
        c1.m2 > 31 && c1.m2 < 32 && c1.amb === "esc" && c1.p && c1.n === "Escalera" && c1.pend === 0,
        `con un clic adentro, la escalera toma el contorno del ambiente (${JSON.stringify(c1)})`
      );
      // Dos pisos lejos del plano, con su área del piso y un hall
      await ev(`(() => {
        const X1 = ${OX} + 400, X2 = ${OX} + 430, Y = ${OY}, u = 1 / EPL.f;
        EPL.plantas = [{ n: '1er piso', x0: X1 - u, y0: Y - u, x1: X1 + 11 * u, y1: Y + 9 * u, bx: X1, by: Y }, { n: '2do piso', x0: X2 - u, y0: Y - u, x1: X2 + 11 * u, y1: Y + 9 * u, bx: X2, by: Y }];
        const R = (X, x0, y0, x1, y1, ar) => dsAgregar({ t: 'lin', c: true, capa: 'E-AREAS', pts: [X + x0 * u, Y + y0 * u, X + x1 * u, Y + y0 * u, X + x1 * u, Y + y1 * u, X + x0 * u, Y + y1 * u], ar });
        [X1, X2].forEach((X, k) => {
          R(X, 0, 0, 10, 8, { tp: 'tech', n: 'Área zonas ' + (k + 1), piso: true });
          R(X, 3.2, 4.8, 10, 8, { tp: 'no', n: 'Hall zonas', amb: 'pas' });
        });
        window.__zn = { X1, X2, Y, u };
        edCambio(); plVer(X1 - u, Y - u, X1 + 11 * u, Y + 9 * u);
        return 1;
      })()`);
      // Ascensor: allí no hay un contorno cerrado del plano, así que va con dos esquinas
      await clic('#editor [data-pl="areaAsc"]');
      await esperar(100);
      const z = await J("window.__zn");
      await clicPlano(z.X1 + 3.4 * z.u, z.Y + 6 * z.u, 0);
      const pide = await J("PLH.pts.length === 1 && /Esquina opuesta/.test($('plCmdT').innerHTML)");
      await clicPlano(z.X1 + 5.2 * z.u, z.Y + 7.8 * z.u, 0);
      const a = await J(
        "(() => { const e = dsD().els.filter(x => x.ar && x.ar.zona === 'asc').pop(); return e ? { id: e.id, n: e.ar.n, tp: e.ar.tp, amb: e.ar.amb || '', m2: +dsM2(e).toFixed(2), piso: e.ar.piso } : null; })()"
      );
      ok(
        pide && a && a.n === "Ascensor" && a.tp === "no" && !a.amb && a.piso === false && a.m2 > 2.5 && a.m2 < 5,
        `el ascensor se marca con dos esquinas, sin tipo de ambiente y, dentro del área del piso, «No se cuenta» (${JSON.stringify({ pide, a })})`
      );
      await ev("plHerr(null); 1");
      // Propiedades: «Es Ascensor», hacia dónde da la puerta; el ducto y la escalera desde el panel
      await ev(`(() => { DS_SEL.clear(); DS_SEL.add(${JSON.stringify(a.id)}); edProps(); return 1; })()`);
      await esperar(150);
      const p = await J(
        "(() => { const c = $('edPropC'); const s = c.querySelector('[data-dsp=\"arzona\"]'), d = c.querySelector('[data-dsp=\"arsube\"]'); return { es: s && s.value, puerta: !!d, tipoAmb: !!c.querySelector('[data-dsa=\"ambtipo\"]') }; })()"
      );
      ok(
        p.es === "asc" && p.puerta && !p.tipoAmb,
        `en sus propiedades: «Es Ascensor», hacia dónde da la puerta y sin «Tipo de ambiente» (${JSON.stringify(p)})`
      );
      const r = await J(`(() => {
        const { X1, X2, Y, u } = window.__zn,
          R = (X, x0, y0, x1, y1) => dsAgregar({ t: 'lin', c: true, capa: 'E-AREAS', pts: [X + x0 * u, Y + y0 * u, X + x1 * u, Y + y0 * u, X + x1 * u, Y + y1 * u, X + x0 * u, Y + y1 * u], ar: { tp: 'no' } }),
          d = R(X1, 9.2, 7.2, 9.8, 7.8), e1 = R(X1, 0.2, 4.8, 3, 7.8), e2 = R(X2, 0.2, 4.8, 3, 7.8);
        znCambiar(d, 'arzona', 'duc');
        [e1, e2].forEach(e => znCambiar(e, 'arzona', 'esc'));
        znCambiar(e1, 'arch', '0.18');
        znCambiar(dsD().els.find(x => x.id === ${JSON.stringify(a.id)}), 'arsube', '270');
        edCambio();
        window.__zn.e1 = e1.id;
        const E = znEscalera(znPol(e1), e1.ar.sube, znEntrepiso(), znCh(e1), EPL.f || 1);
        // Al abrir el proyecto se conservan (validar.js) y lo raro se descarta
        const v = disValido(JSON.parse(JSON.stringify({ ...dsD(), els: [...dsD().els, { id: 'zraro', t: 'lin', c: true, capa: 'E-AREAS', pts: [0, 0, 1, 0, 1, 1], ar: { tp: 'no', zona: 'x', sube: 45, ch: 0.5 } }] })));
        const ve = id => v.els.find(x => x.id === id), raro = ve('zraro') || { ar: {} };
        return {
          duc: d.ar.zona, esc: e1.ar.amb, n: [d.ar.n, e1.ar.n], ch: e1.ar.ch, N: E.N, N0: Math.round(znEntrepiso() / 0.18), tipo: E.tipo,
          valAsc: ve(${JSON.stringify(a.id)}).ar, valEsc: ve(e1.id).ar.ch, raro: [raro.ar.zona, raro.ar.sube, raro.ar.ch],
          luces: ilCalc().areas.some(x => x.id === d.id || x.id === ${JSON.stringify(a.id)})
        };
      })()`);
      ok(
        r.duc === "duc" &&
          r.esc === "esc" &&
          r.n[0] === "Ducto" &&
          r.n[1] === "Escalera" &&
          r.ch === 0.18 &&
          r.N === r.N0 &&
          r.tipo === "U" &&
          r.valAsc.zona === "asc" &&
          r.valAsc.sube === 270 &&
          r.valEsc === 0.18 &&
          r.raro.every(x => x === null || x === undefined) &&
          !r.luces,
        `ducto y escalera (el ambiente «Escalera», en U con su contrahuella); al abrir se conservan y lo raro se descarta; el ascensor y el ducto no entran en el cálculo de iluminación (${JSON.stringify(r)})`
      );
      // Deshacer quita el último cambio
      const antes = await J("dsD().els.filter(x => x.ar && x.ar.zona).length");
      await ctrlZ();
      await esperar(150);
      const despues = await J("dsD().els.filter(x => x.ar && x.ar.zona).length");
      ok(antes === 2 && despues === 1, `Ctrl+Z deshace las zonas puestas (antes ${antes}, después ${despues})`);
      await clic("#edRedo");
      await esperar(150);
      // 3D: el ascensor marcado en el 1er piso atraviesa los dos; la escalera abre la losa del 2do piso
      await clic('#editor [data-ed3d="3d"]');
      await esperar(700);
      const g = await J(`(() => {
        const G = P3_G, v = Object.values(G.abVan || {}).filter(x => x.t === 'asc');
        return { huecas: G.losas.filter(l => l.H).length, losas: G.losas.length, puertas: v.length, normal: v.map(x => x.n.map(Math.round).join()),
          peld: (G.znS || []).filter(s => s.col === '#d3cdc3').length, cabina: (G.znS || []).some(s => s.col === '#c4cad0'), baranda: (G.znR || []).length,
          rot: G.rotulos.filter(x => x.s === 'atraviesa los pisos').length };
      })()`);
      ok(
        g.huecas === 1 &&
          g.puertas === 2 &&
          g.normal.every(x => x === "0,-1") &&
          g.cabina &&
          g.peld >= 2 * r.N0 &&
          g.baranda > 4 &&
          g.rot === 2,
        `3D: hueco en la losa del 2do piso, la puerta del ascensor hacia abajo en los dos pisos, cabina, peldaños y baranda (${JSON.stringify(g)})`
      );
      await ev("p3Modo(false); 1");
    }
  );
};
