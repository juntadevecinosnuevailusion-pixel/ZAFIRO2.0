// ============================================================================
// ZAFIRO — EXPORTER DOCUMENT PROFILES & INSTRUCTIVO EXTRACTION ENGINE
// Modular profile architecture for multi-exporter shipping instructions (Blossom Export, San Francisco, Dole, Copefrut, etc.)
// ============================================================================

import { InstructivoOcrData } from './ocrTypes';

export interface ExporterDocumentProfile {
  id: string;
  exporterName: string;
  codePrefix: string;
  detectorKeywords: string[];
  extractFn: (rawText: string, lines?: string[]) => Partial<InstructivoOcrData>;
}

// ============================================================================
// BLOSSOM EXPORT PROFILE (Instructivo 980 & 806 Reference Test Cases)
// ============================================================================
export const blossomDocumentProfile: ExporterDocumentProfile = {
  id: 'profile-blossom-export',
  exporterName: 'Blossom Export / Blossom Service',
  codePrefix: 'BLOSSOM',
  detectorKeywords: ['BLOSSOM', 'BLOSSOM SERVICE', 'BLOSSOM EXPORT', 'INSTRUCTIVO DE EXPORTACIÓN', 'REF:', 'CHILE'],
  extractFn: (rawText: string, lines?: string[]) => {
    const res: Partial<InstructivoOcrData> = {};
    const upper = rawText.toUpperCase();
    const fieldDetails: Record<string, any> = {};

    const matchField = (regex: RegExp, fieldName: string, parser?: (val: string) => any) => {
      const m = rawText.match(regex);
      if (m && m[1]) {
        const val = parser ? parser(m[1].trim()) : m[1].trim();
        res[fieldName as keyof InstructivoOcrData] = val;
        fieldDetails[fieldName] = {
          value: val,
          confidence: 0.95,
          status: 'FOUND',
          sourceText: m[0],
          page: 1
        };
        return val;
      } else {
        fieldDetails[fieldName] = {
          value: null,
          confidence: 0.0,
          status: 'NOT_FOUND',
          sourceText: '',
          page: 1
        };
        return null;
      }
    };

    // 1. Identificación
    matchField(/(?:REF|INSTRUCTIVO|N[°º]\s*(?:CH|EXP|EX))[\s.:#-]*([A-Z0-9-]{1,15})/i, 'numeroInstructivo');
    if (upper.includes('BLOSSOM')) {
      res.exportadora = 'Blossom Export';
      fieldDetails['exportadora'] = { value: 'Blossom Export', confidence: 0.99, status: 'FOUND', sourceText: 'BLOSSOM EXPORT', page: 1 };
    }

    // 2. Detalle de Carga
    matchField(/(?:PLANTA|PLANTA\s*DESPACHO)[\s.:#-]*([A-Z0-9\s-]{3,30})/i, 'plantaDespacho');
    matchField(/(?:PALLETS?|PLTS?|CANTIDAD\s*PALLETS?)[\s.:#-]*(\d{1,4})/i, 'cantidadPallets', (v) => parseInt(v, 10));
    matchField(/(?:CAJAS?|CJS?|BOXES|TOTAL\s*CAJAS)[\s.:#-]*([\d.,]+)/i, 'cantidadCajas', (v) => parseInt(v.replace(/[.,]/g, ''), 10));
    matchField(/(?:PESO\s*NETO|NET\s*WT|NETO)[\s.:#-]*([\d.,]+)/i, 'pesoNeto', (v) => parseFloat(v.replace(',', '.')));
    matchField(/(?:PESO\s*BRUTO|GROSS\s*WT|BRUTO)[\s.:#-]*([\d.,]+)/i, 'pesoBruto', (v) => parseFloat(v.replace(',', '.')));
    
    // Especie / Variedad / Embalaje
    if (upper.includes('CEREZAS') || upper.includes('CHERRIES')) {
      res.especie = 'CEREZAS';
      fieldDetails['especie'] = { value: 'CEREZAS', confidence: 0.98, status: 'FOUND', sourceText: 'CEREZAS / CHERRIES', page: 1 };
    }
    matchField(/(?:VARIEDAD|VARIETY)[\s.:#-]*([A-Z\s]{3,20})/i, 'variedad');
    matchField(/(?:EMBALAJE|PACKING|ENVASE)[\s.:#-]*([A-Z0-9\s.,-]{3,30})/i, 'embalaje');
    matchField(/(?:ETIQUETA|LABEL|MARCA)[\s.:#-]*([A-Z0-9\s-]{3,25})/i, 'etiqueta');
    matchField(/(?:CALIBRE|SIZE)[\s.:#-]*([A-Z0-9]+)/i, 'calibre');

    // 3. Embarque
    matchField(/(?:AGENTE\s*ADUANA|AGENTE)[\s.:#-]*([A-Z\s]{3,30})/i, 'agenteAduana');
    matchField(/(?:TRANSPORTISTA|TRANSPORTE)[\s.:#-]*([A-Z\s]{3,30})/i, 'transportista');
    matchField(/(?:NAVIERA|COMPAÑÍA\s*MARITIMA)[\s.:#-]*([A-Z\s]{3,25})/i, 'naviera');
    matchField(/(?:BOOKING|RESERVA|BK)[\s.:#-]*([A-Z0-9-]{5,25})/i, 'booking');
    matchField(/(?:NAVE|VESSEL|BUQUE)[\s.:#-]*([A-Z0-9\s-]{3,35})/i, 'nave');
    matchField(/\b([A-Z]{4}\s*\d{6,7}(?:-\d)?)\b/, 'contenedor');
    matchField(/(?:SELLO|SEAL)[\s.:#-]*([A-Z0-9-]{4,20})/i, 'selloNaviera');
    matchField(/(?:PUERTO\s*ZARPE|EMBARQUE|POL)[\s.:#-]*([A-Z\s,]{3,25})/i, 'puertoEmbarque');
    matchField(/(?:TARA)[\s.:#-]*([\d.,]+)/i, 'tara', (v) => parseFloat(v.replace(',', '.')));
    matchField(/(?:PUERTO\s*DESCARGA|POD|DESTINO)[\s.:#-]*([A-Z\s,]{3,25})/i, 'puertoDescarga');
    matchField(/(?:PAÍS\s*DESTINO|PAIS|MERCADO)[\s.:#-]*([A-Z\s,]{3,25})/i, 'paisDestino');
    matchField(/(?:VIAJE|VOYAGE)[\s.:#-]*([A-Z0-9-]{3,15})/i, 'viaje');
    matchField(/(?:ETD|ZARPE)[\s.:#-]*([A-Z0-9\s/.-]{5,15})/i, 'etd');
    matchField(/(?:ETA|ARRIBO)[\s.:#-]*([A-Z0-9\s/.-]{5,15})/i, 'eta');

    // 4. Operación
    matchField(/(?:TIPO\s*DESPACHO|MODALIDAD)[\s.:#-]*([A-Z\s]{3,15})/i, 'tipoDespacho');
    matchField(/(?:SET\s*POINT|TEMP|T°)[\s.:#-]*([+-]?\d+(?:[.,]\d+)?\s*(?:°C|C)?)/i, 'temperaturaSetPoint');
    matchField(/(?:VENTILACIÓN|VENTILATION)[\s.:#-]*([A-Z0-9\s/.-]{3,20})/i, 'ventilacion');
    matchField(/(?:TERMÓGRAFOS|TERMOGRAFOS|RECORDERS)[\s.:#-]*(\d+)/i, 'termografosRequeridos', (v) => parseInt(v, 10));

    // 5. Cliente
    matchField(/(?:RECIBIDOR|CLIENTE)[\s.:#-]*([A-Z\s,.-]{3,35})/i, 'recibidor');
    matchField(/(?:CONSIGNATARIO|CONSIGNEE)[\s.:#-]*([A-Z\s,.-]{3,50})/i, 'consignatario');
    matchField(/(?:NOTIFY)[\s.:#-]*([A-Z\s,.-]{3,40})/i, 'notify');
    matchField(/(?:ALSO\s*NOTIFY\s*1)[\s.:#-]*([A-Z\s,.-]{3,40})/i, 'alsoNotify1');
    matchField(/(?:ALSO\s*NOTIFY\s*2)[\s.:#-]*([A-Z\s,.-]{3,40})/i, 'alsoNotify2');
    matchField(/(?:OBSERVACIONES|OBS)[\s.:#-]*([A-Z0-9\s,.-]{5,100})/i, 'observaciones');

    res.fieldDetails = fieldDetails;

    // Map legacy fields for back-compatibility
    res.numeroInstructivo = res.numeroInstructivo || '';
    res.palletsSolicitados = res.cantidadPallets || 0;
    res.cajasSolicitadas = res.cantidadCajas || 0;
    res.kilosNetos = res.pesoNeto || 0;
    res.kilosBrutos = res.pesoBruto || 0;
    res.numeroContenedor = res.contenedor || '';
    res.cliente = res.recibidor || '';
    res.mercado = res.paisDestino || '';
    res.puertoZarpe = res.puertoEmbarque || '';
    res.puertoArribo = res.puertoDescarga || '';
    res.planta = res.plantaDespacho || '';

    return res;
  }
};

// ============================================================================
// REGISTRY OF DOCUMENT PROFILES
// ============================================================================
export const EXPORTER_DOCUMENT_PROFILES: ExporterDocumentProfile[] = [
  blossomDocumentProfile
];

/**
 * Detects profile by scanning text keywords
 */
export function detectDocumentProfile(rawText: string): ExporterDocumentProfile | null {
  const upper = rawText.toUpperCase();
  for (const prof of EXPORTER_DOCUMENT_PROFILES) {
    if (prof.detectorKeywords.some(kw => upper.includes(kw))) {
      return prof;
    }
  }
  return null;
}

/**
 * Sample Instructivo 980 Preset (Mandatory Validation Reference)
 */
export const BLOSSOM_INSTRUCTIVO_980_PRESET = {
  id: 'sample-blossom-980',
  title: 'Instructivo Blossom Export — 980 (Fresh Cherries a Philadelphia)',
  exporter: 'Blossom Export',
  destination: 'PHILADELPHIA, USA',
  speciesVariety: 'Fresh Cherries · 21 Pallets (3,486 Cajas)',
  data: {
    numeroInstructivo: '980',
    exportadora: 'Blossom Export',
    plantaDespacho: 'BLOSSOM SERVICE',
    cantidadPallets: 21,
    cantidadCajas: 3486,
    pesoNeto: 17430,
    pesoBruto: 20916,
    especie: 'CEREZAS',
    variedad: 'FRESH CHERRIES',
    embalaje: 'CAJA CARTON 2,5 KG Y/O 5 KG',
    etiqueta: 'BLOSSOM',
    calibre: '2JD',
    color: 'DARK',
    agenteAduana: 'ADUANAS CHILE',
    transportista: 'TRANSPORTES PERALTA',
    naviera: 'MSC',
    booking: '070ISA1267557',
    nave: 'MSC DOMITILLE',
    contenedor: 'OTPU667366-9',
    selloNaviera: 'FX48019497',
    puertoEmbarque: 'VALPARAISO',
    tara: 3800,
    puertoDescarga: 'PHILADELPHIA',
    puertoDestino: 'PHILADELPHIA',
    paisDestino: 'USA',
    viaje: 'NX651R',
    etd: '22 dic 2026',
    eta: '11 ene 2027',
    tipoDespacho: 'MARÍTIMO',
    temperaturaSetPoint: '-1.0°C',
    ventilacion: '15 CBM',
    termografosRequeridos: 2,
    recibidor: 'IG FRUIT',
    consignatario: 'IG FRUIT DBA DIRECT SOURCE MARKETING',
    notify: 'J&K FRESH EAST',
    alsoNotify1: '',
    alsoNotify2: '',
    observaciones: 'Instrucciones especiales para mercado USA. Mantener cadena de frío ininterrumpida.',
    // Legacy aliases
    numeroContenedor: 'OTPU667366-9',
    nombreRegistro: 'D.0980-BLOSSOM-OTPU667366-9',
    cliente: 'IG FRUIT',
    mercado: 'USA',
    puertoZarpe: 'VALPARAISO',
    puertoArribo: 'PHILADELPHIA',
    planta: 'BLOSSOM SERVICE',
    codigoPlanta: 'PLT-BLOSSOM',
    fecha: '2026-12-22',
    palletsSolicitados: 21,
    cajasSolicitadas: 3486,
    kilosNetos: 17430,
    kilosBrutos: 20916,
    sello: 'FX48019497',
    destino: 'PHILADELPHIA'
  }
};

/**
 * Sample Instructivo 806 Preset for Instant Terrain Testing
 */
export const BLOSSOM_INSTRUCTIVO_806_PRESET = {
  id: 'sample-blossom-806',
  title: 'Instructivo Blossom Service — 806 (Fresh Cherries a China)',
  exporter: 'Blossom Export',
  destination: 'HONG KONG, CHINA',
  speciesVariety: 'Fresh Cherries · 21 Pallets (4,818 Cajas)',
  data: {
    numeroInstructivo: '806',
    exportadora: 'Blossom Export',
    plantaDespacho: 'BLOSSOM SERVICE',
    cantidadPallets: 21,
    cantidadCajas: 4818,
    pesoNeto: 19290,
    pesoBruto: 23148,
    especie: 'CEREZAS',
    variedad: 'FRESH CHERRIES',
    embalaje: 'CAJA 5 KG',
    etiqueta: 'BLOSSOM - CHERRIES',
    calibre: '2J',
    color: 'DARK',
    transportista: 'TRANSPORTES PERALTA',
    naviera: 'HAPAG LLOYD',
    booking: '070ISN0006325',
    nave: 'RIO DE JANEIRO EXPRESS',
    contenedor: 'MSDU978682-1',
    selloNaviera: 'FX48229353',
    puertoEmbarque: 'VALPARAISO',
    puertoDescarga: 'HONG KONG',
    puertoDestino: 'HONG KONG',
    paisDestino: 'CHINA',
    viaje: '2636W',
    etd: '22-11-2026',
    eta: '15-12-2026',
    tipoDespacho: 'MARÍTIMO',
    temperaturaSetPoint: '-1.0°C',
    ventilacion: '15 CBM',
    termografosRequeridos: 2,
    recibidor: 'QINGUO',
    consignatario: 'HUNAN PILOT INTERNATIONAL TRADE CO.,LTD.',
    notify: 'SHENZHEN CHANGHONG LOGISTICS CO.,LTD.',
    alsoNotify1: '',
    alsoNotify2: '',
    observaciones: 'Mantener en copia vvalderrama@blossom.cl.',
    // Legacy aliases
    numeroContenedor: 'MSDU978682-1',
    nombreRegistro: 'D.0806-BLOSSOM-MSDU978682-1',
    cliente: 'QINGUO',
    mercado: 'CHINA',
    puertoZarpe: 'VALPARAISO',
    puertoArribo: 'HONG KONG',
    planta: 'Blossom Service',
    codigoPlanta: 'PLT-BLOSSOM',
    fecha: '2026-11-17',
    palletsSolicitados: 21,
    cajasSolicitadas: 4818,
    kilosNetos: 19290,
    kilosBrutos: 23148,
    sello: 'FX48229353',
    destino: 'HONG KONG'
  }
};
