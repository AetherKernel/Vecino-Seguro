import { PanelCirculo } from "@/components/circulo/PanelCirculo";
import { Encabezado } from "@/components/ui/Encabezado";

export const metadata = {
  title: "Círculo",
  robots: { index: false, follow: false },
  description:
    "Mira los avisos cerca de quien te comparte su ubicación y llámale con un toque.",
};

export default function PaginaCirculo() {
  return (
    <div>
      <Encabezado
        titulo="Mi círculo"
        bajada="Mira los avisos cerca de quien te comparte su ubicación y llámale con un toque."
      />
      <PanelCirculo />
    </div>
  );
}
