"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Icono } from "@/components/ui/Icono";
import { tiempoRelativo } from "@/lib/formato";
import { NIVELES_INTENSIDAD, POLITICA_ALERTA } from "@/lib/sismos-oficiales";
import { useSismosOficiales, type SismoConContexto } from "./useSismosOficiales";

/**
 * Alarma de sismo desde fuente oficial (ADR-042).
 *
 * Reemplaza al panel comunitario "lo sentiste" de ADR-019. El orden ahora es el real:
 * el IGP detecta, la app alerta a quien esta dentro del radio de la magnitud, y el
 * vecino responde COMO lo sintio — esa respuesta alimenta el mapa de intensidad.
 *
 * La app sigue sin detectar nada. La deteccion es del IGP y la tarjeta lo dice.
 *
 * El dato llega después de pintar Inicio. Sale como una franja del alto que HuecoDeLaAlarma ya tenía
 * reservado, y cambia de alto solo si la persona la toca: nada se mueve bajo el dedo de quien iba a
 * «Reportar», tampoco al responder ni si llega otro sismo (ADR-141).
 */

/** La franja y su hueco comparten medidas: si cambia una, cambia el otro. */
const FRANJA = "flex min-h-[44px] w-full items-center gap-2.5 p-[8px] text-left";
const PRIMERA_LINEA = "block text-sm font-semibold";
const SEGUNDA_LINEA = "block text-xs leading-snug";

/** Guarda el alto de la franja con sus textos más largos. No se ve ni se lee. */
export function HuecoDeLaAlarma() {
  return (
    <div aria-hidden="true" className="invisible border">
      <div className={FRANJA}>
        <span className="h-5 w-5 shrink-0" />
        <span className="min-w-0 flex-1">
          <span className={PRIMERA_LINEA}>Sismo de 8.8 · IGP · hace un momento</span>
          <span className={SEGUNDA_LINEA}>A 1000 km de ti · ¿Cómo lo sentiste?</span>
        </span>
        <span className="h-4 w-4 shrink-0" />
      </div>
    </div>
  );
}

/** Recordar por que sismos ya se vibro, para no re-alarmar en cada refresco. */
const CLAVE_ALARMADOS = "vecino-seguro:sismos-alarmados:v1";

function yaAlarmado(sismoId: string): boolean {
  try {
    const bruto = window.sessionStorage.getItem(CLAVE_ALARMADOS);
    return bruto ? (JSON.parse(bruto) as string[]).includes(sismoId) : false;
  } catch {
    return false;
  }
}

function marcarAlarmado(sismoId: string): void {
  try {
    const bruto = window.sessionStorage.getItem(CLAVE_ALARMADOS);
    const lista = bruto ? (JSON.parse(bruto) as string[]) : [];
    window.sessionStorage.setItem(
      CLAVE_ALARMADOS,
      JSON.stringify([...new Set([...lista, sismoId])].slice(-20)),
    );
  } catch {
    // sessionStorage bloqueado: la alarma sonara de nuevo al refrescar. Molesto, no roto.
  }
}

export function AlarmaSismo() {
  const { alertaActiva, responder } = useSismosOficiales();
  /** Todos los sismos por los que ya vibró: con el almacén bloqueado es la única memoria que queda. */
  const vibrados = useRef(new Set<string>());

  // Vibracion al aparecer la alerta, una vez por sismo. Nunca es la unica senal:
  // iOS Safari no la soporta, y por eso la tarjeta ocupa la parte alta de la pantalla.
  useEffect(() => {
    if (!alertaActiva) return;
    const { id, ocurridoEn } = alertaActiva.sismo;
    if (vibrados.current.has(id) || yaAlarmado(id)) return;
    // La alerta se calculó con la hora de la última lectura, que puede ser vieja: aquí cuenta la de ahora.
    if (Date.now() - ocurridoEn > POLITICA_ALERTA.antiguedadMaximaMs) return;

    vibrados.current.add(id);
    marcarAlarmado(id);
    if ("vibrate" in navigator) navigator.vibrate([260, 120, 260]);
  }, [alertaActiva]);

  return alertaActiva ? <Franja alerta={alertaActiva} responder={responder} /> : null;
}

