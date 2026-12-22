# 01 · Lógica

> Actualizado: 2026-11-29. Las reglas con su código y sus tests están en el índice
> [docs/ARQUITECTURA.md](../docs/ARQUITECTURA.md) y las reglas de producto vigentes en [CLAUDE.md](../CLAUDE.md).
> Esta pestaña guarda solo las invariantes que ningún archivo concentra.

## Invariantes

- La identidad real nunca se muestra a la red: el alias público se deriva de la cuenta (`src/lib/identidad.ts`).
- Las coordenadas se truncan a ~11 m antes de salir del dispositivo (`src/lib/geo.ts`).
- La evidencia pierde sus metadatos y se comprime en el dispositivo antes de subir (ADR-056, `src/lib/imagen.ts`).
- Lo que se escala a la autoridad no lleva identidad: hash, categoría, zona y coordenada truncada.
- Solo un envío real y aceptado se presenta como aviso a la autoridad; si no, la pantalla lo niega y ofrece llamar (ADR-111).
- El servidor del círculo solo ve sobres cifrados; la clave viaja en el fragmento del enlace.
- Lo simulado se etiqueta dentro del producto.
- La política anti-Sybil se aplica en el cliente y en los contratos con las mismas constantes
  (`src/lib/antisybil-contratos.test.ts`).
