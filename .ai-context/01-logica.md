# 01 · Lógica

> Proyecto: **Vecino Seguro** · Actualizado: 2026-11-29 · Fuente detallada: [docs/ARQUITECTURA.md](../docs/ARQUITECTURA.md)
> (generado desde `src/data/arquitectura.json`) y [docs/PROYECTO.md](../docs/PROYECTO.md).

## Qué hace

Red vecinal de reportes de seguridad para Lima y Callao. Complementa al serenazgo y la policía, no los reemplaza.
El vecino reporta en tres pasos (categoría → evidencia → ubicación), la red vecinal lo ve en el mapa y, si quiere,
lo escala a la autoridad con un folio.

## Reglas del dominio

| Regla | Detalle | Código |
|---|---|---|
| Categorías cerradas | 0 actividad sospechosa, 1 infraestructura en riesgo, 2 sismo sentido. Los índices nunca se reordenan | `src/lib/categorias.ts` |
| Ubicación truncada | Las coordenadas se truncan a ~11 m antes de salir del dispositivo; el distrito se estima en el dispositivo (49 distritos de referencia) y el vecino puede corregirlo | `src/lib/geo.ts`, `src/lib/zonas.ts` |
| Hash canónico | SHA-256 del JSON canónico (CID + coordenadas en microgrados + categoría + timestamp) | `src/lib/hash.ts` |
| Anti-Sybil | Máximo 3 reportes por pseudónimo por hora y 15 min de espera en la misma zona | `src/lib/antisybil.ts` |
| Corroboración | Otro pseudónimo distinto a ≤ 300 m y ≤ 30 min corrobora: la recompensa base (10) se multiplica por 1.5 | `src/lib/antisybil.ts` |
| Sismos | Dos o más vecinos distintos en 30 min muestran el agregado por zona. Cuenta reportes, no detecta sismos | `src/lib/sismos.ts` |
| Círculo de cuidado | Posición compartida cifrada de extremo a extremo; la clave viaja en el fragmento del enlace y el servidor solo ve sobres opacos con TTL | `src/lib/circulo*.ts` |
| Vínculo de identidad | Cifra el vínculo con AES-128-GCM y devuelve su compromiso SHA-256. Aún no conectado (ADR-103) | `src/lib/vinculo-identidad.ts` |

## Invariantes

- La identidad real nunca se muestra a la red: el alias público se deriva de la cuenta de Google.
- Lo simulado se etiqueta dentro del producto (`EtiquetaSimulado`).
- La evidencia pierde sus metadatos (EXIF) y se comprime en el dispositivo antes de subir (ADR-056).
- Lo que se escala a la autoridad no incluye identidad: hash, categoría, zona y coordenada truncada.

## En transición

El equipo decidió retirar Arbitrum Sepolia (2026-11). Mientras no exista el ADR que lo formalice (VS-01 en
[05](05-pendientes.md)), el anclaje, la recompensa VSG y el grifo de gas siguen en el código. El reemplazo propuesto
es un backend con Postgres y un registro encadenado por hashes ([02](02-arquitectura.md)).
