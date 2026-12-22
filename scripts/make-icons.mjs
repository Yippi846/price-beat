#!/usr/bin/env node
/**
 * Generate the Price Beat app icons and launch splash images.
 * Run with: npm run icons   (also runs automatically before npm run build)
 *
 * Writes:
 *  - public/icon-192.png, public/icon-512.png, public/apple-touch-icon.png
 *  - ios AppIcon and black Splash images (when ios/ exists)
 *  - Android launcher icons (when android/ exists)
 */
import { deflateSync } from 'node:zlib';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) crc = CRC_TABLE[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([length, typeBuf, data, crc]);
}

function encodePng(width, height, channels, raw) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = channels === 4 ? 6 : 2;
  return Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** Colour at a normalised point (0..1, 0..1). Returns [r,g,b,a] or null for transparent. */
function samplePoint(px, py, mode) {
  if (mode === 'solid') return [0, 0, 0, 255];
  const foreground = mode === 'foreground';
  if (!foreground) {
    const rad = 0.22;
    const dx = Math.abs(px - 0.5);
    const dy = Math.abs(py - 0.5);
    if (dx > 0.5 - rad && dy > 0.5 - rad) {
      const ox = dx - (0.5 - rad);
      const oy = dy - (0.5 - rad);
      if (ox * ox + oy * oy > rad * rad) return null;
    }
  }
  const radius = foreground ? 0.3 : 172 / 512;
  const distance = Math.hypot(px - 0.5, py - 0.5);
  if (distance > radius) return foreground ? null : [0, 0, 0, 255];
  const ax = Math.abs(px - 0.5);
  const arrow =
    (py >= 0.25 && py <= 0.48 && ax <= (py - 0.25) * 0.4) ||
    (py >= 0.44 && py <= 0.68 && ax <= 0.086) ||
    (py >= 0.71 && py <= 0.745 && ax <= 0.12);
  return arrow ? [0, 0, 0, 255] : [200, 255, 61, 255];
}

function renderPng(file, size, mode = 'icon') {
  const alpha = mode === 'foreground';
  const channels = alpha ? 4 : 3;
  const supersample = size <= 216 ? 3 : 2;
  const raw = Buffer.alloc((size * channels + 1) * size);
  let offset = 0;
  for (let y = 0; y < size; y += 1) {
    raw[offset] = 0;
    offset += 1;
    for (let x = 0; x < size; x += 1) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < supersample; sy += 1) {
        for (let sx = 0; sx < supersample; sx += 1) {
          const px = (x * supersample + sx + 0.5) / (size * supersample);
          const py = (y * supersample + sy + 0.5) / (size * supersample);
          const colour = samplePoint(px, py, mode);
          if (!colour) continue;
          r += colour[0] * colour[3];
          g += colour[1] * colour[3];
          b += colour[2] * colour[3];
          a += colour[3];
        }
      }
      const samples = supersample * supersample;
      if (a > 0) {
        raw[offset] = Math.round(r / a);
        raw[offset + 1] = Math.round(g / a);
        raw[offset + 2] = Math.round(b / a);
      }
      if (alpha) raw[offset + 3] = Math.round(a / samples);
      offset += channels;
    }
  }
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, encodePng(size, size, channels, raw));
}

const written = [];
const write = (file, size, mode) => {
  renderPng(join(root, file), size, mode);
  written.push(file);
};

// Web / PWA icons
write('public/icon-192.png', 192, 'icon');
write('public/icon-512.png', 512, 'icon');
write('public/apple-touch-icon.png', 180, 'icon');

// iOS assets
if (existsSync(join(root, 'ios'))) {
  write('ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png', 1024, 'icon');
  for (const name of ['splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png']) {
    write(`ios/App/App/Assets.xcassets/Splash.imageset/${name}`, 64, 'solid');
  }
}

// Android launcher icons (the Android project is generated with "npx cap add android")
const resDir = join(root, 'android/app/src/main/res');
if (existsSync(resDir)) {
  const legacy = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
  const foreground = { mdpi: 108, hdpi: 162, xhdpi: 216, xxhdpi: 324, xxxhdpi: 432 };
  for (const [density, size] of Object.entries(legacy)) {
    write(`android/app/src/main/res/mipmap-${density}/ic_launcher.png`, size, 'icon');
    write(`android/app/src/main/res/mipmap-${density}/ic_launcher_round.png`, size, 'icon');
  }
  for (const [density, size] of Object.entries(foreground)) {
    write(`android/app/src/main/res/mipmap-${density}/ic_launcher_foreground.png`, size, 'foreground');
  }
  const colours = join(resDir, 'values/ic_launcher_background.xml');
  if (existsSync(colours)) {
    writeFileSync(
      colours,
      '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#000000</color>\n</resources>\n',
    );
  }
}

console.log(`Price Beat icons written (${written.length} files).`);
