/*
 * Aplica el estilo elegido ANTES de pintar, para que no haya parpadeo (ADR-118).
 *
 * Va como archivo propio, servido desde 'self', y no en línea: la Auditoría 6 quiere quitar
 * 'unsafe-inline' de la CSP. Solo lee la clave `vecino-seguro:estilo:v1` y solo escribe las
 * variables de la lista cerrada de abajo, y únicamente si su valor es un hex estricto
 * (#rrggbb) o una medida en rem. Nada de lo que venga del almacenamiento se interpreta como
 * CSS, HTML ni código. La validación completa (contraste, nombres) la hace la app al
 * hidratar; si falla, vuelve al de fábrica.
 */
(function () {
  try {
    var crudo = localStorage.getItem("vecino-seguro:estilo:v1");
    if (!crudo) return;
    var dato = JSON.parse(crudo);
    if (!dato || dato.v !== 1 || !dato.variables || typeof dato.variables !== "object") return;
    // Lo mismo que exige la app al hidratar: sin esto pintaría un registro que ella no reconoce.
    if (typeof dato.id !== "string") return;
    if (dato.esquema !== "claro" && dato.esquema !== "oscuro") return;

    var COLORES = [
      "--color-fondo",
      "--color-superficie",
      "--color-superficie-alta",
      "--color-borde",
      "--color-texto",
      "--color-suave",
      "--color-tenue",
      "--color-marca",
      "--color-marca-oscura",
      "--color-alerta",
      "--color-ambar",
      "--color-info",
      "--color-sobre-marca",
    ];
    var MEDIDAS = ["--radius-lg", "--radius-xl", "--radius-2xl", "--radius-tarjeta"];
    var HEX = /^#[0-9a-f]{6}$/;
    var FACTOR = /^[0-9](\.[0-9]{1,2})?$/;
    var REM = /^[0-9](\.[0-9]{1,3})?rem$/;
    var v = dato.variables;
    var i;

    for (i = 0; i < COLORES.length; i++) {
      if (typeof v[COLORES[i]] !== "string" || !HEX.test(v[COLORES[i]])) return;
    }
    for (i = 0; i < MEDIDAS.length; i++) {
      if (typeof v[MEDIDAS[i]] !== "string" || !REM.test(v[MEDIDAS[i]])) return;
    }

    if (typeof v["--factor-tinte"] !== "string" || !FACTOR.test(v["--factor-tinte"])) return;

    var raiz = document.documentElement;
    for (i = 0; i < COLORES.length; i++) raiz.style.setProperty(COLORES[i], v[COLORES[i]]);
    for (i = 0; i < MEDIDAS.length; i++) raiz.style.setProperty(MEDIDAS[i], v[MEDIDAS[i]]);
    raiz.style.setProperty("--factor-tinte", v["--factor-tinte"]);
    raiz.setAttribute("data-esquema", dato.esquema);
    raiz.setAttribute("data-contraste", dato.contraste === "alto" ? "alto" : "normal");

    var tema = function () {
      var meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute("content", v["--color-fondo"]);
    };
    tema();
    document.addEventListener("DOMContentLoaded", tema);
  } catch {
    /* Sin estilo guardado legible: se queda el de fábrica, que es el CSS por defecto. */
  }
})();
