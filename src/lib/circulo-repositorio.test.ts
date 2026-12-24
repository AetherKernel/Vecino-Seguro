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
  hayPermisosSinCuenta,
  heredarContactosSinCuenta,
  limpiarCirculo,
  olvidarPermisosSinCuenta,
} from "./circulo-repositorio";
import type { ContactoCirculo } from "./circulo";
import type { OtorgamientoCirculo } from "./circulo-vinculos";

/** La cuenta de quien usa el teléfono en estas pruebas, y otra que también entra en él. */
const YO = "0xaaaa";
const OTRA = "0xbbbb";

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
    guardarOtorgamientos(YO, [bueno, otorgamiento("malo", "Y29ydGE")]);
    expect(cargarOtorgamientos(YO)).toEqual([bueno]);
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
    guardarOtorgamientos(YO, [ROSA]);
    expect(cortadoEnOtraPestana(YO, "rosa")).toBe(false);
    guardarOtorgamientos(YO, [{ ...ROSA, revocadoEn: 2 }]);
    expect(cortadoEnOtraPestana(YO, "rosa")).toBe(true);
    guardarOtorgamientos(YO, [ROSA]);
    limpiarCirculo(YO);
    expect(cortadoEnOtraPestana(YO, "rosa")).toBe(true);
  });

  it("sin almacenamiento no se calla a quien comparte", () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    abrir();
    lleno = true;
    guardarOtorgamientos(YO, [ROSA]);
    expect(cortadoEnOtraPestana(YO, "rosa")).toBe(false);
    lleno = false;
    guardarOtorgamientos(YO, []);
    expect(cortadoEnOtraPestana(YO, "rosa")).toBe(true);
  });

  it("al recortar la lista, uno en pie no se cae por muchos cortados", () => {
    abrir();
    const cortados = Array.from({ length: 40 }, (_, i) => ({
      ...otorgamiento(`viejo-${i.toString()}`, CLAVE),
      revocadoEn: 2,
    }));
    guardarOtorgamientos(YO, [...cortados, ROSA]);
    expect(cargarOtorgamientos(YO)).toHaveLength(30);
    expect(cortadoEnOtraPestana(YO, "rosa")).toBe(false);
  });

  it("tampoco se cae por muchos vencidos, que nadie cortó", () => {
    abrir();
    const vencidos = Array.from({ length: 40 }, (_, i) => ({
      ...otorgamiento(`vencido-${i.toString()}`, CLAVE),
      expiraEn: 99,
    }));
    guardarOtorgamientos(YO, [...vencidos, ROSA], 100);
    expect(cargarOtorgamientos(YO)).toHaveLength(30);
    expect(cortadoEnOtraPestana(YO, "rosa")).toBe(false);
  });

  it("se entera de lo que cambia la otra, y solo de los permisos", () => {
    const ventana = abrir();
    const avisar = vi.fn();
    const parar = alCambiarEnOtraPestana(YO, avisar);
    const llega = (key: string | null) =>
      ventana.dispatchEvent(Object.assign(new Event("storage"), { key }));
    llega(`vecino-seguro:circulo:v1:${YO}`);
    expect(avisar).not.toHaveBeenCalled();
    llega(`vecino-seguro:circulo-otorgados:v1:${YO}`);
    ventana.dispatchEvent(new Event("pageshow"));
    expect(avisar).toHaveBeenCalledTimes(2);
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    lleno = true;
    guardarOtorgamientos(YO, [ROSA]);
    llega(null);
    expect(avisar).toHaveBeenCalledTimes(2);
    lleno = false;
    guardarOtorgamientos(YO, [ROSA]);
    parar();
    llega(null);
    expect(avisar).toHaveBeenCalledTimes(2);
  });

  it("el envío, su final y el reintento del corte miran lo guardado", () => {
    const proveedor = readFileSync(
      new URL("../components/proveedores/CirculoProvider.tsx", import.meta.url),
      "utf8",
    );
    expect(proveedor).toContain('"activo" && !cortadoEnOtraPestana(deQuien, o.vinculoId)');
    expect(proveedor).toMatch(/const sigueVigente =\s*!cortadoEnOtraPestana\(deQuien, o\.vinculoId\) &&/);
    expect(proveedor).toContain("duenoRef.current === null ? [] : cargarOtorgamientos(duenoRef.current)");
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
    guardarContactos(YO, [CONTACTO]);
    expect(contactosBorrados(YO)).toBe(false);
    guardarContactos(YO, []);
    expect(contactosBorrados(YO)).toBe(true);
    guardarContactos(YO, [CONTACTO]);
    ventana.localStorage.removeItem(`vecino-seguro:circulo:v1:${YO}`);
    expect(contactosBorrados(YO)).toBe(true);
  });

  it("si esta ventana no pudo guardar los suyos, no se le quitan", () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const ventana = abrir();
    const avisar = vi.fn();
    alBorrarContactosEnOtraVentana(YO, avisar);
    lleno = true;
    guardarContactos(YO, [CONTACTO]);
    expect(contactosBorrados(YO)).toBe(false);
    ventana.dispatchEvent(Object.assign(new Event("storage"), { key: null, newValue: null }));
    ventana.dispatchEvent(new Event("pageshow"));
    expect(avisar).not.toHaveBeenCalled();
    lleno = false;
    guardarContactos(YO, []);
  });

  it("avisa solo si la otra se quedó sin contactos, aunque ya haya agregado a otro", () => {
    const ventana = abrir();
    guardarContactos(YO, [CONTACTO]);
    const avisar = vi.fn();
    const parar = alBorrarContactosEnOtraVentana(YO, avisar);
    const llega = (key: string | null, newValue: string | null) =>
      ventana.dispatchEvent(Object.assign(new Event("storage"), { key, newValue }));
    llega(`vecino-seguro:circulo-otorgados:v1:${YO}`, null);
    llega(`vecino-seguro:circulo:v1:${YO}`, JSON.stringify([CONTACTO]));
    ventana.dispatchEvent(new Event("pageshow"));
    expect(avisar).not.toHaveBeenCalled();
    llega(`vecino-seguro:circulo:v1:${YO}`, "[]");
    llega(`vecino-seguro:circulo:v1:${YO}`, null);
    llega(null, null);
    expect(avisar).toHaveBeenCalledTimes(3);
    // Al volver con «atrás» no llegó ningún aviso: manda lo guardado.
    guardarContactos(YO, []);
    ventana.dispatchEvent(new Event("pageshow"));
    expect(avisar).toHaveBeenCalledTimes(4);
    parar();
    llega(null, null);
    ventana.dispatchEvent(new Event("pageshow"));
    expect(avisar).toHaveBeenCalledTimes(4);
    expect(cargarContactos(YO)).toEqual([]);
  });

  it("ninguna escritura automática devuelve lo borrado", () => {
    const proveedor = readFileSync(
      new URL("../components/proveedores/CirculoProvider.tsx", import.meta.url),
      "utf8",
    );
    // Lectura en camino y latido de demo; avisados; y la invitación que esperaba al canal.
    expect(proveedor.match(/if \(contactosBorrados\(dueno\)\) return \[\];/g)).toHaveLength(2);
    expect(proveedor).toContain("contactos.length === 0 || contactosBorrados(dueno)) {");
    expect(proveedor).toContain("persistir([...contactosRef.current, contacto]);");
  });
});

