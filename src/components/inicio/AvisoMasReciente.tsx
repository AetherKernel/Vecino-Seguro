import Link from "next/link";
import { Icono } from "@/components/ui/Icono";
import { nombreCorto, obtenerCategoria } from "@/lib/categorias";
import { tiempoRelativo } from "@/lib/formato";
import { rutaDeAviso } from "@/lib/mapa/enlace";
import type { ResumenZona } from "@/lib/zona-resumen";

/**
 * El último aviso de «Tu zona», con su texto; al tocarlo se abre en el Mapa (ADR-169). Dice si alguien lo
 * confirmó. El texto se corta a dos renglones para no empujar lo demás.
 */
export function AvisoMasReciente({ aviso, ahora }: { aviso: NonNullable<ResumenZona["masReciente"]>; ahora: number }) {
  const categoria = obtenerCategoria(aviso.categoria);
  const veces = aviso.corroboraciones;

  return (
    <Link
      href={rutaDeAviso(aviso.id)}
      className="toque block rounded-xl border border-borde bg-superficie-alta px-3 py-2.5 transition motion-safe:active:scale-[0.99]"
    >
      <span className="flex items-center justify-between gap-2 text-xs text-suave">
        <span>El más reciente · {tiempoRelativo(aviso.creadoEn, ahora)}</span>
        <Icono nombre="flecha" className="h-4 w-4 shrink-0" />
      </span>
      {/* `anywhere`: una palabra larguísima no ensancha la tarjeta. */}
      <span className="mt-0.5 line-clamp-2 text-base leading-snug text-texto [overflow-wrap:anywhere]">
        {aviso.descripcion || categoria.nombre}
      </span>
      <span className="mt-1 flex flex-wrap gap-x-2 text-xs text-suave">
        {/* Sin texto, el título ya dice el tipo. */}
        {aviso.descripcion ? <span>{nombreCorto(categoria)}</span> : null}
        <span className={veces > 0 ? "font-medium text-exito" : undefined}>
          {veces === 0 ? "Sin confirmar" : veces === 1 ? "1 lo confirmó" : `${veces.toString()} lo confirmaron`}
        </span>
      </span>
    </Link>
  );
}
