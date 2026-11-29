---
id: vecino-seguro.nucleo.color
proyecto: Vecino-Seguro
medio: nucleo
estado: aceptado
version: 1.0.0
actualizado: 2026-11-08
dueno: José
tokens: [color.acento, color.peligro, color.exito, color.info]
prompt: si
---

# Vecino Seguro · Color

## Regla
El ámbar se reserva para la única acción que importa en cada pantalla (reportar, confirmar). Los colores semánticos
significan algo y nunca decoran.

## Valores
| Rol | Claro | Oscuro | Uso |
|---|---|---|---|
| `color.fondo` | `#F2F4F7` | `#0F1729` | Fondo (oscuro = asfalto nocturno) |
| `color.superficie` | `#FFFFFF` | `#16213A` | Paneles, tablas |
| `color.tinta` | `#152036` | `#E6EAF2` | Texto principal |
| `color.texto-suave` | `#56637F` | `#97A3BC` | Secundario |
| `color.linea` | `#D3DAE5` | `#2A3753` | Bordes |
| `color.acento` | `#A9620C` | `#F0A73A` | Acción principal, pestaña activa, foco |
| `color.exito` | `#1B7F66` | `#46C29D` | Verificado, aprobado |
| `color.peligro` | `#B8362D` | `#F06A5E` | Incidente, falla, crítico |
| `color.info` | `#5B5FC7` | `#9A9DF5` | Propuesto, pendiente |
| `marca.hex` | `#9FB0CC` | `#3C4E73` | Rejilla hexagonal H3 |

Tokens del producto que no son roles (`--vs-surface-2`, `--vs-sodium-soft`) siguen en `tokens.md`.

## Así sí / Así no
- Así sí: un incidente marcado con color y forma (pin, franja)
- Así no: ámbar en dos botones de la misma pantalla

## Para el modelo
- El ámbar {color.acento} se reserva para la única acción o idea que importa en cada pantalla.
- Los colores semánticos nunca son decoración; un incidente lleva {color.peligro} también en la forma, no solo en el color.
