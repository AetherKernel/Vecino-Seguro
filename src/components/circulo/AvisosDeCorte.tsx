"use client";

import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { useCirculo } from "@/components/proveedores/CirculoProvider";
import { Aviso } from "@/components/ui/primitivos";
import { textoCorteSinConfirmar } from "@/lib/circulo-corte";
import { horaDelServidor } from "@/lib/hora-servidor";
import { vigenciaDe } from "@/lib/circulo-vinculos";
import { focoLibre, fueUnToque, llevarA, soltarFoco } from "@/lib/foco-aviso";

/** Cuándo confirmó la persona un corte en esta pantalla. Vacío al abrirla. */
export type Tocado = RefObject<number | null>;

/**
 * A quién se dejó de enviar sin que el canal lo confirme. El corte se pide más abajo en la página, así que
 * el aviso trae la vista y el foco: si no, quedaba fuera de la pantalla (V2-070).
 */
export function AvisosDeCorte({ tocadoEn }: { tocadoEn: Tocado }) {
  const { cortesPendientes, otorgamientos } = useCirculo();
  // Con el vínculo otra vez activo, «ya no le envía tu ubicación» sería falso.
  const activos = otorgamientos.filter((o) => vigenciaDe(o, horaDelServidor() ?? Date.now()) === "activo");
  const sinConfirmar = cortesPendientes.filter(
    (c) => !activos.some((o) => o.vinculoId === c.vinculoId),
  );
  return sinConfirmar.map(({ vinculoId, alias }) => (
    <AvisoDeCorte key={vinculoId} alias={alias} tocadoEn={tocadoEn} />
  ));
}

function AvisoDeCorte({ alias, tocadoEn }: { alias: string; tocadoEn: Tocado }) {
  const nodo = useRef<HTMLDivElement>(null);
  /** Se anuncia una sola vez: con el foco o como `alert`, nunca las dos. */
  const [conFoco, setConFoco] = useState(false);
  const texto = textoCorteSinConfirmar(alias);

  // Antes de pintar, para que el lector de pantalla no llegue a ver el `alert`. Se toma el foco al momento:
  // si salen dos avisos juntos, el segundo ya no lo encuentra libre y se anuncia sin mover la vista.
  useLayoutEffect(() => {
    const aviso = nodo.current;
    if (!aviso) return;
    let espera: number | undefined;
    if (fueUnToque(tocadoEn.current, Date.now()) && focoLibre(document)) {
      llevarA(aviso);
      setConFoco(true);
      // Si el corte falla al instante, `BotonConfirmar` mueve el foco al contenido justo después.
      espera = window.setTimeout(() => {
        if (focoLibre(document)) llevarA(aviso);
      }, 0);
    }
    return () => {
      window.clearTimeout(espera);
      soltarFoco(aviso, document);
    };
  }, [tocadoEn]);

  return (
    <div
      ref={nodo}
      tabIndex={-1}
      role={conFoco ? "group" : "alert"}
      aria-label={conFoco ? texto : undefined}
      className="scroll-mt-4"
    >
      <Aviso tono="alerta" icono="alerta">
        {texto}
      </Aviso>
    </div>
  );
}
