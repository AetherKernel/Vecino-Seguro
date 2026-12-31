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
import { marcarInservible, type OtorgamientoCirculo } from "./circulo-vinculos";
import {
  UBICACION_INICIAL,
  crearSeguidorDeUbicacion,
  type UbicacionDelTelefono,
} from "./seguidor-ubicacion";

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
    /** Cuánto adelanta el servidor a este teléfono, o null si no se sabe su hora. */
    servidor: 0 as number | null,
  };
  const hora = () => (e.servidor === null ? null : Date.now() + e.servidor);
  const pedirHora = vi.fn(async () => hora());
  const comprobar = vi.fn();
  const cortar = vi.fn();
  const cortado = vi.fn(() => false);
  const enviar = vi.fn<Parameters<typeof crearPublicador>[0]["enviar"]>(async () => "ok");
  const publicador = crearPublicador({
    hora,
    pedirHora,
    horaAproximada: hora,
    ubicacion: () => ({ ...e.ubicacion, comprobar }),
    visible: () => e.visible,
    dueno: () => e.dueno,
    permisos: () => e.permisos,
    cortadoEnOtraPestana: cortado,
    enviar,
    anotar: (id, envio) => (e.envios = anotarEnvio(e.envios, id, envio)),
    inservible: (o, motivo) => (e.permisos = marcarInservible(e.permisos, o, motivo)),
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
    pedirHora,
    publicador,
    leer: async (lat: number) => {
      e.ubicacion = {
        coordenada: { lat, lng: -77 },
        precisionM: 10,
        estado: "lista",
        actualizadoEn: Date.now(),
        sinLecturaDesde: null, permitida: true,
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

describe("la hora del servidor manda en cada envío (ADR-173)", () => {
  it("sin saberla no sale nada, la pregunta y se lee como una falta de conexión", async () => {
    const t = compartiendo();
    await t.leer(-12);
    t.e.servidor = null;
    await pasan(TURNO_MS);
    expect(t.enviar).not.toHaveBeenCalled();
    expect(t.pedirHora).toHaveBeenCalled();
    expect(t.envio()).toBe("falla");
    // En cuanto se sabe, sale en el siguiente turno.
    t.e.servidor = 0;
    await pasan(TURNO_MS);
    expect(t.enviar).toHaveBeenCalledTimes(1);
    expect(t.envio()).toBe("enviada");
  });

  it("deja de enviar cuando el plazo termina en el servidor, aunque este teléfono vaya atrasado", async () => {
    const t = compartiendo();
    t.e.servidor = 10 * 60_000;
    t.e.permisos = [{ ...PEPE, expiraEn: AHORA + 10 * 60_000 + 30_000 }];
    await t.leer(-12);
    await pasan(TURNO_MS);
    expect(t.enviar).toHaveBeenCalledTimes(1);
    expect(t.enviar.mock.calls[0]?.[2]).toBe(AHORA + 10 * 60_000 + TURNO_MS);
    await pasan(TURNO_MS);
    expect(t.enviar).toHaveBeenCalledTimes(1);
  });
});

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

  it("un código que el canal ya no admite no se vuelve a enviar ni se corta (V2-140)", async () => {
    const t = compartiendo();
    t.enviar.mockResolvedValue("invitacion_vencida");
    await t.leer(-12);
    await pasan(TURNO_MS);
    expect(t.e.permisos[0]?.inservible).toBe("invitacion_vencida");
    const enviados = t.enviar.mock.calls.length;
    await pasan(TURNO_MS * 3);
    expect(t.enviar).toHaveBeenCalledTimes(enviados);
    expect(t.cortar).not.toHaveBeenCalled();
    expect(t.e.envios).toEqual({});
  });

  it("un fallo que puede pasar se sigue reintentando", async () => {
    const t = compartiendo();
    t.enviar.mockResolvedValue("fallo");
    await t.leer(-12);
    await pasan(TURNO_MS);
    const enviados = t.enviar.mock.calls.length;
    await pasan(TURNO_MS);
    expect(t.enviar.mock.calls.length).toBeGreaterThan(enviados);
    expect(t.e.permisos[0]?.inservible).toBeUndefined();
  });

  it("si lo cortó otra ventana, no sale nada", async () => {
    const t = compartiendo();
    await t.leer(-12);
    t.cortado.mockReturnValue(true);
    await pasan(TURNO_MS);
    expect(t.enviar).not.toHaveBeenCalled();
  });
});

describe("lo que pasa de verdad, de punta a punta", () => {
  it("un error, un minuto sin GPS y una lectura nueva: se corta, y vuelve a salir enseguida", async () => {
    const t = compartiendo();
    let bien: PositionCallback = () => undefined;
    let mal: PositionErrorCallback = () => undefined;
    const seguidor = crearSeguidorDeUbicacion({
      gps: () => ({
        watchPosition: (ok, error) => {
          bien = ok;
          mal = error!;
          return 1;
        },
        clearWatch: () => undefined,
        // El GPS está apagado: la lectura suelta también falla.
        getCurrentPosition: (_ok, error) => void setTimeout(() => error!(SIN_SENAL), 18_000),
      }),
      alCambiar: (u) => {
        const leyo = u.actualizadoEn !== t.e.ubicacion.actualizadoEn;
        t.e.ubicacion = u;
        if (leyo) void t.publicador.alLeer();
      },
    });
    t.comprobar.mockImplementation(seguidor.comprobar);
    const SIN_SENAL = { code: 2, PERMISSION_DENIED: 1 } as GeolocationPositionError;
    const lectura = (lat: number) =>
      ({ coords: { latitude: lat, longitude: -77, accuracy: 10 } }) as GeolocationPosition;

    seguidor.permisoAlAbrir("granted");
    bien(lectura(-12));
    await pasan(TURNO_MS);
    expect(t.envio()).toBe("enviada");

    mal(SIN_SENAL);
    await pasan(5 * 60_000);
    const alCortar = t.enviar.mock.calls.length;
    expect(alCortar).toBeLessThanOrEqual(4);
    expect(t.pantalla()).toBe("no_disponible");
    await pasan(5 * 60_000);
    expect(t.enviar).toHaveBeenCalledTimes(alCortar);

    // Vuelve la señal: sin esperar el turno, y sin decir «Revisa tu conexión».
    bien(lectura(-12.3));
    expect(t.pantalla()).toBe("compartiendo");
    expect(t.envio()).toBe("enviando");
    await pasan(0);
    expect(t.latitudes().at(-1)).toBe(-12.3);
    expect(t.enviar).toHaveBeenCalledTimes(alCortar + 1);
    expect(t.envio()).toBe("enviada");
    await pasan(TURNO_MS);
    expect(t.enviar).toHaveBeenCalledTimes(alCortar + 2);
  });

  it("entra otra cuenta con un envío en camino: ni se anota ni se corta el permiso de la primera", async () => {
    const t = compartiendo();
    let terminar: (r: EnvioAlCirculo["resultado"]) => void = () => undefined;
    t.enviar.mockImplementationOnce(() => new Promise((listo) => (terminar = listo)));
    await t.leer(-12);
    await pasan(TURNO_MS);
    expect(t.enviar).toHaveBeenCalledTimes(1);

    // Ana cierra sesión y entra Beto, que no comparte con nadie.
    t.e.dueno = null;
    t.e.permisos = [];
    await pasan(TURNO_MS);
    t.e.dueno = "beto";
    t.cortado.mockReturnValue(true);
    terminar("ok");
    await pasan(TURNO_MS);
    expect(t.enviar).toHaveBeenCalledTimes(1);
    expect(t.cortar).not.toHaveBeenCalled();
    expect(t.e.envios).toEqual({});

    // Ana vuelve: su permiso sigue vivo y se le envía otra vez.
    t.e.dueno = "ana";
    t.e.permisos = [PEPE];
    t.cortado.mockReturnValue(false);
    await t.leer(-12.4);
    await pasan(TURNO_MS);
    expect(t.latitudes().at(-1)).toBe(-12.4);
  });

  it("lo que se esperaba con un permiso no cuenta para el siguiente", async () => {
    const t = compartiendo();
    await pasan(5 * 60_000);
    expect(t.e.sinEnviarDesde).toBe(AHORA + TURNO_MS);
    t.publicador.detener();
    expect(t.e.sinEnviarDesde).toBeNull();
    await t.publicador.publicar([PEPE]);
    expect(t.e.sinEnviarDesde).toBe(Date.now());
  });
});
