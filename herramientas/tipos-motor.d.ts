/* Lo único de fuera que el motor de cálculo puede usar (revisión de tipos, herramientas/tipos-motor.json).
   El motor no ve la pantalla: sin «dom» en lib, cualquier uso de document, window o $ es un error.
   - location: solo para saber si es el sitio de pruebas (BETA, js/base/tablas-cne.js);
   - localStorage: los niveles de iluminación recordados en este navegador (luxRecordado y luxRecordar,
     js/calculo/iluminacion.js), siempre dentro de try;
   - estado(): el proyecto abierto, solo como valor por defecto de ctx() cuando la interfaz no pasa el proyecto. */
declare const location: { pathname: string; hostname: string } | undefined;
declare const localStorage: { getItem(k: string): string | null; setItem(k: string, v: string): void };
declare function estado(): Record<string, any>;
