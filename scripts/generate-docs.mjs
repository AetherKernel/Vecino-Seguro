#!/usr/bin/env node
/**
 * Genera docs/ARQUITECTURA.md y docs/DECISIONES.md desde las fuentes de verdad en src/data.
 * La app renderiza exactamente los mismos JSON, asi que el documento y el producto
 * no pueden decir cosas distintas.
 *
 *   npm run docs         -> escribe los .md
 *   npm run docs:check   -> falla si algun .md quedo desactualizado (para CI / npm run check)
 *
 * Los archivos generados NO se editan a mano: se edita el JSON y se vuelve a correr.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const soloVerificar = process.argv.includes("--check");

const leer = (r) => JSON.parse(readFileSync(resolve(raiz, r), "utf8"));
const arq = leer("src/data/arquitectura.json");
const dec = leer("src/data/decisiones.json");

const AVISO = (origen) =>
  `<!-- GENERADO AUTOMATICAMENTE desde ${origen} — no editar a mano. Corre \`npm run docs\`. -->`;

const ETIQUETA_ESTADO = {
  listo: "Listo",
  simulado: "Simulado",
  "pendiente-equipo": "Pendiente de despliegue",
};

const NOMBRE_CRITERIO = {
  problema: "Problema e impacto",
  ux: "Producto y UX",
  tecnica: "Implementacion tecnica",
  arbitrum: "Ecosistema del hackathon",
  pitch: "Pitch y demo",
};

// --- ARQUITECTURA.md --------------------------------------------------------
//
// Indice conciso: cada funcionalidad (capa) con su estado, su codigo y los tests que
// existen junto a ese codigo. Solo se automatiza lo que se extrae de forma confiable:
// un test es `<archivo>.test.ts(x)` al lado del archivo citado. El problema, el flujo,
// los limites y la rubrica se ven en la pestana Arquitectura de la app (mismo JSON) y
// no se repiten aqui.

const testsDe = (archivo) =>
  [".test.ts", ".test.tsx"]
    .map((sufijo) => archivo.replace(/\.(tsx?|mjs)$/, sufijo))
    .filter((t) => t !== archivo && existsSync(resolve(raiz, t)));

const codigo = (rutas) => rutas.map((r) => `\`${r}\``).join("<br>");

const generarArquitectura = () => {
  const l = [];
  l.push(AVISO("src/data/arquitectura.json"));
  l.push("");
  l.push(`# Arquitectura — ${arq.meta.nombre}`);
  l.push("");
  l.push(`**Version:** ${arq.meta.version} · **Actualizado:** ${arq.meta.actualizado}`);
  l.push("");
  l.push(
    "Indice de funcionalidades con su codigo y sus tests. El detalle (problema, flujo de un " +
      "reporte, limites, seguimiento) se ve en la pestana Arquitectura de la app, que lee el " +
      "mismo `src/data/arquitectura.json`. Las decisiones estan en [DECISIONES.md](DECISIONES.md).",
  );
  l.push("");

  l.push("## Funcionalidades");
  l.push("");
  l.push("| Funcionalidad | Estado | Codigo | Tests |");
  l.push("| --- | --- | --- | --- |");
  for (const c of arq.capas) {
    const tests = c.archivos.flatMap(testsDe);
    l.push(
      `| ${c.nombre} \`${c.id}\` | ${ETIQUETA_ESTADO[c.estado]} | ${codigo(c.archivos)} | ${
        tests.length > 0 ? codigo(tests) : "—"
      } |`,
    );
  }
  l.push("");

  l.push("## Backend");
  l.push("");
  l.push("Paquete aparte en `backend/` (ADR-105). Existe en codigo; no esta desplegado.");
  l.push("");
  l.push("| Servicio | Estado | Despliegue | Rutas |");
  l.push("| --- | --- | --- | --- |");
  for (const s of arq.backend) {
    l.push(
      `| ${s.nombre} | ${ETIQUETA_ESTADO[s.estado]} | ${s.despliegue} | ${s.rutas
        .map((r) => `\`${r.ruta}\``)
        .join("<br>")} |`,
    );
  }
  l.push("");

  return l.join("\n");
};

// --- DECISIONES.md ----------------------------------------------------------

/** El estado de una decision; si fue reemplazada, con el enlace a la que la reemplaza. */
const estadoConEnlace = (d, enNegrita = false) => {
  if (d.estado !== "reemplazada" || !d.reemplazada_por) return enNegrita ? `**${d.estado}**` : d.estado;
  const destino = `[${d.reemplazada_por}](#${d.reemplazada_por.toLowerCase()})`;
  return enNegrita ? `**reemplazada** por ${destino}` : `reemplazada por ${destino}`;
};

