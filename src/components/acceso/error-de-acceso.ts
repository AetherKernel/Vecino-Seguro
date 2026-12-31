import { createContext } from "react";

/**
 * Por qué falló el último intento, según `PuertaAcceso`. Arriba de la página lo tapa la hoja del aviso: se repite junto
 * al botón. `olvidar`: empieza otro intento, y el motivo de antes no se mezcla con lo que pase ahora.
 */
export const ErrorDeAcceso = createContext<{ texto: string; olvidar: () => void } | null>(null);
