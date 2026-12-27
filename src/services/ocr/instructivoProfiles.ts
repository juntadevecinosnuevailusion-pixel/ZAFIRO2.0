// ============================================================================
// ZAFIRO 2.0 — PERFILES ADAPTABLES DE OCR PARA INSTRUCTIVOS DE DESPACHO
// Soporta PDF digital (texto embebido), PDF escaneado y fotografías.
// Multi-exportadora, multi-formato, CERO invención de información.
// ============================================================================

import { OcrRecognizedLine, ExtractedInstructivoData, ValidatedOcrField } from './ocrTypes';
import { ocrConfidence } from './ocrConfidence';
import { makeValidatedField, JUMBO_DICTIONARIES } from './jumboLabelProfiles';
import { storageService } from '../storage/storageService';

export const INSTRUCTIVO_PROFILES_STORAGE_KEY = 'zafiro_instructivo_ocr_profiles_v1';

export interface InstructivoProfile {
  id: string;
  name: string;
  exporterKeywords: string[];
  description: string;
  fieldRegexes: {
    numeroInstructivo: string[];
    exportadora: string[];
    cliente: string[];
    planta: string[];
    consignatario: string[];
    booking: string[];
    contenedor: string[];
    nave: string[];
    naviera: string[];
    puertoZarpe: string[];
    puertoArribo: string[];
    destino: string[];
    embalaje: string[];
    cantidadPallets: string[];
    cantidadCajas: string[];
  };
  active: boolean;
}

