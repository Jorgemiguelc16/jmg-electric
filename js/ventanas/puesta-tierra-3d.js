/* VENTANA PUESTA A TIERRA · VISTA 3D
   El electrodo en el terreno, en tres dimensiones y con sus medidas (tierraGeo, js/planos/planta-tierra.js). Se gira
   arrastrando, se acerca con la rueda y se desplaza con el botón derecho o con Mayúsculas. Escrito con WebGL, sin
   librerías: un solo lienzo, que se conserva mientras la página está abierta, y encima un SVG con cotas y números.
   El terreno se ve cortado: el piso y las caras de adelante son transparentes, y el fondo, opaco. */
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
// Vectores: resta, producto cruz, producto escalar y unitario
const t3res = (a, b) => a.map((x, i) => x - b[i]);
const t3cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const t3esc = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const t3uni = a => {
  const l = Math.hypot(...a) || 1;
  return a.map(x => x / l);
};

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
/* Escena: opacos, transparentes (cada uno con su centro, para pintarlos de atrás a adelante), el bloque de terreno y
   las aristas */
function t3Escena(G) {
  const [CU, DES, BRO, CON, FE, ASA, TUB, REL, TIE, ROC] = [
      "#c27a3a",
      "#b5652a",
      "#c9a04f",
      "#b9c0c8",
      "#98a2ad",
      "#4b5563",
      "#8f9aa6",
      "#8d6f4c",
      "#cdb48f",
      "#9aa2ab"
    ].map(t3rgb),
    GEL = { sal: [t3rgb("#f4f4ee"), 0.62], carbon: [t3rgb("#2c2e31"), 0.68], gel: [t3rgb("#a9bfb4"), 0.3] },
    l = G.lim,
    diag = Math.hypot(l.x1 - l.x0, l.y1 - l.y0, l.z),
    // Varillas y conductores se amplían según el tamaño de la escena, para que se vean
    rv = Math.max(0.016, diag * 0.0045),
    rc = Math.max(0.01, diag * 0.0026),
    op = t3Malla(),
    tr = [],
    ar = [],
    arista = (a, b) => ar.push(...a, ...b),
    marco = ({ x0, x1, y0, y1, z0, z1 }) => {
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
    aro = ({ cx, cy, r }, z) => {
      const q = i => [cx + r * Math.cos((i * Math.PI) / 20), cy + r * Math.sin((i * Math.PI) / 20), z];
      for (let i = 0; i < 40; i++) arista(q(i), q(i + 1));
    },
    vidrio = (f, c, alfa) => {
      const m = t3Malla();
      f(m);
      tr.push({ v: m.v, c, alfa });
    },
    solido = (h, z0, z1, col, k, alfa) => {
      const z = (z0 + z1) / 2;
      if (h.r) vidrio(m => m.cil([h.cx, h.cy, z0], [h.cx, h.cy, z1], h.r, h.r, col, k, 40), [h.cx, h.cy, z], alfa);
      else vidrio(m => m.caja({ ...h, z0, z1 }, col, k), [(h.x0 + h.x1) / 2, (h.y0 + h.y1) / 2, z], alfa);
    },
    cable = (pts, r, col) => pts.slice(1).forEach((q, i) => op.cil(pts[i], q, r, r, col, 1, 14)),
    cubo = ([x, y, z], m) => op.caja({ x0: x - m, x1: x + m, y0: y - m, y1: y + m, z0: z + m, z1: z - m }, BRO, 1);
  G.varillas.forEach(([a, b]) => {
    const d = t3uni(t3res(b, a)),
      q = b.map((x, i) => x - d[i] * rv * 4);
    op.cil(a, q, rv, rv, CU);
    op.cil(q, b, rv, 0, CU);
  });
  G.desnudos.forEach(c => cable(c, rc * 1.25, DES));
  G.conductor.forEach(c => cable(c, rc, CU));
  G.placas.forEach(q => op.caja(q, G.fe ? FE : CU, 1));
  G.conex.forEach(q => cubo(q, rv * 2.1));
  G.cruces.forEach(q => cubo(q, rc * 2));
  // Cajas de registro: paredes de concreto, tapa y su asa
  const { l: lado, h, tapa, e } = G.caja,
    a = lado / 2,
    b = a - 0.05,
    m = tapa / 2;
  G.cajas.forEach(([x, y]) => {
    const q = (x0, x1, y0, y1) => ({ x0: x + x0, x1: x + x1, y0: y + y0, y1: y + y1 });
    [q(-a, a, -a, -b), q(-a, a, b, a), q(-a, -b, -b, b), q(b, a, -b, b)].forEach(w => solido(w, 0, -h, CON, 3, 0.42));
    marco({ ...q(-a, a, -a, a), z0: 0, z1: -h });
    solido(q(-m, m, -m, m), e, 0, CON, 3, 0.72);
    marco({ ...q(-m, m, -m, m), z0: e, z1: 0 });
    op.caja({ ...q(-0.07, 0.07, -0.012, 0.012), z0: e + 0.02, z1: e }, ASA);
  });
  G.concreto.forEach(c => {
    solido(c, c.z0, c.z1, CON, 3, c.col ? 0.6 : 0.4);
    marco(c);
  });
  vidrio(q => q.cil(G.tubo[0], G.tubo[1], rc * 2.6, rc * 2.6, TUB, 1, 18), G.tubo[0], 0.3);
  G.gel.forEach(g => solido(g, g.z0, g.z1, GEL[g.m][0], 2, GEL[g.m][1]));
  // Excavaciones
  G.huecos.forEach(q => {
    solido(q, -0.002, q.z, REL, 2, 0.17);
    if (q.r) [0, q.z].forEach(z => aro(q, z));
    else marco({ ...q, z0: 0, z1: q.z });
  });
  // Terreno: el bloque y, en su parte baja, la roca
  const bl = t3Malla(),
    corte = G.roca || l.z;
  bl.caja({ ...l, z0: 0, z1: corte }, TIE, 2);
  marco({ ...l, z0: 0, z1: corte });
  if (G.roca) {
    bl.caja({ ...l, z0: corte, z1: l.z }, ROC, 3);
    marco({ ...l, z0: corte, z1: l.z });
  }
  return { op: op.v, tr, bl: bl.v, ar };
}

/* ---------- Lienzo ---------- */
const T3_VS = `attribute vec3 p;attribute vec3 n;attribute vec3 c;attribute float k;uniform mat4 m;
varying vec3 vp,vn,vc;varying float vk;void main(){vp=p;vn=n;vc=c;vk=k;gl_Position=m*vec4(p,1.);}`;
const T3_FS = `precision highp float;varying vec3 vp,vn,vc;varying float vk;uniform vec3 ojo;uniform float alfa;
float h(vec3 q){return fract(sin(dot(floor(q),vec3(12.99,78.23,37.72)))*43758.55);}
void main(){vec3 n=normalize(vn)*(gl_FrontFacing?1.:-1.),v=normalize(ojo-vp),l=normalize(v+vec3(.35,-.2,.9));
float d=.62+.42*max(dot(n,l),0.);vec3 c=vc;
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
    if (cv.isConnected) setTimeout(ptCalc, 500);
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
  // Los electrodos largos se miran más desde su extremo, para que se vean más grandes
  if (v === "iso" && x1 - x0 > 4 * (y1 - y0)) T3.yaw = -28;
  T3.zoom = 1;
  T3.pan = [0, 0];
  t3Pintar();
}
// Cámara: matriz, posición del ojo y la función que lleva un punto a la pantalla (fracciones de 0 a 1)
function t3Camara(asp) {
  const l = T3.G.lim,
    c = [(l.x0 + l.x1) / 2, (l.y0 + l.y1) / 2, l.z / 2],
    y = (T3.yaw * Math.PI) / 180,
    p = (T3.pit * Math.PI) / 180,
    f = [Math.cos(p) * Math.cos(y), Math.cos(p) * Math.sin(y), Math.sin(p)],
    s = [-Math.sin(y), Math.cos(y), 0],
    u = t3cruz(f, s),
    foc = 1 / Math.tan((13 * Math.PI) / 180),
    esq = [];
  for (const X of [l.x0, l.x1])
    for (const Y of [l.y0, l.y1]) for (const Z of [l.z, 0.15]) esq.push(t3res([X, Y, Z], c));
  // Distancia con la que todo el bloque entra en la vista, con lugar a los lados para los números
  let d = 1;
  esq.forEach(q => {
    const z = t3esc(q, f);
    d = Math.max(d, z + (foc / asp / 0.7) * Math.abs(t3esc(q, s)), z + (foc / 0.86) * Math.abs(t3esc(q, u)));
  });
  const R = Math.max(...esq.map(q => Math.hypot(...q))),
    n = Math.max(0.05, d - R * 1.2),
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
  if (T3.suelo) {
    gl.cullFace(gl.FRONT);
    caras(E.bl, 1);
  }
  gl.cullFace(gl.BACK);
  caras(E.op, 1);
  // Lo transparente, de atrás a adelante y sin tapar lo demás
  gl.enable(gl.BLEND);
  gl.depthMask(false);
  E.tr
    .map(q => [t3esc(q.c, K.f), q])
    .sort((a, b) => a[0] - b[0])
    .forEach(([, q]) => {
      gl.cullFace(gl.FRONT);
      caras(q.v, q.alfa * 0.6);
      gl.cullFace(gl.BACK);
      caras(q.v, q.alfa);
    });
  if (T3.suelo) caras(E.bl, 0.1);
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
    { cotas, marcas, lim: l, sale, concreto } = T3.G,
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
    // Números en dos columnas, a los lados y en el orden de lo que señalan, para que las líneas no se crucen
    const M = marcas.map(m => ({ ...m, q: A(m.p) })).sort((a, b) => a.q[0] - b.q[0]),
      med = Math.ceil(M.length / 2);
    [M.slice(0, med), M.slice(med)].forEach((c, der) => {
      c.sort((a, b) => a.q[1] - b.q[1]);
      const paso = Math.min(46, (h - 70) / c.length),
        alto = paso * (c.length - 1),
        y0 = Math.max(44, Math.min(h - 30 - alto, c.reduce((t, m) => t + m.q[1], 0) / c.length - alto / 2)),
        x = der ? w - 100 : 18;
      c.forEach((m, i) => {
        const y = px2(y0 + i * paso),
          [qx, qy] = m.q.map(px2);
        o.push(
          `<path class="gu" d="M${der ? x - 10 : x + 20 + m.nom.length * 6} ${y}L${qx} ${qy}"/><circle class="pt" cx="${qx}" cy="${qy}" r="2.2"/><circle class="gl" cx="${x}" cy="${y}" r="10"/>`
        );
        txt(x, y + 4, String(m.n), "nu");
        txt(x + 15, y + 4, m.nom, "no", "start");
      });
    });
    const [sx, sy] = A(sale);
    txt(sx + 4, sy - 9, "Al tablero", "no", "end");
  }
  if (T3.suelo && T3.pit < 60) {
    // Nivel del piso, en la esquina más alta de la vista
    const z = concreto.length ? 0.6 : 0;
    const [nx, ny] = [l.x0, l.x1].flatMap(x => [A([x, l.y0, z]), A([x, l.y1, z])]).sort((a, b) => a[1] - b[1])[0];
    txt(nx, ny - 8, "Nivel del piso", "no");
  }
  s.innerHTML = o.join("");
}

/* ---------- En la ventana ---------- */
const t3Html = () => {
  const b = (k, n, t) =>
      `<button type="button" data-t3="${k}"${t ? ` title="${t}" aria-label="${t}"` : ""}>${n}</button>`,
    c = (k, n) => `<label><input type="checkbox" data-t3c="${k}"${T3[k] ? " checked" : ""}>${n}</label>`;
  return `<div class="pt-3d"><div class="pt-3l"></div><div class="pt-3b" role="toolbar" aria-label="Vista 3D">${b("iso", "Isométrica")}${b("fre", "Frente")}${b("lat", "Lado")}${b("sup", "Arriba")}<i></i>${b("men", "−", "Alejar")}${b("mas", "+", "Acercar")}<i></i>${c("cotas", "Cotas y números")}${c("suelo", "Terreno")}</div></div>`;
};
// Pone el lienzo en la ventana con el electrodo de r
function t3Montar(r) {
  const c = document.querySelector("#ptVista .pt-3l");
  if (!c) return;
  if (!t3Iniciar()) {
    c.innerHTML =
      '<p class="pt-d">Este navegador no puede mostrar la vista 3D. Active la aceleración por hardware en su configuración, o use Corte y Vista superior.</p>';
    return;
  }
  // Se sueltan las mallas anteriores
  if (T3.E) [T3.E.op, T3.E.bl, T3.E.ar, ...T3.E.tr.map(q => q.v)].forEach(v => v.b && T3.gl.deleteBuffer(v.b));
  T3.G = tierraGeo(r);
  const E = t3Escena(T3.G);
  T3.E = { op: { d: E.op }, bl: { d: E.bl }, ar: { d: E.ar }, tr: E.tr.map(q => ({ ...q, v: { d: q.v } })) };
  // La vista elegida se acomoda al electrodo nuevo; si se giró a mano, se conserva
  if (T3.vista) t3Vista(T3.vista);
  T3.cv.setAttribute("aria-label", `Vista 3D: ${PT_TIPOS[T3.G.t].n}`);
  c.append(T3.cv, document.createElementNS("http://www.w3.org/2000/svg", "svg"));
  t3Pintar();
}
$("ptVista").addEventListener("click", e => {
  const b = e.target.closest("[data-t3]");
  if (!b) return;
  const f = { mas: 1.2, men: 1 / 1.2 }[b.dataset.t3];
  if (f) t3Acercar(f);
  else t3Vista(b.dataset.t3);
});
$("ptVista").addEventListener("change", e => {
  const k = e.target.dataset.t3c;
  if (!k) return;
  T3[k] = e.target.checked;
  t3Pintar();
});
