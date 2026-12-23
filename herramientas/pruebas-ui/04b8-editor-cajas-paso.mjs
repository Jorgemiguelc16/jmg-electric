/* Pruebas de la interfaz · Editor de diseño: cajas de paso (la tubería que pasa por una caja sin unirse y la
   derivación sin caja, en la Revisión y en naranja en el 3D) y el tomacorriente en el piso en el 3D.
   Se cargan desde herramientas/pruebas-ui.mjs, en el orden del nombre del archivo; reciben los ayudantes comunes. */
export default ({ prueba, ev, J, esperar, clic, ejemplo, OX, OY, abrirPlano }) => {
  prueba(
    "Cajas de paso: la tubería que pasa por una caja sin unirse y la derivación sin caja (Revisión: Unir a la caja, Poner caja; en naranja en el 3D), cajas empotradas y tomacorriente en el piso con su tapa",
    async ok => {
      await ejemplo("uni");
      await abrirPlano();
      // Lejos de lo de las otras pruebas: tres luminarias, una tubería que pasa bajo una caja suelta y una derivación
      // sobre su vértice; un tomacorriente en el piso
      const r0 = await J(`(() => {
        document.body.classList.remove('sin-acceso'); $('acceso').hidden = true;
        Object.assign(P3, { sel: 'todo', pared: 'fondo', luz: 'dia', muros: 'areas', rx: false, tub: true, sal: true });
        const X = ${OX} + 1000, Y = ${OY}, u = 1 / EPL.f;
        const n0 = dsD().els.length, pl0 = EPL.plantas;
        EPL.plantas = [{ n: 'Piso cajas', x0: X - u, y0: Y - u, x1: X + 9 * u, y1: Y + 9 * u, bx: X, by: Y }];
        dsAgregar({ t: 'lin', c: true, capa: 'E-AREAS', pts: [X, Y, X + 5 * u, Y, X + 5 * u, Y + 4 * u, X, Y + 4 * u], ar: { tp: 'tech', n: 'Oficina cajas', amb: 'ofi' } });
        const tb = dsAgregar({ t: 'sim', k: 'tab', x: X + 0.3 * u, y: Y + 3.8 * u, r: 180, capa: 'E-TABLEROS', nom: 'TC', nc: 3 }), A = { tab: tb.id, cir: 'C-1' };
        const L = (x, y) => dsAgregar({ t: 'sim', k: 'luz', x: X + x * u, y: Y + y * u, r: 0, capa: 'E-ALUMBRADO', ...A });
        const l1 = L(1, 2), l2 = L(4, 2), l3 = L(2.5, 3.2);
        dsAgregar({ t: 'tub', capa: 'E-TUBERIAS', modo: 'techo', pts: [X + 1 * u, Y + 2 * u, X + 2.5 * u, Y + 2 * u, X + 4 * u, Y + 2 * u], c0: l1.id, c1: l2.id, ...A });
        dsAgregar({ t: 'tub', capa: 'E-TUBERIAS', modo: 'techo', pts: [X + 2.5 * u, Y + 3.2 * u, X + 2.5 * u, Y + 2 * u], c0: l3.id, ...A });
        const cj = dsAgregar({ t: 'sim', k: 'caja', x: X + 3.3 * u, y: Y + 2.02 * u, r: 0, capa: 'E-CAJAS' });
        const tp = dsAgregar({ t: 'sim', k: 'tomaPiso', x: X + 3.5 * u, y: Y + 1 * u, r: 0, capa: 'E-TOMACORRIENTES', cir: 'C-2', tab: tb.id });
        edCambio();
        window.__cp = { cj: cj.id, tp: tp.id, l: [l1.id, l2.id, l3.id], n0, pl0 };
        const C = dsCajasPaso(), V = dsVerificar();
        return { pasan: C.pasan.length, deriv: C.deriv.length, rev: V.filter(o => o.unir || o.deriv).map(o => o.t) };
      })()`);
      ok(
        r0.pasan === 1 && r0.deriv === 1 && r0.rev.length === 2,
        "la Revisión avisa la tubería que pasa por la caja y la derivación sin caja " + JSON.stringify(r0)
      );
      await clic('#editor [data-ed3d="3d"]');
      await esperar(900);
      const r1 = await J(`(() => {
        const c = P3_G.cajas.find(q => q.id === __cp.cj), t = P3_G.sims.find(q => q.id === __cp.tp);
        return { naranja: (P3_G.cpAviso || []).length, nv: c && c.nv, nota: /En naranja: 1 tubería que pasa por una caja sin unirse y 1 derivación sin caja/.test($('edPropC').textContent), piso: t && t.k === 'tomaPiso' && t.hr === 0 && !t.muro };
      })()`);
      ok(
        r1.naranja === 2 && r1.nv === "techo" && r1.nota && r1.piso,
        "en el 3D: los dos en naranja, la caja en la losa, lo dice Propiedades y el tomacorriente en el piso " +
          JSON.stringify(r1)
      );
      await ev("p3Modo(false); 1");
      // Los botones de la Revisión
      await ev("revAbrir ? revAbrir() : document.querySelector('[data-rev-abrir]').click(); 1");
      await esperar(300);
      ok(
        await J("!!document.querySelector('[data-revu]') && !!document.querySelector('[data-revd]')"),
        "la Revisión tiene «Unir a la caja» y «Poner caja»"
      );
      await clic("[data-revu]");
      await esperar(200);
      await clic("[data-revd]");
      await esperar(300);
      const r2 = await J(`(() => {
        const D = dsD(), por = new Map(D.els.map(e => [e.id, e])), C = dsCajasPaso(),
          tubs = D.els.filter(e => e.t === 'tub' && (__cp.l.includes(e.c0) || __cp.l.includes(e.c1) || [e.c0, e.c1].some(id => por.get(id) && por.get(id).k === 'caja'))),
          aCaja = tubs.filter(t => [t.c0, t.c1].some(id => por.get(id) && por.get(id).k === 'caja'));
        return { pasan: C.pasan.length, deriv: C.deriv.length, n: tubs.length, aCaja: aCaja.length, cajas: D.els.filter(e => e.k === 'caja').length, cir: tubs.every(t => t.cir === 'C-1' && t.tab) };
      })()`);
      ok(
        r2.pasan === 0 && r2.deriv === 0 && r2.n === 4 && r2.aCaja === 4 && r2.cir,
        "Unir y Poner caja: cuatro tuberías unidas a sus cajas, con su circuito, sin avisos " + JSON.stringify(r2)
      );
      await ev("typeof revCerrar === 'function' && revCerrar(); 1");
      // Lo agregado se quita (las pruebas siguientes siguen con el mismo plano)
      await ev("dsD().els = dsD().els.slice(0, __cp.n0); EPL.plantas = __cp.pl0; DS_SEL.clear(); edCambio(); 1");
    }
  );
};
