import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { textoDeAccesoFallido } from "./acceso-fallido";

describe("volver de Google sin entrar (V2-155)", () => {
  it.each(["OAuthCallbackError", "AccessDenied", "Configuration", "UnCodigoNuevo"])(
    "con %s le sirve a quien canceló y no afirma que algo falló",
    (codigo) => {
      const texto = textoDeAccesoFallido(codigo);
      expect(texto).toMatch(/^No entraste con Google\. Si cancelaste, puedes intentarlo otra vez cuando quieras\./);
      expect(texto).not.toMatch(/configurad|no se pudo|fall|error/i);
    },
  );

  it("si puede ser un problema de la app, dice a quién avisar", () => {
    expect(textoDeAccesoFallido("Configuration")).toContain("Si no cancelaste, avisa al equipo.");
  });

  it("los que sí dicen qué pasó conservan su explicación", () => {
    expect(textoDeAccesoFallido("OAuthAccountNotLinked")).toContain("otra cuenta de Google");
    expect(textoDeAccesoFallido("Verification")).toContain("caducó");
  });

  it("la puerta y la Cuenta dicen lo mismo", () => {
    for (const ruta of ["../components/acceso/PuertaAcceso.tsx", "../components/cuenta/AccesoGoogle.tsx"]) {
      expect(readFileSync(new URL(ruta, import.meta.url), "utf8"), ruta).toContain("textoDeAccesoFallido(codigo)");
    }
  });
});
