// Suma de JavaScript comprimido (gzip) por ruta: lo que se descarga al entrar. Uso: node kb.mjs <carpeta .next> <salida.json>
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { join } from "node:path";
const [, , dir, salida] = process.argv;
const m = JSON.parse(readFileSync(join(dir, "app-build-manifest.json"), "utf8")).pages;
const pesos = new Map();
const peso = (f) => {
  if (!pesos.has(f)) pesos.set(f, gzipSync(readFileSync(join(dir, f)), { level: 9 }).length);
  return pesos.get(f);
};
const capas = (ruta) => {
  // La página más los layouts, plantillas y errores que la envuelven.
  const partes = ruta.split("/").slice(0, -1);
  const claves = [ruta];
  for (let i = 1; i <= partes.length; i++) {
    const base = partes.slice(0, i).join("/");
    for (const n of ["layout", "template", "error", "not-found", "global-error"]) claves.push(`${base}/${n}`.replace("//", "/"));
  }
  return claves.filter((c) => m[c]);
};
const res = {};
for (const ruta of Object.keys(m).filter((r) => r.endsWith("/page"))) {
  const js = new Set(capas(ruta).flatMap((c) => m[c]).filter((f) => f.endsWith(".js")));
  res[ruta] = [...js].reduce((a, f) => a + peso(f), 0);
}
const css = readdirSync(join(dir, "static/css")).filter((f) => f.endsWith(".css")).map((f) => [f, gzipSync(readFileSync(join(dir, "static/css", f))).length]);
const todos = [];
const andar = (d) => readdirSync(d).forEach((n) => { const r = join(d, n); if (statSync(r).isDirectory()) andar(r); else if (n.endsWith(".js")) todos.push([r.slice(dir.length + 1).replaceAll("\\", "/"), gzipSync(readFileSync(r)).length]); });
andar(join(dir, "static/chunks"));
writeFileSync(salida, JSON.stringify({ rutas: res, css, trozos: Object.fromEntries(todos) }, null, 1));
for (const [r, b] of Object.entries(res)) console.log(r.padEnd(28), (b / 1000).toFixed(1), "kB");
console.log("css", css.map(([f, b]) => `${f} ${(b / 1000).toFixed(1)}`).join(", "));
