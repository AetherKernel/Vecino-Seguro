# Pitch y demo — Vecino Seguro

Objetivo: 5 minutos de pitch + demo, y aguantar preguntas.
Borrador para que el equipo lo valide antes de presentar.

---

## Estructura de 5 minutos

### 0:00 – 0:45 · El problema, con una cifra que duele

> "En San Juan de Lurigancho hay un agente de serenazgo por cada 5,600 habitantes.
> En San Isidro la proporción es otra. Y el 57% de peruanos desconfía del serenazgo.
> Existen apps municipales —Alerta Surco, Alerta Chorrillos— pero todas dependen del
> mismo serenazgo para reportar, validar y responder. Donde el serenazgo es débil o no
> genera confianza, no hay producto."

No abrir con la tecnología. Abrir con el vacío.

### 0:45 – 1:15 · Qué construimos, en una frase

> "Vecino Seguro es una red vecinal donde reportas en tres toques, tu aviso queda en un
> registro que delata si alguien lo altera, y la red solo ve un alias, nunca tu nombre.
> Si es urgente, llamas al 105, 116 o 106 desde la app. El aviso directo a serenazgo o
> policía está en preparación."

Si preguntan por el login: navegar la app —Inicio, Mapa, Arquitectura— no pide cuenta. Solo
reportar la pide, y entrar con Google no es identificarse ante la red: sirve para que el alias
sea el mismo en cualquier teléfono y para que una persona no pueda inventarse cien.

La frase clave, repetirla al cerrar: **complementamos al serenazgo donde no llega, no lo reemplazamos.**

### 1:15 – 3:15 · Demo en vivo

Guion exacto (ensayarlo con cronómetro):

1. **Inicio** — se abre directo, sin ninguna puerta: las cifras del problema están dentro del
   producto, con su fuente. Frase clave: "esto se navega sin cuenta".
2. **Reportar** — al tocarlo sin sesión aparece el pedido de cuenta. Entrar con Google y
   aceptar los términos (borrador en revisión legal). Frase clave: "entrar no te identifica ante
   la red; el alias es lo único que ven los demás". Categoría → foto → ubicación → publicar.
3. **Comprobante** — "queda un número de registro y una huella. La huella no lleva tu nombre
   ni tu ubicación. La coordenada se redondea a unos 100 metros antes de salir del teléfono."
4. **Confirmación** — desde un segundo teléfono, "Yo también lo vi". "No hay puntos ni premios:
   lo que da valor a un aviso es que otro vecino, a menos de 300 metros, lo confirme."
5. **Mapa** — el reporte aparece georreferenciado junto a los demás. Si el panel de sismos
   está activo, señalarlo: "cuando varios vecinos reportan un sismo en la misma media hora,
   la app arma el mapa de quién lo sintió, tipo 'Did You Feel It?' del USGS. Ojo con la
   frase exacta: **cuenta reportes, no mide sismos.** No tenemos acelerómetros y no vamos
   a fingir que sí."
6. **Cuenta → Tus datos** — "puedes descargar o borrar todo lo que guardamos de ti".
7. **Arquitectura** — cerrar aquí. Es el diferenciador: mostrar el estado real de cada módulo,
   los límites declarados y la bitácora de decisiones.

### 3:15 – 4:00 · Por qué un registro por hashes y no una blockchain

> "Un aviso vecinal tiene que poder borrarse: es un derecho de quien lo escribió. En una cadena
> pública no se borra. Nuestro registro encadena huellas: si alguien edita una entrada, la
> cadena deja de cuadrar, y si tú borras tu aviso, su huella ya no se puede asociar contigo."

### 4:00 – 4:40 · Los límites, dichos por nosotros

Esto suma, no resta. Un jurado que descubre solo que algo es falso castiga el doble.

- El anti-Sybil del MVP es rate-limit + corroboración. Un adversario con varios dispositivos
  todavía puede farmear. La prueba de presencia criptográfica es roadmap.
