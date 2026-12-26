// Compila globals.css como en producción y muestra las reglas que contengan un texto: node compila-css.mjs <texto>
import { createRequire } from "node:module"; import { readFileSync } from "node:fs";
const req = createRequire(process.cwd() + "/package.json");
const postcss = req("postcss"); const tw = req("@tailwindcss/postcss");
const ruta = process.cwd() + "/src/app/globals.css";
const r = await postcss([tw({ optimize: { minify: false } })]).process(readFileSync(ruta, "utf8"), { from: ruta });
const css = r.css; const busca = process.argv[2];
let i = -1; while ((i = css.indexOf(busca, i + 1)) >= 0) { const ini = css.lastIndexOf("}", i) + 1; const fin = css.indexOf("}", i) + 1; console.log(css.slice(ini, fin).trim() + "\n---"); i = fin; }
console.log("total", css.length);
