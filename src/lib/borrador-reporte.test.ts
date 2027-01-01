import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  anotarEnvio,
  anotarFoto,
  dejarBorrador,
  DURA_FUERA_MS,
  escribirBorrador,
  leerBorrador,
  olvidarBorrador,
  olvidarBorradorDeOtra,
  olvidarEnvio,
  olvidarSiSeBorro,
  retomarBorrador,
  suscribirBorrador,
} from "./borrador-reporte";
import { LIMITES_ANTISYBIL } from "./antisybil";
import type { ResultadoFlujo } from "./flujo-reporte";

const CUENTA = "u-1";
const TEXTO = { categoria: "infraestructura", descripcion: "Poste caído" } as const;
const PUBLICADO = { ok: true, reporte: {}, corroboro: [] } as unknown as ResultadoFlujo;
const SIN_RESPUESTA: ResultadoFlujo = {
  ok: false,
  codigo: "sin_conexion",
  mensaje: "",
  proximoPermitidoEn: null,
  sinRespuesta: true,
};
const foto = new File(["x"], "foto.jpg");
/** Un envío que contesta cuando se le pide. */
const enviar = () => {
  let contestar: (r: ResultadoFlujo) => void = () => undefined;
  const envio = new Promise<ResultadoFlujo>((listo) => (contestar = listo));
  anotarEnvio(CUENTA, envio, Date.now());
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
      enDudaHasta: enviadoEn + LIMITES_ANTISYBIL.esperaMismaZonaMs,
    });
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
    olvidarSiSeBorro(TEXTO);
    expect(leerBorrador(CUENTA).descripcion).toBe("Poste caído");
    const { contestar } = enviar();
    await contestar(SIN_RESPUESTA);
    olvidarSiSeBorro({ ...TEXTO, descripcion: "Otro poste" });
    expect(leerBorrador(CUENTA).descripcion).toBe("Poste caído");
    olvidarSiSeBorro(TEXTO);
    expect(leerBorrador(CUENTA).descripcion).toBe("");
  });
});
