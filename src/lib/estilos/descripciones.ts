/** Una línea por estilo incluido, para las tarjetas de Cuenta → Estilos. */
const DESCRIPCIONES: Record<string, string> = {
  noche: "El de siempre: fondo oscuro y verde menta. Es el que viene por defecto.",
  dia: "Fondo claro para leer bajo el sol.",
  asfalto: "Azul noche con ámbar, como una calle iluminada.",
  "alto-contraste": "Negro y amarillo, con el mayor contraste posible.",
  barrio: "Tonos cálidos de papel, con bordes más redondeados.",
};

export function descripcionDeEstilo(id: string): string {
  return DESCRIPCIONES[id] ?? "";
}
