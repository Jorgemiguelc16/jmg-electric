/* Pruebas de la interfaz · Editor de diseño: conmutaciones, colocar tomacorrientes e interruptores, asignar circuitos, trazar tuberías, área del piso y pasos del diseño.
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
  prueba("Conmutaciones: crear con lo elegido, tres y cuatro vías, revisión, sugerencias y deshacer", async ok => {
    await ejemplo("uni");
    await abrirPlano();
    await ev("document.body.classList.remove('sin-acceso'); $('acceso').hidden = true; 1");
    // Un pasadizo de 8 m con dos luminarias encendidas por un interruptor simple («a») y otro interruptor sin letra
    const R = await J(`(() => {
      const X = ${OX}, Y = ${OY}, u = 1 / EPL.f, D = dsD();
      D.lums = [{ id: "L1", n: "Panel LED", w: 18, lm: 1800 }];
      dsAgregar({ t: "lin", c: true, capa: "E-AREAS", pts: [X, Y, X + 8 * u, Y, X + 8 * u, Y + 1.5 * u, X, Y + 1.5 * u], ar: { tp: "tech", n: "Pasadizo cm", amb: "pas" } });
      const l1 = dsAgregar({ t: "sim", k: "luz", x: X + 2 * u, y: Y + 0.75 * u, r: 0, capa: "E-ALUMBRADO", lt: "L1", enc: "a" }),
        l2 = dsAgregar({ t: "sim", k: "luz", x: X + 6 * u, y: Y + 0.75 * u, r: 0, capa: "E-ALUMBRADO", lt: "L1", enc: "a" }),
        s1 = dsAgregar({ t: "sim", k: "int", x: X + 0.3 * u, y: Y + 0.2 * u, r: 0, capa: "E-ALUMBRADO", enc: "a" }),
        s2 = dsAgregar({ t: "sim", k: "int", x: X + 7.7 * u, y: Y + 0.2 * u, r: 0, capa: "E-ALUMBRADO" }),
        s3 = dsAgregar({ t: "sim", k: "int", x: X + 4 * u, y: Y + 0.2 * u, r: 0, capa: "E-ALUMBRADO" });
      edCambio();
      return [l1, l2, s1, s2, s3].map(e => JSON.stringify(e.id));
    })()`);
    const [L1, L2, S1, S2, S3] = R,
      el = id => `dsD().els.find(e => e.id === ${id})`,
      elegir = ids => ev(`DS_SEL.clear(); [${ids.join(",")}].forEach(i => DS_SEL.add(i)); plSobreDibujar(); 1`),
      grupo = `cmGrupos().find(g => g.ints.some(e => e.id === ${S1}))`;
    ok(
      !!(await J("!!document.querySelector('#editor [data-pl=\"conm\"]')")),
      "botón «Conmutaciones» en Insertar › Colocar"
    );
    await ev("cmAbrir(); 1");
    ok(
      !(await J("$('cmDlg').hidden")) && /Aún no hay conmutaciones/.test(await ev("$('cnC').textContent")),
      "se abre, sin conmutaciones todavía"
    );
    ok(
      /Pasadizo cm de 8[.,]0 m/.test(await ev("$('cnC').textContent")),
      "sugiere conmutar el pasadizo de 8 m (criterio: desde 6 m)"
    );
    // Crear con lo elegido: dos interruptores y dos luminarias
    await elegir([S1, S2, L1, L2]);
    ok(
      /2 interruptores, 2 luminarias/.test(await ev("$('cmDlg').querySelector('[data-cm=crear]').textContent")),
      "el botón cuenta lo elegido en el plano"
    );
    await clic('#cmDlg [data-cm="crear"]');
    const g1 = await J(
      `(() => { const g = ${grupo}; return g && { letra: g.letra, n: g.ints.length, l: g.lums.length, k: g.ints.map(e => e.k).join(), av: g.avisos.length }; })()`
    );
    ok(
      g1 && g1.n === 2 && g1.l === 2 && g1.k === "int3,int3" && g1.av === 0 && g1.letra !== "a",
      `conmutación creada: los dos pasan a tres vías, letra nueva «${g1 && g1.letra}», sin avisos`
    );
    ok(
      (await J(
        `[${L1}, ${L2}, ${S2}].every(i => dsD().els.find(e => e.id === i).enc === ${JSON.stringify(g1.letra)})`
      )) &&
        /Correcta/.test(await ev("$('cnC').textContent")) &&
        !/Pasadizo cm de 8/.test(await ev("$('cnC').textContent")),
      "luminarias e interruptores con la misma letra; la tarjeta dice «Correcta» y la sugerencia se va"
    );
    // Cambiar un extremo a cuatro vías: falta uno de tres vías (ventana y Revisión del diseño)
    await poner(`#cnC [data-cm-k=${JSON.stringify(JSON.parse(S2))}]`, "int4");
    const rev = await J(
      "(() => { const L = []; dpVerifNorma((t, txt) => L.push(txt)); return L.filter(x => /Conmutación/.test(x)); })()"
    );
    ok(
      (await J(`${el(S2)}.k`)) === "int4" &&
        (await J(`${grupo}.avisos.map(x => x.k).join()`)) === "falta" &&
        rev.length === 1,
      `con un solo extremo de tres vías, avisa en la ventana y en la Revisión (${rev})`
    );
    await poner(`#cnC [data-cm-k=${JSON.stringify(JSON.parse(S2))}]`, "int3");
    // Agregar un tercer punto: pasa a cuatro vías
    await elegir([S3]);
    await clic(`#cnC .cm-g [data-cm="mas"]`);
    ok(
      (await J(`${el(S3)}.k`)) === "int4" &&
        (await J(`${grupo}.ints.length`)) === 3 &&
        (await J(`${grupo}.avisos.length`)) === 0,
      "el tercer interruptor entra como de cuatro vías (en medio), sin avisos"
    );
    await clic(`#cnC .cm-g [data-cm="menos"]`);
    ok(
      !(await J(`'enc' in ${el(S3)}`)) && (await J(`${grupo}.ints.length`)) === 2,
      "«Quitar lo elegido» lo saca de la conmutación"
    );
    // Un interruptor simple con la misma letra no conmuta
    await ev(
      `(() => { const s = ${el(S3)}; s.k = "int"; s.enc = ${JSON.stringify(g1.letra)}; edCambio(); return 1; })()`
    );
    ok(
      (await J(`${grupo}.avisos.map(x => x.k).join()`)) === "uni",
      "avisa si un interruptor simple tiene la misma letra"
    );
    // Deshacer
    await ev("edHist(-1); 1");
    ok((await J(`${grupo}.uni.length`)) === 0, "deshacer quita el cambio");
    await clic('#cmDlg [data-cm="cerrar"]');
    ok(await J("$('cmDlg').hidden"), "se cierra");
    await clic('[data-ed="cancelar"]');
    await ev(
      "document.querySelector('.welcome:not([hidden]) .vw-btn.def, .welcome:not([hidden]) .btn:not(.sec)')?.click(); 1"
    );
  });

  prueba("Colocar tomacorrientes: reglas del CNE 150-702, puertas, vista previa y deshacer", async ok => {
    await ejemplo("uni");
    await abrirPlano();
    await ev("document.body.classList.remove('sin-acceso'); $('acceso').hidden = true; 1");
    // Las reglas, en metros (f = 1), sobre ambientes rectangulares
    const T = await J(`(() => {
    const r = (w, h) => [0, 0, w, 0, w, h, 0, h],
      t = (pts, amb, pu = [], m2 = 0) => ctTomas(pts, CT_REGLA[amb], pu, 1, 0, m2),
      // Dormitorio 4 × 4.5 con la puerta (hoja de 0.9 m) en la esquina de abajo a la izquierda
      pu = [{ x: 0.1, y: 0, r: 0.9 }],
      d = t(r(4, 4.5), "dorm", pu),
      lejos = d.pos.every(p => Math.hypot(p.x - 0.1, p.y) >= 0.9 + 0.15 - 1e-6),
      pegados = d.pos.every(p => Math.min(Math.abs(p.x), Math.abs(p.x - 4), Math.abs(p.y), Math.abs(p.y - 4.5)) < 1e-6),
      dentro = d.pos.every(p => plDentro(p.x + p.nx * 0.1, p.y + p.ny * 0.1, r(4, 4.5)));
    return {
      dorm: [d.pos.length, +d.util.toFixed(2), +d.hueco.toFixed(2), lejos, pegados, dentro],
      sinPuerta: t(r(4, 4.5), "dorm").pos.length,
      coc: t(r(4, 3), "coc").pos.length,
      gar: t(r(6, 5), "gar", [], 30).pos.length,
      pas: t(r(10, 1.2), "pas").pos.length,
      bano: t(r(2, 1.5), "bano").pos.length,
      arm: t(r(2, 1), "arm").pos.length,
      corto: t([0, 0, 0.8, 0, 0.8, 0.8, 0, 0.8], "bano", [{ x: 0.4, y: 0, r: 0.7 }]).pos.length
    };
  })()`);
    ok(
      T.dorm[0] === 4 && T.dorm[1] === 14.8 && T.dorm[2] <= 2 && T.dorm[3] && T.dorm[4] && T.dorm[5],
      `dormitorio 4 × 4.5 con puerta: 4 en 14.80 m de pared útil (sin 1.15 m abajo y 1.05 m a la izquierda), ningún punto a más de 2 m (${T.dorm[2]}), lejos de la puerta, pegados al muro y mirando adentro`
    );
    ok(T.sinPuerta === 5, `sin puerta, todo el contorno (17 m): 5 (${T.sinPuerta})`);
    ok(T.coc === 4, `cocina 4 × 3: 3 en el mostrador (cada 1.80 m) y 1 del refrigerador (${T.coc})`);
    ok(T.gar === 2 && T.pas === 2, `garaje de 30 m²: 2 espacios (${T.gar}); pasadizo de 10 m: 2 (${T.pas})`);
    ok(T.bano === 1 && T.arm === 0 && T.corto === 0, "baño: 1; clóset: ninguno; sin pared de 0.90 m: ninguno");
    ok(
      (await J("ctReglaTxt({ ...CT_PUBLICO })")) === "1 cada 10 m" &&
        (await J(
          "(() => { const m = MODE; MODE = 'multi'; const r = ctRegla({ amb: 'pas' }).r; MODE = m; return r; })()"
        )) === "150-700(12)",
      "pasadizo de uso público de un edificio: uno doble cada 10 m, 150-700(12)"
    );
    // En el plano: un dormitorio sin tomacorrientes, una sala con uno, una terraza y una oficina (no es vivienda)
    await J(`(() => {
    const X = ${OX}, Y = ${OY}, u = 1 / EPL.f, rc = (x0, y0, w, h, n, amb) => dsAgregar({ t: "lin", c: true, capa: "E-AREAS", pts: [X + x0 * u, Y + y0 * u, X + (x0 + w) * u, Y + y0 * u, X + (x0 + w) * u, Y + (y0 + h) * u, X + x0 * u, Y + (y0 + h) * u], ar: { tp: "tech", n, amb } });
    rc(0, 0, 4, 4.5, "Dorm auto", "dorm");
    rc(5, 0, 4, 3, "Sala auto", "sala");
    rc(10, 0, 3, 2, "Terraza auto", "terr");
    rc(14, 0, 4, 4, "Oficina auto", "ofi2");
    dsAgregar({ t: "sim", k: "toma", x: X + 5 * u, y: Y + 1.5 * u, r: 0, capa: "E-TOMACORRIENTES" });
    edCambio();
    return 1;
  })()`);
    await esperar(700);
    const nTo = "dsD().els.filter(ctEsToma).length",
      fila = nom => `ctPropuesta().find(x => x.nom === ${JSON.stringify(nom)})`;
    await ev("ambAbrir(); 1");
    await clic('#ambDlg [data-am="tomas"]');
    ok(
      !(await J("$('ctDlg').hidden")) && (await J("$('ambDlg').hidden")),
      "«Colocar tomacorrientes» abre su ventana desde Ambientes"
    );
    const F = await J(
      "[...document.querySelectorAll('#ctLista .ct-fila')].slice(1).map(f => [f.querySelector('[data-ct-si]').checked, f.textContent])"
    );
    const fx = n => F.find(f => f[1].includes(n)) || [false, ""];
    ok(
      fx("Dorm auto")[0] && /150-702\(3\)/.test(fx("Dorm auto")[1]),
      "el dormitorio viene marcado con su regla 150-702(3)"
    );
    ok(!fx("Sala auto")[0] && /ya tiene 1/.test(fx("Sala auto")[1]), "la sala que ya tiene uno no se toca");
    ok(
      fx("Terraza auto")[0] && (await J(`${fila("Terraza auto")}.k`)) === "tomaPA",
      "la terraza lleva el tomacorriente a prueba de agua (150-702(4))"
    );
    ok(!fx("Oficina auto")[0] && /no es de vivienda/.test(fx("Oficina auto")[1]), "la oficina queda a criterio");
    // Vista previa; N vuelve a la ventana
    await clic('#ctDlg [data-ct="ver"]');
    const n = await J("CT.vista.reduce((s, x) => s + x.n, 0)");
    ok(
      (await J("$('ctDlg').hidden")) &&
        new RegExp(`¿Colocar ${n} tomacorrientes`).test(await ev("$('plCmdL').textContent")),
      "la vista previa pregunta en la línea de comandos"
    );
    await ev("CT.pedido('N'); 1");
    ok(!(await J("$('ctDlg').hidden")) && (await J(nTo)) === 1, "con N vuelve a la ventana sin colocar nada");
    // Colocar y volver a Ambientes; Ctrl+Z quita todo
    await clic('#ctDlg [data-ct="colocar"]');
    ok((await J(nTo)) === 1 + n && n >= 6, `colocados ${n} tomacorrientes`);
    ok(
      (await J("$('ctDlg').hidden")) && !(await J("$('ambDlg').hidden")) && (await J("AM_TAB")) === "amb",
      "al colocar se vuelve a Ambientes"
    );
    ok(
      (await J("dsD().els.filter(e => e.k === 'tomaPA').length")) === 1 &&
        (await J(`${fila("Dorm auto")}.ids.length`)) === (await J(`${fila("Dorm auto")}.n`)),
      "el dormitorio quedó con los suyos y la terraza con 1 a prueba de agua"
    );
    await ev("edHist(-1); 1");
    ok((await J(nTo)) === 1, "deshacer quita todos los colocados");
    // «Todos» reemplaza el de la sala
    await ev("ambCerrar(); ctAbrir(); $('ctModo').value = 'todos'; CT.render(); 1");
    const sa = await J(`${fila("Sala auto")}.n`);
    await clic('#ctDlg [data-ct="colocar"]');
    ok(
      (await J(`${fila("Sala auto")}.ids.length`)) === sa && sa >= 3,
      `«Todos» reemplaza el tomacorriente de la sala por los que pide la regla (${sa})`
    );
    await ev("$('ctModo').value = 'sin'; ambCerrar(); 1");
    await clic('[data-ed="cancelar"]');
    await ev(
      "document.querySelector('.welcome:not([hidden]) .vw-btn.def, .welcome:not([hidden]) .btn:not(.sec)')?.click(); 1"
    );
  });

  prueba(
    "Colocar interruptores: junto a la puerta, letras, escalera de tres vías y baño (170-326, 170-328)",
    async ok => {
      await ejemplo("uni");
      await abrirPlano();
      await ev("document.body.classList.remove('sin-acceso'); $('acceso').hidden = true; 1");
      /* En el plano (m): dormitorio, baño con ducha y escalera, con sus puertas hacia el pasadizo (muro de 0.20 m);
       el pasadizo ya tiene su interruptor. Cada puerta: bisagra en el borde del ambiente, hoja de 0.80 m cerrada a
       lo largo del muro y abierta hacia adentro */
      await J(`(() => {
    const X = ${OX}, Y = ${OY}, u = 1 / EPL.f, D = dsD(),
      P = (x, y) => [X + x * u, Y + y * u],
      rc = (x0, y0, x1, y1, n, amb) => dsAgregar({ t: "lin", c: true, capa: "E-AREAS", pts: [...P(x0, y0), ...P(x1, y0), ...P(x1, y1), ...P(x0, y1)], ar: { tp: "tech", n, amb } }),
      puerta = (hx, hy, e) => {
        const p = [];
        for (let i = 0; i <= 8; i++) {
          const a = (-Math.PI / 2) * (i / 8);
          p.push(...P(hx + 0.8 * Math.cos(a), hy + 0.8 * Math.sin(a)));
        }
        PL_MOD.trazos.push({ ent: "ARC", capa: "A-PUERTAS", p, e });
      };
    D.lums = [{ id: "L1", n: "Panel LED", w: 40, lm: 4000 }];
    rc(0, 0, 4, 4.5, "Dorm int", "dorm");
    rc(4.2, 2.7, 6.2, 4.5, "Baño int", "bano");
    rc(7, 0, 9, 4.5, "Esc int", "esc");
    rc(0, 4.7, 9, 6, "Pas int", "pas");
    puerta(0.3, 4.5, 990001);
    puerta(4.4, 4.5, 990002);
    puerta(7.2, 4.5, 990003);
    PL_MOD.trazos.push({ ent: "LINE", capa: "A-DUCHA", p: [...P(5.4, 3.8), ...P(6.1, 4.4)], e: 990004 });
    const luz = (x, y, enc) => dsAgregar({ t: "sim", k: "luz", x: X + x * u, y: Y + y * u, r: 0, capa: "E-ALUMBRADO", lt: "L1", ...(enc ? { enc } : {}) });
    luz(2, 2, "c");
    luz(5.2, 3.2);
    luz(8, 2);
    luz(4, 5.3, "a");
    dsAgregar({ t: "sim", k: "int", x: X + 1 * u, y: Y + 5.9 * u, r: 0, capa: "E-ALUMBRADO", enc: "a" });
    edCambio();
    return 1;
  })()`);
      await esperar(700);
      const fila = nom => `itPropuesta().find(x => x.nom === ${JSON.stringify(nom)})`,
        enM = nom =>
          J(
            `(() => { const x = ${fila(nom)}, u = 1 / EPL.f; return x && x.P && [+((x.P.x - ${OX}) / u).toFixed(2), +((x.P.y - ${OY}) / u).toFixed(2)]; })()`
          ),
        nInt = "dsD().els.filter(dsEsInt).length";
      await ev("ambAbrir(); 1");
      await clic('#ambDlg [data-am="ints"]');
      ok(
        !(await J("$('itDlg').hidden")) && (await J("$('ambDlg').hidden")),
        "«Colocar interruptores» abre su ventana desde Ambientes"
      );
      const F = await J(
        "[...document.querySelectorAll('#itLista .it-fila')].slice(1).map(f => [f.querySelector('[data-it-si]').checked, f.textContent])"
      );
      const fx = n => F.find(f => f[1].startsWith(n)) || [false, ""];
      ok(
        fx("Dorm int")[0] && fx("Baño int")[0] && fx("Esc int")[0] && /Pas int/.test(fx("Dorm int")[1]),
        "dormitorio, baño y escalera vienen marcados, con su puerta hacia el pasadizo"
      );
      ok(!fx("Pas int")[0] && /ya tiene 1/.test(fx("Pas int")[1]), "el pasadizo que ya tiene interruptor no se toca");
      const pd = await enM("Dorm int");
      ok(
        pd && pd[0] === 1.25 && pd[1] === 4.5 && (await J(`${fila("Dorm int")}.letra`)) === "c",
        `dormitorio: del lado de la manija, a 0.15 m del vano (${pd}), con la letra que ya tenían sus luminarias (c)`
      );
      const pb = await enM("Baño int");
      ok(
        (await J(`${fila("Baño int")}.fuera`)) && pb && pb[1] === 4.7 && /170-326/.test(fx("Baño int")[1]),
        `baño con ducha junto a la puerta: el interruptor va por fuera, en el pasadizo (${pb}), 170-326(3)`
      );
      ok(
        (await J(`${fila("Esc int")}.k`)) === "int3" && /170-328\(1\)/.test(fx("Esc int")[1]),
        "escalera: interruptor de tres vías, 170-328(1)"
      );
      const le = await J("itPropuesta().filter(x => x.si).map(x => x.letra)");
      ok(
        new Set(le).size === le.length && !le.includes("a"),
        `letras distintas y sin repetir la del pasadizo (${le.join(", ")})`
      );
      // Vista previa; N vuelve a la ventana
      await clic('#itDlg [data-it="ver"]');
      ok(
        (await J("$('itDlg').hidden")) && /¿Colocar 3 interruptores/.test(await ev("$('plCmdL').textContent")),
        "la vista previa pregunta en la línea de comandos"
      );
      await ev("IT.pedido('N'); 1");
      ok(!(await J("$('itDlg').hidden")) && (await J(nInt)) === 1, "con N vuelve a la ventana sin colocar nada");
      // Colocar: los interruptores y las luminarias quedan con la misma letra; Ctrl+Z quita todo
      const antes = await J("itPropuesta().filter(x => x.si).map(x => [x.letra, x.lums])");
      await clic('#itDlg [data-it="colocar"]');
      ok((await J(nInt)) === 4, "colocados 3 interruptores");
      ok(
        await J(`(() => {
      const D = dsD();
      return ${JSON.stringify(antes)}.every(([l, lums]) => {
        return lums.every(id => D.els.find(e => e.id === id).enc === l) && D.els.some(e => dsEsInt(e) && e.enc === l);
      }) && D.els.filter(e => e.k === "int3").length === 1;
    })()`),
        "cada luminaria quedó con la letra de su interruptor; uno de tres vías en la escalera"
      );
      ok((await J("$('itDlg').hidden")) && !(await J("$('ambDlg').hidden")), "al colocar se vuelve a Ambientes");
      await ev("edHist(-1); 1");
      ok((await J(nInt)) === 1, "deshacer quita todos los colocados");
      await ev("PL_MOD.trazos = PL_MOD.trazos.filter(t => !(t.e >= 990001 && t.e <= 990004)); ambCerrar(); 1");
      await clic('[data-ed="cancelar"]');
      await ev(
        "document.querySelector('.welcome:not([hidden]) .vw-btn.def, .welcome:not([hidden]) .btn:not(.sec)')?.click(); 1"
      );
    }
  );
  prueba(
    "Asignar circuitos: Regla 070-3000, cocina, lavandería, carga especial, interruptores y deshacer",
    async ok => {
      await ejemplo("uni");
      await abrirPlano();
      await ev("document.body.classList.remove('sin-acceso'); $('acceso').hidden = true; 1");
      // Tablero TG; sala, cocina, lavandería (con terma) y dormitorio; luminarias de 600 W (alumbrado según la carga:
      // hasta el 80 % de 16 A, 2534 W con fp 0.9)
      await J(`(() => {
    const X = ${OX}, Y = ${OY}, u = 1 / EPL.f, D = dsD(),
      P = (x, y) => [X + x * u, Y + y * u],
      rc = (x0, y0, x1, y1, n, amb) => dsAgregar({ t: "lin", c: true, capa: "E-AREAS", pts: [...P(x0, y0), ...P(x1, y0), ...P(x1, y1), ...P(x0, y1)], ar: { tp: "tech", n, amb } }),
      s = (k, x, y, o = {}) => dsAgregar({ t: "sim", k, x: X + x * u, y: Y + y * u, r: 0, capa: DS_SIS[DS_CAT[k].s].capa, ...o });
    D.lums = [{ id: "L1", n: "Panel LED", w: 600, lm: 4000 }];
    s("tab", 5.5, 4.5, { nom: "TG" });
    rc(0, 0, 5, 4, "Sala ac", "sala");
    rc(6, 0, 9, 4, "Cocina ac", "coc");
    rc(10, 0, 12, 3, "Lavandería ac", "lav");
    rc(0, 5, 4, 9, "Dorm ac", "dorm");
    [[1, 1], [2.5, 2], [4, 3]].forEach(([x, y]) => s("luz", x, y, { lt: "L1", enc: "a" }));
    [[7, 1], [8, 3]].forEach(([x, y]) => s("luz", x, y, { lt: "L1" }));
    s("luz", 11, 1.5, { lt: "L1" });
    [[1, 6], [3, 8]].forEach(([x, y]) => s("luz", x, y, { lt: "L1" }));
    [[0.1, 1], [0.1, 3], [4.9, 1], [2, 3.9]].forEach(([x, y]) => s("toma", x, y));
    [[6.1, 1], [6.1, 3], [8.9, 2]].forEach(([x, y]) => s("toma", x, y));
    s("toma", 10.1, 1);
    [[0.1, 6], [3.9, 6], [2, 8.9]].forEach(([x, y]) => s("toma", x, y));
    s("terma", 11.5, 2.5);
    s("int", 4.8, 3.8, { enc: "a" });
    edCambio();
    return 1;
  })()`);
      await esperar(700);
      await ev("ambAbrir(); 1");
      await clic('#ambDlg [data-am="circ"]');
      ok(
        !(await J("$('acDlg').hidden")) && (await J("$('ambDlg').hidden")),
        "«Asignar circuitos» abre su ventana desde Ambientes"
      );
      const L = await J(`(() => {
      const D = dsD(), por = new Map(D.els.map(e => [e.id, e])), amb = e => (D.els.find(a => a.ar && plDentro(e.x, e.y, a.pts)) || { ar: {} }).ar.n;
      return acPropuesta().map(x => ({ cir: x.cir, tipo: x.tipo, ct: x.ct, n: x.els.length, P: x.P, amb: [...new Set(x.els.map(id => amb(por.get(id))))] }));
    })()`);
      const al = L.filter(x => x.tipo === "al"),
        lim = await J("0.8 * ctx(estado()).alItm * SIST.mono220.V * ctx(estado()).fp");
      ok(
        al.length === 3 && al.every(x => x.P <= lim + 1e-6) && al.reduce((s, x) => s + x.n, 0) === 8,
        `alumbrado de 4800 W en 3 circuitos, cada uno hasta el 80 % del ITM (${al.map(x => x.P).join(", ")} W ≤ ${Math.round(lim)} W)`
      );
      const amb = al.flatMap(x => x.amb);
      ok(
        new Set(amb).size === amb.length,
        `ningún ambiente partido entre circuitos de alumbrado (${al.map(x => x.amb.join("+")).join(" | ")})`
      );
      const ti = t => L.filter(x => x.tipo === t);
      ok(
        ti("tg").length === 1 && ti("tg")[0].n === 7 && ti("coc").length === 1 && ti("coc")[0].ct === "tc",
        "tomacorrientes de sala y dormitorio en un circuito (7 ≤ 12); los de la cocina en el suyo"
      );
      ok(
        ti("lav").length === 1 && ti("lav")[0].n === 1 && ti("esp").length === 1,
        "lavandería en su propio circuito (150-704(7)) y la terma en uno solo"
      );
      ok(
        L.map(x => x.cir).join(" ") === "C-1 C-2 C-3 C-4 C-5 C-6 C-7",
        `circuitos numerados en orden: alumbrado, tomacorrientes, cocina, lavandería y carga especial (${L.map(x => x.cir + ":" + x.tipo).join(" ")})`
      );
      // Vista previa; N vuelve a la ventana
      await clic('#acDlg [data-ac="ver"]');
      ok(
        (await J("$('acDlg').hidden")) && /¿Asignar 7 circuitos/.test(await ev("$('plCmdL').textContent")),
        "la vista previa pregunta en la línea de comandos"
      );
      await ev("ASC.pedido('N'); 1");
      ok(
        !(await J("$('acDlg').hidden")) && (await J("dsD().els.filter(e => e.cir).length")) === 0,
        "con N vuelve a la ventana sin asignar nada"
      );
      await clic('#acDlg [data-ac="colocar"]');
      const T = await J(`(() => {
      const D = dsD(), tb = D.els.find(e => e.k === "tab"), it = D.els.find(e => e.k === "int"),
        lu = D.els.find(e => e.k === "luz" && e.enc === "a");
      return { nc: tb.nc, ct: (tb.ct || []).join(","), cd: tb.cd || [], sin: D.els.filter(e => dsClase(e) && e.k !== "tab" && !e.cir).length,
        int: it.cir === lu.cir && it.tab === tb.id };
    })()`);
      ok(
        T.nc === 7 && T.ct === "al,al,al,tg,tc,tc,esp" && T.sin === 0,
        `el tablero queda con 7 circuitos y sus tipos (${T.ct}); ninguna salida sin circuito`
      );
      ok(T.cd.some(d => /^Sala ac/i.test(d)) && T.cd[6] === "Terma eléctrica", `descripciones: ${T.cd.join(" | ")}`);
      ok(T.int, "el interruptor toma el circuito de las luminarias de su letra");
      ok((await J("$('acDlg').hidden")) && !(await J("$('ambDlg').hidden")), "al asignar se vuelve a Ambientes");
      await ev("ambCerrar(); acAbrir(); 1");
      ok(
        /No hay salidas sin circuito/.test(await ev("$('acLista').textContent")),
        "con todo asignado no queda nada que repartir"
      );
      await ev("ASC.cerrar(false); edHist(-1); 1");
      ok(
        (await J("dsD().els.filter(e => e.cir).length")) === 0 &&
          !(await J("dsD().els.find(e => e.k === 'tab').nc || 0")),
        "deshacer quita los circuitos de las salidas y del tablero"
      );
      await clic('[data-ed="cancelar"]');
      await ev(
        "document.querySelector('.welcome:not([hidden]) .vw-btn.def, .welcome:not([hidden]) .btn:not(.sec)')?.click(); 1"
      );
    }
  );
  prueba(
    "Trazar tuberías: árbol desde el tablero, interruptor desde su luminaria, piso y techo, montante entre plantas",
    async ok => {
      await ejemplo("uni");
      await abrirPlano();
      await ev("document.body.classList.remove('sin-acceso'); $('acceso').hidden = true; 1");
      // Dos plantas; TG en la primera con C-1 (alumbrado: dos luminarias, su interruptor y una luminaria en la segunda
      // planta) y C-2 (dos tomacorrientes)
      await J(`(() => {
    const X = ${OX}, Y = ${OY}, u = 1 / EPL.f, D = dsD(),
      s = (k, x, y, o = {}) => dsAgregar({ t: "sim", k, x: X + x * u, y: Y + y * u, r: 0, capa: DS_SIS[DS_CAT[k].s].capa, ...o });
    EPL.plantas = [{ n: "1er piso", x0: X - u, y0: Y - u, x1: X + 11 * u, y1: Y + 8 * u }, { n: "2do piso", x0: X + 12 * u, y0: Y - u, x1: X + 24 * u, y1: Y + 8 * u }];
    plPreparar();
    const tb = s("tab", 1, 1, { nom: "TG", nc: 2, ct: ["al", "tg"] }), c1 = { tab: tb.id, cir: "C-1" }, c2 = { tab: tb.id, cir: "C-2" };
    s("luz", 3, 3, { ...c1, enc: "a" });
    s("luz", 7, 3, { ...c1, enc: "b" });
    s("int", 7, 6, { ...c1, enc: "a" });
    s("luz", 16, 3, { ...c1, enc: "a" });
    s("toma", 4, 0.2, c2);
    s("toma", 8, 0.2, c2);
    edCambio();
    return 1;
  })()`);
      await esperar(700);
      await ev("ambAbrir(); 1");
      await clic('#ambDlg [data-am="tubs"]');
      ok(
        !(await J("$('tuDlg').hidden")) && (await J("$('ambDlg').hidden")),
        "«Trazar tuberías» abre su ventana desde Ambientes"
      );
      const fila = c => `tuPropuesta().find(x => x.cir === "${c}")`;
      ok(
        (await J(`${fila("C-1")}.falta`)) === 1 &&
          /falta el montante a 2do piso/.test(await ev("$('tuLista').textContent")),
        "sin montante, la luminaria de la otra planta queda sin tubería y la fila lo avisa"
      );
      // Montante entre las dos plantas
      await J(`(() => {
    const X = ${OX}, Y = ${OY}, u = 1 / EPL.f,
      a = dsAgregar({ t: "sim", k: "subida", x: X + 9 * u, y: Y + 5 * u, r: 0, capa: "E-DIBUJO" }),
      b = dsAgregar({ t: "sim", k: "bajada", x: X + 21 * u, y: Y + 5 * u, r: 0, capa: "E-DIBUJO" });
    dpEnlazar(a, b);
    edCambio(); TU.render();
    return 1;
  })()`);
      const R = await J(`(() => {
      const D = dsD(), por = new Map(D.els.map(e => [e.id, e])), tb = D.els.find(e => e.k === "tab");
      return tuPropuesta().map(x => ({ cir: x.cir, n: x.segs.length, falta: x.falta, piso: x.piso,
        desdeTab: x.segs.filter(s => s.c0 === tb.id).length,
        mon: x.segs.filter(s => ["subida", "bajada"].includes((por.get(s.c0) || por.get(s.c1) || {}).k) || ["subida", "bajada"].includes((por.get(s.c1) || {}).k)).length,
        int: x.segs.filter(s => (por.get(s.c1) || {}).k === "int").map(s => por.get(s.c0).enc) }));
    })()`);
      const [r1, r2] = R;
      ok(
        r1.falta === 0 && r1.n === 5 && r1.desdeTab === 1 && r1.mon === 2,
        `alumbrado: 5 tuberías, una sola desde el tablero, por el montante a la otra planta (${JSON.stringify(r1)})`
      );
      ok(
        r1.int.length === 1 && r1.int[0] === "a" && !r1.piso,
        "el interruptor sale de la luminaria de su letra; alumbrado por el techo"
      );
      ok(r2.n === 2 && r2.desdeTab === 1 && r2.piso, "tomacorrientes: 2 tuberías por el piso desde el tablero");
      // Vista previa y trazado
      await clic('#tuDlg [data-tu="ver"]');
      ok(
        /¿Trazar 2 circuitos/.test(await ev("$('plCmdL').textContent")),
        "la vista previa pregunta en la línea de comandos"
      );
      await ev("TU.pedido('N'); 1");
      await clic('#tuDlg [data-tu="colocar"]');
      const T = await J(`(() => {
      const D = dsD(), t = D.els.filter(e => e.t === "tub"),
        r = planoCalc({ f: EPL.f, plantas: EPL.plantas, dis: D }, ctx(estado()), { al_p: 100, tg_p: 180, tc_p: 180, hEnt: 3.1 });
      return { n: t.length, conCir: t.every(e => e.tab && e.cir && e.c0 && e.c1), piso: t.filter(e => e.modo === "piso").length,
        cond: t.every(e => e.cond && e.condA), sin: r.avisos.filter(a => /sin recorrido/.test(a.m)).map(a => a.m) };
    })()`);
      ok(
        T.n === 7 && T.conCir && T.piso === 2,
        `7 tuberías con su tablero, su circuito y conectadas a sus dos extremos (${T.n})`
      );
      ok(T.cond, "con sus conductores automáticos");
      ok(
        !T.sin.length,
        `el cálculo encuentra el recorrido de todas las salidas, también la de la otra planta${T.sin.length ? ": " + T.sin.join(" | ") : ""}`
      );
      await ev("ambCerrar(); tuAbrir(); 1");
      ok(
        /ya tiene/.test(await ev("$('tuLista').textContent")),
        "los circuitos con tuberías no se tocan en «Circuitos sin tuberías»"
      );
      await ev("TU.cerrar(false); edHist(-1); 1");
      ok((await J("dsD().els.filter(e => e.t === 'tub').length")) === 0, "deshacer quita todas las tuberías trazadas");
      await clic('[data-ed="cancelar"]');
      await ev(
        "document.querySelector('.welcome:not([hidden]) .vw-btn.def, .welcome:not([hidden]) .btn:not(.sec)')?.click(); 1"
      );
    }
  );
  prueba(
    "Área del piso: un clic la marca, los ambientes de adentro no se cuentan, doble conteo, copiar a otra planta y «¿Qué es esta área?»",
    async ok => {
      await ejemplo("uni");
      await abrirPlano();
      await ev("document.body.classList.remove('sin-acceso'); $('acceso').hidden = true; 1");
      await ev("dpAmbDetectar(-1).then(() => 1)");
      const A0 = await J("apAreas().map(e => ({ id: e.id, tp: e.ar.tp, m2: dsM2(e) }))");
      ok(A0.length === 2 && A0.every(a => a.tp === "tech"), "sin área del piso, los ambientes detectados se cuentan");
      // Un clic dentro del edificio (en la sala): el área techada por la cara interior de los muros exteriores
      await ev("apMarcarYa(apCentro(apAreas().find(e => e.ar.amb === 'sala'))); 1");
      const P = await J(
        "(() => { const p = apAreas().find(e => e.ar.piso); return p && { tp: p.ar.tp, n: p.ar.n, m2: dsM2(p), amb: apAreas().filter(e => !e.ar.piso).map(e => e.ar.tp) }; })()"
      );
      const suma = A0.reduce((s, a) => s + a.m2, 0);
      ok(
        P && P.tp === "tech" && P.m2 > suma && P.m2 < suma * 1.4,
        `área del piso techada, mayor que la suma de los ambientes (con los muros interiores): ${P && P.m2.toFixed(2)} m² de ${suma.toFixed(2)} m²`
      );
      ok(P && P.amb.every(t => t === "no"), "los ambientes de adentro pasan solos a «No se cuenta»");
      // Medidas exactas: cada lado sobre la línea del muro del DXF (sin la cuadrícula ni el diente de la puerta)
      const X1 = await J(`(() => {
    const u = 1 / EPL.f, r = v => +v.toFixed(4), p = apAreas().find(e => e.ar.piso), b = dsBBox(p);
    return { piso: [r((b[0] - ${OX}) / u), r((b[1] - ${OY}) / u), r((b[2] - ${OX}) / u), r((b[3] - ${OY}) / u)], n: p.pts.length / 2,
      amb: apAreas().filter(e => !e.ar.piso).map(e => [r(dsM2(e)), e.pts.length / 2]).sort((a, b) => a[0] - b[0]) };
  })()`);
      ok(
        X1.piso.join() === "0,0,10,8" && X1.n === 4,
        `área del piso con sus esquinas en las caras de los muros: 10 × 8 m (${JSON.stringify(X1.piso)}, ${X1.n} vértices)`
      );
      ok(
        X1.amb[1][0] === 48 && X1.amb[1][1] === 4 && X1.amb[0][0] === 31.52,
        `ambientes exactos: la puerta no les quita un pedazo y el radio de la hoja no tuerce el lado (${JSON.stringify(X1.amb)})`
      );
      ok((await J("apDobles().length")) === 0, "nada se suma dos veces");
      ok(
        (await J("ilCalc().areas.length")) === 2,
        "el cálculo de iluminación no toma el área del piso como un ambiente sin tipo"
      );
      // Detectar otra vez con el área del piso marcada: los ambientes se crean y no se cuentan
      await ev(
        "(() => { DS_SEL.clear(); const D = dsD(); for (let i = D.els.length - 1; i >= 0; i--) if (D.els[i].ar && !D.els[i].ar.piso) D.els.splice(i, 1); edCambio(); return 1; })()"
      );
      const R = JSON.parse(await ev("dpAmbDetectar(-1).then(r => JSON.stringify(r))"));
      ok(
        R.nuevas === 2 && R.noCuenta === 2 && !R.varias.length,
        `detectar con el área del piso ya marcada: 2 ambientes nuevos, los 2 en «No se cuenta» (${JSON.stringify(R)})`
      );
      // Doble conteo: un ambiente que vuelve a contarse
      await ev("apAreas().find(e => e.ar.amb === 'sala').ar.tp = 'tech'; edCambio(); 1");
      ok((await J("apDobles().length")) === 1, "un ambiente contado dentro del área del piso se suma dos veces");
      ok(
        await J("dsVerificar().some(o => o.nocontar && /se suma dos veces/.test(o.t))"),
        "la revisión lo avisa con «No contarlas»"
      );
      await ev("edVivo(); 1");
      ok(
        /se suma dos veces/.test(await ev("$('cdPasos').textContent")) &&
          (await J("!!document.querySelector('#cdPasos [data-cdfix]')")),
        "el paso Ambientes también lo avisa, con su botón"
      );
      await clic("#cdPasos [data-cdfix]");
      ok((await J("apDobles().length")) === 0, "«No contarlas» lo deja en «No se cuenta»");
      // ¿Qué es esta área?: el área del piso no muestra el tipo de ambiente; un ambiente sí
      await ev("DS_SEL.clear(); DS_SEL.add(apAreas().find(e => e.ar.piso).id); edProps(); 1");
      ok(
        (await ev("$('edPropC').querySelector('[data-dsp=\"arrol\"]').value")) === "piso" &&
          !(await J("!!$('edPropC').querySelector('[data-dsa=\"ambtipo\"]')")),
        "el área del piso: «Área techada del piso», sin tipo de ambiente"
      );
      await ev(
        "(() => { DS_SEL.clear(); DS_SEL.add(apAreas().find(e => e.ar.amb === 'sala').id); edProps(); const s = $('edPropC').querySelector('[data-dsp=\"arrol\"]'); s.value = 'ambS'; s.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()"
      );
      ok(
        (await J("apAreas().find(e => e.ar.amb === 'sala').ar")).tp === "tech" &&
          /se sumaría dos veces/.test(await ev("$('edPropC').textContent")),
        "un ambiente que se suma dentro del área del piso: la ficha advierte el doble conteo"
      );
      await ev(
        "(() => { const s = $('edPropC').querySelector('[data-dsp=\"arrol\"]'); s.value = 'amb'; s.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()"
      );
      ok((await J("apAreas().find(e => e.ar.amb === 'sala').ar.tp")) === "no", "y vuelve a «Ambiente (no se suma)»");
      // Se guarda la marca del área del piso
      ok(
        await J("disValido(JSON.parse(JSON.stringify(dsD()))).els.some(e => e.ar && e.ar.piso === true)"),
        "la marca del área del piso se conserva al guardar y abrir"
      );
      // Copiar a otra planta: dos plantas con su punto base
      const C = await J(`(() => {
    const p = apAreas().find(e => e.ar.piso), b = dsBBox(p), w = b[2] - b[0] + 10 / EPL.f, m = 2 / EPL.f;
    EPL.plantas = [{ n: "1er piso", x0: b[0] - m, y0: b[1] - m, x1: b[2] + m, y1: b[3] + m, bx: b[0], by: b[1] },
      { n: "2do piso", x0: b[0] - m + w, y0: b[1] - m, x1: b[2] + m + w, y1: b[3] + m, bx: b[0] + w, by: b[1] }];
    plPreparar();
    apCopiar(p);
    const q = apAreas().filter(e => e.ar.piso);
    return { n: q.length, nom: q.map(e => e.ar.n), dx: +((dsBBox(q[1])[0] - b[0]) / w).toFixed(3), m2: q.map(e => +dsM2(e).toFixed(2)) };
  })()`);
      ok(
        C.n === 2 && C.dx === 1 && C.m2[0] === C.m2[1] && /2do piso/.test(C.nom[1]),
        `«Copiar a las otras plantas»: la misma área en el mismo lugar del 2do piso (${JSON.stringify(C)})`
      );
      // Área del piso por puntos: un clic en cada esquina; los ambientes de adentro tampoco se cuentan
      await ev(
        "(() => { DS_SEL.clear(); const D = dsD(); for (let i = D.els.length - 1; i >= 0; i--) if (D.els[i].ar && D.els[i].ar.piso) D.els.splice(i, 1); apAreas().forEach(e => (e.ar.tp = 'tech')); edCambio(); return 1; })()"
      );
      const Q = await J(`(() => {
    const X = ${OX}, Y = ${OY}, u = 1 / EPL.f;
    cdAccion("areaQ");
    const h = PLH.h;
    PLH.pts = [[X, Y], [X + 10 * u, Y], [X + 10 * u, Y + 8 * u], [X, Y + 8 * u]];
    dsTerminar();
    const p = apAreas().find(e => e.ar.piso), t = [], h0 = PLH.h;
    PLH.h = null;
    apSobre({ save() {}, restore() {}, fillRect() {}, measureText: () => ({ width: 20 }), fillText: s => t.push(s) }, 1);
    PLH.h = h0;
    return { h, m2: p && +dsM2(p).toFixed(3), sel: p && DS_SEL.has(p.id), tp: apAreas().filter(e => !e.ar.piso).map(e => e.ar.tp), t };
  })()`);
      ok(
        Q.h === "areaQ" && Q.m2 === 80 && Q.sel && Q.tp.length === 2 && Q.tp.every(t => t === "no"),
        `«Piso por puntos»: el área techada del piso con las esquinas marcadas y los ambientes en «No se cuenta» (${JSON.stringify(Q)})`
      );
      ok(
        Q.t.length === 4 &&
          Q.t.filter(x => /^10(\.00)?$/.test(x)).length === 2 &&
          Q.t.filter(x => /^8(\.00)?$/.test(x)).length === 2,
        `el área elegida muestra la medida de cada lado (${Q.t.join(" · ")})`
      );
      // Paso 2 del panel: «Áreas y ambientes», con el área del piso primero
      ok(
        (await J("CD_DEF.amb === 'areaF' && CD_ACC.amb.map(a => a[0]).slice(0, 2).join() === 'areaF,areaQ'")) &&
          /1er piso: 80(\.00)? m²/.test(await J("(e => e.d + ' ' + (e.det || ''))(edPasosEstado().amb)")),
        "el paso «Áreas y ambientes» empieza por el área del piso y dice cuántos m² hay"
      );
      await clic('[data-ed="cancelar"]');
      await ev(
        "document.querySelector('.welcome:not([hidden]) .vw-btn.def, .welcome:not([hidden]) .btn:not(.sec)')?.click(); 1"
      );
    }
  );
  prueba(
    "Pasos del diseño: el panel dice qué falta y en qué planta, lo elige en el plano y abre la ventana que lo resuelve",
    async ok => {
      await ejemplo("uni");
      await abrirPlano();
      await ev("document.body.classList.remove('sin-acceso'); $('acceso').hidden = true; 1");
      // Dos plantas: en la primera, TG con C-1 (luminaria «a» y su interruptor) y un tomacorriente sin circuito; en la
      // segunda, una luminaria de C-1 con la letra «b», sin interruptor y sin montante que llegue a ella
      await J(`(() => {
    const X = ${OX}, Y = ${OY}, u = 1 / EPL.f,
      s = (k, x, y, o = {}) => dsAgregar({ t: "sim", k, x: X + x * u, y: Y + y * u, r: 0, capa: DS_SIS[DS_CAT[k].s].capa, ...o });
    EPL.plantas = [{ n: "1er piso", x0: X - u, y0: Y - u, x1: X + 11 * u, y1: Y + 8 * u }, { n: "2do piso", x0: X + 12 * u, y0: Y - u, x1: X + 24 * u, y1: Y + 8 * u }];
    plPreparar();
    const tb = s("tab", 1, 1, { nom: "TG", nc: 1, ct: ["al"] }), c1 = { tab: tb.id, cir: "C-1" };
    s("luz", 3, 3, { ...c1, enc: "a" });
    s("int", 7, 6, { ...c1, enc: "a" });
    s("luz", 16, 3, { ...c1, enc: "b" });
    s("toma", 4, 0.2);
    edCambio(); edVivo();
    return 1;
  })()`);
      await esperar(300);
      const pasos = await J("[...document.querySelectorAll('#cdPasos .pd-paso')].map(p => p.dataset.cdp)");
      ok(
        pasos.join() === "plano,amb,lux,sal,tab,tub,rev,res" && /de 8/.test(await ev("$('cdN').textContent")),
        `ocho pasos en el orden del trabajo (${pasos.join(", ")})`
      );
      ok(/Diseño \d\/8/.test(await ev("$('edAvance').textContent")), "el avance en la barra de estado cuenta los 8");
      // Se abre solo el primer paso con algo por resolver: Salidas (los ambientes son opcionales sin áreas marcadas)
      const ab = await J("document.querySelector('#cdPasos .pd-paso.ab').dataset.cdp");
      const sal = await ev("document.querySelector('#cdPasos [data-cdp=\"sal\"]').textContent");
      ok(ab === "sal", `se abre el paso en que se va: Salidas (${ab})`);
      ok(
        /1 luminaria sin interruptor/.test(sal) && /2do piso: 1/.test(sal),
        "dice qué falta y en qué planta: la luminaria «b» del 2do piso no tiene interruptor"
      );
      ok(
        await J('!!document.querySelector(\'#cdPasos [data-cdp="sal"] [data-cda="itauto"].def\')'),
        "resalta el botón que lo resuelve: «Colocar interruptores»"
      );
      await clic('#cdPasos [data-cdp="sal"] [data-cdel]');
      ok(
        await J("DS_SEL.size === 1 && dsD().els.find(e => DS_SEL.has(e.id)).enc === 'b'"),
        "«Elegir» elige en el plano la luminaria que falta"
      );
      // Tableros: el tomacorriente sin circuito; un clic en otro paso lo abre
      await clic('#cdPasos [data-cdk="tab"]');
      await esperar(100);
      ok(
        /1 salida sin circuito/.test(await ev("document.querySelector('#cdPasos [data-cdp=\"tab\"]').textContent")) &&
          (await J("document.querySelectorAll('#cdPasos .pd-paso.ab').length")) === 1,
        "un clic en Tableros y circuitos lo abre (uno a la vez): 1 salida sin circuito"
      );
      await clic('#cdPasos [data-cda="acauto"]');
      ok(!(await J("$('acDlg').hidden")), "«Asignar circuitos» abre su ventana");
      await ev("ASC.cerrar(false); 1");
      // Tuberías: la planta a la que no llega el montante
      await clic('#cdPasos [data-cdk="tub"]');
      await esperar(100);
      ok(
        /2do piso: falta el montante desde TG/.test(
          await ev("document.querySelector('#cdPasos [data-cdp=\"tub\"]').textContent")
        ),
        "Tuberías y montantes avisa que al 2do piso no llega un montante desde el TG"
      );
      await clic('#cdPasos [data-cdk="tub"]');
      await esperar(100);
      ok(
        (await J("document.querySelectorAll('#cdPasos .pd-paso.ab').length")) === 0,
        "un clic en el paso abierto lo cierra"
      );
      // El último paso lleva el cálculo en vivo
      await clic('#cdPasos [data-cdk="res"]');
      await esperar(100);
      ok(
        await J("$('edVivo').closest('.pd-paso')?.dataset.cdp === 'res' && !!$('edVivoE').closest('.pd-cab')"),
        "Cálculo y láminas muestra el cálculo en vivo"
      );
      // Panel oculto: «Diseño x/8» de la barra de estado lo muestra con los pasos
      await ev("plPanel.oculto = true; plPanel(); 1");
      await clic("#edAvance");
      await esperar(150);
      ok(
        await J(
          "!plPanel.oculto && !document.querySelector('#plLado [data-sec=\"pasos\"]').classList.contains('cerrada') && $('cdPasos').offsetHeight > 0"
        ),
        "«Diseño x/8» en la barra de estado muestra el panel con los pasos"
      );
      // El área del piso (sin tipo, encierra a los ambientes) no es un ambiente sin tipo; una sala sin tipo, sí
      const am = await J(`(() => {
    const X = ${OX}, Y = ${OY}, u = 1 / EPL.f, r = (x0, y0, x1, y1) => [X + x0 * u, Y + y0 * u, X + x1 * u, Y + y0 * u, X + x1 * u, Y + y1 * u, X + x0 * u, Y + y1 * u],
      ar = (pts, o) => dsAgregar({ t: "lin", pts, c: true, capa: DS_SIS.are.capa, ar: { p: [pts[0], pts[1]], ...o } });
    ar(r(0, 0, 10, 7), { tp: "tech", n: "PRIMER PISO" });
    ar(r(0.5, 0.5, 5, 4), { tp: "no", n: "Dormitorio", amb: "dorm" });
    const a = edPasosEstado().amb;
    ar(r(5.5, 0.5, 9.5, 4), { tp: "no", n: "Sala" });
    const b = edPasosEstado().amb;
    return { a: [a.st, a.f.map(f => f.t).join()], b: [b.st, b.f.map(f => f.t).join()] };
  })()`);
      ok(
        !/sin tipo/.test(am.a[1]) && am.b[0] === "av" && /1 ambiente sin tipo/.test(am.b[1]),
        `el área del piso no se avisa como ambiente sin tipo; una sala sin tipo, sí (${JSON.stringify(am)})`
      );
      await clic('[data-ed="cancelar"]');
      await ev(
        "document.querySelector('.welcome:not([hidden]) .vw-btn.def, .welcome:not([hidden]) .btn:not(.sec)')?.click(); 1"
      );
    }
  );
};
