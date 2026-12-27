// ============================================================================
// ZAFIRO 2.0 — PERFILES CONFIGURABLES OCR VENTANA JUMBO (ETIQUETAS DE PALLET)
// Reconoce distintas presentaciones de etiquetas de exportación sin inventar datos.
// Conserva ceros iniciales, diferencia caracteres ambiguos y marca campos ilegibles.
// ============================================================================

import { OcrRecognizedLine, OcrFieldValidationStatus, ValidatedOcrField } from './ocrTypes';
import { ocrConfidence } from './ocrConfidence';
import { storageService } from '../storage/storageService';

export const JUMBO_PROFILES_STORAGE_KEY = 'zafiro_jumbo_ocr_profiles_v1';

export interface JumboLabelProfile {
  id: string;
  name: string;
  exporterMatch?: string[];
  description: string;
  folioRegexes: string[];
  cajasRegexes: string[];
  packagingCodeRegexes: string[];
  packagingTypeRegexes: string[];
  producerRegexes: string[];
  csgRegexes: string[];
  lotRegexes: string[];
  active: boolean;
}

export const DEFAULT_JUMBO_PROFILES: JumboLabelProfile[] = [
  {
    id: 'jumbo-chile-standard',
    name: 'Ventana Jumbo Estándar Exportación Chile',
    exporterMatch: ['SAN FRANCISCO', 'HUAQUEN', 'HUAQUÉN', 'COPEFRUT', 'DOLE', 'GARCES', 'SUBSOLE'],
    description: 'Etiqueta térmica de pallet con Folio/Tarja, Especie, Variedad, Calibre, Color, Embalaje, Cajas y CSG.',
    folioRegexes: [
      '(?:FOLIO|PALLET\\s*ID|PALLET|TARJA|N[°º]\\s*PALLET|PLT\\s*N[°º]?)\\s*[:.#-]?\\s*([A-Z0-9-]{4,18})',
      '(?:SSCC|SERIAL|BARCODE)\\s*[:.#-]?\\s*([0-9]{6,20})'
    ],
    cajasRegexes: [
      '(?:CAJAS|CJS|BOXES|CARTONS|CANT\\.?\\s*CAJAS|QTY)\\s*[:.#-]?\\s*(\\d{1,4})\\b',
      '\\b(\\d{2,3})\\s*(?:CJS|CAJAS|BOXES)\\b'
    ],
    packagingCodeRegexes: [
      '(?:COD\\.?\\s*EMB(?:ALAJE)?|EMB\\.?\\s*COD|PACK\\s*CODE|ENVASE)\\s*[:.#-]?\\s*([A-Z0-9-]{2,12})'
    ],
    packagingTypeRegexes: [
      '(?:EMBALAJE|TIPO\\s*EMBALAJE|PACKAGING|ENVASE|ETIQUETA)\\s*[:.#-]?\\s*([A-Z0-9\\s.,/-]{3,32})'
    ],
    producerRegexes: [
      '(?:PRODUCTOR|GROWER|PROD\\.?|ORIGEN)\\s*[:.#-]?\\s*([A-Z0-9\\s.,-]{3,40})'
    ],
    csgRegexes: [
      '(?:CSG|COD\\.?\\s*SAG|SAG|CSP)\\s*[:.#-]?\\s*([A-Z0-9-]{4,12})'
    ],
    lotRegexes: [
      '(?:LOTE|LOT|BATCH|PARTIDA)\\s*[:.#-]?\\s*([A-Z0-9-]{2,16})'
    ],
    active: true
  },
  {
    id: 'jumbo-gs1-compact',
    name: 'Etiqueta Térmica GS1 / Código Numérico Largo',
    exporterMatch: ['GS1', 'BLOSSOM', 'UNIFRUTTI', 'PRIZE'],
    description: 'Etiquetas con folios numéricos con ceros iniciales (000...), códigos cortos y bloque compacto.',
    folioRegexes: [
      '(?:FOLIO|ID|NO\\.?|N[°º])\\s*[:.#-]?\\s*(0*[0-9]{5,18})',
      '\\b(0{1,5}[0-9]{5,14})\\b'
    ],
    cajasRegexes: [
      '(?:UNITS|BOXES|CAJAS|CJS|QTY)\\s*[:.#-]?\\s*(\\d{1,4})\\b'
    ],
    packagingCodeRegexes: [
      '(?:PKG|PACK|EMB|CODE)\\s*[:.#-]?\\s*([A-Z0-9-]{2,12})'
    ],
    packagingTypeRegexes: [
      '(?:CAJA\\s+\\d+(?:[.,]\\d+)?\\s*KG|MASTER\\s+\\d+(?:[.,]\\d+)?\\s*KG|CLAMSHELL[^\\n]{0,20}|BIN[^\\n]{0,15})'
    ],
    producerRegexes: [
      '(?:GROWER|PRODUCER|PRODUCTOR)\\s*[:.#-]?\\s*([A-Z0-9\\s.,-]{3,40})'
    ],
    csgRegexes: [
      '(?:CSG|CSP|GGN|GLOBALGAP)\\s*[:.#-]?\\s*([0-9A-Z-]{4,16})'
    ],
    lotRegexes: [
      '(?:LOT|LOTE|TRACE)\\s*[:.#-]?\\s*([A-Z0-9-]{2,16})'
    ],
    active: true
  },
  {
    id: 'jumbo-generic-adaptive',
    name: 'Perfil Genérico Adaptable (Multi-Exportadora)',
    description: 'Perfil flexible para etiquetas no estandarizadas o deterioradas en andén.',
    folioRegexes: [
      '(?:FOLIO|TARJA|PALLET|PLT|NRO|N[°º])\\s*[:.#-]?\\s*([A-Z0-9-]{4,18})'
    ],
    cajasRegexes: [
      '(?:CAJAS|CJS|CANT|QTY|BOXES)\\s*[:.#-]?\\s*(\\d{1,4})'
    ],
    packagingCodeRegexes: [
      '(?:COD\\.?\\s*EMB|EMBALAJE|PKG)\\s*[:.#-]?\\s*([A-Z0-9-]{2,12})'
    ],
    packagingTypeRegexes: [
      '(?:CAJA[^\\n]{1,24}|MASTER[^\\n]{1,24}|CLAMSHELL[^\\n]{1,24})'
    ],
    producerRegexes: [
      '(?:PRODUCTOR|GROWER)\\s*[:.#-]?\\s*([A-Z0-9\\s.,-]{3,35})'
    ],
    csgRegexes: [
      '(?:CSG|CSP|SAG)\\s*[:.#-]?\\s*([A-Z0-9-]{4,12})'
    ],
    lotRegexes: [
      '(?:LOTE|LOT)\\s*[:.#-]?\\s*([A-Z0-9-]{2,14})'
    ],
    active: true
  }
];

