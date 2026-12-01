import type { ParsedReceiptData, PaymentMethod, ReceiptLineItem } from '../types/expense';
import { parseAmountToCents, sumCents } from '../utils/money';

const CATEGORY_KEYWORDS: Array<{ category: string; keywords: string[] }> = [
  { category: 'Alimentación', keywords: ['mercadona', 'carrefour', 'lidl', 'aldi', 'dia', 'alcampo', 'eroski', 'supermercado', 'panaderia', 'fruteria', 'carniceria', 'consum', 'hipercor', 'baguette', 'leche', 'aceite'] },
  { category: 'Transporte', keywords: ['repsol', 'cepsa', 'bp', 'shell', 'galp', 'gasolina', 'diesel', 'carburante', 'estacion de servicio', 'lavado'] },
  { category: 'Mascotas', keywords: ['kiwoko', 'pienso', 'mascota', 'perro', 'gato', 'shampoo'] },
  { category: 'Bricolaje/Hogar', keywords: ['leroy merlin', 'bricomart', 'ferreteria', 'pintura', 'taladro'] },
  { category: 'Restauración', keywords: ['restaurante', 'cafeteria', 'bar', 'rodilla', 'starbucks', 'menu', 'cafe', 'bocadillo', 'combo'] },
  { category: 'Salud/Belleza', keywords: ['farmacia', 'perfumeria', 'primor', 'sephora', 'crema', 'colonía'] },
];

