"use client";

import { nombreCorto, obtenerCategoria, tinte } from "@/lib/categorias";
import { autoridadAvisada } from "@/lib/emergencias";
import { tiempoRelativo } from "@/lib/formato";
import type { Reporte } from "@/lib/tipos";
import { Icono } from "@/components/ui/Icono";

export function TarjetaReporte({
  reporte,
  activo = false,
  apuntada = false,
  distancia,
  conRegistro = false,
  onClick,
}: {
  reporte: Reporte;
  activo?: boolean;
  /** El ratón está sobre su punto en el mapa. */
  apuntada?: boolean;
  /** «a unos 300 m», si la lista se ordena desde la ubicación de la persona. */
  distancia?: string;
  /** En «Tus avisos» dice quién lo ve, en vez del tipo. En el Mapa eso ya lo dice la cabecera. */
  conRegistro?: boolean;
  onClick: () => void;
}) {
  const categoria = obtenerCategoria(reporte.categoria);

  return (
    <button
      type="button"
      onClick={onClick}
      className={`tarjeta w-full p-3.5 text-left transition motion-safe:active:scale-[0.99] ${
        activo ? "border-marca" : apuntada ? "border-texto" : ""
      } ${apuntada ? "bg-superficie-alta" : ""}`}
    >
      {/* Con letra grande el texto baja debajo del icono, y sus pastillas caben en la tarjeta (V2-078). */}
      <div className="flex flex-wrap items-start gap-3">
        <span
          className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg"
          style={{ backgroundColor: tinte(categoria.color, 12), color: categoria.color }}
        >
          <Icono nombre={categoria.icono} className="h-4 w-4" />
        </span>

        <div className="min-w-[min(100%,9rem)] flex-1">
          <p className="line-clamp-2 text-base leading-snug text-texto">{reporte.descripcion || categoria.nombre}</p>

          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-tenue">
            {distancia ? (
              <>
                <span className="font-semibold text-suave first-letter:uppercase">{distancia}</span>
                <span aria-hidden>·</span>
              </>
            ) : null}
            <span>{reporte.zonaNombre}</span>
            <span aria-hidden>·</span>
            <span>{tiempoRelativo(reporte.creadoEn)}</span>
            <span aria-hidden>·</span>
            <span>{reporte.autorSeudonimo}</span>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {/* Sin texto, el título ya es el nombre del tipo. */}
            {!conRegistro && reporte.descripcion ? (
              <span className="inline-flex items-center rounded-full bg-superficie-alta px-2 py-0.5 text-xs font-medium text-suave">
                {nombreCorto(categoria)}
              </span>
            ) : null}

            {reporte.oculto ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-alerta/12 px-2 py-0.5 text-xs font-semibold text-alerta">
                <Icono nombre="alerta" className="h-3 w-3" />
                En revisión
              </span>
            ) : null}

            {reporte.corroboraciones > 0 ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-exito/12 px-2 py-0.5 text-xs font-medium text-exito">
                <Icono nombre="check" className="h-3 w-3" />
                {reporte.corroboraciones === 1 ? "1 lo confirmó" : `${reporte.corroboraciones} lo confirmaron`}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-superficie-alta px-2 py-0.5 text-xs text-tenue">
                Sin confirmar
              </span>
            )}

            {reporte.escalamiento ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-info/12 px-2 py-0.5 text-xs font-medium text-info">
                <Icono nombre="megafono" className="h-3 w-3" />
                {autoridadAvisada(reporte.escalamiento) ? "Escalado" : "Autoridad no avisada"}
              </span>
            ) : null}

            {/* Uno en revisión ya no lo ven los vecinos (ADR-108). */}
            {!conRegistro || (reporte.oculto && !reporte.registro.simulado) ? null : (
              <span className="inline-flex items-center gap-1 rounded-full bg-superficie-alta px-2 py-0.5 text-xs text-suave">
                <Icono nombre="registro" className="h-3 w-3" />
                {reporte.registro.simulado ? "Guardado en tu teléfono" : "Visible para vecinos"}
              </span>
            )}
          </div>
        </div>
      </div>
    </button>
  );
}
