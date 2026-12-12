import React, { useMemo, useState } from 'react';
import { useExpenses } from '../context/ExpenseContext';
import type { PaymentMethod, ReceiptLineItem } from '../types/expense';
import { formatCurrency, parseAmountToCents, centsToDecimalString, sumCents } from '../utils/money';
import { AlertCircle, Plus, Trash2, X } from 'lucide-react';

export const ScannedReceiptReview: React.FC = () => {
  const {
    activeSheetId,
    pendingScannedReceipt,
    saveScannedExpense,
    setPendingScannedReceipt,
    setCurrentView,
    setNotification,
  } = useExpenses();

  // Inicialización de estados desde el ticket parseado
  const [merchant, setMerchant] = useState(() => {
    const value = pendingScannedReceipt?.parsed.merchant ?? '';
    return value === 'Comercio no identificado' ? '' : value;
  });
  const [category, setCategory] = useState(() => pendingScannedReceipt?.parsed.suggestedCategory ?? '');
  const [date, setDate] = useState(() => pendingScannedReceipt?.parsed.date ?? '');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(() => pendingScannedReceipt?.parsed.paymentMethod ?? 'tarjeta');
  const [amount, setAmount] = useState(() => centsToDecimalString(pendingScannedReceipt?.parsed.totalCents ?? 0));
  const [lineItems, setLineItems] = useState<ReceiptLineItem[]>(() => pendingScannedReceipt?.parsed.lineItems ?? []);

  // Estados de impuestos
  const [taxableBase, setTaxableBase] = useState(() => {
    const value = pendingScannedReceipt?.parsed.taxableBaseCents;
    return value === undefined ? '' : centsToDecimalString(value);
  });
  const [taxRate, setTaxRate] = useState(() => {
    const value = pendingScannedReceipt?.parsed.taxRatePercent;
    return value === undefined ? '' : String(value);
  });
  const [taxAmount, setTaxAmount] = useState(() => {
    const value = pendingScannedReceipt?.parsed.taxAmountCents;
    return value === undefined ? '' : centsToDecimalString(value);
  });

  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Cálculos derivados
  const linesSumCents = useMemo(
    () => sumCents(lineItems.map((item) => item.amountCents)),
    [lineItems],
  );
  const totalCents = parseAmountToCents(amount);
  const taxableBaseCents = taxableBase ? parseAmountToCents(taxableBase) : undefined;
  const taxAmountCents = taxAmount ? parseAmountToCents(taxAmount) : undefined;
  const taxRatePercent = taxRate ? Number(taxRate) : undefined;

  // Lógica de discrepancia (Tolerancia de 10 céntimos para evitar falsos positivos)
  const discrepancy = useMemo(() => {
    // 1. Validar suma de productos (solo si hay productos)
    if (lineItems.length > 0 && totalCents > 0 && Math.abs(linesSumCents - totalCents) > 10) {
      return {
        type: 'lines',
        cents: totalCents - linesSumCents,
        message: `La suma de los productos (${formatCurrency(linesSumCents)}) no cuadra con el total (${formatCurrency(totalCents)}).`
      };
    }
    // 2. Validar Base + IVA
    if (taxableBaseCents !== undefined && taxAmountCents !== undefined && totalCents > 0) {
      if (Math.abs((taxableBaseCents + taxAmountCents) - totalCents) > 10) {
        return {
          type: 'tax',
          cents: totalCents - taxableBaseCents - taxAmountCents,
          message: `La Base Imponible + IVA no cuadra con el Total (${formatCurrency(totalCents)}).`
        };
      }
    }
    return null;
  }, [lineItems.length, linesSumCents, taxableBaseCents, taxAmountCents, totalCents]);

  if (!pendingScannedReceipt) return null;

  // Handlers
  const updateLine = (id: string, patch: Partial<ReceiptLineItem>) => {
    setLineItems((items) => items.map((item) => item.id === id ? { ...item, ...patch } : item));
  };

  const handleClearLines = () => {
    setLineItems([]);
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!merchant.trim() || !date || totalCents <= 0) {
      setErrorMessage('Completa el comercio, la fecha y un importe total mayor que cero antes de guardar.');
      return;
    }

    setIsSaving(true);
    setErrorMessage(null);
    try {
      await saveScannedExpense({
        type: 'expense',
        sheetId: activeSheetId,
        concept: merchant.trim(),
        category: category.trim() || 'General',
        amountCents: totalCents,
        date,
        paymentMethod,
        status: 'liquidado',
        tags: [],
        notes: '',
        isDeductible: false,
        isRecurring: false,
        subCharges: lineItems.map((item) => ({
          concept: item.description,
          amountCents: item.amountCents,
        })),
        hasPhysicalReceipt: true,
        receiptLineItems: lineItems,
        taxSummary: {
          taxableBaseCents,
          taxRatePercent,
          taxAmountCents,
          detectedTotalCents: totalCents,
          linesSumCents,
          hasDiscrepancy: Boolean(discrepancy),
          discrepancyCents: discrepancy?.cents ?? 0,
        },
      }, {
        dataUrl: pendingScannedReceipt.originalDataUrl,
        fileName: pendingScannedReceipt.fileName,
        mimeType: pendingScannedReceipt.mimeType,
      });
      setCurrentView('details');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'No se pudo guardar el ticket en este dispositivo.';
      setErrorMessage(`${message} El gasto no se ha guardado.`);
      setNotification({ message: 'No se pudo guardar el ticket. Comprueba el almacenamiento disponible e inténtalo de nuevo.', type: 'warning' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    setPendingScannedReceipt(null);
    setCurrentView('table');
  };

  return (
    <div className="h-full overflow-auto bg-slate-50 p-4">
      <div className="mx-auto grid min-h-full max-w-7xl grid-cols-1 gap-4 xl:grid-cols-[minmax(300px,0.8fr)_minmax(500px,1.2fr)]">

        {/* Panel Izquierdo: Imagen Original */}
        <section className="flex min-h-[360px] flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="mb-2 text-sm font-semibold text-slate-900">Imagen Original</h2>
          <div className="flex flex-1 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
            <img
              src={pendingScannedReceipt.originalDataUrl}
              alt={`Vista previa de ${pendingScannedReceipt.fileName}`}
              className="max-h-[70vh] max-w-full object-contain"
            />
          </div>
          <p className="mt-2 text-[11px] text-slate-500">
            Lectura {pendingScannedReceipt.parsed.engineUsed === 'external-provider' ? 'con proveedor externo' : 'local'}
            {pendingScannedReceipt.parsed.confidence !== undefined ? ` · confianza OCR ${pendingScannedReceipt.parsed.confidence}%` : ''}
          </p>
        </section>

        {/* Panel Derecho: Formulario de Verificación */}
        <form onSubmit={handleSave} className="flex flex-col h-full rounded-xl border border-slate-200 bg-white p-5 shadow-sm">

          <div className="mb-4 flex items-start justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Verificación de Datos</h2>
              <p className="mt-1 text-[11px] text-slate-500">
                {pendingScannedReceipt.parsed.engineUsed === 'external-provider'
                  ? '✨ Extraído con IA (Alta precisión)'
                  : '⚙️ Extraído con OCR Local (Revisa posibles errores)'}
              </p>
            </div>
            <button type="button" onClick={handleCancel} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Cancelar revisión">
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Alertas */}
          {errorMessage && (
            <div role="alert" className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}
          {discrepancy && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <div>
                <p className="font-semibold text-red-800">Atención: Cuentas no cuadran</p>
                <p className="text-red-700 mt-0.5">{discrepancy.message}</p>
              </div>
            </div>
          )}

          {/* Formulario Principal */}
          <div className="grid grid-cols-2 gap-3 mb-4">
            <label className="text-xs font-medium text-slate-700 col-span-2">
              Comercio *
              <input required value={merchant} onChange={e => setMerchant(e.target.value)} className="mt-1 w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 focus:bg-white focus:border-blue-500 outline-none" />
            </label>
            <label className="text-xs font-medium text-slate-700">
              Fecha *
              <input required type="date" value={date} onChange={e => setDate(e.target.value)} className="mt-1 w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 focus:bg-white focus:border-blue-500 outline-none" />
            </label>
            <label className="text-xs font-medium text-slate-700">
              Total (€) *
              <input required type="number" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} className="mt-1 w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 font-mono font-bold text-blue-700 focus:bg-white focus:border-blue-500 outline-none" />
            </label>
            <label className="text-xs font-medium text-slate-700">
              Categoría
              <input value={category} onChange={e => setCategory(e.target.value)} className="mt-1 w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 focus:bg-white focus:border-blue-500 outline-none" />
            </label>
            <label className="text-xs font-medium text-slate-700">
              Método de pago
              <select value={paymentMethod} onChange={e => setPaymentMethod(e.target.value as PaymentMethod)} className="mt-1 w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 focus:bg-white focus:border-blue-500 outline-none">
                <option value="tarjeta">Tarjeta</option>
                <option value="efectivo">Efectivo</option>
                <option value="transferencia">Transferencia</option>
                <option value="domiciliacion">Domiciliación</option>
                <option value="otro">Otro</option>
              </select>
            </label>
          </div>

          {/* Sección de Impuestos */}
          <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 mb-4">
            <h3 className="text-xs font-semibold text-slate-800 mb-2">Desglose de Impuestos (Opcional)</h3>
            <div className="grid grid-cols-3 gap-2">
              <label className="text-[11px] text-slate-600">
                Base Imponible (€)
                <input type="number" step="0.01" value={taxableBase} onChange={e => setTaxableBase(e.target.value)} className="mt-1 w-full rounded border-slate-300 px-2 py-1.5 text-xs focus:border-blue-500 outline-none" />
              </label>
              <label className="text-[11px] text-slate-600">
                IVA (%)
                <input type="number" step="0.01" value={taxRate} onChange={e => setTaxRate(e.target.value)} className="mt-1 w-full rounded border-slate-300 px-2 py-1.5 text-xs focus:border-blue-500 outline-none" />
              </label>
              <label className="text-[11px] text-slate-600">
                Cuota IVA (€)
                <input type="number" step="0.01" value={taxAmount} onChange={e => setTaxAmount(e.target.value)} className="mt-1 w-full rounded border-slate-300 px-2 py-1.5 text-xs focus:border-blue-500 outline-none" />
              </label>
            </div>
          </div>

          {/* Lista de Productos */}
          <div className="flex-1 flex flex-col overflow-hidden mb-4 border border-slate-200 rounded-lg">
            <div className="bg-slate-100 px-3 py-2 flex justify-between items-center text-xs font-semibold text-slate-700 sticky top-0 z-10">
              <div className="flex items-center gap-3">
                <span>Productos ({lineItems.length})</span>
                {lineItems.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearLines}
                    className="text-[10px] text-red-600 hover:text-red-800 underline font-normal transition-colors"
                    title="Eliminar todos los productos detectados por error"
                  >
                    Vaciar lista
                  </button>
                )}
              </div>
              <span className={Math.abs(linesSumCents - totalCents) > 10 && lineItems.length > 0 ? 'text-red-600' : 'text-slate-700'}>
                Suma: {formatCurrency(linesSumCents)}
              </span>
            </div>

            <div className="overflow-y-auto p-2 space-y-2 flex-1 min-h-[150px]">
              {lineItems.length === 0 ? (
                <div className="flex h-full items-center justify-center text-xs text-slate-400 py-4 text-center">
                  No hay productos detectados.<br/>Puedes añadirlos manualmente o dejar el gasto como total único.
                </div>
              ) : (
                lineItems.map((item) => (
                  <div key={item.id} className="flex items-center gap-2">
                    <input
                      value={item.description}
                      onChange={e => updateLine(item.id, { description: e.target.value })}
                      className="flex-1 min-w-0 text-xs px-2 py-1.5 border border-slate-200 rounded focus:border-blue-500 outline-none"
                      placeholder="Nombre del producto"
                    />
                    <input
                      type="number"
                      min="1"
                      value={item.quantity}
                      onChange={e => updateLine(item.id, { quantity: Math.max(1, Number(e.target.value)) })}
                      className="w-12 text-xs px-1 py-1.5 border border-slate-200 rounded text-center focus:border-blue-500 outline-none"
                      title="Cantidad"
                    />
                    <input
                      type="number"
                      step="0.01"
                      value={centsToDecimalString(item.amountCents)}
                      onChange={e => updateLine(item.id, { amountCents: parseAmountToCents(e.target.value) })}
                      className="w-20 text-xs px-2 py-1.5 border border-slate-200 rounded text-right font-mono focus:border-blue-500 outline-none"
                      title="Importe total de la línea"
                    />
                    <button
                      type="button"
                      onClick={() => setLineItems(items => items.filter(i => i.id !== item.id))}
                      className="p-1 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded transition-colors"
                      title="Eliminar producto"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="p-2 border-t border-slate-100 bg-white">
              <button
                type="button"
                onClick={() => setLineItems([...lineItems, { id: `line-${Date.now()}`, description: '', quantity: 1, amountCents: 0 }])}
                className="text-xs text-blue-600 font-medium hover:text-blue-800 flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Añadir producto manualmente
              </button>
            </div>
          </div>

          {/* Botones de Acción */}
          <div className="pt-3 border-t border-slate-100 flex justify-end gap-2 shrink-0">
             <button
               type="button"
               onClick={handleCancel}
               disabled={isSaving}
               className="px-4 py-2 text-xs font-medium text-slate-600 border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-50 transition-colors"
             >
               Descartar ticket
             </button>
             <button
               type="submit"
               disabled={isSaving}
               className="px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 shadow-sm disabled:opacity-50 transition-colors"
             >
               {isSaving ? 'Guardando...' : 'Confirmar y Guardar Gasto'}
             </button>
          </div>
        </form>
      </div>
    </div>
  );
};