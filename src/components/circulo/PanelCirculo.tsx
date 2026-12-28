"use client";

import { signIn } from "next-auth/react";
import { useState } from "react";
import { BotonConfirmar } from "@/components/ui/BotonConfirmar";
import { useApp } from "@/components/proveedores/AppProvider";
import { useCirculo } from "@/components/proveedores/CirculoProvider";
import { VincularCirculo } from "@/components/circulo/VincularCirculo";
import { useGoogleDisponible } from "@/components/proveedores/SesionProvider";
import { Icono } from "@/components/ui/Icono";
import { Aviso, EtiquetaSimulado } from "@/components/ui/primitivos";
import { obtenerCategoria } from "@/lib/categorias";
import {
  RADIOS_DISPONIBLES_M,
  TEXTO_SOLO_TELEFONO,
  estadoDeContacto,
  puedeTenerUbicacion,
  reporteMasCercano,
  telefonoParaLlamar,
  validarTelefono,
  type ContactoCirculo,
} from "@/lib/circulo";
import { tiempoRelativo } from "@/lib/formato";

/**
 * Circulo de cuidado (ADR-101).
 *
 * Un familiar comparte su ubicacion contigo; si ocurre un reporte cerca de EL, te llega
 * el aviso y su telefono esta a un toque. Quien solo guardo un telefono no tiene ubicacion.
 */

function BotonLlamar({ telefono, ancho = false }: { telefono: string; ancho?: boolean }) {
  return (
    <a
      href={`tel:${telefonoParaLlamar(telefono)}`}
      className={`toque flex items-center justify-center gap-2 rounded-xl bg-marca px-4 text-sm font-semibold text-fondo transition active:scale-[0.98] ${
        ancho ? "w-full" : ""
      }`}
    >
      <Icono nombre="telefono" className="h-4 w-4" />
      Llamar
    </a>
  );
}

