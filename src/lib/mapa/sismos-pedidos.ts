import { MAPA_NUEVO, type MemoriaMapa } from "./memoria";

/**
 * Abrir el Mapa en «Sismos IGP», pedido desde «Último sismo en el Perú» de Inicio. Como el familiar
 * (`familiar.ts`), vive en memoria y sirve una vez: no va en la dirección, y «Atrás» vuelve a Inicio.
 *
 * Es una visita: no cambia la lista ni el desplazamiento que el Mapa recuerda (ADR-145), salvo que en ella la
 * persona elija una lista.
 */
let pedidos = false;

export const pedirSismos = (): void => void (pedidos = true);
export const sismosPedidos = (): boolean => pedidos;
export const olvidarSismos = (): void => void (pedidos = false);

/** Cómo se ve el Mapa en esa visita: los sismos desde arriba, y lo demás como estaba. */
export const enVisitaASismos = (mapa: MemoriaMapa): MemoriaMapa => ({
  ...mapa,
  lista: "sismos",
  desplazamiento: MAPA_NUEVO.desplazamiento,
});

/** Lo que se guarda para la próxima vez: en la visita, todo menos la lista, sus filas y el desplazamiento. */
export function loQueSeRecuerda(cambios: Partial<MemoriaMapa>, enVisita: boolean): Partial<MemoriaMapa> {
  if (!enVisita) return cambios;
  const resto = { ...cambios };
  delete resto.lista;
  delete resto.filas;
  delete resto.desplazamiento;
  return resto;
}
