/* Pruebas de la interfaz · Plano en PDF (js/editor/plano/plano-pdf.js) y potencias de los equipos modernos en Parámetros.
   Se cargan desde herramientas/pruebas-ui.mjs, en el orden del nombre del archivo; reciben los ayudantes comunes. El PDF
   es de prueba, escrito por herramientas/pdf-prueba.js. */
import { createRequire } from "node:module";
const { pdfPrueba } = createRequire(import.meta.url)("../pdf-prueba.js");
export default ({
  prueba,
  ev,
  J,
  cdp,
  esperar,
  join,
  writeFileSync,
  mkdtempSync,
  tmpdir,
  poner,
  clic,
  ejemplo,
  OX,
  OY,
  abrirPlano
}) => {
  const dir = mkdtempSync(join(tmpdir(), "jmg-pdf-"));
  // Elige un PDF en el editor, como si el usuario lo eligiera
  const elegir = async (nombre, op, hasta) => {
    const f = join(dir, nombre);
    writeFileSync(f, pdfPrueba(op));
    await cdp("DOM.enable");
    const doc = await cdp("DOM.getDocument", {}),
      q = await cdp("DOM.querySelector", { nodeId: doc.result.root.nodeId, selector: "#plArchivo" });
    await cdp("DOM.setFileInputFiles", { nodeId: q.result.nodeId, files: [f] });
    for (let i = 0; i < 100 && !(await ev(hasta)); i++) await esperar(100);
    await esperar(100);
  };
  const LISTO = "!!PL_MOD && $('plCarga').hidden";
  prueba("Plano en PDF: se convierte, toma su escala, ofrece ocultar las instalaciones y se guarda", async ok => {
    await ejemplo("uni");
    await ev("abrirWS(); document.querySelector('[data-tab-r=\"diseno\"]').click()");
    await clic('#ws > .ap-ribbon [data-pl="editor"]');
    await elegir("casa.pdf", {}, LISTO);
    ok(
      await ev("EPL && EPL.nombre === 'casa.pdf' && EPL.f === 1 && EPL.de === 'cotas'"),
      "abierto en metros, con la escala según las cotas"
    );
    ok(/escala 1:50, según las cotas/.test(await ev("$('toast').textContent")), "el aviso dice la escala y su origen");
    ok(
      /IE-ALUMBRADO/.test(await ev("$('cfmDlg').hidden ? '' : $('cfmTxt').textContent")) &&
        !/A-MURO/.test(await ev("$('cfmTxt').textContent")),
      "ofrece ocultar solo las capas de instalaciones"
    );
    await ev("cerrarCfm(true); 1");
    ok(
      await ev(
        "EPL.ocultas.includes('IE-ALUMBRADO') && EPL.ocultas.includes('A-OCULTA') && !EPL.ocultas.includes('A-MURO')"
      ),
      "quedan ocultas (y la que venía apagada); los muros, visibles"
    );
    // El plano sirve para el diseño: el ambiente de la derecha, con la puerta cerrada y sin cortarse en la viga
    const A = await J(`(() => {
      const M = PL_MOD.trazos.find(t => t.capa === "A-MURO" && t.c && t.k === "l").p,
        x0 = Math.min(M[0], M[2], M[4]), y0 = Math.min(M[1], M[3], M[5]);
      EPL.plantas = [{ n: "1er piso", x0: x0 - 0.5, y0: y0 - 0.5, x1: x0 + 10.5, y1: y0 + 8.5 }];
      const r = dpAreaDetectar([x0 + 7, y0 + 4], false, null, {}), p = (r.pts || []).flat();
      let a = 0;
      for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length; a += p[i] * p[j + 1] - p[j] * p[i + 1]; }
      return Math.abs(a / 2);
    })()`);
    ok(Math.abs(A - 48) < 0.6, `ambiente de 6 × 8 m reconocido (${A.toFixed(2)} m²)`);
    await ev("edCambio(); 1");
    await esperar(900);
    // Se guarda convertido: al volver a abrir, el lector de PDF ya no hace falta
    ok(await ev("PLANO && PLANO.nombre === 'casa.pdf'"), "guardado en el proyecto");
    await ev("PL_MOD = null; plCargarGuardado(); 1");
    for (let i = 0; i < 60 && !(await ev(LISTO)); i++) await esperar(100);
    ok(await ev("!!PL_MOD && PL_MOD.version === 'AC1027' && !!PL_MOD.capas['A-MURO']"), "el plano guardado es un DXF");
    await ev("DS_SEL.clear(); PLH.obj = -1; edProps(); 1");
    ok(/PDF \(convertido a DXF\)/.test(await ev("$('edPropC').textContent")), "Propiedades dice que viene de un PDF");
    // «DXF con la arquitectura»: el diseño dentro del plano convertido
    ok(
      await ev("plLeerArchivo(EPL.sha).then(a => !!laDxfCompleto(laTextoDe(a.buf)))"),
      "el diseño se exporta sobre el plano convertido"
    );
    // Varias páginas: pregunta cuáles; cancelar no cambia nada
    await elegir("torre.pdf", { paginas: 3 }, "!$('cfmDlg').hidden");
    ok(
      (await ev("$('cfmT').textContent")) === "El PDF tiene 3 páginas" && (await ev("$('pdfPags').value")) === "1-3",
      "con varias páginas pregunta cuáles abrir"
    );
    await ev("cerrarCfm(false); 1");
    await esperar(300);
    ok(await ev("EPL.nombre === 'casa.pdf' && $('plCarga').hidden"), "cancelar deja el plano como estaba");
    await elegir("torre.pdf", { paginas: 3 }, "!$('cfmDlg').hidden");
    await poner("#pdfPags", "1, 3");
    await ev("cerrarCfm(true); 1");
    for (let i = 0; i < 80 && !(await ev("EPL.nombre === 'torre.pdf' && $('plCarga').hidden")); i++) await esperar(100);
    ok(
      (await ev("PL_MOD.trazos.filter(t => t.capa === 'A-MURO' && t.c && t.k === 'l').length")) === 2,
      "se abren las dos páginas elegidas"
    );
    await ev("cerrarCfm(false); 1");
    // Escaneado: lo dice y no cambia el plano
    await elegir("foto.pdf", { imagen: true }, "/escaneado/.test($('toast').textContent)");
    ok(
      await ev("EPL.nombre === 'torre.pdf' && /es una imagen/.test($('toast').textContent)"),
      "un PDF escaneado avisa que es una imagen"
    );
    await ev("edCancelar(); cerrarCfm(true); 1");
  });
  prueba("Potencias de los equipos modernos: en Parámetros, para los que no tienen la suya", async ok => {
    await ejemplo("uni");
    await abrirPlano();
    const ids = await J(`(() => {
      const s = (k, x) => dsAgregar({ t: "sim", k, x: ${OX} + x, y: ${OY} + 4, r: 0, capa: DS_SIS[DS_CAT[k].s].capa, ...eqIniciales(k) }).id,
        r = { nvr: s("nvr", 2), ve: s("cargVE", 3), cam: s("cam", 4) };
      edCambio();
      return r;
    })()`);
    const pot = id => ev(`dsPotEl(dsD().els.find(e => e.id === "${id}"))`);
    ok(
      (await pot(ids.nvr)) === 60 && (await pot(ids.ve)) === 7040,
      "por defecto, 60 W el grabador y 7040 W el cargador"
    );
    ok(
      (await ev(`poOrigen(dsD().els.find(e => e.id === "${ids.nvr}"))`)) === "Parámetros",
      "la ventana Potencias dice que sale de Parámetros"
    );
    // Parámetros › Cargas y circuitos
    await ev("parametros(true); PP_BUS = ''; PP_TAB = 'car'; renderParam(); 1");
    ok(
      (await ev("document.querySelectorAll('#ppBody [data-pp^=eq]').length")) >= 9 &&
        (await J("ppOrigen(HLP.eqNvr)"))[1] === "Criterio",
      "sus nueve datos están en Cargas y circuitos, rotulados Criterio"
    );
    await poner('#ppBody [data-pp="eqCargVE"]', 3520);
    await poner('#ppBody [data-pp="eqPoeCam"]', 8);
    await clic('#ppDlg [data-pa="ok"], #ppDlg .vw-btn.def');
    await esperar(300);
    ok(
      (await ev("PROY.eqCargVE")) === "3520" && (await pot(ids.ve)) === 3520,
      "cambiada a 3520 W, el cargador del plano la toma"
    );
    ok((await J("eqPoe('nvr')")).p === 70, "el botón PoE del grabador usa los 8 W por cámara de Parámetros");
    // La potencia propia manda
    await ev(`dsD().els.find(e => e.id === "${ids.ve}").p = 7400; edCambio(); ponerDato("eqCargVE", 2200); 1`);
    ok((await pot(ids.ve)) === 7400, "con potencia propia, la de Parámetros no la cambia");
    await ev("edCancelar(); cerrarCfm(true); 1");
  });
};
