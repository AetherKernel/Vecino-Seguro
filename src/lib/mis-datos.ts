import type { RespuestaMisDatos } from "./api/contrato";

/**
 * Derecho de acceso (Ley 29733): lo que el servidor devuelve de la persona, listo para
 * guardarlo como archivo. Pura: recibe `ahora`, no lee el reloj.
 */
export function archivoDeMisDatos(
  datos: RespuestaMisDatos,
  ahora: number,
): { nombre: string; contenido: string; tipo: string } {
  const dia = new Date(ahora).toISOString().slice(0, 10);
  // `ok` es parte de la respuesta HTTP, no un dato de la persona.
  const { autorSeudonimo, reportes, corroboraciones } = datos;
  const contenido = JSON.stringify(
    { descargadoEn: new Date(ahora).toISOString(), autorSeudonimo, reportes, corroboraciones },
    null,
    2,
  );
  return { nombre: `mis-datos-vecino-seguro-${dia}.json`, contenido, tipo: "application/json" };
}
