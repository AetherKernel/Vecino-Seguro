import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  FRESCURA_UBICACION_MS,
  TEXTO_CONTACTO_ANTERIOR,
  esVinculoAnterior,
  perdioFrescura,
  type ContactoCirculo,
} from "./circulo";
import { cargarContactos, cargarOtorgamientos } from "./circulo-repositorio";
import {
  ENVIO_RECIENTE_MS,
  anotarEnvio,
  estadoDeEnvio,
  preguntaDeCorte,
  textoVinculoInservible,
  textoYaCompartes,
} from "./circulo-compartir";

const AHORA = 1_754_500_000_000;
const leer = (ruta: string) => readFileSync(new URL(ruta, import.meta.url), "utf8");

describe("solo se dice «Compartes» si el envío salió", () => {
  it("sin ningún envío todavía, se está enviando", () => {
    expect(estadoDeEnvio(undefined, AHORA, AHORA)).toBe("enviando");
  });

  it("un envío bueno y reciente cuenta; uno viejo, no", () => {
    const envio = { resultado: "ok", en: AHORA } as const;
    expect(estadoDeEnvio(envio, AHORA, AHORA)).toBe("enviada");
    expect(estadoDeEnvio(envio, AHORA, AHORA + ENVIO_RECIENTE_MS)).toBe("enviada");
    expect(estadoDeEnvio(envio, AHORA, AHORA + ENVIO_RECIENTE_MS + 1)).toBe("falla");
  });

  it("si falla, o el canal no lo asegura, nunca es «enviada»", () => {
    expect(estadoDeEnvio({ resultado: "fallo", en: AHORA }, AHORA, AHORA)).toBe("falla");
    expect(estadoDeEnvio({ resultado: "no_disponible", en: AHORA }, AHORA, AHORA)).toBe("no_disponible");
  });

  it("un envío de un permiso anterior al mismo vínculo no cuenta para el nuevo", () => {
    for (const resultado of ["ok", "fallo"] as const) {
      expect(estadoDeEnvio({ resultado, en: AHORA - 1 }, AHORA, AHORA)).toBe("enviando");
    }
  });

  it("un resultado viejo que llega tarde no tapa al más reciente ni al de otra persona", () => {
    const previos = { a: { resultado: "fallo", en: AHORA }, b: { resultado: "ok", en: AHORA } } as const;
    expect(anotarEnvio(previos, "a", { resultado: "ok", en: AHORA - 1 })).toEqual(previos);
    expect(anotarEnvio(previos, "a", { resultado: "ok", en: AHORA + 1 })).toEqual({
      a: { resultado: "ok", en: AHORA + 1 },
      b: previos.b,
    });
  });

  it("a quien acaba de aceptar se le dice que ya comparte solo si su primer punto salió (V2-153)", () => {
    const pantalla = leer("../components/circulo/VincularCirculo.tsx");
    expect(pantalla).toMatch(
      /recien && compartir === "compartiendo" && envioDe\(recien\) === "enviada" \? \(\s*<Aviso tono="exito" icono="check">\s*\{textoYaCompartes\(recien\)\}/,
    );
    // La vista y el foco van a la tarjeta, y el `status` está desde antes para que se anuncie.
    expect(pantalla).toContain("if (aceptado && comparto.current) llevarA(comparto.current);");
    expect(pantalla).toContain('<div role="status" className="empty:mb-0">');
    expect(pantalla).toContain('if (resultado === "ok") onAceptada();');
  });

  it("dice por cuánto tiempo y hasta qué hora, que sigue siendo cierto un rato después", () => {
    const desde = new Date(2026, 11, 29, 14, 5).getTime();
    const con = (ms: number | null) =>
      textoYaCompartes({ aliasObservador: "vecina-3311", otorgadoEn: desde, expiraEn: ms === null ? null : desde + ms });
    expect(con(60 * 60_000)).toMatch(/^Ya compartes tu ubicación con vecina-3311 por 1 hora, hasta las 15:05\. Deja la app abierta/);
    expect(con(15 * 60_000)).toContain("por 15 minutos, hasta las 14:20.");
    expect(con(null)).toContain("vecina-3311 hasta que lo detengas.");
  });

  it("la pantalla exige que salga a todas las personas de la lista", () => {
    const pantalla = leer("../components/circulo/VincularCirculo.tsx");
    expect(pantalla).toMatch(/todoSale\s*\? "Compartes tu ubicación con"/);
    expect(pantalla).toMatch(/activos\.every\(\(o\) => envioDe\(o\) === "enviada"\)/);
    expect(pantalla).toContain("Tu ubicación no se está enviando a");
    // Un fallo al cifrar tambien se anota: antes cortaba el latido sin decir nada.
    expect(leer("../components/proveedores/CirculoProvider.tsx")).toMatch(/\} catch \{\s*\/\/ No se pudo ni cifrar/);
  });
});

describe("el último punto deja de verse a los 15 minutos", () => {
  const contacto = {
    compartiendo: true,
    coordenada: { lat: -12.0464, lng: -77.0428 },
    actualizadoEn: AHORA,
    origen: "vinculo",
  } as ContactoCirculo;
  const borde = AHORA + FRESCURA_UBICACION_MS;

  it("al volver a la app se quita antes de esperar la red", () => {
    expect(leer("../components/proveedores/CirculoProvider.tsx")).toMatch(
      /if \(caduco\) setContactos\(\(previos\) => \[\.\.\.previos\]\);\s*await Promise\.all\(/,
    );
  });

  it("avisa una sola vez, al pasar el plazo, para que el mapa lo quite", () => {
    expect(perdioFrescura([contacto], borde - 20_000, borde)).toBe(false);
    expect(perdioFrescura([contacto], borde, borde + 20_000)).toBe(true);
    expect(perdioFrescura([contacto], borde + 20_000, borde + 40_000)).toBe(false);
  });
});

describe("vínculos creados en la versión anterior", () => {
  afterEach(() => vi.unstubAllGlobals());

  // Tal como los guarda `main` (crearInvitacion y aceptarInvitacion de la app pública).
  const CLAVE = "MTIzNDU2Nzg5MDEyMzQ1Ng";
  const guardado: Record<string, string> = {
    "vecino-seguro:circulo:v1:0xaaaa": JSON.stringify([
      {
        id: "v-AbCdEfGhIjKlMnOpQrStUv",
        nombre: "Rosa",
        telefono: "+51 987 654 321",
        relacion: "Madre",
        alias: "esperando aceptación",
        compartiendo: false,
        coordenada: null,
        actualizadoEn: 0,
        radioAvisoM: 500,
        origen: "vinculo",
        vinculoId: "AbCdEfGhIjKlMnOpQrStUv",
        clave: CLAVE,
      },
    ]),
    "vecino-seguro:circulo-otorgados:v1:0xaaaa": JSON.stringify([
      {
        vinculoId: "ZyXwVuTsRqPoNmLkJiHgFe",
        clave: CLAVE,
        aliasObservador: "vecina-3311",
        otorgadoEn: AHORA,
        expiraEn: null,
        revocadoEn: null,
      },
    ]),
  };
  const conGuardado = () =>
    vi.stubGlobal("window", { localStorage: { getItem: (k: string) => guardado[k] ?? null } });

  it("se siguen leyendo: nada se borra solo", () => {
    conGuardado();
    expect(cargarContactos("0xaaaa")).toHaveLength(1);
    expect(cargarOtorgamientos("0xaaaa")).toHaveLength(1);
  });

  it("quien observa: se reconoce el viejo, aunque haya recibido posiciones, y no el nuevo ni el manual", () => {
    conGuardado();
    const viejo = cargarContactos("0xaaaa")?.[0] as ContactoCirculo;
    expect(esVinculoAnterior(viejo)).toBe(true);
    expect(esVinculoAnterior({ ...viejo, compartiendo: true, actualizadoEn: AHORA })).toBe(true);
    expect(esVinculoAnterior({ ...viejo, invitacionExpiraEn: AHORA })).toBe(false);
    expect(esVinculoAnterior({ ...viejo, origen: "manual" })).toBe(false);
    expect(leer("../components/circulo/PanelCirculo.tsx")).toMatch(
      /esVinculoAnterior\(contacto\)\s*\? TEXTO_CONTACTO_ANTERIOR/,
    );
  });

  it("quien comparte: no se confunde con un fallo de red ni caduca con el tiempo", () => {
    const envio = { resultado: "sin_vinculo", en: AHORA } as const;
    expect(estadoDeEnvio(envio, AHORA, AHORA)).toBe("sin_vinculo");
    expect(estadoDeEnvio(envio, AHORA, AHORA + ENVIO_RECIENTE_MS + 1)).toBe("sin_vinculo");
  });

  it("dice «a nadie» solo si ningún otro vínculo la recibe", () => {
    expect(textoVinculoInservible(null)).toContain("no le llega a nadie.");
    expect(textoVinculoInservible("vecina-3311")).toContain("no le llega a vecina-3311.");
    // El mismo 404 llega con un vínculo nuevo de 30 días sin envíos: la causa no se afirma.
    expect(textoVinculoInservible(null)).toMatch(/puede ser de la versión anterior o haber pasado mucho tiempo/);
    const pantalla = leer("../components/circulo/VincularCirculo.tsx");
    expect(pantalla).toMatch(/activos\.every\(\(o\) =>\s*\["sin_vinculo", "no_disponible"\]\.includes/);
    expect(pantalla).toContain('{nadieRecibe ? "nadie" : aliasEn("no_disponible")}');
  });

  it("la pregunta del corte promete que la otra persona se entera solo si le llegaba", () => {
    expect(preguntaDeCorte("vecina-3311", "enviada")).toMatch(/\? Esa persona verá que dejaste de compartir\.$/);
    expect(preguntaDeCorte("vecina-3311", "sin_vinculo")).toMatch(/con vecina-3311\?$/);
    for (const estado of ["enviando", "falla", "no_disponible"] as const) {
      expect(preguntaDeCorte("vecina-3311", estado)).toMatch(/\? Si ya le llegaba, verá que dejaste/);
    }
  });

  it("al contacto viejo se le quita con los botones que existen", () => {
    const panel = leer("../components/circulo/PanelCirculo.tsx");
    for (const boton of ["Ajustes del contacto", "Quitar del círculo"]) {
      expect(TEXTO_CONTACTO_ANTERIOR).toContain(`«${boton}»`);
      expect(panel).toContain(boton);
    }
  });

  it("solo confirman el corte el «ok», un buzón de otro teléfono y el vínculo desconocido sin envíos perdidos", () => {
    // Un 404 sin backend y los demás fallos no confirman nada.
    expect(leer("../components/proveedores/CirculoProvider.tsx")).toContain(
      'return resultado === "ok" || resultado === "token_invalido" || (resultado === "sin_vinculo" && !dudoso);',
    );
  });
});
