// Empaqueta el backend con esbuild (ADR-106): un solo archivo por punto de entrada, con
// el codigo de ../src/lib y las dependencias adentro. La imagen final no necesita
// TypeScript ni node_modules.
//
//   src/servidor.ts          -> dist/servidor.js
//   src/db/cli-migrar.ts     -> dist/migrar.js
//   src/db/cli-sembrar.ts    -> dist/sembrar.js
//
// Las migraciones SQL se copian a dist/migrations, que es donde las busca `migrar`.
//
// Los dos ultimos los escribe la capa de base de datos: si todavia no existen se saltan
// con un aviso en vez de romper el build.
import { cpSync, existsSync, rmSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const entradas = [
  { entrada: "src/servidor.ts", salida: "dist/servidor.js", obligatoria: true },
  { entrada: "src/db/cli-migrar.ts", salida: "dist/migrar.js", obligatoria: false },
  { entrada: "src/db/cli-sembrar.ts", salida: "dist/sembrar.js", obligatoria: false },
];

rmSync(resolve(raiz, "dist"), { recursive: true, force: true });

for (const { entrada, salida, obligatoria } of entradas) {
  if (!existsSync(resolve(raiz, entrada))) {
    if (obligatoria) {
      console.error(`[empaquetar] falta ${entrada}`);
      process.exit(1);
    }
    console.warn(`[empaquetar] AVISO: no existe ${entrada}; se salta ${salida}.`);
    continue;
  }

  await build({
    absWorkingDir: raiz,
    entryPoints: [entrada],
    outfile: salida,
    bundle: true,
    platform: "node",
    target: "node22",
    format: "esm",
    sourcemap: "linked",
    legalComments: "none",
    logLevel: "warning",
    // Dependencia opcional de pg que no se usa (cliente nativo).
    external: ["pg-native"],
    // Algunas dependencias CJS (pg) llaman a require() de modulos de Node.
    banner: {
      js: "import { createRequire as __crearRequire } from 'node:module'; const require = __crearRequire(import.meta.url);",
    },
  });
  console.log(`[empaquetar] ${entrada} -> ${salida}`);
}

const migraciones = resolve(raiz, "migrations");
if (existsSync(migraciones)) {
  cpSync(migraciones, resolve(raiz, "dist/migrations"), { recursive: true });
  console.log("[empaquetar] migrations -> dist/migrations");
} else {
  console.warn("[empaquetar] AVISO: no existe backend/migrations.");
}
