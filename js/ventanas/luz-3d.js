/* VISTA 3D · LUZ Y MATERIALES
   Cómo se ve cada cosa en las vistas 3D (js/ventanas/visor-3d.js): los materiales, y una luz de estudio con sombras
   suaves. La luz llega de T3_NL direcciones (una principal, repartida en un disco, y el cielo alrededor); para cada una
   se guarda qué partes alumbra (un mapa de sombras), una sola vez por modelo, y cada punto suma las que lo alcanzan.
   Así los rincones se oscurecen y los bordes de las sombras se difuminan, también mientras se gira. Cuando la vista se
   queda quieta, se repite con las luces corridas (T3_TANDAS) y se promedia: sombras continuas y bordes sin dientes. */
// Material de una superficie (el último número de cada vértice)
const T3_MAT = {
  plastico: 0,
  metal: 1,
  tierra: 2,
  concreto: 3,
  texto: 4,
  pintura: 5,
  galvanizado: 6,
  cable: 7,
  vidrio: 8,
  canaleta: 9,
  pared: 10,
  mate: 11,
  cableTierra: 12,
  // Vista 3D de la planta: luminaria encendida, piso de madera y piso cerámico
  luz: 13,
  madera: 14,
  ceramica: 15,
  // Simulación de noche: color propio, tal cual (el piso según su iluminancia), y la pared con la luz de su ambiente
  propio: 16,
  ambiente: 17
};
const T3_NL = 28,
  T3_NP = 8,
  T3_SM = 1024,
  T3_TANDAS = 14;
// Direcciones hacia la luz de una tanda, con su color: [x, y, z, rojo, verde, azul]
function t3Luces(v) {
  const L = [],
    K = t3uni([0.5, -0.78, 0.95]),
    s = t3uni(t3cruz(K, [0, 0, 1])),
    u = t3cruz(s, K),
    oro = Math.PI * (3 - Math.sqrt(5)),
    // Corrimientos de la tanda, repartidos parejo entre 0 y 1
    [e1, e2] = [(0.5 + v * 0.618034) % 1, (v * 0.754878) % 1];
  for (let i = 0; i < T3_NP; i++) {
    const r = 0.16 * Math.sqrt((i + e1) / T3_NP),
      g = i * oro + e2 * 2 * Math.PI,
      [a, b] = [r * Math.cos(g), r * Math.sin(g)];
    L.push([...t3uni(K.map((x, j) => x + s[j] * a + u[j] * b)), 0.128, 0.121, 0.109]);
  }
  const n = T3_NL - T3_NP;
  for (let i = 0; i < n; i++) {
    const z = 0.97 - (1.22 * (i + e1)) / n,
      g = i * oro + 0.7 + e2 * 2 * Math.PI,
      q = Math.sqrt(1 - z * z),
      d = [q * Math.cos(g), q * Math.sin(g), z],
      // Más luz de arriba y del frente
      f = 0.043 * (0.75 + 0.4 * z - 0.35 * d[1]);
    L.push([...d, f * 0.97, f, f * 1.05]);
  }
  return L.map(l => {
    const d = l.slice(0, 3),
      s = t3uni(t3cruz(d, Math.abs(d[2]) > 0.95 ? [1, 0, 0] : [0, 0, 1]));
    return { d, s, u: t3cruz(s, d), c: l.slice(3) };
  });
}
/* Piezas iguales (salidas y cajas de la planta): un molde y, por cada copia, su lugar ia y su dirección ie (el eje x
   del molde; el y, a 90°). Lo que no es molde lleva ia = 0 e ie = (1, 0) fijos (t3Luz): queda tal cual, sin cambiar
   ningún número */
