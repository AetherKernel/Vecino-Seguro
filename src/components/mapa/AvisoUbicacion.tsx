import { useLayoutEffect, useRef } from "react";
import { Boton } from "@/components/ui/Boton";
import { usePasosDeUbicacion } from "@/components/ubicacion/usePasosDeUbicacion";

export type ProblemaUbicacion = "bloqueada" | "sin_lectura";

/**
 * Por qué no salió «Ver mi ubicación» y qué hacer, sobre el mapa y junto al botón que se tocó (V2-096,
 * V2-098). Los pasos para desbloquearla son largos y tapan también el botón redondo, que ahí no sirve. Va debajo
 * del mapa (`suelto`) si ahí no entra entera, o si el mapa falló y su tarjeta ocupa ese sitio.
 */
export function AvisoUbicacion({
  problema,
  suelto,
  onNoCabe,
  onReintentar,
  onCerrar,
}: {
  problema: ProblemaUbicacion;
  suelto: boolean;
  onNoCabe: () => void;
  onReintentar: () => void;
  onCerrar: () => void;
}) {
  const pasos = usePasosDeUbicacion();
  const caja = useRef<HTMLDivElement>(null);
  // Antes de que se pinte: no se ve saltar de un sitio al otro.
  useLayoutEffect(() => {
    const e = caja.current!;
    if (suelto) e.scrollIntoView({ block: "nearest", behavior: "instant" });
    else if (e.scrollHeight > e.clientHeight + 1) onNoCabe();
    // Al aparecer: si después se gira el teléfono no cambia de sitio, y se desplaza por dentro.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [problema]);
  const tarjeta = (
    <div
      ref={caja}
      role="alert"
      data-aviso-suelto={suelto ? "" : undefined}
      className={`tarjeta space-y-2 p-3 ${
        suelto ? "mx-4 mt-3 scroll-mt-3" : "pointer-events-auto min-h-0 overflow-y-auto overscroll-contain shadow-lg sm:max-w-sm"
      }`}
    >
      <p className="text-base font-semibold text-texto">
        {problema === "bloqueada" ? "Ubicación bloqueada" : "No pudimos ubicarte"}
      </p>
      <p className="text-sm leading-snug text-suave">
        {problema === "bloqueada"
          ? `${pasos} Luego vuelve aquí.`
          : "Activa la ubicación del teléfono y toca «Reintentar»."}
      </p>
      <div className="flex flex-wrap gap-2">
        {problema === "sin_lectura" ? (
          <Boton tamano="chico" onClick={onReintentar}>
            Reintentar
          </Boton>
        ) : null}
        <Boton tamano="chico" variante="secundario" onClick={onCerrar}>
          Cerrar
        </Boton>
      </div>
    </div>
  );
  if (suelto) return tarjeta;
  // El espacio que deja abajo para los créditos (`after`) se encoge antes que la tarjeta.
  return (
    <div
      className={`pointer-events-none absolute top-2 bottom-0 left-3 z-[1110] flex flex-col justify-end after:shrink-[999] after:basis-12 after:content-[''] sm:right-auto ${
        problema === "bloqueada" ? "right-3" : "right-[4.25rem]"
      }`}
    >
      {tarjeta}
    </div>
  );
}
