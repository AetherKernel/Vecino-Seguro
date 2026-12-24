# 05 · Pendientes y riesgos

> Actualizado: 2026-12-24

## Pendientes

Los pasos, próximos pasos y responsables están en el Project
[PY-Vecino-Seguro](https://github.com/orgs/AetherKernel/projects/3). Este repo no mantiene una lista propia.

## Riesgos vigentes

"Vigente" = confirmado leyendo el código. "Verificar" = falta comprobarlo en ejecución.

| ID | Riesgo | Estado |
|---|---|---|
| R-01 | El anti-Sybil es un límite de frecuencia más corroboración: con varios dispositivos se puede confirmar a uno mismo | Vigente |
| R-02 | La revelación selectiva es una demostración: no hay custodio legal ni firmas reales | Vigente |
| R-06 | Claves del círculo en `localStorage`: un XSS se las llevaría. La CSP permite scripts inline (`'unsafe-inline'`) y no frena un XSS; solo aporta `object-src 'none'`, `base-uri` y `form-action` (ADR de CSP sin nonces). Cerrarlo exige nonces por middleware, que vuelve dinámicas las rutas estáticas | Vigente |
| R-11 | Sin backend desplegado, producción no tendría círculo, escalamiento ni sismos: no fusionar a `main` antes | Vigente |
| R-12 | El Terraform no se ha aplicado nunca: la infraestructura de Cloud Run y Cloud SQL no existe. El CI solo comprueba formato y esquema (job «Terraform»); el `docker compose` levanta la API y la recorre el job «Docker compose» | Verificar |
| R-13 | El límite por IP toma el primer salto de `x-forwarded-for`: quien llame a Cloud Run sin pasar por Vercel puede falsearlo. En Vercel la cabecera la sobrescribe la plataforma; `www.vecinoseguro.tech` pasa por el proxy de Cloudflare, así que en producción contaría la IP de Cloudflare y muchos vecinos compartirían un cupo (`docs/DIA-26.md`). El código para cerrarlo está escrito y apagado: exige el mismo `PROXY_SECRET` en Vercel y en el backend (ADR-132) | Vigente |
| R-14 | La cola de moderación no tiene pantalla: rehabilitar un aviso oculto es SQL manual | Vigente |
| R-15 | Quien administre la base podría reescribir la cadena de hashes entera: su último eslabón no se publica fuera | Vigente |
| R-16 | Los términos y la política son borradores sin revisión legal; el banco de datos no está inscrito (Ley 29733) | Vigente |
| R-17 | Ninguna autoridad recibe avisos sin `ESCALATION_WEBHOOK_URL`. Los textos dicen que el aviso está en preparación; al conectar un canal real hay que actualizarlos (pantallas, portada, landing y `arquitectura.json`) | Vigente |
| R-20 | `src/data/hospitales.json` envejece y es parcial: se regenera a mano con `scripts/generar-hospitales.mjs` (RENIPRESS del 2026-11-30, licencia ODC-By, y OpenStreetMap del 2026-12-20); 281 de 317 establecimientos con camas o I-4 o superior tienen coordenadas en RENIPRESS, el horario es texto libre a veces cortado, y Dos de Mayo y Carrión usan datos del RENIPRESS de 2025: hay que regenerar con el archivo completo cuando se tenga (ADR-113) | Vigente |
| R-23 | Con datos de demostración encendidos, el Círculo de ejemplo se vuelve a sembrar al cargar `/borrar-cuenta?listo=1`, así que tras «Listo» queda `vecino-seguro:circulo:v1` con contactos demo. Sin demo no pasa; detalle leve | Vigente |
| R-24 | El Círculo se guarda por teléfono y no por cuenta (`src/lib/circulo-repositorio.ts`): si dos personas usan el mismo teléfono con cuentas distintas, la segunda ve los contactos de la primera, y las fechas de «Descargar mis datos» pueden ser de la otra | Vigente |

Lo resuelto se borra de esta pestaña: su registro es el commit que lo resolvió (`git log`).
