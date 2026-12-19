export function publicasDeclaradas(contenido: string): Set<string>;
export function revisarPublicas(
  claves: Iterable<string>,
  declaradas: ReadonlySet<string>,
): { errores: string[]; avisos: string[] };
