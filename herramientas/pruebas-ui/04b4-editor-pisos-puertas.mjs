/* Pruebas de la interfaz · Editor de diseño: alinear pisos, noche y mapa de iluminancia, puertas y ventanas.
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
          "T3.G.ref && !!document.querySelector('#p3Rib [data-p3c=col]') && /línea naranja/.test($('edPropC').textContent)"
        ),
        "con los puntos base, la columna de referencia y su casilla"
      );
      await clic("#p3Rib [data-p3c=col]");
      ok(
        await J("!P3.col && !/línea naranja/.test($('edPropC').textContent)"),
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
        await J("!$('abDlg').hidden && $('abLista').querySelectorAll('[data-abtipo]').length === 10"),
        "la ventana muestra los 10 tipos"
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
      // Clic en la marca (encima del borde del área): la elige, con su ficha en Propiedades y sus cuadraditos
      const [cx, cy] = await J("[(EPL.abs[0].x0 + EPL.abs[0].x1) / 2, (EPL.abs[0].y0 + EPL.abs[0].y1) / 2]");
      await clicPlano(cx, cy, 0);
      await esperar(100);
      ok(
        await J(
          "$('abDlg').hidden && AB.sel === EPL.abs[0].id && abElegida() === EPL.abs[0] && !!$('edPropC').querySelector('[data-abp=w]') && /Arrástrela/.test($('edPropC').textContent)"
        ),
        "clic en la marca: la elige, con su ficha en Propiedades (antes que el área)"
      );
      const ab0 = await J("JSON.stringify(EPL.abs[0])");
      // El cuadradito del extremo: cambia el ancho a lo largo, con el otro extremo fijo
      await arrastrarPlano([OX + 2.5 * u, OY], [OX + 3.1 * u, OY + 0.25 * u]);
      const w1 = await J(
        "(() => { const o = EPL.abs[0], v = " +
          ab0 +
          "; return [o.x0 === v.x0 && o.y0 === v.y0, Math.abs(o.y1 - o.y0) < 1e-9, +abAncho(o).toFixed(3)]; })()"
      );
      ok(w1[0] && w1[1] && w1[2] > 1.7, `el cuadradito del extremo cambia el ancho a lo largo (${w1[2]} m)`);
      await ctrlZ();
      await esperar(80);
      ok(await J("JSON.stringify(EPL.abs[0]) === JSON.stringify(" + ab0 + ")"), "Ctrl+Z: vuelve a su ancho");
      // Arrastrar la marca: se mueve entera, con el mismo ancho
      await ev("abElegir(EPL.abs[0].id); 1");
      await arrastrarPlano([OX + 1.75 * u, OY], [OX + 2.15 * u, OY + 0.02 * u]);
      const mv = await J(
        "(() => { const o = EPL.abs[0]; return [+((o.x0 + o.x1) / 2 - " +
          OX +
          ").toFixed(4), +abAncho(o).toFixed(3)]; })()"
      );
      ok(
        Math.abs(mv[0] - 2.15 * u) < 0.03 * u && Math.abs(mv[1] - 1.5) < 0.001,
        `arrastrar la marca la mueve con el mismo ancho (${JSON.stringify(mv)})`
      );
      ok(
        await J("/ancho 1[.,]50/.test($('edPropC').innerHTML) || !!$('edPropC').querySelector('[data-abp=w]')"),
        "su ficha sigue en Propiedades"
      );
      await ctrlZ();
      await esperar(80);
      ok(await J("JSON.stringify(EPL.abs[0]) === JSON.stringify(" + ab0 + ")"), "Ctrl+Z: vuelve a su lugar");
      // Encima de otra: al soltar vuelve a donde estaba
      ok(
        await J(
          "(() => { const o = EPL.abs[0], q = EPL.abs[1], v = JSON.stringify(o), ag = abArrastre(o, 'cuerpo', [(o.x0 + o.x1) / 2, (o.y0 + o.y1) / 2]); ag.mov = true; abAgarreMover(ag, [(q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2], true); o.x0 = q.x0; o.y0 = q.y0; o.x1 = q.x1; o.y1 = q.y1; abAgarreSoltar(ag); return JSON.stringify(o) === v; })()"
        ),
        "encima de otra: al soltar vuelve a donde estaba"
      );
      // Supr la borra (Ctrl+Z la devuelve) y Esc la suelta
      await ev("abElegir(EPL.abs[0].id); 1");
      await teclaE("Delete", "Delete", 46);
      await esperar(80);
      ok(await J("EPL.abs.length === 1 && !AB.sel"), "Supr: borra la elegida");
      await ctrlZ();
      await esperar(80);
      ok(
        await J("EPL.abs.length === 2 && JSON.stringify(EPL.abs[0]) === JSON.stringify(" + ab0 + ")"),
        "Ctrl+Z: vuelve"
      );
      await ev("abElegir(EPL.abs[0].id); 1");
      await teclaE("Escape", "Escape", 27);
      await esperar(60);
      ok(await J("!AB.sel && !$('edPropC').querySelector('[data-abp]')"), "Esc: la suelta");
      // Doble clic en la marca: la ventana con todas sus medidas, y se cambia el ancho
      {
        const [X, Y] = await J(
          `(() => { const [X, Y] = plAPant(${cx}, ${cy}), r = plBase.getBoundingClientRect(); return [r.left + (X * r.width) / plBase.width, r.top + (Y * r.height) / plBase.height]; })()`
        );
        for (const n of [1, 2]) {
          await cdp("Input.dispatchMouseEvent", {
            type: "mousePressed",
            x: X,
            y: Y,
            button: "left",
            buttons: 1,
            clickCount: n
          });
          await cdp("Input.dispatchMouseEvent", {
            type: "mouseReleased",
            x: X,
            y: Y,
            button: "left",
            buttons: 0,
            clickCount: n
          });
        }
        await esperar(120);
      }
      ok(
        await J("!$('abDlg').hidden && AB.sel === EPL.abs[0].id && /Elegida/.test($('abLista').textContent)"),
        "doble clic en la marca: su ventana, con ella elegida"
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
    "Puertas y ventanas: encima de la puerta, muro (dintel), vidrio (sobreluz) o nada, por abertura y por tipo; sin muro a los lados, el muro de encima",
    async ok => {
      await ejemplo("uni");
      await abrirPlano();
      await ev(
        "document.body.classList.remove('sin-acceso'); $('acceso').hidden = true; Object.assign(P3, { sel: 'todo', pared: 'solida', luz: 'dia', muros: 'dib' }); 1"
      );
      // Lejos de lo que dejan las otras pruebas: un ambiente con su muro de abajo dibujado, una puerta en él y otra
      // suelta (sin muro)
      const ids = await J(`(() => {
        const X = ${OX} + 800, Y = ${OY}, u = 1 / EPL.f;
        EPL.plantas = [{ n: "Piso enc", x0: X - u, y0: Y - u, x1: X + 9 * u, y1: Y + 9 * u, bx: X, by: Y }];
        EPL.abs = [];
        delete EPL.abC;
        dsAgregar({ t: "lin", c: true, capa: "E-AREAS", pts: [X, Y, X + 5 * u, Y, X + 5 * u, Y + 4 * u, X, Y + 4 * u], ar: { tp: "tech", n: "Sala enc", amb: "sala" } });
        EPL.m3 = [{ t: "+", x0: X, y0: Y, x1: X + 5 * u, y1: Y, e: 0.15 }];
        const a = abNueva("p1", [X + 1 * u, Y], [X + 1.9 * u, Y]),
          b = abNueva("p1", [X + 2 * u, Y + 6 * u], [X + 2.9 * u, Y + 6 * u]);
        edCambio();
        return JSON.stringify([a.id, b.id]);
      })()`);
      const [ia, ib] = JSON.parse(ids),
        calc0 = await J("JSON.stringify(dsD())");
      // Lo que hay encima de una puerta en el 3D: piezas de muro y de vidrio sobre su centro, por encima de 2.10 m
      const encima = id => `(() => {
        const A = P3_G.abVan[${JSON.stringify(id)}], c = [A.o[0] + A.d[0] * A.L / 2 + A.n[0] * A.w / 2, A.o[1] + A.d[1] * A.L / 2 + A.n[1] * A.w / 2];
        const sobre = P3_G.muros.filter(m => m.z0 > A.zb + A.z1 + 0.1 && m.z1 >= A.zb + A.z1 - 0.01 && dentroP(m.P, c[0], c[1]));
        return { muro: A.muro, enc: A.enc, m: sobre.filter(m => !m.v).length, v: sobre.filter(m => m.v).length };
      })()`;
      await clic('#editor [data-ed3d="3d"]');
      await esperar(900);
      let r = await J(`JSON.stringify([${encima(ia)}, ${encima(ib)}])`);
      let [a, b] = JSON.parse(r);
      ok(a.muro && a.enc === "muro" && a.m === 1 && a.v === 0, "en el muro dibujado: su dintel hasta arriba " + r);
      ok(!b.muro && b.m === 1 && b.v === 0, "sin muro a los lados: el muro de encima, ya no vacío " + r);
      // En la ventana: la abertura elegida, Encima: Vidrio
      await ev(`p3Modo(false); abAbrir(${JSON.stringify(ia)}, "puertas"); 1`);
      await esperar(300);
      ok(await J("!!$('abLista').querySelector('select[data-abf=enc]')"), "la ficha de la abertura tiene «Encima»");
      await ev(
        "(() => { const s = $('abLista').querySelector('select[data-abf=enc]'); s.value = 'vidrio'; s.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()"
      );
      ok(
        await J(
          `EPL.abs.find(o => o.id === ${JSON.stringify(ia)}).enc === "vidrio" && /propio/.test($('abLista').querySelector('select[data-abf=enc]').closest('label').textContent)`
        ),
        "Vidrio: se guarda en la abertura (propio)"
      );
      // Por tipo: la puerta suelta sigue al tipo; el alzado del tipo dibuja la sobreluz
      await ev(
        "(() => { const s = $('abLista').querySelector('select[data-abc=\"p1|enc\"]'); s.value = 'nada'; s.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()"
      );
      ok(
        await J(
          `EPL.abC.p1.enc === "nada" && abEnc(EPL.abs.find(o => o.id === ${JSON.stringify(ib)})) === "nada" && abEnc(EPL.abs.find(o => o.id === ${JSON.stringify(ia)})) === "vidrio"`
        ),
        "Encima del tipo: la sigue la que no tiene el suyo"
      );
      // Al abrir el proyecto se conserva (validar.js) y lo raro se descarta
      r = await J(`(() => {
        const v = planoValido({ ...JSON.parse(JSON.stringify(EPL)), sha: "a".repeat(40), abs: [...EPL.abs, { id: "raro", t: "p1", x0: 0, y0: 0, x1: 1, y1: 0, enc: "ladrillo" }], abC: { p1: { enc: "nada" }, p2: { enc: "x" } } });
        return JSON.stringify({ a: v.abs.find(o => o.id === ${JSON.stringify(ia)}).enc, raro: v.abs.find(o => o.id === "raro").enc || null, c1: v.abC.p1.enc, c2: v.abC.p2.enc || null });
      })()`);
      ok(r === '{"a":"vidrio","raro":null,"c1":"nada","c2":null}', "al abrir se conserva y lo raro se descarta " + r);
      await ev("abCerrar(); 1");
      await clic('#editor [data-ed3d="3d"]');
      await esperar(900);
      r = await J(`JSON.stringify([${encima(ia)}, ${encima(ib)}])`);
      [a, b] = JSON.parse(r);
      ok(
        a.enc === "vidrio" && a.m === 0 && a.v === 1,
        "Vidrio en el 3D: el vano abierto hasta arriba con su sobreluz " + r
      );
      ok(b.enc === "nada" && b.m === 0 && b.v === 0, "Nada: abierto hasta arriba " + r);
      ok((await J("JSON.stringify(dsD())")) === calc0, "el diseño eléctrico no cambia");
      await ev("p3Modo(false); EPL.abs = []; EPL.m3 = []; delete EPL.abC; EPL.plantas = []; edCambio(); 1");
    }
  );

  prueba(
    "Puertas: metálica y vano sin puerta, material de la hoja (madera, metálica, vidrio), voltear la hoja y bisagra al otro lado, en 2D y en el 3D",
    async ok => {
      await ejemplo("uni");
      await abrirPlano();
      await ev(
        "document.body.classList.remove('sin-acceso'); $('acceso').hidden = true; Object.assign(P3, { sel: 'todo', pared: 'solida', luz: 'dia', muros: 'dib' }); 1"
      );
      const ids = await J(`(() => {
        const X = ${OX} + 1200, Y = ${OY}, u = 1 / EPL.f;
        EPL.plantas = [{ n: "Piso hojas", x0: X - u, y0: Y - u, x1: X + 9 * u, y1: Y + 9 * u, bx: X, by: Y }];
        EPL.abs = [];
        dsAgregar({ t: "lin", c: true, capa: "E-AREAS", pts: [X, Y, X + 6 * u, Y, X + 6 * u, Y + 4 * u, X, Y + 4 * u], ar: { tp: "tech", n: "Sala hojas", amb: "sala" } });
        EPL.m3 = [{ t: "+", x0: X, y0: Y, x1: X + 6 * u, y1: Y, e: 0.15 }];
        const a = abNueva("p1", [X + 1 * u, Y], [X + 1.9 * u, Y]),
          b = abNueva("pm", [X + 2.5 * u, Y], [X + 3.4 * u, Y]),
          c = abNueva("p0", [X + 4 * u, Y], [X + 4.9 * u, Y]);
        edCambio();
        return JSON.stringify([a.id, b.id, c.id]);
      })()`);
      const [ia, ib, ic] = JSON.parse(ids),
        calc0 = await J("JSON.stringify(dsD())"),
        van = id => `P3_G.abVan[${JSON.stringify(id)}]`;
      await clic('#editor [data-ed3d="3d"]');
      await esperar(900);
      const r0 = await J(
        `(() => { const a = ${van(ia)}, b = ${van(ib)}, c = ${van(ic)}; return { a: [a.mat || "madera", a.n[1]], b: b.mat, c: !!c && c.t }; })()`
      );
      ok(
        r0.a[0] === "madera" && r0.b === "metal" && r0.c === "p0",
        "la metálica, de acero; el vano sin puerta, abierto " + JSON.stringify(r0)
      );
      // En la ventana: hoja de vidrio, voltearla y la bisagra al otro lado
      await ev(`p3Modo(false); abAbrir(${JSON.stringify(ia)}, "puertas"); 1`);
      await esperar(300);
      await ev(
        "(() => { const s = $('abLista').querySelector('select[data-abf=mat]'); s.value = 'vidrio'; s.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()"
      );
      await clic('#abDlg [data-abf="voltear"]');
      await clic('#abDlg [data-abf="bisagra"]');
      const o = await J(
        `(() => { const o = EPL.abs.find(q => q.id === ${JSON.stringify(ia)}); return { mat: o.mat, s: o.s, bi: o.bi }; })()`
      );
      ok(
        o.mat === "vidrio" && o.s === -1 && o.bi === 1,
        "hoja de vidrio, volteada y con la bisagra al otro lado " + JSON.stringify(o)
      );
      ok(
        await J(
          "!!$('abLista').querySelector('[data-abtipo=\"p0\"]') && !!$('abLista').querySelector('[data-abtipo=\"pm\"]')"
        ),
        "la lista de tipos tiene la puerta metálica y el vano sin puerta"
      );
      await ev("abCerrar(); 1");
      await clic('#editor [data-ed3d="3d"]');
      await esperar(900);
      const r1 = await J(`(() => { const a = ${van(ia)}; return { mat: a.mat, bi: a.bi, n: a.n[1] }; })()`);
      ok(
        r1.mat === "vidrio" && r1.bi === 1 && Math.sign(r1.n) === -Math.sign(r0.a[1]),
        "en el 3D: de vidrio, la bisagra al otro lado y abre hacia el otro lado " + JSON.stringify([r0.a, r1])
      );
      // Al abrir se conserva (validar.js) y lo raro se descarta
      const v = await J(`(() => {
        const v = planoValido({ ...JSON.parse(JSON.stringify(EPL)), sha: "b".repeat(40), abs: [...EPL.abs, { id: "raro2", t: "p1", x0: 0, y0: 0, x1: 1, y1: 0, mat: "oro", bi: 7 }] });
        const a = v.abs.find(q => q.id === ${JSON.stringify(ia)}), r = v.abs.find(q => q.id === "raro2");
        return [a.mat, a.bi, a.s, r.mat || null, r.bi || null];
      })()`);
      ok(
        JSON.stringify(v) === '["vidrio",1,-1,null,null]',
        "al abrir se conserva y lo raro se descarta " + JSON.stringify(v)
      );
      ok((await J("JSON.stringify(dsD())")) === calc0, "el diseño eléctrico no cambia");
      await ev("p3Modo(false); EPL.abs = []; EPL.m3 = []; EPL.plantas = []; edCambio(); 1");
    }
  );
};
