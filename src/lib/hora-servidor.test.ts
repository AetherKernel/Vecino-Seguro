import { afterEach, describe, expect, it, vi } from "vitest";
import { aplicarLectura, borrarPuntosVencidos, estadoDeContacto, type ContactoCirculo } from "./circulo";
import { terminadosHacePoco } from "./circulo-compartir";
import { leerInvitacion, codificarInvitacion, plazoDeInvitacion, vigenciaDe } from "./circulo-vinculos";
import { crearRelojDelServidor, horaDelServidor, pedirConHora, pedirHora } from "./hora-servidor";

const MINUTO = 60_000;
const INICIO = Date.UTC(2026, 11, 31, 19, 0, 0);

/** Un teléfono con su reloj corrido `error` ms respecto del servidor. El tiempo real lo mueve la prueba. */
function mundo() {
  const real = { t: INICIO };
  const telefono = (error: number) => {
    const e = { error, dormido: 0 };
    const reloj = crearRelojDelServidor({
      local: () => real.t + e.error,
      corrido: () => real.t - INICIO - e.dormido,
    });
    /** Una respuesta que tardó `ida` + `vuelta`; `Date` viene en segundos enteros. */
    const responde = (ida = 40, vuelta = 40) => {
      const salida = reloj.alSalir();
      real.t += ida;
      const fecha = new Date(real.t).toUTCString();
      real.t += vuelta;
      reloj.anotar(fecha, salida);
    };
    return { e, reloj, responde };
  };
  return { real, telefono };
}

describe("la hora del servidor (ADR-173)", () => {
  it("no se sabe hasta la primera respuesta; desde ahí avanza sola", () => {
    const { real, telefono } = mundo();
    const { reloj, responde } = telefono(20 * MINUTO);
    expect(reloj.ahora()).toBeNull();
    responde();
    real.t += 30 * MINUTO;
    expect(Math.abs((reloj.ahora() ?? 0) - real.t)).toBeLessThan(1_000);
  });

  it("cada respuesta acota la cuenta: una lenta no la empeora", () => {
    const { real, telefono } = mundo();
    const { reloj, responde } = telefono(0);
    responde();
    responde(9_000, 500);
    expect(Math.abs((reloj.ahora() ?? 0) - real.t)).toBeLessThan(1_000);
  });

  it("si cambian la hora del teléfono, en cualquier sentido, no se sabe hasta la próxima respuesta", () => {
    for (const cambio of [-10 * MINUTO, 10 * MINUTO]) {
      const { real, telefono } = mundo();
      const { e, reloj, responde } = telefono(0);
      responde();
      e.error = cambio;
      expect(reloj.ahora()).toBeNull();
      responde();
      expect(Math.abs((reloj.ahora() ?? 0) - real.t)).toBeLessThan(1_000);
    }
  });

  it("si el teléfono durmió y su reloj se detuvo, tampoco se da por sabida", () => {
    const { real, telefono } = mundo();
    const { e, reloj, responde } = telefono(0);
    responde();
    real.t += 5 * MINUTO;
    e.dormido = 5 * MINUTO;
    expect(reloj.ahora()).toBeNull();
  });

  it("no usa una respuesta sin hora, ni la que esperó mientras el teléfono dormía", () => {
    const { real, telefono } = mundo();
    const { e, reloj } = telefono(0);
    reloj.anotar(null, reloj.alSalir());
    reloj.anotar("ayer", reloj.alSalir());
    const salida = reloj.alSalir();
    const fecha = new Date(real.t).toUTCString();
    real.t += 5 * MINUTO;
    e.dormido = 5 * MINUTO;
    reloj.anotar(fecha, salida);
    expect(reloj.ahora()).toBeNull();
  });

  it("avisa cada vez que se empieza a saber, no en cada respuesta", () => {
    const { telefono } = mundo();
    const { e, reloj, responde } = telefono(0);
    const avisar = vi.fn();
    const dejar = reloj.alSaberla(avisar);
    responde();
    responde();
    expect(avisar).toHaveBeenCalledTimes(1);
    e.error = -MINUTO;
    responde();
    expect(avisar).toHaveBeenCalledTimes(2);
    dejar();
    e.error = MINUTO;
    responde();
    expect(avisar).toHaveBeenCalledTimes(2);
    expect(reloj.vecesSabida()).toBe(3);
  });
});

describe("la hora se corrige", () => {
  it("durmió y le atrasaron el reloj lo mismo: al responder el servidor se revisan los plazos y el punto se borra", () => {
    const { real, telefono } = mundo();
    const { e, reloj, responde } = telefono(0);
    responde();
    let lista = [
      {
        id: "c", origen: "vinculo", compartiendo: true, coordenada: { lat: -12.05, lng: -77.03 }, precisionM: 9,
        actualizadoEn: real.t, comparteHasta: real.t + 15 * MINUTO,
      } as ContactoCirculo,
    ];
    // Lo que hace el proveedor del Círculo cuando le avisan.
    reloj.alSaberla(() => (lista = [...borrarPuntosVencidos(lista, reloj.ahora())]));

    real.t += 16 * MINUTO;
    e.dormido = 16 * MINUTO;
    e.error = -16 * MINUTO;
    // Las dos diferencias se anulan: por sí solo, el teléfono no puede notarlo.
    expect(lista[0]?.coordenada).not.toBeNull();
    responde();
    expect(Math.abs((reloj.ahora() ?? 0) - real.t)).toBeLessThan(1_000);
    expect(lista[0]?.coordenada).toBeNull();
  });
});

