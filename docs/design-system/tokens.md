# Vecino-Seguro · Design tokens

> **Source of truth moved (ADR-021).** The Spanish version and the source of these values now live in [`tokens/tokens.json`](tokens/tokens.json) (light), [`tokens/oscuro.json`](tokens/oscuro.json) (dark) and [`marca/`](marca/). This file stays until the owner confirms the replacement; the validator checks both match.

Concept: **"Serenazgo at night."** Lima's streets after dark: deep navy asphalt, sodium-vapor streetlamp amber, municipal signage type. The UI is calm and legible for people who may be stressed or reporting at night. The accent is reserved for *the one action that matters on a screen* (report / confirm).

## Color

| Token | Light | Dark | Use |
|---|---|---|---|
| `--vs-ground` | `#F2F4F7` | `#0F1729` | page background (dark = night asphalt, blue-biased, not black) |
| `--vs-surface` | `#FFFFFF` | `#16213A` | panels, tables |
| `--vs-surface-2` | `#E8ECF2` | `#1C2945` | table headers, code |
| `--vs-ink` | `#152036` | `#E6EAF2` | primary text |
| `--vs-muted` | `#56637F` | `#97A3BC` | secondary text |
| `--vs-line` | `#D3DAE5` | `#2A3753` | rules, borders |
| `--vs-sodium` | `#A9620C` | `#F0A73A` | **accent**: primary action, active tab, focus |
| `--vs-sodium-soft` | `#FBEBD2` | `#3A2C14` | accent backgrounds |
| `--vs-verified` | `#1B7F66` | `#46C29D` | semantic: verified / pass / confirmed |
| `--vs-incident` | `#B8362D` | `#F06A5E` | semantic: incident / fail / critical |
| `--vs-pending` | `#5B5FC7` | `#9A9DF5` | semantic: proposed / pending |
| `--vs-hex` | `#9FB0CC` | `#3C4E73` | H3 hexagon grid strokes |

Semantic colors are never used as decoration. Incident categories use `--vs-incident` in shape (pin, stripe) as well as color.

## Type

| Role | Face | Settings |
|---|---|---|
| Display | **Archivo** (Google Fonts, `wdth` 112–125) | 700–800, tight tracking (-0.01em), signage feel; headings only |
| Body | **Public Sans** | 400 / 600, 16px base, 1.6 line-height, ~68ch measure |
| Data | **JetBrains Mono** | 400 / 600 for H3 indices, hashes, addresses, gas numbers; `tabular-nums` |

Scale (rem): 0.8125 · 0.875 · 1 · 1.25 · 1.625 · 2.25 · 3.

Uppercase labels: 0.75rem, 600, letter-spacing 0.08em, `--vs-muted`.

## Shape & layout

- Radius: 6px on controls, 10px on panels. No pill-everything.
- Borders over shadows; one shadow level only for floating elements (map popovers).
- The H3 hexagon is the brand motif. Use it for map cells, the logo mark and empty states, never as random decoration.
- Addresses and hashes are always truncated in the middle (`0x8A1f…693D`), in the mono face, with copy affordance.
- Mobile first: 16px gutters; the report flow must work one-handed at 360px width.
