import type { Expense, Sheet, LocalStorageMetadata, ExternalOcrConfig } from '../types/expense';

const STORAGE_KEYS = {
  SHEETS: 'cg_sheets_v1',
  EXPENSES: 'cg_expenses_v1',
  ACTIVE_SHEET: 'cg_active_sheet_v1',
  METADATA: 'cg_metadata_v1',
};

const DEFAULT_SHEETS: Sheet[] = [
  { id: 'sheet-nov-2026', name: 'Noviembre 2026', description: 'Gastos generales del mes actual', createdAt: Date.now() - 2592000000, order: 0 },
  { id: 'sheet-dic-2026', name: 'Diciembre 2026', description: 'Previsión de cierre de año', createdAt: Date.now(), order: 1 },
  { id: 'sheet-proy-casa', name: 'Reforma y Hogar', description: 'Presupuesto de mejoras de vivienda', createdAt: Date.now() - 1000000000, order: 2 },
];

const DEFAULT_EXPENSES: Expense[] = [
  {
    id: 'exp-1',
    sheetId: 'sheet-nov-2026',
    type: 'expense',
    date: '2026-11-02',
    concept: 'Supermercado Mercadona Compra Semanal',
    category: 'Alimentación',
    amountCents: 8420,
    paymentMethod: 'tarjeta',
    status: 'liquidado',
    tags: ['hogar', 'comida'],
    notes: 'Incluye productos de limpieza',
    invoiceRef: 'FAC-2026-891',
    isDeductible: false,
    isRecurring: true,
    createdAt: Date.now() - 2000000,
    updatedAt: Date.now() - 2000000,
  },
  {
    id: 'exp-2',
    sheetId: 'sheet-nov-2026',
    type: 'expense',
    date: '2026-11-05',
    concept: 'Suscripción Fibra y Móvil Digi',
    category: 'Suministros',
    amountCents: 3000,
    paymentMethod: 'domiciliacion',
    status: 'liquidado',
    tags: ['servicios', 'fijo'],
    notes: 'Tarifa mensual fija',
    invoiceRef: 'DIGI-11-2026',
    isDeductible: true,
    isRecurring: true,
    createdAt: Date.now() - 1800000,
    updatedAt: Date.now() - 1800000,
  },
  {
    id: 'exp-3',
    sheetId: 'sheet-nov-2026',
    type: 'expense',
    date: '2026-11-10',
    concept: 'Gasolina Repsol Estación Central',
    category: 'Transporte',
    amountCents: 6540,
    paymentMethod: 'tarjeta',
    status: 'liquidado',
    tags: ['vehiculo', 'desplazamiento'],
    notes: 'Depósito lleno para viaje de trabajo',
    invoiceRef: 'REP-7721',
    isDeductible: true,
    isRecurring: false,
    createdAt: Date.now() - 1200000,
    updatedAt: Date.now() - 1200000,
  },
  {
    id: 'exp-4',
    sheetId: 'sheet-nov-2026',
    type: 'expense',
    date: '2026-11-15',
    concept: 'Farmacia Medicamentos y Vitaminas',
    category: 'Salud',
    amountCents: 2480,
    paymentMethod: 'tarjeta',
    status: 'liquidado',
    tags: ['farmacia', 'salud'],
    notes: 'Tratamiento de temporada',
    isDeductible: false,
    isRecurring: false,
    createdAt: Date.now() - 900000,
    updatedAt: Date.now() - 900000,
  },
  {
    id: 'exp-5',
    sheetId: 'sheet-nov-2026',
    type: 'expense',
    date: '2026-11-25',
    concept: 'Cena Restaurante La Terraza',
    category: 'Ocio y Restauración',
    amountCents: 5200,
    paymentMethod: 'tarjeta',
    status: 'liquidado',
    tags: ['social'],
    notes: 'Comida familiar fin de semana',
    isDeductible: false,
    isRecurring: false,
    createdAt: Date.now() - 400000,
    updatedAt: Date.now() - 400000,
  },
  {
    id: 'exp-6',
    sheetId: 'sheet-nov-2026',
    type: 'expense',
    date: '2026-11-28',
    concept: 'Recibo Electricidad Iberdrola',
    category: 'Suministros',
    amountCents: 7850,
    paymentMethod: 'domiciliacion',
    status: 'pendiente',
    tags: ['hogar', 'luz'],
    notes: 'Factura estimada regularizable',
    invoiceRef: 'IB-99201',
    isDeductible: false,
    isRecurring: true,
    createdAt: Date.now() - 200000,
    updatedAt: Date.now() - 200000,
  },
  {
    id: 'exp-7',
    sheetId: 'sheet-dic-2026',
    type: 'expense',
    date: '2026-12-05',
    concept: 'Compra Material de Oficina y Papelería',
    category: 'Oficina',
    amountCents: 4500,
    paymentMethod: 'transferencia',
    status: 'programado',
    tags: ['profesional'],
    notes: 'Cuadernos, tóner de impresora y archivo',
    isDeductible: true,
    isRecurring: false,
    createdAt: Date.now() - 100000,
    updatedAt: Date.now() - 100000,
  },
  {
    id: 'exp-8',
    sheetId: 'sheet-proy-casa',
    type: 'expense',
    date: '2026-11-12',
    concept: 'Pintura y Rodillos Leroy Merlin',
    category: 'Mantenimiento',
    amountCents: 14250,
    paymentMethod: 'tarjeta',
    status: 'liquidado',
    tags: ['hogar', 'reforma'],
    notes: 'Pintura blanca lavable para salón',
    invoiceRef: 'LM-45120',
    isDeductible: false,
    isRecurring: false,
    createdAt: Date.now() - 600000,
    updatedAt: Date.now() - 600000,
  }
];

