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

    // 1. Extraer Comercio
    let merchant = 'Comercio no identificado';
    const ignoreMerchantKeywords = ['bienvenid', 'bienven', 'gracias', 'ticket', 'factura', 'simplificada', 'cif', 'nif', 's.l', 's.a', 'calle', 'avda', 'poligono'];

    for (let i = 0; i < Math.min(8, lines.length); i++) {
      let cleanLine = lines[i].replace(/^[^a-zA-Z0-9]+/, '').replace(/[*\-#]/g, '').trim();
      let cleanLower = cleanLine.toLowerCase();

      if (ignoreMerchantKeywords.some(kw => cleanLower.includes(kw))) continue;
      if (/^[\d\W]+$/.test(cleanLine)) continue;

      if (cleanLine.length >= 3) {
        merchant = cleanLine;
        if (merchant.includes('-')) {
          merchant = merchant.split('-')[0].trim();
        }
        break;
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
    } else if (/transferencia/i.test(fullTextLower)) {
      paymentMethod = 'transferencia';
    }

    // 4. Extraer Total (Con reparador de números sin coma)
    let totalCents = 0;
    for (let i = lines.length - 1; i >= 0; i--) {
      const lineLower = lines[i].toLowerCase();
      if (/(subtotal|base|iva|ahorro|art\.|articulos|cambio|entregado)/i.test(lineLower)) continue;

      if (/(^|\s)(total|tot|importe)(\s|$|\:|\/)/i.test(lineLower) && !/total\s*art/i.test(lineLower)) {
        // Busca números con coma, o números de 3-4 dígitos sin coma (ej: 6046)
        const numbers = lines[i].match(/\d+[.,]\d{2}|\b\d{3,4}\b/g);
        if (numbers && numbers.length > 0) {
          totalCents = this.parsePriceString(numbers[numbers.length - 1]);
          break;
        }
      }
    }

    // Fallback
    if (totalCents === 0) {
      let maxAmount = 0;
      lines.forEach(line => {
        if (/\b\d{5,}\b/.test(line)) return; // Ignorar códigos postales
        const numbers = line.match(/\d+[.,]\d{2}|\b\d{3,4}\b/g);
        if (numbers) {
          numbers.forEach(n => {
            const cents = this.parsePriceString(n);
            // Filtro de seguridad: un ticket normal no pasa de 1000€ (100000 céntimos)
            if (cents > maxAmount && cents < 100000) maxAmount = cents;
          });
        }
      });
      totalCents = maxAmount;
    }

    // 5. Extraer IVA
    let taxableBaseCents = undefined;
    let taxAmountCents = undefined;
    let taxRatePercent = undefined;

    let sumBase = 0;
    let sumTax = 0;
    let foundTaxTable = false;

    for (const line of lines) {
      const matchTable = line.match(/(\d+)[.,]\d{2}%\s+(\d*[.,]\d{2})\s+(\d*[.,]\d{2})/);
      const matchAlcampo = line.match(/IVA\s+(\d+)[.,]\d{2}\s+(\d*[.,]\d{2})\s+(\d*[.,]\d{2})/);
      const match = matchTable || matchAlcampo;

      if (match && line.toLowerCase().includes('iva')) {
        sumBase += this.parsePriceString(match[2]);
        sumTax += this.parsePriceString(match[3]);
        foundTaxTable = true;

        const currentPercent = parseInt(match[1]);
        if (!taxRatePercent || currentPercent > taxRatePercent) {
          taxRatePercent = currentPercent;
        }
      }
    }

    if (foundTaxTable) {
      taxableBaseCents = sumBase;
      taxAmountCents = sumTax;
    }

    // 6. Extraer Líneas de Producto
    const lineItems: ReceiptLineItem[] = [];
    const totalIndex = lines.findIndex(l => /(^|\s)(total|tot|suma|importe)(\s|$)/i.test(l));
    const productLines = totalIndex > 0 ? lines.slice(0, totalIndex) : lines;

    productLines.forEach((line, index) => {
      if (line.length < 4 || /\b\d{6,}\b/.test(line)) return; // Ignorar códigos de barras
      if (/(fecha|hora|ticket|factura|operacion|autoriz|comercio|cif|nif|tarjeta|efectivo|iva|base|cambio|tot|total|suma)/i.test(line)) return;

      // Reparar "2 75" (espacio en vez de coma) -> "2,75"
      let cleanedLine = line.replace(/(\d)\s+(\d{2})\s*([A-Z])?$/i, '$1,$2 $3');

      // Buscar precio al final: (Número con coma) O (Número de 3-4 dígitos sin coma)
      const priceMatch = cleanedLine.match(/(\d+[.,]\d{2}|\b\d{3,4}\b)\s*([A-Z])?$/i);

      if (priceMatch) {
        const amountCents = this.parsePriceString(priceMatch[1]);
        let description = cleanedLine.replace(priceMatch[0], '').trim();
        description = description.replace(/^\d+\s+/, '').replace(/[.,]$/, '').trim();

        if (amountCents > 0 && /[a-zA-Z]/.test(description) && description.length >= 3) {
           // Evitar que un producto sea más caro que el total (a menos que haya cantidad)
           if (totalCents > 0 && amountCents > totalCents && amountCents - totalCents > 500) return;

           lineItems.push({
             id: `line-${index}-${Date.now()}`,
             description: description.substring(0, 40),
             quantity: 1,
             amountCents: amountCents
           });
        }
      }
    });

    // 7. Categoría
    let suggestedCategory = 'General';
    for (const cat of CATEGORY_KEYWORDS) {
      if (cat.keywords.some(k => fullTextLower.includes(k) || merchant.toLowerCase().includes(k))) {
        suggestedCategory = cat.category;
        break;
      }
    }
    if (historySuggester && merchant !== 'Comercio no identificado') {
      const historyCat = historySuggester(merchant);
      if (historyCat) suggestedCategory = historyCat;
    }

    // 8. Discrepancias
    const linesSumCents = sumCents(lineItems.map(item => item.amountCents));
    let hasDiscrepancy = false;
    let discrepancyCents = 0;

    if (lineItems.length > 0 && totalCents > 0 && Math.abs(linesSumCents - totalCents) > 10) {
      hasDiscrepancy = true;
      discrepancyCents = totalCents - linesSumCents;
    }

    return {
      merchant,
      date,
      totalCents,
      paymentMethod,
      suggestedCategory,
      lineItems,
      taxableBaseCents,
      taxRatePercent,
      taxAmountCents,
      engineUsed,
      confidence,
      rawText,
      hasDiscrepancy,
      discrepancyCents,
    };
  }

  /**
   * Función mágica que repara los números rotos por el OCR (Tesseract).
   * Si Tesseract lee "275" en vez de "2,75" o "6046" en vez de "60,46",
   * esta función inserta la coma decimal en el lugar correcto.
   */
  private static parsePriceString(raw: string): number {
    let clean = raw.trim();

    // Si ya tiene coma o punto, lo dejamos pasar
    if (clean.includes(',') || clean.includes('.')) {
      return parseAmountToCents(clean);
    }

    // Si es un número de 3 o 4 dígitos (ej: "275" o "6046"),
    // asumimos que los últimos 2 dígitos son céntimos.
    if (/^\d{3,4}$/.test(clean)) {
      const decimalStr = clean.slice(0, -2) + '.' + clean.slice(-2);
      return parseAmountToCents(decimalStr);
    }

    // Si es un número de 1 o 2 dígitos (ej: "50"), lo interpretamos como euros enteros
    return parseAmountToCents(clean);
  }
}