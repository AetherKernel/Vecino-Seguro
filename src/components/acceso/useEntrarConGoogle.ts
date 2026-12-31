"use client";

import { signIn } from "next-auth/react";
import { useCallback, useEffect, useState } from "react";
import { anotarSalida, olvidarSalida } from "@/lib/mapa/salida-a-google";

/**
 * La única salida a Google. Cada botón dice de dónde sale: así, quien cancela no termina en el aviso de una salida
 * anterior (V2-154). `destino` es a dónde se vuelve al entrar; `idReporte`, el aviso al que se vuelve si se cancela.
 */
export function useEntrarConGoogle() {
  const [abriendo, setAbriendo] = useState(false);
  // Con «Atrás» desde Google el navegador puede devolver la página tal como quedó, con el botón apagado.
  useEffect(() => {
    const alVolver = () => setAbriendo(false);
    window.addEventListener("pageshow", alVolver);
    return () => window.removeEventListener("pageshow", alVolver);
  }, []);

  const entrar = useCallback((destino: string, idReporte?: string) => {
    setAbriendo(true);
    const almacen = () => window.sessionStorage;
    if (idReporte === undefined) olvidarSalida(almacen);
    else anotarSalida(almacen, idReporte, Date.now());
    signIn("google", { redirectTo: destino }).catch(() => setAbriendo(false));
  }, []);

  return { abriendo, entrar };
}
