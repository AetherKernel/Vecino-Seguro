---
id: vecino-seguro.nucleo.readme
proyecto: Vecino-Seguro
medio: nucleo
nucleo: propio
nombre: "Vecino Seguro"
concepto: "Serenazgo de noche: asfalto navy, ámbar de farola de sodio y letra de señalética municipal. Calma y legible."
estado: aceptado
version: 1.0.0
actualizado: 2026-11-08
dueno: José
tokens: []
prompt: no
---

# Design System · Vecino Seguro

Núcleo de marca del estándar de Design System por carpetas (alternativa C, ADR-008 de Estudio-Contenido): identidad,
logo y tokens viven aquí; las aplicaciones por medio (social, video, web…) viven en el hub y heredan de este núcleo.

| Archivo | Qué es |
|---|---|
| [tokens/tokens.json](tokens/tokens.json) | **Fuente única** de color, tipografía y forma (W3C DTCG 2025.10, roles comunes) |
| `tokens/tokens.css` (gen) | Variables para el código: roles (`--color-fondo`) y alias con los nombres del producto |
| `DESIGN.md` (gen) | Resumen para agentes de código y Google Stitch |
| [marca/](marca/) | Esencia, voz y tono, logo, color, tipografía, iconografía e imagen |
| Historial | En los commits de este repo (`git log -- docs/design-system`) |

Aplicaciones por medio en el hub: `Estudio-Contenido/docs/design-system/proyectos/vecino-seguro/` (medios activos: social, video, web).
Después de cambiar `tokens/tokens.json` o un `.md` de `marca/`, corre `py run.py ds-generar` en Estudio-Contenido: regenera
`tokens.css`, `DESIGN.md` y los prompts. `py run.py ds-validar --proyecto "Vecino-Seguro"` revisa este núcleo (también lo
hace el sync de contexto).

Temas: claro (principal, `tokens/tokens.json`) y oscuro (`tokens/oscuro.json`, solo lo que cambia).
[tokens.md](tokens.md) (en inglés) queda como estaba hasta que José confirme que este núcleo lo reemplaza; el validador
comprueba que sus valores, y los de `src/agents/mcp/context-artifact/template.html`, sigan iguales a `tokens.json`.
