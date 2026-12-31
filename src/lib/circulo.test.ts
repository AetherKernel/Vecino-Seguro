import { describe, expect, it } from "vitest";
import {
  FRESCURA_UBICACION_MS,
  agruparAvisos,
  avisosParaElTelefono,
  claveAviso,
  conUbicacionVigente,
  perdioFrescura,
  proximoVencimiento,
  estadoDeContacto,
  avisosConPunto,
  borrarPuntosVencidos,
  evaluarAvisos,
  reporteMasCercano,
  sinPuntoInventado,
  telefonoParaLlamar,
  ubicacionValeHasta,
  validarTelefono,
  type AvisoCercania,
  type ContactoCirculo,
} from "./circulo";
import type { Reporte } from "./tipos";

const AHORA = 1_754_500_000_000;
const MINUTO = 60_000;

const CASA = { lat: -12.0464, lng: -77.0428 };
const A_200_M = { lat: -12.0482, lng: -77.0428 };
const A_2_KM = { lat: -12.0644, lng: -77.0428 };

const contacto = (over: Partial<ContactoCirculo> = {}): ContactoCirculo => ({
  id: "c1",
  nombre: "Mama",
  telefono: "+51 987 654 321",
  relacion: "Madre",
  alias: "vecina-3311",
  compartiendo: true,
  coordenada: CASA,
  actualizadoEn: AHORA - MINUTO,
  radioAvisoM: 500,
  origen: "vinculo",
  ...over,
});

const reporte = (over: Partial<Reporte> = {}): Reporte =>
  ({
    id: "r1",
    categoria: "actividad_sospechosa",
    descripcion: "Moto dando vueltas",
    coordenada: A_200_M,
    zonaId: "z1",
    zonaNombre: "Cercado de Lima",
    creadoEn: AHORA - 5 * MINUTO,
    autorSeudonimo: "vecino-0001",
    contentHash: "0xabc",
    evidencia: null,
    registro: {
      secuencia: 1,
      hashEntrada: "0xabc",
      hashAnterior: "0x0",
      registradoEn: AHORA,
      simulado: true,
    },
    corroboraciones: 0,
    oculto: false,
    esMio: false,
    corroboradoPorMi: false,
    escalamiento: null,
    esSemilla: false,
    ...over,
  }) as Reporte;

describe("contacto agregado a mano (ADR-156)", () => {
  // Así quedaba guardado al encender «Comparte su ubicación»; los muy antiguos no traen `origen`.
  const encendidos = (["manual", undefined] as const).map((origen) => contacto({ origen }));

  it("no tiene ubicación: ni en la ficha, ni en el mapa, ni en avisos", () => {
    for (const c of encendidos) {
      expect(estadoDeContacto(c, AHORA)).toBe("sin_compartir");
      expect(evaluarAvisos([c], [reporte()], AHORA, new Set())).toEqual([]);
    }
  });

  it("el punto inventado ya guardado se quita sin perder el contacto", () => {
    for (const c of encendidos) {
      expect(sinPuntoInventado(c)).toEqual({
        ...c,
        compartiendo: false,
        coordenada: null,
        actualizadoEn: 0,
      });
    }
  });

  it("los vinculados y los de demostración conservan su punto", () => {
    for (const origen of ["vinculo", "demo"] as const) {
      const c = contacto({ origen });
      expect(sinPuntoInventado(c)).toBe(c);
    }
  });

  it("la posición inventada de demostración sale en pantalla pero no suena en el teléfono", () => {
    const demo = contacto({ id: "demo-mama", origen: "demo" });
    const real = contacto({ id: "v-1" });
    const avisos = evaluarAvisos([demo, real], [reporte()], AHORA, new Set());
    expect(avisos.map((a) => a.contactoId).sort()).toEqual(["demo-mama", "v-1"]);
    expect(avisosParaElTelefono(avisos, [demo, real]).map((a) => a.contactoId)).toEqual(["v-1"]);
  });
});

describe("estado del contacto", () => {
  it("en linea cuando comparte y su posicion es fresca", () => {
    expect(estadoDeContacto(contacto(), AHORA)).toBe("en_linea");
  });

  it("sin senal cuando la ultima posicion es vieja", () => {
    const viejo = contacto({ actualizadoEn: AHORA - FRESCURA_UBICACION_MS - MINUTO });
    expect(estadoDeContacto(viejo, AHORA)).toBe("sin_senal");
  });

  it("sin compartir cuando lo desactivo", () => {
    expect(estadoDeContacto(contacto({ compartiendo: false }), AHORA)).toBe("sin_compartir");
  });

  it("sin compartir cuando nunca llego una posicion", () => {
    expect(estadoDeContacto(contacto({ coordenada: null }), AHORA)).toBe("sin_compartir");
  });
});

