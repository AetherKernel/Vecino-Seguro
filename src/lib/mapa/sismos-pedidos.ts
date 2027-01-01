import { guardarMemoriaMapa, MAPA_NUEVO } from "./memoria";

/**
 * Abrir el Mapa en «Sismos IGP», pedido desde «Último sismo en el Perú» de Inicio. Como el familiar
 * (`familiar.ts`), vive en memoria y sirve una vez: no va en la dirección, y «Atrás» vuelve a Inicio.
 */
let pedidos = false;

export function pedirSismos(): void {
  pedidos = true;
  guardarMemoriaMapa({ lista: "sismos", desplazamiento: MAPA_NUEVO.desplazamiento });
}
export const sismosPedidos = (): boolean => pedidos;
export const olvidarSismos = (): void => void (pedidos = false);
