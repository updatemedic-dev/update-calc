/* Genera los iconos PNG sin dependencias (zlib nativo de Node).
   Fondo azul Update + pantalla de calculadora + teclas, una de ellas con cruz médica.
   Uso: node generate-icons.js
   Codificador PNG tomado de full-code-pro/icons/generate-icons.js            */
const zlib = require("zlib");
const fs = require("fs");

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
function encodePNG(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, y * stride + stride);
  }
  return Buffer.concat([sig, chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}

const lerp = (a, b, t) => a + (b - a) * t;
function px(buf, w, x, y, c) {
  if (x < 0 || y < 0 || x >= w || y >= w) return;
  const i = (y * w + x) * 4;
  buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2]; buf[i + 3] = 255;
}
// rectángulo relativo (0..1) con esquinas redondeadas
function rrect(buf, w, x0, y0, x1, y1, rad, c) {
  const ax = x0 * w, ay = y0 * w, bx = x1 * w, by = y1 * w, r = rad * w;
  for (let y = Math.floor(ay); y < by; y++) {
    for (let x = Math.floor(ax); x < bx; x++) {
      const dx = Math.min(x - ax, bx - 1 - x), dy = Math.min(y - ay, by - 1 - y);
      if (dx < r && dy < r) {
        const ex = r - dx, ey = r - dy;
        if (ex * ex + ey * ey > r * r) continue;
      }
      px(buf, w, x, y, c);
    }
  }
}

function draw(size, maskable) {
  const w = size;
  const buf = Buffer.alloc(w * w * 4);
  const radius = maskable ? 0 : Math.round(w * 0.22);
  // fondo: azul institucional Update (#040032) degradado
  for (let y = 0; y < w; y++) {
    for (let x = 0; x < w; x++) {
      let inside = true;
      if (radius > 0) {
        const cx = Math.min(x, w - 1 - x), cy = Math.min(y, w - 1 - y);
        if (cx < radius && cy < radius) {
          const dx = radius - cx, dy = radius - cy;
          if (dx * dx + dy * dy > radius * radius) inside = false;
        }
      }
      const i = (y * w + x) * 4;
      if (!inside) { buf[i + 3] = 0; continue; }
      const t = y / w;
      buf[i] = Math.round(lerp(10, 4, t));
      buf[i + 1] = Math.round(lerp(24, 0, t));
      buf[i + 2] = Math.round(lerp(78, 50, t));
      buf[i + 3] = 255;
    }
  }
  // margen interior mayor en maskable (zona segura)
  const m = maskable ? 0.28 : 0.20;
  const W = 1 - 2 * m;
  const AZ = [47, 109, 246], BL = [255, 255, 255], VE = [31, 170, 107];
  // pantalla
  rrect(buf, w, m, m, m + W, m + W * 0.26, 0.035, AZ);
  // 3x3 de teclas
  const gap = W * 0.07, kt = (W - 2 * gap) / 3;
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const x0 = m + c * (kt + gap);
      const y0 = m + W * 0.34 + r * (kt * 0.62 + gap * 0.8);
      const col = (r === 2 && c === 2) ? VE : BL;
      rrect(buf, w, x0, y0, x0 + kt, y0 + kt * 0.62, 0.03, col);
    }
  }
  // cruz médica sobre la tecla verde
  const x0 = m + 2 * (kt + gap), y0 = m + W * 0.34 + 2 * (kt * 0.62 + gap * 0.8);
  const cx = x0 + kt / 2, cy = y0 + kt * 0.31, br = kt * 0.20, th = kt * 0.075;
  rrect(buf, w, cx - br, cy - th, cx + br, cy + th, 0, [255, 255, 255]);
  rrect(buf, w, cx - th, cy - br * 0.62, cx + th, cy + br * 0.62, 0, [255, 255, 255]);
  return encodePNG(w, w, buf);
}

const out = (name, size, mask) => { fs.writeFileSync(__dirname + "/" + name, draw(size, mask)); console.log("✔", name); };
out("icon-512.png", 512, false);
out("icon-192.png", 192, false);
out("icon-180.png", 180, false);
out("icon-maskable.png", 512, true);
console.log("Listo.");
