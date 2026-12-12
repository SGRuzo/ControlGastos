import React, { useMemo } from 'react';
import { useExpenses } from '../context/ExpenseContext';
import { formatCurrency, sumCents } from '../utils/money';

export const MerchantBreakdownView: React.FC = () => {
  const { sheetExpenses } = useExpenses();

  const breakdown = useMemo(() => {
    const map = new Map<string, { cents: number; count: number }>();
    sheetExpenses.filter(e => e.type === 'expense').forEach(e => {
      const key = e.merchant || e.concept;
      const prev = map.get(key) || { cents: 0, count: 0 };
      map.set(key, { cents: prev.cents + e.amountCents, count: prev.count + 1 });
    });
    return Array.from(map.entries())
      .map(([name, v]) => ({ name, ...v }))
      .sort((a, b) => b.cents - a.cents);
  }, [sheetExpenses]);

  const totalCents = sumCents(sheetExpenses.filter(e => e.type === 'expense').map(e => e.amountCents));

  return (
    <div className="h-full overflow-auto bg-slate-50 p-6">
      <h2 className="text-sm font-semibold text-slate-900 mb-4">Gasto por comercio</h2>
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        {breakdown.map(item => {
          const pct = totalCents > 0 ? Math.round((item.cents / totalCents) * 100) : 0;
          return (
            <div key={item.name}>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-medium text-slate-700">
                  {item.name} <span className="text-slate-400">({item.count})</span>
                </span>
                <span className="font-mono font-semibold">{formatCurrency(item.cents)}</span>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                <div className="bg-emerald-600 h-1.5 rounded-full" style={{ width: `${pct}%` }} />
              </div>
              <div className="text-right text-[10px] text-slate-400 mt-0.5">{pct}%</div>
            </div>
          );
        })}
      </div>
    </div>
  );
};