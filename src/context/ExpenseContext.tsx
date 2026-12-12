import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import type { Expense, Sheet, LocalStorageMetadata, ExpenseFilter, UndoAction, PendingScannedReceipt, ExternalOcrConfig } from '../types/expense';
import { StorageService } from '../services/storageService';
import { ReceiptStorageService } from '../services/receiptStorageService';

interface ExpenseContextType {
  // Estado
  sheets: Sheet[];
  activeSheetId: string;
  activeSheet: Sheet | undefined;
  expenses: Expense[];
  sheetExpenses: Expense[];
  filteredExpenses: Expense[];
  selectedExpenseId: string | null;
  selectedExpense: Expense | undefined;
  currentView: 'table' | 'details' | 'upcoming';
  metadata: LocalStorageMetadata;
  filter: ExpenseFilter;
  undoAction: UndoAction | null;
  notification: { message: string; type: 'info' | 'success' | 'warning' } | null;

  // Acciones sobre Hojas
  setActiveSheetId: (id: string) => void;
  createSheet: (name: string, description?: string) => void;
  renameSheet: (id: string, newName: string) => void;
  duplicateSheet: (id: string) => void;
  deleteSheet: (id: string) => void;
  reorderSheets: (reordered: Sheet[]) => void;

  // Acciones sobre Gastos
  setSelectedExpenseId: (id: string | null) => void;
  setCurrentView: (view: 'table' | 'details' | 'upcoming') => void;
  createExpense: (expense: Omit<Expense, 'id' | 'createdAt' | 'updatedAt'>) => Expense;
  updateExpense: (id: string, patch: Partial<Expense>) => void;
  deleteExpense: (id: string) => void;
  duplicateExpense: (id: string) => void;
  batchAddExpenses: (newExpenses: Expense[], description: string) => void;
  undoLastAction: () => void;

  // Filtros y Métricas
  setFilter: React.Dispatch<React.SetStateAction<ExpenseFilter>>;
  resetFilter: () => void;
  categorySuggestions: string[];
  conceptSuggestions: string[];
  suggestCategoryForConcept: (concept: string) => string | null;

  // Modo Local-First y OCR
  toggleLocalFirst: (enabled: boolean) => void;
  saveExternalOcrConfig: (config: ExternalOcrConfig) => void;
  pendingScannedReceipt: PendingScannedReceipt | null;
  setPendingScannedReceipt: (receipt: PendingScannedReceipt | null) => void;
  saveScannedExpense: (
    expenseData: Omit<Expense, 'id' | 'createdAt' | 'updatedAt'>,
    receiptImage: { dataUrl: string; fileName: string; mimeType: string }
  ) => Promise<Expense>;
  setNotification: (notif: { message: string; type: 'info' | 'success' | 'warning' } | null) => void;
  refreshStorageMetadata: () => void;
}

const defaultFilter: ExpenseFilter = {
  search: '',
  category: 'ALL',
  status: 'ALL',
  paymentMethod: 'ALL',
  dateFrom: '',
  dateTo: '',
};

const ExpenseContext = createContext<ExpenseContextType | null>(null);