function FichaContacto({ contacto }: { contacto: ContactoCirculo }) {
  const { reportes } = useApp();
  const { alternarCompartir, cambiarRadio, eliminarContacto } = useCirculo();
  const [abierto, setAbierto] = useState(false);

  const ahora = Date.now();
  const soloTelefono = !puedeTenerUbicacion(contacto);
  const estado = estadoDeContacto(contacto, ahora);
  const cercano = estado === "en_linea" ? reporteMasCercano(contacto, reportes, ahora) : null;
  const enRiesgo = cercano !== null && cercano.distanciaM <= contacto.radioAvisoM;

  const textoEstado =
    contacto.origen === "vinculo" && contacto.dejoDeCompartir
      ? "Dejó de compartir su ubicación"
      : contacto.origen === "vinculo" && contacto.actualizadoEn === 0
        ? "Esperando que acepte tu código"
        : {
            en_linea:
              contacto.origen === "vinculo"
                ? `Compartiendo · ${tiempoRelativo(contacto.actualizadoEn, ahora)}`
                : "Posición de prueba (simulada)",
            sin_senal: "Sin señal desde hace rato",
            sin_compartir: "No está compartiendo su ubicación",
          }[estado];

  const colorEstado = {
    en_linea: "text-exito",
    sin_senal: "text-ambar",
    sin_compartir: "text-tenue",
  }[estado];

  return (
    <div className={`tarjeta p-4 ${enRiesgo ? "border-alerta/50" : ""}`}>
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-superficie-alta text-sm font-semibold text-suave">
          {contacto.nombre.slice(0, 1).toUpperCase()}
        </span>

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-texto">{contacto.nombre}</p>
          <p className="text-xs text-tenue">{contacto.relacion}</p>
          {soloTelefono ? null : (
            <p className={`mt-1 flex items-center gap-1.5 text-xs ${colorEstado}`}>
              <span className="h-1.5 w-1.5 rounded-full bg-current" />
              {textoEstado}
            </p>
          )}
        </div>

        {contacto.telefono !== "" ? <BotonLlamar telefono={contacto.telefono} /> : null}
      </div>

      {contacto.telefono !== "" ? (
        <p className="mt-2.5 font-mono text-xs text-suave">{contacto.telefono}</p>
      ) : null}

      {soloTelefono ? (
        <p className="mt-2.5 text-sm leading-relaxed text-suave">{TEXTO_SOLO_TELEFONO}</p>
      ) : null}

      {enRiesgo && cercano ? (
        <div className="mt-3 rounded-xl border border-alerta/40 bg-alerta/10 p-3">
          <p className="text-xs font-medium text-texto">
            {obtenerCategoria(cercano.reporte.categoria).nombre} a {cercano.distanciaM} m
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-suave">
            {cercano.reporte.descripcion || "Sin descripción"} ·{" "}
            {tiempoRelativo(cercano.reporte.creadoEn, ahora)}
          </p>
        </div>
      ) : estado === "en_linea" && cercano ? (
        <p className="mt-2 text-xs text-tenue">
          Sin novedades cerca. Lo más próximo está a {cercano.distanciaM} m.
        </p>
      ) : null}

      <button
        type="button"
        onClick={() => setAbierto(!abierto)}
        aria-expanded={abierto}
        className="toque mt-2 flex w-full items-center justify-between text-xs text-tenue"
      >
        Ajustes del contacto
        <Icono nombre="flecha" className={`h-3.5 w-3.5 transition ${abierto ? "rotate-90" : ""}`} />
      </button>

      {abierto ? (
        <div className="mt-2 space-y-3 border-t border-borde pt-3">
          {contacto.origen === "vinculo" ? (
            <p className="text-xs leading-relaxed text-tenue">
              Su posición llega cifrada desde su teléfono. Compartir, por cuánto tiempo y cortar es
              SU decisión: aquí no hay interruptor.
            </p>
          ) : null}
          {contacto.origen === "demo" ? (
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="flex items-center gap-2 text-xs text-texto">
                  Comparte su ubicación{" "}
                  <EtiquetaSimulado titulo="Esta posición es inventada para probar la pantalla" />
                </p>
                <p className="text-xs leading-relaxed text-tenue">
                  Es una prueba: la posición es inventada. Para ver la ubicación real de alguien,
                  invítalo con su enlace o QR; allí decide él desde su teléfono.
                </p>
              </div>
              <button
                type="button"
                onClick={() => alternarCompartir(contacto.id)}
                role="switch"
                aria-checked={contacto.compartiendo}
                className={`relative h-6 w-11 shrink-0 rounded-full transition before:absolute before:inset-x-0 before:-inset-y-2.5 before:content-[""] ${
                  contacto.compartiendo ? "bg-marca" : "bg-borde-control"
                }`}
              >
                <span
                  className={`absolute top-0.5 h-5 w-5 rounded-full bg-fondo transition-all ${
                    contacto.compartiendo ? "left-[1.375rem]" : "left-0.5"
                  }`}
                />
              </button>
            </div>
          ) : null}

          {/* Sin ubicación no hay alrededor de qué avisar. */}
          {soloTelefono ? null : (
            <div>
              <label htmlFor={`radio-${contacto.id}`} className="block text-xs text-texto">
                Avisarme si hay un reporte a menos de
              </label>
              <select
                id={`radio-${contacto.id}`}
                value={contacto.radioAvisoM}
                onChange={(e) => cambiarRadio(contacto.id, Number(e.target.value))}
                className="toque mt-1 w-full rounded-lg border border-borde-control bg-superficie-alta px-3 text-sm text-texto focus:border-marca/60 focus:outline-none"
              >
                {RADIOS_DISPONIBLES_M.map((r) => (
                  <option key={r} value={r}>
                    {r >= 1000 ? `${r / 1000} km` : `${r} m`}
                  </option>
                ))}
              </select>
            </div>
          )}

          <BotonConfirmar
            etiqueta="Quitar del círculo"
            pregunta={`¿Quitar a ${contacto.nombre} de tu círculo? ${soloTelefono ? "Se borrará su teléfono." : "Dejarás de ver dónde está."}`}
            etiquetaConfirmar="Sí, quitar"
            onConfirmar={() => eliminarContacto(contacto.id)}
            className="toque w-full rounded-xl border border-alerta/70 text-sm font-medium text-alerta"
          />
        </div>
      ) : null}
    </div>
  );
}

