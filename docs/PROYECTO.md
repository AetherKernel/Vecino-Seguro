# Vecino Seguro — problema, diseño y monetización

> Contexto de producto que no está en el código. La interfaz cita la sección 1 como fuente de sus datos de impacto.
> Lo que está construido se describe en [ARQUITECTURA.md](ARQUITECTURA.md); los riesgos vigentes, en
> [.ai-context/05-pendientes.md](../.ai-context/05-pendientes.md).

---

## 1. El problema (con evidencia)

- **Cobertura desigual de serenazgo**: San Juan de Lurigancho tiene 5,600 hab/agente; Villa El Salvador, Comas, San Juan de Miraflores, Chorrillos, El Agustino, Carabayllo y San Martín de Porres superan 2,000 hab/agente. En distritos como San Isidro o Miraflores la proporción es mucho menor. En zonas de estos conos, el serenazgo simplemente no llega a tiempo o no existe.
- **Desconfianza institucional**: 57% de peruanos desconfía del serenazgo (IEP, 2025). Casos recientes de corrupción dentro del propio servicio (ej. agentes de San Román acusados de robo agravado, prisión preventiva).
- **Ya existen apps municipales** (Alerta Surco, Alerta Chorrillos, Alerta Pueblo Libre, etc.) pero dependen 100% del serenazgo para todo: reportar, validar y responder. No resuelven el vacío donde el serenazgo es débil o no confiable.
- **No existe un producto real** (en Perú ni afuera) que combine: geolocalización + evidencia verificable + validación sin depender de una sola institución. Los proyectos más cercanos (ResPública Seguridad en Argentina, AnonReport en GitHub, Hivemapper/DePIN) resuelven partes del problema pero ninguno junta todas las piezas.

---

---

## 2. Decisión de diseño (acordada con el equipo para el MVP)

**No se puede anonimizar todo.** Se cede parte del cifrado a cambio de que el proyecto sea legalmente útil y no se convierta en "solo una alerta sin consecuencias". El diseño final es híbrido:

| Elemento | Cómo funciona |
|---|---|
| **Identidad** | Pseudónima por defecto (un alias, no el nombre). Nadie ve quién reportó. |
| **Revelación selectiva** | El vínculo alias↔identidad real se guardaría cifrado. Solo se desbloquea con consentimiento del propio usuario o una solicitud judicial verificable (esquema de firma múltiple: usuario + plataforma + autoridad). No es anonimato total ni identificación total — es revelación bajo condición. |
| **Doble ruta de respuesta** | El reporte notifica a la red vecinal Y, con un botón aparte, puede escalar directamente a serenazgo/policía/ambulancia. No se elimina la autoridad, se añade una capa paralela. El aviso institucional está en preparación: hoy la app ofrece llamar al 105, 116 o 106. |
| **Confirmación** | Un aviso queda confirmado cuando otro vecino reporta lo mismo cerca y a tiempo, o pulsa "Yo también lo vi" estando ahí. No hay puntos ni premios (ADR-109): premiar volumen invita a inventar avisos. |
| **Evidencia** | El backend guarda el reporte en Postgres y anota en un registro encadenado por hashes una huella que no contiene datos personales (ADR-105). El registro permite detectar alteraciones; al borrar un reporte, su huella deja de poder asociarse. |

---

## 3. Modelo de monetización

El vecino nunca paga. El dinero entra por el lado institucional/comercial:

- **Aseguradoras** pagan por acceso a mapas de riesgo agregados y anonimizados por zona.
- **Comercios locales** pagan comisión por aparecer como "punto seguro".
- **Juntas vecinales / condominios** pagan suscripción premium (analítica, soporte, contactos ilimitados).
- **Gobiernos regionales / ONGs** compran reportes agregados de zonas de riesgo (sin exponer identidades).
- **Fondos de impacto** para sostener el desarrollo inicial.

---
