import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cerrarSesion } from "./cerrar-sesion";
import { borrarDatosLocales } from "./datos-locales";
import {
  anotarInvitacion,
  anotarInvitacionLeida,
  borrarNotasVencidas,
  CLAVE_AVISO_ANTES_DE_GOOGLE,
  CLAVE_CODIGO_POR_CREAR,
  CLAVE_INVITACION_PENDIENTE,
  CLAVE_INVITACION_VENCIDA,
  guardarInvitacionAlSalir,
  hayInvitacionGuardada,
  hayInvitacionVencida,
  puedeHaberInvitacionVencida,
  invitacionGuardada,
  MARCA_VALE_MS,
  NOTA_VALE_MS,
  olvidarInvitacion,
} from "./notas-de-salida";

vi.mock("next-auth/react", () => ({ getCsrfToken: async () => "csrf", signOut: async () => {} }));

const CLAVES = [CLAVE_CODIGO_POR_CREAR, CLAVE_AVISO_ANTES_DE_GOOGLE, CLAVE_INVITACION_PENDIENTE];
const T = 1_800_000_000_000;

function almacen(inicial: Record<string, string> = {}) {
  const datos = new Map(Object.entries(inicial));
  const a = {
    datos,
    get length() {
      return datos.size;
    },
    key: (i: number) => [...datos.keys()][i] ?? null,
    getItem: (k: string) => datos.get(k) ?? null,
    setItem: (k: string, v: string) => void datos.set(k, v),
    removeItem: (k: string) => void datos.delete(k),
  };
  return { ...a, abrir: () => a };
}
const conNotas = () =>
  almacen(Object.fromEntries([...CLAVES, CLAVE_INVITACION_VENCIDA].map((k) => [k, JSON.stringify({ en: T })])));

afterEach(() => vi.unstubAllGlobals());

