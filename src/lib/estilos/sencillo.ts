import { fallosDePaletaMapa } from "@/lib/mapa/paleta";
import { estiloPorId } from "./catalogo";
import { mezclar, razonContraste } from "./contraste";
import { estiloNuevoDesde } from "./propios";
import type { Esquema, EstiloApp, RadioBordes } from "./tipos";
import { evaluarContraste } from "./validar";

/**
 * El editor sencillo (ADR-121): tres decisiones —claro u oscuro, color principal y bordes— y el
 * resto se calcula solo y siempre cumple lo que la app y el mapa necesitan para leerse. Los 13
 * colores quedan en «Ajustes avanzados», para quien los quiera cambiar uno por uno.
 *
 * Se parte del estilo Noche (oscuro) o Día (claro). Del color principal salen cuatro colores: el
 * de marca (botones, acentos y texto de acento), el fondo de la marca, el texto sobre la marca y,
 * indirectamente, el color de los parques del mapa. Si el color elegido no deja leer algo, se
 * acerca al blanco o al negro lo mínimo necesario.
 */

export interface EleccionSencilla {
  esquema: Esquema;
  /** `#rrggbb` en minúsculas. */
  marca: string;
  radio: RadioBordes;
}

const BLANCO = "#ffffff";
const NEGRO = "#000000";

function baseDe(esquema: Esquema): EstiloApp {
  const base = estiloPorId(esquema === "oscuro" ? "noche" : "dia");
  if (!base) throw new Error("Faltan los estilos Noche y Día en src/data/estilos.json");
  return base;
}

/** Con una marca dada, el resto de los colores que dependen de ella. */
function conMarca(base: EstiloApp, marca: string, radio: RadioBordes): EstiloApp {
  const minimo = 4.5;
  const fondo = base.colores.fondo;
  // Texto sobre la marca: el que más contraste dé entre el de la base, blanco y negro.
  const candidatosTexto = [base.colores.sobreMarca, BLANCO, NEGRO];
  const sobreMarca = candidatosTexto.reduce((mejor, c) =>
    razonContraste(c, marca) > razonContraste(mejor, marca) ? c : mejor,
  );
  // Fondo de la marca (elemento activo de la barra): lo más cargado de color que aún deje leer
  // la marca encima.
  let marcaOscura = mezclar(marca, fondo, 0.05);
  for (let parte = 0.6; parte >= 0.05; parte -= 0.05) {
    const candidato = mezclar(marca, fondo, parte);
    if (razonContraste(marca, candidato) >= minimo) {
      marcaOscura = candidato;
      break;
    }
  }
  return {
    ...base,
    colores: { ...base.colores, marca, marcaOscura, sobreMarca },
    radio,
  };
}

function cumpleTodo(estilo: EstiloApp): boolean {
  return (
    evaluarContraste(estilo.colores, estilo.contraste).every((r) => r.cumple) &&
    fallosDePaletaMapa(estilo).length === 0
  );
}

export interface ResultadoSencillo {
  estilo: EstiloApp;
  /** El color elegido se ajustó un poco para que todo se lea. */
  marcaAjustada: boolean;
}

/** El estilo completo que sale de las tres decisiones. Siempre es válido. */
export function estiloSencillo(
  eleccion: EleccionSencilla,
  id: string,
  nombre: string,
): ResultadoSencillo {
  const base = baseDe(eleccion.esquema);
  const nuevo = (marca: string): EstiloApp => ({
    ...estiloNuevoDesde(conMarca(base, marca, eleccion.radio), id),
    nombre,
  });
  const directo = nuevo(eleccion.marca);
  if (cumpleTodo(directo)) return { estilo: directo, marcaAjustada: false };
  // Se prueba del color más cercano al más lejano, hacia el blanco y hacia el negro.
  for (let paso = 0.02; paso <= 1.0001; paso += 0.02) {
    for (const destino of [BLANCO, NEGRO]) {
      const candidato = nuevo(mezclar(destino, eleccion.marca, Math.min(1, paso)));
      if (cumpleTodo(candidato)) return { estilo: candidato, marcaAjustada: true };
    }
  }
  // Con el blanco o el negro puros siempre cumple; si no, se usa la marca de la base.
  return { estilo: nuevo(base.colores.marca), marcaAjustada: true };
}
