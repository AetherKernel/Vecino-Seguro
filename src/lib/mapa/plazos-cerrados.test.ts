import { describe, expect, it } from "vitest";
import { FIN_RECIENTE_MS, clavePlazo } from "@/lib/circulo-compartir";
import { PREFIJO_DATOS_LOCALES, borrarClavesDeLaApp } from "@/lib/datos-locales";
import { CLAVE_PLAZOS_CERRADOS, cerrarPlazos, leerPlazosCerrados } from "./plazos-cerrados";

const AHORA = 1_800_000_000_000;

function almacen() {
  const datos = new Map<string, string>();
  return {
    datos,
    get length() {
      return datos.size;
    },
    key: (i: number) => [...datos.keys()][i] ?? null,
    getItem: (clave: string) => datos.get(clave) ?? null,
    setItem: (clave: string, valor: string) => void datos.set(clave, valor),
    removeItem: (clave: string) => void datos.delete(clave),
  };
}

describe("las frases del Mapa ya cerradas (VS-74)", () => {
  it("se recuerdan al volver a abrir la app", () => {
    const a = almacen();
    cerrarPlazos(new Set(), [clavePlazo("c1", AHORA - 1_000)], AHORA, a);
    expect([...leerPlazosCerrados(a)]).toEqual([clavePlazo("c1", AHORA - 1_000)]);
  });

  it("guarda solo la hora de fin y el código del contacto", () => {
    const a = almacen();
    cerrarPlazos(new Set(), [clavePlazo("c1", AHORA - 1_000)], AHORA, a);
    expect(a.datos.get(CLAVE_PLAZOS_CERRADOS)).toBe(JSON.stringify([`${AHORA - 1_000}:c1`]));
  });

  it("olvida las que ya no pueden volver a salir", () => {
    const a = almacen();
    const vieja = clavePlazo("c1", AHORA - FIN_RECIENTE_MS);
    const cerrados = cerrarPlazos(new Set([vieja]), [clavePlazo("c2", AHORA)], AHORA, a);
    expect([...cerrados]).toEqual([clavePlazo("c2", AHORA)]);
  });

  it("«Borrar mis datos» se la lleva", () => {
    const a = almacen();
    cerrarPlazos(new Set(), [clavePlazo("c1", AHORA)], AHORA, a);
    expect(CLAVE_PLAZOS_CERRADOS.startsWith(PREFIJO_DATOS_LOCALES)).toBe(true);
    borrarClavesDeLaApp(a);
    expect(a.datos.size).toBe(0);
  });

  it("con algo ilegible o sin almacenamiento no falla", () => {
    const a = almacen();
    a.setItem(CLAVE_PLAZOS_CERRADOS, "{roto");
    expect(leerPlazosCerrados(a).size).toBe(0);
    expect(leerPlazosCerrados(null).size).toBe(0);
    expect(cerrarPlazos(new Set(), ["1:c1"], 2, null).size).toBe(1);
  });
});
