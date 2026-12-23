/* Pruebas de la interfaz · Editor de diseño: navegación de la vista 3D (barra movible como la del plano, cubo de
   vistas y lo que se ve en el panel Propiedades) y las piezas iguales dibujadas como moldes.
   Se cargan desde herramientas/pruebas-ui.mjs, en el orden del nombre del archivo; reciben los ayudantes comunes. */
import { COMPARAR_MOLDES } from "../moldes-3d.mjs";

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

  prueba(
    "Vista 3D: las salidas y cajas iguales se dibujan una vez como molde y se repiten; caen sobre las piezas enteras en todos los modos",
    async ok => {
      await ejemplo("uni");
      await abrirPlano();
      // Dos ambientes (uno con su contorno al revés: muros con el interior al otro lado) con todas las piezas: tablero,
      // luminaria de techo y de pared, interruptor, tomacorriente en el muro y en el piso, cajas de paso en la losa, el
      // contrapiso y el muro, y una subida de montante
      const r0 = await J(`(() => {
        document.body.classList.remove('sin-acceso'); $('acceso').hidden = true;
        Object.assign(P3, { sel: 'todo', pared: 'fondo', luz: 'dia', muros: 'areas', rx: false, tub: true, sal: true, res: null, sis: null });
        const X = ${OX} + 2000, Y = ${OY}, u = 1 / EPL.f, n0 = dsD().els.length, pl0 = EPL.plantas;
        EPL.plantas = [{ n: 'Piso moldes', x0: X - u, y0: Y - u, x1: X + 12 * u, y1: Y + 9 * u, bx: X, by: Y }];
        const area = (pts, n) => dsAgregar({ t: 'lin', c: true, capa: 'E-AREAS', pts: pts.flatMap(([a, b]) => [X + a * u, Y + b * u]), ar: { tp: 'tech', n, amb: 'ofi' } });
        area([[0, 0], [5, 0], [5, 4], [0, 4]], 'Oficina A');
        area([[6, 0], [6, 4], [11, 4], [11, 0]], 'Oficina B');
        const S = (k, x, y, capa, m = {}) => dsAgregar({ t: 'sim', k, x: X + x * u, y: Y + y * u, r: 0, capa, ...m });
        const tb = S('tab', 0.3, 3.8, 'E-TABLEROS', { nom: 'TM', nc: 3 }), A = { tab: tb.id, cir: 'C-1' }, B = { tab: tb.id, cir: 'C-2' };
        S('luz', 1, 2, 'E-ALUMBRADO', A);
        S('braq', 4.9, 2, 'E-ALUMBRADO', A);
        S('int', 0.1, 1, 'E-ALUMBRADO', A);
        const to = S('toma', 2, 0.1, 'E-TOMACORRIENTES', B);
        S('tomaPiso', 3.5, 1, 'E-TOMACORRIENTES', B);
        S('toma', 8, 0.1, 'E-TOMACORRIENTES', B);
        S('int', 6.1, 1, 'E-ALUMBRADO', A);
        S('caja', 3.3, 3, 'E-CAJAS');
        const cp = S('caja', 4, 1, 'E-CAJAS'), cm = S('caja', 2.8, 0.1, 'E-CAJAS');
        dsAgregar({ t: 'tub', capa: 'E-TUBERIAS', modo: 'piso', pts: [X + 3.5 * u, Y + 1 * u, X + 4 * u, Y + 1 * u], c1: cp.id, ...B });
        dsAgregar({ t: 'tub', capa: 'E-TUBERIAS', modo: 'pared', pts: [X + 2 * u, Y + 0.1 * u, X + 2.8 * u, Y + 0.1 * u], c0: to.id, c1: cm.id, ...B });
        S('subida', 9, 3, 'E-MONTANTES');
        edCambio();
        window.__mo = { n0, pl0, tab: tb.id };
        return dsD().els.length - n0;
      })()`);
      ok(r0 >= 15, "diseño de prueba con todas las piezas (" + r0 + " elementos)");
      const r1 = await J(`(() => {
        const comparar = ${COMPARAR_MOLDES}, P0 = JSON.parse(JSON.stringify(P3)), res = {}, claves = new Set();
        const modos = { normal: {}, rx: { rx: true }, noche: { luz: 'noche' }, resaltado: { res: __mo.tab + '|C-1' }, sistema: { sis: 'tom', sisO: 'ate' } };
        for (const [k, c] of Object.entries(modos)) {
          Object.assign(P3, JSON.parse(JSON.stringify(P0)), c);
          T3.sinMoldes = true;
          const G = p3Modelo(), E1 = p3Escena(G);
          T3.sinMoldes = false;
          const E2 = p3Escena(G), r = comparar(E1, E2);
          (E2.ins || []).forEach(q => { const al = q.clave.endsWith('|−'); claves.add(JSON.parse(al ? q.clave.slice(0, -2) : q.clave)[0] + (al ? '−' : '')); });
          res[k] = r.ok ? 'ok' : r.error || 'diferencia ' + r.dp;
        }
        Object.assign(P3, P0);
        return { res, claves: [...claves].sort() };
      })()`);
      const tipos = ["techo", "tab", "toma", "int", "pared", "piso", "cTecho", "cPiso", "cPared", "cSuelta"];
      ok(
        Object.values(r1.res).every(x => x === "ok"),
        "en los cinco modos (normal, Rayos X, noche, circuito resaltado, otro sistema en gris) cada copia cae sobre su pieza y lo demás es idéntico " +
          JSON.stringify(r1.res)
      );
      ok(
        tipos.every(t => r1.claves.some(c => c.replace("−", "") === t)) &&
          r1.claves.some(c => c.endsWith("−")) &&
          r1.claves.some(c => !c.endsWith("−") && ["toma", "int", "tab", "pared", "cPared"].includes(c)),
        "hay moldes de cada pieza y de los muros en los dos sentidos " + JSON.stringify(r1.claves)
      );
      // En la pantalla: la vista 3D se abre con los moldes y la tarjeta gráfica no da error
      await clic('#editor [data-ed3d="3d"]');
      await esperar(900);
      const r2 = await J(
        "(() => ({ moldes: (T3.E && T3.E.ins || []).length, error: T3.gl ? T3.gl.getError() : -1, lienzo: !!(T3.cv && T3.cv.isConnected) }))()"
      );
      ok(
        r2.moldes > 0 && r2.error === 0 && r2.lienzo,
        "la vista 3D muestra los moldes sin error " + JSON.stringify(r2)
      );
      await ev(
        "p3Modo(false); dsD().els = dsD().els.slice(0, __mo.n0); EPL.plantas = __mo.pl0; DS_SEL.clear(); edCambio(); 1"
      );
    }
  );
};
