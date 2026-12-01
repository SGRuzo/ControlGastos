import type { ExternalOcrConfig, ParsedReceiptData, PaymentMethod, ReceiptLineItem } from '../types/expense';
import type { PreprocessedReceipt } from './receiptPreprocessor';
import { ReceiptParser } from './receiptParser';
import { sumCents } from '../utils/money';

export interface OcrProgressCallback {
  (progressPercent: number, statusText: string): void;
}

/**
 * Orquestador de reconocimiento óptico de caracteres (OCR).
 * Prioriza el motor local Tesseract.js en Modo Local-First.
 */
export class OcrService {
  public static async processReceipt(
    preprocessed: PreprocessedReceipt,
    options: {
      isLocalFirst: boolean;
      externalOcr?: ExternalOcrConfig;
      historySuggester?: (concept: string) => string | null;
      onProgress?: OcrProgressCallback;
    }
  ): Promise<ParsedReceiptData> {
    const { isLocalFirst, externalOcr, historySuggester, onProgress } = options;

    // 1. Si el PDF ya contiene capa de texto digital nativa, evitar OCR innecesario
    if (preprocessed.embeddedPdfText) {
      onProgress?.(90, 'Extrayendo datos estructurados del documento PDF...');
      const parsed = ReceiptParser.parse(
        preprocessed.embeddedPdfText,
        'local-tesseract',
        99,
        historySuggester
      );
      onProgress?.(100, 'Lectura completada.');
      return parsed;
    }

    // 2. Si Modo Local-First está desactivado y hay proveedor externo habilitado, intentar extracción externa
    if (!isLocalFirst && externalOcr?.enabled && externalOcr.endpointUrl.trim()) {
      try {
        onProgress?.(35, 'Consultando proveedor externo configurado...');
        const externalResult = await this.runExternalOcr(
          preprocessed.originalDataUrl,
          externalOcr,
          historySuggester
        );
        onProgress?.(100, 'Extracción externa completada.');
        return externalResult;
      } catch {
        // Respaldo transparente al motor local si falla la conexión o el proveedor
        onProgress?.(40, 'Proveedor externo no disponible; continuando con motor OCR local...');
      }
    }

    // 3. Motor OCR 100% local (Tesseract.js con worker y WASM locales)
    return this.runLocalTesseract(preprocessed.preprocessedDataUrl, historySuggester, onProgress);
  }

  private static async runLocalTesseract(
    imageDataUrl: string,
    historySuggester?: (concept: string) => string | null,
    onProgress?: OcrProgressCallback
  ): Promise<ParsedReceiptData> {
    onProgress?.(10, 'Inicializando motor OCR local...');

    let worker: Awaited<ReturnType<typeof import('tesseract.js').createWorker>> | null = null;
    try {
      const { createWorker } = await import('tesseract.js');
      worker = await createWorker('spa', 1, {
        workerPath: '/tesseract/worker.min.js',
        corePath: '/tesseract',
        langPath: '/tesseract',
        gzip: true,
        cacheMethod: 'write',
        logger: (m) => {
          if (m.status === 'recognizing text') {
            const pct = Math.min(95, Math.max(25, Math.round(25 + m.progress * 70)));
            onProgress?.(pct, 'Reconociendo texto del ticket...');
          } else if (m.status === 'loading language traineddata') {
            onProgress?.(20, 'Cargando diccionario de idioma local...');
          }
        },
      });

      const result = await worker.recognize(imageDataUrl);
      const rawText = result.data.text || '';
      const confidence = Math.round(result.data.confidence || 0);

      onProgress?.(98, 'Analizando importes, fechas e impuestos...');
      const parsed = ReceiptParser.parse(rawText, 'local-tesseract', confidence, historySuggester);
      onProgress?.(100, 'Lectura completada.');
      return parsed;
    } catch {
      throw new Error(
        'No se pudo completar el reconocimiento automático en este intento. Tus datos actuales siguen intactos. ' +
        'Si estás sin conexión y es la primera vez que usas el escáner, puedes introducir los datos manualmente viendo la imagen al lado.'
      );
    } finally {
      if (worker) {
        try {
          await worker.terminate();
        } catch {
          // Ignorar error al cerrar el worker
        }
      }
    }
  }


