# JMG - ELECTRIC · notas para Claude

Plataforma web de diseño y cálculo de instalaciones eléctricas interiores (CNE-Utilización, EM.010, símbolos DGE).
Página estática (HTML/CSS/JS sin framework ni compilación) en Firebase Hosting (oficial `jmg-electric.web.app`, pruebas
`jmg-electric-beta.web.app`; desde la v3.5.1); cuentas y nube con Firebase (compat 10.12).
El detalle de la arquitectura está en **`GUIA-DEL-CODIGO.md`** → leer la sección que haga falta, no todo el código.

## Reglas que no se rompen

- **La norma no se toca.** Valores del CNE/EM.010/DGE solo se cambian contra el documento. Lo que no es norma se
  rotula «criterio» y es editable. Ningún cambio de diseño/interfaz debe mover el cálculo (`js/calculo/`, `base/tablas-cne.js`).
- **Nada se publica sin aprobación explícita de Jorge** para esa publicación (ni merge a `main`, ni push al beta).
- Una pregunta se responde; no se edita ni se hace commit sin que lo pida.
- `pruebas/` es solo de desarrollo: nunca se enlaza desde la app.
- Solo escritorio (densidad compacta); el móvil no es prioridad.
- Responder en español.

## Código: dónde está cada cosa

| Carpeta `js/`                         | Contenido                                                                                                                                                                                                                                                                              |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `base/`                               | datos y ayudas (`HLP` en `datos.js`), tablas del CNE, textos y `NOVEDADES` (`textos.js`)                                                                                                                                                                                               |
| `calculo/`                            | motor: demanda, conductores, vivienda, edificio (`calculo-edificio.js`), cálculo desde el plano (`calculo-plano.js`)                                                                                                                                                                   |
| `editor/`                             | editor del plano, en subcarpetas: `plano/` (DXF, vista, mouse, menús, cinta, capas), `dibujo/` (símbolos, tuberías, propiedades, tablero, selección, colores), `ambientes/` (plantas, áreas, montantes), `revision/`, `calculo/` (potencias, `datos-calculo.js`, metrado) y `laminas/` |
| `planos/`                             | láminas SVG: unifilar, tableros, medidores, rótulo; piezas comunes en `dibujo.js`                                                                                                                                                                                                      |
| `exportar/`                           | Excel (ExcelJS), expediente, descargas                                                                                                                                                                                                                                                 |
| `ventanas/`                           | ventanas modales (`ventana.js` es la base)                                                                                                                                                                                                                                             |
| `interfaz/`, `resultados/`, `cuenta/` | UI general, resultados/metrado/presupuesto, Firebase (acceso, admin, nube)                                                                                                                                                                                                             |
| `proyectos/`                          | datos del proyecto (`proyectos.js`), validar al abrir (`validar.js`), almacén, guardado y versiones (`almacen.js`), lista (`biblioteca.js`), .json y respaldo                                                                                                                          |

Todo se carga con `<script>` en `index.html` (orden importa; `npm run revisar` lo controla). Estilos en `css/` (34 archivos, tokens en `temas.css`/`paletas.css`).

### Vocabulario del editor (nombres en el código)

- Elementos del plano: `dsD().els`, cada uno con `k` (tipo de símbolo, catálogo `DS_CAT`, texto del código con `dsCodTxt`).
- Tablero `k:"tab"` (`dep` = índice del tipo de departamento en `tipos[]`); tubería con `cir` (circuito), `cx` (circuitos juntados), `ali` (alimentador).
- `PL_PASO`: cajas/canalizaciones de paso; `DP_MON`: elementos de montante (`subida`, `bajada`, `atrav`, cajas) enlazados con `mon`/`mon2`.
- Plantas: marcos por piso con punto base (`bx`,`by`); áreas con `dep` y `tp` (`PL_TAREA`: tech, ext, sot, libre, aulas, no).
- Orden de presentación de tableros por nombre (`porNombre`); el orden de demanda 050-202(3)(a) es por carga y no se cambia.

Un archivo, un tema, hasta ~800 líneas; una ventana nueva, un archivo nuevo. Manual: texto en `manual/partes/`,
`npm run manual-capturas` y `npm run manual-pdf`.

## Pruebas (antes de cada publicación)

Entre cambio y cambio: `npm run mapa -- texto` (dónde está algo: pantalla, funciones, estilos, pruebas) y
`npm run probar` (solo las pruebas de lo que cambió; `-- palabra` suma las de ese tema). Antes de publicar, todo:
`npm run verificar` (~2½ min, en paralelo) = ESLint + orden de carga + Prettier + tipos + cálculo (34 casos) + cálculo desde plano + planos (huellas) + DXF + PDF + huella 3D + Excel + reglas + interfaz (Chrome, 3 grupos).

- Cambio intencional de planos/Excel: revisar y `npm run pruebas-planos -- --actualizar` / `npm run pruebas-excel -- --actualizar`.
- Cambio intencional de la vista 3D: `npm run huella-3d -- --guardar`. Velocidad: `npm run edificio -- 12 4`, `npm run estres`.
- Prueba de UI nueva para cada función nueva (`herramientas/pruebas-ui.mjs`); del cálculo desde plano en `herramientas/pruebas-calc-plano.js`.

## Publicar

- **Sitio de pruebas** (rama `diseno`): `npm run subir-version -- 3.5.0-bN` (todas las `?v=` de `index.html`), commit,
  `git checkout diseno && git merge --ff-only orden`, volver a `orden`; publicar en `jmg-electric-beta.web.app`.
- **Oficial** (rama `main`, tags `vX.Y.Z`): solo con aprobación; antes actualizar manual (`manual/`), PDF, `NOVEDADES`
  y ayudas de cada criterio nuevo; versión con `npm run subir-version -- X.Y.Z` (`?v=`, `package.json`, `VERSION`);
  publicar en `jmg-electric.web.app`.
- **Firebase Hosting** (proyecto `jmg-electric-c3904`, destinos `beta` y `oficial` en `.firebaserc`):
  `npm run preparar-sitio -- diseno --probar` (o `main`) arma `sitio/` solo con lo de la plataforma (nada de
  herramientas, pruebas ni guías; aviso de derechos en cada .js/.css) y lo prueba; luego
  `npx firebase deploy --only hosting:beta` (u `hosting:oficial`). Necesita `npx firebase login` (lo hace Jorge).
- **Mudanza (en curso)**: los sitios viejos de GitHub Pages (`origin/main`, `beta` → `jorgemiguelc16.github.io`) muestran
  el aviso de mudanza (`js/interfaz/mudanza.js`) hasta que Jorge ponga privados los repositorios; después solo Firebase.
- `BETA` se reconoce por la dirección (`sitioBeta`: `jmg-electric-beta.*` o la ruta `/jmg-electric-beta/`).
- Trabajo diario en la rama `orden`.

## Seguridad (pendiente)

La `apiKey` de Firebase en `js/cuenta/acceso.js` es pública por diseño: la seguridad la dan las reglas de Firestore,
que están en `firestore.rules` (`usuarios`, `config`, `proyectos`, `proyectos-beta`) con pruebas en el simulador
(`npm run pruebas-reglas`). Cualquier cambio en lo que la app lee o escribe en la nube debe reflejarse en las reglas y en
sus pruebas. La clave está restringida por dominio en Google Cloud (las dos direcciones `*.web.app` nuevas, la del
proyecto, `github.io` mientras dura la mudanza y `localhost:8080`); también deben estar en los dominios autorizados de
Authentication. Una dirección nueva va en los dos lugares.
