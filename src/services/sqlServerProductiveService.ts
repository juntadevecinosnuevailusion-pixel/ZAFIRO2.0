/**
 * ZAFIRO GESTIÓN DE FRÍO & DESPACHO — SERVICIO SQL SERVER CAJAS_EMBALADAS
 * Conexión de solo lectura al motor central de producción en 10.10.9.3.
 * Acceso estrictamente READ-ONLY: Cero operaciones de escritura (INSERT, UPDATE, DELETE).
 * En caso de que la red del frigorífico esté desconectada o el servidor no responda,
 * activa de forma transparente la contingencia operacional (Excel / caché local)
 * preservando el formato exacto de los campos productivos.
 */

import sql from 'mssql';

export interface ProductiveBoxRecord {
  folio: string;               // Folio del pallet (string conservando ceros a la izquierda)
  cli_nombre: string;          // Nombre de la Exportadora / Cliente
  Tipo: string;                // Tipo de pallet: 'Completo', 'Pitufo', 'Saldo'
  enva_codigo: string;         // Código de embalaje (e.g. 'CBM1MSG', 'C05')
  enva_nombre: string;         // Descripción del envase (e.g. 'Caja 5.0 kg')
  variedad_timbrada: string;   // Variedad de cereza (e.g. 'SANTINA', 'LAPINS', 'REGINA')
  calibre: string;             // Calibre timbrado (e.g. '3J', '2JD', 'XL')
  cate_nombre: string;         // Categoría / Color (e.g. 'DARK', 'LIGHT', 'CAT 1')
  prod_codigo: string;         // Código de productor (e.g. 'PRD-1102-01')
  total_cajas: number;         // Cantidad total de cajas físicas en el pallet
  Fecha_emb: string;           // Fecha de embalaje
  nom_reserba: string | null;  // Nombre de la reserva productiva (nom_reserba / Nombre_Reserva)
}

export interface SqlServerConnectionStatus {
  connected: boolean;
  host: string;
  database: string;
  port: number;
  latencyMs?: number;
  contingencyMode: boolean;
  contingencyRecordCount: number;
  message: string;
  error?: string;
}

export class SqlServerProductiveService {
  private static instance: SqlServerProductiveService;
  private pool: sql.ConnectionPool | null = null;
  private isConnecting: boolean = false;
  private contingencyStore: Map<string, ProductiveBoxRecord> = new Map();
  private host: string;
  private database: string;
  private port: number;
  private user: string;
  private password: string;

  private constructor() {
    this.host = process.env.SQL_SERVER_HOST || '10.10.9.3';
    this.database = process.env.SQL_SERVER_DATABASE || 'CAJAS_EMBALADAS';
    this.port = parseInt(process.env.SQL_SERVER_PORT || '1433', 10);
    this.user = process.env.SQL_SERVER_USER || 'zafiro_reader';
    this.password = process.env.SQL_SERVER_PASSWORD || '';

    // Cargar registros de prueba oficiales para contingencia inicial
    this.seedContingencyRecords();
  }

  public static getInstance(): SqlServerProductiveService {
    if (!SqlServerProductiveService.instance) {
      SqlServerProductiveService.instance = new SqlServerProductiveService();
    }
    return SqlServerProductiveService.instance;
  }

