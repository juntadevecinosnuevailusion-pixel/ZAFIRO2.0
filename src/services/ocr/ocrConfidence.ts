/**
 * ZAFIRO 2.0 CONSOLIDACIÓN - PADDLEOCR CONFIDENCE & AMBIGUITY SERVICE
 * Control de calidad, umbrales de confianza y resolución de ambigüedades en caracteres tipográficos
 */

import { OcrConfidenceLevel } from './ocrTypes';

export interface ConfidenceThresholds {
  high: number;    // e.g. >= 0.85
  medium: number;  // e.g. >= 0.65
}

export const DEFAULT_THRESHOLDS: ConfidenceThresholds = {
  high: 0.82,
  medium: 0.60
};

// Caracteres habitualmente confundidos en etiquetas térmicas e impresoras matriciales de packing
export const AMBIGUOUS_CHAR_MAP: Record<string, string[]> = {
  '0': ['O', 'D', 'Q'],
  'O': ['0', 'D', 'Q'],
  '1': ['I', 'l', '|', 'T'],
  'I': ['1', 'l', '|'],
  '5': ['S'],
  'S': ['5'],
  '8': ['B', '&'],
  'B': ['8'],
  '2': ['Z'],
  'Z': ['2'],
  '6': ['G', 'b'],
  'G': ['6']
};

export class OcrConfidenceService {
  private thresholds: ConfidenceThresholds;

  constructor(thresholds: ConfidenceThresholds = DEFAULT_THRESHOLDS) {
    this.thresholds = thresholds;
  }

  /**
   * Determina el nivel de confianza cualitativo a partir del score numérico (0 - 1)
   */
  public evaluateScore(score: number): OcrConfidenceLevel {
    if (score >= this.thresholds.high) return 'ALTA';
    if (score >= this.thresholds.medium) return 'MEDIA';
    return 'BAJA';
  }

  /**
   * Detecta si un string (e.g. folio) contiene caracteres con alta probabilidad de confusión
   * y genera candidatos alternativos para que el operador humano decida.
   * Regla de ZAFIRO: NUNCA reemplazar silenciosamente sin registrar la lectura original.
   */
  public analyzeAmbiguities(text: string): { original: string; hasAmbiguity: boolean; alternatives: string[] } {
    const clean = text.trim();
    if (!clean) return { original: clean, hasAmbiguity: false, alternatives: [] };

    const alternativesSet = new Set<string>();
    let hasAmbiguity = false;

    // Si parece un folio numérico pero contiene 'O', 'I', 'S', 'B', 'Z'
    const looksMostlyNumeric = (clean.match(/\d/g) || []).length / clean.length > 0.5;

    if (looksMostlyNumeric) {
      // Candidato 1: normalización puramente numérica si hay letras aisladas
      const purelyNumeric = clean
        .replace(/O/gi, '0')
        .replace(/[I|l]/g, '1')
        .replace(/S/gi, '5')
        .replace(/B/g, '8')
        .replace(/Z/gi, '2');

      if (purelyNumeric !== clean && /^\d+$/.test(purelyNumeric)) {
        hasAmbiguity = true;
        alternativesSet.add(purelyNumeric);
      }
    }

    // Candidato 2: si es puramente numérico pero podría tener prefijo o sufijo alfanumérico
    for (let i = 0; i < clean.length; i++) {
      const char = clean[i].toUpperCase();
      if (AMBIGUOUS_CHAR_MAP[char]) {
        hasAmbiguity = true;
        for (const altChar of AMBIGUOUS_CHAR_MAP[char]) {
          const variant = clean.substring(0, i) + altChar + clean.substring(i + 1);
          alternativesSet.add(variant);
        }
      }
    }

    return {
      original: clean,
      hasAmbiguity,
      alternatives: Array.from(alternativesSet).slice(0, 4) // max 4 sugerencias
    };
  }

  /**
   * Calcula un promedio ponderado de confianza para un conjunto de líneas o campos
   */
  public calculateGlobalConfidence(scores: number[]): { average: number; level: OcrConfidenceLevel } {
    if (!scores.length) return { average: 0, level: 'BAJA' };
    const sum = scores.reduce((acc, s) => acc + (isNaN(s) ? 0 : s), 0);
    const average = sum / scores.length;
    return {
      average,
      level: this.evaluateScore(average)
    };
  }
}

export const ocrConfidence = new OcrConfidenceService();
