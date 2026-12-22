import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  AVISO_CADENA_PUBLICA,
  hechosDePrivacidad,
  HECHOS_TERMINOS,
  loQueNoSeBorra,
  privacidadResumida,
  QUIEN_INTERVIENE,
} from "./privacidad-datos";

const leer = (ruta: string) => readFileSync(ruta, "utf8");

describe("privacidad-datos", () => {
  const todas = (modo: "simulado" | "arbitrum") => [
    ...hechosDePrivacidad(modo),
    ...privacidadResumida(modo),
    ...loQueNoSeBorra(modo),
    ...QUIEN_INTERVIENE,
    ...HECHOS_TERMINOS,
  ];

  it("no promete que todo vive solo en el teléfono: el Círculo y el escalamiento pasan por el servidor", () => {
    const privacidad = hechosDePrivacidad("simulado").join(" ");
    expect(privacidad).toMatch(/sobre cifrado/);
    expect(privacidad).toMatch(/menos de 15 minutos/);
    expect(privacidad).toMatch(/Serenazgo, Policía o Ambulancia/);
    for (const linea of todas("simulado")) {
      expect(linea).not.toMatch(/no en un servidor nuestro|no hay un servidor|sirve para evitar avisos falsos/i);
    }
  });

  it("sin cadena pública no menciona Arbitrum; con ella avisa en las tres pantallas que no se borra", () => {
    for (const linea of todas("simulado")) expect(linea).not.toMatch(/Arbitrum|Sepolia/);
    expect(hechosDePrivacidad("arbitrum")).toContain(AVISO_CADENA_PUBLICA);
    expect(privacidadResumida("arbitrum")).toContain(AVISO_CADENA_PUBLICA);
    expect(loQueNoSeBorra("arbitrum")).toContain(AVISO_CADENA_PUBLICA);
    expect(AVISO_CADENA_PUBLICA).toMatch(/no se puede borrar/);
  });

  it("las tres pantallas leen el modo de cadena de la configuración y de este módulo", () => {
    for (const ruta of [
      "src/app/privacidad/page.tsx",
      "src/app/acerca/page.tsx",
      "src/app/borrar-cuenta/page.tsx",
    ]) {
      const fuente = leer(ruta);
      expect(fuente, ruta).toContain("CONFIG.modoCadena");
      expect(fuente, ruta).toContain("@/lib/privacidad-datos");
    }
  });

  it("el ejemplo de configuración sigue en modo simulado por defecto", () => {
    expect(leer(".env.example")).toMatch(/^NEXT_PUBLIC_CHAIN_MODE=simulado$/m);
  });

  it("la pantalla de acceso y la de Cuenta no afirman cosas que main no tiene", () => {
    for (const ruta of ["src/components/cuenta/AccesoGoogle.tsx", "src/components/cuenta/PanelCuenta.tsx"]) {
      const fuente = leer(ruta);
      expect(fuente, ruta).not.toMatch(/único que llega a la cadena|2 de 3 firmas|revelacion selectiva|reaparecen cuando vuelvas|seed phrase/);
    }
  });
});
