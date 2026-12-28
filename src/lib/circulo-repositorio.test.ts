import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  alBorrarContactosEnOtraVentana,
  alCambiarEnOtraPestana,
  alUnirContactosEnOtraVentana,
  borrarPuntosInventados,
  cargarContactos,
  cargarOtorgamientos,
  contactosBorrados,
  cortadoEnOtraPestana,
  dejarContactosSinCuenta,
  DUENO_SIN_LOGIN,
  guardarContactos,
  guardarOtorgamientos,
  hayContactosAjenos,
  hayContactosSinCuenta,
  limpiarCirculo,
  olvidarPermisosSinCuenta,
  permisosSinCuentaActivos,
  revisarContactosSinCuenta,
  unirContactosSinCuenta,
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

describe("puntos inventados guardados por la versión anterior (ADR-156)", () => {
  afterEach(() => vi.unstubAllGlobals());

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
  const limpia = { ...rosa, compartiendo: false, coordenada: null, actualizadoEn: 0 };

  it("se quitan de lo guardado y el contacto se queda", () => {
    const ventana = abrir();
    const clave = `vecino-seguro:circulo:v1:${YO}`;
    ventana.localStorage.setItem(clave, JSON.stringify([rosa]));
    expect(cargarContactos(YO)).toEqual([limpia]);
    borrarPuntosInventados(YO);
    expect(JSON.parse(ventana.localStorage.getItem(clave) ?? "null")).toEqual([limpia]);
  });

  it("sin nada guardado no se escribe una lista vacía", () => {
    const ventana = abrir();
    borrarPuntosInventados(YO);
    expect(ventana.localStorage.getItem(`vecino-seguro:circulo:v1:${YO}`)).toBeNull();
  });
});

describe("el Círculo no inventa la ubicación de nadie (ADR-156)", () => {
  const leerFuente = (ruta: string) => readFileSync(new URL(ruta, import.meta.url), "utf8");

  it("el interruptor es solo de los contactos de demostración y el resto ofrece enviar un código", () => {
    const panel = leerFuente("../components/circulo/PanelCirculo.tsx");
    expect(panel).toContain('{contacto.origen === "demo" ? (');
    expect(panel).toContain("{TEXTO_SOLO_TELEFONO}");
    expect(panel).toContain("Enviarle un código");
    const proveedor = leerFuente("../components/proveedores/CirculoProvider.tsx");
    expect(proveedor).toContain('if (c.id !== id || c.origen !== "demo") return c;');
    expect(proveedor).toContain("avisosParaElTelefono(nuevos, contactos)");
    expect(proveedor).toContain("borrarPuntosInventados(dueno);");
  });
});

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

  it("el envío y el reintento del corte miran lo guardado", () => {
    const proveedor = readFileSync(
      new URL("../components/proveedores/CirculoProvider.tsx", import.meta.url),
      "utf8",
    );
    expect(proveedor).toMatch(/crearPublicador\(\{[\s\S]*?\n {6}cortadoEnOtraPestana,\n/);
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
    expect(proveedor).toContain("contactosRef.current.map((c) => (c.id === anterior.id ? contacto : c))");
    expect(proveedor).toContain(": [...contactosRef.current, contacto],");
  });
});

