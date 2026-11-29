---
id: vecino-seguro.nucleo.iconografia
proyecto: Vecino-Seguro
medio: nucleo
estado: aceptado
version: 1.0.0
actualizado: 2026-11-08
dueno: José
tokens: [marca.hex]
prompt: si
---

# Vecino Seguro · Iconografía

## Regla
El hexágono H3 es el motivo de marca: celdas del mapa, la marca del logo y estados vacíos. Bordes antes que sombras.

## Valores
| Tema | Decisión |
|---|---|
| Radios | 6 px en controles, 10 px en paneles; nada de todo en píldora |
| Sombras | Una sola, para lo que flota (popovers del mapa) |
| Motivo | Rejilla hexagonal con trazo `marca.hex` |

## Así sí / Así no
- Así sí: estado vacío con una celda hexagonal
- Así no: hexágonos como adorno al azar
- Así no: sombras en tarjetas

## Para el modelo
- El hexágono H3 es el motivo de marca: úsalo para celdas o estados vacíos, nunca como adorno al azar.
- Bordes antes que sombras.
