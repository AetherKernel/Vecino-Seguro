export function publicasDeclaradas(contenido: string): Set<string>;
export function revisarPublicas(
  claves: Iterable<string>,
  declaradas: ReadonlySet<string>,
): { errores: string[]; avisos: string[] };
export function backendEnVercelActivo(env: Record<string, string | undefined>): boolean;
export function avisosDeBackend(env: Record<string, string | undefined>, modo: string): string[];
