/* Genera todos los iconos de Update Calc sin dependencias (zlib nativo de Node).
   Marca: azul institucional #040032, pantalla de calculadora, teclas y cruz médica.

   Salidas
     icons/    icon-192, icon-512, icon-180, icon-maskable  → PWA
     assets/   icon.png, icon-foreground.png, icon-background.png,
               splash.png, splash-dark.png                  → @capacitor/assets

   El icono de tienda (assets/icon.png) es cuadrado, opaco y sin esquinas
   redondeadas: Apple y Google aplican la máscara ellos mismos y rechazan
   iconos con canal alfa.

   Uso: node icons/generate-icons.js          (o: npm run icons)
   Codificador PNG tomado de full-code-pro/icons/generate-icons.js            */
const zlib = require("zlib");
const fs = require("fs");
const path = require("path");

/* ------------------------------ PNG mínimo -------------------------------- */
function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xEDB88320 & -(c & 1));
  }
  return ~c >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}
/* opaco = true escribe PNG truecolor sin canal alfa (tipo 2).
   Apple rechaza el icono de tienda si trae canal alfa, aunque sea opaco. */
function encodePNG(w, h, rgba, opaco = false) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const canales = opaco ? 3 : 4;
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = opaco ? 2 : 6;
  const stride = w * canales;
  const raw = Buffer.alloc((stride + 1) * h);
  for (let y = 0; y < h; y++) {
    const fila = y * (stride + 1);
    raw[fila] = 0;
    if (opaco) {
      for (let x = 0; x < w; x++) {
        const s = (y * w + x) * 4, d = fila + 1 + x * 3;
        raw[d] = rgba[s]; raw[d + 1] = rgba[s + 1]; raw[d + 2] = rgba[s + 2];
      }
    } else {
      rgba.copy(raw, fila + 1, y * stride, y * stride + stride);
    }
  }
  return Buffer.concat([sig, chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}

/* ------------------------------ dibujo ------------------------------------ */
const lerp = (a, b, t) => a + (b - a) * t;
const AZUL = [47, 109, 246], BLANCO = [255, 255, 255], VERDE = [31, 170, 107];
const BG_TOP = [10, 24, 78], BG_BOT = [4, 0, 50];      // #0a184e → #040032
const CLARO = [245, 245, 249], OSCURO = [11, 12, 22];

function px(buf, w, x, y, c, a = 255) {
  x = Math.round(x); y = Math.round(y);
  if (x < 0 || y < 0 || x >= w) return;
  const i = (y * w + x) * 4;
  if (i < 0 || i + 3 >= buf.length) return;
  buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2]; buf[i + 3] = a;
}
/* rectángulo en píxeles con esquinas redondeadas */
function rect(buf, w, ax, ay, bx, by, rad, c) {
  for (let y = Math.floor(ay); y < by; y++) {
    for (let x = Math.floor(ax); x < bx; x++) {
      if (rad > 0) {
        const dx = Math.min(x - ax, bx - 1 - x), dy = Math.min(y - ay, by - 1 - y);
        if (dx < rad && dy < rad) {
          const ex = rad - dx, ey = rad - dy;
          if (ex * ex + ey * ey > rad * rad) continue;
        }
      }
      px(buf, w, x, y, c);
    }
  }
}

/* El logotipo, dentro de un cuadrado de lado G con esquina superior izquierda en (x0,y0) */
function glifo(buf, w, x0, y0, G) {
  const u = (n) => n * G;
  rect(buf, w, x0, y0, x0 + G, y0 + u(0.26), u(0.045), AZUL);          // pantalla
  const gap = u(0.07), kt = (G - 2 * gap) / 3, kh = kt * 0.62;
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const kx = x0 + c * (kt + gap);
      const ky = y0 + u(0.34) + r * (kh + gap * 0.8);
      rect(buf, w, kx, ky, kx + kt, ky + kh, u(0.035), (r === 2 && c === 2) ? VERDE : BLANCO);
    }
  }
  // cruz médica sobre la tecla verde
  const kx = x0 + 2 * (kt + gap), ky = y0 + u(0.34) + 2 * (kh + gap * 0.8);
  const cx = kx + kt / 2, cy = ky + kh / 2, br = kt * 0.20, th = kt * 0.075;
  rect(buf, w, cx - br, cy - th, cx + br, cy + th, 0, BLANCO);
  rect(buf, w, cx - th, cy - br, cx + th, cy + br, 0, BLANCO);
}