export class ReceiptParser {
  public static parse(
    rawText: string,
    engineUsed: 'local-tesseract' | 'external-provider',
    confidence?: number,
    historySuggester?: (concept: string) => string | null
  ): ParsedReceiptData {
    const lines = rawText.split('\n').map(l => l.trim()).filter(l => l.length > 0);
    const fullTextLower = rawText.toLowerCase();

    // 1. Extraer Comercio (Buscando palabras clave conocidas primero)
    let merchant = 'Comercio no identificado';

    // Primero, intentamos buscar un supermercado o tienda conocida en todo el texto
    for (const cat of CATEGORY_KEYWORDS) {
      for (const kw of cat.keywords) {
        if (fullTextLower.includes(kw)) {
           merchant = kw.charAt(0).toUpperCase() + kw.slice(1); // Capitalizar (Ej: Alcampo)
           break;
        }
      }
      if (merchant !== 'Comercio no identificado') break;
    }

    // Si no encontramos una tienda conocida, usamos la heurística de las primeras líneas
    if (merchant === 'Comercio no identificado') {
      const ignoreMerchantKeywords = ['bienvenid', 'bienven', 'gracias', 'ticket', 'factura', 'simplificada', 'cif', 'nif', 's.l', 's.a', 'calle', 'avda', 'poligono', 'telde', 'recuperada', 'transaccion'];
      for (let i = 0; i < Math.min(8, lines.length); i++) {
        let cleanLine = lines[i].replace(/^[^a-zA-Z0-9]+/, '').replace(/[*\-#]/g, '').trim();
        let cleanLower = cleanLine.toLowerCase();

        if (ignoreMerchantKeywords.some(kw => cleanLower.includes(kw))) continue;
        if (/^[\d\W]+$/.test(cleanLine)) continue;

        if (cleanLine.length >= 3) {
          merchant = cleanLine;
          if (merchant.includes('-')) merchant = merchant.split('-')[0].trim();
          merchant = merchant.replace(/\b\d+\b/g, '').trim();
          break;
        }
      }
    }

    // 2. Extraer Fecha
    let date = new Date().toISOString().slice(0, 10);
    const dateRegex = /(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{2,4})/;
    for (const line of lines) {
      const match = line.match(dateRegex);
      if (match) {
        let [_, p1, p2, p3] = match;
        let day = p1, month = p2, year = p3;
        if (year.length === 2) year = `20${year}`;
        if (parseInt(day) > 12) {
          // Es DD/MM
        } else if (parseInt(month) > 12) {
          [day, month] = [month, day];
        }
        date = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
        break;
      }
    }

    // 3. Extraer Método de Pago
    let paymentMethod: PaymentMethod = 'tarjeta';
    if (/(tarjeta|visa|mastercard|contactless|debito|credito)/i.test(fullTextLower)) {
      paymentMethod = 'tarjeta';
    } else if (/(efectivo|metalico)/i.test(fullTextLower)) {
      paymentMethod = 'efectivo';
    }

    // 4. Extraer Total
    let totalCents = 0;
    for (let i = lines.length - 1; i >= 0; i--) {
      const lineLower = lines[i].toLowerCase();
      if (/(subtotal|base|iva|ahorro|art\.|articulos|cambio|entregado|exen)/i.test(lineLower)) continue;

      if (/(^|\s)(total|tot|importe)(\s|$|\:|\/)/i.test(lineLower) && !/total\s*art/i.test(lineLower)) {
        const numbers = lines[i].match(/\d+[.,\s]?\d*/g);
        if (numbers && numbers.length > 0) {
          totalCents = this.parsePriceString(numbers[numbers.length - 1]);
          break;
        }
      }
    }

    // 5. Extraer Líneas de Producto
    const lineItems: ReceiptLineItem[] = [];
    const totalIndex = lines.findIndex(l => /(^|\s)(total|tot|suma|importe)(\s|$)/i.test(l));
    const productLines = totalIndex > 0 ? lines.slice(0, totalIndex) : lines;

    productLines.forEach((line, index) => {
      // Ignorar códigos de barras, textos de promociones y palabras prohibidas
      if (line.length < 4 || /\b\d{6,}\b/.test(line)) return;
      if (/(fecha|hora|ticket|factura|operacion|autoriz|comercio|cif|nif|tarjeta|efectivo|iva|base|cambio|tot|total|suma|monix|planeta|club|descuento|recuperada|transaccion)/i.test(line)) return;

      // Ignorar si la línea contiene el nombre del comercio
      if (merchant !== 'Comercio no identificado' && line.toLowerCase().includes(merchant.toLowerCase().split(' ')[0])) return;

      // Buscar el precio al final (con o sin coma, con o sin espacios)
      const priceMatch = line.match(/(\d+[.,\s]?\d*)\s*([A-Z])?$/i);

      if (priceMatch) {
        const amountCents = this.parsePriceString(priceMatch[1]);
        let description = line.replace(priceMatch[0], '').trim();
        description = description.replace(/^\d+\s*/, '').replace(/[.,]$/, '').trim();

        // Validaciones estrictas de producto
        if (amountCents > 0 && /[a-zA-Z]/.test(description) && description.length >= 3) {
           lineItems.push({
             id: `line-${index}-${Date.now()}`,
             description: description.substring(0, 40),
             quantity: 1,
             amountCents: amountCents
           });
        }
      }
    });

    // REGLA DE SEGURIDAD: Si el OCR local ha metido basura y la suma es mayor al total, limpiamos
    const linesSumCents = sumCents(lineItems.map(item => item.amountCents));
    if (totalCents > 0 && linesSumCents > totalCents * 1.5) {
      lineItems.length = 0; // Vaciamos la lista si la suma es absurda
    }

    // 6. Categoría
    let suggestedCategory = 'General';
    for (const cat of CATEGORY_KEYWORDS) {
      if (cat.keywords.some(k => fullTextLower.includes(k) || merchant.toLowerCase().includes(k))) {
        suggestedCategory = cat.category;
        break;
      }
    }

    // 7. Discrepancias
    const finalLinesSumCents = sumCents(lineItems.map(item => item.amountCents));
    let hasDiscrepancy = false;
    let discrepancyCents = 0;

    if (lineItems.length > 0 && totalCents > 0 && Math.abs(finalLinesSumCents - totalCents) > 10) {
      hasDiscrepancy = true;
      discrepancyCents = totalCents - finalLinesSumCents;
    }

    return {
      merchant,
      date,
      totalCents,
      paymentMethod,
      suggestedCategory,
      lineItems,
      taxableBaseCents: undefined,
      taxRatePercent: undefined,
      taxAmountCents: undefined,
      engineUsed,
      confidence,
      rawText,
      hasDiscrepancy,
      discrepancyCents,
    };
  }

  private static parsePriceString(raw: string): number {
    let clean = raw.replace(/\D/g, '');
    if (!clean) return 0;

    if (clean.length > 2) {
      return parseInt(clean, 10);
    } else if (clean.length === 2) {
      if (clean.startsWith('0')) return parseInt(clean, 10); // "05" -> 5 cents
      return parseInt(clean, 10) * 100;
    } else {
      return parseInt(clean, 10) * 100;
    }
  }
}