import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import Select from '../ui/select';
import DateRangePicker from '../ui/date-range-picker';
import { cn } from '../../lib/utils';
import api from '../../api';
import { useCurrency } from '../../context/CurrencyContext';
import { isRangeActive, summaryParams, toISODate } from '../../hooks/useDashboardData';
import { intlLocale } from '../../utils/dateLocale';
import { PANEL } from './cards/panel';

// Full class names (not `bg-${color}-50`): Tailwind only generates classes it
// can find literally in the source, so interpolated ones rendered unstyled.
const STAT_TONES = {
  emerald: {
    box: 'bg-emerald-50 border-emerald-100',
    label: 'text-emerald-700 dark:text-emerald-400',
    value: 'text-emerald-700',
  },
  rose: {
    box: 'bg-rose-50 border-rose-100',
    label: 'text-rose-700 dark:text-rose-400',
    value: 'text-rose-700',
  },
  indigo: {
    box: 'bg-indigo-50 border-indigo-100',
    label: 'text-indigo-700 dark:text-indigo-400',
    value: 'text-indigo-700',
  },
  amber: {
    box: 'bg-amber-50 border-amber-100',
    label: 'text-amber-800 dark:text-amber-400',
    value: 'text-amber-800',
  },
};

const toggleClass = (on) =>
  on
    ? 'bg-indigo-600 text-white'
    : 'bg-white dark:bg-slate-800 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-slate-700';

function SummaryTiles({ data }) {
  const { t } = useTranslation();
  const { money } = useCurrency();
  const { loading, error, summary, allTimeSummary, filters } = data;

  if (loading)
    return <p className="text-sm text-gray-400 animate-pulse">{t('dashboard.loading')}</p>;
  if (error)
    return (
      <div className="px-3 py-2 rounded-lg bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 text-sm">
        {error === 'loadFailed' ? t('dashboard.loadFailed') : error}
      </div>
    );
  if (!summary) return null;

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      {[
        { label: t('dashboard.income'), value: summary.totals.income, color: 'emerald' },
        { label: t('dashboard.expenses'), value: summary.totals.expense, color: 'rose' },
        {
          label: t('dashboard.balance'),
          value: summary.totals.income - summary.totals.expense,
          color: 'indigo',
        },
        {
          label: t('dashboard.transactions'),
          value: summary.totals.transactions,
          color: 'amber',
          isCount: true,
        },
      ].map(({ label, value, color, isCount }) => {
        const text = isCount ? String(value) : money(value);
        return (
          <div
            key={label}
            className={cn(
              '@container rounded-xl p-4 dark:bg-slate-800 border dark:border-slate-700/60',
              STAT_TONES[color].box,
            )}
          >
            <p
              className={cn(
                'text-xs font-medium uppercase tracking-widest mb-1',
                STAT_TONES[color].label,
              )}
            >
              {label}
            </p>
            {/* Shrinks long amounts ("C$1,235,730.19") to the tile width
                instead of overflowing; short ones keep the full size. */}
            <p
              className={cn(
                'leading-7 sm:leading-8 whitespace-nowrap font-bold dark:text-slate-100 tabular-nums [--max:1.25rem] sm:[--max:1.5rem]',
                STAT_TONES[color].value,
              )}
              style={{
                '--len': text.length,
                fontSize: 'min(var(--max), 100cqi / (var(--len) * 0.62))',
              }}
            >
              {text}
            </p>
          </div>
        );
      })}
      {summary.transfers?.transactions > 0 && (
        <p className="col-span-full text-xs text-gray-600 dark:text-gray-300">
          {t('dashboard.transfersNote', {
            amount: money(Math.max(summary.transfers.out, summary.transfers.in)),
          })}
        </p>
      )}
      {filters.period !== 'all' && allTimeSummary && (
        <div className="rounded-xl p-4 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700/60">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-1">
            {t('dashboard.allTimeBalance')}
          </p>
          <p className="text-2xl font-bold text-slate-700 dark:text-slate-100 tabular-nums">
            {money(allTimeSummary.totals.income - allTimeSummary.totals.expense)}
          </p>
        </div>
      )}
    </div>
  );
}

/**
 * The top of the Dashboard, always shown: the period filter every card
 * follows, the period's totals and the XLSX export.
 */
export default function DashboardOverview({ data, setFilter }) {
  const { t } = useTranslation();
  const { filters, summary } = data;
  const { filterMode, period, selectedYear, dateRange } = filters;

  const periodOptions = useMemo(
    () => [
      { label: t('dashboard.allTime'), value: 'all' },
      { label: t('dashboard.fullYear'), value: 'year' },
      ...Array.from({ length: 12 }, (_, i) => ({
        label: new Date(0, i).toLocaleString(intlLocale(), { month: 'long' }),
        value: String(i + 1).padStart(2, '0'),
      })),
    ],
    [t],
  );

  const yearOptions = useMemo(() => {
    const recent = Array.from({ length: 7 }, (_, i) => new Date().getFullYear() - i);
    if (period !== 'all' || !summary?.incomeVsExpense?.length) return recent;
    const years = [
      ...new Set(summary.incomeVsExpense.map((i) => Number(String(i.date).slice(0, 4)))),
    ]
      .filter(Boolean)
      .sort((a, b) => b - a);
    return years.length ? years : recent;
  }, [summary, period]);

  const onExport = async () => {
    try {
      const params = summaryParams(filters);
      const res = await api.get('/stats/export', { params, responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = isRangeActive(filters)
        ? `transactions_${toISODate(dateRange.from)}_to_${toISODate(dateRange.to)}.xlsx`
        : `transactions_${params.period || 'all'}.xlsx`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch {
      alert(t('dashboard.exportFailed'));
    }
  };

  return (
    <div className={PANEL}>
      <div className="flex justify-between items-center mb-4 gap-3 flex-wrap">
        <h2 className="text-xl font-bold tracking-tight">{t('dashboard.overview')}</h2>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex rounded-lg border border-[var(--border)] overflow-hidden text-sm font-medium">
            <button
              onClick={() => setFilter('filterMode', 'period')}
              className={`min-h-11 sm:min-h-0 px-3 py-2 transition-colors ${toggleClass(filterMode === 'period')}`}
            >
              {t('dashboard.month')}
            </button>
            <button
              onClick={() => setFilter('filterMode', 'range')}
              className={`min-h-11 sm:min-h-0 px-3 py-2 transition-colors border-l border-[var(--border)] ${toggleClass(filterMode === 'range')}`}
            >
              {t('dashboard.range')}
            </button>
          </div>

          {filterMode === 'period' ? (
            <>
              <Select value={period} onChange={(e) => setFilter('period', e.target.value)}>
                {periodOptions.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </Select>
              <Select
                value={String(selectedYear)}
                onChange={(e) => setFilter('selectedYear', Number(e.target.value))}
              >
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </Select>
            </>
          ) : (
            <DateRangePicker range={dateRange} onChange={(r) => setFilter('dateRange', r)} />
          )}

          <button
            onClick={onExport}
            className="min-h-11 sm:min-h-0 px-3 py-2 text-sm rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 font-medium transition-colors"
          >
            {t('dashboard.exportXlsx')}
          </button>
        </div>
      </div>
      <SummaryTiles data={data} />
    </div>
  );
}
