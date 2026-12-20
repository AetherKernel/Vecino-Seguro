import type { Metadata } from "next";
import Link from "next/link";
import { VistaEventosPublica } from "@/components/landing/VistaEventosPublica";
import { Icono } from "@/components/ui/Icono";
import { EtiquetaEstado, Tarjeta, TituloSeccion } from "@/components/ui/primitivos";
import { ARQUITECTURA, DECISIONES } from "@/lib/arquitectura";
import { CONFIG } from "@/lib/config";

/**
 * Landing auto explicativa — la URL que se comparte con quien nunca oyo hablar del
 * proyecto (ADR-037).
 *
 * El orden de las secciones no es estetico: el problema va antes que la tecnologia, la
 * primera frase no tiene ni una palabra tecnica, las preguntas incomodas se contestan de
 * frente y lo que es real y lo que esta simulado se lee de arquitectura.json.
 *
 * Todo dato numerico sale de src/data/arquitectura.json — nada se escribe a mano aqui,
 * para que la landing no pueda contradecir a la app.
 */

export const metadata: Metadata = {
  title: "Que es Vecino Seguro",
  description:
    "Reportar lo que pasa en tu cuadra en tres toques y sin dar tu nombre. Que problema resuelve, como guarda los reportes y que esta construido de verdad.",
  alternates: { canonical: "/landing" },
};

/** Preguntas que se hacen siempre, con la respuesta ya lista. */
const PREGUNTAS = [
  {
    p: "¿Donde se guardan mis reportes?",
    r: "Hoy, en tu telefono: el servidor propio ya esta escrito pero todavia no esta desplegado, y la app lo dice en cada pantalla. Cuando lo este, los reportes se compartiran entre vecinos y podras descargar o borrar tus datos desde Cuenta.",
  },
  {
    p: "¿Se puede borrar un reporte?",
    r: "Si. Quien lo publico puede borrarlo cuando quiera. En el servidor, borrarlo elimina tambien la sal de su compromiso en el registro: la cadena sigue siendo verificable y ya no se puede asociar a nada.",
  },
  {
    p: "¿Por que no usan una cadena publica?",
    r: "Lo probamos: escribimos contratos y los desplegamos en una red de pruebas. Lo retiramos (ADR-104) porque lo que se escribe en una cadena publica no se puede borrar, y un reporte con ubicacion no deberia ser permanente. Hoy el registro es encadenado por hashes, pero vive en un servidor nuestro.",
  },
  {
    p: "¿Gano algo por reportar?",
    r: "No. No hay puntos, token ni premios. Cada aviso muestra cuantos vecinos lo confirmaron: es la señal de que paso de verdad.",
  },
  {
    p: "¿Que pasa si me roban el telefono y ven la app?",
    r: "No hay nombre, ni telefono, ni correo en lo que se publica: solo un alias tipo vecino-1234-5678. Iniciar sesion con Google sirve para recuperar ese mismo alias en otro telefono, no para identificarte ante los vecinos.",
  },
  {
    p: "¿Esto reemplaza al serenazgo?",
    r: "No, y no queremos. Somos la capa vecinal para donde ellos no llegan o no generan confianza. En una emergencia, llama al 105 (Policia), 116 (Bomberos) o 106 (SAMU). El aviso a serenazgo, policia o ambulancia desde la app esta en preparacion: hoy ninguna autoridad lo recibe.",
  },
] as const;