export const DEFAULT_INSTRUCTIVO_PROFILES: InstructivoProfile[] = [
  {
    id: 'inst-chile-standard',
    name: 'Instructivo Estándar Exportación Chile',
    exporterKeywords: ['INSTRUCTIVO', 'EMBARQUE', 'EXPORTADORA', 'SAN FRANCISCO', 'HUAQUEN', 'COPEFRUT', 'DOLE'],
    description: 'Plantillas de instructivo de embarque y orden de despacho estándar chilenas.',
    fieldRegexes: {
      numeroInstructivo: [
        '(?:INSTRUCTIVO|N[°º]\\s*INSTRUCTIVO|ORDEN\\s*DE\\s*DESPACHO|ORDEN\\s*DE\\s*EMBARQUE|REF\\.?\\s*EXP)\\s*[:.#-]?\\s*([A-Z0-9/_-]{3,22})',
        '\\b((?:HE|SF|DOL|CP|CH|EXP|INS|IB)-[A-Z0-9-]{2,12})\\b'
      ],
      exportadora: [
        '(?:EXPORTADORA|EMBARCADOR|SHIPPER|EXPORTER)\\s*[:.#-]?\\s*([A-ZÁÉÍÓÚÑ0-9\\s.,&-]{3,55})'
      ],
      cliente: [
        '(?:CLIENTE|RECIBIDOR|BUYER|CUSTOMER|MANDANTE)\\s*[:.#-]?\\s*([A-ZÁÉÍÓÚÑ0-9\\s.,&-]{3,55})'
      ],
      planta: [
        '(?:PLANTA(?:\\s*DE)?\\s*(?:EMBALAJE|DESPACHO|PACKING)?|PACKING|ORIGEN\\s*PLANTA)\\s*[:.#-]?\\s*([A-ZÁÉÍÓÚÑ0-9\\s.,-]{3,45})'
      ],
      consignatario: [
        '(?:CONSIGNATARIO|CONSIGNEE)\\s*[:.#-]?\\s*([A-ZÁÉÍÓÚÑ0-9\\s.,&-]{3,65})'
      ],
      booking: [
        '(?:BOOKING|RESERVA|BKG|BK\\s*N[°º]?)\\s*[:.#-]?\\s*([A-Z0-9-]{5,24})'
      ],
      contenedor: [
        '(?:CONTENEDOR|CONTAINER|EQUIPMENT\\s*NO\\.?|CTN)\\s*[:.#-]?\\s*([A-Z]{4}\\s*\\d{6,7}(?:-?\\d)?)',
        '\\b([A-Z]{4}\\s*\\d{6,7}(?:-\\d)?)\\b'
      ],
      nave: [
        '(?:NAVE|VESSEL|BUQUE|M/N|VAPOR|STEAMER)\\s*[:.#-]?\\s*([A-Z0-9\\s.-]{3,40})'
      ],
      naviera: [
        '(?:NAVIERA|LINEA\\s*NAVIERA|SHIPPING\\s*LINE|CARRIER|LINE)\\s*[:.#-]?\\s*([A-Z0-9\\s.-]{3,35})'
      ],
      puertoZarpe: [
        '(?:PUERTO\\s*(?:DE\\s*)?(?:ZARPE|EMBARQUE|CARGA)|POL|PORT\\s*OF\\s*LOADING)\\s*[:.#-]?\\s*([A-ZÁÉÍÓÚÑ\\s,.-]{3,35})'
      ],
      puertoArribo: [
        '(?:PUERTO\\s*(?:DE\\s*)?(?:ARRIBO|DESCARGA|DESTINO)|POD|PORT\\s*OF\\s*DISCHARGE)\\s*[:.#-]?\\s*([A-ZÁÉÍÓÚÑ\\s,.-]{3,35})'
      ],
      destino: [
        '(?:PA[ÍI]S\\s*DESTINO|MERCADO|DESTINO\\s*FINAL|DESTINATION)\\s*[:.#-]?\\s*([A-ZÁÉÍÓÚÑ\\s,.-]{3,35})'
      ],
      embalaje: [
        '(?:EMBALAJE|TIPO\\s*EMBALAJE|ENVASE|PACKAGING)\\s*[:.#-]?\\s*([A-Z0-9\\s.,/-]{3,35})'
      ],
      cantidadPallets: [
        '(?:TOTAL\\s*PALLETS|CANTIDAD\\s*(?:DE\\s*)?PALLETS|PALLETS?|PLTS?)\\s*[:.#-]?\\s*(\\d{1,3})\\b'
      ],
      cantidadCajas: [
        '(?:TOTAL\\s*CAJAS|CANTIDAD\\s*(?:DE\\s*)?CAJAS|CAJAS\\s*TOTALES|TOTAL\\s*BOXES|CJS)\\s*[:.#-]?\\s*([\\d.,]{2,8})\\b'
      ]
    },
    active: true
  },
  {
    id: 'inst-comex-international',
    name: 'Booking / Shipping Instruction Internacional (EN/ES)',
    exporterKeywords: ['SHIPPING INSTRUCTION', 'BLOSSOM', 'CONSIGNEE', 'PORT OF LOADING', 'PORT OF DISCHARGE'],
    description: 'Formato inglés/mixto habitual en exportadoras con instructivo tipo Shipping Instruction.',
    fieldRegexes: {
      numeroInstructivo: [
        '(?:INSTRUCTION\\s*NO\\.?|SI\\s*NO\\.?|REF\\.?|INSTRUCTIVO)\\s*[:.#-]?\\s*([A-Z0-9/_-]{3,22})'
      ],
      exportadora: [
        '(?:SHIPPER|EXPORTER|EXPORTADORA)\\s*[:.#-]?\\s*([A-ZÁÉÍÓÚÑ0-9\\s.,&-]{3,55})'
      ],
      cliente: [
        '(?:BUYER|CUSTOMER|RECEIVER|CLIENTE)\\s*[:.#-]?\\s*([A-ZÁÉÍÓÚÑ0-9\\s.,&-]{3,55})'
      ],
      planta: [
        '(?:PACKING\\s*HOUSE|PLANT|PLANTA)\\s*[:.#-]?\\s*([A-ZÁÉÍÓÚÑ0-9\\s.,-]{3,45})'
      ],
      consignatario: [
        '(?:CONSIGNEE|NOTIFY\\s*PARTY|CONSIGNATARIO)\\s*[:.#-]?\\s*([A-ZÁÉÍÓÚÑ0-9\\s.,&-]{3,65})'
      ],
      booking: [
        '(?:BOOKING\\s*NO\\.?|BOOKING|BKG)\\s*[:.#-]?\\s*([A-Z0-9-]{5,24})'
      ],
      contenedor: [
        '\\b([A-Z]{4}\\s*\\d{6,7}(?:-\\d)?)\\b'
      ],
      nave: [
        '(?:VESSEL|MOTHER\\s*VESSEL|NAVE)\\s*[:.#-]?\\s*([A-Z0-9\\s.-]{3,40})'
      ],
      naviera: [
        '(?:CARRIER|SHIPPING\\s*LINE|LINE|NAVIERA)\\s*[:.#-]?\\s*([A-Z0-9\\s.-]{3,35})'
      ],
      puertoZarpe: [
        '(?:PORT\\s*OF\\s*LOADING|POL|ZARPE)\\s*[:.#-]?\\s*([A-ZÁÉÍÓÚÑ\\s,.-]{3,35})'
      ],
      puertoArribo: [
        '(?:PORT\\s*OF\\s*DISCHARGE|POD|DESTINO)\\s*[:.#-]?\\s*([A-ZÁÉÍÓÚÑ\\s,.-]{3,35})'
      ],
      destino: [
        '(?:FINAL\\s*DESTINATION|COUNTRY|MERCADO|DESTINO)\\s*[:.#-]?\\s*([A-ZÁÉÍÓÚÑ\\s,.-]{3,35})'
      ],
      embalaje: [
        '(?:PACKAGING|PACKAGE\\s*TYPE|EMBALAJE)\\s*[:.#-]?\\s*([A-Z0-9\\s.,/-]{3,35})'
      ],
      cantidadPallets: [
        '(?:PALLETS|PLTS|NO\\.?\\s*OF\\s*PALLETS)\\s*[:.#-]?\\s*(\\d{1,3})\\b'
      ],
      cantidadCajas: [
        '(?:CARTONS|BOXES|TOTAL\\s*CASES|CAJAS)\\s*[:.#-]?\\s*([\\d.,]{2,8})\\b'
      ]
    },
    active: true
  }
];

