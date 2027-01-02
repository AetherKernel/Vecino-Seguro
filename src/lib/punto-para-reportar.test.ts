import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TEXTO_BORRAR_EN_DUDA, TEXTO_BORRAR_Y_SI_SALIO } from "./flujo-reporte";
import {
  CONFIRMAR_SIN_LECTURA,
  confirmarSinPermiso,
  esMejorElQueHay,
  esperaMejorPunto,
  esReciente,
  leerPunto,
  MARGEN_PARA_CONFIRMAR_M,
  PUNTO_RECIENTE_MS,
  puntoParaConfirmar,
  puntoReciente,
  relevoAlDia,
  textoMargenGrande,
} from "./punto-para-reportar";

const AHORA = 1_000_000_000;
const AQUI = { lat: -12.04, lng: -77.04 };
const ALLA = { lat: -12.1, lng: -77.1 };
const leido = (haceMs: number, sinLecturaDesde: number | null = null) => ({
  coordenada: AQUI,
  precisionM: 12 as number | null,
  actualizadoEn: AHORA - haceMs,
  sinLecturaDesde,
});

describe("puntoReciente", () => {
  it("vale hasta 3 minutos, y no si se quitó el permiso o el GPS lleva un minuto fallando", () => {
    expect(puntoReciente(leido(PUNTO_RECIENTE_MS), AHORA)).toBe(AQUI);
    expect(puntoReciente(leido(PUNTO_RECIENTE_MS + 1), AHORA)).toBeNull();
    expect(puntoReciente(leido(1_000, 0), AHORA)).toBeNull();
    expect(puntoReciente(leido(90_000, AHORA - 60_000), AHORA)).toBeNull();
    expect(puntoReciente(leido(90_000, AHORA - 10_000), AHORA)).toBe(AQUI);
    expect(puntoReciente({ coordenada: null, actualizadoEn: null, sinLecturaDesde: null }, AHORA)).toBeNull();
    expect(esReciente(null, AHORA)).toBe(false);
  });
});

describe("puntoParaConfirmar", () => {
  const lectura = (precisionM: number | null = 10) => async () => ({
    coordenada: ALLA,
    precisionM,
    leidoEn: AHORA,
  });

  it("con un punto reciente no pide otro", async () => {
    const leer = vi.fn(lectura());
    expect(await puntoParaConfirmar(leido(1_000), AHORA, leer)).toEqual({ punto: AQUI });
    expect(leer).not.toHaveBeenCalled();
  });

  it("con uno viejo lee dónde está ahora; si no puede, no usa el viejo", async () => {
    const viejo = leido(20 * 60_000);
    expect(await puntoParaConfirmar(viejo, AHORA, lectura())).toEqual({ punto: ALLA });
    expect(await puntoParaConfirmar(viejo, AHORA, () => Promise.reject("sin_lectura"))).toEqual({
      motivo: CONFIRMAR_SIN_LECTURA,
    });
  });

  it("sin permiso, el motivo habla del permiso del sitio y no de la ubicación del teléfono", async () => {
    const quitado = leido(1_000, 0);
    expect(await puntoParaConfirmar(quitado, AHORA, () => Promise.reject("sin_permiso"))).toEqual({
      motivo: confirmarSinPermiso(),
    });
    expect(confirmarSinPermiso()).toContain("este sitio no tiene permiso");
  });

  it("con un margen grande frente a los 300 m no confirma, y dice cuánto es", async () => {
    const impreciso = { ...leido(1_000), precisionM: 900 };
    expect(await puntoParaConfirmar(impreciso, AHORA, lectura(MARGEN_PARA_CONFIRMAR_M))).toEqual({ punto: ALLA });
    const r = await puntoParaConfirmar(impreciso, AHORA, lectura(MARGEN_PARA_CONFIRMAR_M + 1));
    expect(r).toHaveProperty("motivo", expect.stringContaining("±151 m"));
    expect(await puntoParaConfirmar(leido(20 * 60_000), AHORA, lectura(null))).toEqual({ punto: ALLA });
    expect(textoMargenGrande(200)).toBe(
      "No se confirmó: tu teléfono no sabe bien dónde estás (margen de ±200 m; hace falta 150 m o menos). Prende el wifi, revisa que la ubicación exacta esté permitida y vuelve a tocar «Yo también lo vi». No salgas si no es seguro.",
    );
    // La lectura nueva falla, pero la de hace un segundo dice que la ubicación está encendida.
    expect(await puntoParaConfirmar(impreciso, AHORA, () => Promise.reject("sin_lectura"))).toEqual({
      motivo: textoMargenGrande(900),
    });
    expect(await puntoParaConfirmar(impreciso, AHORA, () => Promise.reject("sin_permiso"))).toEqual({
      motivo: confirmarSinPermiso(),
    });
  });

  it("si nunca se dio la ubicación no la pide por su cuenta", async () => {
    const leer = vi.fn(lectura());
    const nada = { coordenada: null, precisionM: null, actualizadoEn: null, sinLecturaDesde: null };
    expect(await puntoParaConfirmar(nada, AHORA, leer)).toEqual({ punto: null });
    expect(leer).not.toHaveBeenCalled();
  });
});

