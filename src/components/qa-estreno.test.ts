import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * Lo que la revisión de QA encontró en las pantallas del estreno. Las pantallas piden todo
 * el AppProvider para montarse, así que se leen como texto, igual que pantallas.test.ts.
 */
const leer = (ruta: string) => readFileSync(new URL(ruta, import.meta.url), "utf8");

describe("Círculo: aceptar pide la ubicación en el mismo toque (V1-009)", () => {
  const fuente = leer("./circulo/VincularCirculo.tsx");

  it("pide el permiso antes de guardar el consentimiento", () => {
    const pide = fuente.indexOf("solicitar();\n            aceptarInvitacion(");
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

describe("Letra al 200 % en el mapa y el detalle (V2-028, V2-029)", () => {
  it("la cabecera del detalle deja bajar el nombre de la categoría y la zona en vez de cortarlos", () => {
    const f = leer("./reportes/HojaDetalle.tsx");
    expect(f).toContain('<p className="break-words text-sm font-semibold text-texto">{categoria.nombre}</p>');
    expect(f).not.toMatch(/truncate[^"]*text-(sm|xs)[^"]*">\{(categoria\.nombre|reporte\.zonaNombre)/);
  });

  it("el chip de ubicación no llega al botón de ubicación: tiene ancho máximo y puede bajar de renglón", () => {
    const f = leer("./mapa/MapaReportes.tsx");
    // 3 rem de la izquierda y 4,75 rem en total dejan libre el botón de 44 px de la derecha.
    expect(f).toContain("max-w-[calc(100%-4.75rem)]");
    expect(f).toContain("leading-tight");
  });
});

describe("Accesibilidad y uso con una mano (grupo C de QA)", () => {
  it("la hoja de detalle mueve el foco adentro, lo retiene y lo devuelve (V1-019)", () => {
    const f = leer("./reportes/HojaDetalle.tsx");
    expect(f).toContain("cerrarBotonRef.current?.focus()");
    expect(f).toContain('e.key !== "Tab"');
    expect(f).toContain("previo?.focus()");
  });

  it("el mapa trae botones de acercar y alejar de 44 px (V1-018)", () => {
    expect(leer("./mapa/MapaLeaflet.tsx")).toContain("<ZoomControl");
    const css = leer("../app/globals.css");
    expect(css).toMatch(/leaflet-control-zoom a \{[^}]*width: 44px/);
  });

  it("los marcadores del mapa miden 44 px de área de toque (V1-017)", () => {
    expect(leer("./mapa/MapaLeaflet.tsx")).toContain("iconSize: [44, 44]");
  });

  it("hay un enlace para saltar al contenido, primero en el orden de tabulación (V1-031)", () => {
    const f = leer("../app/layout.tsx");
    expect(f).toContain('href="#contenido"');
    expect(f).toContain('id="contenido"');
    expect(f.indexOf('href="#contenido"')).toBeLessThan(f.indexOf('id="contenido"'));
  });

  it("al cambiar de paso en Reportar el foco va al paso nuevo (V1-028)", () => {
    const f = leer("./reportar/FlujoReporte.tsx");
    expect(f).toContain('document.getElementById("paso-reporte")');
    expect(f).toContain('id="paso-reporte"');
  });

  it("las acciones que no se deshacen piden confirmación (V1-012)", () => {
    const panel = leer("./circulo/PanelCirculo.tsx");
    const vincular = leer("./circulo/VincularCirculo.tsx");
    expect(panel).toContain('etiqueta="Quitar del círculo"');
    expect(panel).toContain('etiqueta="Vaciar mi círculo"');
    expect(vincular).toContain('etiqueta="Dejar de compartir"');
    expect(panel).toContain("contactos.length > 0");
  });

  it("el texto de las categorías no desborda a 200 % de letra (V1-026)", () => {
    expect(leer("./reportar/FlujoReporte.tsx")).toContain("[overflow-wrap:break-word]");
    expect(leer("./navegacion/BarraPestanas.tsx")).toContain("min(0.75rem,3.4vw)");
  });

  it("una tarjeta sin texto muestra el nombre de la categoría (V1-030)", () => {
    expect(leer("./reportes/TarjetaReporte.tsx")).toContain("categoria.nombre}");
  });

  it("/reportar?categoria=sismo_sentido cae a elegir categoría (V1-022)", () => {
    expect(leer("./reportar/FlujoReporte.tsx")).toContain('preseleccion !== "sismo_sentido"');
  });
});

describe("Honestidad de lo que se ve (grupo D de QA)", () => {
  it("el mapa vacío explica qué se ve y distingue «Todo» de una categoría (V1-033)", () => {
    const f = leer("./mapa/MapaReportes.tsx");
    expect(f).toContain("Todavía no hay avisos de vecinos");
    expect(f).toContain("filtro === null");
  });

  it("el contacto agregado a mano se etiqueta como simulado (V1-037)", () => {
    const f = leer("./circulo/PanelCirculo.tsx");
    expect(f).toContain("Posición de prueba (simulada)");
    expect(f).toContain("<EtiquetaSimulado");
  });

  it("corregir el distrito avisa que el punto sigue siendo el real (V1-024)", () => {
    expect(leer("./reportar/FlujoReporte.tsx")).toContain("el punto en el mapa sigue siendo el de");
  });

  it("el botón de publicar apagado se ve apagado (V1-034)", () => {
    expect(leer("./reportar/FlujoReporte.tsx")).toContain("disabled:bg-superficie-alta");
  });

  it("las páginas tienen título propio y el favicon existe (V1-021, V1-027)", () => {
    for (const ruta of ["../app/mapa/page.tsx", "../app/reportar/page.tsx", "../app/cuenta/page.tsx"]) {
      expect(leer(ruta)).toContain("export const metadata");
    }
    expect(existsSync(new URL("../../public/favicon.ico", import.meta.url))).toBe(true);
  });
});

describe("Restos de la segunda vuelta de QA (grupo F)", () => {
  it("el marcador de un contacto tiene 44 px de área de toque (V1-017)", () => {
    const f = leer("./mapa/MapaLeaflet.tsx");
    expect(f).toContain("area-toque-contacto");
    expect(f.match(/iconSize: \[44, 44\]/g)?.length).toBe(2);
  });

  it("las fuentes de hospitales son enlaces de 44 px (V1-017)", () => {
    expect(leer("./emergencia/HospitalesCercanos.tsx")).toContain("toque inline-flex");
  });

  it("el chip de sismos dice que cuenta lo que sintieron los vecinos (V1-033)", () => {
    expect(leer("./mapa/MapaReportes.tsx")).toContain("Sismos sentidos por vecinos");
  });

  it("las tarjetas de categoría pasan el texto debajo del icono antes de partir palabras (V1-038)", () => {
    const f = leer("./reportar/FlujoReporte.tsx");
    expect(f).toContain("flex w-full flex-wrap items-start");
    expect(f).not.toContain("[overflow-wrap:anywhere]");
  });

  it("tras confirmar o cancelar, el foco no se pierde (V1-039)", () => {
    const f = leer("./ui/BotonConfirmar.tsx");
    expect(f).toContain("botonVolver.current?.focus()");
    expect(f).toContain("botonOrigen.current?.focus()");
    expect(f).toContain('getElementById("contenido")');
    expect(leer("./circulo/VincularCirculo.tsx")).toContain("Dejaste de compartir tu ubicación con");
  });

  it("cuando aceptan la invitación, el panel del código lo dice y se cierra con «Listo» (V1-040)", () => {
    const f = leer("./circulo/VincularCirculo.tsx");
    expect(f).toContain("aceptada ?");
    expect(f).toContain("aceptó: cuando esté compartiendo");
  });

  it("sin GPS, Reportar dice cómo activarlo (V1-034)", () => {
    const f = leer("./reportar/FlujoReporte.tsx");
    expect(f).toContain("PASOS_PARA_ACTIVAR_UBICACION} No publicamos avisos en un punto aproximado");
  });
});

describe("Cuarta vuelta de QA (V1-041 a V1-044)", () => {
  it("el aviso de un contacto sin teléfono no muestra un «Llamar» vacío (V1-041)", () => {
    const f = leer("./circulo/PanelCirculo.tsx");
    expect(f).toContain('aviso.contactoTelefono !== ""');
    expect(f).toContain("avísale por otro medio");
  });

  it("el marcador de un contacto tiene nombre accesible (V1-042)", () => {
    const f = leer("./mapa/MapaLeaflet.tsx");
    expect(f).toContain("title={`${contacto.nombre}, comparte su ubicación");
    expect(f).toContain("comparte su ubicación");
  });

  it("«Borrar mis datos de este teléfono» no pierde el foco y avisa con role=alert (V1-043)", () => {
    const f = leer("./cuenta/BorrarDatosLocales.tsx");
    expect(f).toContain("botonCancelar.current?.focus()");
    expect(f).toContain("botonOrigen.current?.focus()");
    expect(f).toContain('<div role="alert">');
  });

  it("el chip de sismos cabe en la fila de filtros y conserva su nombre completo (V1-044)", () => {
    const f = leer("./mapa/MapaReportes.tsx");
    expect(f).toContain('"Sentido" :');
    expect(f).toContain("Sismos sentidos por vecinos");
  });
});

describe("Cortar el compartir no pasa inadvertido (texto engañoso corregido)", () => {
  it("el consentimiento y la confirmación dicen que la otra persona se entera", () => {
    const f = leer("./circulo/VincularCirculo.tsx");
    expect(f).not.toMatch(/sin\s+avisar/);
    expect(f).toContain("Esa persona verá que dejaste de compartir.");
    expect(f).toContain("? Esa persona verá que dejaste de compartir.`");
  });

  it("y es verdad: quien invitó ve «Dejó de compartir su ubicación»", () => {
    expect(leer("./circulo/PanelCirculo.tsx")).toContain("Dejó de compartir su ubicación");
  });

  it("ningún texto de la app promete cortar «sin avisar»", () => {
    const raiz = fileURLToPath(new URL("..", import.meta.url));
    const archivos = (dir: string): string[] =>
      readdirSync(dir).flatMap((nombre) => {
        const ruta = join(dir, nombre);
        if (statSync(ruta).isDirectory()) return nombre === "node_modules" ? [] : archivos(ruta);
        return /\.(tsx?|json)$/.test(nombre) && !/\.test\./.test(nombre) ? [ruta] : [];
      });
    const conPromesa = archivos(raiz).filter((r) => /sin\s+avisar/.test(readFileSync(r, "utf8")));
    expect(conPromesa).toEqual([]);
  });
});

describe("Respuestas a «¿Cómo lo sentiste?»", () => {
  it("se guardan solo en el teléfono: no se presentan como lo que sintieron otros vecinos", () => {
    const lista = leer("./sismos/ListaSismos.tsx");
    const alarma = leer("./sismos/AlarmaSismo.tsx");
    expect(lista).toContain("Tu respuesta, guardada en este teléfono");
    expect(alarma).toContain("Tu respuesta quedó guardada en este teléfono.");
    expect(lista + alarma).not.toMatch(/sintieron los vecinos|Nadie ha respondido|Cuenta personas/i);
  });
});
