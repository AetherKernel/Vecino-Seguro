import { MAPA_NUEVO, type MemoriaMapa } from "./memoria";

/**
 * Abrir el Mapa en «Sismos IGP», pedido desde «Último sismo en el Perú» de Inicio. Como el familiar
 * (`familiar.ts`), vive en memoria y sirve una vez: no va en la dirección, y «Atrás» vuelve a Inicio.
 *
 * Es una visita: no cambia la lista ni el desplazamiento que el Mapa recuerda (ADR-145), salvo que en ella la
 * persona elija una lista. «Atrás» y «Adelante» sí la retoman: su entrada del historial lleva una marca, que solo
 * dice eso.
 */
let pedidos = false;

export const pedirSismos = (): void => void (pedidos = true);
export const sismosPedidos = (): boolean => pedidos;
export const olvidarSismos = (): void => void (pedidos = false);

export type VisitaASismos = Pick<MemoriaMapa, "desplazamiento"> & Partial<Pick<MemoriaMapa, "filas">>;

const MARCA = "visitaASismos";
/** Dónde quedó la última visita. En memoria: al recargar, la marca sola no abre los sismos. */
let ultima: VisitaASismos | null = null;
export const guardarVisita = (visita: VisitaASismos): void => void (ultima = visita);

/** Pone o quita la marca en la entrada actual, sin perder lo que guarda ahí Next. */
export function marcarVisita(historial: Pick<History, "state" | "replaceState">, enVisita: boolean): void {
  historial.replaceState({ ...historial.state, [MARCA]: enVisita }, "");
}

/** Recién pedida, desde arriba; con la entrada marcada, donde quedó; si no, no es una visita. */
export function visitaAlEntrar(estadoDelHistorial: unknown): VisitaASismos | null {
  if (pedidos) return { desplazamiento: MAPA_NUEVO.desplazamiento };
  return (estadoDelHistorial as Record<string, unknown> | null)?.[MARCA] === true ? ultima : null;
}

/** Cómo se ve el Mapa en la visita: los sismos, y lo demás como estaba. */
export const enVisitaASismos = (mapa: MemoriaMapa, visita: VisitaASismos): MemoriaMapa => ({
  ...mapa,
  lista: "sismos",
  ...visita,
});