describe("con qué punto se queda Reportar", () => {
  const punto = (precisionM: number | null, haceMs = 1_000) => ({ precisionM, leidoEn: AHORA - haceMs });

  it("no cambia uno vigente y más preciso por otro de margen grande", () => {
    expect(esMejorElQueHay(punto(12), punto(900), AHORA)).toBe(true);
    expect(esMejorElQueHay(punto(12), punto(200), AHORA)).toBe(false);
    expect(esMejorElQueHay(punto(1_500), punto(900), AHORA)).toBe(false);
    expect(esMejorElQueHay(punto(12, PUNTO_RECIENTE_MS + 1), punto(900), AHORA)).toBe(false);
    expect(esMejorElQueHay(punto(null), punto(900), AHORA)).toBe(false);
    expect(esMejorElQueHay(punto(12), punto(null), AHORA)).toBe(false);
    expect(esMejorElQueHay(null, punto(900), AHORA)).toBe(false);
  });

  it("mientras busca, uno de más de 150 m espera o se acepta; con la búsqueda terminada, no (V2-073)", () => {
    expect(esperaMejorPunto(true, MARGEN_PARA_CONFIRMAR_M)).toBe(false);
    expect(esperaMejorPunto(true, MARGEN_PARA_CONFIRMAR_M + 1)).toBe(true);
    expect(esperaMejorPunto(true, null)).toBe(false);
    expect(esperaMejorPunto(false, 1_500)).toBe(false);
  });

  it("con el de la pantalla vencido usa el compartido, si está al día y su margen no es peor", () => {
    const visto = (precisionM: number | null, coordenada = AQUI) => ({ coordenada, precisionM });
    expect(relevoAlDia(leido(5_000), visto(20), AHORA)).toEqual({
      coordenada: AQUI,
      precisionM: 12,
      leidoEn: AHORA - 5_000,
    });
    const con = (precisionM: number | null) => ({ ...leido(5_000), precisionM });
    expect(relevoAlDia(con(30), visto(10), AHORA)).not.toBeNull();
    expect(relevoAlDia(con(90), visto(10), AHORA)).toBeNull();
    expect(relevoAlDia(con(90), visto(400), AHORA)).not.toBeNull();
    expect(relevoAlDia(con(null), visto(10), AHORA)).toBeNull();
    expect(relevoAlDia(leido(PUNTO_RECIENTE_MS + 1), visto(20), AHORA)).toBeNull();
    expect(relevoAlDia(leido(5_000, 0), visto(20), AHORA)).toBeNull();
    // Si se alejó del punto que vio, no se cambia en silencio: unos 220 m sí, unos 440 m no.
    expect(relevoAlDia(leido(5_000), visto(20, { lat: AQUI.lat + 0.002, lng: AQUI.lng }), AHORA)).not.toBeNull();
    expect(relevoAlDia(leido(5_000), visto(20, { lat: AQUI.lat + 0.004, lng: AQUI.lng }), AHORA)).toBeNull();
  });
});

