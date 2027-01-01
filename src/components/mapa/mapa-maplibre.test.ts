import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * El mapa de MapLibre (ADR-119) se prueba leyendo las fuentes: dibujar de verdad pide WebGL2.
 * Lo que decide qué se ve está en src/lib/mapa (geojson.test.ts) y se prueba como funciones puras.
 */
const leer = (ruta: string) => readFileSync(join(process.cwd(), ruta), "utf8");
/** Sin comentarios: un comentario puede nombrar lo que se descartó sin que el código lo use. */
const codigo = (ruta: string) =>
  leer(ruta)
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");

describe("mapa MapLibre", () => {
  it("la biblioteca se importa de forma dinámica y nunca en la portada", () => {
    const biblioteca = leer("src/lib/mapa/biblioteca.ts");
    expect(biblioteca).toMatch(/import\("maplibre-gl"\)/);
    expect(biblioteca).not.toMatch(/^import [^t].*from "maplibre-gl"/m);
    // Solo la pantalla del mapa carga los dos mapas, y lo hace con import dinámico.
    const pantalla = leer("src/components/mapa/MapaReportes.tsx");
    expect(pantalla).toMatch(/bajoDemanda<PropsMapa>\(\s*\(\) => import\("\.\/MapaMapLibre"\)/);
    for (const ruta of [
      "src/app/page.tsx",
      "src/components/inicio/PortalMapa.tsx",
      "src/app/layout.tsx",
    ]) {
      expect(leer(ruta), ruta).not.toMatch(/maplibre/i);
    }
  });

  it("el worker sale del propio origen y no de un CDN", () => {
    const biblioteca = leer("src/lib/mapa/biblioteca.ts");
    expect(biblioteca).toContain(
      'new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url)',
    );
    for (const f of [
      "src/lib/mapa/biblioteca.ts",
      "src/components/mapa/mapcn/mapa.tsx",
      "src/components/mapa/MapaMapLibre.tsx",
    ]) {
      expect(codigo(f), f).not.toMatch(/unpkg\.com|cdn\.|basemaps\.cartocdn|cartocdn/);
    }
  });

  it("con movimiento reducido MapLibre no funde nombres ni grupos (ADR-143)", () => {
    expect(codigo("src/components/mapa/mapcn/mapa.tsx")).toMatch(
      /fadeDuration: window\.matchMedia\(MENOS_MOVIMIENTO\)\.matches \? 0 : 300/,
    );
  });

  it("+ y − suman desde el acercamiento al que ya iban (V2-101)", () => {
    const mapa = codigo("src/components/mapa/mapcn/mapa.tsx");
    expect(mapa).toMatch(/meta\.current\?\.zoom \?\? mapa\.getZoom\(\)/);
    expect(mapa).not.toMatch(/\.zoom(?:In|Out)\(/);
  });

  it("la ficha, el panel y «Ver más» ignoran la repetición del toque (V2-094, V2-100)", () => {
    const ficha = codigo("src/components/reportes/HojaDetalleBajoDemanda.tsx");
    expect(ficha).toContain("useSinToqueRepetido(reporte?.id)");
    expect(ficha).toContain("useSinToqueRepetido(id)");
    expect(codigo("src/components/mapa/ListaPorPartes.tsx")).toContain("useSinToqueRepetido(tope)");
  });

  it("la cámara cuenta solo la parte libre del mapa y lo mide antes de centrar (ADR-145)", () => {
    const p = codigo("src/components/mapa/MapaMapLibre.tsx");
    expect(p).toContain("mapa.setPadding(");
    expect(p.indexOf("<MargenLibre")).toBeLessThan(p.indexOf("<Seguir"));
  });

  it("si el mapa todavía no se vio, el margen de los créditos se pone antes de centrar", () => {
    const p = codigo("src/components/mapa/MapaMapLibre.tsx");
    expect(p).toContain("if (mapa.getContainer().clientWidth === 0) return;");
    expect(p).toContain("visto.current ? (previo.bottom ?? 0) : altoDeCreditos(mapa.getContainer())");
  });

  it("escondido detrás de los Términos no recalcula el centro: mide 0×0 (ADR-174)", () => {
    const p = codigo("src/components/mapa/MapaMapLibre.tsx");
    const aplicar = p.slice(p.indexOf("const aplicar = () => {"), p.indexOf("const pedir = () => {"));
    const guarda = aplicar.indexOf("if (caja.clientWidth === 0 || caja.clientHeight === 0) return;");
    expect(guarda).toBeGreaterThan(-1);
    expect(guarda).toBeLessThan(aplicar.indexOf("mapa.unproject("));
  });

  it("un aviso se abre donde los de su misma esquina ya no van en un grupo (ADR-145)", () => {
    const grupos = /clusterMaxZoom: (\d+)/.exec(codigo("src/components/mapa/mapcn/mapa.tsx"))?.[1];
    const aviso = /ZOOM_AVISO = (\d+)/.exec(codigo("src/components/mapa/MapaReportes.tsx"))?.[1];
    expect(Number(aviso)).toBe(Number(grupos) + 1);
  });

  it("los dos mapas dejan marcado el último aviso y señalan el de la fila (ADR-145)", () => {
    for (const f of ["MapaMapLibre", "MapaLeaflet"]) {
      const p = codigo(`src/components/mapa/${f}.tsx`);
      expect(p, f).toMatch(/\bmarcado\b/);
      expect(p, f).toContain("PuntoSenalado");
    }
  });

  it("la brújula solo sale con el mapa girado y, al irse, deja el foco en el mapa (ADR-167)", () => {
    const p = codigo("src/components/mapa/mapcn/mapa.tsx");
    expect(p).toContain("setGirado(Math.abs(mapa.getBearing()) > 0.5)");
    expect(p).toMatch(/\{girado \? \(\s*<div[\s\S]{0,700}<Brujula/);
    expect(p).toMatch(/getCanvas\(\)\.focus\(\{ preventScroll: true \}\);\s*mapa\.resetNorthPitch\(/);
  });

  it("lo que se miraba en el Mapa no se guarda en el teléfono ni se envía (ADR-145)", () => {
    expect(codigo("src/lib/mapa/memoria.ts")).not.toMatch(/localStorage|sessionStorage|indexedDB|fetch\(/);
  });

  it("la atribución la pone `Creditos`, que se ve completa al abrir (ADR-174), y el mapa base sale de la lista cerrada del estilo", () => {
    const mapa = leer("src/components/mapa/mapcn/mapa.tsx");
    expect(mapa).toMatch(/attributionControl:\s*false/);
    expect(leer("src/components/mapa/Creditos.tsx")).toContain('useState<EstadoCreditos>("al-abrir")');
    const maplibre = leer("src/components/mapa/MapaMapLibre.tsx");
    expect(maplibre).toContain("urlEstiloMapa(estilo.mapaBase, ORIGEN_MAPA)");
  });

  it("la pantalla cae a Leaflet sin WebGL2 y ofrece reintentar si el mapa base falla", () => {
    const p = leer("src/components/mapa/MapaReportes.tsx");
    expect(p).toContain("soportaWebGL2()");
    expect(p).toContain("MapaLeaflet");
    expect(p).toContain("No pudimos cargar el mapa");
    expect(p).toContain("Reintentar");
    // La lista de avisos no depende del mapa.
    expect(p).toContain("<TarjetaReporte");
  });

  it("MapLibre y Leaflet reciben las mismas propiedades", () => {
    expect(leer("src/components/mapa/MapaLeaflet.tsx")).toContain("}: PropsMapa)");
    expect(leer("src/components/mapa/MapaMapLibre.tsx")).toContain("}: PropsMapa)");
  });

  it("los avisos se separan visualmente igual que en el mapa de respaldo (posicionesParaMapa)", () => {
    expect(leer("src/lib/mapa/geojson.ts")).toContain("posicionesParaMapa");
    expect(leer("src/components/mapa/MapaLeaflet.tsx")).toContain("posicionesParaMapa");
  });

  it("conserva el aviso de la licencia de mapcn", () => {
    expect(leer("src/components/mapa/mapcn/mapa.tsx")).toMatch(
      /Copyright \(c\) 2025 Anmoldeep Singh/,
    );
    expect(leer("src/components/mapa/mapcn/LICENSE-mapcn.txt")).toMatch(/MIT License/);
  });

  it("la precarga solo sigue direcciones del origen del mapa", () => {
    const p = leer("src/lib/mapa/precarga.ts");
    expect(p).toContain("esDelOrigen");
    expect(p).toMatch(/startsWith\(`\$\{origen\}\/`\)/);
  });

  it("con ahorro de datos o conexión lenta abre el mapa ligero y ofrece el completo", () => {
    const p = leer("src/components/mapa/MapaReportes.tsx");
    expect(p).toContain("conexionLenta()");
    const franja = leer("src/components/mapa/FranjaMapaLigero.tsx");
    expect(franja).toContain("Abrir mapa completo");
    expect(franja).toContain("Mapa ligero por tu conexión o ahorro de datos.");
  });

  it("echado y con letra grande, la franja del mapa ligero va bajo el buscador y no le quita alto al mapa", () => {
    const p = leer("src/components/mapa/MapaReportes.tsx");
    const [junta = "", columnaDelMapa = ""] = p.split("<div inert={mapaTapado}");
    expect(columnaDelMapa).toContain('className="flex apretado:hidden"');
    // Al girar, el foco no se queda en la copia escondida.
    const franja = leer("src/components/mapa/FranjaMapaLigero.tsx");
    expect(franja).toContain('propio.addEventListener("blur", pasarFoco)');
    expect(franja).toContain('window.addEventListener("resize", alCambiar)');
    expect(franja).toContain("focus({ preventScroll: true })");
    // La página sigue al botón solo si se estaba viendo, y solo lo que haga falta (V2-185).
    const ancla = leer("src/components/mapa/useAnclaAlGirar.ts");
    expect(ancla).toContain("enElBoton = r !== undefined && r.bottom > 0 && r.top < window.innerHeight && !enLaLista;");
    expect(ancla).toContain('if (!seVeEntero(boton)) boton.scrollIntoView({ block: "nearest", behavior: "instant" });');
    // Y al aviso de ubicación que va debajo del mapa, desde su título (V2-191).
    expect(ancla).toContain("enElAviso = aviso !== null && !enLaLista && (ocupaElCentro(aviso) || seVeEntero(aviso));");
    expect(ancla).toContain('if (!seVeEntero(aviso)) aviso.scrollIntoView({ block: "start", behavior: "instant" });');
    expect(leer("src/components/mapa/AvisoUbicacion.tsx")).toContain('data-aviso-suelto={suelto ? "" : undefined}');
    // Justo bajo el buscador: las frases sobre la familia no alejan el botón.
    const sitio = junta.indexOf('className="hidden apretado:flex [&>button]:order-first"');
    expect(sitio).toBeGreaterThan(junta.indexOf("<Buscador elegido"));
    expect(sitio).toBeLessThan(junta.indexOf("sinPunto.map("));
  });

  it("Inicio descarga el mapa solo con la página quieta y con buena conexión, sin tocar el LCP", () => {
    expect(leer("src/app/page.tsx")).toContain("<PrecargaMapa />");
    const p = leer("src/components/mapa/PrecargaMapa.tsx");
    expect(p).toContain("puedePrecargar()");
    expect(p).toContain("soportaWebGL2()");
    expect(p).toMatch(/requestIdleCallback/);
    expect(p).toMatch(/readyState === "complete"/);
    // La portada no importa MapLibre de forma estática: solo la precarga dinámica.
    expect(leer("src/app/page.tsx")).not.toMatch(/from "maplibre-gl"/);
  });

  it("con datos móviles el mapa no se baja por adelantado: empieza al tocar «Mapa»", () => {
    expect(leer("src/lib/mapa/conexion.ts")).toMatch(/c\.type === "wifi"/);
    const a = leer("src/components/mapa/AdelantarMapa.tsx");
    expect(a).toContain('a[href="/mapa"]');
    expect(a).toContain("pointerdown");
    expect(a).toContain("puedeAdelantarAlTocar()");
    expect(leer("src/app/layout.tsx")).toContain("<AdelantarMapa />");
  });

  it("mientras carga, el mapa muestra el color del suelo del estilo y no un hueco", () => {
    const p = leer("src/components/mapa/MapaReportes.tsx");
    expect(p).toMatch(/CargandoMapa = \(\) => \{[\s\S]*paletaMapa\(estilo\)/);
  });

  it("el encuadre se aplica también al montar: los datos pueden llegar mientras el mapa se descarga", () => {
    const p = leer("src/components/mapa/MapaMapLibre.tsx");
    expect(p).not.toMatch(/primero\.current/);
    expect(p).toContain("mapa.jumpTo");
    expect(p).toContain("mapa.flyTo");
  });

  it("quien decide si el mapa falló es el vigilante, no una tesela suelta", () => {
    const m = leer("src/components/mapa/mapcn/mapa.tsx");
    expect(m).toContain("vigilarMapa({");
    expect(m).toContain("v.error(");
    expect(m).toContain("v.teselaCargada()");
    expect(m).not.toContain("m.isStyleLoaded()");
  });

  it("tocar un grupo cuenta como movimiento de la persona: el GPS no devuelve el mapa atrás", () => {
    expect(leer("src/components/mapa/mapcn/mapa.tsx")).toMatch(
      /flyTo\(\{[^}]*\}, \{ porUsuario: true \}\)/,
    );
    expect(leer("src/components/mapa/MapaReportes.tsx")).toContain("fijarEncuadre(previo,");
  });

  it("los nombres esquivan los grupos, y un grupo nunca se esconde por un nombre (ADR-161)", () => {
    const m = codigo("src/components/mapa/mapcn/mapa.tsx");
    const grupos = m.slice(m.indexOf("id: `${juego}-grupos`"), m.indexOf("id: `${juego}-puntos`"));
    expect(grupos).toContain('"icon-ignore-placement": false');
    expect(grupos).toContain('"icon-allow-overlap": true');
    expect(grupos).toContain('"text-allow-overlap": true');
    // Los avisos sueltos, solo mientras los distritos los rotula la app.
    expect(m).toContain('"icon-ignore-placement": ["step", ["zoom"], false, ZOOM_DISTRITOS_DEL_MAPA, true]');
    expect(m).toContain('"text-variable-anchor-offset": corrimientos()');
    // Cuánto se corre cada uno sin parecer del vecino: src/lib/mapa/nombres.test.ts.
    expect(leer("src/components/mapa/MapaMapLibre.tsx")).toContain("margenDeNombres(lista)");
  });

  it("la velocidad de la rueda se decide antes de que MapLibre lea el evento", () => {
    const m = codigo("src/components/mapa/mapcn/mapa.tsx");
    expect(m).toMatch(/addEventListener\(\s*"wheel",\s*\(ev\) =>\s*m\.scrollZoom\.setWheelZoomRate\(velocidadDeRueda\(ev, zoomDePagina\(window\.outerWidth, window\.innerWidth\)\)\),\s*\{ capture: true, passive: true \}/);
  });

  it("el margen de toque de los avisos funciona: el clic se escucha en todo el mapa", () => {
    const m = leer("src/components/mapa/mapcn/mapa.tsx");
    expect(m).toContain('mapa.on("click", alTocar)');
    expect(m).not.toMatch(/mapa\.on\("click", CAPA_/);
    expect(m).toContain("masCercano(");
    expect(m).toContain("fallar(motivoDeFallo(error))");
  });
});