export default function PaginaLanding() {
  const { meta, problema, registro, limites } = ARQUITECTURA;

  return (
    <div className="space-y-10 pb-4">
      {/* --- 1. Que es, sin una sola palabra tecnica ------------------------ */}
      <header className="px-4 pt-8">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-marca/15 text-marca">
          <Icono nombre="escudo" className="h-7 w-7" />
        </span>

        <h1 className="mt-4 text-3xl font-semibold leading-tight tracking-tight text-texto">
          Vecino Seguro
        </h1>

        {/*
          La prueba de la abuelita: si esta frase necesita que expliques una palabra, la
          frase esta mal. Ni "registro encadenado" ni "hash".
        */}
        <p className="mt-3 text-lg leading-relaxed text-texto">
          Avisa a tu cuadra de lo que acaba de pasar, en tres toques y sin dar tu nombre.
        </p>

        <p className="mt-3 text-sm leading-relaxed text-suave">{problema.tesis}</p>

        <div className="mt-5 flex flex-wrap gap-2">
          <Link
            href="/reportar"
            className="toque inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-alerta px-4 py-3 text-sm font-semibold text-white transition active:scale-[0.99]"
          >
            <Icono nombre="reportar" className="h-4 w-4" />
            Probar un reporte
          </Link>
          <Link
            href="/mapa"
            className="toque inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-borde bg-superficie px-4 py-3 text-sm font-semibold text-texto transition active:scale-[0.99]"
          >
            <Icono nombre="mapa" className="h-4 w-4" />
            Ver el mapa
          </Link>
        </div>

        <p className="mt-3 text-xs text-tenue">
          Lectura completa: 2 minutos. No hace falta crear cuenta para mirar.
        </p>
      </header>

      {/* --- 1.b El gancho: eventos en vivo, abiertos (ADR-039) ------------ */}
      <section className="px-4">
        <VistaEventosPublica />
      </section>

      {/* --- 2. El problema, con fuente al lado ---------------------------- */}
      <section className="px-4">
        <TituloSeccion>El problema</TituloSeccion>
        <div className="space-y-2">
          {problema.evidencia.map((e) => (
            <Tarjeta key={e.dato} className="p-3.5">
              <p className="text-sm font-medium leading-snug text-texto">{e.dato}</p>
              <p className="mt-1 text-xs leading-relaxed text-suave">{e.detalle}</p>
              <p className="mt-2 text-[11px] text-tenue">Fuente: {e.fuente}</p>
            </Tarjeta>
          ))}
        </div>
      </section>

      {/* --- 3. La solucion, contada como storyboard ----------------------- */}
      <section className="px-4">
        <TituloSeccion>Como funciona</TituloSeccion>
        <ol className="space-y-2">
          {[
            {
              icono: "reportar" as const,
              t: "Reportas en tres toques",
              d: "Eliges que paso, adjuntas una foto si puedes y la ubicacion se toma sola. Sin formularios, sin registro.",
            },
            {
              icono: "registro" as const,
              t: "Queda guardado con fecha y hora",
              d: "Tu reporte entra en un registro donde cada entrada enlaza con la anterior, asi que nadie lo cambia a escondidas. Y tu puedes borrarlo cuando quieras.",
            },
            {
              icono: "personas" as const,
              t: "Tu cuadra se entera al instante",
              d: "Aparece en el mapa del vecindario. Si hay alguien de tu circulo cerca, recibe el aviso con su telefono a un toque.",
            },
            {
              icono: "megafono" as const,
              t: "Y si es urgente, llamas",
              d: "Tienes botones para llamar al 105, 116 o 106. El aviso a serenazgo, policia o ambulancia desde la app esta en preparacion.",
            },
          ].map((paso, i) => (
            <li key={paso.t} className="tarjeta flex gap-3 p-3.5">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-superficie-alta text-marca">
                <Icono nombre={paso.icono} className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-medium text-texto">
                  <span className="mr-1.5 text-tenue tabular-nums">{i + 1}.</span>
                  {paso.t}
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-suave">{paso.d}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* --- 4. El registro: la pregunta esceptica, de frente --------------- */}
      <section className="px-4">
        <TituloSeccion>¿Por que un registro encadenado?</TituloSeccion>

        <Tarjeta className="p-4">
          <p className="text-sm leading-relaxed text-texto">{registro.porQue}</p>

          <ul className="mt-4 space-y-2.5">
            {registro.usos.map((uso) => (
              <li key={uso.titulo} className="flex gap-2.5">
                <Icono nombre="check" className="mt-0.5 h-4 w-4 shrink-0 text-marca" />
                <p className="text-xs leading-relaxed text-suave">
                  <strong className="font-medium text-texto">{uso.titulo}.</strong>{" "}
                  {uso.detalle}
                </p>
              </li>
            ))}
          </ul>
        </Tarjeta>

        {/* El reality check, dicho por nosotros antes que por quien nos lee. */}
        <Tarjeta className="mt-2 border-ambar/30 bg-ambar/5 p-3.5">
          <p className="text-xs leading-relaxed text-suave">
            <strong className="font-semibold text-ambar">Lo que el registro NO resuelve aqui:</strong>{" "}
            que el reporte sea cierto. Garantiza el orden y que nadie lo cambio a escondidas, no
            que haya pasado. Para eso esta la corroboracion de vecinos y el limite anti-Sybil — y
            aun asi es parcial, como decimos abajo.
          </p>
        </Tarjeta>
      </section>

      {/* --- 5. Que es real y que esta simulado --------------------------- */}
      <section className="px-4">
        <TituloSeccion>Que funciona de verdad hoy</TituloSeccion>
        <p className="mb-2 text-xs leading-relaxed text-suave">
          Quien descubre solo que algo era simulado desconfia de todo lo demas. Esta es la
          lista completa, sin filtrar, y es la misma que ve el equipo en el repositorio.
        </p>
        <Tarjeta className="divide-y divide-borde p-0">
          {limites.map((l) => (
            <div key={l.tema} className="px-4 py-3">
              <p className="text-sm font-medium text-texto">{l.tema}</p>
              <p className="mt-1 text-xs leading-relaxed text-suave">
                <span className="font-medium text-marca">Hoy:</span> {l.queHacemos}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-suave">
                <span className="font-medium text-ambar">Falta:</span> {l.queFaltaria}
              </p>
            </div>
          ))}
        </Tarjeta>
      </section>

      {/* --- 6. Preguntas frecuentes, ya contestadas ----------------------- */}
      <section className="px-4">
        <TituloSeccion>Lo que seguro te estas preguntando</TituloSeccion>
        <div className="space-y-2">
          {PREGUNTAS.map((q) => (
            <details key={q.p} className="tarjeta group p-0">
              <summary className="toque flex cursor-pointer items-center justify-between gap-3 px-4 py-3 text-sm font-medium text-texto">
                {q.p}
                <Icono
                  nombre="flecha"
                  className="h-4 w-4 shrink-0 rotate-90 text-tenue transition group-open:-rotate-90"
                />
              </summary>
              <p className="px-4 pb-3.5 text-xs leading-relaxed text-suave">{q.r}</p>
            </details>
          ))}
        </div>
      </section>

      {/* --- 7. Para quien es --------------------------------------------- */}
      <section className="px-4">
        <TituloSeccion>Para quien</TituloSeccion>
        <Tarjeta className="divide-y divide-borde p-0">
          {problema.usuarios.map((u) => (
            <div key={u.perfil} className="px-4 py-3">
              <p className="text-sm font-medium text-texto">{u.perfil}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-suave">{u.necesidad}</p>
            </div>
          ))}
        </Tarjeta>
      </section>

      {/* --- 8. Entrar a la app ------------------------------------------- */}
      <section className="px-4">
        <Link
          href="/arquitectura"
          className="tarjeta flex items-center gap-3 px-4 py-3.5 transition active:scale-[0.99]"
        >
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-superficie-alta text-info">
            <Icono nombre="arquitectura" className="h-4 w-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-medium text-texto">
              Como esta construido, en detalle
            </span>
            <span className="block text-xs text-tenue">
              Capas, backend, las {DECISIONES.length} decisiones con sus alternativas
              descartadas y los limites declarados
            </span>
          </span>
          <Icono nombre="flecha" className="h-4 w-4 shrink-0 text-tenue" />
        </Link>
      </section>

      <footer className="px-4">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-tenue">
          <span>
            {meta.nombre} {meta.version}
          </span>
          <span aria-hidden>·</span>
          <span>Hackathon Ethereum Lima 2026</span>
          <span aria-hidden>·</span>
          <span className="inline-flex items-center gap-1">
            Registro de reportes
            <EtiquetaEstado estado={CONFIG.modoRegistro === "api" ? "listo" : "simulado"} />
          </span>
        </div>
      </footer>
    </div>
  );
}
