"use client";

import { useUbicacion } from "@/components/proveedores/UbicacionProvider";
import { Icono } from "@/components/ui/Icono";
import { Tarjeta } from "@/components/ui/primitivos";
import { tiempoRelativo } from "@/lib/formato";
import { formatearCoordenada } from "@/lib/geo";
import { describirZona } from "@/lib/zonas";

/**
 * "Donde estoy" (ADR-023). La ubicacion no depende del login: el proveedor vive fuera de
 * la sesion a proposito.
 *
 * Muestra el margen de precision porque en una laptop el navegador se ubica por wifi y
 * puede errar kilometros; sin ese dato la persona no tiene forma de saber si fiarse.
 */
export function TarjetaUbicacion() {
  const { coordenada, precisionM, estado, actualizadoEn, solicitar } = useUbicacion();

  if (estado === "no_soportada") return null;

  if (coordenada) {
    const zona = describirZona(coordenada);
    const precisionPobre = precisionM !== null && precisionM > 200;

    return (
      <Tarjeta como="div" relleno="chico" className="flex items-start gap-3">
        <span
          className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-superficie-alta ${
            precisionPobre ? "text-ambar" : "text-info"
          }`}
        >
          <Icono nombre="ubicacion" className="h-4 w-4" />
        </span>

        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-texto">Estas en {zona.etiqueta}</p>
          <p className="mt-0.5 font-mono text-[11px] text-tenue">
            {formatearCoordenada(coordenada)}
            {precisionM !== null ? ` · ±${Math.round(precisionM)} m` : ""}
          </p>
          <p className="mt-0.5 text-[11px] text-tenue">
            {actualizadoEn ? `Actualizada ${tiempoRelativo(actualizadoEn)}` : "En seguimiento"} ·
            no sale de tu teléfono
          </p>
          {precisionPobre ? (
            <p className="mt-1.5 text-[11px] leading-relaxed text-ambar">
              Margen amplio: tu navegador te esta ubicando por wifi, no por GPS.
            </p>
          ) : null}
        </div>
      </Tarjeta>
    );
  }

  if (estado === "denegada") {
    return (
      <Tarjeta como="div" relleno="chico">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-superficie-alta text-ambar">
            <Icono nombre="ubicacion" className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-medium text-texto">Ubicación bloqueada</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-suave">
              Tu navegador tiene denegado el permiso para este sitio. Actívalo desde el candado
              de la barra de direcciones y recarga.
            </p>
          </div>
        </div>
      </Tarjeta>
    );
  }

  return (
    <button
      type="button"
      onClick={solicitar}
      disabled={estado === "buscando"}
      className="tarjeta toque flex w-full items-center gap-3 p-3.5 text-left transition motion-safe:active:scale-[0.99] disabled:opacity-60"
    >
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-superficie-alta text-info">
        <Icono nombre="ubicacion" className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-texto">
          {estado === "buscando" ? "Buscando tu ubicación…" : "Ver mi ubicación"}
        </span>
        <span className="block text-[11px] leading-relaxed text-tenue">
          {estado === "error"
            ? "No se pudo obtener. Toca para reintentar."
            : "Se queda en tu teléfono, no viaja a ningún servidor."}
        </span>
      </span>
      {estado !== "buscando" ? (
        <Icono nombre="flecha" className="h-4 w-4 shrink-0 text-tenue" />
      ) : null}
    </button>
  );
}
