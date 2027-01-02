import { describe, expect, it, vi } from "vitest";
import {
  crearReporte,
  diceLoMismo,
  dudaTrasEnviar,
  envioParaRepetir,
  irAlPaso,
  TEXTO_ES_OTRO_AVISO,
  textoEnvioEnDuda,
  type AvancePaso,
  type DependenciasFlujo,
  type EtapaFlujo,
  type PasoReporte,
  type ResultadoFlujo,
} from "./flujo-reporte";
import { truncarCoordenada } from "./geo";
import type { AdaptadorRegistro } from "./registro";
import { crearAdaptadorSimulado } from "./registro/simulado";
import type { AlmacenLocal, EstadoLocal } from "./registro/local";
import type { AdaptadorEvidencia } from "./storage";
import type { Evidencia, Identidad } from "./tipos";

const AHORA = 1_754_500_000_000;
const IDENTIDAD: Identidad = {
  seudonimo: "vecino-0001",
  direccion: `0x${"a".repeat(40)}`,
  creadoEn: AHORA,
  simulado: true,
};
const CENTRO = { lat: -12.046, lng: -77.043 };

function almacen(): AlmacenLocal {
  let estado: EstadoLocal | null = null;
  return { cargar: () => estado, guardar: (e) => void (estado = e), limpiar: () => void (estado = null) };
}

const EVIDENCIA: Evidencia = { cid: "bafyfoto", miniatura: "data:image/jpeg;base64,AAAA", bytes: 123, simulado: true };

function deps(registro?: AdaptadorRegistro) {
  const subir = vi.fn(async () => EVIDENCIA);
  const evidencia: AdaptadorEvidencia = {
    id: "simulado",
    simulado: true,
    subir,
    urlGateway: (cid) => `ipfs://${cid}`,
  };
  const d: DependenciasFlujo = {
    registro: registro ?? crearAdaptadorSimulado({ almacen: almacen(), ahora: () => AHORA, sembrar: async () => [] }),
    evidencia,
    ahora: () => AHORA,
  };
  return { d, subir };
}

const base = (over: Partial<Parameters<typeof crearReporte>[0]> = {}) => ({
  categoria: "infraestructura" as const,
  descripcion: "  Poste sin luz  ",
  coordenada: { lat: -12.046412345, lng: -77.042845678 },
  archivo: null,
  identidad: IDENTIDAD,
  reportesPrevios: [],
  ...over,
});

