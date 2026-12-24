/** Espera `promesa` como mucho `ms`; si no llega a tiempo, falla. Lo que llegue después se ignora. */
export function conPlazo<T>(promesa: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolver, rechazar) => {
    const reloj = setTimeout(() => rechazar(new Error("Se venció el plazo")), ms);
    promesa.then(resolver, rechazar).finally(() => clearTimeout(reloj));
  });
}
