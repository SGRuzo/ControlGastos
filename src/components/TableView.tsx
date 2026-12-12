import React, { useMemo, useState } from 'react';
import { useExpenses } from '../context/ExpenseContext';
import type { Expense } from '../types/expense';
import { formatCurrency, sumCents } from '../utils/money';
import { 
  Search, 
  Filter, 
  ChevronDown, 
  ChevronUp, 
  Copy, 
  Trash2, 
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  X
} from 'lucide-react';

export const TableView: React.FC = () => {
  const {
    filteredExpenses,
    sheetExpenses,
    selectedExpenseId,
    setSelectedExpenseId,
    setCurrentView,
    deleteExpense,
    duplicateExpense,
    filter,
    setFilter,
    resetFilter,
    categorySuggestions,
    activeSheet
  } = useExpenses();

  // Estado de ordenación
  const [sortField, setSortField] = useState<keyof Expense>('date');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');

  // Paginación
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 12;

  // Manejo de ordenación
  const handleSort = (field: keyof Expense) => {
    if (sortField === field) {
      setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const sortedExpenses = useMemo(() => {
    return [...filteredExpenses].sort((a, b) => {
      let aVal = a[sortField];
      let bVal = b[sortField];

      if (typeof aVal === 'string') {
        aVal = aVal.toLowerCase();
        bVal = (bVal as string).toLowerCase();
      }

      if (aVal === undefined || aVal === null) return 1;
      if (bVal === undefined || bVal === null) return -1;

      if (aVal < bVal) return sortDirection === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });
  }, [filteredExpenses, sortField, sortDirection]);

  // Registros paginados
  const totalPages = Math.max(1, Math.ceil(sortedExpenses.length / pageSize));
  const paginatedExpenses = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedExpenses.slice(start, start + pageSize);
  }, [sortedExpenses, currentPage, pageSize]);

  // Cálculos precisos sin errores de punto flotante
  const totalPageCents = useMemo(() => {
    return sumCents(paginatedExpenses.map(e => e.amountCents));
  }, [paginatedExpenses]);

  const totalFilteredCents = useMemo(() => {
    return sumCents(filteredExpenses.map(e => e.amountCents));
  }, [filteredExpenses]);

  const totalSheetCents = useMemo(() => {
    return sumCents(sheetExpenses.map(e => e.amountCents));
  }, [sheetExpenses]);


  return (
    <div className="flex flex-col h-full bg-white select-none">
      {/* Barra de Filtros y Búsqueda Predictiva */}
      <div className="p-3 border-b border-slate-200 bg-slate-50/50 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center space-x-2 flex-1 min-w-[280px]">
          <div className="relative w-full max-w-sm">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar por concepto, nota, categoría o etiqueta..."
              value={filter.search}
              onChange={(e) => {
                setFilter(prev => ({ ...prev, search: e.target.value }));
                setCurrentPage(1);
              }}
              className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-300 rounded-md text-xs placeholder-slate-400 focus:outline-hidden focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
            />
            {filter.search && (
              <button
                onClick={() => setFilter(prev => ({ ...prev, search: '' }))}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <div className="flex items-center space-x-1 text-slate-600">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={filter.category}
              onChange={(e) => {
                setFilter(prev => ({ ...prev, category: e.target.value }));
                setCurrentPage(1);
              }}
              className="bg-white border border-slate-300 rounded-md px-2 py-1.5 text-xs text-slate-700 outline-hidden"
            >
              <option value="ALL">Todas las categorías</option>
              {categorySuggestions.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
            <select value={filter.paymentMethod}
  onChange={e => { setFilter(prev => ({ ...prev, paymentMethod: e.target.value })); setCurrentPage(1); }}
  className="bg-white border border-slate-300 rounded-md px-2 py-1.5 text-xs">
  <option value="ALL">Todos los métodos</option>
  <option value="tarjeta">Tarjeta</option>
  <option value="efectivo">Efectivo</option>
  <option value="transferencia">Transferencia</option>
  <option value="domiciliacion">Domiciliación</option>
  <option value="otro">Otro</option>
</select>

            <select
              value={filter.status}
              onChange={(e) => {
                setFilter(prev => ({ ...prev, status: e.target.value }));
                setCurrentPage(1);
              }}
              className="bg-white border border-slate-300 rounded-md px-2 py-1.5 text-xs text-slate-700 outline-hidden"
            >
              <option value="ALL">Todos los estados</option>
              <option value="liquidado">Liquidado</option>
              <option value="pendiente">Pendiente</option>
              <option value="programado">Programado</option>
            </select>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          {(filter.search || filter.category !== 'ALL' || filter.status !== 'ALL') && (
            <button
              onClick={resetFilter}
              className="text-xs text-blue-600 hover:text-blue-800 font-medium flex items-center space-x-1"
            >
              <SlidersHorizontal className="w-3 h-3" />
              <span>Limpiar filtros</span>
            </button>
          )}

          <div className="text-slate-500 text-xs">
            Mostrando <span className="font-semibold text-slate-800">{filteredExpenses.length}</span> de {sheetExpenses.length} apuntes
          </div>
        </div>
      </div>

      {/* Contenedor de la Tabla */}
      <div className="flex-1 overflow-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-slate-100 text-slate-600 sticky top-0 border-b border-slate-200 z-10 font-semibold">
            <tr>
              <th
                onClick={() => handleSort('date')}
                className="py-2.5 px-3 cursor-pointer hover:bg-slate-200/70 transition-colors w-28"
              >
                <div className="flex items-center space-x-1">
                  <span>Fecha</span>
                  {sortField === 'date' && (
                    sortDirection === 'asc' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />
                  )}
                </div>
              </th>

              <th
                onClick={() => handleSort('concept')}
                className="py-2.5 px-3 cursor-pointer hover:bg-slate-200/70 transition-colors"
              >
                <div className="flex items-center space-x-1">
                  <span>Concepto</span>
                  {sortField === 'concept' && (
                    sortDirection === 'asc' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />
                  )}
                </div>
              </th>

              <th
                onClick={() => handleSort('category')}
                className="py-2.5 px-3 cursor-pointer hover:bg-slate-200/70 transition-colors w-36"
              >
                <div className="flex items-center space-x-1">
                  <span>Categoría</span>
                  {sortField === 'category' && (
                    sortDirection === 'asc' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />
                  )}
                </div>
              </th>

              <th
                onClick={() => handleSort('amountCents')}
                className="py-2.5 px-3 text-right cursor-pointer hover:bg-slate-200/70 transition-colors w-32"
              >
                <div className="flex items-center justify-end space-x-1">
                  <span>Importe</span>
                  {sortField === 'amountCents' && (
                    sortDirection === 'asc' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />
                  )}
                </div>
              </th>

              <th className="py-2.5 px-3 w-28">Método</th>
              <th className="py-2.5 px-3 w-28">Estado</th>
              <th className="py-2.5 px-3 w-24 text-center">Detalle</th>
              <th className="py-2.5 px-3 w-20 text-right">Acciones</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">
            {paginatedExpenses.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-12 text-center text-slate-500">
                  <div className="max-w-sm mx-auto space-y-1">
                    <p className="font-medium text-slate-700">No hay gastos que coincidan con la búsqueda</p>
                    <p className="text-slate-400 text-xs">
                      {sheetExpenses.length === 0
                        ? `Esta página (${activeSheet?.name}) aún no tiene gastos registrados.`
                        : 'Prueba a cambiar los filtros o el texto de búsqueda.'}
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              paginatedExpenses.map((expense) => {
                const isSelected = expense.id === selectedExpenseId;

                return (
                  <tr
                    key={expense.id}
                    onClick={() => setSelectedExpenseId(expense.id)}
                    className={`transition-colors cursor-pointer group ${
                      isSelected ? 'bg-blue-50/70 hover:bg-blue-50' : 'hover:bg-slate-50/80'
                    }`}
                  >
                    <td className="py-2.5 px-3 text-slate-600 font-mono text-[11px]">
                      {expense.date}
                    </td>

                    <td className="py-2.5 px-3 font-medium text-slate-900">
                      <div className="flex flex-col">
                        <span>{expense.concept}</span>
                        {expense.notes && (
                          <span className="text-[11px] text-slate-400 font-normal truncate max-w-md">
                            {expense.notes}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-2.5 px-3 text-slate-700">
                      <span className="inline-block bg-slate-100 text-slate-700 px-2 py-0.5 rounded text-[11px]">
                        {expense.category}
                      </span>
                    </td>

                    <td className="py-2.5 px-3 text-right font-semibold text-slate-900 font-mono text-xs">
                      {formatCurrency(expense.amountCents)}
                    </td>

                    <td className="py-2.5 px-3 text-slate-600 capitalize text-[11px]">
                      {expense.paymentMethod}
                    </td>

                    <td className="py-2.5 px-3">
                      <span className={`inline-block px-2 py-0.5 rounded text-[11px] font-medium capitalize ${
                        expense.status === 'liquidado'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/50'
                          : expense.status === 'pendiente'
                          ? 'bg-amber-50 text-amber-700 border border-amber-200/50'
                          : 'bg-blue-50 text-blue-700 border border-blue-200/50'
                      }`}>
                        {expense.status}
                      </span>
                    </td>

                    <td className="py-2.5 px-3 text-center">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedExpenseId(expense.id);
                          setCurrentView('details');
                        }}
                        className="p-1 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"
                        title="Abrir ficha completa en Vista Interfaz"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                    </td>

                    <td className="py-2.5 px-3 text-right">
                      <div className="flex items-center justify-end space-x-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            duplicateExpense(expense.id);
                          }}
                          className="p-1 text-slate-400 hover:text-slate-700 rounded hover:bg-slate-100"
                          title="Duplicar gasto"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteExpense(expense.id);
                          }}
                          className="p-1 text-slate-400 hover:text-red-600 rounded hover:bg-red-50"
                          title="Eliminar gasto (con opción de deshacer)"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Barra de Resumen Financiero y Paginación */}
      <div className="bg-slate-50 border-t border-slate-200 px-4 py-2 flex flex-wrap items-center justify-between text-xs gap-3">
        <div className="flex items-center space-x-6">
          <div>
            <span className="text-slate-500">Subtotal en página:</span>{' '}
            <span className="font-semibold text-slate-900 font-mono">{formatCurrency(totalPageCents)}</span>
          </div>

          <div className="h-3 w-px bg-slate-300" />

          <div>
            <span className="text-slate-500">Total filtrado:</span>{' '}
            <span className="font-semibold text-slate-900 font-mono">{formatCurrency(totalFilteredCents)}</span>
          </div>

          <div className="h-3 w-px bg-slate-300" />

          <div>
            <span className="text-slate-500">Total acumulado página ({activeSheet?.name}):</span>{' '}
            <span className="font-bold text-blue-700 font-mono">{formatCurrency(totalSheetCents)}</span>
          </div>
        </div>

        {/* Controles de paginación */}
        {totalPages > 1 && (
          <div className="flex items-center space-x-2">
            <span className="text-slate-500">
              Página {currentPage} de {totalPages}
            </span>
            <div className="flex items-center space-x-1">
              <button
                disabled={currentPage === 1}
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                className="p-1 rounded border border-slate-300 bg-white text-slate-600 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50"
                title="Página anterior"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                className="p-1 rounded border border-slate-300 bg-white text-slate-600 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50"
                title="Página siguiente"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
