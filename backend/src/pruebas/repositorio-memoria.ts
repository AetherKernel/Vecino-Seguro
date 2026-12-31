import { createHash, randomBytes } from "node:crypto";
import type {
  Consentimiento,
  EntradaRegistro,
  MotivoDenuncia,
  ReciboRegistro,
  TipoEntradaRegistro,
} from "../../../src/lib/api/contrato";
import { estaRedondeada } from "../../../src/lib/geo";
import { grupoDe } from "../lista";
import { ReporteRepetido } from "../puertos";
import type {
  DatosDeAutor,
  EstadoBuzon,
  FilaDeLista,
  FilaReporte,
  NuevoReporte,
  PoliticaAlGuardar,
  ReporteInsertado,
  Repositorio,
  ResultadoCorroboracionGuardada,
  ResultadoCuota,
  ResultadoDenuncia,
  ResultadoEscrituraBuzon,
  SobreGuardado,
} from "../puertos";

/**
 * Repositorio en memoria para las pruebas de la capa HTTP. Cumple las mismas reglas del
 * puerto que la version de Postgres (borrado real, registro encadenado, cuotas), sin
 * base de datos. No se empaqueta en la imagen.
 */

const CERO = `0x${"0".repeat(64)}`;
const sha256 = (texto: string) => `0x${createHash("sha256").update(texto).digest("hex")}`;

interface Guardado {
  fila: Omit<FilaReporte, "registro">;
  sal: string;
  reciboRegistro: ReciboRegistro;
}

/** Igual que en Postgres: una fila del buzon sin actividad en 30 dias deja de existir (ADR-107). */
const RETENCION_BUZON_MS = 30 * 24 * 60 * 60 * 1000;

export interface Buzon {
  invitacionExpiraEn: number;
  tokenHash: string | null;
  revocado: boolean;
  sobre: SobreGuardado | null;
  ultimaActividad: number;
}

export class RepositorioMemoria implements Repositorio {
  readonly reportes = new Map<string, Guardado>();
  readonly corroboraciones: Array<{ reporteId: string; direccion: string; creadoEn: number }> = [];
  readonly registro: EntradaRegistro[] = [];
  readonly buzones = new Map<string, Buzon>();
  readonly denuncias: Array<{
    reporteId: string;
    denunciante: string;
    motivo: MotivoDenuncia;
    detalle: string | null;
    creadoEn: number;
  }> = [];
  readonly consentimientos = new Map<string, Consentimiento>();
  /** Solo para pruebas: lo que ve quien nunca acepto. Evita repetir el paso en cada caso. */
  consentimientoPorDefecto: Consentimiento | null = null;
  private readonly cuotas = new Map<string, { inicio: number; cuenta: number }>();

  /** Para probar el fallo de la base. */
  saludable = true;
  cerrado = false;

  /* --- Registro encadenado --- */

  private encadenar(tipo: TipoEntradaRegistro, compromiso: string, ahora: number): ReciboRegistro {
    const anterior = this.registro.at(-1);
    const hashAnterior = anterior?.hashEntrada ?? CERO;
    const hashEntrada = sha256(`${hashAnterior}|${tipo}|${compromiso}|${ahora.toString()}`);
    const secuencia = (anterior?.secuencia ?? 0) + 1;
    this.registro.push({ secuencia, tipo, compromiso, hashAnterior, hashEntrada, registradoEn: ahora });
    return { secuencia, hashEntrada, hashAnterior, registradoEn: ahora, simulado: false };
  }

  private aFila(g: Guardado): FilaReporte {
    return {
      ...g.fila,
      corroboradores: this.corroboraciones.filter((c) => c.reporteId === g.fila.id).map((c) => c.direccion),
      registro: g.reciboRegistro,
    };
  }

  /* --- Reportes --- */

  async listarReportes(o: { desde: number; limite: number; grupos?: readonly string[] }): Promise<FilaDeLista[]> {
    return this.lista(o).filter((fila) => o.grupos?.includes(grupoDe(fila.id)) ?? true);
  }

