// Resize existing raster artwork only. Originals and custom uploads stay intact.
import sharp from "sharp";
import { readdir, readFile, mkdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const output = path.join(root, "public/assets/optimized");
await mkdir(output, { recursive: true });
const manifest = {};
let originalBytes = 0, optimizedBytes = 0, inlineCount = 0;
async function walk(directory) {
  for (const entry of (await readdir(directory, { withFileTypes: true })).sort((a,b)=>a.name.localeCompare(b.name))) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) { await walk(file); continue; }
    if (!/\.(png|jpe?g|webp)$/i.test(file) || /contact-sheet/.test(file)) continue;
    const source = "/" + path.relative(path.join(root, "public"), file).split(path.sep).join("/");
    const inline = source.startsWith("/assets/icons/") || /(?:brand-crystal|bottom-nav|feature-icon|energy-icon|top-feature|undo|redo|04-preview)\b/.test(entry.name);
    const image = sharp(await readFile(file));
    const { data, info } = await image.resize({ width: inline ? 96 : source.includes("/render/") ? 384 : 720, height: inline ? 96 : source.includes("/render/") ? 384 : 720, fit: "inside", withoutEnlargement: true }).webp({ quality: 88, alphaQuality: 100, effort: 6 }).toBuffer({ resolveWithObject: true });
    originalBytes += (await readFile(file)).length;
    optimizedBytes += data.length;
    let src;
    if (inline) { src = `data:image/webp;base64,${data.toString("base64")}`; inlineCount++; }
    else {
      const hash = createHash("sha256").update(data).digest("hex").slice(0, 12);
      const name = `${path.basename(file, path.extname(file))}-${hash}.webp`;
      await writeFile(path.join(output, name), data);
      src = `/assets/optimized/${name}`;
    }
    manifest[source] = { src, width: info.width, height: info.height };
  }
}
for (const folder of ["icons", "images", "render", "uploaded"]) await walk(path.join(root, "public/assets", folder));
await writeFile(path.join(root, "lib/asset-manifest.json"), JSON.stringify(manifest) + "\n");
await sharp(path.join(root,"public/assets/brand/avatar.svg")).resize(180,180).png().toFile(path.join(root,"public/favicon.png"));
console.log(JSON.stringify({ images: Object.keys(manifest).length, inlineCount, originalBytes, optimizedBytes }));
