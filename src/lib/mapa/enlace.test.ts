import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import {
  abiertoDesdeElMapa,
  crearEnlaceDeAviso,
  idDeEnlace,
  rutaDeAviso,
  sinAviso,
  type VentanaConHistorial,
} from "./enlace";

const leer = (ruta: string) => readFileSync(ruta, "utf8");

/** Un historial como el del navegador: `back()` llega después, y se anota si al llegar se movería la página. */
function navegador(inicio: string) {
  const entradas = [{ url: "https://otra.pagina/", estado: null as unknown, desplaza: "auto" as ScrollRestoration }];
  let i = 0;
  let oyente: (() => void) | null = null;
  const abrir = (url: string, estado: unknown = null) => {
    entradas.splice(i + 1);
    entradas.push({ url: new URL(url, "https://app.test").href, estado, desplaza: entradas[i]!.desplaza });
    i++;
  };
  abrir(inicio);
  const movio: boolean[] = [];
  const ir = (paso: 1 | -1) => {
    i += paso;
    oyente?.();
    movio.push(entradas[i]!.desplaza === "auto");
  };
  const ventana: VentanaConHistorial = {
    location: {
      get pathname() {
        return new URL(entradas[i]!.url).pathname;
      },
      get search() {
        return new URL(entradas[i]!.url).search;
      },
    },
    history: {
      get state() {
        return entradas[i]!.estado;
      },
      get length() {
        return entradas.length;
      },
      get scrollRestoration() {
        return entradas[i]!.desplaza;
      },
      set scrollRestoration(v) {
        entradas[i]!.desplaza = v;
      },
      pushState: (estado, _t, url) => abrir(String(url), estado),
      replaceState: (estado, _t, url) => {
        entradas[i] = { ...entradas[i]!, url: new URL(String(url), "https://app.test").href, estado };
      },
      back: () => queueMicrotask(() => ir(-1)),
    },
    addEventListener: (_t, fn) => void (oyente = fn),
    removeEventListener: () => void (oyente = null),
  };
  return {
    ventana,
    ir,
    movio,
    donde: () => `${new URL(entradas[i]!.url).pathname}${new URL(entradas[i]!.url).search}`,
    cuantas: () => entradas.length - 1,
    llegar: () => Promise.resolve(),
  };
}

describe("la dirección de un aviso (mejora 13, ADR-150)", () => {
  it("lee el aviso y descarta lo que no puede ser uno", () => {
    expect(idDeEnlace("?aviso=abc-1")).toBe("abc-1");
    expect(idDeEnlace("?x=1&aviso=%20abc%20")).toBe("abc");
    for (const nada of ["", "?", "?aviso=", "?aviso=%20", "?vista=red", `?aviso=${"a".repeat(81)}`])
      expect(idDeEnlace(nada), nada).toBeNull();
  });

  it("ida y vuelta, también con caracteres raros", () => {
    const raro = "a&b=c d/ñ";
    expect(idDeEnlace(new URL(rutaDeAviso(raro), "https://app.test").search)).toBe(raro);
    expect(rutaDeAviso("abc")).toBe("/mapa?aviso=abc");
  });

  it("a las estadísticas va sin el aviso y con lo demás", () => {
    expect(sinAviso("https://app.test/mapa?aviso=abc")).toBe("https://app.test/mapa");
    expect(sinAviso("https://app.test/mapa?utm_source=x&aviso=abc")).toBe("https://app.test/mapa?utm_source=x");
    expect(leer("src/app/layout.tsx")).toContain("<Estadisticas />");
    expect(leer("src/app/layout.tsx")).not.toContain("@vercel/analytics");
    expect(leer("src/components/proveedores/Estadisticas.tsx")).toContain("url: sinAviso(evento.url)");
  });
});

