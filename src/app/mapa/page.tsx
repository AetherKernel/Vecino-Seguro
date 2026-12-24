import { MapaReportes } from "@/components/mapa/MapaReportes";
import { Encabezado } from "@/components/ui/Encabezado";
import { IndicadorRed } from "@/components/ui/IndicadorRed";

export const metadata = { title: "Mapa vecinal" };

export default function PaginaMapa() {
  return (
    <MapaReportes
      encabezado={
        <Encabezado
          titulo="Mapa vecinal"
          bajada="Lo que está pasando cerca, por categoría. Toca un aviso para ver su detalle."
          accion={<IndicadorRed />}
        />
      }
    />
  );
}
