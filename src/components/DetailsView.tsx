import React, { useState, useEffect, useMemo } from 'react';
import { useExpenses } from '../context/ExpenseContext';
import type { PaymentMethod, ExpenseStatus } from '../types/expense';
import { formatCurrency, parseAmountToCents, centsToDecimalString, sumCents } from '../utils/money';
import { ReceiptStorageService } from '../services/receiptStorageService';
import { ScannedReceiptReview } from './ScannedReceiptReview';
import { 
  FileText, 
  Trash2, 
  Copy, 
  ArrowLeft, 
  Check, 
  Sparkles, 
  PieChart 
} from 'lucide-react';

export const DetailsView: React.FC = () => {
  const {
    sheetExpenses,
    selectedExpense,
    selectedExpenseId,
    setSelectedExpenseId,
    setCurrentView,
    updateExpense,
    deleteExpense,
    duplicateExpense,
    categorySuggestions,
    conceptSuggestions,
    suggestCategoryForConcept,
    activeSheet,
    pendingScannedReceipt,
  } = useExpenses();

  // Estado del formulario para edición del registro seleccionado
  const [concept, setConcept] = useState('');
  const [category, setCategory] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [date, setDate] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('tarjeta');
  const [status, setStatus] = useState<ExpenseStatus>('liquidado');
  const [notes, setNotes] = useState('');
  const [invoiceRef, setInvoiceRef] = useState('');
  const [tagsStr, setTagsStr] = useState('');
  const [isDeductible, setIsDeductible] = useState(false);
  const [isRecurring, setIsRecurring] = useState(false);
  const [dueDate, setDueDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [reminderDaysBefore, setReminderDaysBefore] = useState(0);
  const [consumptionQty, setConsumptionQty] = useState('');
  const [consumptionUnit, setConsumptionUnit] = useState<'m3' | 'kWh' | 'L' | 'kg'>('kWh');
  const [periodStart, setPeriodStart] = useState('');
  const [periodEnd, setPeriodEnd] = useState('');
  const [compareYear, setCompareYear] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  // Sincronizar datos al cambiar de gasto seleccionado
  useEffect(() => {
    if (selectedExpense) {
      setConcept(selectedExpense.concept);
      setCategory(selectedExpense.category);
      setAmountStr(centsToDecimalString(selectedExpense.amountCents));
      setDate(selectedExpense.date);
      setPaymentMethod(selectedExpense.paymentMethod);
      setStatus(selectedExpense.status);
      setNotes(selectedExpense.notes || '');
      setInvoiceRef(selectedExpense.invoiceRef || '');
      setTagsStr((selectedExpense.tags || []).join(', '));
      setIsDeductible(selectedExpense.isDeductible || false);
      setIsRecurring(selectedExpense.isRecurring || false);
      setDueDate(selectedExpense.dueDate || '');
      setExpiryDate(selectedExpense.expiryDate || '');
      setReminderDaysBefore(selectedExpense.reminderDaysBefore || 0);
      setConsumptionQty(selectedExpense.consumption ? String(selectedExpense.consumption.quantity) : '');
      setConsumptionUnit(selectedExpense.consumption?.unit || 'kWh');
      setPeriodStart(selectedExpense.consumption?.periodStart || '');
      setPeriodEnd(selectedExpense.consumption?.periodEnd || '');
    }
  }, [selectedExpense]);

  // Sugerencia predictiva al teclear el concepto
  const handleConceptChange = (val: string) => {
    setConcept(val);
    const suggested = suggestCategoryForConcept(val);
    if (suggested && (!category || category === 'General')) {
      setCategory(suggested);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedExpenseId) return;

    const cents = parseAmountToCents(amountStr);
    const tags = tagsStr.split(',').map(t => t.trim()).filter(Boolean);
    updateExpense(selectedExpenseId, {
      concept: concept.trim() || 'Sin concepto',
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
      dueDate: dueDate || undefined,
      expiryDate: expiryDate || undefined,
      reminderDaysBefore: reminderDaysBefore || undefined,
      consumption: consumptionQty
        ? {
            quantity: Number(consumptionQty),
            unit: consumptionUnit,
            periodStart: periodStart || undefined,
            periodEnd: periodEnd || undefined,
          }
        : undefined,
    });

    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2000);
  };

  // Desglose de gastos por categoría en la página activa
  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    sheetExpenses.forEach(e => {
      map.set(e.category, (map.get(e.category) || 0) + e.amountCents);
    });

    const totalCents = sumCents(sheetExpenses.map(e => e.amountCents));

    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([catName, cents]) => ({
        category: catName,
        cents,
        percentage: totalCents > 0 ? Math.round((cents / totalCents) * 100) : 0,
      }));
  }, [sheetExpenses]);

  const previousYear = new Date().getFullYear() - 1;
  const yoyBreakdown = useMemo(() => {
    if (!compareYear) return [];
    const current = new Map<string, number>();
    const previous = new Map<string, number>();
    sheetExpenses.forEach(e => {
      if (e.type !== 'expense') return;
      const y = new Date(e.date).getFullYear();
      const target = y === previousYear ? previous : current;
      target.set(e.category, (target.get(e.category) || 0) + e.amountCents);
    });
    return Array.from(new Set([...current.keys(), ...previous.keys()])).map(cat => ({
      category: cat,
      currentCents: current.get(cat) || 0,
      previousCents: previous.get(cat) || 0,
      delta: (current.get(cat) || 0) - (previous.get(cat) || 0),
    })).sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
  }, [sheetExpenses, compareYear, previousYear]);

  if (pendingScannedReceipt) {
    return <ScannedReceiptReview key={pendingScannedReceipt.id} />;
  }

  return (
    <div className="h-full flex overflow-hidden bg-slate-50 select-none">
      {/* Columna Izquierda: Lista lateral de registros en la página */}
      <div className="w-80 border-r border-slate-200 bg-white flex flex-col shrink-0">
        <div className="p-3 border-b border-slate-200 flex items-center justify-between">
          <div className="text-xs font-semibold text-slate-800">
            Gastos en {activeSheet?.name}
          </div>
          <span className="text-[11px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full font-medium">
            {sheetExpenses.length} apuntes
          </span>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {sheetExpenses.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              No hay gastos en esta página.
            </div>
          ) : (
            sheetExpenses.map((exp) => {
              const isSelected = exp.id === selectedExpenseId;
              return (
                <div
                  key={exp.id}
                  onClick={() => setSelectedExpenseId(exp.id)}
                  className={`p-3 cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-blue-50/80 border-l-3 border-blue-600'
                      : 'hover:bg-slate-50 border-l-3 border-transparent'
                  }`}
                >
                  <div className="flex items-start justify-between text-xs">
                    <span className="font-medium text-slate-900 truncate max-w-[170px]">
                      {exp.concept}
                    </span>
                    <span className="font-semibold text-slate-900 font-mono text-[11px]">
                      {formatCurrency(exp.amountCents)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 mt-1">
                    <span>{exp.category}</span>
                    <span className="font-mono text-slate-400">{exp.date}</span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Columna Central y Derecha: Formulario de detalle y resumen visual */}
      <div className="flex-1 flex overflow-y-auto p-6 space-x-6">
        {selectedExpense ? (
          <div className="flex-1 max-w-2xl bg-white border border-slate-200 rounded-xl p-6 shadow-xs flex flex-col justify-between">
            <div>
              {/* Cabecera del formulario */}
              <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-5">
                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => setCurrentView('table')}
                    className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-md transition-colors"
                    title="Volver a la vista de tabla"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900">Ficha y Edición de Registro</h2>
                    <p className="text-[11px] text-slate-400 font-mono">ID: {selectedExpense.id}</p>
                  </div>
                </div>

                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => duplicateExpense(selectedExpense.id)}
                    className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-md text-xs flex items-center space-x-1"
                    title="Duplicar este apunte"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Duplicar</span>
                  </button>
                  <button
                    onClick={() => deleteExpense(selectedExpense.id)}
                    className="p-1.5 text-red-600 hover:bg-red-50 rounded-md text-xs flex items-center space-x-1"
                    title="Eliminar este gasto"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Eliminar</span>
                  </button>
                </div>
              </div>

              {/* Formulario con autocompletado y validación amable */}
              <form onSubmit={handleSave} className="space-y-4 text-xs">
                {/* Concepto con sugerencias */}
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Concepto o descripción *
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      list="concept-list"
                      value={concept}
                      onChange={(e) => handleConceptChange(e.target.value)}
                      required
                      placeholder="Ej: Compra de papelería para oficina..."
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-md text-slate-800 focus:bg-white focus:outline-hidden focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                    />
                    <datalist id="concept-list">
                      {conceptSuggestions.map((item, idx) => (
                        <option key={idx} value={item} />
                      ))}
                    </datalist>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  {/* Categoría con sugerencia */}
                  <div>
                    <label className="block font-medium text-slate-700 mb-1 flex items-center justify-between">
                      <span>Categoría *</span>
                      <span className="text-[10px] text-slate-400 flex items-center space-x-0.5">
                        <Sparkles className="w-2.5 h-2.5 text-blue-500" />
                        <span>Sugerencia predictiva</span>
                      </span>
                    </label>
                    <input
                      type="text"
                      list="category-list"
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      required
                      placeholder="Ej: Alimentación, Transporte..."
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-md text-slate-800 focus:bg-white focus:outline-hidden focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                    />
                    <datalist id="category-list">
                      {categorySuggestions.map((cat, idx) => (
                        <option key={idx} value={cat} />
                      ))}
                    </datalist>
                  </div>

                  {/* Importe monetario exacto */}
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">
                      Importe (€) *
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={amountStr}
                      onChange={(e) => setAmountStr(e.target.value)}
                      required
                      placeholder="0.00"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-md font-mono font-medium text-slate-900 focus:bg-white focus:outline-hidden focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-4">
                  {/* Fecha */}
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Fecha</label>
                    <input
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-md text-slate-800 focus:bg-white focus:outline-hidden focus:border-blue-500"
                    />
                  </div>

                  {/* Método de pago */}
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Método de pago</label>
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-md text-slate-800 focus:bg-white focus:outline-hidden focus:border-blue-500"
                    >
                      <option value="tarjeta">Tarjeta</option>
                      <option value="transferencia">Transferencia</option>
                      <option value="domiciliacion">Domiciliación</option>
                      <option value="efectivo">Efectivo</option>
                      <option value="otro">Otro</option>
                    </select>
                  </div>

                  {/* Estado */}
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Estado</label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value as ExpenseStatus)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-md text-slate-800 focus:bg-white focus:outline-hidden focus:border-blue-500"
                    >
                      <option value="liquidado">Liquidado</option>
                      <option value="pendiente">Pendiente</option>
                      <option value="programado">Programado</option>
                    </select>
                  </div>
                </div>

                {/* Etiquetas y Factura de referencia */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">
                      Etiquetas (separadas por coma)
                    </label>
                    <input
                      type="text"
                      value={tagsStr}
                      onChange={(e) => setTagsStr(e.target.value)}
                      placeholder="hogar, oficina, trimestral..."
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-md text-slate-800 focus:bg-white focus:outline-hidden focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block font-medium text-slate-700 mb-1">
                      Factura / Referencia contable
                    </label>
                    <input
                      type="text"
                      value={invoiceRef}
                      onChange={(e) => setInvoiceRef(e.target.value)}
                      placeholder="Ej: FAC-2026-0042"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-md text-slate-800 focus:bg-white focus:outline-hidden focus:border-blue-500"
                    />
                  </div>
                </div>

                {/* Notas adicionales */}
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Notas adicionales y observaciones
                  </label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Detalles sobre el proveedor o justificación..."
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-md text-slate-800 focus:bg-white focus:outline-hidden focus:border-blue-500"
                  />
                </div>

                {/* Flags: Deducible y Recurrente */}
                <div className="flex items-center space-x-6 pt-2">
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isDeductible}
                      onChange={(e) => setIsDeductible(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-slate-700 font-medium">Gasto deducible (fiscal / empresa)</span>
                  </label>

                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isRecurring}
                      onChange={(e) => setIsRecurring(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-slate-700 font-medium">Gasto fijo o recurrente</span>
                  </label>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Fecha límite de pago</label>
                    <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-md" />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Fecha de caducidad</label>
                    <input type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-md" />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Avisar días antes</label>
                    <input type="number" min={0} max={90} value={reminderDaysBefore}
                      onChange={(e) => setReminderDaysBefore(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-md" />
                  </div>
                </div>

                {['Agua', 'Electricidad', 'Gas'].includes(category) && (
                  <div className="grid grid-cols-4 gap-3 p-3 rounded-lg border border-slate-200 bg-slate-50">
                    <div>
                      <label className="block font-medium text-slate-700 mb-1">Cantidad</label>
                      <input type="number" step="0.01" value={consumptionQty}
                        onChange={(e) => setConsumptionQty(e.target.value)}
                        className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded text-xs" />
                    </div>
                    <div>
                      <label className="block font-medium text-slate-700 mb-1">Unidad</label>
                      <select value={consumptionUnit} onChange={(e) => setConsumptionUnit(e.target.value as 'm3' | 'kWh' | 'L' | 'kg')}
                        className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded text-xs">
                        <option value="m3">m³</option><option value="kWh">kWh</option><option value="L">L</option><option value="kg">kg</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-medium text-slate-700 mb-1">Periodo desde</label>
                      <input type="date" value={periodStart} onChange={(e) => setPeriodStart(e.target.value)}
                        className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded text-xs" />
                    </div>
                    <div>
                      <label className="block font-medium text-slate-700 mb-1">Periodo hasta</label>
                      <input type="date" value={periodEnd} onChange={(e) => setPeriodEnd(e.target.value)}
                        className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded text-xs" />
                    </div>
                  </div>
                )}

                <div className="pt-4 flex items-center justify-between border-t border-slate-100">
                  <div className="text-[11px] text-slate-500">
                    Los cambios se guardan de inmediato en el almacenamiento local.
                  </div>

                  <button
                    type="submit"
                    className="flex items-center space-x-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md text-xs transition-colors shadow-xs"
                  >
                    {savedSuccess ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>¡Guardado!</span>
                      </>
                    ) : (
                      <span>Guardar Cambios</span>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        ) : (
          <div className="flex-1 max-w-2xl bg-white border border-slate-200 rounded-xl p-12 text-center text-slate-500 flex flex-col items-center justify-center">
            <FileText className="w-10 h-10 text-slate-300 mb-3" />
            <h3 className="font-semibold text-slate-700 text-sm mb-1">Ningún gasto seleccionado</h3>
            <p className="text-xs text-slate-400 max-w-xs mb-4">
              Selecciona uno de los registros de la lista lateral o de la vista tabla para editar sus detalles.
            </p>
          </div>
        )}

        {/* Panel Lateral Derecho: Resumen Visual y Métricas de la Página */}
        <div className="w-72 space-y-4">
          {selectedExpense?.receiptImageId && (
            <SavedReceiptPreview
              receiptId={selectedExpense.receiptImageId}
              fileName={selectedExpense.receiptFileName}
            />
          )}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
            <div className="flex items-center space-x-2 pb-3 border-b border-slate-100">
              <PieChart className="w-4 h-4 text-blue-600" />
              <h3 className="font-semibold text-slate-800 text-xs">Desglose por Categoría</h3>
            </div>

            <div className="mt-3 space-y-3">
              {categoryBreakdown.length === 0 ? (
                <p className="text-xs text-slate-400">Sin datos en esta página</p>
              ) : (
                categoryBreakdown.map((item, idx) => (
                  <div key={idx} className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="font-medium text-slate-700">{item.category}</span>
                      <span className="font-mono text-slate-900 font-semibold">{formatCurrency(item.cents)}</span>
                    </div>
                    {/* Barra de progreso minimalista */}
                    <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                      <div
                        className="bg-blue-600 h-1.5 rounded-full"
                        style={{ width: `${item.percentage}%` }}
                      />
                    </div>
                    <div className="text-right text-[10px] text-slate-400">
                      {item.percentage}% del total
                    </div>
                  </div>
                ))
              )}
              {selectedExpense?.consumption?.periodStart && selectedExpense.consumption.periodEnd && (
  <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs text-xs">
    <h4 className="font-semibold text-slate-800 mb-2">Análisis de consumo</h4>
    {(() => {
      const days = Math.max(1, Math.round(
        (new Date(selectedExpense?.consumption?.periodEnd || '').getTime() -
         new Date(selectedExpense?.consumption?.periodStart || '').getTime()) / 86400000
      ));
      const eurosPerDay = (selectedExpense?.amountCents || 0) / 100 / days;
      const unitsPerDay = (selectedExpense?.consumption?.quantity || 0) / days;
      return (
        <div className="space-y-1">
          <div className="flex justify-between">
            <span className="text-slate-500">Días facturados</span>
            <span className="font-mono font-semibold">{days}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Coste diario</span>
            <span className="font-mono font-semibold text-blue-700">
              {eurosPerDay.toFixed(2)} €/día
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Consumo diario</span>
            <span className="font-mono font-semibold">
              {unitsPerDay.toFixed(3)} {selectedExpense?.consumption?.unit}/día
            </span>
          </div>
        </div>
      );
    })()}
  </div>
)}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
            <button onClick={() => setCompareYear((value) => !value)} className="text-xs text-blue-600">
              {compareYear ? 'Ocultar' : 'Comparar con'} {previousYear}
            </button>
            {compareYear && (
              <div className="mt-3 space-y-2">
                {yoyBreakdown.map((row) => (
                  <div key={row.category} className="text-xs">
                    <div className="flex justify-between">
                      <span>{row.category}</span>
                      <span className={`font-mono font-semibold ${row.delta >= 0 ? 'text-red-700' : 'text-emerald-700'}`}>
                        {formatCurrency(row.delta)}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {previousYear}: {formatCurrency(row.previousCents)} → Actual: {formatCurrency(row.currentCents)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs text-xs space-y-2">
            <h4 className="font-semibold text-slate-800">Atajos de teclado recomendados</h4>
            <div className="space-y-1 text-slate-600 text-[11px]">
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span>Nuevo gasto:</span>
                <kbd className="px-1.5 py-0.5 bg-slate-100 border border-slate-300 rounded text-[10px] font-mono">Alt + N</kbd>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span>Alternar a Tabla:</span>
                <kbd className="px-1.5 py-0.5 bg-slate-100 border border-slate-300 rounded text-[10px] font-mono">Alt + 1</kbd>
              </div>
              <div className="flex justify-between py-1">
                <span>Alternar a Interfaz:</span>
                <kbd className="px-1.5 py-0.5 bg-slate-100 border border-slate-300 rounded text-[10px] font-mono">Alt + 2</kbd>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const SavedReceiptPreview: React.FC<{ receiptId: string; fileName?: string }> = ({ receiptId, fileName }) => {
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setImageDataUrl(null);
    setLoadError(null);
    void ReceiptStorageService.getReceipt(receiptId)
      .then((receipt) => {
        if (!active) return;
        if (!receipt) {
          setLoadError('La imagen vinculada ya no está disponible en este dispositivo.');
          return;
        }
        setImageDataUrl(receipt.dataUrl);
      })
      .catch(() => {
        if (active) setLoadError('No se pudo cargar la imagen local del ticket.');
      });
    return () => {
      active = false;
    };
  }, [receiptId]);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <h3 className="mb-2 text-xs font-semibold text-slate-800">Ticket adjunto</h3>
      {imageDataUrl ? (
        <img src={imageDataUrl} alt={fileName || 'Ticket vinculado al gasto'} className="max-h-52 w-full rounded border border-slate-100 bg-slate-50 object-contain" />
      ) : (
        <p className="text-[11px] text-slate-500">{loadError || 'Cargando imagen guardada…'}</p>
      )}
      {fileName && <p className="mt-2 break-all text-[10px] text-slate-400">{fileName}</p>}
    </div>
  );
};