const T3_VS = `#version 300 es
in vec3 p;in vec3 n;in vec3 c;in float k;in vec3 ia;in vec2 ie;uniform mat4 m;out vec3 vp,vn,vc;flat out float vk;
void main(){vec2 j=vec2(-ie.y,ie.x);vp=vec3(ia.xy+p.x*ie+p.y*j,ia.z+p.z);vn=vec3(n.x*ie+n.y*j,n.z);vc=c;vk=k;
gl_Position=m*vec4(vp,1.);}`;
const T3_FS = `#version 300 es
precision highp float;precision highp sampler2DArrayShadow;
in vec3 vp,vn,vc;flat in float vk;out vec4 sal;
uniform vec3 ojo,cen,lim;uniform float alfa,rad,noche;uniform sampler2D tx;uniform sampler2DArrayShadow som;
uniform vec3 ld[${T3_NL}],lc[${T3_NL}],ls[${T3_NL}],lu[${T3_NL}];
float h(vec3 q){q=fract(q*.1031);q+=dot(q,q.zyx+31.32);return fract((q.x+q.y)*q.z);}
float ru(vec3 q){vec3 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);
return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 q){return ru(q)*.53+ru(q*2.03+7.)*.27+ru(q*4.1+3.)*.13+ru(q*8.3)*.07;}
vec3 gr(vec3 q){return vec3(ru(q),ru(q+31.7),ru(q+67.3))-.5;}
vec4 piedra(vec3 q){vec3 i=floor(q);vec4 m=vec4(9.);for(int a=-1;a<2;a++)for(int b=-1;b<2;b++)for(int c=-1;c<2;c++){
vec3 g=i+vec3(a,b,c),e=g+.2+.6*vec3(h(g),h(g+11.),h(g+23.));float t=.16+.3*h(g+41.);if(h(g+5.)<.45)continue;
float d=length((q-e)*vec3(1.,1.,1.45))/t;if(d<m.w)m=vec4(q-e,d);}return m;}
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
vec3 cielo(vec3 r,float ro){float w=mix(.03,.75,ro);
vec3 e=mix(vec3(.26,.265,.28),vec3(.8,.83,.88),smoothstep(-.45-w,.75+w,r.z));
e+=vec3(1.,.96,.88)*2.6*(1.-.75*ro)*smoothstep(.93-w*.7,.965+w*.2,dot(r,normalize(vec3(.5,-.78,.95))));
e+=vec3(.85,.93,1.)*1.1*(1.-.7*ro)*smoothstep(.9-w*.7,.95+w*.25,dot(r,normalize(vec3(-.9,-.75,.25))));return e;}
void main(){vec3 n=normalize(vn)*(gl_FrontFacing?1.:-1.),v=normalize(ojo-vp),a=lin(vc);
float px=length(fwidth(vp)),ro=.42,me=0.,al=alfa,es=1.;int k=int(vk+.5);
if(k==4){vec4 t=texture(tx,vc.xy);if(t.a<.05)discard;a=lin(t.rgb);al=t.a;ro=.55;es=.6;}
else if(k==1){me=1.;ro=.3;a*=.93+.1*ru(vp*260.);}
else if(k==2&&alfa<.99){a*=.86+.28*ru(vp*80.);ro=1.;es=0.;}
else if(k==2){float g=fb(vp*7.),f=ru(vp*95.);a*=.62+.62*g;a*=.86+.28*f;a=mix(a,vec3(dot(a,vec3(.33))),.12)*(1.-.16*clamp(-vp.z/3.,0.,1.));
n=normalize(n+gr(vp*42.)*.5+gr(vp*13.)*.35);vec4 s=piedra(vp*9.);
if(s.w<1.){float b=h(floor(vp*9.)+3.);a=mix(a,lin(mix(vec3(.5,.46,.41),vec3(.66,.64,.6),b))*(.8+.3*ru(vp*60.)),smoothstep(1.,.86,s.w));n=normalize(n+normalize(s.xyz)*.38*smoothstep(1.,.5,s.w));}
else a*=.72+.28*smoothstep(1.,1.5,s.w);ro=1.;es=0.;}
else if(k==3){a*=.8+.32*fb(vp*14.);a*=1.-.3*smoothstep(.8,.9,ru(vp*150.))*clamp(1.4-px*260.,0.,1.);n=normalize(n+gr(vp*120.)*.16*clamp(1.5-px*150.,0.,1.));ro=.9;es=.35;}
else if(k==5){n=normalize(n+gr(vp*1100.)*.07*clamp(1.3-px*1300.,0.,1.));ro=.46;}
else if(k==6){a*=.84+.3*ru(vp*vec3(90.,90.,60.));me=.75;ro=.45;}
else if(k==7)ro=.36;
else if(k==8){ro=.04;}
else if(k==9){if(abs(vn.z)>.6&&fract(vp.x/.0125)<.4)a*=.1;ro=.5;}
else if(k==10){a*=.965+.06*fb(vp*5.);n=normalize(n+gr(vp*170.)*.06*clamp(1.5-px*210.,0.,1.)+gr(vp*430.)*.1*clamp(1.5-px*500.,0.,1.)+gr(vp*31.)*.02);ro=.95;es=.3;
if(lim.x>0.){vec2 d=abs(vp.xz-cen.xz)-lim.xz;al=alfa*(1.-smoothstep(0.,1.,length(max(d,0.))/lim.y));}}
else if(k==11)ro=.6;
else if(k==13){ro=.5;es=.2;}
else if(k==14){if(abs(vn.z)>.6){float w=.14,rw=floor(vp.y/w),of=h(vec3(rw,1.,3.))*1.2,cl=floor((vp.x+of)/1.2),id=h(vec3(rw,cl,7.));a*=.8+.32*id;a*=.88+.22*fb(vec3((vp.x+of)*1.6,vp.y*36.,id*9.));float gy=fract(vp.y/w),gx=fract((vp.x+of)/1.2),l=min(min(gy,1.-gy)*w,min(gx,1.-gx)*1.2);a*=mix(.5,1.,smoothstep(0.,.0022+px*.7,l));}ro=.4;es=.5;}
else if(k==15){if(abs(vn.z)>.6){vec2 g=fract(vp.xy/.45);float l=min(min(g.x,1.-g.x),min(g.y,1.-g.y))*.45,id=h(vec3(floor(vp.xy/.45),5.));a*=.95+.07*id;a=mix(a*.7,a,smoothstep(0.,.0025+px*.7,l));}ro=.2;es=.85;}
else if(k==12){if(dot(normalize(vn),normalize(vec3(.55,-.6,.58)))>.5||dot(normalize(vn),normalize(vec3(-.7,-.1,-.7)))>.55)a=lin(vec3(.96,.8,.1));ro=.36;}
vec3 E=vec3(0.),q=vp-cen+normalize(vn)*(gl_FrontFacing?1.:-1.)*rad*.0042;float bl=0.,tt=0.;
for(int i=0;i<${T3_NL};i++){float d=dot(n,ld[i]);tt+=lc[i].g;if(d<=0.)continue;
float s=texture(som,vec4(dot(q,ls[i])/rad*.5+.5,dot(q,lu[i])/rad*.5+.5,float(i),.5-dot(q,ld[i])/rad*.5-.0012));
E+=lc[i]*d*s;bl+=lc[i].g*s;}
E+=vec3(.062,.064,.068)+vec3(.045,.042,.038)*max(-n.z,0.);
vec3 r=reflect(-v,n),F0=mix(vec3(.04),a,me);float nv=max(dot(n,v),0.),oc=clamp(.22+1.5*bl/tt,0.,1.);
vec3 F=F0+(max(vec3(1.-ro),F0)-F0)*pow(1.-nv,5.),sp=cielo(r,ro)*F*oc*es;
vec3 c=a*E*(1.-me*.72)*1.02+sp*(1.-.35*ro);
if(k==13)c=a*1.35+c*.15;else if(k==17)c=a*(.62+.2*abs(n.x)+.1*abs(n.y)+.3*max(n.z,0.));else c*=1.-.93*noche;
if(k==8){al=clamp(alfa+F.g*1.3+.35*smoothstep(1.2,2.4,cielo(r,ro).g),0.,.9);c=a*.5+cielo(r,ro)*.35;}
c=c*(1.+c/4.4)/(1.+.3*c);sal=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),al);if(k==16)sal=vec4(vc,al);}`;
const T3_LV = `#version 300 es
in vec3 p;uniform mat4 m;void main(){gl_Position=m*vec4(p,1.);gl_Position.z-=.0006*gl_Position.w;}`;
const T3_LF = `#version 300 es
precision mediump float;uniform vec4 col;out vec4 sal;void main(){sal=col;}`;
// Fondo: gris muy claro, más oscuro hacia los bordes
const T3_BV = `#version 300 es
out vec2 u;void main(){u=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(u*2.-1.,.9999,1.);}`;
const T3_BF = `#version 300 es
precision highp float;in vec2 u;uniform float noche;out vec4 sal;void main(){float d=length((u-vec2(.5,.58))*vec2(1.05,1.1));
vec3 c=mix(mix(vec3(.985,.988,.992),vec3(.83,.85,.87),smoothstep(.12,.85,d)),mix(vec3(.07,.08,.12),vec3(.02,.025,.04),smoothstep(.1,.9,d)),noche);sal=vec4(c+(fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.5)-.5)/255.,1.);}`;
// Copia una imagen multiplicada por f: para sumar las tandas y para mostrar su promedio
const T3_MF = `#version 300 es
precision highp float;uniform sampler2D a;uniform float f;in vec2 u;out vec4 sal;void main(){sal=vec4(texture(a,u).rgb*f,1.);}`;
// Profundidad vista desde una luz
const T3_SV = `#version 300 es
in vec3 p;in vec3 ia;in vec2 ie;uniform vec3 cen,d,s,u;uniform float rad;void main(){
vec3 q=(vec3(ia.xy+p.x*ie+p.y*vec2(-ie.y,ie.x),ia.z+p.z)-cen)/rad;gl_Position=vec4(dot(q,s),dot(q,u),-dot(q,d),1.);}`;
const T3_SF = `#version 300 es
precision mediump float;void main(){}`;
// Lugares fijos de los datos de cada vértice, los mismos en todos los programas (ia e ie, los de las copias de un molde)
const T3_CAMPOS = ["p", "n", "c", "k", "ia", "ie"];
function t3Programa(gl, v, f) {
  const g = gl.createProgram();
  T3_CAMPOS.forEach((x, i) => gl.bindAttribLocation(g, i, x));
  [
    [gl.VERTEX_SHADER, v],
    [gl.FRAGMENT_SHADER, f]
  ].forEach(([t, s]) => {
    const x = gl.createShader(t);
    gl.shaderSource(x, s);
    gl.compileShader(x);
    if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(x));
    gl.attachShader(g, x);
  });
  gl.linkProgram(g);
  return g;
}
// Programas y textura de los mapas de sombras
function t3Luz(gl) {
  const som = gl.createTexture(),
    A = gl.TEXTURE_2D_ARRAY;
  gl.bindTexture(A, som);
  gl.texStorage3D(A, 1, gl.DEPTH_COMPONENT16, T3_SM, T3_SM, T3_NL);
  [
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE],
    [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]
  ].forEach(([a, b]) => gl.texParameteri(A, a, b));
  t3SinCopia(gl);
  return {
    pg: t3Programa(gl, T3_VS, T3_FS),
    pl: t3Programa(gl, T3_LV, T3_LF),
    pb: t3Programa(gl, T3_BV, T3_BF),
    ps: t3Programa(gl, T3_SV, T3_SF),
    fb: gl.createFramebuffer(),
    som,
    pm: t3Programa(gl, T3_BV, T3_MF),
    // Suma de tandas en decimales; si el equipo no puede, se queda con la primera
    decimal: !!gl.getExtension("EXT_color_buffer_float"),
    va: gl.createVertexArray()
  };
}
// Lo que no es copia de un molde: en su lugar (ia = 0) y sin girar (ie = (1, 0))
function t3SinCopia(gl) {
  gl.vertexAttrib3f(4, 0, 0, 0);
  gl.vertexAttrib2f(5, 1, 0);
}
// Guarda, para cada luz de la tanda v, lo que alumbra de la escena (pinta(programa): la dibuja)
function t3Sombras(T, v, cen, rad, pinta) {
  const { gl, L } = T,
    U = x => gl.getUniformLocation(L.ps, x);
  L.ejes = t3Luces(v);
  gl.useProgram(L.ps);
  gl.bindFramebuffer(gl.FRAMEBUFFER, L.fb);
  gl.viewport(0, 0, T3_SM, T3_SM);
  gl.enable(gl.DEPTH_TEST);
  gl.depthMask(true);
  gl.disable(gl.BLEND);
  gl.disable(gl.CULL_FACE);
  gl.enable(gl.POLYGON_OFFSET_FILL);
  gl.polygonOffset(1.5, 2);
  gl.uniform3fv(U("cen"), cen);
  gl.uniform1f(U("rad"), rad);
  L.ejes.forEach(({ d, s, u }, i) => {
    gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, L.som, 0, i);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.uniform3fv(U("d"), d);
    gl.uniform3fv(U("s"), s);
    gl.uniform3fv(U("u"), u);
    pinta(L.ps);
  });
  gl.disable(gl.POLYGON_OFFSET_FILL);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}