const STOPWORDS = new Set(['DE', 'PARA', 'POR', 'CON', 'EL', 'LA', 'LOS', 'LAS', 'DEL', 'NO', 'SI', 'N/A', 'NA', 'S/N']);

const KNOWN_SHIPPING_LINES = [
  'MAERSK', 'HAPAG-LLOYD', 'HAPAG LLOYD', 'MSC', 'CMA CGM', 'ONE',
  'OCEAN NETWORK EXPRESS', 'COSCO', 'EVERGREEN', 'ZIM', 'WAN HAI', 'HAMBURG SUD'
];

const KNOWN_PORTS = [
  'SAN ANTONIO', 'VALPARAÍSO', 'VALPARAISO', 'CORONEL', 'LIRQUÉN', 'LIRQUEN', 'COQUIMBO',
  'SHANGHAI', 'HONG KONG', 'SHENZHEN', 'GUANGZHOU', 'NANSHA', 'NINGBO', 'QINGDAO',
  'ROTTERDAM', 'ANTWERP', 'HAMBURG', 'LOS ANGELES', 'LONG BEACH', 'MIAMI', 'PHILADELPHIA', 'SAVANNAH'
];

export function getInstructivoProfiles(): InstructivoProfile[] {
  const stored = storageService.getItem<InstructivoProfile[]>(INSTRUCTIVO_PROFILES_STORAGE_KEY, []);
  if (Array.isArray(stored) && stored.length > 0) return stored;
  return DEFAULT_INSTRUCTIVO_PROFILES;
}

