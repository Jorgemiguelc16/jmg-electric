/* VISOR 3D
   Lienzo común de las vistas 3D que se giran: la puesta a tierra (js/ventanas/puesta-tierra-3d.js) y los tableros y el
   banco de medidores (js/ventanas/equipos-3d.js). Se gira arrastrando, se acerca con la rueda y se desplaza con el
   botón derecho o con Mayúsculas. Escrito con WebGL 2, sin librerías: un solo lienzo, que se conserva mientras la página
   está abierta y pasa de una ventana a otra, y encima un SVG con cotas y números.
   Las mallas están en js/ventanas/mallas-3d.js y la luz, en js/ventanas/luz-3d.js.
   Cada vista entrega su modelo G (lim: lo que ocupa; cotas; marcas) y su escena (t3Obra): mallas opacas, transparentes,
   aristas, textos y, en la puesta a tierra, el bloque de terreno, que se ve cortado: el piso y las caras de adelante
   son transparentes, y el fondo, opaco. */
const T3 = {
  vista: "iso",
  yaw: -62,
  pit: 24,
  zoom: 1,
  pan: [0, 0],
  cotas: true,
  suelo: true,
  pared: true,
  gl: null,
  cv: null,
  pend: 0,
  // Qué hace arrastrar con el botón izquierdo: girar, mano (desplazar) o elegir (la vista no se mueve)
  herr: "girar",
  // Al terminar de girar (lo usa la planta para abrir las paredes hacia la vista)
  trasGirar: null
};
const T3_VISTAS = { iso: [-62, 24], fre: [-90, 4], lat: [0, 4], sup: [-90, 89.9] };
const t3rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
/* ---------- Lienzo ---------- */
function t3Iniciar() {
  if (T3.cv) return !!T3.gl;
  const cv = (T3.cv = document.createElement("canvas")),
    gl = (T3.gl = cv.getContext("webgl2", { antialias: true, alpha: false }));
  if (!gl) return false;
  cv.tabIndex = 0;
  cv.setAttribute("role", "img");
  T3.L = t3Luz(gl);
  T3.pg = T3.L.pg;
  T3.pl = T3.L.pl;
  // Si el equipo suelta el lienzo (se suspende, cambia de tarjeta), se arma otra vez
  cv.addEventListener("webglcontextlost", () => {
    T3.cv = T3.gl = T3.E = null;
    if (cv.isConnected && T3.rehacer) setTimeout(T3.rehacer, 500);
  });
  // Girar, desplazar y acercar
  let g = null;
  const soltar = () => {
    if (g && g.giro && T3.trasGirar) T3.trasGirar();
    g = null;
    cv.classList.remove("gira");
  };
  cv.addEventListener("pointerdown", e => {
    const mover = e.button === 2 || e.button === 1 || e.shiftKey || T3.herr === "mano";
    // Con «elegir», el botón izquierdo solo elige: la vista se queda quieta
    if (!mover && (e.button !== 0 || T3.herr === "elegir")) return;
    g = { x: e.clientX, y: e.clientY, mover };
    cv.setPointerCapture(e.pointerId);
    cv.classList.add("gira");
  });
  cv.addEventListener("pointermove", e => {
    if (!g) return;
    // Solo se mueve con el botón apretado: si se soltó fuera (y no llegó el aviso), se deja de mover
    if (!e.buttons) return soltar();
    g.giro = g.giro || !g.mover;
    const dx = e.clientX - g.x,
      dy = e.clientY - g.y;
    if (g.mover) T3.pan = [T3.pan[0] + (2 * dx) / cv.clientWidth, T3.pan[1] - (2 * dy) / cv.clientHeight];
    else t3Girar(-dx * 0.45, dy * 0.45);
    g.x = e.clientX;
    g.y = e.clientY;
    t3Pintar();
  });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach(x => cv.addEventListener(x, soltar));
  cv.addEventListener("contextmenu", e => e.preventDefault());
  cv.addEventListener(
    "wheel",
    e => {
      e.preventDefault();
      t3Acercar(Math.exp(-Math.sign(e.deltaY) * 0.12));
    },
    { passive: false }
  );
  cv.addEventListener("dblclick", () => t3Vista("iso"));
  cv.addEventListener("keydown", e => {
    const d = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, 6], ArrowDown: [0, -6] }[e.key],
      f = { "+": 1.15, "-": 1 / 1.15 }[e.key];
    if (!d && !f) return;
    e.preventDefault();
    if (f) return t3Acercar(f);
    t3Girar(...d);
    t3Pintar();
    if (T3.trasGirar) T3.trasGirar();
  });
  new ResizeObserver(t3Pintar).observe(cv);
  return true;
}
function t3Girar(dy, dp) {
  T3.vista = null;
  T3.yaw = (T3.yaw + dy) % 360;
  T3.pit = Math.max(-20, Math.min(89.9, T3.pit + dp));
}
function t3Acercar(f) {
  T3.zoom = Math.max(0.5, Math.min(12, T3.zoom * f));
  t3Pintar();
}
function t3Vista(v) {
  // Sin modelo (la vista 3D se cerró y soltó su memoria) no hay nada que mirar
  if (!T3.G) return;
  const { x0, x1, y0, y1 } = T3.G.lim;
  T3.vista = v;
  // La planta se mira desde más arriba, para ver dentro de los ambientes
  [T3.yaw, T3.pit] = (T3.G.vistas && T3.G.vistas[v]) || T3_VISTAS[v] || T3_VISTAS.iso;
  // Lo muy largo se mira más desde su extremo, para que se vea más grande
  if (v === "iso" && x1 - x0 > 4 * (y1 - y0)) T3.yaw = -28;
  T3.zoom = 1;
  T3.pan = [0, 0];
  t3Centrar();
  t3Pintar();
  if (T3.trasGirar) T3.trasGirar();
}
// Ejes de la cámara: hacia el ojo, a la derecha y arriba
function t3Ejes() {
  const y = (T3.yaw * Math.PI) / 180,
    p = (T3.pit * Math.PI) / 180,
    f = [Math.cos(p) * Math.cos(y), Math.cos(p) * Math.sin(y), Math.sin(p)],
    s = [-Math.sin(y), Math.cos(y), 0];
  return { f, s, u: t3cruz(f, s) };
}
// Punto al que se mira: el centro de lo que se ve desde la vista elegida; al girar a mano se conserva
function t3Centrar() {
  if (!T3.G) return;
  const { s, u } = t3Ejes(),
    l = T3.G.lim,
    c = [(l.x0 + l.x1) / 2, (l.y0 + l.y1) / 2, (l.z + (l.zt || 0)) / 2],
    m = e => {
      const q = T3.esq.map(p => t3esc(t3res(p, c), e));
      return (Math.min(...q) + Math.max(...q)) / 2;
    },
    [a, b] = [m(s), m(u)];
  T3.cen = c.map((x, i) => x + s[i] * a + u[i] * b);
}
// Puntos que limitan el modelo: los extremos de sus piezas en varias direcciones, o las esquinas de lo que ocupa
function t3Extremos(G) {
  const { lim: l } = G,
    Q = [];
  (G.piezas || [{ ...l, z1: l.z, z0: l.zt ?? 0.15 }]).forEach(p => {
    for (const x of [p.x0, p.x1]) for (const y of [p.y0, p.y1]) for (const z of [p.z0, p.z1]) Q.push([x, y, z]);
  });
  const E = new Set();
  for (let a = 0; a < 24; a++)
    for (let b = -3; b <= 3; b++) {
      const [t, p] = [(a * Math.PI) / 12 + 0.05, b * 0.48 + 0.03],
        d = [Math.cos(p) * Math.cos(t), Math.cos(p) * Math.sin(t), Math.sin(p)];
      let m = -Infinity,
        k = null;
      Q.forEach(q => {
        const e = t3esc(q, d);
        if (e > m) [m, k] = [e, q];
      });
      E.add(k);
    }
  return [...E];
}
// Cámara: matriz, posición del ojo y la función que lleva un punto a la pantalla (fracciones de 0 a 1)
function t3Camara(asp, corre) {
  const c = T3.cen,
    { f, s, u } = t3Ejes(),
    foc = 1 / Math.tan((13 * Math.PI) / 180),
    esq = T3.esq.map(q => t3res(q, c));
  // Distancia con la que todo el bloque entra en la vista, con lugar a los lados para los números
  let d = 0.2;
  esq.forEach(q => {
    const z = t3esc(q, f);
    d = Math.max(d, z + (foc / asp / 0.66) * Math.abs(t3esc(q, s)), z + (foc / 0.86) * Math.abs(t3esc(q, u)));
  });
  const R = Math.max(...esq.map(q => Math.hypot(...q))),
    // Con pared, de muy cerca a muy lejos, para que no se corte
    pa = T3.pared && T3.E && T3.E.pa,
    n = pa ? d * 0.06 : Math.max(d * 0.02, d - R * 1.2),
    F = d + R * (pa ? 14 : 1.2),
    ojo = c.map((v, i) => v + f[i] * d),
    fila = (v, k) => [...v.map(x => x * k), -t3esc(v, ojo) * k],
    rs = fila(s, (foc / asp) * T3.zoom),
    ru = fila(u, foc * T3.zoom),
    rf = fila(f, 1),
    // Filas de la matriz; w es la distancia al ojo en el eje de la vista
    M = [
      rs.map((v, i) => v - (T3.pan[0] + (corre ? corre[0] : 0)) * rf[i]),
      ru.map((v, i) => v - (T3.pan[1] + (corre ? corre[1] : 0)) * rf[i]),
      rf.map((v, i) => ((F + n) * v + (i === 3 ? 2 * F * n : 0)) / (n - F)),
      rf.map(v => -v)
    ],
    m = new Float32Array(16);
  M.forEach((r, i) => r.forEach((v, j) => (m[j * 4 + i] = v)));
  return {
    m,
    ojo,
    f,
    a: q => {
      const [x, yy, , w] = M.map(r => t3esc(r, q) + r[3]);
      return [(x / w + 1) / 2, (1 - yy / w) / 2];
    }
  };
}
function t3Pintar() {
  if (T3.pend) return;
  T3.pend = requestAnimationFrame(t => {
    T3.pend = 0;
    clearTimeout(T3.quieta);
    // Si al girar el equipo no alcanza, se pinta con menos puntos hasta que la vista se queda quieta. Se mide lo que
    // tarda en pintarse un cuadro (hasta el cuadro siguiente), no el tiempo entre movimientos del mouse
    T3.rapido = (T3.ms || 0) > 55;
    t3Dibujar();
    // Lo que sigue a la cámara (el cubo de vistas de la planta)
    if (T3.alPintar) T3.alPintar();
    requestAnimationFrame(t1 => (T3.ms = (T3.ms || 16) * 0.6 + Math.min(400, t1 - t) * 0.4));
    if (T3.rapido) {
      T3.quieta = setTimeout(() => {
        T3.ms = 16;
        t3Pintar();
      }, 160);
      return;
    }
    if (T3.L && T3.L.decimal) t3Afinar(1);
  });
}
// Con la vista quieta, suma tandas de luces, una por cuadro, hasta que las sombras quedan continuas
function t3Afinar(v) {
  if (!T3.E || !T3.cv.isConnected) return;
  if (v === 1) t3Promedio(T3, 1);
  T3.afina = requestAnimationFrame(() => {
    if (T3.pend || !T3.E || !T3.cv.isConnected) return;
    t3Dibujar(v);
    t3Promedio(T3, v + 1);
    if (v + 1 < T3_TANDAS) t3Afinar(v + 1);
  });
}
// tanda: la de luces; desde la segunda, la imagen se corre una fracción de punto, para suavizar los bordes
function t3Dibujar(tanda = 0) {
  const { gl, cv, pg, pl, E } = T3;
  if (!tanda) cancelAnimationFrame(T3.afina);
  if (!gl || !E || !cv.isConnected || !cv.clientWidth || !cv.clientHeight) return;
  const w = cv.clientWidth,
    h = cv.clientHeight,
    dpr = Math.min(2.5, (devicePixelRatio || 1) * 1.5) * (T3.rapido ? 0.6 : 1),
    K = t3Camara(
      w / h,
      tanda && [((tanda * 0.754878) % 1) - 0.5, ((tanda * 0.56984) % 1) - 0.5].map((x, i) => (2 * x) / [w, h][i] / dpr)
    ),
    U = (g, n) => gl.getUniformLocation(g, n),
    // Una malla pasa a la tarjeta gráfica la primera vez; después solo queda cuántos números tiene (n): la lista de
    // números en JavaScript ocupaba cientos de MB en un edificio grande y no se usaba más
    datos = v => {
      if (!v.b) {
        v.b = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, v.b);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v.d), gl.STATIC_DRAW);
        v.n = v.d.length;
        v.d = null;
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, v.b);
    },
    cuantos = v => (v.d ? v.d.length : v.n),
    campo = (g, nom, n, paso, desde) => {
      const q = gl.getAttribLocation(g, nom);
      gl.enableVertexAttribArray(q);
      gl.vertexAttribPointer(q, n, gl.FLOAT, false, paso, desde);
      return q;
    },
    /* Piezas iguales: cada molde una vez en la tarjeta gráfica y sus copias (lugar y dirección de cada una, 5
       números) en una sola llamada. En las sombras (programa ps) solo hace falta la posición */
    moldes = g => {
      (E.ins || []).forEach(({ v, i }) => {
        datos(v);
        campo(g, "p", 3, 40, 0);
        if (g === pg) {
          campo(g, "n", 3, 40, 12);
          campo(g, "c", 3, 40, 24);
          campo(g, "k", 1, 40, 36);
        }
        datos(i);
        const q = [campo(g, "ia", 3, 20, 0), campo(g, "ie", 2, 20, 12)];
        q.forEach(x => gl.vertexAttribDivisor(x, 1));
        gl.drawArraysInstanced(gl.TRIANGLES, 0, cuantos(v) / 10, cuantos(i) / 5);
        q.forEach(x => {
          gl.vertexAttribDivisor(x, 0);
          gl.disableVertexAttribArray(x);
        });
      });
    },
    caras = (v, alfa) => {
      datos(v);
      campo(pg, "p", 3, 40, 0);
      campo(pg, "n", 3, 40, 12);
      campo(pg, "c", 3, 40, 24);
      campo(pg, "k", 1, 40, 36);
      gl.uniform1f(U(pg, "alfa"), alfa);
      gl.drawArrays(gl.TRIANGLES, 0, cuantos(v) / 10);
    };
  // Centro y radio de lo que da sombra; los mapas de sombras se hacen una vez por modelo
  const l = T3.G.lim,
    cen = [(l.x0 + l.x1) / 2, (l.y0 + l.y1) / 2, (l.z + (l.zt || 0)) / 2],
    rad = Math.hypot(l.x1 - l.x0, l.y1 - l.y0, (l.zt || 0.15) - l.z) * 0.54,
    sueltos = () => {
      for (let i = 0; i < T3_CAMPOS.length; i++) gl.disableVertexAttribArray(i);
    };
  t3SinCopia(gl);
  if (E.som !== tanda) {
    t3Sombras(T3, tanda, cen, rad, g => {
      datos(E.op);
      sueltos();
      campo(g, "p", 3, 40, 0);
      gl.drawArrays(gl.TRIANGLES, 0, cuantos(E.op) / 10);
      moldes(g);
    });
    E.som = tanda;
    sueltos();
  }
  if (!tanda) {
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
  }
  gl.viewport(0, 0, cv.width, cv.height);
  gl.clearColor(1, 1, 1, 1);
  gl.depthMask(true);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.BLEND);
  gl.disable(gl.CULL_FACE);
  sueltos();
  gl.useProgram(T3.L.pb);
  // De noche (simulación de la planta): el fondo oscuro y la escena apagada, salvo lo que tiene luz propia
  gl.uniform1f(U(T3.L.pb, "noche"), T3.noche || 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.CULL_FACE);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.useProgram(pg);
  t3PonerLuz(T3, cen, rad);
  gl.uniform1f(U(pg, "noche"), T3.noche || 0);
  // Pared: se desvanece lejos del equipo y al mirarlo de costado, para no taparlo
  const pv = Math.max(0, Math.min(1, (-K.f[1] - 0.2) / 0.25));
  if (T3.pared && E.pa && pv) {
    const m = Math.max(l.x1 - l.x0, l.zt - l.z);
    gl.uniform3f(U(pg, "lim"), (l.x1 - l.x0) / 2 + m * 0.8, m * 3, (l.zt - l.z) / 2 + m * 0.6);
    gl.enable(gl.BLEND);
    gl.depthMask(pv === 1);
    caras(E.pa, pv);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }
  gl.uniform3f(U(pg, "lim"), 0, 0, 0);
  gl.uniformMatrix4fv(U(pg, "m"), false, K.m);
  gl.uniform3fv(U(pg, "ojo"), K.ojo);
  // Del terreno, el fondo y las caras de atrás
  if (T3.suelo && E.bl) {
    gl.cullFace(gl.FRONT);
    caras(E.bl, 1);
  }
  gl.cullFace(gl.BACK);
  caras(E.op, 1);
  moldes(pg);
  // Lo transparente, de atrás a adelante y sin tapar lo demás
  gl.enable(gl.BLEND);
  gl.depthMask(false);
  // Textos: rectángulos con su pedazo de la imagen de textos
  if (E.tx) {
    gl.bindTexture(gl.TEXTURE_2D, E.tx.img);
    caras(E.tx, 1);
  }
  E.tr
    .map(q => [t3esc(q.c, K.f), q])
    .sort((a, b) => a[0] - b[0])
    .forEach(([, q]) => {
      gl.cullFace(gl.FRONT);
      caras(q.v, q.alfa * 0.6);
      gl.cullFace(gl.BACK);
      caras(q.v, q.alfa);
    });
  if (T3.suelo && E.bl) caras(E.bl, 0.05);
  // Aristas: las que quedan detrás de algo opaco no se ven
  gl.useProgram(pl);
  gl.uniformMatrix4fv(U(pl, "m"), false, K.m);
  gl.uniform4f(U(pl, "col"), 0.08, 0.13, 0.18, 0.32);
  sueltos();
  datos(E.ar);
  campo(pl, "p", 3, 12, 0);
  gl.drawArrays(gl.LINES, 0, cuantos(E.ar) / 3);
  if (!tanda) t3Rotulos(K, w, h);
}
// Cotas y números del cuadro de materiales, encima del lienzo
function t3Rotulos(K, w, h) {
  const s = T3.cv.parentElement.querySelector("svg"),
    { cotas, marcas, lim: l, sale, concreto = [] } = T3.G,
    o = [],
    A = q => {
      const [x, y] = K.a(q);
      return [x * w, y * h];
    },
    txt = (x, y, t, c, a = "middle") =>
      o.push(`<text x="${px2(x)}" y="${px2(y)}" text-anchor="${a}" class="${c}">${esc(t)}</text>`);
  s.setAttribute("viewBox", `0 0 ${w} ${h}`);
  if (T3.cotas) {
    cotas.forEach(([a, b, t, , sep = [0, 0, 0]]) => {
      // Apartada del electrodo, con sus líneas de referencia
      const [[x0, y0], [x1, y1]] = [a, b].map(q => A(q.map((v, i) => v + sep[i]))),
        ref = [a, b].map(A),
        d = Math.hypot(x1 - x0, y1 - y0);
      // Las que se ven casi de punta no se leen
      if (d < 22 || Math.abs(t3esc(t3uni(t3res(b, a)), K.f)) > 0.93) return;
      const nx = ((y1 - y0) / d) * 4,
        ny = (-(x1 - x0) / d) * 4,
        tope = (x, y) => `M${px2(x - nx)} ${px2(y - ny)}l${px2(2 * nx)} ${px2(2 * ny)}`;
      o.push(
        `<path class="re" d="M${px2(ref[0][0])} ${px2(ref[0][1])}L${px2(x0)} ${px2(y0)}M${px2(ref[1][0])} ${px2(ref[1][1])}L${px2(x1)} ${px2(y1)}"/>`
      );
      o.push(`<path class="co" d="M${px2(x0)} ${px2(y0)}L${px2(x1)} ${px2(y1)}${tope(x0, y0)}${tope(x1, y1)}"/>`);
      txt((x0 + x1) / 2, (y0 + y1) / 2 + 4, t, "ct");
    });
    // Números en dos columnas, a los lados; los de un gabinete, solo si se ve por dentro
    const visibles = T3.G.pared === undefined || K.f[1] < -0.15 ? marcas : [];
    vistaNumeros(visibles, A, 0, 0, w, h, 18, Math.max(100, ...marcas.map(m => 32 + m.nom.length * 6.2))).forEach(m => {
      const [x, y, qx, qy] = [m.x, m.y, ...m.q].map(px2);
      o.push(
        `<path class="gu" d="M${m.der ? x - 10 : x + 20 + m.nom.length * 6} ${y}L${qx} ${qy}"/><circle class="pt" cx="${qx}" cy="${qy}" r="2.2"/><circle class="gl" cx="${x}" cy="${y}" r="10"/>`
      );
      txt(x, y + 4, String(m.n), "nu");
      txt(x + 15, y + 4, m.nom, "no", "start");
    });
    // Nombres de los ambientes (vista de la planta), sobre su piso
    (T3.G.rotulos || []).forEach(r => {
      const [x, y] = A(r.p);
      if (x < 0 || y < 0 || x > w || y > h) return;
      txt(x, y - (r.c ? 11 : 0), r.t, r.c || "ra");
      if (r.s) txt(x, y + 13, r.s, r.sc || "no");
    });
    if (sale) {
      const [sx, sy] = A(sale);
      txt(sx + 4, sy - 9, "Al tablero", "no", "end");
    }
  }
  if (T3.suelo && T3.E.bl && T3.pit < 60) {
    // Nivel del piso, en la esquina más alta de la vista
    const z = concreto.length ? 0.6 : 0;
    const [nx, ny] = [l.x0, l.x1].flatMap(x => [A([x, l.y0, z]), A([x, l.y1, z])]).sort((a, b) => a[1] - b[1])[0];
    txt(nx, ny - 8, "Nivel del piso", "no");
  }
  s.innerHTML = o.join("");
}

