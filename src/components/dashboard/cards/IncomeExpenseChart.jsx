import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from '../../ui/chart';
import { useCurrency } from '../../../context/CurrencyContext';
import { useIsMobile } from '../../../hooks/useMediaQuery';
import { isRangeActive } from '../../../hooks/useDashboardData';
import { compactNumber } from '../../../utils/format';
import { intlLocale } from '../../../utils/dateLocale';
import { PANEL } from './panel';

/** Income and expenses per month of the chosen year, or of the chosen range. */
function useBarData({ summary, allTimeSummary, filters }) {
  const { period, selectedYear, filterMode, dateRange } = filters;
  const locale = intlLocale();
  return useMemo(() => {
    const monthLabels = Array.from({ length: 12 }, (_, i) =>
      new Date(0, i).toLocaleString(locale, { month: 'short' }),
    );
    const sumByMonth = (source, keep = () => true) =>
      source.reduce((acc, item) => {
        const key = String(item.date).slice(0, 7);
        if (!keep(item)) return acc;
        if (!acc[key]) acc[key] = { income: 0, expense: 0 };
        acc[key].income += Number(item.income || 0);
        acc[key].expense += Number(item.expense || 0);
        return acc;
      }, {});

    if (isRangeActive({ filterMode, dateRange })) {
      const source = summary?.incomeVsExpense;
      if (!source || source.length === 0) return [];
      const { from, to } = dateRange;
      const keys = [];
      let cur = new Date(from.getFullYear(), from.getMonth(), 1);
      const end = new Date(to.getFullYear(), to.getMonth(), 1);
      while (cur <= end) {
        keys.push(`${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, '0')}`);
        cur = new Date(cur.getFullYear(), cur.getMonth() + 1, 1);
      }
      const agg = sumByMonth(source);
      // "Jan 2026" when the range spans several years, otherwise "Jan".
      const spanYears = from.getFullYear() !== to.getFullYear();
      return keys.map((key) => {
        const [yr, mo] = key.split('-');
        const label = monthLabels[Number(mo) - 1];
        return {
          month: spanYears ? `${label} ${yr}` : label,
          income: agg[key]?.income || 0,
          expense: agg[key]?.expense || 0,
        };
      });
    }

    const months = Array.from({ length: 12 }, (_, i) => ({
      key: `${selectedYear}-${String(i + 1).padStart(2, '0')}`,
      label: monthLabels[i],
    }));
    // A single month shows its whole year, which comes from the all-time summary.
    const source =
      period === 'all' || period === 'year'
        ? summary?.incomeVsExpense
        : allTimeSummary?.incomeVsExpense;
    const agg = source
      ? sumByMonth(source, (item) => Number(String(item.date).slice(0, 4)) === selectedYear)
      : {};
    return months.map((m) => ({
      month: m.label,
      income: agg[m.key]?.income || 0,
      expense: agg[m.key]?.expense || 0,
    }));
  }, [selectedYear, period, summary, allTimeSummary, filterMode, dateRange, locale]);
}

export default function IncomeExpenseChart({ data }) {
  const { t } = useTranslation();
  const { symbol: cs, money, privacyMode } = useCurrency();
  const isMobile = useIsMobile();
  const { filters, loading } = data;
  const { period, selectedYear, dateRange } = filters;
  const barData = useBarData(data);

  const config = useMemo(
    () => ({
      income: { label: t('dashboard.barIncome'), color: '#059669' },
      expense: { label: t('dashboard.barExpenses'), color: '#f43f5e' },
    }),
    [t],
  );

  const dateOpts = { month: 'short', day: 'numeric', year: 'numeric' };
  const subtitle = isRangeActive(filters)
    ? `${dateRange.from.toLocaleDateString(intlLocale(), dateOpts)} → ${dateRange.to.toLocaleDateString(intlLocale(), dateOpts)}`
    : period === 'year'
      ? t('dashboard.fullYearN', { year: selectedYear })
      : period === 'all'
        ? t('dashboard.allTimeView', { year: selectedYear })
        : t('dashboard.monthlyBreakdown', { year: selectedYear });

  return (
    <div className={PANEL}>
      <div className="flex justify-between items-center mb-4">
        <div>
          <h3 className="text-base font-semibold">{t('dashboard.incomeVsExpenses')}</h3>
          <p className="text-xs text-gray-400">{subtitle}</p>
        </div>
      </div>
      {loading ? (
        <div className="h-[280px] flex items-center justify-center text-sm text-gray-400 animate-pulse">
          {t('dashboard.loadingChart')}
        </div>
      ) : (
        <ChartContainer config={config} style={{ height: 280 }}>
          <BarChart
            data={barData}
            barGap={isMobile ? 1 : 3}
            barCategoryGap={isMobile ? '12%' : '30%'}
          >
            <CartesianGrid
              vertical={false}
              strokeDasharray="3 3"
              stroke="currentColor"
              className="text-gray-100 dark:text-slate-800"
              opacity={0.6}
            />
            <XAxis
              dataKey="month"
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 11, fill: '#9ca3af' }}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={privacyMode ? false : { fontSize: 11, fill: '#6b7280' }}
              width={privacyMode ? 8 : isMobile ? 44 : 60}
              tickFormatter={(v) => (privacyMode ? '' : `${cs}${compactNumber(v)}`)}
            />
            <ChartTooltip
              cursor={{
                fill: 'currentColor',
                className: 'text-gray-100 dark:text-slate-800',
                opacity: 0.5,
              }}
              content={
                <ChartTooltipContent
                  formatter={(v, name) => [money(v), name]}
                  indicator="square"
                />
              }
            />
            <ChartLegend content={<ChartLegendContent />} />
            <Bar
              dataKey="expense"
              name={t('dashboard.barExpenses')}
              fill={config.expense.color}
              radius={[6, 6, 0, 0]}
            />
            <Bar
              dataKey="income"
              name={t('dashboard.barIncome')}
              fill={config.income.color}
              radius={[6, 6, 0, 0]}
            />
          </BarChart>
        </ChartContainer>
      )}
    </div>
  );
}