describe("flujo de reporte", () => {
  it("sin foto: valida, guarda y avisa las etapas en orden", async () => {
    const { d, subir } = deps();
    const etapas: EtapaFlujo[] = [];
    const r = await crearReporte(base(), d, (e) => etapas.push(e));

    expect(r.ok).toBe(true);
    expect(etapas).toEqual(["validando", "guardando", "listo"]);
    expect(subir).not.toHaveBeenCalled();
    if (r.ok) {
      expect(r.reporte.descripcion).toBe("Poste sin luz");
      expect(r.reporte.coordenada).toEqual(CENTRO);
    }
  });

  it("con foto: la sube antes de guardar y conserva la miniatura en el reporte", async () => {
    const { d, subir } = deps();
    const etapas: EtapaFlujo[] = [];
    const archivo = new File(["x"], "foto.jpg", { type: "image/jpeg" });
    const r = await crearReporte(base({ archivo }), d, (e) => etapas.push(e));

    expect(subir).toHaveBeenCalledOnce();
    expect(etapas).toEqual(["validando", "subiendo_evidencia", "guardando", "listo"]);
    expect(r.ok && r.reporte.evidencia?.cid).toBe("bafyfoto");
    expect(r.ok && r.reporte.evidencia?.miniatura).toBe(EVIDENCIA.miniatura);
  });

  it("el limite anti-bots corta ANTES de subir la foto", async () => {
    const { d, subir } = deps();
    const archivo = new File(["x"], "foto.jpg", { type: "image/jpeg" });
    const primero = await crearReporte(base(), d);
    expect(primero.ok).toBe(true);
    if (!primero.ok) return;

    const etapas: EtapaFlujo[] = [];
    const segundo = await crearReporte(
      base({ archivo, reportesPrevios: [primero.reporte] }),
      d,
      (e) => etapas.push(e),
    );

    expect(segundo.ok).toBe(false);
    if (!segundo.ok) {
      expect(segundo.codigo).toBe("zona_en_espera");
      expect(segundo.proximoPermitidoEn).not.toBeNull();
    }
    expect(subir).not.toHaveBeenCalled();
    expect(etapas).toEqual(["validando"]);
  });

  it("un envio sin respuesta se vuelve a mandar aunque la lista ya traiga ese aviso (ADR-157)", async () => {
    const { d } = deps();
    const primero = await crearReporte(base(), d);
    if (!primero.ok) throw new Error("no se publico");

    const publicarReporte = vi.fn(async () => ({ ok: true as const, reporte: primero.reporte, corroboro: [] }));
    const otra = deps({ ...d.registro, publicarReporte }).d;
    const r = await crearReporte(base({ reportesPrevios: [primero.reporte], envio: "clave-1" }), otra);

    expect(r.ok && r.reporte.id).toBe(primero.reporte.id);
    // Lleva la clave de la primera vez: texto sin espacios de sobra y punto redondeado.
    const aviso = {
      categoria: "infraestructura",
      descripcion: "Poste sin luz",
      coordenada: CENTRO,
      zonaNombreManual: null,
    };
    expect(publicarReporte).toHaveBeenCalledWith({ ...aviso, evidencia: null, miniatura: null, envio: "clave-1" }, IDENTIDAD);
  });

  it("lo que el registro rechaza llega tal cual, sin pasar por 'listo'", async () => {
    const registro: AdaptadorRegistro = {
      ...deps().d.registro,
      publicarReporte: async () => ({
        ok: false,
        codigo: "sin_conexion",
        mensaje: "No hay red.",
        proximoPermitidoEn: null,
      }),
    };
    const { d } = deps(registro);
    const etapas: EtapaFlujo[] = [];
    const r = await crearReporte(base(), d, (e) => etapas.push(e));

    expect(r).toEqual({ ok: false, codigo: "sin_conexion", mensaje: "No hay red.", proximoPermitidoEn: null });
    expect(etapas).not.toContain("listo");
  });

  it("si algo lanza, devuelve un error legible en lugar de romper la pantalla", async () => {
    const { d } = deps();
    d.evidencia.subir = async () => {
      throw new Error("IPFS caido");
    };
    const r = await crearReporte(base({ archivo: new File(["x"], "f.jpg") }), d);
    expect(!r.ok && r.codigo).toBe("error");
    expect(!r.ok && r.mensaje).toContain("IPFS caido");
  });
});

