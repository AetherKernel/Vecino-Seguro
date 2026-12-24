import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * ADR-109: la interfaz publica no habla de recompensas, tokens ni VSG. Lo que queda es
 * la confirmacion entre vecinos ("N vecinos lo confirmaron") y los limites contra el abuso.
 */
const PANTALLAS = [
  "src/components/reportar/FlujoReporte.tsx",
  "src/components/reportes/HojaDetalle.tsx",
  "src/components/cuenta/PanelCuenta.tsx",
  "src/components/acceso/PuertaAcceso.tsx",
  "src/components/landing/VistaEventosPublica.tsx",
  "src/app/cuenta/page.tsx",
  "src/app/landing/page.tsx",
  "src/app/page.tsx",
  "src/app/acerca/page.tsx",
  "src/lib/privacidad-datos.ts",
  "src/lib/privacidad-resumen.ts",
];

describe("pantallas sin recompensas", () => {
  for (const ruta of PANTALLAS) {
    it(`${ruta} no menciona recompensa, token ni VSG`, () => {
      const fuente = readFileSync(join(process.cwd(), ruta), "utf8")
        // El nombre de la constante de limites no es texto de pantalla.
        .replaceAll("POLITICA_RECOMPENSA", "POLITICA")
        // Ni los comentarios.
        .replace(/\/\*[\s\S]*?\*\//g, "");
      expect(fuente).not.toMatch(/VSG|recompensa|TokenReward|saldo|farmear|ganar /i);
    });
  }
});
