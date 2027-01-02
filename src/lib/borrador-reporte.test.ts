import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  anotarEnvio,
  anotarFoto,
  anotarSiSalio,
  dejarBorrador,
  DURA_FUERA_MS,
  ESPERA_ENTRE_MIRADAS_MS,
  escribirBorrador,
  leerBorrador,
  mirarPorLaDuda,
  olvidarBorrador,
  olvidarBorradorDeOtra,
  olvidarEnvio,
  olvidarSiSeBorro,
  retomarBorrador,
  suscribirBorrador,
} from "./borrador-reporte";
import { LIMITES_ANTISYBIL } from "./antisybil";
import { envioParaRepetir, type ResultadoFlujo } from "./flujo-reporte";
import type { Reporte } from "./tipos";

const CUENTA = "u-1";
const TEXTO = { categoria: "infraestructura", descripcion: "Poste caído" } as const;
const PUBLICADO = { ok: true, reporte: {}, corroboro: [] } as unknown as ResultadoFlujo;
const SIN_RESPUESTA: ResultadoFlujo = {
  ok: false,
  codigo: "sin_conexion",
  mensaje: "",
  proximoPermitidoEn: null,
  envio: { clave: "clave-1", idAviso: "aviso-1" },
};
const foto = new File(["x"], "foto.jpg");
const ENVIADO = { ...TEXTO, archivo: null, coordenada: { lat: -12.12191, lng: -77.02972 }, zonaNombreManual: "Surquillo" };
const EL_MIO = { ...TEXTO, id: "aviso-1", zonaNombre: "Surquillo" } as unknown as Reporte;
/** Un envío que contesta cuando se le pide. */
const enviar = () => {
  let contestar: (r: ResultadoFlujo) => void = () => undefined;
  const envio = new Promise<ResultadoFlujo>((listo) => (contestar = listo));
  anotarEnvio(CUENTA, envio, ENVIADO, Date.now());
  return { envio, contestar: async (r: ResultadoFlujo) => (contestar(r), void (await envio)) };
};

beforeEach(() => {
  vi.useFakeTimers();
  olvidarBorrador();
});
afterEach(() => vi.useRealTimers());

describe("el aviso a medio llenar fuera de Reportar (ADR-178)", () => {
  it("sigue ahí al volver, con su foto, y dice que es uno que se dejó", () => {
    escribirBorrador(CUENTA, { ...TEXTO, archivo: foto });
    expect(leerBorrador(CUENTA).retomado).toBe(false);
    dejarBorrador();
    vi.advanceTimersByTime(DURA_FUERA_MS - 1);
    retomarBorrador();
    expect(leerBorrador(CUENTA)).toMatchObject({ ...TEXTO, archivo: foto, retomado: true });
  });

  it("se olvida a los 30 minutos de salir, aunque nadie vuelva", () => {
    const avisar = vi.fn();
    const soltar = suscribirBorrador(avisar);
    escribirBorrador(CUENTA, TEXTO);
    dejarBorrador();
    avisar.mockClear();
    vi.advanceTimersByTime(30 * 60_000);
    expect(avisar).toHaveBeenCalled();
    expect(leerBorrador(CUENTA).descripcion).toBe("");
    soltar();
  });

  it("si el teléfono estuvo dormido y el temporizador no corrió, al volver tampoco se ve", () => {
    escribirBorrador(CUENTA, TEXTO);
    dejarBorrador();
    vi.setSystemTime(Date.now() + DURA_FUERA_MS);
    expect(leerBorrador(CUENTA).descripcion).toBe("");
    anotarFoto(CUENTA, foto);
    expect(leerBorrador(CUENTA).archivo).toBeNull();
    retomarBorrador();
    vi.setSystemTime(Date.now() - DURA_FUERA_MS);
    expect(leerBorrador(CUENTA).descripcion).toBe("");
  });

  it("pasar por otra pantalla más no le da más tiempo; volver a Reportar, sí", () => {
    escribirBorrador(CUENTA, TEXTO);
    dejarBorrador();
    vi.advanceTimersByTime(DURA_FUERA_MS / 2);
    dejarBorrador();
    vi.advanceTimersByTime(DURA_FUERA_MS / 2);
    expect(leerBorrador(CUENTA).descripcion).toBe("");

    escribirBorrador(CUENTA, TEXTO);
    dejarBorrador();
    retomarBorrador();
    vi.advanceTimersByTime(DURA_FUERA_MS * 3);
    expect(leerBorrador(CUENTA).descripcion).toBe("Poste caído");
  });

  it("una categoría sola no es un aviso a medias, pero la foto que llega tarde no se pierde", () => {
    escribirBorrador(CUENTA, { categoria: "infraestructura" });
    dejarBorrador();
    expect(leerBorrador(CUENTA)).toMatchObject({ categoria: null, retomado: false });
    anotarFoto(CUENTA, foto);
    retomarBorrador();
    expect(leerBorrador(CUENTA).archivo).toBe(foto);
  });

  it("otra cuenta no lo ve, y al entrar lo borra", () => {
    escribirBorrador(CUENTA, TEXTO);
    dejarBorrador();
    expect(leerBorrador("u-2").descripcion).toBe("");
    olvidarBorradorDeOtra("u-2");
    retomarBorrador();
    expect(leerBorrador(CUENTA).descripcion).toBe("");
  });
});

