import React, { useMemo } from 'react';
import { useExpenses } from '../context/ExpenseContext';
import { formatCurrency } from '../utils/money';
import { AlertTriangle, Clock, CalendarCheck } from 'lucide-react';

export const UpcomingPaymentsView: React.FC = () => {
  const { expenses, setSelectedExpenseId, setCurrentView } = useExpenses();

  const groups = useMemo(() => {
    const overdue: typeof expenses = [];
    const soon: typeof expenses = [];
    const later: typeof expenses = [];

    const now = new Date();
    expenses.forEach((e) => {
      if (e.status === 'liquidado') return;
      const target = e.dueDate || e.expiryDate;
      if (!target) return;

      const targetDate = new Date(target);
      const diffDays = Math.ceil((targetDate.getTime() - now.getTime()) / 86400000);
      const reminder = e.reminderDaysBefore ?? 7;

      if (diffDays < 0) overdue.push(e);
      else if (diffDays <= reminder) soon.push(e);
      else if (diffDays <= 30) later.push(e);
    });

    const sortByTarget = (a: any, b: any) =>
      (a.dueDate || a.expiryDate).localeCompare(b.dueDate || b.expiryDate);

    return {
      overdue: overdue.sort(sortByTarget),
      soon: soon.sort(sortByTarget),
      later: later.sort(sortByTarget),
    };
  }, [expenses]);

  const renderItem = (e: any, variant: 'red' | 'amber' | 'slate') => {
    const target = e.dueDate || e.expiryDate;
    const label = e.dueDate ? 'Vence' : 'Caduca';
    const colors = {
      red: 'border-red-200 bg-red-50 text-red-900',
      amber: 'border-amber-200 bg-amber-50 text-amber-900',
      slate: 'border-slate-200 bg-white text-slate-800',
    }[variant];

    return (
      <div
        key={e.id}
        onClick={() => {
          setSelectedExpenseId(e.id);
          setCurrentView('details');
        }}
        className={`cursor-pointer rounded-lg border p-3 text-xs flex justify-between items-center hover:shadow-sm transition ${colors}`}
      >
        <div>
          <div className="font-medium">{e.concept}</div>
          <div className="text-[11px] opacity-80">
            {label}: {target} · {e.category}
          </div>
        </div>
        <div className="font-mono font-semibold">{formatCurrency(e.amountCents)}</div>
      </div>
    );
  };

  return (
    <div className="h-full overflow-auto bg-slate-50 p-6 space-y-6">
      <div>
        <h2 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-red-600" />
          Vencidos ({groups.overdue.length})
        </h2>
        <div className="space-y-2">
          {groups.overdue.length === 0 ? (
            <p className="text-xs text-slate-400">Nada vencido. 👌</p>
          ) : (
            groups.overdue.map((e) => renderItem(e, 'red'))
          )}
        </div>
      </div>

      <div>
        <h2 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
          <Clock className="w-4 h-4 text-amber-600" />
          Próximos 7 días ({groups.soon.length})
        </h2>
        <div className="space-y-2">
          {groups.soon.length === 0 ? (
            <p className="text-xs text-slate-400">Sin vencimientos inmediatos.</p>
          ) : (
            groups.soon.map((e) => renderItem(e, 'amber'))
          )}
        </div>
      </div>

      <div>
        <h2 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
          <CalendarCheck className="w-4 h-4 text-slate-600" />
          Próximos 30 días ({groups.later.length})
        </h2>
        <div className="space-y-2">
          {groups.later.map((e) => renderItem(e, 'slate'))}
        </div>
      </div>
    </div>
  );
};