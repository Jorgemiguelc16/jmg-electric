/* Pruebas de la interfaz · Editor de diseño: navegación de la vista 3D (barra movible como la del plano, cubo de
   vistas y lo que se ve en el panel Propiedades).
   Se cargan desde herramientas/pruebas-ui.mjs, en el orden del nombre del archivo; reciben los ayudantes comunes. */
export default ({ prueba, ev, J, cdp, esperar, clic, ejemplo, OX, OY, abrirPlano }) => {
  prueba(
    "Vista 3D: barra de navegación a la derecha y movible (doble clic a su lugar), cubo de vistas (clic y arrastre) y lo que se ve en Propiedades, sin la nota de abajo",
    async ok => {
      await ejemplo("uni");
      await abrirPlano();
      await ev(`(() => {
        document.body.classList.remove('sin-acceso'); $('acceso').hidden = true;
        Object.assign(P3, { sel: 'todo', pared: 'solida', luz: 'dia', muros: 'areas' });
        DSU.nav3Pos = null; DSU.navH = false; DS_SEL.clear();
        const u = 1 / EPL.f;
        dsAgregar({ t: 'lin', c: true, capa: 'E-AREAS', pts: [${OX} + 1 * u, ${OY} + 1 * u, ${OX} + 5 * u, ${OY} + 1 * u, ${OX} + 5 * u, ${OY} + 4 * u, ${OX} + 1 * u, ${OY} + 4 * u], ar: { tp: 'tech', n: 'Sala nav', amb: 'sala' } });
        edCambio(); return 1;
      })()`);
      await clic('#editor [data-ed3d="3d"]');
      await esperar(700);
      const a = await J(`(() => {
        const v = $('p3Vista'), n = v.querySelector('.p3-nav'), c = v.querySelector('.pt-3d').getBoundingClientRect(), r = n.getBoundingClientRect();
        return { nota: !!$('p3Nota'), asa: !!n.querySelector('.pl-nav-asa'), derecha: c.right - r.right < 30 && r.left - c.left > c.width / 2,
          cubo: v.querySelectorAll('.p3-cb [data-t3]').length, props: /Vista 3D/.test($('edPropC').textContent) && /Entrepiso/.test($('edPropC').textContent) };
      })()`);
      ok(
        !a.nota && a.asa && a.derecha && a.cubo >= 2 && a.props,
        `sin la nota de abajo; la barra con su agarre, a la derecha; el cubo con sus caras; Propiedades: lo que se ve (${JSON.stringify(a)})`
      );
      // Mover la barra por su agarre y volverla a su lugar con doble clic
      const p = await J(
        "(() => { const r = $('p3Vista').querySelector('.p3-nav .pl-nav-asa').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()"
      );
      await cdp("Input.dispatchMouseEvent", { type: "mouseMoved", x: p[0], y: p[1] });
      await cdp("Input.dispatchMouseEvent", {
        type: "mousePressed",
        x: p[0],
        y: p[1],
        button: "left",
        buttons: 1,
        clickCount: 1
      });
      await cdp("Input.dispatchMouseEvent", { type: "mouseMoved", x: p[0] - 300, y: p[1] - 60, buttons: 1 });
      await cdp("Input.dispatchMouseEvent", {
        type: "mouseReleased",
        x: p[0] - 300,
        y: p[1] - 60,
        button: "left",
        buttons: 0,
        clickCount: 1
      });
      await esperar(100);
      const m = await J(
        "(() => { const n = $('p3Vista').querySelector('.p3-nav'); return { pos: Array.isArray(DSU.nav3Pos), libre: n.classList.contains('libre'), x: n.getBoundingClientRect().left, plano: DSU.navPos }; })()"
      );
      ok(m.pos && m.libre && m.x < p[0] - 200, `la barra se mueve con su agarre (${JSON.stringify(m)})`);
      await ev(
        "$('p3Vista').querySelector('.p3-nav .pl-nav-asa').dispatchEvent(new MouseEvent('dblclick', { bubbles: true })); 1"
      );
      await esperar(80);
      ok(
        await J("DSU.nav3Pos === null && !$('p3Vista').querySelector('.p3-nav').classList.contains('libre')"),
        "doble clic en el agarre: a su lugar"
      );
      // Cubo: clic en una cara, esa vista (y queda marcada); arrastrarlo gira
      await ev(
        "document.querySelector('.p3-cb [data-t3=\"sup\"]').dispatchEvent(new MouseEvent('click', { bubbles: true })); 1"
      );
      await esperar(200);
      const s = await J(
        "JSON.stringify({ yaw: T3.yaw, pit: T3.pit, on: !!document.querySelector('.p3-cb .p3-cb-cara.on[data-t3=\"sup\"]') })"
      );
      const S = JSON.parse(s);
      ok(S.pit > 89 && S.on, `clic en «ARRIBA»: la vista desde arriba, con la cara marcada (${s})`);
      await ev("document.querySelector('.p3-cubo [data-t3=\"iso\"]').click(); 1");
      await esperar(200);
      const c = await J(
        "(() => { const r = document.querySelector('.p3-cb').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, T3.yaw]; })()"
      );
      await cdp("Input.dispatchMouseEvent", { type: "mouseMoved", x: c[0], y: c[1] });
      await cdp("Input.dispatchMouseEvent", {
        type: "mousePressed",
        x: c[0],
        y: c[1],
        button: "left",
        buttons: 1,
        clickCount: 1
      });
      for (let i = 1; i <= 5; i++)
        await cdp("Input.dispatchMouseEvent", { type: "mouseMoved", x: c[0] + i * 8, y: c[1], buttons: 1 });
      await cdp("Input.dispatchMouseEvent", {
        type: "mouseReleased",
        x: c[0] + 40,
        y: c[1],
        button: "left",
        buttons: 0,
        clickCount: 1
      });
      await esperar(150);
      const g = await J("T3.yaw");
      ok(Math.abs(g - c[2]) > 20, `arrastrar el cubo gira la vista (de ${c[2]}° a ${g}°)`);
      // Girar 90° con las flechas del cubo
      await ev("document.querySelector('.p3-cubo [data-p3n=\"g90\"]').click(); 1");
      await esperar(100);
      ok(Math.abs((((await J("T3.yaw")) - g - 90 + 540) % 360) - 180) < 1, "la flecha del cubo gira 90°");
      await ev("p3Modo(false); 1");
      ok(!/Vista 3D/.test(await J("$('edPropC').textContent")), "de vuelta en 2D, Propiedades es la del plano");
    }
  );
};
