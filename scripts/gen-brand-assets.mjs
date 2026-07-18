// Regenerates the raster brand assets (apple-icon, favicon.ico, OG image) from
// the canonical KickrMark geometry, per the Kickr Brand Guide v1.0 (§07–§09).
// The vector favicon lives at src/app/icon.svg; this produces the raster formats
// browsers/OSes/social cards still need.
//
//   node scripts/gen-brand-assets.mjs
//
// Requires `sharp` (already a dependency). Geometry mirrors
// src/components/brand/KickrMark.tsx — keep the two in lockstep.

import sharp from "sharp";
import { writeFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const appDir = join(root, "src", "app");

// The k strokes (shared by every size). Ball is baked at its dropped (period)
// position — cy=75, matching the guide's default 20px ball-drop.
const K = `<path d="M44 30 V90 M44 66 L66 45 M50 62 L68 90" fill="none" stroke="#fff"
      stroke-width="11" stroke-linecap="round" stroke-linejoin="round" />`;
const BALL = (panel) => `<circle cx="88" cy="75" r="10" fill="#fff" />
  <path d="M88 68 L94 72.5 L91.7 80 L84.3 80 L82 72.5 Z" fill="${panel}" />`;

const GRAD = (id) => `<linearGradient id="${id}" x1="0" y1="0" x2="120" y2="120" gradientUnits="userSpaceOnUse">
    <stop offset="0" stop-color="#22C06E" /><stop offset="1" stop-color="#0E9E86" />
  </linearGradient>`;

// A square tile mark. `fill` is the tile paint; `panel` the ball's pentagon;
// `ball` toggles the soccer-ball detail (dropped at tiny sizes per §03/§09).
const tileSvg = ({ fill, panel = "#0E9E86", ball = true, rx = 0 }) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
  <defs>${GRAD("g")}</defs>
  <rect width="120" height="120" rx="${rx}" fill="${fill}" />
  ${K}
  ${ball ? BALL(panel) : ""}
</svg>`;

const pngAt = (svg, px) => sharp(Buffer.from(svg)).resize(px, px).png().toBuffer();

/** Wrap PNG buffers into a single .ico container. */
function buildIco(images /* [{ size, buf }] */) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  const dir = Buffer.alloc(16 * images.length);
  let offset = 6 + 16 * images.length;
  images.forEach((img, i) => {
    const b = i * 16;
    dir.writeUInt8(img.size >= 256 ? 0 : img.size, b + 0);
    dir.writeUInt8(img.size >= 256 ? 0 : img.size, b + 1);
    dir.writeUInt16LE(1, b + 4);
    dir.writeUInt16LE(32, b + 6);
    dir.writeUInt32LE(img.buf.length, b + 8);
    dir.writeUInt32LE(offset, b + 12);
    offset += img.buf.length;
  });
  return Buffer.concat([header, dir, ...images.map((i) => i.buf)]);
}

// apple-icon: 180² full-bleed gradient tile (iOS applies its own mask; no rx).
await writeFile(
  join(appDir, "apple-icon.png"),
  await pngAt(tileSvg({ fill: "url(#g)", rx: 0 }), 180),
);

// favicon.ico: 48/32 gradient with the ball, 16 solid green with the ball
// dropped (§09: "Drop the ball detail at 16px").
const icoImages = await Promise.all([
  { size: 48, svg: tileSvg({ fill: "url(#g)", rx: 11 }) },
  { size: 32, svg: tileSvg({ fill: "url(#g)", rx: 8 }) },
  { size: 16, svg: tileSvg({ fill: "#1CA861", ball: false, rx: 4 }) },
].map(async ({ size, svg }) => ({ size, buf: await pngAt(svg, size) })));
await writeFile(join(appDir, "favicon.ico"), buildIco(icoImages));

// opengraph-image: 1200×630 green-gradient share card (brand guide §09).
const ogMark = `<g transform="translate(986 245)">
    <svg width="180" height="180" viewBox="0 0 120 120" opacity="0.9">
      <rect width="120" height="120" rx="30" fill="rgba(255,255,255,0.16)" />
      ${K}
      ${BALL("#0E9E86")}
    </svg>
  </g>`;
const ogSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1200" y2="630" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#1CA861" /><stop offset="1" stop-color="#0E9E86" />
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)" />
  ${ogMark}
  <text x="96" y="250" font-family="Arial, Helvetica, sans-serif" font-size="26"
        font-weight="700" letter-spacing="3.6" fill="rgba(255,255,255,0.85)">PICKUP SOCCER, NEAR YOU</text>
  <text x="94" y="330" font-family="Arial, Helvetica, sans-serif" font-size="72"
        font-weight="800" letter-spacing="-2" fill="#fff">Find a game.</text>
  <text x="94" y="410" font-family="Arial, Helvetica, sans-serif" font-size="72"
        font-weight="800" letter-spacing="-2" fill="#fff">Lace up. Play today.</text>
  <text x="96" y="486" font-family="Arial, Helvetica, sans-serif" font-size="30"
        font-weight="600" fill="#fff">getkickr.com</text>
</svg>`;
await writeFile(
  join(appDir, "opengraph-image.png"),
  await sharp(Buffer.from(ogSvg)).png().toBuffer(),
);

console.log("Wrote apple-icon.png (180), favicon.ico (48/32/16), opengraph-image.png (1200×630).");
