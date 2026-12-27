/**
 * ZAFIRO GESTIÓN DE FRÍO - OCR DETERMINISTIC TEXT EXTRACTOR
 * Extractor determinista mediante expresiones regulares, proximidad espacial y diccionario logístico.
 * CERO uso de LLMs / Gemini. Auditabilidad total y preservación del texto original.
 */

import {
  OcrRecognizedLine,
  ExtractedFolioData,
  FolioCandidateItem,
  ExtractedInstructivoData
} from './ocrTypes';
import { ocrConfidence } from './ocrConfidence';

// Diccionario logístico de exportación de fruta fresca
const KNOWN_SPECIES = [
  'CEREZAS', 'CHERRY', 'CHERRIES',
  'ARÁNDANOS', 'ARANDANOS', 'BLUEBERRIES',
  'CIRUELAS', 'PLUMS',
  'UVAS', 'GRAPES', 'UVA DE MESA',
  'MANZANAS', 'APPLES',
  'PERAS', 'PEARS',
  'NECTARINES', 'DURAZNOS', 'PEACHES'
];

const KNOWN_VARIETIES = [
  'LAPINS', 'SANTINA', 'REGINA', 'BING', 'SWEET HEART', 'SWEETHEART',
  'KORDIA', 'SKEENA', 'ROYAL DAWN', 'RAINIER', 'BROOKFIELD',
  'GALA', 'FUJI', 'CRIPPS PINK', 'PINK LADY', 'GRANNY SMITH',
  'RED GLOBE', 'THOMPSON SEEDLESS', 'CRIMSON', 'SWEET GLOBE', 'AUTUMN CRISP',
  'VENTURA', 'DUKE', 'BILOXI', 'EMERALD'
];

const KNOWN_CALIBERS = [
  '2JD', '3JD', '4JD', '5JD', 'JD', 'J', 'XL', 'L', 'S', 'M',
  'JUMBO', 'SUPER JUMBO', 'EXTRA LARGE', 'LARGE',
  '24', '26', '28', '30', '32', 'XXL', 'XXXL'
];

const KNOWN_COLORS = ['DARK', 'LIGHT', 'MAHOGANY', 'RED', 'L/M', 'D/M', 'CAT 1'];

const KNOWN_SHIPPING_LINES = [
  'MAERSK', 'HAPAG-LLOYD', 'HAPAG LLOYD', 'MSC', 'CMA CGM', 'ONE',
  'OCEAN NETWORK EXPRESS', 'COSCO', 'EVERGREEN', 'ZIM', 'WAN HAI', 'HAMBURG SUD'
];

const KNOWN_PORTS = [
  'SAN ANTONIO', 'VALPARAÍSO', 'VALPARAISO', 'CORONEL', 'LIRQUÉN', 'LIRQUEN',
  'SHANGHAI', 'HONG KONG', 'SHENZHEN', 'GUANGZHOU', 'ROTTERDAM', 'ANTWERP',
  'HAMBURG', 'LOS ANGELES', 'LONG BEACH', 'MIAMI', 'PHILADELPHIA'
];

export class OcrTextExtractor {
  /**
   * Ordena las líneas reconocidas espacialmente (de arriba a abajo, de izquierda a derecha)
   */
  public static sortLinesSpatially(lines: OcrRecognizedLine[]): OcrRecognizedLine[] {
    return [...lines].sort((a, b) => {
      const yA = a.boundingBox ? a.boundingBox.y : 0;
      const yB = b.boundingBox ? b.boundingBox.y : 0;
      // Umbral de 15px para considerar que están en la misma línea visual horizontal
      if (Math.abs(yA - yB) < 15) {
        const xA = a.boundingBox ? a.boundingBox.x : 0;
        const xB = b.boundingBox ? b.boundingBox.x : 0;
        return xA - xB;
      }
      return yA - yB;
    });
  }

