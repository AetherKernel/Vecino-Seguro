import { describe, expect, it } from "vitest";
import type { Reporte } from "./tipos";
import { frasesDelResumen, resumirZona } from "./zona-resumen";

const AHORA = Date.UTC(2026, 11, 21, 15, 0, 0);
const HORA = 3_600_000;
const DIA = 24 * HORA;
// Centro de Miraflores: describirZona lo asigna a ese distrito.
const MIRAFLORES = { lat: -12.1219, lng: -77.0297 };
const COMAS = { lat: -11.949, lng: -77.062 };

let n = 0;
function aviso(parcial: Partial<Reporte> & { hace: number }): Reporte {
  n += 1;
  const { hace, ...resto } = parcial;
  return {
    id: `r${n.toString()}`,
    categoria: "actividad_sospechosa",
    descripcion: "x",
    coordenada: MIRAFLORES,
    zonaId: "z",
    zonaNombre: "Miraflores",
    creadoEn: AHORA - hace,
    corroboraciones: [],
    esSemilla: false,
    ...resto,
  } as Reporte;
}

describe("resumen de zona", () => {
  it("sin avisos dice que aún no hay, sin calificar la zona", () => {
    const r = resumirZona([], "Miraflores", AHORA);
    expect(r.total).toBe(0);
    expect(frasesDelResumen(r, AHORA)).toEqual(["Aún no hay avisos en Miraflores esta semana."]);
  });

  it("no cuenta los avisos de demostración ni los de otro distrito", () => {
    const r = resumirZona(
      [
        aviso({ hace: HORA, esSemilla: true }),
        aviso({ hace: HORA, coordenada: COMAS }),
        aviso({ hace: 2 * HORA }),
      ],
      "Miraflores",
      AHORA,
    );
    expect(r.total).toBe(1);
  });

  it("con 1 o 2 avisos no da desglose, confirmaciones ni tendencia", () => {
    const r = resumirZona(
      [aviso({ hace: 3 * HORA, corroboraciones: ["0xa"] }), aviso({ hace: 5 * HORA })],
      "Miraflores",
      AHORA,
    );
    expect(r.confirmados).toBeNull();
    expect(r.tendencia).toBeNull();
    expect(frasesDelResumen(r, AHORA)).toEqual([
      "Hay 2 avisos esta semana. El más reciente: actividad sospechosa, hace 3 h.",
    ]);
  });

  it("con 3 o más avisos desglosa por categoría y cuenta las confirmaciones", () => {
    const r = resumirZona(
      [
        aviso({ hace: HORA, corroboraciones: ["0xa"] }),
        aviso({ hace: 2 * HORA }),
        aviso({ hace: DIA, categoria: "infraestructura" }),
      ],
      "Miraflores",
      AHORA,
    );
    expect(r.confirmados).toBe(1);
    expect(frasesDelResumen(r, AHORA)).toEqual([
      "3 avisos esta semana: 2 actividad sospechosa, 1 infraestructura en riesgo.",
      "El más reciente: actividad sospechosa, hace 1 h.",
      "Otros vecinos confirmaron 1 de ellos.",
    ]);
  });

  it("la tendencia exige 5 avisos en cada semana", () => {
    const semanaActual = Array.from({ length: 6 }, (_, i) => aviso({ hace: (i + 1) * HORA }));
    const anterior4 = Array.from({ length: 4 }, (_, i) => aviso({ hace: 8 * DIA + i * HORA }));
    expect(resumirZona([...semanaActual, ...anterior4], "Miraflores", AHORA).tendencia).toBeNull();

    const anterior5 = Array.from({ length: 5 }, (_, i) => aviso({ hace: 8 * DIA + i * HORA }));
    const r = resumirZona([...semanaActual, ...anterior5], "Miraflores", AHORA);
    expect(r.tendencia).toBe("igual");

    const muchos = Array.from({ length: 9 }, (_, i) => aviso({ hace: (i + 1) * HORA }));
    expect(resumirZona([...muchos, ...anterior5], "Miraflores", AHORA).tendencia).toBe("mas");
  });
});
