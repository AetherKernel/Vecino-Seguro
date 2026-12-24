import { afterEach, describe, expect, it, vi } from "vitest";
// La primera carga, lenta en frío, va aquí y no dentro del límite de tiempo de una prueba.
import "./index";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

async function cargar(modo?: string) {
  vi.resetModules();
  if (modo === undefined) vi.stubEnv("NEXT_PUBLIC_REGISTRO_MODO", "");
  else vi.stubEnv("NEXT_PUBLIC_REGISTRO_MODO", modo);
  return import("./index");
}

describe("obtenerAdaptadorDeRegistro", () => {
  it("sin configurar, usa el registro simulado", async () => {
    const { obtenerAdaptadorDeRegistro } = await cargar();
    const adaptador = obtenerAdaptadorDeRegistro();
    expect(adaptador.id).toBe("simulado");
    expect(adaptador.simulado).toBe(true);
  });

  it("un valor que no entiende tambien deja el simulado", async () => {
    const { obtenerAdaptadorDeRegistro } = await cargar("blockchain");
    expect(obtenerAdaptadorDeRegistro().id).toBe("simulado");
  });

  it("con modo api usa el backend", async () => {
    const { obtenerAdaptadorDeRegistro } = await cargar("api");
    const adaptador = obtenerAdaptadorDeRegistro();
    expect(adaptador.id).toBe("api");
    expect(adaptador.simulado).toBe(false);
  });

  it("si otra ventana borra lo guardado, esta no lo devuelve al teléfono en su próxima escritura", async () => {
    const CLAVE = "vecino-seguro:registro-local:v2";
    const datos = new Map<string, string>();
    const escuchas: ((e: { key: string | null; newValue: string | null }) => void)[] = [];
    vi.stubGlobal("window", {
      addEventListener: (_tipo: string, f: (typeof escuchas)[number]) => void escuchas.push(f),
      localStorage: {
        getItem: (k: string) => datos.get(k) ?? null,
        setItem: (k: string, v: string) => void datos.set(k, v),
        removeItem: (k: string) => void datos.delete(k),
      },
    });
    const avisar = (key: string | null, newValue: string | null) => {
      for (const f of escuchas) f({ key, newValue });
    };
    const { obtenerAdaptadorDeRegistro } = await cargar();
    const registro = obtenerAdaptadorDeRegistro();
    const persona = (letra: string) =>
      ({ direccion: `0x${letra.repeat(40)}`, seudonimo: letra, creadoEn: 0, simulado: true }) as const;
    const publicar = (descripcion: string, letra: string, lat: number) =>
      registro.publicarReporte(
        { categoria: "infraestructura", descripcion, coordenada: { lat, lng: -77.04 }, evidencia: null, zonaNombreManual: null },
        persona(letra),
      );
    expect((await publicar("Antes de borrar", "a", -12.04)).ok).toBe(true);

    // Una escritura normal de otra ventana no hace olvidar nada.
    avisar(CLAVE, "{}");
    datos.delete(CLAVE);
    expect((await publicar("Sin olvidar", "b", -12.14)).ok).toBe(true);
    expect(datos.get(CLAVE)).toContain("Antes de borrar");

    for (const clave of [CLAVE, null]) {
      datos.clear();
      avisar(clave, null);
      expect((await publicar("Nuevo", "c", -12.24)).ok).toBe(true);
      expect(datos.get(CLAVE)).toContain("Nuevo");
      expect(datos.get(CLAVE)).not.toContain("Antes de borrar");
    }
  });

  it("devuelve siempre la misma instancia", async () => {
    const { obtenerAdaptadorDeRegistro } = await cargar();
    expect(obtenerAdaptadorDeRegistro()).toBe(obtenerAdaptadorDeRegistro());
  });
});
