/* Pruebas de las reglas de la nube («npm run pruebas-reglas»): firestore.rules en el simulador de Firebase (necesita
   Java; firebase-tools lo arranca y lo apaga solo). Sin «--dentro», arranca el simulador y se vuelve a llamar dentro
   de él. Cada comprobación intenta leer o escribir como una persona distinta y espera que se permita o se rechace:
   las cuentas solo ven lo suyo, nadie se aprueba solo, una cuenta vencida o pendiente no entra a la nube, y el
   administrador maneja las cuentas pero no lee los proyectos de los demás. */
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");

if (!process.argv.includes("--dentro")) {
  // Java: el del sistema o el instalado con winget (Microsoft OpenJDK) aunque esta consola aún no lo tenga en PATH
  const env = { ...process.env };
  const ms = "C:/Program Files/Microsoft";
  if (spawnSync("java", ["-version"], { shell: true }).status !== 0 && existsSync(ms)) {
    // El más nuevo (firebase-tools pide Java 25 o más)
    const jdk = readdirSync(ms)
      .filter(d => /^jdk-\d+/.test(d))
      .sort((a, b) => parseInt(b.slice(4)) - parseInt(a.slice(4)))[0];
    if (jdk) env.PATH = join(ms, jdk, "bin") + (process.platform === "win32" ? ";" : ":") + env.PATH;
  }
  const r = spawnSync(
    "npx",
    [
      "firebase",
      "emulators:exec",
      "--only",
      "firestore",
      "--project",
      "demo-jmg-electric",
      `"node herramientas/pruebas-reglas.mjs --dentro"`
    ],
    { cwd: raiz, env, shell: true, encoding: "utf8" }
  );
  const salida = (r.stdout || "") + (r.stderr || "");
  const nuestras = salida.split("\n").filter(l => /^[✔✘]|^ {4}/.test(l));
  if (nuestras.length) console.log(nuestras.join("\n"));
  else console.log(salida.slice(-3000));
  process.exit(r.status === 0 && nuestras.some(l => l.startsWith("✔ Reglas")) ? 0 : 1);
}

const { initializeTestEnvironment, assertSucceeds, assertFails } = await import("@firebase/rules-unit-testing");
const fs = await import("firebase/firestore");
const { doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs, serverTimestamp, Timestamp } = fs;

const ADMIN = "jorgemiguel16621@gmail.com";
const env = await initializeTestEnvironment({
  projectId: "demo-jmg-electric",
  firestore: { rules: readFileSync(join(raiz, "firestore.rules"), "utf8"), host: "127.0.0.1", port: 8085 }
});
const dia = 864e5,
  futuro = Timestamp.fromMillis(Date.now() + 30 * dia),
  pasado = Timestamp.fromMillis(Date.now() - dia);

// Cuentas de prueba: aprobada (A y B), aprobada sin vencimiento (S), vencida (V), pendiente (P), rechazada (R)
await env.withSecurityRulesDisabled(async c => {
  const db = c.firestore();
  const ficha = (estado, vence, correo) => ({ nombre: "Prueba", correo, uso: "Proyectista", estado, vence });
  await setDoc(doc(db, "usuarios/A"), ficha("aprobado", futuro, "a@prueba.pe"));
  await setDoc(doc(db, "usuarios/B"), ficha("aprobado", futuro, "b@prueba.pe"));
  await setDoc(doc(db, "usuarios/S"), ficha("aprobado", null, "s@prueba.pe"));
  await setDoc(doc(db, "usuarios/V"), ficha("aprobado", pasado, "v@prueba.pe"));
  await setDoc(doc(db, "usuarios/P"), ficha("pendiente", null, "p@prueba.pe"));
  await setDoc(doc(db, "usuarios/R"), ficha("rechazado", null, "r@prueba.pe"));
  // El administrador con su ficha aprobada: aun así, con contraseña no debe entrar a sus proyectos
  await setDoc(doc(db, "usuarios/JORGE"), ficha("aprobado", null, ADMIN));
  await setDoc(doc(db, "proyectos/JORGE/p/x"), { id: "x", n: 1 });
  for (const u of ["A", "B", "V", "P", "R"])
    for (const col of ["proyectos", "proyectos-beta"]) {
      await setDoc(doc(db, `${col}/${u}/p/x`), { id: "x", n: 1, savedAt: "2026-12-22" });
      await setDoc(doc(db, `${col}/${u}/p/x/partes/0`), { v: "2026-12-22", d: "{}" });
      await setDoc(doc(db, `${col}/${u}/planos/abc`), { nombre: "plano.dxf", n: 1, tam: 10, ok: true });
    }
  await setDoc(doc(db, "config/admin"), { pin: "h", sal: "s" });
  await setDoc(doc(db, "config/agenda"), { items: [] });
});