describe("dos cuentas en el mismo teléfono (ADR-139)", () => {
  const LUIS = { id: "c2", nombre: "Luis", telefono: "+51 987 654 322" } as ContactoCirculo;
  const ANA = { id: "c3", nombre: "Ana", telefono: "+51 987 654 323" } as ContactoCirculo;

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
    expect(permisosSinCuentaActivos(100)).toEqual([]);
    guardar({ ...ROSA, revocadoEn: 2 });
    expect(permisosSinCuentaActivos(99)).toEqual([]);
    guardar(ROSA);
    expect(permisosSinCuentaActivos(99)).toEqual([ROSA]);
    expect(cargarOtorgamientos(YO)).toEqual([]);
    olvidarPermisosSinCuenta();
    expect(permisosSinCuentaActivos(99)).toEqual([]);
  });

  it("vaciar, «Entendido» y borrar la cuenta quitan esos permisos y los cortan en el canal", () => {
    const proveedor = readFileSync(
      new URL("../components/proveedores/CirculoProvider.tsx", import.meta.url),
      "utf8",
    );
    const cuerpo = (nombre: string) =>
      new RegExp(`const ${nombre} = useCallback\\([\\s\\S]*?\\n  \\}, \\[`).exec(proveedor)?.[0];
    const quitar = cuerpo("quitarPermisosSinCuenta");
    expect(quitar).toMatch(/olvidarPermisosSinCuenta\(\);[\s\S]*for \(const o of activos\) void pedirCorte\(o\);/);
    expect(cuerpo("reiniciarCirculo")).toContain("quitarPermisosSinCuenta();");
    expect(cuerpo("revocarTodo")).toMatch(
      /olvidarPermisosSinCuenta\(\);[\s\S]*\[\.\.\.activos, \.\.\.sinCuenta\]\.map\(\(o\) => revocarSobre/,
    );
  });

  const VIEJOS = "vecino-seguro:circulo:v1";

  it("los contactos sin cuenta no pasan solos: con «Sí» se suman a los suyos, y ya no se pregunta", () => {
    const ventana = abrir();
    ventana.localStorage.setItem(VIEJOS, JSON.stringify([LUIS, ANA]));
    expect(hayContactosSinCuenta(YO)).toBe(true);
    expect(cargarContactos(YO)).toBeNull();
    const suya = { ...ANA, nombre: "Ana (tía)" };
    guardarContactos(YO, [suya]);
    expect(unirContactosSinCuenta(YO, [suya])).toEqual([suya, LUIS]);
    expect(cargarContactos(YO)).toEqual([suya, LUIS]);
    expect(hayContactosSinCuenta(YO)).toBe(false);
    expect(hayContactosSinCuenta(OTRA)).toBe(false);
  });

  it("con «No» se quedan para la siguiente, y a esta no se le insiste", () => {
    const ventana = abrir();
    ventana.localStorage.setItem(VIEJOS, JSON.stringify([LUIS]));
    dejarContactosSinCuenta(OTRA);
    expect(hayContactosSinCuenta(OTRA)).toBe(false);
    expect(cargarContactos(OTRA)).toBeNull();
    expect(hayContactosSinCuenta(YO)).toBe(true);
    expect(unirContactosSinCuenta(YO, [])).toEqual([LUIS]);
  });

  it("un «No» por error se puede volver a revisar mientras sigan ahí", () => {
    const ventana = abrir();
    ventana.localStorage.setItem(VIEJOS, JSON.stringify([LUIS]));
    expect(hayContactosAjenos(YO)).toBe(false);
    dejarContactosSinCuenta(YO);
    expect(hayContactosAjenos(YO)).toBe(true);
    revisarContactosSinCuenta(YO);
    expect(hayContactosAjenos(YO)).toBe(false);
    expect(hayContactosSinCuenta(YO)).toBe(true);
    expect(unirContactosSinCuenta(YO, [])).toEqual([LUIS]);
    expect(hayContactosAjenos(YO)).toBe(false);
  });

  it("«Sí» conserva a quien se vinculó en otra ventana, que esta no tiene en memoria", () => {
    const ventana = abrir();
    ventana.localStorage.setItem(VIEJOS, JSON.stringify([LUIS]));
    guardarContactos(YO, [ANA]);
    expect(unirContactosSinCuenta(YO, [])).toEqual([ANA, LUIS]);
    expect(cargarContactos(YO)).toEqual([ANA, LUIS]);
  });

  it("si esta ventana no pudo guardar los suyos, «Sí» parte de los que tiene en memoria", () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const ventana = abrir();
    ventana.localStorage.setItem(VIEJOS, JSON.stringify([LUIS]));
    lleno = true;
    guardarContactos(YO, [ANA]);
    lleno = false;
    expect(unirContactosSinCuenta(YO, [ANA])).toEqual([ANA, LUIS]);
  });

  it("si la clave vieja reaparece tras volver a una versión anterior, se pregunta otra vez", () => {
    const ventana = abrir();
    ventana.localStorage.setItem(VIEJOS, JSON.stringify([LUIS]));
    unirContactosSinCuenta(YO, []);
    dejarContactosSinCuenta(OTRA);
    ventana.localStorage.setItem(VIEJOS, JSON.stringify([ANA]));
    expect(hayContactosSinCuenta(YO)).toBe(true);
    expect(hayContactosSinCuenta(OTRA)).toBe(true);
    expect(unirContactosSinCuenta(YO, cargarContactos(YO) ?? [])).toEqual([LUIS, ANA]);
  });

  it("por los de demostración no se pregunta", () => {
    const ventana = abrir();
    ventana.localStorage.setItem(VIEJOS, JSON.stringify([{ ...LUIS, origen: "demo" }]));
    expect(hayContactosSinCuenta(YO)).toBe(false);
  });

  it("sin login usa la misma clave, así que la cuenta que entre después los encuentra", () => {
    const ventana = abrir();
    ventana.localStorage.setItem(VIEJOS, JSON.stringify([LUIS]));
    expect(cargarContactos(DUENO_SIN_LOGIN)).toEqual([LUIS]);
    expect(hayContactosSinCuenta(DUENO_SIN_LOGIN)).toBe(false);
    guardarContactos(DUENO_SIN_LOGIN, [LUIS, ANA]);
    guardarOtorgamientos(DUENO_SIN_LOGIN, [ROSA]);
    expect(unirContactosSinCuenta(YO, [])).toEqual([LUIS, ANA]);
    // Los permisos no: por ellos sale la ubicación.
    expect(cargarOtorgamientos(YO)).toEqual([]);
    expect(permisosSinCuentaActivos(99)).toEqual([]);
  });

  /** Un teléfono con sitio para `libre` letras en total. */
  const casiLleno = (libre: number) => {
    const guardado = new Map<string, string>();
    const total = () => [...guardado.values()].reduce((n, v) => n + v.length, 0);
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (k: string) => guardado.get(k) ?? null,
        setItem: (k: string, v: string) => {
          if (total() - (guardado.get(k)?.length ?? 0) + v.length > libre) throw new Error("lleno");
          guardado.set(k, v);
        },
        removeItem: (k: string) => void guardado.delete(k),
      },
    });
    return guardado;
  };

  it("con el teléfono casi lleno entran aunque no quepan las dos copias a la vez", () => {
    const lista = JSON.stringify([LUIS]);
    const guardado = casiLleno(lista.length + 10);
    guardado.set(VIEJOS, lista);
    expect(unirContactosSinCuenta(YO, [])).toEqual([LUIS]);
    expect(cargarContactos(YO)).toEqual([LUIS]);
    expect(guardado.has(VIEJOS)).toBe(false);
  });

  it("si ni así entran, el original y los suyos quedan como estaban", () => {
    const viejo = JSON.stringify([LUIS]);
    const suyo = JSON.stringify([ANA]);
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const guardado = casiLleno(viejo.length + suyo.length);
    guardado.set(VIEJOS, viejo);
    guardado.set(`${VIEJOS}:${YO}`, suyo);
    // En memoria tiene a alguien más, que tampoco se pudo guardar.
    guardarContactos(YO, [ANA, { ...ANA, id: "c4" }]);
    expect(unirContactosSinCuenta(YO, [ANA, { ...ANA, id: "c4" }])).toBeNull();
    expect(guardado.get(VIEJOS)).toBe(viejo);
    expect(guardado.get(`${VIEJOS}:${YO}`)).toBe(suyo);
    expect(hayContactosSinCuenta(YO)).toBe(true);
    // Que el fallo al guardar no quede anotado para la prueba siguiente.
    guardarContactos(YO, []);
  });

  it("otra ventana de la misma cuenta se entera, para no guardar encima su lista vieja", () => {
    const ventana = abrir();
    const avisar = vi.fn();
    const parar = alUnirContactosEnOtraVentana(avisar);
    const llega = (key: string | null, newValue: string | null) =>
      ventana.dispatchEvent(Object.assign(new Event("storage"), { key, newValue }));
    llega(`${VIEJOS}:${YO}`, "[]");
    llega(VIEJOS, "[]");
    expect(avisar).not.toHaveBeenCalled();
    llega(VIEJOS, null);
    expect(avisar).toHaveBeenCalledTimes(1);
    parar();
  });

  it("al cambiar de cuenta se suelta todo", () => {
    const proveedor = readFileSync(
      new URL("../components/proveedores/CirculoProvider.tsx", import.meta.url),
      "utf8",
    );
    expect(proveedor).toContain("derivada?.id === idCuenta ? derivada.direccion : null;");
    expect(proveedor).toMatch(/if \(dueno === null\) \{\s*setContactos\(\[\]\);\s*setAvisos\(\[\]\);\s*setOtorgamientos\(\[\]\);/);
    expect(proveedor).not.toContain("!listo || !habilitado");
  });
});
