import { afterEach, describe, expect, it, vi } from "vitest";
import { HASH_ANTERIOR_INICIAL } from "./cadena-local";
import { crearAlmacenNavegador, migrarReportesAnteriores, type EstadoLocal } from "./local";
import { crearAdaptadorSimulado } from "./simulado";

const viejo = (id: string, creadoEn: number) => ({
  id,
  categoria: "infraestructura",
  descripcion: "Poste caido",
  coordenada: { lat: -12.04, lng: -77.04 },
  zonaId: "z1",
  zonaNombre: "Cercado de Lima",
  creadoEn,
  autorSeudonimo: "vecino-0001",
  autorDireccion: "0xabc",
  contentHash: `0x${id.repeat(64).slice(0, 64)}`,
  evidencia: null,
  cadena: { txHash: "0x1", bloque: 1, chainId: 1, urlExplorador: "x", costoGasUsd: 0, confirmadoEn: 1, simulado: true },
  estadoAnclaje: "anclado",
  corroboraciones: ["0xdef"],
  escalamiento: null,
  esSemilla: false,
});

describe("migracion de los reportes guardados antes del retiro de la cadena publica", () => {
  it("conserva el contenido, descarta el recibo de cadena y numera por fecha de publicacion", () => {
    const estado = migrarReportesAnteriores([viejo("b", 2000), viejo("a", 1000)]);

    expect(estado?.reportes.map((r) => r.id)).toEqual(["a", "b"]);
    const [primero, segundo] = estado?.reportes ?? [];
    expect(primero?.registro.secuencia).toBe(1);
    expect(primero?.registro.hashAnterior).toBe(HASH_ANTERIOR_INICIAL);
    expect(segundo?.registro.hashAnterior).toBe(primero?.registro.hashEntrada);
    expect(primero?.registro.simulado).toBe(true);
    expect(primero?.corroboradores).toEqual(["0xdef"]);
    expect(primero && "cadena" in primero).toBe(false);
    expect(primero && "estadoAnclaje" in primero).toBe(false);
    expect(estado?.cabeza.secuencia).toBe(2);
  });

  it("ignora lo que no tiene forma de reporte", () => {
    expect(migrarReportesAnteriores([{ nada: true }, "texto", null])?.reportes).toEqual([]);
  });

  it("si lo guardado no es una lista, no hay nada que migrar", () => {
    expect(migrarReportesAnteriores({ no: "lista" })).toBeNull();
  });
});

const CLAVE_V1 = "vecino-seguro:reportes:v1";
const CLAVE_V2 = "vecino-seguro:registro-local:v2";

/** localStorage en memoria; con `cuota`, rechaza lo que pase de ese total de caracteres. */
function almacenamientoFalso(cuota = Infinity) {
  const datos = new Map<string, string>();
  const ocupado = (sin: string) =>
    [...datos].reduce((total, [clave, valor]) => (clave === sin ? total : total + valor.length), 0);
  const localStorage = {
    getItem: (clave: string) => datos.get(clave) ?? null,
    setItem: (clave: string, valor: string) => {
      if (ocupado(clave) + valor.length > cuota) throw new Error("QuotaExceededError");
      datos.set(clave, valor);
    },
    removeItem: (clave: string) => {
      datos.delete(clave);
    },
  };
  vi.stubGlobal("window", { localStorage });
  return datos;
}

/** Lo que hace la version de `main` sin el backend: lee y escribe solo la clave anterior. */
const main = {
  ids: (datos: Map<string, string>) =>
    (JSON.parse(datos.get(CLAVE_V1) ?? "[]") as { id: string }[]).map((r) => r.id),
  publicar(datos: Map<string, string>, id: string, creadoEn: number) {
    const lista = JSON.parse(datos.get(CLAVE_V1) ?? "[]") as unknown[];
    datos.set(CLAVE_V1, JSON.stringify([viejo(id, creadoEn), ...lista]));
  },
};

/** Lo que hace esta version: cargar, cambiar la lista y guardar, como `simulado.ts`. */
function staging(cambiar: (estado: EstadoLocal) => EstadoLocal = (e) => e) {
  const almacen = crearAlmacenNavegador();
  const estado = almacen.cargar();
  if (!estado) throw new Error("sin estado");
  const nuevo = cambiar(estado);
  almacen.guardar(nuevo);
  return nuevo;
}