  async huellasDeReportes(o: { desde: number; limite: number }): Promise<Map<string, string>> {
    const huellas = new Map<string, string>();
    for (const fila of this.lista(o)) {
      const grupo = grupoDe(fila.id);
      huellas.set(grupo, sha256(`${huellas.get(grupo) ?? ""}|${JSON.stringify(fila)}`));
    }
    return huellas;
  }

  async versionDeReportes(o: { desde: number; limite: number }): Promise<string> {
    return JSON.stringify(this.lista(o));
  }

  private lista(o: { desde: number; limite: number }): FilaDeLista[] {
    const puestos = new Map<string, number>();
    return [...this.reportes.values()]
      .filter((g) => g.fila.creadoEn >= o.desde)
      .sort((a, b) => b.fila.creadoEn - a.fila.creadoEn)
      .filter(({ fila: { categoria } }) => {
        const puesto = (puestos.get(categoria) ?? 0) + 1;
        puestos.set(categoria, puesto);
        return puesto <= o.limite;
      })
      .map((g) => {
        const { registro, ...fila } = this.aFila(g);
        const { secuencia, registradoEn, simulado } = registro;
        return { ...fila, registro: { secuencia, registradoEn, simulado } };
      });
  }

  async obtenerReporte(id: string): Promise<FilaReporte | null> {
    const g = this.reportes.get(id);
    return g ? this.aFila(g) : null;
  }

  async insertarReporte(
    nuevo: NuevoReporte,
    ahora: number,
    politica?: PoliticaAlGuardar,
  ): Promise<ReporteInsertado> {
    // Igual que el CHECK de la base (migracion 0006): nunca se guarda una coordenada sin redondear.
    if (!estaRedondeada(nuevo.coordenada)) throw new Error("check: la coordenada llego sin redondear (ADR-115)");
    // Sin `await` entre mirar y guardar: hace de candado.
    const publicado = this.reportes.get(nuevo.id);
    if (publicado) throw new ReporteRepetido(this.aFila(publicado));
    const previos = [...this.reportes.values()].map((g) => g.fila).sort((a, b) => a.creadoEn - b.creadoEn);
    const coinciden = politica?.decidir(previos.filter((f) => f.creadoEn >= politica.desde)) ?? [];
    const sal = randomBytes(16).toString("hex");
    const reciboRegistro = this.encadenar("reporte", sha256(`${sal}|${nuevo.contentHash}`), ahora);
    const guardado: Guardado = { fila: { ...nuevo, corroboradores: [], oculto: false }, sal, reciboRegistro };
    this.reportes.set(nuevo.id, guardado);
    const corroboro: string[] = [];
    for (const id of new Set(coinciden)) {
      const previo = this.reportes.get(id);
      if (!previo || previo.fila.oculto) continue;
      if (this.corroborar(id, nuevo.autorDireccion, ahora)?.insertada) corroboro.push(id);
      this.corroborar(nuevo.id, previo.fila.autorDireccion, ahora);
    }
    return { ...this.aFila(guardado), corroboro };
  }

  async agregarCorroboracion(
    reporteId: string,
    corroborador: string,
    ahora: number,
  ): Promise<ResultadoCorroboracionGuardada | null> {
    return this.corroborar(reporteId, corroborador, ahora);
  }

  private corroborar(reporteId: string, corroborador: string, ahora: number): ResultadoCorroboracionGuardada | null {
    const g = this.reportes.get(reporteId);
    if (!g) return null;
    const existe = this.corroboraciones.some(
      (c) => c.reporteId === reporteId && c.direccion.toLowerCase() === corroborador.toLowerCase(),
    );
    if (!existe) {
      this.corroboraciones.push({ reporteId, direccion: corroborador, creadoEn: ahora });
      this.encadenar("corroboracion", sha256(`${g.sal}|${corroborador}|${ahora.toString()}`), ahora);
    }
    return { insertada: !existe, reporte: this.aFila(g) };
  }

