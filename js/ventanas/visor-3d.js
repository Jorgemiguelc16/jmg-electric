/* VISOR 3D
   Lienzo común de las vistas 3D que se giran: la puesta a tierra (js/ventanas/puesta-tierra-3d.js) y los tableros y el
   banco de medidores (js/ventanas/equipos-3d.js). Se gira arrastrando, se acerca con la rueda y se desplaza con el
   botón derecho o con Mayúsculas. Escrito con WebGL, sin librerías: un solo lienzo, que se conserva mientras la página
   está abierta y pasa de una ventana a otra, y encima un SVG con cotas y números.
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
  gl: null,
  cv: null,
  pend: 0
};
const T3_VISTAS = { iso: [-62, 24], fre: [-90, 4], lat: [0, 4], sup: [-90, 89.9] };
const t3rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
/* ---------- Mallas ---------- */
// Cada vértice: posición, normal, color y clase (0 liso, 1 metal, 2 terreno, 3 concreto)
function t3Malla() {
  const v = [],
    put = (p, n, c, k) => v.push(...p, ...n, ...c, k),
    tri = (a, b, c, n, col, k) => [a, b, c].forEach(p => put(p, n, col, k));
  return {
    v,
    // Caja de x0..x1, y0..y1, z0 (arriba)..z1 (abajo)
    caja({ x0, x1, y0, y1, z0, z1 }, col, k = 0) {
      [
        [
          [x0, y0, z1],
          [x1, y0, z1],
          [x1, y0, z0],
          [x0, y0, z0],
          [0, -1, 0]
        ],
        [
          [x1, y1, z1],
          [x0, y1, z1],
          [x0, y1, z0],
          [x1, y1, z0],
          [0, 1, 0]
        ],
        [
          [x0, y1, z1],
          [x0, y0, z1],
          [x0, y0, z0],
          [x0, y1, z0],
          [-1, 0, 0]
        ],
        [
          [x1, y0, z1],
          [x1, y1, z1],
          [x1, y1, z0],
          [x1, y0, z0],
          [1, 0, 0]
        ],
        [
          [x0, y0, z0],
          [x1, y0, z0],
          [x1, y1, z0],
          [x0, y1, z0],
          [0, 0, 1]
        ],
        [
          [x0, y1, z1],
          [x1, y1, z1],
          [x1, y0, z1],
          [x0, y0, z1],
          [0, 0, -1]
        ]
      ].forEach(([a, b, c, d, n]) => {
        tri(a, b, c, n, col, k);
        tri(a, c, d, n, col, k);
      });
    },
    // Cilindro de a hasta b (radios ra y rb), con sus tapas; rb = 0 es una punta
    cil(a, b, ra, rb, col, k = 1, N = 28) {
      const d = t3uni(t3res(b, a)),
        s = t3uni(t3cruz(d, Math.abs(d[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1])),
        t = t3cruz(d, s),
        dir = i => {
          const q = (i / N) * 2 * Math.PI;
          return s.map((x, j) => x * Math.cos(q) + t[j] * Math.sin(q));
        },
        en = (c, n, r) => c.map((x, j) => x + n[j] * r),
        atras = d.map(x => -x);
      for (let i = 0; i < N; i++) {
        const n0 = dir(i),
          n1 = dir(i + 1),
          [a0, a1, b0, b1] = [en(a, n0, ra), en(a, n1, ra), en(b, n0, rb), en(b, n1, rb)];
        [
          [a0, n0],
          [a1, n1],
          [b1, n1],
          [a0, n0],
          [b1, n1],
          [b0, n0]
        ].forEach(([p, n]) => put(p, n, col, k));
        tri(a, a1, a0, atras, col, k);
        if (rb > 0) tri(b, b0, b1, d, col, k);
      }
    }
  };
}
/* Constructor de una escena: op (opacos), tr (transparentes, cada uno con su centro, para pintarlos de atrás a
   adelante), ar (aristas) y las piezas que las llenan */
function t3Obra() {
  const op = t3Malla(),
    tr = [],
    ar = [],
    arista = (a, b) => ar.push(...a, ...b),
    vidrio = (f, c, alfa) => {
      const m = t3Malla();
      f(m);
      tr.push({ v: m.v, c, alfa });
    };
  return {
    op,
    tr,
    ar,
    arista,
    vidrio,
    // Aristas de una caja
    marco({ x0, x1, y0, y1, z0, z1 }) {
      const e = [
        [x0, y0],
        [x1, y0],
        [x1, y1],
        [x0, y1]
      ];
      e.forEach((a, i) => {
        const b = e[(i + 1) % 4];
        arista([...a, z0], [...b, z0]);
        arista([...a, z1], [...b, z1]);
        arista([...a, z0], [...a, z1]);
      });
    },
    // Caja o cilindro transparente
    solido(h, z0, z1, col, k, alfa) {
      const z = (z0 + z1) / 2;
      if (h.r) vidrio(m => m.cil([h.cx, h.cy, z0], [h.cx, h.cy, z1], h.r, h.r, col, k, 40), [h.cx, h.cy, z], alfa);
      else vidrio(m => m.caja({ ...h, z0, z1 }, col, k), [(h.x0 + h.x1) / 2, (h.y0 + h.y1) / 2, z], alfa);
    },
    cable: (pts, r, col) => pts.slice(1).forEach((q, i) => op.cil(pts[i], q, r, r, col, 1, 14)),
    fin: (extra = {}) => ({ op: op.v, tr, ar, ...extra })
  };
}

/* ---------- Lienzo ---------- */
const T3_VS = `attribute vec3 p;attribute vec3 n;attribute vec3 c;attribute float k;uniform mat4 m;
varying vec3 vp,vn,vc;varying float vk;void main(){vp=p;vn=n;vc=c;vk=k;gl_Position=m*vec4(p,1.);}`;
const T3_FS = `precision highp float;varying vec3 vp,vn,vc;varying float vk;uniform vec3 ojo;uniform float alfa;uniform sampler2D tx;
float h(vec3 q){return fract(sin(dot(floor(q),vec3(12.99,78.23,37.72)))*43758.55);}
void main(){vec3 n=normalize(vn)*(gl_FrontFacing?1.:-1.),v=normalize(ojo-vp),l=normalize(v+vec3(.35,-.2,.9));
float d=.62+.42*max(dot(n,l),0.);vec3 c=vc;
if(vk>3.5){vec4 t=texture2D(tx,vc.xy);if(t.a<.06)discard;gl_FragColor=vec4(t.rgb*min(1.,d+.12),t.a);return;}
if(vk>1.5&&vk<2.5){c*=.93+.1*h(vp*38.)+.05*h(vp*11.);if(h(vp*52.)>.985)c*=.74;c*=1.+.1*clamp(vp.z/3.,-1.,0.);}
if(vk>2.5){c*=.95+.08*h(vp*60.);}
c*=d;if(vk>.5&&vk<1.5){c+=vec3(1.,.9,.75)*pow(max(dot(n,normalize(v+l)),0.),42.)*.55;}
gl_FragColor=vec4(c,alfa);}`;
const T3_LV = `attribute vec3 p;uniform mat4 m;void main(){gl_Position=m*vec4(p,1.);gl_Position.z-=.0006*gl_Position.w;}`;
const T3_LF = `precision mediump float;uniform vec4 col;void main(){gl_FragColor=col;}`;
function t3Programa(gl, v, f) {
  const g = gl.createProgram();
  [
    [gl.VERTEX_SHADER, v],
    [gl.FRAGMENT_SHADER, f]
  ].forEach(([t, s]) => {
    const x = gl.createShader(t);
    gl.shaderSource(x, s);
    gl.compileShader(x);
    gl.attachShader(g, x);
  });
  gl.linkProgram(g);
  return g;
}
function t3Iniciar() {
  if (T3.cv) return !!T3.gl;
  const cv = (T3.cv = document.createElement("canvas")),
    gl = (T3.gl = cv.getContext("webgl", { antialias: true, alpha: false }));
  if (!gl) return false;
  cv.tabIndex = 0;
  cv.setAttribute("role", "img");
  T3.pg = t3Programa(gl, T3_VS, T3_FS);
  T3.pl = t3Programa(gl, T3_LV, T3_LF);
  // Si el equipo suelta el lienzo (se suspende, cambia de tarjeta), se arma otra vez
  cv.addEventListener("webglcontextlost", () => {
    T3.cv = T3.gl = T3.E = null;
    if (cv.isConnected && T3.rehacer) setTimeout(T3.rehacer, 500);
  });
  // Girar, desplazar y acercar
  let g = null;
  cv.addEventListener("pointerdown", e => {
    g = { x: e.clientX, y: e.clientY, mover: e.button === 2 || e.shiftKey };
    cv.setPointerCapture(e.pointerId);
    cv.classList.add("gira");
  });
  cv.addEventListener("pointermove", e => {
    if (!g) return;
    const dx = e.clientX - g.x,
      dy = e.clientY - g.y;
    if (g.mover) T3.pan = [T3.pan[0] + (2 * dx) / cv.clientWidth, T3.pan[1] - (2 * dy) / cv.clientHeight];
    else t3Girar(-dx * 0.45, dy * 0.45);
    g.x = e.clientX;
    g.y = e.clientY;
    t3Pintar();
  });
  ["pointerup", "pointercancel"].forEach(x =>
    cv.addEventListener(x, () => {
      g = null;
      cv.classList.remove("gira");
    })
  );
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
  const { x0, x1, y0, y1 } = T3.G.lim;
  T3.vista = v;
  [T3.yaw, T3.pit] = T3_VISTAS[v];
  // Lo muy largo se mira más desde su extremo, para que se vea más grande
  if (v === "iso" && x1 - x0 > 4 * (y1 - y0)) T3.yaw = -28;
  T3.zoom = 1;
  T3.pan = [0, 0];
  t3Pintar();
}
// Cámara: matriz, posición del ojo y la función que lleva un punto a la pantalla (fracciones de 0 a 1)
function t3Camara(asp) {
  const l = T3.G.lim,
    c = [(l.x0 + l.x1) / 2, (l.y0 + l.y1) / 2, (l.z + (l.zt || 0)) / 2],
    y = (T3.yaw * Math.PI) / 180,
    p = (T3.pit * Math.PI) / 180,
    f = [Math.cos(p) * Math.cos(y), Math.cos(p) * Math.sin(y), Math.sin(p)],
    s = [-Math.sin(y), Math.cos(y), 0],
    u = t3cruz(f, s),
    foc = 1 / Math.tan((13 * Math.PI) / 180),
    esq = [];
  for (const X of [l.x0, l.x1])
    for (const Y of [l.y0, l.y1]) for (const Z of [l.z, l.zt ?? 0.15]) esq.push(t3res([X, Y, Z], c));
  // Distancia con la que todo el bloque entra en la vista, con lugar a los lados para los números
  let d = 0.2;
  esq.forEach(q => {
    const z = t3esc(q, f);
    d = Math.max(d, z + (foc / asp / 0.7) * Math.abs(t3esc(q, s)), z + (foc / 0.86) * Math.abs(t3esc(q, u)));
  });
  const R = Math.max(...esq.map(q => Math.hypot(...q))),
    n = Math.max(d * 0.02, d - R * 1.2),
    F = d + R * 1.2,
    ojo = c.map((v, i) => v + f[i] * d),
    fila = (v, k) => [...v.map(x => x * k), -t3esc(v, ojo) * k],
    rs = fila(s, (foc / asp) * T3.zoom),
    ru = fila(u, foc * T3.zoom),
    rf = fila(f, 1),
    // Filas de la matriz; w es la distancia al ojo en el eje de la vista
    M = [
      rs.map((v, i) => v - T3.pan[0] * rf[i]),
      ru.map((v, i) => v - T3.pan[1] * rf[i]),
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
  T3.pend = requestAnimationFrame(() => {
    T3.pend = 0;
    t3Dibujar();
  });
}
function t3Dibujar() {
  const { gl, cv, pg, pl, E } = T3;
  if (!gl || !E || !cv.isConnected || !cv.clientWidth || !cv.clientHeight) return;
  const w = cv.clientWidth,
    h = cv.clientHeight,
    dpr = Math.min(2, (devicePixelRatio || 1) * 1.25),
    K = t3Camara(w / h),
    U = (g, n) => gl.getUniformLocation(g, n),
    datos = v => {
      if (!v.b) {
        v.b = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, v.b);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v.d), gl.STATIC_DRAW);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, v.b);
    },
    campo = (g, nom, n, paso, desde) => {
      const q = gl.getAttribLocation(g, nom);
      gl.enableVertexAttribArray(q);
      gl.vertexAttribPointer(q, n, gl.FLOAT, false, paso, desde);
    },
    caras = (v, alfa) => {
      datos(v);
      campo(pg, "p", 3, 40, 0);
      campo(pg, "n", 3, 40, 12);
      campo(pg, "c", 3, 40, 24);
      campo(pg, "k", 1, 40, 36);
      gl.uniform1f(U(pg, "alfa"), alfa);
      gl.drawArrays(gl.TRIANGLES, 0, v.d.length / 10);
    };
  cv.width = Math.round(w * dpr);
  cv.height = Math.round(h * dpr);
  gl.viewport(0, 0, cv.width, cv.height);
  gl.clearColor(1, 1, 1, 1);
  gl.depthMask(true);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.CULL_FACE);
  gl.disable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.useProgram(pg);
  gl.uniformMatrix4fv(U(pg, "m"), false, K.m);
  gl.uniform3fv(U(pg, "ojo"), K.ojo);
  // Del terreno, el fondo y las caras de atrás
  if (T3.suelo && E.bl) {
    gl.cullFace(gl.FRONT);
    caras(E.bl, 1);
  }
  gl.cullFace(gl.BACK);
  caras(E.op, 1);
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
  if (T3.suelo && E.bl) caras(E.bl, 0.1);
  // Aristas: las que quedan detrás de algo opaco no se ven
  gl.useProgram(pl);
  gl.uniformMatrix4fv(U(pl, "m"), false, K.m);
  gl.uniform4f(U(pl, "col"), 0.08, 0.13, 0.18, 0.5);
  for (let i = 0; i < 4; i++) gl.disableVertexAttribArray(i);
  datos(E.ar);
  campo(pl, "p", 3, 12, 0);
  gl.drawArrays(gl.LINES, 0, E.ar.d.length / 3);
  t3Rotulos(K, w, h);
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
    // Números en dos columnas, a los lados
    vistaNumeros(marcas, A, 0, 0, w, h, 18, Math.max(100, ...marcas.map(m => 32 + m.nom.length * 6.2))).forEach(m => {
      const [x, y, qx, qy] = [m.x, m.y, ...m.q].map(px2);
      o.push(
        `<path class="gu" d="M${m.der ? x - 10 : x + 20 + m.nom.length * 6} ${y}L${qx} ${qy}"/><circle class="pt" cx="${qx}" cy="${qy}" r="2.2"/><circle class="gl" cx="${x}" cy="${y}" r="10"/>`
      );
      txt(x, y + 4, String(m.n), "nu");
      txt(x + 15, y + 4, m.nom, "no", "start");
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
    M = 2048,
    cv = document.createElement("canvas"),
    g = cv.getContext("2d"),
    fuente = (q, h) => `${q.b ? "700" : "400"} ${h}px Arial, Helvetica, sans-serif`,
    clave = q => (q.senal ? "señal" : [q.t, q.c, q.bg, q.b].join("|")),
    unicos = [...new Map(textos.map(q => [clave(q), q])).values()];
  cv.width = cv.height = M;
  let sitio;
  for (let h = 60; h > 8; h *= 0.86) {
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
  return { d: v, img };
}

/* ---------- En una ventana ---------- */
// Lugar del lienzo con su barra; casillas: [["cotas", "Cotas y números"], ["suelo", "Terreno"]]
const t3Html = (casillas = [["cotas", "Cotas y números"]]) => {
  const b = (k, n, t) =>
      `<button type="button" data-t3="${k}"${t ? ` title="${t}" aria-label="${t}"` : ""}>${n}</button>`,
    c = ([k, n]) => `<label><input type="checkbox" data-t3c="${k}"${T3[k] ? " checked" : ""}>${n}</label>`;
  return `<div class="pt-3d"><div class="pt-3l"></div><div class="pt-3b" role="toolbar" aria-label="Vista 3D">${b("iso", "Isométrica")}${b("fre", "Frente")}${b("lat", "Lado")}${b("sup", "Arriba")}<i></i>${b("men", "−", "Alejar")}${b("mas", "+", "Acercar")}<i></i>${casillas.map(c).join("")}</div></div>`;
};
/* Pone el lienzo en c (.pt-3l) con el modelo G y su escena E, que se arma con escena(G); rehacer(): la vuelve a montar
   si el equipo suelta el lienzo */
function t3Montar(c, G, escena, nombre, rehacer) {
  if (!c) return;
  if (!t3Iniciar()) {
    c.innerHTML =
      '<p class="pt-d">Este navegador no puede mostrar la vista 3D. Active la aceleración por hardware en su configuración; las láminas muestran el mismo dibujo en líneas.</p>';
    return;
  }
  // Se sueltan las mallas anteriores
  if (T3.E) {
    [T3.E.op, T3.E.bl, T3.E.ar, T3.E.tx, ...T3.E.tr.map(q => q.v)].forEach(v => v && v.b && T3.gl.deleteBuffer(v.b));
    if (T3.E.tx) T3.gl.deleteTexture(T3.E.tx.img);
  }
  const E = escena(G),
    d = v => (v ? { d: v } : null);
  T3.G = G;
  T3.rehacer = rehacer;
  T3.E = { op: d(E.op), bl: d(E.bl), ar: d(E.ar), tr: E.tr.map(q => ({ ...q, v: d(q.v) })) };
  if (G.textos && G.textos.length) T3.E.tx = t3Textos(G.textos);
  // La vista elegida se acomoda al modelo nuevo; si se giró a mano, se conserva
  if (T3.vista) t3Vista(T3.vista);
  T3.cv.setAttribute("aria-label", `Vista 3D: ${nombre}`);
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
