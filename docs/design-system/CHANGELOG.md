# Cambios del Design System · Vecino Seguro

Cada cambio dice qué se cambió, cuándo y por qué.

## 2026-11-21

- `marca/07-imagen.md` 1.1.0: se retira la prohibición "Sin fotos de personas, placas ni lugares reconocibles". En su
  lugar, una pauta: imágenes solo con derechos de uso o consentimiento de quien aparece. Se mantiene el invariante de
  privacidad: nunca datos de un reporte real ni una dirección exacta (celdas H3 de resolución 8 o más gruesas). Motivo:
  José pidió "Retira la prohibición del uso de imágenes".

## 2026-11-08

- Núcleo en el estándar (ADR-021): `tokens/tokens.json` (claro) y `tokens/oscuro.json` (W3C DTCG) con los roles comunes, y `marca/` 01–07 en español a partir de `tokens.md`. Colores sin cambios.
- La capa del Estudio lee este núcleo directo (tema oscuro) y activa social, video y web.
