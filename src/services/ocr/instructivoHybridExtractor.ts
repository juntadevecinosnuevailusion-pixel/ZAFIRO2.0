import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { PaddleOcrItem } from './palletLabelRoiService';
import {
  extractInstructivoFromOcr,
  InstructivoExtractedData,
  InstructivoLineaDetalle,
} from './instructivoSpatialExtractor';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

/**
 * Convierte los ítems nativos de pdfjs (getTextContent) al formato PaddleOcrItem
 * invirtiendo el eje Y (en PDF el origen [0,0] está abajo a la izquierda; en Canvas/OCR arriba a la izquierda).
 */
async function extractNativePdfItems(
  page: pdfjsLib.PDFPageProxy,
  scale = 2.0
): Promise<PaddleOcrItem[]> {
  const viewport = page.getViewport({ scale });
  const textContent = await page.getTextContent();
  const items: PaddleOcrItem[] = [];

  for (const item of textContent.items) {
    // Filtrar elementos que no sean TextItem (ej. TextMarkedContent)
    if (!('str' in item) || !item.str || !item.str.trim()) continue;

    // item.transform = [scaleX, skewY, skewX, scaleY, x, y] en coordenadas PDF
    const tx = pdfjsLib.Util.transform(viewport.transform, item.transform);

    const x = tx[4];
    const yBaseline = tx[5];
    const width = (item.width || 10) * scale;
    const height = Math.hypot(tx[2], tx[3]) || 12 * scale;

    // Construir rectángulo en coordenadas de pantalla (top-left -> bottom-left)
    const xMin = x;
    const xMax = x + width;
    const yMin = yBaseline - height;
    const yMax = yBaseline;

    items.push({
      text: item.str.trim(),
      confidence: 1.0, // Texto vectorial nativo: certeza absoluta
      box: [
        [xMin, yMin],
        [xMax, yMin],
        [xMax, yMax],
        [xMin, yMax],
      ],
    });
  }

  return items;
}

/**
 * Renderiza una página PDF a Canvas cuando se requiere fallback a PaddleOCR.
 */
async function renderPageToCanvas(
  page: pdfjsLib.PDFPageProxy,
  scale = 2.2,
  padding = 20
): Promise<HTMLCanvasElement> {
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(viewport.width + padding * 2);
  canvas.height = Math.round(viewport.height + padding * 2);

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('No se pudo inicializar contexto 2D.');

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.save();
  ctx.translate(padding, padding);
  await page.render({ canvasContext: ctx, canvas, viewport }).promise;
  ctx.restore();

  return canvas;
}

export interface HybridInstructivoResult extends InstructivoExtractedData {
  metodoLectura: 'PDF_NATIVO' | 'PADDLE_OCR' | 'HIBRIDO';
  tiempoMs: number;
}

/**
 * Lee un instructivo en PDF usando extracción nativa instantánea (getTextContent)
 * y activa PaddleOCR automáticamente solo en páginas escaneadas.
 */
export async function procesarInstructivoPdfHibrido(
  pdfFile: File | ArrayBuffer,
  paddleOcrInstance: any,
  minNativeCharsThreshold = 40
): Promise<HybridInstructivoResult> {
  const startTime = performance.now();
  const buffer = pdfFile instanceof File ? await pdfFile.arrayBuffer() : pdfFile;

  const pdfDoc = await pdfjsLib.getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: true,
  }).promise;

  let usedNative = false;
  let usedOcr = false;

  const resultado: InstructivoExtractedData = {
    numeroInstructivo: '',
    clienteDestino: '',
    contenedorNave: '',
    fechaDespacho: '',
    lineas: [],
    totalCajasSolicitadas: 0,
  };

  const todasLasLineas: InstructivoLineaDetalle[] = [];

  for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
    const page = await pdfDoc.getPage(pageNum);

    // 1. Intentar lectura nativa instantánea
    const nativeItems = await extractNativePdfItems(page, 2.0);
    const totalNativeChars = nativeItems.reduce((sum, i) => sum + i.text.length, 0);

    let pageItems: PaddleOcrItem[];

    if (totalNativeChars >= minNativeCharsThreshold) {
      // PDF vectorial nativo -> usar directo sin pasar por OCR
      pageItems = nativeItems;
      usedNative = true;
    } else {
      // PDF escaneado / imagen -> renderizar a Canvas y ejecutar PaddleOCR
      const canvas = await renderPageToCanvas(page, 2.2, 20);
      pageItems = await paddleOcrInstance.recognize(canvas);
      usedOcr = true;
    }

    // 2. Pasar los bloques (nativos o de OCR) por el mismo extractor espacial tabular
    const pageData = extractInstructivoFromOcr(pageItems);

    if (pageNum === 1) {
      resultado.numeroInstructivo = pageData.numeroInstructivo;
      resultado.clienteDestino = pageData.clienteDestino;
      resultado.contenedorNave = pageData.contenedorNave;
      resultado.fechaDespacho = pageData.fechaDespacho;
    } else {
      resultado.numeroInstructivo ||= pageData.numeroInstructivo;
      resultado.clienteDestino ||= pageData.clienteDestino;
      resultado.contenedorNave ||= pageData.contenedorNave;
      resultado.fechaDespacho ||= pageData.fechaDespacho;
    }

    pageData.lineas.forEach((linea, idx) => {
      todasLasLineas.push({
        ...linea,
        id: `P${pageNum}-LIN-${idx + 1}`,
      });
    });
  }

  resultado.lineas = todasLasLineas;
  resultado.totalCajasSolicitadas = todasLasLineas.reduce(
    (sum, l) => sum + l.cajasSolicitadas,
    0
  );

  const metodoLectura =
    usedNative && usedOcr ? 'HIBRIDO' : usedNative ? 'PDF_NATIVO' : 'PADDLE_OCR';

  return {
    ...resultado,
    metodoLectura,
    tiempoMs: Math.round(performance.now() - startTime),
  };
}
