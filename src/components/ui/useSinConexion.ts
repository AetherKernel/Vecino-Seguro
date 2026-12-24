"use client";

import { useSyncExternalStore } from "react";

function suscribir(alCambiar: () => void): () => void {
  window.addEventListener("online", alCambiar);
  window.addEventListener("offline", alCambiar);
  return () => {
    window.removeEventListener("online", alCambiar);
    window.removeEventListener("offline", alCambiar);
  };
}

/**
 * El teléfono dice que no tiene red. Solo sirve para afirmar que falta: con una red sin internet el
 * navegador responde que hay conexión, así que `false` no prueba nada.
 */
export function useSinConexion(): boolean {
  return useSyncExternalStore(
    suscribir,
    () => !navigator.onLine,
    () => false,
  );
}
