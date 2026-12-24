import { PanelArquitectura } from "@/components/arquitectura/PanelArquitectura";
import { Encabezado } from "@/components/ui/Encabezado";
import { IndicadorRed } from "@/components/ui/IndicadorRed";

export const metadata = {
  // El layout raiz aplica la plantilla "%s · Vecino Seguro".
  title: "Arquitectura",
  // Pantalla para el equipo: no se enlaza desde la app ni la indexan los buscadores (V1-014).
  robots: { index: false, follow: false },
  description:
    "Cómo está construido Vecino Seguro: capas, flujo de un reporte, backend y registro, bitácora de decisiones y límites declarados de la beta.",
};

export default function PaginaArquitectura() {
  return (
    <div>
      <Encabezado
        titulo="Arquitectura"
        bajada="Cómo está construido esto, qué funciona de verdad y qué todavía no. Todo sale de los mismos archivos que generan la documentación del repositorio."
        accion={<IndicadorRed />}
      />
      <PanelArquitectura />
    </div>
  );
}
