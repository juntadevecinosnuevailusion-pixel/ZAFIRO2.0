/**
 * ZAFIRO 2.0 CONSOLIDACIÓN - OCR IMAGE PROCESSOR
 * Preprocesamiento avanzado en navegador para etiquetas Ventana Jumbo e Instructivos:
 * - Corrección de orientación (manual 0/90/180/270° y ajuste de canvas rotado)
 * - Contraste adaptativo (estiramiento de histograma percentil 2%-98%)
 * - Detección de región relevante de etiqueta (auto-ROI por densidad de contraste)
 * - Realce de nitidez (kernel sharpen 3x3) y binarización opcional
 */

import { ImagePreprocessingOptions } from './ocrTypes';

export class OcrImageProcessor {
  public static loadImage(src: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('No se pudo cargar la imagen para procesamiento'));
      img.src = src;
    });
  }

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

    // Limitar resolución máxima para óptimo rendimiento móvil manteniendo nitidez
    const maxDim = 2048;
    let destWidth = srcWidth;
    let destHeight = srcHeight;
    if (Math.max(destWidth, destHeight) > maxDim) {
      const ratio = maxDim / Math.max(destWidth, destHeight);
      destWidth = Math.round(destWidth * ratio);
      destHeight = Math.round(destHeight * ratio);
    }

    const angle = ((options.rotateAngle || 0) % 360 + 360) % 360;
    const isQuarterTurn = angle === 90 || angle === 270;

    canvas.width = isQuarterTurn ? destHeight : destWidth;
    canvas.height = isQuarterTurn ? destWidth : destHeight;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    if (angle !== 0) {
      ctx.save();
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((angle * Math.PI) / 180);
      ctx.drawImage(
        img,
        srcX,
        srcY,
        srcWidth,
        srcHeight,
        -destWidth / 2,
        -destHeight / 2,
        destWidth,
        destHeight
      );
      ctx.restore();
    } else {
      ctx.drawImage(img, srcX, srcY, srcWidth, srcHeight, 0, 0, destWidth, destHeight);
    }

    // Detección opcional de región relevante de etiqueta (recorte de bordes oscuros/vacíos)
    if (options.autoDetectLabelRegion && !options.cropBox && canvas.width > 200 && canvas.height > 200) {
      const roi = this.detectHighContrastRegion(ctx, canvas.width, canvas.height);
      if (roi && roi.width >= canvas.width * 0.35 && roi.height >= canvas.height * 0.35) {
        const roiCanvas = document.createElement('canvas');
        roiCanvas.width = roi.width;
        roiCanvas.height = roi.height;
        const roiCtx = roiCanvas.getContext('2d', { willReadFrequently: true });
        if (roiCtx) {
          roiCtx.drawImage(canvas, roi.x, roi.y, roi.width, roi.height, 0, 0, roi.width, roi.height);
          canvas.width = roi.width;
          canvas.height = roi.height;
          ctx.drawImage(roiCanvas, 0, 0);
        }
      }
    }

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;
    const len = data.length;

    // Escala de grises + cálculo de histograma para contraste adaptativo
    const histogram = new Uint32Array(256);
    for (let i = 0; i < len; i += 4) {
      const gray = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
      histogram[gray]++;
      if (options.grayscale !== false) {
        data[i] = gray;
        data[i + 1] = gray;
        data[i + 2] = gray;
      }
    }

    // Estiramiento adaptativo de histograma (percentiles 2% - 98%) para fotos con sombras en andén
    let lowClip = 0;
    let highClip = 255;
    if (options.adaptiveContrast !== false) {
      const totalPixels = len / 4;
      const lowTarget = totalPixels * 0.02;
      const highTarget = totalPixels * 0.98;
      let acc = 0;
      for (let v = 0; v < 256; v++) {
        acc += histogram[v];
        if (acc >= lowTarget) {
          lowClip = v;
          break;
        }
      }
      acc = 0;
      for (let v = 0; v < 256; v++) {
        acc += histogram[v];
        if (acc >= highTarget) {
          highClip = v;
          break;
        }
      }
    }

    const span = Math.max(20, highClip - lowClip);
    const contrast = options.contrast ?? 1.22;
    const brightness = options.brightness ?? 4;
    const factor = (259 * (contrast * 100 + 255)) / (255 * (259 - contrast * 100));

    for (let i = 0; i < len; i += 4) {
      let r = data[i];
      let g = data[i + 1];
      let b = data[i + 2];

      if (options.adaptiveContrast !== false) {
        r = ((r - lowClip) * 255) / span;
        g = ((g - lowClip) * 255) / span;
        b = ((b - lowClip) * 255) / span;
      }

      r = factor * (r - 128) + 128 + brightness;
      g = factor * (g - 128) + 128 + brightness;
      b = factor * (b - 128) + 128 + brightness;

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

    if (options.sharpen !== false) {
      this.applySharpenFilter(ctx, canvas.width, canvas.height);
    }

    const processedDataUrl = canvas.toDataURL('image/jpeg', 0.93);
    const processedBlob = await new Promise<Blob>(resolve => {
      canvas.toBlob(b => resolve(b || new Blob()), 'image/jpeg', 0.93);
    });

    return {
      processedBlob,
      processedDataUrl,
      width: canvas.width,
      height: canvas.height
    };
  }

  /**
   * Detecta la región brillante/de alto contraste donde suele ubicarse la etiqueta térmica blanca.
   */
  private static detectHighContrastRegion(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number
  ): { x: number; y: number; width: number; height: number } | null {
    const imgData = ctx.getImageData(0, 0, width, height).data;
    const step = 4;
    let minX = width;
    let maxX = 0;
    let minY = height;
    let maxY = 0;
    let brightCount = 0;

    for (let y = 0; y < height; y += step) {
      for (let x = 0; x < width; x += step) {
        const idx = (y * width + x) * 4;
        const lum = 0.299 * imgData[idx] + 0.587 * imgData[idx + 1] + 0.114 * imgData[idx + 2];
        if (lum >= 155) {
          brightCount++;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (brightCount < 50 || maxX <= minX || maxY <= minY) return null;

    const padX = Math.round(width * 0.03);
    const padY = Math.round(height * 0.03);
    const x = Math.max(0, minX - padX);
    const y = Math.max(0, minY - padY);
    const w = Math.min(width - x, maxX - minX + padX * 2);
    const h = Math.min(height - y, maxY - minY + padY * 2);

    return { x, y, width: w, height: h };
  }

  private static applySharpenFilter(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    const weights = [0, -0.5, 0, -0.5, 3, -0.5, 0, -0.5, 0];
    const side = 3;
    const halfSide = 1;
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
