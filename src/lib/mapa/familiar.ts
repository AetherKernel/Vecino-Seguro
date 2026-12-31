/**
 * A qué familiar abrir el Mapa, pedido desde su ficha del Círculo. Es el id con el que este teléfono guarda el
 * contacto: no dice dónde está ni quién es, y el Mapa busca su ubicación de ese momento. Vive en memoria y sirve
 * una vez: no va en la dirección, el historial, el almacenamiento ni las estadísticas de visitas.
 */
let pedido: string | null = null;

export const pedirFamiliar = (contactoId: string): void => void (pedido = contactoId);
export const familiarPedido = (): string | null => pedido;
export const olvidarFamiliar = (): void => void (pedido = null);