export function saveInstructivoProfiles(profiles: InstructivoProfile[]): void {
  storageService.setItem(INSTRUCTIVO_PROFILES_STORAGE_KEY, profiles);
}

export function selectInstructivoProfile(fullText: string, preferredId?: string): InstructivoProfile {
  const profiles = getInstructivoProfiles().filter(p => p.active);
  if (preferredId) {
    const found = profiles.find(p => p.id === preferredId);
    if (found) return found;
  }
  const upper = fullText.toUpperCase();
  let best = profiles[0] || DEFAULT_INSTRUCTIVO_PROFILES[0];
  let bestScore = -1;
  for (const p of profiles) {
    const hits = p.exporterKeywords.reduce((acc, kw) => acc + (upper.includes(kw.toUpperCase()) ? 1 : 0), 0);
    if (hits > bestScore) {
      bestScore = hits;
      best = p;
    }
  }
  return best;
}

/**
 * Extrae texto embebido de PDFs digitales (cuando contiene operadores Tj/TJ sin compresión pesada)
 * permitiendo lectura instantánea y fiel antes de pasar por OCR visual.
 */
export function extractEmbeddedTextFromDigitalPdf(base64OrDataUrl: string): OcrRecognizedLine[] {
  try {
    const b64 = base64OrDataUrl.includes(',') ? base64OrDataUrl.split(',')[1] : base64OrDataUrl;
    if (!b64 || typeof atob !== 'function') return [];
    const binary = atob(b64);
    if (!binary.startsWith('%PDF')) return [];

    const extractedChunks: string[] = [];
    // Buscar cadenas literales PDF (...) seguidas de Tj o dentro de arrays TJ
    const literalRegex = /\(([^()\\]{2,200}(?:\\.[^()\\]*)*)\)\s*(?:Tj|'|")/g;
    let match: RegExpExecArray | null;
    while ((match = literalRegex.exec(binary)) !== null) {
      const cleaned = match[1]
        .replace(/\\n/g, ' ')
        .replace(/\\r/g, ' ')
        .replace(/\\([()\\])/g, '$1')
        .replace(/[^\x20-\x7E\xC0-\xFF]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (cleaned.length >= 2) {
        extractedChunks.push(cleaned);
      }
    }

    // También revisar bloques BT..ET con arrays [...] TJ
    const arrayTjRegex = /\[([^\]]{3,500})\]\s*TJ/g;
    while ((match = arrayTjRegex.exec(binary)) !== null) {
      const inner = match[1];
      const parts: string[] = [];
      const subRx = /\(([^()\\]*(?:\\.[^()\\]*)*)\)/g;
      let sub: RegExpExecArray | null;
      while ((sub = subRx.exec(inner)) !== null) {
        parts.push(sub[1].replace(/\\([()\\])/g, '$1'));
      }
      const joined = parts.join('').replace(/[^\x20-\x7E\xC0-\xFF]/g, ' ').replace(/\s+/g, ' ').trim();
      if (joined.length >= 2) {
        extractedChunks.push(joined);
      }
    }

    // Deduplicar líneas vacías y convertir a OcrRecognizedLine con alta confianza (texto digital nativo)
    const lines: OcrRecognizedLine[] = [];
    extractedChunks.forEach((chunk, idx) => {
      if (chunk.length >= 2 && /[A-Za-z0-9]/.test(chunk)) {
        lines.push({
          id: `pdf-line-${idx + 1}`,
          text: chunk,
          score: 0.98,
          confidenceLevel: 'ALTA',
          lineNumber: idx + 1
        });
      }
    });

    return lines;
  } catch {
    return [];
  }
}

function matchProfileField(
  lines: OcrRecognizedLine[],
  regexList: string[]
): { value: string; score: number; sourceLine: string } | null {
  for (const rxStr of regexList) {
    let rx: RegExp;
    try {
      rx = new RegExp(rxStr, 'i');
    } catch {
      continue;
    }
    for (const line of lines) {
      const m = line.text.match(rx);
      if (m && m[1]) {
        const clean = m[1].trim().replace(/[:;]+$/, '').trim();
        if (clean.length >= 2 && !STOPWORDS.has(clean.toUpperCase())) {
          return { value: clean, score: line.score, sourceLine: line.text };
        }
      }
    }
  }
  return null;
}

/**
 * Parser adaptable multi-formato para instructivos de despacho.
 * Regla estricta: NUNCA inventa valores por defecto si no fueron encontrados en el documento.
 */
export function parseInstructivoLinesAdaptive(
  lines: OcrRecognizedLine[],
  preferredProfileId?: string
): ExtractedInstructivoData {
  const fullText = lines.map(l => l.text).join('\n');
  const profile = selectInstructivoProfile(fullText, preferredProfileId);
  const f = profile.fieldRegexes;

  const numMatch = matchProfileField(lines, f.numeroInstructivo);
  const expMatch = matchProfileField(lines, f.exportadora);
  const cliMatch = matchProfileField(lines, f.cliente);
  const pltMatch = matchProfileField(lines, f.planta);
  const conMatch = matchProfileField(lines, f.consignatario);
  const bkgMatch = matchProfileField(lines, f.booking);
  const ctnMatch = matchProfileField(lines, f.contenedor);
  const navMatch = matchProfileField(lines, f.nave);
  let navieraMatch = matchProfileField(lines, f.naviera);
  let polMatch = matchProfileField(lines, f.puertoZarpe);
  let podMatch = matchProfileField(lines, f.puertoArribo);
  const destMatch = matchProfileField(lines, f.destino);
  const embMatch = matchProfileField(lines, f.embalaje);
  const palletsCountMatch = matchProfileField(lines, f.cantidadPallets);
  const cajasCountMatch = matchProfileField(lines, f.cantidadCajas);

  // Fallback por diccionario (sólo si aparece explícitamente en el texto reconocido)
  let especie: string | undefined;
  let especieScore = 0;
  let variedad: string | undefined;
  let variedadScore = 0;
  let calibreGlobal: string | undefined;
  let colorGlobal: string | undefined;
  let tipoTransporte: 'MARÍTIMO' | 'AÉREO' | 'TERRESTRE' | undefined;

  const foliosSolicitados: ExtractedInstructivoData['foliosSolicitados'] = [];
  const seenFolios = new Set<string>();

  for (const line of lines) {
    const text = line.text.trim();
    const upper = text.toUpperCase();

    if (!tipoTransporte) {
      if (/\b(?:A[ÉE]REO|AIR\s*FREIGHT|AVION|AVIÓN)\b/.test(upper)) tipoTransporte = 'AÉREO';
      else if (/\b(?:TERRESTRE|CAMI[ÓO]N|TRUCK)\b/.test(upper)) tipoTransporte = 'TERRESTRE';
      else if (/\b(?:MAR[ÍI]TIMO|VESSEL|NAVE|BOOKING|CONTENEDOR)\b/.test(upper)) tipoTransporte = 'MARÍTIMO';
    }

    if (!navieraMatch) {
      const foundLine = KNOWN_SHIPPING_LINES.find(sl => upper.includes(sl));
      if (foundLine) navieraMatch = { value: foundLine, score: line.score, sourceLine: text };
    }

    if (!polMatch && (upper.includes('ZARPE') || upper.includes('POL') || upper.includes('EMBARQUE'))) {
      const foundPort = KNOWN_PORTS.find(pt => upper.includes(pt));
      if (foundPort) polMatch = { value: foundPort, score: line.score, sourceLine: text };
    }

    if (!podMatch && (upper.includes('ARRIBO') || upper.includes('DESTINO') || upper.includes('POD') || upper.includes('DESCARGA'))) {
      const foundPort = KNOWN_PORTS.find(pt => upper.includes(pt));
      if (foundPort) podMatch = { value: foundPort, score: line.score, sourceLine: text };
    }

    if (!especie) {
      const sp = JUMBO_DICTIONARIES.species.find(s => new RegExp(`\\b${s}\\b`, 'i').test(upper));
      if (sp) {
        especie = sp;
        especieScore = line.score;
      }
    }

    if (!variedad) {
      const vr = JUMBO_DICTIONARIES.varieties.find(v => new RegExp(`\\b${v}\\b`, 'i').test(upper));
      if (vr) {
        variedad = vr;
        variedadScore = line.score;
      }
    }

    if (!calibreGlobal) {
      const cal = JUMBO_DICTIONARIES.calibers.find(c => new RegExp(`\\b${c}\\b`, 'i').test(upper));
      if (cal) calibreGlobal = cal;
    }

    if (!colorGlobal) {
      const col = JUMBO_DICTIONARIES.colors.find(c => new RegExp(`\\b${c}\\b`, 'i').test(upper));
      if (col) colorGlobal = col;
    }

    // Extracción de tabla de folios (preservando ceros iniciales, cajas por folio, variedad, calibre, color y embalaje)
    const folioCandidates = text.match(/\b(0*\d{6,14}|[A-Z]{1,3}-\d{4,10})\b/g);
    if (folioCandidates) {
      for (const cand of folioCandidates) {
        const cleanCand = cand.trim();
        const isDateLike = /^(?:202\d\d{4}|\d{4}202\d)$/.test(cleanCand);
        const isContainerLike = /^[A-Z]{4}\d{6,7}/.test(cleanCand.toUpperCase());
        const isBookingLike = bkgMatch && cleanCand.toUpperCase() === bkgMatch.value.toUpperCase();
        const isInstLike = numMatch && cleanCand.toUpperCase() === numMatch.value.toUpperCase();

        if (!isDateLike && !isContainerLike && !isBookingLike && !isInstLike && !seenFolios.has(cleanCand)) {
          seenFolios.add(cleanCand);

          // Buscar cajas en la misma línea (número de 2 a 4 dígitos distinto del folio)
          const remaining = text.replace(cleanCand, ' ');
          const boxMatches = remaining.match(/\b(\d{2,4})\b/g) || [];
          const validBox = boxMatches.map(n => parseInt(n, 10)).find(n => n >= 10 && n <= 600);

          const rowVar = JUMBO_DICTIONARIES.varieties.find(v => new RegExp(`\\b${v}\\b`, 'i').test(upper));
          const rowCal = JUMBO_DICTIONARIES.calibers.find(c => new RegExp(`\\b${c}\\b`, 'i').test(upper));
          const rowCol = JUMBO_DICTIONARIES.colors.find(c => new RegExp(`\\b${c}\\b`, 'i').test(upper));

          foliosSolicitados.push({
            folio: cleanCand,
            score: line.score,
            confidence: ocrConfidence.evaluateScore(line.score),
            cajas: validBox,
            variedad: rowVar || variedad,
            calibre: rowCal || calibreGlobal,
            color: rowCol || colorGlobal,
            embalaje: embMatch?.value
          });
        }
      }
    }
  }

  const parsedPallets = palletsCountMatch
    ? parseInt(palletsCountMatch.value, 10)
    : foliosSolicitados.length > 0
    ? foliosSolicitados.length
    : undefined;

  const parsedCajas = cajasCountMatch
    ? parseInt(cajasCountMatch.value.replace(/[.,]/g, ''), 10)
    : foliosSolicitados.some(f => f.cajas)
    ? foliosSolicitados.reduce((s, f) => s + (f.cajas || 0), 0)
    : undefined;

  const validatedFields: Record<string, ValidatedOcrField<any>> = {
    numeroInstructivo: makeValidatedField('N° Instructivo', numMatch?.value || null, numMatch?.score || 0, numMatch?.sourceLine),
    exportadora: makeValidatedField('Exportadora', expMatch?.value || null, expMatch?.score || 0, expMatch?.sourceLine),
    cliente: makeValidatedField('Cliente', cliMatch?.value || null, cliMatch?.score || 0, cliMatch?.sourceLine),
    planta: makeValidatedField('Planta', pltMatch?.value || null, pltMatch?.score || 0, pltMatch?.sourceLine),
    consignatario: makeValidatedField('Consignatario', conMatch?.value || null, conMatch?.score || 0, conMatch?.sourceLine),
    booking: makeValidatedField('Booking', bkgMatch?.value || null, bkgMatch?.score || 0, bkgMatch?.sourceLine),
    numeroContenedor: makeValidatedField('Contenedor', ctnMatch ? ctnMatch.value.replace(/\s+/g, '').toUpperCase() : null, ctnMatch?.score || 0, ctnMatch?.sourceLine),
    especie: makeValidatedField('Especie', especie || null, especieScore),
    variedad: makeValidatedField('Variedad', variedad || null, variedadScore),
    cantidadPallets: makeValidatedField('Cantidad Pallets', parsedPallets ?? null, palletsCountMatch?.score || (foliosSolicitados.length > 0 ? 0.85 : 0)),
    cantidadCajas: makeValidatedField('Total Cajas', parsedCajas ?? null, cajasCountMatch?.score || (parsedCajas ? 0.82 : 0)),
    tipoEmbalaje: makeValidatedField('Embalaje', embMatch?.value || null, embMatch?.score || 0, embMatch?.sourceLine),
    nave: makeValidatedField('Nave', navMatch?.value || null, navMatch?.score || 0, navMatch?.sourceLine),
    naviera: makeValidatedField('Naviera', navieraMatch?.value || null, navieraMatch?.score || 0, navieraMatch?.sourceLine),
    puertoZarpe: makeValidatedField('Puerto Zarpe', polMatch?.value || null, polMatch?.score || 0, polMatch?.sourceLine),
    puertoArribo: makeValidatedField('Puerto Arribo / Destino', podMatch?.value || destMatch?.value || null, podMatch?.score || destMatch?.score || 0, podMatch?.sourceLine || destMatch?.sourceLine)
  };

  const camposDetectados = Object.entries(validatedFields)
    .filter(([, fld]) => fld.status !== 'NO_RECONOCIDO')
    .map(([k]) => k);
  const camposNoDetectados = Object.entries(validatedFields)
    .filter(([, fld]) => fld.status === 'NO_RECONOCIDO')
    .map(([k]) => k);

  const scores = lines.map(l => l.score);
  const globalConfidence = ocrConfidence.calculateGlobalConfidence(scores).level;

  return {
    profileUsed: profile.name,
    numeroInstructivo: numMatch?.value,
    exportadora: expMatch?.value,
    cliente: cliMatch?.value,
    planta: pltMatch?.value,
    consignatario: conMatch?.value,
    destino: destMatch?.value || podMatch?.value,
    tipoTransporte,
    nave: navMatch?.value,
    naviera: navieraMatch?.value,
    numeroContenedor: ctnMatch ? ctnMatch.value.replace(/\s+/g, '').toUpperCase() : undefined,
    booking: bkgMatch?.value,
    puertoZarpe: polMatch?.value,
    puertoArribo: podMatch?.value,
    especie,
    variedad,
    calibre: calibreGlobal,
    color: colorGlobal,
    tipoEmbalaje: embMatch?.value,
    cantidadPallets: parsedPallets,
    cantidadCajas: parsedCajas,
    foliosSolicitados,
    validatedFields,
    confianzaGlobal: globalConfidence,
    camposDetectados,
    camposNoDetectados,
    textoCompleto: fullText,
    totalLineas: lines.length
  };
}
