import Link from "next/link";
import { AlertasDeAndroid } from "@/components/sismos/AlertasDeAndroid";
import { AvisosDeAntesEnInicio } from "@/components/circulo/AvisosDeAntes";
import { HospitalesCercanos } from "@/components/emergencia/HospitalesCercanos";
import { LlamarEmergencia } from "@/components/emergencia/LlamarEmergencia";
import { AccesoHospitales } from "@/components/inicio/AccesoHospitales";
import { AccesoRapido } from "@/components/inicio/AccesoRapido";
import { BotonCirculo } from "@/components/inicio/BotonCirculo";
import { InvitarInstalar } from "@/components/inicio/InvitarInstalar";
import { MiZona } from "@/components/inicio/MiZona";
import { NotaAcceso } from "@/components/inicio/NotaAcceso";
import { PrecargaMapa } from "@/components/mapa/PrecargaMapa";
import { UltimoSismo } from "@/components/inicio/UltimoSismo";
import { AlarmaSismo, HuecoDeLaAlarma } from "@/components/sismos/AlarmaSismo";
import { BotonEnlace } from "@/components/ui/BotonEnlace";
import { Icono } from "@/components/ui/Icono";
import { SimboloMarca } from "@/components/ui/SimboloMarca";
import { Tarjeta, TituloSeccion } from "@/components/ui/primitivos";
import { EnlacesLegales } from "@/components/legal/EnlacesLegales";
import { CONFIG } from "@/lib/config";
import { AVISO_COMPLEMENTA } from "@/lib/emergencias";

/**
 * Inicio: qué puedo hacer hoy y hacerlo sin que me pidan nada.
 *
 * Solo promete lo que existe: llamar al 105, 116 o 106, hospitales cerca, los sismos del
 * IGP, el Círculo (con la app abierta) y reportar. No promete avisar a la policía ni
 * alertas con la app cerrada; que los vecinos vean tu aviso solo se dice con la red
 * compartida activa (`CONFIG.modoRegistro`).
 *
 * Orden en el celular (ADR-169, ADR-179): reportar, los tres números con «Hospitales cerca», tu zona y el resto.
 */

const COMO_FUNCIONA = [
  {
    titulo: "Avisa con unos toques",
    detalle:
      "Eliges qué pasó, sumas una foto si quieres y se usa tu ubicación. Tu nombre no aparece.",
  },
  {
    titulo: "Queda guardado",
    detalle: `Tu aviso queda con fecha y hora. ${
      CONFIG.modoRegistro === "api" ? "Tus vecinos ven tu alias, no tu nombre." : "No lleva tu nombre."
    } Puedes borrar tu aviso cuando quieras.`,
  },
  {
    titulo: "Tu cuadra puede enterarse",
    detalle:
      `${
        CONFIG.modoRegistro === "api"
          ? "Sale en el mapa de tus vecinos."
          : "Con la red compartida activa, sale en el mapa de tus vecinos."
      } En lo urgente, llama al 105, 116 o 106: la app todavía no avisa a ninguna autoridad por ti.`,
  },
] as const;