describe("avisos por cercania al contacto", () => {
  it("avisa cuando el reporte cae dentro del radio", () => {
    const avisos = evaluarAvisos([contacto()], [reporte()], AHORA, new Set());
    expect(avisos).toHaveLength(1);
    expect(avisos[0]?.contactoNombre).toBe("Mama");
    expect(avisos[0]?.distanciaM).toBeGreaterThan(150);
    expect(avisos[0]?.distanciaM).toBeLessThan(250);
  });

  it("no avisa si el reporte esta fuera del radio", () => {
    const avisos = evaluarAvisos([contacto()], [reporte({ coordenada: A_2_KM })], AHORA, new Set());
    expect(avisos).toEqual([]);
  });

  it("respeta un radio mas amplio configurado por el usuario", () => {
    const lejos = contacto({ radioAvisoM: 2500 });
    const avisos = evaluarAvisos([lejos], [reporte({ coordenada: A_2_KM })], AHORA, new Set());
    expect(avisos).toHaveLength(1);
  });

  it("no avisa por reportes viejos", () => {
    const avisos = evaluarAvisos(
      [contacto()],
      [reporte({ creadoEn: AHORA - 31 * MINUTO })],
      AHORA,
      new Set(),
    );
    expect(avisos).toEqual([]);
  });

  it("ignora reportes con fecha futura", () => {
    const avisos = evaluarAvisos(
      [contacto()],
      [reporte({ creadoEn: AHORA + MINUTO })],
      AHORA,
      new Set(),
    );
    expect(avisos).toEqual([]);
  });

  it("no avisa por un contacto que dejo de compartir", () => {
    const avisos = evaluarAvisos(
      [contacto({ compartiendo: false })],
      [reporte()],
      AHORA,
      new Set(),
    );
    expect(avisos).toEqual([]);
  });

  it("no avisa si el contacto perdio la senal", () => {
    const sinSenal = contacto({ actualizadoEn: AHORA - 20 * MINUTO });
    expect(evaluarAvisos([sinSenal], [reporte()], AHORA, new Set())).toEqual([]);
  });

  it("no repite un aviso ya emitido", () => {
    const yaAvisados = new Set([claveAviso("c1", "r1")]);
    expect(evaluarAvisos([contacto()], [reporte()], AHORA, yaAvisados)).toEqual([]);
  });

  it("un mismo reporte avisa por cada contacto cercano", () => {
    const avisos = evaluarAvisos(
      [contacto(), contacto({ id: "c2", nombre: "Hermano" })],
      [reporte()],
      AHORA,
      new Set(),
    );
    expect(avisos.map((a) => a.contactoNombre).sort()).toEqual(["Hermano", "Mama"]);
  });

  it("ordena los avisos del mas cercano al mas lejano", () => {
    const cerca = reporte({ id: "cerca", coordenada: CASA });
    const lejos = reporte({ id: "lejos", coordenada: A_200_M });
    const avisos = evaluarAvisos([contacto()], [lejos, cerca], AHORA, new Set());
    expect(avisos.map((a) => a.reporteId)).toEqual(["cerca", "lejos"]);
  });

  it("la clave del aviso identifica el par contacto-reporte", () => {
    const avisos = evaluarAvisos([contacto()], [reporte()], AHORA, new Set());
    expect(avisos[0]?.clave).toBe("c1:r1");
  });
});

describe("reporte mas cercano al contacto", () => {
  it("devuelve el mas proximo aunque este fuera del radio de aviso", () => {
    const resultado = reporteMasCercano(contacto(), [reporte({ coordenada: A_2_KM })], AHORA);
    expect(resultado?.distanciaM).toBeGreaterThan(1500);
  });

  it("devuelve null si el contacto no comparte ubicacion", () => {
    expect(reporteMasCercano(contacto({ coordenada: null }), [reporte()], AHORA)).toBeNull();
  });

  it("devuelve null cuando no hay reportes recientes", () => {
    expect(reporteMasCercano(contacto(), [], AHORA)).toBeNull();
  });
});

describe("telefono para llamar", () => {
  it("quita espacios y guiones conservando el prefijo internacional", () => {
    expect(telefonoParaLlamar("+51 987 654 321")).toBe("+51987654321");
    expect(telefonoParaLlamar("987-654-321")).toBe("987654321");
  });

  it("no deja un + en medio del numero", () => {
    expect(telefonoParaLlamar("51 9+87")).toBe("51987");
  });
});

