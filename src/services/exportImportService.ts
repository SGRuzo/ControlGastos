import type { Expense, Sheet, CsvMappingConfig } from '../types/expense';
import { parseAmountToCents, centsToDecimalString } from '../utils/money';

export class ExportImportService {
  /**
   * Exporta a formato CSV compatible con Excel/LibreOffice Calc (usando delimitador punto y coma y UTF-8 BOM).
   */
  public static exportToCsv(expenses: Expense[], sheetName?: string): void {
    const headers = [
      'ID',
      'Fecha',
      'Concepto',
      'Categoría',
      'Importe',
      'Método de Pago',
      'Estado',
      'Etiquetas',
      'Notas',
      'Factura / Ref',
      'Deducible',
      'Recurrente'
    ];

    const rows = expenses.map(e => [
      `"${e.id}"`,
      `"${e.date}"`,
      `"${(e.concept || '').replace(/"/g, '""')}"`,
      `"${(e.category || '').replace(/"/g, '""')}"`,
      `"${centsToDecimalString(e.amountCents).replace('.', ',')}"`, // Formato numérico estándar europeo
      `"${e.paymentMethod}"`,
      `"${e.status}"`,
      `"${(e.tags || []).join(', ')}"`,
      `"${(e.notes || '').replace(/"/g, '""')}"`,
      `"${(e.invoiceRef || '').replace(/"/g, '""')}"`,
      e.isDeductible ? 'Sí' : 'No',
      e.isRecurring ? 'Sí' : 'No'
    ]);

    const csvContent = '\uFEFF' + [headers.join(';'), ...rows.map(r => r.join(';'))].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const filename = `gastos_${(sheetName || 'general').toLowerCase().replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}.csv`;
    
    this.downloadBlob(blob, filename);
  }

  /**
   * Exporta todo el estado de la base de datos a un archivo JSON de respaldo.
   */
  public static exportBackupJson(sheets: Sheet[], expenses: Expense[]): void {
    const payload = {
      app: 'ControlGastos',
      version: '1.0.0',
      exportedAt: new Date().toISOString(),
      sheets,
      expenses,
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8;' });
    const filename = `copia_seguridad_gastos_${new Date().toISOString().slice(0, 10)}.json`;
    this.downloadBlob(blob, filename);
  }

  /**
   * Lee e interpreta el texto crudo de un archivo CSV detectando delimitadores habituales.
   */
  public static parseCsvRaw(csvText: string): { headers: string[]; rows: string[][] } {
    const cleanText = csvText.replace(/^\uFEFF/, '').trim();
    if (!cleanText) {
      return { headers: [], rows: [] };
    }

    const lines = cleanText.split(/\r\n|\n|\r/).filter(l => l.trim().length > 0);
    if (lines.length === 0) return { headers: [], rows: [] };

    // Determinar delimitador: coma, punto y coma o tabulador
    const firstLine = lines[0];
    let delimiter = ',';
    const semicolons = (firstLine.match(/;/g) || []).length;
    const commas = (firstLine.match(/,/g) || []).length;
    const tabs = (firstLine.match(/\t/g) || []).length;

    if (semicolons > commas && semicolons > tabs) delimiter = ';';
    else if (tabs > commas && tabs > semicolons) delimiter = '\t';

    const parseLine = (line: string): string[] => {
      const result: string[] = [];
      let current = '';
      let inQuotes = false;

      for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"') {
          if (inQuotes && line[i + 1] === '"') {
            current += '"';
            i++;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (char === delimiter && !inQuotes) {
          result.push(current.trim());
          current = '';
        } else {
          current += char;
        }
      }
      result.push(current.trim());
      return result;
    };

    const headers = parseLine(lines[0]);
    const rows = lines.slice(1).map(parseLine);

    return { headers, rows };
  }

  /**
   * Convierte filas de un archivo CSV mapeado en objetos Expense completos.
   */
  public static convertCsvRowsToExpenses(
    rows: string[][],
    headers: string[],
    config: CsvMappingConfig,
    targetSheetId: string
  ): { expenses: Expense[]; skipped: number } {
    const dateIdx = headers.indexOf(config.dateCol);
    const conceptIdx = headers.indexOf(config.conceptCol);
    const catIdx = headers.indexOf(config.categoryCol);
    const amountIdx = headers.indexOf(config.amountCol);
    const paymentMethodIdx = config.paymentMethodCol ? headers.indexOf(config.paymentMethodCol) : -1;
    const statusIdx = config.statusCol ? headers.indexOf(config.statusCol) : -1;

    const result: Expense[] = [];
    let skipped = 0;

    for (const row of rows) {
      const rawDate = row[dateIdx] || '';
      const rawConcept = row[conceptIdx] || '';
      const rawCat = row[catIdx] || 'General';
      const rawAmount = row[amountIdx] || '';

      if (!rawConcept.trim() || !rawAmount.trim()) {
        skipped++;
        continue;
      }

      // Normalizar fecha a YYYY-MM-DD
      let normalizedDate = new Date().toISOString().slice(0, 10);
      if (rawDate) {
        if (config.dateFormat === 'DD/MM/YYYY') {
          const parts = rawDate.split(/[-/.]/);
          if (parts.length === 3) {
            const day = parts[0].padStart(2, '0');
            const month = parts[1].padStart(2, '0');
            const year = parts[2].length === 2 ? `20${parts[2]}` : parts[2];
            normalizedDate = `${year}-${month}-${day}`;
          }
        } else if (config.dateFormat === 'MM/DD/YYYY') {
          const parts = rawDate.split(/[-/.]/);
          if (parts.length === 3) {
            const month = parts[0].padStart(2, '0');
            const day = parts[1].padStart(2, '0');
            const year = parts[2].length === 2 ? `20${parts[2]}` : parts[2];
            normalizedDate = `${year}-${month}-${day}`;
          }
        } else {
          // YYYY-MM-DD o directo
          if (/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
            normalizedDate = rawDate;
          }
        }
      }

      const cents = parseAmountToCents(rawAmount, config.decimalSeparator);

      const expense: Expense = {
        id: 'exp-' + Math.random().toString(36).substring(2, 9) + '-' + Date.now().toString(36),
        sheetId: targetSheetId,
        date: normalizedDate,
        concept: rawConcept.trim(),
        category: rawCat.trim() || 'General',
        amountCents: Math.abs(cents),
        paymentMethod: (paymentMethodIdx !== -1 && row[paymentMethodIdx]) ? (row[paymentMethodIdx].toLowerCase() as any) : 'tarjeta',
        status: (statusIdx !== -1 && row[statusIdx]) ? (row[statusIdx].toLowerCase() as any) : 'liquidado',
        tags: [],
        isDeductible: false,
        isRecurring: false,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      result.push(expense);
    }

    return { expenses: result, skipped };
  }

  private static downloadBlob(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }
}