describe("leerPunto", () => {
  afterEach(() => vi.unstubAllGlobals());

  type Pedir = (bien: (p: unknown) => void, mal: (e: unknown) => void, o: PositionOptions) => void;
  const conGps = (pedir: Pedir) => {
    const gps = vi.fn(pedir);
    vi.stubGlobal("navigator", { geolocation: { getCurrentPosition: gps } });
    return gps;
  };
  const posicion = (timestamp: number) => ({ coords: { latitude: 1, longitude: 2, accuracy: 80 }, timestamp });

  it("si el GPS preciso contesta, basta con uno", async () => {
    const gps = conGps((bien) => bien(posicion(Date.now())));
    expect(await leerPunto()).toMatchObject({ coordenada: { lat: 1, lng: 2 }, precisionM: 80 });
    expect(gps).toHaveBeenCalledTimes(1);
    expect(gps.mock.calls[0]?.[2]).toMatchObject({ enableHighAccuracy: true, timeout: 10_000, maximumAge: 0 });
  });

  it.each([2, 3])("sin señal o sin tiempo (código %i) prueba sin alta precisión, con la hora de esa lectura", async (code) => {
    const hace40s = Date.now() - 40_000;
    const gps = conGps((bien, mal, o) => (o.enableHighAccuracy ? mal({ code }) : bien(posicion(hace40s))));
    expect((await leerPunto()).leidoEn).toBe(hace40s);
    expect(gps).toHaveBeenCalledTimes(2);
  });

  it("una hora sin sentido del navegador no deja inservible una lectura recién hecha", async () => {
    conGps((bien) => bien(posicion(12_345)));
    expect(esReciente((await leerPunto()).leidoEn, Date.now())).toBe(true);
  });

  it("sin permiso no insiste; si fallan los dos, o no hay GPS, dice que no se pudo", async () => {
    const gps = conGps((_, mal) => mal({ code: 1 }));
    await expect(leerPunto()).rejects.toBe("sin_permiso");
    expect(gps).toHaveBeenCalledTimes(1);
    conGps((_, mal) => mal({ code: 3 }));
    await expect(leerPunto()).rejects.toBe("sin_lectura");
    vi.stubGlobal("navigator", {});
    await expect(leerPunto()).rejects.toBe("sin_lectura");
  });
});

