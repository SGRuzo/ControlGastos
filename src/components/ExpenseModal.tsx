import React, { useState } from 'react';
import { useExpenses } from '../context/ExpenseContext';
import type { PaymentMethod, ExpenseStatus } from '../types/expense';
import { parseAmountToCents } from '../utils/money';
import { X, Sparkles, Plus } from 'lucide-react';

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
    suggestCategoryForConcept
  } = useExpenses();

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

  if (!isOpen) return null;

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
    const tags = tagsStr.split(',').map(t => t.trim()).filter(Boolean);

    createExpense({
      sheetId: activeSheetId,
      concept: concept.trim() || 'Gasto no especificado',
      category: category.trim() || 'General',
      amountCents: cents,
      date,
      paymentMethod,
      status,
      notes: notes.trim(),
      invoiceRef: invoiceRef.trim(),
      tags,
      isDeductible,
      isRecurring,
    });

    onClose();
  };

  return (
    <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 select-none">
      <div className="bg-white rounded-xl shadow-xl border border-slate-200 max-w-lg w-full p-6 text-slate-800">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h3 className="font-semibold text-slate-900 text-sm">Nuevo Apunte de Gasto</h3>
            <p className="text-[11px] text-slate-500">Se guardará en la página: {activeSheet?.name}</p>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 p-1 rounded-md"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="py-4 space-y-3 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">Concepto o Descripción *</label>
            <input
              type="text"
              list="modal-concept-list"
              value={concept}
              onChange={(e) => handleConceptChange(e.target.value)}
              required
              autoFocus
              placeholder="Ej: Gasolina, Supermercado, Alquiler..."
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-md text-slate-800 focus:bg-white focus:outline-hidden focus:border-blue-500"
            />
            <datalist id="modal-concept-list">
              {conceptSuggestions.map((item, idx) => (
                <option key={idx} value={item} />
              ))}
            </datalist>
          </div>

          <div className="grid grid-cols-2 gap-3">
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

            <div>
              <label className="block font-medium text-slate-700 mb-1">Importe (€) *</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                required
                placeholder="0.00"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-md font-mono text-slate-900 focus:bg-white focus:outline-hidden focus:border-blue-500"
              />
            </div>
          </div>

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

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Etiquetas (separadas por coma)</label>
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

          <div className="flex items-center space-x-6 pt-1">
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
          </div>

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
              className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-md font-medium transition-colors shadow-xs flex items-center space-x-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Registrar Gasto</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
