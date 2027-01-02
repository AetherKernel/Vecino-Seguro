import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { INTERVALO_SIMULACION_MS } from "@/lib/circulo-simulacion";
import { textoSinSismos } from "@/lib/sismos-oficiales";
import { clasesDeBoton } from "./ui/Boton";

/**
 * Lo que la revisión de QA encontró en las pantallas del estreno. Las pantallas piden todo
 * el AppProvider para montarse, así que se leen como texto, igual que pantallas.test.ts.
 */
const leer = (ruta: string) => readFileSync(new URL(ruta, import.meta.url), "utf8");

describe("Círculo: aceptar pide la ubicación en el mismo toque (V1-009)", () => {
  const fuente = leer("./circulo/VincularCirculo.tsx");

  it("pide el permiso antes de guardar el consentimiento", () => {
    const pide = fuente.indexOf("solicitar();\n            setOcupado(true);\n            const resultado = await aceptarInvitacion(");
    expect(pide).toBeGreaterThan(-1);
  });

  it("solo dice «Compartes tu ubicación» cuando ya salió una posición", () => {
    expect(fuente).toMatch(/estadoDeCompartir\(\s*ubicacion\.estado,\s*puntoVigente\(ubicacion, Date\.now\(\)\),\s*sinEnviarDesde,/);
    expect(fuente).toContain('compartir === "compartiendo"');
    expect(fuente).toContain("Aceptaste compartir tu ubicación con");
    expect(fuente).toContain("usePasosDeUbicacion()");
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
    expect(leer("./mapa/AvisoUbicacion.tsx")).toContain("usePasosDeUbicacion()");
    // Junto al botón que se tocó y, si el mapa falló, debajo de él (V2-098).
    expect(fuente).toContain("{!avisoDebajo ? avisoUbicacion : null}");
    expect(fuente).toContain("{avisoDebajo ? avisoUbicacion : null}");
  });

  it("también si la rechaza en ese momento: con el mapa caído no hay píldora que lo diga", () => {
    const fuente = leer("./mapa/MapaReportes.tsx");
    expect(fuente).toMatch(/solicitar\(\);\n\s*setAyudaBloqueo\(true\);/);
    expect(fuente).toContain('ayudaBloqueo && estadoUbicacion === "denegada" && (!posicionUsuario || ultimaConocida)');
  });

  it("con una última ubicación conocida, el botón centra en ella y además la vuelve a pedir (V2-139)", () => {
    const f = leer("./mapa/MapaReportes.tsx");
    const boton = f.slice(f.indexOf("const ubicarme = () => {"), f.indexOf("const problemaUbicacion"));
    expect(boton).toMatch(/irAMi\(posicionUsuario\);[^}]*if \(!ultimaConocida\) return;\s*\}\s*pendiente\.current = true;\s*solicitar\(\);/);
    // La vieja no cuenta como respuesta a ese pedido, y la ayuda no queda esperando para salir sola.
    expect(f).toMatch(/if \(!posicionUsuario \|\| ultimaConocida\) return;[^}]*setAyudaBloqueo\(false\);/);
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

  it("también los ofrece si el reporte falla por la red o el servidor, no solo por la espera", () => {
    const desdeFallo = fuente.slice(fuente.indexOf("if (!resultado.ok)"));
    const fallo = desdeFallo.slice(0, desdeFallo.indexOf("const { reporte } = resultado"));
    // Los dos bloques (con letra grande y con letra normal) cuelgan directo de la pantalla, sin condición: una
    // dentro de `{x ? (` llevaría más sangría. El de abajo va cuando el condicional del límite ya cerró.
    const bloques = fallo.match(/\n {10}<section\n[\s\S]*?\n {10}<\/section>/g) ?? [];
    expect(bloques).toHaveLength(2);
    for (const b of bloques) expect(b).toMatch(/\n {12}<LlamarEmergencia \/>/);
    expect(fallo).toMatch(/\{esLimite \? \([\s\S]*?\) : null\}[\s\S]*<section/);
  });

  it("no dice que la foto y el texto siguen guardados si no hay nada", () => {
    expect(fuente).toContain('archivo !== null || descripcion.trim() !== ""');
  });
});

