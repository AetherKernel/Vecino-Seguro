#!/usr/bin/env node
/**
 * Devuelve las tildes a los nombres, distritos y direcciones de src/data/hospitales.json sin
 * volver a descargar RENIPRESS. Lo mismo hace `generar-hospitales.mjs` al generar el archivo.
 * Es idempotente: correrlo dos veces deja el mismo resultado.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { restaurarTildes } from "./tildes-hospitales.mjs";

const ruta = resolve(dirname(fileURLToPath(import.meta.url)), "../src/data/hospitales.json");
const datos = JSON.parse(readFileSync(ruta, "utf8"));
let cambios = 0;
for (const e of datos.establecimientos) {
  for (const campo of ["nombre", "clasificacion", "distrito", "direccion"]) {
    const nuevo = restaurarTildes(e[campo]);
    if (nuevo !== e[campo]) {
      e[campo] = nuevo;
      cambios++;
    }
  }
}
writeFileSync(ruta, `${JSON.stringify(datos, null, 2)}\n`);
console.log(`${cambios} campos con tilde restaurada`);
