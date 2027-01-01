import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** VS-97: el título de Inicio está encima de los números de emergencia; no puede cambiar de alto al llegar su letra. */
describe("el título de Inicio al llegar su letra", () => {
  it("reserva el tercer renglón en el ancho donde la letra de respaldo y Archivo parten distinto", () => {
    const pagina = readFileSync("src/app/page.tsx", "utf8");
    const titulo = pagina.match(/<h1 className="([^"]*)">\s*Tu cuadra, más atenta\. Sin dar tu nombre\./)?.[1] ?? "";
    // 385 a 391 px: el teléfono de 390, sin tocar el de 384 ni el de 393.
    expect(titulo).toContain("min-[24.0625rem]:max-[24.5rem]:min-h-[3lh]");
  });
});