describe("las notas que cruzan la salida a Google (VS-83, ADR-176)", () => {
  it("ninguna va ya por sessionStorage", () => {
    for (const ruta of [
      "src/components/acceso/PuertaAcceso.tsx",
      "src/components/acceso/useEntrarConGoogle.ts",
      "src/components/circulo/VincularCirculo.tsx",
      "src/components/proveedores/CirculoProvider.tsx",
    ]) {
      expect(readFileSync(ruta, "utf8"), ruta).not.toContain("window.sessionStorage");
    }
  });

  it("una lectura a medias no gasta la invitación si el Círculo ya se quitó, y sin sesión no la borra", () => {
    const f = readFileSync("src/components/circulo/VincularCirculo.tsx", "utf8").replace(/\r\n/g, "\n");
    const lectura = f.slice(f.indexOf("const leerEnlace = "), f.indexOf("useEffect(leerEnlace"));
    expect(f).toMatch(/sigue\.current = true;\s*return \(\) => \{\s*sigue\.current = false;/);
    expect(lectura.indexOf("if (!sigue.current) return;")).toBeGreaterThan(lectura.indexOf("pedirHora()"));
    expect(lectura.indexOf("if (!sigue.current) return;")).toBeLessThan(lectura.indexOf("replaceState"));
    // Con sesión, del enlace pasa a lo guardado; se gasta al constar los Términos o al decidir.
    expect(lectura).toContain('const enLaDireccion = enDireccion.startsWith("#v=");');
    expect(lectura).toContain("const crudo = enLaDireccion ? enDireccion : invitacionGuardada(() => window.localStorage, pedidaEn, cuenta);");
    expect(lectura).toContain(
      "anotarInvitacionLeida(() => window.localStorage, { fragmento: crudo, enLaDireccion, cuenta }, Date.now());",
    );
    expect(f).toContain("idCuenta.current = sesion?.user?.id ?? null;");
    expect(lectura).not.toContain("olvidarInvitacion(");
    expect(f).toContain("if (leida && aceptoTerminos) olvidarInvitacion(");
    expect(f).toContain("consentimiento?.versionTerminos === VERSION_TERMINOS;");
    expect(f).toMatch(/const quitarEnlace = \(\) => \{\s*olvidarInvitacion\(/);
    expect(f).toContain('conSesion.current = status === "authenticated";');
    // Sin sesión el enlace sigue en la dirección, que es de donde lo guarda la puerta de acceso.
    expect(lectura.match(/if \(conSesion\.current\) window\.history\.replaceState/g)).toHaveLength(2);
    expect(f.match(/quitarEnlace\(\);/g)).toHaveLength(2);
  });

  it("cerrar sesión las borra", async () => {
    const a = conNotas();
    vi.stubGlobal("window", { localStorage: a.abrir() });
    await cerrarSesion({ redirectTo: "/" });
    expect([...a.datos.keys()]).toEqual([]);
  });

  it("«Borrar mis datos» también, aunque conserve lo de otra cuenta", () => {
    const a = conNotas();
    a.setItem("vecino-seguro:circulo:v1:otra", "[]");
    borrarDatosLocales([a], (clave) => clave.startsWith("vecino-seguro:circulo:"));
    expect([...a.datos.keys()]).toEqual(["vecino-seguro:circulo:v1:otra"]);
  });

  it("al cargar se quitan las vencidas, las sin hora y las ilegibles; las vigentes se quedan", () => {
    const vale = JSON.stringify({ en: T });
    for (const [guardado, queda] of [
      [vale, true],
      [JSON.stringify({ en: T - NOTA_VALE_MS }), true],
      [JSON.stringify({ en: T - NOTA_VALE_MS - 1 }), false],
      [JSON.stringify({ en: T + 1 }), false],
      ["#v=suelto", false],
      ["null", false],
    ] as const) {
      const a = almacen(Object.fromEntries(CLAVES.map((k) => [k, guardado])));
      borrarNotasVencidas(a.abrir, T);
      expect(CLAVES.filter((k) => a.datos.has(k)), guardado).toHaveLength(queda ? CLAVES.length : 0);
    }
  });

  it("la invitación se entrega mientras vale, hasta que el Círculo la olvida; vencida, se borra", () => {
    const a = almacen();
    anotarInvitacion(a.abrir, "#v=abc", T);
    expect(invitacionGuardada(a.abrir, T + 60_000)).toBe("#v=abc");
    // Sin servidor se relee: leerla no la gasta.
    expect(invitacionGuardada(a.abrir, T + 120_000)).toBe("#v=abc");
    olvidarInvitacion(a.abrir);
    expect(invitacionGuardada(a.abrir, T + 130_000)).toBe("");

    anotarInvitacion(a.abrir, "#v=abc", T);
    expect(invitacionGuardada(a.abrir, T + NOTA_VALE_MS + 1)).toBe("");
    expect([...a.datos.keys()]).toEqual([CLAVE_INVITACION_VENCIDA]);
  });

  it("leerla otra vez desde lo guardado no alarga sus 10 minutos; desde la dirección empiezan de nuevo", () => {
    const a = almacen();
    const leida = (enLaDireccion: boolean, ahora: number) =>
      anotarInvitacionLeida(a.abrir, { fragmento: "#v=abc", enLaDireccion, cuenta: "0xuna" }, ahora);
    leida(true, T);
    for (const despues of [4 * 60_000, 8 * 60_000]) leida(false, T + despues);
    expect(invitacionGuardada(a.abrir, T + NOTA_VALE_MS, "0xuna")).toBe("#v=abc");
    expect(invitacionGuardada(a.abrir, T + NOTA_VALE_MS + 1, "0xuna")).toBe("");

    leida(true, T);
    leida(true, T + 8 * 60_000);
    expect(invitacionGuardada(a.abrir, T + 8 * 60_000 + NOTA_VALE_MS, "0xuna")).toBe("#v=abc");
  });

  it("leída por una cuenta, es de esa cuenta; antes de leerla, de quien entre", () => {
    const a = almacen();
    anotarInvitacion(a.abrir, "#v=abc", T);
    expect(invitacionGuardada(a.abrir, T, "0xuna")).toBe("#v=abc");

    anotarInvitacionLeida(a.abrir, { fragmento: "#v=abc", enLaDireccion: false, cuenta: "0xuna" }, T + 60_000);
    for (const ajena of ["0xotra", null]) expect(invitacionGuardada(a.abrir, T + 120_000, ajena)).toBe("");
    // Pedirla desde fuera no la borra: su cuenta la sigue teniendo hasta que venza.
    expect(hayInvitacionGuardada(a.abrir, T + 120_000)).toBe(true);
    expect(invitacionGuardada(a.abrir, T + NOTA_VALE_MS, "0xuna")).toBe("#v=abc");
    expect(hayInvitacionGuardada(a.abrir, T + NOTA_VALE_MS + 1)).toBe(false);

    // Si la nota ya no está, leerla no la vuelve a crear; un enlace nuevo en la dirección es de quien lo abre.
    anotarInvitacionLeida(a.abrir, { fragmento: "#v=abc", enLaDireccion: false, cuenta: "0xuna" }, T);
    expect(hayInvitacionGuardada(a.abrir, T)).toBe(false);
    anotarInvitacion(a.abrir, "#v=abc", T, "0xuna");
    anotarInvitacionLeida(a.abrir, { fragmento: "#v=abc", enLaDireccion: true, cuenta: "0xotra" }, T);
    expect(invitacionGuardada(a.abrir, T, "0xotra")).toBe("#v=abc");
  });

  it("al salir a Google, la invitación de la dirección se anota de nuevo y la dirección queda sin el enlace", () => {
    const a = almacen();
    const salidas: string[] = [];
    const ventana = (pathname: string, hash: string) => ({
      location: { pathname, search: "?x=1", hash },
      history: { replaceState: (_: unknown, __: string, url?: string | URL | null) => void salidas.push(String(url)) },
    });
    anotarInvitacion(a.abrir, "#v=abc", T);
    const tarde = T + NOTA_VALE_MS + 1;
    guardarInvitacionAlSalir(a.abrir, ventana("/circulo", "#v=abc"), tarde);
    expect(invitacionGuardada(a.abrir, tarde + NOTA_VALE_MS)).toBe("#v=abc");
    expect(salidas).toEqual(["/circulo?x=1"]);
    // Fuera del Círculo o sin enlace no se toca nada.
    guardarInvitacionAlSalir(a.abrir, ventana("/cuenta", "#v=otro"), tarde);
    guardarInvitacionAlSalir(a.abrir, ventana("/circulo", ""), tarde);
    expect(salidas).toHaveLength(1);
    expect(invitacionGuardada(a.abrir, tarde)).toBe("#v=abc");
    // Sin almacenamiento el enlace se queda en la dirección: es la única copia.
    const bloqueado = () => {
      throw new Error("SecurityError");
    };
    guardarInvitacionAlSalir(bloqueado, ventana("/circulo", "#v=abc"), tarde);
    expect(salidas).toHaveLength(1);
  });

  it("la salida a Google anota la invitación solo cuando hay a dónde ir", () => {
    const f = readFileSync("src/components/acceso/useEntrarConGoogle.ts", "utf8").replace(/\r\n/g, "\n");
    expect(f).toMatch(/if \("url" in salida\) \{[^}]*guardarInvitacionAlSalir\(almacen, window, Date\.now\(\), desdeLaPuerta\);\s*window\.location\.assign\(salida\.url\);/);
    expect(f.match(/guardarInvitacionAlSalir\(/g)).toHaveLength(1);
  });

  it("la puerta renueva al salir la que guardó y nadie ha leído; otra salida, la vencida y la ya leída no", () => {
    const a = almacen();
    const sinEnlace = (pathname: string) => ({
      location: { pathname, search: "", hash: "" },
      history: { replaceState: () => {} },
    });
    const salir = (ahora: number, desdeLaPuerta: boolean, pathname = "/circulo") =>
      guardarInvitacionAlSalir(a.abrir, sinEnlace(pathname), ahora, desdeLaPuerta);

    anotarInvitacion(a.abrir, "#v=abc", T);
    salir(T + 6 * 60_000, false);
    expect(invitacionGuardada(a.abrir, T + NOTA_VALE_MS + 1)).toBe("");

    anotarInvitacion(a.abrir, "#v=abc", T);
    salir(T + 6 * 60_000, true, "/cuenta");
    expect(invitacionGuardada(a.abrir, T + 12 * 60_000)).toBe("#v=abc");

    salir(T + 17 * 60_000, true);
    expect(hayInvitacionGuardada(a.abrir, T + 17 * 60_000)).toBe(false);

    anotarInvitacion(a.abrir, "#v=abc", T, "0xuna");
    salir(T + 6 * 60_000, true);
    expect(hayInvitacionGuardada(a.abrir, T + NOTA_VALE_MS + 1)).toBe(false);
  });

  it("solo la puerta de acceso renueva", () => {
    const puerta = readFileSync("src/components/acceso/PuertaAcceso.tsx", "utf8");
    expect(puerta).toContain("useEntrarConGoogle({ desdeLaPuerta: true })");
    for (const ruta of [
      "src/components/acceso/EntrarParaSeguir.tsx",
      "src/components/circulo/PanelCirculo.tsx",
      "src/components/circulo/VincularCirculo.tsx",
      "src/components/cuenta/AccesoBorrarCuenta.tsx",
      "src/components/cuenta/AccesoGoogle.tsx",
      "src/components/inicio/AccesoRapido.tsx",
      "src/components/landing/VistaEventosPublica.tsx",
    ]) {
      expect(readFileSync(ruta, "utf8"), ruta).not.toContain("desdeLaPuerta");
    }
  });

  it("«Volver al inicio» desde la puerta también deja la dirección sin el enlace", () => {
    const f = readFileSync("src/components/acceso/PuertaAcceso.tsx", "utf8").replace(/\r\n/g, "\n");
    expect(f).toMatch(/href="\/"\s*variante="secundario"\s*onNavigate=\{\(\) => guardarInvitacionAlSalir\(/);
  });

  it("con el almacenamiento bloqueado nada se rompe", () => {
    const bloqueado = () => {
      throw new Error("bloqueado");
    };
    expect(() => anotarInvitacion(bloqueado, "#v=a", T)).not.toThrow();
    expect(() => borrarNotasVencidas(bloqueado, T)).not.toThrow();
    expect(invitacionGuardada(bloqueado, T)).toBe("");
  });
});

describe("la invitación que venció sin decidirse (V2-197, ADR-176)", () => {
  const VENCIDA = T + NOTA_VALE_MS + 1;
  const conInvitacion = (cuenta: string | null = null) => {
    const a = almacen();
    anotarInvitacion(a.abrir, "#v=abc", T, cuenta);
    return a;
  };

  it("se va el enlace y queda solo la hora, se note al cargar, al leerla o al salir de la puerta", () => {
    const ventana = { location: { pathname: "/circulo", search: "", hash: "" }, history: { replaceState: () => {} } };
    for (const notar of [
      (a: ReturnType<typeof almacen>) => borrarNotasVencidas(a.abrir, VENCIDA),
      (a: ReturnType<typeof almacen>) => void hayInvitacionGuardada(a.abrir, VENCIDA),
      (a: ReturnType<typeof almacen>) => guardarInvitacionAlSalir(a.abrir, ventana, VENCIDA, true),
      (a: ReturnType<typeof almacen>) => void hayInvitacionVencida(a.abrir, VENCIDA, null),
    ]) {
      const a = conInvitacion();
      notar(a);
      expect([...a.datos]).toEqual([[CLAVE_INVITACION_VENCIDA, JSON.stringify({ en: T })]]);
    }
  });

  it("la que nadie había leído se le dice a quien entre; la leída, solo a esa cuenta, sin gastarle la marca", () => {
    const deNadie = conInvitacion();
    expect(hayInvitacionVencida(deNadie.abrir, VENCIDA, "0xuna")).toBe(true);
    const deUna = conInvitacion("0xuna");
    for (const otra of ["0xotra", null]) expect(hayInvitacionVencida(deUna.abrir, VENCIDA, otra)).toBe(false);
    expect(hayInvitacionVencida(deUna.abrir, VENCIDA, "0xuna")).toBe(true);
  });

  it("se recuerda una hora desde que empezó a valer, y después se borra", () => {
    expect(MARCA_VALE_MS).toBeLessThanOrEqual(60 * 60_000);
    const a = conInvitacion();
    borrarNotasVencidas(a.abrir, VENCIDA);
    borrarNotasVencidas(a.abrir, T + MARCA_VALE_MS);
    expect(hayInvitacionVencida(a.abrir, T + MARCA_VALE_MS, null)).toBe(true);
    expect(hayInvitacionVencida(a.abrir, T + MARCA_VALE_MS + 1, null)).toBe(false);
    borrarNotasVencidas(a.abrir, T + MARCA_VALE_MS + 1);
    expect(a.datos.size).toBe(0);

    for (const ahora of [T + MARCA_VALE_MS + 1, T - 1]) {
      const tarde = conInvitacion();
      borrarNotasVencidas(tarde.abrir, ahora);
      expect(tarde.datos.size, String(ahora - T)).toBe(0);
    }
  });

  it("mientras vale no se dice nada, y abrir otra, decidir o haberlo dicho borra la marca", () => {
    expect(hayInvitacionVencida(conInvitacion().abrir, T + NOTA_VALE_MS, null)).toBe(false);
    for (const resolver of [
      (a: ReturnType<typeof almacen>) => anotarInvitacion(a.abrir, "#v=otra", VENCIDA),
      (a: ReturnType<typeof almacen>) =>
        anotarInvitacionLeida(a.abrir, { fragmento: "#v=abc", enLaDireccion: true, cuenta: "0xuna" }, VENCIDA),
      (a: ReturnType<typeof almacen>) => olvidarInvitacion(a.abrir),
    ]) {
      const a = conInvitacion();
      borrarNotasVencidas(a.abrir, VENCIDA);
      resolver(a);
      expect(a.datos.has(CLAVE_INVITACION_VENCIDA)).toBe(false);
    }
  });

  it("el Círculo la dice con sesión y sin el enlace delante, y solo la gasta con los Términos aceptados", () => {
    const f = readFileSync("src/components/circulo/VincularCirculo.tsx", "utf8").replace(/\r\n/g, "\n");
    const efecto = f.slice(f.indexOf("const cuentaConSesion = "), f.indexOf("[cuentaConSesion, aceptoTerminos]);"));
    expect(efecto).toContain('status === "authenticated" ? (sesion?.user?.id ?? null) : null;');
    expect(efecto).toContain('if (cuentaConSesion === null || window.location.hash.startsWith("#v=")) return;');
    expect(efecto).toMatch(/setAviso\(TEXTO_INVITACION_CERRADA\);\s*if \(aceptoTerminos\) olvidarInvitacion\(/);
    expect(f).toContain(
      '"La invitación se cerró tras 10 minutos. Vuelve a abrir el enlace que te enviaron."',
    );
    // Solo si no ha deslizado desde que abrió: la frase llega tarde (VS-97).
    expect(f).toContain("if (aviso !== TEXTO_INVITACION_CERRADA || !sigueAlAbrir.current()) return;");
    // Y su sitio está guardado desde que se pinta, para no bajar los botones al llegar.
    expect(f).toContain('guardaSitio && status !== "unauthenticated" ?');
    expect(f).toContain("setGuardaSitio(puedeHaberInvitacionVencida(() => window.localStorage, Date.now()));");
  });

  it("antes de saber la cuenta se le guarda sitio a la que ya venció, y a ninguna otra", () => {
    expect(puedeHaberInvitacionVencida(conInvitacion().abrir, T + NOTA_VALE_MS)).toBe(false);
    expect(puedeHaberInvitacionVencida(conInvitacion().abrir, VENCIDA)).toBe(true);
    expect(puedeHaberInvitacionVencida(conInvitacion().abrir, T + MARCA_VALE_MS + 1)).toBe(false);
    const cerrada = conInvitacion();
    borrarNotasVencidas(cerrada.abrir, VENCIDA);
    expect(puedeHaberInvitacionVencida(cerrada.abrir, VENCIDA)).toBe(true);
    expect(puedeHaberInvitacionVencida(almacen().abrir, VENCIDA)).toBe(false);
  });
});