- La revelación selectiva es una demostración del mecanismo, no una integración con el Poder Judicial.
- El backend está construido y probado en local, pero todavía no está desplegado.
- El aviso a la autoridad está en preparación: el contrato de integración está escrito, pero no hay
  convenio municipal y hoy ninguna autoridad lo recibe.

Todo eso está etiquetado dentro del producto, en la pestaña Arquitectura → Entrega.

### 4:40 – 5:00 · Cierre y modelo

> "La seguridad básica es gratis. Pagan aseguradoras por mapas de riesgo anonimizados, comercios por ser
> punto seguro, juntas vecinales por analítica, gobiernos y ONGs por datos agregados de zona."

Cerrar repitiendo la frase clave.

---

## Preguntas difíciles y cómo responderlas

**"¿Esto no se llena de reportes falsos?"**
> Tres frenos: máximo 3 reportes por hora por cuenta, 15 minutos de espera para repetir zona, y
> confirmación solo desde otra cuenta cerca y a tiempo. Además, tres denuncias distintas ocultan
> un aviso hasta que una persona lo revise. ¿Es a prueba de todo? No: alguien con varios
> dispositivos puede confirmarse a sí mismo.

**"¿Por qué no blockchain?"**
> Porque lo que un vecino publica tiene que poder borrarse. El registro encadenado permite
> detectar alteraciones sin publicar datos en ninguna cadena. Su límite: quien administra la
> base podría reescribir la cadena entera; para evitarlo habría que publicar periódicamente su
> último eslabón fuera de nuestro control, y eso no está hecho.

**"¿No estarían fomentando el vigilantismo?"**
> El producto no organiza respuestas: informa a la cuadra y deja la emergencia a la autoridad,
> con la llamada a un toque. El aviso directo desde la app está en preparación.
> Y no es una denuncia anónima sin freno: cada aviso sale de una cuenta, con límites, y
> cualquiera puede reportarlo.

**"¿Y la privacidad del reportante?"**
> La coordenada se redondea a unos 100 metros antes de salir del teléfono y la foto pierde sus
> metadatos. El servidor guarda una dirección seudónima, no tu correo. Puedes descargar o
> borrar todo desde la app.

**"¿El círculo de cuidado no es una app de vigilancia?"**
> Es la pregunta correcta y no tenemos una respuesta completa; está escrita como pendiente
> en nuestra bitácora. Lo que sí hicimos: compartir la ubicación lo decide quien la comparte,
> no quien la recibe, y se revoca cuando quiera. Es la única parte de la app que exige cuenta,
> precisamente porque maneja teléfonos y ubicaciones de terceros. Pero el consentimiento
> revocable es el mínimo, no la solución: una herramienta que muestra dónde está tu familia
> sirve igual para cuidar que para controlar, y eso se resuelve con diseño de producto, no
> con código. Por eso está marcada como decisión abierta.

**"¿Detectan sismos de verdad?"**
> No, y no lo decimos de otra forma. Agregamos lo que reportan los vecinos: si dos o más
> personas distintas dicen "lo sentí" en media hora, mostramos el mapa por zonas y la
> intensidad más repetida. Es el modelo del "Did You Feel It?" del USGS. Un detector real
> es procesamiento de señal sobre miles de acelerómetros: otro proyecto. Lo interesante es que
> la categoría reutiliza toda la infraestructura que ya construimos.

**"¿Qué construyeron ustedes y qué es librería?"**
> El dominio completo (hash canónico, geometría de zonas, política anti-Sybil) es propio y tiene
> tests. Los adaptadores de registro y storage están detrás de interfaces. La pestaña Arquitectura
> muestra el estado real de cada módulo — pueden auditarlo ahí mismo.

---

## Antes de presentar

- [ ] Cuenta → **Reiniciar datos de demostración** (deja la red sembrada y limpia)
- [ ] Probar el flujo completo en el teléfono con el que se va a demostrar
- [ ] Permitir la ubicación en el navegador **antes** de subir al escenario
- [ ] Tener el plan B: si falla el GPS, el botón "Usar ubicación de demo" ya está en el flujo
- [ ] Grabar un video de respaldo de la demo completa
- [ ] Abrir la pestaña Arquitectura una vez para que las secciones queden en caché