  private static async runExternalOcr(
    originalDataUrl: string,
    config: ExternalOcrConfig,
    historySuggester?: (concept: string) => string | null
  ): Promise<ParsedReceiptData> {
    // PROMPT PROFESIONAL Y ULTRA-ESPECÍFICO
    const promptText = `
      Eres un experto auditor contable. Analiza la imagen de este ticket de compra o factura simplificada.
      Tu objetivo es extraer los datos con precisión milimétrica, IGNORANDO la publicidad, los textos legales, los códigos de barras y los números de transacciones recuperadas.

      Devuelve ÚNICAMENTE un objeto JSON válido (sin markdown, sin texto extra) con esta estructura exacta:
      {
        "merchant": "Nombre de la tienda (ej. Alcampo, Repsol, Mercadona)",
        "date": "Fecha en formato YYYY-MM-DD",
        "totalCents": 1234 (El importe total FINAL en céntimos, ej. 12.34€ -> 1234),
        "paymentMethod": "efectivo" | "tarjeta" | "transferencia" | "otro",
        "suggestedCategory": "Alimentación" | "Transporte" | "Restauración" | "Hogar" | "Salud" | "General",
        "taxableBaseCents": 1000 (Base imponible total en céntimos, o null si no se ve),
        "taxRatePercent": 21 (Porcentaje de IVA principal, o null),
        "taxAmountCents": 234 (Cuota de IVA total en céntimos, o null),
        "lineItems": [
          { "description": "Nombre del producto (limpio, sin códigos)", "quantity": 1, "amountCents": 500 }
        ]
      }

      REGLAS ESTRICTAS:
      1. Si un producto está repetido, agrúpalos sumando la cantidad (ej. si hay dos líneas de "MOUSSE C/PROTEIN 1,32", devuelve una línea con quantity: 2, amountCents: 264).
      2. Ignora textos que no sean productos reales (ej. "PLANET MONIX", "CLUB ALCAMPO", "TARJETA", "CAMBIO", "NÚM. TOTAL ART").
      3. Si un producto tiene un descuento o promoción, resta el descuento al precio del producto o ignóralo si el total ya lo refleja.
      4. Si el ticket es oscuro o difícil de leer, haz tu mejor esfuerzo matemático para que la suma de los lineItems cuadre con el totalCents.
    `;

    const response = await fetch(config.endpointUrl.trim(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(config.apiKey ? { Authorization: `Bearer ${config.apiKey.trim()}` } : {}),
      },
      body: JSON.stringify({
        model: config.modelName || 'gpt-4o-mini',
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: promptText },
              { type: 'image_url', image_url: { url: originalDataUrl } },
            ],
          },
        ],
        response_format: { type: "json_object" },
        max_tokens: 1500,
      }),
    });

    if (!response.ok) {
      throw new Error('El proveedor externo no respondió correctamente.');
    }

    const json = await response.json();
    const content = json?.choices?.[0]?.message?.content;

    if (typeof content !== 'string' || !content.trim()) {
      throw new Error('El proveedor externo no devolvió datos.');
    }

    try {
      const parsedJson: Record<string, unknown> = JSON.parse(content);
      const lineItems: ReceiptLineItem[] = Array.isArray(parsedJson.lineItems)
        ? parsedJson.lineItems.flatMap((item: unknown, idx: number) => {
            if (!item || typeof item !== 'object') return [];
            const line = item as Record<string, unknown>;
            return [{
              id: `line-ai-${idx}-${Date.now()}`,
              description: typeof line.description === 'string' ? line.description : 'Producto',
              quantity: typeof line.quantity === 'number' && line.quantity > 0 ? line.quantity : 1,
              amountCents: typeof line.amountCents === 'number' && Number.isFinite(line.amountCents)
                ? Math.round(line.amountCents)
                : 0,
            }];
          })
        : [];
      const totalCents = typeof parsedJson.totalCents === 'number' && Number.isFinite(parsedJson.totalCents)
        ? Math.round(parsedJson.totalCents)
        : 0;
      const taxableBaseCents = typeof parsedJson.taxableBaseCents === 'number'
        ? Math.round(parsedJson.taxableBaseCents)
        : undefined;
      const taxAmountCents = typeof parsedJson.taxAmountCents === 'number'
        ? Math.round(parsedJson.taxAmountCents)
        : undefined;
      const linesSumCents = sumCents(lineItems.map((item) => item.amountCents));
      const lineDiscrepancy = lineItems.length > 0 && totalCents > 0 && Math.abs(linesSumCents - totalCents) > 2;
      const taxDiscrepancy = taxableBaseCents !== undefined &&
        taxAmountCents !== undefined &&
        totalCents > 0 &&
        Math.abs(taxableBaseCents + taxAmountCents - totalCents) > 2;
      const rawPaymentMethod = parsedJson.paymentMethod;
      const paymentMethod: PaymentMethod =
        rawPaymentMethod === 'efectivo' ||
        rawPaymentMethod === 'transferencia' ||
        rawPaymentMethod === 'domiciliacion' ||
        rawPaymentMethod === 'otro'
          ? rawPaymentMethod
          : 'tarjeta';
      const discrepancyCents = lineDiscrepancy
        ? totalCents - linesSumCents
        : taxDiscrepancy
          ? totalCents - (taxableBaseCents ?? 0) - (taxAmountCents ?? 0)
          : 0;
      const merchant = typeof parsedJson.merchant === 'string'
        ? parsedJson.merchant
        : 'Comercio no identificado';
      const detectedCategory = typeof parsedJson.suggestedCategory === 'string'
        ? parsedJson.suggestedCategory
        : 'General';
      const suggestedCategory = detectedCategory === 'General' && historySuggester
        ? historySuggester(merchant) || detectedCategory
        : detectedCategory;

      // Mapear el JSON de la IA a nuestro tipo ParsedReceiptData
      return {
        merchant,
        date: typeof parsedJson.date === 'string' ? parsedJson.date : new Date().toISOString().slice(0, 10),
        totalCents,
        paymentMethod,
        suggestedCategory,
        taxableBaseCents,
        taxRatePercent: typeof parsedJson.taxRatePercent === 'number' ? parsedJson.taxRatePercent : undefined,
        taxAmountCents,
        lineItems,
        engineUsed: 'external-provider',
        confidence: 99, // Confianza alta porque usamos LLM
        rawText: content, // Guardamos el JSON crudo como referencia
        hasDiscrepancy: lineDiscrepancy || taxDiscrepancy,
        discrepancyCents,
      };
    } catch {
      throw new Error('El proveedor externo devolvió un formato inválido.');
    }
  }
}
