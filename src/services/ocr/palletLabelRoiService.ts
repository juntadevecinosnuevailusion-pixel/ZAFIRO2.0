/**
 * ZAFIRO GESTIÓN DE FRÍO - PALLET LABEL SPATIAL BBOX & EXTRACTION SERVICE
 * Extracción inteligente de etiquetas de pallets mediante búsqueda espacial por bounding boxes (bbox).
 */

import {
  OcrRecognizedLine,
  PalletLabelOcrResult,
  PalletLabelRoiRegions,
  PalletLabelTimings
} from './ocrTypes';

export type Point2D = [number, number];

export interface PaddleOcrItem {
  text: string;
  confidence: number;
  box: [Point2D, Point2D, Point2D, Point2D];
}

interface SpatialBlock {
  rawText: string;
  cleanText: string;
  confidence: number;
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  xCenter: number;
  yCenter: number;
  width: number;
  height: number;
}

export interface PalletExtractedData {
  codigoPallet: string;
  packingType: string;
  netWeight: string;
  calibreSize: string;
  numeroCajas: string;
  catColor: string;
}

const CALIBRE_OCR_FIXES: Record<string, string> = {
  '51': '5J', 'SJ': '5J', '5I': '5J',
  '41': '4J', '4I': '4J', 'AJ': '4J',
  '31': '3J', '3I': '3J', 'BJ': '3J',
  '21': '2J', '2I': '2J', 'ZJ': '2J',
  '11': '1J', '1I': '1J', 'IJ': '1J',
  'I': 'J', ']': 'J', ')': 'J', '1': 'J',
  'X1': 'XL', 'XI': 'XL',
  'M1X': 'MIX', 'MLX': 'MIX', 'M1K': 'MIX',
};

const VALID_CALIBRES = [
  '5J', '4J', '3J', '2J', '1J', 'J',
  'XXL', 'XL', 'L', 'M', 'S', 'XS', '2JD', '3JD', '4JD', '5JD', 'JD',
  'MIX',
];

const VALID_COLORS = [
  'DARK DARK',
  'BICOLOR',
  'LIGHT',
  'DARK',
  'MIX'
];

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
  'RED GLOBE', 'THOMPSON SEEDLESS', 'CRIMSON', 'SWEET GLOBE', 'AUTUMN CRISP'
];

export class PalletLabelRoiService {
  private static instance: PalletLabelRoiService;

  public static getInstance(): PalletLabelRoiService {
    if (!PalletLabelRoiService.instance) {
      PalletLabelRoiService.instance = new PalletLabelRoiService();
    }
    return PalletLabelRoiService.instance;
  }

  public isStandardFiveDigitFolio(folio: string | null | undefined): boolean {
    if (!folio) return false;
    return /^6[0-9]{4}$/.test(folio.trim());
  }

  public disambiguateToFiveDigitFolio(rawToken: string): {
    repaired: string;
    isRepaired: boolean;
    advertencia?: string;
  } | null {
    if (!rawToken) return null;
    const clean = rawToken.trim().toUpperCase();
    if (clean.length !== 5) return null;

    const firstChar = clean[0];
    let repairedFirst = '';
    if (firstChar === '6') {
      repairedFirst = '6';
    } else if (['B', 'G', 'C'].includes(firstChar)) {
      repairedFirst = '6';
    } else {
      return null;
    }

    let repairedRest = '';
    for (let i = 1; i < 5; i++) {
      const ch = clean[i];
      if (/\d/.test(ch)) {
        repairedRest += ch;
      } else if (['O', 'D', 'Q'].includes(ch)) {
        repairedRest += '0';
      } else if (['I', 'L', '|', 'T', '!'].includes(ch)) {
        repairedRest += '1';
      } else if (['Z'].includes(ch)) {
        repairedRest += '2';
      } else if (['S'].includes(ch)) {
        repairedRest += '5';
      } else if (['B'].includes(ch)) {
        repairedRest += '8';
      } else if (['G'].includes(ch)) {
        repairedRest += '6';
      } else {
        return null;
      }
    }

    const candidate = repairedFirst + repairedRest;
    if (/^6[0-9]{4}$/.test(candidate)) {
      const wasRepaired = candidate !== clean;
      return {
        repaired: candidate,
        isRepaired: wasRepaired,
        advertencia: wasRepaired
          ? `Carácter ambiguo corregido por regla de 5 dígitos (${rawToken} -> ${candidate})`
          : undefined
      };
    }
    return null;
  }