  async borrarReporte(id: string, autorDireccion: string, ahora: number): Promise<boolean> {
    const g = this.reportes.get(id);
    if (!g || g.fila.autorDireccion.toLowerCase() !== autorDireccion.toLowerCase()) return false;
    this.suprimir(g, ahora);
    return true;
  }

  private suprimir(g: Guardado, ahora: number): number {
    const quitadas = this.corroboraciones.filter((c) => c.reporteId === g.fila.id);
    for (const c of quitadas) this.corroboraciones.splice(this.corroboraciones.indexOf(c), 1);
    this.reportes.delete(g.fila.id);
    for (let i = this.denuncias.length - 1; i >= 0; i -= 1) {
      if (this.denuncias[i]?.reporteId === g.fila.id) this.denuncias.splice(i, 1);
    }
    this.encadenar("supresion", sha256(`supresion|${g.reciboRegistro.hashEntrada}`), ahora);
    return quitadas.length;
  }

  /* --- Denuncias y consentimiento --- */

  async registrarDenuncia(
    reporteId: string,
    denunciante: string,
    motivo: MotivoDenuncia,
    detalle: string | null,
    umbralOcultar: number,
    ahora: number,
  ): Promise<ResultadoDenuncia> {
    const g = this.reportes.get(reporteId);
    if (!g) return { estado: "no_existe" };
    const delReporte = this.denuncias.filter((d) => d.reporteId === reporteId);
    if (delReporte.some((d) => d.denunciante.toLowerCase() === denunciante.toLowerCase())) {
      return { estado: "repetida" };
    }
    this.denuncias.push({ reporteId, denunciante, motivo, detalle, creadoEn: ahora });
    if (delReporte.length + 1 >= umbralOcultar) g.fila.oculto = true;
    return { estado: "ok", oculto: g.fila.oculto };
  }

  async obtenerConsentimiento(autorDireccion: string): Promise<Consentimiento | null> {
    return this.consentimientos.get(autorDireccion.toLowerCase()) ?? this.consentimientoPorDefecto;
  }

  async guardarConsentimiento(autorDireccion: string, consentimiento: Consentimiento): Promise<void> {
    this.consentimientos.set(autorDireccion.toLowerCase(), consentimiento);
  }

  /* --- ARCO --- */

  async exportarDatosDeAutor(autorDireccion: string): Promise<DatosDeAutor> {
    const minuscula = autorDireccion.toLowerCase();
    return {
      reportes: [...this.reportes.values()]
        .filter((g) => g.fila.autorDireccion.toLowerCase() === minuscula)
        .map((g) => this.aFila(g)),
      corroboraciones: this.corroboraciones
        .filter((c) => c.direccion.toLowerCase() === minuscula)
        .map((c) => ({ reporteId: c.reporteId, creadoEn: c.creadoEn })),
      denuncias: this.denuncias
        .filter((d) => d.denunciante.toLowerCase() === minuscula)
        .map((d) => ({ reporteId: d.reporteId, motivo: d.motivo, detalle: d.detalle, creadoEn: d.creadoEn })),
      consentimiento: this.consentimientos.get(minuscula) ?? null,
    };
  }

  async borrarDatosDeAutor(
    autorDireccion: string,
    ahora: number,
  ): Promise<{ reportes: number; corroboraciones: number }> {
    const minuscula = autorDireccion.toLowerCase();
    let corroboracionesBorradas = 0;
    let reportesBorrados = 0;
    for (const g of [...this.reportes.values()]) {
      if (g.fila.autorDireccion.toLowerCase() !== minuscula) continue;
      corroboracionesBorradas += this.suprimir(g, ahora);
      reportesBorrados += 1;
    }
    for (let i = this.corroboraciones.length - 1; i >= 0; i -= 1) {
      if (this.corroboraciones[i]?.direccion.toLowerCase() === minuscula) {
        this.corroboraciones.splice(i, 1);
        corroboracionesBorradas += 1;
      }
    }
    for (let i = this.denuncias.length - 1; i >= 0; i -= 1) {
      if (this.denuncias[i]?.denunciante.toLowerCase() === minuscula) this.denuncias.splice(i, 1);
    }
    this.consentimientos.delete(minuscula);
    return { reportes: reportesBorrados, corroboraciones: corroboracionesBorradas };
  }

