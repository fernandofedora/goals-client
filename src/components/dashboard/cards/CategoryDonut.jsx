import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Cell, Pie, PieChart, Sector } from 'recharts';
import { ChartContainer } from '../../ui/chart';
import CategoryLegend from '../../CategoryLegend';
import { useCurrency } from '../../../context/CurrencyContext';
import { PANEL } from './panel';

// Fallback colors for categories without their own.
const CATEGORY_COLORS = [
  '#059669',
  '#f43f5e',
  '#f59e0b',
  '#059669',
  '#3b82f6',
  '#8b5cf6',
  '#ec4899',
  '#14b8a6',
  '#f97316',
  '#84cc16',
];

const KINDS = {
  expense: {
    source: 'categories',
    total: 'expense',
    title: 'dashboard.expenseCategories',
    subtitle: 'dashboard.expenseCategoriesSub',
    empty: 'dashboard.noExpenseData',
  },
  income: {
    source: 'incomeCategories',
    total: 'income',
    title: 'dashboard.incomeCategories',
    subtitle: 'dashboard.incomeCategoriesSub',
    empty: 'dashboard.noIncomeData',
  },
};

/** Donut of the period's expenses or income by category. */
export default function CategoryDonut({ data, kind }) {
  const { t } = useTranslation();
  const { money } = useCurrency();
  const [active, setActive] = useState(0);
  const k = KINDS[kind];
  const { summary } = data;

  const items = useMemo(
    () =>
      (summary?.[k.source] || [])
        .map((c, i) => ({
          ...c,
          color: c.color || CATEGORY_COLORS[i % CATEGORY_COLORS.length],
        }))
        .sort((a, b) => b.amount - a.amount),
    [summary, k.source],
  );

  // shadcn-style active sector: name and amount in the middle of the donut.
  const renderActiveShape = ({
    cx,
    cy,
    innerRadius,
    outerRadius,
    startAngle,
    endAngle,
    fill,
    payload,
    percent,
    value,
  }) => (
    <g>
      <text
        x={cx}
        y={cy - 10}
        textAnchor="middle"
        fill="currentColor"
        className="text-sm font-semibold"
        style={{ fill }}
      >
        {payload.name}
      </text>
      <text x={cx} y={cy + 14} textAnchor="middle" fill="#6b7280" style={{ fontSize: 12 }}>
        {money(value)} · {(percent * 100).toFixed(1)}%
      </text>
      <Sector
        cx={cx}
        cy={cy}
        innerRadius={innerRadius}
        outerRadius={outerRadius + 6}
        startAngle={startAngle}
        endAngle={endAngle}
        fill={fill}
      />
      <Sector
        cx={cx}
        cy={cy}
        innerRadius={outerRadius + 10}
        outerRadius={outerRadius + 14}
        startAngle={startAngle}
        endAngle={endAngle}
        fill={fill}
        opacity={0.4}
      />
    </g>
  );

  return (
    <div className={PANEL}>
      <h3 className="text-base font-semibold mb-1">{t(k.title)}</h3>
      <p className="text-xs text-gray-400 mb-4">{t(k.subtitle)}</p>
      {items.length === 0 ? (
        <div className="flex items-center justify-center h-48 text-gray-400 text-sm">
          {t(k.empty)}
        </div>
      ) : (
        <>
          <ChartContainer config={{}} style={{ height: 220 }}>
            <PieChart>
              <Pie
                activeIndex={active}
                activeShape={renderActiveShape}
                data={items}
                dataKey="amount"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={90}
                onMouseEnter={(_, idx) => setActive(idx)}
              >
                {items.map((c, i) => (
                  <Cell key={i} fill={c.color} />
                ))}
              </Pie>
            </PieChart>
          </ChartContainer>
          <CategoryLegend items={items} total={summary?.totals?.[k.total] || 0} />
        </>
      )}
    </div>
  );
}