  private seedContingencyRecords() {
    const seeds: ProductiveBoxRecord[] = [
      {
        folio: '004523',
        cli_nombre: 'Exportadora Valle Central',
        Tipo: 'Completo',
        enva_codigo: 'EMB-5KG',
        enva_nombre: 'Caja 5.0 kg Telescópica',
        variedad_timbrada: 'LAPINS',
        calibre: '2JD',
        cate_nombre: 'DARK',
        prod_codigo: 'PRD-1102-01',
        total_cajas: 160,
        Fecha_emb: '2026-11-02T08:30:00Z',
        nom_reserba: 'RES-ASIA-01'
      },
      {
        folio: '60047',
        cli_nombre: 'Exportadora Valle Central',
        Tipo: 'Completo',
        enva_codigo: 'CBM1MSG',
        enva_nombre: 'Caja 5.0 kg Cartón',
        variedad_timbrada: 'SANTINA',
        calibre: '3J',
        cate_nombre: 'DARK',
        prod_codigo: 'PRD-1102-03',
        total_cajas: 112,
        Fecha_emb: '2026-11-02T09:15:00Z',
        nom_reserba: 'RES-ASIA-01'
      },
      {
        folio: '61235',
        cli_nombre: 'Exportadora Valle Central',
        Tipo: 'Completo',
        enva_codigo: 'CBM1MSG',
        enva_nombre: 'Caja 5.0 kg Cartón',
        variedad_timbrada: 'LAPINS',
        calibre: '2JD',
        cate_nombre: 'DARK',
        prod_codigo: 'PRD-1102-01',
        total_cajas: 160,
        Fecha_emb: '2026-11-03T10:00:00Z',
        nom_reserba: null
      },
      {
        folio: '69999',
        cli_nombre: 'Exportadora del Maipo',
        Tipo: 'Completo',
        enva_codigo: 'CBM1MSG',
        enva_nombre: 'Caja 5.0 kg Cartón',
        variedad_timbrada: 'REGINA',
        calibre: '3J',
        cate_nombre: 'DARK',
        prod_codigo: 'PRD-1102-05',
        total_cajas: 140,
        Fecha_emb: '2026-11-03T11:00:00Z',
        nom_reserba: null
      },
      {
        folio: '071004',
        cli_nombre: 'Exportadora Valle Central',
        Tipo: 'Saldo',
        enva_codigo: 'C05',
        enva_nombre: 'Caja 2.5 kg',
        variedad_timbrada: 'REGINA',
        calibre: '4JD',
        cate_nombre: 'DARK',
        prod_codigo: 'PRD-1102-04',
        total_cajas: 80,
        Fecha_emb: '2026-11-03T07:45:00Z',
        nom_reserba: null
      },
      {
        folio: '008129',
        cli_nombre: 'Exportadora Valle Central',
        Tipo: 'Completo',
        enva_codigo: 'CBM1MSG',
        enva_nombre: 'Caja 5.0 kg Telescópica',
        variedad_timbrada: 'SANTINA',
        calibre: '3J',
        cate_nombre: 'DARK',
        prod_codigo: 'PRD-1102-02',
        total_cajas: 160,
        Fecha_emb: '2026-11-03T11:20:00Z',
        nom_reserba: null
      },
      {
        folio: '003891',
        cli_nombre: 'Exportadora Valle Central',
        Tipo: 'Completo',
        enva_codigo: 'EMB-5KG',
        enva_nombre: 'Caja 5.0 kg',
        variedad_timbrada: 'BING',
        calibre: 'XL',
        cate_nombre: 'DARK',
        prod_codigo: 'PRD-1102-01',
        total_cajas: 120,
        Fecha_emb: '2026-11-01T15:00:00Z',
        nom_reserba: null
      }
    ];

    for (const rec of seeds) {
      this.contingencyStore.set(rec.folio, rec);
    }
  }

  /**
   * Inicializa o recupera el pool de conexión hacia 10.10.9.3
   */
  private async getPool(): Promise<sql.ConnectionPool> {
    if (this.pool && this.pool.connected) {
      return this.pool;
    }

    if (this.isConnecting) {
      // Esperar brevemente si ya hay un intento en curso
      await new Promise(resolve => setTimeout(resolve, 300));
      if (this.pool && this.pool.connected) return this.pool;
    }

    this.isConnecting = true;
    try {
      const config: sql.config = {
        server: this.host,
        port: this.port,
        database: this.database,
        user: this.user,
        password: this.password,
        connectionTimeout: 2500, // Timeout rápido para no retrasar la interfaz si la red no alcanza 10.10.9.3
        requestTimeout: 4000,
        options: {
          encrypt: false, // Entorno de red local de frigorífico
          trustServerCertificate: true,
          readOnlyIntent: true // Garantizar intención de solo lectura a nivel protocolo
        },
        pool: {
          max: 10,
          min: 0,
          idleTimeoutMillis: 30000
        }
      };

      this.pool = await new sql.ConnectionPool(config).connect();
      return this.pool;
    } catch (err) {
      this.pool = null;
      throw err;
    } finally {
      this.isConnecting = false;
    }
  }

  /**
   * Consulta el estado de conectividad con SQL Server 10.10.9.3
   */
  public async getStatus(): Promise<SqlServerConnectionStatus> {
    const t0 = performance.now();
    try {
      const pool = await this.getPool();
      const result = await pool.request().query('SELECT 1 AS ping, DB_NAME() AS currentDb');
      const latencyMs = Math.round(performance.now() - t0);

      return {
        connected: true,
        host: this.host,
        database: this.database,
        port: this.port,
        latencyMs,
        contingencyMode: false,
        contingencyRecordCount: this.contingencyStore.size,
        message: `Conectado a SQL Server ${this.host}:${this.port}/${this.database} (Latencia: ${latencyMs}ms)`
      };
    } catch (err: any) {
      return {
        connected: false,
        host: this.host,
        database: this.database,
        port: this.port,
        contingencyMode: true,
        contingencyRecordCount: this.contingencyStore.size,
        message: `Servidor SQL 10.10.9.3 no accesible desde este host (${err.code || err.message}). Operando bajo Contingencia Oficial.`,
        error: err.message
      };
    }
  }