/* ---------- Textos ---------- */
/* Imagen con todos los textos de la escena (y la señal de riesgo eléctrico) y los rectángulos que la muestran. El alto
   de la letra en la imagen baja hasta que todos entran */
const T3_LADO = {
  "-y": [
    [1, 0, 0],
    [0, -1, 0]
  ],
  "+x": [
    [0, 1, 0],
    [1, 0, 0]
  ],
  "-x": [
    [0, -1, 0],
    [-1, 0, 0]
  ]
};
function t3Textos(textos) {
  const { gl } = T3,
    M = 4096,
    cv = document.createElement("canvas"),
    g = cv.getContext("2d"),
    fuente = (q, h) => `${q.b ? "700" : "400"} ${h}px Arial, Helvetica, sans-serif`,
    clave = q => (q.senal ? "señal" : [q.t, q.c, q.bg, q.b].join("|")),
    unicos = [...new Map(textos.map(q => [clave(q), q])).values()];
  cv.width = cv.height = M;
  let sitio;
  for (let h = 88; h > 10; h *= 0.88) {
    sitio = new Map();
    let x = 0,
      y = 0,
      alto = 0,
      cabe = true;
    unicos.forEach(q => {
      g.font = fuente(q, h * 0.74);
      const w = Math.ceil(q.senal ? 352 : g.measureText(q.t).width + h * 0.5),
        hh = Math.ceil(q.senal ? 512 : h);
      if (x + w > M) {
        x = 0;
        y += alto + 4;
        alto = 0;
      }
      if (y + hh > M || w > M) cabe = false;
      sitio.set(clave(q), { x, y, w, h: hh, f: h * 0.74 });
      x += w + 4;
      alto = Math.max(alto, hh);
    });
    if (cabe) break;
  }
  g.textAlign = "center";
  g.textBaseline = "middle";
  const img = gl.createTexture(),
    subir = () => {
      gl.bindTexture(gl.TEXTURE_2D, img);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      // Letras nítidas también vistas de costado
      const an = gl.getExtension("EXT_texture_filter_anisotropic");
      if (an)
        gl.texParameterf(
          gl.TEXTURE_2D,
          an.TEXTURE_MAX_ANISOTROPY_EXT,
          Math.min(8, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT))
        );
      gl.generateMipmap(gl.TEXTURE_2D);
    };
  unicos.forEach(q => {
    const s = sitio.get(clave(q));
    if (q.senal) {
      // La señal de la norma DGE (js/planos/simbolos.js), como imagen
      const o = [],
        im = new Image();
      senalRiesgoTexto(o, 0, 0, 352);
      g.fillStyle = "#1f2328";
      g.fillRect(s.x, s.y, s.w, s.h);
      im.onload = () => {
        if (!T3.E || !T3.E.tx || T3.E.tx.img !== img) return;
        g.drawImage(im, s.x, s.y, s.w, s.h);
        subir();
        t3Pintar();
      };
      im.src =
        "data:image/svg+xml;charset=utf-8," +
        encodeURIComponent(
          `<svg xmlns="http://www.w3.org/2000/svg" width="352" height="510" viewBox="0 0 352 510" font-family="Arial, Helvetica, sans-serif">${o.join("")}</svg>`
        );
      return;
    }
    if (q.bg) {
      g.fillStyle = q.bg;
      g.fillRect(s.x, s.y, s.w, s.h);
    }
    g.font = fuente(q, s.f);
    g.fillStyle = q.c || "#14212e";
    g.fillText(q.t, s.x + s.w / 2, s.y + s.h * 0.54);
  });
  subir();
  const v = [];
  textos.forEach(q => {
    const s = sitio.get(clave(q)),
      [der, n] = T3_LADO[q.lado],
      // El texto entra en el ancho y el alto que se le dan
      h = Math.min(q.h, (q.w * s.h) / s.w),
      w = (h * s.w) / s.h,
      c = q.al === "izq" ? q.p.map((p, i) => p + (der[i] * w) / 2) : q.p,
      e = (a, b) => [
        ...c.map((p, i) => p + (der[i] * a * w) / 2 + (i === 2 ? (b * h) / 2 : 0)),
        ...n,
        (s.x + (s.w * (a + 1)) / 2) / M,
        (s.y + (s.h * (1 - b)) / 2) / M,
        0,
        4
      ],
      [a, b, d, f] = [e(-1, -1), e(1, -1), e(1, 1), e(-1, 1)];
    v.push(...a, ...b, ...d, ...a, ...d, ...f);
  });
  return { d: v, img, alto: [...sitio.values()][0]?.h };
}

