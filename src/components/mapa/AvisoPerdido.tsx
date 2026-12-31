import { useApp } from "@/components/proveedores/AppProvider";
import { Boton } from "@/components/ui/Boton";
import { Aviso } from "@/components/ui/primitivos";
import { textoAvisoPerdido } from "@/lib/mapa/textos";

/** El enlace pedía un aviso que no está en la lista. Va arriba de todo y ocupa su sitio: no tapa el mapa ni sus botones. */
export function AvisoPerdido({ modoApi, onCerrar }: { modoApi: boolean; onCerrar: () => void }) {
  const { completaDesde } = useApp();
  const { titulo, texto } = textoAvisoPerdido(modoApi, completaDesde);
  return (
    <div role="alert" className="px-4 pb-3">
      <Aviso tono="info" icono="enlace">
        <p className="text-base font-semibold text-texto">{titulo}</p>
        <p className="mt-1 text-base leading-relaxed">{texto}</p>
        <Boton variante="secundario" tamano="chico" className="mt-2" onClick={onCerrar}>
          Entendido
        </Boton>
      </Aviso>
    </div>
  );
}