const como = (uid, correo, verificado = true, proveedor = "password") =>
  uid
    ? env
        .authenticatedContext(uid, {
          email: correo,
          email_verified: verificado,
          firebase: { sign_in_provider: proveedor }
        })
        .firestore()
    : env.unauthenticatedContext().firestore();
const anon = como(null),
  A = como("A", "a@prueba.pe"),
  S = como("S", "s@prueba.pe"),
  V = como("V", "v@prueba.pe"),
  P = como("P", "p@prueba.pe"),
  R = como("R", "r@prueba.pe"),
  N = como("N", "n@prueba.pe"),
  J = como("JORGE", ADMIN, true, "google.com"),
  Jsin = como("JORGE2", ADMIN, false, "google.com"),
  Jclave = como("JORGE", ADMIN, true, "password");

const fallas = [];
let n = 0;
async function debe(ok, txt, fn) {
  n++;
  try {
    await (ok ? assertSucceeds(fn()) : assertFails(fn()));
  } catch (e) {
    fallas.push(`${ok ? "debía permitirse" : "debía rechazarse"}: ${txt} (${e.message.split("\n")[0]})`);
  }
}
const solicitud = (correo, extra = {}) => ({
  nombre: "Nueva Persona",
  correo,
  uso: "Proyectista",
  estado: "pendiente",
  creado: serverTimestamp(),
  ...extra
});

// Sin sesión: nada
await debe(false, "sin sesión lee una ficha", () => getDoc(doc(anon, "usuarios/A")));
await debe(false, "sin sesión lee un proyecto", () => getDoc(doc(anon, "proyectos/A/p/x")));
await debe(false, "sin sesión escribe un proyecto", () => setDoc(doc(anon, "proyectos/A/p/y"), { n: 1 }));

// Fichas de cuenta
await debe(true, "lee su propia ficha", () => getDoc(doc(A, "usuarios/A")));
await debe(false, "lee la ficha de otra cuenta", () => getDoc(doc(A, "usuarios/B")));
await debe(false, "lista todas las cuentas", () => getDocs(collection(A, "usuarios")));
await debe(true, "solicita su cuenta (pendiente)", () => setDoc(doc(N, "usuarios/N"), solicitud("n@prueba.pe")));
await env.withSecurityRulesDisabled(c => deleteDoc(doc(c.firestore(), "usuarios/N")));
await debe(false, "solicita su cuenta ya aprobada", () =>
  setDoc(doc(N, "usuarios/N"), solicitud("n@prueba.pe", { estado: "aprobado" }))
);
await debe(false, "solicita su cuenta con vencimiento propio", () =>
  setDoc(doc(N, "usuarios/N"), solicitud("n@prueba.pe", { vence: futuro }))
);
await debe(false, "solicita su cuenta con el correo del administrador", () =>
  setDoc(doc(N, "usuarios/N"), solicitud(ADMIN))
);
await debe(false, "crea la ficha de otra persona", () => setDoc(doc(N, "usuarios/Z"), solicitud("n@prueba.pe")));
await debe(false, "solicitud con un nombre enorme", () =>
  setDoc(doc(N, "usuarios/N"), solicitud("n@prueba.pe", { nombre: "x".repeat(500) }))
);
await debe(true, "anota su último ingreso", () => updateDoc(doc(A, "usuarios/A"), { ultimo: serverTimestamp() }));
await debe(true, "cambia su nombre", () => updateDoc(doc(A, "usuarios/A"), { nombre: "Nombre Corregido" }));
await debe(false, "pone un nombre enorme", () => updateDoc(doc(A, "usuarios/A"), { nombre: "x".repeat(500) }));
await debe(false, "anota un último ingreso falso", () => updateDoc(doc(A, "usuarios/A"), { ultimo: futuro }));
await debe(false, "una pendiente se aprueba sola", () => updateDoc(doc(P, "usuarios/P"), { estado: "aprobado" }));
await debe(false, "una rechazada vuelve a pendiente", () => updateDoc(doc(R, "usuarios/R"), { estado: "pendiente" }));
await debe(false, "una vencida se alarga la vigencia", () => updateDoc(doc(V, "usuarios/V"), { vence: futuro }));
await debe(false, "una aprobada se quita el vencimiento", () => updateDoc(doc(A, "usuarios/A"), { vence: null }));
await debe(false, "reemplaza su ficha entera", () =>
  setDoc(doc(P, "usuarios/P"), solicitud("p@prueba.pe", { estado: "aprobado" }))
);
await debe(false, "borra su ficha", () => deleteDoc(doc(A, "usuarios/A")));