describe("Accesibilidad, confirmaciones y honestidad (grupos C y D de QA)", () => {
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
    // La página no salta si el comienzo del paso ya se ve; si quedó más arriba, sube hasta él.
    expect(f).toMatch(
      /nuevo\?\.focus\(\{ preventScroll: true \}\);[\s\S]{0,200}nuevo\?\.firstElementChild\?\.scrollIntoView\(\{ block: "nearest" \}\);/,
    );
    expect(leer("../app/globals.css")).toContain(
      "#paso-reporte > :first-child {\n  scroll-margin-top: calc(env(safe-area-inset-top, 0px) + 1rem);",
    );
  });

  it("las acciones que no se deshacen piden confirmación (V1-012)", () => {
    const panel = leer("./circulo/PanelCirculo.tsx");
    expect(panel).toContain('etiqueta="Quitar del círculo"');
    expect(panel).toContain('etiqueta="Vaciar mi círculo"');
    expect(leer("./circulo/VincularCirculo.tsx")).toContain('etiqueta="Dejar de compartir"');
    expect(panel).toContain("contactos.length > 0");
  });

  it("el texto de las categorías y la barra no desbordan a 200 % de letra (V1-026)", () => {
    expect(leer("./reportar/FlujoReporte.tsx")).toContain("[overflow-wrap:break-word]");
    expect(leer("./navegacion/BarraPestanas.tsx")).toContain("min(0.75rem,3.4vw)");
  });

  it("/reportar?categoria=sismo_sentido cae a elegir categoría (V1-022)", () => {
    expect(leer("./reportar/FlujoReporte.tsx")).toContain('preseleccion !== "sismo_sentido"');
  });

  it("el mapa vacío explica qué se ve y distingue «Todo» de una categoría (V1-033)", () => {
    const f = leer("./mapa/MapaReportes.tsx");
    expect(f).toContain("textoSinAvisos({");
    expect(f).toContain("conCategoria: filtro !== null");
    expect(leer("../lib/mapa/textos.ts")).toContain("Todavía no hay avisos de vecinos");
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
    // El tamaño grande de `Boton` pone el gris legible (boton.test.ts); aquí, que publicar lo use.
    expect(leer("./reportar/FlujoReporte.tsx")).toMatch(
      /disabled=\{!listoParaEnviar && !porComprobar && !yaSalio\}\s+onClick=\{publicar\}\s+inmediato\s+tamano="grande"/,
    );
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
    expect(leer("./mapa/MapaLeaflet.tsx")).toContain("area-toque-contacto");
    expect(leer("./mapa/MapaMapLibre.tsx")).toContain("area-toque-contacto");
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

  it("si un aviso no se pudo confirmar, el lector de pantalla lo dice cada vez (V2-076)", () => {
    const f = leer("./reportes/HojaDetalle.tsx");
    expect(f).toMatch(/\{rechazoCorroboracion \? \(\s*<div role="alert"/);
    expect(f).toMatch(/setRechazoCorroboracion\(null\);\s*const veredicto = await corroborar/);
  });

  it("sin GPS, Reportar dice cómo activarlo (V1-034)", () => {
    const f = leer("./reportar/FlujoReporte.tsx");
    expect(f).toContain("${pasos} Luego toca «Reintentar GPS».");
    // Una sola vez: con la demo apagada salía arriba y abajo de «Reintentar GPS».
    expect(f.match(/Sin tu ubicación no se puede publicar el aviso/g)).toHaveLength(1);
    expect(f).toMatch(/estadoGps === "error"\s+\? `Revisa[^`]*`\s+: "Activa la ubicación/);
  });

  it("los errores de vincular y el enlace caducado se anuncian una sola vez", () => {
    const f = leer("./circulo/VincularCirculo.tsx");
    const avisos = [...f.matchAll(/(<div [^>]*role="alert"[^>]*>\s*)?<Aviso[^>]*>\s*\{(error|aviso)(?:\.texto)?\}/g)];
    expect(avisos.map((m) => m[2])).toEqual(["error", "error", "error", "aviso"]);
    for (const m of avisos) expect(m[1]).toBeDefined();
    // Si `Aviso` llevara su propio rol, se leerían dos veces.
    expect(leer("./ui/primitivos.tsx")).not.toMatch(/role="(alert|status)"/);
  });

  it("el alias de quien recibe tu ubicación no se corta", () => {
    const linea = leer("./circulo/VincularCirculo.tsx").split("\n").find((l) => l.includes("{o.aliasObservador}</p>"));
    expect(linea).toContain("[overflow-wrap:anywhere]");
    expect(linea).not.toMatch(/truncate|line-clamp|whitespace-nowrap/);
  });
});

describe("Tanda 1 de la segunda vuelta de QA (v2)", () => {
  it("«Borrar mi cuenta» borra todo lo que la app guardó en el teléfono (V2-001)", () => {
    const f = leer("./cuenta/BorrarCuenta.tsx");
    expect(f).toContain("borrarTodo: (conservar) => borrarDatosLocales(undefined, conservar)");
    expect(leer("./proveedores/AppProvider.tsx")).toContain("debeCrearIdentidad(pathname, idCuenta)");
  });

  it("cambiar de pantalla no vuelve a derivar la identidad ni a pedir los avisos", () => {
    const f = leer("./proveedores/AppProvider.tsx");
    expect(f).toContain("[crear, idCuenta, status]");
    // Miran la ruta dos consultas: la lista, solo con un envío en duda (V2-210), y el consentimiento, solo hasta
    // saber la respuesta.
    expect(f.match(/\[[^\]\n]*\bpathname\b[^\]\n]*\]\)/g)).toEqual([
      "[direccion, pathname, recargar])",
      "[idCuenta, identidad, pathname, registro])",
    ]);
    expect(f).toMatch(
      /const nueva = mirarPorLaDuda\(pathname, mirada\.current, Date\.now\(\)\);\s*if \(!nueva\) return;\s*mirada\.current = nueva;\s*void recargar\(\);/,
    );
    expect(f).toMatch(/if \(consentimientoDe\.current === identidad\.direccion\) return;[\s\S]*?if \(vigente && r\.ok\) \{\s*consentimientoDe\.current = identidad\.direccion;/);
    expect(f).not.toMatch(/setIdentidad\((?!\(previa\) => conservarIdentidad)/);
  });

  it("al abrir y cerrar el editor de estilos el foco no se pierde", () => {
    const f = leer("./cuenta/EditorEstilo.tsx");
    expect(f).toMatch(/botonesEditar\.current\.get\([^)]*\) \?\? botonCrear\.current\)\?\.focus\(\)/);
    // Con mouse el foco va al primer campo; en un teléfono, al título, para no abrir el teclado.
    expect(f).toMatch(/pointer: fine[\s\S]*?conMouse \? document\.getElementById\(idNombre\) : titulo\.current\)\?\.focus\(\)/);
  });

  it("al borrar la cuenta se vacía el Círculo en memoria: si no, un latido lo volvía a guardar", () => {
    expect(leer("./cuenta/BorrarCuenta.tsx")).toMatch(/terminarBorrado\(\{\s*revocarVinculos: revocarTodo,\s*vaciarCirculo,/);
    const vaciar = leer("./proveedores/CirculoProvider.tsx").match(
      /const vaciarCirculo = useCallback\([\s\S]*?\n {2}\}, \[dueno\]\);/,
    )?.[0];
    for (const parte of ["setContactos([])", "setOtorgamientos([])", "otorgamientosRef.current = []"]) {
      expect(vaciar).toContain(parte);
    }
  });

  it("Cuenta y la descarga leen lo que queda en el teléfono, no lo que había al abrir", () => {
    const f = leer("./cuenta/PanelCuenta.tsx");
    expect(f).toMatch(/const quedan = leerDelTelefono\(\);[\s\S]*?archivoDeMisDatos\([\s\S]*?quedan,\s*\);/);
    expect(f).toContain("alFallar={() => setDelTelefono(leerDelTelefono())}");
    expect(leer("./cuenta/BorrarCuenta.tsx")).toMatch(/setAviso\(\{ ok: false, texto: problema \}\);\s*alFallar\?\.\(\);/);
    // Con avisos de antes a la vista, «no has publicado nada» a secas se contradice.
    expect(f).toContain('"Todavía no has publicado nada en la red de vecinos."');
  });

  it("el reinicio de demostración solo sale con datos de demostración (V2-002)", () => {
    expect(leer("./cuenta/PanelCuenta.tsx")).toContain("registro.puedeReiniciarDemo && CONFIG.datosDemo");
  });

  it("el recuadro del mapa dice «Cargando mapa…» hasta el primer dibujo (V2-003)", () => {
    expect(leer("./mapa/mapcn/mapa.tsx")).toContain("!(cargado && estiloListo)");
  });

  it("el mapa ligero tiene + y − y atribución de área de toque (V2-004)", () => {
    expect(leer("./mapa/MapaLeaflet.tsx")).toContain("<ZoomControl");
    expect(leer("../app/globals.css")).toContain("min-height: 44px");
  });

  it("las tarjetas de estilo y el encabezado no ensanchan la pantalla a 200 % (V2-005)", () => {
    expect(leer("./cuenta/SelectorEstilos.tsx")).toContain("minmax(min(100%,8.5rem),1fr)");
    expect(leer("./ui/Encabezado.tsx")).toContain("flex-wrap");
  });

  it("sin sismos del IGP, el mapa vacío no los promete ni dice «Fuente sin responder» (V2-006)", () => {
    const f = leer("./mapa/MapaReportes.tsx");
    expect(f).toContain("sismos.sismos.length > 0 ? (\n                      <span className=\"text-xs text-ambar\">{IGP_SIN_RESPUESTA}</span>");
    expect(f).not.toContain("Fuente sin responder");
  });

  it("el número y el código del reporte guardado van plegados (V2-007)", () => {
    const f = leer("./reportar/FlujoReporte.tsx");
    expect(f).toContain("Datos del registro");
    expect(f).not.toContain(">Comprobante<");
  });
});

describe("Cuarta vuelta de QA (V1-041 a V1-044)", () => {
  it("el aviso de un contacto sin teléfono no muestra un «Llamar» vacío (V1-041)", () => {
    const f = leer("./circulo/PanelCirculo.tsx");
    expect(f).toContain('aviso.contactoTelefono !== ""');
    expect(f).toContain("avísale por otro medio");
  });

  it("el marcador de un contacto tiene nombre accesible en el mapa ligero (V1-042)", () => {
    const f = leer("./mapa/MapaLeaflet.tsx");
    expect(f).toContain("title={nombreEnElMapa(contacto)}");
  });

  it("«Borrar mi cuenta» no pierde el foco y avisa con role=alert (V1-043)", () => {
    const f = leer("./cuenta/BorrarCuenta.tsx");
    expect(f).toContain("botonCancelar.current?.focus()");
    expect(f).toContain("botonOrigen.current?.focus()");
    expect(f).toContain('<div role="alert">');
  });

  it("el chip de sismos cabe en la fila de filtros y conserva su nombre completo (V1-044)", () => {
    const f = leer("./mapa/MapaReportes.tsx");
    expect(f).toContain('c.id === "sismo_sentido" ? "Sismos" : nombreCorto(c)');
    expect(f).toContain("Sismos sentidos por vecinos");
    // La lista del IGP no se llama igual que el filtro, ni a la vista ni para el lector de pantalla (ADR-167).
    expect(f).toContain('{ valor: "sismos", texto: "Sismos IGP", cuenta: sismos.sismos.length || undefined },');
    expect(f).toMatch(/etiqueta="Qué lista ver"[\s\S]{0,500}\*:min-w-min \*:flex-1 \*:whitespace-nowrap"/);
  });
});

describe("Restos de la tanda 1 de v2 (V2-004, 009 a 013, 015, 019, 020)", () => {
  it("el marcador de un aviso en el mapa ligero tiene 44 px de área de toque (V2-004)", () => {
    expect(leer("./mapa/MapaLeaflet.tsx")).toContain("iconSize: [44, 44]");
  });

  it("/circulo no se indexa (V2-019)", () => {
    expect(leer("../app/circulo/page.tsx")).toContain("robots: { index: false, follow: false }");
  });

  it("la tarjeta de fallo del mapa se quita si el mapa termina de cargar (V2-020)", () => {
    expect(leer("./mapa/MapaReportes.tsx")).toContain("alListoMapa");
    expect(leer("./mapa/mapcn/mapa.tsx")).toContain("alListo.current?.()");
  });

  it("la tarjeta de fallo deja libres los botones +/− (V2-011)", () => {
    expect(leer("./mapa/MapaReportes.tsx")).toContain("ml-3 mr-16");
  });

  it("el enlace de tráfico sigue al distrito buscado en el mapa (V2-012)", () => {
    expect(leer("./mapa/BotonTrafico.tsx")).toContain("centroBuscado ??");
    // Y al volver a «Mi ubicación» deja de ser el buscado (V2-108): sale de la misma referencia que ordena la lista.
    expect(leer("./mapa/MapaReportes.tsx")).toContain('referencia?.de === "distrito" ? coordenadaDeDistrito(');
  });

  it("el aviso de notificaciones bloqueadas es informativo, no una alarma (V2-009)", () => {
    const f = leer("./circulo/PanelCirculo.tsx");
    expect(f).toMatch(/permiso === "denied" \? \(\s*<Aviso tono="info"/);
  });

  it("los nombres de los mapas base no llevan el nombre en inglés (V2-013)", () => {
    const f = leer("./cuenta/EditorEstilo.tsx");
    for (const ingles of ["(Dark)", "(Liberty)", "(Positron)", "(Bright)", "(Fiord)"]) {
      expect(f).not.toContain(ingles);
    }
  });

  it("cada tarjeta de estilo se llama solo por su nombre (V2-015)", () => {
    expect(leer("./cuenta/SelectorEstilos.tsx")).toContain("aria-label={e.nombre}");
  });
});

describe("Últimos leves de la v2 (V2-010, 013, 014, 017)", () => {
  it("con el canal apagado, el Círculo lo dice antes de generar y no deja generar (V2-010)", () => {
    const f = leer("./circulo/VincularCirculo.tsx");
    expect(f).toContain("consultarCanal()");
    expect(f).toContain("ocupado || canalApagado");
    expect(f).toContain("motivo-sin-canal");
    expect(leer("../lib/circulo-transporte.ts")).toContain("export async function consultarCanal");
  });

  it("hay un enlace «Ir a la lista de avisos» antes del mapa y la región dice dónde está la lista (V2-014)", () => {
    const f = leer("./mapa/MapaReportes.tsx");
    expect(f).toContain("Ir a la lista de avisos");
    expect(f).toContain('id="lista-avisos"');
    expect(f).toContain("Los avisos también están en la lista");
  });

  it("los filtros van en una sola fila, también en pantallas bajas (V2-017, ADR-154)", () => {
    const f = leer("./mapa/MapaReportes.tsx");
    expect(f).toContain('className="flex shrink-0 items-start gap-2 px-3 py-3 @max-[14rem]:flex-col [@media(max-height:500px)]:@min-[14rem]:py-2"');
  });

  it("«Ubicación aproximada» se esconde por el alto del mapa, no por el de la pantalla (V2-205)", () => {
    const f = leer("./mapa/MapaReportes.tsx");
    expect(f).toContain("chip-ubicacion [@media(orientation:portrait)]:[@container(max-height:8.75rem)]:sr-only");
    // Sin esto el recuadro solo mide su ancho y la regla del alto no corre.
    expect(f).toContain('<div className="[container-type:size] pointer-events-none absolute inset-0');
  });

  it("el mapa y el buscador hablan español (V2-013)", () => {
    const m = leer("./mapa/mapcn/mapa.tsx");
    expect(m).toContain('"Map.Title": "Mapa de avisos"');
    expect(m).toContain('"NavigationControl.ZoomIn"');
    expect(leer("./mapa/BuscarDistrito.tsx")).toContain("Cerrar la lista de distritos");
  });
});

describe("Cortar el compartir no pasa inadvertido (integración)", () => {
  it("el consentimiento y la confirmación dicen que la otra persona se entera", () => {
    const f = leer("./circulo/VincularCirculo.tsx");
    expect(f).not.toMatch(/sin\s+avisar/);
    // El texto sale de cada cuánto consulta quien mira (VS-93): si la consulta se espacia, la promesa cambia.
    expect(f.replace(/\s+/g, " ")).toContain("esa persona lo verá en menos de medio minuto con la app abierta, o al abrirla");
    expect(INTERVALO_SIMULACION_MS).toBeLessThan(30_000);
    expect(leer("./circulo/PanelCirculo.tsx")).toContain("lo ves en menos de medio minuto con la app abierta, o al abrirla");
    expect(f).toContain("tu último punto puede verse");
    expect(f).toContain("pregunta={preguntaDeCorte(o.aliasObservador, envioDe(o))}");
  });

  it("ningún texto de la app promete cortar «sin avisar»", () => {
    const raiz = fileURLToPath(new URL("..", import.meta.url));
    const archivos = (dir: string): string[] =>
      readdirSync(dir).flatMap((nombre) => {
        const ruta = join(dir, nombre);
        if (statSync(ruta).isDirectory()) return nombre === "node_modules" ? [] : archivos(ruta);
        return /\.(tsx?|json)$/.test(nombre) && !/\.test\./.test(nombre) ? [ruta] : [];
      });
    expect(archivos(raiz).filter((r) => /sin\s+avisar/.test(readFileSync(r, "utf8")))).toEqual([]);
  });
});

describe("Capa de carga y atribución del mapa completo (V2-018, V2-021)", () => {
  it("si el mapa falla, la capa de carga calla y los controles no se ofrecen", () => {
    const f = leer("./mapa/mapcn/mapa.tsx");
    expect(f).toContain("role={fallido ? undefined");
    expect(f).toContain("inert={!(cargado && estiloListo) || undefined}");
  });

  it("los enlaces de atribución de MapLibre miden 44 px (V2-018)", () => {
    expect(leer("../app/globals.css")).toMatch(/maplibregl-ctrl-attrib-inner a \{[^}]*min-height: 44px/s);
  });
});

describe("Controles del mapa con poco alto (V2-022)", () => {
  it("van donde dice `repartir`, que cuenta con el sitio del botón de ubicación", () => {
    const f = leer("./mapa/mapcn/mapa.tsx");
    expect(f).toContain("style={en(reparto.zoom)}");
    expect(f).toContain("style={en(reparto.brujula)}");
    expect(f).toContain("({ right: derecha, bottom: abajo })");
    // 0,75 rem y 2,25 rem en `controles.ts`, con sus 44 px.
    expect(leer("./mapa/MapaReportes.tsx")).toContain("toque absolute bottom-9 right-3");
    expect(leer("./mapa/MapaMapLibre.tsx")).toContain("<ControlesMapa filtros={filtros} />");
    expect(leer("../app/globals.css")).toMatch(/@media \(max-width: 14rem\) \{\s*\.recuadro-mapa button\.chip-ubicacion \{\s*display: none;/);
  });

  it("de pie, el recuadro crece con la letra: los filtros no tapan los controles (V2-087)", () => {
    const f = leer("./mapa/MapaReportes.tsx");
    expect(f).toContain("[@media(min-height:501px)]:min-h-[calc(3.875rem+2*max(44px,1rem+18px)+96px)]");
    // Lo que suma: filtros (márgenes 0,75 + 0,375 rem y dos filas), 8 px, los controles, 0,5 rem, el botón y su 2,25 rem.
    expect(0.75 + 0.375 + 0.5 + 2.25).toBe(3.875);
    expect(8 + 44 + 44).toBe(96);
  });

  it("si la letra o la fecha cambian con el mapa abierto, los controles se recolocan", () => {
    const f = leer("./mapa/observarReparto.ts");
    // Los márgenes de los filtros van en rem: con otra letra cambian de alto.
    expect(f).toContain("for (const e of [contenedor, filtros, fecha]) observador.observe(e);");
    expect(f).toContain("return () => observador.disconnect();");
  });
});

describe("Letra al 200 % en el mapa y el detalle (V2-028, V2-029)", () => {
  it("la cabecera del detalle deja bajar el nombre y la zona; si va en un renglón, el nombre entero sale abajo", () => {
    const f = leer("./reportes/HojaDetalle.tsx");
    // Solo se corta donde la ficha se abre entera o va apretada, que es donde sale `nombreYDonde` (V2-133).
    expect(f).toContain(
      '<p className="break-words text-sm font-semibold text-texto apretado:truncate ficha-entera:truncate">',
    );
    expect(f).not.toMatch(/ truncate[^"]*text-(sm|xs)[^"]*">\s*\{(categoria\.nombre|reporte\.zonaNombre)/);
  });

  it("«Datos del registro» deja bajar la pastilla «Simulado» de renglón en vez de salirse del recuadro", () => {
    const f = leer("./reportes/HojaDetalle.tsx");
    expect(f).toMatch(/<summary className="toque flex cursor-pointer flex-wrap [^"]*justify-between/);
  });

  it("el chip de ubicación no llega al botón de ubicación: tiene ancho máximo y puede bajar de renglón", () => {
    const f = leer("./mapa/MapaReportes.tsx");
    // Con el mapa bajo los controles van en fila encima del botón de ubicación: el chip termina antes
    // de esa fila (márgenes de 0,75 rem a cada lado, ancho de los tres botones y su hueco) y no tapa el «+» (V2-037).
    expect(f).toContain("max-w-[calc(100%-1rem-136px)]");
    expect(f).not.toContain("max-w-[calc(100%-4.75rem)]");
    // Con letra grande el relleno lateral se encoge (14 px con letra normal, 8 px al 200 %) para que
    // «bloqueada» no toque el borde; si aun así no cabe, la palabra se parte en vez de salirse (V2-039).
    expect(f).toContain("px-[clamp(8px,calc(20px-0.375rem),14px)]");
    expect(f).toContain("wrap-anywhere");
    // Radio de media altura mínima (44 px): píldora con un renglón y, con dos, sin curva que pise las letras.
    expect(f).toMatch(/chip-ubicacion toque [^"]*rounded-\[22px\]/);
    expect(f).toContain("leading-tight");
  });
});

describe("QA de la integración a006af1 (V2-040 a V2-044)", () => {
  it("un aviso breve sustituye al anterior: el viejo no reaparece al cerrar el nuevo (V2-040)", () => {
    expect(leer("./ui/AvisosBreves.tsx")).toContain('add({ id: "aviso-breve", title: texto })');
  });

  it("los chips de categoría dicen cuál está activo, también «Todo» (V2-041)", () => {
    const f = leer("./mapa/MapaReportes.tsx");
    // `aria-pressed` lo pone GrupoChips en cada opción (`ui/controles.test.ts` lo comprueba al dibujarlo).
    expect(f).toContain('{ valor: "todo", texto: "Todo", cuenta: conteo(totales.todo) }');
    expect(f).toContain('valor={filtro ?? "todo"}');
    expect(f).toContain("alQuitar={() => setFiltro(null)}");
  });

  it("con letra al 200 % los datos bajan de renglón y los botones tienen relleno (V2-042)", () => {
    expect(leer("./ui/primitivos.tsx")).toMatch(/flex flex-wrap items-baseline[\s\S]*basis-\[min-content\]/);
    // El relleno lo da `Boton` y `FilaBotones` los baja de renglón.
    expect(leer("./reportar/FlujoReporte.tsx")).toMatch(
      /<FilaBotones>\s*<BotonEnlace href=\{rutaDeAviso\(reporte\.id\)\} variante="secundario">\s*Ver en el mapa/,
    );
    expect(clasesDeBoton("secundario")).toMatch(/text-center.*px-\[max\(16px,0\.75rem\)\]/);
  });

  it("sin Google, los textos no hablan de despliegues ni prometen entrar con Google (V2-043, V2-044)", () => {
    for (const ruta of ["./cuenta/AccesoGoogle.tsx", "./circulo/PanelCirculo.tsx"]) {
      expect(leer(ruta)).not.toMatch(/este despliegue|puerta de\s+entrada/);
    }
    expect(leer("../app/page.tsx")).not.toContain("Entras con Google");
    expect(leer("./inicio/NotaAcceso.tsx")).toContain("if (!useGoogleDisponible()) return null;");
  });

  it("Inicio y Mapa explican igual que no hay sismos (V2-044)", () => {
    expect(leer("./inicio/UltimoSismo.tsx")).toContain("textoSinSismos(");
    expect(leer("./mapa/MapaReportes.tsx")).toContain("textoSinSismos(sismos)");
    expect(textoSinSismos({ noDisponible: true, degradado: true })).toContain("aún no están disponibles");
    expect(textoSinSismos({ noDisponible: false, degradado: true })).toContain("no responde");
    expect(textoSinSismos({ noDisponible: false, degradado: false })).toContain("no tiene sismos recientes");
  });
});

describe("QA sobre la integración del 24 de diciembre", () => {
  it("«No pudimos abrir este aviso»: los botones bajan de renglón y no promete un mapa (V2-046)", () => {
    const f = leer("./reportes/HojaDetalleBajoDemanda.tsx");
    // `FilaBotones` baja de renglón el botón que no cabe.
    expect(f).toMatch(/<FilaBotones>[\s\S]*Cerrar[\s\S]*<BotonReintento[\s\S]*<\/FilaBotones>/);
    expect(leer("./ui/Boton.tsx")).toContain("flex flex-wrap gap-2 *:flex-auto");
    expect(f).not.toContain("El mapa y la lista siguen aquí");
  });

  it("«No pudimos cargar el mapa» va debajo de los filtros y el recuadro crece para que quepa (V2-047)", () => {
    const f = leer("./mapa/MapaReportes.tsx");
    const tarjeta = f.match(/function TarjetaFalloMapa[\s\S]*?\n\}\n/)?.[0] ?? "";
    expect(tarjeta).toContain("data-fallo-mapa");
    expect(tarjeta).toContain("mt-[calc(44px+2rem)]");
    expect(tarjeta).not.toContain("absolute");
    expect(f).toContain("recuadro-mapa relative");
    // El chip de ubicación tapaba «Reintentar»: se oculta, y el botón redondo hace lo mismo.
    expect(f).toContain('className="chip-ubicacion ');
    expect(f.match(/onClick=\{ubicarme\}/g)).toHaveLength(2);
    expect(leer("../app/globals.css")).toMatch(/^\.recuadro-mapa:has\(\[data-fallo-mapa\]\) \.chip-ubicacion \{\s*display: none;/m);
    expect(leer("../app/globals.css")).toMatch(/^\.recuadro-mapa:has\(\[data-fallo-mapa\]\) \{[^}]*height: auto;/m);
  });

  it("el chip de ubicación sube solo en pantallas angostas, no con letra grande (V2-060)", () => {
    expect(leer("./mapa/MapaReportes.tsx")).toContain("max-[359px]:after:basis-[96px]");
    expect(leer("../app/globals.css")).toMatch(
      /@media \(max-width: 319px\), \(max-width: 10\.9375rem\) \{\s*\.recuadro-mapa \.chip-ubicacion \{\s*display: none;/,
    );
  });

  it("si tras borrar no se pudo cerrar la sesión, se vuelve a preguntar por los Términos (V2-049)", () => {
    const f = leer("./proveedores/AppProvider.tsx");
    expect(f).toMatch(/setAceptado\(null\);[^;]*consentimientoDe\.current = null;\s*await recargar\(\);/);
  });

  it("la tarjeta de sismo no lleva doble margen y sus filas bajan de renglón (V2-050)", () => {
    const f = leer("./sismos/ListaSismos.tsx");
    expect(f).toContain('<Tarjeta relleno="ninguno" className="overflow-hidden">');
    expect(f).toContain("flex flex-wrap items-baseline");
    expect(f).toContain("flex flex-wrap items-center gap-x-2.5");
  });

  it("«Llamar» y «Cómo llegar» van centrados aunque ocupen dos líneas (V2-051)", () => {
    const f = leer("./emergencia/HospitalesCercanos.tsx");
    expect(f.match(/<FilaBotones[^>]*>[\s\S]*?<\/FilaBotones>/)?.[0].match(/<BotonEnlace/g)).toHaveLength(2);
    expect(leer("./ui/Boton.tsx")).toContain("items-center justify-center text-center");
  });

  it("textos: «donde está» sin tilde y sin prometer sismos donde no hay (V2-052, V2-044)", () => {
    expect(leer("./circulo/PanelCirculo.tsx")).toContain("los avisos cerca de esa persona.");
    expect(leer("../app/page.tsx")).toContain('CONFIG.haySismos ? "Avisos y sismos cerca" : "Avisos cerca"');
  });

  it("un celular en horizontal conserva la barra de abajo, y todo lo que depende de ella cambia a la vez (V2-062)", () => {
    expect(leer("../app/globals.css")).toContain(
      "@custom-variant lateral (@media (min-width: 48rem) and (min-height: 30rem), @media (min-width: 64rem));",
    );
    expect(leer("./navegacion/BarraPestanas.tsx")).not.toMatch(/\bmd:/);
    expect(leer("../app/layout.tsx")).toContain('className="overflow-x-clip lateral:pl-60"');
    expect(leer("../app/layout.tsx")).not.toMatch(/\bmd:(pl|pb|mt)-/);
    for (const p of ["../app/page.tsx", "../app/landing/page.tsx"]) expect(leer(p), p).toContain(" lateral:hidden");
    expect(leer("./ui/AvisosBreves.tsx")).toContain("lateral:left-64");
  });

  it("el filtro elegido lleva un visto y no va en azul: «info» queda para lo pendiente (C9, ADR-128)", () => {
    const f = leer("./mapa/MapaReportes.tsx");
    // Los dos grupos que van sobre el mapa; el visto lo dibuja GrupoChips (`ui/controles.test.ts`).
    expect(f.match(/\n +visto\n +desplaza\n/g)).toHaveLength(1);
    expect(f.match(/\n +desplaza\n/g)).toHaveLength(1);
    expect(leer("./mapa/FiltroFecha.tsx")).toMatch(/alQuitar=\{cerrar\}\n +visto\n/);
    for (const grupo of f.match(/<GrupoChips[\s\S]*?\n +\/>/g) ?? []) expect(grupo).not.toContain("tono=");
    expect(leer("./inicio/UltimoSismo.tsx")).not.toContain("text-info");
    expect(leer("./circulo/PanelCirculo.tsx")).not.toContain("border-info/40");
    expect(leer("./arquitectura/PanelArquitectura.tsx").match(/text-info/g)).toHaveLength(1);
  });

  it("girar la tablet a mitad de «Reportar este aviso» no borra lo escrito", () => {
    const f = leer("./reportes/ReportarAviso.tsx");
    expect(f).toContain("useState(previo?.detalle ?? \"\")");
    expect(f).toContain("borrador = { idReporte, motivo, detalle }");
    // Si se cierra mientras se envía, lo ya enviado no vuelve a salir como pendiente.
    expect(f).toMatch(/await denunciar\([\s\S]*?if \(resultado\.ok\) \{[\s\S]*?borrador = null;\s*setAbierto\(false\);/);
  });

  it("tras la denuncia que oculta el aviso, la ficha sigue abierta y lo dice (V2-082)", () => {
    const denunciar = leer("./proveedores/AppProvider.tsx").match(/const denunciar = useCallback[\s\S]*?\n  \);/)?.[0] ?? "";
    expect(denunciar).toContain("if (resultado.oculto) cambiar(identidad, (previos) => previos.filter((r) => r.id !== idReporte));");
    // La lista solo se toca por `leer` y `cambiar`: así una lectura vieja no deshace nada (`lib/orden-lecturas`).
    expect(leer("./proveedores/AppProvider.tsx").match(/\bsetBase\(/g)).toHaveLength(2);
    expect(leer("./proveedores/AppProvider.tsx").match(/registro\.listarReportes\(/g)).toHaveLength(1);
    expect(denunciar).toContain("Registramos tu denuncia. El aviso dejó de mostrarse");
    // Ni cuántas denuncias hubo ni de quién.
    expect(denunciar.match(/mensaje:[^\n]*|\? "[^"]*"|: "[^"]*"/g)?.join(" ")).not.toMatch(/tres|tercera|otros|vecinos/i);
    const mapa = leer("./mapa/MapaReportes.tsx");
    expect(mapa).toContain("if (vivo && vivo !== copia) setCopia(vivo);");
    expect(mapa).toContain("vivo ?? (copia?.id === seleccionado ? copia : null)");
  });

  it("al desaparecer el botón tocado, el foco va al mensaje de la denuncia y al mapa (V2-083, V2-084)", () => {
    const f = leer("./reportes/ReportarAviso.tsx");
    expect(f).toContain("<div ref={mensaje} tabIndex={-1}");
    // Si falla mientras se escribe el detalle, el teclado no se cierra.
    expect(f).toContain('if (!activo?.matches("textarea")) caja.focus({ preventScroll: true });');
    // Ni se le quita a quien ya está en otra parte.
    expect(f).toContain("if (activo && !activo.contains(caja) && !caja.parentElement?.contains(activo)) return;");
    const mapa = leer("./mapa/MapaReportes.tsx");
    expect(mapa).toMatch(/const abrirMapaCompleto = \(\) => \{[^}]*recuadro\.current\?\.focus\(\{ preventScroll: true \}\);/);
    expect(mapa).toMatch(/ref=\{recuadro\}\s*tabIndex=\{-1\}\s*role="region"/);
  });

  it("en el panel de escritorio, otra lista u otro filtro empiezan arriba", () => {
    const f = leer("./mapa/MapaReportes.tsx");
    expect(f).toMatch(/cajaLista\.current\?\.scrollTo\(0, 0\);\s*\}, \[queLista\]\);/);
    expect(f).toContain("const queLista = `${filtro}-${lista}-${rango}-${claveDeOrden(desde)}`;");
    expect(f).toMatch(/ref=\{cajaLista\}\s+layoutScroll\s+className="lg:relative /);
  });

  it("en el mapa ligero arrastrar y acercar cuentan como mover el mapa; un vuelo de la pantalla, no", () => {
    const f = leer("./mapa/MapaLeaflet.tsx");
    expect(f).toMatch(/dragend: \(\) => \{[^}]*\{[^}]*\}, map\.getZoom\(\), true\);/);
    expect(f).toMatch(/zoomend: \(\) => \{[\s\S]*if \(llegoAlDestino\([^;]*\) return;[\s\S]*map\.getZoom\(\), true\);\s*\},\s*\}\);/);
  });

  it("si un borrado termina con otro aviso abierto, no lo cierra", () => {
    expect(leer("./mapa/MapaReportes.tsx")).toContain("actual === detalle?.id ? null : actual");
    expect(leer("./cuenta/PanelCuenta.tsx")).toContain("onCerrar={() => ficha.cerrar(ficha.id)}");
    expect(leer("./cuenta/useFichaEnHistorial.ts")).toContain("if (actual.current === cual) poner(null);");
  });

  it("sin la etiqueta, el botón redondo sigue diciendo que la ubicación está bloqueada (V2-065)", () => {
    expect(leer("./mapa/MapaReportes.tsx")).toMatch(
      /estadoUbicacion === "denegada"\s*\? "Mostrar mi ubicación\. Está bloqueada"/,
    );
  });

  it("«Ver tu respuesta» sale solo cuando ya hay una (V2-064)", () => {
    const f = leer("./sismos/ListaSismos.tsx");
    expect(f).toMatch(/\{mapa\.totalRespuestas > 0 \? \([\s\S]*?"Ver"\} tu respuesta/);
    expect(f).not.toContain("Todavía no respondiste cómo");
  });

  it("en 192 px Inicio no se desborda y las cinco pestañas caben (V2-063)", () => {
    expect(leer("../app/page.tsx")).toContain("flex flex-wrap items-center justify-between");
    // Todas las pestañas, también «Reportar», salen del mismo enlace.
    expect(leer("./navegacion/BarraPestanas.tsx").match(/<Link\b/g)).toHaveLength(1);
    expect(leer("./navegacion/BarraPestanas.tsx")).toContain("toque max-[14rem]:min-w-0!");
  });

  it("en horizontal, el icono del 404 y el del error no quedan pegados arriba (V2-061)", () => {
    for (const p of ["../app/not-found.tsx", "../app/error.tsx"])
      expect(leer(p), p).toMatch(/min-h-\[70dvh\] [^"]*\bpy-8\b/);
  });

  it("el primer toque en «Ver mi ubicación» lleva el mapa a la persona cuando llega su posición", () => {
    const f = leer("./mapa/MapaReportes.tsx");
    const ubicarme = f.match(/const ubicarme = [\s\S]*?\n  \};\n/)?.[0] ?? "";
    // El detalle se cierra en los dos casos: con la posición ya conocida y al pedirla.
    expect(ubicarme.indexOf("setSeleccionado(null)")).toBeLessThan(ubicarme.indexOf("if (posicionUsuario)"));
    expect(ubicarme).toMatch(/pendiente\.current = true;\s*solicitar\(\);/);
    expect(f).toMatch(/if \(!pendiente\.current\) return;\s*pendiente\.current = false;[\s\S]{0,100}irAMi\(posicionUsuario\)/);
    // Lo cancela lo que la persona hace después, no un vuelo de la propia pantalla.
    expect(f).toContain("if (porUsuario === true) pendiente.current = false;");
    expect(f).toMatch(/const irADistrito = [^\n]*\n\s*pendiente\.current = false;/);
    expect(f).toMatch(/const abrirAviso = [^\n]*\n\s*pendiente\.current = false;/);
  });

  it("«Ver en el mapa» tras publicar no fija el distrito, y la dirección no lleva coordenadas", () => {
    expect(leer("./reportar/FlujoReporte.tsx")).toContain("href={rutaDeAviso(reporte.id)}");
    // Qué encuadre sale de cada caso lo prueba src/lib/mapa/memoria.test.ts.
    const f = leer("./mapa/MapaReportes.tsx");
    expect(f).toContain("pedido !== null && !abiertoDesdeElMapa(window.history.state)");
    expect(f).toMatch(/comoAbreElMapa\(leerMemoriaMapa\(\), \{\s*conEnlace,\s*distrito,\s*centroDistrito,\s*yo,/);
  });

  it("el error de la red se dice también con la lista de sismos abierta", () => {
    const f = leer("./mapa/MapaReportes.tsx");
    expect(f.indexOf("{errorRed ? (")).toBeLessThan(f.indexOf('{lista === "avisos" ? ('));
  });

  it("la descarga lleva las fechas en que se compartió, y solo entonces lo promete", () => {
    const f = leer("./cuenta/PanelCuenta.tsx");
    expect(f).toContain("circuloListo ? otorgamientos : undefined");
    expect(f).toMatch(/\{circuloListo \? \(\s*<p [^>]*>\{CIRCULO_EN_MIS_DATOS\}/);
  });

  it("si el detalle no se descarga, dice si falta conexión", () => {
    expect(leer("./reportes/HojaDetalleBajoDemanda.tsx")).toContain("Parece que no hay conexión.");
  });
});

describe("Mejoras de QA para Ensayo (V2-054, V2-059 a V2-063)", () => {
  it("sin mapa siguen a la vista el 105, 116 y 106", () => {
    const tarjeta = leer("./mapa/MapaReportes.tsx").match(/function TarjetaFalloMapa[\s\S]*?\n\}\n/)?.[0] ?? "";
    expect(tarjeta).toContain("<LlamarEmergencia />");
    expect(tarjeta).toContain("textoFalloMapa({ fallos, sinConexion })");
  });

  it("el mapa se abre en el distrito elegido en Inicio", () => {
    expect(leer("./mapa/MapaReportes.tsx")).toMatch(/leerZonaElegida\(\);[\s\S]{0,700}setVista\(abre\.vista\)/);
  });

  it("Cuenta va en cuatro partes; al cambiar se ocultan, no se pierden (V2-059)", () => {
    const f = leer("./cuenta/PanelCuenta.tsx");
    expect(f.match(/<div hidden=\{parte !== "(cuenta|estilos|reportes|datos)"\}/g)).toHaveLength(4);
  });

  it("borrar un estilo propio pregunta antes, y al guardarlo se va a su tarjeta", () => {
    const f = leer("./cuenta/EditorEstilo.tsx");
    expect(f).toMatch(/<BotonConfirmar[\s\S]*?borrarEstiloPropio/);
    expect(f).toContain('scrollIntoView({ block: "center" })');
  });

  it("textos con tilde (V2-054)", () => {
    expect(leer("./cuenta/AccesoBorrarCuenta.tsx")).toContain("para saber qué borrar.");
    expect(leer("../app/arquitectura/page.tsx")).not.toContain("documentacion");
  });
});

describe("Lectura: párrafos a 16 px y códigos que se copian", () => {
  const carpetas = ["inicio", "emergencia", "reportar", "circulo", "mapa", "reportes", "sismos", "ubicacion"];
  const archivos = carpetas.flatMap((c) =>
    readdirSync(new URL(`./${c}/`, import.meta.url))
      .filter((f) => f.endsWith(".tsx"))
      .map((f) => `./${c}/${f}`),
  );

  it("ningún párrafo de lectura baja de 16 px, salvo el motivo pegado a «Publicar»", () => {
    const chicos = [...archivos, "../app/page.tsx"].flatMap((f) =>
      [...leer(f).matchAll(/<(?:p|li)\b[^>]*?className="[^"]*\btext-(?:xs|sm) leading-relaxed[^"]*"[^>]*>\s*([^\n]{0,40})/g)].map(
        (m) => `${f}: ${m[1]}`,
      ),
    );
    // Uno va pegado al fondo: si crece tapa «Reintentar GPS» (V2-075). El otro es la ficha del hospital, un dato.
    expect(chicos).toEqual([
      "./emergencia/HospitalesCercanos.tsx: {descripcionParaVecino(e)}</p>",
      "./reportar/FlujoReporte.tsx: {motivoVencido}",
    ]);
  });

  it("«Mapa ligero» baja de renglón y las viñetas del Círculo van a la altura de su primera línea", () => {
    const franja = leer("./mapa/FranjaMapaLigero.tsx");
    expect(franja).toContain("className={`flex-wrap ");
    expect(franja).toContain("min-w-[min(100%,9rem)] flex-1");
    expect(franja).not.toContain("shrink-0");
    expect(leer("./circulo/PanelCirculo.tsx")).toContain("mt-[0.65rem] h-1 w-1 shrink-0 rounded-full");
  });

  it("ningún texto baja de 12 px", () => {
    for (const f of [...archivos, "../app/page.tsx"]) {
      expect(leer(f), f).not.toMatch(/text-\[(?:\d|1[01])px\]/);
    }
    expect(leer("../app/global-error.tsx")).not.toContain("0.6875rem");
  });

  it("el código del reporte se copia entero y, si no se puede, queda a la vista", () => {
    const f = leer("./reportes/CodigoCopiable.tsx");
    expect(f).toContain("navigator.clipboard.writeText(codigo)");
    expect(f).toContain('estado === "a_mano" ? codigo : abreviarHash(codigo)');
    for (const p of ["./reportar/FlujoReporte.tsx", "./reportes/HojaDetalle.tsx"])
      expect(leer(p), p).toContain("<CodigoCopiable codigo={reporte.contentHash}");
  });
});

describe("QA sobre 1d62d91 (V2-077, V2-078, V2-081)", () => {
  it("con letra al 200 % las filas bajan de línea en vez de ensanchar la página (V2-078)", () => {
    expect(leer("./mapa/MapaReportes.tsx")).toMatch(
      /flex flex-wrap items-center justify-between gap-x-3 gap-y-1">\s*<h2 className="etiqueta-seccion min-w-\[min\(100%,9rem\)\] flex-1 text-balance">\s*\{conteo\(visibles\.length\)/,
    );
    expect(leer("./inicio/AccesoRapido.tsx")).not.toMatch(/toque flex shrink-0/);
    expect(leer("./reportes/TarjetaReporte.tsx")).toContain("min-w-[min(100%,9rem)] flex-1");
    // Un `fieldset` mide por defecto lo que su palabra más larga.
    for (const f of ["SelectorEstilos", "EditorEstilo"])
      expect(leer(`./cuenta/${f}.tsx`), f).not.toContain("<fieldset>");
    expect(leer("../app/page.tsx")).toContain('<span className="grow basis-[min-content]">Mi familia</span>');
  });

  it("el anillo de foco de los controles del mapa va por dentro: el recuadro lo recortaba (V2-081)", () => {
    const boton = leer("./mapa/mapcn/mapa.tsx").match(/function BotonControl[\s\S]*?\n\}\n/)?.[0] ?? "";
    // Con «!»: la regla de foco de globals.css va sin capa y le gana a una utilidad normal.
    expect(boton).toContain("focus-visible:-outline-offset-2!");
  });

  it("«Reintentar» no se apaga mientras prueba, y si vuelve a fallar recupera el foco (V2-077)", () => {
    const f = leer("../app/error.tsx");
    expect(f).toContain("aria-disabled={probando}");
    expect(f).not.toMatch(/cargando=|\sdisabled=/);
    expect(f).toContain("if (probando) return;");
    expect(f).toMatch(/Date\.now\(\) - ultimoIntento < 2_000\) boton\.current\?\.focus/);
  });
});

