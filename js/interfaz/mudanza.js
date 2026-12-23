/* MUDANZA DE DIRECCIÓN
   La plataforma se publica en Firebase Hosting: jmg-electric.web.app y, el sitio de pruebas, jmg-electric-beta.web.app.
   En la dirección vieja (jorgemiguelc16.github.io) muestra arriba un aviso fijo con la dirección nueva y el botón para
   descargar el respaldo de lo guardado en este navegador (respDescargar, js/proyectos/respaldo.js), que se restaura
   allá en Proyectos › Respaldo: lo del navegador queda en cada dirección. Los proyectos de la nube aparecen allá solos
   al ingresar con la misma cuenta. «Ocultar» lo quita hasta volver a abrir la página. En otra dirección no hace nada. */
const MUD_VIEJA = "jorgemiguelc16.github.io",
  MUD_NUEVA = BETA ? "https://jmg-electric-beta.web.app/" : "https://jmg-electric.web.app/";
// host: la dirección de la página (en las pruebas, otra)
function mudAviso(host = location.hostname) {
  if (host !== MUD_VIEJA || document.querySelector(".mudanza")) return;
  const d = document.createElement("div"),
    dir = MUD_NUEVA.replace(/^https:\/\/|\/$/g, "");
  d.className = "mudanza";
  d.setAttribute("role", "alert");
  d.innerHTML = `<p><b>JMG - ELECTRIC se mudó a <a href="${MUD_NUEVA}">${dir}</a>.</b> Ingrese allá con su misma cuenta: sus proyectos de la nube aparecen solos. Si tiene proyectos guardados solo en este navegador, descargue aquí el respaldo y restáurelo allá en Proyectos › Respaldo.</p><button type="button" class="btn sec" data-mud="resp">Descargar respaldo</button><a class="btn" href="${MUD_NUEVA}">Ir a la nueva dirección</a><button type="button" class="linkbtn" data-mud="ocultar">Ocultar</button>`;
  d.addEventListener("click", e => {
    const b = e.target.closest("[data-mud]");
    if (!b) return;
    if (b.dataset.mud === "resp") return respDescargar();
    d.remove();
    document.body.classList.remove("con-mudanza");
  });
  document.body.prepend(d);
  // La pantalla de ingreso empieza debajo del aviso
  document.body.classList.add("con-mudanza");
  document.body.style.setProperty("--mud-h", d.offsetHeight + "px");
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => mudAviso());
else mudAviso();
