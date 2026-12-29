/**
 * Draws the browser icons from the brand mark in components/layout/logo.tsx.
 *
 *   node scripts/make-icons.mjs
 *
 * The paths are read from the component, so the icons cannot differ from the logo.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const src = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "frontend", "src");
const read = (file) => readFileSync(path.join(src, file), "utf8");
const paths = [...read("components/layout/logo.tsx").matchAll(/<path d="[^"]+" \/>/g)].map((m) => m[0]).join("");
const green = read("styles/globals.css").match(/--brand-deep-green: (#[0-9a-f]{6})/i)?.[1];
if (!paths || !green) throw new Error("Could not find the brand mark or the brand green.");

const svg = (radius) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="${radius}" fill="${green}"/>` +
  `<g transform="translate(4 4)" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${paths}</g></svg>\n`;
const png = (size, radius) => sharp(Buffer.from(svg(radius)), { density: 72 * (size / 32) * 2 }).resize(size, size).png().toBuffer();

writeFileSync(path.join(src, "app/icon.svg"), svg(7));
writeFileSync(path.join(src, "app/apple-icon.png"), await png(180, 0)); // iOS rounds the corners itself

// favicon.ico: a small directory followed by one PNG per size.
const sizes = [16, 32, 48];
const images = await Promise.all(sizes.map((s) => png(s, 7)));
const header = Buffer.alloc(6 + 16 * sizes.length);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
images.forEach((image, i) => {
  const at = 6 + 16 * i;
  header.writeUInt8(sizes[i], at);
  header.writeUInt8(sizes[i], at + 1);
  header.writeUInt16LE(1, at + 4);
  header.writeUInt16LE(32, at + 6);
  header.writeUInt32LE(image.length, at + 8);
  header.writeUInt32LE(offset, at + 12);
  offset += image.length;
});
writeFileSync(path.join(src, "app/favicon.ico"), Buffer.concat([header, ...images]));
console.log("Wrote icon.svg, apple-icon.png and favicon.ico");
