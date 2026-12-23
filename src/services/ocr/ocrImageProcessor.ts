/**
 * ZAFIRO GESTIÓN DE FRÍO - OCR IMAGE PROCESSOR
 * Procesamiento y mejora de imágenes en el navegador antes del reconocimiento OCR
 * Compatible con móviles, tablets y computadores de packing
 */

import { ImagePreprocessingOptions, BoundingBox } from './ocrTypes';

export class OcrImageProcessor {
  /**
   * Carga una imagen desde URL o base64 en un HTMLImageElement
   */
  public static loadImage(src: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = (e) => reject(new Error('No se pudo cargar la imagen para procesamiento'));
      img.src = src;
    });
  }

  /**
   * Aplica pre-procesamiento optimizado para etiquetas térmicas e instructivos:
   * 1. Recorte opcional (ROI)
   * 2. Ajuste de contraste y brillo
   * 3. Escala de grises
   * 4. Enfoque / Realce de bordes (Sharpening kernel)
   * 5. Umbralización adaptativa o fija
   */
  public static async preprocessImage(
    imageSource: string | HTMLImageElement | Blob,
    options: ImagePreprocessingOptions = {}
  ): Promise<{ processedBlob: Blob; processedDataUrl: string; width: number; height: number }> {
    let img: HTMLImageElement;

    if (imageSource instanceof HTMLImageElement) {
      img = imageSource;
    } else if (imageSource instanceof Blob) {
      const url = URL.createObjectURL(imageSource);
      try {
        img = await this.loadImage(url);
      } finally {
        URL.revokeObjectURL(url);
      }
    } else {
      img = await this.loadImage(imageSource);
    }

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('No se pudo obtener el contexto 2D del Canvas');

    // 1. Manejo de recorte (ROI)
    let srcX = 0;
    let srcY = 0;
    let srcWidth = img.naturalWidth || img.width;
    let srcHeight = img.naturalHeight || img.height;

    if (options.cropBox) {
      srcX = Math.max(0, options.cropBox.x);
      srcY = Math.max(0, options.cropBox.y);
      srcWidth = Math.min(srcWidth - srcX, options.cropBox.width);
      srcHeight = Math.min(srcHeight - srcY, options.cropBox.height);
    }

    // Limitar resolución máxima para no saturar memoria en móviles manteniendo nitidez (max 2000px)
    const maxDim = 2048;
    let destWidth = srcWidth;
    let destHeight = srcHeight;
    if (Math.max(destWidth, destHeight) > maxDim) {
      const ratio = maxDim / Math.max(destWidth, destHeight);
      destWidth = Math.round(destWidth * ratio);
      destHeight = Math.round(destHeight * ratio);
    }

    canvas.width = destWidth;
    canvas.height = destHeight;

    // Dibujar con suavizado
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    let effectiveAngle = options.rotateAngle || 0;

    // Detección automática de ángulo de inclinación si autoDeskew está activo
    if (options.autoDeskew && effectiveAngle === 0) {
      ctx.drawImage(img, srcX, srcY, srcWidth, srcHeight, 0, 0, destWidth, destHeight);
      effectiveAngle = this.detectSkewAngle(canvas);
      ctx.clearRect(0, 0, destWidth, destHeight);
    }

    if (effectiveAngle !== 0) {
      ctx.save();
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((effectiveAngle * Math.PI) / 180);
      ctx.drawImage(img, srcX, srcY, srcWidth, srcHeight, -destWidth / 2, -destHeight / 2, destWidth, destHeight);
      ctx.restore();
    } else {
      ctx.drawImage(img, srcX, srcY, srcWidth, srcHeight, 0, 0, destWidth, destHeight);
    }

    // 2. Manipulación selectiva de píxeles
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const stats = this.evaluateImageStats(imageData);

    // Ajuste selectivo: si la imagen ya tiene buen contraste, no saturar
    const contrast = options.contrast ?? (stats.isLowLight ? 1.45 : stats.isHighContrast ? 1.15 : 1.25);
    const brightness = options.brightness ?? (stats.isLowLight ? 20 : 5);
    const factor = (259 * (contrast * 100 + 255)) / (255 * (259 - contrast * 100));

    const data = imageData.data;
    const len = data.length;

    for (let i = 0; i < len; i += 4) {
      let r = data[i];
      let g = data[i + 1];
      let b = data[i + 2];

      // Escala de grises ponderada (ITU-R BT.601)
      if (options.grayscale !== false) {
        const gray = 0.299 * r + 0.587 * g + 0.114 * b;
        r = gray;
        g = gray;
        b = gray;
      }

      // Brillo y Contraste
      r = factor * (r - 128) + 128 + brightness;
      g = factor * (g - 128) + 128 + brightness;
      b = factor * (b - 128) + 128 + brightness;

      // Umbralización opcional (si se solicita binarización)
      if (typeof options.threshold === 'number') {
        const avg = (r + g + b) / 3;
        const bin = avg > options.threshold ? 255 : 0;
        r = bin;
        g = bin;
        b = bin;
      }

      data[i] = Math.min(255, Math.max(0, r));
      data[i + 1] = Math.min(255, Math.max(0, g));
      data[i + 2] = Math.min(255, Math.max(0, b));
    }

    ctx.putImageData(imageData, 0, 0);

    // 2.2 Reducción de ruido opcional
    if (options.noiseReduction) {
      this.applyNoiseReduction(imageData, canvas.width, canvas.height);
      ctx.putImageData(imageData, 0, 0);
    }

    // 3. Realce de bordes (Sharpening con kernel 3x3)
    if (options.sharpen) {
      this.applySharpenFilter(ctx, canvas.width, canvas.height);
    }

    const processedDataUrl = canvas.toDataURL('image/jpeg', 0.92);
    const processedBlob = await new Promise<Blob>((resolve) => {
      canvas.toBlob((b) => resolve(b || new Blob()), 'image/jpeg', 0.92);
    });

    return {
      processedBlob,
      processedDataUrl,
      width: canvas.width,
      height: canvas.height
    };
  }

  /**
   * Evalúa estadísticas de contraste y luminosidad para preprocesamiento selectivo
   */
  public static evaluateImageStats(imageData: ImageData): {
    meanBrightness: number;
    stdDev: number;
    isLowLight: boolean;
    isHighContrast: boolean;
  } {
    const data = imageData.data;
    const step = 8; // Muestreo cada 8 píxeles para velocidad ultrarrápida
    let sum = 0;
    let count = 0;

    for (let i = 0; i < data.length; i += step * 4) {
      const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      sum += gray;
      count++;
    }

    const mean = count > 0 ? sum / count : 128;

    let varSum = 0;
    for (let i = 0; i < data.length; i += step * 4) {
      const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      varSum += (gray - mean) * (gray - mean);
    }

    const stdDev = count > 0 ? Math.sqrt(varSum / count) : 40;

    return {
      meanBrightness: mean,
      stdDev,
      isLowLight: mean < 105,
      isHighContrast: stdDev > 55 && mean > 110 && mean < 200
    };
  }

  /**
   * Detección automática del ángulo de inclinación (Deskew) mediante análisis de proyección horizontal
   */
  public static detectSkewAngle(canvas: HTMLCanvasElement): number {
    try {
      const ctx = canvas.getContext('2d');
      if (!ctx) return 0;

      // Usar miniatura a baja resolución para velocidad (~200px de ancho)
      const scale = 200 / canvas.width;
      const thumbW = 200;
      const thumbH = Math.round(canvas.height * scale);

      const thumbCanvas = document.createElement('canvas');
      thumbCanvas.width = thumbW;
      thumbCanvas.height = thumbH;
      const tCtx = thumbCanvas.getContext('2d');
      if (!tCtx) return 0;

      tCtx.drawImage(canvas, 0, 0, thumbW, thumbH);
      const thumbImg = tCtx.getImageData(0, 0, thumbW, thumbH);
      const data = thumbImg.data;

      let bestAngle = 0;
      let maxVariance = -1;

      // Probar ángulos entre -12 y +12 grados con paso de 1 grado
      for (let angle = -12; angle <= 12; angle += 1.5) {
        const rad = (angle * Math.PI) / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);

        const rowSums = new Float32Array(thumbH);
        const rowCounts = new Int32Array(thumbH);

        for (let y = 0; y < thumbH; y += 2) {
          for (let x = 0; x < thumbW; x += 2) {
            const rotY = Math.round((x - thumbW / 2) * sin + (y - thumbH / 2) * cos + thumbH / 2);
            if (rotY >= 0 && rotY < thumbH) {
              const idx = (y * thumbW + x) * 4;
              const val = 255 - (data[idx] * 0.299 + data[idx + 1] * 0.587 + data[idx + 2] * 0.114);
              rowSums[rotY] += val;
              rowCounts[rotY]++;
            }
          }
        }

        let mean = 0;
        let c = 0;
        for (let r = 0; r < thumbH; r++) {
          if (rowCounts[r] > 0) {
            mean += rowSums[r];
            c++;
          }
        }
        mean = c > 0 ? mean / c : 0;

        let variance = 0;
        for (let r = 0; r < thumbH; r++) {
          if (rowCounts[r] > 0) {
            const diff = rowSums[r] - mean;
            variance += diff * diff;
          }
        }

        if (variance > maxVariance) {
          maxVariance = variance;
          bestAngle = angle;
        }
      }

      // Si el ángulo es mínimo (< 1°), descartar
      return Math.abs(bestAngle) >= 1.0 ? bestAngle : 0;
    } catch {
      return 0;
    }
  }

  /**
   * Recorta una región de interés (ROI) relativa desde un Canvas HTML
   */
  public static cropRoiCanvas(
    sourceCanvas: HTMLCanvasElement,
    relBox: { x: number; y: number; width: number; height: number }
  ): HTMLCanvasElement {
    const cropped = document.createElement('canvas');
    const x = Math.max(0, Math.floor(relBox.x * sourceCanvas.width));
    const y = Math.max(0, Math.floor(relBox.y * sourceCanvas.height));
    const w = Math.min(sourceCanvas.width - x, Math.ceil(relBox.width * sourceCanvas.width));
    const h = Math.min(sourceCanvas.height - y, Math.ceil(relBox.height * sourceCanvas.height));

    cropped.width = Math.max(1, w);
    cropped.height = Math.max(1, h);

    const cCtx = cropped.getContext('2d');
    if (cCtx) {
      cCtx.drawImage(sourceCanvas, x, y, w, h, 0, 0, w, h);
    }
    return cropped;
  }

  /**
   * Preprocesamiento no destructivo optimizado para etiquetas de pallets de fruta fresca / cerezas
   * Conserva el original intacto y genera una copia adaptada para PaddleOCR
   */
  public static async preprocessForPalletLabel(
    imageSource: string | HTMLImageElement | Blob,
    customOpts?: ImagePreprocessingOptions
  ): Promise<{
    originalSource: string | HTMLImageElement | Blob;
    processedBlob: Blob;
    processedDataUrl: string;
    width: number;
    height: number;
  }> {
    const defaultOpts: ImagePreprocessingOptions = {
      contrast: 1.30,
      brightness: 4,
      grayscale: true,
      sharpen: true,
      scaleSmallRegions: true,
      noiseReduction: false,
      ...customOpts
    };

    const res = await this.preprocessImage(imageSource, defaultOpts);
    return {
      originalSource: imageSource,
      processedBlob: res.processedBlob,
      processedDataUrl: res.processedDataUrl,
      width: res.width,
      height: res.height
    };
  }

  /**
   * Reducción de ruido de fondo (útil en cámaras de frío con condensación o grano térmico)
   */
  private static applyNoiseReduction(imageData: ImageData, width: number, height: number): void {
    const data = imageData.data;
    const copy = new Uint8ClampedArray(data);

    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const idx = (y * width + x) * 4;
        // Promedio local 3x3 para canal R (en escala de grises R=G=B)
        let sum = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const nIdx = ((y + dy) * width + (x + dx)) * 4;
            sum += copy[nIdx];
          }
        }
        const avg = sum / 9;
        // Solo suavizar si el píxel difiere mucho (sal y pimienta)
        if (Math.abs(copy[idx] - avg) > 40) {
          data[idx] = avg;
          data[idx + 1] = avg;
          data[idx + 2] = avg;
        }
      }
    }
  }

  /**
   * Filtro de convolución 3x3 para enfocar texto borroso
   */
  private static applySharpenFilter(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    const weights = [
      0, -0.5, 0,
      -0.5, 3, -0.5,
      0, -0.5, 0
    ];
    const side = Math.round(Math.sqrt(weights.length));
    const halfSide = Math.floor(side / 2);
    const srcData = ctx.getImageData(0, 0, width, height);
    const dstData = ctx.createImageData(width, height);
    const src = srcData.data;
    const dst = dstData.data;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const dstOff = (y * width + x) * 4;
        let r = 0, g = 0, b = 0;
        for (let cy = 0; cy < side; cy++) {
          for (let cx = 0; cx < side; cx++) {
            const scy = Math.min(height - 1, Math.max(0, y + cy - halfSide));
            const scx = Math.min(width - 1, Math.max(0, x + cx - halfSide));
            const srcOff = (scy * width + scx) * 4;
            const wt = weights[cy * side + cx];
            r += src[srcOff] * wt;
            g += src[srcOff + 1] * wt;
            b += src[srcOff + 2] * wt;
          }
        }
        dst[dstOff] = Math.min(255, Math.max(0, r));
        dst[dstOff + 1] = Math.min(255, Math.max(0, g));
        dst[dstOff + 2] = Math.min(255, Math.max(0, b));
        dst[dstOff + 3] = 255;
      }
    }
    ctx.putImageData(dstData, 0, 0);
  }
}

