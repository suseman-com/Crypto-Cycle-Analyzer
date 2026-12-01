#!/usr/bin/env node
/* ============================================================
   icons.mjs — rasterise the app mark into PNG icons
   Dependency-free: a tiny PNG encoder (zlib) + an analytic
   renderer for the rounded square and the trend polyline.
   Run:  node scripts/icons.mjs
   ============================================================ */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'icons');

/* ---------- PNG writer ---------- */
const CRC = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function encodePNG(size, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

/* ---------- colour helpers ---------- */
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function segDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const l2 = dx * dx + dy * dy || 1;
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / l2, 0, 1);
  const cx = x1 + t * dx, cy = y1 + t * dy;
  return { d: Math.hypot(px - cx, py - cy), t };
}

/* ---------- renderer ---------- */
const BG = [11, 15, 25];
const MINT = [59, 229, 139];
const BLUE = [90, 169, 255];
const PTS = [[0.21, 0.71], [0.40, 0.42], [0.545, 0.575], [0.79, 0.255]];

function render(size, opts = {}) {
  const S = size;
  const px = Buffer.alloc(S * S * 4);
  const radius = opts.square ? 0 : S * 0.225;
  const scale = opts.maskable ? 0.72 : 1;           /* keep inside the maskable safe zone */
  const off = (1 - scale) / 2;
  const stroke = S * 0.082 * scale;
  const half = stroke / 2;

  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const cx = x + 0.5, cy = y + 0.5;
      let r = 0, g = 0, b = 0, a = 0;

      /* rounded-square plate */
      let plate = 1;
      if (radius > 0) {
        const qx = clamp(cx, radius, S - radius);
        const qy = clamp(cy, radius, S - radius);
        const d = Math.hypot(cx - qx, cy - qy);
        plate = radius > 0 ? clamp(radius - d + 0.5, 0, 1) : 1;
      }
      if (plate > 0) {
        /* subtle vertical lift so the icon reads on light and dark backgrounds */
        const k = 0.92 + 0.16 * (1 - cy / S);
        r = BG[0] * k; g = BG[1] * k; b = BG[2] * k; a = plate;
      }

      /* hairline rim */
      if (radius > 0) {
        const qx = clamp(cx, radius, S - radius);
        const qy = clamp(cy, radius, S - radius);
        const d = Math.hypot(cx - qx, cy - qy);
        if (Math.abs(d - radius) < 1.2 && plate > 0.4) {
          const t = 0.16 * (1 - Math.abs(d - radius) / 1.2);
          r = r * (1 - t) + 120 * t; g = g * (1 - t) + 170 * t; b = b * (1 - t) + 230 * t;
        }
      }

      /* trend polyline */
      let best = Infinity, bestT = 0;
      for (let i = 0; i < PTS.length - 1; i++) {
        const p = PTS[i], q = PTS[i + 1];
        const s = segDist((cx / S - off) / scale, (cy / S - off) / scale, p[0], p[1], q[0], q[1]);
        if (s.d < best) { best = s.d; bestT = (cx / S - 0.2) / 0.62; }
      }
      const edge = clamp((half - best * S * scale) + 0.5, 0, 1);
      if (edge > 0) {
        const c = mix(MINT, BLUE, clamp(bestT, 0, 1));
        const glow = clamp(1 - best * S * scale / (stroke * 2.1), 0, 1) * 0.22;
        r = r * (1 - edge) + (c[0] + glow * 40) * edge;
        g = g * (1 - edge) + (c[1] + glow * 40) * edge;
        b = b * (1 - edge) + (c[2] + glow * 40) * edge;
        a = Math.max(a, edge);
      }

      const o = (y * S + x) * 4;
      px[o] = clamp(Math.round(r), 0, 255);
      px[o + 1] = clamp(Math.round(g), 0, 255);
      px[o + 2] = clamp(Math.round(b), 0, 255);
      px[o + 3] = clamp(Math.round(a * 255), 0, 255);
    }
  }
  return encodePNG(S, px);
}

fs.mkdirSync(OUT, { recursive: true });
const jobs = [
  ['icon-192.png', render(192)],
  ['icon-512.png', render(512)],
  ['icon-maskable-512.png', render(512, { maskable: true, square: true })],
  ['apple-touch-icon.png', render(180, { square: true })],
  ['favicon-32.png', render(32)]
];
jobs.forEach(([name, buf]) => {
  fs.writeFileSync(path.join(OUT, name), buf);
  console.log('  ' + name.padEnd(26) + (buf.length / 1024).toFixed(1).padStart(7) + ' kB');
});
console.log('\n✔ icons written to icons/');
