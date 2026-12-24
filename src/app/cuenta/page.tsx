import { PanelCuenta } from "@/components/cuenta/PanelCuenta";
import { Encabezado } from "@/components/ui/Encabezado";
import { IndicadorRed } from "@/components/ui/IndicadorRed";

export const metadata = { title: "Tu cuenta", robots: { index: false, follow: false } };

export default function PaginaCuenta() {
  return (
    <div>
      <Encabezado
        titulo="Tu cuenta"
        bajada="Tu alias, tus reportes y tus datos."
        accion={<IndicadorRed />}
      />
      <PanelCuenta />
    </div>
  );
}