describe("dos cuentas en el mismo teléfono (ADR-139)", () => {
  const LUIS = { id: "c2", nombre: "Luis", telefono: "+51 987 654 322" } as ContactoCirculo;

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("quien entra después no ve los contactos ni comparte con los permisos de la anterior", () => {
    abrir();
    guardarOtorgamientos(YO, [ROSA]);
    guardarContactos(YO, [LUIS]);
    expect(cargarOtorgamientos(OTRA)).toEqual([]);
    expect(cargarContactos(OTRA)).toBeNull();
    // Aunque los tuviera en memoria, no se envían.
    expect(cortadoEnOtraPestana(OTRA, "rosa")).toBe(true);
  });

  it("vaciar el suyo no toca el de la otra, que lo recupera al volver a entrar", () => {
    abrir();
    guardarOtorgamientos(YO, [ROSA]);
    guardarContactos(YO, [LUIS]);
    guardarOtorgamientos(OTRA, [otorgamiento("otra", CLAVE)]);
    limpiarCirculo(OTRA);
    expect(cargarOtorgamientos(OTRA)).toEqual([]);
    expect(cargarOtorgamientos(YO)).toEqual([ROSA]);
    expect(cargarContactos(YO)).toEqual([LUIS]);
  });

  it("los permisos sin cuenta no son de nadie: se avisa hasta que la persona los quita", () => {
    const ventana = abrir();
    const guardar = (o: OtorgamientoCirculo) =>
      ventana.localStorage.setItem("vecino-seguro:circulo-otorgados:v1", JSON.stringify([o]));
    guardar({ ...ROSA, expiraEn: 100 });
    expect(hayPermisosSinCuenta(100)).toBe(false);
    guardar({ ...ROSA, revocadoEn: 2 });
    expect(hayPermisosSinCuenta(99)).toBe(false);
    guardar(ROSA);
    expect(hayPermisosSinCuenta(99)).toBe(true);
    heredarContactosSinCuenta(YO);
    expect(cargarOtorgamientos(YO)).toEqual([]);
    olvidarPermisosSinCuenta();
    expect(hayPermisosSinCuenta(99)).toBe(false);
  });

  it("los contactos sin cuenta pasan a la primera que entra, y a ninguna más", () => {
    const ventana = abrir();
    ventana.localStorage.setItem("vecino-seguro:circulo:v1", JSON.stringify([LUIS]));
    heredarContactosSinCuenta(YO);
    heredarContactosSinCuenta(OTRA);
    expect(cargarContactos(YO)).toEqual([LUIS]);
    expect(cargarContactos(OTRA)).toBeNull();
    // Quien ya tiene su lista, aunque esté vacía, no la cambia por una vieja.
    guardarContactos(YO, []);
    ventana.localStorage.setItem("vecino-seguro:circulo:v1", JSON.stringify([LUIS]));
    heredarContactosSinCuenta(YO);
    expect(cargarContactos(YO)).toEqual([]);
  });

  it("al cambiar de cuenta se suelta todo y un envío en camino no corta el permiso de la otra", () => {
    const proveedor = readFileSync(
      new URL("../components/proveedores/CirculoProvider.tsx", import.meta.url),
      "utf8",
    );
    expect(proveedor).toContain("derivada?.id === idCuenta ? derivada.direccion : null;");
    expect(proveedor).toMatch(/if \(dueno === null\) \{\s*setContactos\(\[\]\);\s*setAvisos\(\[\]\);\s*setOtorgamientos\(\[\]\);/);
    expect(proveedor.indexOf("if (duenoRef.current !== deQuien) return;")).toBeLessThan(
      proveedor.indexOf("const sigueVigente ="),
    );
    expect(proveedor).not.toContain("!listo || !habilitado");
  });
});
