import React, { useState, useEffect } from 'react';
import { useExpenses } from '../context/ExpenseContext';
import type {
  PaymentMethod,
  ExpenseStatus,
  EntryType,
} from '../types/expense';
import { parseAmountToCents } from '../utils/money';
import { X, Sparkles, Plus, TrendingUp, TrendingDown } from 'lucide-react';

interface ExpenseModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ExpenseModal: React.FC<ExpenseModalProps> = ({ isOpen, onClose }) => {
  const {
    activeSheetId,
    activeSheet,
    createExpense,
    categorySuggestions,
    conceptSuggestions,
    suggestCategoryForConcept,
    setNotification,
  } = useExpenses();

  // ----- Tipo de entrada (N1b) -----
  const [type, setType] = useState<EntryType>('expense');

  // ----- Campos base -----
  const [concept, setConcept] = useState('');
  const [category, setCategory] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('tarjeta');
  const [status, setStatus] = useState<ExpenseStatus>('liquidado');
  const [notes, setNotes] = useState('');
  const [invoiceRef, setInvoiceRef] = useState('');
  const [tagsStr, setTagsStr] = useState('');
  const [isDeductible, setIsDeductible] = useState(false);
  const [isRecurring, setIsRecurring] = useState(false);

  // ----- Comercio (N6) -----
  const [merchant, setMerchant] = useState('');

