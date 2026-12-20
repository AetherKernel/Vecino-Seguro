# Vecino Seguro — beta

Red vecinal de reporte de seguridad para Lima y Callao. El vecino reporta desde el celular y, con el backend desplegado, la red vecinal lo ve en el
mapa. En lo urgente, tiene botones para llamar al 105, 116 o 106. Nadie ve quién reportó. El aviso a serenazgo,
policía o ambulancia desde la app está en preparación.

> **Complementa al serenazgo donde no llega o no genera confianza. No lo reemplaza.**

**Demo: https://vecino-seguro.vercel.app** · Si llegas en frío: [/landing](https://vecino-seguro.vercel.app/landing).

## Arrancar

```bash
npm install
npm run dev
```

Abre http://localhost:3000. Sin variables de entorno la beta corre en modo simulado, sin servidor propio ni base de datos.
Navegar Inicio, Mapa y Arquitectura nunca pide cuenta; Reportar, Círculo y Cuenta sí la piden cuando el login con
Google está configurado (`src/lib/acceso.ts`). Sin credenciales de Google, la puerta deja pasar todo.

Para verlo como se usa de verdad: DevTools → vista móvil, 375 px de ancho.

## Comandos

```bash
npm run dev       # desarrollo
npm run check     # preflight + validate + docs:check + typecheck + lint + test  ← antes de "listo"
npm run docs      # regenera docs/ARQUITECTURA.md y docs/DECISIONES.md desde src/data
npm run build     # build de producción (lo mismo que corre Vercel)
npm --prefix backend ci && npm run backend:check   # backend (paquete aparte)
docker compose -p vecino-seguro up -d --build      # backend y Postgres en local
```

## Documentación

| Documento | Qué contiene |
| --- | --- |
| [`CLAUDE.md`](CLAUDE.md) | Reglas de trabajo, ramas y PR, qué verificar antes de "listo" |
| [`docs/ARQUITECTURA.md`](docs/ARQUITECTURA.md) | Índice de funcionalidades con su código y sus tests *(generado)* |
| [`docs/DECISIONES.md`](docs/DECISIONES.md) | Bitácora de decisiones con alternativas descartadas *(generado)* |
| [`docs/PROYECTO.md`](docs/PROYECTO.md) | Problema con evidencia, diseño de identidad y monetización |
| [`docs/DESPLIEGUE.md`](docs/DESPLIEGUE.md) | Vercel: panel, variables, CSP y checklist |
| [`docs/PITCH.md`](docs/PITCH.md) | Guion de 5 minutos y preguntas difíciles |
| [`infra/README.md`](infra/README.md) | Google Cloud: Terraform y despliegue del backend (apagados) |
| [`.ai-context/`](.ai-context/llms.txt) | Contexto AI-First: invariantes, entorno, pendientes y riesgos |

El estado de cada pieza (real o simulada) se ve dentro del producto, en la pestaña Arquitectura, y en
`docs/ARQUITECTURA.md`; no se repite aquí para que no se desactualice.
