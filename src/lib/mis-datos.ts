import type { RespuestaMisDatos } from "./api/contrato";
import type { OtorgamientoCirculo } from "./circulo-vinculos";

/** Para la pantalla que ofrece la descarga: qué va del Círculo y qué no. */
export const CIRCULO_EN_MIS_DATOS =
  "Tu lista del Círculo no va en el archivo, porque tiene datos de otras personas: la ves en Círculo, en este teléfono. Sí van las fechas en que se compartió la ubicación desde este teléfono, si las hay.";

/**
 * Derecho de acceso (Ley 29733): todo lo que se guarda de la persona, listo para
 * guardarlo como archivo. Pura: recibe `ahora`, no lee el reloj.
 *
 * Del Círculo solo va lo que es de la persona: cuándo compartió su ubicación. Quedan fuera los
 * contactos (nombre, teléfono y posición son de otros), el alias de quien mira y las claves del
 * vínculo, que en un archivo descargado dejarían leer la posición a quien lo encuentre.
 */
export function archivoDeMisDatos(
  datos: RespuestaMisDatos,
  ahora: number,
  otorgamientos?: readonly OtorgamientoCirculo[],
): { nombre: string; contenido: string; tipo: string } {
  const dia = new Date(ahora).toISOString().slice(0, 10);
  // `ok` es parte de la respuesta HTTP, no un dato de la persona.
  const { autorSeudonimo, reportes, corroboraciones, denuncias, consentimiento } = datos;
  const contenido = JSON.stringify(
    {
      descargadoEn: new Date(ahora).toISOString(),
      autorSeudonimo,
      reportes,
      corroboraciones,
      denuncias,
      consentimiento,
      circulo: {
        // Vacía o sin leer no se escribe: diría que nunca compartió, y pudo hacerlo desde otro teléfono.
        ubicacionCompartida: otorgamientos?.length
          ? otorgamientos.map(({ otorgadoEn, expiraEn, revocadoEn }) => ({
              otorgadoEn,
              expiraEn,
              revocadoEn,
            }))
          : undefined,
        noIncluido:
          "Tu lista de contactos del Círculo no va aquí porque tiene nombres, teléfonos y ubicaciones de otras personas. Está solo en tu teléfono, en la pestaña Círculo. Las fechas en que se compartió la ubicación son solo las guardadas en el teléfono de esta descarga: si se compartió desde otro, no aparecen aquí.",
      },
    },
    null,
    2,
  );
  return { nombre: `mis-datos-vecino-seguro-${dia}.json`, contenido, tipo: "application/json" };
}
