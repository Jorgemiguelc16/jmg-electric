/* Pruebas de la interfaz · Editor de diseño: láminas, cinta, plantas, montantes y bloques.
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
  prueba("Editor de diseño: lámina PDF, DXF del diseño en coordenadas reales y circuito en las salidas", async ok => {
    await ejemplo("uni");
    await abrirPlano();
    await ev(
      `(() => { dsAgregar({ t: 'sim', k: 'luz', x: ${OX} + 3, y: ${OY} + 5, r: 0, capa: 'E-ALUMBRADO', cir: 'C-1' });
      dsAgregar({ t: 'sim', k: 'toma', x: ${OX} + 2, y: ${OY} + 4, r: 0, capa: 'E-TOMACORRIENTES', cir: 'C-2' });
      dsAgregar({ t: 'tub', pts: [${OX} + 1, ${OY} + 1, ${OX} + 5, ${OY} + 1], modo: 'techo', capa: 'E-TUBERIAS-TECHO', cond: { f: 1, n: 1, t: true } });
      EPL.plantas = [{ n: '1er piso', x0: ${OX} - 0.5, y0: ${OY} - 0.5, x1: ${OX} + 10.5, y1: ${OY} + 8.5 }]; edCambio(); })()`
    );
    await clic('#editor [data-tab-e="salida"]');
    await clic('#editor [data-pl="lamina"]');
    await esperar(150);
    ok(
      await ev("!$('lamDlg').hidden && $('laZona').value === 'planta:0'"),
      "la lámina se abre con la planta encuadrada"
    );
    const svg = await ev("$('laPrev').innerHTML");
    ok(
      /LEYENDA/.test(svg) && /ESCALA 1:50/.test(svg) && /NOTAS/.test(svg) && /IE-01/.test(svg),
      "lámina con leyenda, escala, notas y rótulo"
    );
    ok((await ev("$('laAviso').hidden")) === true, "la planta entra en A3 a 1:50");
    await poner("#laTam", "A4");
    await poner("#laEsc", "25");
    ok(
      /no entra/.test(await ev("$('laAviso').textContent")) &&
        (await ev("dsD().escala")) === 50 &&
        (await ev("dsD().lams[0].esc")) === 25,
      "en A4 a 1:25 avisa que no entra"
    );
    await poner("#laEsc", "50");
    await poner("#laNum", "IE-04");
    ok(
      (await ev("dsD().lams[0].num")) === "IE-04" && /IE-04/.test(await ev("$('laPrev').innerHTML")),
      "número de lámina"
    );
    // Papel y escala automáticos: 1:50 en el papel más chico donde entra; rótulo con firma, especialidad y escala
    await poner("#laTam", "auto");
    await poner("#laEsc", "auto");
    const au = await J("(r => ({ tam: r.tam, esc: r.esc, svg: r.svg }))(laSvg())");
    ok(
      au.esc === 50 &&
        ["A3", "A2", "A1"].includes(au.tam) &&
        (await ev("$('laTam').selectedOptions[0].textContent")).includes(`Automático: ${au.tam}`) &&
        (await ev("$('laEsc').selectedOptions[0].textContent")).includes("1:50") &&
        (await ev("dsD().lams[0].tam === 'auto' && dsD().lams[0].esc === undefined")),
      `papel y escala automáticos (${au.tam} a 1:${au.esc})`
    );
    ok(
      /FIRMA Y SELLO/.test(au.svg) && /ESPECIALIDAD/.test(au.svg) && /PLANTA 1ER PISO/.test(au.svg),
      "rótulo con firma y sello, especialidad, y el nombre de la planta bajo el dibujo"
    );
    // Los símbolos miden lo mismo en el papel a otra escala (la leyenda también)
    const tx = await J(
      "(dsD().nsal = true, [50, 100].map(e => Math.max(0, ...[...new DOMParser().parseFromString(laSvg({ ...laOp(), esc: e }).svg, 'image/svg+xml').querySelectorAll('text')].filter(t => t.textContent === 'C-1').map(t => +t.getAttribute('font-size')))).concat(dsD().nsal = false).slice(0, 2))"
    );
    ok(
      tx[0] > 0 && Math.abs(tx[0] - tx[1]) < 0.05,
      `el rótulo del circuito mide lo mismo a 1:50 y a 1:100 (${tx.join(" y ")})`
    );
    // Una lámina por planta: la planta con diseño que ninguna muestra recibe la suya (IE-05, automática)
    const pp = await J(
      `(() => { EPL.plantas.push({ n: '2do piso', x0: ${OX} + 11.5, y0: ${OY} - 0.5, x1: ${OX} + 22.5, y1: ${OY} + 8.5 });
      const e = dsAgregar({ t: 'sim', k: 'luz', x: ${OX} + 15, y: ${OY} + 4, r: 0, capa: 'E-ALUMBRADO' });
      lamPorPlanta(); const r = dsD().lams.map(l => [l.num, l.zona, l.tam]); const n2 = (lamPorPlanta(), dsD().lams.length);
      dsD().lams.pop(); dsD().els = dsD().els.filter(x => x !== e); EPL.plantas.pop(); dsD().lamI = 0; edCambio(); lamCargar(); return { r, n2 }; })()`
    );
    ok(
      JSON.stringify(pp.r[1]) === JSON.stringify(["IE-05", "planta:1", "auto"]) && pp.r.length === 2 && pp.n2 === 2,
      `una lámina por planta (${JSON.stringify(pp.r)}), sin repetirla la segunda vez`
    );
    // Papel fijo que obliga a una escala menor que 1:75 (láminas de versiones anteriores): va en el papel automático
    const pf = await J(
      "(r => ({ tam: r.tam, esc: r.esc, aviso: r.aviso, auto: LA_ESC_AUTO.join() }))(laSvg({ ...laOp(0), tam: 'A4', esc: undefined }))"
    );
    ok(
      pf.tam !== "A4" && pf.esc === 50 && /elija también la escala/.test(pf.aviso) && /^50,75,100/.test(pf.auto),
      `papel fijo que obliga a una escala chica: va en el automático (${pf.tam} 1:${pf.esc})`
    );
    // Una zona que no entra en A1 a 1:75 sigue completa (a la escala que entra) y se puede dividir en láminas iguales (IE-01, IE-01A…), en A1 a 1:75, con su
    // línea de corte y el número de la que sigue; a 1:100 elegida a mano, el aviso de la EM.010
    const pt = await J(
      `(() => { const op = { ...laOp(0), zona: 'rect', rect: [${OX}, ${OY}, ${OX} + 120 / EPL.f, ${OY} + 12 / EPL.f], num: 'IE-01' },
      ps = laPartes(op), r0 = laSvg(op), a = r0.aviso, entero = r0.esc > 75 && !/no entra/.test(a), s0 = laSvg({ ...ps[0], _i: 0, _n: ps.length }, ps),
      a100 = laSvg({ ...laOp(0), esc: 100 }).aviso;
      return { entero, n: ps.length, nums: ps.map(p => p.num), esc: [...new Set(ps.map(p => laSvg(p, ps).esc))], tam: [...new Set(ps.map(p => laSvg(p, ps).tam))],
        corte: s0.svg.includes('CONTINÚA EN LA LÁMINA IE-01A'), parte: laVistaTit(ps[1]), aviso: /divídala en [0-9]+ láminas/.test(a), a100: /EM[.]010/.test(a100) }; })()`
    );
    ok(
      pt.entero &&
        pt.n >= 2 &&
        pt.nums[0] === "IE-01" &&
        pt.nums[1] === "IE-01A" &&
        pt.esc.join() === "75" &&
        pt.tam.join() === "A1" &&
        pt.corte &&
        / · PARTE 2 DE /.test(pt.parte) &&
        pt.aviso &&
        pt.a100,
      `planta que no entra en A1 a 1:75: ${pt.n} láminas (${pt.nums.join(", ")}), línea de corte y aviso EM.010 (${JSON.stringify(pt)})`
    );
    // El recorte es la planta, no toda el área de dibujo (a escala chica no se ve lo de al lado)
    const rc = await J(
      `(() => { const op = { ...laOp(0), esc: 100 }, r = laSvg(op), m = /<clipPath[^>]*><rect x="[^"]*" y="[^"]*" width="([^"]*)"/.exec(r.svg), z = laZona(op); return [m[1] / LA_PX, (z[2] - z[0]) * EPL.f * 10]; })()`
    );
    ok(
      Math.abs(rc[0] - rc[1]) < 0.5,
      `el recorte de la lámina es la planta (${rc.map(v => v.toFixed(1)).join(" y ")} mm)`
    );
    // Impresión: la hoja cabe en su papel (medio milímetro menos), así no sale una página en blanco
    ok(
      await ev(
        "(() => { const p = window.print; window.print = () => {}; laImprimirYa(false); const h = $('printArea').innerHTML; setTimeout(() => { window.print = p; $('printArea').innerHTML = ''; document.body.classList.remove('printing'); if (typeof printTitulo === 'string' && printTitulo) document.title = printTitulo; }, 400); return /width:\\d+(\\.5)?mm;height:\\d+\\.5mm/.test(h); })()"
      ),
      "la lámina impresa cabe en una página"
    );
    await esperar(500);
    // Antes de imprimir, la guía «Guardar como PDF»; con «No volver a mostrar» y Continuar, imprime y no vuelve
    const gp =
      await J(`(() => { try { localStorage.removeItem("jmg-electric-guia-pdf"); } catch (e) {} let n = 0; const f = () => n++;
      guiaPdf(f); const vis = !$("cfmDlg").hidden; $("guiaPdfNo").checked = true; $("cfmDlg").querySelector('[data-cf="si"]').click();
      guiaPdf(f); const r = { vis, n, cerrado: $("cfmDlg").hidden, guardado: localStorage.getItem("jmg-electric-guia-pdf") };
      localStorage.removeItem("jmg-electric-guia-pdf"); return r; })()`);
    ok(
      gp.vis && gp.n === 2 && gp.cerrado && gp.guardado === "1",
      `guía «Guardar como PDF» antes de imprimir, con «No volver a mostrar» (${JSON.stringify(gp)})`
    );
    await clic('[data-la="cerrar"]');
    // DXF: se vuelve a leer con el lector de la plataforma, en las mismas coordenadas
    const r = await J(
      `(() => { const m = modeloDxf(new TextEncoder().encode(laDxf(false)).buffer); return { capas: Object.keys(m.capas), ext: m.ext, n: m.trazos.length }; })()`
    );
    ok(
      ["E-ALUMBRADO", "E-TOMACORRIENTES", "E-TUBERIAS-TECHO"].every(c => r.capas.includes(c)) &&
        Math.abs(r.ext[0] - (OX + 1)) < 0.1 &&
        Math.abs(r.ext[1] - (OY + 1)) < 0.1,
      `DXF con sus capas y coordenadas reales (${r.ext.map(v => v.toFixed(2)).join(", ")})`
    );
    const r2 = await J(
      `(() => { const m = modeloDxf(new TextEncoder().encode(laDxf(true)).buffer); return m.trazos.length; })()`
    );
    ok(r2 > r.n, "DXF con la arquitectura: más trazos");
    // Reglas de R12 que exige AutoCAD, también con una capa de nombre largo, con espacios y tildes, y un texto con salto
    const dx = await ev(
      `(() => { const D = dsD(); D.capas.push({ n: 'Capa del arquitecto ñandú con espacios y más de 31', col: '#336699', lt: 'cont', vis: true, bloq: false });
      const e = dsAgregar({ t: 'txt', x: ${OX} + 2, y: ${OY} + 2, ht: 0.2, s: 'Línea 1\\nLínea 2', capa: 'Capa del arquitecto ñandú con espacios y más de 31' });
      const t = laDxf(true); D.els = D.els.filter(x => x !== e); D.capas.pop(); dsIdxSucio(); return t; })()`
    );
    const pr = dxfR12Problemas(dx);
    ok(
      !pr.length && /\nCAPA_DEL_ARQUITECTO_NANDU_CON_E\r?\n/.test(dx) && /\$EXTMIN/.test(dx),
      `DXF del diseño con arquitectura válido para AutoCAD (R12) ${pr.join("; ")}`
    );
    // Con la arquitectura original: el archivo del arquitecto tal cual, con el diseño agregado en sus capas
    const og = JSON.parse(
      await ev(
        `plLeerArchivo(EPL.sha).then(a => { const o = laDxfOriginal(a.buf), d = b => Array.from(b, c => String.fromCharCode(c)).join(''), t0 = d(new Uint8Array(a.buf)), t1 = d(o), m0 = modeloDxf(a.buf), m1 = modeloDxf(o.buffer);
      const L0 = t0.split(/\\r?\\n/), L1 = t1.split(/\\r?\\n/); let j = 0; L1.forEach(l => { if (l === L0[j]) j++; });
      return JSON.stringify({ todo: j === L0.length, mas: m1.trazos.length > m0.trazos.length, capas: Object.keys(m1.capas).filter(c => c.startsWith('E-')).length, mismas: Object.keys(m0.capas).every(c => c in m1.capas) }); })`
      )
    );
    ok(
      og.todo && og.mas && og.capas >= 2 && og.mismas,
      `DXF con la arquitectura original: el archivo del arquitecto completo y en orden, más el diseño en sus capas (${JSON.stringify(og)})`
    );
    // Planos para AutoCAD con el plano: un DXF de AutoCAD 2013 «del arquitecto» (hecho con la base) con el diseño y un
    // unifilar al costado, a 1:50; con identificadores, la capa del arquitecto intacta y las letras en UTF-8
    const cpl = await ev(
      `(() => { const arq = dxfEnBase([["LINE", 8, "Muros 1er piso", 100, "AcDbLine", 10, "${OX}", 20, "${OY}", 30, "0.0", 11, "${OX + 10}", 21, "${OY}", 31, "0.0"]], { capas: [["Muros 1er piso", 7]], tipos: [], estilos: [], ext: [${OX}, ${OY}, ${OX + 10}, ${OY + 8}] });
      const o = laDxfCompleto(Array.from(new TextEncoder().encode(arq), b => String.fromCharCode(b)).join(""), { esc: 50, hojas: [{ svg: unifilar(LAST).svg, tit: "IE-02 · Diagrama unifilar · Señal", grupo: "planos" }], op: { colores: "jmg", lamina: "A3" } });
      return o ? laTextoDe(o.buffer) : ""; })()`
    );
    const cpr = dxf2013Problemas(cpl);
    ok(
      cpl &&
        !cpr.length &&
        /\nMuros 1er piso\r?\n/.test(cpl) &&
        /\nE-ALUMBRADO\r?\n/.test(cpl) &&
        /\nE-INDICE\r?\n/.test(cpl) &&
        /SeÃ±al/.test(cpl),
      `plano del arquitecto con el diseño y los diagramas a 1:50 en un solo DXF ${cpr.join("; ")}`
    );
    // Lo borrado de la arquitectura en la plataforma va a la capa JMG-ARQ-BORRADO (apagada y congelada), por su handle
    const ocu = await ev(
      `(() => { const arq = dxfEnBase([["LINE", 8, "Muros", 100, "AcDbLine", 10, "${OX}", 20, "${OY}", 30, "0.0", 11, "${OX + 10}", 21, "${OY}", 31, "0.0"]], { capas: [["Muros", 7]], tipos: [], estilos: [], ext: [${OX}, ${OY}, ${OX + 10}, ${OY + 8}] }),
        h = /ENTITIES[\\s\\S]*?\\n0\\r?\\nLINE\\r?\\n5\\r?\\n([0-9A-F]+)/.exec(arq)[1], b0 = EPL.borr, h0 = PL_MOD.hnd;
      EPL.borr = [999999]; PL_MOD.hnd = { 999999: h };
      const o = laDxfCompleto(arq, { esc: 50 }); EPL.borr = b0; PL_MOD.hnd = h0;
      return o ? laTextoDe(o.buffer) : ""; })()`
    );
    ok(
      !dxf2013Problemas(ocu).length &&
        /\n0\r?\nLINE\r?\n5\r?\n[0-9A-F]+\r?\n330\r?\n[0-9A-F]+\r?\n100\r?\nAcDbEntity\r?\n8\r?\nJMG-ARQ-BORRADO\r?\n/.test(
          ocu
        ) &&
        /\n2\r?\nJMG-ARQ-BORRADO\r?\n70\r?\n1\r?\n62\r?\n-8\r?\n/.test(ocu),
      "lo borrado de la arquitectura queda en la capa JMG-ARQ-BORRADO, apagada y congelada"
    );
    // Textos de la arquitectura: un clic en sus letras los elige (también con el plano atenuado) y se borran
    const btx = await J(
      `(() => { const t = PL_TX.find(x => x.s && x.h * PLV.s > 2); if (!t) return null; const ten = EPL.tenue, b0 = (EPL.borr || []).slice();
      EPL.tenue = true; const c = plCajaTexto(t); plSeleccionar([(c[0][0] + c[2][0]) / 2, (c[0][1] + c[2][1]) / 2], false);
      const elegido = PL_ASEL.has(t.e); edBorrar(false); const fuera = !PL_TX.some(x => x.e === t.e);
      EPL.borr = b0; EPL.tenue = ten; plPreparar(); edCambio(); return { s: t.s, elegido, fuera, vuelve: PL_TX.some(x => x.e === t.e) }; })()`
    );
    ok(
      btx && btx.elegido && btx.fuera && btx.vuelve,
      `un clic en un texto de la arquitectura lo elige y se borra (${JSON.stringify(btx)})`
    );
    // Circuito en las salidas
    await ev("(c => { c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); })($('dsNSal'))");
    ok((await ev("dsD().nsal")) === true, "circuito en las salidas");
    await clic('[data-ed="aceptar"]');
    await ev("(() => { const o = JSON.parse(JSON.stringify(estado())); aplicar(o); })()");
    ok(
      await ev("PLANO.dis.lams[0].num === 'IE-04' && PLANO.dis.nsal === true"),
      "la lámina y la opción se guardan con el proyecto"
    );
    // Expediente: la lámina de planta va primero y las de la plataforma se numeran después de ella
    const ex = JSON.parse(
      await ev(
        "laminasExpediente().then(L => JSON.stringify({ n: L.length, h: L.map(x => x.hoja), ex: expediente(LAST, 'formal', L), d: ROT_DESP, e: EPL }))"
      )
    );
    ok(
      ex.n === 1 &&
        ex.h[0] === "IE-04" &&
        /Lámina IE-04 · Escala 1:\d+ en A\d/.test(ex.ex) &&
        /Lámina IE-05 · Escala S\/E/.test(ex.ex) &&
        !/Los adjunta el proyectista/.test(ex.ex) &&
        ex.d === 0,
      "el expediente lleva la lámina de planta (IE-04) y el unifilar pasa a IE-05"
    );
    // La lámina del diseño sale con sus colores (sin el filtro gris del estilo formal, que la volvería imagen)
    const gris = readFileSync(join(raiz, "css", "expediente.css"), "utf8").match(/[^}]*\{\s*filter: grayscale/)[0];
    ok(
      (ex.ex.match(/class="ex-sec ex-plano[^"]*ex-dis"/g) || []).length === 1 && /:not\(\.ex-dis\)/.test(gris),
      "en el expediente formal, la lámina del diseño no pasa a grises (las de la plataforma sí)"
    );
    // Cuadro de circuitos: sin descripción propia, la de sus cargas (los interruptores no cuentan como carga)
    ok(
      (
        await J(`(() => { const a = k => ({ k });
        return [dpDescCir([a("luz"), a("int")], 1, 0, 0), dpDescCir([a("toma")], 0, 1, 0), dpDescCir([a("luz"), a("toma")], 1, 1, 0), dpDescCir([], 0, 0, 0)]; })()`)
      ).join("|") === "Alumbrado|Tomacorrientes|Alumbrado y tomacorrientes|—" &&
        (await J("dsFilasCua().filter(f => f.c).every(f => f.d)")),
      "el cuadro de circuitos describe cada circuito por sus cargas cuando no tiene descripción"
    );
    ok(
      /Metrado y presupuesto/.test(ex.ex) &&
        /Presupuesto referencial/.test(ex.ex) &&
        /Anexo A · Desarrollo del cálculo de cada circuito/.test(ex.ex) &&
        /Factores de corrección/.test(ex.ex) &&
        /Anexo C · Protocolo de pruebas/.test(ex.ex) &&
        /Anexo D · Documentos complementarios/.test(ex.ex),
      "el expediente lleva metrado y presupuesto, y los anexos (cálculo de cada circuito, protocolo y documentos)"
    );
    // Una planta con diseño que ninguna lámina muestra: el expediente le pone su lámina (IE-05) y el unifilar pasa a IE-06
    const ex2 = JSON.parse(
      await ev(
        `(() => { PLANO.plantas.push({ n: '2do piso', x0: ${OX} + 11.5, y0: ${OY} - 0.5, x1: ${OX} + 22.5, y1: ${OY} + 8.5 }); PLANO.dis.els.push({ id: 'dzz', t: 'sim', k: 'luz', x: ${OX} + 15, y: ${OY} + 4, r: 0, capa: 'E-ALUMBRADO' });
        return laminasExpediente().then(L => { const ex = expediente(LAST, 'formal', L); PLANO.plantas.pop(); PLANO.dis.els.pop(); return JSON.stringify({ h: L.map(x => x.hoja + ' ' + x.vista), ex }); }); })()`
      )
    );
    ok(
      JSON.stringify(ex2.h) === JSON.stringify(["IE-04 PLANTA 1ER PISO", "IE-05 PLANTA 2DO PISO"]) &&
        /Lámina IE-06 · Escala S\/E/.test(ex2.ex),
      `todas las plantas en el expediente: ${ex2.h.join(", ")}`
    );
    // Planos › AutoCAD: la lámina de planta en DXF de AutoCAD 2013, a su papel, con su rótulo, colores y letra Arial
    const pd = await ev("laminasExpediente().then(L => svgDxf(L[0].svg, { colores: 'jmg' }))"),
      ppr = dxf2013Problemas(pd);
    ok(
      !ppr.length && /\nAC1027\r?\n/.test(pd) && /\narial\.ttf\r?\n/.test(pd) && /\nE-ROTULO\r?\n/.test(pd),
      `lámina de planta en DXF de AutoCAD 2013 con letra Arial y rótulo ${ppr.join("; ")}`
    );
    ok(
      await ev(
        "dxfDialogo(true), (r => (dxfDialogo(false), r))(!!$('dxLista').querySelector('[data-dxk=\"plantas\"]'))"
      ),
      "Planos › AutoCAD ofrece las láminas de planta del diseño"
    );
  });

  prueba(
    "Editor de diseño: cinta fija y plegable, fondo, varias láminas, zona marcada y editor de símbolos",
    async ok => {
      await ejemplo("uni");
      await abrirPlano();
      // La cinta mide lo mismo en todas las pestañas
      const altos = await J(
        "[...document.querySelectorAll('#editor [data-tab-e]')].map(t => { t.click(); return document.querySelector('#editor .ed-ribbon').offsetHeight; })"
      );
      ok(new Set(altos).size === 1, `la cinta mide igual en todas las pestañas (${altos.join(", ")})`);
      await clic('#editor [data-tab-e="inicio"]');
      const h0 = await ev("plLienzo.offsetHeight");
      await clic("#editor [data-edplegar]");
      ok((await ev("plLienzo.offsetHeight")) > h0 + 50, "plegar la cinta da más espacio al plano");
      await clic('#editor [data-tab-e="vista"]');
      ok(!(await ev("DSU.cintaMin")), "un clic en una pestaña vuelve a mostrar la cinta");
      // Fondo cálido
      await poner("#dsCalido", "60");
      ok((await ev("PL_FONDO")) !== "#ffffff" && (await ev("DSU.calido")) === 60, "fondo cálido regulable");
      await clic('#editor [data-pl="fondo0"]');
      ok((await ev("PL_FONDO")) === "#ffffff", "Fondo blanco lo devuelve");
      // Varias láminas, zona marcada y capas por lámina
      await ev(
        `(() => { dsAgregar({ t: 'sim', k: 'luz', x: ${OX} + 3, y: ${OY} + 5, r: 0, capa: 'E-ALUMBRADO' }); dsAgregar({ t: 'sim', k: 'toma', x: ${OX} + 2, y: ${OY} + 4, r: 0, capa: 'E-TOMACORRIENTES' }); edCambio(); })()`
      );
      await ev("lamAbrir(); 1");
      await clic('[data-la="nueva"]');
      ok((await ev("dsD().lams.length")) === 2 && (await ev("$('laNum').value")) === "IE-02", "nueva lámina IE-02");
      await ev(
        "(c => { c.checked = false; c.dispatchEvent(new Event('change', { bubbles: true })); })(document.querySelector('#laCapas [data-lac=\"E-TOMACORRIENTES\"]'))"
      );
      ok(JSON.stringify(await J("dsD().lams[1].ocl")) === '["E-TOMACORRIENTES"]', "la IE-02 oculta los tomacorrientes");
      await clic('[data-la="marcar"]');
      ok((await ev("PLH.h")) === "lamzona" && (await ev("$('lamDlg').hidden")), "marcar la zona en el plano");
      await clicPlano(OX + 1, OY + 1, 0);
      await clicPlano(OX + 6, OY + 7, 0);
      await esperar(100);
      ok(
        (await ev("!$('lamDlg').hidden && $('laZona').value === 'rect'")) &&
          (await ev("dsD().lams[1].rect.length")) === 4,
        "la lámina vuelve con la zona marcada"
      );
      await clic('[data-la="cerrar"]');
      // Editor de símbolos: tomacorriente achurado y más grande (criterio del proyectista)
      await ev("siAbrir('toma'); 1");
      await poner("#siRel", "achurado");
      await poner("#siTam", "130");
      ok(
        JSON.stringify(await J("dsD().simb.toma")) === JSON.stringify({ rel: "achurado", tam: 1.3 }),
        "criterio: achurado al 130 %"
      );
      ok(/09-93-17 \*/.test(JSON.stringify(await J("dsFilasLey()"))), "la leyenda marca el símbolo con asterisco");
      await clic('[data-si="norma"]');
      ok(!(await ev("dsD().simb && dsD().simb.toma")), "Volver a la Norma DGE");
      await poner("#siRel", "solido");
      await clic('[data-si="cerrar"]');
      await clic('[data-ed="aceptar"]');
      await ev("(() => { const o = JSON.parse(JSON.stringify(estado())); aplicar(o); })()");
      ok(
        await ev("PLANO.dis.simb.toma.rel === 'solido' && PLANO.dis.lams.length === 2"),
        "criterio y láminas se guardan"
      );
    }
  );

  prueba("Editor de diseño: plantas y montantes, bloques, plantillas, ruta automática y versiones", async ok => {
    await ejemplo("uni");
    await abrirPlano();
    await ev(
      `(() => { EPL.plantas = [{ n: '1er piso', x0: ${OX}, y0: ${OY}, x1: ${OX} + 10, y1: ${OY} + 8 }, { n: '2do piso', x0: ${OX} + 20, y0: ${OY}, x1: ${OX} + 30, y1: ${OY} + 8 }];
      dsAgregar({ t: 'sim', k: 'tab', x: ${OX} + 3, y: ${OY} + 7.9, r: 180, capa: 'E-TABLEROS', nom: 'TG', nc: 4 });
      ['luz', 'luz', 'luz'].forEach((k, i) => dsAgregar({ t: 'sim', k, x: ${OX} + 2 + i * 2.5, y: ${OY} + 5, r: 0, capa: 'E-ALUMBRADO' }));
      dsAgregar({ t: 'sim', k: 'subida', x: ${OX} + 9, y: ${OY} + 1, r: 0, capa: 'E-CANALIZACION' }); edCambio(); })()`
    );
    // Ruta automática: tablero y tres luminarias
    await ev("DS_SEL.clear(); dsD().els.filter(e => e.k === 'tab' || e.k === 'luz').forEach(e => DS_SEL.add(e.id)); 1");
    await clic('#editor [data-pl="ruta"]');
    await esperar(80);
    await clic('#edMenu [data-edm="sal:0"]');
    const t = await J("dsD().els.filter(e => e.t === 'tub')");
    ok(
      t.length === 3 && t.every(x => x.cir === "C-1" && x.modo === "techo"),
      `ruta: 3 tuberías del C-1 en techo (${t.length})`
    );
    ok(await ev("dsSueltos().sims.filter(e => e.k === 'luz').length === 0"), "todas las luminarias quedan conectadas");
    // Plantas: copiar la primera luminaria al 2do piso; montante de la subida
    await ev("DS_SEL.clear(); DS_SEL.add(dsD().els.find(e => e.k === 'luz').id); dpCopiarAPlanta(); 1");
    await clic('#edMenu [data-edm="sal:1"]');
    ok(
      await ev(`dsD().els.some(e => e.k === 'luz' && Math.abs(e.x - (${OX} + 22)) < 1e-6)`),
      "copiada a la misma posición del 2do piso"
    );
    await ev("DS_SEL.clear(); DS_SEL.add(dsD().els.find(e => e.k === 'subida').id); dpMontante(); 1");
    await clic('#edMenu [data-edm="sal:1"]');
    const mb = await J("dsD().els.find(e => e.k === 'bajada')"),
      ms = await J("dsD().els.find(e => e.k === 'subida')");
    ok(
      mb && mb.mon === ms.id && ms.mon === mb.id && Math.abs(mb.x - (OX + 29)) < 1e-6,
      "montante: bajada en el 2do piso, enlazada"
    );
    await ev("DP_F = 1; dsResumen(); 1");
    ok(
      /Salida de alumbrado/.test(await ev("$('dsResumen').textContent")) &&
        !/Tablero/.test(await ev("$('dsResumen').textContent")),
      "resumen del 2do piso"
    );
    await ev("DP_F = -1; dsResumen(); 1");
    // Bloques: guardar dos luminarias y colocarlas
    await ev(
      "localStorage.removeItem(DP_BLQ); DS_SEL.clear(); dsD().els.filter(e => e.k === 'luz').slice(0, 2).forEach(e => DS_SEL.add(e.id)); dpGuardarBloque(); 1"
    );
    await poner("#plCmdV", "Dos luces");
    await clic("#plCmdOk");
    ok(
      (await ev("dpBloques()[0].n")) === "Dos luces" && (await ev("dpBloques()[0].els.length")) === 2,
      "bloque guardado en metros"
    );
    await ev("bibAbrir(); BI_GRUPO = 'blq'; bibRender(); 1");
    ok(/Dos luces/.test(await ev("$('biRejilla').textContent")), "aparece en Mis bloques");
    await clic('#biRejilla [data-blq="0"]');
    ok((await ev("PLH.h")) === "blq", "herramienta para colocar el bloque");
    await ev("plAjustar(); 1");
    const n0 = await ev("dsD().els.length");
    await clicPlano(OX + 5, OY + 2, 0);
    ok((await ev("dsD().els.length")) === n0 + 2, "el bloque se coloca");
    await teclaE("Escape", "Escape", 27);
    // Versiones: guardar, cambiar y comparar
    await ev("verAbrir(); 1");
    await poner("#verNom", "Entrega 1");
    await clic("#verDlg [data-vg]");
    ok((await ev("EPL.vers.length")) === 1, "versión guardada");
    await ev(`dsAgregar({ t: 'sim', k: 'luz', x: ${OX} + 8, y: ${OY} + 3, r: 0, capa: 'E-ALUMBRADO' }); edCambio(); 1`);
    await clic('#verDlg [data-ver="c0"]');
    ok((await ev("DP_COMP && DP_COMP.add.size")) === 1, "comparar: 1 elemento agregado");
    await teclaE("Escape", "Escape", 27);
    ok((await ev("DP_COMP")) === null, "Esc deja de comparar");
    // Plantillas: aplicar la de vivienda y guardar una propia
    await ev("plaAbrir(); 1");
    await clic('#plaLista [data-pla="b0"]');
    ok(
      (await ev("dsD().lams.length")) === 2 && (await ev("dsD().lams[1].num")) === "IE-02",
      "plantilla Vivienda: IE-01 e IE-02"
    );
    await ev("localStorage.removeItem(DP_PLA); plaAbrir(); 1");
    await poner("#plaNom", "Mi estilo");
    await clic("#plaDlg [data-plg]");
    ok((await ev("dpPlantillas()[0].n")) === "Mi estilo", "plantilla propia guardada");
    await clic('[data-plc="cerrar"]');
    await clic('[data-ed="aceptar"]');
    await ev("(() => { const o = JSON.parse(JSON.stringify(estado())); aplicar(o); })()");
    ok(
      await ev("PLANO.vers.length === 1 && PLANO.dis.els.some(e => e.mon)"),
      "versiones y montantes se guardan con el proyecto"
    );
  });

  prueba("Editor de diseño: montante a varios pisos, prolongarlo y caja de paso cuadrada", async ok => {
    await ejemplo("uni");
    await abrirPlano();
    await ev(
      `(() => { EPL.plantas = [1, 2, 3].map(n => ({ n: n + (n === 2 ? 'do' : n === 1 ? 'er' : 'er') + ' piso', x0: ${OX} + 20 * (n - 1), y0: ${OY}, x1: ${OX} + 20 * (n - 1) + 10, y1: ${OY} + 8 }));
      dsAgregar({ t: 'sim', k: 'cajaCuad', x: ${OX} + 8, y: ${OY} + 1, r: 0, capa: 'E-CANALIZACION' });
      dsAgregar({ t: 'sim', k: 'subida', x: ${OX} + 9, y: ${OY} + 1, r: 0, capa: 'E-CANALIZACION' });
      dsAgregar({ t: 'sim', k: 'subida', x: ${OX} + 9, y: ${OY} + 3, r: 0, capa: 'E-CANALIZACION' }); edCambio(); return 1; })()`
    );
    ok(
      await ev("DS_CAT.cajaCuad && DS_CAT.cajaCuad.c === 'criterio' && plArt('cajaCuad')[1] === 'T'"),
      "caja de paso cuadrada en la biblioteca, como criterio del proyectista"
    );
    // Del 1er al 3er piso de una vez: atraviesa el 2do y baja en el 3ro
    await ev("DS_SEL.clear(); DS_SEL.add(dsD().els.filter(e => e.k === 'subida')[0].id); dpMontante(); 1");
    await clic('#edMenu [data-edm="sal:2"]');
    const m = await J(
      `(() => { const D = dsD().els, s = D.filter(e => e.k === 'subida')[0], a = D.find(e => e.id === s.mon), b = a && D.find(e => e.id === a.mon2); return { a: a && [a.k, dpPlantaEl(a), a.mon === s.id], b: b && [b.k, dpPlantaEl(b), b.mon === a.id] }; })()`
    );
    ok(
      JSON.stringify(m) === JSON.stringify({ a: ["atrav", 1, true], b: ["bajada", 2, true] }),
      `montante del 1er al 3er piso: atraviesa el 2do y baja en el 3ro (${JSON.stringify(m)})`
    );
    // Prolongar: un montante al 2do piso que después sigue al 3ro
    await ev("DS_SEL.clear(); DS_SEL.add(dsD().els.filter(e => e.k === 'subida')[1].id); dpMontante(); 1");
    await clic('#edMenu [data-edm="sal:1"]');
    const b2 = await ev("(() => { const s = dsD().els.filter(e => e.k === 'subida')[1]; return s.mon; })()");
    await ev(`DS_SEL.clear(); DS_SEL.add(${JSON.stringify(b2)}); 1`);
    await ev("dpMontante(); 1");
    await clic('#edMenu [data-edm="sal:2"]');
    const p = await J(
      `(() => { const D = dsD().els, a = D.find(e => e.id === ${JSON.stringify(b2)}), c = D.find(e => e.id === a.mon2); return { a: a.k, c: c && [c.k, dpPlantaEl(c), c.mon === a.id] }; })()`
    );
    ok(
      JSON.stringify(p) === JSON.stringify({ a: "atrav", c: ["bajada", 2, true] }),
      `prolongado: la bajada del 2do pasa a atravesar y baja en el 3ro (${JSON.stringify(p)})`
    );
    await clic('[data-ed="aceptar"]');
    await ev("(() => { const o = JSON.parse(JSON.stringify(estado())); aplicar(o); })()");
    ok(
      await ev("PLANO.dis.els.filter(e => e.mon2).length === 2"),
      "los enlaces del montante se guardan con el proyecto"
    );
  });
};
