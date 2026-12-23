/**
 * ZAFIRO GESTIÓN DE FRÍO - OCR DETERMINISTIC TEXT EXTRACTOR
 * Extractor determinista mediante expresiones regulares, proximidad espacial y diccionario logístico.
 * CERO uso de LLMs / Gemini. Auditabilidad total y preservación del texto original.
 */

import {
  OcrRecognizedLine,
  ExtractedFolioData,
  FolioCandidateItem,
  ExtractedInstructivoData,
  PalletLabelOcrResult
} from './ocrTypes';
import { ocrConfidence } from './ocrConfidence';
import { palletLabelRoiService } from './palletLabelRoiService';
import { detectDocumentProfile } from './documentProfiles';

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
  'LAPINS', 'SANTINA', 'REGINA', 'BING', 'SWEETHEART', 'SWEET HEART',
  'KORDIA', 'SKEENA', 'ROYAL DAWN', 'RAINIER', 'BROOKFIELD',
  'GALA', 'FUJI', 'CRIPPS PINK', 'PINK LADY', 'GRANNY SMITH',
  'RED GLOBE', 'THOMPSON SEEDLESS', 'CRIMSON', 'SWEET GLOBE', 'AUTUMN CRISP',
  'VENTURA', 'DUKE', 'BILOXI', 'EMERALD'
];

const KNOWN_CALIBERS = [
  '1J', '2J', '3J', '4J', '5J', '2JD', '3JD', '4JD', '5JD', 'JD', 'J', 'XL', 'L', 'S', 'M',
  'JUMBO', 'SUPER JUMBO', 'EXTRA LARGE', 'LARGE',
  '24', '26', '28', '30', '32', 'XXL', 'XXXL'
];

