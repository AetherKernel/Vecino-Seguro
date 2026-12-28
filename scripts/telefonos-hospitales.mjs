/**
 * Teléfonos de hospitales públicos de categoría II y III contrastados con fuentes oficiales
 * (ADR-113). Mandan sobre RENIPRESS y OpenStreetMap: los une `correcciones-hospitales.mjs`.
 *
 * `telefono: null` quita el botón «Llamar». Para devolver un número basta con cambiar su fila,
 * con la fuente y la fecha en que se comprobó, y llevar el mismo valor a `hospitales.json`.
 */
export const TELEFONOS = {
  // Corregidos: una página oficial leída y otra fuente que la respalda.
  "renipress-00008720": {
    // Rebagliati
    telefono: "01-2654901",
    motivo: "El registro dice 265-4952, que solo está en un manual de EsSalud de 2008.",
    fuente: "https://www.essalud.gob.pe/servicio-de-salud-mental y directorio de EsSalud",
    fecha: "2026-12-24",
  },
  "renipress-00009251": {
    // Almenara
    telefono: "01-5136830",
    motivo: "El registro dice 324-2983, que solo está en un manual de EsSalud de 2008.",
    fuente: "https://www.essalud.gob.pe/nuestras-redes-asistenciales/la-victoria/ y https://www.gob.pe/rpalmenara",
    fecha: "2026-12-24",
  },
  "renipress-00007633": {
    // Cayetano Heredia
    telefono: "01-7544990",
    motivo: "El registro dice 482-0402; la central que publica el hospital es 754-4990.",
    fuente: "https://www.hospitalcayetano.gob.pe y https://www.transparencia.gob.pe (2026)",
    fecha: "2026-12-24",
  },
  "renipress-00006208": {
    // Instituto Nacional Materno Perinatal
    telefono: "01-7433338",
    motivo: "El registro dice 328-0988, que ya no es el de su web.",
    fuente: "https://www.inmp.gob.pe/contactenos, https://eventos.inmp.gob.pe y https://www.transparencia.gob.pe (2026)",
    fecha: "2026-12-24",
  },
  "renipress-00027565": {
    // Marino Molina Scippa
    telefono: "5374552",
    motivo: "Ninguna fuente respalda el anexo 5503 del registro; el número sí coincide.",
    fuente: "https://www.essalud.gob.pe/nuestras-redes-asistenciales/comas/",
    fecha: "2026-12-24",
  },
  // Sin teléfono hasta que una persona lo confirme: es mejor no ofrecer «Llamar» que marcar mal.
  "renipress-00006206": {
    // Dos de Mayo
    telefono: null,
    motivo: "El registro dice 328-0028; el hospital publica celulares y otro número de contacto.",
    fuente: "https://www.gob.pe/institucion/hndosdemayo/contacto-y-numeros-de-emergencias y https://portal.hdosdemayo.gob.pe/Directorio/",
    fecha: "2026-12-24",
  },
  "renipress-00006214": {
    // Víctor Larco Herrera
    telefono: null,
    motivo: "El registro dice 261-5516; gob.pe anuncia otra central, 510-1670, sin poder leer la página.",
    fuente: "https://www.gob.pe/institucion/hnlarcoherrera/contacto-y-numeros-de-emergencias",
    fecha: "2026-12-24",
  },
  "renipress-00005948": {
    // Hermilio Valdizán
    telefono: null,
    motivo: "El registro dice 494-2410; gob.pe da otra central, 748-1990, sin poder leer la página.",
    fuente: "https://www.gob.pe/institucion/hhv/contacto-y-numeros-de-emergencias",
    fecha: "2026-12-24",
  },
  "renipress-00005617": {
    // San Juan de Lurigancho
    telefono: null,
    motivo: "El registro dice 982738188; cada página oficial da un número distinto.",
    fuente: "https://www.gob.pe/institucion/hsjl/contacto-y-numeros-de-emergencias y http://hospitalsjl.gob.pe/Antiguo/",
    fecha: "2026-12-24",
  },
  "renipress-00008489": {
    // Suárez Angamos
    telefono: null,
    motivo: "El registro dice 241-1950; EsSalud publica 241-2154, sin otra fuente.",
    fuente: "https://www.essalud.gob.pe/nuestras-redes-asistenciales/miraflores/",
    fecha: "2026-12-24",
  },
  "renipress-00008502": {
    // Emergencias Grau
    telefono: null,
    motivo: "El registro dice 572-8800; EsSalud publica 428-6190, sin otra fuente.",
    fuente: "https://www.essalud.gob.pe/nuestras-redes-asistenciales/cercado/",
    fecha: "2026-12-24",
  },
  "renipress-00010533": {
    // Luis Negreiros Vega
    telefono: null,
    motivo: "El registro dice 574-8989; EsSalud publica 574-7024, sin otra fuente.",
    fuente: "https://www.essalud.gob.pe/nuestras-redes-asistenciales/callao/",
    fecha: "2026-12-24",
  },
  "renipress-00008317": {
    // Aurelio Díaz Ufano
    telefono: null,
    motivo: "El registro dice 531-3469; EsSalud publica 459-4853, sin otra fuente.",
    fuente: "https://www.essalud.gob.pe/nuestras-redes-asistenciales/san-juan-de-lurigancho/",
    fecha: "2026-12-24",
  },
  "renipress-00008564": {
    // Octavio Mongrut
    telefono: null,
    motivo: "El registro dice 319-8060; EsSalud publica 464-0300, sin otra fuente.",
    fuente: "https://www.essalud.gob.pe/nuestras-redes-asistenciales/san-miguel/",
    fecha: "2026-12-24",
  },
  "renipress-00009188": {
    // Ramón Castilla
    telefono: null,
    motivo: "El registro dice 528-2970; EsSalud publica 330-8439, sin otra fuente.",
    fuente: "https://www.essalud.gob.pe/nuestras-redes-asistenciales/cercado/",
    fecha: "2026-12-24",
  },
  "renipress-00008353": {
    // Vitarte (EsSalud)
    telefono: null,
    motivo: "El registro dice 494-2971; EsSalud publica 494-2981, sin otra fuente.",
    fuente: "https://www.essalud.gob.pe/nuestras-redes-asistenciales/ate/",
    fecha: "2026-12-24",
  },
  "renipress-00010434": {
    // Geriátrico San Isidro Labrador
    telefono: null,
    motivo: "El registro dice 516-0409; EsSalud publica 352-0102, sin otra fuente.",
    fuente: "https://www.essalud.gob.pe/nuestras-redes-asistenciales/ate/",
    fecha: "2026-12-24",
  },
  "renipress-00010751": {
    // Hospital Central FAP
    telefono: null,
    motivo: "El registro dice 513-4300; sus páginas dan 513-5300, sin poder leerlas.",
    fuente: "https://hospi.fap.mil.pe/",
    fecha: "2026-12-24",
  },
  "renipress-00013591": {
    // PNP Luis N. Sáenz
    telefono: null,
    motivo: "El registro dice un celular; Saludpol da otro número, sin poder leer la página.",
    fuente: "https://www.gob.pe/institucion/saludpol/sedes?sheet=3",
    fecha: "2026-12-24",
  },
  "renipress-00014718": {
    // PNP Geriátrico San José
    telefono: null,
    motivo: "El registro dice un celular y ninguna fuente oficial lo respalda.",
    fuente: "Ninguna fuente oficial encontrada",
    fecha: "2026-12-24",
  },
  "renipress-00010098": {
    // Militar Geriátrico
    telefono: null,
    motivo: "El registro dice un celular y ninguna fuente oficial lo respalda.",
    fuente: "Ninguna fuente oficial encontrada",
    fecha: "2026-12-24",
  },
  "renipress-00006217": {
    // Instituto Nacional de Oftalmología
    telefono: null,
    motivo: "El registro dice 202-9060; gob.pe da otro número y las fuentes se contradicen.",
    fuente: "https://www.gob.pe/institucion/ino/contacto-y-numeros-de-emergencias y https://www.ino.gob.pe/contactenos/",
    fecha: "2026-12-24",
  },
  "renipress-00008266": {
    // Centro Médico Naval
    telefono: null,
    motivo: "El registro dice 224-5414; el 207-1600 es de la Dirección de Salud de la Marina, no del hospital.",
    fuente: "https://www.disamar.mil.pe/contactanos/",
    fecha: "2026-12-24",
  },
  "renipress-00008146": {
    // Donrose
    telefono: null,
    motivo: "El registro dice un celular; EsSalud publica 553-4230, sin otra fuente.",
    fuente: "https://www.essalud.gob.pe/nuestras-redes-asistenciales/ventanilla/",
    fecha: "2026-12-25",
  },
};
