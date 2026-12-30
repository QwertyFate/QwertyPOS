// Generates the home-screen icons (PNG) without any image library.
//
//   npm run icons
//
// Draws the QwertyPOS mark — a white ₱ on the bottle-green tile — and writes:
//   public/icons/icon-192.png, icon-512.png             rounded, transparent corners
//   public/icons/maskable-192.png, maskable-512.png     full bleed, glyph inside the
//                                                       central 80% safe zone (Android)
//   app/icon.png                                        favicon (Next.js file convention)
//   app/apple-icon.png                                  iOS home screen (no transparency)
//
// Shapes are rasterised with 4×4 supersampling and encoded with zlib, so there
// is nothing to install and the icons can be regenerated anywhere.
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

// Palette from app/globals.css (--color-leaf, --color-card).
const BG = [0x1e, 0x4f, 0x3c];
const FG = [0xff, 0xfd, 0xf8];

// ---- PNG encoder ----------------------------------------------------------

const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typed = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(typed), 0);
  return Buffer.concat([len, typed, crc]);
}

function encodePng(width, height, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // colour type: RGBA
  // 10..12: compression, filter, interlace = 0

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter: none
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---- Shapes (unit square, 0..1) ------------------------------------------

/** Rounded square filling the whole tile; `r` is the corner radius. */
function inTile(x, y, r) {
  if (x < 0 || x > 1 || y < 0 || y > 1) return false;
  if (r <= 0) return true;
  const dx = Math.max(r - x, 0, x - (1 - r));
  const dy = Math.max(r - y, 0, y - (1 - r));
  return dx * dx + dy * dy <= r * r;
}

/**
 * The ₱ mark: vertical stem + the P bowl on its right + two bars crossing the
 * stem. Drawn in design coordinates (glyph bbox ≈ x 0.38–0.69, y 0.26–0.745)
 * and scaled around the tile centre; the +0.035 shift pulls the bbox centre
 * onto x = 0.5 so the mark looks centred.
 */
function inPeso(px, py, scale) {
  const x = (px - 0.5) / scale + 0.5 + 0.035;
  const y = (py - 0.5) / scale + 0.5;
  const cx = 0.5;

  // Stem
  if (Math.abs(x - cx) <= 0.043 && y >= 0.26 && y <= 0.745) return true;

  // Bowl: right half of an ellipse ring, attached to the stem
  if (x >= cx) {
    const rx = 0.19;
    const ry = 0.15;
    const t = 0.075;
    const ox = (x - cx) / rx;
    const oy = (y - 0.41) / ry;
    const ix = (x - cx) / (rx - t);
    const iy = (y - 0.41) / (ry - t);
    if (ox * ox + oy * oy <= 1 && ix * ix + iy * iy >= 1) return true;
  }

  // The two peso bars
  for (const barY of [0.545, 0.64]) {
    if (x >= 0.38 && x <= 0.69 && Math.abs(y - barY) <= 0.031) return true;
  }
  return false;
}

// ---- Rasteriser -----------------------------------------------------------

function render(size, { rounded, scale }) {
  const SS = 4; // supersampling per axis
  const r = rounded ? 0.225 : 0;
  const out = Buffer.alloc(size * size * 4);

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let tileHits = 0;
      let markHits = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const x = (px + (sx + 0.5) / SS) / size;
          const y = (py + (sy + 0.5) / SS) / size;
          if (!inTile(x, y, r)) continue;
          tileHits++;
          if (inPeso(x, y, scale)) markHits++;
        }
      }
      if (tileHits === 0) continue; // transparent corner

      const o = (py * size + px) * 4;
      const mix = markHits / tileHits;
      out[o] = Math.round(BG[0] * (1 - mix) + FG[0] * mix);
      out[o + 1] = Math.round(BG[1] * (1 - mix) + FG[1] * mix);
      out[o + 2] = Math.round(BG[2] * (1 - mix) + FG[2] * mix);
      out[o + 3] = Math.round((tileHits / (SS * SS)) * 255);
    }
  }
  return out;
}

// ---- Targets --------------------------------------------------------------

const TARGETS = [
  // Manifest "any" icons: rounded tile with transparent corners.
  { file: "public/icons/icon-192.png", size: 192, rounded: true, scale: 1.25 },
  { file: "public/icons/icon-512.png", size: 512, rounded: true, scale: 1.25 },
  // Maskable icons: full-bleed tile, mark kept well inside the safe zone so
  // Android can crop it into a circle / squircle / teardrop.
  { file: "public/icons/maskable-192.png", size: 192, rounded: false, scale: 0.85 },
  { file: "public/icons/maskable-512.png", size: 512, rounded: false, scale: 0.85 },
  // Favicon (Next.js picks up app/icon.png automatically).
  { file: "app/icon.png", size: 256, rounded: true, scale: 1.25 },
  // iOS home screen: full-bleed square; iOS applies its own rounded mask.
  { file: "app/apple-icon.png", size: 180, rounded: false, scale: 1.15 },
];

for (const { file, size, rounded, scale } of TARGETS) {
  const png = encodePng(size, size, render(size, { rounded, scale }));
  const target = join(ROOT, file);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, png);
  console.log(`${file}  ${size}x${size}  ${(png.length / 1024).toFixed(1)} kB`);
}
