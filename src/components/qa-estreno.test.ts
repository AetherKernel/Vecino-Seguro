import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Lo que la revisión de QA encontró en las pantallas del estreno. Las pantallas piden todo
 * el AppProvider para montarse, así que se leen como texto, igual que pantallas.test.ts.
 */
const leer = (ruta: string) => readFileSync(new URL(ruta, import.meta.url), "utf8");

describe("Círculo: aceptar pide la ubicación en el mismo toque (V1-009)", () => {
  const fuente = leer("./circulo/VincularCirculo.tsx");

  it("pide el permiso antes de guardar el consentimiento", () => {
    const pide = fuente.indexOf("solicitar();\n            const resultado = aceptarInvitacion(");
    expect(pide).toBeGreaterThan(-1);
  });

  it("solo dice «Compartes tu ubicación» cuando ya salió una posición", () => {
    expect(fuente).toContain("estadoDeCompartir(estadoUbicacion, coordenada !== null)");
    expect(fuente).toContain('compartir === "compartiendo"');
    expect(fuente).toContain("Aceptaste compartir tu ubicación con");
    expect(fuente).toContain("PASOS_PARA_ACTIVAR_UBICACION");
  });

  it("avisa cuando el enlace de invitación está cortado (V1-010)", () => {
    expect(fuente).toContain("Este enlace no sirve");
  });

  it("si no se puede copiar, deja el enlace a la vista (V1-011)", () => {
    expect(fuente).toContain("setCopiaManual(true)");
  });

  it("no guarda un teléfono que no sirve para llamar (V1-008)", () => {
    expect(fuente).toContain("validarTelefono(telefono)");
    expect(leer("./circulo/PanelCirculo.tsx")).toContain("validarTelefono(telefono)");
  });
});

describe("Mapa: la ubicación bloqueada explica qué hacer (V1-002)", () => {
  it("al tocar el pin o la píldora con el permiso denegado, muestra los pasos", () => {
    const fuente = leer("./mapa/MapaReportes.tsx");
    expect(fuente).toContain('estadoUbicacion === "denegada"');
    expect(fuente).toContain("PASOS_PARA_ACTIVAR_UBICACION");
  });
});

describe("Reportar: la espera deja ver cómo llamar (V1-006)", () => {
  const fuente = leer("./reportar/FlujoReporte.tsx");

  it("la pantalla de espera ofrece el 105, 116 y 106 sin esperar", () => {
    const desdeFallo = fuente.slice(fuente.indexOf("if (!resultado.ok)"));
    const hastaExito = desdeFallo.slice(0, desdeFallo.indexOf("const { reporte } = resultado"));
    expect(hastaExito).toContain("<LlamarEmergencia");
    expect(hastaExito).toContain("Una llamada no tiene espera");
  });

  it("no dice que la foto y el texto siguen guardados si no hay nada", () => {
    expect(fuente).toContain('archivo !== null || descripcion.trim() !== ""');
  });
});
