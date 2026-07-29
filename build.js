/* Prepara www/ para Capacitor: copia la app estática tal cual.
   No hay bundler: los archivos fuente ya son los de producción.
   Se excluye sw.js — dentro de la app nativa los archivos son locales y un
   service worker sólo agrega el riesgo de servir una versión vieja tras
   actualizar desde la tienda.                                                */
const fs = require("fs");
const path = require("path");

const raiz = __dirname;
const destino = path.join(raiz, "www");
const ARCHIVOS = ["index.html", "styles.css", "app.js", "calcs.js", "manifest.webmanifest"];
const CARPETAS = ["icons"];
const EXCLUIR_EN_CARPETA = new Set(["generate-icons.js"]);

fs.rmSync(destino, { recursive: true, force: true });
fs.mkdirSync(destino, { recursive: true });

for (const f of ARCHIVOS) fs.copyFileSync(path.join(raiz, f), path.join(destino, f));

for (const c of CARPETAS) {
  fs.mkdirSync(path.join(destino, c), { recursive: true });
  for (const f of fs.readdirSync(path.join(raiz, c))) {
    if (EXCLUIR_EN_CARPETA.has(f)) continue;
    fs.copyFileSync(path.join(raiz, c, f), path.join(destino, c, f));
  }
}

const n = fs.readdirSync(destino).length;
console.log(`www/ listo — ${ARCHIVOS.length} archivos + ${CARPETAS.length} carpeta(s), ${n} entradas en la raíz.`);