describe("validar teléfono (V1-008)", () => {
  it.each(["+51 987 654 321", "987-654-321", "(01) 421 5555", "+51.987.654.321", "4215555"])(
    "acepta %s",
    (texto) => {
      expect(validarTelefono(texto).ok).toBe(true);
    },
  );

  it("devuelve el número listo para marcar", () => {
    expect(validarTelefono("+51 987 654 321")).toEqual({ ok: true, numero: "+51987654321" });
  });

  it.each(["abc123", "12", "tía Lucía", "987 654 32a", "+++51987654321", "1234567890123456"])(
    "rechaza %s con un mensaje simple",
    (texto) => {
      const r = validarTelefono(texto);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.mensaje).not.toMatch(/regex|formato|inválid/i);
    },
  );
});

describe("avisos juntos por persona (ADR-148)", () => {
  const aviso = (over: Partial<AvisoCercania> & { reporteId: string }): AvisoCercania => ({
    clave: claveAviso(over.contactoId ?? "c1", over.reporteId),
    contactoId: "c1",
    contactoNombre: "Mama",
    contactoTelefono: "",
    categoria: "infraestructura",
    distanciaM: 100,
    zonaNombre: "Cercado de Lima",
    descripcion: "",
    creadoEn: AHORA - 5 * MINUTO,
    ...over,
  });
  const ids = (lista: readonly AvisoCercania[]) => lista.map((a) => a.reporteId);

  it("una tarjeta por persona, sin perder ningún aviso", () => {
    const todos = [
      aviso({ reporteId: "a" }),
      aviso({ reporteId: "b", contactoId: "c2" }),
      aviso({ reporteId: "c" }),
    ];
    const grupos = agruparAvisos(todos);
    expect(grupos.map((g) => g.contactoId)).toEqual(["c1", "c2"]);
    expect(grupos.flatMap((g) => ids([g.principal, ...g.resto])).sort()).toEqual(["a", "b", "c"]);
  });

  it("a la vista, la categoría urgente aunque otro aviso esté más cerca", () => {
    const [grupo] = agruparAvisos([
      aviso({ reporteId: "poste", distanciaM: 20 }),
      aviso({ reporteId: "sismo", categoria: "sismo_sentido", distanciaM: 10 }),
      aviso({ reporteId: "robo", categoria: "actividad_sospechosa", distanciaM: 400 }),
    ]);
    expect(grupo?.principal.reporteId).toBe("robo");
    expect(ids(grupo?.resto ?? [])).toEqual(["sismo", "poste"]);
  });

  it("entre iguales, el más cercano; a la misma distancia, el más reciente", () => {
    const [grupo] = agruparAvisos([
      aviso({ reporteId: "lejos", distanciaM: 300, creadoEn: AHORA }),
      aviso({ reporteId: "viejo", distanciaM: 50, creadoEn: AHORA - 20 * MINUTO }),
      aviso({ reporteId: "nuevo", distanciaM: 50, creadoEn: AHORA - MINUTO }),
    ]);
    expect(ids(grupo ? [grupo.principal, ...grupo.resto] : [])).toEqual(["nuevo", "viejo", "lejos"]);
  });

  it("va primero quien tiene el aviso más urgente, y no cambia la lista que recibe", () => {
    const todos = [
      aviso({ reporteId: "poste", distanciaM: 10 }),
      aviso({ reporteId: "robo", contactoId: "c2", categoria: "actividad_sospechosa", distanciaM: 450 }),
    ];
    expect(agruparAvisos(todos).map((g) => g.contactoId)).toEqual(["c2", "c1"]);
    expect(ids(todos)).toEqual(["poste", "robo"]);
  });

  it("sin avisos no hay tarjetas", () => {
    expect(agruparAvisos([])).toEqual([]);
  });
});

