import { describe, expect, it, vi } from "vitest";
import { dondeEstaba, focoLibre, fueUnToque, llevarA, mostrarFallo, soltarFoco } from "./foco-aviso";

const nodo = (top = 100) =>
  ({ focus: vi.fn(), scrollIntoView: vi.fn(), getBoundingClientRect: () => ({ top }) }) as unknown as HTMLElement;

function pagina() {
  const contenido = nodo();
  const miCirculo = nodo();
  const body = nodo();
  const doc = {
    activeElement: body as Element | null,
    body,
    getElementById: (id: string) => ({ contenido, "mi-circulo": miCirculo })[id] ?? null,
  };
  return { doc, contenido, miCirculo };
}

describe("lo que llega tarde no mueve a quien ya deslizó (VS-97)", () => {
  it("sabe si la página sigue donde estaba al tocar", () => {
    const ventana = { scrollY: 348 };
    const sigue = dondeEstaba(ventana);
    expect(sigue()).toBe(true);
    ventana.scrollY = 348.5;
    expect(sigue()).toBe(true);
    ventana.scrollY = 320;
    expect(sigue()).toBe(false);
  });

  it("entonces el foco va igual, pero la pantalla se queda", () => {
    const titulo = nodo();
    llevarA(titulo, false);
    expect(titulo.scrollIntoView).not.toHaveBeenCalled();
    expect(titulo.focus).toHaveBeenCalledWith({ preventScroll: true });

    const { doc } = pagina();
    const aviso = nodo(-40);
    const boton = nodo();
    mostrarFallo(aviso, boton, doc, false);
    expect(aviso.scrollIntoView).not.toHaveBeenCalled();
    expect(boton.scrollIntoView).not.toHaveBeenCalled();
    expect(boton.focus).toHaveBeenCalledWith({ preventScroll: true });
  });
});

describe("el aviso que aparece fuera de la pantalla (V2-070)", () => {
  it("trae la vista a su inicio, sin animación, y luego el foco sin otro salto", () => {
    const aviso = nodo();
    llevarA(aviso);
    expect(aviso.scrollIntoView).toHaveBeenCalledWith({ block: "start", behavior: "auto" });
    expect(aviso.focus).toHaveBeenCalledWith({ preventScroll: true });
  });

  it("solo si nadie está usando otro control", () => {
    const { doc, contenido, miCirculo } = pagina();
    expect(focoLibre(doc)).toBe(true);
    // Donde queda al vaciar.
    doc.activeElement = miCirculo;
    expect(focoLibre(doc)).toBe(true);
    // Donde lo deja `BotonConfirmar` al confirmar.
    doc.activeElement = contenido;
    expect(focoLibre(doc)).toBe(true);
    // El corte puede tardar 10 s en fallar: mientras, la persona pudo empezar a escribir.
    doc.activeElement = nodo();
    expect(focoLibre(doc)).toBe(false);
  });

  it("solo responde a un toque reciente: cabe un corte lento, no abrir la página ni otra ventana", () => {
    expect(fueUnToque(null, 1_000_000)).toBe(false);
    expect(fueUnToque(1_000_000, 1_010_500)).toBe(true);
    expect(fueUnToque(1_000_000, 1_020_000)).toBe(false);
  });

  it("si salen dos avisos juntos, la vista se queda en el primero", () => {
    const { doc } = pagina();
    const [primero, segundo] = [nodo(), nodo()];
    vi.mocked(primero.focus).mockImplementation(() => void (doc.activeElement = primero));
    for (const aviso of [primero, segundo]) if (focoLibre(doc)) llevarA(aviso);
    expect(primero.scrollIntoView).toHaveBeenCalledTimes(1);
    expect(segundo.scrollIntoView).not.toHaveBeenCalled();
  });

  it("al fallar un botón que se apagó, se ve el aviso y el foco vuelve al botón (V2-167)", () => {
    const { doc } = pagina();
    const orden: string[] = [];
    const [aviso, boton] = [nodo(), nodo()];
    vi.mocked(aviso.scrollIntoView).mockImplementation(() => void orden.push("aviso"));
    vi.mocked(boton.scrollIntoView).mockImplementation(() => void orden.push("botón"));
    mostrarFallo(aviso, boton, doc);
    // El último manda si no caben los dos.
    expect(orden).toEqual(["botón", "aviso"]);
    expect(aviso.scrollIntoView).toHaveBeenCalledWith({ block: "nearest", behavior: "auto" });
    expect(boton.focus).toHaveBeenCalledWith({ preventScroll: true });
  });

  it("si el aviso no cabe entero, se ve desde el comienzo", () => {
    const { doc } = pagina();
    const [alto, normal] = [nodo(-94), nodo(32)];
    for (const aviso of [alto, normal]) mostrarFallo(aviso, nodo(), doc);
    expect(alto.scrollIntoView).toHaveBeenLastCalledWith({ block: "start", behavior: "auto" });
    expect(normal.scrollIntoView).toHaveBeenCalledTimes(1);
  });

  it("si mientras tanto siguió escribiendo, el foco no se le quita", () => {
    const { doc } = pagina();
    const boton = nodo();
    doc.activeElement = nodo();
    mostrarFallo(nodo(), boton, doc);
    expect(boton.focus).not.toHaveBeenCalled();
  });

  it("al quitarse solo, devuelve el foco sin mover la pantalla", () => {
    const { doc, contenido } = pagina();
    const aviso = nodo();
    doc.activeElement = aviso;
    soltarFoco(aviso, doc);
    expect(contenido.focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(contenido.scrollIntoView).not.toHaveBeenCalled();
  });

  it("si el foco ya estaba en otro lado, no lo toca", () => {
    const { doc, contenido } = pagina();
    doc.activeElement = nodo();
    soltarFoco(nodo(), doc);
    expect(contenido.focus).not.toHaveBeenCalled();
  });
});
