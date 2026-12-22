/* Pruebas de la interfaz · Editor de diseño: muros del 3D: del plano, dibujados y marcados.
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
    "Muros del 3D: salen del plano (espesor, paso abierto sin pared), no de las áreas; correcciones a mano y «de las áreas»",
    async ok => {
      await ejemplo("uni");
      await abrirPlano();
      await ev(
        "document.body.classList.remove('sin-acceso'); $('acceso').hidden = true; Object.assign(P3, { sel: 'todo', pared: 'solida', luz: 'dia', col: true, muros: 'plano' }); 1"
      );
      // Casa de prueba lejos del plano: muro de 15 cm alrededor (10 × 6 m) y un muro interior que deja un paso
      // abierto de 6 m; dos áreas que se tocan donde no hay muro
      const r = await J(`(() => {
        const X = ${OX} + 200 / EPL.f, Y = ${OY}, u = 1 / EPL.f, e = 0.15 * u;
        const rect = (x0, y0, x1, y1) => ({ k: "l", ent: "LWPOLYLINE", capa: "MUROS", c: true, p: [x0, y0, x1, y0, x1, y1, x0, y1] });
        PL_MOD.trazos.push(rect(X, Y, X + 10 * u, Y + 6 * u), rect(X + e, Y + e, X + 10 * u - e, Y + 6 * u - e), rect(X + e, Y + 3 * u, X + 4 * u, Y + 3 * u + e));
        EPL.plantas = [];
        EPL.m3 = [];
        dsAgregar({ t: "lin", c: true, capa: "E-AREAS", pts: [X + e, Y + e, X + 10 * u - e, Y + e, X + 10 * u - e, Y + 3 * u, X + e, Y + 3 * u], ar: { tp: "tech", n: "Pasillo m3", amb: "otro" } });
        dsAgregar({ t: "lin", c: true, capa: "E-AREAS", pts: [X + e, Y + 3 * u, X + 10 * u - e, Y + 3 * u, X + 10 * u - e, Y + 6 * u - e, X + e, Y + 6 * u - e], ar: { tp: "tech", n: "Sala m3", amb: "sala" } });
        edCambio();
        window.__m3 = { X, Y, u, b: { x0: X - u, y0: Y - u, x1: X + 11 * u, y1: Y + 7 * u } };
        const R = m3Muros(window.__m3.b),
          at = (x, y) => R.wall[Math.floor(R.H - (Y + y * u - R.Y0) / R.cel) * R.W + Math.floor((X + x * u - R.X0) / R.cel)];
        return { borde: at(5, 0.07), esquina: at(0.07, 0.07), interior: at(2, 3.07), paso: at(7, 3.07), sala: at(5, 4.5), afuera: at(-0.5, 3) };
      })()`);
      ok(
        r.borde === 1 && r.esquina === 1 && r.interior === 1 && r.paso === 0 && r.sala === 0 && r.afuera === 0,
        `el muro del plano con su espesor y su esquina; el paso abierto y los ambientes, sin muro (${JSON.stringify(r)})`
      );
      // En el 3D: muros del plano; entre las dos áreas, solo donde hay muro
      await clic('#editor [data-ed3d="3d"]');
      await esperar(400);
      const m = await J(`(() => {
        const { X, Y, u } = window.__m3, f = EPL.f, x = (X - T3.G.plz[-1].bx) * f, y = (Y - T3.G.plz[-1].by) * f;
        const en = (px, py) => P3_G.muros.some(m => { const xs = m.P.map(p => p[0]), ys = m.P.map(p => p[1]); return px >= Math.min(...xs) && px <= Math.max(...xs) && py >= Math.min(...ys) && py <= Math.max(...ys); });
        return { plano: !!P3_G.murosPlano, interior: en(x + 2, y + 3.07), paso: en(x + 7, y + 3.07) };
      })()`);
      ok(
        m.plano && m.interior && !m.paso,
        `3D: muros del plano, sin pared en el paso abierto entre las áreas (${JSON.stringify(m)})`
      );
      await ev("P3.muros = 'areas'; p3Render(true); 1");
      ok(!(await J("!!P3_G.murosPlano")), "«Muros: de las áreas» vuelve a los contornos de las áreas");
      await ev("P3.muros = 'plano'; p3Modo(false); 1");
      // Correcciones a mano: la ventana, la herramienta con dos clics, quitar un tramo
      await ev("abAbrir(null, 'muros'); 1");
      ok(
        await J(
          "!!$('abLista').querySelector('[data-ab=murosDe]') && !!$('abLista').querySelector('[data-m3modo=muro]')"
        ),
        "la ventana tiene la pestaña de muros"
      );
      await clic('#abDlg [data-m3modo="muro"]');
      ok(await J("PLH.h === 'muro3' && $('abDlg').hidden"), "Dibujar muro: la herramienta");
      // Esta prueba marca el muro por su eje (la forma de antes); el clic dentro del muro va en otra prueba
      await ev("M3.f = 'eje'; 1");
      const { X, Y, u } = await J("window.__m3");
      await ev(`plVer(${X} - ${u}, ${Y} - ${u}, ${X} + 11 * ${u}, ${Y} + 7 * ${u}); 1`);
      await clicPlano(X + 6 * u, Y + 3.07 * u, 0);
      await clicPlano(X + 8 * u, Y + 3.07 * u, 0);
      await ev("plHerr(null); 1");
      const w = await J(
        `(() => { const { X, Y, u, b } = window.__m3, R = m3Muros(b), at = (x, y) => R.wall[Math.floor(R.H - (Y + y * u - R.Y0) / R.cel) * R.W + Math.floor((X + x * u - R.X0) / R.cel)]; return { n: EPL.m3.length, t: EPL.m3[0] && EPL.m3[0].t, paso: at(7, 3.07), lejos: at(9, 3.07) }; })()`
      );
      ok(
        w.n === 1 && w.t === "+" && w.paso === 1 && w.lejos === 0,
        `el muro agregado con dos clics está en el 3D (${JSON.stringify(w)})`
      );
      await ev(
        `(() => { M3.t = "-"; PLH.pts = [[${X} + 4 * ${u}, ${Y} + 0.07 * ${u}], [${X} + 5 * ${u}, ${Y} + 0.07 * ${u}]]; m3Punto(2); M3.t = "+"; M3.ver = true; return 1; })()`
      );
      const q = await J(
        `(() => { const { X, Y, u, b } = window.__m3, R = m3Muros(b), at = (x, y) => R.wall[Math.floor(R.H - (Y + y * u - R.Y0) / R.cel) * R.W + Math.floor((X + x * u - R.X0) / R.cel)]; return { quitado: at(4.5, 0.07), sigue: at(6, 0.07) }; })()`
      );
      ok(q.quitado === 0 && q.sigue === 1, `quitar un tramo: solo ese tramo (${JSON.stringify(q)})`);
      // Clic en la marca del muro agregado: su ficha; espesor y borrar
      await clicPlano(X + 7 * u, Y + 3.07 * u, 0);
      await esperar(100);
      ok(
        await J("AB.sel === EPL.m3[0].id && !!$('edPropC').querySelector('[data-m3f=e]')"),
        "clic en la marca: su ficha en Propiedades"
      );
      await ev(
        "(() => { const i = document.querySelector('#edPropC [data-m3f=e]'); i.value = '0.25'; i.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()"
      );
      ok(await J("EPL.m3[0].e === 0.25"), "el espesor se cambia desde la ficha");
      ok(
        await J(
          "(() => { const v = planoValido(JSON.parse(JSON.stringify(EPL))); return v.m3.length === 2 && v.m3[0].e === 0.25 && v.m3[1].t === '-'; })()"
        ),
        "las correcciones se guardan con el plano (validadas)"
      );
      await clic('#edPropC [data-m3f="borrar"]');
      ok(await J("EPL.m3.length === 1 && EPL.m3[0].t === '-'"), "Borrar la corrección elegida");
      await ev("M3.ver = false; P3.muros = 'dib'; 1");
      // La puerta del plano abre hacia el lado de su arco
      ok(
        await J("abLado([0, 0], [1, 0], [0.5, 0.8]) === 1 && abLado([0, 0], [1, 0], [0.5, -0.8]) === -1"),
        "el lado de apertura sale del arco de la puerta"
      );
      await ev("PL_MOD.trazos.splice(-3); EPL.m3 = []; M3.f = 'auto'; delete window.__m3; 1");
    }
  );

  prueba(
    "Muros y columnas dibujados: columna del plano con un clic o por esquinas, muros encadenados ajustados al plano, mampara de vidrio, muro bajo y 3D",
    async ok => {
      await ejemplo("uni");
      await abrirPlano();
      await ev(
        "document.body.classList.remove('sin-acceso'); $('acceso').hidden = true; Object.assign(P3, { sel: 'todo', pared: 'solida', luz: 'dia', col: true, muros: 'dib' }); Object.assign(M3, { k: 'muro', e: 0.15, aj: true, ver: false, f: 'eje', cf: 'auto' }); 1"
      );
      // Casa de 10 × 6 m con muro de 15 cm y una columna de 0.30 × 0.30 m afuera (líneas en MUROS)
      const { X, Y, u } = await J(`(() => {
        const X = ${OX} + 200 / EPL.f, Y = ${OY}, u = 1 / EPL.f, e = 0.15 * u;
        const rect = (x0, y0, x1, y1) => ({ k: "l", ent: "LWPOLYLINE", capa: "MUROS", c: true, p: [x0, y0, x1, y0, x1, y1, x0, y1] });
        PL_MOD.trazos.push(rect(X, Y, X + 10 * u, Y + 6 * u), rect(X + e, Y + e, X + 10 * u - e, Y + 6 * u - e), rect(X + 12 * u, Y, X + 12.3 * u, Y + 0.3 * u));
        EPL.plantas = [];
        EPL.m3 = [];
        dsAgregar({ t: "lin", c: true, capa: "E-AREAS", pts: [X + e, Y + e, X + 10 * u - e, Y + e, X + 10 * u - e, Y + 6 * u - e, X + e, Y + 6 * u - e], ar: { tp: "tech", n: "Sala m3d", amb: "sala" } });
        edCambio();
        window.__m3d = { X, Y, u };
        return window.__m3d;
      })()`);
      await ev(`plVer(${X} - ${u}, ${Y} - ${u}, ${X} + 16 * ${u}, ${Y} + 7 * ${u}); 1`);
      await clic('#editor [data-pl="abert"]');
      ok(
        await J("AB.tab === 'puertas' && !!$('abLista').querySelector('[data-abtipo]')"),
        "«Puertas y ventanas»: su pestaña"
      );
      await clic('#abDlg [data-abt="muros"]');
      ok(
        await J(
          "$('abLista').querySelector('[data-ab=murosDe]').value === 'dib' && $('abLista').querySelectorAll('[data-m3k]').length === 4 && !!$('abLista').querySelector('.abw-fig')"
        ),
        "pestaña de muros y columnas: dibujados, cuatro tarjetas"
      );
      // La ventana se mueve, se agranda y se maximiza como las demás; las formas de marcar pasan a la herramienta
      const vm = await J(`(() => {
        const b = document.querySelector("#abDlg .vw"), w0 = b.style.width, f0 = M3.f;
        document.querySelector('#abDlg [data-ab="max"]').click();
        const mx = b.classList.contains("max");
        document.querySelector('#abDlg [data-ab="max"]').click();
        const r = document.querySelector('#abDlg [data-m3o="f"][value="3p"]');
        r.checked = true;
        r.dispatchEvent(new Event("change", { bubbles: true }));
        const f = M3.f, on = !!document.querySelector('#abDlg .abw-op.on [value="3p"]');
        M3.f = f0;
        abRender();
        return { w0: !!w0, mx, sale: !b.classList.contains("max"), rs: b.querySelectorAll(".vw-rs").length > 0, f, on, formas: document.querySelectorAll("#abDlg [data-m3o]").length };
      })()`);
      ok(
        vm.w0 && vm.mx && vm.sale && vm.rs && vm.f === "3p" && vm.on && vm.formas === 4,
        `ventana de muros: se mueve, se agranda y se maximiza; las formas de marcar (${JSON.stringify(vm)})`
      );
      // Columna: un clic dentro de la del plano la toma entera
      await clic('#abDlg [data-m3k="c"]');
      ok(
        await J("!$('abDlg').hidden && M3.t === 'c' && !!$('abLista').querySelector('[data-m3o=cf]')"),
        "la lista elige la columna (sin cerrar la ventana): sus formas de marcar"
      );
      await clic('#abDlg [data-m3modo="c"]');
      ok(
        await J("PLH.h === 'muro3' && M3.t === 'c' && !!$('edPropC').querySelector('.m3-modo.on[data-m3p=c]')"),
        "Columna: la herramienta, con sus opciones en Propiedades"
      );
      await clicPlano(X + 12.15 * u, Y + 0.15 * u, 0);
      const c1 = await J(
        "(() => { const o = EPL.m3[0], f = EPL.f; return o && { t: o.t, w: +((o.x1 - o.x0) * f).toFixed(3), h: +((o.y1 - o.y0) * f).toFixed(3) }; })()"
      );
      ok(
        c1 && c1.t === "c" && c1.w === 0.3 && c1.h === 0.3,
        `columna tomada del plano: 0.30 × 0.30 m (${JSON.stringify(c1)})`
      );
      // Donde no hay columna dibujada: dos esquinas
      await clicPlano(X + 14 * u, Y + 2 * u, 0);
      await clicPlano(X + 14.4 * u, Y + 2.25 * u, 0);
      const c2 = await J(
        "(() => { const o = EPL.m3[1], f = EPL.f; return o && { t: o.t, w: +((o.x1 - o.x0) * f).toFixed(3), h: +((o.y1 - o.y0) * f).toFixed(3) }; })()"
      );
      ok(
        c2 && c2.t === "c" && c2.w === 0.4 && c2.h === 0.25,
        `columna por dos esquinas: 0.40 × 0.25 m (${JSON.stringify(c2)})`
      );
      // Muro ajustado (desde Propiedades, sin salir de la herramienta): el eje y el espesor salen del plano
      await clic('#edPropC [data-m3p="muro"]');
      ok(await J("PLH.h === 'muro3' && M3.t === '+' && M3.k === 'muro'"), "Propiedades: cambiar a muro sin salir");
      await clicPlano(X + 2 * u, Y + 0.03 * u, 0);
      await clicPlano(X + 8 * u, Y + 0.03 * u, 0);
      await ev("document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); 1");
      ok(await J("PLH.h === 'muro3' && PLH.pts.length === 0"), "Esc corta el muro y la herramienta sigue");
      const m1 = await J(
        `(() => { const o = EPL.m3[2], f = EPL.f; return o && { t: o.t, k: o.k, e: o.e, y0: +((o.y0 - ${Y}) * f).toFixed(3), y1: +((o.y1 - ${Y}) * f).toFixed(3) }; })()`
      );
      ok(
        m1 && m1.t === "+" && m1.k === "muro" && m1.e === 0.15 && m1.y0 === 0.075 && m1.y1 === 0.075,
        `muro ajustado al plano: eje al medio y 0.15 m de espesor (${JSON.stringify(m1)})`
      );
      // Mampara de vidrio: dos tramos seguidos, desde la cara del muro
      await clic('#edPropC [data-m3p="vidrio"]');
      ok(await J("M3.k === 'vidrio' && M3.e === 0.05 && PLH.h === 'muro3'"), "tipo mampara de vidrio: su espesor");
      await clicPlano(X + 5 * u, Y + 0.15 * u, 0);
      await clicPlano(X + 5 * u, Y + 3 * u, 0);
      await clicPlano(X + 7 * u, Y + 3 * u, 0);
      await ev("plHerr(null); 1");
      const v = await J("EPL.m3.filter(o => o.k === 'vidrio').map(o => o.e)");
      ok(v.length === 2 && v.every(e => e === 0.05), `dos tramos de vidrio seguidos (${JSON.stringify(v)})`);
      // Rejilla: la unión con el muro cerrada; el vidrio y el muro, cada uno lo suyo
      const R = await J(`(() => {
        const { X, Y, u } = window.__m3d, R = m3Dibujados({ x0: X - u, y0: Y - u, x1: X + 11 * u, y1: Y + 7 * u }),
          k = (x, y) => Math.floor(R.H - (Y + y * u - R.Y0) / R.cel) * R.W + Math.floor((X + x * u - R.X0) / R.cel);
        return { muro: R.wall[k(3, 0.075)], vid: R.vid[k(5, 1.5)], union: R.wall[k(5, 0.17)], fuera: R.wall[k(3, 2)] };
      })()`);
      ok(
        R.muro === 1 && R.vid === 1 && R.union === 1 && R.fuera === 0,
        `rejilla de lo dibujado (${JSON.stringify(R)})`
      );
      // En el 3D: muros dibujados, el vidrio transparente
      await clic('#editor [data-ed3d="3d"]');
      await esperar(400);
      const g = await J(`(() => {
        const { X, Y, u } = window.__m3d, f = EPL.f, x = (X - T3.G.plz[-1].bx) * f, y = (Y - T3.G.plz[-1].by) * f;
        const en = (px, py) => P3_G.muros.find(m => { const xs = m.P.map(p => p[0]), ys = m.P.map(p => p[1]); return px >= Math.min(...xs) && px <= Math.max(...xs) && py >= Math.min(...ys) && py <= Math.max(...ys); });
        const a = en(x + 3, y + 0.075), b = en(x + 5, y + 1.5);
        return { de: P3_G.murosPlano, muro: !!a && !a.v, z: a && +(a.z0 - a.z1).toFixed(2), vidrio: !!b && b.v === 1, nota: /dibujados/.test(P3_G.notas) };
      })()`);
      ok(
        g.de === "dib" && g.muro && g.z > 2 && g.vidrio && g.nota,
        `3D: muros dibujados y mampara de vidrio (${JSON.stringify(g)})`
      );
      await ev("p3Modo(false); 1");
      // Ficha del muro: muro bajo (1 m)
      await ev("M3.ver = true; plSobreDibujar(); 1");
      await clicPlano(X + 3 * u, Y + 0.075 * u, 0);
      await esperar(100);
      ok(
        await J("AB.sel === EPL.m3[2].id && !!$('edPropC').querySelector('[data-m3f=k]')"),
        "clic en el muro: su ficha"
      );
      await ev(
        "(() => { const s = document.querySelector('#edPropC [data-m3f=k]'); s.value = 'bajo'; s.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()"
      );
      ok(await J("EPL.m3[2].k === 'bajo' && m3Alto(EPL.m3[2]) === 1"), "muro bajo: 1 m de alto");
      await ev(
        "(() => { const i = document.querySelector('#edPropC [data-m3f=h]'); i.value = '1.2'; i.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()"
      );
      ok(await J("EPL.m3[2].h === 1.2"), "el alto se cambia desde la ficha");
      await ev("abCerrar(); p3Modo(true); 1");
      await esperar(400);
      const b3 = await J(`(() => {
        const { X, Y, u } = window.__m3d, f = EPL.f, x = (X - T3.G.plz[-1].bx) * f, y = (Y - T3.G.plz[-1].by) * f;
        const a = P3_G.muros.find(m => { const xs = m.P.map(p => p[0]), ys = m.P.map(p => p[1]); return x + 3 >= Math.min(...xs) && x + 3 <= Math.max(...xs) && y + 0.075 >= Math.min(...ys) && y + 0.075 <= Math.max(...ys); });
        return a && +(a.z0 - a.z1).toFixed(2);
      })()`);
      ok(b3 === 1.2, `3D: el muro bajo a 1.20 m (${b3})`);
      ok(
        await J(
          "(() => { const v = planoValido(JSON.parse(JSON.stringify(EPL))).m3; return v.length === 5 && v[0].t === 'c' && v[0].e === undefined && v[2].k === 'bajo' && v[2].h === 1.2 && v[3].k === 'vidrio'; })()"
        ),
        "muros y columnas se guardan con el plano (validados)"
      );
      // Puerta junto a una columna: el dintel toma el espesor del muro, no el de la columna; sin muro, sin dintel
      const pc = await J(`(() => {
        const f = EPL.f, u = 1 / f, b = { x0: 0, y0: 0, x1: 4 * u, y1: 2 * u };
        const col = { t: "c", x0: 1.7 * u, y0: 0.85 * u, x1: 2 * u, y1: 1.15 * u };
        const muro = { t: "+", k: "muro", x0: 0, y0: u, x1: 0.8 * u, y1: u, e: 0.15 };
        const R1 = m3Vacia(b); m3Pintar(R1, [col]);
        const R2 = m3Vacia(b); m3Pintar(R2, [col, muro]);
        const a = [0.8 * u, u], d = [1, 0], n = [0, 1], L = 0.9 * u;
        const e2 = m3Espesor(R2, a, d, n, L);
        // Esquina: un muro que cruza junto al extremo de la puerta no es su espesor; el muro dibujado en el que está, sí
        const cruza = { t: "+", k: "muro", x0: 1.8 * u, y0: 0, x1: 1.8 * u, y1: 2 * u, e: 0.15 };
        const R3 = m3Vacia(b); m3Pintar(R3, [cruza]);
        const e4 = m3EspDib([muro, cruza], a, d, n, L);
        return { solo: m3Espesor(R1, a, d, n, L), muro: e2 && +((e2[1] - e2[0]) * f).toFixed(2), cruza: m3Espesor(R3, a, d, n, L), dib: e4 && +((e4[1] - e4[0]) * f).toFixed(2) };
      })()`);
      ok(
        pc.solo === null && pc.muro > 0.14 && pc.muro < 0.2 && pc.cruza === null && pc.dib === 0.15,
        `puerta junto a una columna, sin cajón (${JSON.stringify(pc)})`
      );
      ok(
        await J(
          "p3Octogonal('luz').h === 0.04 && p3Octogonal('luzEmp').h === 0.055 && p3Octogonal('fluorHE').h === 0.055"
        ),
        "caja octogonal normal y honda (empotradas)"
      );
      ok(
        await J(`(() => {
          const s = $("matOcto"), r = [];
          s.value = "todas"; r.push(p3Octogonal("luz").h === 0.055);
          s.value = "no"; r.push(p3Octogonal("luzEmp").h === 0.04);
          s.value = "emp";
          r.push(metOcto("braq") === null && metOcto("toma") === null && metOcto("farol") === null);
          return r.every(Boolean);
        })()`),
        "la caja octogonal sigue el criterio de Parámetros › Materiales; braquetes y tomacorrientes no llevan"
      );
      // Sin muros dibujados: los contornos de las áreas, con el aviso
      await ev("window.__m3s = EPL.m3; EPL.m3 = []; p3Render(true); 1");
      await esperar(300);
      ok(
        await J("!P3_G.murosPlano && /dibuje las columnas y los muros/.test(P3_G.notas)"),
        "sin muros dibujados: los de las áreas, con el aviso"
      );
      await ev(
        "p3Modo(false); abCerrar(); M3.ver = false; Object.assign(M3, { k: 'muro', e: 0.15, f: 'auto' }); PL_MOD.trazos.splice(-3); EPL.m3 = []; delete window.__m3d; delete window.__m3s; 1"
      );
    }
  );
  prueba(
    "Marcar muros y columnas del 3D: un clic dentro del muro, en diagonal, inclinado, columna circular, pinzamientos y repetir",
    async ok => {
      await ejemplo("uni");
      await abrirPlano();
      await ev(
        "document.body.classList.remove('sin-acceso'); $('acceso').hidden = true; Object.assign(P3, { sel: 'todo', pared: 'solida', luz: 'dia', col: true, muros: 'dib' }); Object.assign(M3, { t: '+', k: 'muro', e: 0.15, aj: true, ver: true, f: 'auto', cf: 'auto' }); M3_ULT = false; 1"
      );
      // Casa de 10 × 6 m con muro de 15 cm (líneas en MUROS) y una columna circular de 0.40 m dibujada como círculo
      const { X, Y, u } = await J(`(() => {
        const X = ${OX} + 200 / EPL.f, Y = ${OY}, u = 1 / EPL.f, e = 0.15 * u;
        const rect = (x0, y0, x1, y1) => ({ k: "l", ent: "LWPOLYLINE", capa: "MUROS", c: true, p: [x0, y0, x1, y0, x1, y1, x0, y1] });
        const circ = [];
        for (let i = 0; i < 36; i++) circ.push(X + 5 * u + 0.2 * u * Math.cos((i * Math.PI) / 18), Y + 3 * u + 0.2 * u * Math.sin((i * Math.PI) / 18));
        PL_MOD.trazos.push(rect(X, Y, X + 10 * u, Y + 6 * u), rect(X + e, Y + e, X + 10 * u - e, Y + 6 * u - e), { k: "l", ent: "CIRCLE", capa: "COLUMNAS", c: true, p: circ });
        EPL.plantas = [];
        EPL.m3 = [];
        dsAgregar({ t: "lin", c: true, capa: "E-AREAS", pts: [X + e, Y + e, X + 10 * u - e, Y + e, X + 10 * u - e, Y + 6 * u - e, X + e, Y + 6 * u - e], ar: { tp: "tech", n: "Sala m3m", amb: "sala" } });
        edCambio();
        window.__m3m = { X, Y, u };
        return window.__m3m;
      })()`);
      await ev(`plVer(${X} - ${u}, ${Y} - ${u}, ${X} + 16 * ${u}, ${Y} + 7 * ${u}); m3Dibujar('+'); 1`);
      ok(
        await J("PLH.h === 'muro3' && !!$('edPropC').querySelector('select[data-m3p=f]')"),
        "Muro: «Cómo marcarlo» en Propiedades"
      );
      // Un clic dentro del muro de abajo: lo toma entero, de esquina a esquina, con su espesor
      await clicPlano(X + 5 * u, Y + 0.07 * u, 0);
      const m1 = await J(
        `(() => { const o = EPL.m3[0], f = EPL.f; return o && { t: o.t, ex: o.ex, e: o.e, x0: +((o.x0 - ${X}) * f).toFixed(3), x1: +((o.x1 - ${X}) * f).toFixed(3), y: +((o.y0 - ${Y}) * f).toFixed(3) }; })()`
      );
      ok(
        m1 && m1.t === "+" && m1.ex === 1 && m1.e === 0.15 && m1.x0 === 0 && m1.x1 === 10 && m1.y === 0.075,
        `un clic dentro del muro: 10 × 0.15 m, exacto (${JSON.stringify(m1)})`
      );
      ok(await J("PLH.h === 'muro3' && PLH.pts.length === 0"), "la herramienta sigue para el siguiente muro");
      await clicPlano(X + 6 * u, Y + 0.08 * u, 0);
      ok(await J("EPL.m3.length === 1"), "otro clic en el mismo muro no lo duplica");
      // Diagonal: dos esquinas opuestas (la primera, enganchada a una esquina del plano)
      const m2 = await J(`(() => {
        const { X, Y, u } = window.__m3m, f = EPL.f, e = 0.15 * u;
        PLH.eng = [X, Y, 1]; PLH.pts = [[X, Y]]; m3Punto(1);
        const espera = PLH.pts.length === 1 && /esquina opuesta/.test($("plCmdT").textContent);
        PLH.pts.push([X + e, Y + 6 * u]); m3Punto(2); PLH.eng = null;
        const o = EPL.m3[1];
        return o && { espera, ex: o.ex, e: o.e, x: +((o.x0 - X) * f).toFixed(3), y0: +((o.y0 - Y) * f).toFixed(3), y1: +((o.y1 - Y) * f).toFixed(3) };
      })()`);
      ok(
        m2 && m2.espera && m2.ex === 1 && m2.e === 0.15 && m2.x === 0.075 && m2.y0 === 0 && m2.y1 === 6,
        `muro en diagonal: el lado corto es el espesor (${JSON.stringify(m2)})`
      );
      ok(await J("m3Diagonal([0, 0], [0.5 / EPL.f, 0.5 / EPL.f]) === null"), "una diagonal cuadrada no es un muro");
      // Inclinado: dos esquinas de una cara y un punto de la otra
      const m3 = await J(`(() => {
        const { X, Y, u } = window.__m3m, f = EPL.f;
        M3.f = "3p"; PLH.pts = [[X + 2 * u, Y + 2 * u], [X + 5 * u, Y + 5 * u], [X + 2 * u + 0.2 * u, Y + 2 * u - 0.2 * u]]; m3Punto(3); M3.f = "auto";
        const o = EPL.m3[2];
        return o && { ex: o.ex, e: o.e, L: +(Math.hypot(o.x1 - o.x0, o.y1 - o.y0) * f).toFixed(3) };
      })()`);
      ok(
        m3 && m3.ex === 1 && m3.e === 0.283 && m3.L === 4.243,
        `muro inclinado por tres puntos (${JSON.stringify(m3)})`
      );
      // Columna circular: un clic dentro del círculo del plano
      await ev("m3Modo('c'); edProps(); 1");
      ok(await J("!!$('edPropC').querySelector('select[data-m3p=cf]')"), "Columna: «Cómo marcarla» en Propiedades");
      await clicPlano(X + 5 * u, Y + 3 * u, 0);
      const c1 = await J(
        "(() => { const o = EPL.m3[3], f = EPL.f; return o && { ci: o.ci, d: +((o.x1 - o.x0) * f).toFixed(3), h: +((o.y1 - o.y0) * f).toFixed(3) }; })()"
      );
      ok(
        c1 && c1.ci === 1 && c1.d === 0.4 && c1.h === 0.4,
        `columna circular tomada del plano: Ø 0.40 m (${JSON.stringify(c1)})`
      );
      // Columna circular sin dibujo: centro y borde
      const c2 = await J(`(() => {
        const { X, Y, u } = window.__m3m, f = EPL.f;
        M3.cf = "cir"; PLH.pts = [[X + 3 * u, Y + 2 * u], [X + 3.25 * u, Y + 2 * u]]; m3Punto(2);
        const o = EPL.m3[4];
        return o && { ci: o.ci, d: +((o.x1 - o.x0) * f).toFixed(3) };
      })()`);
      ok(c2 && c2.ci === 1 && c2.d === 0.5, `columna circular por centro y borde: Ø 0.50 m (${JSON.stringify(c2)})`);
      // Rejilla: el muro exacto no se prolonga; el círculo queda como columna, sin muro (el 3D pone un cilindro)
      const R = await J(`(() => {
        const { X, Y, u } = window.__m3m, R = m3Dibujados({ x0: X - u, y0: Y - u, x1: X + 15 * u, y1: Y + 7 * u }),
          k = (x, y) => Math.floor(R.H - (Y + y * u - R.Y0) / R.cel) * R.W + Math.floor((X + x * u - R.X0) / R.cel);
        return { muro: R.wall[k(5, 0.075)], fuera: R.wall[k(10.05, 0.075)], ci: R.ci.length, col: R.col[k(5, 3)], sinMuro: R.wall[k(5, 3)] };
      })()`);
      ok(
        R.muro === 1 && R.fuera === 0 && R.ci === 2 && R.col === 1 && R.sinMuro === 0,
        `rejilla: muro exacto y columnas circulares (${JSON.stringify(R)})`
      );
      ok(
        await J(
          "(() => { const v = planoValido(JSON.parse(JSON.stringify(EPL))).m3; return v.length === 5 && v[0].ex === 1 && v[3].ci === 1 && v[4].ci === 1 && v[3].e === undefined; })()"
        ),
        "muros exactos y columnas circulares se guardan con el plano (validados)"
      );
      // Repetir: al salir de la herramienta, clic derecho → «Repetir: Columna circular»; Intro también
      await ev("plHerr(null); 1");
      ok(await J("M3_ULT === true && !PLH.h"), "al salir, queda para repetir");
      await ev(
        `(() => { const [x, y] = plAPant(${X} + 12 * ${u}, ${Y} + 3 * ${u}), r = plBase.getBoundingClientRect(); plLienzo.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: r.left + (x * r.width) / plBase.width, clientY: r.top + (y * r.height) / plBase.height })); return 1; })()`
      );
      ok(
        await J(
          "!ED_MENU.hidden && /Repetir: Columna circular/.test(ED_MENU.querySelector('[data-edm=repetir]').textContent)"
        ),
        "clic derecho: «Repetir: Columna circular» arriba del menú"
      );
      await clic('#edMenu [data-edm="repetir"]');
      ok(await J("PLH.h === 'muro3' && M3.t === 'c' && M3.cf === 'cir'"), "Repetir abre la herramienta como estaba");
      // Con un comando escrito antes (Intro también lo repite), gana lo último: los muros
      await ev("plHerr(null); M3.cf = 'auto'; ED.ultCmd = 'Z'; 1");
      await cdp("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
      await esperar(60);
      ok(await J("PLH.h === 'muro3'"), "Intro también repite");
      await ev("plHerr(null); edEjecutar('Z'); 1");
      ok(await J("M3_ULT === false && ED.ultCmd === 'Z'"), "un comando escrito después pasa a ser lo que repite Intro");
      await ev("plHerr('muro3'); plHerr('lin'); plHerr(null); 1");
      ok(await J("M3_ULT === false"), "otra herramienta después de los muros también");
      await ev("ED.ultCmd = null; 1");
      // Pinzamientos: la cara de arriba del muro de abajo sube 10 cm (la de abajo queda fija); el extremo acorta el largo
      const pz = await J(`(() => {
        const { X, Y, u } = window.__m3m, f = EPL.f, o = EPL.m3[0];
        m3Elegir(o.id);
        const caras = m3Agarres(o).map(g => g.t).join();
        const g = m3Agarres(o).find(g => g.t === "s+"), [gx, gy] = plAPant(g.p[0], g.p[1]);
        const ag = m3AgarreEn(gx, gy);
        if (!ag) return { caras, ag: null };
        m3AgarreMover(ag, [X + 5 * u, Y + 0.25 * u]);
        const r1 = { e: o.e, y: +((o.y0 - Y) * f).toFixed(3) };
        const gb = m3Agarres(o).find(g => g.t === "b"), [bx, by] = plAPant(gb.p[0], gb.p[1]), ab = m3AgarreEn(bx, by);
        m3AgarreMover(ab, [X + 8 * u, Y + 3 * u]);
        return { caras, t: ag.t, ...r1, L: +((o.x1 - o.x0) * f).toFixed(3), y1: +((o.y1 - Y) * f).toFixed(3) };
      })()`);
      ok(
        pz.caras === "a,b,s+,s-" && pz.t === "s+" && pz.e === 0.25 && pz.y === 0.125 && pz.L === 8 && pz.y1 === 0.125,
        `pinzamientos: espesor por la cara y largo por el extremo (${JSON.stringify(pz)})`
      );
      const pc = await J(`(() => {
        const { X, Y, u } = window.__m3m, f = EPL.f, o = EPL.m3[3];
        m3Elegir(o.id);
        const g = m3Agarres(o).find(g => g.t === "cr"), [gx, gy] = plAPant(g.p[0], g.p[1]);
        m3AgarreMover(m3AgarreEn(gx, gy), [X + 5 * u + 0.3 * u, Y + 3 * u]);
        return { d: +((o.x1 - o.x0) * f).toFixed(3), cx: +(((o.x0 + o.x1) / 2 - X) * f).toFixed(3), ficha: !!$("edPropC").querySelector("[data-m3f=d]") };
      })()`);
      ok(
        pc.d === 0.6 && pc.cx === 5 && pc.ficha,
        `columna circular: el borde cambia el diámetro (${JSON.stringify(pc)})`
      );
      // Muro punto por punto: un contorno en L de 6 esquinas (Retroceso quita una de más; clic en el primero cierra)
      await ev("M3.f = 'pts'; m3Dibujar('+'); 1");
      ok(
        await J(
          "$('edPropC').querySelector('select[data-m3p=f]').value === 'pts' && /contorno/.test($('plCmdT').textContent)"
        ),
        "«Punto por punto» en Propiedades"
      );
      await ev(`(() => {
        const { X, Y, u } = window.__m3m;
        [[6, 1], [8, 1], [8, 3], [7.8, 3], [7.8, 1.2], [9, 9]].forEach(([x, y]) => { PLH.pts.push([X + x * u, Y + y * u]); m3Punto(PLH.pts.length); });
        return 1;
      })()`);
      await cdp("Input.dispatchKeyEvent", {
        type: "keyDown",
        key: "Backspace",
        code: "Backspace",
        windowsVirtualKeyCode: 8
      });
      await esperar(40);
      const pl = await J(`(() => {
        const { X, Y, u } = window.__m3m, f = EPL.f, n0 = PLH.pts.length;
        [[6, 1.2], [6, 1]].forEach(([x, y]) => { PLH.pts.push([X + x * u, Y + y * u]); m3Punto(PLH.pts.length); });
        const o = EPL.m3[EPL.m3.length - 1];
        if (!o || o.t !== "p") return { n0, t: o && o.t };
        const R = m3Dibujados({ x0: X - u, y0: Y - u, x1: X + 15 * u, y1: Y + 7 * u }),
          k = (x, y) => Math.floor(R.H - (Y + y * u - R.Y0) / R.cel) * R.W + Math.floor((X + x * u - R.X0) / R.cel),
          esp = m3EspPol(o, [X + 6.5 * u, Y + u], [1, 0], [0, 1], 0.8 * u);
        return {
          n0, quedan: PLH.pts.length, esq: o.pg.length / 2, area: +(m3AreaPol(o.pg) * f * f).toFixed(3),
          enL: R.wall[k(7, 1.1)], enL2: R.wall[k(7.9, 2)], fuera: R.wall[k(7, 2)],
          esp: esp && +((esp[1] - esp[0]) * f).toFixed(2)
        };
      })()`);
      ok(
        pl.n0 === 5 &&
          pl.quedan === 0 &&
          pl.esq === 6 &&
          pl.area === 0.76 &&
          pl.enL === 1 &&
          pl.enL2 === 1 &&
          pl.fuera === 0 &&
          pl.esp === 0.2,
        `muro en L punto por punto: 6 esquinas, 0.76 m², en la rejilla y con espesor para una puerta (${JSON.stringify(pl)})`
      );
      // Intro cierra el contorno
      await ev(
        `(() => { const { X, Y, u } = window.__m3m; [[1, 4], [2, 4], [1.5, 5]].forEach(([x, y]) => { PLH.pts.push([X + x * u, Y + y * u]); m3Punto(PLH.pts.length); }); return 1; })()`
      );
      await cdp("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
      await esperar(40);
      ok(
        await J("EPL.m3[EPL.m3.length - 1].pg.length === 6 && PLH.h === 'muro3' && !PLH.pts.length"),
        "Intro cierra el contorno y la herramienta sigue"
      );
      // Ctrl+Z quita el último punto (no deshace el muro anterior); «Terminar» cierra y guarda el muro en curso
      const nM = await J("EPL.m3.length");
      await ev(
        `(() => { const { X, Y, u } = window.__m3m; [[1, 5.5], [2, 5.5]].forEach(([x, y]) => { PLH.pts.push([X + x * u, Y + y * u]); m3Punto(PLH.pts.length); }); return 1; })()`
      );
      ok(
        await J(
          "!!$('edPropC').querySelector('[data-m3p=quitar]') && $('edPropC').querySelector('[data-m3p=cerrar]').disabled"
        ),
        "Propiedades: «Quitar el último punto» y «Cerrar el muro» (con menos de tres, apagado)"
      );
      await cdp("Input.dispatchKeyEvent", {
        type: "keyDown",
        key: "z",
        code: "KeyZ",
        modifiers: 2,
        windowsVirtualKeyCode: 90
      });
      await esperar(40);
      ok(
        await J(`PLH.pts.length === 1 && EPL.m3.length === ${nM}`),
        "Ctrl+Z quita el último punto y no el muro anterior"
      );
      await ev(
        `(() => { const { X, Y, u } = window.__m3m; [[2.2, 5.5], [1.6, 6.5]].forEach(([x, y]) => { PLH.pts.push([X + x * u, Y + y * u]); m3Punto(PLH.pts.length); }); return 1; })()`
      );
      await clic('#edPropC [data-m3p="fin"]');
      const tf = await J(
        "(() => { const o = EPL.m3[EPL.m3.length - 1]; return { h: PLH.h, n: EPL.m3.length, t: o.t, esq: o.pg.length / 2, sel: AB.sel === o.id, ficha: /por puntos/.test($('edPropC').textContent), ag: m3Agarres(o).length }; })()"
      );
      ok(
        tf.h === null && tf.n === nM + 1 && tf.t === "p" && tf.esq === 3 && tf.sel && tf.ficha && tf.ag === 6,
        `«Terminar» cierra y guarda el muro, que queda elegido con sus cuadraditos (${JSON.stringify(tf)})`
      );
      // La lista de la ventana: «Ver» lo elige en el plano y «Borrar» lo quita
      await ev("M3.ver = false; abAbrir(null, 'muros'); 1");
      const li = await J(
        "(() => { const o = EPL.m3[EPL.m3.length - 1], filas = $('abLista').querySelectorAll('.abw-f').length; $('abLista').querySelector(`[data-m3l=ver][data-id='${o.id}']`).click(); return { filas, n: EPL.m3.filter(q => m3TipoDe(q) === m3TipoDe(o)).length, cerro: $('abDlg').hidden, sel: AB.sel === o.id, ver: M3.ver }; })()"
      );
      ok(
        li.filas === li.n && li.cerro && li.sel && li.ver,
        `lista de dibujados: una fila por cada uno y «Ver» lo elige en el plano (${JSON.stringify(li)})`
      );
      await ev("abAbrir(null, 'muros'); 1");
      await ev(
        "$('abLista').querySelector(`[data-m3l=borrar][data-id='${EPL.m3[EPL.m3.length - 1].id}']`).click(); abCerrar(); 1"
      );
      ok(await J(`EPL.m3.length === ${nM}`), "«Borrar» de la lista lo quita");
      await ev("plHerr(null); M3.f = 'auto'; 1");
      // Sus cuadraditos: el del medio de un lado agrega una esquina; el contorno se guarda con el plano
      const pg = await J(`(() => {
        const { X, Y, u } = window.__m3m, f = EPL.f, o = EPL.m3.find(q => q.t === "p" && q.pg.length === 12);
        m3Elegir(o.id);
        const g = m3Agarres(o).find(g => g.t === "m0"), [gx, gy] = plAPant(g.p[0], g.p[1]), ag = m3AgarreEn(gx, gy);
        m3AgarreMover(ag, [X + 7 * u, Y + 0.8 * u]);
        const v = planoValido(JSON.parse(JSON.stringify(EPL))).m3.find(q => q.id === o.id);
        return { t: ag.t, esq: o.pg.length / 2, y0: +((o.y0 - Y) * f).toFixed(2), ficha: /por puntos/.test($("edPropC").textContent), v: v && v.t === "p" && v.pg.length === 14 && v.k === "muro" && v.y0 === o.y0 };
      })()`);
      ok(
        pg.t === "v1" && pg.esq === 7 && pg.y0 === 0.8 && pg.ficha && pg.v,
        `muro por puntos: el medio de un lado agrega una esquina; se guarda (${JSON.stringify(pg)})`
      );
      // Supr con el mouse sobre una esquina la quita (el muro queda)
      await ev("(() => { const o = m3Elegido(); PLH.cur = [o.pg[2], o.pg[3]]; return 1; })()");
      await cdp("Input.dispatchKeyEvent", {
        type: "keyDown",
        key: "Delete",
        code: "Delete",
        windowsVirtualKeyCode: 46
      });
      await esperar(40);
      ok(
        await J("!!m3Elegido() && m3Elegido().pg.length === 12"),
        "Supr sobre una esquina del muro por puntos la quita"
      );
      await ev("AB.sel = null; EPL.m3 = EPL.m3.filter(o => o.t !== 'p'); edCambio(); 1");
      // 3D: las columnas circulares son cilindros
      await clic('#editor [data-ed3d="3d"]');
      await esperar(400);
      const g3 = await J("(P3_G.colsC || []).map(c => +c.r.toFixed(3))");
      ok(
        g3.length === 2 && g3.includes(0.3) && g3.includes(0.25),
        `3D: dos columnas cilíndricas (${JSON.stringify(g3)})`
      );
      await ev(
        "p3Modo(false); AB.sel = null; M3.ver = false; Object.assign(M3, { t: '+', f: 'auto', cf: 'auto' }); M3_ULT = false; PL_MOD.trazos.splice(-3); EPL.m3 = []; delete window.__m3m; 1"
      );
    }
  );
};
