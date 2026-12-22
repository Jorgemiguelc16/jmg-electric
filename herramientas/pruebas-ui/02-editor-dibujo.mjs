/* Pruebas de la interfaz · Editor de diseño: plano, selección, símbolos, tuberías, tableros, biblioteca y menú del clic derecho.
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
  prueba("Editor de diseño: plano, capas, plantas, deshacer, autoguardado, descartar y guardado", async ok => {
    await ejemplo("uni");
    await abrirPlano();
    ok(await ev("!$('editor').hidden && document.body.classList.contains('ed-on')"), "el editor ocupa la pantalla");
    ok(await ev("EPL.f === 1 && EPL.de === 'cotas'"), "unidad: metros según las cotas (la cabecera dice mm)");
    // Autoguardado: el plano pasa solo al proyecto medio segundo después del último cambio
    await esperar(800);
    ok(
      await ev("!!PLANO && PLANO.nombre === 'plano-prueba.dxf' && /Guardado/.test($('edSucio').textContent)"),
      "el plano se guarda solo en el proyecto («✓ Guardado en el proyecto»)"
    );
    ok(await ev("['OCULTA', 'CONGELADA'].every(c => EPL.ocultas.includes(c))"), "capas apagada y congelada ocultas");
    // Capas en su ventana (Administrador de capas)
    await clic('#editor [data-pl="capas"]');
    ok(
      (await ev("document.querySelectorAll('#caTabla tr[data-caa]').length")) === 8,
      "8 capas de la arquitectura en la ventana"
    );
    const hist0 = await ev("HIST.length");
    await clic('#caTabla tr[data-caa="EJES"] input[data-caf="vis"]');
    ok(await ev("EPL.ocultas.includes('EJES')"), "ocultar la capa EJES");
    await clic('[data-ca="cerrar"]');
    await ctrlZ();
    ok(await ev("!EPL.ocultas.includes('EJES')"), "Ctrl+Z deshace en el editor");
    await esperar(800);
    ok(
      (await ev("HIST.length")) === hist0 && (await ev("!PLANO.ocultas.includes('EJES')")),
      "el deshacer del proyecto no se toca y el proyecto sigue al editor"
    );
    // La pantalla de ingreso puede volver cuando Firebase responde sin sesión (en las pruebas no hay cuenta)
    await ev("document.body.classList.remove('sin-acceso'); $('acceso').hidden = true; 1");
    await clic('#editor [data-pl="planta"]');
    await clicPlano(OX - 0.5, OY - 0.5, 0);
    await clicPlano(OX + 10.5, OY + 8.5, 0);
    const propuesto = await ev(
      "[$('plCmdV').value, PLH.h, $('plCmdIn').hidden, PLH.pts && PLH.pts.length].join(' | ')"
    );
    ok(/^1er piso \|/.test(propuesto), `nombre propuesto para la planta (${propuesto})`);
    await clic("#plCmdOk");
    ok(await ev("EPL.plantas.length === 1 && EPL.plantas[0].n === '1er piso'"), "planta encuadrada");
    await esperar(800);
    ok(await ev("PLANO && PLANO.plantas.length === 1"), "la planta se guarda sola en el proyecto");
    // Volver al proyecto y abrir de nuevo: lo de esta sesión queda; un cambio y «Descartar cambios» lo deshace
    await clic('[data-ed="aceptar"]');
    await ev("edAbrir(false); 1");
    for (let i = 0; i < 40 && !(await ev("!!PL_MOD")); i++) await esperar(100);
    await clic('#editor [data-pl="capas"]');
    await clic('#caTabla tr[data-caa="EJES"] input[data-caf="vis"]');
    await clic('[data-ca="cerrar"]');
    await esperar(800);
    ok(await ev("PLANO.ocultas.includes('EJES')"), "el cambio llega solo al proyecto");
    await clic('[data-ed="cancelar"]');
    ok(await ev("!$('cfmDlg').hidden"), "Descartar cambios pide confirmación");
    await clic("#cfmSi");
    ok(
      await ev("$('editor').hidden && !PLANO.ocultas.includes('EJES') && PLANO.plantas.length === 1"),
      "descartar: el proyecto vuelve a como estaba al abrir el editor"
    );
    ok(
      /plano-prueba\.dxf/.test(await ev("$('plInfo').textContent")),
      "la pestaña Diseño muestra el plano del proyecto"
    );
    // El proyecto guardado vuelve a abrir el plano desde la base de datos del navegador
    await ev(
      "(() => { const o = JSON.parse(JSON.stringify(estado())); PL_MOD = null; PL_SHA = null; aplicar(o); edAbrir(false); })()"
    );
    for (let i = 0; i < 40 && !(await ev("!!PL_MOD")); i++) await esperar(100);
    ok(await ev("!!PL_MOD && EPL.plantas.length === 1"), "el plano se vuelve a leer del navegador con sus plantas");
    await clic('[data-ed="aceptar"]');
    ok(await ev("$('editor').hidden"), "«Volver al proyecto» cierra el editor");
  });

  prueba("Editor de diseño: selección, distancia con enganche, recorrido, objetos y escala", async ok => {
    await ejemplo("uni");
    await abrirPlano();
    // Un clic en el muro (sin herramienta) lo selecciona y muestra sus propiedades
    await clicPlano(OX + 10, OY + 3, 0);
    const pr = await ev("$('edPropC').textContent");
    ok(
      /Polilínea/.test(pr) && /36\.00 m/.test(pr) && /80\.00 m²/.test(pr),
      `muro: polilínea de 36.00 m y 80.00 m² (${pr.slice(0, 90)})`
    );
    await tecla("Escape", "Escape", 27);
    ok(/Plano de arquitectura/.test(await ev("$('edPropC').textContent")), "Esc suelta la selección");
    await clic('#editor [data-pl="dist"]');
    await clicPlano(OX, OY);
    await clicPlano(OX + 10, OY);
    ok(/^Distancia 10\.00 m/.test(await orden()), `distancia entre esquinas enganchadas: 10.00 m (${await orden()})`);
    await clic('#editor [data-pl="rec"]');
    await clicPlano(OX, OY);
    await clicPlano(OX + 10, OY);
    await clicPlano(OX + 10, OY + 8);
    await tecla("Enter", "Enter", 13);
    await esperar(80);
    ok(/^Recorrido 18\.00 m · 2 tramos/.test(await orden()), `recorrido de dos tramos: 18.00 m (${await orden()})`);
    await clic('#editor [data-pl="obj"]');
    await clicPlano(OX + 2, OY + 1, 0);
    ok(/^1 objeto · 5\.14 m/.test(await orden()), `tubería con curva: 5.14 m (${await orden()})`);
    await clic('#editor [data-pl="escala"]');
    await clicPlano(OX, OY);
    await clicPlano(OX + 10, OY);
    ok((await ev("$('plCmdV').value")) === "10.00", "la medida en el dibujo se propone como medida real");
    await poner("#plCmdV", "20");
    await clic("#plCmdOk");
    ok(await ev("EPL.f === 2 && EPL.de === 'manual'"), "escala comprobada: 1 unidad = 2 m");
    await ctrlZ();
    ok(await ev("EPL.f === 1"), "Ctrl+Z vuelve a la escala anterior");
    await clic('[data-ed="aceptar"]');
    ok(await ev("$('editor').hidden && PLANO.f === 1"), "Aceptar pasa el plano al proyecto");
  });

  prueba("Editor de diseño: símbolos DGE, enganche, mover, girar, borrar, tuberías, capas y guardado", async ok => {
    await ejemplo("uni");
    await abrirPlano();
    ok(
      await ev("EPL.dis && EPL.dis.capas.length === 15 && !EPL.dis.els.length"),
      "diseño nuevo con sus 15 capas (con las de áreas y seguridad)"
    );
    // Una luminaria en el centro de la sala y un tomacorriente que se encaja en el muro
    await clic('#editor [data-pl="col:luz"]');
    await clicPlano(OX + 1.5, OY + 6, 0);
    await clic('#editor [data-pl="col:toma"]');
    await clicPlano(OX + 0.06, OY + 4.06, 0);
    await teclaE("Escape", "Escape", 27);
    const els = await J("EPL.dis.els.map(e => [e.k, e.x, e.y, e.capa])");
    ok(
      els.length === 2 && els[0][0] === "luz" && Math.abs(els[0][1] - OX - 1.5) < 0.03 && els[0][3] === "E-ALUMBRADO",
      `luminaria (DGE 09-93-51) en la capa E-ALUMBRADO (${JSON.stringify(els[0])})`
    );
    // Encajado en el muro: su círculo toca el muro (x = 0) y las líneas de llegada miran hacia la sala
    const ext = await ev("DS_BB.toma[2] * dsU()");
    ok(
      els[1] &&
        Math.abs(els[1][1] - OX - ext) < 1e-6 &&
        Math.abs(els[1][2] - OY - 4.06) < 0.02 &&
        els[1][3] === "E-TOMACORRIENTES",
      `tomacorriente encajado en el muro (${JSON.stringify(els[1] && [els[1][1] - OX, els[1][2] - OY])})`
    );
    ok((await ev("EPL.dis.els[1].r")) === 180, "girado según el muro: las líneas hacia la sala");
    // Uno con la forma anterior (líneas contra el muro): la revisión lo avisa y «Voltear» lo deja como el nuevo
    ok(await ev("dsTomasAlReves().length === 0"), "el encajado no se toma como volteado");
    const bien = await J("[EPL.dis.els[1].x, EPL.dis.els[1].y, EPL.dis.els[1].r]");
    await ev(`(() => {
      const el = EPL.dis.els[1];
      DS_CAT.toma.m = "izq";
      Object.assign(el, dsApoyar("toma", [${OX}, el.y], -1, 0));
      DS_CAT.toma.m = "der";
      edCambio();
      revAbrir();
    })()`);
    ok(
      await ev("dsTomasAlReves().length === 1 && !!document.querySelector('#revLista [data-revv]')"),
      "la revisión avisa del tomacorriente con las líneas contra el muro, con «Voltear»"
    );
    await clic("#revLista [data-revv]");
    const volt = await J("[EPL.dis.els[1].x, EPL.dis.els[1].y, EPL.dis.els[1].r]");
    ok(
      volt.every((v, i) => Math.abs(v - bien[i]) < 1e-6) && (await ev("dsTomasAlReves().length === 0")),
      `«Voltear» lo deja con el círculo en el muro, en el mismo punto (${JSON.stringify(volt)})`
    );
    await ev("revCerrar(); 1");
    ok(/Salida de alumbrado en techo/.test(await ev("$('dsResumen').textContent")), "el resumen cuenta lo colocado");
    // Mover la luminaria arrastrándola, girarla con R, deshacer y borrarla con Supr
    await arrastrarPlano([OX + 1.5, OY + 6], [OX + 2.5, OY + 6.5]);
    const lum = await J("EPL.dis.els[0]");
    ok(
      Math.abs(lum.x - OX - 2.5) < 0.05 && Math.abs(lum.y - OY - 6.5) < 0.05,
      `arrastrar mueve la luminaria (${lum.x - OX}, ${lum.y - OY})`
    );
    await teclaE("r", "KeyR", 82);
    ok((await ev("EPL.dis.els[0].r")) === 90, "R la gira 90°");
    await ctrlZ();
    ok((await ev("EPL.dis.els[0].r")) === 0, "Ctrl+Z deshace el giro");
    await teclaE("Delete", "Delete", 46);
    ok(
      (await ev("EPL.dis.els.length")) === 1 && (await ev("EPL.dis.els[0].k")) === "toma",
      "Supr borra lo seleccionado"
    );
    // Tubería por piso de dos tramos rectos
    await poner("#dsTrazo", "recto");
    await clic('#editor [data-pl="tubP"]');
    await clicPlano(OX, OY);
    await clicPlano(OX + 10, OY);
    await clicPlano(OX + 10, OY + 8);
    await teclaE("Enter", "Enter", 13);
    const tub = await J("EPL.dis.els.find(e => e.t === 'tub')");
    ok(
      tub && tub.modo === "piso" && tub.pts.length === 6 && tub.capa === "E-TUBERIAS-PISO",
      "tubería por piso de dos tramos"
    );
    ok(/Tubería en piso\s*18\.00 m/.test(await ev("$('dsResumen').textContent")), "el resumen suma 18.00 m de tubería");
    await teclaE("Escape", "Escape", 27);
    // Marco de selección de derecha a izquierda (captura) sobre todo el dibujo
    await arrastrarPlano([OX + 9, OY + 5], [OX - 0.3, OY + 3]);
    ok((await ev("DS_SEL.size")) === 2, "el marco de captura selecciona los dos elementos");
    await teclaE("Escape", "Escape", 27);
    // Administrador de capas: capa nueva, actual y una línea en ella; capa oculta no se selecciona
    await clic('#editor [data-pl="capas"]');
    ok(await ev("!$('capasDlg').hidden"), "el botón Capas abre su ventana");
    await clic('[data-ca="nueva"]');
    await poner("#caTabla tr.sel input[data-caf='n']", "E-PRUEBA");
    await clic('[data-ca="actual"]');
    ok(await ev("EPL.dis.actual === 'E-PRUEBA'"), "capa nueva renombrada y actual");
    await clic('#caTabla tr[data-cad="E-TOMACORRIENTES"] input[data-caf="vis"]');
    ok(await ev("dsCapa('E-TOMACORRIENTES').vis === false"), "ocultar la capa E-TOMACORRIENTES");
    await clic('[data-ca="cerrar"]');
    ok((await ev(`dsHit(${OX}, ${OY + 4}, 0.1)`)) === null, "lo de una capa oculta no se selecciona");
    await clic('#editor [data-pl="lin"]');
    await clicPlano(OX + 1, OY + 1, 0);
    await clicPlano(OX + 4, OY + 1, 0);
    ok(await ev("EPL.dis.els.some(e => e.t === 'lin' && e.capa === 'E-PRUEBA')"), "la línea va a la capa actual");
    // Aplicar: el diseño pasa al proyecto y vuelve igual al abrirlo de nuevo
    await clic('[data-ed="aceptar"]');
    const n = await ev("PLANO.dis.els.length");
    await ev("(() => { const o = JSON.parse(JSON.stringify(estado())); aplicar(o); })()");
    ok(n === 3 && (await ev("PLANO.dis.els.length")) === 3, "el diseño se guarda y se vuelve a abrir con el proyecto");
    ok(/3 elementos del diseño/.test(await ev("$('plInfo').textContent")), "la pestaña Diseño cuenta los elementos");
  });

  prueba("Editor de diseño: tuberías curvas, pinzamientos, cotas, directriz y longitud escrita", async ok => {
    await ejemplo("uni");
    await abrirPlano();
    // Tubería curva de 2 m de cuerda: arco de 45°, longitud 2 / (2 sen 22.5°) × π/4 = 2.052 m
    await poner("#dsTrazo", "curvo");
    await clic('#editor [data-pl="tubT"]');
    await clicPlano(OX + 1.2, OY + 6, 0);
    await clicPlano(OX + 3.2, OY + 6, 0);
    await teclaE("Enter", "Enter", 13);
    const L = await ev("dsLargo(EPL.dis.els[0])");
    ok(Math.abs(L - 2.0523) < 0.002, `tramo curvo: longitud del arco 2.052 m (${L.toFixed(4)})`);
    ok((await ev("EPL.dis.els[0].capa")) === "E-TUBERIAS-TECHO", "en la capa E-TUBERIAS-TECHO");
    ok(/2\.05 m/.test(await ev("$('dsResumen').textContent")), "el resumen suma la longitud del arco");
    await teclaE("Escape", "Escape", 27);
    // Pinzamiento: mover el vértice final 1 m hacia arriba
    await clicPlano(OX + 2.2, OY + 6 + (await ev("dsTramos(EPL.dis.els[0])[0].m[1] - " + (OY + 6))), 0);
    ok((await ev("DS_SEL.size")) === 1, "clic en la tubería la selecciona");
    await arrastrarPlano([OX + 3.2, OY + 6], [OX + 3.2, OY + 7]);
    const p = await J("EPL.dis.els[0].pts");
    ok(
      Math.abs(p[3] - OY - 7) < 0.05 && Math.abs(p[1] - OY - 6) < 1e-6,
      "arrastrar el vértice lo mueve sin mover el otro"
    );
    await poner('#edPropC [data-dsp="modo"]', "piso");
    ok(
      await ev("EPL.dis.els[0].modo === 'piso' && EPL.dis.els[0].capa === 'E-TUBERIAS-PISO'"),
      "pasar a piso cambia su capa"
    );
    await clic('#edPropC [data-dsa="recto"]');
    ok(await ev("!EPL.dis.els[0].b"), "Enderezar deja los tramos rectos");
    await teclaE("Escape", "Escape", 27);
    // Cota alineada del muro inferior: 10.00 m
    await clic('#editor [data-pl="cotA"]');
    await clicPlano(OX, OY);
    await clicPlano(OX + 10, OY);
    await clicPlano(OX + 5, OY - 0.7, 0);
    const c = await J("EPL.dis.els.find(e => e.t === 'cot')");
    ok(
      c &&
        c.capa === "E-COTAS" &&
        Math.abs((await ev("dsCotaGeo(EPL.dis.els.find(e => e.t === 'cot')).med")) - 10) < 1e-9,
      "cota de 10.00 m en E-COTAS"
    );
    ok(c && Math.abs(c.o + 0.7) < 0.05, "línea de cota desplazada 0.70 m");
    // Directriz con texto
    await clic('#editor [data-pl="dir"]');
    await clicPlano(OX + 2, OY + 2, 0);
    await clicPlano(OX + 3, OY + 3, 0);
    await poner("#plCmdV", "C-1");
    await clic("#plCmdOk");
    ok(
      await ev("EPL.dis.els.some(e => e.t === 'dir' && e.s === 'C-1' && e.capa === 'E-CIRCUITOS')"),
      "directriz con texto en E-CIRCUITOS"
    );
    await teclaE("Escape", "Escape", 27);
    // Línea con longitud escrita: 3 m hacia la derecha
    await clic('#editor [data-pl="lin"]');
    await clicPlano(OX + 1, OY + 1.5, 0);
    await moverPlano(OX + 2.5, OY + 1.5);
    await cdp("Input.dispatchKeyEvent", {
      type: "keyDown",
      key: "3",
      code: "Digit3",
      windowsVirtualKeyCode: 51,
      text: "3"
    });
    await esperar(60);
    ok(
      !(await ev("$('plCmdIn').hidden")) && (await ev("$('plCmdV').value")) === "3",
      "escribir un número pide la longitud"
    );
    await teclaE("Enter", "Enter", 13);
    const l = await J("EPL.dis.els.filter(e => e.t === 'lin').pop()");
    ok(
      l && Math.abs(l.pts[2] - l.pts[0] - 3) < 1e-9 && Math.abs(l.pts[3] - l.pts[1]) < 1e-9,
      "línea de 3.00 m exactos"
    );
    await teclaE("Escape", "Escape", 27);
    // Aplicar y volver a abrir: se conservan las curvas, la cota y la directriz
    await clic('[data-ed="aceptar"]');
    await ev("(() => { const o = JSON.parse(JSON.stringify(estado())); aplicar(o); })()");
    ok(
      await ev(
        "PLANO.dis.els.some(e => e.t === 'cot') && PLANO.dis.els.some(e => e.t === 'dir') && PLANO.dis.etq === 'total'"
      ),
      "cota, directriz y longitudes se guardan"
    );
  });

  prueba("Editor de diseño: tablero con circuitos (doble clic) y tubería desde su salida", async ok => {
    await ejemplo("uni");
    await abrirPlano();
    // Tablero encajado en el muro superior: se llama TG
    await clic('#editor [data-pl="col:tab"]');
    await clicPlano(OX + 3, OY + 7.9, 0);
    await teclaE("Escape", "Escape", 27);
    const tab = await J("EPL.dis.els.find(e => e.k === 'tab')");
    ok(tab && tab.nom === "TG" && tab.r === 180, `tablero TG encajado en el muro (${tab && tab.r}°)`);
    // Doble clic: ventana con nombre y número de circuitos
    const [X, Y] = await J(
      `(() => { const [X, Y] = plAPant(${tab.x}, ${tab.y}), r = plBase.getBoundingClientRect(); return [r.left + (X * r.width) / plBase.width, r.top + (Y * r.height) / plBase.height]; })()`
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
    await esperar(150);
    ok(await ev("!$('tabDlg').hidden"), "doble clic en el tablero abre su ventana");
    await poner("#taN", "8");
    ok((await ev("$('taLista').querySelectorAll('input').length")) === 8, "la lista muestra C-1 a C-8");
    await poner("#taLista input", "Alumbrado sala");
    await clic('[data-ta="ok"]');
    ok(
      await ev(
        "EPL.dis.els.find(e => e.k === 'tab').nc === 8 && EPL.dis.els.find(e => e.k === 'tab').cd[0] === 'Alumbrado sala'"
      ),
      "8 circuitos y su descripción"
    );
    const sal = await J("dsSalidasTab(EPL.dis.els.find(e => e.k === 'tab')).map(o => [o.n, o.p[0], o.p[1]])");
    ok(sal.length === 8 && sal[0][1] < sal[7][1], "salidas C-1 a C-8 de izquierda a derecha");
    // Tubería que empieza en la salida C-3: toma ese circuito
    await clic('#editor [data-pl="tubT"]');
    await clicPlano(sal[2][1], sal[2][2], 0);
    await clicPlano(OX + 1.5, OY + 6, 0);
    await teclaE("Enter", "Enter", 13);
    const tub = await J("EPL.dis.els.find(e => e.t === 'tub')");
    ok(tub && tub.cir === "C-3" && tub.tab === tab.id, `la tubería es del circuito C-3 del TG (${tub && tub.cir})`);
    await clic('[data-ed="aceptar"]');
    await ev("(() => { const o = JSON.parse(JSON.stringify(estado())); aplicar(o); })()");
    ok(
      await ev(
        "PLANO.dis.els.find(e => e.k === 'tab').nc === 8 && PLANO.dis.els.find(e => e.t === 'tub').cir === 'C-3'"
      ),
      "se guarda con el proyecto"
    );
  });

  prueba(
    "Editor de diseño: biblioteca, giro libre, letra movible, color y Ctrl+X en el diseño y la arquitectura",
    async ok => {
      await ejemplo("uni");
      await abrirPlano();
      // Biblioteca de símbolos (tecla B): buscador por nombre o código de la norma
      await teclaE("b", "KeyB", 66);
      await esperar(80);
      ok(await ev("!$('bibDlg').hidden"), "la tecla B abre la biblioteca de símbolos");
      ok(
        await ev("$('biRejilla').querySelectorAll('[data-bik]').length === Object.keys(DS_CAT).length"),
        "la biblioteca muestra todos los símbolos"
      );
      await poner("#biBusca", "caja de paso");
      ok(
        (await ev("$('biRejilla').querySelector('[data-bik]').dataset.bik")) === "caja",
        "buscar «caja de paso» encuentra la caja (09-93-08)"
      );
      await poner("#biBusca", "09-93-17");
      await ev("$('biBusca').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))");
      ok(
        await ev("$('bibDlg').hidden && PLH.h === 'col:toma'"),
        "Enter elige el primero: el tomacorriente queda listo"
      );
      ok(await ev("biRecientes()[0] === 'toma'"), "queda entre los usados hace poco");
      // Sin encajar en el muro: el tomacorriente se coloca suelto en el ambiente
      await ev("DSU.alinear = false; 1");
      await clicPlano(OX + 3.3, OY + 4.1, 0);
      await teclaE("Escape", "Escape", 27);
      await ev("DSU.alinear = true; 1");
      const t = await J("EPL.dis.els.find(e => e.k === 'toma')");
      ok(t && !t.r, "tomacorriente colocado");
      // Giro libre con su pinzamiento redondo
      await clicPlano(t.x, t.y, 0);
      const g = await J(`dsAgarres(EPL.dis.els.find(e => e.id === '${t.id}')).find(a => a.t === 'giro')`);
      ok(!!g, "el símbolo seleccionado tiene pinzamiento de giro");
      const a = ((37 + 90) * Math.PI) / 180;
      await arrastrarPlano([g.x, g.y], [t.x + 0.6 * Math.cos(a), t.y + 0.6 * Math.sin(a)]);
      const r1 = await ev(`EPL.dis.els.find(e => e.id === '${t.id}').r`);
      ok(Math.abs(r1 - 37) < 0.6, `giro libre a 37° (${r1}°)`);
      await poner('#edPropC [data-dsp="r"]', "12.5");
      ok((await ev(`EPL.dis.els.find(e => e.id === '${t.id}').r`)) === 12.5, "rotación escrita con decimales: 12.5°");
      // La letra T se mueve con su pinzamiento y vuelve a su lugar
      const l = await J(`dsAgarres(EPL.dis.els.find(e => e.id === '${t.id}')).find(a => a.t === 'letra')`);
      ok(!!l, "la letra del tipo tiene pinzamiento");
      await arrastrarPlano([l.x, l.y], [l.x + 0.25, l.y + 0.1]);
      ok(await ev(`!!EPL.dis.els.find(e => e.id === '${t.id}').dt`), "la letra se corrió");
      await clic('#edPropC [data-dsa="letra0"]');
      ok(await ev(`!EPL.dis.els.find(e => e.id === '${t.id}').dt`), "«Letra a su lugar» la devuelve");
      // Color propio y «Por capa»
      await poner('#edPropC [data-dsp="col"]', "#ff0000");
      ok((await ev(`EPL.dis.els.find(e => e.id === '${t.id}').col`)) === "#ff0000", "color propio del elemento");
      await clic('#edPropC [data-dsa="colcapa"]');
      ok(await ev(`!EPL.dis.els.find(e => e.id === '${t.id}').col`), "«Por capa» vuelve al color de la capa");
      // Ctrl+X corta lo del diseño y Ctrl+V lo pega
      await teclaE("x", "KeyX", 88, 2);
      ok(
        await ev(`!EPL.dis.els.some(e => e.id === '${t.id}') && DS_PORTA.length === 1`),
        "Ctrl+X corta el tomacorriente"
      );
      await teclaE("v", "KeyV", 86, 2);
      ok(await ev("EPL.dis.els.some(e => e.k === 'toma')"), "Ctrl+V lo pega");
      await teclaE("Escape", "Escape", 27);
      // Arquitectura: un clic elige el muro y Supr lo borra (se oculta: el archivo no cambia)
      await clicPlano(OX + 10, OY + 3, 0);
      ok((await ev("PL_ASEL.size")) === 1, "clic en el muro: elegido");
      await teclaE("Delete", "Delete", 46);
      ok(
        await ev("EPL.borr && EPL.borr.length === 1 && plObjeto(" + (OX + 10) + ", " + (OY + 3) + ", 0.05) < 0"),
        "Supr borra el muro de la vista"
      );
      await ctrlZ();
      ok(
        await ev("!(EPL.borr && EPL.borr.length) && plObjeto(" + (OX + 10) + ", " + (OY + 3) + ", 0.05) >= 0"),
        "Ctrl+Z lo devuelve"
      );
      // Marco sobre todo el plano y Ctrl+X: borra la arquitectura y el diseño juntos, en un solo paso
      await arrastrarPlano([OX - 1, OY - 1], [OX + 11, OY + 9]);
      const na = await ev("PL_ASEL.size");
      ok(na > 3 && (await ev("DS_SEL.size")) > 0, `el marco elige objetos de la arquitectura (${na}) y del diseño`);
      await teclaE("x", "KeyX", 88, 2);
      ok((await ev("EPL.borr.length")) === na && (await ev("PL_ASEL.size")) === 0, "Ctrl+X los borra");
      await esperar(800);
      ok((await ev("PLANO.borr.length")) === na, "los borrados se guardan con el proyecto");
      await clic("#edPropC [data-pl-rest]");
      ok(await ev("!EPL.borr && plObjeto(" + (OX + 10) + ", " + (OY + 3) + ", 0.05) >= 0"), "«Restaurar los borrados»");
      // Paneles: ancho con el borde (doble clic: el de siempre), cerrar con × y volver a abrir
      const w0 = await ev("$('plLado').offsetWidth"),
        sp = await J(
          "(() => { const r = document.querySelector('[data-esp=\"izq\"]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + 200]; })()"
        );
      await raton("mousePressed", sp[0], sp[1]);
      for (let i = 1; i <= 5; i++) await raton("mouseMoved", sp[0] + i * 20, sp[1]);
      await raton("mouseReleased", sp[0] + 100, sp[1]);
      await esperar(80);
      const w1 = await ev("$('plLado').offsetWidth");
      ok(w1 > w0 + 40, `el panel izquierdo se ensancha arrastrando su borde (${w0} → ${w1} px)`);
      ok(/"w":\d+/.test(await ev("localStorage.getItem('jmg-electric-editor-paneles')")), "el ancho se recuerda");
      await clic('[data-edx="der"]');
      ok(await ev("$('edProp').hidden"), "× cierra el panel de propiedades");
      await clic('#editor [data-pl="props"]');
      ok(await ev("!$('edProp').hidden"), "Vista › Propiedades lo vuelve a abrir");
      await dobleClic('[data-esp="izq"]');
      ok((await ev("$('plLado').style.width")) === "", "doble clic en el borde: el ancho de siempre");
      await ev("localStorage.removeItem('jmg-electric-editor-paneles'); 1");
      await clic('[data-ed="aceptar"]');
    }
  );

  prueba("Editor de diseño: menú del clic derecho, paso de giro, color por tipo y plano atenuado", async ok => {
    await ejemplo("uni");
    await abrirPlano();
    await ev(
      `(() => { ['toma', 'toma1'].forEach((k, i) => dsAgregar({ t: 'sim', k, x: ${OX} + 2 + i * 1.5, y: ${OY} + 4, r: 0, capa: DS_SIS[DS_CAT[k].s].capa })); edCambio(); })()`
    );
    ok(
      await ev("dsColorEl(dsD().els[0], dsCapaDe(dsD().els[0])) !== dsColorEl(dsD().els[1], dsCapaDe(dsD().els[1]))"),
      "con color por tipo, dos tomacorrientes distintos tienen colores distintos"
    );
    // Clic derecho sobre el tomacorriente: lo elige y abre el menú
    const [X, Y] = await J(
      `(() => { const [X, Y] = plAPant(${OX + 2}, ${OY + 4}), r = plBase.getBoundingClientRect(); return [r.left + (X * r.width) / plBase.width, r.top + (Y * r.height) / plBase.height]; })()`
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
    ok(await ev("!$('edMenu').hidden && DS_SEL.size === 1"), "el clic derecho elige el símbolo y abre el menú");
    await clic('#edMenu [data-edm="g180"]');
    ok((await ev("dsSel()[0].r")) === 180 && (await ev("$('edMenu').hidden")), "Girar 180° desde el menú");
    // Paso de giro de 45°: la tecla R gira 45°
    await poner("#dsGiro", "45");
    await teclaE("r", "KeyR", 82);
    ok((await ev("dsSel()[0].r")) === 225, "con paso de 45°, R gira 45°");
    await poner("#dsGiro", "0");
    // Plano atenuado: la ventana de selección toma solo el diseño; un clic donde no hay diseño elige la arquitectura
    await teclaE("Escape", "Escape", 27);
    await clic("#plTenue");
    await ev(`plMarcoArq(${OX} - 1, ${OY} - 1, ${OX} + 11, ${OY} + 9, false, false); 1`);
    ok((await ev("PL_ASEL.size")) === 0, "con el plano atenuado, la ventana de selección no toma la arquitectura");
    await clicPlano(OX + 10, OY + 3, 0);
    ok((await ev("PL_ASEL.size")) === 1, "con el plano atenuado, un clic en el muro lo elige (para borrarlo)");
    await teclaE("Escape", "Escape", 27);
    await clic("#plTenue");
    await clicPlano(OX + 10, OY + 3, 0);
    ok((await ev("PL_ASEL.size")) === 1, "sin atenuar, también se elige");
    await clic('[data-ed="aceptar"]');
  });
};
