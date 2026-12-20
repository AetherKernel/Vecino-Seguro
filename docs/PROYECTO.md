# Vecino Seguro — problema, diseño y monetización

> Contexto de producto que no está en el código. La interfaz cita la sección 1 como fuente de sus datos de impacto.
> Lo que está construido se describe en [ARQUITECTURA.md](ARQUITECTURA.md); los riesgos vigentes, en
> [.ai-context/05-pendientes.md](../.ai-context/05-pendientes.md).

---

## 1. El problema (con evidencia)

- **Cobertura desigual de serenazgo**: San Juan de Lurigancho tiene 5,600 hab/agente; Villa El Salvador, Comas, San Juan de Miraflores, Chorrillos, El Agustino, Carabayllo y San Martín de Porres superan 2,000 hab/agente. En distritos como San Isidro o Miraflores la proporción es mucho menor. En zonas de estos conos, el serenazgo simplemente no llega a tiempo o no existe.
- **Desconfianza institucional**: 57% de peruanos desconfía del serenazgo (IEP, 2025). Casos recientes de corrupción dentro del propio servicio (ej. agentes de San Román acusados de robo agravado, prisión preventiva).
- **Ya existen apps municipales** (Alerta Surco, Alerta Chorrillos, Alerta Pueblo Libre, etc.) pero dependen 100% del serenazgo para todo: reportar, validar y responder. No resuelven el vacío donde el serenazgo es débil o no confiable.
- **No existe un producto real** (en Perú ni afuera) que combine: geolocalización + blockchain + validación sin depender de una sola institución. Los proyectos más cercanos (ResPública Seguridad en Argentina, AnonReport en GitHub, Hivemapper/DePIN) resuelven partes del problema pero ninguno junta todas las piezas.

---

---

## 2. Decisión de diseño (acordada con el equipo para el MVP)

**No se puede anonimizar todo.** Se cede parte del cifrado a cambio de que el proyecto sea legalmente útil y no se convierta en "solo una alerta sin consecuencias". El diseño final es híbrido:

| Elemento | Cómo funciona |
|---|---|
| **Identidad** | Pseudónima por defecto (wallet, no nombre). Nadie ve quién reportó. |
| **Revelación selectiva** | El vínculo wallet↔identidad real se guarda cifrado. Solo se desbloquea con consentimiento del propio usuario o una solicitud judicial verificable (esquema de firma múltiple: usuario + plataforma + autoridad). No es anonimato total ni identificación total — es revelación bajo condición. |
| **Doble ruta de respuesta** | El reporte notifica a la red vecinal Y, con un botón aparte, puede escalar directamente a serenazgo/policía/ambulancia. No se elimina la autoridad, se añade una capa paralela. |
| **Token / recompensa** | **Retirado de la interfaz el 20/12/2026 (ADR-109).** La idea original: deja de ser "2 tokens por hora" sin condición. Se acerca a un modelo de **prueba de presencia** (proof-of-presence, como Hivemapper con HONEY o DIMO): el token se otorga por actividad verificable (movimiento real de GPS, coincidencia con otros reportes cercanos, límite de frecuencia por wallet), no por tiempo de app abierta. Esto reduce (no elimina del todo) el riesgo de bots farmeando tokens. |
| **Evidencia en blockchain** | Lo que se graba on-chain es el hash del reporte (foto/video vía IPFS + geolocalización + timestamp), no la identidad. Esto da inmutabilidad como prueba, y la identidad se añade solo si se desbloquea el vínculo. |

---

---

## 3. Modelo de monetización

El vecino nunca paga. El dinero entra por el lado institucional/comercial:

- **Aseguradoras** pagan por acceso a mapas de riesgo agregados y anonimizados por zona.
- **Comercios locales** pagan comisión por aparecer como "punto seguro" o por participar en canje de tokens.
- **Juntas vecinales / condominios** pagan suscripción premium (analítica, soporte, contactos ilimitados).
- **Gobiernos regionales / ONGs** compran reportes agregados de zonas de riesgo (sin exponer identidades).
- **Grants** de Arbitrum Foundation / fondos de impacto Web3 para sostener el desarrollo inicial.

---

---

## 4. Estreno: 26 de diciembre de 2026

El proyecto se estrena el **26 de diciembre de 2026** (decisión del 20 de diciembre de 2026). Este apartado describe el
plan de ese día, no lo que ya existe: lo que existe hoy se lee en [ARQUITECTURA.md](ARQUITECTURA.md).

**Debe estar listo en `main` el 26 de diciembre**

- El aviso de emergencia honesto: la pantalla solo dice que la autoridad fue avisada si el envío fue real y el destino lo
  aceptó; en cualquier otro caso dice que NO fue avisada y ofrece llamar al 105 (Policía), 116 (Bomberos) y 106 (SAMU)
  (ADR-111).
- Los reportes guardados solo en el teléfono no prometen que la red vecinal los ve.
- Sin recompensas en la interfaz: ni VSG, ni saldo, ni puntos. Cada aviso muestra cuántos vecinos lo confirmaron (a menos de
  300 m del hecho) y los límites contra el abuso siguen activos (ADR-109 en `staging`; en `main` solo cambió la interfaz).

**No entra en el estreno**

- El backend con Postgres y el registro por hashes: viven en `staging` y no pasan a `main` hasta desplegar el backend
  (`docs/DESPLIEGUE.md`). Sin él, producción perdería el Círculo y los sismos.
- El aviso institucional real a serenazgo, policía o ambulancia: no hay convenio con ningún municipio ni canal conectado.
- Un mapa compartido entre vecinos: mientras la cadena de producción siga en modo simulado (`NEXT_PUBLIC_CHAIN_MODE`), cada
  reporte vive en el teléfono de quien lo hizo.

Los pasos y los responsables de cada pieza siguen en el Project
[PY-Vecino-Seguro](https://github.com/orgs/AetherKernel/projects/3).
