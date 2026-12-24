import { describe, expect, it } from "vitest";
import { estaRedondeada } from "../../src/lib/geo";
import { MIRAFLORES, montar, pedir, reporteValido } from "./pruebas/ayudas";

/**
 * ADR-115 aplicado en el servidor (R-21). Una sola regla: toda coordenada que entra a la API se
 * REDONDEA a 3 decimales (~110 m) antes de usarse o guardarse. La base la hace cumplir con su
 * CHECK (migracion 0006; ver `db/postgres.test.ts`) y el repositorio en memoria igual.
 */

describe("coordenadas redondeadas a ~110 m en la API", () => {
  it("estaRedondeada distingue 3 decimales de 4 y de 5", () => {
    expect(estaRedondeada({ lat: -12.121, lng: -77.03 })).toBe(true);
    expect(estaRedondeada({ lat: 0, lng: 0 })).toBe(true);
    expect(estaRedondeada({ lat: -12.1211, lng: -77.03 })).toBe(false);
    expect(estaRedondeada({ lat: -12.121, lng: -77.03001 })).toBe(false);
  });

  it("publicar guarda y devuelve la coordenada redondeada, aunque llegue con 6 decimales", async () => {
    const m = montar();
    const r = await pedir(m, "POST", "/api/reportes", {
      como: "ana",
      cuerpo: reporteValido({ coordenada: { lat: -12.121949, lng: -77.029731 } }),
    });
    expect(r.status).toBe(201);
    const reporte = r.json.reporte as { id: string; coordenada: { lat: number; lng: number } };
    expect(reporte.coordenada).toEqual({ lat: -12.122, lng: -77.03 });

    const guardado = await m.repo.obtenerReporte(reporte.id);
    expect(guardado?.coordenada).toEqual({ lat: -12.122, lng: -77.03 });
    expect(estaRedondeada(guardado?.coordenada ?? { lat: 1.23456, lng: 1 })).toBe(true);
  });

  it("el repositorio no acepta una coordenada sin redondear (como la base)", async () => {
    const m = montar();
    const r = await pedir(m, "POST", "/api/reportes", { como: "ana", cuerpo: reporteValido() });
    const base = await m.repo.obtenerReporte((r.json.reporte as { id: string }).id);
    expect(base).not.toBeNull();
    await expect(
      m.repo.insertarReporte(
        {
          id: "sin-redondear",
          categoria: "infraestructura",
          descripcion: "x",
          coordenada: { lat: -12.1211, lng: -77.0297 },
          zonaId: "z",
          zonaNombre: "z",
          creadoEn: 0,
          autorDireccion: "0xabc",
          autorSeudonimo: "vecino-0001",
          contentHash: `0x${"ab".repeat(32)}`,
          evidenciaCid: null,
          evidenciaBytes: null,
        },
        0,
      ),
    ).rejects.toThrow(/check/i);
  });

  it("la ubicacion de quien corrobora tambien se redondea antes de medir la distancia", async () => {
    const m = montar();
    const r = await pedir(m, "POST", "/api/reportes", { como: "ana", cuerpo: reporteValido() });
    const id = (r.json.reporte as { id: string }).id;
    // El aviso queda en (-12.122, -77.03). A -12.1246 hay ~289 m: dentro del radio de 300 m con la
    // posicion exacta, pero el servidor solo conoce la redondeada (-12.125, a ~333 m): fuera.
    const exactaCerca = { lat: -12.1246, lng: MIRAFLORES.lng };
    const lejos = await pedir(m, "POST", `/api/reportes/${id}/corroboraciones`, {
      como: "beto",
      cuerpo: { ubicacion: exactaCerca },
    });
    expect(lejos.status).toBeGreaterThanOrEqual(400);

    // Un punto claramente dentro sigue sirviendo, con la precision que sea.
    const dentro = await pedir(m, "POST", `/api/reportes/${id}/corroboraciones`, {
      como: "beto",
      cuerpo: { ubicacion: { lat: -12.12236, lng: -77.02961 } },
    });
    expect(dentro.status).toBe(200);
  });
});
