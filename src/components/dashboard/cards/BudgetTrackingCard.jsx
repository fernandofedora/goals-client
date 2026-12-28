import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import DashboardBudgets from '../../budgets/DashboardBudgets';
import { useCurrency } from '../../../context/CurrencyContext';
import { getPref, setPref } from '../../../utils/userStorage';
import { PANEL } from './panel';

const toggleClass = (on) =>
  on
    ? 'bg-indigo-600 text-white'
    : 'bg-white dark:bg-slate-800 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-slate-700';

/** The month's budget against what was spent, or the budgets per category. */
export default function BudgetTrackingCard({ data }) {
  const { t } = useTranslation();
  const { money } = useCurrency();
  const { summary, filters, refreshTick } = data;
  const [view, setView] = useState(() => getPref('dashboard_budget_view', 'monthly'));

  useEffect(() => {
    setPref('dashboard_budget_view', view);
  }, [view]);

  // Budgets are monthly; only meaningful when a specific month/year is selected.
  const isMonthSelected =
    filters.filterMode === 'period' && filters.period !== 'all' && filters.period !== 'year';

  const progress = useMemo(() => {
    const budget = Number(summary?.budgetAmount || 0);
    const actual = Number(summary?.totals?.expense || 0);
    const remaining = budget - actual;
    const consumedPercent = budget > 0 ? Math.round((actual / budget) * 100) : 0;
    return { budget, actual, remaining, consumedPercent };
  }, [summary]);

  const barColor =
    progress.remaining < 0 ||
    (progress.budget > 0 && 100 - progress.consumedPercent <= 10)
      ? 'bg-rose-500'
      : progress.budget > 0 && 100 - progress.consumedPercent <= 30
        ? 'bg-amber-500'
        : 'bg-emerald-500';

  return (
    <div className={PANEL}>
      <div className="flex items-center justify-between mb-4 gap-3 flex-wrap">
        <div>
          <h3 className="text-base font-semibold">{t('dashboard.budgetTracking')}</h3>
          <p className="text-xs text-gray-400">
            {view === 'monthly'
              ? t('dashboard.budgetMonthlySub')
              : t('dashboard.budgetCategorySub')}
          </p>
        </div>
        <div className="flex rounded-lg border border-[var(--border)] overflow-hidden text-xs font-medium">
          <button
            id="budget-view-monthly"
            onClick={() => setView('monthly')}
            className={`min-h-11 sm:min-h-0 px-3 py-1.5 transition-colors ${toggleClass(view === 'monthly')}`}
          >
            {t('dashboard.monthlyBudget')}
          </button>
          <button
            id="budget-view-category"
            onClick={() => setView('category')}
            className={`min-h-11 sm:min-h-0 px-3 py-1.5 transition-colors border-l border-[var(--border)] ${toggleClass(view === 'category')}`}
          >
            {t('dashboard.categoryBudgets')}
          </button>
        </div>
      </div>

      {view === 'monthly' &&
        (!isMonthSelected ? (
          <p className="text-sm text-gray-400">{t('dashboard.selectMonthCompare')}</p>
        ) : summary?.budgetAmount == null ? (
          <p className="text-sm text-gray-400">{t('dashboard.noBudgetMonth')}</p>
        ) : (
          <div className="space-y-3">
            <div className="flex justify-between text-sm">
              <span className="text-gray-500 dark:text-gray-400">
                {t('dashboard.budgetLabel')}{' '}
                <span className="font-semibold text-gray-800 dark:text-white">
                  {money(progress.budget)}
                </span>
              </span>
              <span className="text-gray-500 dark:text-gray-400">
                {t('dashboard.spent')}{' '}
                <span className="font-semibold text-rose-600">{money(progress.actual)}</span>
              </span>
              <span className="text-gray-500 dark:text-gray-400">
                {t('dashboard.remaining')}{' '}
                <span
                  className={`font-semibold ${progress.remaining < 0 ? 'text-rose-600' : 'text-emerald-600'}`}
                >
                  {money(progress.remaining)}
                </span>
              </span>
            </div>
            <div className="w-full h-3 bg-gray-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-3 ${barColor} rounded-full transition-all duration-700`}
                style={{ width: `${Math.min(progress.consumedPercent, 100)}%` }}
              />
            </div>
            <p className="text-xs text-gray-400">
              {progress.consumedPercent > 100
                ? t('dashboard.consumedOver', { pct: progress.consumedPercent })
                : t('dashboard.consumed', { pct: progress.consumedPercent })}
            </p>
          </div>
        ))}

      {view === 'category' && <DashboardBudgets refreshKey={refreshTick} />}
    </div>
  );
}
