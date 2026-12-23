/* HISTORIAL DE DESHACER INCREMENTAL
   Lo usan el deshacer del proyecto (HIST, js/interfaz/app.js) y el del editor de diseño (ED.hist,
   js/editor/plano/plano-archivo.js). Cada estado es el proyecto (o el diseño) en texto JSON, pero solo el actual se
   guarda entero: de cada paso atrás o adelante se guarda el trozo que cambió (dónde empieza, el texto de antes y el
   de después). Mover una luminaria en un edificio de 1 MB guarda unos cientos de caracteres en vez de otra copia
   de 1 MB, así que caben todos los pasos y la memoria no crece con cada cambio.
   Deshacer devuelve exactamente el mismo texto que había: el trozo se pega en su lugar. */

// Margen de cada trozo (caracteres): un texto corto que cambia (la huella de un plano, de 40) queda entero en un
// trozo; así histIncluye lo encuentra sin rearmar los estados viejos
const HI_MARGEN = 64;

/* Historial vacío. max: estados que se guardan; tope: caracteres en total (los trozos y el estado actual) a partir
   del cual se olvidan los pasos más viejos, dejando al menos min. length: cuántos estados hay, como en una lista
   (deshacer necesita al menos 2). ver: cambia con cada cambio, deshacer o rehacer (sirve de clave de caché). */
function histNuevo(max, tope = Infinity, min = 10) {
  return {
    act: null,
    atras: [],
    adelante: [],
    max,
    tope,
    min,
    ver: 0,
    get length() {
      return this.act === null ? 0 : this.atras.length + 1;
    }
  };
}
// El trozo que cambió de viejo a nuevo: i, dónde empieza; a, el texto de antes; b, el de después
function histTrozo(viejo, nuevo) {
  const nv = viejo.length,
    nn = nuevo.length,
    lim = Math.min(nv, nn);
  let p = 0;
  while (p < lim && viejo.charCodeAt(p) === nuevo.charCodeAt(p)) p++;
  let q = 0;
  while (q < lim - p && viejo.charCodeAt(nv - 1 - q) === nuevo.charCodeAt(nn - 1 - q)) q++;
  p = Math.max(0, p - HI_MARGEN);
  q = Math.max(0, q - HI_MARGEN);
  return { i: p, a: viejo.slice(p, nv - q), b: nuevo.slice(p, nn - q) };
}
// Caracteres guardados: el estado actual y los trozos
const histPeso = H =>
  (H.act ? H.act.length : 0) + [...H.atras, ...H.adelante].reduce((s, t) => s + t.a.length + t.b.length, 0);
// Un estado nuevo (texto): si es distinto del actual entra como un paso más y se pierde lo que había para rehacer.
// Devuelve si entró.
function histPoner(H, s) {
  if (H.act === s) return false;
  if (H.act !== null) H.atras.push(histTrozo(H.act, s));
  H.act = s;
  H.adelante = [];
  H.ver++;
  // Los pasos más viejos se olvidan: por número y, con proyectos grandes, por memoria (dejando al menos min)
  while (H.atras.length + 1 > H.max) H.atras.shift();
  if (H.tope < Infinity) {
    let tot = histPeso(H);
    while (H.atras.length > H.min && tot > H.tope) {
      const t = H.atras.shift();
      tot -= t.a.length + t.b.length;
    }
  }
  return true;
}
// Un paso atrás (dir < 0) o adelante (dir > 0): devuelve el texto del estado al que se llegó, o null si no hay
function histMover(H, dir) {
  const s = H.act;
  if (dir < 0) {
    if (!H.atras.length) return null;
    const t = H.atras.pop();
    H.act = s.slice(0, t.i) + t.a + s.slice(t.i + t.b.length);
    H.adelante.push(t);
  } else {
    if (!H.adelante.length) return null;
    const t = H.adelante.pop();
    H.act = s.slice(0, t.i) + t.b + s.slice(t.i + t.a.length);
    H.atras.push(t);
  }
  H.ver++;
  return H.act;
}
// Vacía el historial; con s, empieza con ese estado
function histVaciar(H, s = null) {
  H.act = s;
  H.atras = [];
  H.adelante = [];
  H.ver++;
}
// Si algún estado del historial (el actual, los de atrás o los de adelante) contiene el texto k (de hasta
// HI_MARGEN caracteres, como la huella de un plano)
const histIncluye = (H, k) =>
  (H.act !== null && H.act.includes(k)) || [...H.atras, ...H.adelante].some(t => t.a.includes(k) || t.b.includes(k));
