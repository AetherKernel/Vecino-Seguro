"use client";

import { ID_HOSPITALES } from "@/components/emergencia/HospitalesCercanos";
import { useMovimiento } from "@/components/movimiento/ProveedorMovimiento";
import { useUbicacion } from "@/components/proveedores/UbicacionProvider";
import { clasesDeBoton } from "@/components/ui/Boton";
import { Icono } from "@/components/ui/Icono";

/**
 * «Hospitales cerca», debajo de los tres números (ADR-179): lleva a la tarjeta de hospitales y pide la ubicación
 * para mostrar la lista. Si está bloqueada, la tarjeta explica cómo activarla. Es un enlace a la tarjeta: en un
 * teléfono lento, tocarlo antes de que la app termine de cargar también lleva ahí.
 *
 * La página solo se mueve con el toque. Cuando llega la ubicación, no: la persona puede haber vuelto a los tres
 * números, y en el sitio del 105 quedaría «Llamar» de una clínica (V2-202).
 */
export function AccesoHospitales() {
  const { coordenada, estado, solicitar } = useUbicacion();
  const mueve = useMovimiento();

  return (
    <a
      href={`#${ID_HOSPITALES}`}
      className={clasesDeBoton("secundario", "normal", "w-full")}
      onClick={(e) => {
        e.preventDefault();
        if (!coordenada && estado !== "denegada") solicitar();
        const titulo = document.getElementById(ID_HOSPITALES);
        titulo?.scrollIntoView({ block: "start", behavior: mueve ? "smooth" : "instant" });
        titulo?.focus({ preventScroll: true });
      }}
    >
      <Icono nombre="ubicacion" className="h-4 w-4 shrink-0" />
      Hospitales cerca
    </a>
  );
}
