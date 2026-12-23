/* COMPARACIÓN DE LOS MOLDES DE LA VISTA 3D (solo para desarrollo)
   Texto de una función que se evalúa en la página: compara la escena armada pieza por pieza (E1, con T3.sinMoldes:
   cada pieza entera en la malla opaca, con su tramo anotado) con la armada con moldes (E2: cada pieza una vez y sus
   copias). Lo que no es pieza tiene que ser idéntico, número por número; cada pieza, el molde puesto en su lugar como
   lo hace la tarjeta gráfica (en float32), tiene que caer sobre la pieza entera (posiciones y normales con diferencia
   de redondeo; colores y materiales, iguales). La usan npm run huella-3d y la prueba de la interfaz de los moldes. */
export const COMPARAR_MOLDES = `((E1, E2) => {
  const f = Math.fround, T = E1.tramos || [], mal = error => ({ ok: false, error });
  for (const n of ["pa", "ar", "bl"]) {
    const a = E1[n] || [], b = E2[n] || [];
    if (a.length !== b.length || a.some((x, i) => x !== b[i])) return mal("distinto: " + n);
  }
  if ((E1.tr || []).length !== (E2.tr || []).length) return mal("transparentes: cuántos");
  for (let i = 0; i < E1.tr.length; i++) {
    const a = E1.tr[i], b = E2.tr[i];
    if (a.alfa !== b.alfa || a.v.length !== b.v.length || a.v.some((x, j) => x !== b.v[j])) return mal("transparente " + i);
  }
  // Lo que no es pieza: idéntico
  const resto = [];
  let a = 0;
  for (const [, i0, i1] of T) {
    for (let j = a; j < i0; j++) resto.push(E1.op[j]);
    a = i1;
  }
  for (let j = a; j < E1.op.length; j++) resto.push(E1.op[j]);
  if (resto.length !== E2.op.length) return mal("opacos sin piezas: " + resto.length + " ≠ " + E2.op.length);
  for (let j = 0; j < resto.length; j++) if (resto[j] !== E2.op[j]) return mal("opacos sin piezas, número " + j);
  // Cada pieza: su molde en su lugar
  const M = new Map((E2.ins || []).map(q => [q.clave, { q, n: 0 }]));
  let dp = 0, dn = 0;
  for (const [K, i0, i1, inst] of T) {
    const m = M.get(K);
    if (!m) return mal("falta el molde " + K);
    const v = m.q.v, j = m.n++, I = m.q.i.slice(j * 5, j * 5 + 5).map(f);
    if (I.length < 5 || I.some((x, t) => x !== f(inst[t]))) return mal("copia " + j + " de " + K);
    if (v.length !== i1 - i0) return mal("largo del molde " + K);
    const [ex, ey] = [I[3], I[4]], o = E1.op;
    for (let t = 0; t < v.length; t += 10) {
      const p = [f(v[t]), f(v[t + 1]), f(v[t + 2])], n = [f(v[t + 3]), f(v[t + 4]), f(v[t + 5])],
        w = [f(I[0] + f(p[0] * ex) - f(p[1] * ey)), f(I[1] + f(p[0] * ey) + f(p[1] * ex)), f(I[2] + p[2])],
        wn = [n[0] * ex - n[1] * ey, n[0] * ey + n[1] * ex, n[2]];
      for (let k = 0; k < 3; k++) {
        dp = Math.max(dp, Math.abs(w[k] - f(o[i0 + t + k])));
        dn = Math.max(dn, Math.abs(wn[k] - f(o[i0 + t + 3 + k])));
      }
      for (let k = 6; k < 10; k++) if (f(v[t + k]) !== f(o[i0 + t + k])) return mal("color o material en " + K);
    }
  }
  for (const { q, n } of M.values()) if (n * 5 !== q.i.length) return mal("copias de más en " + q.clave);
  const copias = (E2.ins || []).reduce((s, q) => s + q.i.length / 5, 0),
    nMolde = (E2.ins || []).reduce((s, q) => s + q.v.length, 0);
  return { ok: dp < 3e-5 && dn < 1e-5, piezas: T.length, moldes: M.size, copias, dp, dn,
    numeros: { antes: E1.op.length, ahora: E2.op.length + nMolde + copias * 5 } };
})`;
