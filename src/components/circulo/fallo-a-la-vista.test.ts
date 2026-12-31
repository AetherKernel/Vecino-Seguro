import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const f = readFileSync(new URL("./VincularCirculo.tsx", import.meta.url), "utf8").replace(/\r\n/g, "\n");

describe("un botón del Círculo que se apaga mientras espera y falla (V2-167)", () => {
  it("todos traen su aviso a la vista y recuperan el foco", () => {
    const seApagan = [...f.matchAll(/<Boton\s+(ref=\{(\w+)\}\s+)?disabled=\{[^}]*\bocupado\b[^}]*\}/g)];
    expect(seApagan.map((m) => m[2])).toEqual(["botonGenerar", "botonCompartir"]);
    for (const [, , boton] of seApagan) {
      expect(f).toContain(`const { aviso: avisoDeError, boton: ${boton} } = useFalloALaVista(error, ocupado);`);
    }
    expect(f.match(/<div ref=\{avisoDeError\} role="alert"/g)).toHaveLength(2);
  });

  it("espera a que el botón se encienda: apagado no recibe el foco", () => {
    expect(f).toMatch(/if \(error && !ocupado && aviso\.current && boton\.current\) mostrarFallo\(aviso\.current, boton\.current, document\);/);
  });
});
