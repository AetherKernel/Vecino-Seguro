"use client";

import { useEffect, useRef } from "react";
import { ID_HOSPITALES } from "@/components/emergencia/HospitalesCercanos";
import { useMovimiento } from "@/components/movimiento/ProveedorMovimiento";
import { useUbicacion } from "@/components/proveedores/UbicacionProvider";
import { clasesDeBoton } from "@/components/ui/Boton";
import { Icono } from "@/components/ui/Icono";

/**
 * «Hospitales cerca», debajo de los tres números (ADR-179): lleva a la tarjeta de hospitales y pide la ubicación
 * para mostrar la lista. Si está bloqueada, la tarjeta explica cómo activarla. Es un enlace a la tarjeta: en un
 * teléfono lento, tocarlo antes de que la app termine de cargar también lleva ahí.
 */
export function AccesoHospitales() {
  const { coordenada, estado, solicitar } = useUbicacion();
  const mueve = useMovimiento();
  const esperando = useRef(false);

  const ir = (behavior: ScrollBehavior) => {
    const titulo = document.getElementById(ID_HOSPITALES);
    titulo?.scrollIntoView({ block: "start", behavior });
    titulo?.focus({ preventScroll: true });
  };

  // Al llegar la ubicación, «Tu zona» cambia de alto más arriba y no todos los navegadores lo compensan: se vuelve
  // a la tarjeta, salvo que la persona ya esté en otra parte.
  useEffect(() => {
    if (!esperando.current || !coordenada) return;
    esperando.current = false;
    if (document.activeElement?.id === ID_HOSPITALES) ir("instant");
  }, [coordenada]);

  return (
    <a
      href={`#${ID_HOSPITALES}`}
      className={clasesDeBoton("secundario", "normal", "w-full")}
      onClick={(e) => {
        e.preventDefault();
        if (!coordenada) {
          esperando.current = true;
          if (estado !== "denegada") solicitar();
        }
        ir(mueve ? "smooth" : "instant");
      }}
    >
      <Icono nombre="ubicacion" className="h-4 w-4 shrink-0" />
      Hospitales cerca
    </a>
  );
}
