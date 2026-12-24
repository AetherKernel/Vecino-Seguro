import { describe, expect, it, vi } from "vitest";
import { focoLibre, llevarAlAviso, soltarFoco } from "./foco-aviso";

const nodo = () => ({ focus: vi.fn(), scrollIntoView: vi.fn() }) as unknown as HTMLElement;

function pagina() {
  const contenido = nodo();
  const body = nodo();
  const doc = {
    activeElement: body as Element | null,
    body,
    getElementById: (id: string) => (id === "contenido" ? contenido : null),
  };
  return { doc, contenido };
}

describe("el aviso que aparece fuera de la pantalla (V2-070)", () => {
  it("trae la vista a su inicio, sin animación, y luego el foco sin otro salto", () => {
    const aviso = nodo();
    llevarAlAviso(aviso);
    expect(aviso.scrollIntoView).toHaveBeenCalledWith({ block: "start", behavior: "auto" });
    expect(aviso.focus).toHaveBeenCalledWith({ preventScroll: true });
  });

  it("solo si nadie está usando otro control", () => {
    const { doc, contenido } = pagina();
    expect(focoLibre(doc)).toBe(true);
    // Donde lo deja `BotonConfirmar` al confirmar.
    doc.activeElement = contenido;
    expect(focoLibre(doc)).toBe(true);
    // El corte puede tardar 10 s en fallar: mientras, la persona pudo empezar a escribir.
    doc.activeElement = nodo();
    expect(focoLibre(doc)).toBe(false);
  });

  it("si salen dos avisos juntos, la vista se queda en el primero", () => {
    const { doc } = pagina();
    const [primero, segundo] = [nodo(), nodo()];
    vi.mocked(primero.focus).mockImplementation(() => void (doc.activeElement = primero));
    for (const aviso of [primero, segundo]) if (focoLibre(doc)) llevarAlAviso(aviso);
    expect(primero.scrollIntoView).toHaveBeenCalledTimes(1);
    expect(segundo.scrollIntoView).not.toHaveBeenCalled();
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
