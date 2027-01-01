"use client";

import { signIn } from "next-auth/react";
import { use, useCallback, useEffect, useState } from "react";
import { useFalloALaVista } from "@/components/ui/useFalloALaVista";
import { pedirSalidaAGoogle, TEXTO_SIN_GOOGLE } from "@/lib/abrir-google";
import { conLimite } from "@/lib/hora-servidor";
import { anotarSalida, olvidarSalida } from "@/lib/mapa/salida-a-google";
import { guardarInvitacionAlSalir } from "@/lib/notas-de-salida";
import { ErrorDeAcceso } from "./error-de-acceso";

/**
 * La única salida a Google. Cada botón dice de dónde sale: así, quien cancela no termina en el aviso de una salida
 * anterior (V2-154). `destino` es a dónde se vuelve al entrar; `idReporte`, el aviso al que se vuelve si se cancela.
 * Si Google no se abre, la persona sigue en la misma pantalla y `FalloDeGoogle` dice por qué: necesita `fallo` y los dos refs.
 * `desdeLaPuerta` lo pasa solo la puerta de acceso: al salir renueva la invitación que guardó (ADR-176).
 */
export function useEntrarConGoogle({ desdeLaPuerta = false }: { desdeLaPuerta?: boolean } = {}) {
  const [abriendo, setAbriendo] = useState(false);
  const [fallo, setFallo] = useState<{ texto: string } | null>(null);
  const { aviso, boton } = useFalloALaVista(fallo, abriendo);
  const olvidarErrorAnterior = use(ErrorDeAcceso)?.olvidar;
  // Con «Atrás» desde Google el navegador puede devolver la página tal como quedó, con el botón apagado.
  useEffect(() => {
    const alVolver = () => setAbriendo(false);
    window.addEventListener("pageshow", alVolver);
    return () => window.removeEventListener("pageshow", alVolver);
  }, []);

  const entrar = useCallback((destino: string, idReporte?: string) => {
    setAbriendo(true);
    setFallo(null);
    olvidarErrorAnterior?.();
    const almacen = () => window.localStorage;
    if (idReporte === undefined) olvidarSalida(almacen);
    else anotarSalida(almacen, idReporte, Date.now());
    void pedirSalidaAGoogle({
      proveedores: () => fetch("/api/auth/providers", { cache: "no-store", signal: conLimite() }),
      csrf: () => fetch("/api/auth/csrf", { cache: "no-store", signal: conLimite() }),
      iniciar: () => signIn("google", { redirect: false, redirectTo: destino }),
      origen: window.location.origin,
    }).then((salida) => {
      if ("url" in salida) {
        // Solo cuando de verdad se sale: si Google no se abre, el enlace sigue en la dirección para reintentar.
        guardarInvitacionAlSalir(almacen, window, Date.now(), desdeLaPuerta);
        window.location.assign(salida.url);
        return;
      }
      olvidarSalida(almacen);
      setFallo({ texto: TEXTO_SIN_GOOGLE[salida.motivo] });
      setAbriendo(false);
    });
  }, [desdeLaPuerta, olvidarErrorAnterior]);

  return { abriendo, entrar, fallo, aviso, boton };
}
