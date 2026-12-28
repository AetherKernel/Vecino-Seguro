import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { nombreLibre } from "@/lib/estilos/propios";
import { textoDeCuantos, textoDeEsquina } from "@/lib/mapa/esquina";
import { desdeTi, textoDeOrden } from "@/lib/mapa/orden";

const leer = (ruta: string) => readFileSync(new URL(ruta, import.meta.url), "utf8");

describe("QA del Mapa nuevo, la ficha y los estilos (VS-37)", () => {
  it("echado y con letra grande, «Ver todos» va corto y encima de los controles (V2-116)", () => {
    const f = leer("./mapa/MapaReportes.tsx");
    expect(f).toContain('max-[14rem]:sr-only apretado:sr-only">No hay avisos aquí');
    expect(f).toContain("apretado:bottom-[calc(max(2.25rem,76px)+52px)]");
  });

  it("con el GPS cortado, el Mapa dice que es la última ubicación conocida (V2-122)", () => {
    const f = leer("./mapa/MapaReportes.tsx");
    expect(f).toContain("const ultimaConocida = posicionUsuario !== null && sinLecturaDesde !== null;");
    expect(f).toContain('"Centrar en mi última ubicación conocida"');
    expect(f).toContain('{ultimaConocida ? "Última ubicación conocida" : "Ubicación aproximada"}');
    const yo = desdeTi({ lat: -12, lng: -77 }, 20);
    expect(textoDeOrden(yo)).toBe("más cerca de ti primero");
    expect(textoDeOrden(yo, true)).toBe("más cerca de tu última ubicación primero");
  });

  it("con letra muy grande el aviso breve usa el ancho para el texto y cierra con un icono (V2-123)", () => {
    const f = leer("./ui/AvisosBreves.tsx");
    expect(f).toContain('<span className="max-[14rem]:hidden">Listo</span>');
    expect(f).toContain('aria-label="Cerrar aviso"');
  });

  it("el editor dice qué falla: el nombre, y el color solo si es un color (V2-124)", () => {
    const f = leer("./cuenta/EditorEstilo.tsx");
    expect(f).toContain("{problemaNombre ? <li>El nombre {problemaNombre}.</li> : null}");
    expect(f).toMatch(/conNumeros\.length > 0 \? \(\s*<p className="text-suave">Abre «Ajustes avanzados»/);
    expect(nombreLibre([])).toBe("Mi estilo");
    expect(nombreLibre(["Mi estilo", "Mi estilo 2"])).toBe("Mi estilo 3");
  });

  it("la lista de la esquina acorta el título a la vista, no para el lector (V2-128)", () => {
    expect([textoDeCuantos(1), textoDeEsquina(6)]).toEqual(["1 aviso", "6 avisos en esta esquina"]);
    const f = leer("./mapa/ListaDeEsquina.tsx");
    expect(f).toContain('<span className="max-[14rem]:sr-only"> en esta esquina</span>');
    expect(f).toContain("aria-label={titulo}");
  });

  it("«Infraestructura» entra en la muestra a 320 px con letra al doble (V2-130)", () => {
    expect(leer("./cuenta/VistaPrevia.tsx")).toContain("max-[11rem]:gap-0.5 max-[11rem]:px-0.5");
  });
});
