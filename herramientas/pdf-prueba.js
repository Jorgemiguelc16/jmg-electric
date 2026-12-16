/* PDF de prueba, escrito a mano (solo para desarrollo): una planta de 10 × 8 m a escala 1:50, con lo que trae un plano
   exportado de AutoCAD: capas (una apagada), la medida del dibujo, una puerta y un círculo en tramos sueltos, una viga
   proyectada en rayitas, una columna rellena, cotas (unas sobre su línea y otras que la cortan) y textos.
   op: { capas, medida, cotas, escala (texto), giro, paginas, imagen }. Lo usan pruebas-pdf.mjs y pruebas-ui. */
const PT = 72 / 25.4;
function pdfPrueba(op = {}) {
  const o = { capas: true, medida: true, cotas: true, escala: true, giro: 0, paginas: 1, imagen: false, ...op },
    CAPAS = ["A-MURO", "A-PUERTA", "A-PROY", "A-TEXTO", "IE-ALUMBRADO", "A-OCULTA"],
    k = (1000 / 50) * PT,
    // Metros del dibujo a puntos de la página, con un margen de 60 mm
    X = x => (60 * PT + x * k).toFixed(3),
    W = 420 * PT,
    H = 297 * PT;
  const out = [],
    L = (x0, y0, x1, y1) => out.push(`${X(x0)} ${X(y0)} m ${X(x1)} ${X(y1)} l S`),
    en = (c, fn) => {
      if (o.capas) out.push(`/OC /oc${CAPAS.indexOf(c)} BDC`);
      fn();
      if (o.capas) out.push("EMC");
    },
    T = (x, y, s, h = 0.2, r = 0) => {
      const c = Math.cos(r).toFixed(5),
        n = Math.sin(r).toFixed(5);
      out.push(`BT /F1 ${((h * k) / 0.72).toFixed(3)} Tf ${c} ${n} ${-n} ${c} ${X(x)} ${X(y)} Tm ${s} Tj ET`);
    };
  if (o.imagen) out.push(`q ${W} 0 0 ${H} 0 0 cm BI /W 2 /H 2 /CS /G /BPC 8 /F /AHx ID 00FF00FF> EI Q`);
  else {
    out.push("0.2 0.2 0.2 RG 0.2 0.2 0.2 rg 1 w");
    en("A-MURO", () => {
      out.push(`${X(0)} ${X(0)} ${(10 * k).toFixed(3)} ${(8 * k).toFixed(3)} re S`);
      L(4, 0, 4, 5);
      L(4, 5.9, 4, 8);
      out.push(`${X(0)} ${X(0)} m ${X(0.3)} ${X(0)} l ${X(0.3)} ${X(0.3)} l ${X(0)} ${X(0.3)} l h f`);
    });
    // Puerta: la hoja y su arco en 15 tramos sueltos
    en("A-PUERTA", () => {
      L(4, 5, 4.9, 5);
      for (let i = 0; i < 15; i++) {
        const a = (i * Math.PI) / 30,
          b = ((i + 1) * Math.PI) / 30;
        L(4 + 0.9 * Math.cos(a), 5 + 0.9 * Math.sin(a), 4 + 0.9 * Math.cos(b), 5 + 0.9 * Math.sin(b));
      }
    });
    en("A-PROY", () => {
      for (let i = 0; i < 20; i++) L(4.2 + i * 0.28, 2, 4.2 + i * 0.28 + 0.18, 2);
    });
    en("A-OCULTA", () => L(1, 1, 2, 2));
    // Luminaria: un círculo en curvas de Bézier, partido en dos órdenes
    en("IE-ALUMBRADO", () => {
      const r = 0.2,
        q = r * 0.5523,
        [x, y] = [7, 5];
      out.push(
        `1 0 1 RG ${X(x + r)} ${X(y)} m ${X(x + r)} ${X(y + q)} ${X(x + q)} ${X(y + r)} ${X(x)} ${X(y + r)} c`,
        `${X(x - q)} ${X(y + r)} ${X(x - r)} ${X(y + q)} ${X(x - r)} ${X(y)} c`,
        `${X(x - r)} ${X(y - q)} ${X(x - q)} ${X(y - r)} ${X(x)} ${X(y - r)} c`,
        `${X(x + q)} ${X(y - r)} ${X(x + r)} ${X(y - q)} ${X(x + r)} ${X(y)} c S 0.2 0.2 0.2 RG`
      );
    });
    en("A-TEXTO", () => {
      T(1.2, 4, "(COC) Tj (INA)");
      T(6, 3, "(DORMITORIO)");
      if (o.escala) T(0, -2.6, "(PRIMER NIVEL  Esc. 1:50)");
      if (o.cotas) {
        // Cotas a lo largo, con el número encima de la línea
        for (const [x0, x1] of [
          [0, 4],
          [4, 10],
          [0, 10]
        ]) {
          const y = x1 - x0 === 10 ? -1.6 : -1;
          L(x0, y, x1, y);
          T((x0 + x1) / 2 - 0.2, y + 0.08, `(${(x1 - x0).toFixed(2)})`, 0.12);
        }
        // Cotas de través: el número gira y corta la línea
        for (const [y0, y1] of [
          [0, 5],
          [5, 8]
        ]) {
          const m = (y0 + y1) / 2;
          L(-1, y0, -1, m - 0.1);
          L(-1, m + 0.1, -1, y1);
          T(-1.17, m - 0.06, `(${(y1 - y0).toFixed(2)})`, 0.12);
        }
      }
    });
  }
  const obj = [],
    nuevo = s => obj.push(s),
    flujo = out.join("\n"),
    n = o.paginas,
    // Objetos: 1 catálogo, 2 páginas, 3 letra, 4 contenido, 5… capas, luego las páginas
    oc = i => 5 + i,
    pag = i => 5 + (o.capas ? CAPAS.length : 0) + i;
  nuevo(
    `<< /Type /Catalog /Pages 2 0 R ${o.capas ? `/OCProperties << /OCGs [${CAPAS.map((_, i) => oc(i) + " 0 R").join(" ")}] /D << /Order [] /OFF [${oc(5)} 0 R] >> >>` : ""} >>`
  );
  nuevo(`<< /Type /Pages /Count ${n} /Kids [${Array.from({ length: n }, (_, i) => pag(i) + " 0 R").join(" ")}] >>`);
  nuevo("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  nuevo(`<< /Length ${flujo.length} >>\nstream\n${flujo}\nendstream`);
  if (o.capas) CAPAS.forEach(c => nuevo(`<< /Type /OCG /Name (${c}) >>`));
  const med = ((25.4 / 72) * 50) / 1000;
  for (let i = 0; i < n; i++)
    nuevo(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W.toFixed(2)} ${H.toFixed(2)}] ${o.giro ? `/Rotate ${o.giro}` : ""} /Contents 4 0 R /Resources << /Font << /F1 3 0 R >> ${o.capas ? `/Properties << ${CAPAS.map((_, j) => `/oc${j} ${oc(j)} 0 R`).join(" ")} >>` : ""} >> ${o.medida ? `/VP [<< /Type /Viewport /BBox [0 0 ${W.toFixed(0)} ${H.toFixed(0)}] /Measure << /Type /Measure /Subtype /RL /R ( ) /X [<< /U ( ) /C ${med.toFixed(5)} >>] /D [<< /U ( ) /C 1 >>] /A [<< /U ( ) /C 1 >>] >> >>]` : ""} >>`
    );
  let s = "%PDF-1.7\n";
  const pos = obj.map((t, i) => {
    const p = s.length;
    s += `${i + 1} 0 obj\n${t}\nendobj\n`;
    return p;
  });
  const x = s.length;
  s += `xref\n0 ${obj.length + 1}\n0000000000 65535 f \n${pos.map(p => String(p).padStart(10, "0") + " 00000 n \n").join("")}trailer\n<< /Size ${obj.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF\n`;
  return Buffer.from(s, "latin1");
}
module.exports = { pdfPrueba };
