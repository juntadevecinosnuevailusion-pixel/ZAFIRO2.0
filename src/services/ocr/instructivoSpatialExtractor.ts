import { PaddleOcrItem } from './palletLabelRoiService';

export interface InstructivoLineaDetalle {
  id: string;
  variedad: string;
  packingType: string;
  calibreSize: string;
  catColor: string;
  cajasSolicitadas: number;
  palletsSolicitados: number;
}

export interface InstructivoExtractedData {
  numeroInstructivo: string;
  clienteDestino: string;
  contenedorNave: string;
  fechaDespacho: string;
  lineas: InstructivoLineaDetalle[];
  totalCajasSolicitadas: number;
}

interface TextBlock {
  text: string;
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  xCenter: number;
  yCenter: number;
  height: number;
}

const VALID_CALIBRES = ['5J', '4J', '3J', '2J', '1J', 'J', 'XXL', 'XL', 'L', 'M', 'S', 'XS', 'MIX'];
const VALID_COLORS = ['DARK DARK', 'BICOLOR', 'LIGHT', 'DARK', 'MIX'];
const VARIEDADES_CONOCIDAS = [
  'LAPINS', 'SANTINA', 'REGINA', 'BING', 'SWEETHEART',
  'SKEENA', 'KORDIA', 'RAINIER', 'ROYAL DAWN', 'BROOKS'
];

function parseBlocks(items: PaddleOcrItem[]): TextBlock[] {
  return items
    .filter((i) => i.text && i.text.trim().length > 0)
    .map((i) => {
      const xs = i.box.map((p) => p[0]);
      const ys = i.box.map((p) => p[1]);
      const xMin = Math.min(...xs);
      const xMax = Math.max(...xs);
      const yMin = Math.min(...ys);
      const yMax = Math.max(...ys);
      return {
        text: i.text.trim().toUpperCase(),
        xMin,
        xMax,
        yMin,
        yMax,
        xCenter: (xMin + xMax) / 2,
        yCenter: (yMin + yMax) / 2,
        height: yMax - yMin,
      };
    });
}

/**
 * Agrupa bloques de texto en filas horizontales según su coordenada Y.
 */
function groupIntoRows(blocks: TextBlock[]): TextBlock[][] {
  const sorted = [...blocks].sort((a, b) => a.yCenter - b.yCenter || a.xMin - b.xMin);
  const rows: TextBlock[][] = [];

  for (const block of sorted) {
    const lastRow = rows[rows.length - 1];
    if (lastRow) {
      const avgY = lastRow.reduce((sum, b) => sum + b.yCenter, 0) / lastRow.length;
      const avgH = lastRow.reduce((sum, b) => sum + b.height, 0) / lastRow.length;

      // Si está dentro del 65% de la altura de la fila actual, pertenece a la misma línea
      if (Math.abs(block.yCenter - avgY) <= avgH * 0.65) {
        lastRow.push(block);
        lastRow.sort((a, b) => a.xMin - b.xMin);
        continue;
      }
    }
    rows.push([block]);
  }
  return rows;
}

/**
 * Extrae los datos generales de la cabecera del instructivo (parte superior).
 */