export class StorageService {
  public static loadSheets(): Sheet[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.SHEETS);
      if (!data) {
        this.saveSheets(DEFAULT_SHEETS);
        return DEFAULT_SHEETS;
      }
      return JSON.parse(data);
    } catch {
      return DEFAULT_SHEETS;
    }
  }

  public static saveSheets(sheets: Sheet[]): void {
    localStorage.setItem(STORAGE_KEYS.SHEETS, JSON.stringify(sheets));
  }

  public static loadExpenses(): Expense[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.EXPENSES);
      if (!data) {
        this.saveExpenses(DEFAULT_EXPENSES);
        return DEFAULT_EXPENSES;
      }
      const parsed = JSON.parse(data);
      if (!Array.isArray(parsed)) return DEFAULT_EXPENSES;
      return parsed.map((raw) => migrateExpense(raw));
    } catch {
      return DEFAULT_EXPENSES;
    }
  }

  public static saveExpenses(expenses: Expense[]): void {
    localStorage.setItem(STORAGE_KEYS.EXPENSES, JSON.stringify(expenses));
    this.updateMetadata(expenses.length);
  }

  public static loadActiveSheetId(): string {
    const saved = localStorage.getItem(STORAGE_KEYS.ACTIVE_SHEET);
    return saved || 'sheet-nov-2026';
  }

  public static saveActiveSheetId(id: string): void {
    localStorage.setItem(STORAGE_KEYS.ACTIVE_SHEET, id);
  }

  public static loadMetadata(): LocalStorageMetadata {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.METADATA);
      if (data) {
        const metadata = JSON.parse(data) as LocalStorageMetadata;
        if (metadata.externalOcr?.apiKey) {
          metadata.externalOcr = { ...metadata.externalOcr, apiKey: '' };
          localStorage.setItem(STORAGE_KEYS.METADATA, JSON.stringify(metadata));
        }
        return metadata;
      }
    } catch {
      // fallback
    }

    return {
      isLocalFirst: true,
      storageType: 'localstorage',
      storagePath: 'Almacenamiento del dispositivo local (cifrado por sandbox)',
      lastBackupDate: null,
      totalRecords: DEFAULT_EXPENSES.length,
    };
  }

  public static updateMetadata(recordCount?: number): void {
    const current = this.loadMetadata();
    const updated: LocalStorageMetadata = {
      ...current,
      totalRecords: recordCount !== undefined ? recordCount : current.totalRecords,
    };
    localStorage.setItem(STORAGE_KEYS.METADATA, JSON.stringify(updated));
  }

  public static setLastBackupDate(dateIso: string): void {
    const current = this.loadMetadata();
    current.lastBackupDate = dateIso;
    localStorage.setItem(STORAGE_KEYS.METADATA, JSON.stringify(current));
  }

  public static toggleLocalFirst(enabled: boolean): LocalStorageMetadata {
    const current = this.loadMetadata();
    current.isLocalFirst = enabled;
    localStorage.setItem(STORAGE_KEYS.METADATA, JSON.stringify(current));
    return current;
  }

  public static saveExternalOcrConfig(config: ExternalOcrConfig): LocalStorageMetadata {
    const current = this.loadMetadata();
    current.externalOcr = { ...config, apiKey: '' };
    localStorage.setItem(STORAGE_KEYS.METADATA, JSON.stringify(current));
    return current;
  }
}
function migrateExpense(raw: any): Expense {
  return {
    ...raw,
    tags: Array.isArray(raw.tags) ? raw.tags : [],
    isDeductible: raw.isDeductible ?? false,
    isRecurring: raw.isRecurring ?? false,
    type: raw.type ?? 'expense',
    merchant: raw.merchant ?? undefined,
    subCharges: raw.subCharges ?? [],
    hasPhysicalReceipt: raw.hasPhysicalReceipt ?? Boolean(raw.receiptImageId),
  };
}
