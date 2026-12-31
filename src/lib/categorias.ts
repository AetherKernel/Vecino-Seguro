import { LIMITES_API } from "./api/contrato";
import type { IdCategoria } from "./tipos";

/**
 * Catalogo cerrado de categorias.
 *
 * `indiceContrato` es el indice numerico estable de cada categoria (el nombre viene de
 * cuando existian contratos, ADR-104; el backend lo sigue usando). Si se agrega una
 * categoria, el indice nuevo va al final: los ya usados no se reordenan.
 *
 * Historia del catalogo: arranco con dos categorias (ADR-008) y se sumo "sismo sentido"
 * como tercera (ADR-019), en la version liviana que docs/PROYECTO.md seccion 6 declara
 * viable: reporte comunitario tipo "Did You Feel It?" del USGS, sin motor de deteccion
 * propio.
 */
export interface Categoria {
  id: IdCategoria;
  indiceContrato: number;
  nombre: string;
  descripcionCorta: string;
  ejemplos: string;
  /** Clave del icono en src/components/ui/Icono.tsx */
  icono: "alerta" | "foco" | "sismo";
  /**
   * Color de acento: una variable CSS que fija el sistema segun el esquema (claro u oscuro),
   * nunca el estilo elegido (ADR-118). Para el mapa de MapLibre y las pruebas, el valor real
   * esta en `coloresDeCategoria` (src/lib/estilos/fijos.ts).
   */
  color: string;
  /** Las urgentes ofrecen escalamiento a la autoridad al terminar el reporte. */
  urgente: boolean;
  /**
   * Textos de un toque para la descripcion. Bajan la friccion en el momento en que
   * la persona esta nerviosa y escribir es lo ultimo que quiere hacer.
   * Dicen que pasa, nunca como es o quien parece ser alguien (ADR-172).
   * En sismos hacen las veces de escala de intensidad en lenguaje llano.
   */
  sugerencias: readonly string[];
}

export const CATEGORIAS: readonly Categoria[] = [
  {
    id: "actividad_sospechosa",
    indiceContrato: 0,
    nombre: "Actividad sospechosa",
    descripcionCorta: "Alguien merodeando, un robo, una situación que no cuadra",
    ejemplos: "Personas vigilando casas, vehículo sin placa dando vueltas, arrebato",
    icono: "alerta",
    color: "var(--color-cat-actividad)",
    urgente: true,
    sugerencias: [
      "Dan vueltas mirando casas o autos",
      "Vehículo sin placa dando vueltas",
      "Robo en curso",
      // Fiestas de fin de año: casas vacías, zonas de compras y pirotecnia.
      "Intento de entrar a una casa",
      "Arrebato en zona de compras",
      "Venta o uso peligroso de pirotecnia",
    ],
  },
  {
    id: "infraestructura",
    indiceContrato: 1,
    nombre: "Infraestructura en riesgo",
    descripcionCorta: "Lo que vuelve peligrosa la cuadra aunque no pase nada hoy",
    ejemplos: "Poste sin luz, cable colgando, buzón abierto, esquina a oscuras",
    icono: "foco",
    color: "var(--color-cat-infraestructura)",
    urgente: false,
    sugerencias: [
      "Poste sin luz",
      "Cable colgando",
      "Buzón o zanja sin señalizar",
      "Cables o luces que echan chispa",
    ],
  },
  {
    id: "sismo_sentido",
    indiceContrato: 2,
    nombre: "Sismo sentido",
    descripcionCorta: "¿Lo sentiste? Repórtalo y mira quién más lo sintió cerca",
    ejemplos: "Se movieron los muebles, se escuchó crujir la estructura, no pudiste caminar",
    icono: "sismo",
    color: "var(--color-cat-sismo)",
    urgente: false,
    sugerencias: [
      "Leve: apenas se sintió",
      "Moderado: se movieron las cosas",
      "Fuerte: difícil mantenerse en pie",
    ],
  },
] as const;

export function obtenerCategoria(id: IdCategoria): Categoria {
  const encontrada = CATEGORIAS.find((c) => c.id === id);
  if (!encontrada) {
    // Imposible por tipos, pero el catalogo tambien se lee desde datos persistidos.
    throw new Error(`Categoría desconocida: ${id}`);
  }
  return encontrada;
}

export function categoriaPorIndice(indice: number): Categoria | undefined {
  return CATEGORIAS.find((c) => c.indiceContrato === indice);
}

/**
 * El texto que queda al elegir categoría: una opción rápida de OTRA se borra, para no publicar «Robo en curso»
 * en un poste sin luz. Volver a elegir la misma la conserva, y lo escrito a mano también (V2-120).
 */
export function textoAlElegirCategoria(antes: IdCategoria | null, ahora: IdCategoria, texto: string): string {
  if (antes === null || antes === ahora) return texto;
  return obtenerCategoria(antes).sugerencias.includes(texto) ? "" : texto;
}

/** La opción rápida con la que empieza el texto: sigue marcada aunque se le agregue algo. */
export const opcionDelTexto = (id: IdCategoria, texto: string): string | null =>
  obtenerCategoria(id).sugerencias.find((s) => texto.startsWith(s)) ?? null;

/** Cambia, agrega o quita (`null`) la opción rápida sin perder lo que la persona escribió (ADR-172). */
export function textoConOpcion(id: IdCategoria, texto: string, opcion: string | null): string {
  const previa = opcionDelTexto(id, texto);
  const propio = previa === null ? texto.trim() : texto.slice(previa.length);
  if (opcion === null) return propio.replace(/^[\s.,:;]+/, "");
  const nuevo = opcion + (previa === null && propio !== "" ? `. ${propio}` : propio);
  return nuevo.length <= LIMITES_API.descripcionMax ? nuevo : texto;
}

/** Los ids validos, para saber si un dato guardado o un parametro de URL es de fiar. */
export function esIdCategoria(valor: string): valor is IdCategoria {
  return CATEGORIAS.some((c) => c.id === valor);
}

/** Un color de categoria con una fraccion de opacidad: `tinte(cat.color, 12)`. */
export function tinte(color: string, porcentaje: number): string {
  // --factor-tinte baja el tinte en Alto contraste (0.4), donde el texto de la categoria sobre
  // su propio fondo tiene que llegar a 7:1 (ADR-118).
  return `color-mix(in srgb, ${color} calc(${porcentaje}% * var(--factor-tinte, 1)), transparent)`;
}

/** El tipo en una palabra, para un filtro o una tarjeta: «Actividad», «Infraestructura», «Sismo». */
export const nombreCorto = (categoria: Pick<Categoria, "nombre">): string =>
  categoria.nombre.split(" ")[0] ?? categoria.nombre;
