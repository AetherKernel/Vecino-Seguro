---
id: vecino-seguro.nucleo.logo
proyecto: Vecino-Seguro
medio: nucleo
estado: borrador
version: 1.3.0
actualizado: 2026-12-24
dueno: José
tokens: [color.fondo, marca.farola, marca.hex]
prompt: si
---

# Vecino Seguro · Logo

## Regla
La marca gráfica oficial propuesta es el **Hexágono Farola (V)**: una celda hexagonal H3 en asfalto navy con una farola cálida en ámbar (`marca.farola`) cuyo haz forma una "V" serena. Existen **8 representaciones oficiales**: 4 a **color** (sobre fondo claro / sobre fondo oscuro) y 4 en **Blanco y Negro a una tinta real** (positivo negro `#111111` / negativo blanco `#FFFFFF` con vaciado transparente).

## Valores
### A · Versión a color (uso principal en digital)
| Variante | Archivo (`marca/logo/`) | `viewBox` (proporción) | Uso principal |
|---|---|---|---|
| Isotipo · Color sobre claro | `simbolo-positivo.svg` | `0 0 64 64` (`1:1`) | Fondos claros (`#F8FAFC`, `#FFFFFF`), avatares e iconos |
| Isotipo · Color sobre oscuro | `simbolo-negativo.svg` | `0 0 64 64` (`1:1`) | Fondos oscuros (`#0F1729`, `#16213A`), app nocturna y sidebar |
| Logotipo · Color sobre claro | `logo-positivo.svg` | `0 0 322 64` (`5.03:1`) | Portadas claras, presentaciones y prensa (mín. `140×28 px`) |
| Logotipo · Color sobre oscuro | `logo-negativo.svg` | `0 0 322 64` (`5.03:1`) | Campañas nocturnas, videos y banners `16:9` (mín. `140×28 px`) |

### B · Versión en Blanco y Negro · Una tinta real (impresión, sellos y monocromo)
| Variante | Archivo (`marca/logo/`) | Tinta | Uso principal |
|---|---|---|---|
| Isotipo · B/N Positivo | `simbolo-bn-positivo.svg` | `#111111` (vaciado transparente) | Papel blanco, sellos, facturas y documentos a una tinta |
| Isotipo · B/N Negativo | `simbolo-bn-negativo.svg` | `#FFFFFF` (vaciado transparente) | Fotos oscuras, serigrafía o fondos donde el ámbar no contrasta |
| Logotipo · B/N Positivo | `logo-bn-positivo.svg` | `#111111` | Impresión monocroma horizontal (mín. `140×28 px`) |
| Logotipo · B/N Negativo | `logo-bn-negativo.svg` | `#FFFFFF` | Cierres o cabeceras monocromas sobre fondo negro/fotografía |

### Dimensiones mínimas y zona de resguardo
- **Isotipo solo:** mínimo **24 px** de alto en pantalla (**16 px** únicamente como favicon).
- **Logotipo horizontal completo:** mínimo **140 px de ancho × 28 px de alto** en pantalla.
- **Zona de resguardo:** **0.5× la altura del isotipo** (`32 u` en la retícula base `64×64`) libre por los cuatro lados. Ningún titular, borde, badge ni elemento vecino puede invadir ese margen.
- **Selección de versión:** prioriza **Color** en digital (`L > 50%` → claro; `L ≤ 50%` → oscuro). Usa **B/N a una tinta** en impresión monocroma, sellos o fotos sin contraste cromático (nunca escala de grises automática).

## Así sí / Así no (evitar cruces)
- Así sí: hexágono-farola ámbar (`marca.farola`) con borde hexagonal (`marca.hex`) en color, o 1 tinta pura (`#111111` / `#FFFFFF`) con vaciado transparente en B/N.
- Así sí: usar **solo el isotipo** cuando «Vecino Seguro» ya está escrito en el titular o junto al bloque de texto.
- Así sí: mantener el logotipo horizontal por encima de `140×28 px` con margen `0.5×` libre alrededor.
- Así no: convertir el logo a color a escala de grises automática (pierde contraste y genera tonos lavados).
- Así no: sirenas policiales, escudos verdes tipo PNP ni emblemas de criptomonedas.
- Así no: cruzar paletas con el ecosistema AETHER Kernel — **nunca** verde menta/hoja (SIGNO), cian eléctrico (AXONFAS), violeta orbital (AETHER Kernel) ni rubí/turquesa clínico (LabLens).
- Así no: deformar, rotar, añadir sombras difusas, invertir contraste ni duplicar el nombre pegado al logotipo completo.

## Para el modelo
- El logotipo de Vecino Seguro es el Hexágono Farola (V) con borde {marca.hex} y luz ámbar {marca.farola} sobre {color.fondo}: nunca lo redibujes ni uses sirenas, escudos verdes PNP ni estética cripto.
- Usa las 8 variantes oficiales: 4 a color (claro/oscuro) y 4 en Blanco y Negro a 1 tinta real (`#111111` positivo / `#FFFFFF` negativo, nunca escala de grises automática). Isotipo solo (`64×64`, mín. 24 px, favicon 16 px) si el nombre ya está en el titular; logotipo completo (`322×64`, mín. 140×28 px) en portadas y cierres.
- Zona de resguardo mínima de 0.5× la altura del isotipo en los cuatro lados. Prohibido mezclar paletas de otras marcas AETHER Kernel (sin verde menta/SIGNO, sin cian/AXONFAS, sin violeta/AETHER Kernel, sin rubí clínico/LabLens).
