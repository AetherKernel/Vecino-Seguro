import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  alBorrarContactosEnOtraVentana,
  alCambiarEnOtraPestana,
  cargarContactos,
  cargarOtorgamientos,
  contactosBorrados,
  cortadoEnOtraPestana,
  guardarContactos,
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

describe("dos pestañas con el mismo Círculo", () => {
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
    ventana.dispatchEvent(new Event("pageshow"));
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

describe("contactos borrados desde otra ventana", () => {
  const CONTACTO = { id: "c1", nombre: "Rosa", telefono: "+51 987 654 321" } as ContactoCirculo;

  afterEach(() => {
    lleno = false;
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("vaciar el Círculo o borrar lo del teléfono cuentan como borrados", () => {
    const ventana = abrir();
    guardarContactos([CONTACTO]);
    expect(contactosBorrados()).toBe(false);
    guardarContactos([]);
    expect(contactosBorrados()).toBe(true);
    guardarContactos([CONTACTO]);
    ventana.localStorage.removeItem("vecino-seguro:circulo:v1");
    expect(contactosBorrados()).toBe(true);
  });

  it("si esta ventana no pudo guardar los suyos, no se le quitan", () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const ventana = abrir();
    const avisar = vi.fn();
    alBorrarContactosEnOtraVentana(avisar);
    lleno = true;
    guardarContactos([CONTACTO]);
    expect(contactosBorrados()).toBe(false);
    ventana.dispatchEvent(Object.assign(new Event("storage"), { key: null, newValue: null }));
    ventana.dispatchEvent(new Event("pageshow"));
    expect(avisar).not.toHaveBeenCalled();
    lleno = false;
    guardarContactos([]);
  });

  it("avisa solo si la otra se quedó sin contactos, aunque ya haya agregado a otro", () => {
    const ventana = abrir();
    guardarContactos([CONTACTO]);
    const avisar = vi.fn();
    const parar = alBorrarContactosEnOtraVentana(avisar);
    const llega = (key: string | null, newValue: string | null) =>
      ventana.dispatchEvent(Object.assign(new Event("storage"), { key, newValue }));
    llega("vecino-seguro:circulo-otorgados:v1", null);
    llega("vecino-seguro:circulo:v1", JSON.stringify([CONTACTO]));
    ventana.dispatchEvent(new Event("pageshow"));
    expect(avisar).not.toHaveBeenCalled();
    llega("vecino-seguro:circulo:v1", "[]");
    llega("vecino-seguro:circulo:v1", null);
    llega(null, null);
    expect(avisar).toHaveBeenCalledTimes(3);
    // Al volver con «atrás» no llegó ningún aviso: manda lo guardado.
    guardarContactos([]);
    ventana.dispatchEvent(new Event("pageshow"));
    expect(avisar).toHaveBeenCalledTimes(4);
    parar();
    llega(null, null);
    ventana.dispatchEvent(new Event("pageshow"));
    expect(avisar).toHaveBeenCalledTimes(4);
    expect(cargarContactos()).toEqual([]);
  });

  it("ninguna escritura automática devuelve lo borrado", () => {
    const proveedor = readFileSync(
      new URL("../components/proveedores/CirculoProvider.tsx", import.meta.url),
      "utf8",
    );
    // Lectura en camino y latido de demo; avisados; y la invitación que esperaba al canal.
    expect(proveedor.match(/if \(contactosBorrados\(\)\) return \[\];/g)).toHaveLength(2);
    expect(proveedor).toContain("contactos.length === 0 || contactosBorrados()) return;");
    expect(proveedor).toContain("persistir([...contactosRef.current, contacto]);");
  });
});
