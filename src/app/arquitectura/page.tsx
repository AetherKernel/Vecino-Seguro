import { PanelArquitectura } from "@/components/arquitectura/PanelArquitectura";
import { Encabezado } from "@/components/ui/Encabezado";

export const metadata = {
  // El layout raíz aplica la plantilla "%s · Vecino Seguro".
  title: "Arquitectura",
  description: "Cómo está construido Vecino Seguro: capas, flujo de un reporte y decisiones.",
  // Pantalla interna: no se enlaza desde la app ni se ofrece a los buscadores (V1-014).
  robots: { index: false, follow: false },
};

export default function PaginaArquitectura() {
  return (
    <div>
      <Encabezado
        titulo="Arquitectura"
        bajada="Cómo está construido esto, qué funciona de verdad y qué todavía no. Todo sale de los mismos archivos que generan la documentación del repositorio."
      />
      <PanelArquitectura />
    </div>
  );
}