export const ExpenseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [sheets, setSheets] = useState<Sheet[]>(() => StorageService.loadSheets());
  const [activeSheetId, setActiveSheetIdState] = useState<string>(() => StorageService.loadActiveSheetId());
  const [expenses, setExpenses] = useState<Expense[]>(() => StorageService.loadExpenses());
  const [selectedExpenseId, setSelectedExpenseId] = useState<string | null>(null);
  const [currentView, setCurrentView] = useState<'table' | 'details' | 'upcoming'>('table');
  const [metadata, setMetadata] = useState<LocalStorageMetadata>(() => StorageService.loadMetadata());
  const [filter, setFilter] = useState<ExpenseFilter>(defaultFilter);
  const [undoAction, setUndoAction] = useState<UndoAction | null>(null);
  const [notification, setNotification] = useState<{ message: string; type: 'info' | 'success' | 'warning' } | null>(null);
  const [pendingScannedReceipt, setPendingScannedReceipt] = useState<PendingScannedReceipt | null>(null);

  // Auto-desvanecer notificaciones amables tras 5 segundos
  useEffect(() => {
    if (!notification) return;
    const timer = setTimeout(() => {
      setNotification(null);
    }, 5000);
    return () => clearTimeout(timer);
  }, [notification]);

  // Sincronizar persistencia de hojas
  useEffect(() => {
    StorageService.saveSheets(sheets);
  }, [sheets]);

  // Sincronizar persistencia de gastos
  useEffect(() => {
    StorageService.saveExpenses(expenses);
  }, [expenses]);

  const setActiveSheetId = useCallback((id: string) => {
    setActiveSheetIdState(id);
    StorageService.saveActiveSheetId(id);
  }, []);

  const activeSheet = useMemo(() => {
    return sheets.find(s => s.id === activeSheetId) || sheets[0];
  }, [sheets, activeSheetId]);

  const sheetExpenses = useMemo(() => {
    const currentId = activeSheet ? activeSheet.id : activeSheetId;
    return expenses.filter(e => e.sheetId === currentId);
  }, [expenses, activeSheet, activeSheetId]);

  const filteredExpenses = useMemo(() => {
    return sheetExpenses.filter(e => {
      if (filter.search) {
        const query = filter.search.toLowerCase();
        const inConcept = e.concept.toLowerCase().includes(query);
        const inCat = e.category.toLowerCase().includes(query);
        const inNotes = (e.notes || '').toLowerCase().includes(query);
        const inTags = (e.tags || []).some(t => t.toLowerCase().includes(query));
        if (!inConcept && !inCat && !inNotes && !inTags) return false;
      }
      if (filter.paymentMethod !== 'ALL' && e.paymentMethod !== filter.paymentMethod) return false;
      if (filter.category && filter.category !== 'ALL' && e.category !== filter.category) {
        return false;
      }
      if (filter.status && filter.status !== 'ALL' && e.status !== filter.status) {
        return false;
      }
      if (filter.paymentMethod && filter.paymentMethod !== 'ALL' && e.paymentMethod !== filter.paymentMethod) {
        return false;
      }
      if (filter.dateFrom && e.date < filter.dateFrom) {
        return false;
      }
      if (filter.dateTo && e.date > filter.dateTo) {
        return false;
      }
      return true;
    });
  }, [sheetExpenses, filter]);

  const selectedExpense = useMemo(() => {
    return expenses.find(e => e.id === selectedExpenseId);
  }, [expenses, selectedExpenseId]);

  // Generador de sugerencias basado en el historial
  const categorySuggestions = useMemo(() => {
    const set = new Set<string>();
    expenses.forEach(e => {
      if (e.category) set.add(e.category);
    });
    return Array.from(set).sort();
  }, [expenses]);

  const conceptSuggestions = useMemo(() => {
    const map = new Map<string, number>();
    expenses.forEach(e => {
      if (e.concept) {
        map.set(e.concept, (map.get(e.concept) || 0) + 1);
      }
    });
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .map(entry => entry[0]);
  }, [expenses]);

  const suggestCategoryForConcept = useCallback((concept: string): string | null => {
    const clean = concept.trim().toLowerCase();
    if (!clean) return null;

    // Búsqueda exacta
    const exact = expenses.find(e => e.concept.trim().toLowerCase() === clean);
    if (exact) return exact.category;

    // Búsqueda por palabras clave relevantes
    const partial = expenses.find(e => {
      const existing = e.concept.toLowerCase();
      return existing.includes(clean) || clean.includes(existing);
    });
    return partial ? partial.category : null;
  }, [expenses]);

  // Gestión de Hojas
  const createSheet = useCallback((name: string, description?: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const newSheet: Sheet = {
      id: 'sheet-' + Date.now().toString(36),
      name: trimmed,
      description,
      createdAt: Date.now(),
      order: sheets.length,
    };
    setSheets(prev => [...prev, newSheet]);
    setActiveSheetId(newSheet.id);
    setNotification({ message: `Página "${newSheet.name}" creada correctamente.`, type: 'success' });
  }, [sheets.length, setActiveSheetId]);

  const renameSheet = useCallback((id: string, newName: string) => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    setSheets(prev => prev.map(s => s.id === id ? { ...s, name: trimmed } : s));
    setNotification({ message: `Página renombrada a "${trimmed}".`, type: 'info' });
  }, []);

  const duplicateSheet = useCallback((id: string) => {
    const sourceSheet = sheets.find(s => s.id === id);
    if (!sourceSheet) return;

    const newId = 'sheet-' + Date.now().toString(36);
    const newSheet: Sheet = {
      id: newId,
      name: `${sourceSheet.name} (Copia)`,
      description: sourceSheet.description,
      createdAt: Date.now(),
      order: sheets.length,
    };

    // Copiar también los gastos asociados
    const clonedExpenses = expenses
      .filter(e => e.sheetId === id)
      .map(e => ({
        ...e,
        id: 'exp-' + Math.random().toString(36).substring(2, 9) + '-' + Date.now().toString(36),
        sheetId: newId,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      }));

    setSheets(prev => [...prev, newSheet]);
    setExpenses(prev => [...prev, ...clonedExpenses]);
    setActiveSheetId(newId);
    setNotification({
      message: `Página duplicada con ${clonedExpenses.length} registro(s) asociados.`,
      type: 'success'
    });
  }, [sheets, expenses, setActiveSheetId]);

  const deleteSheet = useCallback((id: string) => {
    if (sheets.length <= 1) {
      setNotification({
        message: 'No puedes eliminar la única página activa. Crea otra antes de eliminar esta.',
        type: 'warning'
      });
      return;
    }

    const sheetToDelete = sheets.find(s => s.id === id);
    const associatedExpenses = expenses.filter(e => e.sheetId === id);

    setSheets(prev => {
      const remaining = prev.filter(s => s.id !== id);
      if (activeSheetId === id && remaining.length > 0) {
        setActiveSheetId(remaining[0].id);
      }
      return remaining;
    });

    setExpenses(prev => prev.filter(e => e.sheetId !== id));

    // Acción para deshacer borrado
    if (sheetToDelete) {
      setUndoAction({
        type: 'delete',
        sheetId: sheetToDelete.id,
        expenses: associatedExpenses,
        description: `eliminación de la página "${sheetToDelete.name}"`
      });
    }

    setNotification({
      message: `La página ha sido eliminada. Tus datos no se han perdido y puedes recuperarla con el botón Deshacer.`,
      type: 'info'
    });
  }, [sheets, expenses, activeSheetId, setActiveSheetId]);

  const reorderSheets = useCallback((reordered: Sheet[]) => {
    setSheets(reordered.map((s, idx) => ({ ...s, order: idx })));
  }, []);

  // Gestión de Gastos
  const createExpense = useCallback((data: Omit<Expense, 'id' | 'createdAt' | 'updatedAt'>): Expense => {
    const newExp: Expense = {
      ...data,
      id: 'exp-' + Math.random().toString(36).substring(2, 9) + '-' + Date.now().toString(36),
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    setExpenses(prev => [newExp, ...prev]);
    setSelectedExpenseId(newExp.id);
    setNotification({ message: 'Gasto guardado correctamente.', type: 'success' });
    return newExp;
  }, []);

  const updateExpense = useCallback((id: string, patch: Partial<Expense>) => {
    setExpenses(prev => prev.map(e => {
      if (e.id === id) {
        return {
          ...e,
          ...patch,
          updatedAt: Date.now(),
        };
      }
      return e;
    }));
  }, []);

  const deleteExpense = useCallback((id: string) => {
    const target = expenses.find(e => e.id === id);
    if (!target) return;

    setExpenses(prev => prev.filter(e => e.id !== id));
    if (selectedExpenseId === id) {
      setSelectedExpenseId(null);
    }

    setUndoAction({
      type: 'delete',
      sheetId: target.sheetId,
      expenses: [target],
      description: `eliminación de "${target.concept}"`
    });

    setNotification({
      message: `Registro eliminado. Puedes pulsar en "Deshacer" si deseas recuperarlo.`,
      type: 'info'
    });
  }, [expenses, selectedExpenseId]);

  const duplicateExpense = useCallback((id: string) => {
    const target = expenses.find(e => e.id === id);
    if (!target) return;

    const duplicated: Expense = {
      ...target,
      id: 'exp-' + Math.random().toString(36).substring(2, 9) + '-' + Date.now().toString(36),
      concept: `${target.concept} (Copia)`,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    setExpenses(prev => [duplicated, ...prev]);
    setSelectedExpenseId(duplicated.id);
    setNotification({ message: 'Registro duplicado con éxito.', type: 'success' });
  }, [expenses]);

  const batchAddExpenses = useCallback((newExpenses: Expense[], description: string) => {
    setExpenses(prev => [...newExpenses, ...prev]);
    setUndoAction({
      type: 'create',
      sheetId: activeSheetId,
      expenses: newExpenses,
      description
    });
    setNotification({
      message: `Se han añadido ${newExpenses.length} registro(s) con éxito.`,
      type: 'success'
    });
  }, [activeSheetId]);

  const undoLastAction = useCallback(() => {
    if (!undoAction) return;

    if (undoAction.type === 'delete') {
      // Reinsertar gastos eliminados
      setExpenses(prev => [...undoAction.expenses, ...prev]);
      setNotification({ message: `Se ha revertido la ${undoAction.description}.`, type: 'success' });
    } else if (undoAction.type === 'create') {
      // Quitar los gastos creados en lote
      const idsToRemove = new Set(undoAction.expenses.map(e => e.id));
      setExpenses(prev => prev.filter(e => !idsToRemove.has(e.id)));
      setNotification({ message: `Se han descartado los registros de la importación.`, type: 'info' });
    }

    setUndoAction(null);
  }, [undoAction]);

  const resetFilter = useCallback(() => {
    setFilter(defaultFilter);
  }, []);

  const toggleLocalFirst = useCallback((enabled: boolean) => {
    const updated = StorageService.toggleLocalFirst(enabled);
    setMetadata({ ...updated, externalOcr: metadata.externalOcr });
    setNotification({
      message: enabled
        ? 'Modo Local-First activo: Todos tus datos residen de forma 100% autónoma en este equipo.'
        : 'Modo Local-First pausado. Puedes activar opcionalmente un proveedor OCR externo en Configuración Local-First o reactivarlo cuando quieras.',
      type: 'info'
    });
  }, [metadata.externalOcr]);

  const saveExternalOcrConfig = useCallback((config: ExternalOcrConfig) => {
    const updated = StorageService.saveExternalOcrConfig(config);
    setMetadata({ ...updated, externalOcr: config });
    setNotification({
      message: 'Preferencias guardadas. La clave API solo se conserva en memoria durante esta sesión.',
      type: 'success'
    });
  }, []);

  const saveScannedExpense = useCallback(async (
    expenseData: Omit<Expense, 'id' | 'createdAt' | 'updatedAt'>,
    receiptImage: { dataUrl: string; fileName: string; mimeType: string }
  ): Promise<Expense> => {
    const receiptId = 'rcpt-' + Math.random().toString(36).substring(2, 9) + '-' + Date.now().toString(36);
    await ReceiptStorageService.saveReceipt({
      id: receiptId,
      dataUrl: receiptImage.dataUrl,
      fileName: receiptImage.fileName,
      mimeType: receiptImage.mimeType,
      createdAt: Date.now(),
    });

    const newExp = createExpense({
      ...expenseData,
      receiptImageId: receiptId,
      receiptFileName: receiptImage.fileName,
    });

    setPendingScannedReceipt(null);
    setNotification({
      message: 'Gasto guardado con la imagen del ticket vinculada en almacenamiento local.',
      type: 'success',
    });
    return newExp;
  }, [createExpense]);

  const refreshStorageMetadata = useCallback(() => {
    const updated = StorageService.loadMetadata();
    setMetadata((current) => ({ ...updated, externalOcr: current.externalOcr }));
  }, []);

  const value = useMemo(() => ({
    sheets,
    activeSheetId,
    activeSheet,
    expenses,
    sheetExpenses,
    filteredExpenses,
    selectedExpenseId,
    selectedExpense,
    currentView,
    metadata,
    filter,
    undoAction,
    notification,
    setActiveSheetId,
    createSheet,
    renameSheet,
    duplicateSheet,
    deleteSheet,
    reorderSheets,
    setSelectedExpenseId,
    setCurrentView,
    createExpense,
    updateExpense,
    deleteExpense,
    duplicateExpense,
    batchAddExpenses,
    undoLastAction,
    setFilter,
    resetFilter,
    categorySuggestions,
    conceptSuggestions,
    suggestCategoryForConcept,
    toggleLocalFirst,
    saveExternalOcrConfig,
    pendingScannedReceipt,
    setPendingScannedReceipt,
    saveScannedExpense,
    setNotification,
    refreshStorageMetadata,
  }), [
    sheets,
    activeSheetId,
    activeSheet,
    expenses,
    sheetExpenses,
    filteredExpenses,
    selectedExpenseId,
    selectedExpense,
    currentView,
    metadata,
    filter,
    undoAction,
    notification,
    setActiveSheetId,
    createSheet,
    renameSheet,
    duplicateSheet,
    deleteSheet,
    reorderSheets,
    setSelectedExpenseId,
    setCurrentView,
    createExpense,
    updateExpense,
    deleteExpense,
    duplicateExpense,
    batchAddExpenses,
    undoLastAction,
    resetFilter,
    categorySuggestions,
    conceptSuggestions,
    suggestCategoryForConcept,
    toggleLocalFirst,
    saveExternalOcrConfig,
    pendingScannedReceipt,
    saveScannedExpense,
    refreshStorageMetadata
  ]);

  return (
    <ExpenseContext.Provider value={value}>
      {children}
    </ExpenseContext.Provider>
  );
};

export function useExpenses() {
  const context = useContext(ExpenseContext);
  if (!context) {
    throw new Error('useExpenses debe ser utilizado dentro de un ExpenseProvider');
  }
  return context;
}
