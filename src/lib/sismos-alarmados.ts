/**
 * Por qué sismos ya vibró este teléfono (ADR-177): solo los que el navegador dejó vibrar. Va en `localStorage`: con el
 * service worker instalado, al volver de otro sitio el navegador puede entregar una copia vieja de `sessionStorage` y el
 * teléfono vibraba otra vez. Cada uno se guarda con la hora del sismo y se olvida cuando ya no puede sonar
 * (`POLITICA_ALERTA.antiguedadMaximaMs`).
 */
import { POLITICA_ALERTA } from "./sismos-oficiales";

export const CLAVE_SISMOS_ALARMADOS = "vecino-seguro:sismos-alarmados:v2";

/** Como función: con el almacenamiento bloqueado, nombrar `localStorage` ya lanza un error. */
type Almacen = () => Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** id del sismo → cuándo ocurrió. Sin los que ya pasaron la antigüedad máxima. */
function vigentes(guardado: string | null, ahora: number): Record<string, number> {
  try {
    const valor: unknown = JSON.parse(guardado ?? "null");
    if (typeof valor !== "object" || valor === null) return {};
    return Object.fromEntries(
      Object.entries(valor).filter(
        (par): par is [string, number] =>
          typeof par[1] === "number" && ahora - par[1] <= POLITICA_ALERTA.antiguedadMaximaMs,
      ),
    );
  } catch {
    return {};
  }
}

export function yaVibro(almacen: Almacen, sismoId: string, ahora: number): boolean {
  try {
    return Object.hasOwn(vigentes(almacen().getItem(CLAVE_SISMOS_ALARMADOS), ahora), sismoId);
  } catch {
    return false;
  }
}

export function anotarVibrado(almacen: Almacen, sismoId: string, ocurridoEn: number, ahora: number): void {
  try {
    const lista = vigentes(almacen().getItem(CLAVE_SISMOS_ALARMADOS), ahora);
    almacen().setItem(CLAVE_SISMOS_ALARMADOS, JSON.stringify({ ...lista, [sismoId]: ocurridoEn }));
  } catch {
    // Sin almacenamiento volverá a vibrar al recargar. Molesto, no roto.
  }
}

/** Lo que ya no puede sonar no se queda en el teléfono. */
export function olvidarVibradosViejos(almacen: Almacen, ahora: number): void {
  try {
    const guardado = almacen().getItem(CLAVE_SISMOS_ALARMADOS);
    if (guardado === null) return;
    const lista = vigentes(guardado, ahora);
    if (Object.keys(lista).length === 0) almacen().removeItem(CLAVE_SISMOS_ALARMADOS);
    else almacen().setItem(CLAVE_SISMOS_ALARMADOS, JSON.stringify(lista));
  } catch {
    // Con el almacenamiento bloqueado no hay nada que limpiar.
  }
}
