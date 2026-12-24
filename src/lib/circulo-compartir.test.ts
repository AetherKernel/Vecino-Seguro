import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  GRACIA_SIN_GPS_MS,
  claveDePrimerEnvio,
  estadoDeCompartir,
  pendientesDePrimerEnvio,
  puntoVigente,
} from "./circulo-compartir";
import type { OtorgamientoCirculo } from "./circulo-vinculos";

describe("estado de compartir la ubicación (V1-009)", () => {
  it("solo dice «compartiendo» si ya salió una posición", () => {
    expect(estadoDeCompartir("lista", true)).toBe("compartiendo");
    expect(estadoDeCompartir("lista", false)).toBe("esperando_permiso");
  });

  it("sin permiso todavía, está esperando", () => {
    expect(estadoDeCompartir("inactiva", false)).toBe("esperando_permiso");
    expect(estadoDeCompartir("buscando", false)).toBe("esperando_permiso");
  });

  it("con la ubicación bloqueada lo dice, aunque haya una posición vieja no", () => {
    expect(estadoDeCompartir("denegada", false)).toBe("bloqueada");
  });

  it("sin GPS o con error, no está disponible", () => {
    expect(estadoDeCompartir("no_soportada", false)).toBe("no_disponible");
    expect(estadoDeCompartir("error", false)).toBe("no_disponible");
  });

  it("un error suelto no corta: mientras el punto siga vigente se comparte", () => {
    expect(estadoDeCompartir("error", true)).toBe("compartiendo");
  });
});

describe("con el GPS apagado no se reenvía el último punto (ADR-138)", () => {
  const AHORA = 1_754_500_000_000;
  const coordenada = { lat: -12.0464, lng: -77.0428 };

  it("callado no es apagado: quien está quieto se sigue enviando, pase lo que pase", () => {
    expect(puntoVigente({ coordenada, sinLecturaDesde: null }, AHORA)).toBe(true);
  });

  it("un fallo suelto no corta; si solo falla durante un minuto, sí", () => {
    const u = { coordenada, sinLecturaDesde: AHORA };
    expect(puntoVigente(u, AHORA)).toBe(true);
    expect(puntoVigente(u, AHORA + GRACIA_SIN_GPS_MS - 1)).toBe(true);
    expect(puntoVigente(u, AHORA + GRACIA_SIN_GPS_MS)).toBe(false);
  });

  it("sin permiso se corta enseguida, y sin ninguna lectura no hay qué enviar", () => {
    expect(puntoVigente({ coordenada, sinLecturaDesde: 0 }, AHORA)).toBe(false);
    expect(puntoVigente({ coordenada: null, sinLecturaDesde: null }, AHORA)).toBe(false);
  });

  it("se mira antes de enviar, y mientras falla se pide otra lectura", () => {
    const leer = (n: string) =>
      readFileSync(new URL(`../components/proveedores/${n}.tsx`, import.meta.url), "utf8");
    const circulo = leer("CirculoProvider");
    expect(circulo).toContain("if (!coordenada || !puntoVigente(ubicacionRef.current, ahora)) return;");
    expect(circulo).toContain("if (sinLecturaDesde !== null) comprobar();");
    const ubicacion = leer("UbicacionProvider");
    // Quitar el permiso marca 0; el primer fallo fija la hora y los siguientes no la renuevan.
    expect(ubicacion).toMatch(/setSinLecturaDesde\(0\);\s*setEstado\("denegada"\)/);
    expect(ubicacion).toContain("setSinLecturaDesde((previo) => previo ?? Date.now());");
  });
});

describe("primera posición sin esperar al latido", () => {
  const AHORA = 1_000_000;
  const otorgamiento = (
    vinculoId: string,
    datos: Partial<OtorgamientoCirculo> = {},
  ): OtorgamientoCirculo => ({
    vinculoId,
    clave: "clave",
    aliasObservador: "vecina-1",
    otorgadoEn: AHORA - 1000,
    expiraEn: null,
    revocadoEn: null,
    ...datos,
  });
  const ids = (lista: OtorgamientoCirculo[]) => lista.map((o) => o.vinculoId);

  it("sin GPS no sale nada; en cuanto hay, sale a todos los activos", () => {
    const lista = [otorgamiento("a"), otorgamiento("b")];
    expect(pendientesDePrimerEnvio(lista, new Set(), false, AHORA)).toEqual([]);
    expect(ids(pendientesDePrimerEnvio(lista, new Set(), true, AHORA))).toEqual(["a", "b"]);
  });

  it("no repite a quien ya la recibió: solo sale para la persona recién aceptada", () => {
    const a = otorgamiento("a");
    const enviados = new Set([claveDePrimerEnvio(a)]);
    expect(pendientesDePrimerEnvio([a], enviados, true, AHORA)).toEqual([]);
    expect(ids(pendientesDePrimerEnvio([otorgamiento("b"), a], enviados, true, AHORA))).toEqual([
      "b",
    ]);
  });

  it("nunca sale para un permiso cortado o vencido", () => {
    const lista = [
      otorgamiento("cortado", { revocadoEn: AHORA - 1 }),
      otorgamiento("vencido", { expiraEn: AHORA }),
    ];
    expect(pendientesDePrimerEnvio(lista, new Set(), true, AHORA)).toEqual([]);
  });

  it("volver a aceptar el mismo vínculo la envía otra vez", () => {
    const antes = otorgamiento("a", { expiraEn: AHORA - 1 });
    const enviados = new Set([claveDePrimerEnvio(antes)]);
    const renovado = otorgamiento("a", { otorgadoEn: AHORA });
    expect(ids(pendientesDePrimerEnvio([renovado], enviados, true, AHORA))).toEqual(["a"]);
  });
});