export const JUMBO_DICTIONARIES = {
  species: [
    'CEREZAS', 'CEREZA', 'CHERRY', 'CHERRIES',
    'ARÁNDANOS', 'ARANDANOS', 'ARANDANO', 'BLUEBERRIES', 'BLUEBERRY',
    'UVAS', 'UVA', 'UVA DE MESA', 'GRAPES', 'TABLE GRAPES',
    'CIRUELAS', 'CIRUELA', 'PLUMS', 'PLUM',
    'MANZANAS', 'MANZANA', 'APPLES', 'APPLE',
    'PERAS', 'PERA', 'PEARS', 'PEAR',
    'NECTARINES', 'NECTARIN', 'DURAZNOS', 'PEACHES',
    'KIWIS', 'KIWI', 'PALTAS', 'AVOCADO', 'MANDARINAS', 'CLEMENTINAS', 'LIMONES', 'NARANJAS'
  ],
  varieties: [
    'LAPINS', 'SANTINA', 'REGINA', 'BING', 'SWEET HEART', 'SWEETHEART', 'KORDIA', 'SKEENA',
    'ROYAL DAWN', 'RAINIER', 'BROOKFIELD', 'STELLA', 'BURLAT', 'CORAL', 'MEDA REX',
    'GALA', 'ROYAL GALA', 'FUJI', 'CRIPPS PINK', 'PINK LADY', 'GRANNY SMITH', 'HONEYCRISP',
    'RED GLOBE', 'THOMPSON SEEDLESS', 'CRIMSON', 'SWEET GLOBE', 'AUTUMN CRISP', 'ALLISON',
    'TIMCO', 'SCARLOTTA', 'ARDTHIRTY', 'SABLE',
    'VENTURA', 'DUKE', 'BILOXI', 'EMERALD', 'LEGACY', 'BRIGHTWELL', 'SUZYBLUE',
    'HAYWARD', 'HASS', 'W. MURCOTT', 'ORRI', 'DAGEN', 'ANGELENO', 'BLACK AMBER', 'LARRY ANN'
  ],
  calibers: [
    '5JD', '4JD', '3JD', '2JD', 'JD', '3J', '2J', 'J', 'XL', 'XXL', 'XXXL',
    'JUMBO', 'SUPER JUMBO', 'EXTRA LARGE', 'LARGE', 'MEDIUM', 'SMALL',
    'L', 'M', 'S', '22', '24', '26', '28', '30', '32', '34', '36', '70', '80', '90', '100', '110', '120'
  ],
  colors: [
    'DARK MAHOGANY', 'MAHOGANY', 'DARK', 'LIGHT', 'RED', 'BLACK', 'GREEN', 'WHITE', 'YELLOW',
    'L/M', 'D/M', 'ROJO', 'OSCURO', 'CLARO', 'CAOB', 'BICOLOR'
  ]
};