/* ---------- En una ventana ---------- */
// Lugar del lienzo con su barra; casillas: [["cotas", "Cotas y números"], ["suelo", "Terreno"]]
const t3Html = (casillas = [["cotas", "Cotas y números"]]) => {
  const b = (k, n, t) =>
      `<button type="button" data-t3="${k}"${t ? ` title="${t}" aria-label="${t}"` : ""}>${n}</button>`,
    c = ([k, n]) => `<label><input type="checkbox" data-t3c="${k}"${T3[k] ? " checked" : ""}>${n}</label>`;
  return `<div class="pt-3d"><div class="pt-3l"></div><div class="pt-3b" role="toolbar" aria-label="Vista 3D">${b("iso", "Isométrica")}${b("fre", "Frente")}${b("lat", "Lado")}${b("sup", "Arriba")}<i></i>${b("men", "−", "Alejar")}${b("mas", "+", "Acercar")}<i></i>${casillas.map(c).join("")}</div></div>`;
};
// Suelta las mallas de la tarjeta gráfica y el modelo de la vista (al montar otro o al cerrar la vista 3D)
function t3Soltar() {
  if (T3.E && T3.gl) {
    [
      T3.E.op,
      T3.E.bl,
      T3.E.pa,
      T3.E.ar,
      T3.E.tx,
      ...T3.E.tr.map(q => q.v),
      ...(T3.E.ins || []).flatMap(q => [q.v, q.i])
    ].forEach(v => v && v.b && T3.gl.deleteBuffer(v.b));
    if (T3.E.tx) T3.gl.deleteTexture(T3.E.tx.img);
  }
  T3.E = null;
  T3.G = null;
}
/* Pone el lienzo en c (.pt-3l) con el modelo G y su escena E, que se arma con escena(G); rehacer(): la vuelve a montar
   si el equipo suelta el lienzo */
