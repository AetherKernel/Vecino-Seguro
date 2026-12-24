import { PanelCuenta } from "@/components/cuenta/PanelCuenta";
import { Encabezado } from "@/components/ui/Encabezado";

export const metadata = { title: "Tu cuenta", robots: { index: false, follow: false } };

export default function PaginaCuenta() {
  return (
    <div>
      <Encabezado
        titulo="Tu cuenta"
        bajada="Tu alias y lo que la app guarda en este teléfono."
      />
      <PanelCuenta />
    </div>
  );
}
