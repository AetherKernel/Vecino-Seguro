import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const f = readFileSync(new URL("./VincularCirculo.tsx", import.meta.url), "utf8").replace(/\r\n/g, "\n");

describe("un enlace de invitación abierto sin respuesta del servidor (V2-165)", () => {
  it("ofrece «Reintentar», y el botón no se apaga: conserva el foco", () => {
    const bloque = /\{sinLeer \? \(([\s\S]*?)\n {6}\) : null\}/.exec(f)?.[1] ?? "";
    expect(bloque).toMatch(/key=\{sinLeer\.vez\} role="alert"/);
    expect(bloque).toMatch(/pidioReleer\.current = true;\s*setLeyendo\(true\);\s*leerEnlace\(\);/);
    expect(bloque).toContain('{leyendo ? "Reintentando…" : "Reintentar"}');
    expect(bloque).not.toMatch(/disabled|cargando/);
  });

  it("se relee solo al volver la red o la vista, y deja de hacerlo", () => {
    expect(f).toMatch(
      /if \(!puedeReleer\) return;\s*const parar = sondearALaVista\(leerEnlace, RELEER_ENLACE_MS\);\s*window\.addEventListener\("online", leerEnlace\);\s*return \(\) => \{\s*parar\(\);\s*window\.removeEventListener\("online", leerEnlace\);/,
    );
    expect(f).toContain('const puedeReleer = sinLeer !== null && vista === "cerrado" && !para && !pendiente;');
  });

  it("sin respuesta no toca el enlace ni lo guardado", () => {
    const lectura = f.slice(f.indexOf("const leerEnlace = "), f.indexOf("useEffect(leerEnlace"));
    const sinHora = lectura.indexOf("if (hora === null) return setSinLeer(");
    expect(sinHora).toBeGreaterThan(0);
    expect(lectura.indexOf("replaceState")).toBeGreaterThan(sinHora);
    expect(lectura.indexOf("olvidarInvitacion")).toBeGreaterThan(sinHora);
  });
});