function FormularioContacto() {
  const { agregarContacto } = useCirculo();
  const [abierto, setAbierto] = useState(false);
  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [relacion, setRelacion] = useState("");
  const [errorTelefono, setErrorTelefono] = useState<string | null>(null);

  const valido = nombre.trim().length > 1 && telefono.trim() !== "";

  if (!abierto) {
    return (
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className="toque flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-borde-control bg-superficie text-sm text-suave"
      >
        <Icono nombre="personas" className="h-4 w-4" />
        Agregar a alguien a mi círculo
      </button>
    );
  }

  return (
    <div className="tarjeta space-y-3 p-4">
      <div>
        <label htmlFor="nombre-contacto" className="etiqueta-seccion mb-1 block">
          Nombre
        </label>
        <input
          id="nombre-contacto"
          value={nombre}
          onChange={(e) => setNombre(e.target.value.slice(0, 40))}
          placeholder="Rosa (mamá)"
          className="toque w-full rounded-lg border border-borde-control bg-superficie-alta px-3 text-sm text-texto placeholder:text-tenue focus:border-marca/60 focus:outline-none"
        />
      </div>

      <div>
        <label htmlFor="telefono-contacto" className="etiqueta-seccion mb-1 block">
          Teléfono
        </label>
        <input
          id="telefono-contacto"
          type="tel"
          inputMode="tel"
          value={telefono}
          onChange={(e) => {
            setTelefono(e.target.value.slice(0, 20));
            setErrorTelefono(null);
          }}
          placeholder="+51 987 654 321"
          aria-invalid={errorTelefono !== null}
          aria-describedby={errorTelefono ? "error-telefono-contacto" : undefined}
          className="toque w-full rounded-lg border border-borde-control bg-superficie-alta px-3 text-sm text-texto placeholder:text-tenue focus:border-marca/60 focus:outline-none"
        />
      </div>

      {errorTelefono ? (
        <p id="error-telefono-contacto" role="alert" className="-mt-1 text-xs text-alerta">
          {errorTelefono}
        </p>
      ) : null}

      <div>
        <label htmlFor="relacion-contacto" className="etiqueta-seccion mb-1 block">
          Relación (opcional)
        </label>
        <input
          id="relacion-contacto"
          value={relacion}
          onChange={(e) => setRelacion(e.target.value.slice(0, 24))}
          placeholder="Madre, hijo, vecina…"
          className="toque w-full rounded-lg border border-borde-control bg-superficie-alta px-3 text-sm text-texto placeholder:text-tenue focus:border-marca/60 focus:outline-none"
        />
      </div>

      <p className="text-xs leading-relaxed text-tenue">
        El teléfono se guarda solo en este dispositivo. No viaja en ningún reporte ni sale hacia
        ningún servidor.
      </p>

      <div className="flex gap-2">
        <button
          type="button"
          disabled={!valido}
          onClick={() => {
            // Solo se guarda un número que sirva para llamar (V1-008).
            const revisado = validarTelefono(telefono);
            if (!revisado.ok) {
              setErrorTelefono(revisado.mensaje);
              return;
            }
            agregarContacto({ nombre, telefono, relacion, radioAvisoM: 500 });
            setNombre("");
            setTelefono("");
            setRelacion("");
            setAbierto(false);
          }}
          className="toque flex-1 rounded-xl bg-marca text-sm font-semibold text-fondo disabled:opacity-40"
        >
          Agregar
        </button>
        <button
          type="button"
          onClick={() => setAbierto(false)}
          className="toque flex-1 rounded-xl border border-borde-control text-sm font-medium text-suave"
        >
          Cancelar
        </button>
      </div>
    </div>
  );
}

/**
 * El circulo es la unica parte de la app que exige cuenta (ADR-102): aqui viven los
 * telefonos de tu familia y las posiciones que te comparten. Atarlo a una sesion es lo
 * que permite revocarlo y no dejarlo suelto en un telefono prestado.
 */
function AccesoRequerido() {
  const googleDisponible = useGoogleDisponible();
  const [ocupado, setOcupado] = useState(false);

  return (
    <div className="px-4">
      <div className="tarjeta p-5 text-center">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-superficie-alta text-marca">
          <Icono nombre="candado" className="h-6 w-6" />
        </span>
        <h2 className="mt-4 text-base font-semibold text-texto">El círculo necesita tu cuenta</h2>
        <p className="mt-2 text-xs leading-relaxed text-suave">
          Es la única parte de la app que la pide, y por una razón concreta: aquí se guardan los
          teléfonos de tu familia y las ubicaciones que te comparten. Es el dato más sensible del
          producto, y con una cuenta detrás puedes revocarlo.
        </p>
        <p className="mt-2 text-xs leading-relaxed text-tenue">
          Si ves esto es que se cerró la sesión: vuelve a entrar para recuperar tu círculo.
        </p>

        {googleDisponible ? (
          <button
            type="button"
            disabled={ocupado}
            onClick={() => {
              setOcupado(true);
              void signIn("google", { redirectTo: "/circulo" });
            }}
            className="toque mt-5 flex w-full items-center justify-center rounded-xl bg-white text-sm font-semibold text-[#1f1f1f] transition active:scale-[0.99] disabled:opacity-60"
          >
            {ocupado ? "Abriendo Google…" : "Continuar con Google"}
          </button>
        ) : (
          <p className="mt-5 rounded-xl border border-borde bg-superficie-alta p-3 text-xs leading-relaxed text-tenue">
            Por ahora entrar con Google no está disponible, así que el Círculo no se puede activar
            todavía.
          </p>
        )}
      </div>
    </div>
  );
}

