/* Pruebas de la interfaz · Orden del código (etapas E2 a E5). Deshacer incremental (js/proyectos/historial.js): cada paso guarda solo lo que cambió y
   deshacer y rehacer devuelven exactamente el mismo estado. Copia del diseño de cada cambio (edSnapTurno): se hace
   pocas veces y nunca queda vieja. Las versiones rápidas (fmt, vectores del 3D, muro más cercano) dan lo mismo que
   las de antes. Sin eventos escritos en index.html: la foto del creador que no carga deja sus iniciales.
   Se cargan desde herramientas/pruebas-ui.mjs, en el orden del nombre del archivo; reciben los ayudantes comunes. */
export default ({ prueba, ev, J, esperar, ejemplo, OX, OY, abrirPlano }) => {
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
  prueba(
    "Más rápido con el mismo resultado: fmt, los vectores del 3D y el muro más cercano dan lo mismo que antes",
    async ok => {
      const r = await J(`(() => {
      let s = 12345;
      const az = () => ((s = (s * 16807) % 2147483647) / 2147483647);
      // fmt: el mismo texto que toLocaleString (la versión de antes)
      const viejo = (x, d = 2) => Number.isFinite(x) ? x.toLocaleString("es-PE", { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: false }) : "—";
      let fm = 0;
      [0, -0, 1.005, 2.675, 1e21, NaN, -Infinity, 0.045].concat(Array.from({ length: 3000 }, () => (az() - 0.5) * 10 ** Math.floor(az() * 12 - 4)))
        .forEach(x => [0, 1, 2, 3, 6].forEach(d => (fm += fmt(x, d) === viejo(x, d) ? 0 : 1)));
      // Vectores: lo mismo que con map
      let ve = 0;
      for (let i = 0; i < 2000; i++) {
        const a = [az() * 9 - 4, az() * 9 - 4, az() * 9 - 4], b = [az(), az(), az()];
        const r1 = t3res(a, b), r0 = a.map((x, j) => x - b[j]), l = Math.hypot(...a) || 1, u0 = a.map(x => x / l), u1 = t3uni(a);
        if (r1.some((x, j) => x !== r0[j]) || u1.some((x, j) => x !== u0[j])) ve++;
      }
      // Muro más cercano: lo mismo que revisar todos los lados de todos los contornos
      const bruto = (x, y, amb) => {
        let r = null, dm = 0.45;
        amb.forEach(({ P }) => {
          const sg = t3AreaSig(P) > 0 ? 1 : -1;
          P.forEach((a, i) => {
            const b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
            if (L < 0.05) return;
            const d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], u = Math.max(0.05, Math.min(L - 0.05, (x - a[0]) * d[0] + (y - a[1]) * d[1])),
              q = [a[0] + d[0] * u, a[1] + d[1] * u], g = Math.hypot(x - q[0], y - q[1]);
            if (g < dm) { dm = g; r = { q, d, n: [-d[1] * sg, d[0] * sg] }; }
          });
        });
        return r;
      };
      const amb = Array.from({ length: 60 }, () => {
        const x = az() * 40, y = az() * 40, w = 0.5 + az() * 5, h = 0.5 + az() * 5;
        return { P: az() < 0.5 ? [[x, y], [x + w, y], [x + w, y + h], [x, y + h]] : [[x, y], [x, y + h], [x + w, y + h], [x + w * 0.6, y]] };
      });
      let mu = 0, cerca = 0;
      for (let i = 0; i < 3000; i++) {
        const x = az() * 46 - 3, y = az() * 46 - 3, a = JSON.stringify(p3MuroCerca(x, y, amb)), b = JSON.stringify(bruto(x, y, amb));
        if (a !== b) mu++;
        if (b !== "null") cerca++;
      }
      return { fm, ve, mu, cerca };
    })()`);
      ok(r.fm === 0, `fmt: 15 040 números con el mismo texto que toLocaleString (${r.fm} distintos)`);
      ok(r.ve === 0, `vectores del 3D: resta y unitario iguales a los de antes (${r.ve} distintos)`);
      ok(
        r.mu === 0 && r.cerca > 100,
        `muro más cercano: ${r.cerca} puntos cerca de un muro, el mismo lado que revisándolos todos (${r.mu} distintos)`
      );
    }
  );
  prueba(
    "Sin eventos escritos en index.html: la foto del creador que no carga deja sus iniciales (js/interfaz/sitio.js)",
    async ok => {
      ok(await ev("!!document.querySelector('.creator img.avatar.foto')"), "la foto del creador está en la página");
      await ev("document.querySelector('.creator img.avatar.foto').src = 'no-existe.png'; 1");
      await esperar(400);
      ok(
        await ev(
          "(() => { const d = document.querySelector('.creator .avatar'); return d.tagName === 'DIV' && d.textContent === 'JMG'; })()"
        ),
        "con la foto rota quedan las iniciales «JMG»"
      );
    }
  );
};
