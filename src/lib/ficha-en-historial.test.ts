import { describe, expect, it } from "vitest";
import { crearFichaEnHistorial, idDeFicha } from "./ficha-en-historial";

/** Un historial de mentira que, como el navegador, avisa después de `back()`. */
function navegador() {
  const entradas: { ruta: string; estado: unknown }[] = [
    { ruta: "/", estado: null },
    { ruta: "/cuenta", estado: null },
  ];
  let i = 1;
  const oyentes = new Set<() => void>();
  const pendientes: (() => void)[] = [];
  const location = {
    get pathname() {
      return entradas[i]!.ruta;
    },
    search: "",
  };
  const history = {
    get state() {
      return entradas[i]!.estado;
    },
    get length() {
      return entradas.length;
    },
    scrollRestoration: "auto" as ScrollRestoration,
    pushState: (estado: unknown) => {
      entradas.splice(i + 1, Infinity, { ruta: location.pathname, estado });
      i++;
    },
    replaceState: (estado: unknown) => void (entradas[i] = { ruta: location.pathname, estado }),
    back: () => void pendientes.push(() => mover(-1)),
  };
  const mover = (n: number) => {
    i += n;
    oyentes.forEach((f) => f());
  };
  return {
    ventana: {
      location,
      history,
      addEventListener: (_: "popstate", f: () => void) => void oyentes.add(f),
      removeEventListener: (_: "popstate", f: () => void) => void oyentes.delete(f),
    },
    mover,
    llegar: () => pendientes.splice(0).forEach((f) => f()),
    donde: () => ({ i, ruta: location.pathname, total: entradas.length, ficha: idDeFicha(history.state) }),
  };
}

describe("la ficha de Cuenta en el historial (V2-131)", () => {
  it("«Atrás» con la ficha abierta la cierra y no sale de Cuenta", () => {
    const n = navegador();
    const visto: (string | null)[] = [];
    crearFichaEnHistorial(n.ventana, (id) => visto.push(id)).poner("a");
    expect(n.donde()).toEqual({ i: 2, ruta: "/cuenta", total: 3, ficha: "a" });
    n.mover(-1);
    expect(visto).toEqual([null]);
    expect(n.donde().ruta).toBe("/cuenta");
    n.mover(1);
    expect(visto).toEqual([null, "a"]);
  });

  it("cerrarla con el botón quita su entrada: el siguiente «Atrás» sale de Cuenta una sola vez", () => {
    const n = navegador();
    const f = crearFichaEnHistorial(n.ventana, () => undefined);
    f.poner("a");
    f.poner(null);
    n.llegar();
    expect(n.donde()).toMatchObject({ i: 1, ficha: null });
  });

  it("abrir otra mientras se vuelve deja una sola entrada, la de la última", () => {
    const n = navegador();
    const f = crearFichaEnHistorial(n.ventana, () => undefined);
    f.poner("a");
    f.poner(null);
    f.poner("b");
    n.llegar();
    expect(n.donde()).toMatchObject({ i: 2, total: 3, ficha: "b" });
  });

  it("un estado ajeno no abre nada, y suelta deja de escuchar", () => {
    expect([null, 3, {}, { fichaAbierta: 4 }].map(idDeFicha)).toEqual([null, null, null, null]);
    const n = navegador();
    const visto: unknown[] = [];
    const f = crearFichaEnHistorial(n.ventana, (id) => visto.push(id));
    f.poner("a");
    f.soltar();
    n.mover(-1);
    expect(visto).toEqual([]);
  });
});