describe("un envío cuya respuesta llega con la pantalla cerrada", () => {
  it("si se publicó, no queda nada escrito: solo la respuesta, hasta que alguien la ve", async () => {
    escribirBorrador(CUENTA, { ...TEXTO, archivo: foto });
    const { envio, contestar } = enviar();
    dejarBorrador();
    await contestar(PUBLICADO);
    expect(leerBorrador(CUENTA)).toMatchObject({ categoria: null, descripcion: "", archivo: null, envio });
    retomarBorrador();
    olvidarEnvio(envio);
    expect(leerBorrador(CUENTA).envio).toBeNull();
  });

  it("si no hubo respuesta, sigue escrito y recuerda hasta cuándo repetirlo no publica otro", async () => {
    escribirBorrador(CUENTA, TEXTO);
    const enviadoEn = Date.now();
    const { contestar } = enviar();
    dejarBorrador();
    await contestar(SIN_RESPUESTA);
    expect(leerBorrador(CUENTA)).toMatchObject({
      ...TEXTO,
      envio: null,
      enDuda: { clave: "clave-1", idAviso: "aviso-1", hasta: enviadoEn + LIMITES_ANTISYBIL.esperaMismaZonaMs },
    });
  });

  it("dónde se mandó se guarda redondeado y solo los 15 minutos en que se puede repetir", async () => {
    escribirBorrador(CUENTA, TEXTO);
    const { contestar } = enviar();
    await contestar(SIN_RESPUESTA);
    dejarBorrador();
    const duda = () => leerBorrador(CUENTA).enDuda;
    expect(duda()?.lugar).toEqual({ coordenada: { lat: -12.122, lng: -77.03 }, zonaNombreManual: "Surquillo" });
    vi.advanceTimersByTime(LIMITES_ANTISYBIL.esperaMismaZonaMs - 1);
    expect(envioParaRepetir(duda(), Date.now())).toMatchObject({ descripcion: "Poste caído", envio: "clave-1" });
    vi.advanceTimersByTime(1);
    expect(JSON.stringify(leerBorrador(CUENTA))).not.toMatch(/12\.12|77\.0/);
    expect(envioParaRepetir(duda(), Date.now())).toBeNull();
    // La duda sigue: nadie ha dicho que no salió.
    expect(duda()?.idAviso).toBe("aviso-1");
  });

  it("si mientras tanto se empezó otro aviso, ese no se toca", async () => {
    escribirBorrador(CUENTA, TEXTO);
    const { envio, contestar } = enviar();
    olvidarBorrador();
    escribirBorrador(CUENTA, { categoria: "actividad_sospechosa", descripcion: "Otro" });
    await contestar(PUBLICADO);
    olvidarEnvio(envio);
    expect(leerBorrador(CUENTA).descripcion).toBe("Otro");
  });

  it("borrar el aviso que quizá salió también olvida lo escrito; borrar otro, no", async () => {
    escribirBorrador(CUENTA, TEXTO);
    olvidarSiSeBorro(EL_MIO);
    expect(leerBorrador(CUENTA).descripcion).toBe("Poste caído");
    const { contestar } = enviar();
    await contestar(SIN_RESPUESTA);
    // Dice lo mismo, pero es uno de ayer.
    olvidarSiSeBorro({ ...EL_MIO, id: "aviso-0" });
    expect(leerBorrador(CUENTA).descripcion).toBe("Poste caído");
    olvidarSiSeBorro(EL_MIO);
    expect(leerBorrador(CUENTA).descripcion).toBe("");
  });

  it("si ya lo había cambiado, borrar el que mandó quita la duda y deja lo escrito", async () => {
    escribirBorrador(CUENTA, TEXTO);
    await enviar().contestar(SIN_RESPUESTA);
    escribirBorrador(CUENTA, { descripcion: "Otro poste" });
    olvidarSiSeBorro(EL_MIO);
    expect(leerBorrador(CUENTA)).toMatchObject({ descripcion: "Otro poste", enDuda: null });
  });
});

