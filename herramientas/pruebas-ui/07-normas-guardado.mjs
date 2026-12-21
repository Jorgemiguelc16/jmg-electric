/* Pruebas de la interfaz · Etiquetas, presupuesto, normas (tipo de cable, varilla), tema gris, Guardar y protección del trabajo.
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
  prueba("Editor de diseño: etiquetas de cada tubería y salida (propiedades y clic derecho)", async ok => {
    await ejemplo("uni");
    await abrirPlano();
    const ids = await J(`(() => {
    const D = dsD();
    D.etq = "total";
    delete D.cirt;
    delete D.nsal;
    const s = dsAgregar({ t: "sim", k: "toma", x: ${OX} + 2, y: ${OY} + 4, r: 0, capa: "E-TOMACORRIENTES", cir: "C-2" }),
      t = dsAgregar({ t: "tub", pts: [${OX} + 1, ${OY} + 1, ${OX} + 5, ${OY} + 1], modo: "techo", capa: "E-TUBERIAS-TECHO", cir: "C-2", dia: 20 });
    edCambio();
    return { s: s.id, t: t.id };
  })()`);
    const el = id => J(`dsD().els.find(e => e.id === "${id}")`);
    ok(
      (
        await J(
          `[dsEtqDe(dsD().els.find(e => e.id === "${ids.t}")), dsCirtDe(dsD().els.find(e => e.id === "${ids.t}"))]`
        )
      ).join() === "total,false",
      "sin elegir, la tubería sigue al plano (longitud total, sin circuito)"
    );
    // Propiedades de la tubería: ocultar su longitud y mostrar su circuito
    await ev(`DS_SEL.clear(); DS_SEL.add("${ids.t}"); edProps(); 1`);
    ok(
      !!(await ev(`$('edPropC').querySelector('[data-dsp="etq"]')`)),
      "las propiedades de la tubería tienen «Longitud» y «Circuito y Ø»"
    );
    await poner('#edPropC [data-dsp="etq"]', "no");
    await poner('#edPropC [data-dsp="cirt"]', "1");
    let t = await el(ids.t);
    ok(t.etq === "no" && t.cirt === true, "esta tubería: sin longitud y con su circuito");
    ok(
      (
        await J(
          `[dsEtqDe(dsD().els.find(e => e.id === "${ids.t}")), dsCirtDe(dsD().els.find(e => e.id === "${ids.t}"))]`
        )
      ).join() === "no,true",
      "lo del elemento manda sobre lo del plano"
    );
    // Propiedades de la salida: su circuito junto a ella
    await ev(`DS_SEL.clear(); DS_SEL.add("${ids.s}"); edProps(); 1`);
    await poner('#edPropC [data-dsp="nsal"]', "1");
    ok((await el(ids.s)).nsal === true, "la salida muestra su circuito aunque el plano no lo haga");
    // Clic derecho con las dos elegidas: ocultar, mostrar y volver a como el plano
    await ev(`DS_SEL.clear(); DS_SEL.add("${ids.t}"); DS_SEL.add("${ids.s}"); edMenuAccion("etqocu"); 1`);
    t = await el(ids.t);
    ok(
      t.etq === "no" && t.cirt === false && (await el(ids.s)).nsal === false,
      "«Ocultar sus etiquetas»: las dos sin etiquetas"
    );
    await ev(`edMenuAccion("etqver"); 1`);
    t = await el(ids.t);
    ok(
      t.etq === "total" && t.cirt === true && (await el(ids.s)).nsal === true,
      "«Mostrar sus etiquetas»: longitud, circuito y Ø"
    );
    // Se guardan con el proyecto
    const g = await J(
      `(() => { const d = disValido(JSON.parse(JSON.stringify(dsD()))); return d.els.filter(e => e.id === "${ids.t}" || e.id === "${ids.s}").map(e => [e.etq || "", e.cirt, e.nsal]); })()`
    );
    ok(
      JSON.stringify(g).includes('["total",true,null]') && JSON.stringify(g).includes('["",null,true]'),
      "se guardan con el proyecto"
    );
    await ev(`edMenuAccion("etqpla"); 1`);
    t = await el(ids.t);
    ok(
      !("etq" in t) && !("cirt" in t) && !("nsal" in (await el(ids.s))),
      "«Etiquetas como en todo el plano» quita lo propio"
    );
    await clic('[data-ed="cancelar"]');
    await ev(
      "document.querySelector('.welcome:not([hidden]) .vw-btn.def, .welcome:not([hidden]) .btn:not(.sec)')?.click(); 1"
    );
  });

  prueba(
    "Presupuesto: ventana Precios unitarios, desperdicio, porcentajes, recordados, documento y hoja del Excel",
    async ok => {
      await ejemplo("uni");
      await ev(
        `(() => { ponerDato("p_nombre", "Casa con precios"); PRESU = presuVacio(); saveDraft(); setTab("calculo"); verVista("presupuesto"); return 1; })()`
      );
      await esperar(300);
      ok(
        await ev(
          `!!document.querySelector(".pre-doc") && (m => !!m && m[1] === m[2])(document.querySelector(".pre-aviso").textContent.match(/^([0-9]+) de ([0-9]+) partidas sin precio/))`
        ),
        "la vista Presupuesto es el documento y avisa que faltan todos los precios"
      );
      await clic('.pre-doc [data-act="precios"]');
      await esperar(200);
      ok(
        await ev("!$('puDlg').hidden && document.querySelectorAll('#puTab [data-pu]').length > 5"),
        "el botón abre la ventana Precios unitarios"
      );
      const filas = await J(
        `preCalc(LAST).filas.filter(x => !x.sec).map(x => ({ i: x.i, cod: x.cod, q: x.q, cant: x.cant, desp: x.desp }))`
      );
      const cond = filas.find(f => f.cod.startsWith("OE.5.2.3")),
        caja = filas.find(f => f.cod.startsWith("OE.5.2.1"));
      ok(
        cond && Math.abs(cond.q - Math.round(cond.cant * 1.05 * 100) / 100) < 1e-9,
        "en conductores la cantidad suma el desperdicio (5 %)"
      );
      ok(caja && caja.q === caja.cant && !caja.desp, "en las salidas la cantidad es el metrado");
      const precio = (i, v) => poner(`#puTab [data-pu="${i}"]`, v);
      await precio(cond.i, "2,5");
      await precio(caja.i, "10");
      ok(
        await ev(
          `!PRESU.p[preCalc(LAST).filas[${cond.i}].desc] && /2 cambios sin aplicar/.test($("puNota").textContent) && document.querySelectorAll("#puTab tr.cd-mod").length === 2`
        ),
        "los precios quedan pendientes (coma decimal aceptada) hasta aplicar"
      );
      // Enter pasa al precio de la partida siguiente
      await ev(
        `(() => { const l = [...document.querySelectorAll("#puTab [data-pu]")]; l[0].focus(); l[0].dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); return 1; })()`
      );
      ok(
        await ev(`document.activeElement === document.querySelectorAll("#puTab [data-pu]")[1]`),
        "Enter pasa a la partida siguiente"
      );
      await clic('#puDlg [data-pu-a="apply"]');
      await esperar(300);
      const esp = Math.round((Math.round(cond.q * 2.5 * 100) / 100 + caja.q * 10) * 100) / 100;
      const C = await J("preCalc(LAST, metrado(LAST), false)");
      ok(Math.abs(C.cd - esp) < 0.005, "al aplicar, el costo directo suma cantidad × precio");
      ok(
        Math.abs(C.gg - Math.round(esp * 10) / 100) < 0.006 && Math.abs(C.igv - Math.round(C.sub * 18) / 100) < 0.006,
        "gastos generales 10 % del CD e IGV 18 % del subtotal"
      );
      ok(
        await ev(`/^2 de/.test($("puAv").textContent) && $("puApply").disabled`),
        "cuenta las partidas con precio y no quedan cambios"
      );
      await poner('[data-pupct="gg"]', "5");
      ok(await ev("PRESU.gg === 10"), "el porcentaje también queda pendiente");
      await clic('#puDlg [data-pu-a="ok"]');
      await esperar(600);
      ok(
        await ev(`PRESU.gg === 5 && libLoad()[PID].PRESU.gg === 5 && $("puDlg").hidden`),
        "Aceptar aplica, guarda en el proyecto y cierra"
      );
      // Cancelar descarta
      await ev("preciosUnitarios(true); 1");
      await precio(caja.i, "99");
      await clic('#puDlg [data-pu-a="cancel"]');
      ok(await ev(`PRESU.p[preCalc(LAST).filas[${caja.i}].desc] === 10`), "Cancelar descarta los cambios");
      // Documento: totales y monto en letras
      await ev('verVista("presupuesto"); 1');
      ok(
        await ev(
          `/^SON: .+ CON [0-9]{2}.100 SOLES$/.test(document.querySelector(".pre-letras").textContent) && document.querySelector(".pre-doc .pre-tot").textContent.includes(soles(preCalc(LAST).tot))`
        ),
        "el documento muestra el total y el monto en letras"
      );
      ok(
        await ev(
          "solesLetras(21000.5) === 'SON: VEINTIÚN MIL CON 50/100 SOLES' && solesLetras(1e6) === 'SON: UN MILLÓN CON 00/100 SOLES'"
        ),
        "monto en letras correcto"
      );
      // Precio borrado: sin precio
      await ev("preciosUnitarios(true); 1");
      await precio(caja.i, "");
      await clic('#puDlg [data-pu-a="ok"]');
      await esperar(300);
      ok(
        await ev(`PRESU.p[preCalc(LAST).filas[${caja.i}].desc] === null && preCalc(LAST).nP === 1`),
        "un precio borrado queda sin precio"
      );
      await ev("preciosUnitarios(true); 1");
      await precio(caja.i, "10");
      await clic('#puDlg [data-pu-a="ok"]');
      await esperar(600);
      // Excel: hoja «Presupuesto» con fórmulas, después del Metrado
      const xl = JSON.parse(
        await ev(
          `(async () => { const wb = new ExcelJS.Workbook(); await wb.xlsx.load(await exportar()); const ws = wb.getWorksheet("Presupuesto"); let f = 0, tot = null; ws.eachRow(r => r.eachCell(c => { if (c.value && c.value.formula) f++; if (c.value === "TOTAL PRESUPUESTO (S/)") tot = r.number; })); return JSON.stringify({ hojas: wb.worksheets.map(w => w.name), f, tot: tot && ws.getCell(tot, 9).value.formula }); })()`
        )
      );
      ok(
        xl.hojas.join() === "Memoria,Cálculos,Unifilar,Alturas,Detalles,Tableros,Metrado,Presupuesto,Anexos",
        "el Excel lleva la hoja Presupuesto después del Metrado"
      );
      ok(xl.f > 20 && /^I\d+\+I\d+$/.test(xl.tot), "con fórmulas: parciales, títulos y total");
      // Otro proyecto: las partidas sin precio toman el último usado («recordado»)
      await ev(
        `(() => { PID = null; PRESU = presuVacio(); ponerDato("p_nombre", "Casa nueva"); saveDraft(); preciosUnitarios(true); return 1; })()`
      );
      await esperar(300);
      ok(
        await ev(
          `document.querySelectorAll("#puTab .pu-or.rec").length === 2 && Object.values(PRESU.r).every(n => n === "Casa con precios")`
        ),
        "un proyecto nuevo propone los precios recordados"
      );
      await poner("#puFil", "rec");
      ok(
        await ev(`document.querySelectorAll("#puTab [data-pu]").length === 2`),
        "el filtro muestra solo las partidas con precio recordado"
      );
      await poner("#puFil", "");
      await precio(cond.i, "3");
      await clic('#puDlg [data-pu-a="ok"]');
      await esperar(600);
      await ev("preciosUnitarios(true); 1");
      ok(
        await ev(
          `document.querySelectorAll("#puTab .pu-or.rec").length === 1 && PRESU.p[preCalc(LAST).filas[${cond.i}].desc] === 3`
        ),
        "al cambiarlo, el precio queda como propio"
      );
      await ev("preciosUnitarios(false); 1");
      // Sin precios, el Excel no cambia
      await ev(
        `(() => { PRESU = presuVacio(); PRESU.p = Object.fromEntries(preCalc(LAST, metrado(LAST), false).filas.filter(x => !x.sec).map(x => [x.desc, null])); return 1; })()`
      );
      ok(
        !(await ev(
          `exportar().then(b => { const wb = new ExcelJS.Workbook(); return wb.xlsx.load(b).then(() => !!wb.getWorksheet("Presupuesto")); })`
        )),
        "sin precios, el Excel no lleva la hoja"
      );
      await ev(
        `(() => { const L = libLoad(); Object.keys(L).forEach(k => delete L[k]); libSave(L); PRESU = presuVacio(); return 1; })()`
      );
    }
  );
  prueba("Tipo de cable según el uso (Regla 020-126): vivienda, oficina, criterio y designación con PVC", async ok => {
    const al = () => ev("JSON.stringify(alertas(LAST).find(x => /020-126/.test(x[1])))").then(JSON.parse);
    await ejemplo("uni");
    let a = await al();
    ok(a && a[0] === true && a[1] === "020-126" && /llama/.test(a[2]), "vivienda: no propagador de la llama");
    await ejemplo("com");
    a = await al();
    ok(a && a[0] === true && a[1] === "020-126(3)" && /libres de halógenos/.test(a[2]), "oficina: libre de halógenos");
    const poner = async (id, v) =>
      ev(
        `(() => { const el = $("${id}"); el.value = "${v}"; el.dispatchEvent(new Event("change", { bubbles: true })); el.dispatchEvent(new Event("input", { bubbles: true })); return 1; })()`
      );
    await poner("cableTipo", "llama");
    await esperar(400);
    a = await al();
    ok(a && a[0] === false, "oficina con «no propagador de la llama»: incumple la 020-126(3)");
    await poner("cableTipo", "auto");
    await poner("desig", "THW-90");
    await esperar(400);
    a = await al();
    ok(a && a[0] === false && /THW-90/.test(a[2]), "designación con PVC (THW-90) en un local público: se avisa");
    ok(
      await ev("estado().cableTipo === 'auto' && estado().desig === 'THW-90'"),
      "el tipo de cable se guarda con el proyecto"
    );
  });
  prueba("Profundidad de la varilla (Regla 060-702(3)(d)): cabeza + longitud, al menos 2.5 m", async ok => {
    const al = () => ev("JSON.stringify(alertas(LAST).find(x => x[1] === '060-702(3)(d)'))").then(JSON.parse);
    const poner = async (id, v) =>
      ev(
        `(() => { const el = $("${id}"); el.value = "${v}"; el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); return 1; })()`
      );
    await ejemplo("uni");
    let a = await al();
    ok(a && a[0] === true && /2\.65 m/.test(a[2]), "por defecto: cabeza a 0.25 m y varilla de 2.40 m = 2.65 m");
    await poner("Lv", "2");
    await esperar(400);
    a = await al();
    ok(a && a[0] === false, "varilla de 2 m con la cabeza a 0.25 m: no llega a 2.5 m");
    await poner("pzCab", "0.6");
    await esperar(400);
    a = await al();
    ok(a && a[0] === true && /2\.60 m/.test(a[2]), "con la cabeza a 0.60 m llega a 2.60 m");
    ok(await ev("estado().pzCab === '0.6'"), "la profundidad de la cabeza se guarda con el proyecto");
  });
  prueba("Tema gris: las ventanas del editor y la hoja de cuentas sin fondos blancos", async ok => {
    await ejemplo("uni");
    const r = await J(`(() => {
    aplicarTema("gris");
    const sel = [".la-op", "#laTam", ".rev-lista", ".ca-tabla", ".bi-rejilla", ".bi-grupos", ".ta-lista", ".dc-cuerpo", ".met-cuerpo", ".si-cuerpo", ".adm-hoja-w"];
    const lum = c => { const m = /rgba?[(]([^)]+)[)]/.exec(c); if (!m) return 0; const v = m[1].split(",").map(Number); if (v.length > 3 && v[3] < 0.5) return 0; return (0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]) / 255; };
    const out = sel.map(s => { const e = document.querySelector(s); return [s, e ? +lum(getComputedStyle(e).backgroundColor).toFixed(2) : -1]; });
    aplicarTema("claro");
    return out;
  })()`);
    const claros = r.filter(([, l]) => l > 0.45);
    ok(
      r.filter(([, l]) => l >= 0).length >= 8 && !claros.length,
      `fondos oscuros en el tema gris (${claros.length ? "claros: " + claros.map(([s]) => s).join(", ") : r.length + " revisados"})`
    );
  });
  prueba("Guardar: botón y Ctrl+S, estado «Guardado a las…» y una versión con fecha", async ok => {
    await ejemplo("uni");
    ok((await ev("$('gdEstado').textContent")) === "Ejemplo · no se guarda", "un ejemplo no se guarda y lo dice");
    await poner("#p_nombre", "Prueba del botón Guardar");
    await esperar(300);
    const id = await ev("PID");
    const v0 = JSON.parse(
      await ev(`(async () => JSON.stringify((await alVersiones(${JSON.stringify(id)})).length))()`)
    );
    await cdp("Input.dispatchKeyEvent", {
      type: "keyDown",
      key: "s",
      code: "KeyS",
      windowsVirtualKeyCode: 83,
      modifiers: 2
    });
    await esperar(600);
    const st = await ev("$('gdEstado').textContent");
    ok(/^Guardado a las \d{1,2}:\d{2}/.test(st), `Ctrl+S guarda y la barra lo dice («${st}»)`);
    const v1 = JSON.parse(
      await ev(`(async () => JSON.stringify((await alVersiones(${JSON.stringify(id)})).length))()`)
    );
    ok(v1 === v0 + 1, `Guardar deja una versión con fecha (${v0} → ${v1})`);
    ok(
      await ev(
        "!!document.querySelector('#editor [data-ed=\"guardar\"]') && document.querySelector('#edDescartar').classList.contains('sec')"
      ),
      "el editor tiene su botón Guardar y «Descartar cambios» queda apartado"
    );
    await ev(
      `(async () => { for (const x of await alVersiones(${JSON.stringify(id)})) await alPut(x.k); const L = libLoad(); delete L[${JSON.stringify(id)}]; libSave(L); return 1; })()`
    );
  });
  prueba("Proteger el trabajo: .json antiguo como copia, otra pestaña y versiones anteriores", async ok => {
    await ejemplo("uni");
    // Un proyecto con nombre (los ejemplos no se guardan en la biblioteca)
    await poner("#p_nombre", "Prueba de guardado");
    await ev("saveDraft(); 1");
    await esperar(400);
    const id0 = await ev("PID");
    ok(!!id0 && (await ev(`!!libLoad()[${JSON.stringify(id0)}]`)), "el proyecto está en la biblioteca");
    // 1. Un archivo .json más antiguo del mismo proyecto: se abre como copia y el del navegador no cambia
    const viejo = await J(
      `(o => ({ ...o, savedAt: "2020-01-01T00:00:00.000Z", p_prop: "DEL ARCHIVO VIEJO" }))(JSON.parse(JSON.stringify(libLoad()[${JSON.stringify(id0)}])))`
    );
    const dir = mkdtempSync(join(tmpdir(), "jmg-json-")),
      arch = join(dir, "viejo.json");
    writeFileSync(arch, JSON.stringify(viejo));
    await cdp("DOM.enable");
    const doc = await cdp("DOM.getDocument", {});
    const q = await cdp("DOM.querySelector", { nodeId: doc.result.root.nodeId, selector: "#fileOpen" });
    await cdp("DOM.setFileInputFiles", { nodeId: q.result.nodeId, files: [arch] });
    for (let i = 0; i < 30 && (await ev("$('cfmDlg').hidden")); i++) await esperar(100);
    ok(
      await ev("!$('cfmDlg').hidden && /más recientes en el navegador/.test($('cfmT').textContent)"),
      "al abrir el .json antiguo se avisa que el navegador tiene cambios más recientes"
    );
    await clic('#cfmDlg [data-cf="si"]');
    await esperar(500);
    const r1 = await J(
      `(() => { const L = libLoad(), o = L[${JSON.stringify(id0)}]; return { pid: PID, prop0: o.p_prop, copia: (L[PID] || {}).p_nombre || "" }; })()`
    );
    ok(
      r1.pid !== id0 && r1.prop0 !== "DEL ARCHIVO VIEJO" && /\(archivo del /.test(r1.copia),
      `se abre como copia («${r1.copia}») y el proyecto del navegador no cambia`
    );
    // 2. Otra pestaña guarda el mismo proyecto: esta deja de guardar y pide recargar
    await ev(`(() => { const L = libLoad(); aplicar(L[${JSON.stringify(id0)}]); return 1; })()`);
    const f0 = await ev(`libLoad()[${JSON.stringify(id0)}].savedAt`);
    await ev(
      `new BroadcastChannel((BETA ? "jmg-electric-beta" : "jmg-electric") + "-pestanas").postMessage({ t: "guardado", id: ${JSON.stringify(id0)}, tab: "otra" }); 1`
    );
    await esperar(300);
    ok(await ev("PESTANA_VIEJA && !$('cfmDlg').hidden"), "el aviso pide recargar esta pestaña");
    await ev("cerrarCfm(false); 1");
    await poner("#p_prop", "CAMBIO EN LA PESTAÑA VIEJA");
    await ev("saveDraft(); cerrarCfm(false); 1");
    await esperar(300);
    ok(
      (await ev(`libLoad()[${JSON.stringify(id0)}].savedAt`)) === f0 &&
        (await ev(`libLoad()[${JSON.stringify(id0)}].p_prop`)) !== "CAMBIO EN LA PESTAÑA VIEJA",
      "la pestaña vieja ya no guarda (no pisa el trabajo de la otra)"
    );
    await ev("PESTANA_VIEJA = false; 1");
    // 3. Versiones anteriores: una cada 10 minutos, se listan y se restauran como copia
    const vs = JSON.parse(
      await ev(`(async () => {
      const o = { ...JSON.parse(JSON.stringify(libLoad()[${JSON.stringify(id0)}])), id: "versiones-prueba" };
      await alVersion({ ...o, savedAt: "2026-01-01T10:00:00.000Z" });
      await alVersion({ ...o, savedAt: "2026-01-01T10:05:00.000Z" });
      await alVersion({ ...o, savedAt: "2026-01-01T10:12:00.000Z" });
      const v = await alVersiones("versiones-prueba");
      for (const x of v) await alPut(x.k);
      return JSON.stringify(v.map(x => x.f));
    })()`)
    );
    ok(
      JSON.stringify(vs) === JSON.stringify(["2026-01-01T10:12:00.000Z", "2026-01-01T10:00:00.000Z"]),
      `versiones cada 10 minutos, la más reciente primero (${vs.join(", ")})`
    );
    await ev("renderProy(); 1");
    ok(
      await ev("!!document.querySelector('#projList [data-pa=\"ver\"]')"),
      "botón «Versiones» en la lista de proyectos"
    );
    await ev(
      `(() => { const L = libLoad(); Object.keys(L).filter(k => /Prueba de guardado/.test(L[k].p_nombre)).forEach(k => delete L[k]); libSave(L); return 1; })()`
    );
  });

  prueba("Puesta a tierra: ventana con los seis tipos, revisión, láminas, metrado, expediente y Excel", async ok => {
    await ejemplo("uni");
    await ev("abrirWS(); 1");
    await clic('.rb[data-node="pat"]');
    ok(
      (await ev("!$('ptDlg').hidden")) && (await ev("document.querySelectorAll('#ptTipos [data-ptt]').length")) === 6,
      "la cinta abre la ventana con los seis tipos"
    );
    await ev("document.querySelector('#ptTipos [data-ptt=pla]').click(); 1");
    ok(
      (await ev("$('patTipo').value")) === "var" && /0\.72 m² de contacto/.test(await ev("$('ptRev').textContent")),
      "vista previa de la placa sin tocar el proyecto"
    );
    await ev(
      "(() => { const c = $('pt-ptH'); c.value = '0.4'; c.dispatchEvent(new Event('input', { bubbles: true })); })()"
    );
    ok(await ev("!!document.querySelector('#ptRev li.no')"), "avisa la placa a menos de 0.60 m");
    await ev(
      "document.querySelector('[data-ptp=sue]').click(); document.querySelector('[data-ptrho=\"500\"]').click(); 1"
    );
    ok(
      (await ev("$('pt-rho_s').value")) === "500" && (await ev("$('pt-ptH').value")) === "0.4",
      "la Tabla A2-06 pone la resistividad y conserva lo escrito"
    );
    await ev("document.querySelector('[data-pta=ok]').click(); 1");
    ok(
      await ev("$('ptDlg').hidden && PROY.patTipo === 'pla' && PROY.rho_s === '500' && LAST.pat.nVar > 1"),
      "al aceptar, se guarda y se calcula"
    );
    // Las pestañas del centro, con cada tipo y en un suelo que pide varios electrodos
    const V = await J(`(() => {
      const mal = [];
      puestaTierra(true);
      Object.keys(PT_TIPOS).forEach(t => {
        document.querySelector('#ptTipos [data-ptt="' + t + '"]').click();
        const r = previaCampos(PT_PEND) || LAST, p = r.pat;
        PT_PANELES.forEach(([k]) => {
          document.querySelector('[data-ptp="' + k + '"]').click();
          const h = $("ptVista").innerHTML;
          if (/NaN|undefined|Infinity/.test(h)) mal.push(t + "/" + k + ": " + h.match(/.{40}(NaN|undefined|Infinity)/)?.[0]);
          if ($("ptVista").scrollWidth > $("ptVista").clientWidth + 1) mal.push(t + "/" + k + " se sale a lo ancho");
          const x = $("ptVista").textContent;
          if (k === "mem" && !(x.includes(fmt(p.Rv, 2) + " Ω") && x.includes(fmt(p.Rn, 2) + " Ω"))) mal.push(t + ": memoria sin el resultado");
          if (k === "cur" && $("ptVista").querySelectorAll("svg").length !== 2) mal.push(t + ": curvas");
          if (k === "mat") {
            const n = $("ptVista").querySelectorAll("tbody tr").length, lam = detalles(r), s = typeof lam === "string" ? lam : lam.svg;
            [...$("ptVista").querySelectorAll("tbody td:last-child")].forEach(d => { if (!s.includes(esc(d.textContent))) mal.push(t + ": «" + d.textContent + "» no está en la IE-03"); });
            if (n < 5) mal.push(t + ": faltan materiales");
          }
        });
      });
      return mal;
    })()`);
    ok(!V.length, `seis pestañas con los seis tipos; los materiales, los de la IE-03 ${V.slice(0, 3).join("; ")}`);
    ok(
      await ev(`(() => { document.querySelector('[data-ptt="var"]').click(); document.querySelector('[data-ptp="cur"]').click();
        const s = $("ptVista").querySelector("svg"), b = s.getBoundingClientRect();
        s.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, clientX: b.left + b.width / 2, clientY: b.top + b.height / 2 }));
        const t = s.nextElementSibling, v = !t.hidden && /Ω/.test(t.textContent); puestaTierra(false); return v; })()`),
      "al pasar el mouse por la curva se lee el valor"
    );
    // Detalle: corte, vista superior y 3D, con los seis tipos, con uno y con varios electrodos
    const D = await J(`(() => {
      const mal = [];
      puestaTierra(true);
      document.querySelector('[data-ptp="det"]').click();
      const ver = v => { document.querySelector('[data-ptd="' + v + '"]').click(); return $("ptVista"); };
      ["100", "900"].forEach(rho => Object.keys(PT_TIPOS).forEach(t => {
        ptMarcar("rho_s", rho); ptMarcar("ptRoca", "1"); ptRender();
        document.querySelector('#ptTipos [data-ptt="' + t + '"]').click();
        const r = previaCampos(PT_PEND) || LAST, p = r.pat, G = tierraGeo(r), id = t + " en " + rho, N = tierraNumeros(r);
        // Las medidas dibujadas, las del cálculo
        const largo = ([a, b]) => Math.hypot(...a.map((x, i) => x - b[i])), ig = (a, b) => Math.abs(a - b) < 1e-6;
        if (G.varillas.some(v => !ig(largo(v), p.Lv))) mal.push(id + ": largo de la varilla");
        if ((t === "con" || t === "zap") && !ig(largo(G.desnudos[0]), p.L)) mal.push(id + ": largo del conductor");
        if (t === "mal" && !ig(G.desnudos.reduce((s, d) => s + largo(d), 0), p.nx * p.mb + p.ny * p.ma)) mal.push(id + ": malla");
        if (t === "pla" && !(ig(G.placas[0].x1 - G.placas[0].x0, p.pa) && ig(G.placas[0].z0 - G.placas[0].z1, p.pb) && ig(-G.placas[0].z0, p.h))) mal.push(id + ": placa");
        if (G.k > 1 && !ig(G.cajas[1][0] - G.cajas[0][0], ptSep(p))) mal.push(id + ": separación");
        if (G.k < p.nVar && G.n > 1 && !tierraNotas(G).includes("de " + p.nVar)) mal.push(id + ": no avisa los que faltan");
        if (G.marcas.length < 4 || G.marcas.some(m => N[m.nom] !== m.n)) mal.push(id + ": numeración");
        const s = ver("sup").innerHTML;
        if (!s.includes("VISTA SUPERIOR") || /NaN|undefined|Infinity/.test(s)) mal.push(id + ": vista superior");
        ver("3d");
        const leer = () => { t3Dibujar(); const g = T3.gl, w = T3.cv.width, h = T3.cv.height, b = new Uint8Array(w * h * 4); g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, b); return b; },
          // Parte de la imagen que ocupa el modelo (lo distinto del fondo solo) y su huella
          px = () => { const b = leer(), E = T3.E; T3.E = { op: { d: [] }, ar: { d: [] }, tr: [] }; const f = leer(); T3.E = E; delete E.som;
          let n = 0, q = 0; for (let i = 0; i < b.length; i += 4) if (Math.abs(b[i] - f[i]) + Math.abs(b[i + 1] - f[i + 1]) + Math.abs(b[i + 2] - f[i + 2]) > 24) { n++; q = (q * 31 + b[i] + i) % 1e9; } return [n / (b.length / 4), q]; };
        if (!T3.gl) return mal.push(id + ": sin WebGL");
        const a = px(), e3 = T3.gl.getError(); t3Girar(40, 10); const b = px();
        if (a[0] < 0.05 || e3) mal.push(id + ": 3D vacío " + a + " " + e3);
        if (a[1] === b[1]) mal.push(id + ": no gira");
        const ro = document.querySelector(".pt-3l svg").innerHTML;
        if (/NaN|undefined|Infinity/.test(ro) || !ro.includes("Al tablero")) mal.push(id + ": rótulos");
        t3Vista("iso");
      }));
      if (document.querySelectorAll("#ptVista canvas").length !== 1) mal.push("más de un lienzo");
      ver("cor"); puestaTierra(false);
      return mal;
    })()`);
    ok(!D.length, `vista superior y 3D de los seis tipos, con las medidas del cálculo ${D.slice(0, 3).join("; ")}`);
    // Todo lo que se entrega, con cada tipo: sin datos vacíos y con las fórmulas del Excel iguales al cálculo
    const R = await J(`["hor", "con", "pla", "zap", "mal"].map(t => {
      cambiarDato("patTipo", t); cambiarDato("ptH", "0.6"); calcularAhora();
      const r = LAST, n = PT_TIPOS[t].n, V = {}, mal = [];
      tiExcel(r, {
        p0: 10, inp: {}, val: {}, F: (f, v) => ({ f, v }),
        pr: (lab, v) => {
          const k = "E" + (10 + Object.keys(V).length);
          V[k] = v && v.f ? v.v : v;
          if (v && v.f && !/^IF/.test(v.f)) {
            const js = v.f.replace(/E\\d+/g, c => "(" + V[c] + ")").replace(/LN\\(/g, "Math.log(").replace(/PI\\(\\)/g, "Math.PI")
              .replace(/SQRT\\(/g, "Math.sqrt(").replace(/(MIN|MAX)\\(/g, (x, m) => "Math." + m.toLowerCase() + "(").replace(/\\^/g, "**");
            const x = Function("return " + js)();
            if (!(Math.abs(x - v.v) < 1e-6 * Math.abs(v.v))) mal.push(lab + ": " + x + " / " + v.v);
          }
        }
      });
      const txt = { exp: expediente(r, "formal"), lam: JSON.stringify(detalles(r)), met: metrado(r).filter(x => !x.sec).map(x => x.desc + " " + (x.obs || "")).join(" "), res: cardPozo(r, 1) };
      Object.entries(txt).forEach(([k, s]) => { if (/NaN|undefined/.test(s)) mal.push(k + ": " + s.match(/.{30}(NaN|undefined)/)?.[0]); });
      if (!txt.res.includes(n)) mal.push("resultados sin el tipo");
      if (!txt.lam.includes(n.toUpperCase())) mal.push("lámina sin el tipo");
      if (!txt.met.includes(ptDesc(r.pat))) mal.push("metrado sin el electrodo");
      if (/varilla de longitud|Pozo de puesta a tierra con varilla/.test(txt.met)) mal.push("metrado con el pozo");
      return [t, mal];
    })`);
    R.forEach(([t, m]) => ok(!m.length, `${t}: expediente, lámina IE-03, metrado y Excel ${m.join("; ")}`));
  });
  prueba("Resistividad del cobre: tabla por temperatura en Parámetros", async ok => {
    await ejemplo("uni");
    const d0 = await ev("LAST.alims[0].dvAc");
    await ev("abrirParametros('cond'); 1");
    ok(
      (await ev("document.querySelectorAll('.pp-rho tbody tr').length")) === 10,
      "la de operación y nueve temperaturas"
    );
    await ev("document.querySelector('.pp-rho [data-v=\"20\"]').click(); 1");
    ok((await ev("$('rhoMode').value")) === "op", "el cambio queda pendiente");
    await ev("document.querySelector('[data-ppa=ok]').click(); 1");
    ok((await ev("LAST.c.rho")) === 0.0175 && (await ev("LAST.alims[0].dvAc")) < d0, "a 20 °C, menor caída de tensión");
  });
  prueba("Materiales del metrado: ventana con vista previa, aplicar, presupuesto y expediente", async ok => {
    await ejemplo("multi");
    await ev("abrirWS(); 1");
    const M0 = await J("metrado(LAST).filter(x => !x.sec).map(x => x.desc)");
    ok(
      M0.some(d => /caja octogonal de fierro galvanizado/.test(d)) && M0.some(d => /^Tubería PVC-SAP/.test(d)),
      "por defecto, los materiales de siempre (fierro galvanizado y PVC-SAP)"
    );
    await clic('[data-act="materiales"]');
    ok(
      await ev("!$('mtDlg').hidden && document.querySelectorAll('#mtMain .mt-g').length === 5"),
      "abre con sus 5 grupos"
    );
    await ev(
      "document.querySelector('[data-mt=matCajaSal][data-mv=pvc]').click(); document.querySelector('[data-mt=matTubo][data-mv=sel]').click(); 1"
    );
    ok(
      (await ev("$('matCajaSal').value")) === "fg" &&
        /caja octogonal de PVC/.test(await ev("$('mtMain').textContent")) &&
        (await J("document.querySelectorAll('#mtMain tr.nuevo').length")) > 0,
      "vista previa sin tocar el proyecto hasta aplicar"
    );
    await ev("document.querySelector('[data-mta=ok]').click(); 1");
    const M1 = await J("metrado(LAST).filter(x => !x.sec).map(x => x.desc)");
    ok(
      (await ev("$('mtDlg').hidden && PROY.matCajaSal === 'pvc' && PROY.matTubo === 'sel'")) &&
        M1.some(d => /caja octogonal de PVC/.test(d)) &&
        M1.some(d => /^Tubería PVC-SEL/.test(d)) &&
        !M1.some(d => /Caja de paso cuadrada de PVC/.test(d)),
      "al aceptar, el metrado usa los materiales elegidos (las cajas de paso siguen de fierro galvanizado)"
    );
    ok(
      /PVC-SEL \(liviano\)/.test(await ev("expediente(LAST, 'formal')")) &&
        /Octogonales de PVC/.test(await ev("expediente(LAST, 'formal')")),
      "las especificaciones del expediente usan los materiales elegidos"
    );
    ok(
      (await J(
        "gabineteDe({ ...LAST, c: { ...LAST.c, mat: { ...LAST.c.mat, tab: 'metal' } }, teq: {} }, { tab: 'TD-A' }, 12).tipo"
      )) === "metal" &&
        (await J("gabineteDe({ ...LAST, teq: { TSG: { gab: 'pvc' } } }, { tab: 'TSG' }, 12).tipo")) === "pvc",
      "gabinete: el criterio general y la elección de la ficha, que manda"
    );
    await deshacer();
    ok((await ev("PROY.matCajaSal")) === "fg", "se deshace como cualquier dato");
    ok(
      await ev("[...document.querySelectorAll('#ppTabs [data-ppt]')].some(b => b.dataset.ppt === 'mat')"),
      "también están en Parámetros › Materiales"
    );
  });

  prueba(
    "Parámetros: tarjetas con su origen (norma, criterio, concesionaria o dato del proyecto), buscador, restablecer y efecto en el cálculo",
    async ok => {
      await ejemplo("uni");
      await ev("parametros(true); document.querySelector('[data-ppt=cond]').click(); 1");
      ok(
        (await J("document.querySelectorAll('#ppBody .pp-c').length")) >= 9 &&
          /Tabla 5A/.test(await ev("document.querySelector('[data-ppc=temp] .pp-tag').textContent")) &&
          /Plataforma/.test(await ev("document.querySelector('[data-ppc=temp] .pp-c-pie').textContent")),
        "cada parámetro en su tarjeta con su norma, su explicación y el valor de la plataforma"
      );
      // Regla 070-3000: alumbrado según la carga (3) con el ITM de referencia (criterio), tomacorrientes con 12 (1)
      await ev("document.querySelector('[data-ppt=car]').click(); 1");
      ok(
        (await J("[DEFV.alSal, DEFV.alItm, DEFV.maxSal].join()")) === "carga,16,12" &&
          /070-3000/.test(await ev("document.querySelector('[data-ppc=alSal] .pp-tag').textContent")) &&
          (await ev("document.querySelector('[data-ppc=alItm] .pp-tag').textContent")) === "Criterio",
        "alumbrado según la carga (070-3000(3)) con ITM de referencia de 16 A (criterio); tomacorrientes, 12 salidas"
      );
      // Cada parámetro dice de dónde sale su valor (norma, criterio, concesionaria o dato del proyecto) y tiene ayuda
      const sinOrigen = await J(
        "JSON.stringify(Object.keys(PP_TABS).flatMap(s => ppCampos(s)).filter(lb => { const c = lb.querySelector('input,select'), ay = lb.dataset.ayuda || c.dataset.ayuda || ''; return !ay || !ppOrigen(ay)[0]; }).map(lb => lb.querySelector('input,select').id))"
      );
      ok(
        sinOrigen === "[]" &&
          (await ev("ppOrigen(HLP.iccE)[1]")) === "Concesionaria" &&
          (await ev("ppOrigen(HLP.rho_s)[1]")) === "Dato del proyecto" &&
          (await ev("ppOrigen(HLP.resAl)[1]")) === "Criterio" &&
          (await ev("ppOrigen(HLP.met)[1]")) === "Tabla 4",
        `todos los parámetros con su origen y su ayuda (sin rótulo: ${sinOrigen})`
      );
      await ev("document.querySelector('[data-ppt=cond]').click(); 1");
      await poner("[data-pp=temp]", 40);
      await esperar(350);
      ok(
        /Temperatura ambiente/.test(await ev("$('ppImp').textContent")) &&
          /Con los cambios/.test(await ev("$('ppImp').textContent")) &&
          (await ev("document.querySelector('[data-ppt=cond] em')?.textContent")) === "1",
        "el cambio pendiente: en la lista, en el efecto en el cálculo y en el contador de la sección"
      );
      await ev("document.querySelector('[data-ppr=temp]').click(); 1");
      ok(!(await J("'temp' in PP_PEND")), "«Restablecer» vuelve al valor de la plataforma");
      // Iluminación: sección con sus criterios (EM.010, Art. 6) y los valores por defecto
      await ev("document.querySelector('[data-ppt=lum]').click(); 1");
      ok(
        (await J(
          "['lumFM','lumHt','lumSup','lumRt','lumRp','lumRs','lumEf','lumHd','lumDa','lumSep'].every(k => !!document.querySelector('[data-ppc=' + k + ']'))"
        )) &&
          (await J(
            "['lumFM','lumRt','lumEf'].every(k => document.querySelector('[data-ppc=' + k + '] .pp-tag').textContent === 'Criterio')"
          )) &&
          (await J(
            "[DEFV.lumFM, DEFV.lumHt, DEFV.lumRt, DEFV.lumRp, DEFV.lumRs, DEFV.lumEf, DEFV.lumHd, DEFV.lumDa, DEFV.lumSep].join()"
          )) === "0.8,0.85,70,50,20,100,6,365,1.5",
        "sección Iluminación: factor de mantenimiento, plano de trabajo, suposiciones, reflectancias y eficacia, como criterio"
      );
      // Separación máxima: se elige un valor usual con un clic o se escribe otro
      ok(
        (await J(
          "[...document.querySelectorAll('[data-ppc=lumSep] .pp-op')].map(b => b.dataset.v + (b.classList.contains('on') ? '*' : '')).join()"
        )) === "1.5*,1.2,1",
        "la separación máxima ofrece haz abierto (1.5, el elegido), medio (1.2) y cerrado (1.0)"
      );
      await ev("document.querySelector('[data-ppc=lumSep] .pp-op[data-v=\"1.2\"]').click(); 1");
      ok(
        (await J("PP_PEND.lumSep")) === "1.2" &&
          (await J("document.querySelector('[data-ppc=lumSep] .pp-op.on').dataset.v")) === "1.2" &&
          (await J("document.querySelector('[data-pp=lumSep]').value")) === "1.2",
        "al elegir «Haz medio» la tarjeta queda con 1.2 (sin aplicar aún)"
      );
      await poner("[data-pp=lumSep]", "1.35");
      ok(
        (await J("PP_PEND.lumSep")) === "1.35" && !(await J("document.querySelector('[data-ppc=lumSep] .pp-op.on')")),
        "también se puede escribir otro valor (1.35)"
      );
      await ev("document.querySelector('[data-ppr=lumSep]').click(); 1");
      ok(!(await J("'lumSep' in PP_PEND")), "«Restablecer» vuelve a 1.5");
      await poner("#ppBus", "altura");
      ok(
        /Resultados de «altura»/.test(await ev("$('ppCab').textContent")) &&
          (await J("document.querySelectorAll('#ppBody .pp-c').length")) > 3,
        "el buscador encuentra parámetros en todas las secciones"
      );
      await ev("parametros(false); 1");
    }
  );

  prueba("Vista 3D de tableros, tablero general y banco de medidores, en su ventana y en las láminas", async ok => {
    const mirar = async () =>
      J(`(() => {
        const mal = [], leer = () => { t3Dibujar(); const g = T3.gl, w = T3.cv.width, h = T3.cv.height, b = new Uint8Array(w * h * 4); g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, b); return b; },
          // Parte de la imagen que ocupa el modelo (lo distinto del fondo solo) y su huella
          px = () => { const b = leer(), E = T3.E; T3.E = { op: { d: [] }, ar: { d: [] }, tr: [] }; const f = leer(); T3.E = E; delete E.som;
          let n = 0, q = 0; for (let i = 0; i < b.length; i += 4) if (Math.abs(b[i] - f[i]) + Math.abs(b[i + 1] - f[i + 1]) + Math.abs(b[i + 2] - f[i + 2]) > 24) { n++; q = (q * 31 + b[i] + i) % 1e9; } return [n / (b.length / 4), q]; };
        vista3D();
        if (!T3.gl) return ["sin WebGL"];
        const V = [...document.querySelectorAll("#e3Lista [data-e3]")].map(b => b.dataset.e3);
        const pide = [...(LAST.mode === "multi" ? ["tg", "bm"] : []), ...LAST.tabs.map(t => "t-" + t.tab)];
        if (V.join() !== pide.join()) mal.push("lista: " + V);
        V.forEach(k => ["abierta", "cerrada", "sin"].forEach(p => {
          const id = k + " " + p;
          document.querySelector('[data-e3="' + k + '"]').click();
          const b = document.querySelector('[data-e3p="' + p + '"]');
          if (!b) { if (k !== "bm") mal.push(id + ": sin puerta"); if (p !== "abierta") return; } else b.click();
          // Los números de la malla, antes de dibujarla (al pasar a la tarjeta gráfica se sueltan)
          const nan = !T3.E.op.d || T3.E.op.d.some(Number.isNaN);
          const a = px(), e = T3.gl.getError(), G = T3.G, c = px();
          t3Girar(40, 10);
          if (a[0] < 0.05 || e) mal.push(id + ": vacío " + a + " " + e);
          if (px()[1] === a[1]) mal.push(id + ": no gira");
          if (/NaN|undefined|null/.test($("e3Vista").innerHTML) || nan) mal.push(id + ": datos vacíos");
          // Nada se sale del gabinete ni del muro
          const l = G.lim, f = 0.03;
          if (G.piezas.some(q => q.x0 > q.x1 || q.y0 > q.y1 || q.z1 > q.z0 || q.x0 < l.x0 - f || q.x1 > l.x1 + f || q.y0 < l.y0 - f || q.y1 > l.y1 + f || q.z1 < l.z - f || q.z0 > l.zt + f)) mal.push(id + ": pieza afuera");
          // Los dispositivos, los del cuadro de cargas
          const T = G.textos.map(q => q.t);
          if (k.startsWith("t-")) {
            const tb = LAST.tabs.find(t => "t-" + t.tab === k);
            tableroModulos(LAST, tb).M.forEach(m => { if (m.t2 && !T.includes(m.t2)) mal.push(id + ": falta " + m.t2); if (m.t1 && m.eq !== "med" && !T.includes(m.t1.replace(" A", "A"))) mal.push(id + ": falta " + m.t1); });
          }
          if (k === "bm" && !bancoFilas(LAST).M.every(m => T.includes(m.med || m.nom))) mal.push("medidores");
          t3Vista("iso");
        }));
        if (document.querySelectorAll("#e3Dlg canvas").length !== 1) mal.push("más de un lienzo");
        dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
        if (!$("e3Dlg").hidden) mal.push("Escape no cierra");
        // Láminas: con su vista 3D
        const s = [...tablerosHojas(LAST), ...(LAST.mode === "multi" ? [tableroGeneral(LAST), bancoMedidores(LAST)] : []), tierraVistas(LAST)].map(x => x.svg);
        if (s.some(x => /NaN|undefined/.test(x))) mal.push("lámina con datos vacíos");
        LAST.tabs.forEach(t => { if (!s.some(x => x.includes("VISTA 3D DEL TABLERO " + t.tab))) mal.push("lámina sin vista 3D: " + t.tab); });
        if (LAST.mode === "multi" && !s.some(x => x.includes("VISTA 3D DEL BANCO"))) mal.push("IE-06 sin vista 3D");
        return mal;
      })()`);
    for (const e of ["uni", "multi"]) {
      await ejemplo(e);
      const m = await mirar();
      ok(!m.length, `${e}: cada tablero con la puerta abierta, cerrada y sin puerta ${m.slice(0, 4).join("; ")}`);
    }
    // Con la vista quieta las sombras se afinan, y en un equipo lento se gira con menos puntos y después se repinta
    const A = JSON.parse(
      await ev(`(async () => {
      const esperar = async f => { for (let i = 0; i < 400 && !f(); i++) await new Promise(r => setTimeout(r, 25)); return f(); };
      const enlazados = () => [T3.L.pg, T3.L.pl, T3.L.pb, T3.L.ps, T3.L.pm].every(p => T3.gl.getProgramParameter(p, T3.gl.LINK_STATUS));
      vista3D("t-" + LAST.tabs[0].tab);
      const a = [enlazados()];
      a.push(!T3.L.decimal || (await esperar(() => T3.E.som === T3_TANDAS - 1)));
      const w = T3.cv.width;
      T3.ms = 1000; T3.antes = performance.now(); t3Pintar();
      a.push(await esperar(() => T3.cv.width < w));
      a.push(await esperar(() => T3.cv.width === w));
      a.push(T3.gl.getError() === 0);
      const pared = document.querySelector('[data-t3c="pared"]');
      a.push(!!pared && pared.checked);
      vista3D(false);
      return JSON.stringify(a);
    })()`)
    );
    ok(A.length === 6 && A.every(Boolean), `luz, afinado de sombras, modo rápido y pared ${A}`);
    const B = await J(`(() => {
      const ab = [];
      document.querySelector('#ws .rs[data-ver3d=""]').click(); ab.push(!$("e3Dlg").hidden); vista3D(false);
      const d = document.createElement("div"); document.body.append(d);
      d.innerHTML = [cardDetalles, cardTableros, cardTableroGeneral, cardMedidores].map(f => f(LAST)).join("");
      const K = [...d.querySelectorAll("[data-ver3d]")];
      ab.push(K.map(b => b.dataset.ver3d).join() === "tierra,t-" + LAST.tabs[0].tab + ",tg,bm");
      K.slice(1).forEach(b => { b.click(); ab.push(!$("e3Dlg").hidden && E3_SEL === b.dataset.ver3d); vista3D(false); });
      K[0].click(); ab.push(!$("ptDlg").hidden && !!document.querySelector("#ptVista canvas")); puestaTierra(false); d.remove();
      return ab;
    })()`);
    ok(B.length === 6 && B.every(Boolean), `se abre desde la cinta y con «Ver en 3D» de cada plano ${B}`);
  });

  prueba(
    "Revisión del motor: sección mínima 2.5 mm² (030-002), reserva (050-108), material de la varilla (060-702), cocina (050-300) y termas en departamentos (050-202)",
    async ok => {
      await ejemplo("uni");
      ok(
        (await J("[...$('sminD').options].map(o => o.value).join()")) === "2.5,4" &&
          (await J("normalizar({ sminD: '1.5' }).campos.sminD")) === "2.5" &&
          (await J("ctx({ ...estado(), sminD: '1.5' }).sminD")) === 2.5,
        "circuitos derivados con 2.5 mm² como mínimo: sin la opción de 1.5, y un proyecto antiguo con 1.5 se abre con 2.5"
      );
      ok(
        (await J("alertas({ ...LAST, c: { ...LAST.c, reserva: 1 } }).find(a => a[1] === '050-108(2)')[0]")) ===
          "warn" && (await J("alertas(LAST).find(a => a[1] === '050-108(2)')[0]")) === true,
        "con menos de dos espacios de reserva, aviso ámbar de la Regla 050-108(2); con dos, conforme"
      );
      ok(
        (await J(
          "[['cu', 0.0127], ['acu', 0.0127], ['acu', 0.0159]].map(([mat, dv]) => pozo({ ...LAST.c.pat, mat, dv }).okD).join()"
        )) === "true,false,true",
        'varilla: la de cobre de 1/2" cumple; la de acero recubierto de cobre pide 5/8"'
      );
      await ev("parametros(true); document.querySelector('[data-ppt=pat]').click(); 1");
      ok(
        /060-702/.test(await ev("document.querySelector('[data-ppc=dvMat] .pp-tag').textContent")) &&
          (await J("DEFV.dvMat")) === "cu",
        "el material de la varilla está en Parámetros › Tierra y metrado (cobre por defecto, Regla 060-702)"
      );
      await ev("parametros(false); 1");
      ok(
        (await J(
          "(q => [q.r300.Pd, +q.Id.toFixed(1), q.itm, +q.I.toFixed(1)].join())(circuito({ tab: 'TG', id: 'C-9', desc: 'Cocina', tipo: 'Cocina eléctrica', n: 1, P: 5000, L: 10, fases: 1, coc: 5000 }, { ...LAST.c, fp: 0.9 }, 0, 0))"
        )) === "8000,40.4,50,25.3",
        "cocina de 5 kW: interruptor con la demanda de 8 kW de la Regla 050-300 y caída de tensión con su carga real"
      );
      ok(
        (await J(
          "[mdVivienda({ area: 80, coc: 6000, cal: 2000, cal15: 2000, aire: 0, otras: 0 }, true).sinAire, mdVivienda({ area: 80, coc: 6000, cal: 2000, cal15: 2000, aire: 0, otras: 0 }, false).sinAire, mdVivienda({ area: 80, coc: 0, cal: 1500, cal15: 0, aire: 0, otras: 0 }, true).sinAire].join()"
        )) === "9000,10500,2500",
        "termas: al 100 % en la vivienda (050-200); en un departamento con las otras cargas (25 % con cocina) y las de 1500 W o menos cubiertas por la carga básica (050-202)"
      );
    }
  );
};
