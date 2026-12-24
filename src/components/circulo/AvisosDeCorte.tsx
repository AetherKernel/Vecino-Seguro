"use client";

import { useCirculo } from "@/components/proveedores/CirculoProvider";
import { Aviso } from "@/components/ui/primitivos";
import { textoCorteSinConfirmar } from "@/lib/circulo-corte";
import { vigenciaDe } from "@/lib/circulo-vinculos";

/**
 * A quién se dejó de enviar sin que el canal lo confirme. Con el círculo vacío va junto a «Tu círculo está
 * vacío», que es lo que se ve después de vaciarlo; más arriba quedaba fuera de la pantalla (V2-070).
 */
export function AvisosDeCorte({ junto }: { junto: "vincular" | "vacio" }) {
  const { contactos, cortesPendientes, otorgamientos } = useCirculo();
  if ((contactos.length === 0) !== (junto === "vacio")) return null;
  // Con el vínculo otra vez activo, «ya no le envía tu ubicación» sería falso.
  const activos = otorgamientos.filter((o) => vigenciaDe(o, Date.now()) === "activo");
  const sinConfirmar = cortesPendientes.filter(
    (c) => !activos.some((o) => o.vinculoId === c.vinculoId),
  );
  return sinConfirmar.map(({ vinculoId, alias }) => (
    <div role="alert" key={vinculoId}>
      <Aviso tono="alerta" icono="alerta">
        {textoCorteSinConfirmar(alias)}
      </Aviso>
    </div>
  ));
}
