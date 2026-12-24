---
id: vecino-seguro.nucleo.color
proyecto: Vecino-Seguro
medio: nucleo
estado: aceptado
version: 1.1.0
actualizado: 2026-12-20
dueno: José
tokens: [color.fondo, color.superficie, color.tinta, color.texto, color.acento, color.peligro, color.exito, color.aviso, color.info, marca.hex, marca.farola]
prompt: si
---

# Vecino Seguro · Color

## Regla
Serenazgo de noche en Lima y Callao: asfalto navy (`#0F1729`) y ámbar de farola (`#F0A73A` en oscuro, `#9E5B0B` en claro) para la acción principal. Nunca uses verde menta como color de identidad (para no confundirse con la PNP) ni jerga visual cripto. Los colores semánticos significan algo y nunca decoran.

## Valores
| Rol | Claro | Oscuro (principal hub) | Uso |
|---|---|---|---|
| `color.fondo` | `#F2F4F7` | `#0F1729` | Asfalto navy nocturno |
| `color.superficie` | `#FFFFFF` | `#16213A` | Paneles, tarjetas y tablas |
| `color.tinta` | `#152036` | `#E6EAF2` | Titulares |
| `color.texto` | `#152036` | `#C8D2E3` | Texto de lectura |
| `color.texto-suave` | `#56637F` | `#97A3BC` | Secundario |
| `color.linea` | `#D3DAE5` | `#2A3753` | Bordes |
| `color.accion` / `color.acento` | `#9E5B0B` (5,31:1) | `#F0A73A` (8,76:1) | Ámbar de farola: acción principal, pestaña activa, foco |
| `color.exito` | `#1B7F66` | `#34D399` | Estado confirmado / validado (solo indicador, nunca identidad) |
| `color.aviso` | `#9E5B0B` | `#FBBF24` | Precaución / en seguimiento |
| `color.peligro` | `#B8362D` | `#F87171` | Incidente, alerta vecinal |
| `color.info` | `#5B5FC7` | `#60A5FA` | Información / reporte pendiente |
| `marca.hex` | `#9FB0CC` | `#3C4E73` | Rejilla hexagonal de zonas ciudadanas |
| `marca.farola` | `#9E5B0B` | `#F0A73A` | Luz de farola ciudadana |

Tokens heredados del producto (`--vs-surface-2`, `--vs-sodium-soft`) siguen documentados en `tokens.md`.

## Así sí / Así no
- Así sí: asfalto navy con farola ámbar, señalética clara y un incidente marcado con color y forma (pin, franja)
- Así no: verde menta como fondo o identidad (se confunde con uniformes PNP) ni neón cian/violeta

## Para el modelo
- El lienzo es asfalto navy {color.fondo} con paneles {color.superficie}, trama hexagonal sutil {marca.hex} y luz de farola ámbar {color.acento} / {marca.farola}.
- Titulares en {color.tinta} (tipografía de señalética) y lectura clara en {color.texto}. **Sin verde menta como color de marca** (evitar confusión con la PNP) y **sin estética ni jerga cripto** (nada de wallets, gas, tokens ni hashes en primer plano).
- Los colores semánticos nunca decoran; un incidente lleva {color.peligro} también en la forma, no solo en el color.
