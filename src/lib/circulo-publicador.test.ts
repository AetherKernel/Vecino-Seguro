import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  GRACIA_SIN_GPS_MS,
  anotarEnvio,
  estadoDeCompartir,
  estadoDeEnvio,
  puntoVigente,
  sinEnviosBuenos,
  type EnvioAlCirculo,
} from "./circulo-compartir";
import { crearPublicador } from "./circulo-publicador";
import type { OtorgamientoCirculo } from "./circulo-vinculos";
import { UBICACION_INICIAL, type UbicacionDelTelefono } from "./seguidor-ubicacion";

const AHORA = 1_754_500_000_000;
const TURNO_MS = 20_000;
const permiso = (vinculoId: string): OtorgamientoCirculo => ({
  vinculoId,
  clave: "clave",
  aliasObservador: `alias-${vinculoId}`,
  otorgadoEn: AHORA - 1000,
  expiraEn: null,
  revocadoEn: null,
});
const PEPE = permiso("pepe");

/** Un teléfono que comparte con PEPE: el latido corre solo y lo demás se maneja desde la prueba. */
function compartiendo() {
  const e = {
    ubicacion: UBICACION_INICIAL as UbicacionDelTelefono,
    visible: true,
    dueno: "ana" as string | null,
    permisos: [PEPE],
    envios: {} as Record<string, EnvioAlCirculo>,
    sinEnviarDesde: null as number | null,
  };
  const comprobar = vi.fn();
  const cortar = vi.fn();
  const cortado = vi.fn(() => false);
  const enviar = vi.fn<Parameters<typeof crearPublicador>[0]["enviar"]>(async () => "ok");
  const publicador = crearPublicador({
    ubicacion: () => ({ ...e.ubicacion, comprobar }),
    visible: () => e.visible,
    dueno: () => e.dueno,
    permisos: () => e.permisos,
    cortadoEnOtraPestana: cortado,
    enviar,
    anotar: (id, envio) => (e.envios = anotarEnvio(e.envios, id, envio)),
    alPausar: (desde) => {
      e.sinEnviarDesde = desde;
      if (desde !== null) e.envios = sinEnviosBuenos(e.envios);
    },
    cortar,
  });
  setInterval(() => void publicador.publicar(e.permisos), TURNO_MS);
  return {
    e,
    comprobar,
    cortar,
    cortado,
    enviar,
    publicador,
    leer: async (lat: number) => {
      e.ubicacion = {
        coordenada: { lat, lng: -77 },
        precisionM: 10,
        estado: "lista",
        actualizadoEn: Date.now(),
        sinLecturaDesde: null,
      };
      await publicador.alLeer();
    },
    fallar: () => {
      e.ubicacion = { ...e.ubicacion, estado: "error", sinLecturaDesde: Date.now() };
    },
    latitudes: () => enviar.mock.calls.map(([, punto]) => punto.coordenada.lat),
    pantalla: () =>
      estadoDeCompartir(
        e.ubicacion.estado,
        puntoVigente(e.ubicacion, Date.now()),
        e.sinEnviarDesde,
        Date.now(),
      ),
    envio: () => estadoDeEnvio(e.envios.pepe, PEPE.otorgadoEn, Date.now()),
  };
}

const pasan = (ms: number) => vi.advanceTimersByTimeAsync(ms);

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(AHORA);
});
afterEach(() => vi.useRealTimers());

describe("con la app oculta (ADR-138)", () => {
  it("solo sale lo leído hace menos de un minuto; si el GPS sigue vivo, no se corta", async () => {
    const t = compartiendo();
    await t.leer(-12);
    await pasan(TURNO_MS);
    t.e.visible = false;
    await pasan(5 * 60_000);
    const alCallar = t.enviar.mock.calls.length;
    // Leído en 0: salió en los turnos de 20, 40 y 60 s, y en ninguno más.
    expect(alCallar).toBe(3);
    expect(t.comprobar).not.toHaveBeenCalled();

    await t.leer(-12.1);
    expect(t.latitudes().at(-1)).toBe(-12.1);
    await pasan(TURNO_MS);
    expect(t.enviar).toHaveBeenCalledTimes(alCallar + 2);
  });

  it("al volver pide una lectura y publica cuando llega, no antes", async () => {
    const t = compartiendo();
    await t.leer(-12);
    await pasan(TURNO_MS);
    t.e.visible = false;
    await pasan(10 * 60_000);
    t.enviar.mockClear();

    t.e.visible = true;
    t.publicador.alVolver();
    expect(t.comprobar).toHaveBeenCalledTimes(1);
    expect(t.pantalla()).toBe("compartiendo");
    expect(t.envio()).toBe("enviando");
    await pasan(TURNO_MS + 1);
    expect(t.enviar).not.toHaveBeenCalled();

    await t.leer(-12.5);
    expect(t.latitudes()).toEqual([-12.5]);
    expect(t.envio()).toBe("enviada");
  });

  it("si al volver no llega ninguna lectura, al minuto la pantalla lo dice", async () => {
    const t = compartiendo();
    await t.leer(-12);
    t.e.visible = false;
    await pasan(10 * 60_000);
    t.e.visible = true;
    t.publicador.alVolver();
    await pasan(GRACIA_SIN_GPS_MS);
    expect(t.pantalla()).toBe("no_disponible");
  });

  it("si el equipo durmió con la app en pantalla, tampoco sale el punto de antes", async () => {
    const t = compartiendo();
    await t.leer(-12);
    await pasan(TURNO_MS);
    vi.setSystemTime(Date.now() + 3 * 3_600_000);
    await pasan(TURNO_MS);
    expect(t.enviar).toHaveBeenCalledTimes(1);
    expect(t.comprobar).toHaveBeenCalled();
  });
});

describe("GPS callado con la app en pantalla (ADR-138)", () => {
  it("al minuto se comprueba, y a quien está quieto se le sigue enviando", async () => {
    const t = compartiendo();
    await t.leer(-12);
    await pasan(60_000);
    expect(t.comprobar).not.toHaveBeenCalled();
    await pasan(TURNO_MS);
    expect(t.comprobar).toHaveBeenCalledTimes(1);
    expect(t.enviar).toHaveBeenCalledTimes(4);
  });

  it("si la comprobación falla, al minuto se deja de enviar", async () => {
    const t = compartiendo();
    await t.leer(-12);
    t.comprobar.mockImplementation(() => {
      if (t.e.ubicacion.sinLecturaDesde === null) t.fallar();
    });
    await pasan(10 * 60_000);
    // Tres turnos hasta comprobar, y los del minuto de gracia.
    expect(t.enviar.mock.calls.length).toBeLessThanOrEqual(7);
    expect(t.pantalla()).toBe("no_disponible");
  });
});

describe("un permiso cortado", () => {
  it("si se corta con el envío en camino, se pide el corte otra vez", async () => {
    const t = compartiendo();
    await t.leer(-12);
    t.enviar.mockImplementationOnce(async () => {
      t.e.permisos = [];
      return "fallo";
    });
    await pasan(TURNO_MS);
    expect(t.cortar).toHaveBeenCalledWith(PEPE, true);
  });

  it("si lo cortó otra ventana, no sale nada", async () => {
    const t = compartiendo();
    await t.leer(-12);
    t.cortado.mockReturnValue(true);
    await pasan(TURNO_MS);
    expect(t.enviar).not.toHaveBeenCalled();
  });
});