function t3Montar(c, G, escena, nombre, rehacer) {
  if (!c) return;
  if (!t3Iniciar()) {
    c.innerHTML =
      '<p class="pt-d">Este navegador no puede mostrar la vista 3D. Active la aceleración por hardware en su configuración; las láminas muestran el mismo dibujo en líneas.</p>';
    return;
  }
  t3Soltar();
  T3.alPintar = null;
  const E = escena(G),
    d = v => (v ? { d: v } : null);
  T3.G = G;
  T3.rehacer = rehacer;
  T3.E = {
    op: d(E.op),
    bl: d(E.bl),
    pa: E.pa && E.pa.length ? d(E.pa) : null,
    ar: d(E.ar),
    tr: E.tr.map(q => ({ ...q, v: d(q.v) })),
    // Moldes de las piezas iguales y sus copias
    ins: (E.ins || []).map(q => ({ v: d(q.v), i: d(q.i) }))
  };
  if (G.textos && G.textos.length) T3.E.tx = t3Textos(G.textos);
  T3.esq = t3Extremos(G);
  // La vista elegida se acomoda al modelo nuevo; si se giró a mano, se conserva
  if (T3.vista) t3Vista(T3.vista);
  else t3Centrar();
  T3.cv.setAttribute("aria-label", `Vista 3D: ${nombre}`);
  // Una sola capa de rótulos: la de una vista anterior en el mismo lugar se quita
  c.querySelectorAll(":scope > svg").forEach(s => s.remove());
  c.append(T3.cv, document.createElementNS("http://www.w3.org/2000/svg", "svg"));
  t3Pintar();
}
document.addEventListener("click", e => {
  const b = e.target.closest("[data-t3]");
  if (!b) return;
  const f = { mas: 1.2, men: 1 / 1.2 }[b.dataset.t3];
  if (f) t3Acercar(f);
  else t3Vista(b.dataset.t3);
});
document.addEventListener("change", e => {
  const k = e.target.dataset && e.target.dataset.t3c;
  if (!k) return;
  T3[k] = e.target.checked;
  t3Pintar();
});
