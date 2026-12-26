// Junta varias capturas en una sola imagen: node juntar.mjs salida.png alto a.png b.png …
import { createRequire } from "node:module";
const sharp = createRequire(process.env.REPO + "/package.json")("sharp");
const [salida, alto, ...fotos] = process.argv.slice(2); const h = +alto; let x = 0; const capas = [];
for (const f of fotos) { const b = await sharp(f).resize({ height: h }).png().toBuffer(); const m = await sharp(b).metadata(); capas.push({ input: b, left: x, top: 0 }); x += m.width + 12; }
await sharp({ create: { width: x - 12, height: h, channels: 3, background: "#888" } }).composite(capas).png().toFile(salida);