const generarDecisiones = () => {
  const l = [];
  const lista = dec.decisiones;
  // Una decision reemplazada ya no rige: no hay nada que validar, aunque lo pidiera antes.
  const pendientes = lista.filter(
    (d) => d.requiere_validacion_humana && d.estado !== "reemplazada",
  );

  l.push(AVISO("src/data/decisiones.json"));
  l.push("");
  l.push(`# Bitacora de decisiones — ${dec.proyecto}`);
  l.push("");
  l.push(dec.descripcion);
  l.push("");
  l.push(
    `**${lista.length} decisiones registradas · ${pendientes.length} esperan validacion humana**`,
  );
  l.push("");

  if (pendientes.length > 0) {
    l.push("## Esperan que una persona decida");
    l.push("");
    l.push("| ID | Decision | Que hay que confirmar |");
    l.push("| --- | --- | --- |");
    for (const d of pendientes) l.push(`| ${d.id} | ${d.titulo} | ${d.nota_para_humano} |`);
    l.push("");
  }

  l.push("## Indice");
  l.push("");
  l.push("| ID | Decision | Autor | Estado | Reversibilidad | Rubrica |");
  l.push("| --- | --- | --- | --- | --- | --- |");
  for (const d of lista) {
    const crit = d.criterios_rubrica.map((c) => NOMBRE_CRITERIO[c]).join(", ");
    l.push(
      `| [${d.id}](#${d.id.toLowerCase()}) | ${d.titulo} | ${d.autor} | ${estadoConEnlace(d)} | ${d.reversibilidad} | ${crit} |`,
    );
  }
  l.push("");

  for (const d of lista) {
    l.push("---");
    l.push("");
    l.push(`## ${d.id}`);
    l.push("");
    l.push(`### ${d.titulo}`);
    l.push("");
    l.push(
      `\`${d.fecha}\` · autor: **${d.autor}** · estado: ${estadoConEnlace(d, true)} · reversibilidad: **${d.reversibilidad}**`,
    );
    l.push("");
    l.push(`**Contexto.** ${d.contexto}`);
    l.push("");
    l.push("**Alternativas descartadas.**");
    l.push("");
    for (const o of d.opciones) l.push(`- *${o.nombre}* — ${o.descartada_porque}`);
    l.push("");
    l.push(`**Decision.** ${d.decision}`);
    l.push("");
    l.push("**Consecuencias.**");
    l.push("");
    for (const c of d.consecuencias) l.push(`- ${c}`);
    l.push("");
    l.push(`**Costo de revertir.** ${d.costo_de_revertir}`);
    l.push("");
    l.push(`**Sirve a.** ${d.criterios_rubrica.map((c) => NOMBRE_CRITERIO[c]).join(", ")}`);
    l.push("");
    l.push(`**Evidencia en el codigo.** ${d.evidencia.map((e) => `\`${e}\``).join(", ")}`);
    l.push("");
    if (d.requiere_validacion_humana && d.estado !== "reemplazada") {
      l.push(`> **Necesita decision humana:** ${d.nota_para_humano}`);
      l.push("");
    }
  }

  return l.join("\n");
};

// --- escritura / verificacion ----------------------------------------------

const salidas = [
  ["docs/ARQUITECTURA.md", generarArquitectura()],
  ["docs/DECISIONES.md", generarDecisiones()],
];

const normalizar = (s) => s.replace(/\r\n/g, "\n").trimEnd();
let desactualizados = 0;

for (const [ruta, contenido] of salidas) {
  const absoluta = resolve(raiz, ruta);
  const nuevo = `${contenido.trimEnd()}\n`;

  if (soloVerificar) {
    const actual = existsSync(absoluta) ? readFileSync(absoluta, "utf8") : "";
    if (normalizar(actual) !== normalizar(nuevo)) {
      console.error(`✗ ${ruta} esta desactualizado respecto a src/data`);
      desactualizados++;
    }
    continue;
  }

  writeFileSync(absoluta, nuevo, "utf8");
  console.log(`✓ ${ruta}`);
}

if (soloVerificar) {
  if (desactualizados > 0) {
    console.error("\nCorre `npm run docs` y commitea el resultado.\n");
    process.exit(1);
  }
  console.log("✓ documentacion generada sincronizada con src/data");
}
