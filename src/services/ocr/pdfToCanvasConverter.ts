import * as pdfjsLib from 'pdfjs-dist';
// Importación compatible con Vite / Rollup / AI Studio para el worker local
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface PdfRenderOptions {
  /** Factor de resolución (por defecto 2.2 para tablas densas de instructivos) */
  scale?: number;
  /** Margen blanco alrededor de la página para evitar cortes en los bordes */
  padding?: number;
  /** Límite máximo de páginas a procesar (por defecto 5) */
  maxPages?: number;
}

/**
 * Convierte un archivo PDF (File o ArrayBuffer) en un arreglo de HTMLCanvasElement
 * listos para pasar directamente a PaddleOCR.
 */
export async function convertPdfToCanvases(
  pdfSource: File | ArrayBuffer,
  options: PdfRenderOptions = {}
): Promise<HTMLCanvasElement[]> {
  const { scale = 2.2, padding = 20, maxPages = 5 } = options;

  const arrayBuffer =
    pdfSource instanceof File ? await pdfSource.arrayBuffer() : pdfSource;

  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(arrayBuffer),
    useSystemFonts: true,
  });

  const pdfDoc = await loadingTask.promise;
  const totalPages = Math.min(pdfDoc.numPages, maxPages);
  const canvases: HTMLCanvasElement[] = [];

  for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
    const page = await pdfDoc.getPage(pageNum);
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width + padding * 2);
    canvas.height = Math.round(viewport.height + padding * 2);

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      throw new Error(`No se pudo crear contexto 2D para la página ${pageNum}.`);
    }

    // Fondo blanco sólido (los PDFs suelen tener fondo transparente)
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Desplazar el contexto para respetar el padding blanco
    ctx.save();
    ctx.translate(padding, padding);

    await page.render({
      canvasContext: ctx,
      canvas,
      viewport,
    }).promise;

    ctx.restore();
    canvases.push(canvas);
  }

  return canvases;
}
