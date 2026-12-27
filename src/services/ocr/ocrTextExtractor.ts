/**
 * ZAFIRO 2.0 CONSOLIDACIÓN - OCR DETERMINISTIC TEXT EXTRACTOR
 * Extractor determinista por perfiles configurables (Ventana Jumbo e Instructivos).
 * REGLA ESTRICTA DE INTEGRIDAD:
 * - Conserva ceros iniciales de folios intactos como texto.
 * - Diferencia letras y números similares generando alternativas sin sobrescribir silenciosamente.
 * - NUNCA inventa valores por defecto si un campo no es legible o no aparece en la etiqueta/documento.
 */

import {
  OcrRecognizedLine,
  ExtractedFolioData,
  FolioCandidateItem,
  ExtractedInstructivoData,
  ValidatedOcrField
} from './ocrTypes';
import { ocrConfidence } from './ocrConfidence';
import {
  JUMBO_DICTIONARIES,
  selectBestJumboProfile,
  matchRegexList,
  makeValidatedField,
  buildFolioDisambiguation
} from './jumboLabelProfiles';
import { parseInstructivoLinesAdaptive } from './instructivoProfiles';

export class OcrTextExtractor {
  /**
   * Ordena las líneas reconocidas espacialmente (de arriba a abajo, de izquierda a derecha)
   */
  public static sortLinesSpatially(lines: OcrRecognizedLine[]): OcrRecognizedLine[] {
    return [...lines].sort((a, b) => {
      const yA = a.boundingBox ? a.boundingBox.y : (a.lineNumber || 0) * 20;
      const yB = b.boundingBox ? b.boundingBox.y : (b.lineNumber || 0) * 20;
      if (Math.abs(yA - yB) < 15) {
        const xA = a.boundingBox ? a.boundingBox.x : 0;
        const xB = b.boundingBox ? b.boundingBox.x : 0;
        return xA - xB;
      }
      return yA - yB;
    });
  }

  // ==========================================================================
  // A. EXTRACTOR VENTANA JUMBO (PERFILES CONFIGURABLES · CERO INVENCIÓN)
  // ==========================================================================
  public static extractFolioData(
    lines: OcrRecognizedLine[],
    preferredProfileId?: string
  ): ExtractedFolioData {
    const sorted = this.sortLinesSpatially(lines);
    const fullText = sorted.map(l => l.text).join('\n');
    const profile = selectBestJumboProfile(fullText, preferredProfileId);
    const candidateMap = new Map<string, FolioCandidateItem>();

    const dateRegex = /\b(?:202\d[./-]\d{2}[./-]\d{2}|\d{2}[./-]\d{2}[./-]202\d|\d{2}[./-]\d{2}[./-]\d{2})\b/;
    const compactDateRegex = /^(?:202\d(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])|(?:0[1-9]|[12]\d|3[01])(?:0[1-9]|1[0-2])202\d)$/;

    // 1. Buscar folios por reglas explícitas del perfil activo
    const explicitFolio = matchRegexList(sorted, profile.folioRegexes);
    if (explicitFolio && !dateRegex.test(explicitFolio.value) && !compactDateRegex.test(explicitFolio.value)) {
      const disamb = buildFolioDisambiguation(explicitFolio.value);
      candidateMap.set(disamb.preserved, {
        id: `cand-1`,
        folio: disamb.preserved,
        confidence: explicitFolio.score >= 0.80 && !disamb.hasAmbiguity ? 'ALTA' : 'MEDIA',
        rawScore: explicitFolio.score,
        sourceLine: explicitFolio.sourceLine,
        sourceText: explicitFolio.sourceLine,
        ambiguities: disamb.hasAmbiguity
          ? { original: disamb.preserved, alternatives: disamb.alternatives }
          : undefined
      });
    }

    // 2. Buscar tokens candidatos prominentes (preservando ceros iniciales como string)
    let especie: string | undefined;
    let especieScore = 0;
    let especieLine: string | undefined;
    let variedad: string | undefined;
    let variedadScore = 0;
    let variedadLine: string | undefined;
    let calibre: string | undefined;
    let calibreScore = 0;
    let calibreLine: string | undefined;
    let color: string | undefined;
    let colorScore = 0;
    let colorLine: string | undefined;
    let fechaEmbalaje: string | undefined;