  /* --- Registro --- */

  async listarRegistro(o: { desde: number; limite: number }): Promise<EntradaRegistro[]> {
    return this.registro.filter((e) => e.secuencia >= o.desde).slice(0, o.limite);
  }

  async cabezaRegistro(): Promise<number> {
    return this.registro.at(-1)?.secuencia ?? 0;
  }

  /* --- Cuotas --- */

  async consumirCuota(
    clave: string,
    ventanaMs: number,
    maximo: number,
    ahora: number,
  ): Promise<ResultadoCuota> {
    const actual = this.cuotas.get(clave);
    if (!actual || ahora - actual.inicio >= ventanaMs) {
      this.cuotas.set(clave, { inicio: ahora, cuenta: 1 });
      return { permitido: true, reintentarEn: null };
    }
    if (actual.cuenta >= maximo) return { permitido: false, reintentarEn: actual.inicio + ventanaMs };
    actual.cuenta += 1;
    return { permitido: true, reintentarEn: null };
  }

  /** Claves de cuota vistas: sirve para comprobar que no llevan IP ni correo en claro. */
  clavesDeCuota(): string[] {
    return [...this.cuotas.keys()];
  }

  /* --- Buzon --- */

  private buzon(vinculoId: string, ahora: number): Buzon | null {
    const b = this.buzones.get(vinculoId);
    if (!b) return null;
    if (b.ultimaActividad <= ahora - RETENCION_BUZON_MS) {
      this.buzones.delete(vinculoId);
      return null;
    }
    return b;
  }

  async registrarInvitacion(vinculoId: string, expiraEn: number, ahora: number): Promise<boolean> {
    if (this.buzon(vinculoId, ahora)) return false;
    this.buzones.set(vinculoId, {
      invitacionExpiraEn: expiraEn,
      tokenHash: null,
      revocado: false,
      sobre: null,
      ultimaActividad: ahora,
    });
    return true;
  }

  async leerSobre(vinculoId: string, ahora: number): Promise<EstadoBuzon> {
    const b = this.buzon(vinculoId, ahora);
    if (!b) return { sobre: null, revocado: false };
    return { sobre: b.sobre && b.sobre.expiraEn > ahora ? b.sobre : null, revocado: b.revocado };
  }

  async guardarSobre(
    vinculoId: string,
    sobre: SobreGuardado,
    tokenEscrituraHash: string,
    ahora: number,
  ): Promise<ResultadoEscrituraBuzon> {
    const b = this.buzon(vinculoId, ahora);
    if (!b) return "sin_invitacion";
    if (b.revocado) return "revocado";
    if (b.tokenHash === null) {
      if (b.invitacionExpiraEn <= ahora) return "invitacion_vencida";
    } else if (b.tokenHash !== tokenEscrituraHash) {
      return "token_invalido";
    }
    b.tokenHash = tokenEscrituraHash;
    b.sobre = sobre;
    b.ultimaActividad = ahora;
    return "ok";
  }

  async revocarBuzon(
    vinculoId: string,
    tokenEscrituraHash: string,
    ahora: number,
  ): Promise<"ok" | "token_invalido" | "no_existe"> {
    const b = this.buzon(vinculoId, ahora);
    if (!b || b.tokenHash === null) return "no_existe";
    if (b.tokenHash !== tokenEscrituraHash) return "token_invalido";
    b.revocado = true;
    b.sobre = null;
    b.ultimaActividad = ahora;
    return "ok";
  }

  /* --- Operacion --- */

  async salud(): Promise<boolean> {
    return this.saludable;
  }

  async cerrar(): Promise<void> {
    this.cerrado = true;
  }
}