  /**
   * Consulta un folio productivo de forma estrictamente de solo lectura y parametrizada.
   * Si SQL Server no está disponible en la red actual, consulta la fuente de contingencia local.
   */
  public async getPalletByFolio(folioInput: string): Promise<{
    found: boolean;
    data: ProductiveBoxRecord | null;
    source: 'SQL_SERVER_10.10.9.3' | 'CONTINGENCIA_EXCEL_LOCAL';
    latencyMs: number;
    error?: string;
  }> {
    const cleanFolio = String(folioInput || '').trim();
    if (!cleanFolio) {
      return {
        found: false,
        data: null,
        source: 'CONTINGENCIA_EXCEL_LOCAL',
        latencyMs: 0,
        error: 'Folio vacío'
      };
    }

    const t0 = performance.now();

    // 1. Intentar consulta real a SQL Server 10.10.9.3
    try {
      const pool = await this.getPool();
      const request = pool.request();
      request.input('folio', sql.VarChar(50), cleanFolio);

      // Consulta de solo lectura parametrizada con nombres exactos de CAJAS_EMBALADAS
      const query = `
        SELECT TOP 1
          CAST(folio AS VARCHAR(50)) AS folio,
          ISNULL(cli_nombre, '') AS cli_nombre,
          ISNULL(Tipo, 'Completo') AS Tipo,
          ISNULL(enva_codigo, '') AS enva_codigo,
          ISNULL(enva_nombre, '') AS enva_nombre,
          ISNULL(variedad_timbrada, '') AS variedad_timbrada,
          ISNULL(calibre, '') AS calibre,
          ISNULL(cate_nombre, '') AS cate_nombre,
          ISNULL(prod_codigo, '') AS prod_codigo,
          ISNULL(total_cajas, 0) AS total_cajas,
          CONVERT(VARCHAR(30), Fecha_emb, 126) AS Fecha_emb,
          ISNULL(nom_reserba, ISNULL(Nombre_Reserva, '')) AS nom_reserba
        FROM CAJAS_EMBALADAS WITH (NOLOCK)
        WHERE folio = @folio;
      `;

      const result = await request.query(query);
      const latencyMs = Math.round(performance.now() - t0);

      if (result.recordset && result.recordset.length > 0) {
        const row = result.recordset[0];
        return {
          found: true,
          data: {
            folio: String(row.folio).trim(),
            cli_nombre: String(row.cli_nombre).trim(),
            Tipo: String(row.Tipo).trim(),
            enva_codigo: String(row.enva_codigo).trim(),
            enva_nombre: String(row.enva_nombre).trim(),
            variedad_timbrada: String(row.variedad_timbrada).trim(),
            calibre: String(row.calibre).trim(),
            cate_nombre: String(row.cate_nombre).trim(),
            prod_codigo: String(row.prod_codigo).trim(),
            total_cajas: Number(row.total_cajas),
            Fecha_emb: row.Fecha_emb,
            nom_reserba: row.nom_reserba ? String(row.nom_reserba).trim() : null
          },
          source: 'SQL_SERVER_10.10.9.3',
          latencyMs
        };
      } else {
        return {
          found: false,
          data: null,
          source: 'SQL_SERVER_10.10.9.3',
          latencyMs
        };
      }
    } catch {
      // 2. Fallback a Contingencia Local cuando 10.10.9.3 es inalcanzable
      const latencyMs = Math.round(performance.now() - t0);
      const localMatch = this.contingencyStore.get(cleanFolio);

      if (localMatch) {
        return {
          found: true,
          data: { ...localMatch },
          source: 'CONTINGENCIA_EXCEL_LOCAL',
          latencyMs
        };
      }

      return {
        found: false,
        data: null,
        source: 'CONTINGENCIA_EXCEL_LOCAL',
        latencyMs
      };
    }
  }

  /**
   * Carga masiva de contingencia desde archivo Excel / CSV de packing
   * Permite mantener la operación activa si se corta la fibra óptica hacia 10.10.9.3.
   */
  public importContingencyRecords(records: ProductiveBoxRecord[]): {
    importedCount: number;
    totalInStore: number;
  } {
    let count = 0;
    for (const rec of records) {
      if (rec.folio) {
        const cleanFolio = String(rec.folio).trim();
        this.contingencyStore.set(cleanFolio, {
          ...rec,
          folio: cleanFolio
        });
        count++;
      }
    }
    return {
      importedCount: count,
      totalInStore: this.contingencyStore.size
    };
  }

  /**
   * Obtiene todos los registros en la fuente de contingencia
   */
  public getAllContingencyRecords(): ProductiveBoxRecord[] {
    return Array.from(this.contingencyStore.values());
  }
}

export const sqlServerProductiveService = SqlServerProductiveService.getInstance();
