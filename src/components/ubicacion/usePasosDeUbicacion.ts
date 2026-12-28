"use client";

import { useSyncExternalStore } from "react";
import { pasosParaActivarUbicacion } from "@/lib/circulo-compartir";
import { plataformaDe } from "@/lib/instalacion";

const sinCambios = () => () => {};
/** Para usar fuera del dibujo, por ejemplo al armar el mensaje de una acción. */
export const pasosDeEsteAparato = () => pasosParaActivarUbicacion(plataformaDe(navigator.userAgent, navigator.maxTouchPoints > 1));
const enElServidor = () => pasosParaActivarUbicacion("escritorio");

/** Los pasos para el aparato que se está usando. */
export const usePasosDeUbicacion = () => useSyncExternalStore(sinCambios, pasosDeEsteAparato, enElServidor);
