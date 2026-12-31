"use client";

import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { useApp } from "@/components/proveedores/AppProvider";
import { useCirculo } from "@/components/proveedores/CirculoProvider";
import { AccesoGoogle } from "@/components/cuenta/AccesoGoogle";
import { AvisoAliasAnterior } from "@/components/cuenta/AvisoAliasAnterior";
import { BorrarCuenta } from "@/components/cuenta/BorrarCuenta";
import { PreferenciasAvisos } from "@/components/cuenta/PreferenciasAvisos";
import { RevelacionSelectiva } from "@/components/cuenta/RevelacionSelectiva";
import { AvisosBreves } from "@/components/ui/AvisosBreves";
import { SelectorEstilos } from "@/components/cuenta/SelectorEstilos";
import { useFichaEnHistorial } from "@/components/cuenta/useFichaEnHistorial";
import { HojaDetalle } from "@/components/reportes/HojaDetalleBajoDemanda";
import { TarjetaReporte } from "@/components/reportes/TarjetaReporte";
import { Boton } from "@/components/ui/Boton";
import { GrupoChips } from "@/components/ui/GrupoChips";
import { Icono } from "@/components/ui/Icono";
import { Aviso, Dato, Tarjeta, TituloSeccion } from "@/components/ui/primitivos";
import { describirPolitica } from "@/lib/antisybil";
import { CONFIG } from "@/lib/config";
import { cargarIdentidadExistente } from "@/lib/identidad";
import { archivoDeMisDatos, avisosQueQuedaronAqui, CIRCULO_EN_MIS_DATOS } from "@/lib/mis-datos";
import { notaDeActividad } from "@/lib/mis-reportes";
import type { Lado } from "@/lib/pestanas";
import { crearAlmacenNavegador, soloLoPropio, type ReporteLocal } from "@/lib/registro/local";

/**
 * Cuenta: quien eres para la red, cuanto te han confirmado, con que reglas, y lo que
 * puedes hacer con tus datos (derechos ARCO, Ley 29733).
 */
/**
 * Lo que solo explica la app a un jurado, no a un vecino («Revelación selectiva» con firmas
 * simuladas y la nota sobre pruebas automáticas). Está apagado en la vista de vecinos; los
 * componentes siguen en el repositorio y se encienden cambiando esta constante.
 */
const VER_PARA_JURADO = false;

/** Partes de Cuenta (V2-059): eran diez secciones seguidas. `#datos` en la dirección abre la suya. */
const PARTES = [
  { valor: "cuenta", texto: "Cuenta" },
  { valor: "estilos", texto: "Estilos" },
  // «Tus avisos» y no «Avisos»: en Cuenta también se encienden los avisos del teléfono.
  { valor: "reportes", texto: "Tus avisos" },
  { valor: "datos", texto: "Datos" },
] as const;
type Parte = (typeof PARTES)[number]["valor"];
const lugarDe = (parte: Parte) => PARTES.findIndex((p) => p.valor === parte);

/** Los avisos breves (Base UI) solo existen en Cuenta: el resto de la app no los descarga. */
export function PanelCuenta() {
  return (
    <AvisosBreves>
      <ContenidoCuenta />
    </AvisosBreves>
  );
}