describe("manda el plazo que eligió la persona (VS-61)", () => {
  const fin = AHORA + MINUTO;
  const rosa = contacto({ comparteHasta: fin, invitacionExpiraEn: AHORA - 1 });

  it("a la hora deja de estar en línea, aunque su último punto sea reciente", () => {
    expect(estadoDeContacto(rosa, fin - 1)).toBe("en_linea");
    expect(estadoDeContacto(rosa, fin)).toBe("plazo_terminado");
  });

  it("no se confunde con una falla: tampoco cuando el punto ya es viejo", () => {
    expect(estadoDeContacto(rosa, AHORA + 10 * FRESCURA_UBICACION_MS)).toBe("plazo_terminado");
    // Sin señal antes de la hora, o sin plazo, sigue siendo una falla.
    const vieja = { actualizadoEn: AHORA - FRESCURA_UBICACION_MS - 1 };
    expect(estadoDeContacto({ ...rosa, ...vieja }, AHORA)).toBe("sin_senal");
    expect(estadoDeContacto({ ...rosa, ...vieja, comparteHasta: null }, fin)).toBe("sin_senal");
  });

  it("si lo corta antes, dice que lo cortó; si renueva, vuelve a estar en línea", () => {
    expect(estadoDeContacto({ ...rosa, compartiendo: false }, fin)).toBe("sin_compartir");
    expect(estadoDeContacto({ ...rosa, comparteHasta: fin + MINUTO }, fin)).toBe("en_linea");
  });

  it("desde esa hora no hay avisos cerca de su último punto", () => {
    const cerca = [reporte({ creadoEn: AHORA })];
    expect(evaluarAvisos([rosa], cerca, fin - 1, new Set())).toHaveLength(1);
    expect(evaluarAvisos([rosa], cerca, fin, new Set())).toEqual([]);
  });

  it("el aviso que ya estaba abierto se va con su punto; los de los demás se quedan", () => {
    const otra = contacto({ id: "c2" });
    const avisos = evaluarAvisos([rosa, otra], [reporte({ creadoEn: AHORA })], AHORA, new Set());
    expect(avisos).toHaveLength(2);
    expect(avisosConPunto(avisos, [rosa, otra])).toBe(avisos);
    const alTerminar = borrarPuntosVencidos([rosa, otra], fin);
    expect(avisosConPunto(avisos, alTerminar).map((a) => a.contactoId)).toEqual(["c2"]);
    // También si dejó de compartir antes o si se le quitó del círculo.
    expect(avisosConPunto(avisos, [{ ...rosa, coordenada: null, dejoDeCompartir: true }])).toEqual([]);
  });

  it("dice a qué hora volver a mirar: la primera que vence de las que se ven", () => {
    const sinLimite = contacto({ id: "c2", comparteHasta: null });
    expect(proximoVencimiento([sinLimite, rosa], AHORA)).toBe(fin);
    expect(proximoVencimiento([sinLimite, rosa], fin)).toBe(ubicacionValeHasta(sinLimite));
    expect(proximoVencimiento([rosa], fin)).toBeNull();
    // Sin señal ya no se ve, pero su punto sigue guardado hasta que termine el plazo.
    expect(proximoVencimiento([{ ...rosa, actualizadoEn: AHORA - FRESCURA_UBICACION_MS - 1 }], AHORA)).toBe(fin);
    expect(proximoVencimiento([], AHORA)).toBeNull();
    expect(perdioFrescura([rosa], fin - 1, fin)).toBe(true);
  });
});

describe("ir a donde está un familiar (VS-58)", () => {
  const conVinculo = (over: Partial<ContactoCirculo>) => contacto({ invitacionExpiraEn: AHORA - MINUTO, ...over });
  const vigente = (over: Partial<ContactoCirculo>, ahora = AHORA) => conUbicacionVigente(conVinculo(over), ahora);

  it("solo con una ubicación de ahora", () => {
    expect(vigente({})).toBe(true);
    expect(vigente({ comparteHasta: null })).toBe(true);
    expect(vigente({ coordenada: null })).toBe(false);
    expect(vigente({ compartiendo: false })).toBe(false);
    expect(vigente({ origen: "manual" })).toBe(false);
    // De la versión anterior: la ficha dice que ya no recibe su ubicación.
    expect(vigente({ invitacionExpiraEn: undefined })).toBe(false);
    expect(vigente({ actualizadoEn: AHORA - FRESCURA_UBICACION_MS })).toBe(true);
    expect(vigente({ actualizadoEn: AHORA - FRESCURA_UBICACION_MS - 1 })).toBe(false);
  });

  it("si el plazo que eligió terminó, no, aunque el último punto sea reciente", () => {
    expect(vigente({ comparteHasta: AHORA + 1 })).toBe(true);
    expect(vigente({ comparteHasta: AHORA })).toBe(false);
  });

  it("deja de valer justo a la hora que dice, para quitar el botón en ese momento", () => {
    for (const over of [{}, { comparteHasta: AHORA + MINUTO }]) {
      const hasta = ubicacionValeHasta(conVinculo(over));
      expect(vigente(over, hasta - 1)).toBe(true);
      expect(vigente(over, hasta)).toBe(false);
    }
  });
});