  // ----- Vencimientos (N1) -----
  const [dueDate, setDueDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [reminderDaysBefore, setReminderDaysBefore] = useState(0);

  // ----- Ticket físico (N11) -----
  const [hasPhysicalReceipt, setHasPhysicalReceipt] = useState(false);

  // ---------------------------------------------------------------
  // RESET al abrir el modal (bug crítico corregido)
  // El useEffect va ANTES del early return para respetar las reglas de hooks.
  // ---------------------------------------------------------------
  useEffect(() => {
    if (!isOpen) return;
    setType('expense');
    setConcept('');
    setCategory('');
    setAmountStr('');
    setDate(new Date().toISOString().slice(0, 10));
    setPaymentMethod('tarjeta');
    setStatus('liquidado');
    setNotes('');
    setInvoiceRef('');
    setTagsStr('');
    setIsDeductible(false);
    setIsRecurring(false);
    setMerchant('');
    setDueDate('');
    setExpiryDate('');
    setReminderDaysBefore(0);
    setHasPhysicalReceipt(false);
  }, [isOpen]);

  // Sugerencia predictiva de categoría al teclear el concepto
  const handleConceptChange = (val: string) => {
    setConcept(val);
    const suggested = suggestCategoryForConcept(val);
    if (suggested && (!category || category === 'General')) {
      setCategory(suggested);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const cents = parseAmountToCents(amountStr);

    // Validación: importe > 0 (mismo criterio que ScannedReceiptReview)
    if (cents <= 0) {
      setNotification({
        message: 'El importe debe ser mayor que cero.',
        type: 'warning',
      });
      return;
    }

    const tags = tagsStr
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    createExpense({
      type,
      sheetId: activeSheetId,
      concept: concept.trim() || (type === 'income' ? 'Ingreso no especificado' : 'Gasto no especificado'),
      category: category.trim() || 'General',
      merchant: merchant.trim() || undefined,
      amountCents: cents,
      date,
      paymentMethod,
      status,
      notes: notes.trim(),
      invoiceRef: invoiceRef.trim(),
      tags,
      isDeductible,
      isRecurring,
      dueDate: dueDate || undefined,
      expiryDate: expiryDate || undefined,
      reminderDaysBefore: reminderDaysBefore || undefined,
      hasPhysicalReceipt,
    });

    onClose();
  };

  if (!isOpen) return null;

  const isIncome = type === 'income';

  return (
    <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 select-none">
      <div className="bg-white rounded-xl shadow-xl border border-slate-200 max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 text-slate-800">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h3 className="font-semibold text-slate-900 text-sm">
              {isIncome ? 'Nuevo Ingreso' : 'Nuevo Apunte de Gasto'}
            </h3>
            <p className="text-[11px] text-slate-500">
              Se guardará en la página: {activeSheet?.name}
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 p-1 rounded-md"
            type="button"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="py-4 space-y-3 text-xs">
          {/* Toggle Ingreso / Gasto */}
          <div className="flex bg-slate-100 p-0.5 rounded-md w-fit">
            <button
              type="button"
              onClick={() => setType('expense')}
              className={`flex items-center space-x-1 px-3 py-1.5 rounded text-xs font-medium transition-colors ${
                !isIncome ? 'bg-white shadow-xs text-red-700' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <TrendingDown className="w-3.5 h-3.5" />
              <span>Gasto</span>
            </button>
            <button
              type="button"
              onClick={() => setType('income')}
              className={`flex items-center space-x-1 px-3 py-1.5 rounded text-xs font-medium transition-colors ${
                isIncome ? 'bg-white shadow-xs text-emerald-700' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Ingreso</span>
            </button>
          </div>

          {/* Concepto */}
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Concepto o Descripción *
            </label>
            <input
              type="text"
              list="modal-concept-list"
              value={concept}
              onChange={(e) => handleConceptChange(e.target.value)}
              required
              autoFocus
              placeholder={isIncome ? 'Ej: Nómina, Renta, Devolución...' : 'Ej: Gasolina, Supermercado, Alquiler...'}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-md text-slate-800 focus:bg-white focus:outline-hidden focus:border-blue-500"
            />
            <datalist id="modal-concept-list">
              {conceptSuggestions.map((item, idx) => (
                <option key={idx} value={item} />
              ))}
            </datalist>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* Categoría */}
            <div>
              <label className="block font-medium text-slate-700 mb-1 flex items-center justify-between">
                <span>Categoría *</span>
                {category && (
                  <span className="text-[10px] text-blue-600 flex items-center space-x-0.5">
                    <Sparkles className="w-2.5 h-2.5" />
                    <span>Auto</span>
                  </span>
                )}
              </label>
              <input
                type="text"
                list="modal-cat-list"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                required
                placeholder="Ej: Alimentación..."
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-md text-slate-800 focus:bg-white focus:outline-hidden focus:border-blue-500"
              />
              <datalist id="modal-cat-list">
                {categorySuggestions.map((cat, idx) => (
                  <option key={idx} value={cat} />
                ))}
              </datalist>
            </div>

            {/* Importe */}
            <div>
              <label className="block font-medium text-slate-700 mb-1">Importe (€) *</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                required
                placeholder="0.00"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-md font-mono text-slate-900 focus:bg-white focus:outline-hidden focus:border-blue-500"
              />
            </div>
          </div>

          {/* Comercio */}
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Comercio / Entidad
            </label>
            <input
              type="text"
              value={merchant}
              onChange={(e) => setMerchant(e.target.value)}
              placeholder="Ej: LIDL, PLENERGY, Aqualia..."
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-md text-slate-800 focus:bg-white focus:outline-hidden focus:border-blue-500"
            />
          </div>

          {/* Fecha / Método / Estado */}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Fecha</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-800 focus:bg-white focus:outline-hidden focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">Método de pago</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-800 focus:bg-white focus:outline-hidden focus:border-blue-500"
              >
                <option value="tarjeta">Tarjeta</option>
                <option value="transferencia">Transferencia</option>
                <option value="domiciliacion">Domiciliación</option>
                <option value="efectivo">Efectivo</option>
                <option value="otro">Otro</option>
              </select>
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">Estado</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ExpenseStatus)}
                className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-800 focus:bg-white focus:outline-hidden focus:border-blue-500"
              >
                <option value="liquidado">Liquidado</option>
                <option value="pendiente">Pendiente</option>
                <option value="programado">Programado</option>
              </select>
            </div>
          </div>

          {/* Vencimientos y caducidad (N1) */}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Fecha límite de pago
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-800 focus:bg-white focus:outline-hidden focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Fecha de caducidad
              </label>
              <input
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-800 focus:bg-white focus:outline-hidden focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Avisar días antes
              </label>
              <input
                type="number"
                min={0}
                max={90}
                value={reminderDaysBefore}
                onChange={(e) => setReminderDaysBefore(Number(e.target.value))}
                className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-800 focus:bg-white focus:outline-hidden focus:border-blue-500"
              />
            </div>
          </div>

          {/* Etiquetas / Factura */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Etiquetas (separadas por coma)
              </label>
              <input
                type="text"
                value={tagsStr}
                onChange={(e) => setTagsStr(e.target.value)}
                placeholder="trabajo, deduccion..."
                className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-800 focus:bg-white focus:outline-hidden focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">Nº Factura / Ref.</label>
              <input
                type="text"
                value={invoiceRef}
                onChange={(e) => setInvoiceRef(e.target.value)}
                placeholder="Opcional"
                className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-800 focus:bg-white focus:outline-hidden focus:border-blue-500"
              />
            </div>
          </div>

          {/* Notas */}
          <div>
            <label className="block font-medium text-slate-700 mb-1">Notas u observaciones</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Detalle complementario opcional..."
              className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-800 focus:bg-white focus:outline-hidden focus:border-blue-500"
            />
          </div>

          {/* Flags */}
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-1">
            <label className="flex items-center space-x-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isDeductible}
                onChange={(e) => setIsDeductible(e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span className="text-slate-700">Deducible</span>
            </label>

            <label className="flex items-center space-x-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isRecurring}
                onChange={(e) => setIsRecurring(e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span className="text-slate-700">Recurrente</span>
            </label>

            <label className="flex items-center space-x-2 cursor-pointer">
              <input
                type="checkbox"
                checked={hasPhysicalReceipt}
                onChange={(e) => setHasPhysicalReceipt(e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span className="text-slate-700">Tengo el ticket en papel</span>
            </label>
          </div>

          {/* Acciones */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-end space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 border border-slate-300 hover:bg-slate-50 rounded-md font-medium text-slate-700 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className={`px-4 py-1.5 text-white rounded-md font-medium transition-colors shadow-xs flex items-center space-x-1 ${
                isIncome
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-blue-600 hover:bg-blue-700'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isIncome ? 'Registrar Ingreso' : 'Registrar Gasto'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};