    for (const line of sorted) {
      const rawText = line.text.trim();
      if (!rawText) continue;
      const upper = rawText.toUpperCase();

      // Candidatos a folio en texto libre (evitar fechas, palabras conocidas y cantidades pequeñas de cajas)
      const tokens = rawText.match(/\b([A-Z0-9-]{4,18})\b/g) || [];
      for (const token of tokens) {
        const upTok = token.toUpperCase();
        const isDate = dateRegex.test(token) || compactDateRegex.test(token);
        const isKnownWord =
          JUMBO_DICTIONARIES.species.includes(upTok) ||
          JUMBO_DICTIONARIES.varieties.includes(upTok) ||
          JUMBO_DICTIONARIES.calibers.includes(upTok) ||
          JUMBO_DICTIONARIES.colors.includes(upTok) ||
          /^(?:FOLIO|PALLET|TARJA|CAJAS|LOTE|PROD|FECHA|PESO|NETO|BRUTO|CHILE|EXPORT|LABEL)$/.test(upTok);
        const isSmallNumber = /^\d{1,3}$/.test(token) && parseInt(token, 10) <= 300;
        const hasDigit = /\d/.test(token);

        if (!isDate && !isKnownWord && !isSmallNumber && hasDigit && !candidateMap.has(token)) {
          const disamb = buildFolioDisambiguation(token);
          const isPureNumeric = /^\d{5,18}$/.test(token);
          const conf =
            isPureNumeric && line.score >= 0.82 && !disamb.hasAmbiguity
              ? 'ALTA'
              : line.score >= 0.65
              ? 'MEDIA'
              : 'BAJA';

          candidateMap.set(token, {
            id: `cand-${candidateMap.size + 1}`,
            folio: disamb.preserved,
            confidence: conf,
            rawScore: line.score,
            sourceLine: rawText,
            sourceText: line.text,
            ambiguities: disamb.hasAmbiguity
              ? { original: disamb.preserved, alternatives: disamb.alternatives }
              : undefined
          });
        }
      }

      // Especie
      if (!especie) {
        for (const sp of JUMBO_DICTIONARIES.species) {
          if (new RegExp(`\\b${sp}\\b`, 'i').test(upper)) {
            especie = sp.startsWith('CHERR') || sp === 'CEREZA' ? 'CEREZAS' : sp;
            especieScore = line.score;
            especieLine = rawText;
            break;
          }
        }
      }

      // Variedad
      if (!variedad) {
        for (const vr of JUMBO_DICTIONARIES.varieties) {
          if (new RegExp(`\\b${vr}\\b`, 'i').test(upper)) {
            variedad = vr;
            variedadScore = line.score;
            variedadLine = rawText;
            break;
          }
        }
      }

      // Calibre
      if (!calibre) {
        for (const cal of JUMBO_DICTIONARIES.calibers) {
          if (new RegExp(`\\b${cal}\\b`, 'i').test(upper)) {
            calibre = cal;
            calibreScore = line.score;
            calibreLine = rawText;
            break;
          }
        }
      }

      // Color
      if (!color) {
        for (const col of JUMBO_DICTIONARIES.colors) {
          if (new RegExp(`\\b${col}\\b`, 'i').test(upper)) {
            color = col;
            colorScore = line.score;
            colorLine = rawText;
            break;
          }
        }
      }

      // Fecha de embalaje
      if (!fechaEmbalaje) {
        const dm = rawText.match(dateRegex);
        if (dm) fechaEmbalaje = dm[0];
      }
    }

    // 3. Campos por perfil configurable (cajas, embalaje, productor, CSG, lote)
    const cajasMatch = matchRegexList(sorted, profile.cajasRegexes);
    const cajas = cajasMatch ? parseInt(cajasMatch.value, 10) : undefined;

    const pkgCodeMatch = matchRegexList(sorted, profile.packagingCodeRegexes);
    const pkgTypeMatch = matchRegexList(sorted, profile.packagingTypeRegexes);
    const prodMatch = matchRegexList(sorted, profile.producerRegexes);
    const csgMatch = matchRegexList(sorted, profile.csgRegexes);
    const lotMatch = matchRegexList(sorted, profile.lotRegexes);

    // Seleccionar mejor candidato a folio (sin inventar si no hay ninguno)
    const candidatesList = Array.from(candidateMap.values());
    let bestFolio = '';
    let bestConfidence: 'ALTA' | 'MEDIA' | 'BAJA' = 'BAJA';
    let bestScore = 0;
    let bestLine: string | undefined;
    let bestAlts: string[] | undefined;

    if (candidatesList.length > 0) {
      candidatesList.sort((a, b) => {
        if (a.confidence === 'ALTA' && b.confidence !== 'ALTA') return -1;
        if (b.confidence === 'ALTA' && a.confidence !== 'ALTA') return 1;
        return b.rawScore - a.rawScore;
      });
      bestFolio = candidatesList[0].folio;
      bestConfidence = candidatesList[0].confidence;
      bestScore = candidatesList[0].rawScore;
      bestLine = candidatesList[0].sourceLine;
      bestAlts = candidatesList[0].ambiguities?.alternatives;
    }