export function getJumboLabelProfiles(): JumboLabelProfile[] {
  const stored = storageService.getItem<JumboLabelProfile[]>(JUMBO_PROFILES_STORAGE_KEY, []);
  if (Array.isArray(stored) && stored.length > 0) {
    return stored;
  }
  return DEFAULT_JUMBO_PROFILES;
}

export function saveJumboLabelProfiles(profiles: JumboLabelProfile[]): void {
  storageService.setItem(JUMBO_PROFILES_STORAGE_KEY, profiles);
}

export function selectBestJumboProfile(fullText: string, preferredProfileId?: string): JumboLabelProfile {
  const profiles = getJumboLabelProfiles().filter(p => p.active);
  if (preferredProfileId) {
    const exact = profiles.find(p => p.id === preferredProfileId);
    if (exact) return exact;
  }
  const upper = fullText.toUpperCase();
  for (const p of profiles) {
    if (p.exporterMatch?.some(k => upper.includes(k.toUpperCase()))) {
      return p;
    }
  }
  return profiles[0] || DEFAULT_JUMBO_PROFILES[0];
}

export function classifyFieldStatus(
  value: string | number | null | undefined,
  score: number,
  hasAmbiguity = false
): OcrFieldValidationStatus {
  const empty =
    value === null ||
    value === undefined ||
    (typeof value === 'string' && value.trim() === '') ||
    (typeof value === 'number' && (isNaN(value) || value <= 0));

  if (empty) return 'NO_RECONOCIDO';
  if (hasAmbiguity || score < 0.80) return 'REQUIERE_REVISION';
  return 'RECONOCIDO';
}

export function makeValidatedField<T extends string | number>(
  label: string,
  value: T | null,
  confidence: number,
  sourceLine?: string,
  alternatives?: string[]
): ValidatedOcrField<T> {
  const hasAmb = Boolean(alternatives && alternatives.length > 0);
  const status = classifyFieldStatus(value, confidence, hasAmb);
  return {
    label,
    value,
    confidence: value !== null && value !== '' ? Number(confidence.toFixed(3)) : 0,
    status,
    sourceLine,
    alternatives: hasAmb ? alternatives : undefined,
    verified: false
  };
}

/**
 * Normaliza dígitos ambiguos SOLO como sugerencia alternativa, preservando
 * intactos los ceros iniciales y el texto original leído por PaddleOCR.
 */
export function buildFolioDisambiguation(rawFolio: string): {
  preserved: string;
  alternatives: string[];
  hasAmbiguity: boolean;
} {
  const preserved = rawFolio.trim();
  const amb = ocrConfidence.analyzeAmbiguities(preserved);
  return {
    preserved,
    alternatives: amb.alternatives,
    hasAmbiguity: amb.hasAmbiguity
  };
}

export function matchRegexList(
  lines: OcrRecognizedLine[],
  regexStrings: string[]
): { value: string; score: number; sourceLine: string } | null {
  for (const rxStr of regexStrings) {
    let rx: RegExp;
    try {
      rx = new RegExp(rxStr, 'i');
    } catch {
      continue;
    }
    for (const line of lines) {
      const m = line.text.match(rx);
      if (m && (m[1] || m[0])) {
        const val = (m[1] || m[0]).trim();
        if (val) {
          return { value: val, score: line.score, sourceLine: line.text };
        }
      }
    }
  }
  return null;
}
