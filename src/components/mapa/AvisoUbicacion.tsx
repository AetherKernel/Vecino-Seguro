import { Boton } from "@/components/ui/Boton";
import { usePasosDeUbicacion } from "@/components/ubicacion/usePasosDeUbicacion";

export type ProblemaUbicacion = "bloqueada" | "sin_lectura";

/**
 * Por qué no salió «Ver mi ubicación» y qué hacer, sobre el mapa y junto al botón que se tocó (V2-096,
 * V2-098). Los pasos para desbloquearla son largos y tapan también el botón redondo, que ahí no sirve. Con
 * letra muy grande se desplaza por dentro. Si el mapa falló, su tarjeta ocupa ese sitio y esta va
 * debajo (`suelto`).
 */
export function AvisoUbicacion({
  problema,
  suelto,
  onReintentar,
  onCerrar,
}: {
  problema: ProblemaUbicacion;
  suelto: boolean;
  onReintentar: () => void;
  onCerrar: () => void;
}) {
  const pasos = usePasosDeUbicacion();
  return (
    <div
      role="alert"
      className={`tarjeta space-y-2 p-3 ${
        suelto
          ? "mx-4 mt-3"
          : "absolute bottom-12 left-3 z-[1110] max-h-[calc(100%-3.5rem)] overflow-y-auto overscroll-contain shadow-lg sm:right-auto sm:max-w-sm"
      } ${suelto ? "" : problema === "bloqueada" ? "right-3" : "right-[4.25rem]"}`}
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
}