function extractHeaderMetadata(rows: TextBlock[][]) {
  let numeroInstructivo = '';
  let clienteDestino = '';
  let contenedorNave = '';
  let fechaDespacho = '';

  for (const row of rows) {
    const lineText = row.map((b) => b.text).join(' ');

    // N° Instructivo / Orden de Carga
    if (!numeroInstructivo && /(INSTRUCTIVO|ORDEN|DESPACHO|N°|FOLIO)/i.test(lineText)) {
      const m = lineText.match(/(?:INSTRUCTIVO|ORDEN|DESPACHO|N°|NO\.?)\s*[:#-]?\s*([A-Z0-9-]{3,15})/);
      if (m && !/CAJAS|PALLET/i.test(m[1])) numeroInstructivo = m[1];
    }

    // Contenedor / Nave / Patente
    if (!contenedorNave && /(CONTENEDOR|CONTAINER|NAVE|VESSEL|PATENTE)/i.test(lineText)) {
      const m = lineText.match(/\b([A-Z]{4}\d{6,7}|[A-Z]{2,4}[-]?\d{2,4})\b/);
      if (m) contenedorNave = m[1];
    }

    // Cliente / Recibidor / Destino
    if (!clienteDestino && /(CLIENTE|RECIBIDOR|CONSIGNEE|DESTINO|EXPORTADORA)/i.test(lineText)) {
      const cleaned = lineText
        .replace(/CLIENTE|RECIBIDOR|CONSIGNEE|DESTINO|:/g, '')
        .trim();
      if (cleaned.length > 2) clienteDestino = cleaned;
    }

    // Fecha
    if (!fechaDespacho) {
      const dateMatch = lineText.match(/\b(\d{2}[/-]\d{2}[/-]\d{2,4}|\d{4}-\d{2}-\d{2})\b/);
      if (dateMatch) fechaDespacho = dateMatch[1];
    }
  }

  return { numeroInstructivo, clienteDestino, contenedorNave, fechaDespacho };
}

/**
 * Extrae las líneas de la tabla de detalle del instructivo (Packing, Calibre, Cat, Cajas, Pallets).
 */
export function extractInstructivoFromOcr(ocrResults: PaddleOcrItem[]): InstructivoExtractedData {
  const blocks = parseBlocks(ocrResults);
  const rows = groupIntoRows(blocks);

  // 1. Detectar índice de fila donde empiezan los encabezados de la tabla
  let headerRowIndex = rows.findIndex((row) => {
    const joined = row.map((b) => b.text).join(' ');
    const matches = [
      /PACKING|EMBALAJE|ENVASE/.test(joined),
      /CALIBRE|SIZE|CAL\b/.test(joined),
      /CAJAS|BOXES|CANT/.test(joined),
      /CAT|COLOR|VARIEDAD/.test(joined),
    ].filter(Boolean).length;
    return matches >= 2;
  });

  if (headerRowIndex === -1) headerRowIndex = 0;

  const headerRows = rows.slice(0, Math.max(1, headerRowIndex));
  const metadata = extractHeaderMetadata(headerRows);

  // Mapear posiciones X aproximadas de las columnas si existen en el encabezado
  const headerRow = rows[headerRowIndex] || [];
  const colX = {
    cajas: headerRow.find((b) => /CAJAS|BOXES|CANT/.test(b.text))?.xCenter ?? null,
    pallets: headerRow.find((b) => /PALLET|PLT/.test(b.text))?.xCenter ?? null,
  };

  // 2. Procesar cada fila de detalle debajo del encabezado
  const dataRows = rows.slice(headerRowIndex + 1);
  const lineas: InstructivoLineaDetalle[] = [];

  dataRows.forEach((row, idx) => {
    const joined = row.map((b) => b.text).join(' ');

    // Ignorar filas de totales o firmas al pie del instructivo
    if (/^(TOTAL|SUBTOTAL|OBSERVACIONES|FIRMA|ENTREGADO|RECIBIDO)/i.test(joined)) return;

    let variedad = '';
    let packingType = '';
    let calibreSize = '';
    let catColor = '';
    let cajasSolicitadas = 0;
    let palletsSolicitados = 0;

    // Buscar Variedad
    for (const v of VARIEDADES_CONOCIDAS) {
      if (joined.includes(v)) {
        variedad = v;
        break;
      }
    }

    // Buscar Color / Cat
    for (const c of VALID_COLORS) {
      const regex = new RegExp(`(^|\\s)${c}(\\s|$)`);
      if (regex.test(joined)) {
        catColor = c;
        break;
      }
    }

    // Analizar bloque por bloque dentro de la fila
    for (const block of row) {
      const token = block.text.replace(/[:|,]/g, '').trim();

      // Calibre exacto
      if (!calibreSize && VALID_CALIBRES.includes(token)) {
        calibreSize = token;
        continue;
      }

      // Packing Type (alfanumérico tipo CBM1MSG, C501, K25B)
      if (!packingType && /^[A-Z]{1,4}\d{2,5}[A-Z0-9]{0,4}$/.test(token)) {
        packingType = token;
        continue;
      }

      // Cantidades numéricas (Cajas vs Pallets)
      if (/^\d{1,5}$/.test(token)) {
        const val = parseInt(token, 10);
        if (val <= 0) continue;

        // Si tenemos referencia de columna X, usar proximidad
        if (colX.pallets !== null && Math.abs(block.xCenter - colX.pallets) < 60 && val <= 60) {
          palletsSolicitados = val;
        } else if (colX.cajas !== null && Math.abs(block.xCenter - colX.cajas) < 80) {
          cajasSolicitadas = val;
        } else {
          // Heurística por magnitud: pallets suelen ser <= 40 y cajas > 40
          if (val <= 40 && palletsSolicitados === 0) {
            palletsSolicitados = val;
          } else if (cajasSolicitadas === 0) {
            cajasSolicitadas = val;
          }
        }
      }
    }

    // Solo agregar la fila si contiene al menos Packing o Calibre + Cajas/Pallets
    if ((packingType || calibreSize) && (cajasSolicitadas > 0 || palletsSolicitados > 0)) {
      lineas.push({
        id: `LIN-${idx + 1}`,
        variedad,
        packingType,
        calibreSize,
        catColor,
        cajasSolicitadas,
        palletsSolicitados,
      });
    }
  });

  const totalCajasSolicitadas = lineas.reduce((sum, l) => sum + l.cajasSolicitadas, 0);

  return {
    ...metadata,
    lineas,
    totalCajasSolicitadas,
  };
}