export function PanelCirculo() {
  const {
    habilitado,
    contactos,
    avisos,
    permiso,
    listo,
    descartarAviso,
    solicitarPermiso,
    reiniciarCirculo,
  } = useCirculo();

  if (!habilitado) return <AccesoRequerido />;

  return (
    <div className="space-y-6 px-4">
      {avisos.length > 0 ? (
        <section>
          <h2 className="etiqueta-seccion mb-2">Avisos ({avisos.length})</h2>
          <div className="space-y-2">
            {avisos.map((aviso) => (
              <div
                key={aviso.clave}
                className="aparecer rounded-2xl border border-alerta/45 bg-alerta/10 p-4"
                role="alert"
              >
                <div className="flex items-start gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-alerta/20 text-alerta">
                    <Icono nombre="campana" className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-texto">
                      Reporte cerca de {aviso.contactoNombre}
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-suave">
                      {obtenerCategoria(aviso.categoria).nombre} a {aviso.distanciaM} m ·{" "}
                      {aviso.zonaNombre} · {tiempoRelativo(aviso.creadoEn)}
                    </p>
                    {aviso.descripcion ? (
                      <p className="mt-1 text-xs leading-relaxed text-tenue">{aviso.descripcion}</p>
                    ) : null}

                    <div className="mt-3 flex gap-2">
                      {aviso.contactoTelefono !== "" ? (
                        <BotonLlamar telefono={aviso.contactoTelefono} />
                      ) : (
                        <p className="flex-1 self-center text-xs leading-relaxed text-tenue">
                          Sin teléfono de {aviso.contactoNombre}: avísale por otro medio.
                        </p>
                      )}
                      <button
                        type="button"
                        onClick={() => descartarAviso(aviso.clave)}
                        className="toque flex-1 rounded-xl border border-borde-control text-sm font-medium text-suave"
                      >
                        Descartar
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {permiso === "default" ? (
        <button
          type="button"
          onClick={() => void solicitarPermiso()}
          className="toque flex w-full items-center justify-center gap-2 rounded-xl border border-info/70 bg-info/10 text-sm font-medium text-info"
        >
          <Icono nombre="campana" className="h-4 w-4" />
          Activar avisos en el teléfono
        </button>
      ) : null}

      {permiso === "denied" ? (
        <Aviso tono="info" icono="campana">
          Bloqueaste las notificaciones para este sitio. Los avisos siguen apareciendo aquí dentro,
          pero no llegarán con la app cerrada.
        </Aviso>
      ) : null}

      <VincularCirculo />

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="etiqueta-seccion">Mi círculo ({contactos.length})</h2>
          {contactos.some((c) => c.origen === "demo") ? (
            <EtiquetaSimulado titulo="Los contactos de demostración se mueven con una simulación local. Los vinculados por QR o enlace llegan cifrados de verdad." />
          ) : null}
        </div>

        {!listo ? (
          <p className="py-6 text-center text-sm text-tenue">Cargando…</p>
        ) : contactos.length === 0 ? (
          <Aviso tono="info" icono="personas">
            Tu círculo está vacío. Agrega a alguien y te avisamos si pasa algo cerca de dónde está.
          </Aviso>
        ) : (
          <div className="space-y-2">
            {contactos.map((c) => (
              <FichaContacto key={c.id} contacto={c} />
            ))}
          </div>
        )}
      </section>

      <FormularioContacto />

      <section>
        <h2 className="etiqueta-seccion mb-2">Cómo funciona</h2>
        <ul className="tarjeta space-y-2 p-4">
          {[
            "Alguien de tu círculo comparte su ubicación contigo. Es su decisión, no la tuya.",
            "Si aparece un reporte dentro del radio que elegiste alrededor de esa persona, te avisamos.",
            "El aviso trae su teléfono a un toque, porque lo primero que uno hace es llamar.",
            "Los teléfonos se quedan en tu dispositivo. Las posiciones viajan cifradas de extremo a extremo: nuestro servidor solo ve datos cerrados que no puede leer.",
            "Quien comparte elige por cuánto tiempo (15 min, 1 h, 8 h o hasta que lo detenga) y puede cortar cuando quiera con Dejar de compartir.",
          ].map((linea) => (
            <li key={linea} className="flex gap-2 text-xs leading-relaxed text-suave">
              <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-marca" />
              {linea}
            </li>
          ))}
        </ul>
      </section>

      {contactos.length > 0 ? (
        <section>
          <BotonConfirmar
            etiqueta="Vaciar mi círculo"
            pregunta="¿Quitar a todas las personas de tu círculo? También dejas de compartir tu ubicación. No se puede deshacer."
            etiquetaConfirmar="Sí, vaciar"
            onConfirmar={reiniciarCirculo}
            className="toque w-full rounded-xl border border-borde-control bg-superficie-alta text-sm font-medium text-suave"
          />
        </section>
      ) : null}
    </div>
  );
}