/* lienzo cuadrado; bg=null deja el fondo transparente.
   Sin esquinas redondeadas y con fondo, el resultado es totalmente opaco:
   en ese caso se guarda sin canal alfa. */
function lienzo(w, { bg = "marca", esquina = 0, escala = 0.60, planoY = 0.5 } = {}) {
  const buf = Buffer.alloc(w * w * 4);
  if (bg) {
    for (let y = 0; y < w; y++) {
      for (let x = 0; x < w; x++) {
        let dentro = true;
        if (esquina > 0) {
          const dx = Math.min(x, w - 1 - x), dy = Math.min(y, w - 1 - y);
          if (dx < esquina && dy < esquina) {
            const ex = esquina - dx, ey = esquina - dy;
            if (ex * ex + ey * ey > esquina * esquina) dentro = false;
          }
        }
        const i = (y * w + x) * 4;
        if (!dentro) { buf[i + 3] = 0; continue; }
        const t = y / w;
        const c = bg === "marca"
          ? [lerp(BG_TOP[0], BG_BOT[0], t), lerp(BG_TOP[1], BG_BOT[1], t), lerp(BG_TOP[2], BG_BOT[2], t)]
          : bg;
        buf[i] = Math.round(c[0]); buf[i + 1] = Math.round(c[1]); buf[i + 2] = Math.round(c[2]); buf[i + 3] = 255;
      }
    }
  }
  if (escala > 0) {
    const G = w * escala;
    glifo(buf, w, (w - G) / 2, w * planoY - G / 2, G);
  }
  return encodePNG(w, w, buf, Boolean(bg) && esquina === 0);
}

/* ------------------------------ salidas ----------------------------------- */
const dirIconos = __dirname;
const dirAssets = path.join(__dirname, "..", "assets");
fs.mkdirSync(dirAssets, { recursive: true });

const escribir = (p, buf) => { fs.writeFileSync(p, buf); console.log("✔", path.relative(path.join(__dirname, ".."), p)); };

// PWA: esquinas redondeadas propias, porque el navegador no aplica máscara
escribir(path.join(dirIconos, "icon-512.png"), lienzo(512, { esquina: 512 * 0.22 }));
escribir(path.join(dirIconos, "icon-192.png"), lienzo(192, { esquina: 192 * 0.22 }));
escribir(path.join(dirIconos, "icon-180.png"), lienzo(180, { esquina: 180 * 0.22 }));
// maskable: sin esquinas y con el logo dentro de la zona segura (66 %)
escribir(path.join(dirIconos, "icon-maskable.png"), lienzo(512, { escala: 0.44 }));

// Tienda: 1024×1024, cuadrado y opaco (Apple rechaza el canal alfa)
escribir(path.join(dirAssets, "icon.png"), lienzo(1024, { escala: 0.62 }));
// Android adaptativo: capa de fondo y capa de logo por separado
escribir(path.join(dirAssets, "icon-background.png"), lienzo(1024, { escala: 0 }));
escribir(path.join(dirAssets, "icon-foreground.png"), lienzo(1024, { bg: null, escala: 0.42 }));
// Pantalla de inicio: el logo pequeño y centrado sobre el color de fondo del tema
escribir(path.join(dirAssets, "splash.png"), lienzo(2732, { bg: CLARO, escala: 0.16 }));
escribir(path.join(dirAssets, "splash-dark.png"), lienzo(2732, { bg: OSCURO, escala: 0.16 }));

console.log("Listo.");
