/** Una línea por estilo incluido, para las tarjetas de Cuenta → Estilos. */
const DESCRIPCIONES: Record<string, string> = {
  noche: "Fondo casi negro con ámbar, el más oscuro para usar de noche.",
  dia: "Fondo claro para leer bajo el sol.",
  asfalto: "Azul noche con ámbar, como una calle iluminada. Es el que viene por defecto.",
  "alto-contraste": "Negro y amarillo, con el mayor contraste posible.",
  barrio: "Tonos cálidos de papel, con bordes más redondeados.",
};

export function descripcionDeEstilo(id: string): string {
  return DESCRIPCIONES[id] ?? "";
}
