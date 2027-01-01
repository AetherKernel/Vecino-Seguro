"use client";

import { usePathname } from "next/navigation";
import { getSession, useSession } from "next-auth/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { dejarBorrador, olvidarBorrador, olvidarBorradorDeOtra, retomarBorrador } from "@/lib/borrador-reporte";
import { cerrarSesion, cierrePendiente, olvidarCierrePendiente } from "@/lib/cerrar-sesion";
import { hayCirculoConCuenta } from "@/lib/datos-locales";
import { preguntarSesion, recuperarSesion, type EstadoDeSesion } from "@/lib/sesion-perdida";

/**
 * Qué decir de la sesión. Si la red falla justo al abrir la app o al volver a ella, next-auth se queda sin
 * sesión y no pregunta más: la persona pasa a visitante y su ubicación deja de enviarse. Aquí se insiste
 * hasta que el servidor conteste; nunca se da por buena una sesión sin eso. Quien pidió salir y no pudo
 * sale en cuanto hay red, en vez de volver a entrar.
 */
export function useEstadoDeSesion(conLogin: boolean): {
  estado: EstadoDeSesion;
  entendido: () => void;
} {
  const { data, status } = useSession();
  const idCuenta = data?.user?.id ?? null;
  const hubo = useRef(false);
  const [estado, setEstado] = useState<EstadoDeSesion>("normal");

  // Fuera de Reportar, el aviso a medio llenar dura un rato; ahí no vence, tampoco mientras la puerta de acceso lo tapa.
  const enReportar = usePathname() === "/reportar";
  useEffect(() => {
    if (enReportar) retomarBorrador();
    else dejarBorrador();
  }, [enReportar]);
  useEffect(() => {
    if (idCuenta !== null) olvidarBorradorDeOtra(idCuenta);
  }, [idCuenta]);

  // El servidor volvió a confirmar la sesión: quien no pudo salir ya lo leyó y siguió usando la app. Sin
  // esto, otro corte horas después la cerraría por sorpresa.
  useEffect(() => {
    if (data) olvidarCierrePendiente();
  }, [data]);

  useEffect(() => {
    if (status === "authenticated") hubo.current = true;
    if (status !== "unauthenticated" || !conLogin) return;
    // Quien nunca entró en este teléfono no tiene por qué ver un aviso de su sesión.
    const leImporta = hubo.current || hayCirculoConCuenta();
    const parar = recuperarSesion({
      preguntar: preguntarSesion,
      releer: async () => {
        const destino = cierrePendiente();
        // `getSession` avisa a next-auth, en esta ventana y en las demás, de que vuelva a leer la sesión.
        if (destino === null) return getSession();
        await cerrarSesion({ redirectTo: destino });
        return true;
      },
      avisar: (nuevo) => {
        if (nuevo === "sin_comprobar") {
          if (leImporta) setEstado(nuevo);
          return;
        }
        // El servidor contestó que no hay sesión. Si en esta carga nunca la hubo, no se cerró nada.
        olvidarBorrador();
        setEstado(hubo.current && cierrePendiente() === null ? nuevo : "normal");
        olvidarCierrePendiente();
      },
    });
    return () => {
      parar();
      setEstado("normal");
    };
  }, [conLogin, status]);

  const entendido = useCallback(() => setEstado("normal"), []);
  return { estado, entendido };
}
