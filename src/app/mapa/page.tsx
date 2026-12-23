import { BotonTrafico } from "@/components/mapa/BotonTrafico";
import { MapaReportes } from "@/components/mapa/MapaReportes";
import { Encabezado } from "@/components/ui/Encabezado";
import { IndicadorRed } from "@/components/ui/IndicadorRed";

export default function PaginaMapa() {
  return (
    <div>
      <Encabezado
        titulo="Mapa vecinal"
        bajada="Lo que está pasando cerca, por categoría. Toca un aviso para ver su detalle."
        accion={<IndicadorRed />}
      />
      <div className="px-4 pb-3">
        <BotonTrafico />
      </div>
      <MapaReportes />
    </div>
  );
}