function ContenidoCuenta() {
  const {
    identidad,
    cuenta,
    misReportes,
    estadoMisReportes,
    completaDesde,
    registro,
    reiniciarDemo,
    descargarMisDatos,
  } = useApp();
  const nota = notaDeActividad(!registro.simulado, completaDesde);
  /** Mientras no llegan, o si fallaron, un número sería mentira. */
  const contados = estadoMisReportes === "listo";
  /** Hasta leer el Círculo del teléfono no se sabe qué se compartió: ni va al archivo ni se promete. */
  const { listo: circuloListo, otorgamientos } = useCirculo();
  const ficha = useFichaEnHistorial();
  const detalle = misReportes.find((r) => r.id === ficha.id) ?? null;
  const [parte, setParte] = useState<Parte>("cuenta");
  /** Cada parte entra por el lado de su botón, igual que la marca. 0 si no se tocó: al abrir ya entró la pantalla. */
  const [lado, setLado] = useState<Lado>(0);
  const entrada =
    lado === 0
      ? { className: "space-y-6" }
      : { className: "paso-entra space-y-6", style: { "--lado": lado } as CSSProperties };
  useEffect(() => {
    const leer = () => {
      const pedida = PARTES.find((p) => `#${p.valor}` === window.location.hash);
      if (!pedida) return;
      setParte(pedida.valor);
      setLado(0);
    };
    leer();
    window.addEventListener("hashchange", leer);
    return () => window.removeEventListener("hashchange", leer);
  }, []);
  /** Con el servidor encendido, los avisos guardados antes en el teléfono ya no salen en la lista. */
  const [delTelefono, setDelTelefono] = useState<ReporteLocal[]>([]);
  const direccion = identidad?.direccion;
  const leerDelTelefono = useCallback((): ReporteLocal[] => {
    if (registro.simulado || !direccion) return [];
    return soloLoPropio(crearAlmacenNavegador().cargar(), [
      direccion,
      cargarIdentidadExistente()?.direccion,
    ]);
  }, [direccion, registro.simulado]);
  useEffect(() => setDelTelefono(leerDelTelefono()), [leerDelTelefono]);
  const [reiniciando, setReiniciando] = useState(false);
  const [descargando, setDescargando] = useState(false);
  /** Resultado de la ultima accion sobre los datos, para decirlo en pantalla. */
  const [avisoDatos, setAvisoDatos] = useState<{ ok: boolean; texto: string } | null>(null);

  const manejarReinicio = async () => {
    setReiniciando(true);
    await reiniciarDemo();
    setReiniciando(false);
  };

  const manejarDescarga = async () => {
    setDescargando(true);
    setAvisoDatos(null);
    const resultado = await descargarMisDatos();
    setDescargando(false);
    if (!resultado.ok) {
      setAvisoDatos({ ok: false, texto: resultado.mensaje });
      return;
    }

    // Lo que hay ahora y no lo que había al abrir: pudo borrarse mientras tanto.
    const quedan = leerDelTelefono();
    setDelTelefono(quedan);
    const archivo = archivoDeMisDatos(
      resultado.datos,
      Date.now(),
      circuloListo ? otorgamientos : undefined,
      quedan,
    );
    const url = URL.createObjectURL(new Blob([archivo.contenido], { type: archivo.tipo }));
    const enlace = document.createElement("a");
    enlace.href = url;
    enlace.download = archivo.nombre;
    enlace.click();
    // Algunos navegadores leen el archivo despues del clic: se libera un momento despues.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setAvisoDatos({ ok: true, texto: "Listo, se descargó el archivo con tus datos." });
  };

  return (
    <div className="space-y-6 px-4">
      <GrupoChips<Parte>
        etiqueta="Partes de tu cuenta"
        opciones={PARTES}
        valor={parte}
        onCambio={(p) => {
          setParte(p);
          setLado(Math.sign(lugarDe(p) - lugarDe(parte)) as Lado);
          window.history.replaceState(window.history.state, "", `#${p}`);
        }}
      />

      {/* Las partes se ocultan, no se desmontan: un estilo a medio crear no se pierde al cambiar. */}
      <div hidden={parte !== "cuenta"} {...entrada}>
        <section>
          <TituloSeccion>Tu identidad en la red</TituloSeccion>
          <Tarjeta como="div">
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-superficie-alta text-marca">
                <Icono nombre="cuenta" className="h-6 w-6" />
              </span>
              <div className="min-w-0">
                <p className="text-base font-semibold text-texto">{identidad?.seudonimo ?? "…"}</p>
                <p className="text-xs text-tenue">Tu alias público</p>
              </div>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-suave">
              {cuenta
                ? "Este es tu alias público y es lo único que ve la red. Se deriva de tu cuenta, así que entrar desde otro teléfono te devuelve el mismo."
                : "Este es tu alias público y es lo único que ve la red. Se creó solo en este dispositivo: no tuviste que registrarte."}
            </p>
            {identidad ? <AvisoAliasAnterior direccion={identidad.direccion} /> : null}
          </Tarjeta>
        </section>

        <AccesoGoogle />

        <section>
          <TituloSeccion>Tu actividad</TituloSeccion>
          <Tarjeta como="div" relleno="ninguno" className="divide-y divide-borde px-4 py-1">
            <Dato etiqueta="Avisos publicados" valor={contados ? misReportes.length : "—"} />
            <Dato
              etiqueta="Confirmaciones de otros vecinos"
              valor={contados ? misReportes.reduce((total, r) => total + r.corroboraciones, 0) : "—"}
            />
          </Tarjeta>
          {nota ? <p className="mt-2 text-xs leading-relaxed text-tenue">{nota}</p> : null}
        </section>

        <PreferenciasAvisos />
      </div>

      <div hidden={parte !== "estilos"} {...entrada}>
        <SelectorEstilos />
      </div>

      <div hidden={parte !== "reportes"} {...entrada}>
        <section>
          <TituloSeccion>Tus avisos{contados ? ` (${misReportes.length})` : ""}</TituloSeccion>
          {nota ? <p className="mb-2 text-xs leading-relaxed text-tenue">{nota}</p> : null}
          {estadoMisReportes === "fallo" ? (
            <div role="alert" className={misReportes.length > 0 ? "mb-2" : undefined}>
              <Aviso tono="alerta" icono="alerta">
                {/* Lo recién publicado sí se ve: hay que decir que faltan los demás. */}
                {misReportes.length > 0
                  ? "No pudimos cargar tus otros avisos. Lo intentaremos otra vez en un minuto."
                  : "No pudimos cargar tus avisos. Lo intentaremos otra vez en un minuto."}
              </Aviso>
            </div>
          ) : null}
          {estadoMisReportes === "cargando" ? (
            <p className="py-6 text-center text-sm text-tenue">Cargando…</p>
          ) : estadoMisReportes === "fallo" && misReportes.length === 0 ? null : misReportes.length === 0 ? (
            <Aviso tono="info" icono="reportar">
              {delTelefono.length > 0
                ? "Todavía no has publicado nada en la red de vecinos."
                : nota
                  ? "No tienes avisos en ese tiempo. Cuando publiques uno, lo verás aquí y podrás borrarlo cuando quieras."
                  : "Todavía no has publicado nada. Cuando lo hagas, lo verás aquí y podrás borrarlo cuando quieras."}
            </Aviso>
          ) : (
            <div className="space-y-2">
              {misReportes.map((r) => (
                <TarjetaReporte key={r.id} reporte={r} conRegistro onClick={() => ficha.abrir(r.id)} />
              ))}
            </div>
          )}
          {delTelefono.length > 0 ? (
            <div className="mt-3">
              <Aviso tono="info" icono="candado">
                {avisosQueQuedaronAqui(delTelefono.length)}{" "}
                {delTelefono.length === 1
                  ? "En la parte «Datos» puedes descargarlo; «Borrar mi cuenta» también lo borra."
                  : "En la parte «Datos» puedes descargarlos; «Borrar mi cuenta» también los borra."}
              </Aviso>
            </div>
          ) : null}
        </section>

        <section>
          <TituloSeccion>Reglas de la red</TituloSeccion>
          <Tarjeta como="ul" className="space-y-2">
            {describirPolitica().map((linea) => (
              <li key={linea} className="flex gap-2 text-xs leading-relaxed text-suave">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-tenue" />
                {linea}
              </li>
            ))}
          </Tarjeta>
          {VER_PARA_JURADO ? (
            <p className="mt-2 text-xs leading-relaxed text-tenue">
              El servidor aplica estas mismas reglas y tienen pruebas automáticas. El límite conocido:
              alguien con varios dispositivos todavía puede confirmarse a sí mismo.
            </p>
          ) : null}
        </section>

        {VER_PARA_JURADO ? <RevelacionSelectiva /> : null}
      </div>

      <div hidden={parte !== "datos"} {...entrada}>
        <section>
          <TituloSeccion>Tus datos</TituloSeccion>
          <Tarjeta como="div" className="space-y-3">
            <p className="lectura text-suave">
              Tienes derecho a saber qué guardamos de ti y a que lo borremos (Ley 29733): tu alias,
              tus avisos con la ubicación aproximada, tus confirmaciones, los avisos que denunciaste
              y lo que aceptaste. {registro.explicacion}
            </p>

            {circuloListo ? (
              <p className="lectura text-suave">{CIRCULO_EN_MIS_DATOS}</p>
            ) : null}

            {delTelefono.length > 0 ? (
              <p className="lectura text-suave">
                {avisosQueQuedaronAqui(delTelefono.length)}{" "}
                {delTelefono.length === 1 ? "También va" : "También van"} en el archivo.
              </p>
            ) : null}

            <Boton
              onClick={() => void manejarDescarga()}
              disabled={identidad === null}
              cargando={descargando}
              variante="secundario"
              className="w-full"
            >
              {descargando ? "Preparando…" : "Descargar mis datos"}
            </Boton>

            {avisoDatos ? (
              <div role={avisoDatos.ok ? "status" : "alert"}>
                <Aviso
                  tono={avisoDatos.ok ? "exito" : "alerta"}
                  icono={avisoDatos.ok ? "check" : "alerta"}
                >
                  {avisoDatos.texto}
                </Aviso>
              </div>
            ) : null}

            <BorrarCuenta
              deshabilitado={descargando}
              alFallar={() => setDelTelefono(leerDelTelefono())}
            />
          </Tarjeta>
        </section>

        {/* Solo con datos de demostración: sin ellos un toque no puede borrar los reportes (V2-002). */}
        {registro.puedeReiniciarDemo && CONFIG.datosDemo ? (
          <section>
            <TituloSeccion>Demo</TituloSeccion>
            <Boton
              onClick={() => void manejarReinicio()}
              cargando={reiniciando}
              variante="secundario"
              className="w-full"
            >
              {reiniciando ? "Reiniciando…" : "Reiniciar datos de demostración"}
            </Boton>
            <p className="lectura mt-2 text-tenue">
              Borra los avisos de este dispositivo y vuelve a sembrar la red de ejemplo. Útil antes
              de presentar.
            </p>
          </section>
        ) : null}
      </div>

      <HojaDetalle reporte={detalle} onCerrar={() => ficha.cerrar(ficha.id)} />
    </div>
  );
}
