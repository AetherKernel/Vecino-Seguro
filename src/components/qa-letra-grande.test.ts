import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { nombreLibre } from "@/lib/estilos/propios";
import { textoDeCuantos, textoDeEsquina } from "@/lib/mapa/esquina";
import { desdeTi, textoDeOrden } from "@/lib/mapa/orden";

const leer = (ruta: string) => readFileSync(new URL(ruta, import.meta.url), "utf8");

describe("QA del Mapa nuevo, la ficha y los estilos (VS-37)", () => {
  it("echado y con letra grande, «Ver todos» va corto y encima de los controles (V2-116)", () => {
    const f = leer("./mapa/MapaReportes.tsx");
    expect(f).toContain('@max-[14rem]:sr-only apretado:sr-only">No hay avisos aquí');
    expect(f).toContain("apretado:after:basis-[calc(max(2.25rem,76px)+52px)]");
  });

  it("con el GPS cortado, el Mapa dice que es la última ubicación conocida (V2-122)", () => {
    const f = leer("./mapa/MapaReportes.tsx");
    expect(f).toContain("const ultimaConocida = posicionUsuario !== null && sinLecturaDesde !== null;");
    expect(f).toContain('"Centrar en mi última ubicación conocida y volver a buscarla"');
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

  it("la cabecera fija de la ficha es un renglón, y el nombre entero baja con el lugar (V2-133)", () => {
    const f = leer("./reportes/HojaDetalle.tsx");
    expect(f).toMatch(/apretado:truncate ficha-entera:truncate">\s*\{categoria\.nombre\}/);
    expect(f).toContain('text-tenue apretado:hidden ficha-entera:hidden">{donde}</p>');
    expect(f.match(/text-tenue">\{nombreYDonde\}<\/p>/g)).toHaveLength(2);
  });

  it("el mensaje de la denuncia queda a la vista y se anuncia (V2-133)", () => {
    const f = leer("./reportes/ReportarAviso.tsx");
    // El margen es el alto medido de la cabecera: uno fijo en rem crecía con la letra y cortaba el mensaje (V2-138).
    expect(f).toMatch(
      /scrollMarginTop = `\$\{\(cabecera\?\.offsetHeight \?\? 0\) \+ 8\}px`;\s*caja\.scrollIntoView\(\{ block: "nearest" \}\);/,
    );
    expect(f).toMatch(/caja\.focus\(\{ preventScroll: true \}\);\s*aLaVista\(caja, cabecera\.current\);/);
    expect(f).not.toContain("scroll-mt-");
    const ficha = leer("./reportes/HojaDetalle.tsx");
    expect(ficha).toContain('<div ref={cabecera} className="sticky top-0');
    expect(ficha).toMatch(/idReporte=\{reporte\.id\}\s*cabecera=\{cabecera\}/);
    // La región ya existe antes de tener texto; el error es una alerta que aparece.
    expect(f).toMatch(/<div role="status">\s*\{respuesta\?\.ok \?/);
    expect(f).toMatch(/respuesta && !respuesta\.ok \? \(\s*<div role="alert">/);
  });

  it("«Infraestructura» entra en la muestra a 320 px con letra al doble (V2-130)", () => {
    expect(leer("./cuenta/VistaPrevia.tsx")).toContain("max-[11rem]:gap-0.5 max-[11rem]:px-0.5");
  });
});