    // Construir mapa de validación en 3 estados (RECONOCIDO / REQUIERE_REVISION / NO_RECONOCIDO)
    const validatedFields: Record<string, ValidatedOcrField<any>> = {
      folio: makeValidatedField('Folio', bestFolio || null, bestScore, bestLine, bestAlts),
      especie: makeValidatedField('Especie', especie || null, especieScore, especieLine),
      variedad: makeValidatedField('Variedad', variedad || null, variedadScore, variedadLine),
      calibre: makeValidatedField('Calibre', calibre || null, calibreScore, calibreLine),
      color: makeValidatedField('Color', color || null, colorScore, colorLine),
      tipoEmbalaje: makeValidatedField('Tipo Embalaje', pkgTypeMatch?.value || null, pkgTypeMatch?.score || 0, pkgTypeMatch?.sourceLine),
      codigoEmbalaje: makeValidatedField('Código Embalaje', pkgCodeMatch?.value || null, pkgCodeMatch?.score || 0, pkgCodeMatch?.sourceLine),
      cajas: makeValidatedField('Cantidad Cajas', cajas && cajas > 0 ? cajas : null, cajasMatch?.score || 0, cajasMatch?.sourceLine),
      productor: makeValidatedField('Productor', prodMatch?.value || null, prodMatch?.score || 0, prodMatch?.sourceLine),
      csg: makeValidatedField('CSG / Productor ID', csgMatch?.value || null, csgMatch?.score || 0, csgMatch?.sourceLine),
      lote: makeValidatedField('Lote', lotMatch?.value || null, lotMatch?.score || 0, lotMatch?.sourceLine)
    };

    const camposDetectados = Object.entries(validatedFields)
      .filter(([, f]) => f.status !== 'NO_RECONOCIDO')
      .map(([k]) => k);
    const camposPendientes = Object.entries(validatedFields)
      .filter(([, f]) => f.status === 'NO_RECONOCIDO' || f.status === 'REQUIERE_REVISION')
      .map(([k]) => k);

    return {
      profileUsed: profile.name,
      folioPrincipal: bestFolio,
      confianza: bestConfidence,
      rawScore: bestScore,
      candidatos: candidatesList,
      datosComplementarios: {
        especie,
        variedad,
        calibre,
        color,
        cajas: cajas && cajas > 0 ? cajas : undefined,
        tipoEmbalaje: pkgTypeMatch?.value,
        codigoEmbalaje: pkgCodeMatch?.value,
        nombreEtiqueta: pkgTypeMatch?.value,
        productor: prodMatch?.value,
        csg: csgMatch?.value,
        lote: lotMatch?.value,
        fechaEmbalaje
      },
      validatedFields,
      camposDetectados,
      camposPendientes,
      lineasReconocidas: sorted
    };
  }

  // ==========================================================================
  // B. EXTRACTOR DE INSTRUCTIVO DE DESPACHO (PERFILES ADAPTABLES · CERO INVENCIÓN)
  // ==========================================================================
  public static extractInstructivoData(
    lines: OcrRecognizedLine[],
    preferredProfileId?: string
  ): ExtractedInstructivoData {
    const sorted = this.sortLinesSpatially(lines);
    return parseInstructivoLinesAdaptive(sorted, preferredProfileId);
  }

  /**
   * Extrae todos los folios válidos encontrados en una lista de líneas OCR (preservando ceros iniciales)
   */
  public static extractAllFolios(lines: OcrRecognizedLine[]): string[] {
    const folios: string[] = [];
    const seen = new Set<string>();
    const compactDateRegex = /^(?:202\d(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])|(?:0[1-9]|[12]\d|3[01])(?:0[1-9]|1[0-2])202\d)$/;

    for (const line of lines) {
      const text = line.text.trim();
      const matches = text.match(/\b(0*\d{5,16}|[A-Z]{1,3}-\d{4,12})\b/g) || [];
      for (const raw of matches) {
        const val = raw.trim();
        const upper = val.toUpperCase();
        if (
          val.length >= 4 &&
          !seen.has(val) &&
          !compactDateRegex.test(val) &&
          !JUMBO_DICTIONARIES.species.includes(upper) &&
          !JUMBO_DICTIONARIES.varieties.includes(upper) &&
          !/^(?:202\d|TOTAL|CAJAS|PALLETS|FECHA|HORA|FIRMA|GUIA|GUÍA|PACKING|LIST)$/i.test(upper)
        ) {
          seen.add(val);
          folios.push(val);
        }
      }
    }

    return folios;
  }
}
