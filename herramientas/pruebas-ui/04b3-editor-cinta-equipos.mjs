/* Pruebas de la interfaz · Editor de diseño: tubería al borde de los artefactos, cinta en una laptop, presentación, circuito desplegable, equipos modernos y vista 3D.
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
};
