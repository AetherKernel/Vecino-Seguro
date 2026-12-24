/**
 * Lo que /acerca dice de la privacidad, escrito una sola vez y según el modo de registro de
 * esta versión: con `NEXT_PUBLIC_REGISTRO_MODO=api` los avisos van al servidor (Postgres,
 * ADR-105); sin él se quedan en el teléfono. Solo afirma hechos que el código cumple; el
 * texto legal definitivo lo aprueba la revisión legal (ADR-108).
 */
export function resumenDePrivacidad(modoApi: boolean): readonly string[] {
  return [
    "Tu nombre y tu correo no se publican: la red ve un nombre de usuario inventado (alias).",
    "La ubicación de un aviso se redondea a unos 100 m antes de guardarse.",
    modoApi
      ? "Tus avisos se guardan en nuestro servidor con tu alias; puedes borrarlos cuando quieras."
      : "Tus avisos se guardan en tu teléfono; puedes borrarlos cuando quieras.",
    "La foto se comprime y pierde sus datos ocultos (como el GPS) antes de guardarse. Aun así puede mostrar caras, placas y fachadas: cuida lo que fotografías.",
    "Con tu Círculo compartes tu ubicación exacta, en sobres cifrados que el servidor no puede abrir y que caducan en minutos.",
    "Los hospitales cercanos se calculan en tu teléfono. El mapa base lo sirve un tercero (OpenFreeMap; en navegadores sin WebGL2, OpenStreetMap), que ve la zona que miras y tu dirección IP; no recibe tus avisos.",
    "Puedes descargar tus datos y borrarlos desde Cuenta.",
  ];
}
