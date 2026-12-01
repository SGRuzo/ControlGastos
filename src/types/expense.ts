/**
 * Tipos principales para el dominio de Control de Gastos
 * Principio financiero: los importes monetarios se manejan internamente
 * en céntimos (números enteros) para evitar fallos de precisión en punto flotante.
 */

export type PaymentMethod = 'tarjeta' | 'efectivo' | 'transferencia' | 'domiciliacion' | 'otro';
export type ExpenseStatus = 'liquidado' | 'pendiente' | 'programado';

export interface ReceiptLineItem {
  id: string;
  description: string;
  quantity: number;
  amountCents: number;
}

export interface TaxBreakdown {
  taxableBaseCents?: number;
  taxRatePercent?: number;
  taxAmountCents?: number;
  detectedTotalCents?: number;
  linesSumCents?: number;
  hasDiscrepancy?: boolean;
  discrepancyCents?: number;
}

export interface Expense {
  id: string;
  sheetId: string;
  date: string; // ISO formato YYYY-MM-DD
  concept: string;
  category: string;
  amountCents: number; // Ej: 15.50 EUR -> 1550 céntimos
  paymentMethod: PaymentMethod;
  status: ExpenseStatus;
  tags: string[];
  notes?: string;
  invoiceRef?: string;
  isDeductible: boolean;
  isRecurring: boolean;
  receiptImageId?: string;
  receiptFileName?: string;
  receiptLineItems?: ReceiptLineItem[];
  taxSummary?: TaxBreakdown;
  createdAt: number;
  updatedAt: number;
}

export interface Sheet {
  id: string;
  name: string;
  description?: string;
  createdAt: number;
  order: number;
}

export interface ExternalOcrConfig {
  enabled: boolean;
  endpointUrl: string;
  apiKey: string;
  modelName: string;
}

export interface LocalStorageMetadata {
  isLocalFirst: boolean;
  storageType: 'indexeddb' | 'localstorage' | 'tauri-fs';
  storagePath: string;
  lastBackupDate: string | null;
  totalRecords: number;
  externalOcr?: ExternalOcrConfig;
}

export interface ExpenseFilter {
  search: string;
  category: string;
  status: string;
  paymentMethod: string;
  dateFrom: string;
  dateTo: string;
  minAmountCents?: number;
  maxAmountCents?: number;
}

export interface CsvMappingConfig {
  dateCol: string;
  conceptCol: string;
  categoryCol: string;
  amountCol: string;
  paymentMethodCol?: string;
  statusCol?: string;
  dateFormat: 'YYYY-MM-DD' | 'DD/MM/YYYY' | 'MM/DD/YYYY';
  decimalSeparator: ',' | '.';
}

export interface UndoAction {
  type: 'delete' | 'create' | 'update';
  expenses: Expense[];
  sheetId: string;
  description: string;
}

export interface StoredReceiptImage {
  id: string;
  dataUrl: string;
  fileName: string;
  mimeType: string;
  createdAt: number;
}

export interface ParsedReceiptData {
  merchant: string;
  date: string;
  suggestedCategory: string;
  paymentMethod: PaymentMethod;
  lineItems: ReceiptLineItem[];
  taxableBaseCents?: number;
  taxRatePercent?: number;
  taxAmountCents?: number;
  totalCents: number;
  rawText: string;
  engineUsed: 'local-tesseract' | 'external-provider';
  confidence?: number;
  hasDiscrepancy: boolean;
  discrepancyCents: number;
  discrepancyMessage?: string;
}

export interface PendingScannedReceipt {
  id: string;
  originalDataUrl: string;
  preprocessedDataUrl: string;
  fileName: string;
  mimeType: string;
  parsed: ParsedReceiptData;
}
