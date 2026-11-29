---
version: alpha
name: "Vecino Seguro"
description: "Serenazgo de noche: asfalto navy, ámbar de farola de sodio y letra de señalética municipal. Calma y legible."
colors:
  primary: "#A9620C"
  fondo: "#F2F4F7"
  superficie: "#FFFFFF"
  tinta: "#152036"
  texto: "#152036"
  texto-suave: "#56637F"
  linea: "#D3DAE5"
  acento: "#A9620C"
  sobre-acento: "#FFFFFF"
  accion: "#A9620C"
  sobre-accion: "#FFFFFF"
  exito: "#1B7F66"
  aviso: "#A9620C"
  peligro: "#B8362D"
  info: "#5B5FC7"
  marca-hex: "#9FB0CC"
typography:
  display:
    fontFamily: "Archivo"
  cuerpo:
    fontFamily: "Public Sans"
  datos:
    fontFamily: "JetBrains Mono"
rounded:
  s: 6px
  m: 10px
  l: 10px
spacing:
  base: 8px
---

<!-- (gen) Generado por `py run.py ds-generar` (Estudio-Contenido) desde tokens/tokens.json y marca/*.md. No lo edites: cambia la fuente y vuelve a generar. -->

# Vecino Seguro · DESIGN.md

## Overview

Serenazgo de noche: asfalto navy, ámbar de farola de sodio y letra de señalética municipal. Calma y legible.

- Es una beta: no presentes nada como servicio de emergencia ni sugieras reportar casos reales.
- Nunca muestres datos personales ni ubicaciones exactas: solo celdas H3 de resolución 8 o más gruesas.

Tema principal: claro; también oscuro. Fuente única: `tokens/tokens.json` (W3C DTCG 2025.10); `tokens/tokens.css` es la salida para el código.

## Colors

| Rol | claro | oscuro | Alias en el producto | Uso |
|---|---|---|---|---|
| `color.fondo` | `#F2F4F7` | `#0F1729` | `--vs-ground` | Fondo de página (oscuro = asfalto nocturno, azulado, no negro) |
| `color.superficie` | `#FFFFFF` | `#16213A` | `--vs-surface` | Paneles y tablas |
| `color.tinta` | `#152036` | `#E6EAF2` | `--vs-ink` | Texto principal |
| `color.texto` | `#152036` | `#E6EAF2` | — | Texto de lectura: el mismo que la tinta |
| `color.texto-suave` | `#56637F` | `#97A3BC` | `--vs-muted` | Texto secundario |
| `color.linea` | `#D3DAE5` | `#2A3753` | `--vs-line` | Reglas y bordes |
| `color.acento` | `#A9620C` | `#F0A73A` | `--vs-sodium` | Ámbar de farola de sodio: la única acción que importa, pestaña activa, foco |
| `color.sobre-acento` | `#FFFFFF` | `#0F1729` | — | Texto sobre el ámbar |
| `color.accion` | `#A9620C` | `#F0A73A` | — | La acción principal (botón, cierre o pregunta final) |
| `color.sobre-accion` | `#FFFFFF` | `#0F1729` | — | Texto sobre color.accion |
| `color.exito` | `#1B7F66` | `#46C29D` | `--vs-verified` | Verificado, aprobado, confirmado |
| `color.aviso` | `#A9620C` | `#F0A73A` | — | El aviso usa el mismo ámbar |
| `color.peligro` | `#B8362D` | `#F06A5E` | `--vs-incident` | Incidente, falla, crítico |
| `color.info` | `#5B5FC7` | `#9A9DF5` | `--vs-pending` | Propuesto, pendiente |
| `marca.hex` | `#9FB0CC` | `#3C4E73` | `--vs-hex` | Trazos de la rejilla hexagonal H3, el motivo de marca |

- El ámbar color.acento (#A9620C) se reserva para la única acción o idea que importa en cada pantalla.
- Los colores semánticos nunca son decoración; un incidente lleva color.peligro (#B8362D) también en la forma, no solo en el color.

## Typography

- `tipo.display`: "Archivo", sans-serif (wdth 112–125, peso 700–800, tracking -0.01em: señalética; solo títulos)
- `tipo.cuerpo`: "Public Sans", sans-serif (400 / 600, 16 px, interlineado 1,6, medida de ~68 caracteres)
- `tipo.datos`: "JetBrains Mono", monospace (Índices H3, hashes, direcciones, gas; tabular-nums)
- Títulos en tipo.display ("Archivo", sans-serif), como señalética; direcciones, hashes e índices H3 en tipo.datos ("JetBrains Mono", monospace), cortados al medio (0x8A1f…693D).

## Layout

- Contraste de texto de 4,5:1 o más (3:1 en texto grande, iconos y bordes de controles).
- Foco visible en todo control; respeta prefers-reduced-motion.
- El color nunca va solo: acompáñalo de una palabra o un icono con nombre accesible.
- Usa los componentes que el producto ya documenta antes de crear uno nuevo.
- Todo estado (reposo, hover, foco, activo, deshabilitado, error, cargando) usa tokens, nunca valores sueltos.
- Mobile first: funciona desde 360 px de ancho; breakpoints en 768, 1024 y 1440 px. Sin scroll horizontal de la página.
- Espacios en múltiplos de 8 px. Controles de 44 × 44 px o más.
- Claro y oscuro salen de los mismos roles de color; nunca colores sueltos en el código.

## Shapes

- `radio.s`: 6px
- `radio.m`: 10px
- `radio.l`: 10px
- El hexágono H3 es el motivo de marca: úsalo para celdas o estados vacíos, nunca como adorno al azar.
- Bordes antes que sombras.

## Components

Los componentes del producto se documentan en su repo (ver `README.md` de esta carpeta). Usa solo tokens: nunca colores ni medidas sueltos.

## Do's and Don'ts

- Usa solo las imágenes de la lista IMÁGENES, con su ruta exacta; no inventes otras.
- Nunca muestres datos de un reporte real ni una dirección exacta: la ubicación se muestra como celdas hexagonales.