const publicarEnStaging = (id: string, creadoEn: number) => (e: EstadoLocal) => {
  const migrado = migrarReportesAnteriores([viejo(id, creadoEn)], e.cabeza);
  const [nuevo] = migrado?.reportes ?? [];
  if (!nuevo || !migrado) throw new Error("sin reporte");
  return { ...e, reportes: [nuevo, ...e.reportes], cabeza: migrado.cabeza };
};
const borrarEnStaging = (id: string) => (e: EstadoLocal) => ({
  ...e,
  reportes: e.reportes.filter((r) => r.id !== id),
});
const ids = (e: EstadoLocal) => e.reportes.map((r) => r.id).sort();

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("vuelta atras a la version anterior (Instant Rollback) y vuelta a esta", () => {
  it("main → staging → main → staging no pierde, no duplica y no revive lo borrado", () => {
    const datos = almacenamientoFalso();

    main.publicar(datos, "a", 1000);
    main.publicar(datos, "b", 2000);

    let estado = staging(publicarEnStaging("c", 3000));
    estado = staging(borrarEnStaging("b"));
    expect(ids(estado)).toEqual(["a", "c"]);
    expect(datos.has(CLAVE_V1)).toBe(false);

    // Rollback: main no ve nada de lo anterior y publica "d".
    expect(main.ids(datos)).toEqual([]);
    main.publicar(datos, "d", 4000);

    // Se republica esta version: "d" aparece y "b" sigue borrado.
    estado = staging();
    expect(ids(estado)).toEqual(["a", "c", "d"]);
    expect(datos.has(CLAVE_V1)).toBe(false);

    estado = staging(publicarEnStaging("e", 5000));
    estado = staging(borrarEnStaging("d"));

    // Segundo rollback y segunda vuelta.
    main.publicar(datos, "f", 6000);
    estado = staging();
    expect(ids(estado)).toEqual(["a", "c", "e", "f"]);

    const secuencias = estado.reportes.map((r) => r.registro.secuencia);
    expect(new Set(secuencias).size).toBe(secuencias.length);
    expect(Math.max(...secuencias)).toBe(estado.cabeza.secuencia);
  });

  it("cargar sin guardar no duplica lo de la clave anterior", () => {
    const datos = almacenamientoFalso();
    main.publicar(datos, "a", 1000);
    staging();
    main.publicar(datos, "d", 2000);

    const almacen = crearAlmacenNavegador();
    almacen.cargar();
    expect(almacen.cargar()?.reportes.map((r) => r.id).sort()).toEqual(["a", "d"]);
  });

  it("los avisos de la clave anterior siguen la numeracion del registro de esta version", () => {
    const datos = almacenamientoFalso();
    main.publicar(datos, "a", 1000);
    const antes = staging(publicarEnStaging("c", 3000));
    main.publicar(datos, "d", 4000);

    const estado = staging();
    const d = estado.reportes.find((r) => r.id === "d");
    expect(d?.registro.secuencia).toBe(antes.cabeza.secuencia + 1);
    expect(d?.registro.hashAnterior).toBe(antes.cabeza.hashEntrada);
  });
});

describe("con el almacenamiento bloqueado por el navegador", () => {
  it("cargar, guardar y limpiar no lanzan, y el aviso publicado sigue en memoria", async () => {
    vi.stubGlobal("window", {
      get localStorage(): Storage {
        throw new DOMException("The operation is insecure.", "SecurityError");
      },
    });
    const aviso = vi.spyOn(console, "warn").mockImplementation(() => {});
    const almacen = crearAlmacenNavegador();
    expect(almacen.cargar()).toBeNull();
    expect(() => almacen.limpiar()).not.toThrow();

    const registro = crearAdaptadorSimulado({ almacen });
    const yo = { direccion: `0x${"a".repeat(40)}`, seudonimo: "yo", creadoEn: 0, simulado: true } as const;
    const publicado = await registro.publicarReporte(
      { categoria: "infraestructura", descripcion: "Poste caído", coordenada: { lat: -12.04, lng: -77.04 }, evidencia: null, zonaNombreManual: null },
      yo,
    );
    expect(publicado.ok).toBe(true);
    const lista = await registro.listarReportes(yo);
    expect(lista.ok && lista.reportes.map((r) => r.descripcion)).toEqual(["Poste caído"]);
    expect(aviso).toHaveBeenCalledWith("[vecino-seguro] no se pudo guardar en el dispositivo");
  });
});

describe("guardar con el almacenamiento casi lleno", () => {
  it("si la clave nueva no cabe junto a la anterior, quita la anterior y reintenta", () => {
    const datos = almacenamientoFalso();
    main.publicar(datos, "a", 1000);
    main.publicar(datos, "b", 2000);
    const v1 = datos.get(CLAVE_V1) ?? "";
    const estado = crearAlmacenNavegador().cargar();
    if (!estado) throw new Error("sin estado");

    // Cabe la nueva sola, pero no las dos juntas.
    const cuota = JSON.stringify(estado).length + v1.length - 1;
    const conCuota = almacenamientoFalso(cuota);
    conCuota.set(CLAVE_V1, v1);
    const aviso = vi.spyOn(console, "warn").mockImplementation(() => {});

    crearAlmacenNavegador().guardar(estado);

    expect(conCuota.has(CLAVE_V1)).toBe(false);
    expect(JSON.parse(conCuota.get(CLAVE_V2) ?? "null")).toEqual(estado);
    expect(aviso).not.toHaveBeenCalled();
  });

  it("si ni sola cabe, repone la clave anterior tal como estaba", () => {
    const datos = almacenamientoFalso();
    main.publicar(datos, "a", 1000);
    const v1 = datos.get(CLAVE_V1) ?? "";
    const estado = crearAlmacenNavegador().cargar();
    if (!estado) throw new Error("sin estado");

    const conCuota = almacenamientoFalso(v1.length);
    conCuota.set(CLAVE_V1, v1);
    const aviso = vi.spyOn(console, "warn").mockImplementation(() => {});

    crearAlmacenNavegador().guardar(estado);

    expect(conCuota.get(CLAVE_V1)).toBe(v1);
    expect(conCuota.has(CLAVE_V2)).toBe(false);
    expect(aviso).toHaveBeenCalledOnce();
  });
});
