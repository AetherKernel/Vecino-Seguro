import { PanelCirculo } from "@/components/circulo/PanelCirculo";
import { Encabezado } from "@/components/ui/Encabezado";

export const metadata = {
  title: "Círculo",
  robots: { index: false, follow: false },
  description:
    "Recibe un aviso cuando ocurre un reporte cerca de alguien de tu familia que comparte su ubicación contigo, con su teléfono a un toque.",
};

export default function PaginaCirculo() {
  return (
    <div>
      <Encabezado
        titulo="Mi círculo"
        bajada="Si pasa algo cerca de alguien que te comparte su ubicación, te avisamos y le llamas al toque."
      />
      <PanelCirculo />
    </div>
  );
}
