/* Pruebas de la interfaz · Niveles de iluminación, respaldo de todos los proyectos y la mudanza a Firebase Hosting
   (sitio de pruebas por su dirección, aviso en la dirección vieja con su respaldo, derechos de autor).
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
  prueba(
    "Niveles de iluminación: EM.010 por defecto, criterio del proyectista, bajo norma y ambientes propios",
    async ok => {
      await ev(
        `(() => { document.querySelectorAll(".welcome").forEach(x => (x.hidden = true)); cargarEjemplo("com"); document.body.classList.remove("sin-acceso", "wl-open"); document.querySelectorAll(".welcome, #acceso").forEach(x => (x.hidden = true)); return 1; })()`
      );
      await esperar(300);
      ok(
        await ev("ambTipo('com15').lux === 200 && ambTipo('com15').em === '5.3' && ambTipo('com10').lux === null"),
        "catálogo del Anexo: «Cantinas, tabernas» 200 lx (5.3) y el salón multiuso sin valor"
      );
      await ev("document.querySelector('[data-act=\"lux\"]').click(); 1");
      await esperar(200);
      ok(
        await ev(
          "!$('ambDlg').hidden && AM_TAB === 'lux' && document.querySelectorAll('#lxLista .lx-fila').length > 150"
        ),
        "ventana con todos los ambientes"
      );
      const poner = async (k, v) =>
        ev(
          `(() => { const el = document.querySelector('[data-lx="${k}"]'); el.value = "${v}"; el.dispatchEvent(new Event("input", { bubbles: true })); return 1; })()`
        );
      await poner("com15", 300);
      await poner("com14", 80);
      await poner("com9", 500);
      ok(
        (await ev("ambTipo('com15').est + ',' + ambTipo('com14').est + ',' + Object.hasOwn(LUX.v, 'com9')")) ===
          "criterio,bajo,false",
        "mayor: criterio; menor: bajo norma; igual a la norma: no se guarda"
      );
      await ev("document.querySelector('[data-lxb=\"nuevo\"]').click(); 1");
      await ev(
        `(() => { const n = document.querySelector('[data-lx-n="u1"]'); n.value = "Pista de baile"; n.dispatchEvent(new Event("input", { bubbles: true })); return 1; })()`
      );
      await poner("u1", 150);
      ok(
        await ev(
          "(() => { const o = estado(); LUX = luxVacio(); aplicar(o); return LUX.v.com15 === 300 && LUX.prop[0].n === 'Pista de baile' && LUX.prop[0].lux === 150; })()"
        ),
        "los niveles y el ambiente propio se guardan con el proyecto"
      );
      ok(await ev("luxRecordado().prop.length === 1"), "y se recuerdan para los proyectos nuevos");
      ok(
        (await ev("(luxRender(), document.querySelector('[data-lx-n=\"u1\"]').value)")) === "Pista de baile" &&
          /Propios del proyecto/.test(await ev("$('lxLista').textContent")),
        "el ambiente propio aparece en la ventana"
      );
      await ev("ambCerrar(); LUX = luxVacio(); luxRecordar(); 1");
    }
  );

  prueba(
    "Plano que falta en el navegador: se trae solo de la nube de la cuenta; si la nube no lo tiene, lo dice",
    async ok => {
      await ejemplo("uni");
      await abrirPlano();
      ok(!!(await ev("EPL && EPL.sha && PL_MOD && 1")), "plano abierto en el editor");
      // La «nube» de la prueba: una copia del plano; el navegador lo pierde
      const borrar = `plDb().then(db => new Promise(r => { const t = db.transaction("planos", "readwrite"); t.objectStore("planos").delete(EPL.sha); t.oncomplete = () => r(1); }))`;
      await ev(`plLeerArchivo(EPL.sha).then(a => { window.__pl = a; return ${borrar}; })`);
      await ev(
        `(() => { window.__bajar = nubeBajarPlano; window.__uid = NUBE.uid; NUBE.uid = "prueba"; NUBE.sinPlano.clear(); window.nubeBajarPlano = sha => plGuardarArchivo(sha, window.__pl); PL_MOD = null; PL_SHA = null; return plCargarGuardado().then(() => 1); })()`
      );
      ok(await ev("!!PL_MOD && $('plVacio').hidden"), "el editor lo trae de la nube y lo abre");
      // En la sincronización: el plano de un proyecto que ya estaba aquí sin su plano
      await ev(borrar);
      await ev(`(() => { PL_MOD = null; return nubePlanosFaltantes().then(() => 1); })()`);
      await esperar(500);
      ok(await ev("!!PL_MOD && $('plVacio').hidden"), "la sincronización trae los planos que faltan");
      // La nube no lo tiene: lo dice y no lo vuelve a pedir
      await ev(borrar);
      await ev(
        `(() => { window.__pedidos = 0; window.nubeBajarPlano = async () => { window.__pedidos++; }; PL_MOD = null; PL_SHA = null; return plCargarGuardado().then(() => nubePlanosFaltantes()).then(() => 1); })()`
      );
      ok(
        await ev(
          "!PL_MOD && !$('plVacio').hidden && /Tampoco está en la nube/.test($('plVacioS').textContent) && __pedidos === 1"
        ),
        "si la nube no lo tiene, el aviso lo dice y no se pide otra vez"
      );
      await ev(
        `(() => { window.nubeBajarPlano = __bajar; NUBE.uid = __uid; NUBE.sinPlano.clear(); return plGuardarArchivo(EPL.sha, __pl).then(() => 1); })()`
      );
    }
  );

  prueba("Respaldo: descargar todos los proyectos con sus planos y restaurarlos", async ok => {
    await ejemplo("uni");
    await ev(
      `(() => { const L = libLoad(); Object.keys(L).forEach(k => delete L[k]); libSave(L); ponerDato("p_nombre", "Casa respaldada"); PRESU = presuVacio(); saveDraft(); setTab("proy"); return 1; })()`
    );
    await esperar(300);
    const id = await ev("PID");
    ok(
      /Aún no ha descargado un respaldo/.test(await ev(`$("respSt").textContent`)),
      "el recuadro Respaldo avisa que no hay uno"
    );
    await ev(
      `window.__desc = window.descargarLocal; window.descargarLocal = (b, n) => { window.__blob = b; window.__nom = n; }; 1`
    );
    await ev(`respDescargar().then(() => 1)`);
    const R = JSON.parse(await ev(`__blob.text()`));
    ok(
      R.app === "JMG-ELECTRIC" &&
        R.tipo === "respaldo" &&
        R.proyectos.length === 1 &&
        /Respaldo \d{4}-\d\d-\d\d\.json$/.test(await ev("__nom")),
      "el respaldo lleva los proyectos en un archivo"
    );
    ok(/Último respaldo:/.test(await ev(`$("respSt").textContent`)), "y recuerda la fecha del último");
    // Eliminado por error: vuelve con el respaldo
    await ev(`(() => { const L = libLoad(); delete L["${id}"]; libSave(L); renderProy(); return 1; })()`);
    await ev(`__blob.text().then(t => { respLeer(new File([t], "r.json")); return 1; })`);
    await esperar(400);
    ok(
      await ev(
        `!$("cfmDlg").hidden && /Se agregarán/.test($("cfmTxt").textContent) && /Casa respaldada/.test($("cfmTxt").textContent)`
      ),
      "antes de restaurar, muestra qué se agrega"
    );
    await ev("cerrarCfm(true); 1");
    await esperar(400);
    ok(
      await ev(`!!libLoad()["${id}"] && libLoad()["${id}"].p_nombre === "Casa respaldada"`),
      "el proyecto eliminado vuelve"
    );
    await ev(`__blob.text().then(t => { respLeer(new File([t], "r.json")); return 1; })`);
    await esperar(300);
    ok(
      await ev(`$("cfmDlg").hidden && /al día/.test($("toast").textContent)`),
      "si ya está al día, no pregunta ni cambia nada"
    );
    ok(
      (await ev("NUBE_CARPETA")) === "proyectos" && (await ev("NUBE_PRE")) === "jmg-electric-nube",
      "el sitio oficial usa su carpeta de la nube (el de pruebas, proyectos-beta)"
    );
    await ev(
      `(() => { window.descargarLocal = __desc; const L = libLoad(); Object.keys(L).forEach(k => delete L[k]); libSave(L); return 1; })()`
    );
  });

  prueba(
    "Mudanza: el sitio de pruebas se reconoce por su dirección; en la dirección vieja, aviso con la nueva y el respaldo (y Ocultar); derechos de autor en el ingreso y en Acerca de",
    async ok => {
      const r = await J(`(() => {
        const beta = [sitioBeta('/', 'jmg-electric-beta.web.app'), sitioBeta('/', 'jmg-electric.web.app'), sitioBeta('/jmg-electric-beta/', 'localhost'), sitioBeta('/jmg-electric/', 'jorgemiguelc16.github.io')];
        mudAviso('jmg-electric.web.app');
        const nueva = !!document.querySelector('.mudanza');
        let pidio = 0;
        const rd = window.respDescargar;
        window.respDescargar = () => pidio++;
        mudAviso('jorgemiguelc16.github.io');
        const m = document.querySelector('.mudanza'), con = document.body.classList.contains('con-mudanza');
        const enlace = m && m.querySelector('a.btn').getAttribute('href');
        m.querySelector('[data-mud="resp"]').click();
        m.querySelector('[data-mud="ocultar"]').click();
        window.respDescargar = rd;
        const t = s => (document.querySelector(s) || {}).textContent.replace(/\\s+/g, ' ');
        return { beta, nueva, con, enlace, pidio, quitado: !document.querySelector('.mudanza') && !document.body.classList.contains('con-mudanza'),
          ingreso: /© 2026 Jorge Miguel Condori Huayllani\\. Todos los derechos reservados/.test(t('.acc-pie')),
          acerca: /Todos los derechos reservados/.test(t('.derechos')) && /D\\. Leg\\. 822/.test(t('.derechos')) };
      })()`);
      ok(
        JSON.stringify(r.beta) === "[true,false,true,false]",
        "el sitio de pruebas se reconoce por su dirección " + JSON.stringify(r.beta)
      );
      ok(
        !r.nueva && r.con && r.enlace === "https://jmg-electric.web.app/" && r.pidio === 1 && r.quitado,
        "el aviso sale solo en la dirección vieja, lleva a la nueva, descarga el respaldo y se oculta " +
          JSON.stringify(r)
      );
      ok(r.ingreso && r.acerca, "derechos de autor en el ingreso y en Acerca de");
    }
  );
};
