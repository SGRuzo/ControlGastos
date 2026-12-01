export interface PreprocessedReceipt {
  originalDataUrl: string;
  preprocessedDataUrl: string;
  fileName: string;
  mimeType: string;
  embeddedPdfText?: string;
}

const MAX_DIMENSION = 2000;

/**
 * Carga y preprocesa un archivo de ticket (JPG, PNG, WEBP o PDF) para
 * mejorar la precisión del motor OCR local (escala de grises + aumento de contraste).
 */
export class ReceiptPreprocessor {
  public static isSupportedFile(file: File): boolean {
    const type = file.type.toLowerCase();
    const name = file.name.toLowerCase();
    return (
      type === 'image/jpeg' ||
      type === 'image/jpg' ||
      type === 'image/png' ||
      type === 'image/webp' ||
      type === 'application/pdf' ||
      name.endsWith('.jpg') ||
      name.endsWith('.jpeg') ||
      name.endsWith('.png') ||
      name.endsWith('.webp') ||
      name.endsWith('.pdf')
    );
  }

  public static async processFile(file: File): Promise<PreprocessedReceipt> {
    const isPdf =
      file.type.toLowerCase() === 'application/pdf' ||
      file.name.toLowerCase().endsWith('.pdf');

    if (isPdf) {
      return this.processPdf(file);
    }
    return this.processImageBlob(file, file.name, file.type || 'image/jpeg');
  }

  public static async processImageBlob(
    blob: Blob,
    fileName = 'captura_ticket.jpg',
    mimeType = 'image/jpeg'
  ): Promise<PreprocessedReceipt> {
    const dataUrl = await this.blobToDataUrl(blob);
    const img = await this.loadImage(dataUrl);

    const { width, height } = this.computeScaledSize(img.naturalWidth, img.naturalHeight);

    const originalCanvas = document.createElement('canvas');
    originalCanvas.width = width;
    originalCanvas.height = height;
    const origCtx = originalCanvas.getContext('2d');
    if (!origCtx) {
      throw new Error('No se pudo inicializar el lienzo gráfico del dispositivo.');
    }

    // Fondo blanco para PNG/WEBP con transparencia
    origCtx.fillStyle = '#ffffff';
    origCtx.fillRect(0, 0, width, height);
    origCtx.drawImage(img, 0, 0, width, height);

    const originalDataUrl = originalCanvas.toDataURL('image/jpeg', 0.88);
    const preprocessedDataUrl = this.applyGrayscaleAndContrast(originalCanvas);

    return {
      originalDataUrl,
      preprocessedDataUrl,
      fileName,
      mimeType,
    };
  }

  private static async processPdf(file: File): Promise<PreprocessedReceipt> {
    const pdfjsLib = await import('pdfjs-dist');
    pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf/pdf.worker.min.mjs';
    const arrayBuffer = await file.arrayBuffer();
    const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) });
    const pdf = await loadingTask.promise;

    const pagesToRender = Math.min(pdf.numPages, 2);
    const renderedCanvases: HTMLCanvasElement[] = [];
    const textChunks: string[] = [];

    for (let pageNum = 1; pageNum <= pagesToRender; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const viewport = page.getViewport({ scale: 2.0 });

      const canvas = document.createElement('canvas');
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('No se pudo preparar el lienzo para renderizar el documento PDF.');
      }

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({ canvas, canvasContext: ctx, viewport }).promise;
      renderedCanvases.push(canvas);

      // Extraer capa de texto nativa si el PDF es digital
      const textContent = await page.getTextContent();
      const linesMap = new Map<number, string[]>();
      for (const item of textContent.items) {
        if ('str' in item && item.str.trim()) {
          const yKey = Math.round(('transform' in item ? item.transform[5] : 0) / 5) * 5;
          const existing = linesMap.get(yKey) ?? [];
          existing.push(item.str);
          linesMap.set(yKey, existing);
        }
      }
      const sortedYs = Array.from(linesMap.keys()).sort((a, b) => b - a);
      for (const y of sortedYs) {
        textChunks.push((linesMap.get(y) ?? []).join(' ').trim());
      }
    }

    // Combinar páginas verticalmente si hay más de una
    const totalHeight = renderedCanvases.reduce((acc, c) => acc + c.height, 0);
    const maxWidth = Math.max(...renderedCanvases.map((c) => c.width));
    const combinedCanvas = document.createElement('canvas');
    combinedCanvas.width = maxWidth;
    combinedCanvas.height = totalHeight;
    const combinedCtx = combinedCanvas.getContext('2d');
    if (!combinedCtx) {
      throw new Error('No se pudo componer la vista previa del PDF.');
    }

    combinedCtx.fillStyle = '#ffffff';
    combinedCtx.fillRect(0, 0, combinedCanvas.width, combinedCanvas.height);

    let offsetY = 0;
    for (const c of renderedCanvases) {
      combinedCtx.drawImage(c, 0, offsetY);
      offsetY += c.height;
    }

    const originalDataUrl = combinedCanvas.toDataURL('image/jpeg', 0.88);
    const preprocessedDataUrl = this.applyGrayscaleAndContrast(combinedCanvas);
    const embeddedPdfText = textChunks.join('\n').trim();

    return {
      originalDataUrl,
      preprocessedDataUrl,
      fileName: file.name,
      mimeType: 'application/pdf',
      embeddedPdfText: embeddedPdfText.length > 20 ? embeddedPdfText : undefined,
    };
  }

  /**
   * Convierte a escala de grises luminosa y estira el contraste para mejorar la lectura
   * de tickets térmicos con tinta tenue o fondos sombreados.
   */
  private static applyGrayscaleAndContrast(sourceCanvas: HTMLCanvasElement): string {
    const canvas = document.createElement('canvas');
    canvas.width = sourceCanvas.width;
    canvas.height = sourceCanvas.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return sourceCanvas.toDataURL('image/png');

    ctx.drawImage(sourceCanvas, 0, 0);
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;

    // Primera pasada: escala de grises y detección de percentiles aproximados
    const grays = new Uint8Array(data.length / 4);
    let minVal = 255;
    let maxVal = 0;

    for (let i = 0, p = 0; i < data.length; i += 4, p++) {
      const lum = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
      grays[p] = lum;
      if (lum < minVal) minVal = lum;
      if (lum > maxVal) maxVal = lum;
    }

    const range = Math.max(1, maxVal - minVal);
    const contrastFactor = 1.45;

    // Segunda pasada: normalización de rango dinámico + contraste alrededor del punto medio
    for (let i = 0, p = 0; i < data.length; i += 4, p++) {
      const normalized = ((grays[p] - minVal) / range) * 255;
      const contrasted = Math.min(255, Math.max(0, (normalized - 128) * contrastFactor + 128));
      data[i] = contrasted;
      data[i + 1] = contrasted;
      data[i + 2] = contrasted;
      data[i + 3] = 255;
    }

    ctx.putImageData(imageData, 0, 0);
    return canvas.toDataURL('image/png');
  }

  private static computeScaledSize(w: number, h: number): { width: number; height: number } {
    if (w <= MAX_DIMENSION && h <= MAX_DIMENSION) {
      return { width: w, height: h };
    }
    const ratio = Math.min(MAX_DIMENSION / w, MAX_DIMENSION / h);
    return {
      width: Math.round(w * ratio),
      height: Math.round(h * ratio),
    };
  }

  private static blobToDataUrl(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado.'));
      reader.readAsDataURL(blob);
    });
  }

  private static loadImage(src: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('No se pudo cargar la imagen del ticket.'));
      img.src = src;
    });
  }
}