// Pasa al programa de pintado las luces, el centro y el radio de la escena
function t3PonerLuz(T, cen, rad) {
  const { gl, L } = T,
    U = x => gl.getUniformLocation(L.pg, x);
  gl.uniform3fv(U("cen"), cen);
  gl.uniform1f(U("rad"), rad);
  gl.uniform3fv(
    U("ld"),
    L.ejes.flatMap(e => e.d)
  );
  gl.uniform3fv(
    U("ls"),
    L.ejes.flatMap(e => e.s)
  );
  gl.uniform3fv(
    U("lu"),
    L.ejes.flatMap(e => e.u)
  );
  gl.uniform3fv(
    U("lc"),
    L.ejes.flatMap(e => e.c)
  );
  gl.uniform1i(U("tx"), 0);
  gl.uniform1i(U("som"), 1);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, L.som);
  gl.activeTexture(gl.TEXTURE0);
}
/* Suma al promedio lo que acaba de pintarse en el lienzo y muestra el promedio de las n tandas. Con n = 1 empieza la
   suma otra vez */
function t3Promedio(T, n) {
  const { gl, L, cv } = T,
    [w, h] = [cv.width, cv.height],
    U = x => gl.getUniformLocation(L.pm, x),
    textura = f => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texStorage2D(gl.TEXTURE_2D, 1, f, w, h);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      return t;
    };
  if (!L.suma || L.sw !== w || L.sh !== h) {
    if (L.suma) [L.suma, L.copia].forEach(t => gl.deleteTexture(t));
    L.copia = textura(gl.RGB8);
    L.suma = textura(gl.RGBA16F);
    L.fs = L.fs || gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, L.fs);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, L.suma, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    [L.sw, L.sh] = [w, h];
  }
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.CULL_FACE);
  for (let i = 0; i < T3_CAMPOS.length; i++) gl.disableVertexAttribArray(i);
  gl.bindTexture(gl.TEXTURE_2D, L.copia);
  gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, w, h);
  gl.useProgram(L.pm);
  gl.uniform1i(U("a"), 0);
  gl.uniform1f(U("f"), 1);
  gl.bindFramebuffer(gl.FRAMEBUFFER, L.fs);
  if (n === 1) {
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.disable(gl.BLEND);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  if (n === 1) return;
  gl.bindTexture(gl.TEXTURE_2D, L.suma);
  gl.uniform1f(U("f"), 1 / n);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}
