import { PanelCuenta } from "@/components/cuenta/PanelCuenta";
import { Encabezado } from "@/components/ui/Encabezado";
import { IndicadorRed } from "@/components/ui/IndicadorRed";

export default function PaginaCuenta() {
  return (
    <div>
      <Encabezado
        titulo="Tu cuenta"
        bajada="Tu alias, tus recompensas de prueba y tus datos."
        accion={<IndicadorRed />}
      />
      <PanelCuenta />
    </div>
  );
}
