"use client";

import { useState } from "react";
import { cerrarSesion, INICIO_TRAS_SALIR, SESION_SIN_CERRAR } from "@/lib/cerrar-sesion";

/** El botón «Cerrar sesión»: si sale bien la página cambia sola; si no, lo dice y se puede repetir. */
export function useCerrarSesion(): { cerrando: boolean; problema: string | null; cerrar: () => void } {
  const [cerrando, setCerrando] = useState(false);
  const [problema, setProblema] = useState<string | null>(null);
  const cerrar = () => {
    setCerrando(true);
    setProblema(null);
    // A la home, no a /cuenta: desde ADR-043 la cuenta es ruta protegida, y
    // volver ahi recien deslogueado te plantaba en el acceso otra vez (ADR-045).
    cerrarSesion({ redirectTo: INICIO_TRAS_SALIR }).catch(() => {
      setCerrando(false);
      setProblema(SESION_SIN_CERRAR);
    });
  };
  return { cerrando, problema, cerrar };
}