describe("un envío sin respuesta quizá salió (ADR-157)", () => {
  const QUINCE_MIN = 15 * 60_000;
  const ENVIO = { clave: "clave-1", idAviso: "aviso-1" };
  const falla = (codigo: string, envio?: typeof ENVIO) =>
    ({ ok: false, codigo, mensaje: "x", proximoPermitidoEn: null, envio }) as Parameters<typeof dudaTrasEnviar>[1];
  const ENVIADO = {
    categoria: "infraestructura" as const,
    descripcion: "Poste sin luz ",
    archivo: null,
    coordenada: { lat: -12.04642, lng: -77.04284 },
    zonaNombreManual: "Breña",
  };
  const EN_DUDA = dudaTrasEnviar(null, falla("sin_conexion", ENVIO), ENVIADO, AHORA);

  it("queda en duda 15 minutos desde el último intento, con lo que se mandó y el punto redondeado", () => {
    expect(EN_DUDA).toEqual({
      ...ENVIO,
      hasta: AHORA + QUINCE_MIN,
      aviso: { categoria: "infraestructura", descripcion: "Poste sin luz ", archivo: null },
      lugar: { coordenada: truncarCoordenada(ENVIADO.coordenada), zonaNombreManual: "Breña" },
      salio: null,
    });
    expect(dudaTrasEnviar(EN_DUDA, falla("sin_conexion", ENVIO), ENVIADO, AHORA + 60_000)?.hasta).toBe(AHORA + 60_000 + QUINCE_MIN);
  });

  it("solo un aviso publicado la aclara: ningún fallo la crea ni la borra, tampoco los límites (V2-208)", () => {
    for (const codigo of ["limite_horario", "zona_en_espera", "error", "servicio_ocupado", "no_autenticado", "limite_tasa"]) {
      expect(dudaTrasEnviar(null, falla(codigo), ENVIADO, AHORA)).toBeNull();
      expect(dudaTrasEnviar(EN_DUDA, falla(codigo), ENVIADO, AHORA)).toBe(EN_DUDA);
    }
    expect(dudaTrasEnviar(EN_DUDA, { ok: true } as ResultadoFlujo, ENVIADO, AHORA)).toBeNull();
  });

  it("se repite tal cual salió, con su clave, y solo a tiempo (V2-207)", () => {
    expect(envioParaRepetir(EN_DUDA, AHORA + QUINCE_MIN - 1)).toEqual({
      ...ENVIADO,
      coordenada: truncarCoordenada(ENVIADO.coordenada),
      envio: "clave-1",
    });
    expect(envioParaRepetir(EN_DUDA, AHORA + QUINCE_MIN)).toBeNull();
    expect(envioParaRepetir(null, AHORA)).toBeNull();
  });

  it("con otro texto, otra categoría u otra foto ya no es el mismo", () => {
    if (!EN_DUDA) throw new Error("sin duda");
    const pantalla = { categoria: "infraestructura" as const, descripcion: "Poste sin luz", archivo: null };
    expect(diceLoMismo(EN_DUDA, pantalla)).toBe(true);
    expect(diceLoMismo(EN_DUDA, { ...pantalla, descripcion: "Un bache" })).toBe(false);
    expect(diceLoMismo(EN_DUDA, { ...pantalla, categoria: "actividad_sospechosa" })).toBe(false);
    expect(diceLoMismo(EN_DUDA, { ...pantalla, archivo: new File(["x"], "f.jpg") })).toBe(false);
  });

  it("dice hasta qué hora comprobarlo no publica dos veces", () => {
    const hasta = new Date(2026, 11, 28, 15, 45, 50).getTime();
    expect(textoEnvioEnDuda(hasta, "Comprobar mi aviso", hasta - 1)).toBe(
      "Puede que tu aviso ya haya salido. Toca «Comprobar mi aviso» antes de las 15:45 para saberlo: no sale dos veces, aunque ya no estés ahí.",
    );
  });

  it("pasada la hora ya no dice que repetirlo no duplica: pide buscarlo antes en el Mapa (V2-142)", () => {
    for (const boton of ["Reintentar", "Publicar aviso"]) {
      expect(textoEnvioEnDuda(AHORA, boton, AHORA)).toBe(
        `Puede que tu aviso ya haya salido. Antes de tocar «${boton}», búscalo en el Mapa: si lo mandas otra vez, puede salir dos veces.`,
      );
      expect(textoEnvioEnDuda(AHORA, boton, AHORA - 1)).toContain("no sale dos veces");
    }
    expect(TEXTO_ES_OTRO_AVISO).not.toMatch(/no (sale|se publica)/);
  });

  it("la duda llega del registro a la pantalla; en el modo que guarda en el teléfono no existe", async () => {
    const { d } = deps();
    d.registro.publicarReporte = async () => ({ ...falla("sin_conexion", ENVIO), sinRespuesta: true }) as never;
    expect(await crearReporte(base(), d)).toMatchObject({ ok: false, envio: ENVIO });
    // Si falla antes de enviar, como al subir la foto, no salió.
    d.evidencia.subir = async () => {
      throw new Error("sin red");
    };
    expect(await crearReporte(base({ archivo: new File(["x"], "f.jpg") }), d)).not.toHaveProperty("envio");
  });
});

describe("irAlPaso: por qué lado entra cada paso", () => {
  const recorre = (...pasos: PasoReporte[]) =>
    pasos.reduce<AvancePaso>(irAlPaso, { paso: "categoria", lado: 0, cambios: 0 });

  it("adelante entra por la derecha y al volver por la izquierda", () => {
    expect(recorre("detalle")).toEqual({ paso: "detalle", lado: 1, cambios: 1 });
    expect(recorre("detalle", "categoria")).toEqual({ paso: "categoria", lado: -1, cambios: 2 });
    expect(recorre("detalle", "enviando", "resultado").lado).toBe(1);
    // «Volver a mi aviso» y «Otro aviso».
    expect(recorre("detalle", "enviando", "resultado", "detalle").lado).toBe(-1);
    expect(recorre("detalle", "enviando", "resultado", "categoria").lado).toBe(-1);
  });

  it("«Reintentar» pasa por el detalle sin mostrarlo: se ve avanzar", () => {
    expect(recorre("detalle", "enviando", "resultado", "detalle", "enviando").lado).toBe(1);
  });

  it("pedir el paso en que ya se está no mueve nada", () => {
    const aqui = recorre("detalle");
    expect(irAlPaso(aqui, "detalle")).toBe(aqui);
  });
});