function Franja({
  alerta: { sismo, alerta, miIntensidad },
  responder,
}: {
  alerta: SismoConContexto;
  responder: ReturnType<typeof useSismosOficiales>["responder"];
}) {
  /** Se abre para un sismo, no «la franja»: si llega otro, los niveles no pueden quedar abiertos para él. */
  const [abiertaPara, setAbiertaPara] = useState<string | null>(null);
  /** El alto que tenía abierta, guardado hasta que la persona vuelva a tocar la franja. */
  const [alto, setAlto] = useState<number | null>(null);
  const caja = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const altoAbierta = useRef<number | null>(null);
  const abierta = abiertaPara === sismo.id;

  // En cada dibujo, porque su texto puede cambiar mientras está abierta, y al girar el teléfono.
  useLayoutEffect(() => {
    if (!abierta) return;
    const medir = () => {
      altoAbierta.current = caja.current?.offsetHeight ?? null;
    };
    medir();
    window.addEventListener("resize", medir);
    return () => window.removeEventListener("resize", medir);
  });

  useLayoutEffect(() => {
    if (abierta || abiertaPara === null) return;
    // Llegó otro sismo con la franja abierta: se cierra sin que «Reportar» suba.
    setAlto(altoAbierta.current);
    setAbiertaPara(null);
    if (caja.current?.contains(document.activeElement)) boton.current?.focus({ preventScroll: true });
  }, [abierta, abiertaPara]);

  return (
    <div ref={caja} style={alto === null ? undefined : { minHeight: alto }} className="flex flex-col">
      <div
        data-alarma=""
        className={`flex flex-col rounded-2xl border border-alerta bg-alerta/10 ${abierta || alto === null ? "grow" : ""}`}
      >
        {/* Cerrada, el botón llena el recuadro: todo lo que parece tocable responde. */}
        <div role="alert" className={abierta ? "" : "flex grow"}>
          <button
            ref={boton}
            type="button"
            aria-expanded={abierta}
            aria-controls="detalle-alarma"
            onClick={() => {
              setAlto(null);
              setAbiertaPara(abierta ? null : sismo.id);
            }}
            className={`${FRANJA} rounded-2xl`}
          >
            <Icono
              nombre="sismo"
              className="h-5 w-5 shrink-0 text-alerta motion-safe:animate-pulse"
            />
            <span className="min-w-0 flex-1">
              <span className={`${PRIMERA_LINEA} text-texto`}>
                Sismo de {sismo.magnitud.toFixed(1)} · {sismo.fuente} · {tiempoRelativo(sismo.ocurridoEn)}
              </span>
              <span className={`${SEGUNDA_LINEA} text-suave`}>
                {alerta.distanciaKm !== null ? `A ${alerta.distanciaKm} km de ti · ` : ""}
                {miIntensidad ? "Ya respondiste" : "¿Cómo lo sentiste?"}
              </span>
            </span>
            <Icono
              nombre="flecha"
              className={`h-4 w-4 shrink-0 text-suave ${abierta ? "-rotate-90" : "rotate-90"}`}
            />
          </button>
        </div>

        <div id="detalle-alarma" hidden={!abierta} className="px-4 pb-4">
          <p className="text-base leading-relaxed text-suave">
            {sismo.referencia}
            {alerta.distanciaKm !== null
              ? ` — a ${alerta.distanciaKm} km de ti, hacia el ${alerta.rumbo ?? ""}`
              : ""}
          </p>
          <p className="mt-1 text-base leading-relaxed text-tenue">
            Magnitud {sismo.magnitud.toFixed(1)} {sismo.tipoMagnitud}. Dato del {sismo.fuente}. La app
            no detecta sismos: muestra los que publica el {sismo.fuente} y solo mientras la tienes abierta.
          </p>

          {miIntensidad ? (
            <p className="mt-2.5 flex items-center gap-1.5 text-base text-exito">
              <Icono nombre="check" className="h-3.5 w-3.5 shrink-0" />
              Gracias. Tu respuesta quedó guardada en este teléfono.
            </p>
          ) : (
            <>
              <p className="mt-2.5 text-base font-medium text-texto">¿Cómo lo sentiste?</p>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {NIVELES_INTENSIDAD.map((nivel) => (
                  <button
                    key={nivel.id}
                    type="button"
                    onClick={(e) => {
                      // Los niveles desaparecen: el alto se queda, para que un doble toque no caiga en
                      // «Reportar», y el foco pasa a la franja. Con teclado (`detail` 0) también la vista.
                      setAlto(caja.current?.offsetHeight ?? null);
                      boton.current?.focus({ preventScroll: e.detail !== 0 });
                      responder(sismo.id, nivel.id);
                    }}
                    title={nivel.detalle}
                    className="toque rounded-lg border border-tenue bg-superficie px-2.5 py-2 text-xs font-medium text-texto transition motion-safe:active:scale-[0.98]"
                  >
                    {nivel.etiqueta}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
