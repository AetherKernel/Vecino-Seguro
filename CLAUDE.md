# Vecino Seguro — reglas de trabajo para agentes y personas

Fuente única de las reglas operativas del repositorio. `AGENTS.md` solo apunta aquí.
Red vecinal de reportes de seguridad para Lima y Callao (Next.js en Vercel). Complementa al serenazgo y a la policía,
no los reemplaza.

## Qué manda cuando dos fuentes se contradicen

1. El código, los tests y la configuración: describen lo que existe **hoy**.
2. Lo que el equipo pide explícitamente en la conversación.
3. Este archivo.
4. `src/data/decisiones.json`: por qué el código es así.

Si una fuente de abajo contradice a una de arriba, se corrige la de abajo o se avisa; no se sobrescribe en silencio.
Lo deseado, lo propuesto y lo pendiente nunca se redacta en el repo como si ya existiera.

## Pendientes y responsables: GitHub Projects

Los pasos, los próximos pasos y el responsable de cada cambio viven en el Project
[PY-Vecino-Seguro](https://github.com/orgs/AetherKernel/projects/3), no en archivos del repo.

- Cada tarea es un ítem con responsable (Assignees), Status, Deadline y su motivo. Las decisiones pendientes también.
- La rama y el PR de una tarea enlazan su ítem (o su issue); al fusionar, el ítem pasa a Done.
- Ningún documento del repo mantiene listas de pendientes. `.ai-context/05-pendientes.md` solo enlaza el Project y
  guarda los riesgos vigentes, que describen el estado actual del código.

## Reglas de producto vigentes (verificadas en el código)

| Regla | Dónde se fija |
|---|---|
| Tres categorías cerradas: `actividad_sospechosa` (0), `infraestructura` (1), `sismo_sentido` (2). No se renombran ni reordenan: la base de datos ya las guarda | `src/lib/categorias.ts` |
| Seis pestañas: Inicio, Mapa, Reportar, Círculo, Cuenta, Arquitectura. Círculo solo aparece con sesión (ADR-102). No agregar más | `src/components/navegacion/BarraPestanas.tsx` |
| Reportar, Círculo y Cuenta exigen sesión; sin credenciales de Google configuradas, la puerta deja pasar todo | `src/lib/acceso.ts` |
| Sismos: agregado comunitario de reportes, nunca un detector propio (ADR-019) | `src/lib/sismos.ts` |
| Identidad pseudónima: la identidad real no se muestra a la red ni entra al registro por hashes | `src/lib/identidad.ts` |
| Publicar, corroborar y denunciar exigen haber aceptado la versión vigente de los términos; las casillas opcionales van desmarcadas (ADR-108) | `src/lib/api/contrato.ts`, `backend/src/app.ts` |
| Tres denunciantes distintos ocultan un aviso hasta revisión manual (ADR-108) | `src/lib/api/contrato.ts` |
| Sin puntos, saldo ni recompensas: cada aviso muestra cuántos vecinos lo confirmaron (ADR-109) | `src/lib/antisybil.ts` |
| Lo simulado se etiqueta dentro del producto con `EtiquetaSimulado` y figura en `limites` de `arquitectura.json` | `src/components/ui/primitivos.tsx` |

Ampliar el alcance (categorías, pestañas, datos que se recolectan) es una decisión: se registra antes de construirla
y la valida una persona.

## Registro de decisiones

Toda decisión no trivial se agrega a `src/data/decisiones.json` **antes o al momento** de implementarla. Es no trivial
si elige una librería, servicio o formato de datos; cambia una interfaz que otra capa implementa; fija un límite, una
constante económica o una regla de negocio; sacrifica algo (privacidad, tiempo, exactitud); o alguien podría haber
elegido lo contrario. Renombrar, corregir un typo o ajustar un padding no lo es.

- Formato: lo valida `scripts/validate-data.mjs` (`npm run validate`): `id` `ADR-NNN` único y consecutivo al mayor
  existente, `estado` (`propuesta | aceptada | reemplazada | revertida`), al menos una alternativa descartada con su
  motivo, consecuencias, reversibilidad, costo de revertir, criterios y evidencia.
- `requiere_validacion_humana: true` (con `nota_para_humano`) para: lo que la capa de contratos tenga que implementar
  igual, constantes económicas, privacidad o identidad, y lo que se haría distinto con más contexto de negocio.
- `docs/DECISIONES.md` y `docs/ARQUITECTURA.md` **se generan** desde `src/data/` con `npm run docs`; no se editan a
  mano. `npm run docs:check` falla si quedaron desincronizados.

## Reglas de código

- Lo que una capa puede reemplazar vive detrás de una interfaz (`src/lib/registro`, `src/lib/storage`, y en el backend el
  puerto `Repositorio`). Las pantallas importan `obtenerAdaptadorDeRegistro()`, nunca un adaptador concreto.
- Las reglas de negocio son funciones puras con tests: reciben `ahora` como parámetro y no tocan React ni `window`.
- Las codificaciones de bytes (hex, base64url) salen de `src/lib/codificacion.ts`; no se reescriben en cada módulo.
- TypeScript estricto sin `any`; `noUncheckedIndexedAccess` está activo.
- Sin dependencias nuevas sin ADR.
- Español en la interfaz y en los nombres de dominio (`Reporte`, `zonaId`); los términos técnicos establecidos se
  quedan en inglés (`hash`, `adapter`, `token`).
- Secretos solo en el servidor y sin prefijo `NEXT_PUBLIC_`: `npm run preflight` aborta el build si alguien lo hace.

## Backend (`backend/`)

Paquete aislado (Hono, Postgres, contenedor), con su propio `package.json` y lockfile; ni el lint ni el build de Vercel
lo incluyen. Vercel le reenvía `/api/...` (salvo `/api/auth/...`) cuando existe `BACKEND_URL`.

- **El contrato entre frontend y backend es `src/lib/api/contrato.ts`.** Cambiar una ruta o un tipo se hace ahí y en los
  dos lados, con prueba en los dos.
- Las reglas de negocio (anti-Sybil, geografía, hash, identidad) viven en `src/lib` y el backend las importa: no se
  copian. El servidor decide; el cliente solo avisa antes.
- El esquema cambia solo con una migración nueva en `backend/migrations/`; una migración aplicada no se edita.
- `registro_hashes` es de solo anexar y no lleva datos personales ni coordenadas.
- Infraestructura (Terraform y despliegue) en [infra/README.md](infra/README.md): escrita y apagada.

## Ramas y PR

- `main`: estable; Vercel despliega producción desde aquí.
- `staging`: integración y marcha blanca. Todo cambio entra primero aquí.
- Ramas cortas por tarea, desde `staging`: `feat/<issue>-<tema>` y `fix/<issue>-<tema>`
  (por ejemplo `fix/12-invitacion-caduca`). Opcionales por persona: `dev/<usuario-de-github>` en minúsculas.
- Flujo: PR de la rama de tarea → `staging` con CI en verde y una revisión; luego PR `staging` → `main`.
- Las protecciones de rama (revisión obligatoria, CI requerido, sin push directo a `main`) se configuran a mano en
  GitHub → Settings → Branches; este repo no las cambia.

## Antes de decir "listo"

```bash
npm run check                         # preflight + validate + docs:check + typecheck + lint + test
npm run build                         # lo mismo que corre Vercel
npm --prefix backend ci && npm run backend:check   # si tocaste backend/ o src/lib
```

Sin `DATABASE_URL_PRUEBAS` las pruebas de integración con Postgres se saltan; el CI las corre contra Postgres 16.

Si algo falla, no está listo; se dice qué falló. Para cambios de interfaz: revisar a 360 px de ancho, sin scroll
horizontal ni botones de menos de 44 px.

## Historial

Todo el histórico del proyecto se conserva en los commits del repositorio (y en sus PR), no en documentos dentro del
repositorio. El código y su documentación viven solo en GitHub: no hay copias del código en Google Drive ni en otro
lugar.

**Design System (`docs/design-system/`), en transición:** hoy su responsable (`kiaravicenter-a11y`) lo actualiza en la
carpeta del proyecto en Google Drive, que es la fuente vigente, y la copia del repo puede ir atrasada. Cuando termine
esos cambios, se llevan al repo; desde entonces lo mantiene directamente aquí, el repo pasa a ser la única fuente y la
copia de Drive se retira. Mientras tanto, no se edita `docs/design-system/` del repo sin coordinarlo con su responsable.

- No se mantienen bitácoras, changelogs, registros de sesión, tablas de "hechos" ni notas de "se retiró / se
  agregó" en archivos. Los documentos describen solo el estado actual.
- El mensaje de commit dice qué cambió y por qué, y cita la issue o el ADR. Para recuperar algo retirado:
  `git log --follow -- <ruta>` y `git show <commit>:<ruta>`.
- Lo resuelto se cierra en el Project; el commit que lo resuelve es su registro.
- `src/data/decisiones.json` no es historial: es el registro formal de decisiones que la app muestra y el validador
  exige. Una decisión reemplazada cambia su `estado`; no se anota "qué pasó después" en otros archivos.

## Contexto AI-First

`.ai-context/` guarda solo lo que no está en otro lado: invariantes, entorno, almacenamiento, pendientes y riesgos.
Tras un cambio técnico se actualiza la pestaña afectada y se corre el sync del workspace.

## Cómo comunicarse

Por etapas, en viñetas cortas, con la fuente de cada dato. Ante una duda real se pregunta; ante una asunción
razonable se declara y se sigue. Los fallos se reportan tal cual.
