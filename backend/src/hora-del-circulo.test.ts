import { afterEach, describe, expect, it, vi } from "vitest";
import { borrarPuntosVencidos, estadoDeContacto, aplicarLectura, type ContactoCirculo } from "../../src/lib/circulo";
import { cifrarSobre, contextoDePosicion, descifrarSobre, generarClave } from "../../src/lib/circulo-cifrado";
import { leerSobre, publicarSobre, registrarInvitacion, revocarSobre } from "../../src/lib/circulo-transporte";
import { esPosicionCompartida, plazoDeInvitacion, type PosicionCompartida } from "../../src/lib/circulo-vinculos";
import { crearRelojDelServidor, horaDelServidor, pedirHora, relojDelServidor } from "../../src/lib/hora-servidor";
import { montar, MIRAFLORES, T0, type Montaje } from "./pruebas/ayudas";

/**
 * El camino completo del Círculo: el cliente del navegador contra este servidor, con un reloj que da
 * decimales como `performance.now()` (ADR-173). Lo que sale de esa hora tiene que pasar su validación.
 */
const VINCULO = "vinculo-inadivinable-0123456789";

/** Lo que mandó el navegador, para mirar los números tal como viajan. */
function conectar(m: Montaje) {
  const mandado: Record<string, unknown>[] = [];
  let transcurrido = 0;
  const avanzar = (ms: number) => {
    const antes = Math.round(transcurrido);
    transcurrido += ms;
    m.avanzar(Math.round(transcurrido) - antes);
  };
  vi.spyOn(performance, "now").mockImplementation(() => 1_234.05 + transcurrido);
  vi.spyOn(Date, "now").mockImplementation(() => T0 + transcurrido);
  vi.stubGlobal("fetch", async (ruta: string, opciones: RequestInit = {}) => {
    if (typeof opciones.body === "string") mandado.push(JSON.parse(opciones.body) as Record<string, unknown>);
    const cabeceras = new Headers(opciones.headers);
    cabeceras.set("x-vecino-demo", "ana");
    // Lo que tarda la red: sin esto los decimales se cancelan y la prueba no diría nada.
    avanzar(41.65);
    const respuesta = await m.app.request(ruta, { method: opciones.method, body: opciones.body, headers: cabeceras });
    const conFecha = new Headers(respuesta.headers);
    conFecha.set("date", new Date(T0 + transcurrido).toUTCString());
    return new Response(await respuesta.text(), { status: respuesta.status, headers: conFecha });
  });
  return { mandado, avanzar };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("la hora del servidor se da en milisegundos enteros", () => {
  it("aunque los relojes del teléfono traigan decimales", () => {
    let paso = 0;
    const reloj = crearRelojDelServidor({ local: () => T0 + paso + 0.3, corrido: () => 1_234.05 + paso });
    for (const ms of [0, 7.35, 1_000.7, 20_000.125]) {
      paso += ms;
      const salida = reloj.alSalir();
      paso += 41.65;
      reloj.anotar(new Date(T0 + paso).toUTCString(), salida);
      expect(reloj.ahora()).toSatisfy(Number.isSafeInteger);
      expect(reloj.aproximada()).toSatisfy(Number.isSafeInteger);
    }
  });

  it("invitar, compartir, ver, cortar e invitar otra vez: el servidor acepta cada paso", async () => {
    const m = montar();
    const { mandado, avanzar } = conectar(m);
    const clave = await generarClave();

    const expiraEn = plazoDeInvitacion((await pedirHora()) as number);
    expect(await registrarInvitacion(VINCULO, expiraEn)).toBe("ok");
    expect(mandado.at(-1)).toEqual({ expiraEn });
    expect(m.repo.buzones.get(VINCULO)?.invitacionExpiraEn).toBe(expiraEn);

    avanzar(3_000.4);
    const otorgadoEn = horaDelServidor() as number;
    const permiso = { otorgadoEn, expiraEn: otorgadoEn + 15 * 60_000 };
    const contenido: PosicionCompartida = {
      coordenada: MIRAFLORES,
      precisionM: 12.5,
      timestamp: horaDelServidor() as number,
      alias: "beto",
      expiraEn: permiso.expiraEn,
    };
    for (const hora of [permiso.otorgadoEn, permiso.expiraEn, contenido.timestamp]) {
      expect(hora).toSatisfy(Number.isSafeInteger);
    }
    const sobre = await cifrarSobre(clave, contenido, contextoDePosicion(VINCULO));
    expect(await publicarSobre(VINCULO, clave, sobre, 300)).toBe("ok");
    expect(mandado.at(-1)?.ttlSegundos).toSatisfy(Number.isSafeInteger);

    const lectura = await leerSobre(VINCULO);
    expect(lectura?.sobre).not.toBeNull();
    const posicion = await descifrarSobre<PosicionCompartida>(clave, lectura!.sobre!, contextoDePosicion(VINCULO));
    expect(posicion).toEqual(contenido);
    expect(esPosicionCompartida(posicion)).toBe(true);
    const contacto = {
      id: "c", origen: "vinculo", compartiendo: false, coordenada: null, actualizadoEn: 0, invitacionExpiraEn: expiraEn,
    } as unknown as ContactoCirculo;
    const visto = { ...contacto, ...aplicarLectura(contacto, { revocado: false, posicion }, horaDelServidor()) };
    expect(estadoDeContacto(visto, horaDelServidor())).toBe("en_linea");
    expect(borrarPuntosVencidos([visto], permiso.expiraEn)[0]?.coordenada).toBeNull();

    expect(await revocarSobre(VINCULO, clave)).toBe("ok");
    expect(await leerSobre(VINCULO)).toMatchObject({ sobre: null, revocado: true });
    expect(await registrarInvitacion(`${VINCULO}-2`, plazoDeInvitacion(relojDelServidor.ahora() as number))).toBe("ok");
  });
});
