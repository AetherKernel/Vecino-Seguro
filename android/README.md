# App de Android (Trusted Web Activity, ADR-110)

La app de Android es la misma web, empaquetada con [Bubblewrap](https://github.com/GoogleChromeLabs/bubblewrap).
Aquí solo vive la configuración (`twa-manifest.json`); el proyecto de Android se genera a partir de ella y no se
versiona.

## Lo que decide o crea una persona del equipo

- El identificador del paquete (propuesto: `pe.vecinoseguro.app`). Después de publicar no se puede cambiar.
- El dominio definitivo (la configuración usa `vecino-seguro.vercel.app`).
- La cuenta de Play Console (US$ 25).
- La clave de subida (`android.keystore`) y sus contraseñas: se guardan fuera del repo.

## Antes de generar el paquete

La web publicada tiene que servir:

- `/manifest.webmanifest` con los íconos PNG de 192 y 512 px;
- `/.well-known/assetlinks.json`;
- `/privacidad` con la política aprobada (hoy muestra que es un borrador) y `/borrar-cuenta`.

Si cambian el dominio o el paquete, se cambian a la vez en `twa-manifest.json` y en
`public/.well-known/assetlinks.json` (hay un test que compara el paquete).

## Generar el AAB

Desde esta carpeta, con Node instalado (Bubblewrap ofrece instalar el JDK y el SDK de Android la primera vez):

```bash
npx @bubblewrap/cli@1.28.1 update --skipVersionUpgrade
```

Antes de compilar, comprobar en el `app/build.gradle` generado que `targetSdkVersion` sea **36**. `twa-manifest.json`
no tiene un campo para eso: lo fija la plantilla de la versión de Bubblewrap que se use (la 1.28.1 fija 36).

```bash
npx @bubblewrap/cli@1.28.1 build
```

La primera vez pide crear la clave de subida. El resultado es `app-release-bundle.aab`.

En cada versión siguiente se sube `appVersion` y `appVersionCode` en `twa-manifest.json`.

## Enlazar la app con la web

1. Subir el AAB a una pista de prueba interna en Play Console.
2. Copiar la huella **SHA-256** de *Play App Signing* (Integridad de la app → Firma de apps).
3. Reemplazar `PENDIENTE_HUELLA_SHA256_DE_PLAY_APP_SIGNING` en `public/.well-known/assetlinks.json` y desplegar.
4. Instalar desde la pista de prueba y confirmar que la app abre sin la barra de Chrome.

Mientras la huella sea el valor pendiente, Android no puede verificar el vínculo y la app muestra la barra del
navegador.
