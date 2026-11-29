---
id: vecino-seguro.nucleo.imagen
proyecto: Vecino-Seguro
medio: nucleo
estado: aceptado
version: 1.1.0
actualizado: 2026-11-21
dueno: José
tokens: []
prompt: si
---

# Vecino Seguro · Imagen

## Regla
Las imágenes se usan solo con derechos de uso o con el consentimiento de quien aparece. Nunca muestran datos de un
reporte real ni una dirección exacta: es un invariante de privacidad del producto.

## Valores
| Tema | Decisión |
|---|---|
| Personas | Solo con su consentimiento |
| Lugares | Sí, si no revelan la dirección exacta de un reporte |
| Reportes | Nunca capturas ni datos de un reporte real |
| Mapas | Celdas H3 de resolución 8 o más gruesas; nunca un punto exacto |
| IA generativa | No para escenas de delitos ni personas |

## Así sí / Así no
- Así sí: foto de una calle o un parque con permiso de su autor; mapa de celdas con conteos.
- Así no: captura de un reporte real; foto que deja ver una dirección, una placa legible o un rostro sin consentimiento.

## Para el modelo
- Usa solo las imágenes de la lista IMÁGENES, con su ruta exacta; no inventes otras.
- Nunca muestres datos de un reporte real ni una dirección exacta: la ubicación se muestra como celdas hexagonales.
