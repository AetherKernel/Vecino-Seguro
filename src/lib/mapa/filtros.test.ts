import { describe, expect, it } from "vitest";
import type { IdCategoria } from "@/lib/tipos";
import { RANGOS_FECHA, avisosDelPeriodo, contarPorCategoria } from "./filtros";

const AHORA = Date.UTC(2026, 11, 24, 20);
const H = 3_600_000;
const aviso = (horas: number, categoria: IdCategoria = "infraestructura") => ({
  creadoEn: AHORA - horas * H,
  categoria,
});
const avisos = [aviso(1), aviso(23, "actividad_sospechosa"), aviso(25), aviso(24 * 8), aviso(24 * 40, "sismo_sentido")];

describe("filtros del mapa (V2-055)", () => {
  it("cada periodo deja pasar solo lo suyo", () => {
    const cuantos = RANGOS_FECHA.map((r) => avisosDelPeriodo(avisos, r.id, AHORA).length);
    expect(cuantos).toEqual([2, 3, 4, 5]);
  });

  it("los números de los filtros por tipo suman lo que muestra la lista", () => {
    for (const r of RANGOS_FECHA) {
      const delPeriodo = avisosDelPeriodo(avisos, r.id, AHORA);
      const total = Object.values(contarPorCategoria(delPeriodo)).reduce((a, b) => a + b, 0);
      expect(total, r.id).toBe(delPeriodo.length);
    }
    expect(contarPorCategoria(avisosDelPeriodo(avisos, "24h", AHORA))).toEqual({
      actividad_sospechosa: 1,
      infraestructura: 1,
      sismo_sentido: 0,
    });
  });

  it("el periodo de 24 horas no se llama «Hoy»: incluye avisos de ayer", () => {
    expect(RANGOS_FECHA[0].etiqueta).toBe("24 h");
  });
});
