---
id: vecino-seguro.nucleo.tipografia
proyecto: Vecino-Seguro
medio: nucleo
estado: aceptado
version: 1.0.0
actualizado: 2026-11-08
dueno: José
tokens: [tipo.display, tipo.cuerpo, tipo.datos]
prompt: si
---

# Vecino Seguro · Tipografía

## Regla
Archivo para títulos (señalética), Public Sans para leer y JetBrains Mono para datos.

## Valores
| Rol | Familia | Ajustes |
|---|---|---|
| `tipo.display` | Archivo (`wdth` 112–125) | 700–800, tracking -0.01em; solo títulos |
| `tipo.cuerpo` | Public Sans | 400 / 600, 16 px, interlineado 1,6, ~68 caracteres |
| `tipo.datos` | JetBrains Mono | 400 / 600 para índices H3, hashes, direcciones, gas; `tabular-nums` |

Escala (rem): 0.8125 · 0.875 · 1 · 1.25 · 1.625 · 2.25 · 3. Etiquetas en mayúsculas: 0.75 rem, 600, tracking 0.08em,
en `color.texto-suave`.

## Así sí / Así no
- Así sí: direcciones y hashes cortados al medio (`0x8A1f…693D`), en mono
- Así no: Archivo en párrafos

## Para el modelo
- Títulos en {tipo.display}, como señalética; direcciones, hashes e índices H3 en {tipo.datos}, cortados al medio (0x8A1f…693D).