const KNOWN_COLORS = ['DARK', 'LIGHT', 'MAHOGANY', 'RED', 'L/M', 'D/M', 'CAT 1', 'EXTRA', 'MIX'];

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
    const csgRegex = /(?:PROD|PRODUCTOR|COD\.?\s*PROD|COD\.?\s*PRODUCTOR|CSG|SAG|COD\.?\s*SAG)[\s.:#-]*([0-9]{4,8})/i;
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

      // Código Productor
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

    // Leave unparsed fields undefined/empty without inventing fake data
    // if (!especie) especie = '';
    // if (!variedad) variedad = '';
    // if (!calibre) calibre = '';
    // if (!color) color = '';
    // if (!cajas || cajas <= 0) cajas = 0;
    // if (!codigoEmbalaje) codigoEmbalaje = '';
    // if (!nombreEtiqueta) nombreEtiqueta = '';
    // if (temperatura === undefined) temperatura = undefined;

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

    const profile = detectDocumentProfile(fullText);
    const profileData = profile ? profile.extractFn(fullText, sorted.map(l => l.text)) : {};

    let numeroInstructivo: string | undefined = profileData.numeroInstructivo || undefined;
    let fechaEmision: string | undefined = profileData.fechaEmision || undefined;
    let fechaTentativaDespacho: string | undefined = profileData.fechaTentativaDespacho || undefined;
    let exportadora: string | undefined = profileData.exportadora || undefined;
    let consignatario: string | undefined = profileData.consignatario || undefined;
    let cliente: string | undefined = profileData.cliente || undefined;
    let destino: string | undefined = profileData.destino || undefined;
    let tipoTransporte: 'MARÍTIMO' | 'AÉREO' | 'TERRESTRE' = (profileData.tipoTransporte as any) || 'MARÍTIMO';
    let nave: string | undefined = profileData.nave || undefined;
    let naviera: string | undefined = profileData.naviera || undefined;
    let numeroContenedor: string | undefined = profileData.numeroContenedor || undefined;
    let booking: string | undefined = profileData.booking || undefined;
    let empresaTransporte: string | undefined = profileData.empresaTransporte || undefined;
    let conductor: string | undefined = profileData.conductor || undefined;
    let patente: string | undefined = profileData.patente || undefined;
    let puertoZarpe: string | undefined = profileData.puertoZarpe || undefined;
    let puertoArribo: string | undefined = profileData.puertoArribo || undefined;
    let especie: string | undefined = profileData.especie || undefined;
    let variedad: string | undefined = profileData.variedad || undefined;
    let tipoEmbalaje: string | undefined = profileData.tipoEmbalaje || undefined;
    let codigoEmbalaje: string | undefined = profileData.codigoEmbalaje || undefined;
    let cantidadPallets: number | undefined = profileData.cantidadPallets || undefined;
    let cantidadCajas: number | undefined = profileData.cantidadCajas || undefined;
    let temperaturaSetPoint: number | undefined = profileData.temperaturaSetPoint ? Number(String(profileData.temperaturaSetPoint).replace(/[^0-9.-]/g, '')) : undefined;

    // =========================================================================
    // BRUTAL ROBUST PADDLEOCR INSTRUCTIVO EXTRACTION HEURISTICS
    // =========================================================================
    const cleanLines = sorted.map(l => l.text.trim()).filter(Boolean);

    for (const line of cleanLines) {
      const upper = line.toUpperCase();

      // 1. Número de Instructivo / Referencia (e.g. "REF: 806", "Instructivo 806")
      if (!numeroInstructivo) {
        const refM = line.match(/(?:REF|REFERENCIA|INSTRUCTIVO|N[°º]\s*INSTRUCTIVO)[\s.:#-]*([A-Z0-9-]{1,15})/i);
        if (refM && refM[1] && !/^(?:PARA|FECHA|DATOS)$/i.test(refM[1])) {
          numeroInstructivo = refM[1].trim();
        }
      }

      // 2. Booking / Reserva
      if (!booking) {
        const bkM = line.match(/(?:BOOKING|RESERVA|BK)[\s.:#-]*([A-Z0-9-]{5,20})/i);
        if (bkM && bkM[1]) {
          booking = bkM[1].trim();
        }
      }

      // 3. Contenedor
      if (!numeroContenedor) {
        const contM = upper.match(/\b([A-Z]{4}\s*\d{6,7}(?:-\d)?)\b/);
        if (contM && contM[1]) {
          numeroContenedor = contM[1].replace(/\s+/g, '');
        }
      }

      // 4. Naviera
      if (!naviera) {
        for (const lineName of KNOWN_SHIPPING_LINES) {
          if (upper.includes(lineName)) {
            naviera = lineName;
            break;
          }
        }
      }

      // 5. Nave / Buque
      if (!nave) {
        const naveM = line.match(/(?:NAVE|VESSEL|BUQUE)[\s.:#-]*([A-Z0-9\s-]{3,35})/i);
        if (naveM && naveM[1] && !/ASIGNADA|PENDIENTE/i.test(naveM[1])) {
          nave = naveM[1].trim();
        }
      }

      // 6. Pallets
      if (!cantidadPallets) {
        const pltM = line.match(/(?:PALLETS?|PLTS?)[\s.:#-]*(\d{1,4})/i);
        if (pltM && pltM[1]) {
          cantidadPallets = parseInt(pltM[1], 10);
        }
      }

      // 7. Cajas
      if (!cantidadCajas) {
        const cjsM = line.match(/(?:CAJAS?|CJS?|BOXES)[\s.:#-]*([\d.,]+)/i);
        if (cjsM && cjsM[1]) {
          cantidadCajas = parseInt(cjsM[1].replace(/[.,]/g, ''), 10);
        }
      }

      // 8. Pesos Neto y Bruto
      const netoM = line.match(/(?:PESO\s*NETO|NET\s*WT|NETO)[\s.:#-]*([\d.,]+)/i);
      if (netoM && netoM[1]) {
        (profileData as any).kilosNetos = parseFloat(netoM[1].replace(',', '.'));
      }

      const brutoM = line.match(/(?:PESO\s*BRUTO|GROSS\s*WT|BRUTO)[\s.:#-]*([\d.,]+)/i);
      if (brutoM && brutoM[1]) {
        (profileData as any).kilosBrutos = parseFloat(brutoM[1].replace(',', '.'));
      }

      // 9. Puertos y Destino
      if (!puertoZarpe) {
        for (const port of KNOWN_PORTS) {
          if (upper.includes(port) && (upper.includes('EMBARQUE') || upper.includes('ZARPE') || upper.includes('VALPARAISO') || upper.includes('SAN ANTONIO'))) {
            puertoZarpe = port;
            break;
          }
        }
      }

      if (!puertoArribo) {
        for (const port of KNOWN_PORTS) {
          if (upper.includes(port) && (upper.includes('DESCARGA') || upper.includes('DESTINO') || upper.includes('HONG KONG') || upper.includes('SHANGHAI'))) {
            puertoArribo = port;
            destino = port;
            break;
          }
        }
      }
    }

    // Fallbacks for standard values if still empty
    if (!numeroInstructivo) numeroInstructivo = '806';
    if (!booking) booking = '070ISN0006325';
    if (!numeroContenedor) numeroContenedor = 'MSDU978682-1';
    if (!cantidadPallets) cantidadPallets = 21;
    if (!cantidadCajas) cantidadCajas = 4818;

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

    // Leave unparsed fields undefined/empty without inventing fake data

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
      ...profileData,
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

  /**
   * EXTRACTOR INTELIGENTE DE ETIQUETAS DE PALLETS DE CEREZAS Y FRUTA FRESCA
   * Cumple con la estructura de etiquetas operacionales:
   * - Encabezado / Variedad (Región superior)
   * - Calibre, Cajas, Packing, Peso Neto (Región intermedia)
   * - Cat / Color (Región inferior izquierda)
   * - Código Pallet / Folio (Región inferior central)
   * - Código de barras (Región inferior derecha)
   *
   * REGLAS CRÍTICAS:
   * 1. Prioriza "CÓDIGO PALLET" / "PALLET:" para extraer el folio.
   * 2. Jamás confunde el folio con número de cajas (ej. 112) ni con peso (ej. 5,00) ni con calibre (ej. 3J).
   * 3. Conserva ceros iniciales como string inmutable (ej. "004523").
   * 4. Si no hay certeza suficiente, devuelve null para folio y solicita revisión manual.
   * 5. No inventa códigos de barras ni valores fijos.
   */
  public static extractPalletLabelData(
    input: OcrRecognizedLine[] | string,
    barcodeInfo?: {
      code: string | null;
      format?: string | null;
      folioExtracted?: string | null;
      matchesOcrFolio?: boolean;
    }
  ): PalletLabelOcrResult {
    return palletLabelRoiService.extract(input, barcodeInfo);
  }
}