describe("el historial con un aviso abierto", () => {
  it("cinco avisos seguidos son una sola entrada, y «Atrás» una vez deja el Mapa sin aviso", () => {
    const n = navegador("/mapa");
    const alIr = vi.fn();
    const e = crearEnlaceDeAviso(n.ventana, alIr);
    for (const id of ["a", "b", "c", "d", "e"]) e.poner(id);
    expect(n.donde()).toBe("/mapa?aviso=e");
    expect(n.cuantas()).toBe(2);
    n.ir(-1);
    expect(n.donde()).toBe("/mapa");
    expect(alIr.mock.calls).toEqual([[null]]);
  });

  it("cerrarlo con su botón también vuelve: no quedan dos entradas iguales", async () => {
    const n = navegador("/mapa");
    const alIr = vi.fn();
    const e = crearEnlaceDeAviso(n.ventana, alIr);
    e.poner("a");
    e.poner(null);
    await n.llegar();
    expect(n.donde()).toBe("/mapa");
    // Fue la propia pantalla: no hay nada que avisarle.
    expect(alIr).not.toHaveBeenCalled();
    e.poner("b");
    expect(n.cuantas()).toBe(2);
  });

  it("al volver, el navegador no mueve la página; después todo queda como siempre", async () => {
    vi.useFakeTimers();
    const n = navegador("/mapa");
    const e = crearEnlaceDeAviso(n.ventana, () => {});
    e.poner("a");
    // Si de aquí se va a otra pantalla, esa no hereda el cambio.
    expect(n.ventana.history.scrollRestoration).toBe("auto");
    e.poner(null);
    await n.llegar();
    expect(n.movio).toEqual([false]);
    vi.runAllTimers();
    expect(n.ventana.history.scrollRestoration).toBe("auto");
    vi.useRealTimers();
  });

  it("si se abre otro mientras vuelve, vale el nuevo", async () => {
    const n = navegador("/mapa");
    const alIr = vi.fn();
    const e = crearEnlaceDeAviso(n.ventana, alIr);
    e.poner("a");
    e.poner(null);
    e.poner("b");
    await n.llegar();
    expect(n.donde()).toBe("/mapa?aviso=b");
    expect(n.cuantas()).toBe(2);
    expect(alIr).not.toHaveBeenCalled();
  });

  it("«Adelante» pide abrirlo otra vez", () => {
    const n = navegador("/mapa");
    const alIr = vi.fn();
    crearEnlaceDeAviso(n.ventana, alIr).poner("a");
    n.ir(-1);
    n.ir(1);
    expect(alIr.mock.calls).toEqual([[null], ["a"]]);
  });

  it("si se llegó con un enlace, cerrarlo se queda en el Mapa y no saca de la app", async () => {
    const n = navegador("/mapa?aviso=a");
    const e = crearEnlaceDeAviso(n.ventana, () => {});
    expect(abiertoDesdeElMapa(n.ventana.history.state)).toBe(false);
    e.poner("b");
    e.poner(null);
    await n.llegar();
    expect(n.donde()).toBe("/mapa");
    expect(n.cuantas()).toBe(1);
  });

  it("al soltarlo deja de escuchar", () => {
    const n = navegador("/mapa");
    const alIr = vi.fn();
    const e = crearEnlaceDeAviso(n.ventana, alIr);
    e.poner("a");
    e.soltar();
    n.ir(-1);
    expect(alIr).not.toHaveBeenCalled();
  });
});

describe("«Compartir»", () => {
  const hoja = leer("src/components/reportes/HojaDetalle.tsx");
  const boton = leer("src/components/reportes/CompartirAviso.tsx");

  it("solo donde los avisos son compartidos, y no con uno en revisión o que ya no está", () => {
    expect(hoja).toContain("const seComparte = vivo !== undefined && !vivo.registro.simulado && !vivo.oculto;");
    expect(hoja).toContain("{seComparte ? <CompartirAviso reporte={reporte} /> : null}");
  });

  it("no manda lo que escribió el vecino, ni su alias, ni el lugar", () => {
    expect(boton).not.toMatch(/reporte\.(descripcion|autor|coordenada)/);
  });
});