describe("la lista trae el aviso que estaba en duda", () => {
  beforeEach(async () => {
    escribirBorrador(CUENTA, { ...TEXTO, archivo: null });
    await enviar().contestar(SIN_RESPUESTA);
  });

  it("fuera de Reportar se olvida lo escrito y queda solo la respuesta", async () => {
    dejarBorrador();
    anotarSiSalio([{ ...EL_MIO, id: "otro" }]);
    expect(leerBorrador(CUENTA).descripcion).toBe("Poste caído");
    anotarSiSalio([EL_MIO]);
    const { envio, ...resto } = leerBorrador(CUENTA);
    expect(resto).toEqual({ categoria: null, descripcion: "", archivo: null, enDuda: null, retomado: false });
    expect(await envio).toEqual({ ok: true, reporte: EL_MIO, corroboro: [], yaHabiaSalido: true });
  });

  it("con Reportar a la vista no quita nada de la pantalla: lo dice, y lo escrito se olvida al salir", () => {
    anotarSiSalio([EL_MIO]);
    expect(leerBorrador(CUENTA)).toMatchObject({ ...TEXTO, envio: null, enDuda: { salio: EL_MIO } });
    dejarBorrador();
    expect(leerBorrador(CUENTA)).toMatchObject({ descripcion: "", enDuda: null });
    expect(leerBorrador(CUENTA).envio).not.toBeNull();
  });

  it("si la persona ya lo había cambiado, lo suyo es otro aviso y no se borra", () => {
    escribirBorrador(CUENTA, { descripcion: "Otro poste" });
    dejarBorrador();
    anotarSiSalio([EL_MIO]);
    expect(leerBorrador(CUENTA)).toMatchObject({ descripcion: "Otro poste", enDuda: null, envio: null });
  });

  it("también lo reconoce pasados los 15 minutos", () => {
    dejarBorrador();
    vi.advanceTimersByTime(16 * 60_000);
    anotarSiSalio([EL_MIO]);
    expect(leerBorrador(CUENTA)).toMatchObject({ descripcion: "", enDuda: null });
  });
});

describe("con un envío en duda, entrar donde se busca lee la lista (V2-210)", () => {
  const PANTALLAS = ["/reportar", "/mapa", "/cuenta"];
  const conDuda = async () => {
    escribirBorrador(CUENTA, TEXTO);
    await enviar().contestar(SIN_RESPUESTA);
  };

  it("sin duda no se pide nada de más", async () => {
    expect(PANTALLAS.map((p) => mirarPorLaDuda(p, null, Date.now()))).toEqual([null, null, null]);
    escribirBorrador(CUENTA, TEXTO);
    expect(mirarPorLaDuda("/mapa", null, Date.now())).toBeNull();
    await enviar().contestar(PUBLICADO);
    expect(mirarPorLaDuda("/mapa", null, Date.now())).toBeNull();
  });

  it("con duda, en Reportar, Mapa y Cuenta; en las demás, no", async () => {
    await conDuda();
    for (const p of PANTALLAS) expect(mirarPorLaDuda(p, null, Date.now())).not.toBeNull();
    for (const p of ["/", "/circulo", "/arquitectura"]) expect(mirarPorLaDuda(p, null, Date.now())).toBeNull();
  });

  it("ir y venir entre pantallas no la pide cada vez; un intento nuevo sin respuesta, sí", async () => {
    await conDuda();
    const primera = mirarPorLaDuda("/mapa", null, Date.now());
    vi.advanceTimersByTime(ESPERA_ENTRE_MIRADAS_MS - 1);
    expect(mirarPorLaDuda("/cuenta", primera, Date.now())).toBeNull();
    await enviar().contestar(SIN_RESPUESTA);
    expect(mirarPorLaDuda("/cuenta", primera, Date.now())).not.toBeNull();
    vi.advanceTimersByTime(ESPERA_ENTRE_MIRADAS_MS);
    expect(mirarPorLaDuda("/cuenta", primera, Date.now())).not.toBeNull();
  });

  it("mientras se comprueba, o si la lista ya lo trajo, no hace falta", async () => {
    await conDuda();
    const { contestar } = enviar();
    expect(mirarPorLaDuda("/reportar", null, Date.now())).toBeNull();
    await contestar(SIN_RESPUESTA);
    anotarSiSalio([EL_MIO]);
    expect(mirarPorLaDuda("/mapa", null, Date.now())).toBeNull();
  });
});
