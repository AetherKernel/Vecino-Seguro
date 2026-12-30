import { describe, expect, it } from "vitest";
import { CATEGORIAS } from "@/lib/categorias";
import type { IdCategoria } from "@/lib/tipos";
import { LIMITES_API } from "@/lib/api/contrato";
import { conFiltro, filtrarAvisos, RANGOS_FECHA, rangosDeFecha } from "./filtros";

const AHORA = Date.UTC(2026, 11, 24, 20);
const HORA = 3_600_000;
const aviso = (categoria: IdCategoria, horas: number) => ({ categoria, creadoEn: AHORA - horas * HORA });

const AVISOS = [
  aviso("actividad_sospechosa", 1),
  aviso("actividad_sospechosa", 23),
  aviso("infraestructura", 24),
  aviso("infraestructura", 25),
  aviso("sismo_sentido", 24 * 6),
  aviso("infraestructura", 24 * 20),
  aviso("actividad_sospechosa", 24 * 90),
];

describe("filtros del mapa (V2-055)", () => {
  it("«Sismos» solo tiene filtro si queda algún aviso así en el periodo (VS-40)", () => {
    const con = (rango: "24h" | "7d", elegido: IdCategoria | null, listaLeida = true) => {
      const { totales } = filtrarAvisos(AVISOS, { categoria: null, rango }, AHORA);
      return CATEGORIAS.map((c) => c.id).filter((id) => conFiltro(id, totales, { elegido, listaLeida }));
    };
    expect(con("7d", null)).toContain("sismo_sentido");
    // Sin ninguno se quita aunque esté elegido; las otras se quedan con su 0.
    expect(con("24h", "sismo_sentido")).toEqual(["actividad_sospechosa", "infraestructura"]);
    // Mientras la lista no llega, el elegido que se recordaba no se pierde.
    expect(con("24h", "sismo_sentido", false)).toContain("sismo_sentido");
    expect(con("24h", null, false)).not.toContain("sismo_sentido");
  });

  it("cada número es lo que muestra la lista al tocar ese filtro, en los cuatro periodos", () => {
    for (const { id: rango } of RANGOS_FECHA) {
      const { totales } = filtrarAvisos(AVISOS, { categoria: null, rango }, AHORA);
      for (const categoria of [null, ...CATEGORIAS.map((c) => c.id)]) {
        const { visibles } = filtrarAvisos(AVISOS, { categoria, rango }, AHORA);
        expect(totales[categoria ?? "todo"], `${rango} ${categoria}`).toBe(visibles.length);
      }
      expect(CATEGORIAS.reduce((n, c) => n + totales[c.id], 0)).toBe(totales.todo);
    }
  });

  it("los números siguen al periodo y no a la categoría elegida", () => {
    const totales = { todo: 3, actividad_sospechosa: 2, infraestructura: 1, sismo_sentido: 0 };
    for (const categoria of [null, "infraestructura"] as const) {
      expect(filtrarAvisos(AVISOS, { categoria, rango: "24h" }, AHORA).totales).toEqual(totales);
    }
    expect(filtrarAvisos(AVISOS, { categoria: null, rango: "todo" }, AHORA).totales.todo).toBe(7);
  });

  it("el periodo de 24 horas no se llama «Hoy»: incluye avisos de ayer", () => {
    expect(RANGOS_FECHA.map((r) => r.etiqueta)).toEqual(["24 h", "7 días", "30 días", "Siempre"]);
  });

  it("con el servidor no hay dos fechas que muestren lo mismo, ni un «Siempre» que no se cumple (ADR-167)", () => {
    const rangos = rangosDeFecha(true);
    expect(rangos.map((r) => r.etiqueta)).toEqual(["24 h", "7 días", "30 días"]);
    // La última no quita nada de lo recibido, y su nombre es lo que el servidor entrega.
    expect(rangos.at(-1)).toMatchObject({ id: "todo", ms: null, nombre: "Últimos 30 días" });
    expect(LIMITES_API.ventanaListadoMaxMs).toBe(30 * 24 * HORA);
    expect(rangosDeFecha(false)).toBe(RANGOS_FECHA);
  });
});