export default function PaginaInicio() {
  return (
    <div className="space-y-[20px] pb-2 lg:relative lg:left-1/2 lg:w-[min(60rem,calc(100vw_-_17rem))] lg:-translate-x-1/2">
      <PrecargaMapa />
      {/* Arriba de los números el aire va en px: con letra grande crece el texto, no los huecos (V2-150). */}
      <header className="relleno-lados pt-[8px]">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 lateral:justify-end">
          {/* Con `lateral` la marca ya está en la barra lateral. */}
          <div className="flex items-center gap-3.5 lateral:hidden">
            <SimboloMarca className="h-7 w-7" />
            <p className="text-base font-semibold tracking-tight">Vecino Seguro</p>
          </div>
          {/* Entrada permanente al acceso: la bienvenida solo sale una vez (ADR-026). */}
          <AccesoRapido />
        </div>
      </header>

      <section className="relleno-lados empty:hidden">
        <AvisosDeAntesEnInicio />
      </section>

      {/*
        En ancho van dos columnas con `float`: cada bloque queda bajo el anterior de su lado, y el orden del
        código sigue siendo el del celular. Los hospitales y la familia van a todo el ancho: en una sola
        columna la alargaban y la otra quedaba vacía (V2-157).
      */}
      <div className="space-y-[20px] lg:flow-root lg:space-y-0">
        <div className="space-y-[12px] lg:float-left lg:w-[calc(50%-0.75rem)]">
          <section className="relleno-lados">
            {/*
              Cerca de 390 px la primera frase cabe en un renglón con la letra de respaldo y no con Archivo: se reserva
              el tercero para que los números de emergencia no bajen cuando llega la letra (ADR-136).
            */}
            <h1 className="text-3xl font-semibold leading-tight tracking-tight text-texto min-[24.0625rem]:max-[24.5rem]:min-h-[3lh]">
              Tu cuadra, más atenta. Sin dar tu nombre.
            </h1>
            {/*
              La alarma del IGP (ADR-042) llega después que la pantalla: ocupa el lugar de la
              presentación, que ya tiene su alto reservado, y así no mueve «Reportar» (ADR-141).
            */}
            <div className="group/alarma mt-[8px] mb-[8px] grid *:col-start-1 *:row-start-1">
              <p className="text-base leading-relaxed text-suave group-has-[[data-alarma]]/alarma:invisible">
                {CONFIG.modoRegistro === "api"
                  ? "Mira qué pasó cerca de tu casa y avisa a tus vecinos."
                  : "Anota lo que pasa cerca de tu casa. Por ahora tus avisos quedan solo en este teléfono."}
              </p>
              {CONFIG.haySismos ? (
                <>
                  <HuecoDeLaAlarma />
                  <AlarmaSismo />
                </>
              ) : null}
            </div>

            <BotonEnlace href="/reportar" tamano="grande">
              <Icono nombre="reportar" className="h-5 w-5" />
              Reportar un aviso
            </BotonEnlace>
          </section>

          {/*
            Los tres números van antes que los accesos: en un celular bajo quedaban detrás del botón redondo
            de «Reportar», y tocar uno abría Reportar en vez de llamar (V2-150).
          */}
          <section className="space-y-[8px] relleno-lados">
            <TituloSeccion>Si necesitas ayuda ahora, llama</TituloSeccion>
            <LlamarEmergencia />
            <AccesoHospitales />
          </section>
        </div>

        <section className="space-y-2 relleno-lados lg:float-right lg:w-[calc(50%-0.75rem)]">
          <TituloSeccion>Tu zona</TituloSeccion>
          <MiZona />
          <div className="grid grid-cols-2 gap-2">
            <Link
              href="/mapa"
              className="toque flex flex-col items-center justify-center gap-1 rounded-xl border border-borde bg-superficie px-2 py-3 text-center transition motion-safe:active:scale-[0.98]"
            >
              <span className="flex items-center gap-1.5 text-sm font-semibold text-texto">
                <Icono nombre="mapa" className="h-4 w-4" />
                Ver el mapa
              </span>
              <span className="text-xs text-tenue">
                {CONFIG.haySismos ? "Avisos y sismos cerca" : "Avisos cerca"}
              </span>
            </Link>
            <Link
              href="/circulo"
              className="toque flex flex-col items-center justify-center gap-1 rounded-xl border border-borde bg-superficie px-2 py-3 text-center transition motion-safe:active:scale-[0.98]"
            >
              <span className="flex flex-wrap items-center justify-center gap-x-1.5 text-sm font-semibold text-texto">
                <Icono nombre="circulo" className="h-4 w-4" />
                {/* El texto baja debajo del icono solo si su palabra más larga no cabe al lado (V2-078). */}
                <span className="grow basis-[min-content]">Mi familia</span>
              </span>
              <span className="text-xs text-tenue">Vean dónde está cada quien</span>
            </Link>
          </div>
          <UltimoSismo />
          <AlertasDeAndroid />
        </section>

        <section className="space-y-2 relleno-lados lg:space-y-0">
          <div className="space-y-2 lg:float-left lg:clear-left lg:mt-6 lg:w-[calc(50%-0.75rem)]">
            <p className="text-base font-semibold leading-relaxed text-texto">{AVISO_COMPLEMENTA}</p>
            <p className="text-base leading-relaxed text-suave">
              Esta app todavía no avisa a la policía ni al serenazgo por ti. Si es urgente, llama
              al 105, 116 o 106.
            </p>
          </div>
          <div className="lg:clear-both lg:pt-6">
            <HospitalesCercanos />
          </div>
        </section>

        <div className="space-y-6 lg:clear-both lg:mt-6">
          <section className="relleno-lados">
            <Tarjeta como="div">
              <h2 className="text-base font-semibold text-texto">Cuida a tu familia</h2>
              <p className="mt-1 text-base leading-relaxed text-suave">
                Comparte tu ubicación solo con quien tú elijas, por 15 minutos, 1 hora u 8 horas.
                Va cifrada y la puedes detener cuando quieras. Funciona mientras la app esté
                abierta.
              </p>
              <BotonCirculo />
              <NotaAcceso />
            </Tarjeta>
          </section>

          <section className="relleno-lados empty:hidden">
            <InvitarInstalar />
          </section>
        </div>
      </div>

      <section className="relleno-lados">
        <TituloSeccion>Cómo funciona</TituloSeccion>
        <ol className="space-y-2 lg:grid lg:grid-cols-3 lg:gap-4 lg:space-y-0">
          {COMO_FUNCIONA.map((paso, i) => (
            <Tarjeta como="li" key={paso.titulo} relleno="chico" className="flex flex-wrap gap-3">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-superficie-alta text-sm font-semibold tabular-nums text-marca">
                {i + 1}
              </span>
              <div className="min-w-[min(100%,10rem)] flex-1">
                <p className="text-base font-medium text-texto">{paso.titulo}</p>
                <p className="mt-0.5 text-base leading-relaxed text-suave">{paso.detalle}</p>
              </div>
            </Tarjeta>
          ))}
        </ol>
      </section>

      <footer className="space-y-2 relleno-lados pb-2 text-center">
        <p className="text-base leading-relaxed text-tenue">
          Vecino Seguro no es una institución del Estado ni reemplaza a la policía o al
          serenazgo.
        </p>
        <EnlacesLegales />
      </footer>
    </div>
  );
}