describe("las pantallas no usan un punto viejo sin decirlo", () => {
  const leer = (ruta: string) => readFileSync(new URL(ruta, import.meta.url), "utf8").replaceAll("\r\n", "\n");
  const flujo = leer("../components/reportar/FlujoReporte.tsx");

  it("Reportar toma el punto compartido solo si es reciente, y si falla la lectura lo dice", () => {
    expect(flujo).toContain("const punto = puntoReciente(compartida, Date.now());");
    expect(flujo).not.toContain("setCoordenada(compartida.coordenada)");
    // Al fallar, el punto que quede en pantalla tiene que ser reciente y con permiso.
    expect(flujo).toMatch(
      /if \(fallo === "sin_permiso" \|\| !esReciente\(leidoEn\.current, Date\.now\(\)\)\) \{\s*ponerPunto\(null\);/,
    );
    // Se anuncia, dice que es el último y que vale poco, y qué hacer si se movió (VS-101).
    expect(flujo).toMatch(/\{!alDia \? \(\s*<p role="alert" className="text-ambar">\s*\{TEXTO_ULTIMO_PUNTO\}/);
    expect(flujo).toMatch(/último punto y vale pocos minutos\. Si te moviste, toca «Reintentar GPS» antes de publicar/);
  });

  it("al publicar vuelve a mirar la edad: vencido y sin relevo, no sale, lo explica y lee otro", () => {
    expect(flujo).toMatch(
      /const enviar = async \(\) => \{\s*if \(!categoria \|\| !coordenada\) return;\s*let desde = coordenada;\s*if \(!esReciente\(leidoEn\.current, Date\.now\(\)\)\) \{\s*const relevo = relevoAlDia\(compartida, \{ coordenada, precisionM \}, Date\.now\(\)\);\s*if \(!relevo\) \{\s*vibrar\(180\);\s*setPuntoVencido\(true\);\s*setPaso\("detalle"\);\s*soltarPuntoVencido\(\);\s*return;/,
    );
    expect(flujo).toMatch(/ponerPunto\(relevo\);\s*desde = relevo\.coordenada;/);
    expect(flujo).toContain("coordenada: desde,");
    expect(flujo).toContain("No se publicó porque tu ubicación era de hace más de 3 minutos.");
    // Si el GPS no contesta, el motivo va en la tarjeta y no pegado al fondo, donde tapaba «Reintentar GPS» (V2-075).
    expect(flujo).toMatch(/\{estadoGps === "error" \? motivoVencido : ""\}[\s\S]{0,80}"Lo que escribiste y tu foto/);
    // Si el envío anterior quizá salió, no afirma que no se publicó (ADR-157).
    expect(flujo).toContain("const motivoVencido = enDuda === null ? MOTIVO_PUNTO_VENCIDO : MOTIVO_SIN_REINTENTAR;");
    // Eso va al comienzo del paso, a la vista, y cambia solo al llegar la hora (V2-142).
    const duda = flujo.indexOf('frase={textoDeLaDuda(porComprobar ? COMPROBAR : "Publicar aviso")}');
    expect(duda).toBeGreaterThan(flujo.indexOf('aria-label="Paso 1'));
    expect(duda).toBeLessThan(flujo.indexOf("Cambiar categoría"));
    expect(flujo).toContain("useRedibujarA(enDuda?.hasta ?? null);");
    expect(readFileSync("src/components/reportar/useRedibujarA.ts", "utf8")).toMatch(/window\.setTimeout\(redibujar, Math\.max\(0, hora - Date\.now\(\)\) \+ 50\);\s*document\.addEventListener\("visibilitychange", redibujar\);/);
    expect(flujo).toMatch(/\{puntoVencido && estadoGps !== "error" \? \(\s*<p role="alert"/);
    // «Reintentar» pasa por `enviar`; «Volver a mi aviso» suelta el punto vencido al volver.
    expect(flujo).toMatch(/\} else if \(esFalloTecnico\) void enviar\(\);\s*else if \(!esReciente\([^)]*\(\)\)\) soltarPuntoVencido\(\);/);
  });

  it("un aviso retomado dice qué es y su lugar va pegado a «Publicar», que lo lee también (ADR-178)", () => {
    expect(flujo).toMatch(/: !\(retomado \|\| puntoVencido\)\s*\? null/);
    expect(flujo.indexOf('id="lugar-del-aviso"')).toBeGreaterThan(flujo.indexOf('<div className="sticky bottom-'));
    expect(flujo.indexOf('id="lugar-del-aviso"')).toBeLessThan(flujo.indexOf("onClick={publicar}"));
    expect(flujo).toContain('aria-describedby={lugar ? "lugar-del-aviso" : undefined}');
    const desde = flujo.indexOf("{retomado ? (");
    const tarjeta = flujo.slice(desde, flujo.indexOf("</Tarjeta>", desde));
    expect(tarjeta).toMatch(/etiqueta="Empezar de nuevo"[\s\S]*onConfirmar=\{reiniciar\}/);
    // Con un envío en duda no dice que lo borra: dice que es solo de aquí y lleva a donde se borra (V2-213).
    expect(tarjeta).toContain("enDuda.salio ? TEXTO_BORRAR_Y_SI_SALIO : TEXTO_BORRAR_EN_DUDA");
    expect(tarjeta).toContain('enDuda === null ? "Sí, borrar" : "Sí, borrar de aquí"');
    expect(tarjeta).toContain('href: "/cuenta#reportes"');
    for (const texto of [TEXTO_BORRAR_EN_DUDA, TEXTO_BORRAR_Y_SI_SALIO]) {
      expect(texto).toMatch(/^Se borra solo .*aquí.*publicado.*Cuenta, en «Tus avisos»\.$/);
    }
    // El texto usa todo el ancho: el botón va debajo, no al lado (V2-212).
    expect(tarjeta).not.toContain("flex");
    // La pregunta del navegador al recargar se pondría delante de la llamada al 105.
    expect(flujo).not.toContain('"beforeunload"');
  });

  it("con un envío en duda, el botón comprueba ese mismo y no depende de la ubicación de ahora (V2-207)", () => {
    expect(flujo).toMatch(
      /const publicar = \(\) => \{\s*if \(yaSalio\) verElQueSalio\(yaSalio\);\s*else if \(porComprobar\) void mandar\(porComprobar\);/,
    );
    expect(flujo).toMatch(/if \(porComprobar\) \{\s*if \(esFalloTecnico\) void mandar\(porComprobar\);/);
    expect(flujo).toContain("disabled={!listoParaEnviar && !porComprobar && !yaSalio}");
    // Dice dónde se mandó, no dónde está la persona; usar otro lugar es otro aviso.
    expect(flujo).toMatch(/\? `Lugar del aviso: \$\{dondeLoMande\}, donde lo mandaste\.`/);
    expect(flujo).toMatch(/onClick=\{\(\) => setOtroLugarQue\(enDuda\.clave\)\}[^>]*>\s*Usar mi ubicación de ahora/);
    expect(flujo).toContain('"Publicar como otro"');
    // Donde la barra no va pegada, el botón está también junto a la frase, y solo sirve para comprobar.
    expect(flujo).toMatch(/\[@media\(min-height:25\.5rem\)\]:hidden \$\{porComprobar \|\| yaSalio \? "" : "invisible"\}/);
  });

  it("mientras se publica, el pie con sus enlaces no queda donde estaba «Publicar aviso» (V2-209)", () => {
    expect(flujo).toMatch(/aria-label="Enviando tu aviso"[\s\S]{0,200}className=\{`min-h-dvh /);
  });

  it("si el aviso en duda aparece en la lista, la frase cambia en su sitio y nada se mueve (VS-99)", () => {
    const pieza = flujo.slice(flujo.indexOf("function FraseConSitio"), flujo.indexOf("/** navigator.vibrate"));
    expect(pieza).toContain("*:col-start-1 *:row-start-1");
    expect(pieza).toMatch(/aria-hidden="true" className=\{`invisible \$\{className\}`\}>\s*\{otra\}/);
    expect(flujo.match(/<FraseConSitio/g)).toHaveLength(3);
  });

  it("la línea del lugar guarda el sitio de la frase más larga: al llegar la ubicación nada se mueve (VS-99)", () => {
    const bloque = flujo.slice(flujo.indexOf("{lugar ? ("), flujo.indexOf('<span id="lugar-del-aviso">'));
    expect(bloque).toContain("grid");
    expect(bloque).toContain("*:col-start-1 *:row-start-1");
    expect(bloque).toMatch(/LUGARES_QUE_MAS_OCUPAN\.map\(\(frase\) => \(\s*<span key=\{frase\} aria-hidden="true" className="invisible">/);
    const final = /LUGARES_QUE_MAS_OCUPAN = DISTRITOS_QUE_MAS_OCUPAN\.map\(\(d\) => `Lugar del aviso: Cerca de \$\{d\}, ([^`]+)\.`/.exec(flujo)?.[1] ?? "";
    const cuando = [...(/const cuando = .+;/.exec(flujo)?.[0] ?? "").matchAll(/\? "([^"]+)"|: "([^"]+)"/g)].map((m) => m[1] ?? m[2] ?? "");
    expect(cuando).toHaveLength(3);
    expect(final).toBe([...cuando].sort((a, b) => b.length - a.length)[0]);
  });

  it("la tarjeta de ubicación guarda su sitio: ni al llegar el punto ni si el GPS falla se mueve lo de abajo (VS-101)", () => {
    const tarjeta = flujo.slice(flujo.indexOf(") : coordenada || buscando ? ("), flujo.indexOf("{esperaPunto ? ("));
    // La primera búsqueda usa la misma tarjeta, con el distrito apagado (V2-211).
    expect(tarjeta).not.toBe("");
    expect(flujo).toContain("disabled={!zona}");
    // El sitio de «Reintentar GPS» está siempre; el botón se ve y se alcanza solo si falla.
    expect(tarjeta).toMatch(/<span className=\{alDia \? "invisible" : undefined\}>\s*<Boton[\s\S]{0,500}Reintentar GPS/);
    // Las tres frases comparten sitio, y lo guarda la más larga.
    expect(tarjeta).toMatch(/grid [^"]*\*:col-start-1 \*:row-start-1">\s*<span aria-hidden="true" className="invisible">\s*\{TEXTO_ULTIMO_PUNTO\}/);
    expect(tarjeta.match(/Buscando una ubicación más reciente…|Se redondea a unos 100 m/g)).toHaveLength(2);
  });

  it("mientras llega el punto, «Publicar aviso» no dice nada más largo que él con letra grande (V2-214)", () => {
    expect(flujo).toContain('const UBICANDO = "Ubicándote…";');
    expect(flujo).toMatch(/className="invisible">\s*Publicar aviso\s*<\/span>\s*<span>\{esperaPunto \? "Afinando el punto…" : buscando \? UBICANDO : "Falta la ubicación"\}/);
  });

  it("con un punto en pantalla siempre se ve su margen, también mientras busca otro (V2-073)", () => {
    expect(flujo).toMatch(/className=\{`font-mono text-xs text-tenue \$\{coordenada \? "" : "invisible"\}`\}/);
    expect(flujo).toContain("const esperaPunto = coordenada !== null && esperaMejorPunto(buscando, precisionM);");
    expect(flujo).toMatch(/\{esperaPunto \? \([\s\S]{0,300}margen de ±\{Math\.round\(precisionM \?\? 0\)\} m[\s\S]{0,900}Usar este punto/);
    expect(flujo).toContain('"Afinando el punto…"');
  });

  it("aceptar el punto o publicarlo suelta la lectura en camino: no lo cambia después sin verse", () => {
    expect(flujo).toMatch(
      /const quedarseConEstePunto = \(\) => \{\s*lecturaVigente\.current \+= 1;\s*setReintentando\(false\);\s*setEstadoGps\("listo"\);/,
    );
    expect(flujo).toMatch(
      /if \(estadoGps === "buscando"\) quedarseConEstePunto\(\);\s*await mandar\(\{/,
    );
  });

  it("tras «Reintentar GPS» se espera la respuesta para publicar; en la primera búsqueda, solo con margen grande", () => {
    expect(flujo).toContain(
      "const listoParaEnviar = coordenada !== null && !reintentando && !esperaPunto;",
    );
    // Sin punto, con el último punto y con un margen grande.
    expect(flujo.match(/onClick=\{reintentarGps\}/g)).toHaveLength(3);
    // Los tres botones se van mientras busca: el foco se queda en el paso (VS-101).
    expect(flujo).toMatch(/const reintentarGps = [^\n]*\{\s*\/\/[^\n]*\s*document\.getElementById\("paso-reporte"\)\?\.focus\(\{ preventScroll: true \}\);/);
    // Sin ningún punto, la falla también se anuncia.
    expect(flujo).toMatch(/<p role=\{estadoGps === "error" \? "alert" : undefined\}[^>]*>\s*\{estadoGps === "error"\s*\? "No pudimos saber dónde estás/);
    expect(flujo).toMatch(/\) : precisionPobre \? \([\s\S]{0,600}puede fallar por unos[\s\S]{0,300}\{alDia \? \(\s*<Boton onClick=\{reintentarGps\}/);
    expect(flujo.match(/setReintentando\(true\)/g)).toHaveLength(1);
  });

  it("al confirmar un aviso ajeno, sin lectura que sirva no se manda nada", () => {
    expect(leer("../components/proveedores/AppProvider.tsx")).toMatch(
      /if \("motivo" in lectura\) return \{ ok: false, mensaje: lectura\.motivo \};\s*const resultado = await registro\.corroborar\(idReporte, lectura\.punto, identidad\)/,
    );
    expect(leer("../components/reportes/HojaDetalle.tsx")).toContain("Yo también lo vi");
    expect(CONFIRMAR_SIN_LECTURA).toContain("«Yo también lo vi»");
  });
});