  private normalizeBlocks(ocrResults: PaddleOcrItem[]): SpatialBlock[] {
    return ocrResults
      .filter((item) => item.text && item.text.trim().length > 0)
      .map((item) => {
        const xs = item.box.map((p) => p[0]);
        const ys = item.box.map((p) => p[1]);

        const xMin = Math.min(...xs);
        const xMax = Math.max(...xs);
        const yMin = Math.min(...ys);
        const yMax = Math.max(...ys);

        return {
          rawText: item.text,
          cleanText: item.text.trim().toUpperCase(),
          confidence: item.confidence,
          xMin,
          xMax,
          yMin,
          yMax,
          xCenter: (xMin + xMax) / 2,
          yCenter: (yMin + yMax) / 2,
          width: xMax - xMin,
          height: yMax - yMin,
        };
      });
  }

  private findNeighbors(
    anchor: SpatialBlock,
    allBlocks: SpatialBlock[],
    options: { maxVerticalDistFactor?: number; maxHorizontalDistFactor?: number } = {}
  ): SpatialBlock[] {
    const maxV = (options.maxVerticalDistFactor ?? 3.5) * anchor.height;
    const maxH = (options.maxHorizontalDistFactor ?? 2.5) * anchor.width;

    return allBlocks
      .filter((candidate) => {
        if (candidate === anchor) return false;

        const isBelow =
          candidate.yMin >= anchor.yCenter &&
          candidate.yMin - anchor.yMax <= maxV;

        const horizontalOverlap =
          Math.abs(candidate.xCenter - anchor.xCenter) <= Math.max(anchor.width, candidate.width) * 1.5;

        if (isBelow && horizontalOverlap) return true;

        const isRight =
          candidate.xMin >= anchor.xCenter &&
          candidate.xMin - anchor.xMax <= maxH;

        const verticalOverlap =
          Math.abs(candidate.yCenter - anchor.yCenter) <= Math.max(anchor.height, candidate.height) * 1.0;

        return isRight && verticalOverlap;
      })
      .sort((a, b) => {
        const distA = Math.hypot(a.xCenter - anchor.xCenter, a.yCenter - anchor.yCenter);
        const distB = Math.hypot(b.xCenter - anchor.xCenter, b.yCenter - anchor.yCenter);
        return distA - distB;
      });
  }

  private extractCodigoPallet(blocks: SpatialBlock[]): string {
    const anchor = blocks.find((b) =>
      /(PALLET|FOLIO|SSCC|TARJA)/i.test(b.cleanText)
    );

    if (anchor) {
      const inlineMatch = anchor.cleanText.match(/\b(6\d{4}|\d{5,6})\b/);
      if (inlineMatch) return inlineMatch[1];

      const neighbors = this.findNeighbors(anchor, blocks);
      for (const n of neighbors) {
        if (/(KG|LB|CAJA|BOX)/i.test(n.cleanText)) continue;
        const match = n.cleanText.match(/\b(6\d{4}|\d{5,6})\b/);
        if (match) return match[1];
      }
    }

    const standaloneFolio = blocks.find(
      (b) => /^6\d{4}$/.test(b.cleanText) && b.confidence > 0.70
    );
    return standaloneFolio ? standaloneFolio.cleanText : '';
  }

