"use client";

import { useEffect } from "react";
import { AvisosBreves, useAvisoBreve } from "@/components/ui/AvisosBreves";

/** La región que anuncia tiene que estar antes que el texto: si nacen juntos, algunos lectores no lo leen. */
const ESPERA_MS = 500;

function Decir() {
  const avisar = useAvisoBreve();
  useEffect(() => {
    const espera = setTimeout(() => avisar("Cerraste tu sesión."), ESPERA_MS);
    return () => clearTimeout(espera);
  }, [avisar]);
  return null;
}

/** Aviso breve, que flota: llegue cuando llegue, no mueve los números de emergencia (V2-198). */
export function AvisoDeSalida() {
  return (
    <AvisosBreves>
      <Decir />
    </AvisosBreves>
  );
}
