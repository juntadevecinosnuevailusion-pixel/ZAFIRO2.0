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

    if (options.rotateAngle && options.rotateAngle !== 0) {
      ctx.save();
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((options.rotateAngle * Math.PI) / 180);
      ctx.drawImage(img, srcX, srcY, srcWidth, srcHeight, -destWidth / 2, -destHeight / 2, destWidth, destHeight);
      ctx.restore();
    } else {
      ctx.drawImage(img, srcX, srcY, srcWidth, srcHeight, 0, 0, destWidth, destHeight);
    }

    // 2. Manipulación de píxeles
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;
    const len = data.length;

    const contrast = options.contrast ?? 1.25; // 1.25x para destacar texto negro sobre fondo blanco
    const brightness = options.brightness ?? 5; // ligero realce
    const factor = (259 * (contrast * 100 + 255)) / (255 * (259 - contrast * 100));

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
