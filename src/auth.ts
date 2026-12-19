import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { googleConfigurado, secretoAuth } from "@/lib/auth/config";

/**
 * Login con Google (ADR-021).
 *
 * QUE ES Y QUE NO ES. Iniciar sesion NO te identifica ante la red vecinal: tu alias
 * publico sigue siendo `vecino-1234-5678` y es lo unico que ven los demas. La cuenta de
 * Google cumple dos funciones:
 *
 *   1. Continuidad: tu alias se deriva de tu cuenta, asi que entrar desde otro
 *      telefono te devuelve el MISMO seudonimo y tus reportes siguen siendo tuyos.
 *   2. Es la identidad real: ni el nombre ni el correo llegan a la red (ADR-005).
 *
 * DONDE VIVE. La sesion es un JWT en una cookie firmada. El backend (ADR-105) lee esa
 * misma cookie con el mismo AUTH_SECRET y deriva el alias de ella, asi que Vercel
 * conserva este login y reenvia el resto de `/api/...` sin tocar `/api/auth/...`.
 * Ni el correo ni el nombre se guardan en ninguna base de datos.
 *
 * El login es OPCIONAL. Sin AUTH_GOOGLE_ID no se muestra el boton y la app funciona
 * igual con el seudonimo generado en el dispositivo.
 */
export const { handlers, signIn, signOut, auth } = NextAuth({
  // Sin credenciales no se registra el proveedor: asi /api/auth/* no falla,
  // simplemente no ofrece con que entrar.
  providers: googleConfigurado() ? [Google] : [],

  // JWT en cookie, no base de datos.
  session: { strategy: "jwt" },
  secret: secretoAuth(),
  trustHost: true,

  pages: {
    // Ambas apuntan a la raiz, no a /cuenta: con la puerta de acceso (ADR-027) esa ruta
    // esta cerrada para quien no tiene sesion, que es justo el caso de un login fallido.
    // Mandarlo alli lo dejaba viendo la misma puerta sin ninguna explicacion.
    // La puerta lee ?error= y lo traduce.
    signIn: "/",
    error: "/",
  },

  callbacks: {
    jwt({ token, profile }) {
      // `sub` es el identificador estable de la cuenta de Google. Es lo unico que
      // hace falta para derivar siempre el mismo seudonimo.
      if (profile?.sub) token.sub = profile.sub;
      return token;
    },
    session({ session, token }) {
      if (token.sub) session.user.id = token.sub;
      return session;
    },
  },
});
