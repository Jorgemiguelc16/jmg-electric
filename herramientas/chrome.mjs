/* Chrome sin ventana para las pruebas que necesitan el navegador (herramientas/pruebas-ui.mjs y
   herramientas/pruebas-excel.mjs): lo abre con el protocolo DevTools, carga index.html y espera a que la plataforma
   esté lista. Chrome se busca en la ruta habitual de Windows; otra ruta se indica con la variable CHROME. */
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
export const esperar = ms => new Promise(r => setTimeout(r, ms));

/* op (opcional): url, otra dirección en vez de index.html de esta carpeta (el sitio armado, npm run preparar-sitio);
   antes(cdp), lo que se hace antes de cargarla (activar la red o la consola); alEvento(d), cada aviso de Chrome */
export async function abrirApp(op = {}) {
  const CHROME =
    process.env.CHROME ||
    [
      "C:/Program Files/Google/Chrome/Application/chrome.exe",
      "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
    ].find(existsSync);
  if (!CHROME) {
    console.log("No se encontró Chrome ni Edge; indique la ruta con la variable CHROME.");
    process.exit(1);
  }
  /* Puerto 0: Chrome elige uno libre y lo escribe en DevToolsActivePort de su perfil. Así dos pruebas con Chrome
     pueden correr a la vez (npm run verificar corre el Excel junto con la interfaz) sin tocar el mismo puerto */
  const perfil = mkdtempSync(join(tmpdir(), "jmg-ui-")),
    nav = spawn(CHROME, [
      "--headless=new",
      "--remote-debugging-port=0",
      `--user-data-dir=${perfil}`,
      "--no-first-run",
      // El lector de PDF es un módulo: abierto desde un archivo local, Chrome lo pide así
      "--allow-file-access-from-files",
      "--window-size=1366,768",
      "about:blank"
    ]);
  let ws;
  for (let i = 0; i < 60 && !ws; i++) {
    await esperar(250);
    try {
      const PUERTO = +readFileSync(join(perfil, "DevToolsActivePort"), "utf8").split("\n")[0];
      if (!PUERTO) continue;
      const t = await (await fetch(`http://127.0.0.1:${PUERTO}/json/new?about:blank`, { method: "PUT" })).json();
      ws = new WebSocket(t.webSocketDebuggerUrl);
    } catch (e) {}
  }
  await new Promise(r => (ws.onopen = r));
  let id = 0;
  const pend = {};
  ws.onmessage = m => {
    const d = JSON.parse(m.data);
    if (d.id && pend[d.id]) pend[d.id](d);
    else if (d.method && op.alEvento) op.alEvento(d);
  };
  const cdp = (method, params = {}) =>
    new Promise(r => {
      pend[++id] = r;
      ws.send(JSON.stringify({ id, method, params }));
    });
  // Evalúa en la página; un error de la página hace fallar la prueba
  const ev = async expr => {
    const r = await cdp("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.result.exceptionDetails)
      throw new Error("error en la página: " + (r.result.exceptionDetails.exception?.description || "").split("\n")[0]);
    return r.result.result?.value;
  };
  const J = async expr => JSON.parse(await ev(`JSON.stringify(${expr})`));
  // Carga la plataforma
  await cdp("Emulation.setDeviceMetricsOverride", { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  if (op.antes) await op.antes(cdp);
  await cdp("Page.navigate", { url: op.url || pathToFileURL(join(raiz, "index.html")).href });
  for (let i = 0; i < 80; i++) {
    await esperar(250);
    try {
      if (await ev("typeof cargarEjemplo === 'function' && document.readyState === 'complete'")) break;
    } catch (e) {}
  }
  const cerrar = () => {
    try {
      ws.close();
    } catch (e) {}
    nav.kill();
    try {
      rmSync(perfil, { recursive: true, force: true });
    } catch (e) {}
  };
  return { cdp, ev, J, cerrar };
}
