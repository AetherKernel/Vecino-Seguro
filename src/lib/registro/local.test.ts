import { describe, expect, it } from "vitest";
import { HASH_ANTERIOR_INICIAL } from "./cadena-local";
import { migrarReportesAnteriores } from "./local";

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
  recompensa: { monto: 10, simbolo: "VSG", multiplicador: 1, estado: "pendiente_corroboracion", motivo: "" },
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