  private extractPackingType(blocks: SpatialBlock[]): string {
    const anchor = blocks.find((b) =>
      /(PACKING|EMBALAJE|ENVASE|TYPE)/i.test(b.cleanText)
    );

    const packingRegex = /\b([A-Z]{1,4}\d{1,3}[A-Z0-9]{0,5})\b/;

    if (anchor) {
      const inlineMatch = anchor.cleanText.replace(/PACKING|TYPE|EMBALAJE|\//g, '').match(packingRegex);
      if (inlineMatch) return inlineMatch[1];

      const neighbors = this.findNeighbors(anchor, blocks);
      for (const n of neighbors) {
        const match = n.cleanText.match(packingRegex);
        if (match) return match[1];
      }
    }

    for (const b of blocks) {
      if (/(PALLET|WEIGHT|CALIBRE|VARIEDAD|LAPINS|SANTINA|REGINA)/i.test(b.cleanText)) continue;
      const match = b.cleanText.match(packingRegex);
      if (match) return match[1];
    }

    return '';
  }

  private extractNetWeight(blocks: SpatialBlock[]): string {
    const anchor = blocks.find((b) =>
      /(NET\s*WEIGHT|PESO\s*NETO|NETO)/i.test(b.cleanText)
    );

    const weightRegex = /\b(\d{1,2}[.,]\d{1,2})\s*(?:KG|KGS)?\b/;

    if (anchor) {
      const inlineMatch = anchor.cleanText.match(weightRegex);
      if (inlineMatch) return inlineMatch[1].replace(',', '.');

      const neighbors = this.findNeighbors(anchor, blocks);
      for (const n of neighbors) {
        const match = n.cleanText.match(weightRegex);
        if (match) return match[1].replace(',', '.');
      }
    }

    const kgBlock = blocks.find((b) => /\b\d{1,2}[.,]\d{1,2}\s*KGS?\b/.test(b.cleanText));
    if (kgBlock) {
      const match = kgBlock.cleanText.match(weightRegex);
      if (match) return match[1].replace(',', '.');
    }

    return '';
  }

  private extractCalibreSize(blocks: SpatialBlock[]): string {
    const anchor = blocks.find((b) =>
      /(CALIBRE|SIZE|CAL\b)/i.test(b.cleanText)
    );

    const matchCalibreFromText = (text: string): string => {
      const cleaned = text.replace(/CALIBRE|SIZE|CAL|:|\//g, ' ').trim();
      for (const cal of VALID_CALIBRES) {
        const regex = new RegExp(`(^|\\s)${cal}(\\s|$)`);
        if (regex.test(cleaned)) return cal;
      }
      return '';
    };

    if (anchor) {
      const inline = matchCalibreFromText(anchor.cleanText);
      if (inline) return inline;

      const neighbors = this.findNeighbors(anchor, blocks, { maxVerticalDistFactor: 4.0 });
      for (const n of neighbors) {
        const found = matchCalibreFromText(n.cleanText);
        if (found) return found;
      }
    }

    for (const b of blocks) {
      const found = matchCalibreFromText(b.cleanText);
      if (found) return found;
    }

    return '';
  }

  private extractNumeroCajas(blocks: SpatialBlock[]): string {
    const anchor = blocks.find((b) =>
      /(N\.?[°ºo]?\s*CAJAS|BOXES|CTNS|N°\s*CAJ|CJS|CANT|QTY)/i.test(b.cleanText)
    );

    if (anchor) {
      const cleaned = anchor.cleanText.replace(/N\.?[°ºo]?\s*|NO\.|CAJAS|BOXES|CJS|CTNS|:/g, '').trim();
      const matchInline = cleaned.match(/\b(\d{1,3})\b/);
      if (matchInline) {
        const num = parseInt(matchInline[1], 10);
        if (num >= 1 && num <= 400) return String(num);
      }

      const neighbors = this.findNeighbors(anchor, blocks);
      for (const n of neighbors) {
        if (/[.,A-Z]/.test(n.cleanText)) continue;
        const match = n.cleanText.match(/\b(\d{1,3})\b/);
        if (match) {
          const num = parseInt(match[1], 10);
          if (num >= 1 && num <= 400) return String(num);
        }
      }
    }

    for (const b of blocks) {
      const match = b.cleanText.match(/\b(\d{2,3})\b/);
      if (match) {
        const num = parseInt(match[1], 10);
        if (num >= 10 && num <= 300) return String(num);
      }
    }

    return '';
  }

  private extractCatColor(blocks: SpatialBlock[]): string {
    const anchor = blocks.find((b) =>
      /(CAT|COLOR|CATEGORIA)/i.test(b.cleanText)
    );

    const matchColorFromText = (text: string): string => {
      const cleaned = text
        .replace(/\/?\bCAT\b\/?/g, ' ')
        .replace(/\bCOLOR\b/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

      for (const color of VALID_COLORS) {
        const regex = new RegExp(`(^|\\s)${color}(\\s|$)`);
        if (regex.test(cleaned)) return color;
      }
      return '';
    };

    if (anchor) {
      const inline = matchColorFromText(anchor.cleanText);
      if (inline) return inline;

      const neighbors = this.findNeighbors(anchor, blocks);
      for (const n of neighbors) {
        const found = matchColorFromText(n.cleanText);
        if (found) return found;
      }
    }

    for (const b of blocks) {
      const found = matchColorFromText(b.cleanText);
      if (found) return found;
    }

    return '';
  }

  public extractPalletDataFromOcr(ocrResults: PaddleOcrItem[]): PalletExtractedData {
    const blocks = this.normalizeBlocks(ocrResults);
    return {
      codigoPallet: this.extractCodigoPallet(blocks),
      packingType: this.extractPackingType(blocks),
      netWeight: this.extractNetWeight(blocks),
      calibreSize: this.extractCalibreSize(blocks),
      numeroCajas: this.extractNumeroCajas(blocks),
      catColor: this.extractCatColor(blocks),
    };
  }

  public extract(
    input: OcrRecognizedLine[] | string,
    barcodeInfo?: {
      code: string | null;
      format?: string | null;
      folioExtracted?: string | null;
      matchesOcrFolio?: boolean;
    }
  ): PalletLabelOcrResult {
    const t0 = performance.now();

    let rawLines: OcrRecognizedLine[];
    let textoOriginal = '';

    if (typeof input === 'string') {
      textoOriginal = input;
      const splitLines = input.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
      rawLines = splitLines.map((text, idx) => ({
        id: `line-${idx + 1}`,
        text,
        score: 0.95,
        confidenceLevel: 'ALTA' as const,
        lineNumber: idx + 1,
        boundingBox: {
          x: 10,
          y: idx * 50,
          width: 400,
          height: 40
        }
      }));
    } else {
      rawLines = input || [];
      textoOriginal = rawLines.map(l => l.text).join('\n');
    }

    const ocrItems: PaddleOcrItem[] = rawLines.map(line => {
      let box: [Point2D, Point2D, Point2D, Point2D];
      if (line.poly && line.poly.length >= 4) {
        box = [
          [line.poly[0][0], line.poly[0][1]],
          [line.poly[1][0], line.poly[1][1]],
          [line.poly[2][0], line.poly[2][1]],
          [line.poly[3][0], line.poly[3][1]]
        ];
      } else if (line.boundingBox) {
        const b = line.boundingBox;
        box = [
          [b.x, b.y],
          [b.x + b.width, b.y],
          [b.x + b.width, b.y + b.height],
          [b.x, b.y + b.height]
        ];
      } else {
        box = [[0, 0], [100, 0], [100, 30], [0, 30]];
      }
      return {
        text: line.text,
        confidence: line.score || 0.90,
        box
      };
    });

    const spatialData = this.extractPalletDataFromOcr(ocrItems);

    let especie: string | null = 'CEREZAS';
    let variedad: string | null = 'LAPINS';
    for (const line of rawLines) {
      const upper = line.text.toUpperCase();
      for (const sp of KNOWN_SPECIES) {
        if (upper.includes(sp)) {
          especie = sp.startsWith('CHERR') ? 'CEREZAS' : sp;
        }
      }
      for (const vr of KNOWN_VARIETIES) {
        if (upper.includes(vr)) {
          variedad = vr;
        }
      }
    }

    const folioPallet = spatialData.codigoPallet || barcodeInfo?.folioExtracted || null;
    const codigoEmbalaje = spatialData.packingType || null;
    const pesoNeto = spatialData.netWeight ? parseFloat(spatialData.netWeight) : null;
    const calibre = spatialData.calibreSize || null;
    const numeroCajas = spatialData.numeroCajas ? parseInt(spatialData.numeroCajas, 10) : null;
    const categoriaColor = spatialData.catColor || null;
    const codigoBarras = barcodeInfo?.code || null;
    const folioCodigoBarras = barcodeInfo?.folioExtracted || null;
    const coincideConCodigoBarras = Boolean(barcodeInfo?.matchesOcrFolio || (folioPallet && folioCodigoBarras && folioPallet === folioCodigoBarras));

    const confianzaCampos: Record<string, number | null> = {
      especie: 0.95,
      variedad: 0.95,
      calibre: calibre ? 0.90 : null,
      numeroCajas: numeroCajas !== null ? 0.90 : null,
      codigoEmbalaje: codigoEmbalaje ? 0.88 : null,
      pesoNeto: pesoNeto !== null ? 0.90 : null,
      unidadPeso: 0.95,
      categoriaColor: categoriaColor ? 0.90 : null,
      folioPallet: folioPallet ? 0.95 : null,
      codigoBarras: codigoBarras ? 0.90 : null
    };

    const camposPendientes: string[] = [];
    if (!folioPallet) camposPendientes.push('folioPallet');
    if (!calibre) camposPendientes.push('calibre');
    if (numeroCajas === null) camposPendientes.push('numeroCajas');
    if (!codigoEmbalaje) camposPendientes.push('codigoEmbalaje');
    if (pesoNeto === null) camposPendientes.push('pesoNeto');
    if (!categoriaColor) camposPendientes.push('categoriaColor');

    const totalDuration = Math.round(performance.now() - t0);

    const regionesDetectadas: PalletLabelRoiRegions = {
      superior: { especie, variedad, score: 0.95 },
      calibreIzquierda: { calibre, score: confianzaCampos.calibre ?? undefined },
      cajasCentro: { cajas: numeroCajas, score: confianzaCampos.numeroCajas ?? undefined },
      derechaEmbalajePeso: {
        embalaje: codigoEmbalaje,
        peso: pesoNeto,
        unidad: 'KG',
        score: confianzaCampos.pesoNeto ?? undefined
      },
      inferiorIzquierdaColor: { color: categoriaColor, score: confianzaCampos.categoriaColor ?? undefined },
      inferiorCentroFolio: {
        folio: folioPallet,
        esValido60000: Boolean(folioPallet && /^6\d{4}$/.test(folioPallet)),
        score: confianzaCampos.folioPallet ?? undefined
      },
      inferiorDerechaBarcode: {
        codigoBarras,
        coincideConFolio: coincideConCodigoBarras,
        formato: barcodeInfo?.format || undefined
      }
    };

    const tiemposProcesamiento: PalletLabelTimings = {
      preprocesamientoMs: 0,
      inferenciaMs: 0,
      roiMs: totalDuration,
      codigoBarrasMs: barcodeInfo ? 5 : 0,
      totalMs: totalDuration
    };

    return {
      especie,
      variedad,
      calibre,
      numeroCajas,
      codigoEmbalaje,
      pesoNeto,
      unidadPeso: 'KG',
      categoriaColor,
      folioPallet,
      codigoBarras,
      textoOriginal,
      confianzaCampos,
      camposPendientes,
      folioValidoReglaCincoDigitos: Boolean(folioPallet && /^6\d{4}$/.test(folioPallet)),
      coincideConCodigoBarras,
      folioCodigoBarras,
      ambiguedadFolio: null,
      regionesDetectadas,
      tiemposProcesamiento
    };
  }

  public static applyPaddingAndScale2x(canvas: HTMLCanvasElement): HTMLCanvasElement {
    const scaled = document.createElement('canvas');
    scaled.width = canvas.width * 2;
    scaled.height = canvas.height * 2;
    const ctx = scaled.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, scaled.width, scaled.height);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(canvas, 0, 0, canvas.width, canvas.height, canvas.width / 2, canvas.height / 2, canvas.width, canvas.height);
    }
    return scaled;
  }
}

export const palletLabelRoiService = PalletLabelRoiService.getInstance();
