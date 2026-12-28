import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  alCambiarEnOtraPestana,
  borrarPuntosInventados,
  cargarContactos,
  cargarOtorgamientos,
  cortadoEnOtraPestana,
  guardarOtorgamientos,
  limpiarCirculo,
} from "./circulo-repositorio";
import type { ContactoCirculo } from "./circulo";
import type { OtorgamientoCirculo } from "./circulo-vinculos";

const otorgamiento = (vinculoId: string, clave: string): OtorgamientoCirculo => ({
  vinculoId,
  clave,
  aliasObservador: "vecina-3311",
  otorgadoEn: 1,
  expiraEn: null,
  revocadoEn: null,
});

describe("permisos del Círculo guardados en el teléfono", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("descarta el que tiene una clave de otro largo: nunca compartió nada", () => {
    const guardado = new Map<string, string>();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (k: string) => guardado.get(k) ?? null,
        setItem: (k: string, v: string) => void guardado.set(k, v),
      },
    });
    const bueno = otorgamiento("bueno", "MTIzNDU2Nzg5MDEyMzQ1Ng");
    guardarOtorgamientos([bueno, otorgamiento("malo", "Y29ydGE")]);
    expect(cargarOtorgamientos()).toEqual([bueno]);
  });
});

describe("puntos inventados guardados por la versión anterior", () => {
  afterEach(() => vi.unstubAllGlobals());

  const CLAVE_GUARDADA = "vecino-seguro:circulo:v1";
  const rosa: ContactoCirculo = {
    id: "c-abc",
    nombre: "Rosa",
    telefono: "+51 987 654 321",
    relacion: "Madre",
    alias: "sin vincular",
    compartiendo: true,
    coordenada: { lat: -12.05, lng: -77.03 },
    actualizadoEn: 5,
    radioAvisoM: 1000,
  };

  function almacen() {
    const guardado = new Map<string, string>();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (k: string) => guardado.get(k) ?? null,
        setItem: (k: string, v: string) => void guardado.set(k, v),
      },
    });
    return guardado;
  }

  it("se quitan de lo guardado y el contacto se queda", () => {
    const guardado = almacen();
    guardado.set(CLAVE_GUARDADA, JSON.stringify([rosa]));
    const limpia = { ...rosa, compartiendo: false, coordenada: null, actualizadoEn: 0 };
    expect(cargarContactos()).toEqual([limpia]);
    borrarPuntosInventados();
    expect(JSON.parse(guardado.get(CLAVE_GUARDADA) ?? "null")).toEqual([limpia]);
  });

  it("sin nada guardado no se escribe una lista vacía", () => {
    const guardado = almacen();
    borrarPuntosInventados();
    expect(guardado.has(CLAVE_GUARDADA)).toBe(false);
  });
});

describe("el Círculo no inventa la ubicación de nadie", () => {
  const leerFuente = (ruta: string) => readFileSync(new URL(ruta, import.meta.url), "utf8");

  it("el interruptor es solo de los contactos de demostración", () => {
    const panel = leerFuente("../components/circulo/PanelCirculo.tsx");
    expect(panel).toContain('{contacto.origen === "demo" ? (');
    expect(panel).toContain("{TEXTO_SOLO_TELEFONO}");
    const proveedor = leerFuente("../components/proveedores/CirculoProvider.tsx");
    expect(proveedor).toContain('if (c.id !== id || c.origen !== "demo") return c;');
    expect(proveedor).toContain("avisosParaElTelefono(nuevos, contactos)");
    expect(proveedor).toContain("borrarPuntosInventados();");
  });
});

describe("dos pestañas con el mismo Círculo", () => {
  const CLAVE = "MTIzNDU2Nzg5MDEyMzQ1Ng";
  const ROSA = otorgamiento("rosa", CLAVE);
  let lleno = false;

  /** El almacenamiento es común a las dos pestañas; cada una tiene además su copia en memoria. */
  function abrir() {
    const guardado = new Map<string, string>();
    const ventana = Object.assign(new EventTarget(), {
      localStorage: {
        getItem: (k: string) => guardado.get(k) ?? null,
        setItem: (k: string, v: string) => {
          if (lleno) throw new Error("QuotaExceededError");
          guardado.set(k, v);
        },
        removeItem: (k: string) => void guardado.delete(k),
      },
    });
    vi.stubGlobal("window", ventana);
    return ventana;
  }

  afterEach(() => {
    lleno = false;
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("no se envía con un permiso que la otra cortó, vació o nunca guardó", () => {
    abrir();
    guardarOtorgamientos([ROSA]);
    expect(cortadoEnOtraPestana("rosa")).toBe(false);
    guardarOtorgamientos([{ ...ROSA, revocadoEn: 2 }]);
    expect(cortadoEnOtraPestana("rosa")).toBe(true);
    guardarOtorgamientos([ROSA]);
    limpiarCirculo();
    expect(cortadoEnOtraPestana("rosa")).toBe(true);
  });

  it("sin almacenamiento no se calla a quien comparte", () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    abrir();
    lleno = true;
    guardarOtorgamientos([ROSA]);
    expect(cortadoEnOtraPestana("rosa")).toBe(false);
    lleno = false;
    guardarOtorgamientos([]);
    expect(cortadoEnOtraPestana("rosa")).toBe(true);
  });

  it("al recortar la lista, uno en pie no se cae por muchos cortados", () => {
    abrir();
    const cortados = Array.from({ length: 40 }, (_, i) => ({
      ...otorgamiento(`viejo-${i.toString()}`, CLAVE),
      revocadoEn: 2,
    }));
    guardarOtorgamientos([...cortados, ROSA]);
    expect(cargarOtorgamientos()).toHaveLength(30);
    expect(cortadoEnOtraPestana("rosa")).toBe(false);
  });

  it("se entera de lo que cambia la otra, y solo de los permisos", () => {
    const ventana = abrir();
    const avisar = vi.fn();
    const parar = alCambiarEnOtraPestana(avisar);
    const llega = (key: string | null) =>
      ventana.dispatchEvent(Object.assign(new Event("storage"), { key }));
    llega("vecino-seguro:circulo:v1");
    expect(avisar).not.toHaveBeenCalled();
    llega("vecino-seguro:circulo-otorgados:v1");
    llega(null);
    expect(avisar).toHaveBeenCalledTimes(2);
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    lleno = true;
    guardarOtorgamientos([ROSA]);
    llega(null);
    expect(avisar).toHaveBeenCalledTimes(2);
    lleno = false;
    guardarOtorgamientos([ROSA]);
    parar();
    llega(null);
    expect(avisar).toHaveBeenCalledTimes(2);
  });

  it("el envío, su final y el reintento del corte miran lo guardado", () => {
    const proveedor = readFileSync(
      new URL("../components/proveedores/CirculoProvider.tsx", import.meta.url),
      "utf8",
    );
    expect(proveedor).toContain('"activo" && !cortadoEnOtraPestana(o.vinculoId))');
    expect(proveedor).toMatch(/const sigueVigente =\s*!cortadoEnOtraPestana\(o\.vinculoId\) &&/);
    expect(proveedor).toContain("[...otorgamientosRef.current, ...cargarOtorgamientos()].some(");
  });
});
