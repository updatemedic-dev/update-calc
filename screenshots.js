/* Capturas para App Store y Play Store, en los tamaños exactos que exige Apple.

   Renderiza la app real al ancho CSS del dispositivo y con su factor de escala,
   de modo que el PNG sale con la resolución nativa:
     iPhone 6.9"  440 × 956  @3x = 1320 × 2868   (obligatorio)
     iPad 13"    1032 × 1376 @2x = 2064 × 2752   (obligatorio si se publica para iPad)

   Dos detalles que obligan a este rodeo:
   1. Chrome headless no baja de 500 px CSS de ancho de ventana. Para anchos
      menores la app se encuadra en un iframe del tamaño exacto, centrado, y la
      imagen se recorta al centro con sips — el recorte centrado devuelve
      exactamente el iframe.
   2. Los casos de ejemplo se siembran en localStorage desde la misma página
      auxiliar (mismo origen), para que las capturas muestren resultados reales
      en vez de formularios vacíos.

   Requiere el servidor local en marcha:
     python3 -m http.server 4500 --directory .
   Uso: node screenshots.js [url-base]                                        */
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const BASE = process.argv[2] || "http://localhost:4500";
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const MIN_ANCHO_CHROME = 500;
const salida = path.join(__dirname, "app-store", "screenshots");
const auxiliar = path.join(__dirname, "_captura.html");

const DISPOSITIVOS = [
  { id: "iphone-6.9", w: 440, h: 956, escala: 3 },
  { id: "ipad-13", w: 1032, h: 1376, escala: 2 },
];

/* Casos clínicos de ejemplo, en el mismo formato en que la app guarda su estado */
const ESTADO = {
  fav: ["news2", "ped-peso", "ckdepi"],
  vals: {
    news2: { fr: "24", spo2: "93", o2: 2, pas: "95", fc: "115", temp: "38.5", avpu: 0 },
    "ped-peso": { edad: "5" },
    meld3: { sexo: "0", bili: "2", inr: "1.5", cr: "1.5", cr__u: 0, na: "130", alb: "3", dial: 0 },
    ckdepi: { cr: "1.1", cr__u: 0, edad: "55", sexo: "1" },
  },
};

const PANTALLAS = [
  { id: "1-listado", destino: "" },
  { id: "2-news2", destino: "?c=news2" },
  { id: "3-pediatria", destino: "?c=ped-peso" },
  { id: "4-meld", destino: "?c=meld3" },
];

if (!fs.existsSync(CHROME)) {
  console.error("No se encontró Google Chrome en", CHROME);
  process.exit(1);
}
fs.mkdirSync(salida, { recursive: true });

fs.writeFileSync(auxiliar, `<!DOCTYPE html><meta charset="utf-8">
<style>html,body{margin:0;height:100%;overflow:hidden;background:#0b0c16}
body{display:flex;justify-content:center}iframe{border:0;display:block}</style>
<script>localStorage.setItem("updatecalc.v1", ${JSON.stringify(JSON.stringify(ESTADO))});</script>
<script>
const p = new URLSearchParams(location.search);
document.write('<iframe src="index.html' + (p.get("to") || "") +
  '" style="width:' + p.get("w") + 'px;height:' + p.get("h") + 'px"></iframe>');
</script>`);

const capturar = (args) => execFileSync(CHROME, [
  "--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-sandbox",
  "--virtual-time-budget=5000", ...args,
], { stdio: "ignore" });

try {
  for (const d of DISPOSITIVOS) {
    const encuadrar = d.w < MIN_ANCHO_CHROME;
    const ventana = encuadrar ? MIN_ANCHO_CHROME : d.w;
    for (const p of PANTALLAS) {
      const archivo = path.join(salida, `${d.id}_${p.id}.png`);
      const url = `${BASE}/_captura.html?w=${d.w}&h=${d.h}&to=${encodeURIComponent(p.destino)}`;
      capturar([
        `--window-size=${ventana},${d.h}`,
        `--force-device-scale-factor=${d.escala}`,
        `--screenshot=${archivo}`,
        url,
      ]);
      if (encuadrar) {
        // sips -c recorta centrado: alto × ancho, en píxeles
        execFileSync("sips", ["-c", String(d.h * d.escala), String(d.w * d.escala), archivo], { stdio: "ignore" });
      }
      console.log("✔", path.relative(__dirname, archivo));
    }
  }
} finally {
  fs.unlinkSync(auxiliar);
}
console.log(`\n${DISPOSITIVOS.length * PANTALLAS.length} capturas en app-store/screenshots/`);