describe("el plazo se cumple a la misma hora en los dos teléfonos", () => {
  const punto = { lat: -12.05, lng: -77.03 };

  it.each([
    ["quien mira, 10 min atrasado", -10, 0],
    ["quien comparte, 10 min adelantado", 0, 10],
    ["quien comparte, 10 min atrasado", 0, -10],
    ["quien mira, 10 min adelantado", 10, 0],
    ["quien comparte, 20 min atrasado", 0, -20],
    ["los dos mal, en sentidos opuestos", 15, -15],
  ])("%s", (_caso, errorMira, errorComparte) => {
    const { real, telefono } = mundo();
    const mira = telefono(errorMira * MINUTO);
    const comparte = telefono(errorComparte * MINUTO);
    mira.responde();
    comparte.responde();
    const deMira = () => mira.reloj.ahora() ?? NaN;
    const deComparte = () => comparte.reloj.ahora() ?? NaN;

    // El código se puede leer aunque los relojes no coincidan.
    const codigo = codificarInvitacion({
      v: 2, id: "A".repeat(22), k: "MTIzNDU2Nzg5MDEyMzQ1Ng", alias: "ana", expiraEn: plazoDeInvitacion(deMira()),
    });
    expect(leerInvitacion(codigo, deComparte()).estado).toBe("vigente");

    const permiso = {
      vinculoId: "v", clave: "k", aliasObservador: "ana",
      otorgadoEn: deComparte(), expiraEn: deComparte() + 15 * MINUTO, revocadoEn: null,
    };
    const contacto = {
      compartiendo: false, coordenada: null, actualizadoEn: 0, origen: "vinculo", invitacionExpiraEn: 0,
    } as unknown as ContactoCirculo;
    const verdaderoFin = real.t + 15 * MINUTO;
    const enviar = () => {
      const posicion = {
        coordenada: punto, precisionM: 10, timestamp: deComparte(), alias: "beto", expiraEn: permiso.expiraEn,
      };
      Object.assign(contacto, aplicarLectura(contacto, { revocado: false, posicion }, deMira()));
    };
    enviar();
    real.t = verdaderoFin - 3_000;
    enviar();
    expect(estadoDeContacto(contacto, deMira())).toBe("en_linea");
    expect(vigenciaDe(permiso, deComparte())).toBe("activo");

    real.t = verdaderoFin + 3_000;
    expect(estadoDeContacto(contacto, deMira())).toBe("plazo_terminado");
    expect(terminadosHacePoco([permiso], deComparte())).toHaveLength(1);
    // Los dos leen la misma hora de fin: es el mismo número, no una cuenta de cada uno.
    expect(contacto.comparteHasta).toBe(permiso.expiraEn);
  });

  it("terminado, el punto se borra: ni otra hora ni volver a abrir la app lo devuelven", () => {
    const fin = INICIO + MINUTO;
    const contacto = {
      id: "c", origen: "vinculo", compartiendo: true, coordenada: punto, precisionM: 9, actualizadoEn: INICIO, comparteHasta: fin,
    } as ContactoCirculo;
    const lista = [contacto];
    expect(borrarPuntosVencidos(lista, fin - 1)).toBe(lista);
    expect(borrarPuntosVencidos(lista, null)).toBe(lista);
    const [borrado] = JSON.parse(JSON.stringify(borrarPuntosVencidos(lista, fin))) as ContactoCirculo[];
    expect(borrado).toMatchObject({ coordenada: null, precisionM: null, comparteHasta: fin });
    for (const hora of [INICIO, fin + MINUTO, null]) {
      expect(estadoDeContacto(borrado as ContactoCirculo, hora)).toBe("plazo_terminado");
    }
  });
});

describe("preguntar la hora", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("sin conexión no se sabe; con ella basta una consulta para todos los que esperan", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("sin red"))));
    expect(await pedirHora()).toBeNull();

    // Un 404 de Next, sin backend detrás, también trae la hora.
    const consulta = vi.fn(async () => new Response("", { status: 404, headers: { date: new Date().toUTCString() } }));
    vi.stubGlobal("fetch", consulta);
    const [una, otra] = await Promise.all([pedirHora(), pedirHora()]);
    expect(una).not.toBeNull();
    expect(otra).toBe(una);
    expect(consulta).toHaveBeenCalledTimes(1);
    expect(consulta).toHaveBeenCalledWith("/api/salud", expect.objectContaining({ cache: "no-store" }));
    expect(horaDelServidor()).not.toBeNull();
  });

  it("no usa copias guardadas: su hora sería vieja", async () => {
    const consulta = vi.fn(async () => new Response("{}"));
    vi.stubGlobal("fetch", consulta);
    await pedirConHora("/api/x", { method: "PUT" });
    expect(consulta).toHaveBeenCalledWith("/api/x", { method: "PUT", cache: "no-store" });
  });
});