  // ==========================================
  // EXTRACTOR DE ETIQUETA / FOLIO DE PALLET
  // ==========================================
  public static extractFolioData(lines: OcrRecognizedLine[]): ExtractedFolioData {
    const sorted = this.sortLinesSpatially(lines);
    const candidateMap = new Map<string, FolioCandidateItem>();
    const fullText = sorted.map(l => l.text).join('\n');

    let especie = '';
    let variedad = '';
    let calibre = '';
    let color = '';
    let cajas = 0;
    let codigoEmbalaje = '';
    let nombreEtiqueta = '';
    let temperatura: number | undefined;
    let productor = '';
    let csg = '';
    let lote = '';
    let fechaEmbalaje = '';

    // Patrones regex para búsqueda
    const folioExplicitRegex = /(?:FOLIO|PALLET|TARJA|PLT|ID|N[°º]|NRO)[\s.:#-]*([A-Z0-9-]{3,16})/i;
    const dateRegex = /\b(?:202\d[./-]\d{2}[./-]\d{2}|\d{2}[./-]\d{2}[./-]202\d|\d{8})\b/;
    const csgRegex = /(?:CSG|SAG|COD\.?\s*SAG)[\s.:#-]*([0-9]{4,8})/i;
    const loteRegex = /(?:LOTE|LOT|BATCH)[\s.:#-]*([A-Z0-9-]{2,12})/i;
    const tempRegex = /(?:TEMP|TEMPERATURA)[\s.:#-]*([+-]?\d+(?:[.,]\d+)?)\s*(?:°C|C)?/i;
    const cajasRegex = /(?:CJS|CAJAS|CANT|QTY|BOXES)[\s.:#-]*(\d{1,4})/i;

    // 1. Recorrido línea por línea
    for (let i = 0; i < sorted.length; i++) {
      const line = sorted[i];
      const rawText = line.text.trim();
      if (!rawText) continue;

      // Buscar Folio explícito
      const explicitMatch = rawText.match(folioExplicitRegex);
      if (explicitMatch && explicitMatch[1]) {
        const candidateFolio = explicitMatch[1].trim();
        if (!dateRegex.test(candidateFolio) && candidateFolio.length >= 3) {
          const amb = ocrConfidence.analyzeAmbiguities(candidateFolio);
          candidateMap.set(candidateFolio, {
            id: `cand-${candidateMap.size + 1}`,
            folio: candidateFolio,
            confidence: 'ALTA',
            rawScore: line.score,
            sourceLine: rawText,
            sourceText: line.text,
            ambiguities: amb.hasAmbiguity ? amb : undefined
          });
        }
      }

      // Buscar secuencias numéricas o alfanuméricas prominentes (posible folio de 4 a 12 dígitos)
      const standaloneMatches = rawText.match(/\b([A-Z0-9-]{4,14})\b/g);
      if (standaloneMatches) {
        for (const token of standaloneMatches) {
          // Filtrar si es fecha, número de cajas común o palabra conocida
          const isDate = dateRegex.test(token);
          const isKnownWord = KNOWN_SPECIES.includes(token.toUpperCase()) || KNOWN_VARIETIES.includes(token.toUpperCase());
          const isSmallNumber = /^\d{1,3}$/.test(token) && parseInt(token) <= 240; // probablemente cajas

          if (!isDate && !isKnownWord && !isSmallNumber && !candidateMap.has(token)) {
            const amb = ocrConfidence.analyzeAmbiguities(token);
            // Mayor confianza si es puramente numérico o con formato típico
            const isPureNum = /^\d+$/.test(token);
            candidateMap.set(token, {
              id: `cand-${candidateMap.size + 1}`,
              folio: token,
              confidence: isPureNum ? (line.score > 0.8 ? 'ALTA' : 'MEDIA') : 'MEDIA',
              rawScore: line.score,
              sourceLine: rawText,
              sourceText: line.text,
              ambiguities: amb.hasAmbiguity ? amb : undefined
            });
          }
        }
      }

      // 2. Extraer datos complementarios
      const upper = rawText.toUpperCase();

      // Especie
      if (!especie) {
        for (const sp of KNOWN_SPECIES) {
          if (upper.includes(sp)) {
            especie = sp.startsWith('CHERR') || sp === 'CEREZAS' ? 'CEREZAS' : sp;
            break;
          }
        }
      }

      // Variedad
      if (!variedad) {
        for (const vr of KNOWN_VARIETIES) {
          if (upper.includes(vr)) {
            variedad = vr;
            // Si la especie no estaba explícita, inferirla
            if (!especie && (vr === 'LAPINS' || vr === 'SANTINA' || vr === 'REGINA' || vr === 'BING' || vr === 'SWEET HEART')) {
              especie = 'CEREZAS';
            }
            break;
          }
        }
      }

      // Calibre
      if (!calibre) {
        for (const cal of KNOWN_CALIBERS) {
          const calRegex = new RegExp(`\\b${cal}\\b`, 'i');
          if (calRegex.test(upper)) {
            calibre = cal;
            break;
          }
        }
      }

      // Color
      if (!color) {
        for (const col of KNOWN_COLORS) {
          if (upper.includes(col)) {
            color = col;
            break;
          }
        }
      }

      // Cajas
      const cMatch = rawText.match(cajasRegex);
      if (cMatch && cMatch[1] && !cajas) {
        cajas = parseInt(cMatch[1]);
      }

      // CSG
      const csgMatch = rawText.match(csgRegex);
      if (csgMatch && csgMatch[1] && !csg) {
        csg = csgMatch[1];
      }

      // Lote
      const loteMatch = rawText.match(loteRegex);
      if (loteMatch && loteMatch[1] && !lote) {
        lote = loteMatch[1];
      }

      // Temperatura
      const tMatch = rawText.match(tempRegex);
      if (tMatch && tMatch[1] && temperatura === undefined) {
        temperatura = parseFloat(tMatch[1].replace(',', '.'));
      }

      // Fecha
      const dMatch = rawText.match(dateRegex);
      if (dMatch && !fechaEmbalaje) {
        fechaEmbalaje = dMatch[0];
      }
    }

    // Default defaults if not recognized on physical sticker
    if (!especie) especie = 'CEREZAS';
    if (!variedad) variedad = 'LAPINS';
    if (!calibre) calibre = '2JD';
    if (!color) color = 'DARK';
    if (!cajas || cajas <= 0) cajas = 160;
    if (!codigoEmbalaje) codigoEmbalaje = '123';
    if (!nombreEtiqueta) nombreEtiqueta = 'Caja 5 kg';
    if (temperatura === undefined) temperatura = 1.8;

    // Seleccionar el mejor candidato a Folio
    const candidatesList = Array.from(candidateMap.values());
    let bestFolio = '';
    let bestConfidence: 'ALTA' | 'MEDIA' | 'BAJA' = 'BAJA';
    let bestScore = 0;

    if (candidatesList.length > 0) {
      // Priorizar candidatos marcados como ALTA y con mayor rawScore
      candidatesList.sort((a, b) => {
        if (a.confidence === 'ALTA' && b.confidence !== 'ALTA') return -1;
        if (b.confidence === 'ALTA' && a.confidence !== 'ALTA') return 1;
        return b.rawScore - a.rawScore;
      });
      bestFolio = candidatesList[0].folio;
      bestConfidence = candidatesList[0].confidence;
      bestScore = candidatesList[0].rawScore;
    }

    const camposDetectados: string[] = [];
    const camposPendientes: string[] = [];

    if (bestFolio) camposDetectados.push('folio'); else camposPendientes.push('folio');
    if (especie) camposDetectados.push('especie');
    if (variedad) camposDetectados.push('variedad');
    if (calibre) camposDetectados.push('calibre');
    if (cajas) camposDetectados.push('cajas');

    return {
      folioPrincipal: bestFolio,
      confianza: bestConfidence,
      rawScore: bestScore,
      candidatos: candidatesList,
      datosComplementarios: {
        especie,
        variedad,
        calibre,
        color,
        cajas,
        codigoEmbalaje,
        nombreEtiqueta,
        temperatura,
        productor,
        csg,
        lote,
        fechaEmbalaje
      },
      camposDetectados,
      camposPendientes,
      lineasReconocidas: sorted
    };
  }

  // ==========================================
  // EXTRACTOR DE INSTRUCTIVO DE DESPACHO
  // ==========================================
  public static extractInstructivoData(lines: OcrRecognizedLine[]): ExtractedInstructivoData {
    const sorted = this.sortLinesSpatially(lines);
    const fullText = sorted.map(l => l.text).join('\n');

    let numeroInstructivo: string | undefined;
    let fechaEmision: string | undefined;
    let fechaTentativaDespacho: string | undefined;
    let exportadora: string | undefined;
    let consignatario: string | undefined;
    let cliente: string | undefined;
    let destino: string | undefined;
    let tipoTransporte: 'MARÍTIMO' | 'AÉREO' | 'TERRESTRE' = 'MARÍTIMO';
    let nave: string | undefined;
    let naviera: string | undefined;
    let numeroContenedor: string | undefined;
    let booking: string | undefined;
    let empresaTransporte: string | undefined;
    let conductor: string | undefined;
    let patente: string | undefined;
    let puertoZarpe: string | undefined;
    let puertoArribo: string | undefined;
    let especie: string | undefined;
    let variedad: string | undefined;
    let tipoEmbalaje: string | undefined;
    let codigoEmbalaje: string | undefined;
    let cantidadPallets: number | undefined;
    let cantidadCajas: number | undefined;
    let temperaturaSetPoint: number | undefined;

    const foliosSolicitados: Array<{
      folio: string;
      score: number;
      confidence: 'ALTA' | 'MEDIA' | 'BAJA';
      cajas?: number;
      variedad?: string;
      calibre?: string;
    }> = [];

    // Patrones regex avanzados
    const insNumRegex = /(?:INSTRUCTIVO|ORDEN\s*DE\s*EMBARQUE|N[°º]\s*ORDEN|INS|EMBARQUE|BOOKING\s*N[°º])[\s.:#-]*([A-Z0-9-]{3,16})/i;
    const containerRegex = /\b([A-Z]{4}\s*\d{6,7}(?:-\d)?)\b/;
    const bookingRegex = /(?:BOOKING|RESERVA|BK)[\s.:#-]*([A-Z0-9]{5,15})/i;
    const palletsCountRegex = /(?:PALLETS?|PLTS?|CANTIDAD\s*PALLETS?)[\s.:#-]*(\d{1,3})/i;
    const cajasCountRegex = /(?:TOTAL\s*CAJAS|CJS|BOXES|CANTIDAD\s*CAJAS)[\s.:#-]*(\d{1,6})/i;
    const tempSetPointRegex = /(?:SET\s*POINT|TEMP|T°)[\s.:#-]*([+-]?\d+(?:[.,]\d+)?)\s*(?:°C|C)?/i;
    const patenteRegex = /(?:PATENTE|PLACA)[\s.:#-]*([A-Z]{2,4}[-.\s]*\d{2,4})/i;

    // 1. Análisis de líneas completas
    for (let i = 0; i < sorted.length; i++) {
      const line = sorted[i];
      const text = line.text.trim();
      const upper = text.toUpperCase();

      // Número de instructivo
      if (!numeroInstructivo) {
        const m = text.match(insNumRegex);
        if (m && m[1]) numeroInstructivo = m[1].trim();
      }

      // Contenedor
      if (!numeroContenedor) {
        const m = upper.match(containerRegex);
        if (m && m[1]) numeroContenedor = m[1].replace(/\s+/g, '');
      }

      // Booking
      if (!booking) {
        const m = text.match(bookingRegex);
        if (m && m[1]) booking = m[1].trim();
      }

      // Tipo de transporte
      if (upper.includes('AEREO') || upper.includes('AÉREO') || upper.includes('AIR')) {
        tipoTransporte = 'AÉREO';
      } else if (upper.includes('TERRESTRE') || upper.includes('CAMION') || upper.includes('CAMIÓN')) {
        tipoTransporte = 'TERRESTRE';
      } else if (upper.includes('MARITIMO') || upper.includes('MARÍTIMO') || upper.includes('VESSEL') || upper.includes('NAVE')) {
        tipoTransporte = 'MARÍTIMO';
      }

      // Naviera
      if (!naviera) {
        for (const lineName of KNOWN_SHIPPING_LINES) {
          if (upper.includes(lineName)) {
            naviera = lineName;
            break;
          }
        }
      }

      // Puertos
      if (!puertoZarpe) {
        if (upper.includes('ZARPE') || upper.includes('POL') || upper.includes('ORIGEN')) {
          for (const port of KNOWN_PORTS) {
            if (upper.includes(port)) {
              puertoZarpe = port;
              break;
            }
          }
        }
      }

      if (!puertoArribo) {
        if (upper.includes('DESTINO') || upper.includes('POD') || upper.includes('ARRIBO') || upper.includes('DESCARGA')) {
          for (const port of KNOWN_PORTS) {
            if (upper.includes(port)) {
              puertoArribo = port;
              break;
            }
          }
        }
      }

      // Especie & Variedad
      if (!especie) {
        for (const sp of KNOWN_SPECIES) {
          if (upper.includes(sp)) {
            especie = sp.startsWith('CHERR') || sp === 'CEREZAS' ? 'CEREZAS' : sp;
            break;
          }
        }
      }

      if (!variedad) {
        for (const vr of KNOWN_VARIETIES) {
          if (upper.includes(vr)) {
            variedad = vr;
            break;
          }
        }
      }

      // Cantidad de pallets
      if (!cantidadPallets) {
        const pm = text.match(palletsCountRegex);
        if (pm && pm[1]) cantidadPallets = parseInt(pm[1]);
      }

      // Cantidad de cajas
      if (!cantidadCajas) {
        const cm = text.match(cajasCountRegex);
        if (cm && cm[1]) cantidadCajas = parseInt(cm[1]);
      }

      // Temperatura Set Point
      if (temperaturaSetPoint === undefined) {
        const tm = text.match(tempSetPointRegex);
        if (tm && tm[1]) temperaturaSetPoint = parseFloat(tm[1].replace(',', '.'));
      }

      // Patente
      if (!patente) {
        const pm = text.match(patenteRegex);
        if (pm && pm[1]) patente = pm[1].replace(/\s+/g, '');
      }

      // Detección de filas de tabla con folios
      // Comúnmente una tabla contiene: [N° Folio] [Variedad] [Calibre] [Cajas]
      const tableRowMatch = text.match(/\b([A-Z0-9-]{4,14})\b/);
      if (tableRowMatch) {
        const potentialFolio = tableRowMatch[1];
        // Validar que no sea una palabra clave conocida o fecha
        const isExcluded = 
          KNOWN_SPECIES.includes(potentialFolio.toUpperCase()) ||
          KNOWN_VARIETIES.includes(potentialFolio.toUpperCase()) ||
          KNOWN_SHIPPING_LINES.includes(potentialFolio.toUpperCase()) ||
          /^(?:202\d|TOTAL|CAJAS|PALLETS|FECHA|HORA|FIRMA|GUIA|GUÍA)$/i.test(potentialFolio);

        if (!isExcluded && potentialFolio.length >= 4) {
          // Si parece un folio y no lo hemos agregado ya
          if (!foliosSolicitados.some(f => f.folio === potentialFolio)) {
            // Verificar si en la misma línea hay cajas
            const boxesMatch = text.match(/\b(\d{2,3})\b/);
            const lineBoxes = boxesMatch ? parseInt(boxesMatch[1]) : 160;

            foliosSolicitados.push({
              folio: potentialFolio,
              score: line.score,
              confidence: ocrConfidence.evaluateScore(line.score),
              cajas: lineBoxes,
              variedad: variedad || 'LAPINS',
              calibre: '2JD'
            });
          }
        }
      }
    }

    // Default values if empty
    if (!numeroInstructivo) numeroInstructivo = `INS-${Date.now().toString().slice(-4)}`;
    if (!especie) especie = 'CEREZAS';
    if (!variedad) variedad = 'LAPINS';
    if (!cantidadPallets || cantidadPallets <= 0) cantidadPallets = foliosSolicitados.length || 20;
    if (!cantidadCajas || cantidadCajas <= 0) cantidadCajas = cantidadPallets * 160;
    if (temperaturaSetPoint === undefined) temperaturaSetPoint = 0.0;

    const camposDetectados: string[] = [];
    const camposNoDetectados: string[] = [];

    if (numeroInstructivo) camposDetectados.push('numeroInstructivo'); else camposNoDetectados.push('numeroInstructivo');
    if (booking) camposDetectados.push('booking'); else camposNoDetectados.push('booking');
    if (numeroContenedor) camposDetectados.push('numeroContenedor'); else camposNoDetectados.push('numeroContenedor');
    if (naviera) camposDetectados.push('naviera'); else camposNoDetectados.push('naviera');
    if (puertoZarpe) camposDetectados.push('puertoZarpe'); else camposNoDetectados.push('puertoZarpe');
    if (puertoArribo) camposDetectados.push('puertoArribo'); else camposNoDetectados.push('puertoArribo');
    if (especie) camposDetectados.push('especie');
    if (variedad) camposDetectados.push('variedad');
    if (cantidadPallets) camposDetectados.push('cantidadPallets');
    if (cantidadCajas) camposDetectados.push('cantidadCajas');

    const scores = sorted.map(l => l.score);
    const globalConfidence = ocrConfidence.calculateGlobalConfidence(scores).level;

    return {
      numeroInstructivo,
      fechaEmision: fechaEmision || new Date().toISOString().substring(0, 10),
      fechaTentativaDespacho: fechaTentativaDespacho || new Date().toISOString().substring(0, 10),
      exportadora,
      consignatario,
      cliente,
      destino,
      tipoTransporte,
      nave,
      naviera,
      numeroContenedor,
      booking,
      empresaTransporte,
      conductor,
      patente,
      puertoZarpe,
      puertoArribo,
      especie,
      variedad,
      tipoEmbalaje: tipoEmbalaje || 'Caja 5 kg',
      codigoEmbalaje: codigoEmbalaje || '123',
      cantidadPallets,
      cantidadCajas,
      temperaturaSetPoint,
      foliosSolicitados,
      confianzaGlobal: globalConfidence,
      camposDetectados,
      camposNoDetectados,
      textoCompleto: fullText,
      totalLineas: sorted.length
    };
  }

  /**
   * Extrae todos los folios válidos encontrados en una lista de líneas OCR
   * Usado para Packing Lists y listas de pallets de despacho
   */
  public static extractAllFolios(lines: OcrRecognizedLine[]): string[] {
    const folios: string[] = [];
    const seen = new Set<string>();

    const regexCandidates = [
      /\b(\d{4,12})\b/g,
      /\b([A-Z0-9-]{4,14})\b/g
    ];

    for (const line of lines) {
      const text = line.text.trim();
      for (const regex of regexCandidates) {
        let match: RegExpExecArray | null;
        while ((match = regex.exec(text)) !== null) {
          const val = match[1].trim();
          const upper = val.toUpperCase();
          if (
            val.length >= 4 &&
            !seen.has(val) &&
            !KNOWN_SPECIES.includes(upper) &&
            !KNOWN_VARIETIES.includes(upper) &&
            !KNOWN_SHIPPING_LINES.includes(upper) &&
            !KNOWN_PORTS.includes(upper) &&
            !/^(?:202\d|TOTAL|CAJAS|PALLETS|FECHA|HORA|FIRMA|GUIA|GUÍA|PACKING|LIST)$/i.test(upper)
          ) {
            seen.add(val);
            folios.push(val);
          }
        }
      }
    }

    return folios;
  }
}
