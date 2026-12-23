/* Pruebas de la interfaz · Deshacer incremental (js/proyectos/historial.js): cada paso guarda solo lo que cambió y
   deshacer y rehacer devuelven exactamente el mismo estado. Copia del diseño de cada cambio (edSnapTurno): se hace
   pocas veces y nunca queda vieja.
   Se cargan desde herramientas/pruebas-ui.mjs, en el orden del nombre del archivo; reciben los ayudantes comunes. */
export default ({ prueba, ev, J, ejemplo, OX, OY, abrirPlano }) => {
  prueba(
    "Deshacer incremental: cada paso guarda solo lo que cambió, deshacer y rehacer vuelven al mismo texto, la huella de un plano viejo se encuentra",
    async ok => {
      // El historial solo: textos al azar, ida y vuelta
      const r = await J(`(() => {
        const H = histNuevo(50), est = [];
        let s = JSON.stringify({ a: [1, 2, 3], t: "x".repeat(200000), sha: "a".repeat(40) });
        histPoner(H, s); est.push(s);
        let semilla = 7;
        const azar = n => ((semilla = (semilla * 16807) % 2147483647) % n);
        for (let k = 0; k < 30; k++) {
          const i = azar(s.length), j = Math.min(s.length, i + azar(20));
          s = s.slice(0, i) + "ñ".repeat(azar(5)) + String(k) + s.slice(j);
          if (histPoner(H, s)) est.push(s);
        }
        // La huella cambia solo en su último carácter: la vieja queda en un trozo (margen de 64)
        const sha2 = s.replace("a".repeat(40), "a".repeat(39) + "b");
        histPoner(H, sha2); est.push(sha2);
        const igual = histPoner(H, sha2) === false;
        let atras = true;
        for (let k = est.length - 2; k >= 0; k--) atras = atras && histMover(H, -1) === est[k];
        const tope = histMover(H, -1) === null;
        let adelante = true;
        for (let k = 1; k < est.length; k++) adelante = adelante && histMover(H, 1) === est[k];
        return { n: H.length, est: est.length, igual, atras, tope, adelante, viejo: histIncluye(H, "a".repeat(40)),
          nuevo: histIncluye(H, "a".repeat(39) + "b"), nada: histIncluye(H, "z".repeat(40)),
          peso: histPeso(H), tam: s.length };
      })()`);
      ok(r.n === r.est && r.igual, `${r.n} estados guardados; el mismo texto dos veces no es un paso`);
      ok(r.atras && r.tope && r.adelante, "deshacer hasta el inicio y rehacer hasta el final dan cada texto exacto");
      ok(
        r.viejo && r.nuevo && !r.nada,
        "la huella de un plano que solo estuvo antes se encuentra (no se borra su archivo)"
      );
      ok(
        r.peso < 2 * r.tam && r.tam > 1e5,
        `memoria: ${r.peso} caracteres para ${r.n} estados de ${r.tam} (antes, una copia por paso)`
      );

      // En el editor: 25 luminarias lejos, una por paso; deshacer todas y rehacerlas
      await ejemplo("uni");
      await abrirPlano();
      const e = await J(`(() => {
        const X = ${OX} + 1400, Y = ${OY}, u = 1 / EPL.f, s0 = edSnap(), h0 = ED.hist.length, v0 = ED.hist.ver;
        for (let k = 0; k < 25; k++) {
          dsAgregar({ t: 'sim', k: 'luz', x: X + k * u, y: Y, r: 0, capa: 'E-ALUMBRADO' });
          edCambio();
        }
        const s1 = edSnap(), pasos = ED.hist.length - h0, peso = histPeso(ED.hist), ver = ED.hist.ver > v0;
        for (let k = 0; k < 25; k++) edHist(-1);
        const vuelve = edSnap() === s0, nLuz0 = dsD().els.filter(el => el.x >= X - u / 2).length;
        for (let k = 0; k < 25; k++) edHist(1);
        const rehace = edSnap() === s1, redoVacio = $('edRedo').disabled;
        for (let k = 0; k < 25; k++) edHist(-1);
        return { pasos, peso, tam: s1.length, ver, vuelve, nLuz0, rehace, redoVacio, limpio: edSnap() === s0 };
      })()`);
      ok(e.pasos === 25 && e.ver, `editor: 25 cambios, 25 pasos de deshacer (${e.pasos})`);
      ok(
        e.peso < (26 * e.tam) / 4,
        `editor: el deshacer ocupa ${e.peso} caracteres; con 26 copias enteras serían ${26 * e.tam}`
      );
      ok(e.vuelve && e.nLuz0 === 0, "deshacer los 25 deja el diseño exactamente como estaba");
      ok(e.rehace && e.redoVacio, "rehacer los 25 deja el diseño exactamente como quedó, sin nada más por rehacer");
      ok(e.limpio, "al final el diseño vuelve al inicio (para las pruebas siguientes)");
    }
  );
  prueba(
    "Copia del diseño de un cambio: pocas por cambio y nunca vieja (lo agregado sin edCambio se ve en la revisión)",
    async ok => {
      await ejemplo("uni");
      await abrirPlano();
      const r = await J(`(() => {
      const o = JSON.stringify;
      let n = 0;
      JSON.stringify = function (v, ...a) { if (v === EPL) n++; return o.call(this, v, ...a); };
      try {
        const X = ${OX} + 1600, Y = ${OY}, u = 1 / EPL.f, n0 = dsD().els.length;
        dsAgregar({ t: 'sim', k: 'luz', x: X, y: Y, r: 0, capa: 'E-ALUMBRADO' });
        n = 0;
        edCambio(); edEstado(); dsVerificar(); dsVerificar(); edGuardarYa();
        const copias = n;
        // Sin edCambio, en la misma tarea: la copia del momento ya no vale
        dsAgregar({ t: 'sim', k: 'luz', x: X + u, y: Y, r: 0, capa: 'E-ALUMBRADO' });
        const alDia = edSnapTurno() === edSnap();
        dsD().els = dsD().els.slice(0, n0);
        edCambio();
        return { copias, alDia, limpio: dsD().els.length === n0 };
      } finally { JSON.stringify = o; }
    })()`);
      ok(
        r.copias <= 2,
        `un cambio, la barra, dos revisiones y el guardado: ${r.copias} copias del diseño en texto (antes, unas 8)`
      );
      ok(r.alDia, "lo agregado sin edCambio en la misma tarea está en la copia que lee la revisión");
      ok(r.limpio, "lo agregado se quita (para las pruebas siguientes)");
    }
  );
};