// Proyectos y planos (sitio oficial y de pruebas)
for (const col of ["proyectos", "proyectos-beta"]) {
  await debe(true, `${col}: lee sus proyectos`, () => getDocs(collection(A, `${col}/A/p`)));
  await debe(true, `${col}: guarda un proyecto`, () => setDoc(doc(A, `${col}/A/p/y`), { id: "y", n: 1 }));
  await debe(true, `${col}: guarda una parte`, () => setDoc(doc(A, `${col}/A/p/y/partes/0`), { v: "1", d: "{}" }));
  await debe(true, `${col}: lee su plano`, () => getDoc(doc(A, `${col}/A/planos/abc`)));
  await debe(true, `${col}: borra una parte`, () => deleteDoc(doc(A, `${col}/A/p/y/partes/0`)));
  await debe(true, `${col}: cuenta sin vencimiento guarda`, () => setDoc(doc(S, `${col}/S/p/y`), { n: 1 }));
  await debe(false, `${col}: lee proyectos de otra cuenta`, () => getDocs(collection(A, `${col}/B/p`)));
  await debe(false, `${col}: lee un plano de otra cuenta`, () => getDoc(doc(A, `${col}/B/planos/abc`)));
  await debe(false, `${col}: escribe en otra cuenta`, () => setDoc(doc(A, `${col}/B/p/z`), { n: 1 }));
  await debe(false, `${col}: cuenta vencida lee lo suyo`, () => getDocs(collection(V, `${col}/V/p`)));
  await debe(false, `${col}: cuenta vencida guarda`, () => setDoc(doc(V, `${col}/V/p/y`), { n: 1 }));
  await debe(false, `${col}: cuenta pendiente guarda`, () => setDoc(doc(P, `${col}/P/p/y`), { n: 1 }));
  await debe(false, `${col}: cuenta rechazada lee lo suyo`, () => getDoc(doc(R, `${col}/R/p/x`)));
  await debe(false, `${col}: cuenta sin ficha guarda`, () => setDoc(doc(N, `${col}/N/p/y`), { n: 1 }));
}

// Configuración y colecciones que no existen
await debe(false, "una cuenta lee el PIN del administrador", () => getDoc(doc(A, "config/admin")));
await debe(false, "una cuenta lee la agenda", () => getDoc(doc(A, "config/agenda")));
await debe(false, "una cuenta escribe en la configuración", () => setDoc(doc(A, "config/admin"), { pin: "x" }));
await debe(false, "escribe en una colección que no existe", () => setDoc(doc(A, "otra/cosa"), { n: 1 }));

// Administrador
await debe(true, "administrador: lista las cuentas", () => getDocs(collection(J, "usuarios")));
await debe(true, "administrador: aprueba una cuenta", () =>
  updateDoc(doc(J, "usuarios/P"), { estado: "aprobado", vence: futuro, revisado: serverTimestamp() })
);
await debe(true, "administrador: crea una cuenta aprobada", () =>
  setDoc(doc(J, "usuarios/X"), { nombre: "X", correo: "x@prueba.pe", estado: "aprobado", vence: null })
);
await debe(true, "administrador: lee y guarda su PIN y su agenda", async () => {
  await getDoc(doc(J, "config/admin"));
  await setDoc(doc(J, "config/agenda"), { items: [1] });
});
await debe(true, "administrador: guarda sus propios proyectos (sin ficha)", () =>
  setDoc(doc(J, "proyectos/JORGE/p/y"), { n: 1 })
);
await debe(false, "administrador: lee proyectos de otra cuenta", () => getDocs(collection(J, "proyectos/A/p")));
await debe(false, "administrador: lee un plano de otra cuenta", () => getDoc(doc(J, "proyectos-beta/A/planos/abc")));
await debe(false, "correo del administrador sin verificar: lista las cuentas", () =>
  getDocs(collection(Jsin, "usuarios"))
);
await debe(false, "correo del administrador sin verificar: aprueba una cuenta", () =>
  updateDoc(doc(Jsin, "usuarios/R"), { estado: "aprobado" })
);

// El administrador con su contraseña (aunque sea la correcta): sin poderes de administrador ni sus proyectos
await debe(false, "administrador con contraseña: lista las cuentas", () => getDocs(collection(Jclave, "usuarios")));
await debe(false, "administrador con contraseña: aprueba una cuenta", () =>
  updateDoc(doc(Jclave, "usuarios/R"), { estado: "aprobado" })
);
await debe(false, "administrador con contraseña: lee el PIN", () => getDoc(doc(Jclave, "config/admin")));
await debe(false, "administrador con contraseña: lee sus proyectos", () =>
  getDocs(collection(Jclave, "proyectos/JORGE/p"))
);
await debe(false, "administrador con contraseña: guarda un proyecto", () =>
  setDoc(doc(Jclave, "proyectos-beta/JORGE/p/z"), { n: 1 })
);

await env.cleanup();
if (fallas.length) {
  console.log(`✘ Reglas de la nube: ${fallas.length} de ${n} comprobaciones fallaron`);
  fallas.forEach(f => console.log("    " + f));
  process.exit(1);
}
console.log(`✔ Reglas de la nube: ${n} comprobaciones (cuentas, proyectos, planos, configuración y administrador)`);
process.exit(0);
