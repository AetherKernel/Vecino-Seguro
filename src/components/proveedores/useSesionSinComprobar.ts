"use client";

import { getSession, useSession } from "next-auth/react";
import { useEffect, useRef, useState } from "react";
import { preguntarSesion, recuperarSesion } from "@/lib/sesion-perdida";

/**
 * `true` cuando había sesión en esta carga y ya no se sabe si sigue. Si la red falla justo al volver a la
 * app, next-auth se queda sin sesión y no pregunta más: la persona pasa a visitante y su ubicación deja
 * de enviarse. Aquí se insiste hasta que el servidor conteste; nunca se da por buena una sesión sin eso.
 */
export function useSesionSinComprobar(): boolean {
  const { status } = useSession();
  const hubo = useRef(false);
  const [sinComprobar, setSinComprobar] = useState(false);

  useEffect(() => {
    if (status === "authenticated") hubo.current = true;
    if (status !== "unauthenticated" || !hubo.current) return;
    const parar = recuperarSesion({
      preguntar: preguntarSesion,
      // Avisa a next-auth, en esta ventana y en las demás, de que vuelva a leer la sesión.
      releer: () => getSession(),
      avisar: setSinComprobar,
    });
    return () => {
      parar();
      setSinComprobar(false);
    };
  }, [status]);

  return sinComprobar;
}