export interface PreprocessOptions {
  /** Factor de escalado (por defecto 2 para mejorar caracteres cortos como 'J' o 'L') */
  scaleFactor?: number;
  /** Contraste entre 0 y 200+ (por defecto 65 para etiquetas térmicas desgastadas) */
  contrast?: number;
  /** Margen blanco en píxeles alrededor de la etiqueta (por defecto 24) */
  padding?: number;
  /** Si es true, aplica umbralización pura (blanco/negro) en lugar de escala de grises */
  binarize?: boolean;
  /** Umbral de blanco/negro (0-255) si binarize es true (por defecto 140) */
  threshold?: number;
}

/**
 * Pre-procesa la imagen de una etiqueta de pallet usando HTMLCanvasElement:
 * 1. Agrega padding blanco alrededor para evitar cortes en los bordes.
 * 2. Escala la imagen (x2 por defecto) con interpolación suave.
 * 3. Convierte a escala de grises por luminancia y aplica alto contraste.
 *
 * @returns El HTMLCanvasElement procesado (listo para pasar directo a PaddleOCR)
 */
export async function preprocessPalletImageForOcr(
  source: File | Blob | string | HTMLImageElement | HTMLCanvasElement,
  options: PreprocessOptions = {}
): Promise<HTMLCanvasElement> {
  const {
    scaleFactor = 2,
    contrast = 65,
    padding = 24,
    binarize = false,
    threshold = 140,
  } = options;

  let drawable: HTMLImageElement | HTMLCanvasElement;
  if (source instanceof HTMLImageElement || source instanceof HTMLCanvasElement) {
    drawable = source;
  } else if (source instanceof Blob) {
    const url = URL.createObjectURL(source);
    try {
      drawable = await OcrImageProcessor.loadImage(url);
    } finally {
      URL.revokeObjectURL(url);
    }
  } else {
    drawable = await OcrImageProcessor.loadImage(source);
  }

  const srcWidth =
    drawable instanceof HTMLImageElement ? drawable.naturalWidth || drawable.width : drawable.width;
  const srcHeight =
    drawable instanceof HTMLImageElement ? drawable.naturalHeight || drawable.height : drawable.height;

  const scaledWidth = Math.round(srcWidth * scaleFactor);
  const scaledHeight = Math.round(srcHeight * scaleFactor);

  const canvas = document.createElement('canvas');
  canvas.width = scaledWidth + padding * 2;
  canvas.height = scaledHeight + padding * 2;

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('No se pudo inicializar el contexto 2D del Canvas.');
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(drawable, padding, padding, scaledWidth, scaledHeight);

  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;

  const clampedContrast = Math.max(-255, Math.min(255, contrast));
  const contrastFactor = (259 * (clampedContrast + 255)) / (255 * (259 - clampedContrast));

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    const gray = 0.299 * r + 0.587 * g + 0.114 * b;
    let enhanced = contrastFactor * (gray - 128) + 128;
    enhanced = enhanced < 0 ? 0 : enhanced > 255 ? 255 : enhanced;

    if (binarize) {
      enhanced = enhanced >= threshold ? 255 : 0;
    }

    data[i] = enhanced;
    data[i + 1] = enhanced;
    data[i + 2] = enhanced;
    data[i + 3] = 255;
  }

  ctx.putImageData(imageData, 0, 0);

  return canvas;
}