describe("QA sobre 49723ab (V2-109)", () => {
  const mapa = leer("./mapa/MapaReportes.tsx");

  it("el título largo de la lista cede el sitio: se parte al lado de «Entrar» y no lo empuja a otra fila", () => {
    expect(mapa).toContain('<h2 className="etiqueta-seccion min-w-[min(100%,9rem)] flex-1 text-balance">');
  });

  it("en esa fila, junto al título solo va el botón: la nota de la demo tiene su línea", () => {
    expect(mapa).toMatch(
      /<\/h2>\s*\{\/\*[^*]*\*\/\}\s*<div className="order-first lateral:order-none">\s*<AccesoRapido \/>\s*<\/div>\s*<\/div>\s*\{reportes\.some\(\(r\) => r\.esSemilla\)/,
    );
  });
});

describe("QA sobre 49723ab (V2-111)", () => {
  it("desde 360 px cada muestra de estilo mide al menos 10rem: con menos, «Infraestructura» se corta", () => {
    expect(leer("./cuenta/SelectorEstilos.tsx")).toContain(
      "min-[22.5rem]:grid-cols-[repeat(auto-fill,minmax(min(100%,10rem),1fr))]",
    );
  });

  it("a 320 px, con dos columnas, la palabra entra porque la tarjeta y la muestra llevan menos relleno", () => {
    expect(leer("./cuenta/SelectorEstilos.tsx")).toContain("max-[359px]:p-1");
    expect(leer("./cuenta/VistaPrevia.tsx").match(/max-\[359px\]:px?-1/g)).toHaveLength(3);
  });
});

describe("QA sobre d2a1de6 (V2-114 y V2-115)", () => {
  const mapa = leer("./mapa/MapaReportes.tsx");

  it("«Ver todos» deja libre el ancho del zoom y la brújula, así la letra grande no los tapa", () => {
    expect(mapa).toContain("max-w-[calc(100%-160px)] shrink-0");
  });

  it("«Ver los avisos» lleva la pantalla al principio de la lista, no a su mitad", () => {
    expect(mapa).toMatch(/focus\(\{ preventScroll: true \}\);\s*lista\?\.scrollIntoView\(\{ block: "start" \}\)/);
  });
});
